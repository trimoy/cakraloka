export type QualityPreset = 'auto' | 'low' | 'balanced' | 'high';
export type EffectiveQuality = Exclude<QualityPreset, 'auto'>;

export interface QualityConfig {
  tier: EffectiveQuality;
  label: string;
  maxDpr: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  outlinesEnabled: boolean;
  cloudDensity: number;
  moteDensity: number;
}

export const QUALITY_CONFIGS: Record<EffectiveQuality, QualityConfig> = {
  low: {
    tier: 'low',
    label: 'Hemat',
    maxDpr: 1.0,
    shadowsEnabled: false,
    shadowMapSize: 512,
    outlinesEnabled: false,
    cloudDensity: 0.45,
    moteDensity: 0.35,
  },
  balanced: {
    tier: 'balanced',
    label: 'Seimbang',
    maxDpr: 1.5,
    shadowsEnabled: true,
    shadowMapSize: 1024,
    outlinesEnabled: true,
    cloudDensity: 0.78,
    moteDensity: 0.7,
  },
  high: {
    tier: 'high',
    label: 'Tinggi',
    maxDpr: 2.0,
    shadowsEnabled: true,
    shadowMapSize: 2048,
    outlinesEnabled: true,
    cloudDensity: 1.0,
    moteDensity: 1.0,
  },
};

const TIER_ORDER: readonly EffectiveQuality[] = ['low', 'balanced', 'high'];

export class AdaptiveQualityController {
  private preset: QualityPreset = 'auto';
  private effectiveTier: EffectiveQuality;
  private fps = 60;
  private frames = 0;
  private sampleStartMs = performance.now();
  private lowFpsStrikes = 0;
  private highFpsStrikes = 0;
  private readonly onChange: (config: QualityConfig, preset: QualityPreset) => void;

  constructor(
    initialTier: EffectiveQuality,
    onChange: (config: QualityConfig, preset: QualityPreset) => void,
  ) {
    this.effectiveTier = initialTier;
    this.onChange = onChange;
  }

  getPreset(): QualityPreset {
    return this.preset;
  }

  getConfig(): QualityConfig {
    return QUALITY_CONFIGS[this.effectiveTier];
  }

  getFps(): number {
    return Math.round(this.fps);
  }

  setPreset(nextPreset: QualityPreset): void {
    this.preset = nextPreset;
    this.lowFpsStrikes = 0;
    this.highFpsStrikes = 0;
    if (nextPreset !== 'auto') {
      this.effectiveTier = nextPreset;
    }
    this.onChange(this.getConfig(), this.preset);
  }

  tick(nowMs: number, documentHidden: boolean): boolean {
    if (documentHidden) {
      this.frames = 0;
      this.sampleStartMs = nowMs;
      return false;
    }

    this.frames += 1;
    const elapsed = nowMs - this.sampleStartMs;
    if (elapsed < 1600) {
      return false;
    }

    this.fps = Math.min(144, (this.frames * 1000) / elapsed);
    this.frames = 0;
    this.sampleStartMs = nowMs;

    if (this.preset === 'auto') {
      const idx = TIER_ORDER.indexOf(this.effectiveTier);
      if (this.fps < 34 && idx > 0) {
        this.lowFpsStrikes += 1;
        this.highFpsStrikes = 0;
        if (this.lowFpsStrikes >= 2) {
          this.effectiveTier = TIER_ORDER[idx - 1]!;
          this.lowFpsStrikes = 0;
          this.onChange(this.getConfig(), this.preset);
        }
      } else if (this.fps >= 56 && idx < TIER_ORDER.length - 1) {
        this.highFpsStrikes += 1;
        this.lowFpsStrikes = 0;
        if (this.highFpsStrikes >= 4) {
          this.effectiveTier = TIER_ORDER[idx + 1]!;
          this.highFpsStrikes = 0;
          this.onChange(this.getConfig(), this.preset);
        }
      } else {
        this.lowFpsStrikes = 0;
        this.highFpsStrikes = 0;
      }
    }

    return true;
  }
}

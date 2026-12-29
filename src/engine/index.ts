import { REVISION } from 'three';
import type { EffectiveQuality, QualityPreset } from './quality';

export * from './celestial';
export * from './toon';
export * from './sky';
export * from './quality';
export * from './cameraRig';
export * from './audio';

/**
 * Tema Cakra Dimensi awal dimulai dari Lautan Awan & Pegunungan (ala Ghibli),
 * dengan kontrak modular agar tema langit/alam tambahan dapat didaftarkan belakangan.
 */
export type DimensionId = 'lautan-awan-pegunungan' | (string & {});

export const DEFAULT_DIMENSION_ID: DimensionId = 'lautan-awan-pegunungan';

export interface EngineCapabilities {
  threeRevision: string;
  webgl2Supported: boolean;
  devicePixelRatio: number;
  recommendedQuality: EffectiveQuality;
}

export function detectEngineCapabilities(): EngineCapabilities {
  let webgl2Supported = false;
  if (typeof document !== 'undefined') {
    const probeCanvas = document.createElement('canvas');
    webgl2Supported = Boolean(probeCanvas.getContext('webgl2'));
  }

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const isCompactTouch =
    typeof window !== 'undefined' &&
    window.matchMedia('(pointer: coarse)').matches;

  const recommendedQuality: Exclude<QualityPreset, 'auto'> = isCompactTouch
    ? 'balanced'
    : 'high';

  return {
    threeRevision: REVISION,
    webgl2Supported,
    devicePixelRatio: Math.min(dpr, 2),
    recommendedQuality,
  };
}

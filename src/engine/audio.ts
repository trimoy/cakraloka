import type { TimePhase } from './celestial';

export type AudioPresetId = 'santai' | 'fokus' | 'hening';
export type AudioWorldContext = 'main-world' | 'branch-world' | 'rift-realm';

export interface AudioState {
  enabled: boolean;
  preset: AudioPresetId;
  musicVolume: number;
  ambienceVolume: number;
  sfxVolume: number;
}

const SCALES: Record<string, readonly number[]> = {
  // Warm Ghibli sunlit pentatonic (C major / Lydian)
  fajar: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25],
  siang: [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99],
  // Nostalgic warm sunset (Fmaj9 pentatonic)
  senja: [220.0, 261.63, 293.66, 329.63, 349.23, 440.0, 523.25, 659.25],
  // Dreamy starry night celesta (D minor 9)
  malam: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
  // Branch world: Lembah Lentera serene Eastern pentatonic
  'branch-world': [246.94, 261.63, 329.63, 392.0, 440.0, 493.88, 523.25, 659.25],
  // Rift pocket realm: Ruang Bintang Mini ethereal crystalline fifths
  'rift-realm': [329.63, 392.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77],
};

const WIND_CUTOFF_HZ: Record<TimePhase, number> = {
  fajar: 440,
  siang: 560,
  senja: 390,
  malam: 270,
};

export class AdaptiveAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windSource: AudioBufferSourceNode | null = null;
  private windLfo: OscillatorNode | null = null;

  private enabled = false;
  private preset: AudioPresetId = 'santai';
  private musicVolume = 0.62;
  private ambienceVolume = 0.58;
  private sfxVolume = 0.72;
  private currentPhase: TimePhase = 'siang';
  private currentContext: AudioWorldContext = 'main-world';
  private noteTimer: number | null = null;
  private dropletTimer: number | null = null;
  private stepIndex = 0;

  private readonly onChange: (state: AudioState) => void;

  constructor(onChange: (state: AudioState) => void) {
    this.onChange = onChange;
  }

  getState(): AudioState {
    return {
      enabled: this.enabled,
      preset: this.preset,
      musicVolume: this.musicVolume,
      ambienceVolume: this.ambienceVolume,
      sfxVolume: this.sfxVolume,
    };
  }

  private ensureContext(): boolean {
    if (this.ctx) {
      return true;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) {
      return false;
    }

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);

    const music = ctx.createGain();
    music.gain.value = this.musicVolume * 0.24;
    music.connect(master);

    const ambience = ctx.createGain();
    ambience.gain.value = this.ambienceVolume * 0.22;
    ambience.connect(master);

    const sfx = ctx.createGain();
    sfx.gain.value = this.sfxVolume * 0.26;
    sfx.connect(master);

    // Build gentle stereo-feeling looping pink-ish noise buffer for sky wind
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 4;
    const noiseBuffer = ctx.createBuffer(1, length, sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.7;
    }

    const windSource = ctx.createBufferSource();
    windSource.buffer = noiseBuffer;
    windSource.loop = true;

    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = WIND_CUTOFF_HZ[this.currentPhase];
    windFilter.Q.value = 1.6;

    // Gentle LFO breathing on wind cutoff frequency
    const windLfo = ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.11;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 95;
    windLfo.connect(lfoDepth);
    lfoDepth.connect(windFilter.frequency);

    windSource.connect(windFilter);
    windFilter.connect(ambience);
    windSource.start();
    windLfo.start();

    this.ctx = ctx;
    this.masterGain = master;
    this.musicGain = music;
    this.ambienceGain = ambience;
    this.sfxGain = sfx;
    this.windFilter = windFilter;
    this.windSource = windSource;
    this.windLfo = windLfo;
    return true;
  }

  async setEnabled(next: boolean): Promise<void> {
    if (next) {
      if (!this.ensureContext() || !this.ctx || !this.masterGain) {
        return;
      }
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      this.enabled = true;
      if (this.preset === 'hening') {
        this.preset = 'santai';
      }
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.25);
      this.startSchedulers();
    } else {
      this.enabled = false;
      this.stopSchedulers();
      if (this.ctx && this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.18);
      }
    }
    this.onChange(this.getState());
  }

  async toggle(): Promise<void> {
    await this.setEnabled(!this.enabled);
  }

  async applyPreset(preset: AudioPresetId): Promise<void> {
    this.preset = preset;
    if (preset === 'hening') {
      await this.setEnabled(false);
      return;
    }

    if (preset === 'santai') {
      this.musicVolume = 0.62;
      this.ambienceVolume = 0.65;
      this.sfxVolume = 0.72;
    } else if (preset === 'fokus') {
      this.musicVolume = 0.36;
      this.ambienceVolume = 0.75;
      this.sfxVolume = 0.45;
    }

    this.syncGains();
    if (!this.enabled) {
      await this.setEnabled(true);
    } else {
      this.onChange(this.getState());
    }
  }

  setMusicVolume(v: number): void {
    this.musicVolume = Math.max(0, Math.min(1, v));
    this.syncGains();
    this.onChange(this.getState());
  }

  setAmbienceVolume(v: number): void {
    this.ambienceVolume = Math.max(0, Math.min(1, v));
    this.syncGains();
    this.onChange(this.getState());
  }

  setSfxVolume(v: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, v));
    this.syncGains();
    this.onChange(this.getState());
  }

  setEnvironment(phase: TimePhase, context: AudioWorldContext): void {
    this.currentPhase = phase;
    this.currentContext = context;
    if (this.ctx && this.windFilter) {
      const targetFreq =
        context === 'rift-realm'
          ? 680
          : context === 'branch-world'
            ? 320
            : WIND_CUTOFF_HZ[phase];
      this.windFilter.frequency.setTargetAtTime(
        targetFreq,
        this.ctx.currentTime,
        0.7,
      );
    }
  }

  playIslandChime(): void {
    if (!this.enabled || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.playTone(587.33, now, 0.55, 0.24, 'triangle', this.sfxGain);
    this.playTone(880.0, now + 0.09, 0.72, 0.16, 'sine', this.sfxGain);
  }

  playPortalWarp(direction: 'enter' | 'return'): void {
    if (!this.enabled || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes =
      direction === 'enter'
        ? [329.63, 440.0, 659.25, 987.77]
        : [659.25, 493.88, 392.0, 293.66];

    notes.forEach((freq, idx) => {
      this.playTone(
        freq,
        now + idx * 0.085,
        0.95,
        0.2,
        idx % 2 === 0 ? 'sine' : 'triangle',
        this.sfxGain!,
      );
    });
  }

  playUiTap(): void {
    if (!this.enabled || !this.ctx || !this.sfxGain) return;
    this.playTone(523.25, this.ctx.currentTime, 0.14, 0.12, 'sine', this.sfxGain);
  }

  playSanctuaryBell(gentle = false): void {
    if (!this.enabled || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const gainScale = gentle ? 0.55 : 1.0;
    // Layered bronze sanctuary bell harmonics (C5 fundamental + fifth + octave shimmer)
    this.playTone(261.63, now, 3.1, 0.24 * gainScale, 'sine', this.sfxGain);
    this.playTone(523.25, now, 2.6, 0.18 * gainScale, 'triangle', this.sfxGain);
    this.playTone(783.99, now + 0.015, 1.9, 0.09 * gainScale, 'sine', this.sfxGain);
    this.playTone(1046.5, now + 0.03, 1.4, 0.05 * gainScale, 'sine', this.sfxGain);
  }

  private syncGains(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicGain?.gain.setTargetAtTime(this.musicVolume * 0.24, t, 0.12);
    this.ambienceGain?.gain.setTargetAtTime(this.ambienceVolume * 0.22, t, 0.12);
    this.sfxGain?.gain.setTargetAtTime(this.sfxVolume * 0.26, t, 0.12);
  }

  private playTone(
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number,
    type: OscillatorType,
    destination: AudioNode,
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain), startTime + 0.045);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.04);
  }

  private startSchedulers(): void {
    this.stopSchedulers();

    const triggerNote = (): void => {
      if (!this.enabled || !this.ctx || !this.musicGain || document.hidden) {
        return;
      }
      const scaleKey =
        this.currentContext === 'main-world'
          ? this.currentPhase
          : this.currentContext;
      const scale = SCALES[scaleKey] ?? SCALES.siang!;

      // Gentle melodic phrase walking across pentatonic intervals
      const pattern = [0, 2, 4, 5, 3, 6, 4, 2, 7, 5];
      const idx = pattern[this.stepIndex % pattern.length]! % scale.length;
      this.stepIndex += 1;
      const freq = scale[idx]!;
      const now = this.ctx.currentTime;

      const wave: OscillatorType =
        this.currentContext === 'rift-realm' || this.currentPhase === 'malam'
          ? 'sine'
          : 'triangle';
      this.playTone(freq, now, 2.5, 0.24, wave, this.musicGain);

      // Soft fifth/octave harmonic shimmer every 3rd note
      if (this.stepIndex % 3 === 0) {
        this.playTone(freq * 1.5, now + 0.14, 2.2, 0.09, 'sine', this.musicGain);
      }

      const baseDelayMs = this.preset === 'fokus' ? 2800 : 1850;
      const jitter = Math.random() * 950;
      this.noteTimer = window.setTimeout(triggerNote, baseDelayMs + jitter);
    };

    const triggerDroplet = (): void => {
      if (!this.enabled || !this.ctx || !this.ambienceGain || document.hidden) {
        return;
      }
      const now = this.ctx.currentTime;
      const baseFreq = 920 + Math.random() * 540;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.38, now + 0.12);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.055, now + 0.015);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);

      osc.connect(env);
      env.connect(this.ambienceGain);
      osc.start(now);
      osc.stop(now + 0.32);

      this.dropletTimer = window.setTimeout(
        triggerDroplet,
        3200 + Math.random() * 4400,
      );
    };

    this.noteTimer = window.setTimeout(triggerNote, 320);
    this.dropletTimer = window.setTimeout(triggerDroplet, 1900);
  }

  private stopSchedulers(): void {
    if (this.noteTimer !== null) {
      window.clearTimeout(this.noteTimer);
      this.noteTimer = null;
    }
    if (this.dropletTimer !== null) {
      window.clearTimeout(this.dropletTimer);
      this.dropletTimer = null;
    }
  }

  dispose(): void {
    this.stopSchedulers();
    try {
      this.windSource?.stop();
      this.windLfo?.stop();
    } catch {
      // Ignore already-stopped source nodes
    }
    void this.ctx?.close();
    this.ctx = null;
  }
}

import * as THREE from 'three';

export type TimePhase = 'fajar' | 'siang' | 'senja' | 'malam';
export type TimeMode = 'realtime' | 'manual';

export interface LunarPhaseInfo {
  /** Normalized synodic phase: 0 = New Moon, 0.5 = Full Moon, 1 = next New Moon */
  phase: number;
  /** Fraction illuminated: 0..1 */
  illumination: number;
  /** Lunar age in days: 0..29.53 */
  ageDays: number;
  /** Indonesian lunar phase label */
  label: string;
  /** Compact lunar icon glyph */
  glyph: string;
}

export interface AtmosphereState {
  hour: number;
  phase: TimePhase;
  phaseLabel: string;
  clockText: string;
  lunar: LunarPhaseInfo;
  zenithColor: THREE.Color;
  midSkyColor: THREE.Color;
  horizonColor: THREE.Color;
  cloudMistColor: THREE.Color;
  fogColor: THREE.Color;
  sunDirection: THREE.Vector3;
  moonDirection: THREE.Vector3;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSkyColor: THREE.Color;
  hemiGroundColor: THREE.Color;
  hemiIntensity: number;
  cloudLightColor: THREE.Color;
  cloudShadowColor: THREE.Color;
  mountainNearColor: THREE.Color;
  mountainFarColor: THREE.Color;
  starOpacity: number;
  lanternGlow: number;
  bridgeGlow: number;
}

interface SkyKeyframe {
  hour: number;
  zenith: string;
  mid: string;
  horizon: string;
  mist: string;
  fog: string;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  cloudLight: string;
  cloudShadow: string;
  mountainNear: string;
  mountainFar: string;
  starOpacity: number;
  lanternGlow: number;
  bridgeGlow: number;
}

const SYNODIC_MONTH_DAYS = 29.53058867;
const REFERENCE_NEW_MOON_UTC = Date.UTC(2000, 0, 6, 18, 14, 0);

/**
 * Hand-tuned Studio Ghibli / Makoto Shinkai inspired sky keyframes
 * ensuring sunlit warmth by day and rich indigo-gold twilight/night shadows.
 */
const KEYFRAMES: readonly SkyKeyframe[] = [
  {
    hour: 0.0,
    zenith: '#0a112c',
    mid: '#16244f',
    horizon: '#2a3d70',
    mist: '#1e2c57',
    fog: '#233460',
    sunColor: '#9dbdff',
    sunIntensity: 0.58,
    hemiSky: '#5874b8',
    hemiGround: '#1f2344',
    hemiIntensity: 0.52,
    cloudLight: '#6078ad',
    cloudShadow: '#232f57',
    mountainNear: '#273561',
    mountainFar: '#1d2952',
    starOpacity: 1.0,
    lanternGlow: 1.0,
    bridgeGlow: 1.0,
  },
  {
    hour: 4.8,
    zenith: '#162049',
    mid: '#343e78',
    horizon: '#7e6288',
    mist: '#584e7d',
    fog: '#67567e',
    sunColor: '#ffb78c',
    sunIntensity: 0.72,
    hemiSky: '#7d83bd',
    hemiGround: '#322b4c',
    hemiIntensity: 0.62,
    cloudLight: '#b38ea0',
    cloudShadow: '#3f3d68',
    mountainNear: '#3f4573',
    mountainFar: '#544e7d',
    starOpacity: 0.65,
    lanternGlow: 0.82,
    bridgeGlow: 0.85,
  },
  {
    hour: 6.2,
    zenith: '#4266b3',
    mid: '#d79695',
    horizon: '#ffd89e',
    mist: '#ffe4ba',
    fog: '#f5cda6',
    sunColor: '#ffcf86',
    sunIntensity: 1.38,
    hemiSky: '#ffdcb8',
    hemiGround: '#6d5e87',
    hemiIntensity: 0.86,
    cloudLight: '#fff0d8',
    cloudShadow: '#b798b8',
    mountainNear: '#6d78a6',
    mountainFar: '#a89cb8',
    starOpacity: 0.08,
    lanternGlow: 0.28,
    bridgeGlow: 0.52,
  },
  {
    hour: 9.0,
    zenith: '#2a72c9',
    mid: '#68b6ec',
    horizon: '#d8f1ff',
    mist: '#e8f6ff',
    fog: '#cde9fb',
    sunColor: '#fff5dd',
    sunIntensity: 1.65,
    hemiSky: '#a8dcff',
    hemiGround: '#6e829c',
    hemiIntensity: 0.96,
    cloudLight: '#ffffff',
    cloudShadow: '#9cc0e3',
    mountainNear: '#5c8cb5',
    mountainFar: '#93bdd9',
    starOpacity: 0.0,
    lanternGlow: 0.04,
    bridgeGlow: 0.36,
  },
  {
    hour: 13.5,
    zenith: '#2168bf',
    mid: '#5eaee8',
    horizon: '#d0edff',
    mist: '#e5f5ff',
    fog: '#c4e4fa',
    sunColor: '#fff7e4',
    sunIntensity: 1.72,
    hemiSky: '#b0e0ff',
    hemiGround: '#6b7e99',
    hemiIntensity: 1.0,
    cloudLight: '#ffffff',
    cloudShadow: '#96badf',
    mountainNear: '#5384ae',
    mountainFar: '#8db8d6',
    starOpacity: 0.0,
    lanternGlow: 0.04,
    bridgeGlow: 0.34,
  },
  {
    hour: 16.5,
    zenith: '#2e64b0',
    mid: '#87a8d6',
    horizon: '#ffe1b5',
    mist: '#ffead0',
    fog: '#efd3b8',
    sunColor: '#ffd494',
    sunIntensity: 1.5,
    hemiSky: '#ffd9b0',
    hemiGround: '#695c84',
    hemiIntensity: 0.88,
    cloudLight: '#fff3db',
    cloudShadow: '#a696b8',
    mountainNear: '#64769f',
    mountainFar: '#9c9cb8',
    starOpacity: 0.0,
    lanternGlow: 0.18,
    bridgeGlow: 0.48,
  },
  {
    hour: 18.0,
    zenith: '#2c336e',
    mid: '#dd6c5e',
    horizon: '#ffbe6e',
    mist: '#f5a578',
    fog: '#dc8d7c',
    sunColor: '#ff9d57',
    sunIntensity: 1.32,
    hemiSky: '#f7a08a',
    hemiGround: '#4a3868',
    hemiIntensity: 0.78,
    cloudLight: '#ffd2a3',
    cloudShadow: '#7b5582',
    mountainNear: '#5b4776',
    mountainFar: '#8e6485',
    starOpacity: 0.25,
    lanternGlow: 0.75,
    bridgeGlow: 0.78,
  },
  {
    hour: 19.6,
    zenith: '#121a40',
    mid: '#283369',
    horizon: '#66507d',
    mist: '#423e6b',
    fog: '#41406c',
    sunColor: '#a8c2ff',
    sunIntensity: 0.66,
    hemiSky: '#687ab8',
    hemiGround: '#242347',
    hemiIntensity: 0.58,
    cloudLight: '#828bb8',
    cloudShadow: '#2f355e',
    mountainNear: '#313a66',
    mountainFar: '#3d3e6b',
    starOpacity: 0.82,
    lanternGlow: 0.96,
    bridgeGlow: 0.95,
  },
  {
    hour: 24.0,
    zenith: '#0a112c',
    mid: '#16244f',
    horizon: '#2a3d70',
    mist: '#1e2c57',
    fog: '#233460',
    sunColor: '#9dbdff',
    sunIntensity: 0.58,
    hemiSky: '#5874b8',
    hemiGround: '#1f2344',
    hemiIntensity: 0.52,
    cloudLight: '#6078ad',
    cloudShadow: '#232f57',
    mountainNear: '#273561',
    mountainFar: '#1d2952',
    starOpacity: 1.0,
    lanternGlow: 1.0,
    bridgeGlow: 1.0,
  },
];

export const PHASE_PRESET_HOURS: Record<TimePhase, number> = {
  fajar: 6.15,
  siang: 11.2,
  senja: 17.9,
  malam: 21.8,
};

export const PHASE_LABELS: Record<TimePhase, string> = {
  fajar: 'Fajar',
  siang: 'Siang',
  senja: 'Senja',
  malam: 'Malam',
};

export function getTimePhase(hour: number): TimePhase {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5.0 && h < 7.5) return 'fajar';
  if (h >= 7.5 && h < 16.5) return 'siang';
  if (h >= 16.5 && h < 19.1) return 'senja';
  return 'malam';
}

export function formatHourClock(hour: number): string {
  const hNorm = ((hour % 24) + 24) % 24;
  const hrs = Math.floor(hNorm);
  const mins = Math.floor((hNorm - hrs) * 60);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function getRealtimeHour(date: Date = new Date()): number {
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
}

export function computeLunarPhase(date: Date = new Date()): LunarPhaseInfo {
  const elapsedDays = (date.getTime() - REFERENCE_NEW_MOON_UTC) / 86_400_000;
  const ageDays =
    ((elapsedDays % SYNODIC_MONTH_DAYS) + SYNODIC_MONTH_DAYS) %
    SYNODIC_MONTH_DAYS;
  const phase = ageDays / SYNODIC_MONTH_DAYS;
  const illumination = 0.5 * (1 - Math.cos(phase * Math.PI * 2));

  if (phase < 0.03 || phase >= 0.97) {
    return { phase, illumination, ageDays, label: 'Bulan Baru', glyph: '🌑' };
  }
  if (phase < 0.22) {
    return { phase, illumination, ageDays, label: 'Sabit Awal', glyph: '🌒' };
  }
  if (phase < 0.28) {
    return { phase, illumination, ageDays, label: 'Perbani Awal', glyph: '🌓' };
  }
  if (phase < 0.47) {
    return { phase, illumination, ageDays, label: 'Cembung Awal', glyph: '🌔' };
  }
  if (phase < 0.53) {
    return { phase, illumination, ageDays, label: 'Purnama', glyph: '🌕' };
  }
  if (phase < 0.72) {
    return { phase, illumination, ageDays, label: 'Cembung Akhir', glyph: '🌖' };
  }
  if (phase < 0.78) {
    return { phase, illumination, ageDays, label: 'Perbani Akhir', glyph: '🌗' };
  }
  return { phase, illumination, ageDays, label: 'Sabit Akhir', glyph: '🌘' };
}

function lerpColor(hexA: string, hexB: string, t: number): THREE.Color {
  return new THREE.Color(hexA).lerp(new THREE.Color(hexB), t);
}

function lerpNum(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function computeAtmosphere(
  hour: number,
  date: Date = new Date(),
): AtmosphereState {
  const h = ((hour % 24) + 24) % 24;

  let prev = KEYFRAMES[0]!;
  let next = KEYFRAMES[KEYFRAMES.length - 1]!;
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    const a = KEYFRAMES[i]!;
    const b = KEYFRAMES[i + 1]!;
    if (h >= a.hour && h <= b.hour) {
      prev = a;
      next = b;
      break;
    }
  }

  const span = Math.max(0.0001, next.hour - prev.hour);
  const rawT = (h - prev.hour) / span;
  // Smoothstep for gentle natural lighting transitions
  const t = rawT * rawT * (3 - 2 * rawT);

  // Sun arc: rises in East (+X) at 06:00, peaks high around 12:00, sets in West (-X) at 18:00
  const sunAngle = ((h - 6) / 24) * Math.PI * 2;
  const sunElev = Math.sin(sunAngle);
  const sunHoriz = Math.cos(sunAngle);
  const sunDirection = new THREE.Vector3(
    sunHoriz * 0.9,
    sunElev * 0.88,
    -0.44,
  ).normalize();

  // Moon tracks opposite the sun, angled slightly northwest so it frames above the mountain horizon at night
  const moonAngle = sunAngle + Math.PI;
  const moonDirection = new THREE.Vector3(
    -Math.cos(moonAngle) * 0.68 - 0.16,
    Math.sin(moonAngle) * 0.42 + 0.08,
    -0.72,
  ).normalize();

  const phase = getTimePhase(h);

  return {
    hour: h,
    phase,
    phaseLabel: PHASE_LABELS[phase],
    clockText: formatHourClock(h),
    lunar: computeLunarPhase(date),
    zenithColor: lerpColor(prev.zenith, next.zenith, t),
    midSkyColor: lerpColor(prev.mid, next.mid, t),
    horizonColor: lerpColor(prev.horizon, next.horizon, t),
    cloudMistColor: lerpColor(prev.mist, next.mist, t),
    fogColor: lerpColor(prev.fog, next.fog, t),
    sunDirection,
    moonDirection,
    sunColor: lerpColor(prev.sunColor, next.sunColor, t),
    sunIntensity: lerpNum(prev.sunIntensity, next.sunIntensity, t),
    hemiSkyColor: lerpColor(prev.hemiSky, next.hemiSky, t),
    hemiGroundColor: lerpColor(prev.hemiGround, next.hemiGround, t),
    hemiIntensity: lerpNum(prev.hemiIntensity, next.hemiIntensity, t),
    cloudLightColor: lerpColor(prev.cloudLight, next.cloudLight, t),
    cloudShadowColor: lerpColor(prev.cloudShadow, next.cloudShadow, t),
    mountainNearColor: lerpColor(prev.mountainNear, next.mountainNear, t),
    mountainFarColor: lerpColor(prev.mountainFar, next.mountainFar, t),
    starOpacity: lerpNum(prev.starOpacity, next.starOpacity, t),
    lanternGlow: lerpNum(prev.lanternGlow, next.lanternGlow, t),
    bridgeGlow: lerpNum(prev.bridgeGlow, next.bridgeGlow, t),
  };
}

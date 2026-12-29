import * as THREE from 'three';

export type TimePhase = 'fajar' | 'siang' | 'senja' | 'malam';
export type TimeMode = 'realtime' | 'manual';

export type DimensionId =
  | 'lautan-awan-pegunungan'
  | 'cakrawala-samudra'
  | 'kota-malam-lentera'
  | 'nebula-kosmik';

export const DEFAULT_DIMENSION_ID: DimensionId = 'lautan-awan-pegunungan';

export interface DimensionTheme {
  id: DimensionId;
  label: string;
  shortLabel: string;
  description: string;
  prefersDarkHud: boolean;
}

export const DIMENSION_THEMES: readonly DimensionTheme[] = [
  {
    id: 'lautan-awan-pegunungan',
    label: 'Lautan Awan & Pegunungan',
    shortLabel: 'Awan & Gunung',
    description: 'Lautan awan Ghibli dengan cincin pegunungan bersalju di cakrawala.',
    prefersDarkHud: false,
  },
  {
    id: 'cakrawala-samudra',
    label: 'Cakrawala Samudra',
    shortLabel: 'Samudra',
    description: 'Lautan cermin biru pirus berkilau dengan awan musim panas anime.',
    prefersDarkHud: false,
  },
  {
    id: 'kota-malam-lentera',
    label: 'Kota Malam Lentera',
    shortLabel: 'Kota Lentera',
    description: 'Siluet cakrawala kota senja dengan ribuan cahaya lentera keemasan.',
    prefersDarkHud: true,
  },
  {
    id: 'nebula-kosmik',
    label: 'Nebula Kosmik',
    shortLabel: 'Nebula',
    description: 'Kabut bintang galaksi, pita aurora kosmik, dan langit tak bertepi.',
    prefersDarkHud: true,
  },
];

export function isDimensionId(val: unknown): val is DimensionId {
  return DIMENSION_THEMES.some((d) => d.id === val);
}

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
  dimensionId: DimensionId;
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
  dimensionId: DimensionId = DEFAULT_DIMENSION_ID,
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

  const state: AtmosphereState = {
    hour: h,
    phase,
    phaseLabel: PHASE_LABELS[phase],
    clockText: formatHourClock(h),
    dimensionId,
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

  if (dimensionId === 'cakrawala-samudra') {
    state.zenithColor.lerp(new THREE.Color('#0c77c8'), 0.42);
    state.midSkyColor.lerp(new THREE.Color('#39c4ee'), 0.46);
    state.horizonColor.lerp(new THREE.Color('#ccf9ff'), 0.48);
    state.cloudMistColor.lerp(new THREE.Color('#138ac4'), 0.62);
    state.fogColor.lerp(new THREE.Color('#8be3f7'), 0.45);
    state.hemiSkyColor.lerp(new THREE.Color('#9beeff'), 0.35);
    state.hemiGroundColor.lerp(new THREE.Color('#2d7da6'), 0.45);
    state.cloudLightColor.lerp(new THREE.Color('#ffffff'), 0.35);
    state.cloudShadowColor.lerp(new THREE.Color('#6ec0de'), 0.42);
  } else if (dimensionId === 'kota-malam-lentera') {
    state.zenithColor.lerp(new THREE.Color('#151a40'), 0.68);
    state.midSkyColor.lerp(new THREE.Color('#4f386e'), 0.62);
    state.horizonColor.lerp(new THREE.Color('#f59e62'), 0.56);
    state.cloudMistColor.lerp(new THREE.Color('#27234a'), 0.65);
    state.fogColor.lerp(new THREE.Color('#3c2d5c'), 0.62);
    state.sunColor.lerp(new THREE.Color('#ffba7a'), 0.55);
    state.sunIntensity = Math.min(state.sunIntensity, 1.15);
    state.hemiSkyColor.lerp(new THREE.Color('#a48ed6'), 0.45);
    state.hemiGroundColor.lerp(new THREE.Color('#36264d'), 0.55);
    state.cloudLightColor.lerp(new THREE.Color('#ffd3a8'), 0.52);
    state.cloudShadowColor.lerp(new THREE.Color('#392c5c'), 0.58);
    state.starOpacity = Math.max(state.starOpacity, 0.58);
    state.lanternGlow = Math.max(state.lanternGlow, 0.88);
    state.bridgeGlow = Math.max(state.bridgeGlow, 0.86);
  } else if (dimensionId === 'nebula-kosmik') {
    state.zenithColor.lerp(new THREE.Color('#07051c'), 0.82);
    state.midSkyColor.lerp(new THREE.Color('#1d114a'), 0.78);
    state.horizonColor.lerp(new THREE.Color('#4f2685'), 0.72);
    state.cloudMistColor.lerp(new THREE.Color('#130c36'), 0.78);
    state.fogColor.lerp(new THREE.Color('#1b1140'), 0.76);
    state.sunColor.lerp(new THREE.Color('#9de2ff'), 0.62);
    state.sunIntensity = Math.min(state.sunIntensity, 0.98);
    state.hemiSkyColor.lerp(new THREE.Color('#8fa3ff'), 0.55);
    state.hemiGroundColor.lerp(new THREE.Color('#24144a'), 0.65);
    state.cloudLightColor.lerp(new THREE.Color('#9b8aff'), 0.62);
    state.cloudShadowColor.lerp(new THREE.Color('#20144d'), 0.68);
    state.starOpacity = Math.max(state.starOpacity, 0.98);
    state.lanternGlow = Math.max(state.lanternGlow, 0.95);
    state.bridgeGlow = Math.max(state.bridgeGlow, 0.98);
  }

  return state;
}

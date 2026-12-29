import * as THREE from 'three';
import {
  addAnimeOutline,
  createAnimeToonMaterial,
  type AtmosphereState,
  type CameraPreset,
  type TimePhase,
} from '@/engine';
import type { PickAction } from './orbitCakra';

export type PulauUtamaSpotId =
  | 'halaman-depan'
  | 'ruang-tatami'
  | 'onsen-mini'
  | 'sayap-kaca'
  | 'kamar-lt2'
  | 'sudut-pc'
  | 'balkon-bonsai'
  | 'menara-lonceng'
  | 'taman-belakang';

export interface PulauUtamaSpot {
  id: PulauUtamaSpotId;
  label: string;
  floorLabel: string;
  spawnPos: [number, number, number];
  spawnYaw: number;
  cameraPreset: CameraPreset;
  arrivalPose?: 'idle' | 'sit-study' | 'relax';
}

export const PULAU_UTAMA_SPOTS: readonly PulauUtamaSpot[] = [
  {
    id: 'halaman-depan',
    label: 'Halaman Depan',
    floorLabel: 'Teras & Kolam A4',
    spawnPos: [-2.2, 1.24, 3.2],
    spawnYaw: Math.PI,
    cameraPreset: {
      position: [14.5, 11.2, 26.5],
      target: [-0.5, 3.8, -1.5],
    },
    arrivalPose: 'idle',
  },
  {
    id: 'ruang-tatami',
    label: 'Ruang Tatami',
    floorLabel: 'Lantai 1',
    spawnPos: [-3.95, 1.6, -2.65],
    spawnYaw: 0.95,
    cameraPreset: {
      position: [-0.25, 3.25, -0.95],
      target: [-2.65, 2.25, -2.75],
    },
    arrivalPose: 'relax',
  },
  {
    id: 'onsen-mini',
    label: 'Onsen Mini',
    floorLabel: 'Lantai 1 · Belakang',
    spawnPos: [-3.45, 1.6, -5.6],
    spawnYaw: 0.9,
    cameraPreset: {
      position: [-1.15, 3.35, -4.85],
      target: [-2.45, 2.25, -7.5],
    },
    arrivalPose: 'relax',
  },
  {
    id: 'sayap-kaca',
    label: 'Sayap Kaca A2',
    floorLabel: 'Lantai 1 · Timur',
    spawnPos: [4.55, 1.6, -3.55],
    spawnYaw: Math.PI * 0.45,
    cameraPreset: {
      position: [4.05, 3.2, -5.7],
      target: [6.15, 2.3, -3.5],
    },
    arrivalPose: 'relax',
  },
  {
    id: 'kamar-lt2',
    label: 'Kamar & Cermin',
    floorLabel: 'Lantai 2',
    spawnPos: [-4.6, 4.8, -4.5],
    spawnYaw: -Math.PI * 0.45,
    cameraPreset: {
      position: [-3.0, 6.45, -3.1],
      target: [-6.6, 5.75, -5.4],
    },
    arrivalPose: 'idle',
  },
  {
    id: 'sudut-pc',
    label: 'Sudut PC',
    floorLabel: 'Lantai 2',
    spawnPos: [1.35, 4.8, -2.95],
    spawnYaw: -Math.PI * 0.35,
    cameraPreset: {
      position: [-0.45, 6.22, -4.25],
      target: [-0.35, 5.55, -1.8],
    },
    arrivalPose: 'sit-study',
  },
  {
    id: 'balkon-bonsai',
    label: 'Balkon Bonsai',
    floorLabel: 'Lantai 2 · Depan',
    spawnPos: [0.6, 4.8, -0.35],
    spawnYaw: 0,
    cameraPreset: {
      position: [4.4, 6.65, 2.8],
      target: [-0.4, 5.4, -0.8],
    },
    arrivalPose: 'idle',
  },
  {
    id: 'menara-lonceng',
    label: 'Menara Lonceng',
    floorLabel: 'Lantai 2.5 · 360°',
    spawnPos: [2.4, 8.2, -5.2],
    spawnYaw: Math.PI * 0.35,
    cameraPreset: {
      position: [7.6, 10.1, -6.0],
      target: [2.4, 9.5, -6.0],
    },
    arrivalPose: 'idle',
  },
  {
    id: 'taman-belakang',
    label: 'Taman Belakang',
    floorLabel: 'Halaman Utara 11m',
    spawnPos: [-1.8, 1.2, -14.2],
    spawnYaw: 0,
    cameraPreset: {
      position: [-10.5, 8.8, -24.5],
      target: [-0.4, 4.2, -6.0],
    },
    arrivalPose: 'idle',
  },
] as const;

export interface PulauUtamaInstance {
  group: THREE.Group;
  pickables: THREE.Object3D[];
  cameraColliders: THREE.Object3D[];
  ringBell: (playAudio?: boolean) => void;
  toggleFrontDoors: () => boolean;
  areFrontDoorsOpen: () => boolean;
  getTelescopeCameraPreset: () => CameraPreset;
  update: (
    atmosphere: AtmosphereState,
    elapsedSeconds: number,
    avatarPos: THREE.Vector3,
    reduceMotion: boolean,
    onAutoBellChime?: () => void,
  ) => void;
  dispose: () => void;
}

export const ESTATE_RADIUS = 22.0;

// =============================================================================
// Procedural Modern Anime CanvasTextures (Carvings, Logo Slots, Tatami, UI)
// =============================================================================

function createCakraWaveCarvingTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#9b6333';
    ctx.fillRect(0, 0, 512, 96);
    ctx.fillStyle = '#7d4c24';
    ctx.fillRect(0, 0, 512, 10);
    ctx.fillRect(0, 86, 512, 10);

    // Repeating Cakra Rings & Cloud-Wave (Kumo-Seigaiha) relief in soft gold
    ctx.strokeStyle = '#f5d27b';
    ctx.lineWidth = 3.2;
    for (let x = 32; x < 512; x += 64) {
      ctx.beginPath();
      ctx.arc(x, 54, 24, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, 54, 14, Math.PI, 0);
      ctx.stroke();
    }
    for (let x = 64; x < 512; x += 128) {
      ctx.fillStyle = '#233354';
      ctx.beginPath();
      ctx.arc(x, 48, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd978';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x, 48, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff0b8';
      ctx.beginPath();
      ctx.arc(x, 48, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Shared Cakraloka Crest / Logo Engraving Slot Texture.
 * Updating this single generator updates ALL 5 exterior/interior logo carvings once Tahap 0 Logo is finalized!
 */
function createCakralokaCrestTexture(variant: 'medallion' | 'plaque' | 'plaza'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = variant === 'plaza' ? 512 : 256;
  canvas.height = variant === 'plaque' ? 128 : canvas.width;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const w = canvas.width;
    const h = canvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;

    if (variant === 'plaza') {
      ctx.fillStyle = '#efe5d1';
      ctx.fillRect(0, 0, w, h);

      // Outer stone compass rings
      ctx.strokeStyle = '#d4a346';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, 226, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#324873';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 198, 0, Math.PI * 2);
      ctx.stroke();

      // 8-point celestial Cakra compass star
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const longR = i % 2 === 0 ? 190 : 140;
        ctx.fillStyle = i % 2 === 0 ? '#e3b34c' : '#4a6494';
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * longR, cy + Math.sin(a) * longR);
        ctx.lineTo(cx + Math.cos(a + 0.16) * 48, cy + Math.sin(a + 0.16) * 48);
        ctx.lineTo(cx + Math.cos(a - 0.16) * 48, cy + Math.sin(a - 0.16) * 48);
        ctx.closePath();
        ctx.fill();
      }

      // Inner Cakraloka emblem core
      ctx.fillStyle = '#233354';
      ctx.beginPath();
      ctx.arc(cx, cy, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffe085';
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.strokeStyle = '#8ef0ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.stroke();
    } else if (variant === 'plaque') {
      ctx.fillStyle = '#7b4b24';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#eab84a';
      ctx.lineWidth = 8;
      ctx.strokeRect(8, 8, w - 16, h - 16);

      // Left & right carved cloud waves
      ctx.strokeStyle = '#f7d683';
      ctx.lineWidth = 3;
      for (const sx of [44, w - 44]) {
        ctx.beginPath();
        ctx.arc(sx, cy, 20, Math.PI * 0.2, Math.PI * 1.8);
        ctx.stroke();
      }

      // Center Cakra Crest Emblem
      ctx.fillStyle = '#233354';
      ctx.beginPath();
      ctx.arc(cx, cy, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd978';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.strokeStyle = '#8ef0ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff0b8';
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#8c572b';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#eab84a';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, w - 20, h - 20);

      // Circular Cakra Crest
      ctx.fillStyle = '#233354';
      ctx.beginPath();
      ctx.arc(cx, cy, 84, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd978';
      ctx.lineWidth = 8;
      ctx.stroke();

      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.strokeStyle = '#ffd978';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38);
        ctx.lineTo(cx + Math.cos(a) * 74, cy + Math.sin(a) * 74);
        ctx.stroke();
      }

      ctx.strokeStyle = '#8ceeff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTatamiTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#e5dda8';
    ctx.fillRect(0, 0, 512, 384);
    // Subtle woven rush grain
    ctx.strokeStyle = 'rgba(155, 140, 86, 0.24)';
    ctx.lineWidth = 1;
    for (let y = 0; y < 384; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    // 6-mat indigo borders (heri)
    ctx.strokeStyle = '#304775';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 502, 374);
    ctx.beginPath();
    ctx.moveTo(171, 0);
    ctx.lineTo(171, 384);
    ctx.moveTo(341, 0);
    ctx.lineTo(341, 384);
    ctx.moveTo(0, 192);
    ctx.lineTo(512, 192);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDualMonitorTexture(kind: 'workspace' | 'visualizer'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 160);
    if (kind === 'workspace') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(10, 10, 62, 140);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(82, 10, 164, 30);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('CAKRALOKA WORKSPACE', 92, 29);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(82, 48, 164, 102);
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(94, 62, 110, 8);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(94, 82, 134, 6);
      ctx.fillRect(94, 98, 98, 6);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(94, 120, 74, 14);
    } else {
      ctx.fillStyle = '#141e38';
      ctx.fillRect(8, 8, 240, 144);
      ctx.fillStyle = '#ffd873';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('CAKRA LO-FI · CHIME', 56, 34);
      const colors = ['#38bdf8', '#60a5fa', '#fbbf24', '#38bdf8', '#a78bfa', '#34d399', '#60a5fa'];
      const heights = [48, 76, 62, 84, 54, 70, 42];
      colors.forEach((c, idx) => {
        ctx.fillStyle = c;
        const h = heights[idx]!;
        ctx.fillRect(36 + idx * 28, 134 - h, 16, h);
      });
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPinboardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 176;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#d7af7e';
    ctx.fillRect(0, 0, 256, 176);
    ctx.strokeStyle = '#754920';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 166);

    const drawPolaroid = (x: number, y: number, bg: string, head: string, hair: string, rot: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-26, -30, 52, 64);
      ctx.fillStyle = bg;
      ctx.fillRect(-21, -25, 42, 42);
      // Cute Chibi / Character portrait placeholder (connected to Tahap 7)
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.arc(0, -6, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = head;
      ctx.beginPath();
      ctx.arc(0, -3, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3b6cb5';
      ctx.fillRect(-9, 7, 18, 10);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -27, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawPolaroid(64, 82, '#87caf7', '#ffe0bd', '#2d4575', -0.09);
    drawPolaroid(130, 92, '#ffd28a', '#ffe0bd', '#5a82c9', 0.06);
    drawPolaroid(194, 78, '#c5ebae', '#ffe0bd', '#242b3d', 0.11);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTokonomaScrollTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#324873';
    ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = '#fbf6ec';
    ctx.fillRect(14, 24, 100, 208);

    // Golden sun + misty mountain + floating island ink painting
    ctx.fillStyle = '#f4c05c';
    ctx.beginPath();
    ctx.arc(76, 82, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#4c6591';
    ctx.beginPath();
    ctx.moveTo(14, 198);
    ctx.quadraticCurveTo(56, 134, 114, 188);
    ctx.lineTo(114, 232);
    ctx.lineTo(14, 232);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#89a7cf';
    ctx.beginPath();
    ctx.ellipse(64, 148, 36, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// =============================================================================
// Walkable Surface & Multi-Level Floor Sampler for Pulau Utama Estate (Ø 44m)
// =============================================================================

export interface WalkSample {
  walkable: boolean;
  y: number;
  insideHouse: boolean;
  floorLevel: 0 | 1 | 2 | 3;
}

/**
 * Computes exact walkable height and wall collision for Pulau Utama Estate (Ø 44m)
 * across Lower Terrace (0.0m), Upper Terrace (+1.2m), Stepping Stones (+1.24m),
 * Floor 1 & Sayap Kaca (+1.6m), Wide Stairs (+1.6->+4.8m), Floor 2 & Balcony (+4.8m),
 * and Menara Lonceng A3 (+8.2m).
 */
export function samplePulauUtamaGround(
  x: number,
  z: number,
  currentY: number,
): WalkSample {
  const dist = Math.hypot(x, z);
  if (dist > 21.15) {
    return { walkable: false, y: currentY, insideHouse: false, floorLevel: 0 };
  }

  // --- LEVEL 2.5: MENARA LONCENG A3 (+8.2m) & TOWER STAIRS (+4.8m -> +8.2m) ---
  const inTowerDeck = x >= 0.75 && x <= 4.05 && z >= -7.65 && z <= -4.35;
  const inTowerStair = x >= 2.15 && x <= 3.35 && z >= -7.5 && z <= -4.4;

  if (currentY >= 6.4) {
    if (inTowerStair && z > -5.1) {
      const t = THREE.MathUtils.clamp((-4.4 - z) / 2.6, 0, 1);
      return { walkable: true, y: 4.8 + t * 3.4, insideHouse: true, floorLevel: 3 };
    }
    if (inTowerDeck) {
      // Avoid clipping straight through center hanging bell shaft? Bell hangs overhead so full floor is walkable!
      return { walkable: true, y: 8.2, insideHouse: true, floorLevel: 3 };
    }
    return { walkable: false, y: currentY, insideHouse: true, floorLevel: 3 };
  }

  // Climbing up or down Tower Stairs from Floor 2
  if (currentY >= 4.2 && inTowerStair && z <= -4.55) {
    const t = THREE.MathUtils.clamp((-4.55 - z) / 2.55, 0, 1);
    return { walkable: true, y: 4.8 + t * 3.4, insideHouse: true, floorLevel: t > 0.75 ? 3 : 2 };
  }

  // --- LEVEL 2: FLOOR 2 ROOMS & BALCONY (+4.8m) + MAIN STAIRS (+1.6m -> +4.8m) ---
  const inMainStair = x >= -0.45 && x <= 2.95 && z >= -7.85 && z <= -5.85;
  const inFloor2Rooms = x >= -7.45 && x <= 3.05 && z >= -7.85 && z <= -1.55;
  const inBalcony = x >= -2.45 && x <= 3.25 && z >= -1.55 && z <= 0.45;

  if (currentY >= 3.25) {
    if (inMainStair) {
      const t = THREE.MathUtils.clamp((x - -0.35) / 2.95, 0, 1);
      return { walkable: true, y: 1.6 + t * 3.2, insideHouse: true, floorLevel: t > 0.5 ? 2 : 1 };
    }
    if (inFloor2Rooms) {
      // Keep simple interior divider opening between Bedroom (x < -2.4) and PC/Landing (x > -2.4)
      const hitsDivider =
        Math.abs(x - -2.4) < 0.22 && (z < -6.2 || z > -3.4);
      if (hitsDivider) {
        return { walkable: false, y: currentY, insideHouse: true, floorLevel: 2 };
      }
      return { walkable: true, y: 4.8, insideHouse: true, floorLevel: 2 };
    }
    if (inBalcony) {
      return { walkable: true, y: 4.8, insideHouse: false, floorLevel: 2 };
    }
    return { walkable: false, y: currentY, insideHouse: true, floorLevel: 2 };
  }

  // Climbing up Main Stairs from Floor 1 (enter from West side x ~ -0.35)
  if (currentY >= 1.4 && inMainStair && x >= -0.45 && x <= 2.8) {
    const t = THREE.MathUtils.clamp((x - -0.35) / 2.95, 0, 1);
    const stairY = 1.6 + t * 3.2;
    if (Math.abs(stairY - currentY) < 1.25) {
      return { walkable: true, y: stairY, insideHouse: true, floorLevel: t > 0.55 ? 2 : 1 };
    }
  }

  // --- LEVEL 1: HOUSE INTERIOR, SAYAP KACA A2 & WRAP-AROUND ENGAWA (+1.6m) ---
  const inMainHouseL1 = x >= -8.05 && x <= 3.25 && z >= -8.25 && z <= -0.55;
  const inSayapKaca = x >= 3.25 && x <= 8.25 && z >= -6.85 && z <= -0.95;
  const inEngawa = x >= -9.35 && x <= 3.95 && z >= -9.5 && z <= 1.18;

  if (inMainHouseL1) {
    return { walkable: true, y: 1.6, insideHouse: true, floorLevel: 1 };
  }
  if (inSayapKaca) {
    return { walkable: true, y: 1.6, insideHouse: true, floorLevel: 1 };
  }
  if (inEngawa) {
    return { walkable: true, y: 1.6, insideHouse: false, floorLevel: 1 };
  }

  // Exterior House Steps (+1.20m -> +1.60m)
  const frontSteps =
    (x >= -8.0 && x <= -5.2 && z >= 1.18 && z <= 2.1) ||
    (x >= -3.8 && x <= -0.8 && z >= 1.18 && z <= 1.9);
  if (frontSteps) {
    const t = THREE.MathUtils.clamp((2.0 - z) / 0.85, 0, 1);
    return { walkable: true, y: 1.2 + t * 0.4, insideHouse: false, floorLevel: 0 };
  }
  const backSteps = x >= -3.2 && x <= 1.6 && z >= -10.5 && z <= -9.5;
  if (backSteps) {
    const t = THREE.MathUtils.clamp((z - -10.5) / 1.0, 0, 1);
    return { walkable: true, y: 1.2 + t * 0.4, insideHouse: false, floorLevel: 0 };
  }
  const eastSunroomSteps = x >= 8.25 && x <= 9.25 && z >= -4.8 && z <= -2.6;
  if (eastSunroomSteps) {
    const t = THREE.MathUtils.clamp((9.25 - x) / 1.0, 0, 1);
    return { walkable: true, y: 1.2 + t * 0.4, insideHouse: false, floorLevel: 0 };
  }

  // --- KOLAM A4 & 6 WALKABLE STEPPING STONES ---
  const inPoolA4 = x >= -7.45 && x <= 4.3 && z >= 1.35 && z <= 5.85;
  if (inPoolA4) {
    const stones: Array<[number, number, number]> = [
      [-6.5, 2.2, 1.05],
      [-2.2, 1.85, 0.95],
      [-1.35, 2.75, 0.95],
      [-0.35, 3.55, 0.95],
      [0.65, 4.3, 0.95],
      [1.55, 5.05, 0.95],
      [2.15, 5.85, 1.05],
    ];
    for (const [sx, sz, sr] of stones) {
      if (Math.hypot(x - sx, z - sz) <= sr) {
        return { walkable: true, y: 1.24, insideHouse: false, floorLevel: 0 };
      }
    }
    return { walkable: false, y: currentY, insideHouse: false, floorLevel: 0 };
  }

  // --- TWO STONE STAIRCASES BETWEEN LOWER TERRACE (0.0m) AND UPPER TERRACE (+1.20m) ---
  const onWestStairs = x >= -11.0 && x <= -7.4 && z >= 6.1 && z <= 9.2;
  if (onWestStairs) {
    const t = THREE.MathUtils.clamp((9.2 - z) / 3.1, 0, 1);
    return { walkable: true, y: t * 1.2, insideHouse: false, floorLevel: 0 };
  }
  const onEastStairs = x >= 8.0 && x <= 11.4 && z >= 6.1 && z <= 9.2;
  if (onEastStairs) {
    const t = THREE.MathUtils.clamp((9.2 - z) / 3.1, 0, 1);
    return { walkable: true, y: t * 1.2, insideHouse: false, floorLevel: 0 };
  }

  // --- UPPER TERRACE & TAMAN BELAKANG 11m (+1.20m) ---
  if (z <= 6.35) {
    // Prevent clipping straight into Sayap Kaca solid outer corner post zone from outside
    if (x >= 3.25 && x <= 8.35 && z >= -7.1 && z <= -0.8) {
      return { walkable: false, y: currentY, insideHouse: false, floorLevel: 0 };
    }
    return { walkable: true, y: 1.2, insideHouse: false, floorLevel: 0 };
  }

  // --- LOWER TERRACE (0.0m): WOODEN FOOTBRIDGE, STREAM, ALUN-ALUN & PERGOLA ---
  // Arched tiny wooden footbridge across lower stream
  const onFootbridge = x >= -0.4 && x <= 3.6 && z >= 10.6 && z <= 13.0;
  if (onFootbridge) {
    const u = THREE.MathUtils.clamp((x - -0.4) / 4.0, 0, 1);
    return {
      walkable: true,
      y: 0.14 + Math.sin(u * Math.PI) * 0.42,
      insideHouse: false,
      floorLevel: 0,
    };
  }

  // Avoid stepping straight into the lower stream channel (except on the footbridge above)
  const streamCenterX =
    4.3 - THREE.MathUtils.clamp((z - 6.4) / 15.0, 0, 1) * 4.7 + Math.sin((z - 6.4) * 0.32) * 0.65;
  if (z >= 6.35 && Math.abs(x - streamCenterX) < 1.05) {
    return { walkable: false, y: currentY, insideHouse: false, floorLevel: 0 };
  }

  // Avoid clipping straight into floating crystal pedestal center in Alun-Alun
  if (Math.hypot(x - 9.2, z - 12.2) < 1.15) {
    return { walkable: false, y: currentY, insideHouse: false, floorLevel: 0 };
  }

  // Retaining wall lip buffer (prevent jumping off 1.2m wall except via stairs)
  if (z > 6.35 && z < 7.15 && currentY > 0.75) {
    return { walkable: false, y: currentY, insideHouse: false, floorLevel: 0 };
  }

  return { walkable: true, y: 0.04, insideHouse: false, floorLevel: 0 };
}

// =============================================================================
// Main Builder: Pulau Utama Estate ("Rumahku") Ø 44m
// =============================================================================

export function createPulauUtamaEstate(): PulauUtamaInstance {
  const group = new THREE.Group();
  group.name = 'PulauUtamaEstate44m';

  const pickables: THREE.Object3D[] = [];
  const cameraColliders: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];
  const lanternMats: THREE.MeshToonMaterial[] = [];
  const swayingFoliage: Array<{ obj: THREE.Object3D; phase: number; amp: number }> = [];
  const floatingItems: Array<{ obj: THREE.Object3D; baseY: number; amp: number; speed: number; phase: number }> = [];
  const rotatingItems: Array<{ obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }> = [];
  const steamPuffs: Array<{ mesh: THREE.Mesh; baseY: number; phase: number; speed: number }> = [];
  const koiFish: Array<{ group: THREE.Group; cx: number; cz: number; rx: number; rz: number; speed: number; phase: number }> = [];
  const waterfallStreaks: Array<{ mesh: THREE.Mesh; baseY: number; span: number; speed: number; phase: number }> = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    disposables.push(t);
    return t;
  };

  const setPick = (obj: THREE.Object3D, action: PickAction): void => {
    obj.traverse((node) => {
      if (node instanceof THREE.Mesh && !node.userData.isAnimeOutline) {
        node.userData.pickAction = action;
        pickables.push(node);
      }
    });
  };

  const addWallCollider = (mesh: THREE.Mesh): void => {
    cameraColliders.push(mesh);
  };

  // ---------------------------------------------------------------------------
  // Locked Modern Anime Material Palette (Detail 1..3)
  // ---------------------------------------------------------------------------
  const grassMainMat = trackMat(createAnimeToonMaterial({ color: '#64b861', steps: 4 }));
  const grassBrightMat = trackMat(createAnimeToonMaterial({ color: '#82cf72', steps: 4 }));
  const rockLightMat = trackMat(createAnimeToonMaterial({ color: '#7d768a', steps: 3 }));
  const rockDarkMat = trackMat(createAnimeToonMaterial({ color: '#565066', steps: 3 }));
  const rockVolcanicMat = trackMat(createAnimeToonMaterial({ color: '#3b414d', steps: 3 }));
  const mossMat = trackMat(createAnimeToonMaterial({ color: '#4ea152', steps: 3 }));
  const stoneWallMat = trackMat(createAnimeToonMaterial({ color: '#a89f91', steps: 4 }));
  const stonePathMat = trackMat(createAnimeToonMaterial({ color: '#ded6c5', steps: 4 }));
  const slateFloorMat = trackMat(createAnimeToonMaterial({ color: '#4d5461', steps: 3 }));

  const cedarMat = trackMat(createAnimeToonMaterial({ color: '#b67b48', steps: 4 }));
  const cedarDarkMat = trackMat(createAnimeToonMaterial({ color: '#85532b', steps: 4 }));
  const cedarLightMat = trackMat(createAnimeToonMaterial({ color: '#d49d65', steps: 4 }));
  const hinokiMat = trackMat(createAnimeToonMaterial({ color: '#dea96c', steps: 4 }));
  const plasterMat = trackMat(createAnimeToonMaterial({ color: '#f6efe2', steps: 4 }));
  const plasterInnerMat = trackMat(createAnimeToonMaterial({ color: '#f2e8d7', steps: 4 }));
  const roofIndigoMat = trackMat(createAnimeToonMaterial({ color: '#324873', steps: 4 }));
  const roofRidgeMat = trackMat(createAnimeToonMaterial({ color: '#6f85ad', steps: 3 }));
  const ironDarkMat = trackMat(createAnimeToonMaterial({ color: '#2e3440', steps: 3 }));
  const bronzeGoldMat = trackMat(
    createAnimeToonMaterial({
      color: '#eab84a',
      emissive: '#8f5e12',
      emissiveIntensity: 0.25,
      steps: 4,
    }),
  );

  // Transparent Clear Glass (Two-Way Sightlines: look outside from inside & vice versa!)
  const clearGlassMat = trackMat(
    createAnimeToonMaterial({
      color: '#9ce2f8',
      emissive: '#ffc56b',
      emissiveIntensity: 0.04,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      steps: 3,
    }),
  );

  const sheerCurtainMat = trackMat(
    createAnimeToonMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
      depthWrite: false,
      steps: 3,
    }),
  );

  const waterSurfaceMat = trackMat(
    createAnimeToonMaterial({
      color: '#4fc6e6',
      emissive: '#1e6e8f',
      emissiveIntensity: 0.24,
      transparent: true,
      opacity: 0.84,
      side: THREE.DoubleSide,
      depthWrite: false,
      steps: 3,
    }),
  );

  const onsenWaterMat = trackMat(
    createAnimeToonMaterial({
      color: '#67dce8',
      emissive: '#22879e',
      emissiveIntensity: 0.34,
      transparent: true,
      opacity: 0.88,
      steps: 3,
    }),
  );

  const foamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#eefbff',
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
  );

  const steamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  );

  const warmLampMat = trackMat(
    createAnimeToonMaterial({
      color: '#fff4cc',
      emissive: '#ffc25c',
      emissiveIntensity: 0.45,
      steps: 3,
    }),
  );
  lanternMats.push(warmLampMat);

  const mirrorPaneMat = trackMat(
    createAnimeToonMaterial({
      color: '#dcf5ff',
      emissive: '#8cc9ff',
      emissiveIntensity: 0.32,
      steps: 3,
    }),
  );

  const fabricIndigoMat = trackMat(createAnimeToonMaterial({ color: '#3b588f', steps: 3 }));
  const fabricSkyMat = trackMat(createAnimeToonMaterial({ color: '#6b93d6', steps: 3 }));
  const fabricCreamMat = trackMat(createAnimeToonMaterial({ color: '#f5ede0', steps: 3 }));
  const fabricPinkMat = trackMat(createAnimeToonMaterial({ color: '#eba6ba', steps: 3 }));
  const ceramicWhiteMat = trackMat(createAnimeToonMaterial({ color: '#faf6ef', steps: 3 }));
  const bambooMat = trackMat(createAnimeToonMaterial({ color: '#4d9c4b', steps: 3 }));
  const bambooLightMat = trackMat(createAnimeToonMaterial({ color: '#6eb863', steps: 3 }));

  const sakuraDarkMat = trackMat(createAnimeToonMaterial({ color: '#e688ab', steps: 3 }));
  const sakuraLightMat = trackMat(createAnimeToonMaterial({ color: '#ffc2d7', steps: 3 }));
  const mapleRedMat = trackMat(createAnimeToonMaterial({ color: '#d9483b', steps: 3 }));
  const mapleOrangeMat = trackMat(createAnimeToonMaterial({ color: '#f2704b', steps: 3 }));
  const pineDarkMat = trackMat(createAnimeToonMaterial({ color: '#2f7a4a', steps: 3 }));
  const pineMidMat = trackMat(createAnimeToonMaterial({ color: '#4ba35e', steps: 3 }));

  const crystalCoreMat = trackMat(
    createAnimeToonMaterial({
      color: '#8cf4ff',
      emissive: '#38c8ff',
      emissiveIntensity: 0.72,
      steps: 3,
    }),
  );

  // Procedural Textured Materials (Carvings, Logo Slots, Tatami, Monitors, Pinboard, Plaza)
  const carvingTex = trackTex(createCakraWaveCarvingTexture());
  carvingTex.repeat.set(3, 1);
  const carvingFriezeMat = trackMat(createAnimeToonMaterial({ color: '#ffffff', map: carvingTex, steps: 4 }));

  const plaqueTex = trackTex(createCakralokaCrestTexture('plaque'));
  const plaqueMat = trackMat(createAnimeToonMaterial({ color: '#ffffff', map: plaqueTex, steps: 4 }));

  const medallionTex = trackTex(createCakralokaCrestTexture('medallion'));
  const medallionMat = trackMat(createAnimeToonMaterial({ color: '#ffffff', map: medallionTex, steps: 4 }));

  const plazaTex = trackTex(createCakralokaCrestTexture('plaza'));
  const plazaCompassMat = trackMat(createAnimeToonMaterial({ color: '#ffffff', map: plazaTex, steps: 4 }));

  const tatamiTex = trackTex(createTatamiTexture());
  const tatamiMat = trackMat(createAnimeToonMaterial({ color: '#ffffff', map: tatamiTex, steps: 4 }));

  const monitor1Tex = trackTex(createDualMonitorTexture('workspace'));
  const monitor1Mat = trackMat(new THREE.MeshBasicMaterial({ map: monitor1Tex }));
  const monitor2Tex = trackTex(createDualMonitorTexture('visualizer'));
  const monitor2Mat = trackMat(new THREE.MeshBasicMaterial({ map: monitor2Tex }));

  const pinboardTex = trackTex(createPinboardTexture());
  const pinboardMat = trackMat(createAnimeToonMaterial({ color: '#ffffff', map: pinboardTex, steps: 3 }));

  const scrollTex = trackTex(createTokonomaScrollTexture());
  const scrollMat = trackMat(createAnimeToonMaterial({ color: '#ffffff', map: scrollTex, steps: 3 }));

  // ===========================================================================
  // 1. SCULPTED FLOATING ESTATE BASE (Ø 44m, Two-Tiered Terrain + Cliff Mass)
  // ===========================================================================
  const terrainGroup = new THREE.Group();
  terrainGroup.name = 'PulauUtamaTerrain';
  group.add(terrainGroup);

  // Underside tapered cliff rock mass
  const cliffGeo = trackGeo(new THREE.CylinderGeometry(ESTATE_RADIUS * 0.96, 3.2, 19.5, 18, 4));
  const cliffPos = cliffGeo.attributes.position!;
  for (let i = 0; i < cliffPos.count; i++) {
    const vx = cliffPos.getX(i);
    const vy = cliffPos.getY(i);
    const vz = cliffPos.getZ(i);
    if (vy < 7.5) {
      const a = Math.atan2(vz, vx);
      const ridge = 1 + Math.sin(a * 5 + 0.7) * 0.1 + Math.cos(a * 7 - vy * 0.25) * 0.06;
      cliffPos.setX(i, vx * ridge);
      cliffPos.setZ(i, vz * ridge);
    }
  }
  cliffGeo.computeVertexNormals();
  const cliffMesh = new THREE.Mesh(cliffGeo, rockLightMat);
  cliffMesh.position.y = -10.1;
  cliffMesh.castShadow = true;
  cliffMesh.receiveShadow = true;
  addAnimeOutline(cliffMesh, 1.018);
  terrainGroup.add(cliffMesh);

  // Deep central stalactite rock tip
  const tipGeo = trackGeo(new THREE.ConeGeometry(4.8, 7.5, 8));
  tipGeo.rotateX(Math.PI);
  const tipMesh = new THREE.Mesh(tipGeo, rockDarkMat);
  tipMesh.position.y = -21.8;
  terrainGroup.add(tipMesh);

  // Orbiting underside rock fragments
  const fragGeo = trackGeo(new THREE.DodecahedronGeometry(1.15, 0));
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI * 2) / 6 + 0.35;
    const rad = ESTATE_RADIUS * (0.86 + (i % 2) * 0.12);
    const fy = -7.5 - (i % 3) * 3.4;
    const frag = new THREE.Mesh(fragGeo, i % 2 === 0 ? rockDarkMat : rockLightMat);
    frag.position.set(Math.cos(a) * rad, fy, Math.sin(a) * rad);
    frag.scale.setScalar(0.65 + (i % 3) * 0.32);
    frag.rotation.set(i * 0.8, a, i * 0.4);
    terrainGroup.add(frag);
    floatingItems.push({ obj: frag, baseY: fy, amp: 0.38, speed: 0.72 + i * 0.09, phase: a });
  }

  // Lower Terrace Full Grass Disk (Y = 0.0m, Radius = 22.0m)
  const lowerDiskGeo = trackGeo(new THREE.CylinderGeometry(ESTATE_RADIUS, ESTATE_RADIUS * 0.96, 0.9, 44));
  const lowerDisk = new THREE.Mesh(lowerDiskGeo, grassMainMat);
  lowerDisk.position.y = -0.45;
  lowerDisk.receiveShadow = true;
  lowerDisk.castShadow = true;
  terrainGroup.add(lowerDisk);

  // Stone Rim Accent Around Outer Cliff Edge
  const rimTorusGeo = trackGeo(new THREE.TorusGeometry(ESTATE_RADIUS - 0.35, 0.28, 8, 56));
  rimTorusGeo.rotateX(Math.PI / 2);
  const rimTorus = new THREE.Mesh(rimTorusGeo, stoneWallMat);
  rimTorus.position.y = -0.08;
  rimTorus.receiveShadow = true;
  terrainGroup.add(rimTorus);

  // Upper Terrace Sculpted Half-Disk (Z <= +6.35m, Elevasi Y = +1.20m)
  const upperShape = new THREE.Shape();
  const upperR = ESTATE_RADIUS - 0.75;
  const wallZ = 6.35;
  const edgeX = Math.sqrt(Math.max(1, upperR * upperR - wallZ * wallZ));
  const startA = Math.atan2(wallZ, edgeX);
  // Build shape in 2D (x, y) where shape Y maps to -Z when rotated -PI/2 around X
  upperShape.moveTo(-edgeX, -wallZ);
  upperShape.lineTo(edgeX, -wallZ);
  upperShape.absarc(0, 0, upperR, -startA, Math.PI + startA, false);
  upperShape.closePath();

  const upperExtrudeGeo = trackGeo(
    new THREE.ExtrudeGeometry(upperShape, {
      depth: 1.2,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.14,
      bevelSegments: 2,
      curveSegments: 36,
    }),
  );
  upperExtrudeGeo.rotateX(-Math.PI / 2);
  const upperTerrace = new THREE.Mesh(upperExtrudeGeo, grassBrightMat);
  upperTerrace.position.y = -0.08;
  upperTerrace.receiveShadow = true;
  upperTerrace.castShadow = true;
  terrainGroup.add(upperTerrace);

  // Natural Stone Retaining Wall Face along Z = +6.42m (left, center, right segments leaving gaps for stairs & mini waterfall)
  const buildWallSegment = (x1: number, x2: number) => {
    const w = x2 - x1;
    const wallMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 1.24, 0.55)), stoneWallMat);
    wallMesh.position.set((x1 + x2) * 0.5, 0.62, 6.45);
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    terrainGroup.add(wallMesh);
  };
  buildWallSegment(-edgeX + 0.3, -10.9);
  buildWallSegment(-7.5, 3.6);
  buildWallSegment(5.0, 8.1);
  buildWallSegment(11.3, edgeX - 0.3);

  // West & East Stone Staircases connecting Lower Terrace (0.0m) <-> Upper Terrace (+1.20m)
  const buildStoneStairs = (centerX: number) => {
    const steps = 6;
    const stepGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.22, 0.54));
    for (let i = 0; i < steps; i++) {
      const mesh = new THREE.Mesh(stepGeo, stonePathMat);
      mesh.position.set(centerX, 0.11 + i * 0.2, 8.95 - i * 0.48);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      terrainGroup.add(mesh);
    }
    // Side stone cheeks
    const cheekGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.95, 3.1));
    for (const sx of [-1.72, 1.72]) {
      const cheek = new THREE.Mesh(cheekGeo, stoneWallMat);
      cheek.position.set(centerX + sx, 0.55, 7.75);
      cheek.rotation.x = 0.34;
      cheek.castShadow = true;
      terrainGroup.add(cheek);
    }
  };
  buildStoneStairs(-9.2);
  buildStoneStairs(9.7);

  // ===========================================================================
  // 2. SINGLE WATER SYSTEM: KOLAM A4 + KOI + MINI WATERFALL + STREAM + CLIFF FALLS
  // ===========================================================================
  const waterGroup = new THREE.Group();
  waterGroup.name = 'PulauUtamaWaterSystem';
  group.add(waterGroup);

  // Pool A4 Dark Teal Basin + Shimmering Turquoise Surface right under Front Engawa
  const poolBasin = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(12.2, 0.24, 4.7)),
    trackMat(createAnimeToonMaterial({ color: '#1b647d', steps: 3 })),
  );
  poolBasin.position.set(-1.55, 1.09, 3.6);
  poolBasin.receiveShadow = true;
  waterGroup.add(poolBasin);

  const poolWater = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(11.9, 4.45)), waterSurfaceMat);
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(-1.55, 1.255, 3.6);
  waterGroup.add(poolWater);

  // Natural stone coping border around Pool A4
  const poolBorderGeoH = trackGeo(new THREE.BoxGeometry(12.4, 0.16, 0.34));
  const poolBorderFront = new THREE.Mesh(poolBorderGeoH, stoneWallMat);
  poolBorderFront.position.set(-1.55, 1.275, 5.92);
  waterGroup.add(poolBorderFront);

  const poolBorderGeoV = trackGeo(new THREE.BoxGeometry(0.34, 0.16, 4.8));
  for (const bx of [-7.65, 4.55]) {
    const b = new THREE.Mesh(poolBorderGeoV, stoneWallMat);
    b.position.set(bx, 1.275, 3.6);
    waterGroup.add(b);
  }

  // 7 Walkable Flat Natural Stepping Stones A4 across the Pool
  const stepStoneGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.76, 0.18, 9));
  const steppingCoords: Array<[number, number, number]> = [
    [-6.5, 2.2, 1.2],
    [-2.2, 1.85, 1.05],
    [-1.35, 2.75, 1.0],
    [-0.35, 3.55, 1.08],
    [0.65, 4.3, 1.0],
    [1.55, 5.05, 1.04],
    [2.15, 5.85, 1.12],
  ];
  for (const [sx, sz, scale] of steppingCoords) {
    const stone = new THREE.Mesh(stepStoneGeo, stonePathMat);
    stone.position.set(sx, 1.23, sz);
    stone.scale.set(scale, 1, scale * 0.84);
    stone.rotation.y = sx * 0.7;
    stone.castShadow = true;
    stone.receiveShadow = true;
    waterGroup.add(stone);
  }

  // 5 Swimming Anime Koi Fish inside Pool A4
  const koiColors = ['#f97316', '#facc15', '#ef4444', '#fb923c', '#ffffff'];
  const koiBodyGeo = trackGeo(new THREE.SphereGeometry(0.14, 8, 8));
  koiBodyGeo.scale(0.65, 0.55, 1.85);
  const koiTailGeo = trackGeo(new THREE.ConeGeometry(0.09, 0.22, 4));
  koiTailGeo.rotateX(Math.PI / 2);

  koiColors.forEach((hex, idx) => {
    const kGroup = new THREE.Group();
    const kMat = trackMat(createAnimeToonMaterial({ color: hex, steps: 3 }));
    const body = new THREE.Mesh(koiBodyGeo, kMat);
    const tail = new THREE.Mesh(koiTailGeo, kMat);
    tail.position.z = -0.24;
    kGroup.add(body, tail);
    kGroup.position.set(-2.0 + idx * 1.4, 1.245, 3.6);
    waterGroup.add(kGroup);
    koiFish.push({
      group: kGroup,
      cx: -3.2 + idx * 1.55,
      cz: 3.55 + (idx % 2 === 0 ? 0.35 : -0.35),
      rx: 1.4 + (idx % 3) * 0.35,
      rz: 0.95 + (idx % 2) * 0.28,
      speed: 0.48 + idx * 0.08,
      phase: idx * 1.35,
    });
  });

  // Mini Terrace Waterfall (Right side of Pool A4 -> Lower Stream)
  const miniFallMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.38, 1.35, 0.22)), waterSurfaceMat);
  miniFallMesh.position.set(4.3, 0.62, 6.28);
  miniFallMesh.rotation.x = 0.22;
  waterGroup.add(miniFallMesh);

  const miniFoam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.15, 0.14, 14)), foamMat);
  miniFoam.position.set(4.3, 0.08, 6.7);
  waterGroup.add(miniFoam);

  // Winding Lower Terrace Stream (from Mini Waterfall Z=6.5 -> Front Cliff Z=21.4)
  const streamPts: THREE.Vector3[] = [];
  for (let s = 0; s <= 18; s++) {
    const z = 6.5 + (s / 18) * 14.9;
    const x = 4.3 - (s / 18) * 4.7 + Math.sin((z - 6.4) * 0.32) * 0.65;
    streamPts.push(new THREE.Vector3(x, 0.03, z));
  }
  const streamCurve = new THREE.CatmullRomCurve3(streamPts);
  const streamTubeGeo = trackGeo(new THREE.TubeGeometry(streamCurve, 32, 0.98, 8, false));
  streamTubeGeo.scale(1, 0.08, 1);
  const streamMesh = new THREE.Mesh(streamTubeGeo, waterSurfaceMat);
  waterGroup.add(streamMesh);

  // Stream Bank Pebbles & Mossy Boulders
  const bankRockGeo = trackGeo(new THREE.DodecahedronGeometry(0.46, 0));
  for (let i = 1; i < 17; i += 2) {
    const pt = streamCurve.getPoint(i / 18);
    if (pt.z > 10.3 && pt.z < 13.3) continue; // Keep footbridge approaches clear
    for (const side of [-1, 1]) {
      const rock = new THREE.Mesh(bankRockGeo, side > 0 ? rockLightMat : rockVolcanicMat);
      rock.position.set(pt.x + side * 1.15, 0.18, pt.z);
      rock.scale.set(1.1, 0.72, 1.0);
      rock.rotation.set(i, side, i * 0.4);
      rock.castShadow = true;
      waterGroup.add(rock);
    }
  }

  // Charming Arched Wooden Footbridge (Jembatan Kayu Mungil) over Lower Stream
  const footbridgeGroup = new THREE.Group();
  footbridgeGroup.position.set(1.6, 0.05, 11.8);
  const bridgePlankGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.12, 2.25));
  for (let p = 0; p < 9; p++) {
    const u = p / 8;
    const px = -1.9 + u * 3.8;
    const py = Math.sin(u * Math.PI) * 0.42 + 0.1;
    const plank = new THREE.Mesh(bridgePlankGeo, p % 2 === 0 ? cedarMat : cedarLightMat);
    plank.position.set(px, py, 0);
    plank.rotation.z = Math.cos(u * Math.PI) * 0.24;
    plank.castShadow = true;
    plank.receiveShadow = true;
    footbridgeGroup.add(plank);
  }
  const bPostGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.78, 0.12));
  for (const bz of [-1.05, 1.05]) {
    for (const bx of [-1.75, 0, 1.75]) {
      const post = new THREE.Mesh(bPostGeo, cedarDarkMat);
      post.position.set(bx, bx === 0 ? 0.88 : 0.55, bz);
      post.castShadow = true;
      footbridgeGroup.add(post);
    }
    const railCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-1.8, 0.92, bz),
      new THREE.Vector3(0, 1.32, bz),
      new THREE.Vector3(1.8, 0.92, bz),
    );
    const railMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(railCurve, 14, 0.055, 6, false)), cedarDarkMat);
    footbridgeGroup.add(railMesh);
  }
  waterGroup.add(footbridgeGroup);

  // 1 Dramatic Front Cliff Waterfall (Z = +21.55m, cascading down -20m into sky mist!)
  const cliffFallMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.45, 20.0)), waterSurfaceMat);
  cliffFallMesh.position.set(-0.4, -9.9, 21.65);
  waterGroup.add(cliffFallMesh);

  const streakGeo = trackGeo(new THREE.PlaneGeometry(0.32, 3.2));
  for (let s = 0; s < 6; s++) {
    const streak = new THREE.Mesh(streakGeo, foamMat);
    streak.position.set(-1.1 + s * 0.44, -2 - s * 2.8, 21.74);
    waterGroup.add(streak);
    waterfallStreaks.push({
      mesh: streak,
      baseY: -0.4,
      span: 18.5,
      speed: 5.5 + (s % 3) * 1.1,
      phase: s * 3.1,
    });
  }
  // Crest Foam at Front Cliff Lip
  const cliffMistGeo = trackGeo(new THREE.SphereGeometry(0.85, 10, 10));
  for (let m = 0; m < 4; m++) {
    const mist = new THREE.Mesh(cliffMistGeo, steamMat);
    mist.position.set(-1.05 + m * 0.7, -0.35 - (m % 2) * 0.35, 21.75);
    waterGroup.add(mist);
    steamPuffs.push({ mesh: mist, baseY: -0.35, phase: m * 1.5, speed: 1.4 });
  }

  // ===========================================================================
  // 3. ALUN-ALUN KOMPAS INTI CAKRA (Front-Right Lower Terrace: X=+9.2, Z=+12.2)
  // ===========================================================================
  const plazaGroup = new THREE.Group();
  plazaGroup.name = 'AlunAlunIntiCakra';
  plazaGroup.position.set(9.2, 0.02, 12.2);
  group.add(plazaGroup);

  const plazaSlab = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(4.5, 4.75, 0.16, 36)),
    stonePathMat,
  );
  plazaSlab.position.y = 0.08;
  plazaSlab.receiveShadow = true;
  plazaGroup.add(plazaSlab);

  // Carved Compass & Reserved Official Logo Emblem Disk (Slot 5!)
  const plazaEmblem = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(4.15, 36)), plazaCompassMat);
  plazaEmblem.rotation.x = -Math.PI / 2;
  plazaEmblem.position.y = 0.175;
  plazaEmblem.receiveShadow = true;
  plazaGroup.add(plazaEmblem);

  // Pedestal + Floating Cakra Core Crystal & Dual Orbiting Gold Rings (Clickable -> Open Map!)
  const dais = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.25, 0.55, 12)), stoneWallMat);
  dais.position.y = 0.42;
  dais.castShadow = true;
  dais.receiveShadow = true;
  plazaGroup.add(dais);

  const cakraCrystal = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.62, 0)), crystalCoreMat);
  cakraCrystal.position.y = 2.45;
  cakraCrystal.scale.set(0.82, 1.45, 0.82);
  addAnimeOutline(cakraCrystal, 1.07);
  setPick(cakraCrystal, { kind: 'open-map' });
  plazaGroup.add(cakraCrystal);
  floatingItems.push({ obj: cakraCrystal, baseY: 2.45, amp: 0.24, speed: 1.5, phase: 0 });
  rotatingItems.push({ obj: cakraCrystal, axis: 'y', speed: 0.72 });

  const cakraRingA = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.48, 0.075, 10, 36)), bronzeGoldMat);
  cakraRingA.position.y = 2.45;
  setPick(cakraRingA, { kind: 'open-map' });
  plazaGroup.add(cakraRingA);
  rotatingItems.push({ obj: cakraRingA, axis: 'y', speed: 0.36 });

  const cakraRingB = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.05, 0.055, 8, 28)), bronzeGoldMat);
  cakraRingB.position.y = 2.45;
  cakraRingB.rotation.x = Math.PI * 0.32;
  plazaGroup.add(cakraRingB);
  rotatingItems.push({ obj: cakraRingB, axis: 'z', speed: -0.58 });

  // ===========================================================================
  // 4. RUMAH UTAMA A1 + SAYAP KACA A2 + MENARA LONCENG A3 (WALKABLE 3 LEVELS!)
  // ===========================================================================
  const houseGroup = new THREE.Group();
  houseGroup.name = 'RumahUtamaEstate';
  group.add(houseGroup);

  // Stone Foundation Platform under House & Engawa (+1.20m -> +1.56m)
  const houseFoundation = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.6, 0.42, 11.0)), stoneWallMat);
  houseFoundation.position.set(-2.7, 1.38, -4.2);
  houseFoundation.castShadow = true;
  houseFoundation.receiveShadow = true;
  houseGroup.add(houseFoundation);

  // Wrap-Around Wooden Engawa Deck (Y = +1.60m, X=-9.4..+4.0, Z=-9.6..+1.2)
  const engawaDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(13.4, 0.12, 10.8)), cedarLightMat);
  engawaDeck.position.set(-2.7, 1.56, -4.2);
  engawaDeck.receiveShadow = true;
  engawaDeck.castShadow = true;
  houseGroup.add(engawaDeck);

  // Entry Wooden Steps up to Engawa (Front Genkan, Front Pool, Back Garden)
  const addEntryStep = (x: number, z: number, w: number, d: number) => {
    const step = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.2, d)), cedarMat);
    step.position.set(x, 1.34, z);
    step.castShadow = true;
    step.receiveShadow = true;
    houseGroup.add(step);
  };
  addEntryStep(-6.6, 1.52, 2.5, 0.65);
  addEntryStep(-2.3, 1.48, 2.8, 0.56);
  addEntryStep(-0.8, -9.95, 4.0, 0.72);
  addEntryStep(8.75, -3.7, 0.78, 1.85);

  // Helper to build a solid plaster wall segment with optional collider & exterior Cakra-Wave frieze
  const buildWall = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material = plasterMat,
    collide = true,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    houseGroup.add(m);
    if (collide) addWallCollider(m);
    return m;
  };

  // --- FLOOR 1 EXTERIOR WALLS (Y = 1.60 .. 4.80, Ceiling height = 3.20m!) ---
  const l1FloorY = 1.6;
  const l1H = 3.2;
  const l1MidY = l1FloorY + l1H * 0.5; // 3.20

  // South Wall (Z = -0.4): Genkan Left + Wide 4.4m Sliding Glass Door Opening + East Wall
  buildWall(-7.8, l1MidY, -0.4, 0.8, l1H, 0.22); // Far left corner
  buildWall(-6.6, 4.35, -0.4, 1.8, 0.9, 0.22); // Header above Genkan door
  buildWall(-5.05, l1MidY, -0.4, 1.3, l1H, 0.22); // Pier between Genkan & Tatami
  buildWall(-2.2, 4.42, -0.4, 4.5, 0.76, 0.22); // Header above Tatami sliding doors
  buildWall(1.7, l1MidY, -0.4, 3.4, l1H, 0.22); // Right front wall (Lorong)

  // Exterior Carved Cakra-Wave Frieze above Front Floor 1 Openings!
  const frontFriezeL1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.65, 0.42, 0.26)), carvingFriezeMat);
  frontFriezeL1.position.set(-2.4, 4.56, -0.38);
  houseGroup.add(frontFriezeL1);

  // Slot 1: Official Carved Cakraloka Logo Plaque Above Genkan Main Entry!
  const genkanPlaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 0.64, 0.14)), plaqueMat);
  genkanPlaque.position.set(-6.6, 4.24, -0.24);
  houseGroup.add(genkanPlaque);

  // Interactive 4-Panel Transparent Sliding Glass Doors (Ruang Tamu Tatami -> Kolam A4!)
  const slidingDoorLeft = new THREE.Group();
  const slidingDoorRight = new THREE.Group();
  const makeGlassDoorLeaf = (width: number, height: number): THREE.Group => {
    const leaf = new THREE.Group();
    const pane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width - 0.12, height - 0.14)), clearGlassMat);
    leaf.add(pane);
    const frameH = trackGeo(new THREE.BoxGeometry(width, 0.08, 0.08));
    const frameV = trackGeo(new THREE.BoxGeometry(0.08, height, 0.08));
    const topB = new THREE.Mesh(frameH, cedarDarkMat);
    topB.position.y = height * 0.5 - 0.04;
    const botB = new THREE.Mesh(frameH, cedarDarkMat);
    botB.position.y = -height * 0.5 + 0.04;
    const lB = new THREE.Mesh(frameV, cedarDarkMat);
    lB.position.x = -width * 0.5 + 0.04;
    const rB = new THREE.Mesh(frameV, cedarDarkMat);
    rB.position.x = width * 0.5 - 0.04;
    leaf.add(topB, botB, lB, rB);
    return leaf;
  };
  const doorLeafL = makeGlassDoorLeaf(2.22, 2.42);
  doorLeafL.position.set(-3.3, 2.82, -0.4);
  slidingDoorLeft.add(doorLeafL);

  const doorLeafR = makeGlassDoorLeaf(2.22, 2.42);
  doorLeafR.position.set(-1.1, 2.82, -0.4);
  slidingDoorRight.add(doorLeafR);

  setPick(slidingDoorLeft, { kind: 'toggle-doors' });
  setPick(slidingDoorRight, { kind: 'toggle-doors' });
  houseGroup.add(slidingDoorLeft, slidingDoorRight);

  // West Wall (X = -8.2): Solid with Wide Transparent Kitchen Side Window
  buildWall(-8.2, l1MidY, -1.7, 0.22, l1H, 2.6);
  buildWall(-8.2, 2.15, -5.0, 0.22, 1.1, 4.0); // Below window
  buildWall(-8.2, 4.4, -5.0, 0.22, 0.8, 4.0); // Above window
  buildWall(-8.2, l1MidY, -7.7, 0.22, l1H, 1.4);
  const westWinGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.8, 1.32)), clearGlassMat);
  westWinGlass.rotation.y = Math.PI / 2;
  westWinGlass.position.set(-8.2, 3.35, -5.0);
  houseGroup.add(westWinGlass);
  const westFriezeL1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.4, 8.05)), carvingFriezeMat);
  westFriezeL1.position.set(-8.22, 4.56, -4.4);
  houseGroup.add(westFriezeL1);

  // North Wall (Z = -8.4, facing Taman Belakang 11m): Kitchen Wide Window + Semi-Open Onsen Bamboo Lattice + Rear Door!
  buildWall(-7.8, l1MidY, -8.4, 0.8, l1H, 0.22);
  buildWall(-6.0, 2.15, -8.4, 2.8, 1.1, 0.22); // Below Kitchen window
  buildWall(-6.0, 4.4, -8.4, 2.8, 0.8, 0.22); // Above Kitchen window
  const kitchenWinGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.8, 1.32)), clearGlassMat);
  kitchenWinGlass.position.set(-6.0, 3.35, -8.4);
  houseGroup.add(kitchenWinGlass);

  buildWall(-4.2, l1MidY, -8.4, 0.8, l1H, 0.22); // Pier between Kitchen & Onsen
  // Onsen Mini Semi-Open North Opening (X = -3.8..-0.8): low stone splash wall + bamboo privacy lattice (open top sky view!)
  buildWall(-2.3, 2.15, -8.4, 3.0, 1.1, 0.24, slateFloorMat);
  buildWall(-2.3, 4.5, -8.4, 3.0, 0.6, 0.22);
  const bambooBarGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 1.05, 6));
  for (let b = 0; b < 9; b++) {
    const bar = new THREE.Mesh(bambooBarGeo, bambooMat);
    bar.position.set(-3.6 + b * 0.32, 3.05, -8.4);
    houseGroup.add(bar);
  }

  buildWall(1.9, l1MidY, -8.4, 3.0, l1H, 0.22); // North wall behind stairs (leaves doorway open at X=-0.8..+0.4!)
  buildWall(-0.2, 4.35, -8.4, 1.3, 0.9, 0.22);
  const northFriezeL1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.65, 0.42, 0.26)), carvingFriezeMat);
  northFriezeL1.position.set(-2.4, 4.56, -8.42);
  houseGroup.add(northFriezeL1);

  // East Wall (X = +3.4): Connects Main House <-> Sayap Kaca A2 via Wide Open Archway (Z = -4.2..-1.4)
  buildWall(3.4, l1MidY, -6.3, 0.22, l1H, 4.2);
  buildWall(3.4, 4.35, -2.8, 0.22, 0.9, 2.9); // Arch header into Sunroom
  buildWall(3.4, l1MidY, -0.9, 0.22, l1H, 1.0);

  // Cedar Corner Pillars on Floor 1
  const pillarL1Geo = trackGeo(new THREE.BoxGeometry(0.28, l1H, 0.28));
  for (const [px, pz] of [
    [-8.2, -0.4],
    [3.4, -0.4],
    [-8.2, -8.4],
    [3.4, -8.4],
  ]) {
    const p = new THREE.Mesh(pillarL1Geo, cedarDarkMat);
    p.position.set(px!, l1MidY, pz!);
    p.castShadow = true;
    houseGroup.add(p);
  }

  // Deep Indigo Kawara Eave Roof Skirt Around Floor 1 Engawa (+4.65m -> +5.25m)
  const addEaveSlope = (x: number, y: number, z: number, w: number, d: number, rx: number, rz: number) => {
    const eave = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.16, d)), roofIndigoMat);
    eave.position.set(x, y, z);
    eave.rotation.set(rx, 0, rz);
    eave.castShadow = true;
    eave.receiveShadow = true;
    houseGroup.add(eave);
  };
  addEaveSlope(-2.7, 4.44, 0.65, 13.9, 1.92, 0.14, 0); // Front South eave cleanly under balcony
  addEaveSlope(-2.7, 4.82, -9.15, 13.9, 2.1, -0.24, 0); // Back North eave
  addEaveSlope(-9.05, 4.82, -4.3, 2.1, 11.2, 0, 0.24); // West side eave

  // Hanging Warm Lanterns under Front Engawa Eave
  const addHangingLantern = (x: number, y: number, z: number) => {
    const cord = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 5)), ironDarkMat);
    cord.position.set(x, y + 0.22, z);
    const bulb = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 8)), warmLampMat);
    bulb.position.set(x, y - 0.14, z);
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 0.14, 8)), cedarDarkMat);
    cap.position.set(x, y + 0.06, z);
    houseGroup.add(cord, bulb, cap);
  };
  addHangingLantern(-8.2, 4.28, 1.1);
  addHangingLantern(-5.2, 4.28, 1.1);
  addHangingLantern(1.4, 4.28, 1.1);
  addHangingLantern(-2.3, 4.28, -9.4);

  // --- FLOOR 1 INTERIORS (DETAIL PAKET 2 LOCKED!) ---

  // 1A. Genkan (Front-Left): Lower slate entry mat, cedar shoe rack, small bench
  const genkanTile = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.05, 2.5)), slateFloorMat);
  genkanTile.position.set(-6.7, 1.63, -1.85);
  genkanTile.receiveShadow = true;
  houseGroup.add(genkanTile);

  const shoeRack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.85, 1.65)), cedarMat);
  shoeRack.position.set(-7.82, 2.04, -1.9);
  shoeRack.castShadow = true;
  houseGroup.add(shoeRack);

  // 1B. Ruang Tamu Tatami (Front-Center): 6-Mat Tatami Floor, Chabudai + Tea Set + 4 Zabuton + Tokonoma!
  const tatamiFloor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.8, 3.65)), tatamiMat);
  tatamiFloor.rotation.x = -Math.PI / 2;
  tatamiFloor.position.set(-2.2, 1.64, -2.35);
  tatamiFloor.receiveShadow = true;
  houseGroup.add(tatamiFloor);

  // Low Cedar Chabudai Table + Teapot + 2 Teacups + Tea Steam
  const chabudaiTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.09, 1.12)), cedarDarkMat);
  chabudaiTop.position.set(-2.2, 2.04, -2.35);
  chabudaiTop.castShadow = true;
  houseGroup.add(chabudaiTop);
  const cLegGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.42, 0.09));
  for (const lx of [-0.74, 0.74]) {
    for (const lz of [-0.44, 0.44]) {
      const leg = new THREE.Mesh(cLegGeo, cedarDarkMat);
      leg.position.set(-2.2 + lx, 1.82, -2.35 + lz);
      houseGroup.add(leg);
    }
  }
  const teapot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.13, 10, 10)), roofIndigoMat);
  teapot.position.set(-2.35, 2.18, -2.35);
  houseGroup.add(teapot);
  const cupGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.045, 0.09, 8));
  for (const cx of [-2.05, -1.88]) {
    const cup = new THREE.Mesh(cupGeo, ceramicWhiteMat);
    cup.position.set(cx, 2.14, -2.28);
    houseGroup.add(cup);
  }
  // 4 Indigo Zabuton Floor Cushions
  const zabutonGeo = trackGeo(new THREE.BoxGeometry(0.58, 0.09, 0.58));
  for (const [zx, zz] of [
    [-2.2, -3.28],
    [-2.2, -1.42],
    [-3.45, -2.35],
    [-0.95, -2.35],
  ]) {
    const zMesh = new THREE.Mesh(zabutonGeo, fabricIndigoMat);
    zMesh.position.set(zx!, 1.69, zz!);
    houseGroup.add(zMesh);
  }
  // Tokonoma Display Alcove (West Tatami Wall) + Hanging Scroll + Sakura Vase
  const tokonomaBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.16, 1.85)), cedarDarkMat);
  tokonomaBase.position.set(-4.82, 1.7, -2.6);
  houseGroup.add(tokonomaBase);
  const scrollMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.68, 1.38)), scrollMat);
  scrollMesh.rotation.y = Math.PI / 2;
  scrollMesh.position.set(-5.05, 2.95, -2.6);
  houseGroup.add(scrollMesh);
  const tokVase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.34, 10)), roofIndigoMat);
  tokVase.position.set(-4.78, 1.96, -3.12);
  houseGroup.add(tokVase);
  const sakuraTwig = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.16, 8, 8)), sakuraLightMat);
  sakuraTwig.position.set(-4.78, 2.24, -3.12);
  houseGroup.add(sakuraTwig);

  // Warm Ceiling Lantern in Tatami Room
  addHangingLantern(-2.2, 4.35, -2.35);

  // 1C. Dapur & Ruang Makan (Back-Left: X=-8.2..-4.0, Z=-8.4..-3.4)
  const kitchenCounter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.2, 0.88, 0.72)), cedarMat);
  kitchenCounter.position.set(-6.1, 2.06, -7.85);
  kitchenCounter.castShadow = true;
  houseGroup.add(kitchenCounter);
  const counterTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.26, 0.08, 0.78)), ceramicWhiteMat);
  counterTop.position.set(-6.1, 2.52, -7.85);
  houseGroup.add(counterTop);
  const kettle = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.14, 10, 10)), mapleOrangeMat);
  kettle.position.set(-6.7, 2.68, -7.82);
  houseGroup.add(kettle);
  const fridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 1.92, 0.74)), fabricCreamMat);
  fridge.position.set(-7.62, 2.58, -6.95);
  fridge.castShadow = true;
  houseGroup.add(fridge);

  // Cedar Dining Table + 4 Chairs
  const diningTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 0.09, 1.05)), cedarMat);
  diningTop.position.set(-5.85, 2.38, -5.45);
  diningTop.castShadow = true;
  houseGroup.add(diningTop);
  const chairGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.48, 0.44));
  for (const [cx, cz] of [
    [-6.35, -4.75],
    [-5.35, -4.75],
    [-6.35, -6.15],
    [-5.35, -6.15],
  ]) {
    const ch = new THREE.Mesh(chairGeo, cedarLightMat);
    ch.position.set(cx!, 1.86, cz!);
    houseGroup.add(ch);
  }
  addHangingLantern(-5.85, 4.2, -5.45);

  // 1D. Kamar Mandi & Onsen Mini Semi-Terbuka (Back-Center: X=-4.0..-0.6, Z=-8.4..-4.6)
  // Gabungan Bak Kayu Hinoki + Tebing Batu Alam Berlumut + Pancuran Bambu + Uap Hangat!
  const onsenFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.3, 0.06, 3.6)), slateFloorMat);
  onsenFloor.position.set(-2.3, 1.63, -6.55);
  onsenFloor.receiveShadow = true;
  houseGroup.add(onsenFloor);

  // Interior partition divider separating Onsen from Kitchen & Stairs
  buildWall(-4.05, l1MidY, -6.55, 0.18, l1H, 3.6, plasterInnerMat);
  buildWall(-0.6, l1MidY, -6.55, 0.18, l1H, 3.6, plasterInnerMat);

  // Hinoki Cedar Hot Bath Tub
  const hinokiRim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.35, 0.64, 1.68)), hinokiMat);
  hinokiRim.position.set(-2.3, 1.96, -7.25);
  hinokiRim.castShadow = true;
  houseGroup.add(hinokiRim);

  const onsenHotWater = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.05, 1.4)), onsenWaterMat);
  onsenHotWater.rotation.x = -Math.PI / 2;
  onsenHotWater.position.set(-2.3, 2.29, -7.25);
  houseGroup.add(onsenHotWater);

  // Mossy Dark Volcanic Rocks Embracing Back/East Corner of Hinoki Tub (Rotenburo Blend!)
  const onsenRockGeo = trackGeo(new THREE.DodecahedronGeometry(0.45, 0));
  for (const [rx, ry, rz, s] of [
    [-3.15, 2.15, -7.9, 1.15],
    [-2.45, 2.25, -8.02, 1.3],
    [-1.45, 2.18, -7.92, 1.2],
    [-1.12, 2.08, -7.15, 0.95],
  ]) {
    const rMesh = new THREE.Mesh(onsenRockGeo, rockVolcanicMat);
    rMesh.position.set(rx!, ry!, rz!);
    rMesh.scale.set(s!, s! * 0.78, s!);
    houseGroup.add(rMesh);
    const mossCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.24 * s!, 7, 7)), mossMat);
    mossCap.position.set(rx!, ry! + 0.24 * s!, rz!);
    mossCap.scale.set(1.2, 0.4, 1.1);
    houseGroup.add(mossCap);
  }

  // Flowing Bamboo Water Spout (Kakehi) + Sparkling Stream
  const kakehi = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.82, 8)), bambooLightMat);
  kakehi.position.set(-1.95, 2.68, -7.72);
  kakehi.rotation.x = 1.15;
  houseGroup.add(kakehi);
  const spoutStream = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.045, 0.48, 8)), foamMat);
  spoutStream.position.set(-1.95, 2.48, -7.36);
  houseGroup.add(spoutStream);

  // Mini Glowing Stone Lantern (Toro) on Onsen Rock + Wooden Bucket (Oke) & Stool
  const miniToroPost = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.22, 0.34, 0.22)), stoneWallMat);
  miniToroPost.position.set(-1.15, 2.58, -7.75);
  const miniToroGlow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.2, 0.22, 0.2)), warmLampMat);
  miniToroGlow.position.set(-1.15, 2.86, -7.75);
  const miniToroCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.26, 0.16, 4)), roofIndigoMat);
  miniToroCap.position.set(-1.15, 3.04, -7.75);
  miniToroCap.rotation.y = Math.PI / 4;
  houseGroup.add(miniToroPost, miniToroGlow, miniToroCap);

  const washStool = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.28, 0.3)), hinokiMat);
  washStool.position.set(-3.2, 1.78, -5.5);
  const okeBucket = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.22, 10)), hinokiMat);
  okeBucket.position.set(-2.65, 1.75, -5.45);
  houseGroup.add(washStool, okeBucket);

  // Animated Rising Warm Steam Puffs in Onsen Mini
  const steamGeo = trackGeo(new THREE.SphereGeometry(0.26, 8, 8));
  for (let i = 0; i < 6; i++) {
    const puff = new THREE.Mesh(steamGeo, steamMat);
    puff.position.set(-2.9 + (i % 3) * 0.62, 2.45 + (i % 2) * 0.4, -7.45 + Math.floor(i / 3) * 0.45);
    houseGroup.add(puff);
    steamPuffs.push({ mesh: puff, baseY: 2.38, phase: i * 1.15, speed: 0.72 + (i % 3) * 0.14 });
  }

  // 1E. Wide Walkable Wooden Staircase (1.4m wide, +1.60m -> +4.80m along +X at Z=-6.85)
  const stairStepGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.2, 1.65));
  for (let s = 0; s < 14; s++) {
    const step = new THREE.Mesh(stairStepGeo, cedarMat);
    step.position.set(-0.2 + s * 0.215, 1.72 + s * 0.225, -6.85);
    step.castShadow = true;
    step.receiveShadow = true;
    houseGroup.add(step);
  }
  const stairRailCurve = new THREE.LineCurve3(
    new THREE.Vector3(-0.25, 2.55, -6.02),
    new THREE.Vector3(2.8, 5.7, -6.02),
  );
  const stairRail = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(stairRailCurve, 8, 0.045, 6, false)), cedarDarkMat);
  houseGroup.add(stairRail);

  // 1F. SAYAP KACA A2 — TAISHO-ROMAN MODERN SUNROOM (Right Wing: X=+3.4..+8.4, Z=-7.0..-0.8)
  const sunroomGroup = new THREE.Group();
  sunroomGroup.name = 'SayapKacaA2';
  houseGroup.add(sunroomGroup);

  // Herringbone Wood Floor + Stone Base + Round Cream Rug
  const srBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.1, 0.42, 6.3)), stoneWallMat);
  srBase.position.set(5.9, 1.38, -3.9);
  srBase.castShadow = true;
  srBase.receiveShadow = true;
  sunroomGroup.add(srBase);

  const srFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.0, 0.12, 6.2)), cedarLightMat);
  srFloor.position.set(5.9, 1.56, -3.9);
  srFloor.receiveShadow = true;
  sunroomGroup.add(srFloor);

  const srRug = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.65, 1.65, 0.04, 24)), fabricCreamMat);
  srRug.position.set(6.0, 1.64, -3.8);
  srRug.receiveShadow = true;
  sunroomGroup.add(srRug);

  // Cedar Corner Pillars & Taisho Dark Iron Mullions + Curved Arches
  const srPillarGeo = trackGeo(new THREE.BoxGeometry(0.24, 2.95, 0.24));
  for (const [px, pz] of [
    [3.5, -0.9],
    [8.3, -0.9],
    [3.5, -6.9],
    [8.3, -6.9],
  ]) {
    const p = new THREE.Mesh(srPillarGeo, cedarMat);
    p.position.set(px!, 3.08, pz!);
    p.castShadow = true;
    sunroomGroup.add(p);
  }

  // Transparent 3-Sided Glass Walls (South Z=-0.9, North Z=-6.9, East X=+8.3 leaving open doorway Z=-4.6..-3.0)
  const srSouthGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.7, 2.85)), clearGlassMat);
  srSouthGlass.position.set(5.9, 3.06, -0.9);
  const srNorthGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.7, 2.85)), clearGlassMat);
  srNorthGlass.position.set(5.9, 3.06, -6.9);
  const srEastGlassS = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.0, 2.85)), clearGlassMat);
  srEastGlassS.rotation.y = Math.PI / 2;
  srEastGlassS.position.set(8.3, 3.06, -1.9);
  const srEastGlassN = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.2, 2.85)), clearGlassMat);
  srEastGlassN.rotation.y = Math.PI / 2;
  srEastGlassN.position.set(8.3, 3.06, -5.8);
  sunroomGroup.add(srSouthGlass, srNorthGlass, srEastGlassS, srEastGlassN);

  // Dark Iron Vertical Mullions + Top Arched Transoms + Brass Logo Medallion (Slot 4!)
  const srMullionGeo = trackGeo(new THREE.BoxGeometry(0.08, 2.9, 0.08));
  const srArchGeo = trackGeo(new THREE.TorusGeometry(0.72, 0.045, 6, 14, Math.PI));
  for (const mx of [4.3, 5.9, 7.5]) {
    for (const mz of [-0.9, -6.9]) {
      const m = new THREE.Mesh(srMullionGeo, ironDarkMat);
      m.position.set(mx, 3.06, mz);
      sunroomGroup.add(m);
    }
  }
  for (const ax of [5.1, 6.7]) {
    for (const az of [-0.9, -6.9]) {
      const arch = new THREE.Mesh(srArchGeo, ironDarkMat);
      arch.position.set(ax, 3.68, az);
      sunroomGroup.add(arch);
    }
  }
  // Slot 4: Brass Filigree Logo Medallion on Sunroom South & East Peaks!
  const srFrontCrest = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 16)), medallionMat);
  srFrontCrest.rotation.x = Math.PI / 2;
  srFrontCrest.position.set(5.9, 4.18, -0.86);
  const srEastCrest = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 16)), medallionMat);
  srEastCrest.rotation.z = Math.PI / 2;
  srEastCrest.position.set(8.34, 4.2, -3.9);
  sunroomGroup.add(srFrontCrest, srEastCrest);

  // Sloped Glass Conservatory Roof + Iron Ridge Beam
  const srRoofSlopeS = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.1, 3.35)), clearGlassMat);
  srRoofSlopeS.position.set(5.9, 4.98, -2.35);
  srRoofSlopeS.rotation.x = -Math.PI / 2 + 0.32;
  const srRoofSlopeN = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(5.1, 3.35)), clearGlassMat);
  srRoofSlopeN.position.set(5.9, 4.98, -5.45);
  srRoofSlopeN.rotation.x = -Math.PI / 2 - 0.32;
  const srRidge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.15, 0.14, 0.14)), cedarDarkMat);
  srRidge.position.set(5.9, 5.48, -3.9);
  sunroomGroup.add(srRoofSlopeS, srRoofSlopeN, srRidge);

  // Trailing Corner Green Ivy Vines on Exterior Sayap Kaca Posts
  const ivyGeo = trackGeo(new THREE.SphereGeometry(0.18, 6, 6));
  for (let i = 0; i < 6; i++) {
    const ivy = new THREE.Mesh(ivyGeo, pineMidMat);
    ivy.position.set(8.38, 4.35 - i * 0.34, -0.92 - (i % 2) * 0.16);
    sunroomGroup.add(ivy);
  }

  // Sunroom Interior Props: Bookshelf, Round Tea Table + 2 Armchairs + Plants + 2 Brass Pendant Lamps!
  const srBookshelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 2.25, 2.2)), cedarDarkMat);
  srBookshelf.position.set(3.85, 2.75, -5.55);
  srBookshelf.castShadow = true;
  sunroomGroup.add(srBookshelf);

  const bookPalette = ['#3b6cb5', '#d95b5b', '#eab84a', '#4da364', '#8561b8'];
  const bookGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.3, 0.22));
  bookPalette.forEach((hex, idx) => {
    const bMat = trackMat(createAnimeToonMaterial({ color: hex, steps: 3 }));
    for (let row = 0; row < 3; row++) {
      const b = new THREE.Mesh(bookGeo, bMat);
      b.position.set(4.02, 2.02 + row * 0.56, -6.28 + idx * 0.34);
      sunroomGroup.add(b);
    }
  });

  const srTable = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.68, 0.68, 0.1, 18)), cedarMat);
  srTable.position.set(6.0, 2.34, -3.8);
  srTable.castShadow = true;
  const srTableLeg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.22, 0.7, 10)), cedarDarkMat);
  srTableLeg.position.set(6.0, 1.96, -3.8);
  const srBookOpen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.04, 0.24)), ceramicWhiteMat);
  srBookOpen.position.set(5.85, 2.41, -3.86);
  const srCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 8)), ceramicWhiteMat);
  srCup.position.set(6.22, 2.43, -3.72);
  sunroomGroup.add(srTable, srTableLeg, srBookOpen, srCup);

  // 2 Cozy Cushioned Armchairs
  const makeArmchair = (ax: number, az: number, rotY: number) => {
    const chair = new THREE.Group();
    chair.position.set(ax, 1.62, az);
    chair.rotation.y = rotY;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.44, 0.82)), fabricCreamMat);
    seat.position.y = 0.28;
    seat.castShadow = true;
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.68, 0.22)), fabricCreamMat);
    back.position.set(0, 0.68, -0.32);
    const cushion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.14, 0.56)), fabricIndigoMat);
    cushion.position.set(0, 0.54, 0.04);
    chair.add(seat, back, cushion);
    sunroomGroup.add(chair);
  };
  makeArmchair(5.95, -2.55, Math.PI);
  makeArmchair(5.95, -5.05, 0);

  // Potted Indoor Plants + 2 Hanging Brass Taisho Pendant Lamps
  const potGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.18, 0.36, 10));
  const potMat = trackMat(createAnimeToonMaterial({ color: '#c26e48', steps: 3 }));
  for (const [px, pz] of [
    [7.65, -1.55],
    [7.65, -6.25],
    [4.4, -1.55],
  ]) {
    const pot = new THREE.Mesh(potGeo, potMat);
    pot.position.set(px!, 1.8, pz!);
    const bush = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.42, 0)), pineMidMat);
    bush.position.set(px!, 2.24, pz!);
    sunroomGroup.add(pot, bush);
  }
  addHangingLantern(5.2, 4.45, -3.8);
  addHangingLantern(6.8, 4.45, -3.8);

  // --- FLOOR 2 STRUCTURE & ROOMS (Elevasi +4.80m, Ceiling +7.80m, 3.0m headroom!) ---
  const l2FloorY = 4.8;
  const l2H = 3.0;
  const l2MidY = l2FloorY + l2H * 0.5; // 6.30

  // Floor 2 Slab (split around stairwell opening X=-0.4..+2.8, Z=-7.8..-5.8 so character smoothly emerges from stairs!)
  const addFloor2Slab = (x: number, z: number, w: number, d: number) => {
    const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.14, d)), cedarLightMat);
    slab.position.set(x, l2FloorY - 0.07, z);
    slab.receiveShadow = true;
    slab.castShadow = true;
    houseGroup.add(slab);
  };
  addFloor2Slab(-4.0, -4.7, 7.2, 6.6); // West Bedroom + Hall
  addFloor2Slab(1.4, -3.6, 3.6, 4.4); // East PC Desk + Front Landing (leaves Z=-7.8..-5.8 open for stairwell!)

  // Floor 2 Exterior Walls (X = -7.6..+3.2, Z = -8.0..-1.4)
  // South Wall (Z = -1.4): Bedroom Front Window + Huge Panoramic Window Behind Dual-PC + Balcony Door!
  buildWall(-7.2, l2MidY, -1.4, 0.8, l2H, 0.22);
  buildWall(-5.2, 5.25, -1.4, 3.2, 0.9, 0.22);
  buildWall(-5.2, 7.45, -1.4, 3.2, 0.7, 0.22);
  const bedFrontWin = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 1.4)), clearGlassMat);
  bedFrontWin.position.set(-5.2, 6.4, -1.4);
  houseGroup.add(bedFrontWin);

  buildWall(-3.0, l2MidY, -1.4, 1.2, l2H, 0.22); // Center pier
  // Panoramic South Window right behind PC Dual-Monitor Setup (X = -2.4..+1.1)
  buildWall(-0.65, 5.25, -1.4, 3.5, 0.9, 0.22);
  buildWall(-0.65, 7.45, -1.4, 3.5, 0.7, 0.22);
  const pcSkyWin = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.5, 1.4)), clearGlassMat);
  pcSkyWin.position.set(-0.65, 6.4, -1.4);
  houseGroup.add(pcSkyWin);
  // Open Balcony Doorway (X = +1.1..+2.6, Z = -1.4) + East Corner Pier
  buildWall(1.85, 7.45, -1.4, 1.5, 0.7, 0.22);
  buildWall(2.9, l2MidY, -1.4, 0.6, l2H, 0.22);

  // Exterior Carved Cakra-Wave Frieze Wrapping ALL 4 Sides of Floor 2!
  const l2FriezeS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.88, 0.38, 0.26)), carvingFriezeMat);
  l2FriezeS.position.set(-2.2, 7.62, -1.38);
  const l2FriezeN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(10.88, 0.38, 0.26)), carvingFriezeMat);
  l2FriezeN.position.set(-2.2, 7.62, -8.02);
  const l2FriezeW = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.38, 6.68)), carvingFriezeMat);
  l2FriezeW.position.set(-7.62, 7.62, -4.7);
  const l2FriezeE = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.38, 6.68)), carvingFriezeMat);
  l2FriezeE.position.set(3.22, 7.62, -4.7);
  houseGroup.add(l2FriezeS, l2FriezeN, l2FriezeW, l2FriezeE);

  // West Wall L2 (X = -7.6): Wide Panoramic Bedroom Window + Window Seat!
  buildWall(-7.6, l2MidY, -2.0, 0.22, l2H, 1.2);
  buildWall(-7.6, 5.25, -4.7, 0.22, 0.9, 4.2);
  buildWall(-7.6, 7.45, -4.7, 0.22, 0.7, 4.2);
  buildWall(-7.6, l2MidY, -7.4, 0.22, l2H, 1.2);
  const bedWestWin = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.2, 1.4)), clearGlassMat);
  bedWestWin.rotation.y = Math.PI / 2;
  bedWestWin.position.set(-7.6, 6.4, -4.7);
  houseGroup.add(bedWestWin);

  // North Wall L2 (Z = -8.0, facing Taman Belakang 11m): Bedroom North Window + LARGE EXTERIOR RELIEF PANEL + LOGO!
  buildWall(-7.2, l2MidY, -8.0, 0.8, l2H, 0.22);
  buildWall(-5.2, 5.25, -8.0, 3.2, 0.9, 0.22);
  buildWall(-5.2, 7.45, -8.0, 3.2, 0.7, 0.22);
  const bedNorthWin = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.2, 1.4)), clearGlassMat);
  bedNorthWin.position.set(-5.2, 6.4, -8.0);
  houseGroup.add(bedNorthWin);

  buildWall(-0.2, l2MidY, -8.0, 6.8, l2H, 0.22); // Solid rear L2 plaster wall behind landing/stairs
  // Slot 2A: Exterior Feature Relief Panel & Official Logo Medallion on Back L2 Wall (visible from Taman Belakang 11m!)
  const backReliefPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 1.35, 0.14)), plaqueMat);
  backReliefPanel.position.set(-1.3, 6.35, -8.14);
  houseGroup.add(backReliefPanel);

  // East Wall L2 (X = +3.2)
  buildWall(3.2, l2MidY, -4.7, 0.22, l2H, 6.6);

  // Interior Divider Wall between Bedroom & PC Corner (open doorway at Z=-6.2..-3.4)
  buildWall(-2.4, l2MidY, -2.4, 0.16, l2H, 2.0, plasterInnerMat);
  buildWall(-2.4, l2MidY, -7.1, 0.16, l2H, 1.8, plasterInnerMat);

  // Main House Gable Indigo Kawara Roof (Y = +7.80m -> ridge +10.25m)
  const mainRoofLen = 12.2;
  const mainRoofSlope = 4.65;
  const roofSlopeS = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(mainRoofLen, 0.2, mainRoofSlope)), roofIndigoMat);
  roofSlopeS.position.set(-2.2, 8.92, -2.65);
  roofSlopeS.rotation.x = 0.56;
  roofSlopeS.castShadow = true;
  const roofSlopeN = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(mainRoofLen, 0.2, mainRoofSlope)), roofIndigoMat);
  roofSlopeN.position.set(-2.2, 8.92, -6.75);
  roofSlopeN.rotation.x = -0.56;
  roofSlopeN.castShadow = true;
  const ridgeCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(mainRoofLen + 0.3, 0.28, 0.38)), roofRidgeMat);
  ridgeCap.position.set(-2.2, 10.2, -4.7);
  houseGroup.add(roofSlopeS, roofSlopeN, ridgeCap);

  // East & West Gable Triangles + Slot 2B: Exterior Gable Crest Medallions!
  const gableShape = new THREE.Shape();
  gableShape.moveTo(-3.3, 0);
  gableShape.lineTo(3.3, 0);
  gableShape.lineTo(0, 2.35);
  gableShape.closePath();
  const gableGeo = trackGeo(new THREE.ExtrudeGeometry(gableShape, { depth: 0.2, bevelEnabled: false }));
  const westGable = new THREE.Mesh(gableGeo, plasterMat);
  westGable.rotation.y = Math.PI / 2;
  westGable.position.set(-7.7, 7.8, -4.7);
  const eastGable = new THREE.Mesh(gableGeo, plasterMat);
  eastGable.rotation.y = Math.PI / 2;
  eastGable.position.set(3.1, 7.8, -4.7);
  houseGroup.add(westGable, eastGable);

  const gableMedGeo = trackGeo(new THREE.BoxGeometry(0.14, 1.05, 1.05));
  const westGableCrest = new THREE.Mesh(gableMedGeo, medallionMat);
  westGableCrest.position.set(-7.75, 8.65, -4.7);
  const eastGableCrest = new THREE.Mesh(gableMedGeo, medallionMat);
  eastGableCrest.position.set(3.35, 8.65, -4.7);
  houseGroup.add(westGableCrest, eastGableCrest);

  // --- FLOOR 2 INTERIORS (DETAIL PAKET 3 LOCKED!) ---

  // 2A. Kamar Tidur Pribadi: Low Cedar Bed, Window Seat + Sheer Curtains, Full-Length Cakra Mirror, Chibi Shelf & Pinboard!
  const bedRug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.04, 3.2)), fabricCreamMat);
  bedRug.position.set(-5.1, 4.83, -4.8);
  houseGroup.add(bedRug);

  const bedFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.34, 2.4)), cedarDarkMat);
  bedFrame.position.set(-5.45, 4.98, -6.3);
  bedFrame.castShadow = true;
  const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.96, 0.22, 2.26)), ceramicWhiteMat);
  mattress.position.set(-5.45, 5.22, -6.3);
  const duvet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.98, 0.24, 1.55)), fabricSkyMat);
  duvet.position.set(-5.45, 5.25, -5.92);
  const pillowL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.16, 0.42)), ceramicWhiteMat);
  pillowL.position.set(-5.92, 5.38, -7.08);
  const pillowR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.16, 0.42)), ceramicWhiteMat);
  pillowR.position.set(-4.98, 5.38, -7.08);
  houseGroup.add(bedFrame, mattress, duvet, pillowL, pillowR);

  // Bedside Nightstand + Glowing Moon Lamp
  const nightstand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.56, 0.56)), cedarMat);
  nightstand.position.set(-4.02, 5.08, -7.1);
  const moonLamp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 12, 12)), warmLampMat);
  moonLamp.position.set(-4.02, 5.56, -7.1);
  houseGroup.add(nightstand, moonLamp);

  // Window Seat Bench + Cushions + Sheer Flowing Curtains along West Panoramic Window
  const windowSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.48, 3.9)), cedarMat);
  windowSeat.position.set(-7.1, 5.04, -4.7);
  const wsPad = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 0.12, 3.8)), fabricCreamMat);
  wsPad.position.set(-7.1, 5.34, -4.7);
  const wsPillow1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.44)), fabricIndigoMat);
  wsPillow1.position.set(-7.26, 5.55, -3.2);
  const wsPillow2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.34, 0.44)), fabricPinkMat);
  wsPillow2.position.set(-7.26, 5.55, -6.2);
  houseGroup.add(windowSeat, wsPad, wsPillow1, wsPillow2);

  for (const cz of [-2.85, -6.55]) {
    const curtain = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.62, 1.85)), sheerCurtainMat);
    curtain.rotation.y = Math.PI / 2;
    curtain.position.set(-7.42, 6.28, cz);
    houseGroup.add(curtain);
    swayingFoliage.push({ obj: curtain, phase: cz, amp: 0.05 });
  }

  // Full-Length Carved Cakra Standing Mirror (Clickable -> Opens Cermin Karakter!)
  const roomMirrorGroup = new THREE.Group();
  roomMirrorGroup.position.set(-2.95, 5.95, -2.05);
  roomMirrorGroup.rotation.y = -Math.PI * 0.75;
  const rmFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 2.15, 0.12)), cedarDarkMat);
  const rmTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.02, 2.22, 0.08)), bronzeGoldMat);
  const rmGlass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.78, 1.94)), mirrorPaneMat);
  rmGlass.position.z = 0.07;
  const rmCrest = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14)), medallionMat);
  rmCrest.rotation.x = Math.PI / 2;
  rmCrest.position.set(0, 1.14, 0.05);
  roomMirrorGroup.add(rmTrim, rmFrame, rmGlass, rmCrest);
  setPick(roomMirrorGroup, { kind: 'open-mirror' });
  houseGroup.add(roomMirrorGroup);

  // Chibi Mascot & Character Figurine Shelf + Polaroid Pinboard (Connected to Tahap 7!)
  const chibiShelf = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.08, 1.45)), cedarDarkMat);
  chibiShelf.position.set(-2.62, 6.42, -7.0);
  houseGroup.add(chibiShelf);
  // Mini Chibi Mascot + Mini Character Figurines on shelf
  const makeMiniFigurine = (fz: number, bodyMat: THREE.Material, hairMat: THREE.Material, scale: number) => {
    const fg = new THREE.Group();
    fg.position.set(-2.6, 6.46, fz);
    const body = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06 * scale, 0.08 * scale, 0.16 * scale, 8)), bodyMat);
    body.position.y = 0.08 * scale;
    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.095 * scale, 10, 10)), ceramicWhiteMat);
    head.position.y = 0.22 * scale;
    const hair = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.102 * scale, 10, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)), hairMat);
    hair.position.y = 0.24 * scale;
    fg.add(body, head, hair);
    houseGroup.add(fg);
  };
  makeMiniFigurine(-7.32, fabricSkyMat, fabricIndigoMat, 1.0);
  makeMiniFigurine(-6.95, roofIndigoMat, ironDarkMat, 1.12);
  const starPlush = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.09, 0)), bronzeGoldMat);
  starPlush.position.set(-2.6, 6.56, -6.58);
  houseGroup.add(starPlush);

  const pinboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.92, 1.35)), pinboardMat);
  pinboard.position.set(-2.55, 5.72, -7.0);
  houseGroup.add(pinboard);

  // 2B. Sudut Meja Kerja / Dual-Monitor PC (X=-2.4..+3.0, Z=-4.6..-1.4, facing South Sky Window!)
  const pcGroup = new THREE.Group();
  pcGroup.name = 'SudutKerjaPC';
  houseGroup.add(pcGroup);

  const pcDeskTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.35, 0.1, 0.95)), cedarMat);
  pcDeskTop.position.set(-0.45, 5.56, -2.02);
  pcDeskTop.castShadow = true;
  pcGroup.add(pcDeskTop);
  const dLegGeo = trackGeo(new THREE.BoxGeometry(0.1, 0.76, 0.78));
  for (const dx of [-1.52, 0.62]) {
    const leg = new THREE.Mesh(dLegGeo, cedarDarkMat);
    leg.position.set(dx, 5.18, -2.02);
    pcGroup.add(leg);
  }
  // Dual Monitors (Left: Cakraloka Workspace UI | Right: Lo-Fi Audio Visualizer!)
  const mon1Body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.88, 0.54, 0.06)), ironDarkMat);
  mon1Body.position.set(-0.82, 6.02, -1.78);
  const mon1Screen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.82, 0.48)), monitor1Mat);
  mon1Screen.position.set(-0.82, 6.02, -1.82);
  mon1Screen.rotation.y = Math.PI;
  const mon2Body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.76, 0.5, 0.06)), ironDarkMat);
  mon2Body.position.set(0.06, 6.0, -1.82);
  mon2Body.rotation.y = -0.18;
  const mon2Screen = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.7, 0.44)), monitor2Mat);
  mon2Screen.position.set(0.05, 6.0, -1.86);
  mon2Screen.rotation.y = Math.PI - 0.18;

  // Keyboard, Desk Lamp, Headphones on Stand, Ergonomic Chair
  const kb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.04, 0.2)), ceramicWhiteMat);
  kb.position.set(-0.56, 5.63, -2.18);
  const deskLamp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 10, 10)), warmLampMat);
  deskLamp.position.set(-1.36, 5.95, -1.88);
  const deskChairSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.12, 0.58)), fabricIndigoMat);
  deskChairSeat.position.set(-0.48, 5.26, -2.92);
  const deskChairBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.72, 0.12)), fabricIndigoMat);
  deskChairBack.position.set(-0.48, 5.66, -3.18);

  pcGroup.add(mon1Body, mon1Screen, mon2Body, mon2Screen, kb, deskLamp, deskChairSeat, deskChairBack);
  // Clicking PC Desk directly opens the Dual-Mode Workspace!
  setPick(pcGroup, { kind: 'open-workspace', tab: 'belajar' });

  // 2C. Balkon Kayu Depan + Bonsai (X=-2.6..+3.4, Z=-1.4..+0.6, Y=+4.80m)
  const balconyDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.0, 0.14, 2.05)), cedarMat);
  balconyDeck.position.set(0.4, 4.74, -0.4);
  balconyDeck.castShadow = true;
  balconyDeck.receiveShadow = true;
  houseGroup.add(balconyDeck);

  // Balcony Timber Railing + Slot 1B: Carved Center Logo Medallion Facing Pool A4!
  const bRailTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(6.05, 0.1, 0.12)), cedarDarkMat);
  bRailTop.position.set(0.4, 5.68, 0.58);
  const bRailL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.1, 2.05)), cedarDarkMat);
  bRailL.position.set(-2.58, 5.68, -0.4);
  const bRailR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.1, 2.05)), cedarDarkMat);
  bRailR.position.set(3.38, 5.68, -0.4);
  houseGroup.add(bRailTop, bRailL, bRailR);

  const bPostSmall = trackGeo(new THREE.BoxGeometry(0.1, 0.92, 0.1));
  for (let bx = -2.55; bx <= 3.35; bx += 0.98) {
    const bp = new THREE.Mesh(bPostSmall, cedarDarkMat);
    bp.position.set(bx, 5.22, 0.58);
    houseGroup.add(bp);
  }
  const balconyMedallion = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.72, 0.14)), medallionMat);
  balconyMedallion.position.set(0.4, 5.24, 0.62);
  houseGroup.add(balconyMedallion);

  // Iconic Potted Bonsai on Balcony Left + Cozy Wooden Bench on Right + Low Corner Lantern
  const bonsaiPot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.72, 0.34, 0.54)), roofIndigoMat);
  bonsaiPot.position.set(-1.92, 4.98, 0.15);
  const bonsaiTrunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.11, 0.68, 7)), cedarDarkMat);
  bonsaiTrunk.position.set(-1.88, 5.42, 0.15);
  bonsaiTrunk.rotation.z = -0.35;
  const bonsaiLeaf1 = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.36, 0)), pineMidMat);
  bonsaiLeaf1.position.set(-1.62, 5.75, 0.15);
  bonsaiLeaf1.scale.set(1.3, 0.62, 1.0);
  const bonsaiLeaf2 = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.28, 0)), pineDarkMat);
  bonsaiLeaf2.position.set(-2.02, 5.62, 0.12);
  bonsaiLeaf2.scale.set(1.2, 0.55, 0.9);
  houseGroup.add(bonsaiPot, bonsaiTrunk, bonsaiLeaf1, bonsaiLeaf2);

  const balconyBench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 0.42, 0.54)), cedarLightMat);
  balconyBench.position.set(2.15, 5.02, 0.08);
  balconyBench.castShadow = true;
  houseGroup.add(balconyBench);

  const balLantern = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.36, 0.24)), warmLampMat);
  balLantern.position.set(-2.3, 5.0, -0.85);
  houseGroup.add(balLantern);

  // --- LEVEL 2.5: MENARA LONCENG A3 — OBSERVATORIUM LANGIT 360° (+8.20m -> +13.20m) ---
  // Perched accurately at back-right roof junction: X = +0.6..+4.2 (center +2.4), Z = -7.8..-4.2 (center -6.0)
  const towerGroup = new THREE.Group();
  towerGroup.name = 'MenaraLoncengA3';
  towerGroup.position.set(2.4, 0, -6.0);
  houseGroup.add(towerGroup);

  // Tower Base Enclosure (+4.80m -> +8.20m) + Round Lattice Window (Marumado)
  const towerBaseWalls = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.45, 3.35, 3.45)), plasterMat);
  towerBaseWalls.position.y = 6.48;
  towerBaseWalls.castShadow = true;
  towerBaseWalls.receiveShadow = true;
  towerGroup.add(towerBaseWalls);

  // Round Lattice Window (Marumado) on South & East faces of Tower Base
  const marumadoRingGeo = trackGeo(new THREE.TorusGeometry(0.56, 0.08, 8, 24));
  const marumadoGlassGeo = trackGeo(new THREE.CircleGeometry(0.52, 20));
  for (const rotY of [0, Math.PI / 2, Math.PI]) {
    const mw = new THREE.Group();
    mw.position.y = 6.72;
    mw.rotation.y = rotY;
    const ring = new THREE.Mesh(marumadoRingGeo, cedarDarkMat);
    ring.position.z = 1.76;
    const pane = new THREE.Mesh(marumadoGlassGeo, warmLampMat);
    pane.position.z = 1.74;
    mw.add(ring, pane);
    towerGroup.add(mw);
  }

  // Open Wooden Belfry Deck (+8.20m) & Perimeter Railing
  const belfryDeck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.95, 0.22, 3.95)), cedarMat);
  belfryDeck.position.y = 8.14;
  belfryDeck.castShadow = true;
  belfryDeck.receiveShadow = true;
  towerGroup.add(belfryDeck);

  const belfryRailGeo = trackGeo(new THREE.BoxGeometry(3.85, 0.1, 0.12));
  for (const side of [-1.85, 1.85]) {
    const rZ = new THREE.Mesh(belfryRailGeo, cedarDarkMat);
    rZ.position.set(0, 9.05, side);
    const rX = new THREE.Mesh(belfryRailGeo, cedarDarkMat);
    rX.rotation.y = Math.PI / 2;
    rX.position.set(side, 9.05, 0);
    towerGroup.add(rZ, rX);
  }

  // 4 Open Cedar Corner Pillars (+8.20m -> +10.85m)
  const tPillarGeo = trackGeo(new THREE.BoxGeometry(0.24, 2.7, 0.24));
  for (const px of [-1.58, 1.58]) {
    for (const pz of [-1.58, 1.58]) {
      const tp = new THREE.Mesh(tPillarGeo, cedarMat);
      tp.position.set(px, 9.52, pz);
      tp.castShadow = true;
      towerGroup.add(tp);
    }
  }

  // Slot 3: Celestial Gold Compass / Clock Ornament on Front South Beam (hand rotates live with Cakra Hour!)
  const compassDial = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 20)), medallionMat);
  compassDial.rotation.x = Math.PI / 2;
  compassDial.position.set(0, 10.65, 1.88);
  towerGroup.add(compassDial);

  const compassHandPivot = new THREE.Group();
  compassHandPivot.position.set(0, 10.65, 1.96);
  const compassHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.32, 0.04)), bronzeGoldMat);
  compassHand.position.y = 0.12;
  compassHandPivot.add(compassHand);
  towerGroup.add(compassHandPivot);

  // Hanging Bronze-Gold Sanctuary Bell (Interactive Swing + Light Ripples + Audio Chime!)
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 10.75, 0);
  const bellRope = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8)), cedarDarkMat);
  bellRope.position.y = -0.28;
  const bellCup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.48, 0.85, 16)), bronzeGoldMat);
  bellCup.position.y = -0.9;
  bellCup.castShadow = true;
  addAnimeOutline(bellCup, 1.04);
  const bellClapper = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.11, 8, 8)), cedarDarkMat);
  bellClapper.position.y = -1.34;
  bellPivot.add(bellRope, bellCup, bellClapper);
  setPick(bellPivot, { kind: 'ring-bell' });
  towerGroup.add(bellPivot);

  // 2 Expanding Golden Sound Ripple Rings around the Bell
  const bellRippleMatA = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffe07d',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const bellRippleA = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.65, 1.08, 32)), bellRippleMatA);
  bellRippleA.rotation.x = Math.PI / 2;
  bellRippleA.position.y = 9.75;
  const bellRippleMatB = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fff4c2',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const bellRippleB = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.62, 1.02, 32)), bellRippleMatB);
  bellRippleB.rotation.x = Math.PI / 2;
  bellRippleB.position.y = 9.75;
  towerGroup.add(bellRippleA, bellRippleB);

  // Tower Curved Indigo Pyramid Roof + Gold Cakra Finial Spire (+13.2m!)
  const towerRoof = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(3.55, 2.1, 4)), roofIndigoMat);
  towerRoof.rotation.y = Math.PI / 4;
  towerRoof.position.y = 11.75;
  towerRoof.castShadow = true;
  addAnimeOutline(towerRoof, 1.03);
  towerGroup.add(towerRoof);

  const finialSpire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.08, 0.72, 8)), bronzeGoldMat);
  finialSpire.position.y = 12.95;
  const finialOrb = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.24, 0)), bronzeGoldMat);
  finialOrb.position.y = 13.32;
  towerGroup.add(finialSpire, finialOrb);

  // 4 Swaying Glass Furin Wind Chimes at Tower Roof Corners
  const furinBallGeo = trackGeo(new THREE.SphereGeometry(0.11, 8, 8));
  const furinTagGeo = trackGeo(new THREE.BoxGeometry(0.07, 0.28, 0.02));
  const furinColors = ['#ff94a8', '#7be0ff', '#ffe07d', '#98e8a8'];
  [
    [-2.25, -2.25],
    [2.25, -2.25],
    [-2.25, 2.25],
    [2.25, 2.25],
  ].forEach(([fx, fz], idx) => {
    const fGroup = new THREE.Group();
    fGroup.position.set(fx!, 10.72, fz!);
    const ball = new THREE.Mesh(furinBallGeo, clearGlassMat);
    ball.position.y = -0.18;
    const tag = new THREE.Mesh(furinTagGeo, trackMat(createAnimeToonMaterial({ color: furinColors[idx]!, steps: 3 })));
    tag.position.y = -0.44;
    fGroup.add(ball, tag);
    towerGroup.add(fGroup);
    swayingFoliage.push({ obj: fGroup, phase: idx * 1.4, amp: 0.14 });
  });

  // Brass 360° Star Telescope on Tripod (Clickable -> Mode Bidik Teropong 360°!) + Corner Bench
  const scopeGroup = new THREE.Group();
  scopeGroup.position.set(0.95, 8.22, 1.05);
  const tripodLegGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.032, 1.15, 6));
  for (let l = 0; l < 3; l++) {
    const a = (l * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(tripodLegGeo, cedarDarkMat);
    leg.position.set(Math.cos(a) * 0.22, 0.54, Math.sin(a) * 0.22);
    leg.rotation.set(Math.sin(a) * 0.34, 0, -Math.cos(a) * 0.34);
    scopeGroup.add(leg);
  }
  const scopeTube = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.065, 1.15, 12)), bronzeGoldMat);
  scopeTube.position.set(0, 1.18, 0.12);
  scopeTube.rotation.x = Math.PI * 0.44;
  scopeTube.rotation.z = -0.22;
  scopeGroup.add(scopeTube);
  setPick(scopeGroup, { kind: 'use-telescope' });
  towerGroup.add(scopeGroup);

  const towerBench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.38, 0.46)), cedarLightMat);
  towerBench.position.set(-1.05, 8.42, -1.05);
  towerGroup.add(towerBench);

  // ===========================================================================
  // 5. LANDSCAPING: PERGOLA, TREES (SAKURA/MAPLE/PINE), BAMBOO GROVE & TAMAN BELAKANG 11m
  // ===========================================================================
  const gardenGroup = new THREE.Group();
  gardenGroup.name = 'PulauUtamaGardenAndBackyard';
  group.add(gardenGroup);

  // Helper: Crisp Modern Anime Tree (Sakura, Red Maple Momiji, or Evergreen Pine)
  const createStylizedTree = (
    kind: 'sakura' | 'maple' | 'pine',
    scale = 1.0,
    phase = 0,
  ): THREE.Group => {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16 * scale, 0.3 * scale, 2.35 * scale, 7)),
      cedarDarkMat,
    );
    trunk.position.y = 1.15 * scale;
    trunk.rotation.z = 0.05;
    trunk.castShadow = true;
    addAnimeOutline(trunk, 1.06);
    tree.add(trunk);

    const canopy = new THREE.Group();
    canopy.position.y = 2.38 * scale;

    if (kind === 'pine') {
      const tiers = [
        { y: 0.1, r: 1.45, h: 1.35, mat: pineDarkMat },
        { y: 0.95, r: 1.12, h: 1.25, mat: pineMidMat },
        { y: 1.72, r: 0.72, h: 1.05, mat: pineMidMat },
      ];
      for (const tier of tiers) {
        const cone = new THREE.Mesh(
          trackGeo(new THREE.ConeGeometry(tier.r * scale, tier.h * scale, 8)),
          tier.mat,
        );
        cone.position.y = tier.y * scale;
        cone.castShadow = true;
        addAnimeOutline(cone, 1.04);
        canopy.add(cone);
      }
    } else {
      const puffGeo = trackGeo(new THREE.IcosahedronGeometry(0.95 * scale, 1));
      const mA = kind === 'sakura' ? sakuraDarkMat : mapleRedMat;
      const mB = kind === 'sakura' ? sakuraLightMat : mapleOrangeMat;
      const offsets: Array<[number, number, number, number, THREE.Material]> = [
        [0, 0.45, 0, 1.18, mB],
        [-0.78, 0.06, 0.35, 0.9, mA],
        [0.76, 0.08, -0.28, 0.94, mB],
        [0.14, 0.16, 0.68, 0.82, mA],
        [-0.28, 0.86, -0.22, 0.74, mB],
      ];
      for (const [ox, oy, oz, os, mat] of offsets) {
        const p = new THREE.Mesh(puffGeo, mat);
        p.position.set(ox * scale, oy * scale, oz * scale);
        p.scale.set(os * 1.12, os * 0.82, os);
        p.castShadow = true;
        addAnimeOutline(p, 1.04);
        canopy.add(p);
      }
    }

    tree.add(canopy);
    swayingFoliage.push({ obj: canopy, phase, amp: 0.035 });
    return tree;
  };

  // Helper: Warm Stone Garden Lantern (Toro)
  const createStoneLantern = (x: number, y: number, z: number, height = 1.5) => {
    const lGroup = new THREE.Group();
    lGroup.position.set(x, y, z);
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.34, 0.24, 6)), stoneWallMat);
    base.position.y = 0.12;
    const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, height * 0.58, 6)), stonePathMat);
    post.position.y = 0.24 + height * 0.29;
    post.castShadow = true;
    const bulb = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.3, 6)), warmLampMat);
    bulb.position.y = 0.24 + height * 0.58 + 0.15;
    const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.42, 0.3, 6)), roofIndigoMat);
    cap.position.y = 0.24 + height * 0.58 + 0.4;
    cap.castShadow = true;
    lGroup.add(base, post, bulb, cap);
    gardenGroup.add(lGroup);
  };

  // Wooden Pergola + Bench under Blooming Sakura (Front-Left Lower Terrace: X=-11.5, Z=+11.2)
  const pergolaGroup = new THREE.Group();
  pergolaGroup.position.set(-11.5, 0.02, 11.2);
  const pColGeo = trackGeo(new THREE.BoxGeometry(0.22, 2.75, 0.22));
  for (const px of [-1.8, 1.8]) {
    for (const pz of [-1.35, 1.35]) {
      const col = new THREE.Mesh(pColGeo, cedarMat);
      col.position.set(px, 1.38, pz);
      col.castShadow = true;
      pergolaGroup.add(col);
    }
  }
  const pBeamGeo = trackGeo(new THREE.BoxGeometry(4.2, 0.16, 0.16));
  for (let b = -1.45; b <= 1.45; b += 0.58) {
    const beam = new THREE.Mesh(pBeamGeo, cedarDarkMat);
    beam.position.set(0, 2.78, b);
    beam.castShadow = true;
    pergolaGroup.add(beam);
  }
  const pBench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.2, 0.44, 0.68)), cedarLightMat);
  pBench.position.set(0, 0.34, 0);
  pBench.castShadow = true;
  pergolaGroup.add(pBench);
  gardenGroup.add(pergolaGroup);

  // Signature Trees Matching Front Canon + Taman Belakang 11m
  const treeSpecs: Array<['sakura' | 'maple' | 'pine', number, number, number, number]> = [
    // Front & Sides (Matching Gambar 1!)
    ['sakura', -14.8, 0.0, 9.2, 1.45],
    ['sakura', -13.2, 1.2, 1.5, 1.22],
    ['maple', 6.4, 1.2, 1.8, 1.15], // Inner L-nook near Sayap Kaca & Pool
    ['maple', -5.4, 0.0, 15.8, 1.28], // Near front cliff waterfall left
    ['maple', 15.4, 0.0, 9.8, 1.18], // Right of Alun-Alun
    ['pine', -15.2, 1.2, -5.8, 1.35],
    ['pine', 14.8, 1.2, -2.5, 1.32],
    // Taman Belakang Lega (11m North Backyard!)
    ['sakura', -10.8, 1.2, -13.8, 1.38],
    ['pine', -13.8, 1.2, -10.2, 1.28],
    ['pine', 11.4, 1.2, -12.6, 1.25],
    ['maple', 5.6, 1.2, -16.8, 1.1],
  ];
  treeSpecs.forEach(([kind, tx, ty, tz, sc], idx) => {
    const t = createStylizedTree(kind, sc, idx * 1.1);
    t.position.set(tx, ty, tz);
    gardenGroup.add(t);
  });

  // Tall Green Bamboo Grove Behind Sayap Kaca A2 & Onsen Mini (X=+0.5..+10.5, Z=-10.2..-15.8)
  const bambooStalkGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.11, 5.4, 6));
  const bambooTopGeo = trackGeo(new THREE.ConeGeometry(0.62, 1.35, 6));
  const bambooCoords: Array<[number, number, number]> = [
    [-2.4, -10.6, 0.95],
    [-1.6, -11.2, 1.08],
    [-3.2, -11.0, 0.9],
    [2.6, -10.8, 1.12],
    [3.5, -11.5, 1.02],
    [4.4, -10.6, 1.18],
    [5.8, -11.2, 1.05],
    [6.9, -10.4, 1.1],
    [7.8, -11.8, 0.98],
    [8.9, -10.6, 1.15],
    [4.8, -12.8, 1.0],
    [6.4, -13.2, 1.08],
  ];
  bambooCoords.forEach(([bx, bz, sc], idx) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, 1.2, bz);
    const stalk = new THREE.Mesh(bambooStalkGeo, idx % 2 === 0 ? bambooMat : bambooLightMat);
    stalk.position.y = 2.7 * sc;
    stalk.scale.set(1, sc, 1);
    stalk.castShadow = true;
    const crown = new THREE.Mesh(bambooTopGeo, pineMidMat);
    crown.position.y = 5.3 * sc;
    crown.scale.setScalar(sc);
    bGroup.add(stalk, crown);
    gardenGroup.add(bGroup);
    swayingFoliage.push({ obj: bGroup, phase: idx * 0.7, amp: 0.03 });
  });

  // Taman Belakang 11m Details: Curved Flagstone Loop Path, Viewing Bench Facing North Sky, Low Bamboo Fence
  const flagstoneGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.62, 0.08, 8));
  for (let i = 0; i < 16; i++) {
    const a = Math.PI * 0.15 + (i / 15) * Math.PI * 0.7;
    const fx = Math.cos(a) * 9.4 - 0.8;
    const fz = -10.2 - Math.sin(a) * 7.4;
    const fs = new THREE.Mesh(flagstoneGeo, stonePathMat);
    fs.position.set(fx, 1.22, fz);
    fs.scale.set(1.15, 1, 0.82);
    fs.receiveShadow = true;
    gardenGroup.add(fs);
  }

  // Backyard Horizon Viewing Bench (Z = -18.2, facing North Cloud Sea)
  const backBench = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.48, 0.72)), cedarLightMat);
  backBench.position.set(-1.2, 1.46, -18.2);
  backBench.castShadow = true;
  const backBenchRest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.54, 0.12)), cedarMat);
  backBenchRest.position.set(-1.2, 1.88, -17.9);
  gardenGroup.add(backBench, backBenchRest);

  // Low Woven Bamboo Privacy Fence along Northern Rim of Backyard
  const fencePanelGeo = trackGeo(new THREE.BoxGeometry(2.2, 0.88, 0.1));
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * 1.18 + (i / 6) * Math.PI * 0.64;
    const fx = Math.cos(a) * 20.1;
    const fz = Math.sin(a) * 20.1;
    const fence = new THREE.Mesh(fencePanelGeo, cedarLightMat);
    fence.position.set(fx, 1.66, fz);
    fence.rotation.y = -a + Math.PI / 2;
    fence.castShadow = true;
    gardenGroup.add(fence);
  }

  // Warm Stone Lanterns Lining Paths, Stairs, Pergola, Alun-Alun & Backyard
  const lanternPositions: Array<[number, number, number]> = [
    [-7.3, 0.0, 9.6],
    [-11.0, 0.0, 9.6],
    [7.8, 0.0, 9.6],
    [11.6, 0.0, 9.6],
    [5.2, 0.0, 14.8],
    [13.2, 0.0, 14.2],
    [-8.6, 0.0, 13.8],
    [-4.8, 1.2, -16.8],
    [2.4, 1.2, -16.8],
    [10.2, 1.2, -5.2],
    [-10.8, 1.2, -3.5],
  ];
  for (const [lx, ly, lz] of lanternPositions) {
    createStoneLantern(lx, ly, lz, 1.48);
  }

  // Front Lower Flagstone Path connecting West Stairs, Footbridge, Alun-Alun & East Stairs
  const frontPathCoords: Array<[number, number]> = [
    [-9.2, 10.2],
    [-7.5, 11.1],
    [-5.6, 11.6],
    [-3.4, 11.8],
    [-1.4, 11.8],
    [4.4, 11.9],
    [9.6, 9.8],
    [-9.2, 5.2],
    [-8.0, 3.8],
    [9.6, 4.8],
    [9.4, 2.2],
    [9.2, -0.6],
  ];
  for (const [fx, fz] of frontPathCoords) {
    const isUpper = fz < 6.35;
    const stone = new THREE.Mesh(flagstoneGeo, stonePathMat);
    stone.position.set(fx, isUpper ? 1.22 : 0.04, fz);
    stone.receiveShadow = true;
    gardenGroup.add(stone);
  }

  // ===========================================================================
  // Interactive Animation State (Sliding Doors, Bell Swing & Auto-Phase Chime)
  // ===========================================================================
  let manualDoorsOpen = false;
  let doorSlideAmount = 0; // 0 = closed, 1 = wide open
  let bellTriggerElapsed = -10;
  let lastClockPhase: TimePhase | null = null;
  let lastElapsed = 0;

  const triggerBell = (): void => {
    bellTriggerElapsed = lastElapsed;
  };

  return {
    group,
    pickables,
    cameraColliders,
    ringBell() {
      triggerBell();
    },
    toggleFrontDoors() {
      manualDoorsOpen = !manualDoorsOpen;
      return manualDoorsOpen;
    },
    areFrontDoorsOpen() {
      return manualDoorsOpen || doorSlideAmount > 0.35;
    },
    getTelescopeCameraPreset() {
      return {
        position: [3.35, 9.52, -4.85],
        target: [3.35, 8.8, 22.0],
      };
    },
    update(atmosphere, elapsedSeconds, avatarPos, reduceMotion, onAutoBellChime) {
      lastElapsed = elapsedSeconds;
      const motion = reduceMotion ? 0 : 1;

      // 1. Auto-detect Cakra Dimensi time phase transition -> Gentle Sanctuary Bell Chime!
      if (lastClockPhase !== null && lastClockPhase !== atmosphere.phase) {
        triggerBell();
        onAutoBellChime?.();
      }
      lastClockPhase = atmosphere.phase;

      // 2. Celestial Gold Compass Hand on Menara Lonceng rotates smoothly with hour!
      compassHandPivot.rotation.z = -(atmosphere.hour / 24) * Math.PI * 2;

      // 3. Auto-Opening Front Sliding Glass Doors (opens smoothly when avatar approaches or toggled manually!)
      const distToFrontDoor = Math.hypot(avatarPos.x - -2.2, avatarPos.z - -0.4);
      const nearDoor = avatarPos.y < 3.5 && distToFrontDoor < 3.1;
      const targetSlide = manualDoorsOpen || nearDoor ? 1 : 0;
      doorSlideAmount = THREE.MathUtils.lerp(doorSlideAmount, targetSlide, 0.12);
      slidingDoorLeft.position.x = -doorSlideAmount * 1.45;
      slidingDoorRight.position.x = doorSlideAmount * 1.45;

      // 4. Sanctuary Bell Swing & Expanding Golden Sound Ripple Waves
      const bellAge = elapsedSeconds - bellTriggerElapsed;
      if (bellAge >= 0 && bellAge < 3.8) {
        const decay = Math.exp(-bellAge * 1.05);
        bellPivot.rotation.z = Math.sin(bellAge * 9.5) * 0.32 * decay * (reduceMotion ? 0.3 : 1);

        const r1 = THREE.MathUtils.clamp(bellAge / 2.2, 0, 1);
        bellRippleA.scale.setScalar(1 + r1 * 5.8);
        bellRippleMatA.opacity = (1 - r1) * 0.92;

        const r2 = THREE.MathUtils.clamp((bellAge - 0.35) / 2.2, 0, 1);
        bellRippleB.scale.setScalar(1 + r2 * 5.8);
        bellRippleMatB.opacity = bellAge > 0.35 ? (1 - r2) * 0.8 : 0;
      } else {
        bellPivot.rotation.z = Math.sin(elapsedSeconds * 0.8) * 0.015 * motion;
        bellRippleMatA.opacity = 0;
        bellRippleMatB.opacity = 0;
      }

      // 5. Swimming Koi Fish inside Pool A4
      for (const koi of koiFish) {
        const t = elapsedSeconds * koi.speed * motion + koi.phase;
        const nx = koi.cx + Math.cos(t) * koi.rx;
        const nz = koi.cz + Math.sin(t * 2) * koi.rz * 0.55;
        const dx = -Math.sin(t) * koi.rx * koi.speed;
        const dz = Math.cos(t * 2) * koi.rz * 1.1 * koi.speed;
        koi.group.position.x = nx;
        koi.group.position.z = nz;
        if (motion > 0) {
          koi.group.rotation.y = Math.atan2(dx, dz);
        }
      }

      // 6. Rising Onsen Steam & Waterfall Mist Puffs
      for (const s of steamPuffs) {
        const cyc = ((elapsedSeconds * s.speed * (reduceMotion ? 0.15 : 1) + s.phase) % 1 + 1) % 1;
        s.mesh.position.y = s.baseY + cyc * 1.35;
        s.mesh.scale.setScalar(0.65 + cyc * 0.95);
      }

      // 7. Animated Front Cliff Waterfall Foam Streaks
      for (const st of waterfallStreaks) {
        const prog = ((elapsedSeconds * st.speed * (reduceMotion ? 0.2 : 1) + st.phase) % st.span + st.span) % st.span;
        st.mesh.position.y = st.baseY - prog;
      }

      // 8. Gently Swaying Trees, Bamboo, Curtains & Furin Wind Chimes
      for (const f of swayingFoliage) {
        f.obj.rotation.z = Math.sin(elapsedSeconds * 1.25 + f.phase) * f.amp * motion;
      }

      // 9. Floating Crystal & Underside Rocks + Rotating Rings
      for (const fl of floatingItems) {
        fl.obj.position.y = fl.baseY + Math.sin(elapsedSeconds * fl.speed + fl.phase) * fl.amp * motion;
      }
      for (const rot of rotatingItems) {
        rot.obj.rotation[rot.axis] = elapsedSeconds * rot.speed * motion;
      }

      // 10. Warm Nighttime Interior, Lantern & Window Glow
      const glow = 0.16 + atmosphere.lanternGlow * 1.35;
      for (const lm of lanternMats) {
        lm.emissiveIntensity = glow;
      }
      clearGlassMat.emissiveIntensity = 0.03 + atmosphere.lanternGlow * 0.22;
    },
    dispose() {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}

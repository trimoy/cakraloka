export * from './backdrop';
export * from './orbitCakra';
export * from './portalRegistry';
export * from './pulauUtama';
export * from './realms';

export type OrbitIslandId =
  | 'inti-cakra'
  | 'pulau-belajar'
  | 'pulau-santai-jurnal'
  | 'pulau-galeri-karya'
  | 'dermaga-portal';

export type IslandAccess =
  | 'Publik & Pemilik'
  | 'Privat (Login)'
  | 'Publik (Edit Pemilik)'
  | 'Publik (Kelola Pemilik)';

export type WorldLayer = 'main-world' | 'branch-world' | 'rift-realm';
export type PortalTargetKind = 'internal-scene' | 'external-url';

export interface OrbitIsland {
  id: OrbitIslandId;
  shortLabel: string;
  name: string;
  role: 'core' | 'satellite';
  directionLabel: string;
  orbitAngleDeg: number | null;
  access: IslandAccess;
  summary: string;
  targetPhase: 'Fase 1' | 'Fase 2';
}

export interface RiftPortalNode {
  id: string;
  layer: 'rift-realm';
  parentBranchId: string;
  title: string;
  description: string;
  targetKind: PortalTargetKind;
  targetRef: string;
  visibility: 'public' | 'private';
}

export interface BranchWorldNode {
  id: string;
  layer: 'branch-world';
  title: string;
  description: string;
  targetKind: PortalTargetKind;
  targetRef: string;
  visibility: 'public' | 'private';
  rifts: readonly RiftPortalNode[];
}

export interface CosmologyLayerInfo {
  layer: WorldLayer;
  badge: string;
  title: string;
  summary: string;
}

export const WORLD_COSMOLOGY: readonly CosmologyLayerInfo[] = [
  {
    layer: 'main-world',
    badge: 'Lapis 1',
    title: 'Cakraloka (Dunia Utama)',
    summary:
      'Pulau Langit Melingkar (Orbit Cakra) — rumah harian, Ruang Belajar, jurnal, portofolio, dan pusat portal.',
  },
  {
    layer: 'branch-world',
    badge: 'Lapis 2',
    title: 'Dunia Cabang (Portal)',
    summary:
      'Dimasuki lewat Portal dari Inti Cakra / Dermaga Portal — mendukung scene internal maupun proyek web eksternal.',
  },
  {
    layer: 'rift-realm',
    badge: 'Lapis 3',
    title: 'Dunia Mini (Retakan Portal)',
    summary:
      'Celah ruang di dalam Dunia Cabang yang menembus menuju dunia, eksperimen, atau ruang karya yang lebih kecil lagi.',
  },
] as const;

export const ORBIT_ISLANDS: readonly OrbitIsland[] = [
  {
    id: 'inti-cakra',
    shortLabel: 'Rumahku',
    name: 'Pulau Utama — Rumahku',
    role: 'core',
    directionLabel: 'Pusat Orbit',
    orbitAngleDeg: null,
    access: 'Publik & Pemilik',
    summary:
      'Rumah 3 lantai bergaya anime modern: Genkan, Tatami, Onsen Mini, Sayap Kaca, Kamar & Sudut PC, Balkon Bonsai, Menara Lonceng 360°, Kolam A4, air terjun, dan Alun-Alun Cakra. Jembatan Cahaya menyusul.',
    targetPhase: 'Fase 1',
  },
  {
    id: 'pulau-belajar',
    shortLabel: 'Belajar',
    name: 'Pulau Belajar',
    role: 'satellite',
    directionLabel: 'Satelit Utara',
    orbitAngleDeg: 0,
    access: 'Privat (Login)',
    summary:
      'Paviliun kayu-kaca menghadap lautan awan: timer Pomodoro/Deep Work, catatan materi, daftar bacaan, & statistik fokus.',
    targetPhase: 'Fase 2',
  },
  {
    id: 'pulau-santai-jurnal',
    shortLabel: 'Santai',
    name: 'Pulau Santai, Jurnal & Cermin',
    role: 'satellite',
    directionLabel: 'Satelit Timur',
    orbitAngleDeg: 90,
    access: 'Privat (Login)',
    summary:
      'Taman langit hangat dengan kolam refleksi, sakura, jurnal harian, pelacak kebiasaan/tugas, serta Cermin Kustomisasi avatar VRM.',
    targetPhase: 'Fase 2',
  },
  {
    id: 'pulau-galeri-karya',
    shortLabel: 'Galeri',
    name: 'Pulau Galeri Karya',
    role: 'satellite',
    directionLabel: 'Satelit Selatan',
    orbitAngleDeg: 180,
    access: 'Publik (Edit Pemilik)',
    summary:
      'Anjungan pameran terbuka dengan bingkai karya interaktif untuk portofolio proyek, profil diri, dan catatan publik.',
    targetPhase: 'Fase 2',
  },
  {
    id: 'dermaga-portal',
    shortLabel: 'Portal',
    name: 'Dermaga Portal',
    role: 'satellite',
    directionLabel: 'Satelit Barat',
    orbitAngleDeg: 270,
    access: 'Publik (Kelola Pemilik)',
    summary:
      'Gerbang menuju Dunia Cabang serta Peta Hierarki 3 Lapis (Cakraloka → Dunia Cabang → Retakan Portal).',
    targetPhase: 'Fase 2',
  },
] as const;

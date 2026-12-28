export type ZoneAccess = 'Publik & Pemilik' | 'Privat (Login)' | 'Publik (Edit Pemilik)';

export interface WorldZone {
  id: string;
  name: string;
  access: ZoneAccess;
  summary: string;
  targetPhase: 'Fase 1' | 'Fase 2';
}

export const WORLD_ZONES: readonly WorldZone[] = [
  {
    id: 'pelataran-cakra',
    name: 'Pelataran Cakra (Pusat)',
    access: 'Publik & Pemilik',
    summary: 'Halaman kompas batu hangat, navigasi 360°, serta indikator waktu & bulan nyata.',
    targetPhase: 'Fase 1',
  },
  {
    id: 'ruang-belajar',
    name: '1. Paviliun Ruang Belajar',
    access: 'Privat (Login)',
    summary: 'Studio belajar kayu-kaca, timer Pomodoro/Deep Work, catatan materi, & statistik fokus.',
    targetPhase: 'Fase 2',
  },
  {
    id: 'sudut-santai',
    name: '2. Sudut Santai, Jurnal & Cermin',
    access: 'Privat (Login)',
    summary: 'Jurnal harian, pelacak kebiasaan & tugas, serta Cermin Kustomisasi karakter dan tema.',
    targetPhase: 'Fase 2',
  },
  {
    id: 'taman-alam',
    name: '3. Teras & Taman Alam',
    access: 'Publik & Pemilik',
    summary: 'Taman bunga anime, kolam cermin pemantul langit, kontrol cuaca, & mixer audio adaptif.',
    targetPhase: 'Fase 1',
  },
  {
    id: 'galeri-karya',
    name: '4. Galeri Karya',
    access: 'Publik (Edit Pemilik)',
    summary: 'Etalase portofolio proyek, profil diri, galeri visual, dan tulisan publik.',
    targetPhase: 'Fase 2',
  },
  {
    id: 'gerbang-cakra',
    name: '5. Gerbang Cakra',
    access: 'Publik (Edit Pemilik)',
    summary: 'Hub portal lintas proyek & pemutar 4 Cakra Dimensi (Pegunungan, Samudra, Kota Malam, Kosmik).',
    targetPhase: 'Fase 2',
  },
] as const;

export * from './types';
export * from './workspaceStore';
export * from './workspaceOverlay';

export type WorkspaceFeatureId =
  | 'ruang-belajar'
  | 'jurnal'
  | 'habit-todo'
  | 'galeri-karya'
  | 'gerbang-portal'
  | 'cermin-karakter'
  | 'audio-mixer';

export interface FeatureDescriptor {
  id: WorkspaceFeatureId;
  label: string;
  requiresAuth: boolean;
}

export const WORKSPACE_FEATURES: readonly FeatureDescriptor[] = [
  { id: 'ruang-belajar', label: 'Ruang Belajar', requiresAuth: true },
  { id: 'jurnal', label: 'Jurnal Harian', requiresAuth: true },
  { id: 'habit-todo', label: 'Kebiasaan & Tugas', requiresAuth: true },
  { id: 'galeri-karya', label: 'Galeri Karya', requiresAuth: false },
  { id: 'gerbang-portal', label: 'Gerbang Portal', requiresAuth: false },
  { id: 'cermin-karakter', label: 'Cermin Karakter', requiresAuth: true },
  { id: 'audio-mixer', label: 'Audio Adaptif', requiresAuth: false },
] as const;

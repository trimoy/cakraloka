export * from './backup';
export * from './cloudSync';

export type SyncProvider = 'local-cache' | 'firebase-firestore';

export interface SyncStatus {
  provider: SyncProvider;
  authenticated: boolean;
  lastSyncedAt: string | null;
}

export function createInitialSyncStatus(): SyncStatus {
  return {
    provider: 'local-cache',
    authenticated: false,
    lastSyncedAt: null,
  };
}

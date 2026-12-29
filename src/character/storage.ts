export type AvatarPose = 'idle' | 'walk' | 'sit-study' | 'relax' | 'wave';
export type AvatarMode = 'default-stylized' | 'vrm';
export type HeadAccessory = 'star' | 'ribbon' | 'hat' | 'none';

export interface AvatarAppearance {
  mode: AvatarMode;
  hairColor: string;
  outfitColor: string;
  accentColor: string;
  accessory: HeadAccessory;
  vrmFileName: string | null;
}

export const DEFAULT_APPEARANCE: AvatarAppearance = {
  mode: 'default-stylized',
  hairColor: '#292c4d',
  outfitColor: '#3a4f8a',
  accentColor: '#f2c15a',
  accessory: 'star',
  vrmFileName: null,
};

export const HAIR_SWATCHES: ReadonlyArray<{ label: string; color: string }> = [
  { label: 'Nila Malam', color: '#292c4d' },
  { label: 'Cokelat Hangat', color: '#6b4232' },
  { label: 'Perak Langit', color: '#cfd9ec' },
  { label: 'Sakura', color: '#e598b5' },
  { label: 'Emas Senja', color: '#d49a47' },
  { label: 'Biru Samudra', color: '#3b6ea8' },
];

export const OUTFIT_SWATCHES: ReadonlyArray<{ label: string; color: string }> = [
  { label: 'Indigo Cakra', color: '#3a4f8a' },
  { label: 'Krem Ghibli', color: '#e8dcc6' },
  { label: 'Hijau Hutan', color: '#3d7a5a' },
  { label: 'Merah Senja', color: '#b55459' },
  { label: 'Malam Kosmik', color: '#28254d' },
];

export const ACCENT_SWATCHES: ReadonlyArray<{ label: string; color: string }> = [
  { label: 'Emas Cakra', color: '#f2c15a' },
  { label: 'Cyan Langit', color: '#63d8f2' },
  { label: 'Sakura Muda', color: '#ffacc7' },
  { label: 'Ungu Retakan', color: '#a78bfa' },
  { label: 'Koral Hangat', color: '#f28b66' },
];

const APPEARANCE_KEY = 'cakraloka.character.v1';
const DB_NAME = 'cakraloka-assets';
const STORE_NAME = 'vrm-models';
const ACTIVE_VRM_KEY = 'active-avatar';

export interface StoredVrmRecord {
  name: string;
  buffer: ArrayBuffer;
  savedAt: number;
}

export function loadAvatarAppearance(): AvatarAppearance {
  try {
    const raw = window.localStorage.getItem(APPEARANCE_KEY);
    if (!raw) return { ...DEFAULT_APPEARANCE };
    const parsed = JSON.parse(raw) as Partial<AvatarAppearance>;
    return {
      mode: parsed.mode === 'vrm' ? 'vrm' : 'default-stylized',
      hairColor:
        typeof parsed.hairColor === 'string'
          ? parsed.hairColor
          : DEFAULT_APPEARANCE.hairColor,
      outfitColor:
        typeof parsed.outfitColor === 'string'
          ? parsed.outfitColor
          : DEFAULT_APPEARANCE.outfitColor,
      accentColor:
        typeof parsed.accentColor === 'string'
          ? parsed.accentColor
          : DEFAULT_APPEARANCE.accentColor,
      accessory:
        parsed.accessory === 'star' ||
        parsed.accessory === 'ribbon' ||
        parsed.accessory === 'hat' ||
        parsed.accessory === 'none'
          ? parsed.accessory
          : DEFAULT_APPEARANCE.accessory,
      vrmFileName:
        typeof parsed.vrmFileName === 'string' ? parsed.vrmFileName : null,
    };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function saveAvatarAppearance(appearance: AvatarAppearance): void {
  try {
    window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance));
  } catch {
    // Ignore private-mode / quota issues
  }
}

function openAssetDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka IndexedDB.'));
  });
}

export async function saveVrmToIndexedDb(
  name: string,
  buffer: ArrayBuffer,
): Promise<void> {
  const db = await openAssetDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const record: StoredVrmRecord = {
        name,
        buffer: buffer.slice(0),
        savedAt: Date.now(),
      };
      store.put(record, ACTIVE_VRM_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Gagal menyimpan VRM.'));
    });
  } finally {
    db.close();
  }
}

export async function loadVrmFromIndexedDb(): Promise<StoredVrmRecord | null> {
  try {
    const db = await openAssetDb();
    try {
      return await new Promise<StoredVrmRecord | null>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(ACTIVE_VRM_KEY);
        req.onsuccess = () => {
          const result = req.result as StoredVrmRecord | undefined;
          resolve(result ?? null);
        };
        req.onerror = () => reject(req.error ?? new Error('Gagal membaca VRM.'));
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}

export async function clearVrmFromIndexedDb(): Promise<void> {
  try {
    const db = await openAssetDb();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(ACTIVE_VRM_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('Gagal menghapus VRM.'));
      });
    } finally {
      db.close();
    }
  } catch {
    // Ignore storage errors on clear
  }
}

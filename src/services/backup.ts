import type { AvatarAppearance } from '@/character';
import type { WorkspaceData } from '@/features';
import type { BranchWorldNode } from '@/world';

export interface CakralokaBackupBundle {
  app: 'cakraloka';
  schemaVersion: 1;
  exportedAt: string;
  workspace: WorkspaceData;
  branches: BranchWorldNode[];
  avatarAppearance: AvatarAppearance;
}

export function exportCakralokaBackup(bundle: Omit<CakralokaBackupBundle, 'app' | 'schemaVersion' | 'exportedAt'>): void {
  const payload: CakralokaBackupBundle = {
    app: 'cakraloka',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    ...bundle,
  };

  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const dateStamp = new Date().toISOString().slice(0, 10);

  const link = document.createElement('a');
  link.href = url;
  link.download = `cakraloka-backup-${dateStamp}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function parseCakralokaBackupFile(
  file: File,
): Promise<CakralokaBackupBundle> {
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ukuran file backup melebihi batas 5 MB.');
  }
  const text = await file.text();
  const parsed = JSON.parse(text) as Partial<CakralokaBackupBundle>;
  if (
    parsed.app !== 'cakraloka' ||
    parsed.schemaVersion !== 1 ||
    !parsed.workspace ||
    !Array.isArray(parsed.branches)
  ) {
    throw new Error('Format file bukan backup JSON Cakraloka v1 yang valid.');
  }
  return parsed as CakralokaBackupBundle;
}

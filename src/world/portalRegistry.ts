import type { BranchWorldNode, PortalTargetKind, RiftPortalNode } from './index';

export type InternalBranchSceneId = 'lembah-lentera';
export type InternalRiftSceneId = 'ruang-bintang-mini';

const STORAGE_KEY = 'cakraloka.worlds.v2';

export const DEFAULT_BRANCH_WORLDS: readonly BranchWorldNode[] = [
  {
    id: 'lembah-lentera',
    layer: 'branch-world',
    title: 'Lembah Lentera',
    description:
      'Dunia Cabang internal 3D: lembah danau cermin tenang dengan ratusan lentera apung, gerbang kayu kuno, dan Retakan Portal bercahaya di tepi dermaga.',
    targetKind: 'internal-scene',
    targetRef: 'lembah-lentera',
    visibility: 'public',
    rifts: [
      {
        id: 'ruang-bintang-mini',
        layer: 'rift-realm',
        parentBranchId: 'lembah-lentera',
        title: 'Ruang Bintang Mini',
        description:
          'Ruang mikro Lapis 3 di balik Retakan Portal: meja kristal melayang di tengah aurora kosmik yang hening untuk kontemplasi & fokus.',
        targetKind: 'internal-scene',
        targetRef: 'ruang-bintang-mini',
        visibility: 'public',
      },
      {
        id: 'celah-blueprint',
        layer: 'rift-realm',
        parentBranchId: 'lembah-lentera',
        title: 'Arsip Blueprint Cakraloka',
        description:
          'Retakan tautan eksternal langsung menuju repositori dan dokumentasi induk pengembangan Cakraloka.',
        targetKind: 'external-url',
        targetRef: 'https://github.com/trimoy/cakraloka',
        visibility: 'public',
      },
    ],
  },
  {
    id: 'solterra',
    layer: 'branch-world',
    title: 'Solterra',
    description:
      'Dunia Cabang eksternal (mode Hybrid): tautan lintas dunia menuju proyek web Solterra milikmu di GitHub.',
    targetKind: 'external-url',
    targetRef: 'https://github.com/trimoy/Solterra',
    visibility: 'public',
    rifts: [],
  },
];

export interface NewBranchInput {
  title: string;
  description: string;
  targetKind: PortalTargetKind;
  targetRef: string;
}

export interface NewRiftInput {
  parentBranchId: string;
  title: string;
  description: string;
  targetKind: PortalTargetKind;
  targetRef: string;
}

function cloneDefaults(): BranchWorldNode[] {
  return DEFAULT_BRANCH_WORLDS.map((branch) => ({
    ...branch,
    rifts: branch.rifts.map((rift) => ({ ...rift })),
  }));
}

function slugify(value: string): string {
  const base = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `dunia-${Date.now()}`;
}

export function isSafeExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export class PortalRegistry {
  private branches: BranchWorldNode[] = [];
  private readonly listeners = new Set<(branches: readonly BranchWorldNode[]) => void>();

  constructor() {
    this.branches = this.load();
  }

  getBranches(): readonly BranchWorldNode[] {
    return this.branches;
  }

  getBranch(id: string): BranchWorldNode | undefined {
    return this.branches.find((b) => b.id === id);
  }

  getRift(riftId: string): { branch: BranchWorldNode; rift: RiftPortalNode } | undefined {
    for (const branch of this.branches) {
      const rift = branch.rifts.find((r) => r.id === riftId);
      if (rift) {
        return { branch, rift };
      }
    }
    return undefined;
  }

  subscribe(listener: (branches: readonly BranchWorldNode[]) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  addBranch(input: NewBranchInput): BranchWorldNode | null {
    const title = input.title.trim();
    if (!title) return null;

    const targetRef =
      input.targetKind === 'internal-scene'
        ? 'lembah-lentera'
        : input.targetRef.trim();

    if (input.targetKind === 'external-url' && !isSafeExternalUrl(targetRef)) {
      return null;
    }

    const id = `${slugify(title)}-${Math.floor(Math.random() * 900 + 100)}`;
    const node: BranchWorldNode = {
      id,
      layer: 'branch-world',
      title,
      description:
        input.description.trim() ||
        (input.targetKind === 'internal-scene'
          ? 'Dunia Cabang internal baru yang terhubung ke Orbit Cakra.'
          : 'Dunia Cabang eksternal terhubung lewat mode Hybrid.'),
      targetKind: input.targetKind,
      targetRef,
      visibility: 'public',
      rifts: [],
    };

    this.branches = [...this.branches, node];
    this.persistAndNotify();
    return node;
  }

  addRift(input: NewRiftInput): RiftPortalNode | null {
    const title = input.title.trim();
    if (!title) return null;

    const parent = this.branches.find((b) => b.id === input.parentBranchId);
    if (!parent) return null;

    const targetRef =
      input.targetKind === 'internal-scene'
        ? 'ruang-bintang-mini'
        : input.targetRef.trim();

    if (input.targetKind === 'external-url' && !isSafeExternalUrl(targetRef)) {
      return null;
    }

    const rift: RiftPortalNode = {
      id: `${slugify(title)}-${Math.floor(Math.random() * 900 + 100)}`,
      layer: 'rift-realm',
      parentBranchId: parent.id,
      title,
      description:
        input.description.trim() ||
        (input.targetKind === 'internal-scene'
          ? 'Retakan Portal menuju ruang mikro internal di dalam Dunia Cabang.'
          : 'Retakan Portal menuju tautan ruang mikro eksternal.'),
      targetKind: input.targetKind,
      targetRef,
      visibility: 'public',
    };

    this.branches = this.branches.map((branch) =>
      branch.id === parent.id
        ? { ...branch, rifts: [...branch.rifts, rift] }
        : branch,
    );
    this.persistAndNotify();
    return rift;
  }

  replaceBranches(next: BranchWorldNode[]): void {
    if (!Array.isArray(next) || next.length === 0) return;
    this.branches = next.map((b) => ({
      ...b,
      rifts: Array.isArray(b.rifts) ? b.rifts.map((r) => ({ ...r })) : [],
    }));
    this.persistAndNotify();
  }

  resetDefaults(): void {
    this.branches = cloneDefaults();
    this.persistAndNotify();
  }

  private load(): BranchWorldNode[] {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return cloneDefaults();
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed) || parsed.length === 0) {
        return cloneDefaults();
      }
      return parsed as BranchWorldNode[];
    } catch {
      return cloneDefaults();
    }
  }

  private persistAndNotify(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.branches));
    } catch {
      // Ignore quota/private-mode storage errors
    }
    for (const listener of this.listeners) {
      listener(this.branches);
    }
  }
}

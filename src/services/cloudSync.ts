import type { AvatarAppearance } from '@/character';
import type { CloudUiState, WorkspaceData } from '@/features';
import type { BranchWorldNode } from '@/world';

const OWNER_EMAIL = 'catatanansyah@gmail.com';
const VALID_HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const ISO_TIMESTAMP_RE =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;
const VALID_ACCESSORIES = new Set(['star', 'ribbon', 'hat', 'none']);
const VALID_MOODS = new Set(['tenang', 'semangat', 'reflektif', 'syukur']);
const VALID_INTERNAL_SCENES = new Set(['lembah-lentera', 'ruang-bintang-mini']);

function isVerifiedOwner(user: import('firebase/auth').User | null): boolean {
  return Boolean(
    user && user.email === OWNER_EMAIL && user.emailVerified === true,
  );
}

function sanitizeHex(raw: string, fallback: string): string {
  const trimmed = raw.trim();
  return VALID_HEX_RE.test(trimmed) ? trimmed : fallback;
}

function normalizeIsoTimestamp(raw: unknown, fallback: string): string {
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length >= 20 && trimmed.length <= 64 && ISO_TIMESTAMP_RE.test(trimmed)) {
      return trimmed;
    }
  }
  return fallback;
}

function sanitizeHttpUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    const normalized = u.toString();
    if (
      (u.protocol === 'https:' || u.protocol === 'http:') &&
      u.hostname.length >= 3 &&
      normalized.length >= 10 &&
      normalized.length <= 2048 &&
      !/\s/.test(normalized)
    ) {
      return normalized;
    }
  } catch {
    // Invalid URL
  }
  return '';
}

function sanitizeTargetRef(
  targetKind: 'internal-scene' | 'external-url',
  targetRef: string,
): string | null {
  if (targetKind === 'internal-scene') {
    return VALID_INTERNAL_SCENES.has(targetRef) ? targetRef : null;
  }
  const url = sanitizeHttpUrl(targetRef);
  return url ? url : null;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{ providerId?: string | null; email?: string | null }>;
  };
}

interface FirebaseAppletConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  firestoreDatabaseId?: string;
}

// Optional compile-time discovery of firebase-applet-config.json (never fails build when absent)
const optionalConfigModules = import.meta.glob('../../firebase-applet-config.json', {
  eager: true,
  import: 'default',
});

function resolveFirebaseConfig(): FirebaseAppletConfig | null {
  const fromFile = Object.values(optionalConfigModules)[0] as
    | Partial<FirebaseAppletConfig>
    | undefined;
  if (fromFile?.apiKey && fromFile.projectId && fromFile.appId && fromFile.authDomain) {
    return fromFile as FirebaseAppletConfig;
  }

  const env = import.meta.env;
  if (
    env.VITE_FIREBASE_API_KEY &&
    env.VITE_FIREBASE_AUTH_DOMAIN &&
    env.VITE_FIREBASE_PROJECT_ID &&
    env.VITE_FIREBASE_APP_ID
  ) {
    return {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
      firestoreDatabaseId: env.VITE_FIREBASE_DATABASE_ID,
    };
  }
  return null;
}

export interface CloudSyncCallbacks {
  getWorkspace: () => WorkspaceData;
  applyWorkspace: (next: WorkspaceData) => void;
  getBranches: () => readonly BranchWorldNode[];
  applyBranches: (next: BranchWorldNode[]) => void;
  getAvatarAppearance: () => AvatarAppearance;
  applyAvatarAppearance: (patch: Partial<AvatarAppearance>) => void;
  getDimensionId: () => string;
  applyDimensionId: (id: string) => void;
  onStateChange: (state: CloudUiState) => void;
}

export class CloudSyncService {
  private readonly config: FirebaseAppletConfig | null;
  private readonly callbacks: CloudSyncCallbacks;
  private state: CloudUiState;
  private authUnsub: (() => void) | null = null;
  private firebaseApi: {
    auth: import('firebase/auth').Auth;
    db: import('firebase/firestore').Firestore;
    googleProvider: import('firebase/auth').GoogleAuthProvider;
  } | null = null;

  constructor(callbacks: CloudSyncCallbacks) {
    this.callbacks = callbacks;
    this.config = resolveFirebaseConfig();
    const standalone = new URL(window.location.href);
    if (standalone.hostname === '127.0.0.1') {
      standalone.hostname = 'localhost';
    }

    const configured = this.config !== null;
    this.state = {
      configured,
      authenticated: false,
      // When Firebase is configured, default to non-owner until verified owner signs in
      isOwner: !configured,
      userEmail: null,
      userName: null,
      syncing: false,
      lastSyncedAt: null,
      statusMessage: null,
      showStandaloneLink: window.self !== window.top && configured,
      standaloneUrl: standalone.toString(),
    };

    if (this.config) {
      void this.initFirebase(this.config);
    }
  }

  getState(): CloudUiState {
    return { ...this.state };
  }

  setStatusMessage(message: string | null): void {
    this.state = { ...this.state, statusMessage: message };
    this.emit();
  }

  async signInWithGoogle(): Promise<void> {
    if (!this.config || !this.firebaseApi) {
      this.setStatusMessage(
        'Proyek Firebase belum terhubung. Gunakan Backup JSON untuk memindahkan data atau hubungkan firebase-applet-config.json.',
      );
      return;
    }

    // Normalize 127.0.0.1 -> localhost before signInWithPopup per Firebase Auth guidance
    const standaloneUrl = new URL(window.location.href);
    if (standaloneUrl.hostname === '127.0.0.1') {
      standaloneUrl.hostname = 'localhost';
      window.location.replace(standaloneUrl.toString());
      return;
    }

    if (window.self !== window.top) {
      this.state = {
        ...this.state,
        showStandaloneLink: true,
        standaloneUrl: standaloneUrl.toString(),
        statusMessage: 'Login Google membutuhkan jendela browser penuh.',
      };
      this.emit();
      return;
    }

    try {
      const { signInWithPopup } = await import('firebase/auth');
      await signInWithPopup(this.firebaseApi.auth, this.firebaseApi.googleProvider);
      this.setStatusMessage('Berhasil masuk dengan Google. Menyinkronkan data...');
    } catch (err) {
      const code =
        typeof err === 'object' && err && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const needsStandalone =
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain';

      this.state = {
        ...this.state,
        showStandaloneLink: needsStandalone || this.state.showStandaloneLink,
        statusMessage: needsStandalone
          ? 'Popup login diblokir atau domain belum diotorisasi. Coba buka di tab browser penuh.'
          : `Gagal masuk: ${err instanceof Error ? err.message : String(err)}`,
      };
      this.emit();
    }
  }

  async signOut(): Promise<void> {
    if (!this.firebaseApi) return;
    const { signOut } = await import('firebase/auth');
    await signOut(this.firebaseApi.auth);
    this.setStatusMessage('Keluar dari akun Google. Mode lokal tetap aktif.');
  }

  async syncNow(): Promise<void> {
    if (!this.firebaseApi) return;
    const user = this.firebaseApi.auth.currentUser;
    if (!user) return;

    this.state = {
      ...this.state,
      syncing: true,
      statusMessage: 'Menyinkronkan ke Firestore...',
    };
    this.emit();

    const { doc, getDoc, setDoc } = await import('firebase/firestore');
    const ws = this.callbacks.getWorkspace();
    const avatar = this.callbacks.getAvatarAppearance();
    const nowIso = new Date().toISOString();
    let currentPath = `users/${user.uid}`;

    try {
      // 1. Private per-user account, workspace state, and preferences (any authenticated user)
      currentPath = `users/${user.uid}`;
      await setDoc(doc(this.firebaseApi.db, 'users', user.uid), {
        uid: user.uid,
        displayName: (user.displayName ?? ws.profile.displayName).trim().slice(0, 100),
        updatedAt: nowIso,
      });

      currentPath = `users/${user.uid}/workspace/state`;
      await setDoc(doc(this.firebaseApi.db, 'users', user.uid, 'workspace', 'state'), {
        uid: user.uid,
        version: 1,
        studyNotes: ws.studyNotes.slice(0, 120),
        readingList: ws.readingList.slice(0, 100),
        studySessions: ws.studySessions.slice(0, 200),
        journals: ws.journals.slice(0, 200),
        habits: ws.habits.slice(0, 40),
        todos: ws.todos.slice(0, 120),
        updatedAt: nowIso,
      });

      const accessory = VALID_ACCESSORIES.has(avatar.accessory)
        ? avatar.accessory
        : 'star';
      const dimensionId = this.callbacks.getDimensionId().trim().slice(0, 48) ||
        'lautan-awan-pegunungan';

      currentPath = `users/${user.uid}/preferences/main`;
      await setDoc(doc(this.firebaseApi.db, 'users', user.uid, 'preferences', 'main'), {
        uid: user.uid,
        hairColor: sanitizeHex(avatar.hairColor, '#2f3557'),
        outfitColor: sanitizeHex(avatar.outfitColor, '#f4f6fc'),
        accentColor: sanitizeHex(avatar.accentColor, '#f4b956'),
        accessory,
        dimensionId,
        updatedAt: nowIso,
      });

      // 2. Public portfolio & 3-layer hub writes strictly guarded to verified owner-admin
      if (isVerifiedOwner(user)) {
        const displayName = ws.profile.displayName.trim().slice(0, 80) || 'Cakraloka';
        currentPath = 'public_profile/main';
        await setDoc(doc(this.firebaseApi.db, 'public_profile', 'main'), {
          ownerId: user.uid,
          displayName,
          tagline: ws.profile.tagline.trim().slice(0, 160),
          bio: ws.profile.bio.trim().slice(0, 1200),
          updatedAt: nowIso,
        });

        for (const proj of ws.projects.slice(0, 20)) {
          const cleanId = proj.id.trim().slice(0, 64);
          const cleanTitle = proj.title.trim().slice(0, 120);
          if (!cleanId || !cleanTitle) continue;
          const cleanTags = proj.tags
            .map((t) => t.trim().slice(0, 32))
            .filter((t) => t.length > 0)
            .slice(0, 6);

          currentPath = `public_projects/${cleanId}`;
          await setDoc(doc(this.firebaseApi.db, 'public_projects', cleanId), {
            id: cleanId,
            ownerId: user.uid,
            title: cleanTitle,
            summary: proj.summary.trim().slice(0, 600),
            tags: cleanTags,
            linkUrl: sanitizeHttpUrl(proj.linkUrl),
            featured: Boolean(proj.featured),
            updatedAt: nowIso,
          });
        }

        const publicJournals = ws.journals.filter((j) => j.isPublic).slice(0, 40);
        for (const entry of publicJournals) {
          const cleanId = entry.id.trim().slice(0, 64);
          const cleanTitle = entry.title.trim().slice(0, 140);
          const cleanBody = entry.body.trim().slice(0, 5000);
          if (!cleanId || !cleanTitle || !cleanBody) continue;
          const mood = VALID_MOODS.has(entry.mood) ? entry.mood : 'tenang';

          currentPath = `public_notes/${cleanId}`;
          const noteRef = doc(this.firebaseApi.db, 'public_notes', cleanId);
          const existingSnap = await getDoc(noteRef);
          const existingCreatedAt = existingSnap.exists()
            ? existingSnap.data().createdAt
            : undefined;
          const createdAt = normalizeIsoTimestamp(
            existingCreatedAt ?? entry.createdAt,
            nowIso,
          );

          await setDoc(noteRef, {
            id: cleanId,
            ownerId: user.uid,
            title: cleanTitle,
            body: cleanBody,
            mood,
            createdAt,
            updatedAt: nowIso,
          });
        }

        for (const branch of this.callbacks.getBranches().slice(0, 20)) {
          const cleanId = branch.id.trim().slice(0, 64);
          const cleanTitle = branch.title.trim().slice(0, 60);
          const cleanTargetRef = sanitizeTargetRef(branch.targetKind, branch.targetRef);
          if (!cleanId || !cleanTitle || !cleanTargetRef) continue;

          const cleanRifts = branch.rifts
            .slice(0, 6)
            .map((rift) => {
              const rId = rift.id.trim().slice(0, 64);
              const rTitle = rift.title.trim().slice(0, 60);
              const rRef = sanitizeTargetRef(rift.targetKind, rift.targetRef);
              if (!rId || !rTitle || !rRef) return null;
              return {
                id: rId,
                title: rTitle,
                description: rift.description.trim().slice(0, 500),
                targetKind: rift.targetKind,
                targetRef: rRef,
              };
            })
            .filter((item): item is NonNullable<typeof item> => item !== null);

          currentPath = `public_worlds/${cleanId}`;
          await setDoc(doc(this.firebaseApi.db, 'public_worlds', cleanId), {
            id: cleanId,
            ownerId: user.uid,
            title: cleanTitle,
            description: branch.description.trim().slice(0, 500),
            targetKind: branch.targetKind,
            targetRef: cleanTargetRef,
            rifts: cleanRifts,
            updatedAt: nowIso,
          });
        }
      }

      this.state = {
        ...this.state,
        syncing: false,
        lastSyncedAt: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        statusMessage: isVerifiedOwner(user)
          ? 'Sinkronisasi data pribadi & galeri publik berhasil disimpan ke Cloud Firestore.'
          : 'Sinkronisasi ruang kerja pribadimu berhasil disimpan ke Cloud Firestore.',
      };
      this.emit();
    } catch (err) {
      this.state = { ...this.state, syncing: false };
      this.reportFirestoreError(err, OperationType.WRITE, currentPath);
    }
  }

  dispose(): void {
    this.authUnsub?.();
    this.authUnsub = null;
  }

  private async initFirebase(config: FirebaseAppletConfig): Promise<void> {
    try {
      const [{ initializeApp }, authMod, fsMod] = await Promise.all([
        import('firebase/app'),
        import('firebase/auth'),
        import('firebase/firestore'),
      ]);

      const app = initializeApp(config);
      const auth = authMod.getAuth(app);
      const db = config.firestoreDatabaseId
        ? fsMod.getFirestore(app, config.firestoreDatabaseId)
        : fsMod.getFirestore(app);
      const googleProvider = new authMod.GoogleAuthProvider();

      this.firebaseApi = { auth, db, googleProvider };

      this.authUnsub = authMod.onAuthStateChanged(auth, (user) => {
        if (!user) {
          this.state = {
            ...this.state,
            authenticated: false,
            isOwner: false,
            userEmail: null,
            userName: null,
          };
          this.emit();
          return;
        }

        this.state = {
          ...this.state,
          authenticated: true,
          isOwner: isVerifiedOwner(user),
          userEmail: user.email,
          userName: user.displayName,
        };
        this.emit();
        void this.pullFromCloud(user.uid);
      });
    } catch (err) {
      this.setStatusMessage(
        `Inisialisasi Firebase tertunda: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  private async pullFromCloud(uid: string): Promise<void> {
    if (!this.firebaseApi) return;
    const { doc, getDoc } = await import('firebase/firestore');
    let currentPath = `users/${uid}/workspace/state`;

    try {
      currentPath = `users/${uid}/workspace/state`;
      const wsSnap = await getDoc(
        doc(this.firebaseApi.db, 'users', uid, 'workspace', 'state'),
      );
      if (wsSnap.exists()) {
        const remote = wsSnap.data() as Partial<WorkspaceData>;
        const local = this.callbacks.getWorkspace();
        if (remote.updatedAt && remote.updatedAt > local.updatedAt) {
          this.callbacks.applyWorkspace({ ...local, ...remote, version: 1 });
        }
      }

      currentPath = `users/${uid}/preferences/main`;
      const prefSnap = await getDoc(
        doc(this.firebaseApi.db, 'users', uid, 'preferences', 'main'),
      );
      if (prefSnap.exists()) {
        const pref = prefSnap.data() as {
          hairColor?: string;
          outfitColor?: string;
          accentColor?: string;
          accessory?: AvatarAppearance['accessory'];
          dimensionId?: string;
        };
        this.callbacks.applyAvatarAppearance({
          hairColor: pref.hairColor,
          outfitColor: pref.outfitColor,
          accentColor: pref.accentColor,
          accessory: pref.accessory,
        });
        if (pref.dimensionId) {
          this.callbacks.applyDimensionId(pref.dimensionId);
        }
      }

      this.state = {
        ...this.state,
        lastSyncedAt: new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        statusMessage: 'Terhubung dengan Cloud Firestore.',
      };
      this.emit();
    } catch (err) {
      this.reportFirestoreError(err, OperationType.GET, currentPath);
    }
  }

  private reportFirestoreError(
    error: unknown,
    operationType: OperationType,
    path: string | null,
  ): void {
    const u = this.firebaseApi?.auth.currentUser;
    const errInfo: FirestoreErrorInfo = {
      error: error instanceof Error ? error.message : String(error),
      operationType,
      path,
      authInfo: {
        userId: u?.uid ?? null,
        email: u?.email ?? null,
        emailVerified: u?.emailVerified ?? null,
        isAnonymous: u?.isAnonymous ?? null,
        tenantId: u?.tenantId ?? null,
        providerInfo:
          u?.providerData?.map((p) => ({
            providerId: p.providerId,
            email: p.email,
          })) ?? [],
      },
    };
    console.error('Firestore Error:', JSON.stringify(errInfo));
    this.setStatusMessage(`Gagal sinkron Firestore: ${errInfo.error}`);
  }

  private emit(): void {
    this.callbacks.onStateChange(this.getState());
  }
}

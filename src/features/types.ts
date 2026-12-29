/**
 * Complete typed data models for Cakraloka All-in-One Workspace (Fase 4).
 * Field constraints mirror firebase-blueprint.json and firestore.rules 1:1.
 */

export interface StudyNote {
  id: string;
  topic: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface ReadingItem {
  id: string;
  title: string;
  authorOrSource: string;
  status: 'belum' | 'dibaca' | 'selesai';
  url: string;
  updatedAt: string;
}

export interface StudySessionLog {
  id: string;
  topic: string;
  minutes: number;
  completedAt: string;
}

export type JournalMood = 'tenang' | 'semangat' | 'reflektif' | 'syukur';

export interface JournalEntry {
  id: string;
  title: string;
  body: string;
  mood: JournalMood;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface HabitItem {
  id: string;
  name: string;
  streak: number;
  lastCheckedDate: string | null; // YYYY-MM-DD local
  createdAt: string;
}

export interface TodoItem {
  id: string;
  text: string;
  priority: 'rendah' | 'sedang' | 'tinggi';
  done: boolean;
  createdAt: string;
}

export interface PortfolioProfile {
  displayName: string;
  tagline: string;
  bio: string;
  updatedAt: string;
}

export interface PortfolioProject {
  id: string;
  title: string;
  summary: string;
  tags: string[];
  linkUrl: string;
  featured: boolean;
  updatedAt: string;
}

export interface WorkspaceData {
  version: 1;
  updatedAt: string;
  studyNotes: StudyNote[];
  readingList: ReadingItem[];
  studySessions: StudySessionLog[];
  journals: JournalEntry[];
  habits: HabitItem[];
  todos: TodoItem[];
  profile: PortfolioProfile;
  projects: PortfolioProject[];
}

export function todayDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const DEFAULT_UNSAVED_UPDATED_AT = '1970-01-01T00:00:00.000Z';
const DEFAULT_SEED_ISO = '2026-01-01T00:00:00.000Z';

export function createDefaultWorkspaceData(): WorkspaceData {
  return {
    version: 1,
    updatedAt: DEFAULT_UNSAVED_UPDATED_AT,
    studyNotes: [
      {
        id: 'note-welcome',
        topic: 'Cakraloka',
        title: 'Catatan Fokus Pertama',
        content:
          'Gunakan timer Pomodoro di atas untuk sesi belajar mendalam, lalu catat poin penting per topik di sini.',
        updatedAt: DEFAULT_SEED_ISO,
      },
    ],
    readingList: [
      {
        id: 'read-threejs',
        title: 'Three.js & Cel-Shading Guide',
        authorOrSource: 'Referensi Grafis 3D',
        status: 'dibaca',
        url: 'https://threejs.org/docs/',
        updatedAt: DEFAULT_SEED_ISO,
      },
    ],
    studySessions: [],
    journals: [
      {
        id: 'journal-first',
        title: 'Hari Pertama di Pulau Langit Orbit Cakra',
        body: 'Cakraloka kini menyatukan ruang belajar, catatan refleksi, kebiasaan harian, etalase karya, dan 3 lapis dunia dalam satu rumah digital yang tenang.',
        mood: 'tenang',
        isPublic: true,
        createdAt: DEFAULT_SEED_ISO,
        updatedAt: DEFAULT_SEED_ISO,
      },
    ],
    habits: [
      {
        id: 'habit-focus',
        name: 'Belajar fokus minimal 25 menit',
        streak: 1,
        lastCheckedDate: null,
        createdAt: DEFAULT_SEED_ISO,
      },
      {
        id: 'habit-journal',
        name: 'Tulis refleksi singkat sebelum tidur',
        streak: 1,
        lastCheckedDate: null,
        createdAt: DEFAULT_SEED_ISO,
      },
    ],
    todos: [
      {
        id: 'todo-eval',
        text: 'Evaluasi tampilan & alur fitur Cakraloka V1.0 di HP dan PC',
        priority: 'tinggi',
        done: false,
        createdAt: DEFAULT_SEED_ISO,
      },
      {
        id: 'todo-vrm',
        text: 'Unggah model VRoid .vrm pribadi di Cermin Kustomisasi',
        priority: 'sedang',
        done: false,
        createdAt: DEFAULT_SEED_ISO,
      },
    ],
    profile: {
      displayName: 'Cakraloka Creator',
      tagline: 'Membangun dunia digital 3D bergaya 2D anime & ruang berkarya pribadi',
      bio: 'Selamat datang di Galeri Karya Cakraloka. Pengunjung dapat menjelajahi proyek unggulan dan tulisan publik di sini, sementara ruang belajar & jurnal pribadi terlindungi untuk pemilik.',
      updatedAt: DEFAULT_SEED_ISO,
    },
    projects: [
      {
        id: 'proj-cakraloka',
        title: 'Cakraloka — Orbit Cakra',
        summary:
          'Dunia pribadi 3D bergaya 2D anime dengan kosmologi 3 lapis (Dunia Utama → Dunia Cabang → Retakan Portal), avatar VRM, dan ruang produktivitas terpadu.',
        tags: ['Three.js', 'TypeScript', 'VRM', 'PWA'],
        linkUrl: 'https://github.com/trimoy/cakraloka',
        featured: true,
        updatedAt: DEFAULT_SEED_ISO,
      },
      {
        id: 'proj-solterra',
        title: 'Solterra',
        summary:
          'Dunia cabang eksplorasi visual interaktif yang terhubung melalui gerbang hybrid di Dermaga Portal.',
        tags: ['Web 3D', 'Eksplorasi', 'Dunia Cabang'],
        linkUrl: 'https://github.com/trimoy/Solterra',
        featured: true,
        updatedAt: DEFAULT_SEED_ISO,
      },
    ],
  };
}

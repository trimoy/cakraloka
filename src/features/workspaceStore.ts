import {
  createDefaultWorkspaceData,
  todayDateKey,
  type HabitItem,
  type JournalEntry,
  type JournalMood,
  type PortfolioProfile,
  type PortfolioProject,
  type ReadingItem,
  type StudyNote,
  type TodoItem,
  type WorkspaceData,
} from './types';

const WORKSPACE_STORAGE_KEY = 'cakraloka.workspace.v1';

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function clampStr(raw: string, maxLen: number): string {
  return raw.trim().slice(0, maxLen);
}

function sanitizeOptionalUrl(raw: string): string {
  const trimmed = raw.trim().slice(0, 2048);
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '';
  } catch {
    return '';
  }
}

export class WorkspaceStore {
  private data: WorkspaceData;
  private readonly listeners = new Set<(data: WorkspaceData) => void>();

  constructor() {
    this.data = this.loadLocal();
  }

  getData(): WorkspaceData {
    return this.data;
  }

  subscribe(listener: (data: WorkspaceData) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  replaceAll(next: Partial<WorkspaceData>): void {
    this.data = this.sanitizeWorkspace(next);
    this.commit();
  }

  // --- Ruang Belajar: Notes, Reading List, Pomodoro Sessions ---
  addStudyNote(topic: string, title: string, content: string): StudyNote | null {
    const cleanTitle = clampStr(title, 140);
    if (!cleanTitle) return null;
    const note: StudyNote = {
      id: makeId('note'),
      topic: clampStr(topic, 60) || 'Umum',
      title: cleanTitle,
      content: clampStr(content, 4000),
      updatedAt: new Date().toISOString(),
    };
    this.data = {
      ...this.data,
      studyNotes: [note, ...this.data.studyNotes].slice(0, 120),
    };
    this.commit();
    return note;
  }

  deleteStudyNote(id: string): void {
    this.data = {
      ...this.data,
      studyNotes: this.data.studyNotes.filter((n) => n.id !== id),
    };
    this.commit();
  }

  addReadingItem(title: string, authorOrSource: string, url: string): ReadingItem | null {
    const cleanTitle = clampStr(title, 140);
    if (!cleanTitle) return null;
    const item: ReadingItem = {
      id: makeId('read'),
      title: cleanTitle,
      authorOrSource: clampStr(authorOrSource, 100) || 'Referensi Pribadi',
      status: 'belum',
      url: sanitizeOptionalUrl(url),
      updatedAt: new Date().toISOString(),
    };
    this.data = {
      ...this.data,
      readingList: [item, ...this.data.readingList].slice(0, 100),
    };
    this.commit();
    return item;
  }

  cycleReadingStatus(id: string): void {
    const order: ReadingItem['status'][] = ['belum', 'dibaca', 'selesai'];
    this.data = {
      ...this.data,
      readingList: this.data.readingList.map((item) => {
        if (item.id !== id) return item;
        const next = order[(order.indexOf(item.status) + 1) % order.length]!;
        return { ...item, status: next, updatedAt: new Date().toISOString() };
      }),
    };
    this.commit();
  }

  deleteReadingItem(id: string): void {
    this.data = {
      ...this.data,
      readingList: this.data.readingList.filter((r) => r.id !== id),
    };
    this.commit();
  }

  logStudySession(topic: string, minutes: number): void {
    const clampedMins = Math.max(1, Math.min(240, Math.round(minutes)));
    this.data = {
      ...this.data,
      studySessions: [
        {
          id: makeId('sess'),
          topic: clampStr(topic, 60) || 'Sesi Fokus',
          minutes: clampedMins,
          completedAt: new Date().toISOString(),
        },
        ...this.data.studySessions,
      ].slice(0, 200),
    };
    this.commit();
  }

  // --- Jurnal Harian ---
  addJournal(
    title: string,
    body: string,
    mood: JournalMood,
    isPublic: boolean,
  ): JournalEntry | null {
    const cleanTitle = clampStr(title, 140);
    const cleanBody = clampStr(body, 5000);
    if (!cleanTitle || !cleanBody) return null;
    const now = new Date().toISOString();
    const entry: JournalEntry = {
      id: makeId('journal'),
      title: cleanTitle,
      body: cleanBody,
      mood,
      isPublic,
      createdAt: now,
      updatedAt: now,
    };
    this.data = {
      ...this.data,
      journals: [entry, ...this.data.journals].slice(0, 200),
    };
    this.commit();
    return entry;
  }

  toggleJournalPublic(id: string): void {
    this.data = {
      ...this.data,
      journals: this.data.journals.map((j) =>
        j.id === id
          ? { ...j, isPublic: !j.isPublic, updatedAt: new Date().toISOString() }
          : j,
      ),
    };
    this.commit();
  }

  deleteJournal(id: string): void {
    this.data = {
      ...this.data,
      journals: this.data.journals.filter((j) => j.id !== id),
    };
    this.commit();
  }

  // --- Habit & To-Do ---
  addHabit(name: string): HabitItem | null {
    const cleanName = clampStr(name, 100);
    if (!cleanName) return null;
    const habit: HabitItem = {
      id: makeId('habit'),
      name: cleanName,
      streak: 0,
      lastCheckedDate: null,
      createdAt: new Date().toISOString(),
    };
    this.data = {
      ...this.data,
      habits: [...this.data.habits, habit].slice(0, 40),
    };
    this.commit();
    return habit;
  }

  toggleHabitToday(id: string): void {
    const today = todayDateKey();
    this.data = {
      ...this.data,
      habits: this.data.habits.map((h) => {
        if (h.id !== id) return h;
        if (h.lastCheckedDate === today) {
          return {
            ...h,
            streak: Math.max(0, h.streak - 1),
            lastCheckedDate: null,
          };
        }
        return {
          ...h,
          streak: h.streak + 1,
          lastCheckedDate: today,
        };
      }),
    };
    this.commit();
  }

  deleteHabit(id: string): void {
    this.data = {
      ...this.data,
      habits: this.data.habits.filter((h) => h.id !== id),
    };
    this.commit();
  }

  addTodo(text: string, priority: TodoItem['priority']): TodoItem | null {
    const cleanText = clampStr(text, 160);
    if (!cleanText) return null;
    const todo: TodoItem = {
      id: makeId('todo'),
      text: cleanText,
      priority,
      done: false,
      createdAt: new Date().toISOString(),
    };
    this.data = {
      ...this.data,
      todos: [todo, ...this.data.todos].slice(0, 120),
    };
    this.commit();
    return todo;
  }

  toggleTodo(id: string): void {
    this.data = {
      ...this.data,
      todos: this.data.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
    };
    this.commit();
  }

  deleteTodo(id: string): void {
    this.data = {
      ...this.data,
      todos: this.data.todos.filter((t) => t.id !== id),
    };
    this.commit();
  }

  // --- Galeri Karya (Public Portfolio Profile + Projects) ---
  updateProfile(patch: Partial<PortfolioProfile>): void {
    this.data = {
      ...this.data,
      profile: {
        displayName: clampStr(
          patch.displayName ?? this.data.profile.displayName,
          80,
        ) || 'Cakraloka Creator',
        tagline: clampStr(patch.tagline ?? this.data.profile.tagline, 160),
        bio: clampStr(patch.bio ?? this.data.profile.bio, 1200),
        updatedAt: new Date().toISOString(),
      },
    };
    this.commit();
  }

  addProject(
    title: string,
    summary: string,
    tagsRaw: string,
    linkUrl: string,
  ): PortfolioProject | null {
    const cleanTitle = clampStr(title, 120);
    if (!cleanTitle) return null;
    const tags = tagsRaw
      .split(',')
      .map((t) => clampStr(t, 28))
      .filter(Boolean)
      .slice(0, 6);

    const project: PortfolioProject = {
      id: makeId('proj'),
      title: cleanTitle,
      summary: clampStr(summary, 600),
      tags,
      linkUrl: sanitizeOptionalUrl(linkUrl),
      featured: true,
      updatedAt: new Date().toISOString(),
    };
    this.data = {
      ...this.data,
      projects: [project, ...this.data.projects].slice(0, 40),
    };
    this.commit();
    return project;
  }

  deleteProject(id: string): void {
    this.data = {
      ...this.data,
      projects: this.data.projects.filter((p) => p.id !== id),
    };
    this.commit();
  }

  private commit(): void {
    this.data = { ...this.data, updatedAt: new Date().toISOString() };
    try {
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors
    }
    for (const listener of this.listeners) {
      listener(this.data);
    }
  }

  private sanitizeWorkspace(input: unknown): WorkspaceData {
    const fallback = createDefaultWorkspaceData();
    const raw = (input && typeof input === 'object' ? input : {}) as Record<
      string,
      unknown
    >;
    const nowIso = new Date().toISOString();
    const asObjArray = (v: unknown, max: number): Array<Record<string, unknown>> =>
      Array.isArray(v)
        ? v
            .slice(0, max)
            .filter(
              (x): x is Record<string, unknown> =>
                Boolean(x && typeof x === 'object'),
            )
        : [];
    const str = (v: unknown, max: number, def = ''): string =>
      typeof v === 'string' ? clampStr(v, max) : def;
    const validMood = (v: unknown): JournalMood =>
      v === 'tenang' || v === 'semangat' || v === 'reflektif' || v === 'syukur'
        ? v
        : 'tenang';
    const validReadStatus = (v: unknown): ReadingItem['status'] =>
      v === 'belum' || v === 'dibaca' || v === 'selesai' ? v : 'belum';
    const validPriority = (v: unknown): TodoItem['priority'] =>
      v === 'tinggi' || v === 'sedang' || v === 'rendah' ? v : 'sedang';

    const studyNotes = Array.isArray(raw.studyNotes)
      ? asObjArray(raw.studyNotes, 120)
          .map((x) => ({
            id: str(x.id, 64) || makeId('note'),
            topic: str(x.topic, 60) || 'Umum',
            title: str(x.title, 140),
            content: str(x.content, 4000),
            updatedAt: str(x.updatedAt, 64) || nowIso,
          }))
          .filter((n) => n.title.length > 0)
      : fallback.studyNotes;

    const readingList = Array.isArray(raw.readingList)
      ? asObjArray(raw.readingList, 100)
          .map((x) => ({
            id: str(x.id, 64) || makeId('read'),
            title: str(x.title, 140),
            authorOrSource: str(x.authorOrSource, 100) || 'Referensi Pribadi',
            status: validReadStatus(x.status),
            url: sanitizeOptionalUrl(typeof x.url === 'string' ? x.url : ''),
            updatedAt: str(x.updatedAt, 64) || nowIso,
          }))
          .filter((r) => r.title.length > 0)
      : fallback.readingList;

    const studySessions = Array.isArray(raw.studySessions)
      ? asObjArray(raw.studySessions, 200).map((x) => ({
          id: str(x.id, 64) || makeId('sess'),
          topic: str(x.topic, 60) || 'Fokus Umum',
          minutes: Math.max(1, Math.min(240, Math.round(Number(x.minutes) || 25))),
          completedAt: str(x.completedAt, 64) || nowIso,
        }))
      : fallback.studySessions;

    const journals = Array.isArray(raw.journals)
      ? asObjArray(raw.journals, 200)
          .map((x) => ({
            id: str(x.id, 64) || makeId('jrn'),
            title: str(x.title, 140),
            body: str(x.body, 5000),
            mood: validMood(x.mood),
            isPublic: Boolean(x.isPublic),
            createdAt: str(x.createdAt, 64) || nowIso,
            updatedAt: str(x.updatedAt, 64) || nowIso,
          }))
          .filter((j) => j.title.length > 0 && j.body.length > 0)
      : fallback.journals;

    const habits = Array.isArray(raw.habits)
      ? asObjArray(raw.habits, 40)
          .map((x) => ({
            id: str(x.id, 64) || makeId('hab'),
            name: str(x.name, 80),
            streak: Math.max(0, Math.min(9999, Math.floor(Number(x.streak) || 0))),
            lastCheckedDate:
              typeof x.lastCheckedDate === 'string' &&
              /^\d{4}-\d{2}-\d{2}$/.test(x.lastCheckedDate)
                ? x.lastCheckedDate
                : null,
            createdAt: str(x.createdAt, 64) || nowIso,
          }))
          .filter((h) => h.name.length > 0)
      : fallback.habits;

    const todos = Array.isArray(raw.todos)
      ? asObjArray(raw.todos, 120)
          .map((x) => ({
            id: str(x.id, 64) || makeId('todo'),
            text: str(x.text, 160),
            done: Boolean(x.done),
            priority: validPriority(x.priority),
            createdAt: str(x.createdAt, 64) || nowIso,
          }))
          .filter((t) => t.text.length > 0)
      : fallback.todos;

    const projects = Array.isArray(raw.projects)
      ? asObjArray(raw.projects, 40)
          .map((x) => ({
            id: str(x.id, 64) || makeId('proj'),
            title: str(x.title, 120),
            summary: str(x.summary, 600),
            tags: Array.isArray(x.tags)
              ? x.tags
                  .map((t) => str(t, 32))
                  .filter((t) => t.length > 0)
                  .slice(0, 6)
              : [],
            linkUrl: sanitizeOptionalUrl(typeof x.linkUrl === 'string' ? x.linkUrl : ''),
            featured: Boolean(x.featured),
            updatedAt: str(x.updatedAt, 64) || nowIso,
          }))
          .filter((p) => p.title.length > 0)
      : fallback.projects;

    const rawProfile = (
      raw.profile && typeof raw.profile === 'object' ? raw.profile : fallback.profile
    ) as Record<string, unknown>;
    const profile: PortfolioProfile = {
      displayName: str(rawProfile.displayName, 80) || fallback.profile.displayName,
      tagline: str(rawProfile.tagline, 160) || fallback.profile.tagline,
      bio: str(rawProfile.bio, 1200) || fallback.profile.bio,
      updatedAt: str(rawProfile.updatedAt, 64) || nowIso,
    };

    return {
      version: 1,
      updatedAt: str(raw.updatedAt, 64) || nowIso,
      studyNotes,
      readingList,
      studySessions,
      journals,
      habits,
      todos,
      profile,
      projects,
    };
  }

  private loadLocal(): WorkspaceData {
    try {
      const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
      if (!raw) return createDefaultWorkspaceData();
      const parsed: unknown = JSON.parse(raw);
      return this.sanitizeWorkspace(parsed);
    } catch {
      return createDefaultWorkspaceData();
    }
  }
}

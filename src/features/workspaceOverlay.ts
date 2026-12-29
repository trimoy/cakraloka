import {
  todayDateKey,
  type JournalMood,
  type TodoItem,
  type WorkspaceData,
} from './types';
import type { WorkspaceStore } from './workspaceStore';

export type WorkspaceTabId = 'belajar' | 'jurnal' | 'habit' | 'galeri' | 'cloud';

export interface CloudUiState {
  configured: boolean;
  authenticated: boolean;
  isOwner: boolean;
  userEmail: string | null;
  userName: string | null;
  syncing: boolean;
  lastSyncedAt: string | null;
  statusMessage: string | null;
  showStandaloneLink: boolean;
  standaloneUrl: string;
}

export interface WorkspaceOverlayCallbacks {
  onTimerComplete: (minutes: number) => void;
  onUiTap: () => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

export interface WorkspaceOverlay {
  open: (tab?: WorkspaceTabId) => void;
  close: () => void;
  isOpen: () => boolean;
  updateCloudState: (state: CloudUiState) => void;
  dispose: () => void;
}

const TABS: ReadonlyArray<{ id: WorkspaceTabId; label: string }> = [
  { id: 'belajar', label: 'Belajar' },
  { id: 'jurnal', label: 'Jurnal' },
  { id: 'habit', label: 'Habit & Tugas' },
  { id: 'galeri', label: 'Galeri Karya' },
  { id: 'cloud', label: 'Cloud & Data' },
];

const MOOD_LABELS: Record<JournalMood, string> = {
  tenang: '☁️ Tenang',
  semangat: '✨ Semangat',
  reflektif: '🌙 Reflektif',
  syukur: '🌿 Syukur',
};

const READING_STATUS_LABELS = {
  belum: 'Belum',
  dibaca: 'Dibaca',
  selesai: 'Selesai ✓',
} as const;

export function createWorkspaceOverlay(
  parent: HTMLElement,
  store: WorkspaceStore,
  callbacks: WorkspaceOverlayCallbacks,
): WorkspaceOverlay {
  let open = false;
  let activeTab: WorkspaceTabId = 'belajar';
  let galleryEditMode = false;
  let cloudState: CloudUiState = {
    configured: false,
    authenticated: false,
    isOwner: true,
    userEmail: null,
    userName: null,
    syncing: false,
    lastSyncedAt: null,
    statusMessage: null,
    showStandaloneLink: false,
    standaloneUrl: window.location.href,
  };

  // Pomodoro Timer persistent state (continues ticking even when drawer closes!)
  let timerPresetMinutes = 25;
  let timerRemainingSec = 25 * 60;
  let timerRunning = false;
  let timerTopic = 'Fokus Utama';
  let timerInterval: number | null = null;
  let timerDisplayEl: HTMLElement | null = null;
  let timerStartBtnEl: HTMLButtonElement | null = null;

  const formatTimer = (sec: number): string => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const stopTimerInterval = (): void => {
    if (timerInterval !== null) {
      window.clearInterval(timerInterval);
      timerInterval = null;
    }
  };

  const toggleTimer = (): void => {
    callbacks.onUiTap();
    if (timerRunning) {
      timerRunning = false;
      stopTimerInterval();
    } else {
      if (timerRemainingSec <= 0) {
        timerRemainingSec = timerPresetMinutes * 60;
      }
      timerRunning = true;
      stopTimerInterval();
      timerInterval = window.setInterval(() => {
        timerRemainingSec = Math.max(0, timerRemainingSec - 1);
        if (timerDisplayEl) {
          timerDisplayEl.textContent = formatTimer(timerRemainingSec);
        }
        if (timerRemainingSec === 0) {
          timerRunning = false;
          stopTimerInterval();
          store.logStudySession(timerTopic, timerPresetMinutes);
          callbacks.onTimerComplete(timerPresetMinutes);
          if (timerStartBtnEl) {
            timerStartBtnEl.textContent = 'Mulai Lagi';
          }
        }
      }, 1000);
    }
    if (timerStartBtnEl) {
      timerStartBtnEl.textContent = timerRunning ? 'Jeda' : 'Mulai';
    }
  };

  const setTimerPreset = (minutes: number): void => {
    callbacks.onUiTap();
    timerRunning = false;
    stopTimerInterval();
    timerPresetMinutes = minutes;
    timerRemainingSec = minutes * 60;
    if (timerDisplayEl) timerDisplayEl.textContent = formatTimer(timerRemainingSec);
    if (timerStartBtnEl) timerStartBtnEl.textContent = 'Mulai';
  };

  // Root Drawer Backdrop + Glass Shell
  const backdrop = document.createElement('div');
  backdrop.className = 'ws-backdrop';
  backdrop.hidden = true;

  const drawer = document.createElement('section');
  drawer.className = 'hud-glass ws-drawer';
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-label', 'Ruang Kerja Cakraloka');

  const header = document.createElement('header');
  header.className = 'ws-header';

  const titleWrap = document.createElement('div');
  const title = document.createElement('h2');
  title.className = 'ws-title';
  title.textContent = 'Ruang Kerja Cakraloka';
  const subtitle = document.createElement('p');
  subtitle.className = 'ws-subtitle';
  subtitle.textContent = 'Dual-Mode Workspace · Tersimpan lokal & siap sinkron Cloud Firestore';
  titleWrap.append(title, subtitle);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'hud-close-btn';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Tutup Ruang Kerja');
  closeBtn.addEventListener('click', () => close());

  header.append(titleWrap, closeBtn);

  const tabBar = document.createElement('nav');
  tabBar.className = 'ws-tabs';
  tabBar.setAttribute('aria-label', 'Tab Ruang Kerja');

  const tabButtons = new Map<WorkspaceTabId, HTMLButtonElement>();
  for (const t of TABS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hud-chip ws-tab-btn';
    btn.textContent = t.label;
    btn.addEventListener('click', () => {
      callbacks.onUiTap();
      activeTab = t.id;
      renderBody();
    });
    tabButtons.set(t.id, btn);
    tabBar.append(btn);
  }

  const body = document.createElement('div');
  body.className = 'ws-body';

  drawer.append(header, tabBar, body);
  backdrop.append(drawer);
  parent.append(backdrop);

  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop) {
      close();
    }
  });

  // -------------------------------------------------------------------------
  // Tab Renderers
  // -------------------------------------------------------------------------
  const renderBelajarTab = (data: WorkspaceData): void => {
    const totalMinutes = data.studySessions.reduce((acc, s) => acc + s.minutes, 0);

    // 1. Pomodoro / Deep Work Card
    const timerCard = document.createElement('div');
    timerCard.className = 'ws-card ws-timer-card';

    const timerHead = document.createElement('div');
    timerHead.className = 'ws-row-between';
    const tLabel = document.createElement('strong');
    tLabel.textContent = 'Timer Fokus (Pomodoro / Deep Work)';
    const tStats = document.createElement('span');
    tStats.className = 'ws-badge';
    tStats.textContent = `${totalMinutes} mnt · ${data.studySessions.length} sesi`;
    timerHead.append(tLabel, tStats);

    const timerDisplay = document.createElement('div');
    timerDisplay.className = 'ws-timer-display';
    timerDisplay.textContent = formatTimer(timerRemainingSec);
    timerDisplayEl = timerDisplay;

    const topicInput = document.createElement('input');
    topicInput.type = 'text';
    topicInput.className = 'hud-input';
    topicInput.value = timerTopic;
    topicInput.maxLength = 60;
    topicInput.placeholder = 'Topik sesi fokus saat ini...';
    topicInput.addEventListener('input', () => {
      timerTopic = topicInput.value.trim() || 'Fokus Utama';
    });

    const presetRow = document.createElement('div');
    presetRow.className = 'hud-chip-grid';
    for (const [mins, lbl] of [
      [25, '25m Fokus'],
      [50, '50m Deep'],
      [5, '5m Rehat'],
    ] as const) {
      const pBtn = document.createElement('button');
      pBtn.type = 'button';
      pBtn.className = 'hud-chip';
      pBtn.textContent = lbl;
      pBtn.dataset.active = String(timerPresetMinutes === mins);
      pBtn.addEventListener('click', () => {
        setTimerPreset(mins);
        renderBody();
      });
      presetRow.append(pBtn);
    }

    const ctrlRow = document.createElement('div');
    ctrlRow.className = 'hud-chip-grid';
    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.className = 'hud-chip hud-chip--primary';
    startBtn.textContent = timerRunning ? 'Jeda' : 'Mulai';
    startBtn.addEventListener('click', toggleTimer);
    timerStartBtnEl = startBtn;

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'hud-chip';
    resetBtn.textContent = 'Reset';
    resetBtn.addEventListener('click', () => setTimerPreset(timerPresetMinutes));

    const logNowBtn = document.createElement('button');
    logNowBtn.type = 'button';
    logNowBtn.className = 'hud-chip';
    logNowBtn.textContent = '+ Catat Sesi';
    logNowBtn.addEventListener('click', () => {
      callbacks.onUiTap();
      store.logStudySession(timerTopic, timerPresetMinutes);
    });

    ctrlRow.append(startBtn, resetBtn, logNowBtn);
    timerCard.append(timerHead, timerDisplay, topicInput, presetRow, ctrlRow);

    // 2. Study Notes by Topic
    const notesCard = document.createElement('div');
    notesCard.className = 'ws-card';
    const notesTitle = document.createElement('h3');
    notesTitle.className = 'ws-section-title';
    notesTitle.textContent = `Catatan Materi (${data.studyNotes.length})`;

    const noteForm = document.createElement('form');
    noteForm.className = 'ws-form';
    const topicIn = document.createElement('input');
    topicIn.className = 'hud-input';
    topicIn.placeholder = 'Topik (misal: Three.js, Matematika, Bahasa)';
    topicIn.maxLength = 60;
    const titleIn = document.createElement('input');
    titleIn.className = 'hud-input';
    titleIn.placeholder = 'Judul catatan...';
    titleIn.required = true;
    titleIn.maxLength = 140;
    const contentIn = document.createElement('textarea');
    contentIn.className = 'hud-input ws-textarea';
    contentIn.placeholder = 'Ringkasan inti atau poin belajar...';
    contentIn.rows = 2;
    contentIn.maxLength = 4000;
    const saveNoteBtn = document.createElement('button');
    saveNoteBtn.type = 'submit';
    saveNoteBtn.className = 'hud-chip hud-chip--primary';
    saveNoteBtn.textContent = '+ Simpan Catatan';
    noteForm.append(topicIn, titleIn, contentIn, saveNoteBtn);
    noteForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (store.addStudyNote(topicIn.value, titleIn.value, contentIn.value)) {
        callbacks.onUiTap();
        titleIn.value = '';
        contentIn.value = '';
      }
    });

    const notesList = document.createElement('div');
    notesList.className = 'ws-list';
    for (const note of data.studyNotes) {
      const item = document.createElement('article');
      item.className = 'ws-item';
      const head = document.createElement('div');
      head.className = 'ws-row-between';
      const left = document.createElement('div');
      const badge = document.createElement('span');
      badge.className = 'ws-badge';
      badge.textContent = note.topic;
      const h = document.createElement('strong');
      h.textContent = ` ${note.title}`;
      left.append(badge, h);
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'ws-icon-btn';
      del.textContent = '×';
      del.setAttribute('aria-label', `Hapus catatan ${note.title}`);
      del.addEventListener('click', () => store.deleteStudyNote(note.id));
      head.append(left, del);

      const p = document.createElement('p');
      p.className = 'ws-item-body';
      p.textContent = note.content;
      item.append(head, p);
      notesList.append(item);
    }
    notesCard.append(notesTitle, noteForm, notesList);

    // 3. Reading List
    const readCard = document.createElement('div');
    readCard.className = 'ws-card';
    const readTitle = document.createElement('h3');
    readTitle.className = 'ws-section-title';
    readTitle.textContent = `Daftar Bacaan (${data.readingList.length})`;

    const readForm = document.createElement('form');
    readForm.className = 'ws-form ws-form--inline';
    const rTitleIn = document.createElement('input');
    rTitleIn.className = 'hud-input';
    rTitleIn.placeholder = 'Judul buku / artikel...';
    rTitleIn.required = true;
    const rSourceIn = document.createElement('input');
    rSourceIn.className = 'hud-input';
    rSourceIn.placeholder = 'Penulis / sumber';
    const rUrlIn = document.createElement('input');
    rUrlIn.className = 'hud-input';
    rUrlIn.type = 'url';
    rUrlIn.placeholder = 'URL opsional (https://...)';
    const rBtn = document.createElement('button');
    rBtn.type = 'submit';
    rBtn.className = 'hud-chip hud-chip--primary';
    rBtn.textContent = '+ Bacaan';
    readForm.append(rTitleIn, rSourceIn, rUrlIn, rBtn);
    readForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (store.addReadingItem(rTitleIn.value, rSourceIn.value, rUrlIn.value)) {
        callbacks.onUiTap();
        rTitleIn.value = '';
        rSourceIn.value = '';
        rUrlIn.value = '';
      }
    });

    const readList = document.createElement('div');
    readList.className = 'ws-list';
    for (const r of data.readingList) {
      const row = document.createElement('div');
      row.className = 'ws-item ws-row-between';
      const info = document.createElement('div');
      if (r.url) {
        const a = document.createElement('a');
        a.href = r.url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.className = 'ws-link';
        a.textContent = `${r.title} ↗`;
        info.append(a);
      } else {
        const s = document.createElement('strong');
        s.textContent = r.title;
        info.append(s);
      }
      const sub = document.createElement('div');
      sub.className = 'ws-muted';
      sub.textContent = r.authorOrSource;
      info.append(sub);

      const right = document.createElement('div');
      right.className = 'ws-row-actions';
      const statusBtn = document.createElement('button');
      statusBtn.type = 'button';
      statusBtn.className = 'hud-chip';
      statusBtn.dataset.active = String(r.status === 'selesai');
      statusBtn.textContent = READING_STATUS_LABELS[r.status];
      statusBtn.addEventListener('click', () => {
        callbacks.onUiTap();
        store.cycleReadingStatus(r.id);
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'ws-icon-btn';
      del.textContent = '×';
      del.setAttribute('aria-label', `Hapus ${r.title}`);
      del.addEventListener('click', () => store.deleteReadingItem(r.id));
      right.append(statusBtn, del);
      row.append(info, right);
      readList.append(row);
    }
    readCard.append(readTitle, readForm, readList);

    body.replaceChildren(timerCard, notesCard, readCard);
  };

  const renderJurnalTab = (data: WorkspaceData): void => {
    const card = document.createElement('div');
    card.className = 'ws-card';
    const heading = document.createElement('h3');
    heading.className = 'ws-section-title';
    heading.textContent = 'Tulis Jurnal Harian';

    const form = document.createElement('form');
    form.className = 'ws-form';

    const jTitle = document.createElement('input');
    jTitle.className = 'hud-input';
    jTitle.placeholder = 'Judul refleksi hari ini...';
    jTitle.required = true;
    jTitle.maxLength = 140;

    const jBody = document.createElement('textarea');
    jBody.className = 'hud-input ws-textarea';
    jBody.placeholder = 'Tulis pikiran, pelajaran, atau momen tenangmu hari ini...';
    jBody.required = true;
    jBody.rows = 3;
    jBody.maxLength = 5000;

    const optsRow = document.createElement('div');
    optsRow.className = 'ws-row-between';

    const moodSel = document.createElement('select');
    moodSel.className = 'hud-input ws-select-sm';
    moodSel.setAttribute('aria-label', 'Suasana hati jurnal');
    for (const [mKey, mLbl] of Object.entries(MOOD_LABELS)) {
      const opt = document.createElement('option');
      opt.value = mKey;
      opt.textContent = mLbl;
      moodSel.append(opt);
    }

    const pubLabel = document.createElement('label');
    pubLabel.className = 'ws-check-label';
    const pubCheck = document.createElement('input');
    pubCheck.type = 'checkbox';
    pubLabel.append(pubCheck, document.createTextNode(' Tampilkan di Galeri Publik'));

    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'hud-chip hud-chip--primary';
    submitBtn.textContent = '+ Simpan Jurnal';

    optsRow.append(moodSel, pubLabel);
    form.append(jTitle, jBody, optsRow, submitBtn);
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (
        store.addJournal(
          jTitle.value,
          jBody.value,
          moodSel.value as JournalMood,
          pubCheck.checked,
        )
      ) {
        callbacks.onUiTap();
        jTitle.value = '';
        jBody.value = '';
        pubCheck.checked = false;
      }
    });
    card.append(heading, form);

    const listCard = document.createElement('div');
    listCard.className = 'ws-card';
    const listTitle = document.createElement('h3');
    listTitle.className = 'ws-section-title';
    listTitle.textContent = `Catatan Jurnal (${data.journals.length})`;

    const list = document.createElement('div');
    list.className = 'ws-list';
    for (const entry of data.journals) {
      const art = document.createElement('article');
      art.className = 'ws-item';

      const head = document.createElement('div');
      head.className = 'ws-row-between';
      const meta = document.createElement('div');
      const moodBadge = document.createElement('span');
      moodBadge.className = 'ws-badge';
      moodBadge.textContent = MOOD_LABELS[entry.mood];
      const titleEl = document.createElement('strong');
      titleEl.textContent = ` ${entry.title}`;
      meta.append(moodBadge, titleEl);

      const act = document.createElement('div');
      act.className = 'ws-row-actions';
      const visBtn = document.createElement('button');
      visBtn.type = 'button';
      visBtn.className = 'hud-chip';
      visBtn.dataset.active = String(entry.isPublic);
      visBtn.textContent = entry.isPublic ? 'Publik' : 'Privat';
      visBtn.addEventListener('click', () => {
        callbacks.onUiTap();
        store.toggleJournalPublic(entry.id);
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'ws-icon-btn';
      del.textContent = '×';
      del.setAttribute('aria-label', `Hapus jurnal ${entry.title}`);
      del.addEventListener('click', () => store.deleteJournal(entry.id));
      act.append(visBtn, del);
      head.append(meta, act);

      const bodyP = document.createElement('p');
      bodyP.className = 'ws-item-body';
      bodyP.textContent = entry.body;

      art.append(head, bodyP);
      list.append(art);
    }
    listCard.append(listTitle, list);
    body.replaceChildren(card, listCard);
  };

  const renderHabitTab = (data: WorkspaceData): void => {
    const today = todayDateKey();

    // Habits Card
    const habitCard = document.createElement('div');
    habitCard.className = 'ws-card';
    const hTitle = document.createElement('h3');
    hTitle.className = 'ws-section-title';
    hTitle.textContent = `Pelacak Kebiasaan Harian (${today})`;

    const hForm = document.createElement('form');
    hForm.className = 'ws-form ws-form--row';
    const hIn = document.createElement('input');
    hIn.className = 'hud-input';
    hIn.placeholder = 'Tambah kebiasaan baru...';
    hIn.required = true;
    const hBtn = document.createElement('button');
    hBtn.type = 'submit';
    hBtn.className = 'hud-chip hud-chip--primary';
    hBtn.textContent = '+ Habit';
    hForm.append(hIn, hBtn);
    hForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (store.addHabit(hIn.value)) {
        callbacks.onUiTap();
        hIn.value = '';
      }
    });

    const hList = document.createElement('div');
    hList.className = 'ws-list';
    for (const h of data.habits) {
      const doneToday = h.lastCheckedDate === today;
      const row = document.createElement('div');
      row.className = 'ws-item ws-row-between';

      const left = document.createElement('div');
      const nameEl = document.createElement('strong');
      nameEl.textContent = h.name;
      const streakEl = document.createElement('div');
      streakEl.className = 'ws-muted';
      streakEl.textContent = `🔥 Streak ${h.streak} hari`;
      left.append(nameEl, streakEl);

      const right = document.createElement('div');
      right.className = 'ws-row-actions';
      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = 'hud-chip';
      checkBtn.dataset.active = String(doneToday);
      checkBtn.textContent = doneToday ? 'Selesai ✓' : 'Check-in';
      checkBtn.addEventListener('click', () => {
        callbacks.onUiTap();
        store.toggleHabitToday(h.id);
      });
      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'ws-icon-btn';
      del.textContent = '×';
      del.setAttribute('aria-label', `Hapus kebiasaan ${h.name}`);
      del.addEventListener('click', () => store.deleteHabit(h.id));
      right.append(checkBtn, del);
      row.append(left, right);
      hList.append(row);
    }
    habitCard.append(hTitle, hForm, hList);

    // To-Do Card
    const todoCard = document.createElement('div');
    todoCard.className = 'ws-card';
    const doneCount = data.todos.filter((t) => t.done).length;
    const tTitle = document.createElement('h3');
    tTitle.className = 'ws-section-title';
    tTitle.textContent = `Daftar Tugas (${doneCount}/${data.todos.length} selesai)`;

    const tForm = document.createElement('form');
    tForm.className = 'ws-form ws-form--row';
    const tIn = document.createElement('input');
    tIn.className = 'hud-input';
    tIn.placeholder = 'Tambah tugas baru...';
    tIn.required = true;
    const pSel = document.createElement('select');
    pSel.className = 'hud-input ws-select-xs';
    pSel.setAttribute('aria-label', 'Prioritas tugas');
    pSel.innerHTML = `
      <option value="tinggi">Tinggi</option>
      <option value="sedang" selected>Sedang</option>
      <option value="rendah">Rendah</option>
    `;
    const tBtn = document.createElement('button');
    tBtn.type = 'submit';
    tBtn.className = 'hud-chip hud-chip--primary';
    tBtn.textContent = '+ Tugas';
    tForm.append(tIn, pSel, tBtn);
    tForm.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (store.addTodo(tIn.value, pSel.value as TodoItem['priority'])) {
        callbacks.onUiTap();
        tIn.value = '';
      }
    });

    const tList = document.createElement('div');
    tList.className = 'ws-list';
    for (const todo of data.todos) {
      const row = document.createElement('div');
      row.className = 'ws-item ws-row-between';

      const checkLabel = document.createElement('label');
      checkLabel.className = todo.done
        ? 'ws-check-label ws-todo-done'
        : 'ws-check-label';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = todo.done;
      cb.addEventListener('change', () => {
        callbacks.onUiTap();
        store.toggleTodo(todo.id);
      });
      const badge = document.createElement('span');
      badge.className = 'ws-badge';
      badge.textContent = todo.priority;
      checkLabel.append(cb, badge, document.createTextNode(` ${todo.text}`));

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'ws-icon-btn';
      del.textContent = '×';
      del.setAttribute('aria-label', `Hapus tugas ${todo.text}`);
      del.addEventListener('click', () => store.deleteTodo(todo.id));

      row.append(checkLabel, del);
      tList.append(row);
    }
    todoCard.append(tTitle, tForm, tList);
    body.replaceChildren(habitCard, todoCard);
  };

  const renderGaleriTab = (data: WorkspaceData): void => {
    // Public Creator Profile Banner
    const profileCard = document.createElement('div');
    profileCard.className = 'ws-card';
    const pHead = document.createElement('div');
    pHead.className = 'ws-row-between';
    const pTitleWrap = document.createElement('div');
    const pName = document.createElement('h3');
    pName.className = 'ws-section-title';
    pName.textContent = data.profile.displayName;
    const pTag = document.createElement('p');
    pTag.className = 'ws-muted';
    pTag.textContent = data.profile.tagline;
    pTitleWrap.append(pName, pTag);

    const canEditGallery = !cloudState.configured || cloudState.isOwner;
    if (!canEditGallery) {
      galleryEditMode = false;
    }

    if (canEditGallery) {
      const editToggle = document.createElement('button');
      editToggle.type = 'button';
      editToggle.className = 'hud-chip';
      editToggle.dataset.active = String(galleryEditMode);
      editToggle.textContent = galleryEditMode ? 'Selesai Edit' : 'Edit Galeri';
      editToggle.addEventListener('click', () => {
        callbacks.onUiTap();
        galleryEditMode = !galleryEditMode;
        renderBody();
      });
      pHead.append(pTitleWrap, editToggle);
    } else {
      const visitorBadge = document.createElement('span');
      visitorBadge.className = 'ws-badge';
      visitorBadge.textContent = 'Galeri Publik';
      pHead.append(pTitleWrap, visitorBadge);
    }

    const bioP = document.createElement('p');
    bioP.className = 'ws-item-body';
    bioP.textContent = data.profile.bio;
    profileCard.append(pHead, bioP);

    if (galleryEditMode) {
      const editForm = document.createElement('form');
      editForm.className = 'ws-form hud-mt-sm';
      const nameIn = document.createElement('input');
      nameIn.className = 'hud-input';
      nameIn.value = data.profile.displayName;
      nameIn.placeholder = 'Nama profil publik';
      const tagIn = document.createElement('input');
      tagIn.className = 'hud-input';
      tagIn.value = data.profile.tagline;
      tagIn.placeholder = 'Tagline singkat';
      const bioIn = document.createElement('textarea');
      bioIn.className = 'hud-input ws-textarea';
      bioIn.value = data.profile.bio;
      bioIn.rows = 2;
      const saveProfBtn = document.createElement('button');
      saveProfBtn.type = 'submit';
      saveProfBtn.className = 'hud-chip hud-chip--primary';
      saveProfBtn.textContent = 'Simpan Profil';
      editForm.append(nameIn, tagIn, bioIn, saveProfBtn);
      editForm.addEventListener('submit', (ev) => {
        ev.preventDefault();
        store.updateProfile({
          displayName: nameIn.value,
          tagline: tagIn.value,
          bio: bioIn.value,
        });
        callbacks.onUiTap();
      });
      profileCard.append(editForm);
    }

    // Projects Showcase Card
    const projCard = document.createElement('div');
    projCard.className = 'ws-card';
    const projHeading = document.createElement('h3');
    projHeading.className = 'ws-section-title';
    projHeading.textContent = `Etalase Proyek Publik (${data.projects.length})`;
    projCard.append(projHeading);

    if (galleryEditMode) {
      const addProjForm = document.createElement('form');
      addProjForm.className = 'ws-form';
      const ptIn = document.createElement('input');
      ptIn.className = 'hud-input';
      ptIn.placeholder = 'Nama proyek baru...';
      ptIn.required = true;
      const psIn = document.createElement('textarea');
      psIn.className = 'hud-input ws-textarea';
      psIn.placeholder = 'Deskripsi singkat karya...';
      psIn.rows = 2;
      const pTagsIn = document.createElement('input');
      pTagsIn.className = 'hud-input';
      pTagsIn.placeholder = 'Tag dipisah koma (misal: Three.js, Web, Desain)';
      const pUrlIn = document.createElement('input');
      pUrlIn.className = 'hud-input';
      pUrlIn.type = 'url';
      pUrlIn.placeholder = 'Tautan demo/repo (https://...)';
      const pSaveBtn = document.createElement('button');
      pSaveBtn.type = 'submit';
      pSaveBtn.className = 'hud-chip hud-chip--primary';
      pSaveBtn.textContent = '+ Tambah Proyek';
      addProjForm.append(ptIn, psIn, pTagsIn, pUrlIn, pSaveBtn);
      addProjForm.addEventListener('submit', (ev) => {
        ev.preventDefault();
        if (store.addProject(ptIn.value, psIn.value, pTagsIn.value, pUrlIn.value)) {
          callbacks.onUiTap();
          ptIn.value = '';
          psIn.value = '';
          pTagsIn.value = '';
          pUrlIn.value = '';
        }
      });
      projCard.append(addProjForm);
    }

    const projGrid = document.createElement('div');
    projGrid.className = 'ws-list';
    for (const proj of data.projects) {
      const item = document.createElement('article');
      item.className = 'ws-item';
      const head = document.createElement('div');
      head.className = 'ws-row-between';
      const titleEl = document.createElement('strong');
      titleEl.textContent = proj.title;

      const right = document.createElement('div');
      right.className = 'ws-row-actions';
      if (proj.linkUrl) {
        const link = document.createElement('a');
        link.href = proj.linkUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.className = 'hud-chip hud-chip--link';
        link.textContent = 'Buka ↗';
        right.append(link);
      }
      if (galleryEditMode) {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'ws-icon-btn';
        del.textContent = '×';
        del.setAttribute('aria-label', `Hapus proyek ${proj.title}`);
        del.addEventListener('click', () => store.deleteProject(proj.id));
        right.append(del);
      }
      head.append(titleEl, right);

      const desc = document.createElement('p');
      desc.className = 'ws-item-body';
      desc.textContent = proj.summary;

      const tagsRow = document.createElement('div');
      tagsRow.className = 'hud-chip-grid hud-mt-sm';
      for (const tag of proj.tags) {
        const chip = document.createElement('span');
        chip.className = 'ws-badge';
        chip.textContent = tag;
        tagsRow.append(chip);
      }

      item.append(head, desc, tagsRow);
      projGrid.append(item);
    }
    projCard.append(projGrid);

    // Public Journal Writings automatically surfaced in Galeri Karya
    const publicNotes = data.journals.filter((j) => j.isPublic);
    const notesCard = document.createElement('div');
    notesCard.className = 'ws-card';
    const nTitle = document.createElement('h3');
    nTitle.className = 'ws-section-title';
    nTitle.textContent = `Tulisan Publik (${publicNotes.length})`;
    const nList = document.createElement('div');
    nList.className = 'ws-list';
    if (publicNotes.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'ws-muted';
      empty.textContent =
        'Belum ada jurnal publik. Aktifkan status "Publik" pada catatan di tab Jurnal untuk menampilkannya di sini.';
      nList.append(empty);
    } else {
      for (const j of publicNotes) {
        const art = document.createElement('article');
        art.className = 'ws-item';
        const h = document.createElement('strong');
        h.textContent = `${MOOD_LABELS[j.mood]} · ${j.title}`;
        const p = document.createElement('p');
        p.className = 'ws-item-body';
        p.textContent = j.body;
        art.append(h, p);
        nList.append(art);
      }
    }
    notesCard.append(nTitle, nList);

    body.replaceChildren(profileCard, projCard, notesCard);
  };

  const renderCloudTab = (): void => {
    // 1. Firebase Auth & Cloud Firestore Sync Card
    const cloudCard = document.createElement('div');
    cloudCard.className = 'ws-card';
    const cTitle = document.createElement('h3');
    cTitle.className = 'ws-section-title';
    cTitle.textContent = 'Login Google & Cloud Sync (HP ↔ PC)';

    const cStatus = document.createElement('p');
    cStatus.className = 'ws-item-body';
    if (!cloudState.configured) {
      cStatus.textContent =
        'Mode Lokal aktif: semua data Ruang Belajar, Jurnal, Habit, Galeri, Portal 3 Lapis, & Avatar tersimpan aman di browser ini. Begitu konfigurasi Firebase Web App (firebase-applet-config.json) dipasang, tombol Login Google di sini otomatis menyinkronkan data HP ↔ PC via Cloud Firestore.';
    } else if (cloudState.authenticated) {
      cStatus.textContent = `Masuk sebagai ${cloudState.userName ?? cloudState.userEmail ?? 'Pemilik'} (${cloudState.userEmail ?? ''}).${
        cloudState.lastSyncedAt ? ` Sinkron terakhir: ${cloudState.lastSyncedAt}` : ''
      }`;
    } else {
      cStatus.textContent =
        'Proyek Firebase terhubung. Masuk dengan akun Google untuk menyinkronkan seluruh data pribadimu antar HP dan PC secara aman.';
    }

    const authRow = document.createElement('div');
    authRow.className = 'hud-chip-grid hud-mt-sm';

    if (cloudState.configured && cloudState.authenticated) {
      const syncBtn = document.createElement('button');
      syncBtn.type = 'button';
      syncBtn.className = 'hud-chip hud-chip--primary';
      syncBtn.disabled = cloudState.syncing;
      syncBtn.textContent = cloudState.syncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang';
      syncBtn.addEventListener('click', () => callbacks.onSyncNow());

      const outBtn = document.createElement('button');
      outBtn.type = 'button';
      outBtn.className = 'hud-chip';
      outBtn.textContent = 'Keluar';
      outBtn.addEventListener('click', () => callbacks.onSignOut());
      authRow.append(syncBtn, outBtn);
    } else if (cloudState.configured) {
      const loginBtn = document.createElement('button');
      loginBtn.type = 'button';
      loginBtn.className = 'hud-chip hud-chip--primary';
      loginBtn.textContent = 'Masuk dengan Google';
      loginBtn.addEventListener('click', () => callbacks.onSignInGoogle());
      authRow.append(loginBtn);
    }

    cloudCard.append(cTitle, cStatus, authRow);

    if (cloudState.showStandaloneLink) {
      const fallbackLink = document.createElement('a');
      fallbackLink.href = cloudState.standaloneUrl;
      fallbackLink.target = '_blank';
      fallbackLink.rel = 'noopener noreferrer';
      fallbackLink.className = 'hud-chip hud-chip--link hud-mt-sm';
      fallbackLink.textContent = 'Open in Browser to Sign In ↗';
      cloudCard.append(fallbackLink);
    }

    if (cloudState.statusMessage) {
      const note = document.createElement('p');
      note.className = 'hud-panel-footnote';
      note.textContent = cloudState.statusMessage;
      cloudCard.append(note);
    }

    // 2. Full JSON Backup & Restore Card
    const backupCard = document.createElement('div');
    backupCard.className = 'ws-card';
    const bTitle = document.createElement('h3');
    bTitle.className = 'ws-section-title';
    bTitle.textContent = 'Backup & Pulihkan Data (JSON)';
    const bDesc = document.createElement('p');
    bDesc.className = 'ws-item-body';
    bDesc.textContent =
      'Unduh salinan lengkap seluruh catatan Ruang Belajar, Jurnal, Habit/Tugas, Galeri Karya, Peta Portal 3 Lapis, dan gaya Avatar ke satu file JSON (bisa dipindahkan kapan saja antara HP & PC).';

    const bRow = document.createElement('div');
    bRow.className = 'hud-chip-grid hud-mt-sm';

    const exportBtn = document.createElement('button');
    exportBtn.type = 'button';
    exportBtn.className = 'hud-chip hud-chip--primary';
    exportBtn.textContent = 'Ekspor Backup JSON';
    exportBtn.addEventListener('click', () => callbacks.onExportBackup());

    const importInput = document.createElement('input');
    importInput.type = 'file';
    importInput.accept = '.json,application/json';
    importInput.hidden = true;
    importInput.addEventListener('change', () => {
      const f = importInput.files?.[0];
      if (f) {
        callbacks.onImportBackup(f);
        importInput.value = '';
      }
    });

    const importBtn = document.createElement('button');
    importBtn.type = 'button';
    importBtn.className = 'hud-chip';
    importBtn.textContent = 'Impor Backup JSON';
    importBtn.addEventListener('click', () => importInput.click());

    bRow.append(exportBtn, importBtn, importInput);
    backupCard.append(bTitle, bDesc, bRow);

    body.replaceChildren(cloudCard, backupCard);
  };

  const renderBody = (): void => {
    for (const [id, btn] of tabButtons) {
      btn.dataset.active = String(id === activeTab);
      btn.setAttribute('aria-selected', String(id === activeTab));
    }
    timerDisplayEl = null;
    timerStartBtnEl = null;

    const data = store.getData();
    if (activeTab === 'belajar') renderBelajarTab(data);
    else if (activeTab === 'jurnal') renderJurnalTab(data);
    else if (activeTab === 'habit') renderHabitTab(data);
    else if (activeTab === 'galeri') renderGaleriTab(data);
    else renderCloudTab();
  };

  const unsubStore = store.subscribe(() => {
    if (open) {
      renderBody();
    }
  });

  const openDrawer = (tab?: WorkspaceTabId): void => {
    if (tab) activeTab = tab;
    open = true;
    backdrop.hidden = false;
    renderBody();
  };

  const close = (): void => {
    open = false;
    backdrop.hidden = true;
  };

  const onKeyDown = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape' && open) {
      close();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  return {
    open: openDrawer,
    close,
    isOpen: () => open,
    updateCloudState(next) {
      cloudState = next;
      if (open && activeTab === 'cloud') {
        renderCloudTab();
      }
    },
    dispose() {
      stopTimerInterval();
      unsubStore();
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}

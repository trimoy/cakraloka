import {
  PHASE_LABELS,
  PHASE_PRESET_HOURS,
  type AtmosphereState,
  type QualityConfig,
  type QualityPreset,
  type TimeMode,
  type TimePhase,
} from '@/engine';
import {
  ORBIT_ISLANDS,
  WORLD_COSMOLOGY,
  type OrbitIslandId,
} from '@/world';

export type ActiveFocus = 'overview' | OrbitIslandId;

export interface HudCallbacks {
  onFocusChange: (target: ActiveFocus) => void;
  onSetRealtime: () => void;
  onSetManualHour: (hour: number) => void;
  onSetQualityPreset: (preset: QualityPreset) => void;
}

export interface CakralokaHud {
  setActiveFocus: (target: ActiveFocus, showCard?: boolean) => void;
  updateAtmosphere: (atmosphere: AtmosphereState, timeMode: TimeMode) => void;
  updateQuality: (config: QualityConfig, preset: QualityPreset, fps: number) => void;
  closePanels: () => void;
  dispose: () => void;
}

type PanelId = 'sky' | 'quality' | 'cosmology';

const QUALITY_OPTIONS: ReadonlyArray<{ id: QualityPreset; label: string }> = [
  { id: 'auto', label: 'Otomatis' },
  { id: 'low', label: 'Hemat' },
  { id: 'balanced', label: 'Seimbang' },
  { id: 'high', label: 'Tinggi' },
];

const TIME_PHASES: readonly TimePhase[] = ['fajar', 'siang', 'senja', 'malam'];

export function createCakralokaHud(
  mount: HTMLElement,
  callbacks: HudCallbacks,
): CakralokaHud {
  mount.className = 'hud-root';
  mount.dataset.skyTone = 'light';
  mount.dataset.cleanMode = 'false';

  let openPanel: PanelId | null = null;
  let activeFocus: ActiveFocus = 'overview';
  let cleanMode = false;
  let sliderDragging = false;

  // -------------------------------------------------------------------------
  // Top Bar: Brand & Celestial Pill (Left) + Action Controls (Right)
  // -------------------------------------------------------------------------
  const topBar = document.createElement('header');
  topBar.className = 'hud-topbar';

  const brandPill = document.createElement('div');
  brandPill.className = 'hud-glass hud-brand-pill';

  const brandName = document.createElement('span');
  brandName.className = 'hud-brand-name';
  brandName.textContent = 'Cakraloka';

  const brandSep = document.createElement('span');
  brandSep.className = 'hud-dot';
  brandSep.setAttribute('aria-hidden', 'true');

  const clockEl = document.createElement('span');
  clockEl.className = 'hud-celestial-text';
  clockEl.textContent = '--:-- · Siang';

  const moonEl = document.createElement('span');
  moonEl.className = 'hud-moon-pill';
  moonEl.textContent = '🌕 Purnama';

  brandPill.append(brandName, brandSep, clockEl, moonEl);

  const actions = document.createElement('div');
  actions.className = 'hud-actions';

  const makeActionBtn = (
    label: string,
    ariaLabel: string,
    controlsId?: string,
  ): HTMLButtonElement => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hud-glass hud-btn';
    btn.textContent = label;
    btn.setAttribute('aria-label', ariaLabel);
    if (controlsId) {
      btn.setAttribute('aria-controls', controlsId);
      btn.setAttribute('aria-expanded', 'false');
    }
    return btn;
  };

  const skyBtn = makeActionBtn('Langit', 'Pengaturan langit dan waktu', 'panel-sky');
  const qualityBtn = makeActionBtn('Grafis', 'Pengaturan kualitas grafis', 'panel-quality');
  const cosmologyBtn = makeActionBtn('3 Lapis', 'Lihat kosmologi 3 lapis dunia', 'panel-cosmology');
  const cleanBtn = makeActionBtn('Bersih', 'Sembunyikan antarmuka untuk tampilan penuh');
  cleanBtn.setAttribute('aria-pressed', 'false');

  actions.append(skyBtn, qualityBtn, cosmologyBtn, cleanBtn);
  topBar.append(brandPill, actions);

  // Restore button shown only during Clean Mode
  const restoreBtn = document.createElement('button');
  restoreBtn.type = 'button';
  restoreBtn.className = 'hud-glass hud-restore-btn';
  restoreBtn.textContent = 'Tampilkan HUD';
  restoreBtn.hidden = true;
  restoreBtn.setAttribute('aria-label', 'Tampilkan kembali antarmuka HUD');

  // -------------------------------------------------------------------------
  // Floating Disclosure Panels (Anchored Top-Right)
  // -------------------------------------------------------------------------
  const panelStack = document.createElement('div');
  panelStack.className = 'hud-panel-stack';

  // Panel 1: Sky & Real-Time Clock Control
  const skyPanel = document.createElement('section');
  skyPanel.id = 'panel-sky';
  skyPanel.className = 'hud-glass hud-panel';
  skyPanel.hidden = true;
  skyPanel.setAttribute('aria-label', 'Kontrol Langit dan Waktu');

  const skyTitle = document.createElement('h2');
  skyTitle.className = 'hud-panel-title';
  skyTitle.textContent = 'Langit & Siklus Waktu';

  const skyMeta = document.createElement('p');
  skyMeta.className = 'hud-panel-meta';
  skyMeta.textContent = 'Cakra Dimensi: Lautan Awan & Pegunungan';

  const phaseRow = document.createElement('div');
  phaseRow.className = 'hud-chip-grid';

  const realtimeChip = document.createElement('button');
  realtimeChip.type = 'button';
  realtimeChip.className = 'hud-chip';
  realtimeChip.textContent = 'Waktu Nyata';
  realtimeChip.addEventListener('click', () => callbacks.onSetRealtime());
  phaseRow.append(realtimeChip);

  const phaseChips = new Map<TimePhase, HTMLButtonElement>();
  for (const phase of TIME_PHASES) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'hud-chip';
    chip.textContent = PHASE_LABELS[phase];
    chip.addEventListener('click', () => {
      callbacks.onSetManualHour(PHASE_PRESET_HOURS[phase]);
    });
    phaseChips.set(phase, chip);
    phaseRow.append(chip);
  }

  const sliderWrap = document.createElement('label');
  sliderWrap.className = 'hud-slider-wrap';

  const sliderHeader = document.createElement('div');
  sliderHeader.className = 'hud-slider-header';
  const sliderLabel = document.createElement('span');
  sliderLabel.textContent = 'Geser Jam Langit';
  const sliderValue = document.createElement('strong');
  sliderValue.textContent = '12:00';
  sliderHeader.append(sliderLabel, sliderValue);

  const hourSlider = document.createElement('input');
  hourSlider.type = 'range';
  hourSlider.min = '0';
  hourSlider.max = '23.95';
  hourSlider.step = '0.05';
  hourSlider.value = '12';
  hourSlider.className = 'hud-slider';
  hourSlider.setAttribute('aria-label', 'Geser waktu langit 0 sampai 24 jam');
  hourSlider.addEventListener('pointerdown', () => {
    sliderDragging = true;
  });
  hourSlider.addEventListener('pointerup', () => {
    sliderDragging = false;
  });
  hourSlider.addEventListener('input', () => {
    const val = Number.parseFloat(hourSlider.value);
    if (!Number.isNaN(val)) {
      callbacks.onSetManualHour(val);
    }
  });

  sliderWrap.append(sliderHeader, hourSlider);

  const lunarDetail = document.createElement('p');
  lunarDetail.className = 'hud-panel-footnote';
  lunarDetail.textContent = 'Fase bulan astronomis nyata (~29,53 hari)';

  skyPanel.append(skyTitle, skyMeta, phaseRow, sliderWrap, lunarDetail);

  // Panel 2: Adaptive Quality Control
  const qualityPanel = document.createElement('section');
  qualityPanel.id = 'panel-quality';
  qualityPanel.className = 'hud-glass hud-panel';
  qualityPanel.hidden = true;
  qualityPanel.setAttribute('aria-label', 'Kontrol Adaptive Quality');

  const qualityTitle = document.createElement('h2');
  qualityTitle.className = 'hud-panel-title';
  qualityTitle.textContent = 'Adaptive Quality (HP & PC)';

  const qualityReadout = document.createElement('p');
  qualityReadout.className = 'hud-panel-meta';
  qualityReadout.textContent = 'Aktif: Tinggi · 60 FPS';

  const qualityRow = document.createElement('div');
  qualityRow.className = 'hud-chip-grid';

  const qualityChips = new Map<QualityPreset, HTMLButtonElement>();
  for (const opt of QUALITY_OPTIONS) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'hud-chip';
    chip.textContent = opt.label;
    chip.addEventListener('click', () => callbacks.onSetQualityPreset(opt.id));
    qualityChips.set(opt.id, chip);
    qualityRow.append(chip);
  }

  const qualityNote = document.createElement('p');
  qualityNote.className = 'hud-panel-footnote';
  qualityNote.textContent =
    'Mode Otomatis menyesuaikan resolusi, bayangan, outline anime, dan kepadatan awan secara dinamis.';

  qualityPanel.append(qualityTitle, qualityReadout, qualityRow, qualityNote);

  // Panel 3: 3-Layer Cosmology Preview
  const cosmologyPanel = document.createElement('section');
  cosmologyPanel.id = 'panel-cosmology';
  cosmologyPanel.className = 'hud-glass hud-panel hud-panel--wide';
  cosmologyPanel.hidden = true;
  cosmologyPanel.setAttribute('aria-label', 'Kosmologi 3 Lapis Dunia Cakraloka');

  const cosmoTitle = document.createElement('h2');
  cosmoTitle.className = 'hud-panel-title';
  cosmoTitle.textContent = 'Kosmologi 3 Lapis Dunia';

  const cosmoList = document.createElement('ul');
  cosmoList.className = 'hud-cosmo-list';

  for (const tier of WORLD_COSMOLOGY) {
    const li = document.createElement('li');
    li.className = 'hud-cosmo-item';

    const b = document.createElement('span');
    b.className = 'hud-cosmo-badge';
    b.textContent = tier.badge;

    const h = document.createElement('strong');
    h.textContent = tier.title;

    const p = document.createElement('p');
    p.textContent = tier.summary;

    li.append(b, h, p);
    cosmoList.append(li);
  }

  const cosmoNote = document.createElement('p');
  cosmoNote.className = 'hud-panel-footnote';
  cosmoNote.textContent =
    'Peta Hierarki interaktif & transisi Portal Hybrid hadir di Fase 2 (Dermaga Portal Barat).';

  cosmologyPanel.append(cosmoTitle, cosmoList, cosmoNote);
  panelStack.append(skyPanel, qualityPanel, cosmologyPanel);

  // -------------------------------------------------------------------------
  // Bottom Dock: Compact Island Info Card + 1-Tap Orbit Navigation Bar
  // -------------------------------------------------------------------------
  const bottomArea = document.createElement('div');
  bottomArea.className = 'hud-bottom';

  const islandCard = document.createElement('aside');
  islandCard.className = 'hud-glass hud-island-card';
  islandCard.hidden = true;
  islandCard.setAttribute('aria-live', 'polite');

  const cardHead = document.createElement('div');
  cardHead.className = 'hud-card-head';

  const cardTitleWrap = document.createElement('div');
  const cardBadge = document.createElement('span');
  cardBadge.className = 'hud-card-badge';
  const cardTitle = document.createElement('h3');
  cardTitle.className = 'hud-card-title';
  cardTitleWrap.append(cardBadge, cardTitle);

  const cardClose = document.createElement('button');
  cardClose.type = 'button';
  cardClose.className = 'hud-close-btn';
  cardClose.textContent = '×';
  cardClose.setAttribute('aria-label', 'Tutup kartu info pulau');
  cardClose.addEventListener('click', () => {
    islandCard.hidden = true;
  });

  cardHead.append(cardTitleWrap, cardClose);

  const cardDesc = document.createElement('p');
  cardDesc.className = 'hud-card-desc';

  islandCard.append(cardHead, cardDesc);

  const dock = document.createElement('nav');
  dock.className = 'hud-glass hud-dock';
  dock.setAttribute('aria-label', 'Navigasi Pulau Orbit Cakra');

  const navButtons = new Map<ActiveFocus, HTMLButtonElement>();

  const overviewBtn = document.createElement('button');
  overviewBtn.type = 'button';
  overviewBtn.className = 'hud-dock-btn';
  overviewBtn.textContent = 'Panorama';
  overviewBtn.addEventListener('click', () => {
    callbacks.onFocusChange('overview');
  });
  navButtons.set('overview', overviewBtn);
  dock.append(overviewBtn);

  for (const island of ORBIT_ISLANDS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hud-dock-btn';
    btn.textContent = island.shortLabel;
    btn.addEventListener('click', () => {
      callbacks.onFocusChange(island.id);
    });
    navButtons.set(island.id, btn);
    dock.append(btn);
  }

  const hint = document.createElement('p');
  hint.className = 'hud-hint';
  hint.textContent = 'Geser untuk orbit 360° • Cubit/gulir untuk zoom • Klik pulau untuk mendekat';

  bottomArea.append(islandCard, dock, hint);
  mount.replaceChildren(topBar, panelStack, bottomArea, restoreBtn);

  // -------------------------------------------------------------------------
  // Panel Toggle & Clean Mode Mechanics
  // -------------------------------------------------------------------------
  const panelMap: Record<PanelId, { panel: HTMLElement; btn: HTMLButtonElement }> = {
    sky: { panel: skyPanel, btn: skyBtn },
    quality: { panel: qualityPanel, btn: qualityBtn },
    cosmology: { panel: cosmologyPanel, btn: cosmologyBtn },
  };

  const syncPanels = (): void => {
    for (const [id, entry] of Object.entries(panelMap) as Array<
      [PanelId, { panel: HTMLElement; btn: HTMLButtonElement }]
    >) {
      const isOpen = openPanel === id;
      entry.panel.hidden = !isOpen;
      entry.btn.setAttribute('aria-expanded', String(isOpen));
      entry.btn.dataset.active = String(isOpen);
    }
  };

  const togglePanel = (id: PanelId): void => {
    openPanel = openPanel === id ? null : id;
    syncPanels();
  };

  skyBtn.addEventListener('click', () => togglePanel('sky'));
  qualityBtn.addEventListener('click', () => togglePanel('quality'));
  cosmologyBtn.addEventListener('click', () => togglePanel('cosmology'));

  const setCleanMode = (next: boolean): void => {
    cleanMode = next;
    mount.dataset.cleanMode = String(cleanMode);
    cleanBtn.setAttribute('aria-pressed', String(cleanMode));
    restoreBtn.hidden = !cleanMode;
    if (cleanMode) {
      openPanel = null;
      syncPanels();
      islandCard.hidden = true;
    }
  };

  cleanBtn.addEventListener('click', () => setCleanMode(!cleanMode));
  restoreBtn.addEventListener('click', () => setCleanMode(false));

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
      return;
    }
    if (event.key === 'Escape') {
      if (cleanMode) {
        setCleanMode(false);
      } else if (openPanel) {
        openPanel = null;
        syncPanels();
      } else if (!islandCard.hidden) {
        islandCard.hidden = true;
      }
      return;
    }
    if (event.key === '0' || event.key.toLowerCase() === 'r') {
      callbacks.onFocusChange('overview');
    } else if (event.key >= '1' && event.key <= '5') {
      const idx = Number.parseInt(event.key, 10) - 1;
      const target = ORBIT_ISLANDS[idx];
      if (target) {
        callbacks.onFocusChange(target.id);
      }
    }
  };

  window.addEventListener('keydown', onKeyDown);

  const setActiveFocus = (target: ActiveFocus, showCard = true): void => {
    activeFocus = target;
    for (const [id, btn] of navButtons) {
      const isCurrent = id === activeFocus;
      btn.dataset.active = String(isCurrent);
      btn.setAttribute('aria-current', isCurrent ? 'location' : 'false');
    }

    if (target === 'overview' || !showCard) {
      islandCard.hidden = true;
      return;
    }

    const island = ORBIT_ISLANDS.find((item) => item.id === target);
    if (!island) {
      islandCard.hidden = true;
      return;
    }

    cardBadge.textContent = `${island.directionLabel} • ${island.access}`;
    cardTitle.textContent = island.name;
    cardDesc.textContent = island.summary;
    islandCard.hidden = false;
  };

  // Initialize default selection
  setActiveFocus('overview', false);

  return {
    setActiveFocus,
    updateAtmosphere(atmosphere, timeMode) {
      const modeSuffix = timeMode === 'realtime' ? '' : ' (Manual)';
      clockEl.textContent = `${atmosphere.clockText} · ${atmosphere.phaseLabel}${modeSuffix}`;
      moonEl.textContent = `${atmosphere.lunar.glyph} ${atmosphere.lunar.label}`;

      const skyTone =
        atmosphere.phase === 'malam' || atmosphere.phase === 'senja'
          ? 'dark'
          : 'light';
      mount.dataset.skyTone = skyTone;

      realtimeChip.dataset.active = String(timeMode === 'realtime');
      for (const [phase, chip] of phaseChips) {
        chip.dataset.active = String(
          timeMode === 'manual' && atmosphere.phase === phase,
        );
      }

      sliderValue.textContent = `${atmosphere.clockText} (${atmosphere.phaseLabel})`;
      if (!sliderDragging) {
        hourSlider.value = atmosphere.hour.toFixed(2);
      }

      const illumPct = Math.round(atmosphere.lunar.illumination * 100);
      lunarDetail.textContent = `Fase Bulan Nyata: ${atmosphere.lunar.glyph} ${atmosphere.lunar.label} (${illumPct}% terang · hari ke-${atmosphere.lunar.ageDays.toFixed(1)})`;
    },
    updateQuality(config, preset, fps) {
      const autoLabel = preset === 'auto' ? `Otomatis → ${config.label}` : config.label;
      qualityReadout.textContent = `Aktif: ${autoLabel} · ${fps} FPS`;
      for (const [id, chip] of qualityChips) {
        chip.dataset.active = String(id === preset);
      }
    },
    closePanels() {
      if (openPanel !== null) {
        openPanel = null;
        syncPanels();
      }
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}

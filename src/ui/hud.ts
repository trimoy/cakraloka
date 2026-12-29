import {
  DIMENSION_THEMES,
  PHASE_LABELS,
  PHASE_PRESET_HOURS,
  type AtmosphereState,
  type AudioPresetId,
  type AudioState,
  type DimensionId,
  type QualityConfig,
  type QualityPreset,
  type TimeMode,
  type TimePhase,
} from '@/engine';
import type { WorkspaceTabId } from '@/features';
import {
  ACCENT_SWATCHES,
  HAIR_SWATCHES,
  OUTFIT_SWATCHES,
  type AvatarAppearance,
  type AvatarPose,
  type AvatarStatusEvent,
  type HeadAccessory,
} from '@/character';
import {
  ORBIT_ISLANDS,
  PULAU_UTAMA_SPOTS,
  type BranchWorldNode,
  type NewBranchInput,
  type NewRiftInput,
  type OrbitIslandId,
  type PortalTargetKind,
  type PulauUtamaSpotId,
  type WorldLayer,
} from '@/world';

export type ActiveFocus = 'overview' | OrbitIslandId;

export interface ActiveWorldLocation {
  layer: WorldLayer;
  branchId?: string;
  branchTitle?: string;
  riftId?: string;
  riftTitle?: string;
}

export interface HudCallbacks {
  onFocusChange: (target: ActiveFocus) => void;
  onRealmCameraFocus: (presetKey: string) => void;
  onReturnMainWorld: () => void;
  onEnterBranchWorld: (branchId: string) => void;
  onEnterRiftRealm: (riftId: string) => void;
  onAddBranchWorld: (input: NewBranchInput) => boolean;
  onAddRiftPortal: (input: NewRiftInput) => boolean;
  onSetRealtime: () => void;
  onSetManualHour: (hour: number) => void;
  onSetDimension: (dimensionId: DimensionId) => void;
  onSetQualityPreset: (preset: QualityPreset) => void;
  onToggleAudio: () => void;
  onSetAudioPreset: (preset: AudioPresetId) => void;
  onSetMusicVolume: (val: number) => void;
  onSetAmbienceVolume: (val: number) => void;
  onSetSfxVolume: (val: number) => void;
  onOpenMirrorView: () => void;
  onUpdateAppearance: (patch: Partial<AvatarAppearance>) => void;
  onSetPose: (pose: AvatarPose) => void;
  onUploadVrm: (file: File) => void;
  onRemoveVrm: () => void;
  onResetAvatarStyle: () => void;
  onToggleFollowCam: () => void;
  onOpenWorkspace: (tab?: WorkspaceTabId) => void;
  onGoToSpot: (id: PulauUtamaSpotId) => void;
  onToggleDoors: () => void;
  onRingBell: () => void;
}

export interface CakralokaHud {
  setActiveFocus: (target: ActiveFocus, showCard?: boolean) => void;
  setActiveSpot: (id: PulauUtamaSpotId | null) => void;
  setDoorsOpen: (open: boolean) => void;
  setWorldLocation: (location: ActiveWorldLocation) => void;
  updateBranches: (branches: readonly BranchWorldNode[]) => void;
  updateAtmosphere: (atmosphere: AtmosphereState, timeMode: TimeMode) => void;
  updateQuality: (config: QualityConfig, preset: QualityPreset, fps: number) => void;
  updateAudio: (state: AudioState) => void;
  updateAvatarStatus: (status: AvatarStatusEvent, followCam: boolean) => void;
  openMapPanel: () => void;
  openMirrorPanel: () => void;
  closePanels: () => void;
  triggerWarpFlash: (tone: 'portal' | 'rift', reduceMotion: boolean) => void;
  dispose: () => void;
}

type PanelId = 'map' | 'mirror' | 'audio' | 'sky' | 'quality';

const QUALITY_OPTIONS: ReadonlyArray<{ id: QualityPreset; label: string }> = [
  { id: 'auto', label: 'Otomatis' },
  { id: 'low', label: 'Hemat' },
  { id: 'balanced', label: 'Seimbang' },
  { id: 'high', label: 'Tinggi' },
];

const AUDIO_PRESETS: ReadonlyArray<{ id: AudioPresetId; label: string }> = [
  { id: 'santai', label: 'Santai' },
  { id: 'fokus', label: 'Fokus Belajar' },
  { id: 'hening', label: 'Hening' },
];

const POSE_OPTIONS: ReadonlyArray<{ id: AvatarPose; label: string }> = [
  { id: 'idle', label: 'Berdiri' },
  { id: 'sit-study', label: 'Duduk Belajar' },
  { id: 'relax', label: 'Santai' },
  { id: 'wave', label: 'Melambai' },
];

const ACCESSORY_OPTIONS: ReadonlyArray<{ id: HeadAccessory; label: string }> = [
  { id: 'star', label: 'Bintang' },
  { id: 'ribbon', label: 'Pita' },
  { id: 'hat', label: 'Baret' },
  { id: 'none', label: 'Polos' },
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
  let currentLocation: ActiveWorldLocation = { layer: 'main-world' };
  let currentBranches: readonly BranchWorldNode[] = [];
  let cleanMode = false;
  let sliderDragging = false;
  let addFormOpen = false;
  let warpTimeout: number | null = null;

  const warpOverlay = document.createElement('div');
  warpOverlay.className = 'hud-warp-overlay';
  warpOverlay.setAttribute('aria-hidden', 'true');

  // -------------------------------------------------------------------------
  // Top Bar: Brand & Layer Breadcrumb (Left) + Compact Controls (Right)
  // -------------------------------------------------------------------------
  const topBar = document.createElement('header');
  topBar.className = 'hud-topbar';

  const brandPill = document.createElement('div');
  brandPill.className = 'hud-glass hud-brand-pill';

  const breadcrumbWrap = document.createElement('div');
  breadcrumbWrap.className = 'hud-breadcrumbs';

  const brandSep = document.createElement('span');
  brandSep.className = 'hud-dot';
  brandSep.setAttribute('aria-hidden', 'true');

  const clockEl = document.createElement('span');
  clockEl.className = 'hud-celestial-text';
  clockEl.textContent = '--:-- · Siang';

  const moonEl = document.createElement('span');
  moonEl.className = 'hud-moon-pill';
  moonEl.textContent = '🌕 Purnama';

  brandPill.append(breadcrumbWrap, brandSep, clockEl, moonEl);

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

  const workspaceBtn = makeActionBtn('Kerja', 'Buka Ruang Kerja Dual-Mode (Belajar, Jurnal, Habit, Galeri, Cloud)');
  workspaceBtn.classList.add('hud-btn--accent');
  workspaceBtn.addEventListener('click', () => {
    openPanel = null;
    syncPanels();
    callbacks.onOpenWorkspace();
  });

  const mapBtn = makeActionBtn('Peta', 'Buka peta hierarki 3 lapis dunia', 'panel-map');
  const mirrorBtn = makeActionBtn('Cermin', 'Buka Cermin Kustomisasi karakter dan VRM', 'panel-mirror');
  const audioBtn = makeActionBtn('Audio', 'Buka mixer Web Audio adaptif', 'panel-audio');
  const skyBtn = makeActionBtn('Langit', 'Pengaturan langit, waktu, dan Cakra Dimensi', 'panel-sky');
  const qualityBtn = makeActionBtn('Grafis', 'Pengaturan kualitas grafis', 'panel-quality');
  const cleanBtn = makeActionBtn('Bersih', 'Sembunyikan antarmuka untuk tampilan penuh');
  cleanBtn.setAttribute('aria-pressed', 'false');

  actions.append(workspaceBtn, mapBtn, mirrorBtn, audioBtn, skyBtn, qualityBtn, cleanBtn);
  topBar.append(brandPill, actions);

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

  // Panel 1: Interactive 3-Layer Hierarchy Map
  const mapPanel = document.createElement('section');
  mapPanel.id = 'panel-map';
  mapPanel.className = 'hud-glass hud-panel hud-panel--scroll';
  mapPanel.hidden = true;
  mapPanel.setAttribute('aria-label', 'Peta Hierarki 3 Lapis Dunia Cakraloka');

  const mapHeader = document.createElement('div');
  mapHeader.className = 'hud-panel-head';

  const mapTitleWrap = document.createElement('div');
  const mapTitle = document.createElement('h2');
  mapTitle.className = 'hud-panel-title';
  mapTitle.textContent = 'Peta Hierarki 3 Lapis';
  const mapSub = document.createElement('p');
  mapSub.className = 'hud-panel-meta';
  mapSub.textContent = 'Cakraloka → Dunia Cabang → Retakan Portal';
  mapTitleWrap.append(mapTitle, mapSub);

  const toggleAddBtn = document.createElement('button');
  toggleAddBtn.type = 'button';
  toggleAddBtn.className = 'hud-chip';
  toggleAddBtn.textContent = '+ Portal';
  mapHeader.append(mapTitleWrap, toggleAddBtn);

  const mapTreeContainer = document.createElement('div');
  mapTreeContainer.className = 'hud-map-tree';

  const addForm = document.createElement('form');
  addForm.className = 'hud-add-form';
  addForm.hidden = true;

  const formLayerSelect = document.createElement('select');
  formLayerSelect.className = 'hud-input';
  formLayerSelect.setAttribute('aria-label', 'Pilih lapis dunia');
  formLayerSelect.innerHTML = `
    <option value="branch">Tambah Dunia Cabang (Lapis 2)</option>
    <option value="rift">Tambah Retakan Portal (Lapis 3)</option>
  `;

  const formParentSelect = document.createElement('select');
  formParentSelect.className = 'hud-input';
  formParentSelect.hidden = true;
  formParentSelect.setAttribute('aria-label', 'Pilih Dunia Cabang induk');

  const formKindSelect = document.createElement('select');
  formKindSelect.className = 'hud-input';
  formKindSelect.setAttribute('aria-label', 'Jenis tujuan portal');
  formKindSelect.innerHTML = `
    <option value="external-url">Tautan Web Eksternal (Hybrid)</option>
    <option value="internal-scene">Ruang 3D Internal Cakraloka</option>
  `;

  const formTitleInput = document.createElement('input');
  formTitleInput.type = 'text';
  formTitleInput.required = true;
  formTitleInput.maxLength = 48;
  formTitleInput.placeholder = 'Nama dunia atau ruang...';
  formTitleInput.className = 'hud-input';

  const formUrlInput = document.createElement('input');
  formUrlInput.type = 'url';
  formUrlInput.placeholder = 'https://contoh-proyek.com';
  formUrlInput.className = 'hud-input';

  const formFeedback = document.createElement('p');
  formFeedback.className = 'hud-form-feedback';
  formFeedback.hidden = true;

  const formActions = document.createElement('div');
  formActions.className = 'hud-form-actions';
  const formSubmit = document.createElement('button');
  formSubmit.type = 'submit';
  formSubmit.className = 'hud-chip hud-chip--primary';
  formSubmit.textContent = 'Simpan Lokal';
  const formCancel = document.createElement('button');
  formCancel.type = 'button';
  formCancel.className = 'hud-chip';
  formCancel.textContent = 'Batal';
  formActions.append(formSubmit, formCancel);

  addForm.append(
    formLayerSelect,
    formParentSelect,
    formKindSelect,
    formTitleInput,
    formUrlInput,
    formFeedback,
    formActions,
  );

  const syncAddFormFields = (): void => {
    formParentSelect.hidden = formLayerSelect.value !== 'rift';
    const isExt = formKindSelect.value === 'external-url';
    formUrlInput.hidden = !isExt;
    formUrlInput.required = isExt;
  };
  formLayerSelect.addEventListener('change', syncAddFormFields);
  formKindSelect.addEventListener('change', syncAddFormFields);
  syncAddFormFields();

  toggleAddBtn.addEventListener('click', () => {
    addFormOpen = !addFormOpen;
    addForm.hidden = !addFormOpen;
    toggleAddBtn.dataset.active = String(addFormOpen);
    formFeedback.hidden = true;
  });

  formCancel.addEventListener('click', () => {
    addFormOpen = false;
    addForm.hidden = true;
    toggleAddBtn.dataset.active = 'false';
    formFeedback.hidden = true;
  });

  addForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const kind = formKindSelect.value as PortalTargetKind;
    const ok =
      formLayerSelect.value === 'branch'
        ? callbacks.onAddBranchWorld({
            title: formTitleInput.value,
            description: '',
            targetKind: kind,
            targetRef: formUrlInput.value,
          })
        : callbacks.onAddRiftPortal({
            parentBranchId: formParentSelect.value,
            title: formTitleInput.value,
            description: '',
            targetKind: kind,
            targetRef: formUrlInput.value,
          });

    if (!ok) {
      formFeedback.textContent =
        'Pastikan nama terisi dan URL diawali https:// atau http://.';
      formFeedback.hidden = false;
      return;
    }

    formTitleInput.value = '';
    formUrlInput.value = '';
    formFeedback.hidden = true;
    addFormOpen = false;
    addForm.hidden = true;
    toggleAddBtn.dataset.active = 'false';
  });

  mapPanel.append(mapHeader, addForm, mapTreeContainer);

  // Panel 2: Cermin Kustomisasi (Avatar Bawaan & VRoid .vrm Upload)
  const mirrorPanel = document.createElement('section');
  mirrorPanel.id = 'panel-mirror';
  mirrorPanel.className = 'hud-glass hud-panel hud-panel--scroll';
  mirrorPanel.hidden = true;
  mirrorPanel.setAttribute('aria-label', 'Cermin Kustomisasi Karakter 3D Anime');

  const mirrorHead = document.createElement('div');
  mirrorHead.className = 'hud-panel-head';

  const mirrorTitleWrap = document.createElement('div');
  const mirrorTitle = document.createElement('h2');
  mirrorTitle.className = 'hud-panel-title';
  mirrorTitle.textContent = 'Cermin Kustomisasi';
  const mirrorSub = document.createElement('p');
  mirrorSub.className = 'hud-panel-meta';
  mirrorSub.textContent = 'Avatar Anime Bawaan & VRoid .vrm';
  mirrorTitleWrap.append(mirrorTitle, mirrorSub);

  const mirrorZoomBtn = document.createElement('button');
  mirrorZoomBtn.type = 'button';
  mirrorZoomBtn.className = 'hud-chip';
  mirrorZoomBtn.textContent = 'Dekati Cermin';
  mirrorZoomBtn.addEventListener('click', () => callbacks.onOpenMirrorView());
  mirrorHead.append(mirrorTitleWrap, mirrorZoomBtn);

  // Avatar Mode & VRM Upload Section
  const modeRow = document.createElement('div');
  modeRow.className = 'hud-chip-grid';

  const defaultModeBtn = document.createElement('button');
  defaultModeBtn.type = 'button';
  defaultModeBtn.className = 'hud-chip';
  defaultModeBtn.textContent = 'Avatar Bawaan';
  defaultModeBtn.addEventListener('click', () =>
    callbacks.onUpdateAppearance({ mode: 'default-stylized' }),
  );

  const vrmModeBtn = document.createElement('button');
  vrmModeBtn.type = 'button';
  vrmModeBtn.className = 'hud-chip';
  vrmModeBtn.textContent = 'Model .vrm';
  vrmModeBtn.hidden = true;
  vrmModeBtn.addEventListener('click', () =>
    callbacks.onUpdateAppearance({ mode: 'vrm' }),
  );

  const vrmInput = document.createElement('input');
  vrmInput.type = 'file';
  vrmInput.accept = '.vrm';
  vrmInput.hidden = true;
  vrmInput.addEventListener('change', () => {
    const file = vrmInput.files?.[0];
    if (file) {
      callbacks.onUploadVrm(file);
      vrmInput.value = '';
    }
  });

  const uploadVrmBtn = document.createElement('button');
  uploadVrmBtn.type = 'button';
  uploadVrmBtn.className = 'hud-chip hud-chip--primary';
  uploadVrmBtn.textContent = 'Unggah .vrm';
  uploadVrmBtn.addEventListener('click', () => vrmInput.click());

  const removeVrmBtn = document.createElement('button');
  removeVrmBtn.type = 'button';
  removeVrmBtn.className = 'hud-chip';
  removeVrmBtn.textContent = 'Hapus VRM';
  removeVrmBtn.hidden = true;
  removeVrmBtn.addEventListener('click', () => callbacks.onRemoveVrm());

  modeRow.append(defaultModeBtn, vrmModeBtn, uploadVrmBtn, removeVrmBtn, vrmInput);

  const mirrorStatus = document.createElement('p');
  mirrorStatus.className = 'hud-panel-footnote';
  mirrorStatus.hidden = true;

  // Pose & Follow-Cam controls
  const poseSection = document.createElement('div');
  poseSection.className = 'hud-mirror-section';
  const poseLabel = document.createElement('span');
  poseLabel.className = 'hud-mini-label';
  poseLabel.textContent = 'Pose & Kamera Karakter';
  const poseRow = document.createElement('div');
  poseRow.className = 'hud-chip-grid';

  const poseChips = new Map<AvatarPose, HTMLButtonElement>();
  for (const p of POSE_OPTIONS) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'hud-chip';
    chip.textContent = p.label;
    chip.addEventListener('click', () => callbacks.onSetPose(p.id));
    poseChips.set(p.id, chip);
    poseRow.append(chip);
  }

  const followCamBtn = document.createElement('button');
  followCamBtn.type = 'button';
  followCamBtn.className = 'hud-chip';
  followCamBtn.textContent = 'Ikuti Karakter';
  followCamBtn.addEventListener('click', () => callbacks.onToggleFollowCam());
  poseRow.append(followCamBtn);
  poseSection.append(poseLabel, poseRow);

  // Stylized Default Avatar Appearance Customizer
  const styleSection = document.createElement('div');
  styleSection.className = 'hud-mirror-style-wrap';

  const accLabel = document.createElement('span');
  accLabel.className = 'hud-mini-label';
  accLabel.textContent = 'Aksesori Kepala';
  const accRow = document.createElement('div');
  accRow.className = 'hud-chip-grid';
  const accChips = new Map<HeadAccessory, HTMLButtonElement>();
  for (const acc of ACCESSORY_OPTIONS) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'hud-chip';
    chip.textContent = acc.label;
    chip.addEventListener('click', () =>
      callbacks.onUpdateAppearance({ accessory: acc.id }),
    );
    accChips.set(acc.id, chip);
    accRow.append(chip);
  }

  const makeSwatchGroup = (
    title: string,
    swatches: ReadonlyArray<{ label: string; color: string }>,
    onPick: (hex: string) => void,
  ): { wrap: HTMLDivElement; buttons: Map<string, HTMLButtonElement> } => {
    const wrap = document.createElement('div');
    wrap.className = 'hud-mirror-section';
    const lbl = document.createElement('span');
    lbl.className = 'hud-mini-label';
    lbl.textContent = title;
    const row = document.createElement('div');
    row.className = 'hud-swatch-row';
    const buttons = new Map<string, HTMLButtonElement>();
    for (const s of swatches) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-swatch';
      btn.style.backgroundColor = s.color;
      btn.title = s.label;
      btn.setAttribute('aria-label', `${title}: ${s.label}`);
      btn.addEventListener('click', () => onPick(s.color));
      buttons.set(s.color.toLowerCase(), btn);
      row.append(btn);
    }
    wrap.append(lbl, row);
    return { wrap, buttons };
  };

  const hairSwatches = makeSwatchGroup('Warna Rambut', HAIR_SWATCHES, (color) =>
    callbacks.onUpdateAppearance({ hairColor: color }),
  );
  const outfitSwatches = makeSwatchGroup('Warna Busana', OUTFIT_SWATCHES, (color) =>
    callbacks.onUpdateAppearance({ outfitColor: color }),
  );
  const accentSwatches = makeSwatchGroup('Syal & Aura', ACCENT_SWATCHES, (color) =>
    callbacks.onUpdateAppearance({ accentColor: color }),
  );

  const resetStyleBtn = document.createElement('button');
  resetStyleBtn.type = 'button';
  resetStyleBtn.className = 'hud-chip hud-mt-sm';
  resetStyleBtn.textContent = 'Reset Gaya Bawaan';
  resetStyleBtn.addEventListener('click', () => callbacks.onResetAvatarStyle());

  const accWrap = document.createElement('div');
  accWrap.className = 'hud-mirror-section';
  accWrap.append(accLabel, accRow);

  styleSection.append(
    accWrap,
    hairSwatches.wrap,
    outfitSwatches.wrap,
    accentSwatches.wrap,
    resetStyleBtn,
  );

  const mirrorHint = document.createElement('p');
  mirrorHint.className = 'hud-panel-footnote';
  mirrorHint.textContent =
    'Gunakan WASD / tombol panah (PC) atau pilih ruangan di dock bawah untuk menjelajahi Pulau Utama.';

  mirrorPanel.append(
    mirrorHead,
    modeRow,
    mirrorStatus,
    poseSection,
    styleSection,
    mirrorHint,
  );

  // Panel 3: Adaptive Web Audio Mixer
  const audioPanel = document.createElement('section');
  audioPanel.id = 'panel-audio';
  audioPanel.className = 'hud-glass hud-panel';
  audioPanel.hidden = true;
  audioPanel.setAttribute('aria-label', 'Mixer Web Audio Adaptif');

  const audioTitle = document.createElement('h2');
  audioTitle.className = 'hud-panel-title';
  audioTitle.textContent = 'Audio Adaptif Cakraloka';

  const audioStatusText = document.createElement('p');
  audioStatusText.className = 'hud-panel-meta';
  audioStatusText.textContent = 'Nonaktif · klik tombol di bawah untuk mulai';

  const audioToggleBtn = document.createElement('button');
  audioToggleBtn.type = 'button';
  audioToggleBtn.className = 'hud-chip hud-chip--full';
  audioToggleBtn.textContent = 'Aktifkan Suara Alam & Musik';
  audioToggleBtn.addEventListener('click', () => callbacks.onToggleAudio());

  const audioPresetRow = document.createElement('div');
  audioPresetRow.className = 'hud-chip-grid hud-mt-sm';
  const audioPresetChips = new Map<AudioPresetId, HTMLButtonElement>();
  for (const preset of AUDIO_PRESETS) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'hud-chip';
    chip.textContent = preset.label;
    chip.addEventListener('click', () => callbacks.onSetAudioPreset(preset.id));
    audioPresetChips.set(preset.id, chip);
    audioPresetRow.append(chip);
  }

  const makeVolumeSlider = (
    label: string,
    initial: number,
    onChange: (val: number) => void,
  ): { wrap: HTMLLabelElement; input: HTMLInputElement; valEl: HTMLElement } => {
    const wrap = document.createElement('label');
    wrap.className = 'hud-slider-wrap';
    const head = document.createElement('div');
    head.className = 'hud-slider-header';
    const span = document.createElement('span');
    span.textContent = label;
    const valEl = document.createElement('strong');
    valEl.textContent = `${Math.round(initial * 100)}%`;
    head.append(span, valEl);

    const input = document.createElement('input');
    input.type = 'range';
    input.min = '0';
    input.max = '1';
    input.step = '0.02';
    input.value = String(initial);
    input.className = 'hud-slider';
    input.addEventListener('input', () => {
      const num = Number.parseFloat(input.value);
      if (!Number.isNaN(num)) {
        valEl.textContent = `${Math.round(num * 100)}%`;
        onChange(num);
      }
    });
    wrap.append(head, input);
    return { wrap, input, valEl };
  };

  const musicVol = makeVolumeSlider('Musik Pentatonik', 0.62, callbacks.onSetMusicVolume);
  const ambVol = makeVolumeSlider('Angin & Riak Alam', 0.58, callbacks.onSetAmbienceVolume);
  const sfxVol = makeVolumeSlider('Efek Portal & Klik', 0.72, callbacks.onSetSfxVolume);

  const audioNote = document.createElement('p');
  audioNote.className = 'hud-panel-footnote';
  audioNote.textContent =
    'Tangga nada dan angin otomatis menyesuaikan fase waktu (Fajar/Siang/Senja/Malam) serta lapis dunia.';

  audioPanel.append(
    audioTitle,
    audioStatusText,
    audioToggleBtn,
    audioPresetRow,
    musicVol.wrap,
    ambVol.wrap,
    sfxVol.wrap,
    audioNote,
  );

  // Panel 4: Sky & Real-Time Clock Control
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

  const dimSection = document.createElement('div');
  dimSection.className = 'hud-mirror-section';
  const dimLabel = document.createElement('span');
  dimLabel.className = 'hud-mini-label';
  dimLabel.textContent = 'Cakra Dimensi (Tema Alam 3D)';
  const dimRow = document.createElement('div');
  dimRow.className = 'hud-chip-grid';
  const dimChips = new Map<DimensionId, HTMLButtonElement>();
  for (const theme of DIMENSION_THEMES) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'hud-chip';
    chip.textContent = theme.shortLabel;
    chip.title = theme.description;
    chip.addEventListener('click', () => callbacks.onSetDimension(theme.id));
    dimChips.set(theme.id, chip);
    dimRow.append(chip);
  }
  dimSection.append(dimLabel, dimRow);

  const lunarDetail = document.createElement('p');
  lunarDetail.className = 'hud-panel-footnote';
  lunarDetail.textContent = 'Fase bulan astronomis nyata (~29,53 hari)';

  skyPanel.append(skyTitle, skyMeta, phaseRow, sliderWrap, dimSection, lunarDetail);

  // Panel 5: Adaptive Quality Control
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
  panelStack.append(mapPanel, mirrorPanel, audioPanel, skyPanel, qualityPanel);

  // -------------------------------------------------------------------------
  // Bottom Area: Contextual Island/Realm Info Card + Dynamic Layer Dock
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
  cardClose.setAttribute('aria-label', 'Tutup kartu info');
  cardClose.addEventListener('click', () => {
    islandCard.hidden = true;
  });

  cardHead.append(cardTitleWrap, cardClose);

  const cardDesc = document.createElement('p');
  cardDesc.className = 'hud-card-desc';

  const cardActions = document.createElement('div');
  cardActions.className = 'hud-card-actions';
  cardActions.hidden = true;

  islandCard.append(cardHead, cardDesc, cardActions);

  const dock = document.createElement('nav');
  dock.className = 'hud-glass hud-dock';
  dock.setAttribute('aria-label', 'Navigasi Dunia Cakraloka');

  // Pulau Utama room navigator (fast-travel between rooms / levels + house tools)
  const roomsDock = document.createElement('nav');
  roomsDock.className = 'hud-glass hud-dock hud-dock--rooms';
  roomsDock.setAttribute('aria-label', 'Ruangan Pulau Utama');
  const spotButtons = new Map<PulauUtamaSpotId, HTMLButtonElement>();
  for (const spot of PULAU_UTAMA_SPOTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hud-dock-btn hud-dock-btn--room';
    btn.textContent = spot.label;
    btn.title = spot.floorLabel;
    btn.addEventListener('click', () => callbacks.onGoToSpot(spot.id));
    spotButtons.set(spot.id, btn);
    roomsDock.append(btn);
  }
  const doorsBtn = document.createElement('button');
  doorsBtn.type = 'button';
  doorsBtn.className = 'hud-dock-btn hud-dock-btn--tool';
  doorsBtn.textContent = 'Pintu Kaca';
  doorsBtn.addEventListener('click', () => callbacks.onToggleDoors());
  const bellBtn = document.createElement('button');
  bellBtn.type = 'button';
  bellBtn.className = 'hud-dock-btn hud-dock-btn--tool';
  bellBtn.textContent = 'Lonceng';
  bellBtn.addEventListener('click', () => callbacks.onRingBell());
  roomsDock.append(doorsBtn, bellBtn);

  const hint = document.createElement('p');
  hint.className = 'hud-hint';
  hint.textContent =
    'Geser untuk orbit • WASD untuk berjalan • Klik pulau, Cermin, atau Portal';

  bottomArea.append(islandCard, roomsDock, dock, hint);
  mount.replaceChildren(warpOverlay, topBar, panelStack, bottomArea, restoreBtn);

  // -------------------------------------------------------------------------
  // Helpers: Breadcrumbs, Dynamic Layer Dock, and Interactive 3-Layer Map
  // -------------------------------------------------------------------------
  const renderBreadcrumbs = (): void => {
    breadcrumbWrap.replaceChildren();

    const rootBtn = document.createElement('button');
    rootBtn.type = 'button';
    rootBtn.className = 'hud-crumb hud-brand-name';
    rootBtn.textContent = 'Cakraloka';
    rootBtn.disabled = currentLocation.layer === 'main-world';
    rootBtn.addEventListener('click', () => callbacks.onReturnMainWorld());
    breadcrumbWrap.append(rootBtn);

    if (currentLocation.branchId && currentLocation.branchTitle) {
      const sep1 = document.createElement('span');
      sep1.className = 'hud-crumb-sep';
      sep1.textContent = '›';
      const branchBtn = document.createElement('button');
      branchBtn.type = 'button';
      branchBtn.className = 'hud-crumb';
      branchBtn.textContent = currentLocation.branchTitle;
      branchBtn.disabled = currentLocation.layer === 'branch-world';
      branchBtn.addEventListener('click', () => {
        if (currentLocation.branchId) {
          callbacks.onEnterBranchWorld(currentLocation.branchId);
        }
      });
      breadcrumbWrap.append(sep1, branchBtn);
    }

    if (currentLocation.riftTitle) {
      const sep2 = document.createElement('span');
      sep2.className = 'hud-crumb-sep';
      sep2.textContent = '›';
      const riftLabel = document.createElement('span');
      riftLabel.className = 'hud-crumb hud-crumb--leaf';
      riftLabel.textContent = currentLocation.riftTitle;
      breadcrumbWrap.append(sep2, riftLabel);
    }
  };

  const navButtons = new Map<ActiveFocus, HTMLButtonElement>();

  const renderDock = (): void => {
    dock.replaceChildren();
    navButtons.clear();
    roomsDock.hidden = currentLocation.layer !== 'main-world';

    if (currentLocation.layer === 'main-world') {
      const overviewBtn = document.createElement('button');
      overviewBtn.type = 'button';
      overviewBtn.className = 'hud-dock-btn';
      overviewBtn.textContent = 'Panorama';
      overviewBtn.addEventListener('click', () => callbacks.onFocusChange('overview'));
      navButtons.set('overview', overviewBtn);
      dock.append(overviewBtn);

      const coreIsland = ORBIT_ISLANDS.find((item) => item.id === 'inti-cakra');
      if (coreIsland) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hud-dock-btn';
        btn.textContent = coreIsland.shortLabel;
        btn.addEventListener('click', () => callbacks.onFocusChange(coreIsland.id));
        navButtons.set(coreIsland.id, btn);
        dock.append(btn);
      }
      hint.textContent =
        'Geser orbit • WASD jalan • 1–9 pindah ruangan • Klik pintu, lonceng, teleskop, cermin, atau PC';
      return;
    }

    if (currentLocation.layer === 'branch-world') {
      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'hud-dock-btn';
      backBtn.textContent = '← Cakraloka';
      backBtn.addEventListener('click', () => callbacks.onReturnMainWorld());

      const panBtn = document.createElement('button');
      panBtn.type = 'button';
      panBtn.className = 'hud-dock-btn';
      panBtn.dataset.active = 'true';
      panBtn.textContent = 'Lembah';
      panBtn.addEventListener('click', () => callbacks.onRealmCameraFocus('overview'));

      const riftCamBtn = document.createElement('button');
      riftCamBtn.type = 'button';
      riftCamBtn.className = 'hud-dock-btn';
      riftCamBtn.textContent = 'Lihat Retakan';
      riftCamBtn.addEventListener('click', () => callbacks.onRealmCameraFocus('rift'));

      const enterRiftBtn = document.createElement('button');
      enterRiftBtn.type = 'button';
      enterRiftBtn.className = 'hud-dock-btn hud-dock-btn--portal';
      enterRiftBtn.textContent = 'Masuk Retakan ✦';
      enterRiftBtn.addEventListener('click', () => {
        const branch = currentBranches.find((b) => b.id === currentLocation.branchId);
        const firstInternal = branch?.rifts.find((r) => r.targetKind === 'internal-scene');
        callbacks.onEnterRiftRealm(firstInternal?.id ?? 'ruang-bintang-mini');
      });

      dock.append(backBtn, panBtn, riftCamBtn, enterRiftBtn);
      hint.textContent =
        'Berjalan di dermaga dengan WASD atau klik Retakan Portal ungu di ujung dermaga';
      return;
    }

    const backBranchBtn = document.createElement('button');
    backBranchBtn.type = 'button';
    backBranchBtn.className = 'hud-dock-btn';
    backBranchBtn.textContent = `← ${currentLocation.branchTitle ?? 'Dunia Cabang'}`;
    backBranchBtn.addEventListener('click', () => {
      callbacks.onEnterBranchWorld(currentLocation.branchId ?? 'lembah-lentera');
    });

    const backMainBtn = document.createElement('button');
    backMainBtn.type = 'button';
    backMainBtn.className = 'hud-dock-btn';
    backMainBtn.textContent = '⌂ Cakraloka';
    backMainBtn.addEventListener('click', () => callbacks.onReturnMainWorld());

    const panRiftBtn = document.createElement('button');
    panRiftBtn.type = 'button';
    panRiftBtn.className = 'hud-dock-btn';
    panRiftBtn.dataset.active = 'true';
    panRiftBtn.textContent = 'Ruang Bintang';
    panRiftBtn.addEventListener('click', () => callbacks.onRealmCameraFocus('overview'));

    const deskCamBtn = document.createElement('button');
    deskCamBtn.type = 'button';
    deskCamBtn.className = 'hud-dock-btn';
    deskCamBtn.textContent = 'Meja Kristal';
    deskCamBtn.addEventListener('click', () => callbacks.onRealmCameraFocus('desk'));

    dock.append(backBranchBtn, backMainBtn, panRiftBtn, deskCamBtn);
    hint.textContent =
      'Lapis 3 — Ruang Mikro • Klik retakan emas di belakang platform untuk kembali';
  };

  const renderMapTree = (): void => {
    mapTreeContainer.replaceChildren();

    formParentSelect.replaceChildren();
    for (const branch of currentBranches) {
      const opt = document.createElement('option');
      opt.value = branch.id;
      opt.textContent = `Di dalam: ${branch.title}`;
      formParentSelect.append(opt);
    }

    const rootNode = document.createElement('div');
    rootNode.className = 'hud-tree-node hud-tree-node--root';
    const rootLeft = document.createElement('div');
    const rootBadge = document.createElement('span');
    rootBadge.className = 'hud-cosmo-badge';
    rootBadge.textContent = 'Lapis 1 · Utama';
    const rootTitle = document.createElement('strong');
    rootTitle.textContent = 'Cakraloka (Orbit Cakra)';
    rootLeft.append(rootBadge, document.createElement('br'), rootTitle);

    const rootAction = document.createElement('button');
    rootAction.type = 'button';
    rootAction.className = 'hud-chip';
    if (currentLocation.layer === 'main-world') {
      rootAction.textContent = 'Di sini';
      rootAction.dataset.active = 'true';
      rootAction.disabled = true;
    } else {
      rootAction.textContent = 'Kembali';
      rootAction.addEventListener('click', () => {
        openPanel = null;
        syncPanels();
        callbacks.onReturnMainWorld();
      });
    }
    rootNode.append(rootLeft, rootAction);
    mapTreeContainer.append(rootNode);

    const branchList = document.createElement('div');
    branchList.className = 'hud-tree-branches';

    for (const branch of currentBranches) {
      const branchWrap = document.createElement('div');
      branchWrap.className = 'hud-tree-branch-group';

      const bRow = document.createElement('div');
      bRow.className = 'hud-tree-node';

      const bLeft = document.createElement('div');
      const bBadge = document.createElement('span');
      bBadge.className = 'hud-cosmo-badge';
      bBadge.textContent =
        branch.targetKind === 'internal-scene'
          ? 'Lapis 2 · 3D Internal'
          : 'Lapis 2 · Eksternal';
      const bTitle = document.createElement('strong');
      bTitle.textContent = branch.title;
      bLeft.append(bBadge, document.createElement('br'), bTitle);

      const isHere =
        currentLocation.layer === 'branch-world' &&
        currentLocation.branchId === branch.id;

      if (branch.targetKind === 'external-url') {
        const link = document.createElement('a');
        link.className = 'hud-chip hud-chip--link';
        link.href = branch.targetRef;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = 'Buka ↗';
        bRow.append(bLeft, link);
      } else {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'hud-chip';
        btn.textContent = isHere ? 'Di sini' : 'Masuk';
        btn.dataset.active = String(isHere);
        btn.disabled = isHere;
        btn.addEventListener('click', () => {
          openPanel = null;
          syncPanels();
          callbacks.onEnterBranchWorld(branch.id);
        });
        bRow.append(bLeft, btn);
      }

      branchWrap.append(bRow);

      if (branch.rifts.length > 0) {
        const riftList = document.createElement('div');
        riftList.className = 'hud-tree-rifts';

        for (const rift of branch.rifts) {
          const rRow = document.createElement('div');
          rRow.className = 'hud-tree-node hud-tree-node--rift';

          const rLeft = document.createElement('div');
          const rBadge = document.createElement('span');
          rBadge.className = 'hud-cosmo-badge hud-cosmo-badge--rift';
          rBadge.textContent =
            rift.targetKind === 'internal-scene'
              ? 'Lapis 3 · Retakan 3D'
              : 'Lapis 3 · Retakan Web';
          const rTitle = document.createElement('strong');
          rTitle.textContent = rift.title;
          rLeft.append(rBadge, document.createElement('br'), rTitle);

          const isHereRift =
            currentLocation.layer === 'rift-realm' &&
            currentLocation.riftId === rift.id;

          if (rift.targetKind === 'external-url') {
            const link = document.createElement('a');
            link.className = 'hud-chip hud-chip--link';
            link.href = rift.targetRef;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = 'Buka ↗';
            rRow.append(rLeft, link);
          } else {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'hud-chip';
            btn.textContent = isHereRift ? 'Di sini' : 'Tembus';
            btn.dataset.active = String(isHereRift);
            btn.disabled = isHereRift;
            btn.addEventListener('click', () => {
              openPanel = null;
              syncPanels();
              callbacks.onEnterRiftRealm(rift.id);
            });
            rRow.append(rLeft, btn);
          }

          riftList.append(rRow);
        }
        branchWrap.append(riftList);
      }

      branchList.append(branchWrap);
    }

    mapTreeContainer.append(branchList);
  };

  // -------------------------------------------------------------------------
  // Panel Toggle & Clean Mode Mechanics
  // -------------------------------------------------------------------------
  const panelMap: Record<PanelId, { panel: HTMLElement; btn: HTMLButtonElement }> = {
    map: { panel: mapPanel, btn: mapBtn },
    mirror: { panel: mirrorPanel, btn: mirrorBtn },
    audio: { panel: audioPanel, btn: audioBtn },
    sky: { panel: skyPanel, btn: skyBtn },
    quality: { panel: qualityPanel, btn: qualityBtn },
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

  mapBtn.addEventListener('click', () => togglePanel('map'));
  mirrorBtn.addEventListener('click', () => togglePanel('mirror'));
  audioBtn.addEventListener('click', () => togglePanel('audio'));
  skyBtn.addEventListener('click', () => togglePanel('sky'));
  qualityBtn.addEventListener('click', () => togglePanel('quality'));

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
    if (
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement
    ) {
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
    if (currentLocation.layer === 'main-world') {
      if (event.key === '0' || event.key.toLowerCase() === 'r') {
        callbacks.onFocusChange('overview');
      } else if (event.key >= '1' && event.key <= '9') {
        const idx = Number.parseInt(event.key, 10) - 1;
        const spot = PULAU_UTAMA_SPOTS[idx];
        if (spot) {
          callbacks.onGoToSpot(spot.id);
        }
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

    cardActions.replaceChildren();
    cardActions.hidden = true;

    if (currentLocation.layer !== 'main-world' || target === 'overview' || !showCard) {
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

    if (target === 'dermaga-portal') {
      const enterLembah = document.createElement('button');
      enterLembah.type = 'button';
      enterLembah.className = 'hud-chip hud-chip--primary';
      enterLembah.textContent = 'Masuk Lembah Lentera ✦';
      enterLembah.addEventListener('click', () =>
        callbacks.onEnterBranchWorld('lembah-lentera'),
      );

      const openMap = document.createElement('button');
      openMap.type = 'button';
      openMap.className = 'hud-chip';
      openMap.textContent = 'Buka Peta 3 Lapis';
      openMap.addEventListener('click', () => {
        openPanel = 'map';
        syncPanels();
      });

      cardActions.append(enterLembah, openMap);
      cardActions.hidden = false;
    } else if (target === 'pulau-belajar') {
      const openStudy = document.createElement('button');
      openStudy.type = 'button';
      openStudy.className = 'hud-chip hud-chip--primary';
      openStudy.textContent = 'Buka Ruang Belajar ✦';
      openStudy.addEventListener('click', () => callbacks.onOpenWorkspace('belajar'));

      const openTodo = document.createElement('button');
      openTodo.type = 'button';
      openTodo.className = 'hud-chip';
      openTodo.textContent = 'Habit & Tugas';
      openTodo.addEventListener('click', () => callbacks.onOpenWorkspace('habit'));

      cardActions.append(openStudy, openTodo);
      cardActions.hidden = false;
    } else if (target === 'pulau-santai-jurnal') {
      const openJournal = document.createElement('button');
      openJournal.type = 'button';
      openJournal.className = 'hud-chip hud-chip--primary';
      openJournal.textContent = 'Buka Jurnal ✦';
      openJournal.addEventListener('click', () => callbacks.onOpenWorkspace('jurnal'));

      const openHabit = document.createElement('button');
      openHabit.type = 'button';
      openHabit.className = 'hud-chip';
      openHabit.textContent = 'Habit & Tugas';
      openHabit.addEventListener('click', () => callbacks.onOpenWorkspace('habit'));

      const openMirror = document.createElement('button');
      openMirror.type = 'button';
      openMirror.className = 'hud-chip';
      openMirror.textContent = 'Cermin Karakter';
      openMirror.addEventListener('click', () => {
        callbacks.onOpenMirrorView();
        openPanel = 'mirror';
        syncPanels();
      });
      cardActions.append(openJournal, openHabit, openMirror);
      cardActions.hidden = false;
    } else if (target === 'pulau-galeri-karya') {
      const openGallery = document.createElement('button');
      openGallery.type = 'button';
      openGallery.className = 'hud-chip hud-chip--primary';
      openGallery.textContent = 'Buka Galeri Karya ✦';
      openGallery.addEventListener('click', () => callbacks.onOpenWorkspace('galeri'));

      cardActions.append(openGallery);
      cardActions.hidden = false;
    } else if (target === 'inti-cakra') {
      const openWs = document.createElement('button');
      openWs.type = 'button';
      openWs.className = 'hud-chip hud-chip--primary';
      openWs.textContent = 'Buka Ruang Kerja ✦';
      openWs.addEventListener('click', () => callbacks.onOpenWorkspace('belajar'));

      const openCloud = document.createElement('button');
      openCloud.type = 'button';
      openCloud.className = 'hud-chip';
      openCloud.textContent = 'Cloud & Backup';
      openCloud.addEventListener('click', () => callbacks.onOpenWorkspace('cloud'));

      const openMap = document.createElement('button');
      openMap.type = 'button';
      openMap.className = 'hud-chip';
      openMap.textContent = 'Peta 3 Lapis';
      openMap.addEventListener('click', () => {
        openPanel = 'map';
        syncPanels();
      });
      cardActions.append(openWs, openCloud, openMap);
      cardActions.hidden = false;
    }

    islandCard.hidden = false;
  };

  renderBreadcrumbs();
  renderDock();
  setActiveFocus('overview', false);

  return {
    setActiveFocus,
    setActiveSpot(id) {
      for (const [spotId, btn] of spotButtons) {
        const isCurrent = spotId === id;
        btn.dataset.active = String(isCurrent);
        btn.setAttribute('aria-current', isCurrent ? 'location' : 'false');
      }
    },
    setDoorsOpen(open) {
      doorsBtn.dataset.active = String(open);
      doorsBtn.textContent = open ? 'Tutup Pintu' : 'Pintu Kaca';
      doorsBtn.setAttribute('aria-pressed', String(open));
    },
    setWorldLocation(location) {
      currentLocation = location;
      skyBtn.hidden = location.layer !== 'main-world';
      mirrorZoomBtn.hidden = location.layer !== 'main-world';
      if (location.layer !== 'main-world' && openPanel === 'sky') {
        openPanel = null;
        syncPanels();
      }
      renderBreadcrumbs();
      renderDock();
      renderMapTree();

      if (location.layer === 'branch-world') {
        mount.dataset.skyTone = 'dark';
        clockEl.textContent = 'Lapis 2 · Dunia Cabang';
        moonEl.hidden = true;
        cardBadge.textContent = 'Lapis 2 • Dunia Cabang Internal';
        cardTitle.textContent = location.branchTitle ?? 'Dunia Cabang';
        cardDesc.textContent =
          'Karaktermu hadir di dermaga lentera — klik Retakan Portal ungu di ujung dermaga untuk menembus Ruang Mikro (Lapis 3).';
        cardActions.replaceChildren();
        cardActions.hidden = true;
        islandCard.hidden = false;
      } else if (location.layer === 'rift-realm') {
        mount.dataset.skyTone = 'dark';
        clockEl.textContent = 'Lapis 3 · Retakan Portal';
        moonEl.hidden = true;
        cardBadge.textContent = 'Lapis 3 • Dunia Mini / Ruang Mikro';
        cardTitle.textContent = location.riftTitle ?? 'Ruang Bintang Mini';
        cardDesc.textContent =
          'Ruang tenang pribadi di balik Retakan Portal — klik retakan emas di belakang meja atau breadcrumb atas untuk kembali.';
        cardActions.replaceChildren();
        cardActions.hidden = true;
        islandCard.hidden = false;
      } else {
        moonEl.hidden = false;
        setActiveFocus('overview', false);
      }
    },
    updateBranches(branches) {
      currentBranches = branches;
      renderMapTree();
    },
    updateAtmosphere(atmosphere, timeMode) {
      if (currentLocation.layer !== 'main-world') {
        mount.dataset.skyTone = 'dark';
        return;
      }
      const modeSuffix = timeMode === 'realtime' ? '' : ' (Manual)';
      clockEl.textContent = `${atmosphere.clockText} · ${atmosphere.phaseLabel}${modeSuffix}`;
      moonEl.textContent = `${atmosphere.lunar.glyph} ${atmosphere.lunar.label}`;

      const activeDim = DIMENSION_THEMES.find((d) => d.id === atmosphere.dimensionId);
      skyMeta.textContent = `Cakra Dimensi: ${activeDim?.label ?? 'Lautan Awan & Pegunungan'}`;
      for (const [id, chip] of dimChips) {
        chip.dataset.active = String(id === atmosphere.dimensionId);
      }

      const skyTone =
        atmosphere.phase === 'malam' ||
        atmosphere.phase === 'senja' ||
        Boolean(activeDim?.prefersDarkHud)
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
      const autoLabel =
        preset === 'auto' ? `Otomatis → ${config.label}` : config.label;
      qualityReadout.textContent = `Aktif: ${autoLabel} · ${fps} FPS`;
      for (const [id, chip] of qualityChips) {
        chip.dataset.active = String(id === preset);
      }
    },
    updateAudio(state) {
      audioBtn.textContent = state.enabled ? 'Audio ●' : 'Audio';
      audioToggleBtn.textContent = state.enabled
        ? 'Matikan Audio Sementara'
        : 'Aktifkan Suara Alam & Musik';
      audioToggleBtn.dataset.active = String(state.enabled);

      audioStatusText.textContent = state.enabled
        ? `Aktif · Preset ${state.preset === 'fokus' ? 'Fokus Belajar' : 'Santai'}`
        : 'Nonaktif · klik tombol di bawah untuk mulai';

      for (const [id, chip] of audioPresetChips) {
        chip.dataset.active = String(
          id === 'hening' ? !state.enabled : state.enabled && state.preset === id,
        );
      }

      musicVol.input.value = String(state.musicVolume);
      musicVol.valEl.textContent = `${Math.round(state.musicVolume * 100)}%`;
      ambVol.input.value = String(state.ambienceVolume);
      ambVol.valEl.textContent = `${Math.round(state.ambienceVolume * 100)}%`;
      sfxVol.input.value = String(state.sfxVolume);
      sfxVol.valEl.textContent = `${Math.round(state.sfxVolume * 100)}%`;
    },
    updateAvatarStatus(status, followCam) {
      const { appearance, pose, vrmReady, message } = status;
      const isVrm = appearance.mode === 'vrm' && vrmReady;

      defaultModeBtn.dataset.active = String(!isVrm);
      vrmModeBtn.hidden = !vrmReady;
      vrmModeBtn.dataset.active = String(isVrm);
      vrmModeBtn.textContent = appearance.vrmFileName
        ? `VRM: ${appearance.vrmFileName.slice(0, 14)}`
        : 'Model .vrm';
      removeVrmBtn.hidden = !vrmReady;

      styleSection.hidden = isVrm;

      if (message) {
        mirrorStatus.textContent = message;
        mirrorStatus.hidden = false;
      } else {
        mirrorStatus.hidden = true;
      }

      for (const [id, chip] of poseChips) {
        chip.dataset.active = String(id === pose);
      }
      followCamBtn.dataset.active = String(followCam);

      for (const [id, chip] of accChips) {
        chip.dataset.active = String(id === appearance.accessory);
      }

      const syncSwatches = (
        map: Map<string, HTMLButtonElement>,
        activeHex: string,
      ): void => {
        const lower = activeHex.toLowerCase();
        for (const [hex, btn] of map) {
          btn.dataset.active = String(hex === lower);
        }
      };
      syncSwatches(hairSwatches.buttons, appearance.hairColor);
      syncSwatches(outfitSwatches.buttons, appearance.outfitColor);
      syncSwatches(accentSwatches.buttons, appearance.accentColor);
    },
    openMapPanel() {
      if (cleanMode) setCleanMode(false);
      openPanel = 'map';
      syncPanels();
    },
    openMirrorPanel() {
      if (cleanMode) setCleanMode(false);
      openPanel = 'mirror';
      syncPanels();
    },
    closePanels() {
      if (openPanel !== null) {
        openPanel = null;
        syncPanels();
      }
    },
    triggerWarpFlash(tone, reduceMotion) {
      if (reduceMotion) return;
      if (warpTimeout !== null) {
        window.clearTimeout(warpTimeout);
      }
      warpOverlay.dataset.tone = tone;
      warpOverlay.classList.remove('is-warping');
      void warpOverlay.offsetWidth;
      warpOverlay.classList.add('is-warping');
      warpTimeout = window.setTimeout(() => {
        warpOverlay.classList.remove('is-warping');
        warpTimeout = null;
      }, 620);
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      if (warpTimeout !== null) {
        window.clearTimeout(warpTimeout);
      }
    },
  };
}

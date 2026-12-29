import '@/styles/main.css';
import * as THREE from 'three';
import {
  AdaptiveAudioEngine,
  AdaptiveQualityController,
  CameraRig,
  computeAtmosphere,
  createSkySystem,
  DEFAULT_DIMENSION_ID,
  detectEngineCapabilities,
  getRealtimeHour,
  isDimensionId,
  type DimensionId,
  type QualityConfig,
  type QualityPreset,
  type TimeMode,
} from '@/engine';
import {
  AvatarRig,
  CharacterController,
} from '@/character';
import {
  createWorkspaceOverlay,
  WorkspaceStore,
  type WorkspaceOverlay,
  type WorkspaceTabId,
} from '@/features';
import {
  CloudSyncService,
  exportCakralokaBackup,
  parseCakralokaBackupFile,
} from '@/services';
import {
  createGhibliBackdrop,
  createLanternValleyRealm,
  createOrbitCakraWorld,
  createPulauUtamaEstate,
  createStarPocketRealm,
  PortalRegistry,
  PULAU_UTAMA_SPOTS,
  type InternalRealmScene,
  type PickAction,
  type PulauUtamaSpotId,
  type RealmPickAction,
} from '@/world';
import {
  createCakralokaHud,
  renderFoundationShell,
  type ActiveFocus,
  type ActiveWorldLocation,
} from '@/ui';

const DIMENSION_STORAGE_KEY = 'cakraloka.v1.dimension';

function loadSavedDimension(): DimensionId {
  try {
    const raw = window.localStorage.getItem(DIMENSION_STORAGE_KEY);
    if (isDimensionId(raw)) {
      return raw;
    }
  } catch {
    // Ignore restricted storage environments
  }
  return DEFAULT_DIMENSION_ID;
}

function saveDimension(id: DimensionId): void {
  try {
    window.localStorage.setItem(DIMENSION_STORAGE_KEY, id);
  } catch {
    // Ignore storage quota errors
  }
}

function bootstrap(): void {
  const canvas = document.getElementById('cakraloka-canvas') as HTMLCanvasElement | null;
  const overlay = document.getElementById('cakraloka-overlay');
  if (!canvas || !overlay) {
    return;
  }

  const capabilities = detectEngineCapabilities();

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    canvas.hidden = true;
    renderFoundationShell(overlay, capabilities);
    return;
  }

  canvas.hidden = false;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const fog = new THREE.FogExp2('#cde9fb', 0.0028);
  scene.fog = fog;

  const hemiLight = new THREE.HemisphereLight('#b0e0ff', '#6b7e99', 0.95);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#fff5dd', 1.65);
  keyLight.castShadow = true;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.04;
  keyLight.shadow.camera.near = 10;
  keyLight.shadow.camera.far = 160;
  const shadowExtent = 44;
  keyLight.shadow.camera.left = -shadowExtent;
  keyLight.shadow.camera.right = shadowExtent;
  keyLight.shadow.camera.top = shadowExtent;
  keyLight.shadow.camera.bottom = -shadowExtent;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#ffd7a8', 0.34);
  rimLight.position.set(-40, 24, 38);
  scene.add(rimLight);

  // Layer 1 (Main World) scene group
  const mainWorldGroup = new THREE.Group();
  mainWorldGroup.name = 'Layer1_Cakraloka';
  const sky = createSkySystem();
  const backdrop = createGhibliBackdrop();
  const world = createOrbitCakraWorld({
    includeCore: false,
    includeBridges: false,
    includeSatellites: false,
  });
  const estate = createPulauUtamaEstate();
  mainWorldGroup.add(sky.group, backdrop.group, estate.group, world.group);
  scene.add(mainWorldGroup);
  mainWorldGroup.updateMatrixWorld(true);

  const estateWallBoxes = estate.cameraColliders.map((obj) =>
    new THREE.Box3().setFromObject(obj),
  );
  const mainPickables: THREE.Object3D[] = [...estate.pickables, ...world.pickables];

  let activeRealm: InternalRealmScene | null = null;
  let activeLocation: ActiveWorldLocation = { layer: 'main-world' };
  let followCam = false;
  let activeDimensionId: DimensionId = loadSavedDimension();
  backdrop.setDimension(activeDimensionId);

  const portalRegistry = new PortalRegistry();
  const workspaceStore = new WorkspaceStore();
  const cameraRig = new CameraRig(canvas, world.cameraPresets.overview);
  cameraRig.setCollisionBoxes(estateWallBoxes);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduceMotion = reducedMotionQuery.matches;
  reducedMotionQuery.addEventListener('change', (ev) => {
    reduceMotion = ev.matches;
  });

  let timeMode: TimeMode = 'realtime';
  let manualHour = getRealtimeHour();
  let hud: ReturnType<typeof createCakralokaHud> | null = null;
  let workspaceOverlay: WorkspaceOverlay | null = null;

  const audio = new AdaptiveAudioEngine((state) => {
    hud?.updateAudio(state);
  });

  // 3D Anime Avatar (Stylized Default + lazy-loaded VRoid .vrm) travels across all 3 layers!
  const avatarRig = new AvatarRig((status) => {
    hud?.updateAvatarStatus(status, followCam);
  });
  scene.add(avatarRig.group);

  const characterController = new CharacterController((arrivalPose) => {
    avatarRig.setPose(arrivalPose);
  });
  const defaultMainSpot = PULAU_UTAMA_SPOTS[0]!;
  characterController.setWallBoxes(estateWallBoxes);
  characterController.setMainSpawn(defaultMainSpot);
  characterController.setLayerSpawn('main-world');
  avatarRig.group.position.copy(characterController.position);
  avatarRig.group.rotation.y = characterController.yaw;

  const applyDimension = (nextId: DimensionId): void => {
    activeDimensionId = nextId;
    saveDimension(nextId);
    backdrop.setDimension(nextId);
    syncAtmosphereImmediate();
  };

  const applyQuality = (config: QualityConfig): void => {
    const dpr = Math.min(window.devicePixelRatio || 1, config.maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    renderer.shadowMap.enabled = config.shadowsEnabled;
    keyLight.castShadow = config.shadowsEnabled;
    if (keyLight.shadow.mapSize.width !== config.shadowMapSize) {
      keyLight.shadow.mapSize.set(config.shadowMapSize, config.shadowMapSize);
      keyLight.shadow.map?.dispose();
      keyLight.shadow.map = null;
    }

    world.setOutlinesEnabled(config.outlinesEnabled);
    estate.group.traverse((node) => {
      if (node.userData.isAnimeOutline) {
        node.visible = config.outlinesEnabled;
      }
    });
    activeRealm?.setOutlinesEnabled(config.outlinesEnabled);
    avatarRig.setOutlinesEnabled(config.outlinesEnabled);
    backdrop.setQualityDensity(config.cloudDensity, config.moteDensity);
  };

  const qualityController = new AdaptiveQualityController(
    capabilities.recommendedQuality,
    (config, preset) => {
      applyQuality(config);
      hud?.updateQuality(config, preset, qualityController.getFps());
    },
  );

  const clearActiveRealm = (): void => {
    if (activeRealm) {
      scene.remove(activeRealm.group);
      activeRealm.dispose();
      activeRealm = null;
    }
  };

  const enterMainWorld = (withWarp = true): void => {
    if (activeLocation.layer === 'main-world' && !activeRealm) {
      return;
    }
    if (withWarp) {
      hud?.triggerWarpFlash('portal', reduceMotion);
      audio.playPortalWarp('return');
    }
    clearActiveRealm();
    mainWorldGroup.visible = true;
    activeLocation = { layer: 'main-world' };
    characterController.setLayerSpawn('main-world');
    avatarRig.group.position.copy(characterController.position);
    avatarRig.group.rotation.y = characterController.yaw;
    avatarRig.setPose('idle');
    followCam = false;
    cameraRig.setCollisionBoxes(estateWallBoxes);
    cameraRig.resetFollowAnchor();
    hud?.setWorldLocation(activeLocation);
    hud?.setActiveSpot(defaultMainSpot.id);
    hud?.updateAvatarStatus(avatarRig.getStatus(), followCam);
    cameraRig.flyTo(world.cameraPresets.overview, reduceMotion ? 0 : 750, reduceMotion);
    syncAtmosphereImmediate();
  };

  const enterBranchWorld = (branchId: string): void => {
    const branch = portalRegistry.getBranch(branchId);
    if (!branch) return;

    if (branch.targetKind === 'external-url') {
      audio.playPortalWarp('enter');
      window.open(branch.targetRef, '_blank', 'noopener,noreferrer');
      return;
    }

    const direction = activeLocation.layer === 'rift-realm' ? 'return' : 'enter';
    hud?.triggerWarpFlash('portal', reduceMotion);
    audio.playPortalWarp(direction);

    clearActiveRealm();
    mainWorldGroup.visible = false;

    const realm = createLanternValleyRealm();
    realm.setOutlinesEnabled(qualityController.getConfig().outlinesEnabled);
    activeRealm = realm;
    scene.add(realm.group);

    activeLocation = {
      layer: 'branch-world',
      branchId: branch.id,
      branchTitle: branch.title,
    };

    characterController.setLayerSpawn('branch-world');
    avatarRig.setPose('idle');
    cameraRig.setCollisionBoxes([]);
    cameraRig.resetFollowAnchor();

    fog.color.copy(realm.fogColor);
    fog.density = realm.fogDensity;
    keyLight.color.set('#ffd2a1');
    keyLight.intensity = 1.05;
    keyLight.position.set(18, 28, 22);
    hemiLight.color.set('#7a87c9');
    hemiLight.groundColor.set('#22244a');
    hemiLight.intensity = 0.72;
    rimLight.color.set('#f5a97f');
    rimLight.intensity = 0.42;

    audio.setEnvironment('malam', 'branch-world');
    hud?.setWorldLocation(activeLocation);
    cameraRig.flyTo(realm.defaultCamera, reduceMotion ? 0 : 650, true);
  };

  const enterRiftRealm = (riftId: string): void => {
    const found = portalRegistry.getRift(riftId);
    const parentBranchId = found?.branch.id ?? activeLocation.branchId ?? 'lembah-lentera';
    const parentBranchTitle =
      found?.branch.title ?? activeLocation.branchTitle ?? 'Lembah Lentera';

    if (found?.rift.targetKind === 'external-url') {
      audio.playPortalWarp('enter');
      window.open(found.rift.targetRef, '_blank', 'noopener,noreferrer');
      return;
    }

    hud?.triggerWarpFlash('rift', reduceMotion);
    audio.playPortalWarp('enter');

    clearActiveRealm();
    mainWorldGroup.visible = false;

    const realm = createStarPocketRealm(parentBranchId);
    realm.setOutlinesEnabled(qualityController.getConfig().outlinesEnabled);
    activeRealm = realm;
    scene.add(realm.group);

    activeLocation = {
      layer: 'rift-realm',
      branchId: parentBranchId,
      branchTitle: parentBranchTitle,
      riftId: found?.rift.id ?? 'ruang-bintang-mini',
      riftTitle: found?.rift.title ?? 'Ruang Bintang Mini',
    };

    characterController.setLayerSpawn('rift-realm');
    avatarRig.setPose('idle');
    cameraRig.setCollisionBoxes([]);
    cameraRig.resetFollowAnchor();

    fog.color.copy(realm.fogColor);
    fog.density = realm.fogDensity;
    keyLight.color.set('#c4f1ff');
    keyLight.intensity = 1.1;
    keyLight.position.set(12, 22, 16);
    hemiLight.color.set('#96a8ff');
    hemiLight.groundColor.set('#1a1842');
    hemiLight.intensity = 0.76;
    rimLight.color.set('#c084fc');
    rimLight.intensity = 0.48;

    audio.setEnvironment('malam', 'rift-realm');
    hud?.setWorldLocation(activeLocation);
    cameraRig.flyTo(realm.defaultCamera, reduceMotion ? 0 : 650, true);
  };

  const goToSpot = (spotId: PulauUtamaSpotId): void => {
    if (activeLocation.layer !== 'main-world') {
      enterMainWorld(true);
    }
    const spot = PULAU_UTAMA_SPOTS.find((item) => item.id === spotId);
    if (!spot) return;

    audio.playIslandChime();
    followCam = false;
    characterController.teleportToSpot(spot, true);
    avatarRig.group.position.copy(characterController.position);
    avatarRig.group.rotation.y = characterController.yaw;
    cameraRig.resetFollowAnchor();
    cameraRig.flyTo(spot.cameraPreset, 860, reduceMotion);
    hud?.setActiveFocus('inti-cakra', false);
    hud?.setActiveSpot(spotId);
    hud?.updateAvatarStatus(avatarRig.getStatus(), followCam);
  };

  const toggleDoors = (): void => {
    audio.playUiTap();
    const isOpen = estate.toggleFrontDoors();
    hud?.setDoorsOpen(isOpen);
  };

  const ringBell = (): void => {
    estate.ringBell();
    audio.playSanctuaryBell(false);
  };

  const openMirrorView = (): void => {
    if (activeLocation.layer !== 'main-world') {
      enterMainWorld(true);
    }
    audio.playIslandChime();
    followCam = false;
    // Frame avatar right in front of the bedroom standing Cakra mirror (Lantai 2)
    characterController.teleportToSpot(
      {
        id: 'kamar-lt2',
        label: 'Kamar & Cermin',
        floorLabel: 'Lantai 2',
        spawnPos: [-4.15, 4.8, -3.2],
        spawnYaw: -Math.PI * 0.42,
        cameraPreset: {
          position: [-5.9, 6.2, -2.55],
          target: [-3.85, 5.75, -2.95],
        },
        arrivalPose: 'idle',
      },
      true,
    );
    avatarRig.group.position.copy(characterController.position);
    avatarRig.group.rotation.y = characterController.yaw;
    cameraRig.resetFollowAnchor();
    cameraRig.flyTo(
      {
        position: [-5.9, 6.2, -2.55],
        target: [-3.85, 5.75, -2.95],
      },
      880,
      reduceMotion,
    );
    hud?.setActiveFocus('inti-cakra', false);
    hud?.setActiveSpot('kamar-lt2');
    hud?.updateAvatarStatus(avatarRig.getStatus(), followCam);
  };

  const focusIsland = (target: ActiveFocus): void => {
    if (activeLocation.layer !== 'main-world') {
      enterMainWorld(true);
      return;
    }
    audio.playIslandChime();
    const preset =
      target === 'overview'
        ? world.cameraPresets.overview
        : world.cameraPresets['inti-cakra'];
    cameraRig.flyTo(preset, 920, reduceMotion);
    hud?.setActiveFocus(target, target !== 'overview');
    hud?.setActiveSpot(target === 'overview' ? null : 'halaman-depan');
  };

  const openWorkspace = (tab?: WorkspaceTabId): void => {
    audio.playUiTap();
    hud?.closePanels();
    workspaceOverlay?.open(tab);
  };

  hud = createCakralokaHud(overlay, {
    onFocusChange: focusIsland,
    onRealmCameraFocus: (presetKey) => {
      const preset = activeRealm?.focusPresets[presetKey];
      if (preset) {
        audio.playUiTap();
        cameraRig.flyTo(preset, 820, reduceMotion);
      }
    },
    onReturnMainWorld: () => enterMainWorld(true),
    onEnterBranchWorld: enterBranchWorld,
    onEnterRiftRealm: enterRiftRealm,
    onAddBranchWorld: (input) => Boolean(portalRegistry.addBranch(input)),
    onAddRiftPortal: (input) => Boolean(portalRegistry.addRift(input)),
    onSetRealtime: () => {
      audio.playUiTap();
      timeMode = 'realtime';
      syncAtmosphereImmediate();
    },
    onSetManualHour: (hour) => {
      timeMode = 'manual';
      manualHour = ((hour % 24) + 24) % 24;
      syncAtmosphereImmediate();
    },
    onSetDimension: (dimensionId) => {
      audio.playIslandChime();
      applyDimension(dimensionId);
    },
    onSetQualityPreset: (preset: QualityPreset) => {
      audio.playUiTap();
      qualityController.setPreset(preset);
    },
    onToggleAudio: () => {
      void audio.toggle();
    },
    onSetAudioPreset: (preset) => {
      void audio.applyPreset(preset);
    },
    onSetMusicVolume: (v) => audio.setMusicVolume(v),
    onSetAmbienceVolume: (v) => audio.setAmbienceVolume(v),
    onSetSfxVolume: (v) => audio.setSfxVolume(v),
    onOpenMirrorView: openMirrorView,
    onUpdateAppearance: (patch) => {
      audio.playUiTap();
      avatarRig.updateAppearance(patch);
    },
    onSetPose: (pose) => {
      audio.playUiTap();
      avatarRig.setPose(pose);
    },
    onUploadVrm: (file) => {
      void avatarRig.uploadVrmFile(file);
    },
    onRemoveVrm: () => {
      audio.playUiTap();
      void avatarRig.removeSavedVrm();
    },
    onResetAvatarStyle: () => {
      audio.playUiTap();
      avatarRig.resetDefaultStyle();
    },
    onToggleFollowCam: () => {
      audio.playUiTap();
      followCam = !followCam;
      cameraRig.resetFollowAnchor();
      if (followCam) {
        const p = characterController.position;
        cameraRig.flyTo(
          {
            position: [p.x + 3.2, p.y + 2.35, p.z + 4.0],
            target: [p.x, p.y + 1.35, p.z],
          },
          680,
          reduceMotion,
        );
      }
      hud?.updateAvatarStatus(avatarRig.getStatus(), followCam);
    },
    onOpenWorkspace: openWorkspace,
    onGoToSpot: goToSpot,
    onToggleDoors: toggleDoors,
    onRingBell: ringBell,
  });

  // Cloud Sync (optional lazy Firebase Auth + Firestore) & Dual-Mode Workspace Overlay
  const cloudSync = new CloudSyncService({
    getWorkspace: () => workspaceStore.getData(),
    applyWorkspace: (next) => workspaceStore.replaceAll(next),
    getBranches: () => portalRegistry.getBranches(),
    applyBranches: (next) => portalRegistry.replaceBranches(next),
    getAvatarAppearance: () => avatarRig.getStatus().appearance,
    applyAvatarAppearance: (patch) => avatarRig.updateAppearance(patch),
    getDimensionId: () => activeDimensionId,
    applyDimensionId: (id) => {
      if (isDimensionId(id)) {
        applyDimension(id);
      }
    },
    onStateChange: (state) => {
      workspaceOverlay?.updateCloudState(state);
    },
  });

  // Mount Workspace Overlay AFTER createCakralokaHud so it sits inside .hud-root and inherits skyTone!
  workspaceOverlay = createWorkspaceOverlay(overlay, workspaceStore, {
    onTimerComplete: () => {
      audio.playIslandChime();
    },
    onUiTap: () => {
      audio.playUiTap();
    },
    onSignInGoogle: () => {
      void cloudSync.signInWithGoogle();
    },
    onSignOut: () => {
      void cloudSync.signOut();
    },
    onSyncNow: () => {
      void cloudSync.syncNow();
    },
    onExportBackup: () => {
      audio.playIslandChime();
      exportCakralokaBackup({
        workspace: workspaceStore.getData(),
        branches: [...portalRegistry.getBranches()],
        avatarAppearance: avatarRig.getStatus().appearance,
      });
      cloudSync.setStatusMessage(
        'Backup JSON lengkap berhasil diunduh ke perangkatmu.',
      );
    },
    onImportBackup: (file) => {
      void (async () => {
        try {
          const bundle = await parseCakralokaBackupFile(file);
          workspaceStore.replaceAll(bundle.workspace);
          portalRegistry.replaceBranches(bundle.branches);
          if (bundle.avatarAppearance) {
            avatarRig.updateAppearance(bundle.avatarAppearance);
          }
          audio.playIslandChime();
          cloudSync.setStatusMessage(
            `Backup Cakraloka (${bundle.exportedAt.slice(0, 10)}) berhasil dipulihkan!`,
          );
        } catch (err) {
          cloudSync.setStatusMessage(
            err instanceof Error ? err.message : 'Gagal membaca file backup JSON.',
          );
        }
      })();
    },
  });
  workspaceOverlay.updateCloudState(cloudSync.getState());

  hud.updateBranches(portalRegistry.getBranches());
  const unsubscribeRegistry = portalRegistry.subscribe((branches) => {
    hud?.updateBranches(branches);
  });

  applyQuality(qualityController.getConfig());
  hud.updateQuality(
    qualityController.getConfig(),
    qualityController.getPreset(),
    qualityController.getFps(),
  );
  hud.updateAudio(audio.getState());
  hud.updateAvatarStatus(avatarRig.getStatus(), followCam);
  hud.setActiveSpot(defaultMainSpot.id);

  // Unified 3D Raycasting across Lapis 1 (Islands, Mirror, Portals), Lapis 2 (Rifts), & Lapis 3 (Exit Rift)
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let pointerDownX = 0;
  let pointerDownY = 0;

  canvas.addEventListener('pointerdown', (ev) => {
    pointerDownX = ev.clientX;
    pointerDownY = ev.clientY;
    hud?.closePanels();
  });

  canvas.addEventListener('pointerup', (ev) => {
    const moved = Math.hypot(ev.clientX - pointerDownX, ev.clientY - pointerDownY);
    if (moved > 6) {
      return;
    }

    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, cameraRig.camera);

    if (activeLocation.layer === 'main-world') {
      const hits = raycaster.intersectObjects(mainPickables, false);
      const action = hits[0]?.object.userData.pickAction as PickAction | undefined;
      if (!action) return;

      if (action.kind === 'island') {
        focusIsland(action.islandId);
      } else if (action.kind === 'portal-branch') {
        enterBranchWorld(action.branchId);
      } else if (action.kind === 'open-map') {
        audio.playIslandChime();
        hud?.openMapPanel();
      } else if (action.kind === 'open-mirror') {
        openMirrorView();
        hud?.openMirrorPanel();
      } else if (action.kind === 'toggle-doors') {
        toggleDoors();
      } else if (action.kind === 'ring-bell') {
        ringBell();
      } else if (action.kind === 'use-telescope') {
        audio.playUiTap();
        followCam = false;
        cameraRig.resetFollowAnchor();
        cameraRig.flyTo(estate.getTelescopeCameraPreset(), 720, reduceMotion);
        hud?.setActiveSpot('menara-lonceng');
        hud?.updateAvatarStatus(avatarRig.getStatus(), followCam);
      } else if (action.kind === 'open-workspace') {
        const validTabs: readonly WorkspaceTabId[] = [
          'belajar',
          'jurnal',
          'habit',
          'galeri',
          'cloud',
        ];
        const tab = validTabs.includes(action.tab as WorkspaceTabId)
          ? (action.tab as WorkspaceTabId)
          : 'belajar';
        openWorkspace(tab);
      }
      return;
    }

    if (activeRealm) {
      const hits = raycaster.intersectObjects(activeRealm.pickables, false);
      const action = hits[0]?.object.userData.realmAction as
        | RealmPickAction
        | undefined;
      if (!action) return;

      if (action.kind === 'enter-rift') {
        enterRiftRealm(action.riftId);
      } else if (action.kind === 'return-main') {
        enterMainWorld(true);
      } else if (action.kind === 'return-branch') {
        enterBranchWorld(action.branchId);
      } else if (action.kind === 'open-map') {
        hud?.openMapPanel();
      }
    }
  });

  let lastHudClockKey = '';
  const updateSceneAtmosphere = (elapsedSeconds: number, forceHud = false): void => {
    if (activeLocation.layer !== 'main-world') {
      activeRealm?.update(elapsedSeconds, reduceMotion);
      return;
    }

    const now = new Date();
    const hour = timeMode === 'realtime' ? getRealtimeHour(now) : manualHour;
    const atmosphere = computeAtmosphere(hour, now, activeDimensionId);

    const isNightKey = atmosphere.sunDirection.y < -0.04;
    const lightDir = isNightKey ? atmosphere.moonDirection : atmosphere.sunDirection;
    keyLight.position.copy(lightDir).multiplyScalar(78);
    if (keyLight.position.y < 14) {
      keyLight.position.y = 14;
    }
    keyLight.color.copy(atmosphere.sunColor);
    keyLight.intensity = atmosphere.sunIntensity;

    hemiLight.color.copy(atmosphere.hemiSkyColor);
    hemiLight.groundColor.copy(atmosphere.hemiGroundColor);
    hemiLight.intensity = atmosphere.hemiIntensity;

    rimLight.color.copy(atmosphere.horizonColor);
    rimLight.intensity = 0.24 + atmosphere.lanternGlow * 0.22;

    fog.color.copy(atmosphere.fogColor);
    fog.density =
      activeDimensionId === 'nebula-kosmik' || atmosphere.phase === 'malam'
        ? 0.0021
        : 0.0026;

    const pixelRatio = renderer.getPixelRatio();
    sky.update(atmosphere, elapsedSeconds, pixelRatio);
    backdrop.update(atmosphere, elapsedSeconds, pixelRatio, reduceMotion);
    world.update(atmosphere, elapsedSeconds, reduceMotion);
    estate.update(
      atmosphere,
      elapsedSeconds,
      characterController.position,
      reduceMotion,
      () => audio.playSanctuaryBell(true),
    );
    audio.setEnvironment(atmosphere.phase, 'main-world');

    const hudKey = `${atmosphere.clockText}-${atmosphere.phase}-${timeMode}-${atmosphere.lunar.label}-${activeDimensionId}`;
    if (forceHud || hudKey !== lastHudClockKey) {
      lastHudClockKey = hudKey;
      hud?.updateAtmosphere(atmosphere, timeMode);
    }
  };

  const syncAtmosphereImmediate = (): void => {
    updateSceneAtmosphere((performance.now() - startMs) * 0.001, true);
  };

  const onResize = (): void => {
    const config = qualityController.getConfig();
    const dpr = Math.min(window.devicePixelRatio || 1, config.maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    cameraRig.resize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', onResize);

  // Register PWA Service Worker cleanly in production builds for offline-first caching
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker
        .register(`${import.meta.env.BASE_URL}sw.js`)
        .catch(() => undefined);
    });
  }

  const startMs = performance.now();
  let prevFrameMs = startMs;
  syncAtmosphereImmediate();

  let rafId = 0;
  const animate = (nowMs: number): void => {
    rafId = window.requestAnimationFrame(animate);
    if (document.hidden) {
      prevFrameMs = nowMs;
      qualityController.tick(nowMs, true);
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevFrameMs) * 0.001));
    prevFrameMs = nowMs;
    const elapsedSeconds = (nowMs - startMs) * 0.001;

    updateSceneAtmosphere(elapsedSeconds, false);
    characterController.update(dt, cameraRig.camera, avatarRig.group);
    avatarRig.update(
      dt,
      elapsedSeconds,
      characterController.isMoving(),
      characterController.getSpeedRatio(),
      cameraRig.camera,
      reduceMotion,
    );

    if (followCam) {
      cameraRig.followAvatar(characterController.position, dt);
    }
    cameraRig.update(nowMs);
    if (activeLocation.layer === 'main-world' && followCam) {
      cameraRig.applyCollision();
    }
    renderer.render(scene, cameraRig.camera);
    cameraRig.restoreCollision();

    const sampled = qualityController.tick(nowMs, false);
    if (sampled) {
      hud?.updateQuality(
        qualityController.getConfig(),
        qualityController.getPreset(),
        qualityController.getFps(),
      );
    }
  };

  rafId = window.requestAnimationFrame(animate);

  window.addEventListener('beforeunload', () => {
    window.cancelAnimationFrame(rafId);
    window.removeEventListener('resize', onResize);
    unsubscribeRegistry();
    clearActiveRealm();
    workspaceOverlay?.dispose();
    cloudSync.dispose();
    characterController.dispose();
    avatarRig.dispose();
    audio.dispose();
    hud?.dispose();
    cameraRig.dispose();
    sky.dispose();
    backdrop.dispose();
    estate.dispose();
    world.dispose();
    renderer.dispose();
  });
}

bootstrap();

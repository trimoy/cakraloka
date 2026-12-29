import '@/styles/main.css';
import * as THREE from 'three';
import {
  AdaptiveAudioEngine,
  AdaptiveQualityController,
  CameraRig,
  computeAtmosphere,
  createSkySystem,
  detectEngineCapabilities,
  getRealtimeHour,
  type QualityConfig,
  type QualityPreset,
  type TimeMode,
} from '@/engine';
import {
  createGhibliBackdrop,
  createLanternValleyRealm,
  createOrbitCakraWorld,
  createStarPocketRealm,
  PortalRegistry,
  type InternalRealmScene,
  type PickAction,
  type RealmPickAction,
} from '@/world';
import {
  createCakralokaHud,
  renderFoundationShell,
  type ActiveFocus,
  type ActiveWorldLocation,
} from '@/ui';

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

  // Anime lighting rig shared across layers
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
  const world = createOrbitCakraWorld();
  mainWorldGroup.add(sky.group, backdrop.group, world.group);
  scene.add(mainWorldGroup);

  // Dynamic Layer 2 / Layer 3 active realm slot
  let activeRealm: InternalRealmScene | null = null;
  let activeLocation: ActiveWorldLocation = { layer: 'main-world' };

  const portalRegistry = new PortalRegistry();
  const cameraRig = new CameraRig(canvas, world.cameraPresets.overview);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduceMotion = reducedMotionQuery.matches;
  reducedMotionQuery.addEventListener('change', (ev) => {
    reduceMotion = ev.matches;
  });

  let timeMode: TimeMode = 'realtime';
  let manualHour = getRealtimeHour();
  let hud: ReturnType<typeof createCakralokaHud> | null = null;

  const audio = new AdaptiveAudioEngine((state) => {
    hud?.updateAudio(state);
  });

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
    activeRealm?.setOutlinesEnabled(config.outlinesEnabled);
    backdrop.setQualityDensity(config.cloudDensity, config.moteDensity);
  };

  const qualityController = new AdaptiveQualityController(
    capabilities.recommendedQuality,
    (config, preset) => {
      applyQuality(config);
      hud?.updateQuality(config, preset, qualityController.getFps());
    },
  );

  // Clean swap helper across Lapis 1 <-> Lapis 2 <-> Lapis 3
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
    hud?.setWorldLocation(activeLocation);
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

  const focusIsland = (target: ActiveFocus): void => {
    if (activeLocation.layer !== 'main-world') {
      enterMainWorld(true);
      return;
    }
    audio.playIslandChime();
    const preset = world.cameraPresets[target];
    cameraRig.flyTo(preset, 920, reduceMotion);
    hud?.setActiveFocus(target, target !== 'overview');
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
  });

  // Sync initial portal registry, quality, and audio UI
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

  // Unified 3D Raycasting across Lapis 1 (Islands & Portals), Lapis 2 (Rifts & Gate), & Lapis 3 (Exit Rift)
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
      const hits = raycaster.intersectObjects(world.pickables, false);
      const action = hits[0]?.object.userData.pickAction as PickAction | undefined;
      if (!action) return;

      if (action.kind === 'island') {
        focusIsland(action.islandId);
      } else if (action.kind === 'portal-branch') {
        enterBranchWorld(action.branchId);
      } else if (action.kind === 'open-map') {
        audio.playIslandChime();
        hud?.openMapPanel();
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

  // Sync Main World sky/atmosphere/audio
  let lastHudClockKey = '';
  const updateSceneAtmosphere = (elapsedSeconds: number, forceHud = false): void => {
    if (activeLocation.layer !== 'main-world') {
      activeRealm?.update(elapsedSeconds, reduceMotion);
      return;
    }

    const now = new Date();
    const hour = timeMode === 'realtime' ? getRealtimeHour(now) : manualHour;
    const atmosphere = computeAtmosphere(hour, now);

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
    fog.density = atmosphere.phase === 'malam' ? 0.0022 : 0.0026;

    const pixelRatio = renderer.getPixelRatio();
    sky.update(atmosphere, elapsedSeconds, pixelRatio);
    backdrop.update(atmosphere, elapsedSeconds, pixelRatio, reduceMotion);
    world.update(atmosphere, elapsedSeconds, reduceMotion);
    audio.setEnvironment(atmosphere.phase, 'main-world');

    const hudKey = `${atmosphere.clockText}-${atmosphere.phase}-${timeMode}-${atmosphere.lunar.label}`;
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

  const startMs = performance.now();
  syncAtmosphereImmediate();

  let rafId = 0;
  const animate = (nowMs: number): void => {
    rafId = window.requestAnimationFrame(animate);
    if (document.hidden) {
      qualityController.tick(nowMs, true);
      return;
    }

    const elapsedSeconds = (nowMs - startMs) * 0.001;
    updateSceneAtmosphere(elapsedSeconds, false);
    cameraRig.update(nowMs);
    renderer.render(scene, cameraRig.camera);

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
    audio.dispose();
    hud?.dispose();
    cameraRig.dispose();
    sky.dispose();
    backdrop.dispose();
    world.dispose();
    renderer.dispose();
  });
}

bootstrap();

import '@/styles/main.css';
import * as THREE from 'three';
import {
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
  createOrbitCakraWorld,
  type OrbitIslandId,
} from '@/world';
import {
  createCakralokaHud,
  renderFoundationShell,
  type ActiveFocus,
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

  // Anime lighting rig: warm/cool directional key + sky-ground hemisphere fill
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

  // Subtle lavender-gold anime back-rim light to separate island silhouettes from mist
  const rimLight = new THREE.DirectionalLight('#ffd7a8', 0.34);
  rimLight.position.set(-40, 24, 38);
  scene.add(rimLight);

  // Assemble Sky, Ghibli Backdrop, and Orbit Cakra Islands
  const sky = createSkySystem();
  scene.add(sky.group);

  const backdrop = createGhibliBackdrop();
  scene.add(backdrop.group);

  const world = createOrbitCakraWorld();
  scene.add(world.group);

  const cameraRig = new CameraRig(canvas, world.cameraPresets.overview);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduceMotion = reducedMotionQuery.matches;
  reducedMotionQuery.addEventListener('change', (ev) => {
    reduceMotion = ev.matches;
  });

  // Time state (defaults to user's real local clock)
  let timeMode: TimeMode = 'realtime';
  let manualHour = getRealtimeHour();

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
    backdrop.setQualityDensity(config.cloudDensity, config.moteDensity);
  };

  let hud: ReturnType<typeof createCakralokaHud> | null = null;

  const qualityController = new AdaptiveQualityController(
    capabilities.recommendedQuality,
    (config, preset) => {
      applyQuality(config);
      hud?.updateQuality(config, preset, qualityController.getFps());
    },
  );

  const focusTarget = (target: ActiveFocus): void => {
    const preset = world.cameraPresets[target];
    cameraRig.flyTo(preset, 920, reduceMotion);
    hud?.setActiveFocus(target, target !== 'overview');
  };

  hud = createCakralokaHud(overlay, {
    onFocusChange: focusTarget,
    onSetRealtime: () => {
      timeMode = 'realtime';
      syncAtmosphereImmediate();
    },
    onSetManualHour: (hour) => {
      timeMode = 'manual';
      manualHour = ((hour % 24) + 24) % 24;
      syncAtmosphereImmediate();
    },
    onSetQualityPreset: (preset: QualityPreset) => {
      qualityController.setPreset(preset);
    },
  });

  // Apply initial quality settings immediately
  applyQuality(qualityController.getConfig());
  hud.updateQuality(
    qualityController.getConfig(),
    qualityController.getPreset(),
    qualityController.getFps(),
  );

  // 3D Raycasting for direct island click/tap without colliding with OrbitControls drag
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
    const hits = raycaster.intersectObjects(world.pickables, false);
    const hitId = hits[0]?.object.userData.islandId as OrbitIslandId | undefined;
    if (hitId) {
      focusTarget(hitId);
    }
  });

  // Sync sky, lights, fog, and HUD immediately when time changes
  let lastHudClockKey = '';
  const updateSceneAtmosphere = (elapsedSeconds: number, forceHud = false): void => {
    const now = new Date();
    const hour = timeMode === 'realtime' ? getRealtimeHour(now) : manualHour;
    const atmosphere = computeAtmosphere(hour, now);

    // Position key directional light toward sun by day or moon by night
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
    hud?.dispose();
    cameraRig.dispose();
    sky.dispose();
    backdrop.dispose();
    world.dispose();
    renderer.dispose();
  });
}

bootstrap();

import * as THREE from 'three';
import {
  addAnimeOutline,
  createAnimeToonMaterial,
  type AtmosphereState,
  type CameraPreset,
} from '@/engine';
import type { OrbitIslandId } from './index';

const PORTAL_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PORTAL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uInnerColor;
  uniform vec3 uOuterColor;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);
    float swirl = sin(angle * 4.0 - uTime * 2.1 + r * 6.5) * 0.5 + 0.5;
    float rings = sin(r * 13.0 - uTime * 3.0) * 0.5 + 0.5;
    float core = smoothstep(0.95, 0.08, r);
    float edgeRim = smoothstep(0.68, 0.98, r) * (1.0 - smoothstep(0.96, 1.0, r));

    vec3 col = mix(uOuterColor, uInnerColor, core * 0.72 + swirl * 0.28);
    col += vec3(1.0, 0.96, 0.82) * (rings * 0.16 * core + edgeRim * 0.85);
    float alpha = smoothstep(1.0, 0.72, r) * (0.78 + 0.2 * swirl);
    gl_FragColor = vec4(col, alpha);
  }
`;

export type PickAction =
  | { kind: 'island'; islandId: OrbitIslandId }
  | { kind: 'portal-branch'; branchId: string }
  | { kind: 'open-map' }
  | { kind: 'open-mirror' }
  | { kind: 'toggle-doors' }
  | { kind: 'ring-bell' }
  | { kind: 'use-telescope' }
  | { kind: 'open-workspace'; tab: string };

export interface OrbitCakraWorld {
  group: THREE.Group;
  pickables: THREE.Object3D[];
  cameraPresets: Record<'overview' | 'mirror' | OrbitIslandId, CameraPreset>;
  setOutlinesEnabled: (enabled: boolean) => void;
  update: (
    atmosphere: AtmosphereState,
    elapsedSeconds: number,
    reduceMotion: boolean,
  ) => void;
  dispose: () => void;
}

interface FloatingBody {
  object: THREE.Object3D;
  baseY: number;
  amplitude: number;
  speed: number;
  phase: number;
}

interface BridgeOrb {
  mesh: THREE.Mesh;
  start: THREE.Vector3;
  end: THREE.Vector3;
  arcHeight: number;
  speed: number;
  offset: number;
}

const DEFAULT_SATELLITE_DISTANCE = 27.5;

/**
 * Generates crisp miniature 2D anime landscape canvases for Pulau Galeri Karya frames.
 */
function createGalleryArtworkTexture(
  variant: 'clouds' | 'lanterns' | 'cosmos',
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 320);
    if (variant === 'clouds') {
      grad.addColorStop(0, '#2a6dc4');
      grad.addColorStop(0.55, '#78c2f0');
      grad.addColorStop(1, '#ffe4b8');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 320);

      // Sun & anime cumulus clouds
      ctx.fillStyle = '#fff8dc';
      ctx.beginPath();
      ctx.arc(190, 78, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      for (const [cx, cy, r] of [
        [68, 215, 42],
        [118, 205, 52],
        [176, 218, 44],
        [224, 226, 36],
      ]) {
        ctx.beginPath();
        ctx.arc(cx!, cy!, r!, 0, Math.PI * 2);
        ctx.fill();
      }

      // Floating miniature sky island silhouette
      ctx.fillStyle = '#4e597a';
      ctx.beginPath();
      ctx.moveTo(92, 166);
      ctx.lineTo(164, 166);
      ctx.lineTo(128, 214);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6ec470';
      ctx.fillRect(90, 158, 76, 12);
    } else if (variant === 'lanterns') {
      grad.addColorStop(0, '#16204d');
      grad.addColorStop(0.58, '#4e3e7a');
      grad.addColorStop(1, '#f29f6d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 320);

      // Mirror water lower third
      ctx.fillStyle = '#24315e';
      ctx.fillRect(0, 224, 256, 96);

      // Rising warm lanterns
      for (const [lx, ly, lr] of [
        [62, 126, 11],
        [118, 88, 14],
        [178, 134, 12],
        [146, 172, 9],
        [92, 184, 8],
      ]) {
        ctx.fillStyle = 'rgba(255, 204, 102, 0.32)';
        ctx.beginPath();
        ctx.arc(lx!, ly!, lr! * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffdf88';
        ctx.fillRect(lx! - lr! * 0.55, ly! - lr! * 0.75, lr! * 1.1, lr! * 1.5);
      }

      // Moon crescent
      ctx.fillStyle = '#fff5cc';
      ctx.beginPath();
      ctx.arc(204, 62, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1f2857';
      ctx.beginPath();
      ctx.arc(212, 57, 17, 0, Math.PI * 2);
      ctx.fill();
    } else {
      grad.addColorStop(0, '#0a102e');
      grad.addColorStop(0.55, '#2b2470');
      grad.addColorStop(1, '#1c4b78');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 320);

      // Orbit rings emblem
      ctx.strokeStyle = '#f5ca69';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(128, 152, 62, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#8ef5ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(128, 152, 86, 28, -0.35, 0, Math.PI * 2);
      ctx.stroke();

      // Glowing core diamond
      ctx.fillStyle = '#a2faff';
      ctx.beginPath();
      ctx.moveTo(128, 122);
      ctx.lineTo(146, 152);
      ctx.lineTo(128, 182);
      ctx.lineTo(110, 152);
      ctx.closePath();
      ctx.fill();

      // Twinkling stars
      ctx.fillStyle = '#ffffff';
      for (const [sx, sy, sr] of [
        [44, 52, 2.5],
        [208, 66, 3],
        [56, 252, 2.5],
        [202, 240, 2.8],
        [98, 42, 2],
        [170, 272, 2],
      ]) {
        ctx.beginPath();
        ctx.arc(sx!, sy!, sr!, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export interface OrbitCakraWorldOptions {
  /** Build the V1.0 Inti Cakra core island (false when Pulau Utama Estate replaces it). */
  includeCore?: boolean;
  /** Build the 4 Light Bridges (deferred while Pulau Utama is being finished). */
  includeBridges?: boolean;
  /** Build the 4 satellite islands (deferred while Pulau Utama is being finished). */
  includeSatellites?: boolean;
  /** Distance from origin to each satellite island. */
  satelliteDistance?: number;
}

export function createOrbitCakraWorld(
  options: OrbitCakraWorldOptions = {},
): OrbitCakraWorld {
  const includeCore = options.includeCore ?? true;
  const includeBridges = options.includeBridges ?? true;
  const includeSatellites = options.includeSatellites ?? true;
  const SATELLITE_DISTANCE = options.satelliteDistance ?? DEFAULT_SATELLITE_DISTANCE;
  const group = new THREE.Group();
  group.name = 'OrbitCakraWorld';

  const pickables: THREE.Object3D[] = [];
  const floatingBodies: FloatingBody[] = [];
  const bridgeOrbs: BridgeOrb[] = [];
  const lanternMaterials: THREE.MeshToonMaterial[] = [];
  const bridgeGlowMaterials: THREE.MeshBasicMaterial[] = [];
  const swayingTrees: Array<{ group: THREE.Group; phase: number }> = [];
  const rotatingRings: Array<{
    mesh: THREE.Object3D;
    axis: 'x' | 'y' | 'z';
    speed: number;
  }> = [];
  const disposables: Array<{ dispose: () => void }> = [];

  // Shared anime cel-shaded palette materials
  const grassMat = createAnimeToonMaterial({ color: '#69bd6c', steps: 4 });
  const grassLightMat = createAnimeToonMaterial({ color: '#8ad47b', steps: 4 });
  const rockMat = createAnimeToonMaterial({ color: '#7a7288', steps: 3 });
  const rockDarkMat = createAnimeToonMaterial({ color: '#5d566c', steps: 3 });
  const stoneCreamMat = createAnimeToonMaterial({ color: '#ede4d2', steps: 4 });
  const stoneWarmMat = createAnimeToonMaterial({ color: '#d7cab4', steps: 4 });
  const goldMat = createAnimeToonMaterial({
    color: '#f2c15a',
    emissive: '#8f5d10',
    emissiveIntensity: 0.28,
    steps: 4,
  });
  const woodMat = createAnimeToonMaterial({ color: '#8a5d43', steps: 4 });
  const woodLightMat = createAnimeToonMaterial({ color: '#b5845d', steps: 4 });
  const roofSlateMat = createAnimeToonMaterial({ color: '#425882', steps: 4 });
  const ceramicMat = createAnimeToonMaterial({ color: '#f7efe3', steps: 3 });
  const glassMat = createAnimeToonMaterial({
    color: '#b8e3ff',
    emissive: '#ffd58a',
    emissiveIntensity: 0.12,
    transparent: true,
    opacity: 0.62,
    steps: 3,
  });
  const waterMat = createAnimeToonMaterial({
    color: '#6ec9e0',
    emissive: '#235e78',
    emissiveIntensity: 0.22,
    transparent: true,
    opacity: 0.9,
    steps: 3,
  });
  const mirrorGlassMat = createAnimeToonMaterial({
    color: '#dceeff',
    emissive: '#87bfff',
    emissiveIntensity: 0.35,
    steps: 3,
  });
  const leafDarkMat = createAnimeToonMaterial({ color: '#479e61', steps: 3 });
  const leafMidMat = createAnimeToonMaterial({ color: '#64bc6f', steps: 3 });
  const leafBrightMat = createAnimeToonMaterial({ color: '#91d67c', steps: 3 });
  const sakuraDarkMat = createAnimeToonMaterial({ color: '#e58cab', steps: 3 });
  const sakuraLightMat = createAnimeToonMaterial({ color: '#ffc2d6', steps: 3 });
  const coreCrystalMat = createAnimeToonMaterial({
    color: '#88f3ff',
    emissive: '#42cfff',
    emissiveIntensity: 0.65,
    steps: 3,
  });
  const riftCrystalMat = createAnimeToonMaterial({
    color: '#c9a6ff',
    emissive: '#7d52ff',
    emissiveIntensity: 0.62,
    steps: 3,
  });
  const windowGlowMat = createAnimeToonMaterial({
    color: '#ffe8b0',
    emissive: '#ffbf5e',
    emissiveIntensity: 0.15,
    steps: 3,
  });
  lanternMaterials.push(windowGlowMat, glassMat);

  disposables.push(
    grassMat,
    grassLightMat,
    rockMat,
    rockDarkMat,
    stoneCreamMat,
    stoneWarmMat,
    goldMat,
    woodMat,
    woodLightMat,
    roofSlateMat,
    ceramicMat,
    glassMat,
    waterMat,
    mirrorGlassMat,
    leafDarkMat,
    leafMidMat,
    leafBrightMat,
    sakuraDarkMat,
    sakuraLightMat,
    coreCrystalMat,
    riftCrystalMat,
    windowGlowMat,
  );

  // Two distinct swirling portal vortex shaders (Internal Cyan-Indigo & External Amber-Gold)
  const portalInternalUniforms = {
    uTime: { value: 0 },
    uInnerColor: { value: new THREE.Color('#96f7ff') },
    uOuterColor: { value: new THREE.Color('#4f46e5') },
  };
  const portalInternalMat = new THREE.ShaderMaterial({
    uniforms: portalInternalUniforms,
    vertexShader: PORTAL_VERTEX_SHADER,
    fragmentShader: PORTAL_FRAGMENT_SHADER,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const portalExternalUniforms = {
    uTime: { value: 0 },
    uInnerColor: { value: new THREE.Color('#fff0a6') },
    uOuterColor: { value: new THREE.Color('#d97706') },
  };
  const portalExternalMat = new THREE.ShaderMaterial({
    uniforms: portalExternalUniforms,
    vertexShader: PORTAL_VERTEX_SHADER,
    fragmentShader: PORTAL_FRAGMENT_SHADER,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposables.push(portalInternalMat, portalExternalMat);

  const registerPickAction = (root: THREE.Object3D, action: PickAction): void => {
    root.traverse((node) => {
      if (node instanceof THREE.Mesh && !node.userData.isAnimeOutline) {
        if (!node.userData.pickAction) {
          node.userData.pickAction = action;
          pickables.push(node);
        }
      }
    });
  };

  const setDirectPickAction = (mesh: THREE.Mesh, action: PickAction): void => {
    mesh.userData.pickAction = action;
    pickables.push(mesh);
  };

  // Helper: sculpted floating rock island base with lush cel-shaded grass crown
  const createFloatingIslandBase = (
    radius: number,
    depth: number,
    seed: number,
  ): THREE.Group => {
    const island = new THREE.Group();

    const rockGeo = new THREE.CylinderGeometry(radius * 0.94, radius * 0.16, depth, 11, 3);
    const pos = rockGeo.attributes.position!;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      if (y < depth * 0.42) {
        const angle = Math.atan2(z, x);
        const wave =
          1 +
          Math.sin(angle * 3 + seed) * 0.12 +
          Math.cos(angle * 5 - y * 0.5) * 0.08;
        pos.setX(i, x * wave);
        pos.setZ(i, z * wave);
      }
    }
    rockGeo.computeVertexNormals();
    const rockMesh = new THREE.Mesh(rockGeo, rockMat);
    rockMesh.position.y = -depth * 0.5 - 0.15;
    rockMesh.castShadow = true;
    rockMesh.receiveShadow = true;
    addAnimeOutline(rockMesh, 1.028);
    island.add(rockMesh);
    disposables.push(rockGeo);

    const spireGeo = new THREE.ConeGeometry(radius * 0.24, depth * 0.48, 6);
    spireGeo.rotateX(Math.PI);
    const spire = new THREE.Mesh(spireGeo, rockDarkMat);
    spire.position.y = -depth - depth * 0.18;
    island.add(spire);
    disposables.push(spireGeo);

    const grassGeo = new THREE.CylinderGeometry(radius, radius * 0.95, 0.72, 24);
    const grassMesh = new THREE.Mesh(grassGeo, grassMat);
    grassMesh.position.y = 0;
    grassMesh.receiveShadow = true;
    grassMesh.castShadow = true;
    addAnimeOutline(grassMesh, 1.02);
    island.add(grassMesh);
    disposables.push(grassGeo);

    const innerGrassGeo = new THREE.CylinderGeometry(
      radius * 0.86,
      radius * 0.88,
      0.08,
      24,
    );
    const innerGrass = new THREE.Mesh(innerGrassGeo, grassLightMat);
    innerGrass.position.y = 0.37;
    innerGrass.receiveShadow = true;
    island.add(innerGrass);
    disposables.push(innerGrassGeo);

    const trimGeo = new THREE.TorusGeometry(radius * 0.96, 0.18, 8, 32);
    trimGeo.rotateX(Math.PI / 2);
    const trim = new THREE.Mesh(trimGeo, stoneWarmMat);
    trim.position.y = 0.24;
    trim.receiveShadow = true;
    island.add(trim);
    disposables.push(trimGeo);

    const pebbleGeo = new THREE.DodecahedronGeometry(0.45, 0);
    disposables.push(pebbleGeo);
    for (let k = 0; k < 3; k++) {
      const a = seed + (k * Math.PI * 2) / 3;
      const pebble = new THREE.Mesh(pebbleGeo, rockDarkMat);
      const px = Math.cos(a) * (radius * 0.85 + 0.9);
      const pz = Math.sin(a) * (radius * 0.85 + 0.9);
      const py = -depth * (0.45 + k * 0.16);
      pebble.position.set(px, py, pz);
      pebble.scale.setScalar(0.65 + k * 0.28);
      pebble.rotation.set(k, a, k * 0.7);
      island.add(pebble);
      floatingBodies.push({
        object: pebble,
        baseY: py,
        amplitude: 0.22 + k * 0.07,
        speed: 0.9 + k * 0.25,
        phase: a,
      });
    }

    return island;
  };

  // Helper: stylized multi-puff Studio Ghibli anime tree
  const createAnimeTree = (scale = 1, sakura = false, phase = 0): THREE.Group => {
    const tree = new THREE.Group();

    const trunkGeo = new THREE.CylinderGeometry(
      0.14 * scale,
      0.26 * scale,
      1.85 * scale,
      7,
    );
    const trunk = new THREE.Mesh(trunkGeo, woodMat);
    trunk.position.y = 0.92 * scale;
    trunk.rotation.z = 0.05;
    trunk.castShadow = true;
    addAnimeOutline(trunk, 1.07);
    tree.add(trunk);
    disposables.push(trunkGeo);

    const canopyGroup = new THREE.Group();
    canopyGroup.position.y = 1.95 * scale;
    const puffGeo = new THREE.IcosahedronGeometry(0.85 * scale, 1);
    disposables.push(puffGeo);

    const mats = sakura
      ? [sakuraDarkMat, sakuraLightMat, sakuraLightMat]
      : [leafDarkMat, leafMidMat, leafBrightMat];

    const puffOffsets: Array<[number, number, number, number, number]> = [
      [0, 0.42, 0, 1.08, 1],
      [-0.62, 0.02, 0.32, 0.82, 0],
      [0.62, 0.06, -0.24, 0.86, 1],
      [0.12, 0.12, 0.56, 0.76, 2],
      [-0.25, 0.78, -0.18, 0.68, 2],
    ];

    for (const [x, y, z, s, matIdx] of puffOffsets) {
      const puff = new THREE.Mesh(puffGeo, mats[matIdx]!);
      puff.position.set(x * scale, y * scale, z * scale);
      puff.scale.set(s * 1.08, s * 0.85, s);
      puff.castShadow = true;
      puff.receiveShadow = true;
      addAnimeOutline(puff, 1.045);
      canopyGroup.add(puff);
    }

    tree.add(canopyGroup);
    swayingTrees.push({ group: canopyGroup, phase });
    return tree;
  };

  // Helper: warm glowing anime stone lantern
  const createLantern = (height = 1.65): THREE.Group => {
    const lantern = new THREE.Group();

    const baseGeo = new THREE.CylinderGeometry(0.24, 0.34, 0.28, 6);
    const base = new THREE.Mesh(baseGeo, stoneWarmMat);
    base.position.y = 0.14;
    lantern.add(base);

    const postGeo = new THREE.CylinderGeometry(0.11, 0.13, height * 0.62, 6);
    const post = new THREE.Mesh(postGeo, stoneCreamMat);
    post.position.y = 0.28 + height * 0.31;
    post.castShadow = true;
    lantern.add(post);

    const coreMat = createAnimeToonMaterial({
      color: '#fff4d2',
      emissive: '#ffb84d',
      emissiveIntensity: 0.25,
      steps: 3,
    });
    lanternMaterials.push(coreMat);

    const coreGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.34, 6);
    const core = new THREE.Mesh(coreGeo, coreMat);
    core.position.y = 0.28 + height * 0.62 + 0.17;
    lantern.add(core);

    const capGeo = new THREE.ConeGeometry(0.42, 0.34, 6);
    const cap = new THREE.Mesh(capGeo, roofSlateMat);
    cap.position.y = 0.28 + height * 0.62 + 0.45;
    cap.castShadow = true;
    lantern.add(cap);

    disposables.push(baseGeo, postGeo, coreGeo, capGeo, coreMat);
    return lantern;
  };

  // =========================================================================
  // 1. PULAU TENGAH — INTI CAKRA (Center Hub Island, r = 9.4)
  // =========================================================================
  const coreIsland = new THREE.Group();
  coreIsland.name = 'PulauTengahIntiCakra';
  coreIsland.add(createFloatingIslandBase(9.4, 10.5, 1.1));

  const plazaGeo = new THREE.CylinderGeometry(7.2, 7.45, 0.22, 36);
  const plaza = new THREE.Mesh(plazaGeo, stoneCreamMat);
  plaza.position.y = 0.46;
  plaza.receiveShadow = true;
  coreIsland.add(plaza);
  disposables.push(plazaGeo);

  const outerGoldRingGeo = new THREE.TorusGeometry(6.4, 0.12, 8, 48);
  outerGoldRingGeo.rotateX(Math.PI / 2);
  const outerGoldRing = new THREE.Mesh(outerGoldRingGeo, goldMat);
  outerGoldRing.position.y = 0.59;
  coreIsland.add(outerGoldRing);

  const innerGoldRingGeo = new THREE.TorusGeometry(3.8, 0.1, 8, 40);
  innerGoldRingGeo.rotateX(Math.PI / 2);
  const innerGoldRing = new THREE.Mesh(innerGoldRingGeo, goldMat);
  innerGoldRing.position.y = 0.6;
  coreIsland.add(innerGoldRing);
  disposables.push(outerGoldRingGeo, innerGoldRingGeo);

  const rayGeo = new THREE.BoxGeometry(1.75, 0.14, 5.2);
  disposables.push(rayGeo);
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const ray = new THREE.Mesh(rayGeo, stoneWarmMat);
    ray.position.set(Math.sin(angle) * 6.4, 0.53, Math.cos(angle) * 6.4);
    ray.rotation.y = angle;
    ray.receiveShadow = true;
    coreIsland.add(ray);
  }

  const daisGeo = new THREE.CylinderGeometry(2.8, 3.25, 0.5, 24);
  const dais = new THREE.Mesh(daisGeo, stoneCreamMat);
  dais.position.y = 0.82;
  dais.receiveShadow = true;
  dais.castShadow = true;
  addAnimeOutline(dais, 1.02);
  coreIsland.add(dais);

  const basinGeo = new THREE.CylinderGeometry(2.1, 2.1, 0.12, 24);
  const basin = new THREE.Mesh(basinGeo, waterMat);
  basin.position.y = 1.06;
  coreIsland.add(basin);

  const ringOuterGeo = new THREE.TorusGeometry(2.35, 0.12, 12, 42);
  const ringOuter = new THREE.Mesh(ringOuterGeo, goldMat);
  ringOuter.position.y = 3.7;
  ringOuter.castShadow = true;
  addAnimeOutline(ringOuter, 1.04);
  coreIsland.add(ringOuter);
  rotatingRings.push({ mesh: ringOuter, axis: 'y', speed: 0.34 });

  const ringInnerGeo = new THREE.TorusGeometry(1.55, 0.09, 10, 36);
  const ringInner = new THREE.Mesh(ringInnerGeo, goldMat);
  ringInner.position.y = 3.7;
  ringInner.rotation.x = Math.PI * 0.28;
  coreIsland.add(ringInner);
  rotatingRings.push({ mesh: ringInner, axis: 'z', speed: -0.52 });

  const coreCrystalGeo = new THREE.OctahedronGeometry(0.74, 0);
  const coreCrystal = new THREE.Mesh(coreCrystalGeo, coreCrystalMat);
  coreCrystal.position.y = 3.7;
  coreCrystal.scale.set(0.85, 1.4, 0.85);
  addAnimeOutline(coreCrystal, 1.07);
  setDirectPickAction(coreCrystal, { kind: 'open-map' });
  coreIsland.add(coreCrystal);
  floatingBodies.push({
    object: coreCrystal,
    baseY: 3.7,
    amplitude: 0.24,
    speed: 1.45,
    phase: 0,
  });
  rotatingRings.push({ mesh: coreCrystal, axis: 'y', speed: 0.72 });

  const pillarGeo = new THREE.CylinderGeometry(0.28, 0.38, 2.5, 6);
  const pillarCapGeo = new THREE.OctahedronGeometry(0.32, 0);
  disposables.push(
    daisGeo,
    basinGeo,
    ringOuterGeo,
    ringInnerGeo,
    coreCrystalGeo,
    pillarGeo,
    pillarCapGeo,
  );

  for (let i = 0; i < 4; i++) {
    const diagAngle = Math.PI / 4 + (i * Math.PI) / 2;
    const px = Math.cos(diagAngle) * 4.9;
    const pz = Math.sin(diagAngle) * 4.9;
    const pillar = new THREE.Mesh(pillarGeo, stoneWarmMat);
    pillar.position.set(px, 1.75, pz);
    pillar.castShadow = true;
    addAnimeOutline(pillar, 1.05);
    coreIsland.add(pillar);

    const gem = new THREE.Mesh(pillarCapGeo, goldMat);
    gem.position.set(px, 3.25, pz);
    coreIsland.add(gem);

    const lantern = createLantern(1.45);
    lantern.position.set(Math.cos(diagAngle) * 7.6, 0.36, Math.sin(diagAngle) * 7.6);
    coreIsland.add(lantern);
  }

  const coreTreePositions: Array<[number, number, number]> = [
    [5.8, 0.36, -4.6],
    [-6.1, 0.36, 4.7],
    [4.9, 0.36, 6.2],
  ];
  coreTreePositions.forEach(([x, y, z], idx) => {
    const tree = createAnimeTree(1.02 + idx * 0.08, false, idx * 1.4);
    tree.position.set(x, y, z);
    coreIsland.add(tree);
  });

  registerPickAction(coreIsland, { kind: 'island', islandId: 'inti-cakra' });
  if (includeCore) {
    group.add(coreIsland);
  } else {
    // Core is replaced by Pulau Utama Estate: drop its meshes from picking
    const dropped = new Set<THREE.Object3D>();
    coreIsland.traverse((node) => dropped.add(node));
    for (let i = pickables.length - 1; i >= 0; i--) {
      if (dropped.has(pickables[i]!)) pickables.splice(i, 1);
    }
  }

  const addSatelliteGroup = (sat: THREE.Group): void => {
    if (includeSatellites) {
      group.add(sat);
    } else {
      const dropped = new Set<THREE.Object3D>();
      sat.traverse((node) => dropped.add(node));
      for (let i = pickables.length - 1; i >= 0; i--) {
        if (dropped.has(pickables[i]!)) pickables.splice(i, 1);
      }
    }
  };

  // =========================================================================
  // 2. FOUR LIGHT BRIDGES (Jembatan Cahaya connecting Core -> 4 Satellites)
  // =========================================================================
  const createLightBridge = (
    angleRad: number,
    endY: number,
    index: number,
  ): void => {
    if (!includeBridges) return;
    const startRadius = 9.0;
    const endRadius = SATELLITE_DISTANCE - 5.5;
    const start = new THREE.Vector3(
      Math.sin(angleRad) * startRadius,
      0.52,
      -Math.cos(angleRad) * startRadius,
    );
    const end = new THREE.Vector3(
      Math.sin(angleRad) * endRadius,
      endY + 0.5,
      -Math.cos(angleRad) * endRadius,
    );
    const mid = start.clone().lerp(end, 0.5);
    mid.y += 1.65;

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);

    const ribbonGeo = new THREE.TubeGeometry(curve, 24, 0.32, 8, false);
    ribbonGeo.scale(1, 0.25, 1);
    const ribbonMat = new THREE.MeshBasicMaterial({
      color: '#ffe599',
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    bridgeGlowMaterials.push(ribbonMat);
    const ribbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbon.position.y = 0.26;
    group.add(ribbon);
    disposables.push(ribbonGeo, ribbonMat);

    const perp = new THREE.Vector3(
      Math.cos(angleRad),
      0,
      Math.sin(angleRad),
    ).multiplyScalar(1.05);
    for (const side of [-1, 1]) {
      const sCurve = new THREE.QuadraticBezierCurve3(
        start.clone().addScaledVector(perp, side).add(new THREE.Vector3(0, 0.45, 0)),
        mid.clone().addScaledVector(perp, side).add(new THREE.Vector3(0, 0.8, 0)),
        end.clone().addScaledVector(perp, side).add(new THREE.Vector3(0, 0.45, 0)),
      );
      const railGeo = new THREE.TubeGeometry(sCurve, 20, 0.055, 6, false);
      const railMat = new THREE.MeshBasicMaterial({
        color: '#fff1bc',
        transparent: true,
        opacity: 0.62,
      });
      bridgeGlowMaterials.push(railMat);
      group.add(new THREE.Mesh(railGeo, railMat));
      disposables.push(railGeo, railMat);
    }

    const plankGeo = new THREE.BoxGeometry(1.9, 0.18, 0.88);
    disposables.push(plankGeo);
    for (let step = 1; step <= 9; step++) {
      const u = step / 10;
      const pt = curve.getPoint(u);
      const plank = new THREE.Mesh(
        plankGeo,
        step % 2 === 0 ? stoneCreamMat : stoneWarmMat,
      );
      plank.position.copy(pt);
      plank.rotation.y = -angleRad;
      plank.castShadow = true;
      plank.receiveShadow = true;
      group.add(plank);
    }

    const orbGeo = new THREE.SphereGeometry(0.16, 10, 10);
    const orbMat = new THREE.MeshBasicMaterial({
      color: '#fff7d6',
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    disposables.push(orbGeo, orbMat);
    for (let o = 0; o < 2; o++) {
      const orb = new THREE.Mesh(orbGeo, orbMat);
      group.add(orb);
      bridgeOrbs.push({
        mesh: orb,
        start,
        end,
        arcHeight: 2.0,
        speed: 0.16 + index * 0.015,
        offset: o * 0.5 + index * 0.17,
      });
    }
  };

  // =========================================================================
  // 3. SATELIT 1 — PULAU BELAJAR (North: 0, 1.0, -27.5) — Rich Study Pavilion
  // =========================================================================
  const studyIsland = new THREE.Group();
  studyIsland.position.set(0, 1.0, -SATELLITE_DISTANCE);
  studyIsland.add(createFloatingIslandBase(6.2, 7.8, 2.2));

  const deckGeo = new THREE.CylinderGeometry(4.45, 4.65, 0.34, 8);
  const deck = new THREE.Mesh(deckGeo, woodMat);
  deck.position.y = 0.52;
  deck.receiveShadow = true;
  deck.castShadow = true;
  studyIsland.add(deck);

  // Subtle carved terrace railing posts along north & east horizon rim
  const railPostGeo = new THREE.BoxGeometry(0.14, 0.72, 0.14);
  disposables.push(railPostGeo);
  for (let i = -2; i <= 2; i++) {
    const post = new THREE.Mesh(railPostGeo, woodLightMat);
    post.position.set(i * 1.15, 0.98, -3.7);
    studyIsland.add(post);
  }
  const topRailGeo = new THREE.BoxGeometry(4.8, 0.1, 0.14);
  const topRail = new THREE.Mesh(topRailGeo, woodLightMat);
  topRail.position.set(0, 1.32, -3.7);
  studyIsland.add(topRail);
  disposables.push(topRailGeo);

  // Translucent timber-glass walls revealing interior study desk + bookshelf
  const studyGlassGeo = new THREE.BoxGeometry(3.8, 2.4, 3.3);
  const studyGlass = new THREE.Mesh(studyGlassGeo, glassMat);
  studyGlass.position.set(0, 1.88, -0.2);
  studyIsland.add(studyGlass);

  // Interior Focus Desk, Open Book & Glowing Study Lamp
  const deskGeo = new THREE.BoxGeometry(1.75, 0.12, 0.9);
  const deskTop = new THREE.Mesh(deskGeo, woodLightMat);
  deskTop.position.set(-0.35, 1.38, 0.2);
  studyIsland.add(deskTop);

  const notebookGeo = new THREE.BoxGeometry(0.55, 0.06, 0.38);
  const notebook = new THREE.Mesh(notebookGeo, ceramicMat);
  notebook.position.set(-0.45, 1.47, 0.22);
  notebook.rotation.y = 0.15;
  studyIsland.add(notebook);

  const lampGlowGeo = new THREE.SphereGeometry(0.24, 10, 10);
  const lampGlow = new THREE.Mesh(lampGlowGeo, windowGlowMat);
  lampGlow.position.set(0.28, 1.72, 0.08);
  studyIsland.add(lampGlow);

  // Cedar Bookshelf with colorful cel-shaded book spines
  const shelfGeo = new THREE.BoxGeometry(0.45, 1.85, 1.85);
  const shelf = new THREE.Mesh(shelfGeo, woodMat);
  shelf.position.set(1.38, 1.62, -0.3);
  studyIsland.add(shelf);

  const bookColors = ['#e07a5f', '#4f8fd6', '#e9c46a', '#6ab57d', '#9b7ed9'];
  const bookGeo = new THREE.BoxGeometry(0.24, 0.32, 0.22);
  disposables.push(deckGeo, studyGlassGeo, deskGeo, notebookGeo, lampGlowGeo, shelfGeo, bookGeo);
  bookColors.forEach((hex, idx) => {
    const bMat = createAnimeToonMaterial({ color: hex, steps: 3 });
    disposables.push(bMat);
    for (let row = 0; row < 2; row++) {
      const book = new THREE.Mesh(bookGeo, bMat);
      book.position.set(1.22, 1.18 + row * 0.62, -0.88 + idx * 0.29);
      studyIsland.add(book);
    }
  });

  // Corner timber columns
  const colGeo = new THREE.BoxGeometry(0.24, 2.55, 0.24);
  for (const cx of [-1.92, 1.92]) {
    for (const cz of [-1.88, 1.48]) {
      const col = new THREE.Mesh(colGeo, woodMat);
      col.position.set(cx, 1.95, cz);
      col.castShadow = true;
      studyIsland.add(col);
    }
  }

  // Tiered Nusantara-East hipped pavilion roof + golden finial
  const lowerRoofGeo = new THREE.ConeGeometry(3.9, 1.38, 4);
  lowerRoofGeo.rotateY(Math.PI / 4);
  const lowerRoof = new THREE.Mesh(lowerRoofGeo, roofSlateMat);
  lowerRoof.position.set(0, 3.68, -0.2);
  lowerRoof.castShadow = true;
  addAnimeOutline(lowerRoof, 1.035);
  studyIsland.add(lowerRoof);

  const upperRoofGeo = new THREE.ConeGeometry(2.1, 1.02, 4);
  upperRoofGeo.rotateY(Math.PI / 4);
  const upperRoof = new THREE.Mesh(upperRoofGeo, roofSlateMat);
  upperRoof.position.set(0, 4.48, -0.2);
  upperRoof.castShadow = true;
  studyIsland.add(upperRoof);

  const finialGeo = new THREE.OctahedronGeometry(0.28, 0);
  const finial = new THREE.Mesh(finialGeo, goldMat);
  finial.position.set(0, 5.15, -0.2);
  studyIsland.add(finial);

  const studyTreeL = createAnimeTree(0.95, false, 1.1);
  studyTreeL.position.set(-4.0, 0.36, -1.6);
  studyIsland.add(studyTreeL);
  const studyTreeR = createAnimeTree(0.84, false, 2.4);
  studyTreeR.position.set(4.1, 0.36, -1.2);
  studyIsland.add(studyTreeR);
  const studyLanternL = createLantern(1.4);
  studyLanternL.position.set(-2.3, 0.36, 3.5);
  studyIsland.add(studyLanternL);
  const studyLanternR = createLantern(1.4);
  studyLanternR.position.set(2.3, 0.36, 3.5);
  studyIsland.add(studyLanternR);

  disposables.push(colGeo, lowerRoofGeo, upperRoofGeo, finialGeo);
  registerPickAction(studyIsland, { kind: 'island', islandId: 'pulau-belajar' });
  floatingBodies.push({
    object: studyIsland,
    baseY: 1.0,
    amplitude: 0.28,
    speed: 0.65,
    phase: 0.4,
  });
  addSatelliteGroup(studyIsland);
  createLightBridge(0, 1.0, 0);

  // =========================================================================
  // 4. SATELIT 2 — PULAU SANTAI, JURNAL & CERMIN (East: +27.5, 0.7, 0)
  // =========================================================================
  const relaxIsland = new THREE.Group();
  relaxIsland.position.set(SATELLITE_DISTANCE, 0.7, 0);
  relaxIsland.add(createFloatingIslandBase(6.2, 7.8, 3.6));

  // Sky Mirror Pond with floating lotus lilies & stepping stones
  const pondGeo = new THREE.CylinderGeometry(2.35, 2.35, 0.12, 24);
  const pond = new THREE.Mesh(pondGeo, waterMat);
  pond.position.set(-0.7, 0.4, 0.95);
  relaxIsland.add(pond);

  const pondRimGeo = new THREE.TorusGeometry(2.4, 0.16, 8, 28);
  pondRimGeo.rotateX(Math.PI / 2);
  const pondRim = new THREE.Mesh(pondRimGeo, stoneWarmMat);
  pondRim.position.set(-0.7, 0.44, 0.95);
  relaxIsland.add(pondRim);

  const lilyGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.05, 12);
  const lotusGeo = new THREE.OctahedronGeometry(0.16, 0);
  disposables.push(pondGeo, pondRimGeo, lilyGeo, lotusGeo);
  for (const [lx, lz] of [
    [-1.4, 0.55],
    [-0.2, 1.55],
    [0.25, 0.35],
  ]) {
    const lily = new THREE.Mesh(lilyGeo, leafBrightMat);
    lily.position.set(lx!, 0.48, lz!);
    relaxIsland.add(lily);
    const lotus = new THREE.Mesh(lotusGeo, sakuraLightMat);
    lotus.position.set(lx!, 0.58, lz!);
    relaxIsland.add(lotus);
  }

  // Upright golden-framed Cermin Kustomisasi arch on carved base
  const mirrorBaseGeo = new THREE.BoxGeometry(1.7, 0.32, 0.65);
  const mirrorBase = new THREE.Mesh(mirrorBaseGeo, stoneCreamMat);
  mirrorBase.position.set(2.55, 0.52, -1.35);
  mirrorBase.rotation.y = -Math.PI * 0.34;
  relaxIsland.add(mirrorBase);

  const mirrorFrameGeo = new THREE.TorusGeometry(1.22, 0.14, 10, 28);
  const mirrorFrame = new THREE.Mesh(mirrorFrameGeo, goldMat);
  mirrorFrame.position.set(2.55, 1.98, -1.35);
  mirrorFrame.rotation.y = -Math.PI * 0.34;
  mirrorFrame.scale.set(0.75, 1.28, 1);
  mirrorFrame.castShadow = true;
  addAnimeOutline(mirrorFrame, 1.05);
  setDirectPickAction(mirrorFrame, { kind: 'open-mirror' });
  relaxIsland.add(mirrorFrame);

  const mirrorPaneGeo = new THREE.CircleGeometry(1.12, 24);
  const mirrorPane = new THREE.Mesh(mirrorPaneGeo, mirrorGlassMat);
  mirrorPane.position.copy(mirrorFrame.position);
  mirrorPane.rotation.copy(mirrorFrame.rotation);
  mirrorPane.scale.set(0.75, 1.28, 1);
  setDirectPickAction(mirrorPane, { kind: 'open-mirror' });
  relaxIsland.add(mirrorPane);

  // Cozy Wooden Tea Table with Teapot + 2 Teacups + Bench
  const benchGeo = new THREE.BoxGeometry(1.9, 0.22, 0.62);
  const bench = new THREE.Mesh(benchGeo, woodMat);
  bench.position.set(-0.2, 0.72, -2.9);
  bench.castShadow = true;
  relaxIsland.add(bench);

  const teaTableGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.12, 16);
  const teaTable = new THREE.Mesh(teaTableGeo, woodLightMat);
  teaTable.position.set(-0.2, 0.82, -1.9);
  relaxIsland.add(teaTable);

  const teapotGeo = new THREE.SphereGeometry(0.18, 10, 10);
  const teapot = new THREE.Mesh(teapotGeo, ceramicMat);
  teapot.position.set(-0.25, 0.98, -1.9);
  relaxIsland.add(teapot);

  const cupGeo = new THREE.CylinderGeometry(0.07, 0.055, 0.11, 8);
  for (const cx of [-0.52, 0.08]) {
    const cup = new THREE.Mesh(cupGeo, ceramicMat);
    cup.position.set(cx, 0.94, -1.82);
    relaxIsland.add(cup);
  }

  // Habit & Journal Pinboard Stand with colorful sticky cards
  const boardGeo = new THREE.BoxGeometry(1.35, 1.05, 0.12);
  const board = new THREE.Mesh(boardGeo, woodLightMat);
  board.position.set(2.3, 1.45, 1.8);
  board.rotation.y = -Math.PI * 0.72;
  board.castShadow = true;
  relaxIsland.add(board);

  const cardGeo = new THREE.BoxGeometry(0.28, 0.24, 0.04);
  const notePalette = ['#ffe082', '#a5d6a7', '#ffab91', '#90caf9'];
  notePalette.forEach((hex, idx) => {
    const nMat = createAnimeToonMaterial({ color: hex, steps: 3 });
    disposables.push(nMat);
    const note = new THREE.Mesh(cardGeo, nMat);
    note.position.set(
      (idx % 2 === 0 ? -0.32 : 0.32),
      idx < 2 ? 0.2 : -0.2,
      0.08,
    );
    board.add(note);
  });

  const sakuraA = createAnimeTree(1.08, true, 3.2);
  sakuraA.position.set(-3.1, 0.36, -2.4);
  relaxIsland.add(sakuraA);
  const sakuraB = createAnimeTree(0.86, true, 4.7);
  sakuraB.position.set(3.2, 0.36, 2.5);
  relaxIsland.add(sakuraB);
  const relaxLantern = createLantern(1.45);
  relaxLantern.position.set(-3.3, 0.36, 2.3);
  relaxIsland.add(relaxLantern);

  disposables.push(
    mirrorBaseGeo,
    mirrorFrameGeo,
    mirrorPaneGeo,
    benchGeo,
    teaTableGeo,
    teapotGeo,
    cupGeo,
    boardGeo,
    cardGeo,
  );
  registerPickAction(relaxIsland, { kind: 'island', islandId: 'pulau-santai-jurnal' });
  floatingBodies.push({
    object: relaxIsland,
    baseY: 0.7,
    amplitude: 0.26,
    speed: 0.62,
    phase: 1.9,
  });
  addSatelliteGroup(relaxIsland);
  createLightBridge(Math.PI / 2, 0.7, 1);

  // =========================================================================
  // 5. SATELIT 3 — PULAU GALERI KARYA (South: 0, 0.9, +27.5)
  // =========================================================================
  const galleryIsland = new THREE.Group();
  galleryIsland.position.set(0, 0.9, SATELLITE_DISTANCE);
  galleryIsland.add(createFloatingIslandBase(6.2, 7.8, 5.1));

  const courtGeo = new THREE.CylinderGeometry(4.75, 4.95, 0.24, 28);
  const court = new THREE.Mesh(courtGeo, stoneCreamMat);
  court.position.y = 0.48;
  court.receiveShadow = true;
  galleryIsland.add(court);

  // Entrance stone archway welcoming from the South Light Bridge
  const archPostGeo = new THREE.BoxGeometry(0.36, 2.65, 0.36);
  for (const ax of [-1.45, 1.45]) {
    const post = new THREE.Mesh(archPostGeo, stoneWarmMat);
    post.position.set(ax, 1.85, -3.9);
    post.castShadow = true;
    addAnimeOutline(post, 1.05);
    galleryIsland.add(post);
  }
  const archBeamGeo = new THREE.BoxGeometry(3.75, 0.34, 0.46);
  const archBeam = new THREE.Mesh(archBeamGeo, stoneCreamMat);
  archBeam.position.set(0, 3.25, -3.9);
  archBeam.castShadow = true;
  galleryIsland.add(archBeam);
  const archTrimGeo = new THREE.BoxGeometry(3.2, 0.12, 0.52);
  const archTrim = new THREE.Mesh(archTrimGeo, goldMat);
  archTrim.position.set(0, 3.45, -3.9);
  galleryIsland.add(archTrim);

  // 3 Exhibition Frames with procedural miniature 2D anime artworks
  const pedestalGeo = new THREE.BoxGeometry(1.2, 0.75, 0.72);
  const frameOuterGeo = new THREE.BoxGeometry(1.85, 2.25, 0.16);
  const artworkVariants: Array<'clouds' | 'lanterns' | 'cosmos'> = [
    'clouds',
    'lanterns',
    'cosmos',
  ];
  disposables.push(
    courtGeo,
    archPostGeo,
    archBeamGeo,
    archTrimGeo,
    pedestalGeo,
    frameOuterGeo,
  );

  const frameAngles = [-0.66, 0, 0.66];
  frameAngles.forEach((a, idx) => {
    const holder = new THREE.Group();
    const dist = 3.0;
    holder.position.set(Math.sin(a) * dist, 0.6, Math.cos(a) * dist);
    holder.rotation.y = a + Math.PI;

    const ped = new THREE.Mesh(pedestalGeo, stoneWarmMat);
    ped.position.y = 0.38;
    ped.castShadow = true;
    holder.add(ped);

    const frame = new THREE.Mesh(frameOuterGeo, goldMat);
    frame.position.y = 1.95;
    frame.castShadow = true;
    addAnimeOutline(frame, 1.04);
    holder.add(frame);

    const artTex = createGalleryArtworkTexture(artworkVariants[idx]!);
    const artMat = new THREE.MeshBasicMaterial({ map: artTex });
    const artGeo = new THREE.PlaneGeometry(1.52, 1.9);
    const art = new THREE.Mesh(artGeo, artMat);
    art.position.set(0, 1.95, 0.09);
    holder.add(art);
    disposables.push(artTex, artMat, artGeo);

    galleryIsland.add(holder);
  });

  // Central golden showcase plinth + orbiting sculpture
  const centerPlinthGeo = new THREE.CylinderGeometry(0.68, 0.88, 1.05, 8);
  const centerPlinth = new THREE.Mesh(centerPlinthGeo, stoneWarmMat);
  centerPlinth.position.set(0, 1.1, 0);
  centerPlinth.castShadow = true;
  galleryIsland.add(centerPlinth);

  const galleryOrbGeo = new THREE.IcosahedronGeometry(0.44, 0);
  const galleryOrb = new THREE.Mesh(galleryOrbGeo, goldMat);
  galleryOrb.position.set(0, 2.08, 0);
  galleryIsland.add(galleryOrb);
  floatingBodies.push({
    object: galleryOrb,
    baseY: 2.08,
    amplitude: 0.18,
    speed: 1.3,
    phase: 2.3,
  });
  rotatingRings.push({ mesh: galleryOrb, axis: 'y', speed: 0.65 });

  const galLanternL = createLantern(1.45);
  galLanternL.position.set(-3.5, 0.48, -2.1);
  galleryIsland.add(galLanternL);
  const galLanternR = createLantern(1.45);
  galLanternR.position.set(3.5, 0.48, -2.1);
  galleryIsland.add(galLanternR);

  disposables.push(centerPlinthGeo, galleryOrbGeo);
  registerPickAction(galleryIsland, { kind: 'island', islandId: 'pulau-galeri-karya' });
  floatingBodies.push({
    object: galleryIsland,
    baseY: 0.9,
    amplitude: 0.28,
    speed: 0.68,
    phase: 3.4,
  });
  addSatelliteGroup(galleryIsland);
  createLightBridge(Math.PI, 0.9, 2);

  // =========================================================================
  // 6. SATELIT 4 — DERMAGA PORTAL (West: -27.5, 1.1, 0) — Hybrid Branch Hub
  // =========================================================================
  const portalIsland = new THREE.Group();
  portalIsland.position.set(-SATELLITE_DISTANCE, 1.1, 0);
  portalIsland.add(createFloatingIslandBase(6.4, 8.0, 6.8));

  const dockGeo = new THREE.BoxGeometry(6.8, 0.34, 4.8);
  const dock = new THREE.Mesh(dockGeo, stoneCreamMat);
  dock.position.set(-0.9, 0.52, 0);
  dock.receiveShadow = true;
  dock.castShadow = true;
  portalIsland.add(dock);

  // Primary Branch-World Gate (Lembah Lentera — clickable to warp!)
  const mainGateGroup = new THREE.Group();
  mainGateGroup.position.set(-2.55, 3.05, 0.35);
  mainGateGroup.rotation.y = Math.PI / 2;

  const gateArchGeo = new THREE.TorusGeometry(2.35, 0.34, 12, 36);
  const gateArch = new THREE.Mesh(gateArchGeo, stoneWarmMat);
  gateArch.castShadow = true;
  addAnimeOutline(gateArch, 1.04);
  mainGateGroup.add(gateArch);

  const gateGoldGeo = new THREE.TorusGeometry(2.35, 0.14, 8, 36);
  const gateGold = new THREE.Mesh(gateGoldGeo, goldMat);
  gateGold.position.z = 0.26;
  mainGateGroup.add(gateGold);

  const gateVortexGeo = new THREE.CircleGeometry(2.08, 36);
  const gateVortex = new THREE.Mesh(gateVortexGeo, portalInternalMat);
  setDirectPickAction(gateVortex, {
    kind: 'portal-branch',
    branchId: 'lembah-lentera',
  });
  mainGateGroup.add(gateVortex);
  portalIsland.add(mainGateGroup);

  // Secondary External Hybrid Gate (Solterra — warm amber vortex!)
  const sideGateGroup = new THREE.Group();
  sideGateGroup.position.set(-0.4, 2.25, -3.45);
  sideGateGroup.rotation.y = Math.PI * 0.18;

  const sideArchGeo = new THREE.TorusGeometry(1.45, 0.22, 10, 28);
  const sideArch = new THREE.Mesh(sideArchGeo, stoneWarmMat);
  sideArch.castShadow = true;
  addAnimeOutline(sideArch, 1.04);
  sideGateGroup.add(sideArch);

  const sideVortexGeo = new THREE.CircleGeometry(1.26, 28);
  const sideVortex = new THREE.Mesh(sideVortexGeo, portalExternalMat);
  setDirectPickAction(sideVortex, {
    kind: 'portal-branch',
    branchId: 'solterra',
  });
  sideGateGroup.add(sideVortex);
  portalIsland.add(sideGateGroup);

  // 3-Layer Astrolabe Map Pedestal (clicking opens Peta Hierarki 3 Lapis)
  const astroBaseGeo = new THREE.CylinderGeometry(0.42, 0.56, 1.15, 8);
  const astroBase = new THREE.Mesh(astroBaseGeo, stoneWarmMat);
  astroBase.position.set(1.5, 1.18, 2.65);
  portalIsland.add(astroBase);

  const astroRingGeo = new THREE.TorusGeometry(0.52, 0.05, 8, 24);
  const astroRing = new THREE.Mesh(astroRingGeo, goldMat);
  astroRing.position.set(1.5, 2.15, 2.65);
  setDirectPickAction(astroRing, { kind: 'open-map' });
  portalIsland.add(astroRing);
  rotatingRings.push({ mesh: astroRing, axis: 'y', speed: 0.9 });

  // Twin floating Dimensional Rift Crystals representing Layer 3 (Retakan Portal)
  const riftGeo = new THREE.OctahedronGeometry(0.55, 0);
  disposables.push(
    dockGeo,
    gateArchGeo,
    gateGoldGeo,
    gateVortexGeo,
    sideArchGeo,
    sideVortexGeo,
    astroBaseGeo,
    astroRingGeo,
    riftGeo,
  );

  for (const rz of [-2.4, 3.1]) {
    const riftCrystal = new THREE.Mesh(riftGeo, riftCrystalMat);
    riftCrystal.position.set(-0.9, 2.35, rz);
    riftCrystal.scale.set(0.75, 1.45, 0.75);
    addAnimeOutline(riftCrystal, 1.07);
    setDirectPickAction(riftCrystal, { kind: 'open-map' });
    portalIsland.add(riftCrystal);
    floatingBodies.push({
      object: riftCrystal,
      baseY: 2.35,
      amplitude: 0.24,
      speed: 1.35,
      phase: rz,
    });
    rotatingRings.push({
      mesh: riftCrystal,
      axis: 'y',
      speed: rz > 0 ? 0.85 : -0.85,
    });
  }

  for (const rz of [-1.9, 2.1]) {
    const dockLantern = createLantern(1.4);
    dockLantern.position.set(2.3, 0.52, rz);
    portalIsland.add(dockLantern);
  }

  registerPickAction(portalIsland, { kind: 'island', islandId: 'dermaga-portal' });
  floatingBodies.push({
    object: portalIsland,
    baseY: 1.1,
    amplitude: 0.27,
    speed: 0.64,
    phase: 4.8,
  });
  addSatelliteGroup(portalIsland);
  createLightBridge((Math.PI * 3) / 2, 1.1, 3);

  // =========================================================================
  // Camera Framing Presets (Overview + 5 Islands)
  // =========================================================================
  const cameraPresets: Record<'overview' | 'mirror' | OrbitIslandId, CameraPreset> = {
    overview: includeCore
      ? { position: [38, 25, 42], target: [0, 1.2, 0] }
      : { position: [30, 23, 46], target: [0, 2.4, -1] },
    mirror: {
      position: [26.2, 2.85, 3.7],
      target: [28.75, 2.1, -0.55],
    },
    'inti-cakra': includeCore
      ? { position: [13.5, 8.2, 14.5], target: [0, 2.4, 0] }
      : { position: [14.5, 11.2, 26.5], target: [-0.5, 3.8, -1.5] },
    'pulau-belajar': {
      position: [8.8, 7.2, -16.2],
      target: [0, 2.3, -SATELLITE_DISTANCE],
    },
    'pulau-santai-jurnal': {
      position: [16.5, 6.8, 10.2],
      target: [SATELLITE_DISTANCE, 1.7, 0],
    },
    'pulau-galeri-karya': {
      position: [8.8, 6.8, 16.4],
      target: [0, 2.0, SATELLITE_DISTANCE],
    },
    'dermaga-portal': {
      position: [-14.2, 7.2, 11.2],
      target: [-SATELLITE_DISTANCE - 1.0, 2.5, 0],
    },
  };

  return {
    group,
    pickables,
    cameraPresets,
    setOutlinesEnabled(enabled) {
      group.traverse((node) => {
        if (node.userData.isAnimeOutline) {
          node.visible = enabled;
        }
      });
    },
    update(atmosphere, elapsedSeconds, reduceMotion) {
      const motion = reduceMotion ? 0 : 1;

      portalInternalUniforms.uTime.value = elapsedSeconds * (reduceMotion ? 0.2 : 1.0);
      portalExternalUniforms.uTime.value = elapsedSeconds * (reduceMotion ? 0.2 : 0.85);

      for (const body of floatingBodies) {
        body.object.position.y =
          body.baseY +
          Math.sin(elapsedSeconds * body.speed + body.phase) *
            body.amplitude *
            motion;
      }

      for (const ring of rotatingRings) {
        ring.mesh.rotation[ring.axis] = elapsedSeconds * ring.speed * motion;
      }

      for (const tree of swayingTrees) {
        tree.group.rotation.z =
          Math.sin(elapsedSeconds * 1.15 + tree.phase) * 0.04 * motion;
        tree.group.rotation.x =
          Math.cos(elapsedSeconds * 0.85 + tree.phase) * 0.025 * motion;
      }

      for (const orb of bridgeOrbs) {
        const u =
          (((elapsedSeconds * orb.speed * motion + orb.offset) % 1) + 1) % 1;
        orb.mesh.position.lerpVectors(orb.start, orb.end, u);
        orb.mesh.position.y += Math.sin(u * Math.PI) * orb.arcHeight;
      }

      const lanternEmissive = 0.14 + atmosphere.lanternGlow * 1.25;
      for (const mat of lanternMaterials) {
        mat.emissiveIntensity = lanternEmissive;
      }

      const bridgeOpacity = 0.34 + atmosphere.bridgeGlow * 0.44;
      for (const mat of bridgeGlowMaterials) {
        mat.opacity = bridgeOpacity;
      }
    },
    dispose() {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}

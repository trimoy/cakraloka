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
    float alpha = smoothstep(1.0, 0.72, r) * (0.76 + 0.2 * swirl);
    gl_FragColor = vec4(col, alpha);
  }
`;

export interface OrbitCakraWorld {
  group: THREE.Group;
  pickables: THREE.Object3D[];
  cameraPresets: Record<'overview' | OrbitIslandId, CameraPreset>;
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

const SATELLITE_DISTANCE = 27.5;

export function createOrbitCakraWorld(): OrbitCakraWorld {
  const group = new THREE.Group();
  group.name = 'OrbitCakraWorld';

  const pickables: THREE.Object3D[] = [];
  const floatingBodies: FloatingBody[] = [];
  const bridgeOrbs: BridgeOrb[] = [];
  const lanternMaterials: THREE.MeshToonMaterial[] = [];
  const bridgeGlowMaterials: THREE.MeshBasicMaterial[] = [];
  const swayingTrees: Array<{ group: THREE.Group; phase: number }> = [];
  const rotatingRings: Array<{ mesh: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }> = [];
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
  const roofSlateMat = createAnimeToonMaterial({ color: '#425882', steps: 4 });
  const glassMat = createAnimeToonMaterial({
    color: '#b8e3ff',
    emissive: '#ffd58a',
    emissiveIntensity: 0.12,
    transparent: true,
    opacity: 0.78,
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
    emissiveIntensity: 0.32,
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
    roofSlateMat,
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

  // Portal vortex custom shader (used on Dermaga Portal Gate)
  const portalUniforms = {
    uTime: { value: 0 },
    uInnerColor: { value: new THREE.Color('#96f7ff') },
    uOuterColor: { value: new THREE.Color('#4f46e5') },
  };
  const portalVortexMat = new THREE.ShaderMaterial({
    uniforms: portalUniforms,
    vertexShader: PORTAL_VERTEX_SHADER,
    fragmentShader: PORTAL_FRAGMENT_SHADER,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposables.push(portalVortexMat);

  // Helper: tag mesh subtree as clickable island target
  const registerPickable = (root: THREE.Object3D, islandId: OrbitIslandId): void => {
    root.traverse((node) => {
      if (node instanceof THREE.Mesh && !node.userData.isAnimeOutline) {
        node.userData.islandId = islandId;
        pickables.push(node);
      }
    });
  };

  // Helper: sculpted floating rock island base with lush cel-shaded grass crown
  const createFloatingIslandBase = (
    radius: number,
    depth: number,
    seed: number,
  ): THREE.Group => {
    const island = new THREE.Group();

    // Sculpted faceted underside rock spire
    const rockGeo = new THREE.CylinderGeometry(radius * 0.94, radius * 0.16, depth, 11, 3);
    const pos = rockGeo.attributes.position!;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      // Keep top rim mostly clean while organically faceting lower rock
      if (y < depth * 0.42) {
        const angle = Math.atan2(z, x);
        const wave = 1 + Math.sin(angle * 3 + seed) * 0.12 + Math.cos(angle * 5 - y * 0.5) * 0.08;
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

    // Lower tip crystal-rock accent spire
    const spireGeo = new THREE.ConeGeometry(radius * 0.24, depth * 0.48, 6);
    spireGeo.rotateX(Math.PI);
    const spire = new THREE.Mesh(spireGeo, rockDarkMat);
    spire.position.y = -depth - depth * 0.18;
    island.add(spire);
    disposables.push(spireGeo);

    // Lush emerald meadow crown
    const grassGeo = new THREE.CylinderGeometry(radius, radius * 0.95, 0.72, 24);
    const grassMesh = new THREE.Mesh(grassGeo, grassMat);
    grassMesh.position.y = 0;
    grassMesh.receiveShadow = true;
    grassMesh.castShadow = true;
    addAnimeOutline(grassMesh, 1.02);
    island.add(grassMesh);
    disposables.push(grassGeo);

    // Subtle sunlit inner turf layer
    const innerGrassGeo = new THREE.CylinderGeometry(radius * 0.86, radius * 0.88, 0.08, 24);
    const innerGrass = new THREE.Mesh(innerGrassGeo, grassLightMat);
    innerGrass.position.y = 0.37;
    innerGrass.receiveShadow = true;
    island.add(innerGrass);
    disposables.push(innerGrassGeo);

    // Warm stone ring trim
    const trimGeo = new THREE.TorusGeometry(radius * 0.96, 0.18, 8, 32);
    trimGeo.rotateX(Math.PI / 2);
    const trim = new THREE.Mesh(trimGeo, stoneWarmMat);
    trim.position.y = 0.24;
    trim.receiveShadow = true;
    island.add(trim);
    disposables.push(trimGeo);

    // 3 tiny orbiting floating pebbles below each island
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
  const createAnimeTree = (
    scale = 1,
    sakura = false,
    phase = 0,
  ): THREE.Group => {
    const tree = new THREE.Group();

    const trunkGeo = new THREE.CylinderGeometry(0.14 * scale, 0.26 * scale, 1.85 * scale, 7);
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

  // Compass Plaza paved disc + inlaid golden rings + cardinal pointers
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

  // Four cardinal walkway rays pointing straight toward the 4 Light Bridges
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

  // Central Monumen Inti Portal — stepped marble dais + reflective basin + rotating Cakra rings + core crystal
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
  coreIsland.add(coreCrystal);
  floatingBodies.push({
    object: coreCrystal,
    baseY: 3.7,
    amplitude: 0.24,
    speed: 1.45,
    phase: 0,
  });
  rotatingRings.push({ mesh: coreCrystal, axis: 'y', speed: 0.72 });

  // 4 Diagonal stone obelisk pillars + lanterns + framing Ghibli trees
  const pillarGeo = new THREE.CylinderGeometry(0.28, 0.38, 2.5, 6);
  const pillarCapGeo = new THREE.OctahedronGeometry(0.32, 0);
  disposables.push(daisGeo, basinGeo, ringOuterGeo, ringInnerGeo, coreCrystalGeo, pillarGeo, pillarCapGeo);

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

  registerPickable(coreIsland, 'inti-cakra');
  group.add(coreIsland);

  // =========================================================================
  // 2. FOUR LIGHT BRIDGES (Jembatan Cahaya connecting Core -> 4 Satellites)
  // =========================================================================
  const createLightBridge = (
    angleRad: number,
    endY: number,
    index: number,
  ): void => {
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

    // Translucent golden energy ribbon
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

    // Side golden light arcs
    const perp = new THREE.Vector3(Math.cos(angleRad), 0, Math.sin(angleRad)).multiplyScalar(1.05);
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

    // 9 floating carved stepping planks along the arc
    const plankGeo = new THREE.BoxGeometry(1.9, 0.18, 0.88);
    disposables.push(plankGeo);
    for (let step = 1; step <= 9; step++) {
      const u = step / 10;
      const pt = curve.getPoint(u);
      const plank = new THREE.Mesh(plankGeo, step % 2 === 0 ? stoneCreamMat : stoneWarmMat);
      plank.position.copy(pt);
      plank.rotation.y = -angleRad;
      plank.castShadow = true;
      plank.receiveShadow = true;
      group.add(plank);
    }

    // 2 traveling light orbs gliding along the bridge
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
  // 3. SATELIT 1 — PULAU BELAJAR (North: 0, 1.0, -27.5)
  // =========================================================================
  const studyIsland = new THREE.Group();
  studyIsland.position.set(0, 1.0, -SATELLITE_DISTANCE);
  studyIsland.add(createFloatingIslandBase(6.0, 7.6, 2.2));

  // Elevated wooden terrace & timber-glass Study Pavilion
  const deckGeo = new THREE.CylinderGeometry(4.1, 4.3, 0.34, 8);
  const deck = new THREE.Mesh(deckGeo, woodMat);
  deck.position.y = 0.52;
  deck.receiveShadow = true;
  deck.castShadow = true;
  studyIsland.add(deck);

  const studyWallGeo = new THREE.BoxGeometry(3.6, 2.35, 3.2);
  const studyGlassBox = new THREE.Mesh(studyWallGeo, glassMat);
  studyGlassBox.position.set(0, 1.85, -0.2);
  studyIsland.add(studyGlassBox);

  // Warm interior study desk glow core
  const innerLampGeo = new THREE.BoxGeometry(2.6, 1.65, 2.2);
  const innerLamp = new THREE.Mesh(innerLampGeo, windowGlowMat);
  innerLamp.position.set(0, 1.72, -0.2);
  studyIsland.add(innerLamp);

  // Corner wooden timber columns
  const colGeo = new THREE.BoxGeometry(0.24, 2.55, 0.24);
  for (const cx of [-1.85, 1.85]) {
    for (const cz of [-1.85, 1.45]) {
      const col = new THREE.Mesh(colGeo, woodMat);
      col.position.set(cx, 1.95, cz);
      col.castShadow = true;
      studyIsland.add(col);
    }
  }

  // Tiered Nusantara-East hipped pavilion roof + golden finial
  const lowerRoofGeo = new THREE.ConeGeometry(3.75, 1.35, 4);
  lowerRoofGeo.rotateY(Math.PI / 4);
  const lowerRoof = new THREE.Mesh(lowerRoofGeo, roofSlateMat);
  lowerRoof.position.set(0, 3.65, -0.2);
  lowerRoof.castShadow = true;
  addAnimeOutline(lowerRoof, 1.035);
  studyIsland.add(lowerRoof);

  const upperRoofGeo = new THREE.ConeGeometry(2.05, 1.0, 4);
  upperRoofGeo.rotateY(Math.PI / 4);
  const upperRoof = new THREE.Mesh(upperRoofGeo, roofSlateMat);
  upperRoof.position.set(0, 4.45, -0.2);
  upperRoof.castShadow = true;
  studyIsland.add(upperRoof);

  const finialGeo = new THREE.OctahedronGeometry(0.28, 0);
  const finial = new THREE.Mesh(finialGeo, goldMat);
  finial.position.set(0, 5.1, -0.2);
  studyIsland.add(finial);

  const studyTreeL = createAnimeTree(0.95, false, 1.1);
  studyTreeL.position.set(-3.8, 0.36, -1.6);
  studyIsland.add(studyTreeL);
  const studyTreeR = createAnimeTree(0.82, false, 2.4);
  studyTreeR.position.set(3.9, 0.36, -1.2);
  studyIsland.add(studyTreeR);
  const studyLantern = createLantern(1.4);
  studyLantern.position.set(2.4, 0.36, 3.3);
  studyIsland.add(studyLantern);

  disposables.push(deckGeo, studyWallGeo, innerLampGeo, colGeo, lowerRoofGeo, upperRoofGeo, finialGeo);
  registerPickable(studyIsland, 'pulau-belajar');
  floatingBodies.push({ object: studyIsland, baseY: 1.0, amplitude: 0.28, speed: 0.65, phase: 0.4 });
  group.add(studyIsland);
  createLightBridge(0, 1.0, 0);

  // =========================================================================
  // 4. SATELIT 2 — PULAU SANTAI, JURNAL & CERMIN (East: +27.5, 0.7, 0)
  // =========================================================================
  const relaxIsland = new THREE.Group();
  relaxIsland.position.set(SATELLITE_DISTANCE, 0.7, 0);
  relaxIsland.add(createFloatingIslandBase(6.0, 7.6, 3.6));

  // Sky Mirror Pond with pebble rim
  const pondGeo = new THREE.CylinderGeometry(2.25, 2.25, 0.12, 24);
  const pond = new THREE.Mesh(pondGeo, waterMat);
  pond.position.set(-0.6, 0.4, 0.85);
  relaxIsland.add(pond);

  const pondRimGeo = new THREE.TorusGeometry(2.3, 0.16, 8, 28);
  pondRimGeo.rotateX(Math.PI / 2);
  const pondRim = new THREE.Mesh(pondRimGeo, stoneWarmMat);
  pondRim.position.set(-0.6, 0.44, 0.85);
  relaxIsland.add(pondRim);

  // Upright golden-framed Cermin Kustomisasi arch
  const mirrorFrameGeo = new THREE.TorusGeometry(1.18, 0.14, 10, 28);
  const mirrorFrame = new THREE.Mesh(mirrorFrameGeo, goldMat);
  mirrorFrame.position.set(2.35, 1.85, -1.25);
  mirrorFrame.rotation.y = -Math.PI * 0.34;
  mirrorFrame.scale.set(0.75, 1.28, 1);
  mirrorFrame.castShadow = true;
  addAnimeOutline(mirrorFrame, 1.05);
  relaxIsland.add(mirrorFrame);

  const mirrorPaneGeo = new THREE.CircleGeometry(1.08, 24);
  const mirrorPane = new THREE.Mesh(mirrorPaneGeo, mirrorGlassMat);
  mirrorPane.position.copy(mirrorFrame.position);
  mirrorPane.rotation.copy(mirrorFrame.rotation);
  mirrorPane.scale.set(0.75, 1.28, 1);
  relaxIsland.add(mirrorPane);

  // Tea bench + cozy low tea table
  const benchGeo = new THREE.BoxGeometry(1.85, 0.22, 0.62);
  const bench = new THREE.Mesh(benchGeo, woodMat);
  bench.position.set(0.3, 0.72, -2.55);
  bench.castShadow = true;
  relaxIsland.add(bench);

  // Blooming Sakura-pink Ghibli trees + warm lantern
  const sakuraA = createAnimeTree(1.08, true, 3.2);
  sakuraA.position.set(-2.9, 0.36, -2.4);
  relaxIsland.add(sakuraA);
  const sakuraB = createAnimeTree(0.86, true, 4.7);
  sakuraB.position.set(2.7, 0.36, 2.3);
  relaxIsland.add(sakuraB);
  const relaxLantern = createLantern(1.45);
  relaxLantern.position.set(-3.1, 0.36, 2.2);
  relaxIsland.add(relaxLantern);

  disposables.push(pondGeo, pondRimGeo, mirrorFrameGeo, mirrorPaneGeo, benchGeo);
  registerPickable(relaxIsland, 'pulau-santai-jurnal');
  floatingBodies.push({ object: relaxIsland, baseY: 0.7, amplitude: 0.26, speed: 0.62, phase: 1.9 });
  group.add(relaxIsland);
  createLightBridge(Math.PI / 2, 0.7, 1);

  // =========================================================================
  // 5. SATELIT 3 — PULAU GALERI KARYA (South: 0, 0.9, +27.5)
  // =========================================================================
  const galleryIsland = new THREE.Group();
  galleryIsland.position.set(0, 0.9, SATELLITE_DISTANCE);
  galleryIsland.add(createFloatingIslandBase(6.0, 7.6, 5.1));

  // Open-air stone exhibition court
  const courtGeo = new THREE.CylinderGeometry(4.5, 4.7, 0.24, 28);
  const court = new THREE.Mesh(courtGeo, stoneCreamMat);
  court.position.y = 0.48;
  court.receiveShadow = true;
  galleryIsland.add(court);

  // 3 Curved Exhibition Frames & Pedestals arranged in a semicircle
  const pedestalGeo = new THREE.BoxGeometry(1.15, 0.75, 0.7);
  const frameOuterGeo = new THREE.BoxGeometry(1.75, 2.15, 0.16);
  const canvasColors = ['#7ab8ff', '#ffad7d', '#a58aff'];
  disposables.push(courtGeo, pedestalGeo, frameOuterGeo);

  const frameAngles = [-0.62, 0, 0.62];
  frameAngles.forEach((a, idx) => {
    const holder = new THREE.Group();
    const dist = 2.85;
    holder.position.set(Math.sin(a) * dist, 0.6, Math.cos(a) * dist);
    holder.rotation.y = a + Math.PI;

    const ped = new THREE.Mesh(pedestalGeo, stoneWarmMat);
    ped.position.y = 0.38;
    ped.castShadow = true;
    holder.add(ped);

    const frame = new THREE.Mesh(frameOuterGeo, goldMat);
    frame.position.y = 1.9;
    frame.castShadow = true;
    addAnimeOutline(frame, 1.04);
    holder.add(frame);

    const artMat = createAnimeToonMaterial({
      color: canvasColors[idx]!,
      emissive: canvasColors[idx]!,
      emissiveIntensity: 0.22,
      steps: 3,
    });
    const artGeo = new THREE.PlaneGeometry(1.42, 1.82);
    const art = new THREE.Mesh(artGeo, artMat);
    art.position.set(0, 1.9, 0.09);
    holder.add(art);
    disposables.push(artMat, artGeo);

    galleryIsland.add(holder);
  });

  // Central golden plinth + 2 flanking gallery lanterns
  const centerPlinthGeo = new THREE.CylinderGeometry(0.65, 0.85, 1.05, 8);
  const centerPlinth = new THREE.Mesh(centerPlinthGeo, stoneWarmMat);
  centerPlinth.position.set(0, 1.1, 0);
  centerPlinth.castShadow = true;
  galleryIsland.add(centerPlinth);

  const galleryOrbGeo = new THREE.IcosahedronGeometry(0.42, 0);
  const galleryOrb = new THREE.Mesh(galleryOrbGeo, goldMat);
  galleryOrb.position.set(0, 2.05, 0);
  galleryIsland.add(galleryOrb);
  floatingBodies.push({ object: galleryOrb, baseY: 2.05, amplitude: 0.18, speed: 1.3, phase: 2.3 });
  rotatingRings.push({ mesh: galleryOrb, axis: 'y', speed: 0.65 });

  const galLanternL = createLantern(1.45);
  galLanternL.position.set(-3.4, 0.48, -2.1);
  galleryIsland.add(galLanternL);
  const galLanternR = createLantern(1.45);
  galLanternR.position.set(3.4, 0.48, -2.1);
  galleryIsland.add(galLanternR);

  disposables.push(centerPlinthGeo, galleryOrbGeo);
  registerPickable(galleryIsland, 'pulau-galeri-karya');
  floatingBodies.push({ object: galleryIsland, baseY: 0.9, amplitude: 0.28, speed: 0.68, phase: 3.4 });
  group.add(galleryIsland);
  createLightBridge(Math.PI, 0.9, 2);

  // =========================================================================
  // 6. SATELIT 4 — DERMAGA PORTAL (West: -27.5, 1.1, 0)
  // =========================================================================
  const portalIsland = new THREE.Group();
  portalIsland.position.set(-SATELLITE_DISTANCE, 1.1, 0);
  portalIsland.add(createFloatingIslandBase(6.0, 7.6, 6.8));

  // Stone sky dock extending outward to the western horizon
  const dockGeo = new THREE.BoxGeometry(6.2, 0.34, 4.2);
  const dock = new THREE.Mesh(dockGeo, stoneCreamMat);
  dock.position.set(-0.9, 0.52, 0);
  dock.receiveShadow = true;
  dock.castShadow = true;
  portalIsland.add(dock);

  // Grand Branch-World Portal Arch (Gerbang Dunia Cabang)
  const gateGroup = new THREE.Group();
  gateGroup.position.set(-2.35, 3.05, 0);
  gateGroup.rotation.y = Math.PI / 2;

  const gateArchGeo = new THREE.TorusGeometry(2.35, 0.34, 12, 36);
  const gateArch = new THREE.Mesh(gateArchGeo, stoneWarmMat);
  gateArch.castShadow = true;
  addAnimeOutline(gateArch, 1.04);
  gateGroup.add(gateArch);

  const gateGoldGeo = new THREE.TorusGeometry(2.35, 0.14, 8, 36);
  const gateGold = new THREE.Mesh(gateGoldGeo, goldMat);
  gateGold.position.z = 0.26;
  gateGroup.add(gateGold);

  const gateVortexGeo = new THREE.CircleGeometry(2.08, 36);
  const gateVortex = new THREE.Mesh(gateVortexGeo, portalVortexMat);
  gateGroup.add(gateVortex);

  portalIsland.add(gateGroup);

  // Twin floating Dimensional Rift Crystals representing Layer 3 (Retakan Portal)
  const riftGeo = new THREE.OctahedronGeometry(0.55, 0);
  disposables.push(dockGeo, gateArchGeo, gateGoldGeo, gateVortexGeo, riftGeo);

  for (const rz of [-2.95, 2.95]) {
    const riftCrystal = new THREE.Mesh(riftGeo, riftCrystalMat);
    riftCrystal.position.set(-0.6, 2.35, rz);
    riftCrystal.scale.set(0.75, 1.45, 0.75);
    addAnimeOutline(riftCrystal, 1.07);
    portalIsland.add(riftCrystal);
    floatingBodies.push({
      object: riftCrystal,
      baseY: 2.35,
      amplitude: 0.24,
      speed: 1.35,
      phase: rz,
    });
    rotatingRings.push({ mesh: riftCrystal, axis: 'y', speed: rz > 0 ? 0.85 : -0.85 });

    const dockLantern = createLantern(1.4);
    dockLantern.position.set(1.9, 0.52, rz * 0.75);
    portalIsland.add(dockLantern);
  }

  registerPickable(portalIsland, 'dermaga-portal');
  floatingBodies.push({ object: portalIsland, baseY: 1.1, amplitude: 0.27, speed: 0.64, phase: 4.8 });
  group.add(portalIsland);
  createLightBridge((Math.PI * 3) / 2, 1.1, 3);

  // =========================================================================
  // Camera Framing Presets (Overview + 5 Islands)
  // =========================================================================
  const cameraPresets: Record<'overview' | OrbitIslandId, CameraPreset> = {
    overview: {
      position: [38, 25, 42],
      target: [0, 1.2, 0],
    },
    'inti-cakra': {
      position: [13.5, 8.2, 14.5],
      target: [0, 2.4, 0],
    },
    'pulau-belajar': {
      position: [8.8, 7.6, -15.5],
      target: [0, 2.4, -SATELLITE_DISTANCE],
    },
    'pulau-santai-jurnal': {
      position: [16.2, 7.2, 10.6],
      target: [SATELLITE_DISTANCE, 1.8, 0],
    },
    'pulau-galeri-karya': {
      position: [9.2, 7.2, 15.8],
      target: [0, 2.1, SATELLITE_DISTANCE],
    },
    'dermaga-portal': {
      position: [-14.8, 7.5, 11.4],
      target: [-SATELLITE_DISTANCE - 1.0, 2.6, 0],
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

      portalUniforms.uTime.value = elapsedSeconds * (reduceMotion ? 0.2 : 1.0);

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
        const u = ((elapsedSeconds * orb.speed * motion + orb.offset) % 1 + 1) % 1;
        orb.mesh.position.lerpVectors(orb.start, orb.end, u);
        orb.mesh.position.y += Math.sin(u * Math.PI) * orb.arcHeight;
      }

      // Ramp lantern & pavilion window warmth dynamically as evening/night falls
      const lanternEmissive = 0.14 + atmosphere.lanternGlow * 1.25;
      for (const mat of lanternMaterials) {
        mat.emissiveIntensity = lanternEmissive;
      }

      // Boost light-bridge radiance at twilight & night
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

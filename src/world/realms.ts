import * as THREE from 'three';
import {
  addAnimeOutline,
  createAnimeToonMaterial,
  type CameraPreset,
} from '@/engine';

const RIFT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Shimmering vertical Dimensional Rift tear shader (Retakan Portal).
 */
const RIFT_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCoreColor;
  uniform vec3 uEdgeColor;
  varying vec2 vUv;

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    // Jagged vertical fracture silhouette tapering at top and bottom
    float pinch = 1.0 - pow(abs(p.y), 1.65);
    float crackWave =
      sin(p.y * 9.0 - uTime * 2.8) * 0.08 +
      cos(p.y * 17.0 + uTime * 3.6) * 0.04;
    float width = max(0.0, pinch * 0.42);
    float dist = abs(p.x - crackWave) / max(0.001, width);

    if (dist > 1.25 || abs(p.y) > 0.98) discard;

    float core = smoothstep(0.65, 0.0, dist);
    float edge = smoothstep(1.22, 0.35, dist);
    float energy = 0.65 + 0.35 * sin(p.y * 12.0 - uTime * 4.2 + dist * 4.0);

    vec3 col = mix(uEdgeColor, uCoreColor, core * 0.85 + energy * 0.15);
    col += vec3(1.0, 0.96, 1.0) * pow(core, 2.4) * 0.75;
    float alpha = edge * smoothstep(0.98, 0.76, abs(p.y));
    gl_FragColor = vec4(col, alpha);
  }
`;

const NEBULA_VERTEX_SHADER = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const NEBULA_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vDir;

  void main() {
    vec3 d = normalize(vDir);
    float bandA = sin(d.x * 3.4 + d.y * 2.6 + uTime * 0.18) * 0.5 + 0.5;
    float bandB = cos(d.z * 4.2 - d.y * 3.1 - uTime * 0.14) * 0.5 + 0.5;
    float aurora = smoothstep(0.28, 0.88, bandA * bandB);

    vec3 deepSpace = vec3(0.035, 0.05, 0.14);
    vec3 indigo = vec3(0.16, 0.13, 0.42);
    vec3 teal = vec3(0.12, 0.56, 0.68);
    vec3 gold = vec3(0.95, 0.78, 0.42);

    vec3 col = mix(deepSpace, indigo, smoothstep(-0.3, 0.7, d.y) * 0.65 + bandA * 0.25);
    col = mix(col, teal, aurora * 0.58);
    col += gold * pow(aurora, 3.0) * 0.24;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export type RealmPickAction =
  | { kind: 'enter-rift'; riftId: string }
  | { kind: 'return-main' }
  | { kind: 'return-branch'; branchId: string }
  | { kind: 'open-map' };

export interface InternalRealmScene {
  group: THREE.Group;
  pickables: THREE.Object3D[];
  defaultCamera: CameraPreset;
  focusPresets: Record<string, CameraPreset>;
  fogColor: THREE.Color;
  fogDensity: number;
  skyTone: 'dark' | 'light';
  setOutlinesEnabled: (enabled: boolean) => void;
  update: (elapsedSeconds: number, reduceMotion: boolean) => void;
  dispose: () => void;
}

// ============================================================================
// LAYER 2 — DUNIA CABANG INTERNAL: LEMBAH LENTERA (Lantern Reflection Valley)
// ============================================================================
export function createLanternValleyRealm(): InternalRealmScene {
  const group = new THREE.Group();
  group.name = 'BranchWorld_LembahLentera';

  const pickables: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  // Serene twilight-indigo valley sky dome
  const skyGeo = new THREE.SphereGeometry(280, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: NEBULA_VERTEX_SHADER,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        float y = normalize(vDir).y;
        vec3 top = vec3(0.06, 0.09, 0.24);
        vec3 mid = vec3(0.20, 0.18, 0.42);
        vec3 hor = vec3(0.62, 0.40, 0.48);
        vec3 col = y >= 0.0
          ? mix(mix(hor, mid, smoothstep(0.0, 0.26, y)), top, smoothstep(0.22, 0.85, y))
          : mix(hor, vec3(0.11, 0.14, 0.28), smoothstep(0.0, -0.35, y));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  group.add(new THREE.Mesh(skyGeo, skyMat));
  disposables.push(skyGeo, skyMat);

  // Materials
  const lakeMat = createAnimeToonMaterial({
    color: '#253966',
    emissive: '#172852',
    emissiveIntensity: 0.42,
    steps: 3,
  });
  const mountainMat = createAnimeToonMaterial({ color: '#272c54', steps: 3 });
  const stoneMat = createAnimeToonMaterial({ color: '#c7becc', steps: 4 });
  const woodMat = createAnimeToonMaterial({ color: '#6b473b', steps: 4 });
  const goldMat = createAnimeToonMaterial({
    color: '#f2c15a',
    emissive: '#946212',
    emissiveIntensity: 0.32,
    steps: 4,
  });
  const lanternBodyMat = createAnimeToonMaterial({
    color: '#fff2cc',
    emissive: '#ffaa44',
    emissiveIntensity: 1.25,
    steps: 3,
  });
  const returnPortalMat = createAnimeToonMaterial({
    color: '#9cf5ff',
    emissive: '#3ccfff',
    emissiveIntensity: 0.9,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    steps: 3,
  });
  const shardMat = createAnimeToonMaterial({
    color: '#d4b2ff',
    emissive: '#8b5cf6',
    emissiveIntensity: 0.8,
    steps: 3,
  });
  disposables.push(
    lakeMat,
    mountainMat,
    stoneMat,
    woodMat,
    goldMat,
    lanternBodyMat,
    returnPortalMat,
    shardMat,
  );

  // Mirror lake surface
  const lakeGeo = new THREE.CircleGeometry(155, 48);
  lakeGeo.rotateX(-Math.PI / 2);
  const lake = new THREE.Mesh(lakeGeo, lakeMat);
  lake.position.y = 0;
  lake.receiveShadow = true;
  group.add(lake);
  disposables.push(lakeGeo);

  // Encircling misty valley mountain silhouettes
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const dist = 76 + (i % 3) * 18;
    const h = 22 + (i % 4) * 11;
    const r = h * 0.72;
    const mGeo = new THREE.ConeGeometry(r, h, 6);
    const m = new THREE.Mesh(mGeo, mountainMat);
    m.position.set(Math.cos(a) * dist, h * 0.45 - 2, Math.sin(a) * dist);
    m.rotation.y = a;
    group.add(m);
    disposables.push(mGeo);
  }

  // Stone arrival terrace + long wooden lantern pier stretching into the mirror lake
  const terraceGeo = new THREE.CylinderGeometry(5.8, 6.4, 0.75, 24);
  const terrace = new THREE.Mesh(terraceGeo, stoneMat);
  terrace.position.set(0, 0.35, 8.5);
  terrace.receiveShadow = true;
  addAnimeOutline(terrace, 1.02);
  group.add(terrace);

  const pierGeo = new THREE.BoxGeometry(3.2, 0.34, 15.5);
  const pier = new THREE.Mesh(pierGeo, woodMat);
  pier.position.set(0, 0.56, -2.2);
  pier.receiveShadow = true;
  pier.castShadow = true;
  addAnimeOutline(pier, 1.02);
  group.add(pier);

  const pierTipGeo = new THREE.CylinderGeometry(3.6, 3.9, 0.42, 8);
  const pierTip = new THREE.Mesh(pierTipGeo, woodMat);
  pierTip.position.set(0, 0.56, -11.4);
  pierTip.receiveShadow = true;
  addAnimeOutline(pierTip, 1.025);
  group.add(pierTip);
  disposables.push(terraceGeo, pierGeo, pierTipGeo);

  // Pier lantern posts lining both sides of the wooden bridge
  const postGeo = new THREE.CylinderGeometry(0.1, 0.12, 1.85, 6);
  const lampBoxGeo = new THREE.BoxGeometry(0.38, 0.52, 0.38);
  disposables.push(postGeo, lampBoxGeo);
  for (const pz of [3.5, -1.5, -6.5]) {
    for (const px of [-1.45, 1.45]) {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(px, 1.5, pz);
      group.add(post);
      const lamp = new THREE.Mesh(lampBoxGeo, lanternBodyMat);
      lamp.position.set(px, 2.55, pz);
      group.add(lamp);
    }
  }

  // Return Gate to Cakraloka (at southern arrival terrace)
  const returnGate = new THREE.Group();
  returnGate.position.set(0, 0.75, 10.6);

  const archGeo = new THREE.TorusGeometry(2.2, 0.28, 10, 32);
  const arch = new THREE.Mesh(archGeo, goldMat);
  arch.position.y = 2.4;
  addAnimeOutline(arch, 1.04);
  returnGate.add(arch);

  const returnDiscGeo = new THREE.CircleGeometry(1.92, 28);
  const returnDisc = new THREE.Mesh(returnDiscGeo, returnPortalMat);
  returnDisc.position.y = 2.4;
  returnDisc.userData.realmAction = { kind: 'return-main' } satisfies RealmPickAction;
  pickables.push(returnDisc);
  returnGate.add(returnDisc);
  group.add(returnGate);
  disposables.push(archGeo, returnDiscGeo);

  // =========================================================================
  // SIGNATURE LAYER 3 FEATURE: RETAKAN PORTAL (Dimensional Rift Tear)
  // =========================================================================
  const riftUniforms = {
    uTime: { value: 0 },
    uCoreColor: { value: new THREE.Color('#c8f6ff') },
    uEdgeColor: { value: new THREE.Color('#8b5cf6') },
  };
  const riftMat = new THREE.ShaderMaterial({
    uniforms: riftUniforms,
    vertexShader: RIFT_VERTEX_SHADER,
    fragmentShader: RIFT_FRAGMENT_SHADER,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const riftPlaneGeo = new THREE.PlaneGeometry(3.4, 5.4);
  const riftMesh = new THREE.Mesh(riftPlaneGeo, riftMat);
  riftMesh.position.set(0, 3.6, -11.4);
  riftMesh.userData.realmAction = {
    kind: 'enter-rift',
    riftId: 'ruang-bintang-mini',
  } satisfies RealmPickAction;
  pickables.push(riftMesh);
  group.add(riftMesh);

  // Orbiting violet rift shards framing the tear
  const riftShardGeo = new THREE.OctahedronGeometry(0.36, 0);
  const riftShards: Array<{ mesh: THREE.Mesh; angle: number; radius: number; baseY: number }> = [];
  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * Math.PI * 2;
    const shard = new THREE.Mesh(riftShardGeo, shardMat);
    const radius = 2.1 + (s % 2) * 0.45;
    const baseY = 2.3 + (s % 3) * 1.25;
    shard.position.set(Math.cos(a) * radius, baseY, -11.4 + Math.sin(a) * radius);
    shard.scale.set(0.7, 1.4, 0.7);
    shard.userData.realmAction = {
      kind: 'enter-rift',
      riftId: 'ruang-bintang-mini',
    } satisfies RealmPickAction;
    pickables.push(shard);
    group.add(shard);
    riftShards.push({ mesh: shard, angle: a, radius, baseY });
  }
  disposables.push(riftMat, riftPlaneGeo, riftShardGeo);

  // 24 Drifting Sky & Water Lanterns across the valley
  const skyLanternGeo = new THREE.CylinderGeometry(0.28, 0.24, 0.56, 8);
  const floatingLanterns: Array<{
    mesh: THREE.Mesh;
    baseY: number;
    angle: number;
    radius: number;
    speed: number;
    rising: boolean;
  }> = [];
  disposables.push(skyLanternGeo);

  for (let i = 0; i < 24; i++) {
    const isRising = i >= 10;
    const angle = (i / 24) * Math.PI * 2 + (i % 3) * 0.22;
    const radius = isRising ? 8 + (i % 7) * 5.2 : 6.5 + (i % 5) * 4.4;
    const baseY = isRising ? 2.5 + (i % 6) * 2.4 : 0.3;

    const lantern = new THREE.Mesh(skyLanternGeo, lanternBodyMat);
    lantern.position.set(Math.cos(angle) * radius, baseY, -3 + Math.sin(angle) * radius);
    group.add(lantern);
    floatingLanterns.push({
      mesh: lantern,
      baseY,
      angle,
      radius,
      speed: 0.28 + (i % 5) * 0.08,
      rising: isRising,
    });
  }

  const focusPresets: Record<string, CameraPreset> = {
    overview: {
      position: [13.5, 8.8, 12.5],
      target: [0, 2.4, -5.5],
    },
    rift: {
      position: [5.5, 4.2, -3.2],
      target: [0, 3.4, -11.4],
    },
    'return-gate': {
      position: [-6.5, 4.5, 3.2],
      target: [0, 2.5, 10.6],
    },
  };

  return {
    group,
    pickables,
    defaultCamera: focusPresets.overview!,
    focusPresets,
    fogColor: new THREE.Color('#23254b'),
    fogDensity: 0.0065,
    skyTone: 'dark',
    setOutlinesEnabled(enabled) {
      group.traverse((n) => {
        if (n.userData.isAnimeOutline) n.visible = enabled;
      });
    },
    update(elapsedSeconds, reduceMotion) {
      const m = reduceMotion ? 0 : 1;
      riftUniforms.uTime.value = elapsedSeconds * (reduceMotion ? 0.2 : 1);

      for (const s of riftShards) {
        const a = s.angle + elapsedSeconds * 0.55 * m;
        s.mesh.position.x = Math.cos(a) * s.radius;
        s.mesh.position.z = -11.4 + Math.sin(a) * s.radius;
        s.mesh.position.y = s.baseY + Math.sin(elapsedSeconds * 1.4 + s.angle) * 0.24 * m;
        s.mesh.rotation.y = elapsedSeconds * 1.2 * m;
      }

      for (const fl of floatingLanterns) {
        const a = fl.angle + elapsedSeconds * 0.04 * m;
        fl.mesh.position.x = Math.cos(a) * fl.radius;
        fl.mesh.position.z = -3 + Math.sin(a) * fl.radius;
        if (fl.rising) {
          const cycle = ((elapsedSeconds * fl.speed * m + fl.baseY) % 16) + 2;
          fl.mesh.position.y = cycle;
        } else {
          fl.mesh.position.y =
            fl.baseY + Math.sin(elapsedSeconds * 1.2 + fl.angle) * 0.08 * m;
        }
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

// ============================================================================
// LAYER 3 — DUNIA MINI / RUANG MIKRO: RUANG BINTANG MINI (Astral Rift Pocket)
// ============================================================================
export function createStarPocketRealm(parentBranchId: string): InternalRealmScene {
  const group = new THREE.Group();
  group.name = 'RiftRealm_RuangBintangMini';

  const pickables: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  // Swirling aurora cosmic nebula dome
  const nebulaUniforms = { uTime: { value: 0 } };
  const nebulaGeo = new THREE.SphereGeometry(220, 32, 24);
  const nebulaMat = new THREE.ShaderMaterial({
    uniforms: nebulaUniforms,
    vertexShader: NEBULA_VERTEX_SHADER,
    fragmentShader: NEBULA_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  group.add(new THREE.Mesh(nebulaGeo, nebulaMat));
  disposables.push(nebulaGeo, nebulaMat);

  // Materials
  const floorMat = createAnimeToonMaterial({
    color: '#2c3563',
    emissive: '#141a3d',
    emissiveIntensity: 0.35,
    steps: 3,
  });
  const goldMat = createAnimeToonMaterial({
    color: '#f5cc6b',
    emissive: '#946214',
    emissiveIntensity: 0.35,
    steps: 4,
  });
  const crystalMat = createAnimeToonMaterial({
    color: '#9cf5ff',
    emissive: '#38bdf8',
    emissiveIntensity: 0.72,
    steps: 3,
  });
  const amethystMat = createAnimeToonMaterial({
    color: '#d8b4fe',
    emissive: '#9333ea',
    emissiveIntensity: 0.65,
    steps: 3,
  });
  disposables.push(floorMat, goldMat, crystalMat, amethystMat);

  // Compact hexagonal floating crystalline sanctuary disc (intimate micro-world!)
  const discGeo = new THREE.CylinderGeometry(4.4, 3.2, 0.9, 6);
  const disc = new THREE.Mesh(discGeo, floorMat);
  disc.position.y = -0.45;
  disc.receiveShadow = true;
  addAnimeOutline(disc, 1.03);
  group.add(disc);

  const rimGeo = new THREE.TorusGeometry(4.45, 0.12, 8, 6);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, goldMat);
  rim.position.y = 0.02;
  group.add(rim);

  // Central Astral Desk + Glowing Celestial Hourglass / Orrery
  const pedestalGeo = new THREE.CylinderGeometry(0.95, 1.15, 0.85, 8);
  const pedestal = new THREE.Mesh(pedestalGeo, floorMat);
  pedestal.position.y = 0.42;
  addAnimeOutline(pedestal, 1.04);
  group.add(pedestal);

  const topGlassGeo = new THREE.CylinderGeometry(1.18, 1.18, 0.1, 16);
  const topGlass = new THREE.Mesh(topGlassGeo, crystalMat);
  topGlass.position.y = 0.9;
  group.add(topGlass);

  // Floating celestial hourglass core
  const hourglassGroup = new THREE.Group();
  hourglassGroup.position.y = 2.05;
  const coneGeo = new THREE.ConeGeometry(0.42, 0.62, 6);
  const upperCone = new THREE.Mesh(coneGeo, goldMat);
  upperCone.rotation.x = Math.PI;
  upperCone.position.y = 0.34;
  const lowerCone = new THREE.Mesh(coneGeo, goldMat);
  lowerCone.position.y = -0.34;
  const sandCoreGeo = new THREE.OctahedronGeometry(0.24, 0);
  const sandCore = new THREE.Mesh(sandCoreGeo, crystalMat);
  hourglassGroup.add(upperCone, lowerCone, sandCore);
  group.add(hourglassGroup);

  // 3 Concentric slow-rotating astral constellation rings surrounding the micro-world
  const astralRings: Array<{ mesh: THREE.Mesh; speedX: number; speedY: number }> = [];
  for (let r = 0; r < 3; r++) {
    const rGeo = new THREE.TorusGeometry(5.8 + r * 1.7, 0.045, 8, 48);
    const rMesh = new THREE.Mesh(rGeo, r === 1 ? crystalMat : goldMat);
    rMesh.position.y = 1.6;
    rMesh.rotation.set(0.35 * (r + 1), 0.4 * r, 0.25 * r);
    group.add(rMesh);
    astralRings.push({
      mesh: rMesh,
      speedX: (r % 2 === 0 ? 1 : -1) * (0.12 + r * 0.04),
      speedY: (r % 2 === 0 ? -1 : 1) * (0.18 + r * 0.05),
    });
    disposables.push(rGeo);
  }

  // 6 Floating memory crystals orbiting outside the platform
  const memGeo = new THREE.OctahedronGeometry(0.38, 0);
  const memCrystals: Array<{ mesh: THREE.Mesh; angle: number; baseY: number }> = [];
  for (let c = 0; c < 6; c++) {
    const a = (c / 6) * Math.PI * 2;
    const crystal = new THREE.Mesh(memGeo, c % 2 === 0 ? crystalMat : amethystMat);
    const baseY = 1.2 + (c % 3) * 0.75;
    crystal.position.set(Math.cos(a) * 4.8, baseY, Math.sin(a) * 4.8);
    crystal.scale.set(0.75, 1.45, 0.75);
    addAnimeOutline(crystal, 1.07);
    group.add(crystal);
    memCrystals.push({ mesh: crystal, angle: a, baseY });
  }

  // Shimmering Exit Rift Tear back to Branch World (Lembah Lentera)
  const exitRiftUniforms = {
    uTime: { value: 0 },
    uCoreColor: { value: new THREE.Color('#ffe8a3') },
    uEdgeColor: { value: new THREE.Color('#a855f7') },
  };
  const exitRiftMat = new THREE.ShaderMaterial({
    uniforms: exitRiftUniforms,
    vertexShader: RIFT_VERTEX_SHADER,
    fragmentShader: RIFT_FRAGMENT_SHADER,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const exitRiftGeo = new THREE.PlaneGeometry(2.4, 3.8);
  const exitRift = new THREE.Mesh(exitRiftGeo, exitRiftMat);
  exitRift.position.set(0, 2.35, -3.55);
  exitRift.userData.realmAction = {
    kind: 'return-branch',
    branchId: parentBranchId,
  } satisfies RealmPickAction;
  pickables.push(exitRift);
  group.add(exitRift);

  // Subtle floating cosmic star points inside the pocket space
  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const radius = 8 + (i % 24) * 2.8;
    starPos[i * 3] = Math.cos(a) * radius;
    starPos[i * 3 + 1] = ((i % 19) - 9) * 2.2;
    starPos[i * 3 + 2] = Math.sin(a) * radius;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: '#e5f4ff',
    size: 0.24,
    transparent: true,
    opacity: 0.85,
  });
  group.add(new THREE.Points(starGeo, starMat));

  disposables.push(
    discGeo,
    rimGeo,
    pedestalGeo,
    topGlassGeo,
    coneGeo,
    sandCoreGeo,
    memGeo,
    exitRiftMat,
    exitRiftGeo,
    starGeo,
    starMat,
  );

  const focusPresets: Record<string, CameraPreset> = {
    overview: {
      position: [8.6, 5.2, 10.2],
      target: [0, 1.7, -0.4],
    },
    desk: {
      position: [3.8, 3.2, 4.6],
      target: [0, 1.75, 0],
    },
  };

  return {
    group,
    pickables,
    defaultCamera: focusPresets.overview!,
    focusPresets,
    fogColor: new THREE.Color('#131638'),
    fogDensity: 0.0085,
    skyTone: 'dark',
    setOutlinesEnabled(enabled) {
      group.traverse((n) => {
        if (n.userData.isAnimeOutline) n.visible = enabled;
      });
    },
    update(elapsedSeconds, reduceMotion) {
      const m = reduceMotion ? 0 : 1;
      nebulaUniforms.uTime.value = elapsedSeconds * (reduceMotion ? 0.2 : 1);
      exitRiftUniforms.uTime.value = elapsedSeconds * (reduceMotion ? 0.2 : 1);

      hourglassGroup.position.y = 2.05 + Math.sin(elapsedSeconds * 1.4) * 0.16 * m;
      hourglassGroup.rotation.y = elapsedSeconds * 0.65 * m;

      for (const ring of astralRings) {
        ring.mesh.rotation.x += ring.speedX * 0.008 * m;
        ring.mesh.rotation.y += ring.speedY * 0.008 * m;
      }

      for (const mc of memCrystals) {
        const a = mc.angle + elapsedSeconds * 0.22 * m;
        mc.mesh.position.x = Math.cos(a) * 4.8;
        mc.mesh.position.z = Math.sin(a) * 4.8;
        mc.mesh.position.y = mc.baseY + Math.sin(elapsedSeconds * 1.5 + mc.angle) * 0.22 * m;
        mc.mesh.rotation.y = elapsedSeconds * 0.9 * m;
      }
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

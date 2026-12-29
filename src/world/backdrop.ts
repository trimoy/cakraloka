import * as THREE from 'three';
import {
  createAnimeToonMaterial,
  DEFAULT_DIMENSION_ID,
  type AtmosphereState,
  type DimensionId,
} from '@/engine';

interface CloudCluster {
  group: THREE.Group;
  angle: number;
  radius: number;
  baseY: number;
  angularSpeed: number;
  bobPhase: number;
  bobAmp: number;
  priority: number; // 0..1 for Adaptive Quality density scaling
  isLowerSea: boolean;
}

export interface GhibliBackdrop {
  group: THREE.Group;
  setDimension: (id: DimensionId) => void;
  setQualityDensity: (cloudDensity: number, moteDensity: number) => void;
  update: (
    atmosphere: AtmosphereState,
    elapsedSeconds: number,
    pixelRatio: number,
    reduceMotion: boolean,
  ) => void;
  dispose: () => void;
}

const MOTE_VERTEX_SHADER = /* glsl */ `
  attribute float aPhase;
  attribute float aScale;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uMotion;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.y += sin(uTime * 0.7 + aPhase) * 0.65 * uMotion;
    pos.x += cos(uTime * 0.45 + aPhase * 1.3) * 0.45 * uMotion;
    vAlpha = 0.45 + 0.55 * sin(uTime * 1.6 + aPhase * 2.1);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = aScale * uPixelRatio * (135.0 / max(1.0, -mvPos.z));
    gl_Position = projectionMatrix * mvPos;
  }
`;

const MOTE_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.02, d);
    gl_FragColor = vec4(uColor, glow * glow * vAlpha * uOpacity);
  }
`;

// Stylized shimmering anime mirror-ocean shader for "Cakrawala Samudra"
const OCEAN_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSparkleColor;
  varying vec3 vWorldPos;

  void main() {
    float dist = length(vWorldPos.xz);
    float fade = smoothstep(320.0, 75.0, dist);
    vec2 uv = vWorldPos.xz * 0.055;
    float wave1 = sin(uv.x * 2.4 + uTime * 1.1) * cos(uv.y * 2.1 - uTime * 0.85);
    float wave2 = sin((uv.x + uv.y) * 3.8 - uTime * 1.45);
    float bands = smoothstep(-0.2, 0.65, wave1 * 0.55 + wave2 * 0.45);
    float sparkle = smoothstep(0.84, 0.98, wave1 * 0.5 + wave2 * 0.5 + 0.25);

    vec3 col = mix(uDeepColor, uShallowColor, bands * 0.65 + (1.0 - fade) * 0.35);
    col = mix(col, uSparkleColor, sparkle * 0.62 * fade);
    gl_FragColor = vec4(col, 0.92 * smoothstep(340.0, 210.0, dist));
  }
`;

// Cosmic Aurora / Nebula ribbon shader for "Nebula Kosmik"
const AURORA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AURORA_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    float waveA = sin(vUv.x * 18.84955 + uTime * 0.35) * 0.16;
    float waveB = cos(vUv.x * 31.4159 - uTime * 0.22) * 0.10;
    float band = exp(-pow((vUv.y - 0.52 - waveA - waveB) * 4.4, 2.0));
    float shimmer = 0.68 + 0.32 * sin(vUv.x * 50.0 + uTime * 1.2);

    vec3 violet = vec3(0.58, 0.34, 0.98);
    vec3 cyan = vec3(0.24, 0.88, 0.95);
    vec3 rose = vec3(0.95, 0.44, 0.78);
    float mixT = 0.5 + 0.5 * sin(vUv.x * 12.566 + uTime * 0.25);
    vec3 col = mix(mix(violet, cyan, mixT), rose, 0.28 * sin(vUv.x * 25.13 - uTime * 0.3) + 0.28);

    float edgeFade = smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.8, vUv.y);
    gl_FragColor = vec4(col, band * shimmer * edgeFade * 0.52);
  }
`;

function createDeterministicRandom(initialSeed: number): () => number {
  let s = initialSeed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createGhibliBackdrop(): GhibliBackdrop {
  const group = new THREE.Group();
  group.name = 'CakralokaMultiDimensionBackdrop';

  const rand = createDeterministicRandom(9137);
  const disposables: Array<{ dispose: () => void }> = [];

  let activeDimension: DimensionId = DEFAULT_DIMENSION_ID;
  let lastCloudDensity = 1;

  // 1. Boundless lower sea-of-clouds mist disc
  const seaGeo = new THREE.CircleGeometry(330, 48);
  seaGeo.rotateX(-Math.PI / 2);
  const seaMat = new THREE.MeshBasicMaterial({
    color: '#e5f5ff',
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const seaPlane = new THREE.Mesh(seaGeo, seaMat);
  seaPlane.position.y = -22;
  group.add(seaPlane);
  disposables.push(seaGeo, seaMat);

  // 2. Dimension A: Two stylized cel-shaded distant mountain ranges ("Lautan Awan & Pegunungan")
  const mountainGroup = new THREE.Group();
  mountainGroup.name = 'Dim_Mountains';
  const mountainNearMat = createAnimeToonMaterial({ color: '#5c8cb5', steps: 3 });
  const mountainFarMat = createAnimeToonMaterial({ color: '#93bdd9', steps: 3 });
  const snowCapMat = createAnimeToonMaterial({ color: '#f2f7ff', steps: 3 });
  disposables.push(mountainNearMat, mountainFarMat, snowCapMat);

  const buildMountainRing = (
    count: number,
    minRadius: number,
    maxRadius: number,
    minHeight: number,
    maxHeight: number,
    mat: THREE.Material,
    addCaps: boolean,
  ): void => {
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (rand() - 0.5) * 0.2;
      const dist = minRadius + rand() * (maxRadius - minRadius);
      const height = minHeight + rand() * (maxHeight - minHeight);
      const baseRadius = height * (0.62 + rand() * 0.45);
      const sides = 5 + Math.floor(rand() * 3);

      const peakGeo = new THREE.ConeGeometry(baseRadius, height, sides, 1);
      peakGeo.scale(1, 1, 0.72 + rand() * 0.45);
      const peak = new THREE.Mesh(peakGeo, mat);
      peak.position.set(
        Math.cos(angle) * dist,
        -24 + height * 0.5,
        Math.sin(angle) * dist,
      );
      peak.rotation.y = rand() * Math.PI;
      mountainGroup.add(peak);
      disposables.push(peakGeo);

      if (addCaps && height > minHeight + (maxHeight - minHeight) * 0.48) {
        const capGeo = new THREE.ConeGeometry(
          baseRadius * 0.34,
          height * 0.32,
          sides,
          1,
        );
        capGeo.scale(1, 1, 0.85);
        const cap = new THREE.Mesh(capGeo, snowCapMat);
        cap.position.y = height * 0.35;
        peak.add(cap);
        disposables.push(capGeo);
      }
    }
  };

  buildMountainRing(16, 138, 175, 32, 58, mountainNearMat, true);
  buildMountainRing(22, 195, 245, 48, 86, mountainFarMat, false);
  group.add(mountainGroup);

  // 3. Dimension B: Shimmering Turquoise Mirror Ocean ("Cakrawala Samudra")
  const oceanGroup = new THREE.Group();
  oceanGroup.name = 'Dim_Ocean';
  oceanGroup.visible = false;

  const oceanUniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color('#0c6ba8') },
    uShallowColor: { value: new THREE.Color('#39d0e8') },
    uSparkleColor: { value: new THREE.Color('#ffffff') },
  };
  const oceanGeo = new THREE.CircleGeometry(345, 64);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    vertexShader: OCEAN_VERTEX_SHADER,
    fragmentShader: OCEAN_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = -20.5;
  oceanGroup.add(oceanMesh);

  // Distant sunny coral atoll silhouettes on the ocean horizon
  const atollMat = createAnimeToonMaterial({ color: '#4da8a6', steps: 3 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.35;
    const d = 160 + (i % 3) * 28;
    const h = 7 + (i % 4) * 3.5;
    const atollGeo = new THREE.ConeGeometry(16 + (i % 3) * 6, h, 7);
    const atoll = new THREE.Mesh(atollGeo, atollMat);
    atoll.position.set(Math.cos(a) * d, -21 + h * 0.42, Math.sin(a) * d);
    oceanGroup.add(atoll);
    disposables.push(atollGeo);
  }
  disposables.push(oceanGeo, oceanMat, atollMat);
  group.add(oceanGroup);

  // 4. Dimension C: Twilight City Skyline & Lantern Bokeh ("Kota Malam Lentera")
  const cityGroup = new THREE.Group();
  cityGroup.name = 'Dim_LanternCity';
  cityGroup.visible = false;

  const towerMat = createAnimeToonMaterial({ color: '#262247', steps: 3 });
  const spireMat = createAnimeToonMaterial({ color: '#392f63', steps: 3 });
  const cityRand = createDeterministicRandom(7021);
  const lanternPositions: number[] = [];
  const lanternPhases: number[] = [];
  const lanternScales: number[] = [];

  for (let i = 0; i < 44; i++) {
    const angle = (i / 44) * Math.PI * 2 + (cityRand() - 0.5) * 0.08;
    const dist = 132 + cityRand() * 58;
    const w = 8 + cityRand() * 11;
    const d = 8 + cityRand() * 11;
    const h = 24 + cityRand() * 56;
    const boxGeo = new THREE.BoxGeometry(w, h, d);
    const tower = new THREE.Mesh(boxGeo, i % 3 === 0 ? spireMat : towerMat);
    const tx = Math.cos(angle) * dist;
    const tz = Math.sin(angle) * dist;
    tower.position.set(tx, -24 + h * 0.5, tz);
    tower.rotation.y = -angle;
    cityGroup.add(tower);
    disposables.push(boxGeo);

    // Warm window & floating lantern lights clustered around towers
    for (let k = 0; k < 6; k++) {
      lanternPositions.push(
        tx + (cityRand() - 0.5) * (w + 10),
        -12 + cityRand() * (h + 14),
        tz + (cityRand() - 0.5) * (d + 10),
      );
      lanternPhases.push(cityRand() * Math.PI * 2);
      lanternScales.push(2.4 + cityRand() * 3.8);
    }
  }

  const cityLightsGeo = new THREE.BufferGeometry();
  cityLightsGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(lanternPositions, 3),
  );
  cityLightsGeo.setAttribute(
    'aPhase',
    new THREE.Float32BufferAttribute(lanternPhases, 1),
  );
  cityLightsGeo.setAttribute(
    'aScale',
    new THREE.Float32BufferAttribute(lanternScales, 1),
  );
  const cityLightsUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
    uMotion: { value: 1 },
    uColor: { value: new THREE.Color('#ffbe66') },
    uOpacity: { value: 0.92 },
  };
  const cityLightsMat = new THREE.ShaderMaterial({
    uniforms: cityLightsUniforms,
    vertexShader: MOTE_VERTEX_SHADER,
    fragmentShader: MOTE_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  cityGroup.add(new THREE.Points(cityLightsGeo, cityLightsMat));
  disposables.push(towerMat, spireMat, cityLightsGeo, cityLightsMat);
  group.add(cityGroup);

  // 5. Dimension D: Cosmic Aurora Ribbon & Starlight Dust ("Nebula Kosmik")
  const nebulaGroup = new THREE.Group();
  nebulaGroup.name = 'Dim_CosmicNebula';
  nebulaGroup.visible = false;

  const auroraUniforms = { uTime: { value: 0 } };
  const auroraGeo = new THREE.CylinderGeometry(205, 220, 74, 64, 1, true);
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: auroraUniforms,
    vertexShader: AURORA_VERTEX_SHADER,
    fragmentShader: AURORA_FRAGMENT_SHADER,
    transparent: true,
    side: THREE.BackSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const auroraMesh = new THREE.Mesh(auroraGeo, auroraMat);
  auroraMesh.position.y = 28;
  nebulaGroup.add(auroraMesh);

  // Second higher aurora veil tilted slightly for depth
  const auroraUpper = new THREE.Mesh(auroraGeo, auroraMat);
  auroraUpper.scale.set(0.84, 0.72, 0.84);
  auroraUpper.position.y = 54;
  auroraUpper.rotation.y = 1.6;
  auroraUpper.rotation.z = 0.08;
  nebulaGroup.add(auroraUpper);

  disposables.push(auroraGeo, auroraMat);
  group.add(nebulaGroup);

  // 6. Layered Ghibli cumulus cloud clusters (shared & tinted per dimension)
  const cloudPuffGeo = new THREE.IcosahedronGeometry(1, 2);
  const cloudLightMat = createAnimeToonMaterial({ color: '#ffffff', steps: 3 });
  const cloudUnderMat = createAnimeToonMaterial({ color: '#b6d2ec', steps: 3 });
  disposables.push(cloudPuffGeo, cloudLightMat, cloudUnderMat);

  const cloudClusters: CloudCluster[] = [];

  const addCloudCluster = (
    radius: number,
    angle: number,
    baseY: number,
    scale: number,
    puffCount: number,
    priority: number,
    angularSpeed: number,
    isLowerSea: boolean,
  ): void => {
    const cluster = new THREE.Group();
    for (let p = 0; p < puffCount; p++) {
      const isBasePuff = p === 0 || p % 3 === 0;
      const puff = new THREE.Mesh(
        cloudPuffGeo,
        isBasePuff ? cloudUnderMat : cloudLightMat,
      );
      const spreadX = (rand() - 0.5) * 3.1 * scale;
      const spreadZ = (rand() - 0.5) * 2.2 * scale;
      const puffRadius = (0.65 + rand() * 0.85) * scale;
      const heightBoost = isBasePuff
        ? -0.18 * scale
        : (0.15 + rand() * 0.65) * scale;

      puff.scale.set(
        puffRadius * (1.15 + rand() * 0.45),
        puffRadius * (0.68 + rand() * 0.38),
        puffRadius * (0.95 + rand() * 0.4),
      );
      puff.position.set(spreadX, heightBoost, spreadZ);
      cluster.add(puff);
    }

    cluster.position.set(
      Math.cos(angle) * radius,
      baseY,
      Math.sin(angle) * radius,
    );
    cluster.rotation.y = rand() * Math.PI * 2;
    group.add(cluster);

    cloudClusters.push({
      group: cluster,
      angle,
      radius,
      baseY,
      angularSpeed,
      bobPhase: rand() * Math.PI * 2,
      bobAmp: 0.35 + rand() * 0.55,
      priority,
      isLowerSea,
    });
  };

  for (let i = 0; i < 28; i++) {
    const angle = (i / 28) * Math.PI * 2 + (rand() - 0.5) * 0.25;
    const radius = 26 + rand() * 88;
    const baseY = -17.5 + rand() * 8.5;
    const scale = 3.2 + rand() * 3.6;
    addCloudCluster(
      radius,
      angle,
      baseY,
      scale,
      4 + Math.floor(rand() * 3),
      i / 28,
      0.004 + rand() * 0.005,
      true,
    );
  }

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.2;
    const radius = 92 + rand() * 68;
    const baseY = -2 + rand() * 26;
    const scale = 5.4 + rand() * 4.8;
    addCloudCluster(
      radius,
      angle,
      baseY,
      scale,
      5 + Math.floor(rand() * 3),
      i / 16,
      0.002 + rand() * 0.003,
      false,
    );
  }

  const refreshCloudVisibility = (): void => {
    for (const c of cloudClusters) {
      // In Cakrawala Samudra, hide lower sea-of-clouds billows so the mirror ocean gleams clearly
      if (activeDimension === 'cakrawala-samudra' && c.isLowerSea) {
        c.group.visible = false;
      } else {
        c.group.visible = c.priority <= lastCloudDensity;
      }
    }
  };

  // 7. Floating golden atmospheric light motes / dusk fireflies around the islands
  const maxMotes = 180;
  const motePositions = new Float32Array(maxMotes * 3);
  const motePhases = new Float32Array(maxMotes);
  const moteScales = new Float32Array(maxMotes);

  for (let i = 0; i < maxMotes; i++) {
    const angle = rand() * Math.PI * 2;
    const radius = 4 + rand() * 36;
    motePositions[i * 3] = Math.cos(angle) * radius;
    motePositions[i * 3 + 1] = -2 + rand() * 14;
    motePositions[i * 3 + 2] = Math.sin(angle) * radius;
    motePhases[i] = rand() * Math.PI * 2;
    moteScales[i] = 1.6 + rand() * 2.4;
  }

  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('aPhase', new THREE.BufferAttribute(motePhases, 1));
  moteGeo.setAttribute('aScale', new THREE.BufferAttribute(moteScales, 1));

  const moteUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
    uMotion: { value: 1 },
    uColor: { value: new THREE.Color('#ffe8a6') },
    uOpacity: { value: 0.65 },
  };

  const moteMat = new THREE.ShaderMaterial({
    uniforms: moteUniforms,
    vertexShader: MOTE_VERTEX_SHADER,
    fragmentShader: MOTE_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);
  disposables.push(moteGeo, moteMat);

  return {
    group,
    setDimension(id) {
      activeDimension = id;
      mountainGroup.visible = id === 'lautan-awan-pegunungan';
      oceanGroup.visible = id === 'cakrawala-samudra';
      cityGroup.visible = id === 'kota-malam-lentera';
      nebulaGroup.visible = id === 'nebula-kosmik';
      seaPlane.visible = id !== 'cakrawala-samudra';
      refreshCloudVisibility();
    },
    setQualityDensity(cloudDensity, moteDensity) {
      lastCloudDensity = cloudDensity;
      refreshCloudVisibility();
      moteGeo.setDrawRange(0, Math.max(20, Math.floor(maxMotes * moteDensity)));
    },
    update(atmosphere, elapsedSeconds, pixelRatio, reduceMotion) {
      seaMat.color.copy(atmosphere.cloudMistColor);
      cloudLightMat.color.copy(atmosphere.cloudLightColor);
      cloudUnderMat.color.copy(atmosphere.cloudShadowColor);
      mountainNearMat.color.copy(atmosphere.mountainNearColor);
      mountainFarMat.color.copy(atmosphere.mountainFarColor);
      snowCapMat.color
        .copy(atmosphere.cloudLightColor)
        .lerp(new THREE.Color('#ffffff'), 0.25);

      const motionFactor = reduceMotion ? 0 : 1;
      for (const c of cloudClusters) {
        if (!c.group.visible) continue;
        const a = c.angle + elapsedSeconds * c.angularSpeed * motionFactor;
        c.group.position.x = Math.cos(a) * c.radius;
        c.group.position.z = Math.sin(a) * c.radius;
        c.group.position.y =
          c.baseY +
          Math.sin(elapsedSeconds * 0.35 + c.bobPhase) * c.bobAmp * motionFactor;
      }

      if (oceanGroup.visible) {
        oceanUniforms.uTime.value = elapsedSeconds * motionFactor;
        oceanUniforms.uDeepColor.value
          .set('#0a5f9e')
          .lerp(atmosphere.zenithColor, 0.28);
        oceanUniforms.uShallowColor.value
          .set('#38d2eb')
          .lerp(atmosphere.horizonColor, 0.25);
        oceanUniforms.uSparkleColor.value
          .copy(atmosphere.sunColor)
          .lerp(new THREE.Color('#ffffff'), 0.55);
      }

      if (cityGroup.visible) {
        cityLightsUniforms.uTime.value = elapsedSeconds;
        cityLightsUniforms.uPixelRatio.value = pixelRatio;
        cityLightsUniforms.uMotion.value = motionFactor * 0.45;
      }

      if (nebulaGroup.visible) {
        auroraUniforms.uTime.value = elapsedSeconds * motionFactor;
      }

      moteUniforms.uTime.value = elapsedSeconds;
      moteUniforms.uPixelRatio.value = pixelRatio;
      moteUniforms.uMotion.value = motionFactor;
      if (activeDimension === 'nebula-kosmik') {
        moteUniforms.uColor.value.set('#80e8ff');
      } else {
        moteUniforms.uColor.value
          .copy(atmosphere.sunColor)
          .lerp(new THREE.Color('#ffe28a'), 0.55);
      }
      moteUniforms.uOpacity.value = 0.32 + atmosphere.lanternGlow * 0.58;
    },
    dispose() {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}

import * as THREE from 'three';
import { createAnimeToonMaterial, type AtmosphereState } from '@/engine';

interface CloudCluster {
  group: THREE.Group;
  angle: number;
  radius: number;
  baseY: number;
  angularSpeed: number;
  bobPhase: number;
  bobAmp: number;
  priority: number; // 0..1 for Adaptive Quality density scaling
}

export interface GhibliBackdrop {
  group: THREE.Group;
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

function createDeterministicRandom(initialSeed: number): () => number {
  let s = initialSeed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function createGhibliBackdrop(): GhibliBackdrop {
  const group = new THREE.Group();
  group.name = 'GhibliCloudsAndMountains';

  const rand = createDeterministicRandom(9137);
  const disposables: Array<{ dispose: () => void }> = [];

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

  // 2. Two stylized cel-shaded distant mountain ranges emerging through the cloud sea
  const mountainNearMat = createAnimeToonMaterial({
    color: '#5c8cb5',
    steps: 3,
  });
  const mountainFarMat = createAnimeToonMaterial({
    color: '#93bdd9',
    steps: 3,
  });
  const snowCapMat = createAnimeToonMaterial({
    color: '#f2f7ff',
    steps: 3,
  });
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
      group.add(peak);
      disposables.push(peakGeo);

      if (addCaps && height > minHeight + (maxHeight - minHeight) * 0.48) {
        const capGeo = new THREE.ConeGeometry(baseRadius * 0.34, height * 0.32, sides, 1);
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

  // 3. Layered Ghibli cumulus cloud clusters (lower sea + tall horizon towers)
  const cloudPuffGeo = new THREE.IcosahedronGeometry(1, 2);
  const cloudLightMat = createAnimeToonMaterial({
    color: '#ffffff',
    steps: 3,
  });
  const cloudUnderMat = createAnimeToonMaterial({
    color: '#b6d2ec',
    steps: 3,
  });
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
      const heightBoost = isBasePuff ? -0.18 * scale : (0.15 + rand() * 0.65) * scale;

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
    });
  };

  // Lower drifting sea-of-clouds billows beneath the Orbit Cakra islands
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
    );
  }

  // Towering sunlit Ghibli horizon clouds framing the distant mountains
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
    );
  }

  // 4. Floating golden atmospheric light motes / dusk fireflies around the islands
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
    setQualityDensity(cloudDensity, moteDensity) {
      for (const c of cloudClusters) {
        c.group.visible = c.priority <= cloudDensity;
      }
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
          c.baseY + Math.sin(elapsedSeconds * 0.35 + c.bobPhase) * c.bobAmp * motionFactor;
      }

      moteUniforms.uTime.value = elapsedSeconds;
      moteUniforms.uPixelRatio.value = pixelRatio;
      moteUniforms.uMotion.value = motionFactor;
      moteUniforms.uColor.value
        .copy(atmosphere.sunColor)
        .lerp(new THREE.Color('#ffe28a'), 0.55);
      moteUniforms.uOpacity.value = 0.32 + atmosphere.lanternGlow * 0.58;
    },
    dispose() {
      for (const item of disposables) {
        item.dispose();
      }
    },
  };
}

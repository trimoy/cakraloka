import * as THREE from 'three';
import type { AtmosphereState } from './celestial';

const SKY_VERTEX_SHADER = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const SKY_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uZenithColor;
  uniform vec3 uMidSkyColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uCloudMistColor;
  uniform vec3 uSunDir;
  uniform vec3 uMoonDir;
  uniform vec3 uSunColor;
  uniform float uMoonPhase;
  uniform float uStarOpacity;
  uniform float uTime;

  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2d(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float y = dir.y;

    // 4-stop painterly anime sky gradient
    vec3 skyColor;
    if (y >= 0.0) {
      float midT = smoothstep(0.0, 0.28, y);
      float topT = smoothstep(0.22, 0.85, y);
      skyColor = mix(uHorizonColor, uMidSkyColor, midT);
      skyColor = mix(skyColor, uZenithColor, topT);
    } else {
      float belowT = smoothstep(0.0, -0.32, y);
      skyColor = mix(uHorizonColor, uCloudMistColor, belowT);
    }

    // Soft anime high-altitude painted cloud wisps
    if (y > 0.03) {
      vec2 skyUv = dir.xz / (y + 0.35) * 1.45 + vec2(uTime * 0.004, -uTime * 0.002);
      float wisp = noise2d(skyUv * 2.2) * 0.65 + noise2d(skyUv * 4.8 + 4.1) * 0.35;
      float wispMask = smoothstep(0.62, 0.84, wisp) * smoothstep(0.03, 0.25, y) * smoothstep(0.88, 0.32, y);
      vec3 wispTint = mix(uHorizonColor, vec3(1.0, 0.98, 0.94), 0.45);
      skyColor = mix(skyColor, wispTint, wispMask * 0.22 * (1.0 - uStarOpacity * 0.6));
    }

    // Directional Sun halo + crisp anime sun disc
    float sunDot = dot(dir, normalize(uSunDir));
    float sunAbove = smoothstep(-0.18, 0.08, uSunDir.y);
    float sunHalo = pow(max(sunDot, 0.0), 10.0) * 0.42 * sunAbove;
    float sunInnerGlow = pow(max(sunDot, 0.0), 96.0) * 0.65 * sunAbove;
    float sunDisc = smoothstep(0.9983, 0.9991, sunDot) * sunAbove;
    skyColor += uSunColor * (sunHalo + sunInnerGlow);
    skyColor = mix(skyColor, vec3(1.0, 0.99, 0.94), sunDisc);

    // Procedural Moon with true synodic lunar phase crescent
    vec3 moonDir = normalize(uMoonDir);
    float moonAbove = smoothstep(-0.12, 0.08, moonDir.y);
    float moonDot = dot(dir, moonDir);
    float moonAngularRadius = 0.042;
    float moonHalo = pow(max(moonDot, 0.0), 36.0) * 0.24 * moonAbove * (0.25 + 0.75 * uStarOpacity);
    skyColor += vec3(0.76, 0.85, 1.0) * moonHalo;

    if (moonDot > cos(moonAngularRadius * 1.15) && moonAbove > 0.01) {
      vec3 upRef = abs(moonDir.y) > 0.95 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
      vec3 moonRight = normalize(cross(upRef, moonDir));
      vec3 moonUp = normalize(cross(moonDir, moonRight));
      vec2 localUv = vec2(dot(dir, moonRight), dot(dir, moonUp)) / moonAngularRadius;
      float r2 = dot(localUv, localUv);

      if (r2 < 1.0) {
        float edgeAlpha = smoothstep(1.0, 0.90, r2);
        float z = sqrt(max(0.0, 1.0 - r2));
        vec3 sphereNormal = normalize(vec3(localUv.x, localUv.y, z));

        // Phase angle: 0 = new moon (backlit), 0.5 = full moon (frontlit)
        float phaseAngle = uMoonPhase * 6.28318530718;
        vec3 moonSunDir = normalize(vec3(sin(phaseAngle), 0.12, -cos(phaseAngle)));
        float lit = smoothstep(-0.08, 0.16, dot(sphereNormal, moonSunDir));

        // Subtle anime lunar mare texture
        float mare = noise2d(localUv * 3.4 + 2.7) * 0.16;
        vec3 moonLitColor = vec3(0.99, 0.97, 0.88) - mare;
        vec3 moonDarkColor = mix(skyColor, vec3(0.14, 0.19, 0.36), 0.35);
        vec3 finalMoon = mix(moonDarkColor, moonLitColor, lit);
        float moonVis = edgeAlpha * moonAbove * (0.35 + 0.65 * uStarOpacity);
        skyColor = mix(skyColor, finalMoon, moonVis);
      }
    }

    gl_FragColor = vec4(skyColor, 1.0);
  }
`;

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  varying float vTwinkle;
  varying vec3 vColor;

  void main() {
    vColor = color;
    vTwinkle = 0.58 + 0.42 * sin(uTime * 1.9 + aPhase);
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * (290.0 / max(1.0, -mvPosition.z));
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  uniform float uStarOpacity;
  varying float vTwinkle;
  varying vec3 vColor;

  void main() {
    vec2 centered = gl_PointCoord - 0.5;
    float d = length(centered);
    if (d > 0.5) discard;
    float core = smoothstep(0.5, 0.05, d);
    float alpha = core * core * vTwinkle * uStarOpacity;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

export interface SkySystem {
  group: THREE.Group;
  update: (atmosphere: AtmosphereState, elapsedSeconds: number, pixelRatio: number) => void;
  dispose: () => void;
}

export function createSkySystem(): SkySystem {
  const group = new THREE.Group();
  group.name = 'CakralokaSkySystem';

  const skyUniforms = {
    uZenithColor: { value: new THREE.Color('#2168bf') },
    uMidSkyColor: { value: new THREE.Color('#5eaee8') },
    uHorizonColor: { value: new THREE.Color('#d0edff') },
    uCloudMistColor: { value: new THREE.Color('#e5f5ff') },
    uSunDir: { value: new THREE.Vector3(0.5, 0.7, -0.4).normalize() },
    uMoonDir: { value: new THREE.Vector3(-0.5, -0.7, 0.4).normalize() },
    uSunColor: { value: new THREE.Color('#fff5dd') },
    uMoonPhase: { value: 0.5 },
    uStarOpacity: { value: 0 },
    uTime: { value: 0 },
  };

  const skyGeometry = new THREE.SphereGeometry(420, 40, 28);
  const skyMaterial = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const skyDome = new THREE.Mesh(skyGeometry, skyMaterial);
  skyDome.frustumCulled = false;
  group.add(skyDome);

  // Twinkling anime starfield in the upper hemisphere
  const starCount = 680;
  const positions = new Float32Array(starCount * 3);
  const colors = new Float32Array(starCount * 3);
  const sizes = new Float32Array(starCount);
  const phases = new Float32Array(starCount);

  const starPalette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#d7e8ff'),
    new THREE.Color('#ffe9be'),
    new THREE.Color('#c8d8ff'),
  ];

  // Deterministic pseudo-random seed for stable star constellations
  let seed = 4219;
  const nextRand = (): number => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < starCount; i++) {
    const theta = nextRand() * Math.PI * 2;
    const u = 0.06 + nextRand() * 0.94; // above horizon
    const phi = Math.acos(u);
    const radius = 365;

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);

    const tint = starPalette[i % starPalette.length]!;
    colors[i * 3] = tint.r;
    colors[i * 3 + 1] = tint.g;
    colors[i * 3 + 2] = tint.b;

    sizes[i] = 1.6 + nextRand() * 3.1;
    phases[i] = nextRand() * Math.PI * 2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const starUniforms = {
    uTime: { value: 0 },
    uPixelRatio: { value: 1 },
    uStarOpacity: { value: 0 },
  };

  const starMaterial = new THREE.ShaderMaterial({
    uniforms: starUniforms,
    vertexShader: STAR_VERTEX_SHADER,
    fragmentShader: STAR_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    fog: false,
  });

  const stars = new THREE.Points(starGeo, starMaterial);
  stars.frustumCulled = false;
  group.add(stars);

  // Subtle shooting star streak visible at night
  const meteorGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-12, 4.5, -5),
  ]);
  const meteorMat = new THREE.LineBasicMaterial({
    color: '#fff6d6',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const meteor = new THREE.Line(meteorGeo, meteorMat);
  group.add(meteor);

  let nextMeteorAt = 5.5;
  let meteorActiveUntil = 0;
  let meteorStartTime = 0;
  const meteorOrigin = new THREE.Vector3();
  const meteorVelocity = new THREE.Vector3();

  return {
    group,
    update(atmosphere, elapsedSeconds, pixelRatio) {
      skyUniforms.uZenithColor.value.copy(atmosphere.zenithColor);
      skyUniforms.uMidSkyColor.value.copy(atmosphere.midSkyColor);
      skyUniforms.uHorizonColor.value.copy(atmosphere.horizonColor);
      skyUniforms.uCloudMistColor.value.copy(atmosphere.cloudMistColor);
      skyUniforms.uSunDir.value.copy(atmosphere.sunDirection);
      skyUniforms.uMoonDir.value.copy(atmosphere.moonDirection);
      skyUniforms.uSunColor.value.copy(atmosphere.sunColor);
      skyUniforms.uMoonPhase.value = atmosphere.lunar.phase;
      skyUniforms.uStarOpacity.value = atmosphere.starOpacity;
      skyUniforms.uTime.value = elapsedSeconds;

      starUniforms.uTime.value = elapsedSeconds;
      starUniforms.uPixelRatio.value = pixelRatio;
      starUniforms.uStarOpacity.value = atmosphere.starOpacity;
      stars.visible = atmosphere.starOpacity > 0.02;

      // Occasional night shooting star
      if (atmosphere.starOpacity > 0.45) {
        if (elapsedSeconds >= nextMeteorAt) {
          meteorStartTime = elapsedSeconds;
          meteorActiveUntil = elapsedSeconds + 1.15;
          nextMeteorAt = elapsedSeconds + 8.5 + (elapsedSeconds % 6);
          const angle = ((elapsedSeconds * 1.7) % (Math.PI * 2));
          meteorOrigin.set(
            Math.cos(angle) * 240,
            135 + (elapsedSeconds % 35),
            Math.sin(angle) * 240,
          );
          meteorVelocity.set(-Math.sin(angle) * 75, -28, Math.cos(angle) * 55);
        }

        if (elapsedSeconds <= meteorActiveUntil) {
          const progress = (elapsedSeconds - meteorStartTime) / 1.15;
          meteor.position
            .copy(meteorOrigin)
            .addScaledVector(meteorVelocity, progress);
          meteorMat.opacity =
            Math.sin(progress * Math.PI) * atmosphere.starOpacity * 0.9;
          meteor.visible = true;
        } else {
          meteor.visible = false;
        }
      } else {
        meteor.visible = false;
      }
    },
    dispose() {
      skyGeometry.dispose();
      skyMaterial.dispose();
      starGeo.dispose();
      starMaterial.dispose();
      meteorGeo.dispose();
      meteorMat.dispose();
    },
  };
}

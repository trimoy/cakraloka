import * as THREE from 'three';

let gradient3Cache: THREE.DataTexture | null = null;
let gradient4Cache: THREE.DataTexture | null = null;

function createGradientTexture(stops: number[]): THREE.DataTexture {
  const data = new Uint8Array(stops.length * 4);
  for (let i = 0; i < stops.length; i++) {
    const val = Math.max(0, Math.min(255, Math.round(stops[i]!)));
    const idx = i * 4;
    data[idx] = val;
    data[idx + 1] = val;
    data[idx + 2] = val;
    data[idx + 3] = 255;
  }

  const texture = new THREE.DataTexture(data, stops.length, 1, THREE.RGBAFormat);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

export function getToonGradient(steps: 3 | 4 = 4): THREE.DataTexture {
  if (steps === 3) {
    if (!gradient3Cache) {
      // Warm anime 3-band shading (no muddy black band)
      gradient3Cache = createGradientTexture([105, 185, 255]);
    }
    return gradient3Cache;
  }

  if (!gradient4Cache) {
    // Crisp 4-band Studio Ghibli painterly cel-shading
    gradient4Cache = createGradientTexture([95, 152, 212, 255]);
  }
  return gradient4Cache;
}

export interface AnimeToonOptions {
  color: THREE.ColorRepresentation;
  steps?: 3 | 4;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  side?: THREE.Side;
  transparent?: boolean;
  opacity?: number;
  map?: THREE.Texture;
  depthWrite?: boolean;
}

export function createAnimeToonMaterial(
  options: AnimeToonOptions,
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color: options.color,
    gradientMap: getToonGradient(options.steps ?? 4),
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissiveIntensity ?? 0,
    side: options.side ?? THREE.FrontSide,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
    map: options.map ?? null,
    depthWrite: options.depthWrite ?? !options.transparent,
  });
}

const sharedOutlineMaterials = new Map<string, THREE.MeshBasicMaterial>();

function getOutlineMaterial(colorHex: string): THREE.MeshBasicMaterial {
  let mat = sharedOutlineMaterials.get(colorHex);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.BackSide,
      depthWrite: true,
    });
    sharedOutlineMaterials.set(colorHex, mat);
  }
  return mat;
}

/**
 * Adds a selective inverted-hull 2D anime outline child mesh.
 * Tagged with userData.isAnimeOutline so Adaptive Quality can toggle it cleanly.
 */
export function addAnimeOutline(
  mesh: THREE.Mesh,
  scaleFactor = 1.035,
  colorHex = '#232040',
): THREE.Mesh {
  const outline = new THREE.Mesh(mesh.geometry, getOutlineMaterial(colorHex));
  outline.scale.setScalar(scaleFactor);
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.renderOrder = -1;
  outline.userData.isAnimeOutline = true;
  mesh.add(outline);
  return outline;
}

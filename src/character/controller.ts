import * as THREE from 'three';
import type { OrbitIslandId, WorldLayer } from '@/world';
import type { AvatarPose } from './storage';

const SATELLITE_DIST = 27.5;
const BRIDGE_START = 9.0;
const BRIDGE_END = SATELLITE_DIST - 5.5; // 22.0

interface IslandAnchor {
  id: OrbitIslandId;
  center: THREE.Vector2;
  walkRadius: number;
  baseY: number;
  arrival: THREE.Vector2;
  arrivalFacingYaw: number;
  arrivalPose: AvatarPose;
  bridgeDir: THREE.Vector2 | null; // unit vector from origin toward satellite
  bridgeEndY: number;
}

const ISLAND_ANCHORS: Record<OrbitIslandId, IslandAnchor> = {
  'inti-cakra': {
    id: 'inti-cakra',
    center: new THREE.Vector2(0, 0),
    walkRadius: 8.4,
    baseY: 0.58,
    arrival: new THREE.Vector2(0, 4.6),
    arrivalFacingYaw: 0,
    arrivalPose: 'idle',
    bridgeDir: null,
    bridgeEndY: 0.52,
  },
  'pulau-belajar': {
    id: 'pulau-belajar',
    center: new THREE.Vector2(0, -SATELLITE_DIST),
    walkRadius: 5.3,
    baseY: 1.68,
    arrival: new THREE.Vector2(0, -24.1),
    arrivalFacingYaw: 0,
    arrivalPose: 'sit-study',
    bridgeDir: new THREE.Vector2(0, -1),
    bridgeEndY: 1.5,
  },
  'pulau-santai-jurnal': {
    id: 'pulau-santai-jurnal',
    center: new THREE.Vector2(SATELLITE_DIST, 0),
    walkRadius: 5.3,
    baseY: 1.12,
    arrival: new THREE.Vector2(29.15, -0.68),
    arrivalFacingYaw: -Math.PI * 0.16,
    arrivalPose: 'idle',
    bridgeDir: new THREE.Vector2(1, 0),
    bridgeEndY: 1.2,
  },
  'pulau-galeri-karya': {
    id: 'pulau-galeri-karya',
    center: new THREE.Vector2(0, SATELLITE_DIST),
    walkRadius: 5.3,
    baseY: 1.5,
    arrival: new THREE.Vector2(0, 24.9),
    arrivalFacingYaw: Math.PI,
    arrivalPose: 'idle',
    bridgeDir: new THREE.Vector2(0, 1),
    bridgeEndY: 1.4,
  },
  'dermaga-portal': {
    id: 'dermaga-portal',
    center: new THREE.Vector2(-SATELLITE_DIST, 0),
    walkRadius: 5.3,
    baseY: 1.78,
    arrival: new THREE.Vector2(-25.8, 0.35),
    arrivalFacingYaw: -Math.PI / 2,
    arrivalPose: 'idle',
    bridgeDir: new THREE.Vector2(-1, 0),
    bridgeEndY: 1.6,
  },
};

function evaluateBridgeY(u: number, endY: number): number {
  const y0 = 0.52;
  const y1 = endY;
  const yMid = (y0 + y1) * 0.5 + 1.65;
  const inv = 1 - u;
  return inv * inv * y0 + 2 * inv * u * yMid + u * u * y1 + 0.1;
}

/**
 * Computes ground elevation and whether a 2D point lies on a walkable Orbit Cakra
 * surface (central island, 4 satellites, or 4 arched Light Bridges).
 */
function sampleOrbitGround(x: number, z: number): { walkable: boolean; y: number } {
  const distOrigin = Math.hypot(x, z);

  // Core Island (avoid stepping straight into central water basin r < 3.0)
  if (distOrigin <= 8.65) {
    return { walkable: distOrigin >= 3.05, y: 0.58 };
  }

  // Satellite Islands & their Light Bridges
  for (const anchor of Object.values(ISLAND_ANCHORS)) {
    if (!anchor.bridgeDir) continue;

    const dSat = Math.hypot(x - anchor.center.x, z - anchor.center.y);
    if (dSat <= anchor.walkRadius) {
      return { walkable: true, y: anchor.baseY };
    }

    const along = x * anchor.bridgeDir.x + z * anchor.bridgeDir.y;
    const perp = Math.abs(-x * anchor.bridgeDir.y + z * anchor.bridgeDir.x);
    if (along >= BRIDGE_START - 0.6 && along <= BRIDGE_END + 0.6 && perp <= 1.22) {
      const u = THREE.MathUtils.clamp(
        (along - BRIDGE_START) / (BRIDGE_END - BRIDGE_START),
        0,
        1,
      );
      return { walkable: true, y: evaluateBridgeY(u, anchor.bridgeEndY) };
    }
  }

  return { walkable: false, y: 0.58 };
}

function sampleLayerGround(
  layer: WorldLayer,
  x: number,
  z: number,
): { walkable: boolean; y: number } {
  if (layer === 'main-world') {
    return sampleOrbitGround(x, z);
  }
  if (layer === 'branch-world') {
    // Lembah Lentera stone terrace + wooden lantern pier
    const onTerrace = Math.hypot(x, z - 8.5) <= 5.4;
    const onPier = Math.abs(x) <= 1.35 && z >= -11.8 && z <= 6.2;
    const onTip = Math.hypot(x, z + 11.4) <= 3.2;
    if (onTerrace) return { walkable: true, y: 0.72 };
    if (onPier || onTip) return { walkable: true, y: 0.74 };
    return { walkable: false, y: 0.74 };
  }
  // Layer 3: Ruang Bintang Mini compact crystal hexagon (avoid central desk r < 1.3)
  const r = Math.hypot(x, z);
  return { walkable: r <= 3.9 && r >= 1.32, y: 0.02 };
}

export class CharacterController {
  readonly position = new THREE.Vector3(0, 0.58, 4.6);
  yaw = 0;

  private layer: WorldLayer = 'main-world';
  private waypoints: THREE.Vector2[] = [];
  private arrivalYaw: number | null = null;
  private arrivalPoseCallback: ((pose: AvatarPose) => void) | null = null;
  private pendingArrivalPose: AvatarPose | null = null;
  private readonly keysPressed = new Set<string>();
  private currentSpeedRatio = 0;
  private readonly walkSpeed = 6.2;
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpMove = new THREE.Vector3();

  constructor(onArrivalPose: (pose: AvatarPose) => void) {
    this.arrivalPoseCallback = onArrivalPose;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
  }

  isMoving(): boolean {
    return this.currentSpeedRatio > 0.06;
  }

  getSpeedRatio(): number {
    return this.currentSpeedRatio;
  }

  setLayerSpawn(layer: WorldLayer): void {
    this.layer = layer;
    this.waypoints = [];
    this.arrivalYaw = null;
    this.pendingArrivalPose = null;
    this.currentSpeedRatio = 0;

    if (layer === 'main-world') {
      this.position.set(0, 0.58, 4.6);
      this.yaw = 0;
    } else if (layer === 'branch-world') {
      // Spawn on Lembah Lentera wooden pier looking toward the Retakan Portal
      this.position.set(0, 0.74, 4.6);
      this.yaw = Math.PI;
    } else {
      // Spawn beside the crystal desk in Ruang Bintang Mini
      this.position.set(1.9, 0.02, 2.0);
      this.yaw = -Math.PI * 0.75;
    }
  }

  /**
   * Immediately places the avatar right in front of the golden Cermin Kustomisasi
   * on Pulau Santai so the user gets an instant close-up mirror portrait.
   */
  snapToMirror(reduceMotion: boolean): void {
    this.layer = 'main-world';
    if (reduceMotion) {
      this.waypoints = [];
      this.position.set(29.15, 1.12, -0.68);
      this.yaw = -Math.PI * 0.16;
      this.arrivalPoseCallback?.('idle');
      return;
    }
    const dist = Math.hypot(this.position.x - 29.15, this.position.z + 0.68);
    if (dist < 10) {
      this.walkToIsland('pulau-santai-jurnal');
    } else {
      this.waypoints = [];
      this.position.set(29.15, 1.12, -0.68);
      this.yaw = -Math.PI * 0.16;
      this.arrivalPoseCallback?.('idle');
    }
  }

  /**
   * Plans a clean multi-waypoint walking path across Light Bridges to any Orbit Cakra island.
   */
  walkToIsland(targetId: OrbitIslandId): void {
    if (this.layer !== 'main-world') return;

    const target = ISLAND_ANCHORS[targetId];
    const currentIsland = this.detectCurrentOrbitIsland();
    const queue: THREE.Vector2[] = [];

    if (currentIsland === targetId) {
      queue.push(target.arrival.clone());
    } else {
      // Step 1: Exit current satellite onto Core Island via its Light Bridge
      if (currentIsland !== 'inti-cakra') {
        const cur = ISLAND_ANCHORS[currentIsland];
        if (cur.bridgeDir) {
          queue.push(cur.bridgeDir.clone().multiplyScalar(BRIDGE_END - 0.3));
          queue.push(cur.bridgeDir.clone().multiplyScalar(BRIDGE_START - 1.2));
        }
      }

      // Step 2: Skirt smoothly around central Monument (r = 5.4) toward target bridge
      if (target.bridgeDir) {
        const curAngle = Math.atan2(this.position.z, this.position.x);
        const dstAngle = Math.atan2(target.bridgeDir.y, target.bridgeDir.x);
        let diff = dstAngle - curAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;

        // Add intermediate ring waypoint if going around > 80 degrees
        if (Math.abs(diff) > 1.35) {
          const midAngle = curAngle + diff * 0.5;
          queue.push(
            new THREE.Vector2(Math.cos(midAngle) * 5.6, Math.sin(midAngle) * 5.6),
          );
        }

        queue.push(target.bridgeDir.clone().multiplyScalar(BRIDGE_START - 1.0));
        queue.push(target.bridgeDir.clone().multiplyScalar(BRIDGE_END + 0.4));
      }

      queue.push(target.arrival.clone());
    }

    this.waypoints = queue;
    this.arrivalYaw = target.arrivalFacingYaw;
    this.pendingArrivalPose = target.arrivalPose;
  }

  update(
    dt: number,
    camera: THREE.Camera,
    targetObject: THREE.Object3D,
  ): void {
    const safeDt = Math.min(0.05, dt);

    // 1. Check direct keyboard input (WASD / Arrow keys)
    const inputForward =
      (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp') ? 1 : 0) -
      (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown') ? 1 : 0);
    const inputRight =
      (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight') ? 1 : 0) -
      (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft') ? 1 : 0);

    let movedDist = 0;

    if (inputForward !== 0 || inputRight !== 0) {
      // Manual keyboard walk cancels waypoint auto-walk
      this.waypoints = [];
      this.pendingArrivalPose = null;
      this.arrivalYaw = null;

      camera.getWorldDirection(this.tmpForward);
      this.tmpForward.y = 0;
      if (this.tmpForward.lengthSq() < 0.0001) {
        this.tmpForward.set(0, 0, -1);
      } else {
        this.tmpForward.normalize();
      }
      this.tmpRight.crossVectors(this.tmpForward, THREE.Object3D.DEFAULT_UP).normalize();

      this.tmpMove
        .set(0, 0, 0)
        .addScaledVector(this.tmpForward, inputForward)
        .addScaledVector(this.tmpRight, inputRight)
        .normalize();

      const step = this.walkSpeed * safeDt;
      const nextX = this.position.x + this.tmpMove.x * step;
      const nextZ = this.position.z + this.tmpMove.z * step;
      const sample = sampleLayerGround(this.layer, nextX, nextZ);

      if (sample.walkable) {
        this.position.x = nextX;
        this.position.z = nextZ;
        this.position.y = THREE.MathUtils.lerp(this.position.y, sample.y, 0.35);
        movedDist = step;
      } else {
        // Try axis sliding along bridge rails / island rims
        const tryX = sampleLayerGround(this.layer, nextX, this.position.z);
        const tryZ = sampleLayerGround(this.layer, this.position.x, nextZ);
        if (tryX.walkable) {
          this.position.x = nextX;
          this.position.y = THREE.MathUtils.lerp(this.position.y, tryX.y, 0.35);
          movedDist = Math.abs(this.tmpMove.x * step);
        } else if (tryZ.walkable) {
          this.position.z = nextZ;
          this.position.y = THREE.MathUtils.lerp(this.position.y, tryZ.y, 0.35);
          movedDist = Math.abs(this.tmpMove.z * step);
        }
      }

      const desiredYaw = Math.atan2(this.tmpMove.x, this.tmpMove.z);
      this.yaw = lerpAngle(this.yaw, desiredYaw, Math.min(1, safeDt * 11));
    } else if (this.waypoints.length > 0) {
      // 2. Follow automated waypoint path across islands & Light Bridges
      const wp = this.waypoints[0]!;
      const dx = wp.x - this.position.x;
      const dz = wp.y - this.position.z;
      const dist = Math.hypot(dx, dz);
      const step = this.walkSpeed * 1.15 * safeDt;

      if (dist <= step + 0.12) {
        this.position.x = wp.x;
        this.position.z = wp.y;
        this.waypoints.shift();
        movedDist = dist;

        if (this.waypoints.length === 0 && this.pendingArrivalPose) {
          this.arrivalPoseCallback?.(this.pendingArrivalPose);
          this.pendingArrivalPose = null;
        }
      } else {
        const nx = dx / dist;
        const nz = dz / dist;
        this.position.x += nx * step;
        this.position.z += nz * step;
        movedDist = step;

        const desiredYaw = Math.atan2(nx, nz);
        this.yaw = lerpAngle(this.yaw, desiredYaw, Math.min(1, safeDt * 12));
      }

      const sample = sampleLayerGround(this.layer, this.position.x, this.position.z);
      this.position.y = THREE.MathUtils.lerp(this.position.y, sample.y, 0.35);
    } else if (this.arrivalYaw !== null) {
      this.yaw = lerpAngle(this.yaw, this.arrivalYaw, Math.min(1, safeDt * 6));
    }

    const instantRatio = safeDt > 0 ? Math.min(1, movedDist / (this.walkSpeed * safeDt)) : 0;
    this.currentSpeedRatio = THREE.MathUtils.lerp(
      this.currentSpeedRatio,
      instantRatio,
      Math.min(1, safeDt * 10),
    );

    targetObject.position.copy(this.position);
    targetObject.rotation.y = this.yaw;
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
  }

  private detectCurrentOrbitIsland(): OrbitIslandId {
    let best: OrbitIslandId = 'inti-cakra';
    let bestDist = Infinity;
    for (const anchor of Object.values(ISLAND_ANCHORS)) {
      const d = Math.hypot(
        this.position.x - anchor.center.x,
        this.position.z - anchor.center.y,
      );
      if (d < bestDist) {
        bestDist = d;
        best = anchor.id;
      }
    }
    return best;
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement
    ) {
      return;
    }
    if (
      event.code === 'KeyW' ||
      event.code === 'KeyA' ||
      event.code === 'KeyS' ||
      event.code === 'KeyD' ||
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight'
    ) {
      this.keysPressed.add(event.code);
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.keysPressed.delete(event.code);
  };

  private readonly handleBlur = (): void => {
    this.keysPressed.clear();
  };
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

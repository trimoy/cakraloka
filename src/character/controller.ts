import * as THREE from 'three';
import { samplePulauUtamaGround, type PulauUtamaSpot, type WorldLayer } from '@/world';
import type { AvatarPose } from './storage';

const AVATAR_RADIUS = 0.3;

function sampleLayerGround(
  layer: WorldLayer,
  x: number,
  z: number,
  currentY: number,
): { walkable: boolean; y: number } {
  if (layer === 'main-world') {
    return samplePulauUtamaGround(x, z, currentY);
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
  readonly position = new THREE.Vector3(-2.2, 1.24, 3.2);
  yaw = Math.PI;

  private layer: WorldLayer = 'main-world';
  private arrivalPoseCallback: ((pose: AvatarPose) => void) | null = null;
  private wallBoxes: THREE.Box3[] = [];
  private readonly keysPressed = new Set<string>();
  private currentSpeedRatio = 0;
  private readonly walkSpeed = 5.2;
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpMove = new THREE.Vector3();
  private mainSpawn: PulauUtamaSpot | null = null;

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

  /** Axis-aligned wall boxes of Pulau Utama (from estate cameraColliders). */
  setWallBoxes(boxes: THREE.Box3[]): void {
    this.wallBoxes = boxes;
  }

  /** Default spawn of the main world (Halaman Depan). */
  setMainSpawn(spot: PulauUtamaSpot): void {
    this.mainSpawn = spot;
    if (this.layer === 'main-world') {
      this.teleportToSpot(spot, false);
    }
  }

  setLayerSpawn(layer: WorldLayer): void {
    this.layer = layer;
    this.currentSpeedRatio = 0;

    if (layer === 'main-world') {
      if (this.mainSpawn) {
        this.teleportToSpot(this.mainSpawn, false);
      } else {
        this.position.set(-2.2, 1.24, 3.2);
        this.yaw = Math.PI;
      }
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

  /** Instantly places the avatar at a Pulau Utama spot (fast travel between rooms/levels). */
  teleportToSpot(spot: PulauUtamaSpot, applyPose = true): void {
    this.layer = 'main-world';
    this.position.set(spot.spawnPos[0], spot.spawnPos[1], spot.spawnPos[2]);
    this.yaw = spot.spawnYaw;
    this.currentSpeedRatio = 0;
    if (applyPose) {
      this.arrivalPoseCallback?.(spot.arrivalPose ?? 'idle');
    }
  }

  update(
    dt: number,
    camera: THREE.Camera,
    targetObject: THREE.Object3D,
  ): void {
    const safeDt = Math.min(0.05, dt);

    const inputForward =
      (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp') ? 1 : 0) -
      (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown') ? 1 : 0);
    const inputRight =
      (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight') ? 1 : 0) -
      (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft') ? 1 : 0);

    let movedDist = 0;

    if (inputForward !== 0 || inputRight !== 0) {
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

      if (this.canStandAt(nextX, nextZ)) {
        this.applyStep(nextX, nextZ);
        movedDist = step;
      } else if (this.canStandAt(nextX, this.position.z)) {
        this.applyStep(nextX, this.position.z);
        movedDist = Math.abs(this.tmpMove.x * step);
      } else if (this.canStandAt(this.position.x, nextZ)) {
        this.applyStep(this.position.x, nextZ);
        movedDist = Math.abs(this.tmpMove.z * step);
      }

      const desiredYaw = Math.atan2(this.tmpMove.x, this.tmpMove.z);
      this.yaw = lerpAngle(this.yaw, desiredYaw, Math.min(1, safeDt * 11));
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

  private canStandAt(x: number, z: number): boolean {
    const sample = sampleLayerGround(this.layer, x, z, this.position.y);
    if (!sample.walkable) return false;
    if (this.layer !== 'main-world' || this.wallBoxes.length === 0) return true;

    const footY = this.position.y;
    for (const box of this.wallBoxes) {
      if (box.max.y < footY + 0.4 || box.min.y > footY + 1.5) continue;
      const nearestX = Math.max(box.min.x, Math.min(x, box.max.x));
      const nearestZ = Math.max(box.min.z, Math.min(z, box.max.z));
      const dx = x - nearestX;
      const dz = z - nearestZ;
      if (dx * dx + dz * dz < AVATAR_RADIUS * AVATAR_RADIUS) {
        return false;
      }
    }
    return true;
  }

  private applyStep(x: number, z: number): void {
    const sample = sampleLayerGround(this.layer, x, z, this.position.y);
    this.position.x = x;
    this.position.z = z;
    this.position.y = THREE.MathUtils.lerp(this.position.y, sample.y, 0.4);
  }

  dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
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

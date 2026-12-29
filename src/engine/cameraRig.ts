import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export interface CameraPreset {
  position: [number, number, number];
  target: [number, number, number];
}

export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;

  private animating = false;
  private animStartMs = 0;
  private animDurationMs = 950;
  private readonly fromPos = new THREE.Vector3();
  private readonly toPos = new THREE.Vector3();
  private readonly fromTarget = new THREE.Vector3();
  private readonly toTarget = new THREE.Vector3();
  private readonly prevFollowPos = new THREE.Vector3();
  private followInitialized = false;
  private collisionBoxes: THREE.Box3[] = [];
  private collisionApplied = false;
  private readonly realCamPos = new THREE.Vector3();
  private readonly collisionRay = new THREE.Ray();
  private readonly collisionDir = new THREE.Vector3();
  private readonly collisionHit = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, initialPreset: CameraPreset) {
    const aspect =
      canvas.clientWidth && canvas.clientHeight
        ? canvas.clientWidth / canvas.clientHeight
        : window.innerWidth / Math.max(1, window.innerHeight);

    this.camera = new THREE.PerspectiveCamera(
      CameraRig.computeFov(aspect),
      aspect,
      0.3,
      620,
    );
    this.camera.position.set(...initialPreset.position);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.target.set(...initialPreset.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.72;
    this.controls.zoomSpeed = 0.85;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 120;
    this.controls.minPolarAngle = 0.24;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.update();

    // Immediately yield fly-to animation if the user grabs/drags/pinches
    this.controls.addEventListener('start', () => {
      this.animating = false;
    });
  }

  private static computeFov(aspect: number): number {
    if (aspect < 0.9) {
      return Math.min(62, 44 / Math.max(0.7, aspect * 1.05));
    }
    return 44;
  }

  flyTo(preset: CameraPreset, durationMs = 950, reduceMotion = false): void {
    this.followInitialized = false;
    if (reduceMotion) {
      this.camera.position.set(...preset.position);
      this.controls.target.set(...preset.target);
      this.controls.update();
      this.animating = false;
      return;
    }

    this.fromPos.copy(this.camera.position);
    this.toPos.set(...preset.position);
    this.fromTarget.copy(this.controls.target);
    this.toTarget.set(...preset.target);
    this.animStartMs = performance.now();
    this.animDurationMs = durationMs;
    this.animating = true;
  }

  /**
   * Smoothly shifts both camera and orbit target by the avatar's delta movement
   * when Follow-Cam mode is enabled, while preserving the user's orbit angle & zoom.
   */
  followAvatar(avatarPos: THREE.Vector3, dt: number): void {
    if (this.animating) {
      this.prevFollowPos.copy(avatarPos);
      this.followInitialized = true;
      return;
    }

    const desiredTargetY = avatarPos.y + 1.35;
    if (!this.followInitialized) {
      this.prevFollowPos.copy(avatarPos);
      this.followInitialized = true;
      return;
    }

    const dx = avatarPos.x - this.prevFollowPos.x;
    const dy = avatarPos.y - this.prevFollowPos.y;
    const dz = avatarPos.z - this.prevFollowPos.z;
    this.prevFollowPos.copy(avatarPos);

    this.camera.position.x += dx;
    this.camera.position.y += dy;
    this.camera.position.z += dz;

    const damp = Math.min(1, dt * 8);
    this.controls.target.x = THREE.MathUtils.lerp(this.controls.target.x, avatarPos.x, damp);
    this.controls.target.y = THREE.MathUtils.lerp(this.controls.target.y, desiredTargetY, damp);
    this.controls.target.z = THREE.MathUtils.lerp(this.controls.target.z, avatarPos.z, damp);
  }

  resetFollowAnchor(): void {
    this.followInitialized = false;
  }

  /** Wall boxes (world-space AABB) the camera must not pass through (house interiors). */
  setCollisionBoxes(boxes: THREE.Box3[]): void {
    this.collisionBoxes = boxes;
  }

  /**
   * Pulls the camera in front of any wall between it and the orbit target for rendering.
   * Must be paired with restoreCollision() right after render so OrbitControls keeps
   * the user's real zoom distance.
   */
  applyCollision(): void {
    this.collisionApplied = false;
    if (this.collisionBoxes.length === 0 || this.animating) return;

    const target = this.controls.target;
    this.collisionDir.copy(this.camera.position).sub(target);
    const fullDist = this.collisionDir.length();
    if (fullDist < 0.6) return;
    this.collisionDir.divideScalar(fullDist);
    this.collisionRay.set(target, this.collisionDir);

    let nearest = fullDist;
    for (const box of this.collisionBoxes) {
      if (box.containsPoint(target)) continue;
      const hit = this.collisionRay.intersectBox(box, this.collisionHit);
      if (hit) {
        const d = hit.distanceTo(target);
        if (d < nearest) nearest = d;
      }
    }

    if (nearest < fullDist) {
      this.realCamPos.copy(this.camera.position);
      const safe = Math.max(0.7, nearest - 0.3);
      this.camera.position.copy(target).addScaledVector(this.collisionDir, safe);
      this.camera.updateMatrixWorld(true);
      this.collisionApplied = true;
    }
  }

  restoreCollision(): void {
    if (!this.collisionApplied) return;
    this.camera.position.copy(this.realCamPos);
    this.camera.updateMatrixWorld(true);
    this.collisionApplied = false;
  }

  resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    const aspect = width / height;
    this.camera.aspect = aspect;
    this.camera.fov = CameraRig.computeFov(aspect);
    this.camera.updateProjectionMatrix();
  }

  update(nowMs: number): void {
    if (this.animating) {
      const rawT = Math.min(1, (nowMs - this.animStartMs) / this.animDurationMs);
      const t = 1 - Math.pow(1 - rawT, 3);
      this.camera.position.lerpVectors(this.fromPos, this.toPos, t);
      this.controls.target.lerpVectors(this.fromTarget, this.toTarget, t);
      if (rawT >= 1) {
        this.animating = false;
      }
    }
    this.controls.update();
  }

  dispose(): void {
    this.controls.dispose();
  }
}

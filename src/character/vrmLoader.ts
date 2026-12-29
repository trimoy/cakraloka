import * as THREE from 'three';
import type { VRM } from '@pixiv/three-vrm';
import type { AvatarPose } from './storage';

export interface LoadedVrmAvatar {
  group: THREE.Group;
  vrm: VRM;
  update: (
    dt: number,
    elapsed: number,
    pose: AvatarPose,
    speedRatio: number,
    camera: THREE.Object3D,
    reduceMotion: boolean,
  ) => void;
  dispose: () => void;
}

/**
 * Dynamically loads GLTFLoader + @pixiv/three-vrm only when a user uploads or
 * restores a personal VRoid .vrm model, keeping initial web load ultra-light.
 */
export async function loadVrmAvatarFromBuffer(
  buffer: ArrayBuffer,
): Promise<LoadedVrmAvatar> {
  const [{ GLTFLoader }, { VRMLoaderPlugin, VRMUtils }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'),
    import('@pixiv/three-vrm'),
  ]);

  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));

  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  const objectUrl = URL.createObjectURL(blob);

  let vrm: VRM;
  try {
    const gltf = await loader.loadAsync(objectUrl);
    const parsedVrm = gltf.userData.vrm as VRM | undefined;
    if (!parsedVrm) {
      throw new Error('File yang diunggah tidak berisi data karakter VRM yang valid.');
    }
    vrm = parsedVrm;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }

  // Normalize VRM 0.x facing (+Z forward) and optimize scene graph
  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  VRMUtils.combineSkeletons(vrm.scene);
  VRMUtils.rotateVRM0(vrm);

  vrm.scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.frustumCulled = false;
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  // Normalize visual height to ~1.68 world units to match Orbit Cakra scale
  const bounds = new THREE.Box3().setFromObject(vrm.scene);
  const rawHeight = Math.max(0.4, bounds.max.y - bounds.min.y);
  const scale = 1.68 / rawHeight;
  vrm.scene.scale.setScalar(scale);
  vrm.scene.position.y = -bounds.min.y * scale;

  const group = new THREE.Group();
  group.name = 'LoadedVrmAvatar';
  group.add(vrm.scene);

  const restHipsY = vrm.humanoid?.getNormalizedBoneNode('hips')?.position.y ?? 0;
  let nextBlinkAt = 2.8;

  return {
    group,
    vrm,
    update(dt, elapsed, pose, speedRatio, camera, reduceMotion) {
      const m = reduceMotion ? 0 : 1;
      const damp = Math.min(1, dt * 10);

      // Attach camera to VRM LookAt when available
      if (vrm.lookAt) {
        vrm.lookAt.target = pose === 'walk' ? null : camera;
      }

      // Natural blinking via VRM Expression Manager
      if (vrm.expressionManager) {
        let blinkWeight = 0;
        if (!reduceMotion && elapsed >= nextBlinkAt) {
          const age = elapsed - nextBlinkAt;
          if (age < 0.14) {
            blinkWeight = Math.sin((age / 0.14) * Math.PI);
          } else {
            nextBlinkAt = elapsed + 3.5 + (elapsed % 2.4);
          }
        }
        vrm.expressionManager.setValue('blink', blinkWeight);
      }

      // Procedural humanoid pose & walk-cycle bones
      const h = vrm.humanoid;
      if (h) {
        const hips = h.getNormalizedBoneNode('hips');
        const spine = h.getNormalizedBoneNode('spine');
        const lUpperArm = h.getNormalizedBoneNode('leftUpperArm');
        const rUpperArm = h.getNormalizedBoneNode('rightUpperArm');
        const lUpperLeg = h.getNormalizedBoneNode('leftUpperLeg');
        const rUpperLeg = h.getNormalizedBoneNode('rightUpperLeg');
        const lLowerLeg = h.getNormalizedBoneNode('leftLowerLeg');
        const rLowerLeg = h.getNormalizedBoneNode('rightLowerLeg');

        let hipsOffset = 0;
        let spineX = 0;
        let lArmZ = 1.15;
        let rArmZ = -1.15;
        let lArmX = 0;
        let rArmX = 0;
        let lLegX = 0;
        let rLegX = 0;
        let lKneeX = 0;
        let rKneeX = 0;

        if (pose === 'walk' && speedRatio > 0.05) {
          const stride = elapsed * 8.2;
          const swing = Math.sin(stride) * 0.55 * speedRatio * m;
          hipsOffset = Math.abs(Math.cos(stride)) * 0.045 * speedRatio * m;
          spineX = 0.08 * speedRatio;
          lLegX = swing;
          rLegX = -swing;
          lKneeX = Math.max(0, -swing) * 0.55;
          rKneeX = Math.max(0, swing) * 0.55;
          lArmX = -swing * 0.7;
          rArmX = swing * 0.7;
        } else if (pose === 'sit-study') {
          hipsOffset = -0.34;
          spineX = 0.14;
          lLegX = -1.35;
          rLegX = -1.35;
          lKneeX = 1.25;
          rKneeX = 1.25;
          lArmZ = 0.9;
          rArmZ = -0.9;
          lArmX = -0.58;
          rArmX = -0.66;
        } else if (pose === 'relax') {
          hipsOffset = -0.36;
          spineX = -0.06;
          lLegX = -1.38;
          rLegX = -1.24;
          lKneeX = 1.15;
          rKneeX = 1.05;
          lArmZ = 1.05;
          rArmZ = -1.05;
        } else if (pose === 'wave') {
          rArmZ = -0.2 + Math.sin(elapsed * 6.2) * 0.25 * m;
          rArmX = -2.35;
        } else {
          hipsOffset = Math.sin(elapsed * 2.0) * 0.015 * m;
          lArmZ = 1.18 + Math.sin(elapsed * 1.9) * 0.03 * m;
          rArmZ = -1.18 - Math.sin(elapsed * 1.9) * 0.03 * m;
        }

        if (hips) {
          hips.position.y = THREE.MathUtils.lerp(
            hips.position.y,
            restHipsY + hipsOffset,
            damp,
          );
        }
        if (spine) spine.rotation.x = THREE.MathUtils.lerp(spine.rotation.x, spineX, damp);
        if (lUpperArm) {
          lUpperArm.rotation.z = THREE.MathUtils.lerp(lUpperArm.rotation.z, lArmZ, damp);
          lUpperArm.rotation.x = THREE.MathUtils.lerp(lUpperArm.rotation.x, lArmX, damp);
        }
        if (rUpperArm) {
          rUpperArm.rotation.z = THREE.MathUtils.lerp(rUpperArm.rotation.z, rArmZ, damp);
          rUpperArm.rotation.x = THREE.MathUtils.lerp(rUpperArm.rotation.x, rArmX, damp);
        }
        if (lUpperLeg) lUpperLeg.rotation.x = THREE.MathUtils.lerp(lUpperLeg.rotation.x, lLegX, damp);
        if (rUpperLeg) rUpperLeg.rotation.x = THREE.MathUtils.lerp(rUpperLeg.rotation.x, rLegX, damp);
        if (lLowerLeg) lLowerLeg.rotation.x = THREE.MathUtils.lerp(lLowerLeg.rotation.x, lKneeX, damp);
        if (rLowerLeg) rLowerLeg.rotation.x = THREE.MathUtils.lerp(rLowerLeg.rotation.x, rKneeX, damp);
      }

      vrm.update(dt);
    },
    dispose() {
      VRMUtils.deepDispose(vrm.scene);
    },
  };
}

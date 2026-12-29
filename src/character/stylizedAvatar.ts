import * as THREE from 'three';
import { addAnimeOutline, createAnimeToonMaterial } from '@/engine';
import type { AvatarAppearance, AvatarPose, HeadAccessory } from './storage';

export interface StylizedAnimeAvatar {
  group: THREE.Group;
  applyAppearance: (appearance: AvatarAppearance) => void;
  update: (
    dt: number,
    elapsed: number,
    pose: AvatarPose,
    speedRatio: number,
    cameraWorldPos: THREE.Vector3,
    reduceMotion: boolean,
  ) => void;
  dispose: () => void;
}

/**
 * Handcrafted cel-shaded 2D-anime traveler avatar (~1.68 units tall),
 * ready to explore Orbit Cakra before a personal VRoid .vrm model is uploaded.
 */
export function createStylizedAnimeAvatar(
  initial: AvatarAppearance,
): StylizedAnimeAvatar {
  const group = new THREE.Group();
  group.name = 'StylizedAnimeAvatar';

  const disposables: Array<{ dispose: () => void }> = [];

  // Dynamic customizable cel-shaded materials
  const skinMat = createAnimeToonMaterial({ color: '#ffe5d4', steps: 3 });
  const blushMat = createAnimeToonMaterial({
    color: '#ff9eb5',
    transparent: true,
    opacity: 0.48,
    steps: 3,
  });
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const eyeIrisMat = createAnimeToonMaterial({ color: '#2b3975', steps: 3 });
  const eyeSparkleMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const hairMat = createAnimeToonMaterial({ color: initial.hairColor, steps: 4 });
  const outfitMat = createAnimeToonMaterial({ color: initial.outfitColor, steps: 4 });
  const innerShirtMat = createAnimeToonMaterial({ color: '#f7f2e8', steps: 3 });
  const accentMat = createAnimeToonMaterial({
    color: initial.accentColor,
    emissive: initial.accentColor,
    emissiveIntensity: 0.16,
    steps: 4,
  });
  const bootMat = createAnimeToonMaterial({ color: '#47363a', steps: 3 });
  const pantsMat = createAnimeToonMaterial({ color: '#2a2e47', steps: 3 });
  const auraRingMat = new THREE.MeshBasicMaterial({
    color: initial.accentColor,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  disposables.push(
    skinMat,
    blushMat,
    eyeWhiteMat,
    eyeIrisMat,
    eyeSparkleMat,
    hairMat,
    outfitMat,
    innerShirtMat,
    accentMat,
    bootMat,
    pantsMat,
    auraRingMat,
  );

  // Subtle compass halo beneath feet so avatar is easily spotted from panoramic view
  const auraGeo = new THREE.RingGeometry(0.42, 0.54, 28);
  auraGeo.rotateX(-Math.PI / 2);
  const auraRing = new THREE.Mesh(auraGeo, auraRingMat);
  auraRing.position.y = 0.03;
  group.add(auraRing);
  disposables.push(auraGeo);

  // Root body pivot (vertical offset adjusted smoothly when sitting/walking)
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  // -------------------------------------------------------------------------
  // Legs (articulated at hip joints)
  // -------------------------------------------------------------------------
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.13, 0.66, 0);

    const legGeo = new THREE.CapsuleGeometry(0.085, 0.36, 6, 10);
    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.y = -0.24;
    leg.castShadow = true;
    addAnimeOutline(leg, 1.07);
    hip.add(leg);

    const bootGeo = new THREE.BoxGeometry(0.16, 0.18, 0.24);
    const boot = new THREE.Mesh(bootGeo, bootMat);
    boot.position.set(0, -0.54, 0.04);
    boot.castShadow = true;
    addAnimeOutline(boot, 1.06);
    hip.add(boot);

    disposables.push(legGeo, bootGeo);
    return hip;
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyRoot.add(leftLeg, rightLeg);

  // -------------------------------------------------------------------------
  // Torso, Traveler Haori Cloak & Flowing Scarf
  // -------------------------------------------------------------------------
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.66;
  bodyRoot.add(torsoGroup);

  const chestGeo = new THREE.CylinderGeometry(0.18, 0.23, 0.46, 12);
  const chest = new THREE.Mesh(chestGeo, innerShirtMat);
  chest.position.y = 0.24;
  chest.castShadow = true;
  torsoGroup.add(chest);

  // Flared anime traveler coat / haori
  const coatGeo = new THREE.CylinderGeometry(0.22, 0.36, 0.56, 14, 1, false);
  const coat = new THREE.Mesh(coatGeo, outfitMat);
  coat.position.y = 0.16;
  coat.castShadow = true;
  addAnimeOutline(coat, 1.045);
  torsoGroup.add(coat);

  // Waist sash accent
  const sashGeo = new THREE.TorusGeometry(0.245, 0.04, 8, 22);
  sashGeo.rotateX(Math.PI / 2);
  const sash = new THREE.Mesh(sashGeo, accentMat);
  sash.position.y = 0.17;
  torsoGroup.add(sash);

  // Neck scarf collar + fluttering back ribbon tails
  const collarGeo = new THREE.TorusGeometry(0.175, 0.055, 8, 20);
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, accentMat);
  collar.position.y = 0.48;
  addAnimeOutline(collar, 1.06);
  torsoGroup.add(collar);

  const scarfTailPivot = new THREE.Group();
  scarfTailPivot.position.set(0, 0.45, -0.17);
  const tailGeo = new THREE.BoxGeometry(0.12, 0.42, 0.04);
  const tailL = new THREE.Mesh(tailGeo, accentMat);
  tailL.position.set(-0.07, -0.18, -0.04);
  tailL.rotation.set(0.22, 0, -0.14);
  const tailR = new THREE.Mesh(tailGeo, accentMat);
  tailR.position.set(0.07, -0.22, -0.06);
  tailR.rotation.set(0.28, 0, 0.16);
  scarfTailPivot.add(tailL, tailR);
  torsoGroup.add(scarfTailPivot);

  disposables.push(chestGeo, coatGeo, sashGeo, collarGeo, tailGeo);

  // -------------------------------------------------------------------------
  // Arms (articulated at shoulder joints)
  // -------------------------------------------------------------------------
  const makeArm = (side: -1 | 1): THREE.Group => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.27, 0.44, 0);

    const sleeveGeo = new THREE.CapsuleGeometry(0.078, 0.28, 6, 10);
    const sleeve = new THREE.Mesh(sleeveGeo, outfitMat);
    sleeve.position.y = -0.18;
    sleeve.castShadow = true;
    addAnimeOutline(sleeve, 1.07);
    shoulder.add(sleeve);

    const handGeo = new THREE.SphereGeometry(0.068, 10, 10);
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.y = -0.37;
    shoulder.add(hand);

    disposables.push(sleeveGeo, handGeo);
    return shoulder;
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torsoGroup.add(leftArm, rightArm);

  // -------------------------------------------------------------------------
  // Head, Anime Eyes (Blinking), Layered Hair & Switchable Accessories
  // -------------------------------------------------------------------------
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.56;
  torsoGroup.add(headPivot);

  const headGeo = new THREE.SphereGeometry(0.29, 20, 16);
  headGeo.scale(1.0, 1.04, 0.96);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.position.y = 0.22;
  head.castShadow = true;
  addAnimeOutline(head, 1.04);
  headPivot.add(head);

  // Expressive anime eyes (scaled on Y during blinks)
  const eyesGroup = new THREE.Group();
  eyesGroup.position.set(0, 0.21, 0.245);
  const eyeBgGeo = new THREE.CircleGeometry(0.056, 14);
  const irisGeo = new THREE.CircleGeometry(0.044, 14);
  const sparkleGeo = new THREE.CircleGeometry(0.016, 10);
  const blushGeo = new THREE.CircleGeometry(0.042, 12);

  for (const side of [-1, 1]) {
    const eyeBg = new THREE.Mesh(eyeBgGeo, eyeWhiteMat);
    eyeBg.position.set(side * 0.1, 0, 0);
    eyeBg.scale.set(0.95, 1.15, 1);

    const iris = new THREE.Mesh(irisGeo, eyeIrisMat);
    iris.position.set(side * 0.1, -0.004, 0.004);
    iris.scale.set(0.95, 1.15, 1);

    const sparkle = new THREE.Mesh(sparkleGeo, eyeSparkleMat);
    sparkle.position.set(side * 0.1 + 0.014, 0.02, 0.008);

    const blush = new THREE.Mesh(blushGeo, blushMat);
    blush.position.set(side * 0.155, -0.068, -0.012);
    blush.scale.set(1.25, 0.65, 1);

    eyesGroup.add(eyeBg, iris, sparkle, blush);
  }
  headPivot.add(eyesGroup);

  // Layered anime hair crown, bangs, side locks, back hair, and ahoge
  const hairCrownGeo = new THREE.SphereGeometry(0.315, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64);
  const hairCrown = new THREE.Mesh(hairCrownGeo, hairMat);
  hairCrown.position.set(0, 0.25, -0.02);
  hairCrown.castShadow = true;
  addAnimeOutline(hairCrown, 1.045);
  headPivot.add(hairCrown);

  const backHairGeo = new THREE.CapsuleGeometry(0.24, 0.24, 6, 12);
  const backHair = new THREE.Mesh(backHairGeo, hairMat);
  backHair.position.set(0, 0.08, -0.14);
  backHair.scale.set(1.18, 1.0, 0.72);
  backHair.castShadow = true;
  addAnimeOutline(backHair, 1.045);
  headPivot.add(backHair);

  const bangGeo = new THREE.ConeGeometry(0.072, 0.145, 5);
  bangGeo.rotateX(Math.PI);
  for (const [bx, bz, rotZ] of [
    [-0.14, 0.25, 0.22],
    [-0.04, 0.275, 0.06],
    [0.06, 0.275, -0.08],
    [0.16, 0.24, -0.24],
  ]) {
    const bang = new THREE.Mesh(bangGeo, hairMat);
    bang.position.set(bx!, 0.385, bz!);
    bang.rotation.z = rotZ!;
    headPivot.add(bang);
  }

  const sideLockGeo = new THREE.CapsuleGeometry(0.065, 0.22, 5, 8);
  for (const side of [-1, 1]) {
    const lock = new THREE.Mesh(sideLockGeo, hairMat);
    lock.position.set(side * 0.25, 0.12, 0.11);
    lock.rotation.z = side * 0.12;
    headPivot.add(lock);
  }

  // Cute anime ahoge hair tuft on top
  const ahogeGeo = new THREE.ConeGeometry(0.04, 0.18, 5);
  const ahoge = new THREE.Mesh(ahogeGeo, hairMat);
  ahoge.position.set(0.03, 0.61, 0.02);
  ahoge.rotation.z = -0.35;
  headPivot.add(ahoge);

  // Switchable Head Accessories
  const accessoryGroups: Record<Exclude<HeadAccessory, 'none'>, THREE.Group> = {
    star: new THREE.Group(),
    ribbon: new THREE.Group(),
    hat: new THREE.Group(),
  };

  // 1. Star Hairpin / Cakra Crest
  const starGeo = new THREE.OctahedronGeometry(0.09, 0);
  const starClip = new THREE.Mesh(starGeo, accentMat);
  starClip.position.set(0.24, 0.43, 0.16);
  starClip.scale.set(1.15, 1.15, 0.45);
  addAnimeOutline(starClip, 1.08);
  accessoryGroups.star.add(starClip);

  // 2. Twin Silk Ribbon Bow
  const bowGeo = new THREE.ConeGeometry(0.085, 0.18, 5);
  const bowL = new THREE.Mesh(bowGeo, accentMat);
  bowL.position.set(-0.22, 0.45, -0.02);
  bowL.rotation.z = 1.05;
  const bowR = new THREE.Mesh(bowGeo, accentMat);
  bowR.position.set(0.22, 0.45, -0.02);
  bowR.rotation.z = -1.05;
  accessoryGroups.ribbon.add(bowL, bowR);

  // 3. Ghibli Traveler Beret Hat
  const beretGeo = new THREE.CylinderGeometry(0.32, 0.35, 0.14, 16);
  const beret = new THREE.Mesh(beretGeo, outfitMat);
  beret.position.set(-0.04, 0.54, -0.02);
  beret.rotation.z = 0.16;
  addAnimeOutline(beret, 1.045);
  const beretPinGeo = new THREE.OctahedronGeometry(0.06, 0);
  const beretPin = new THREE.Mesh(beretPinGeo, accentMat);
  beretPin.position.set(0.14, 0.57, 0.24);
  accessoryGroups.hat.add(beret, beretPin);

  headPivot.add(accessoryGroups.star, accessoryGroups.ribbon, accessoryGroups.hat);

  disposables.push(
    headGeo,
    eyeBgGeo,
    irisGeo,
    sparkleGeo,
    blushGeo,
    hairCrownGeo,
    backHairGeo,
    bangGeo,
    sideLockGeo,
    ahogeGeo,
    starGeo,
    bowGeo,
    beretGeo,
    beretPinGeo,
  );

  const applyAppearance = (appearance: AvatarAppearance): void => {
    hairMat.color.set(appearance.hairColor);
    outfitMat.color.set(appearance.outfitColor);
    accentMat.color.set(appearance.accentColor);
    accentMat.emissive.set(appearance.accentColor);
    auraRingMat.color.set(appearance.accentColor);

    accessoryGroups.star.visible = appearance.accessory === 'star';
    accessoryGroups.ribbon.visible = appearance.accessory === 'ribbon';
    accessoryGroups.hat.visible = appearance.accessory === 'hat';
    ahoge.visible = appearance.accessory !== 'hat';
  };
  applyAppearance(initial);

  // Blinking & LookAt helper state
  let nextBlinkAt = 2.6;
  const localLook = new THREE.Vector3();

  return {
    group,
    applyAppearance,
    update(dt, elapsed, pose, speedRatio, cameraWorldPos, reduceMotion) {
      const m = reduceMotion ? 0 : 1;
      const damp = Math.min(1, dt * 10);

      // Periodic natural anime eye blink (~0.14s blink every 3.5-5.5s)
      if (!reduceMotion && elapsed >= nextBlinkAt) {
        const blinkAge = elapsed - nextBlinkAt;
        if (blinkAge < 0.14) {
          const closed = Math.sin((blinkAge / 0.14) * Math.PI);
          eyesGroup.scale.y = Math.max(0.08, 1 - closed * 0.92);
        } else {
          eyesGroup.scale.y = 1;
          nextBlinkAt = elapsed + 3.4 + (elapsed % 2.4);
        }
      } else {
        eyesGroup.scale.y = 1;
      }

      // Target joint angles by active pose
      let targetBodyY = 0;
      let targetTorsoX = 0;
      let targetLeftLegX = 0;
      let targetRightLegX = 0;
      let targetLeftArmX = 0;
      let targetRightArmX = 0;
      let targetLeftArmZ = 0.14;
      let targetRightArmZ = -0.14;

      if (pose === 'walk' && speedRatio > 0.05) {
        const stride = elapsed * 8.4;
        const swing = Math.sin(stride) * 0.62 * speedRatio * m;
        targetBodyY = Math.abs(Math.cos(stride)) * 0.065 * speedRatio * m;
        targetTorsoX = 0.08 * speedRatio;
        targetLeftLegX = swing;
        targetRightLegX = -swing;
        targetLeftArmX = -swing * 0.82;
        targetRightArmX = swing * 0.82;
      } else if (pose === 'sit-study') {
        targetBodyY = -0.26;
        targetTorsoX = 0.14;
        targetLeftLegX = -1.25;
        targetRightLegX = -1.25;
        targetLeftArmX = -0.68;
        targetRightArmX = -0.78 + Math.sin(elapsed * 2.2) * 0.06 * m;
        targetLeftArmZ = 0.05;
        targetRightArmZ = -0.05;
      } else if (pose === 'relax') {
        targetBodyY = -0.28;
        targetTorsoX = -0.08;
        targetLeftLegX = -1.32;
        targetRightLegX = -1.18;
        targetLeftArmX = 0.25;
        targetRightArmX = 0.25;
        targetLeftArmZ = 0.28;
        targetRightArmZ = -0.28;
      } else if (pose === 'wave') {
        targetBodyY = Math.sin(elapsed * 2.4) * 0.025 * m;
        targetRightArmX = -2.45;
        targetRightArmZ = -0.45 + Math.sin(elapsed * 6.5) * 0.28 * m;
        targetLeftArmZ = 0.18;
      } else {
        // Gentle idle breathing
        targetBodyY = Math.sin(elapsed * 2.1) * 0.022 * m;
        targetLeftArmZ = 0.14 + Math.sin(elapsed * 1.9) * 0.03 * m;
        targetRightArmZ = -0.14 - Math.sin(elapsed * 1.9) * 0.03 * m;
      }

      bodyRoot.position.y = THREE.MathUtils.lerp(bodyRoot.position.y, targetBodyY, damp);
      torsoGroup.rotation.x = THREE.MathUtils.lerp(torsoGroup.rotation.x, targetTorsoX, damp);
      leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, targetLeftLegX, damp);
      rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, targetRightLegX, damp);
      leftArm.rotation.x = THREE.MathUtils.lerp(leftArm.rotation.x, targetLeftArmX, damp);
      rightArm.rotation.x = THREE.MathUtils.lerp(rightArm.rotation.x, targetRightArmX, damp);
      leftArm.rotation.z = THREE.MathUtils.lerp(leftArm.rotation.z, targetLeftArmZ, damp);
      rightArm.rotation.z = THREE.MathUtils.lerp(rightArm.rotation.z, targetRightArmZ, damp);

      // Gentle scarf wind flutter + aura rotation
      scarfTailPivot.rotation.x =
        (0.15 + speedRatio * 0.45 + Math.sin(elapsed * 3.1) * 0.12) * m;
      auraRing.rotation.z = elapsed * 0.35 * m;

      // Subtle camera LookAt when idle/waving (clamped nicely so head never twists backward)
      let targetHeadY = 0;
      let targetHeadX = 0;
      if (pose !== 'walk' && pose !== 'sit-study') {
        localLook.copy(cameraWorldPos);
        group.worldToLocal(localLook);
        if (localLook.z > 0.2) {
          targetHeadY = THREE.MathUtils.clamp(
            Math.atan2(localLook.x, localLook.z),
            -0.52,
            0.52,
          );
          targetHeadX = THREE.MathUtils.clamp(
            -Math.atan2(localLook.y - 1.45, Math.hypot(localLook.x, localLook.z)) * 0.5,
            -0.24,
            0.22,
          );
        }
      }
      headPivot.rotation.y = THREE.MathUtils.lerp(headPivot.rotation.y, targetHeadY, damp * 0.65);
      headPivot.rotation.x = THREE.MathUtils.lerp(headPivot.rotation.x, targetHeadX, damp * 0.65);
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

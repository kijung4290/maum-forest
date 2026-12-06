import * as THREE from 'three';
import { AnimalSpecies, Person } from '../types/case';
import { ANIMAL_SPECIES_META } from '../utils/constants';
import { VillagerAgent } from './simulation';
import { createPaperClayMaterial } from './clayMaterial';

export interface Character3DRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  tailGroup: THREE.Group;
  leftEye: THREE.Group;
  rightEye: THREE.Group;
  clientLeaf?: THREE.Group;
  halo?: THREE.Mesh;
  selectionRing: THREE.Mesh;
  appearanceKey: string;
  currentYaw: number;
}

export function getCharacterAppearanceKey(person: Person): string {
  const ageGroup =
    person.age !== undefined && person.age >= 65
      ? 'senior'
      : person.age !== undefined && person.age <= 14
        ? 'child'
        : 'adult';
  return [
    person.species,
    person.furColor,
    person.shirtColor,
    ageGroup,
    person.isClient ? 'ct' : 'std',
    person.isDeceased ? 'dec' : 'liv',
  ].join('|');
}

function makeClayMat(
  color: string | number,
  opts?: {
    roughness?: number;
    metalness?: number;
    bumpScale?: number;
    chalkMix?: number;
    transparent?: boolean;
    opacity?: number;
    emissive?: string | number;
    emissiveIntensity?: number;
    useClayTexture?: boolean;
  }
) {
  return createPaperClayMaterial(color, {
    roughness: opts?.roughness ?? 0.94,
    metalness: opts?.metalness ?? 0.0,
    bumpScale: opts?.bumpScale ?? 0.038,
    chalkMix: opts?.chalkMix ?? 0.13,
    transparent: opts?.transparent,
    opacity: opts?.opacity,
    emissive: opts?.emissive,
    emissiveIntensity: opts?.emissiveIntensity,
    useClayTexture: opts?.useClayTexture ?? true,
  });
}

function shadeHex(hex: string, factor: number): THREE.Color {
  const c = new THREE.Color(hex);
  if (factor >= 1) {
    c.lerp(new THREE.Color('#FFFFFF'), Math.min(1, factor - 1));
  } else {
    c.multiplyScalar(Math.max(0, factor));
  }
  return c;
}

function addSpeciesDetails(
  species: AnimalSpecies,
  headGroup: THREE.Group,
  tailGroup: THREE.Group,
  furColor: string,
  accentColor: string,
  opacity: number
) {
  const isTransparent = opacity < 1;
  const furMat = makeClayMat(furColor, { transparent: isTransparent, opacity });
  const accentMat = makeClayMat(accentColor, { transparent: isTransparent, opacity });
  const pinkMat = makeClayMat('#F7B4C4', { roughness: 0.8, transparent: isTransparent, opacity });
  const creamMat = makeClayMat('#FFF5E6', { roughness: 0.82, transparent: isTransparent, opacity });
  const darkMat = makeClayMat('#352B24', { roughness: 0.3, transparent: isTransparent, opacity });
  const orangeMat = makeClayMat('#F49B38', { roughness: 0.55, transparent: isTransparent, opacity });

  // Default cute little nose helper
  const addNose = (y = -0.02, z = 0.42, size = 0.055, mat = darkMat) => {
    const nose = new THREE.Mesh(new THREE.SphereGeometry(size, 14, 12), mat);
    nose.scale.set(1.25, 0.88, 0.85);
    nose.position.set(0, y, z);
    headGroup.add(nose);
  };

  // Default snout helper
  const addMuzzle = (y = -0.08, z = 0.34, rx = 0.17, ry = 0.13, rz = 0.13, mat = creamMat) => {
    const muzzle = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 14), mat);
    muzzle.scale.set(rx, ry, rz);
    muzzle.position.set(0, y, z);
    headGroup.add(muzzle);
  };

  switch (species) {
    case 'dog': {
      // Floppy rounded ears
      [-1, 1].forEach((side) => {
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.22, 8, 12), accentMat);
        ear.position.set(side * 0.42, 0.04, 0.02);
        ear.rotation.z = side * 0.34;
        ear.rotation.x = 0.14;
        ear.castShadow = true;
        headGroup.add(ear);
      });
      addMuzzle(-0.08, 0.34, 0.19, 0.13, 0.14, creamMat);
      addNose(-0.02, 0.46, 0.058, darkMat);
      // Wagging tail
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.18, 6, 10), accentMat);
      tail.position.set(0, 0.07, -0.08);
      tail.rotation.x = -0.75;
      tailGroup.add(tail);
      break;
    }

    case 'cat': {
      // Pointed ears + pink inner triangles
      [-1, 1].forEach((side) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.3, 12), furMat);
        ear.position.set(side * 0.27, 0.38, 0.0);
        ear.rotation.z = -side * 0.28;
        ear.castShadow = true;
        headGroup.add(ear);

        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.19, 10), pinkMat);
        inner.position.set(side * 0.27, 0.36, 0.05);
        inner.rotation.z = -side * 0.28;
        headGroup.add(inner);

        // Whiskers
        [-0.04, 0.03].forEach((wy) => {
          const w = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6), darkMat);
          w.rotation.z = Math.PI / 2 + side * (wy * 2);
          w.position.set(side * 0.36, -0.07 + wy, 0.28);
          headGroup.add(w);
        });
      });
      addMuzzle(-0.09, 0.35, 0.14, 0.09, 0.09, creamMat);
      addNose(-0.04, 0.43, 0.042, pinkMat);
      // Graceful upright tail
      const tail1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.24, 6, 10), furMat);
      tail1.position.set(0, 0.12, -0.1);
      tail1.rotation.x = -0.55;
      tailGroup.add(tail1);
      const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), accentMat);
      tailTip.position.set(0, 0.26, -0.18);
      tailGroup.add(tailTip);
      break;
    }

    case 'bear': {
      // Plump round ears
      [-1, 1].forEach((side) => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), furMat);
        ear.scale.set(1, 1, 0.65);
        ear.position.set(side * 0.33, 0.35, 0.0);
        ear.castShadow = true;
        headGroup.add(ear);

        const inner = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), creamMat);
        inner.scale.set(1, 1, 0.4);
        inner.position.set(side * 0.33, 0.35, 0.07);
        headGroup.add(inner);
      });
      addMuzzle(-0.08, 0.35, 0.19, 0.14, 0.14, creamMat);
      addNose(-0.02, 0.47, 0.06, darkMat);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 12), furMat);
      pom.position.set(0, 0.03, -0.07);
      tailGroup.add(pom);
      break;
    }

    case 'rabbit': {
      // Tall cute bunny ears (one playfully slightly tilted!)
      [-1, 1].forEach((side) => {
        const earPivot = new THREE.Group();
        earPivot.position.set(side * 0.19, 0.4, 0.0);
        earPivot.rotation.z = side === 1 ? -0.22 : 0.1;
        earPivot.rotation.x = side === 1 ? 0.15 : 0.04;

        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.38, 10, 14), furMat);
        ear.scale.set(1, 1, 0.58);
        ear.position.set(0, 0.24, 0);
        ear.castShadow = true;
        earPivot.add(ear);

        const inner = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.28, 8, 10), pinkMat);
        inner.scale.set(1, 1, 0.35);
        inner.position.set(0, 0.23, 0.045);
        earPivot.add(inner);

        headGroup.add(earPivot);
      });
      addMuzzle(-0.09, 0.36, 0.13, 0.09, 0.09, creamMat);
      addNose(-0.04, 0.44, 0.045, pinkMat);
      const cotton = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), creamMat);
      cotton.position.set(0, 0.04, -0.09);
      tailGroup.add(cotton);
      break;
    }

    case 'fox': {
      // Large pointed ears with dark tips
      [-1, 1].forEach((side) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.38, 12), furMat);
        ear.position.set(side * 0.29, 0.41, 0.0);
        ear.rotation.z = -side * 0.3;
        ear.castShadow = true;
        headGroup.add(ear);

        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 10), darkMat);
        tip.position.set(side * 0.34, 0.54, 0.0);
        tip.rotation.z = -side * 0.3;
        headGroup.add(tip);

        const inner = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.22, 10), creamMat);
        inner.position.set(side * 0.28, 0.37, 0.06);
        inner.rotation.z = -side * 0.3;
        headGroup.add(inner);

        // White cheek tufts
        const cheekTuft = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 12), creamMat);
        cheekTuft.scale.set(1.15, 0.72, 0.7);
        cheekTuft.position.set(side * 0.24, -0.14, 0.22);
        headGroup.add(cheekTuft);
      });
      // Tapered fox snout
      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.3, 14), creamMat);
      snout.rotation.x = Math.PI / 2;
      snout.position.set(0, -0.08, 0.44);
      headGroup.add(snout);
      addNose(-0.08, 0.59, 0.052, darkMat);

      // Bushy white-tipped tail
      const fTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.28, 10, 14), furMat);
      fTail.position.set(0, 0.12, -0.18);
      fTail.rotation.x = -0.9;
      tailGroup.add(fTail);
      const fTip = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), creamMat);
      fTip.position.set(0, 0.24, -0.34);
      tailGroup.add(fTip);
      break;
    }

    case 'squirrel': {
      // Perky rounded-pointed ears
      [-1, 1].forEach((side) => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), furMat);
        ear.scale.set(0.85, 1.25, 0.6);
        ear.position.set(side * 0.29, 0.37, 0.0);
        ear.rotation.z = -side * 0.2;
        ear.castShadow = true;
        headGroup.add(ear);
      });
      addMuzzle(-0.09, 0.36, 0.15, 0.11, 0.1, creamMat);
      addNose(-0.04, 0.45, 0.045, darkMat);
      // Giant adorable curly squirrel tail!
      const bigTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.36, 12, 16), furMat);
      bigTail.position.set(0, 0.32, -0.22);
      bigTail.rotation.x = -0.3;
      bigTail.castShadow = true;
      tailGroup.add(bigTail);
      const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.28, 10, 12), accentMat);
      stripe.position.set(0, 0.34, -0.31);
      stripe.rotation.x = -0.3;
      tailGroup.add(stripe);
      break;
    }

    case 'duck': {
      // Cute head feather tuft
      const tuft1 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 10), furMat);
      tuft1.scale.set(0.8, 1.4, 0.8);
      tuft1.position.set(-0.03, 0.45, 0.03);
      tuft1.rotation.z = 0.25;
      headGroup.add(tuft1);
      const tuft2 = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), furMat);
      tuft2.scale.set(0.8, 1.3, 0.8);
      tuft2.position.set(0.06, 0.44, 0.0);
      tuft2.rotation.z = -0.35;
      headGroup.add(tuft2);
      // Cheerful orange duck bill
      const bill = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), orangeMat);
      bill.scale.set(1.25, 0.52, 1.2);
      bill.position.set(0, -0.07, 0.44);
      headGroup.add(bill);
      // Tail feather tuft
      const dTail = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 10), furMat);
      dTail.rotation.x = -Math.PI * 0.65;
      dTail.position.set(0, 0.06, -0.12);
      tailGroup.add(dTail);
      break;
    }

    case 'deer': {
      const antlerMat = makeClayMat('#8A5D3B', { roughness: 0.72, transparent: isTransparent, opacity });
      [-1, 1].forEach((side) => {
        // Leaf-shaped deer ears
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), furMat);
        ear.scale.set(1.35, 0.65, 0.5);
        ear.position.set(side * 0.41, 0.22, -0.02);
        ear.rotation.z = side * 0.35;
        ear.castShadow = true;
        headGroup.add(ear);

        // Branching antlers
        const mainBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 0.34, 8), antlerMat);
        mainBranch.position.set(side * 0.16, 0.5, 0.0);
        mainBranch.rotation.z = -side * 0.28;
        headGroup.add(mainBranch);

        const subBranch = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.18, 8), antlerMat);
        subBranch.position.set(side * 0.26, 0.56, 0.02);
        subBranch.rotation.z = -side * 0.85;
        headGroup.add(subBranch);
      });
      // Cute cream forehead dots
      [-0.1, 0, 0.1].forEach((dx, i) => {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), creamMat);
        dot.position.set(dx, 0.26 + (i === 1 ? 0.04 : 0), 0.35);
        headGroup.add(dot);
      });
      addMuzzle(-0.08, 0.35, 0.17, 0.12, 0.13, creamMat);
      addNose(-0.02, 0.46, 0.055, darkMat);
      const deerTail = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), creamMat);
      deerTail.position.set(0, 0.04, -0.08);
      tailGroup.add(deerTail);
      break;
    }

    case 'panda': {
      const blackMat = makeClayMat('#34312E', { roughness: 0.78, transparent: isTransparent, opacity });
      [-1, 1].forEach((side) => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 14), blackMat);
        ear.scale.set(1, 1, 0.65);
        ear.position.set(side * 0.33, 0.35, 0.0);
        ear.castShadow = true;
        headGroup.add(ear);

        // Signature tilted panda eye patches
        const patch = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), blackMat);
        patch.scale.set(1.15, 0.85, 0.36);
        patch.position.set(side * 0.17, 0.04, 0.355);
        patch.rotation.z = side * 0.28;
        headGroup.add(patch);
      });
      addMuzzle(-0.09, 0.35, 0.16, 0.11, 0.1, creamMat);
      addNose(-0.04, 0.45, 0.052, blackMat);
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), blackMat);
      pom.position.set(0, 0.03, -0.07);
      tailGroup.add(pom);
      break;
    }

    case 'penguin': {
      // White face mask
      const mask = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 16), creamMat);
      mask.scale.set(0.92, 0.86, 0.55);
      mask.position.set(0, -0.03, 0.21);
      headGroup.add(mask);
      // Cute orange beak
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.18, 12), orangeMat);
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, -0.05, 0.45);
      headGroup.add(beak);
      // Small tail
      const pTail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.16, 10), furMat);
      pTail.rotation.x = -Math.PI * 0.72;
      pTail.position.set(0, 0.02, -0.1);
      tailGroup.add(pTail);
      break;
    }
  }
}

export function createCharacter3D(person: Person): Character3DRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const meta = ANIMAL_SPECIES_META[person.species];
  const isChild = person.age !== undefined && person.age <= 14;
  const isSenior = person.age !== undefined && person.age >= 65;
  const opacity = person.isDeceased ? 0.78 : 1;
  const isTransparent = opacity < 1;

  const furHex = person.species === 'panda' ? '#F8F8F6' : person.furColor || meta.defaultFur;
  const accentHex = meta.accent;
  const limbColor = person.species === 'panda' ? '#34312E' : person.species === 'duck' ? '#F49B38' : furHex;

  const furMat = makeClayMat(furHex, {
    transparent: isTransparent,
    opacity,
    emissive: person.isDeceased ? '#FFEBB8' : '#000000',
    emissiveIntensity: person.isDeceased ? 0.16 : 0,
  });
  const limbMat = makeClayMat(limbColor, { transparent: isTransparent, opacity });
  const shirtMat = makeClayMat(person.shirtColor || '#68B984', {
    roughness: 0.96,
    bumpScale: 0.042,
    transparent: isTransparent,
    opacity,
  });
  const collarMat = makeClayMat('#FAF2E3', { roughness: 0.96, transparent: isTransparent, opacity });
  const eyeMat = makeClayMat('#2F2823', {
    roughness: 0.52,
    metalness: 0.0,
    chalkMix: 0.02,
    bumpScale: 0.012,
  });
  const shineMat = new THREE.MeshBasicMaterial({ color: '#FFFDF7' });
  const blushMat = makeClayMat('#EDA1AC', {
    roughness: 0.96,
    chalkMix: 0.15,
    transparent: true,
    opacity: opacity * 0.65,
    bumpScale: 0.02,
  });

  // Ground selection & CT highlight ring
  const ringGeo = new THREE.RingGeometry(0.46, 0.58, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: person.isClient ? '#F7C948' : '#58B970',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: person.isClient ? 0.55 : 0,
  });
  const selectionRing = new THREE.Mesh(ringGeo, ringMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.03;
  root.add(selectionRing);

  // Legs (pivoted at hip y = 0.34)
  const makeLeg = (x: number) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(x, 0.34, 0);
    const legMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.1, 0.16, 8, 12),
      person.species === 'penguin' ? makeClayMat('#F49B38', { transparent: isTransparent, opacity }) : limbMat
    );
    legMesh.position.y = -0.15;
    legMesh.castShadow = true;
    legGroup.add(legMesh);
    return legGroup;
  };
  const leftLeg = makeLeg(-0.15);
  const rightLeg = makeLeg(0.15);
  bodyPivot.add(leftLeg, rightLeg);

  // Cute chubby torso wearing shirt
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.35, 0.52, 20), shirtMat);
  torso.position.y = 0.56;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Rounded belly / bottom cap so torso feels plush
  const bellyCap = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 14), shirtMat);
  bellyCap.scale.set(1, 0.45, 1);
  bellyCap.position.y = 0.34;
  bodyPivot.add(bellyCap);

  // Cute shirt collar ring
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 10, 22), collarMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.8;
  bodyPivot.add(collar);

  // Cute little button on shirt
  const btn = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), makeClayMat(shadeHex(person.shirtColor || '#68B984', 1.35).getStyle()));
  btn.position.set(0, 0.64, 0.3);
  bodyPivot.add(btn);

  // Arms (pivoted at shoulders)
  const makeArm = (side: -1 | 1) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(side * 0.32, 0.72, 0);

    const sleeve = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), shirtMat);
    sleeve.position.set(side * 0.02, -0.02, 0);
    armGroup.add(sleeve);

    const hand = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.082, 0.17, 8, 12),
      person.species === 'penguin' ? furMat : limbMat
    );
    hand.position.set(side * 0.05, -0.15, 0.02);
    hand.rotation.z = side * 0.25;
    hand.castShadow = true;
    armGroup.add(hand);
    return armGroup;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  // Tail pivot
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.38, -0.32);
  bodyPivot.add(tailGroup);

  // Head group (cute large chibi head)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.16, 0);
  bodyPivot.add(headGroup);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.43, 24, 20), furMat);
  headMesh.scale.set(1.06, 0.96, 0.98);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Eyes (with glossy white catchlights!)
  const makeEye = (side: -1 | 1) => {
    const eg = new THREE.Group();
    eg.position.set(side * 0.165, 0.05, 0.39);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 12), eyeMat);
    pupil.scale.set(0.95, 1.12, 0.75);
    eg.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.019, 8, 8), shineMat);
    glint.position.set(side * 0.014, 0.022, 0.04);
    eg.add(glint);
    return eg;
  };
  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);
  headGroup.add(leftEye, rightEye);

  // Soft rosy cheeks
  [-1, 1].forEach((side) => {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), blushMat);
    cheek.scale.set(1.2, 0.75, 0.35);
    cheek.position.set(side * 0.26, -0.06, 0.34);
    headGroup.add(cheek);
  });

  // Species-specific ears, snouts, antlers, bills & tails
  addSpeciesDetails(person.species, headGroup, tailGroup, furHex, accentHex, opacity);

  // Senior round gold wire glasses
  if (isSenior) {
    const glassMat = makeClayMat('#D6A448', { roughness: 0.28, metalness: 0.65 });
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.22,
      roughness: 0.1,
    });
    [-1, 1].forEach((side) => {
      const frame = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.013, 8, 20), glassMat);
      frame.position.set(side * 0.165, 0.05, 0.44);
      headGroup.add(frame);

      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.088, 16), lensMat);
      lens.position.set(side * 0.165, 0.05, 0.438);
      headGroup.add(lens);
    });
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.14, 6), glassMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.05, 0.44);
    headGroup.add(bridge);
  }

  // Client (CT) floating hand-molded clay sprout charm
  let clientLeaf: THREE.Group | undefined;
  if (person.isClient) {
    clientLeaf = new THREE.Group();
    clientLeaf.position.set(0, 0.7, 0);
    const leafMat = makeClayMat('#78B385', {
      roughness: 0.94,
      chalkMix: 0.16,
      emissive: '#589C68',
      emissiveIntensity: 0.12,
    });
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), leafMat);
    leaf.scale.set(1.2, 0.68, 0.42);
    leaf.rotation.z = 0.38;
    clientLeaf.add(leaf);
    const bud = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 12, 10),
      makeClayMat('#EAB96C', { roughness: 0.94, chalkMix: 0.14 })
    );
    bud.position.set(-0.08, -0.02, 0.02);
    clientLeaf.add(bud);
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.024, 0.14, 6),
      makeClayMat('#7D654E', { roughness: 0.95 })
    );
    stem.position.set(-0.07, -0.09, 0);
    stem.rotation.z = 0.45;
    clientLeaf.add(stem);
    headGroup.add(clientLeaf);
  }

  // Deceased soft golden halo
  let halo: THREE.Mesh | undefined;
  if (person.isDeceased) {
    halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.032, 10, 28),
      makeClayMat('#FFE066', {
        roughness: 0.25,
        metalness: 0.4,
        emissive: '#FFD84D',
        emissiveIntensity: 0.65,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.set(0, 0.64, 0);
    headGroup.add(halo);
  }

  // Proportions by age
  if (isChild) {
    bodyPivot.scale.set(0.84, 0.8, 0.84);
    headGroup.scale.set(1.08, 1.08, 1.08);
  } else if (isSenior) {
    bodyPivot.scale.set(0.96, 0.94, 0.96);
  }

  return {
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    tailGroup,
    leftEye,
    rightEye,
    clientLeaf,
    halo,
    selectionRing,
    appearanceKey: getCharacterAppearanceKey(person),
    currentYaw: 0,
  };
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

export function animateCharacter3D(
  rig: Character3DRig,
  agent: VillagerAgent,
  person: Person,
  time: number,
  isSelected: boolean,
  isDragged: boolean
): void {
  // 1. Target facing yaw (3D XZ plane: +X right, +Z towards camera)
  let targetYaw = agent.facing >= 0 ? 0.38 : -0.38;
  const speedSq = agent.vx * agent.vx + agent.vy * agent.vy;
  if (agent.state === 'walk' && speedSq > 4) {
    targetYaw = Math.atan2(agent.vx, agent.vy);
  } else if (agent.state === 'chat' || agent.state === 'conflict') {
    targetYaw = agent.facing >= 0 ? 0.85 : -0.85;
  } else if (agent.state === 'memorial') {
    targetYaw = Math.sin(time * 0.6 + agent.homeX) * 0.35;
  }
  rig.currentYaw = lerpAngle(rig.currentYaw, targetYaw, 0.14);
  rig.bodyPivot.rotation.y = rig.currentYaw;

  // 2. Blinking
  const eyeScaleY = agent.isBlinking ? 0.12 : 1;
  rig.leftEye.scale.y = eyeScaleY;
  rig.rightEye.scale.y = eyeScaleY;

  // 3. Body & limb animations by state
  const isWalking = agent.state === 'walk' && speedSq > 2;
  const w = agent.walkPhase;
  const bounceY = (agent.bounceOffset || 0) * 0.032;

  if (isDragged) {
    rig.bodyPivot.position.y = 0.85 + Math.sin(time * 10) * 0.06;
    rig.bodyPivot.rotation.z = Math.sin(time * 9) * 0.14;
    rig.leftLeg.rotation.x = Math.sin(time * 16) * 0.65;
    rig.rightLeg.rotation.x = -Math.sin(time * 16) * 0.65;
    rig.leftArm.rotation.z = 0.9;
    rig.rightArm.rotation.z = -0.9;
    rig.leftArm.rotation.x = 0;
    rig.rightArm.rotation.x = 0;
  } else if (person.isDeceased) {
    rig.bodyPivot.position.y = 0.32 + Math.sin(time * 2.1 + agent.homeX) * 0.14;
    rig.bodyPivot.rotation.z = Math.sin(time * 1.4) * 0.04;
    rig.leftLeg.rotation.x = 0.12;
    rig.rightLeg.rotation.x = -0.12;
    rig.leftArm.rotation.z = 0.25 + Math.sin(time * 2) * 0.08;
    rig.rightArm.rotation.z = -0.25 - Math.sin(time * 2) * 0.08;
    rig.leftArm.rotation.x = 0;
    rig.rightArm.rotation.x = 0;
  } else if (agent.state === 'conflict' || agent.shakeTimer > 0) {
    const shake = Math.sin(time * 42) * 0.12;
    rig.bodyPivot.position.x = shake;
    rig.bodyPivot.position.y = Math.abs(Math.sin(time * 14)) * 0.1 + bounceY;
    rig.bodyPivot.rotation.z = Math.sin(time * 28) * 0.12;
    rig.leftArm.rotation.x = -1.1 + Math.sin(time * 24) * 0.35;
    rig.rightArm.rotation.x = -1.1 - Math.sin(time * 24) * 0.35;
    rig.leftArm.rotation.z = 0.35;
    rig.rightArm.rotation.z = -0.35;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
  } else if (agent.state === 'chat' || agent.state === 'visit') {
    rig.bodyPivot.position.x = 0;
    rig.bodyPivot.position.y = Math.abs(Math.sin(time * 6.5)) * 0.16 + bounceY;
    rig.bodyPivot.rotation.z = Math.sin(time * 6.5) * 0.08;
    // Happy waving!
    rig.leftArm.rotation.z = 0.45 + Math.sin(time * 10) * 0.35;
    rig.rightArm.rotation.z = -0.85 - Math.sin(time * 12) * 0.45;
    rig.leftArm.rotation.x = -0.4;
    rig.rightArm.rotation.x = -0.6;
    rig.leftLeg.rotation.x = Math.sin(time * 6.5) * 0.15;
    rig.rightLeg.rotation.x = -Math.sin(time * 6.5) * 0.15;
    rig.headGroup.rotation.z = Math.sin(time * 5) * 0.09;
  } else if (isWalking) {
    rig.bodyPivot.position.x = 0;
    rig.bodyPivot.position.y = Math.abs(Math.sin(w)) * 0.15 + bounceY;
    rig.bodyPivot.rotation.z = Math.sin(w) * 0.11;
    rig.leftLeg.rotation.x = Math.sin(w) * 0.72;
    rig.rightLeg.rotation.x = -Math.sin(w) * 0.72;
    rig.leftArm.rotation.x = -Math.sin(w) * 0.65;
    rig.rightArm.rotation.x = Math.sin(w) * 0.65;
    rig.leftArm.rotation.z = 0.12;
    rig.rightArm.rotation.z = -0.12;
    rig.headGroup.rotation.z = -Math.sin(w) * 0.05;
  } else {
    // Cozy breathing idle
    rig.bodyPivot.position.x = 0;
    rig.bodyPivot.position.y = bounceY;
    rig.bodyPivot.rotation.z = 0;
    const breath = Math.sin(time * 2.6 + agent.homeX * 0.1);
    rig.headGroup.position.y = 1.16 + breath * 0.025;
    rig.headGroup.rotation.z = Math.sin(time * 1.1 + agent.homeY) * 0.05;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = 0;
    rig.rightArm.rotation.x = 0;
    rig.leftArm.rotation.z = 0.1 + breath * 0.04;
    rig.rightArm.rotation.z = -0.1 - breath * 0.04;
  }

  // Happy tail wagging
  rig.tailGroup.rotation.y = Math.sin(time * (agent.mood === 'happy' ? 12 : 4.5)) * 0.34;

  // Floating CT leaf charm
  if (rig.clientLeaf) {
    rig.clientLeaf.position.y = 0.74 + Math.sin(time * 3.5) * 0.06;
    rig.clientLeaf.rotation.y = time * 1.8;
  }

  // Deceased halo gentle hover
  if (rig.halo) {
    rig.halo.position.y = 0.66 + Math.sin(time * 2.5) * 0.04;
  }

  // Selection ring feedback
  const ringMat = rig.selectionRing.material as THREE.MeshBasicMaterial;
  if (isSelected) {
    ringMat.color.set('#368F4D');
    ringMat.opacity = 0.78 + Math.sin(time * 6) * 0.18;
    const s = 1.08 + Math.sin(time * 5) * 0.08;
    rig.selectionRing.scale.set(s, s, 1);
  } else if (person.isClient) {
    ringMat.color.set('#F7C948');
    ringMat.opacity = 0.45 + Math.sin(time * 3) * 0.12;
    rig.selectionRing.scale.set(1, 1, 1);
  } else {
    ringMat.opacity = 0;
  }
}

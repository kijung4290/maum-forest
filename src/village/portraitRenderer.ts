import * as THREE from 'three';
import { Person } from '../types/case';
import { createCharacter3D, getCharacterAppearanceKey } from './threeCharacters';

const portraitCache = new Map<string, string>();
let sharedRenderer: THREE.WebGLRenderer | null = null;

function getRenderer(): THREE.WebGLRenderer | null {
  if (typeof window === 'undefined') return null;
  if (sharedRenderer) return sharedRenderer;
  try {
    sharedRenderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    sharedRenderer.setSize(160, 160);
    sharedRenderer.setPixelRatio(1);
    sharedRenderer.outputColorSpace = THREE.SRGBColorSpace;
    return sharedRenderer;
  } catch {
    return null;
  }
}

/**
 * Render a studio-lit 3D chibi bust portrait PNG data URL for any Person.
 * Cached by appearance key so Genogram badges, Inspector preview, and HTML/GIF exports
 * stay crisp and instantaneous!
 */
export function renderCharacterPortrait3D(person: Person, angleY = 0.22): string {
  const key = `${getCharacterAppearanceKey(person)}|${angleY.toFixed(2)}`;
  const cached = portraitCache.get(key);
  if (cached) return cached;

  const renderer = getRenderer();
  if (!renderer) return '';

  const scene = new THREE.Scene();

  // Warm handmade paper-clay tabletop studio lighting (soft shadows, powdery matte highlights)
  const hemi = new THREE.HemisphereLight('#FFFDF6', '#DFCBB2', 1.25);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#FFF3DC', 1.35);
  keyLight.position.set(2.6, 3.8, 3.0);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#F3E4D2', 0.55);
  rimLight.position.set(-2.6, 2.2, -1.8);
  scene.add(rimLight);

  const rig = createCharacter3D(person);
  rig.selectionRing.visible = false;
  rig.bodyPivot.rotation.y = angleY;
  // Slightly cheerful greeting pose for portraits
  rig.leftArm.rotation.z = 0.35;
  rig.rightArm.rotation.z = -0.45;
  rig.rightArm.rotation.x = -0.35;
  scene.add(rig.root);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
  const focusY = person.age !== undefined && person.age <= 14 ? 0.88 : 1.04;
  camera.position.set(0, focusY + 0.16, 2.55);
  camera.lookAt(0, focusY, 0);

  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);

  const dataUrl = renderer.domElement.toDataURL('image/png');
  portraitCache.set(key, dataUrl);

  // Dispose scene geometries & materials to prevent WebGL memory leaks
  scene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });

  return dataUrl;
}

/** Pre-render portraits for all people in a case (useful before HTML/GIF export) */
export function buildCasePortraitsMap(people: Person[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of people) {
    out[p.id] = renderCharacterPortrait3D(p, 0.22);
  }
  return out;
}

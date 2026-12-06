import * as THREE from 'three';
import { createDinoScaleTextures } from './textures';

export interface PterodactylRig {
  group: THREE.Group;
  bodyHolder: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  warningRing: THREE.Mesh;
}

export interface AlphaTrexRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  jaw: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  tail: THREE.Group;
  dispose: () => void;
}

/**
 * Shared resource factory for swooping Pterodactyl obstacles (uses shared geometries/materials
 * tracked by the caller's world disposal lists so zero GPU buffers leak).
 */
export function createPterodactylAssets(
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
) {
  const bodyGeo = trackGeo(new THREE.ConeGeometry(0.32, 1.45, 7));
  bodyGeo.rotateX(-Math.PI * 0.5);

  const crestGeo = trackGeo(new THREE.ConeGeometry(0.16, 1.05, 5));
  crestGeo.rotateX(Math.PI * 0.42);

  const beakGeo = trackGeo(new THREE.ConeGeometry(0.14, 1.15, 5));
  beakGeo.rotateX(-Math.PI * 0.5);

  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.25);
  wingShape.lineTo(1.75, 0.55);
  wingShape.lineTo(2.45, 0.05);
  wingShape.lineTo(1.65, -0.52);
  wingShape.lineTo(0.6, -0.45);
  wingShape.lineTo(0, -0.35);
  wingShape.closePath();

  const wingGeo = trackGeo(
    new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.05,
      bevelEnabled: false,
    })
  );
  wingGeo.rotateX(-Math.PI * 0.5);

  const sparGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.065, 2.2, 6));
  sparGeo.rotateZ(-Math.PI * 0.5);

  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.065, 8, 6));

  const hideMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#5b392c',
      roughness: 0.68,
      metalness: 0.05,
    })
  );
  const wingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#8f4a2e',
      roughness: 0.55,
      metalness: 0.04,
      side: THREE.DoubleSide,
    })
  );
  const crestMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#d97724',
      emissive: '#7c2d12',
      emissiveIntensity: 0.28,
      roughness: 0.35,
      metalness: 0.08,
    })
  );
  const beakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#eab308',
      roughness: 0.38,
      metalness: 0.08,
    })
  );
  const eyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 0.9,
      roughness: 0.15,
    })
  );

  return {
    bodyGeo,
    crestGeo,
    beakGeo,
    wingGeo,
    sparGeo,
    eyeGeo,
    hideMat,
    wingMat,
    crestMat,
    beakMat,
    eyeMat,
  };
}

export function assemblePterodactylRig(
  assets: ReturnType<typeof createPterodactylAssets>,
  warningRingGeo: THREE.BufferGeometry,
  trackMat: <T extends THREE.Material>(m: T) => T,
  isSoftwareGl: boolean
): PterodactylRig {
  const group = new THREE.Group();

  // Pulsing target ring directly on the trail surface below the swoop path
  const ringMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ef4444',
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const warningRing = new THREE.Mesh(warningRingGeo, ringMat);
  warningRing.position.y = 0.036;
  warningRing.scale.setScalar(1.45);
  group.add(warningRing);

  const bodyHolder = new THREE.Group();
  bodyHolder.position.y = 7.5;
  // Face toward the approaching player (+Z)
  bodyHolder.rotation.y = Math.PI;

  const torso = new THREE.Mesh(assets.bodyGeo, assets.hideMat);
  torso.castShadow = !isSoftwareGl;
  bodyHolder.add(torso);

  const beak = new THREE.Mesh(assets.beakGeo, assets.beakMat);
  beak.position.set(0, 0.08, -1.15);
  bodyHolder.add(beak);

  const crest = new THREE.Mesh(assets.crestGeo, assets.crestMat);
  crest.position.set(0, 0.34, -0.35);
  bodyHolder.add(crest);

  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(assets.eyeGeo, assets.eyeMat);
    eye.position.set(side * 0.14, 0.16, -0.72);
    bodyHolder.add(eye);
  }

  const leftWing = new THREE.Group();
  leftWing.position.set(0.2, 0.06, -0.1);
  const lwMem = new THREE.Mesh(assets.wingGeo, assets.wingMat);
  lwMem.castShadow = !isSoftwareGl;
  leftWing.add(lwMem);
  const lwSpar = new THREE.Mesh(assets.sparGeo, assets.hideMat);
  lwSpar.position.set(1.05, 0.04, -0.22);
  lwSpar.rotation.y = -0.16;
  leftWing.add(lwSpar);
  bodyHolder.add(leftWing);

  const rightWing = new THREE.Group();
  rightWing.position.set(-0.2, 0.06, -0.1);
  rightWing.scale.x = -1;
  const rwMem = new THREE.Mesh(assets.wingGeo, assets.wingMat);
  rwMem.castShadow = !isSoftwareGl;
  rightWing.add(rwMem);
  const rwSpar = new THREE.Mesh(assets.sparGeo, assets.hideMat);
  rwSpar.position.set(1.05, 0.04, -0.22);
  rwSpar.rotation.y = -0.16;
  rightWing.add(rwSpar);
  bodyHolder.add(rightWing);

  group.add(bodyHolder);

  return { group, bodyHolder, leftWing, rightWing, warningRing };
}

/**
 * Towering scarred Alpha T-Rex boss pursuer rig (composite 11-part sculpted predator,
 * dark volcanic charcoal & crimson dorsal scars, glowing amber predator eyes, roaring hinged jaw).
 */
export function buildAlphaTrexRig(isSoftwareGl: boolean): AlphaTrexRig {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const texs: THREE.Texture[] = [];
  const alphaHideTex =
    typeof document !== 'undefined'
      ? createDinoScaleTextures(
          {
            id: 'obsidian',
            name: 'Alpha',
            primary: '#2c2120',
            secondary: '#171110',
            belly: '#5c4138',
            accent: '#b91c1c',
          },
          'stripes',
          4
        )
      : null;
  if (alphaHideTex) {
    texs.push(alphaHideTex.map, alphaHideTex.normalMap, alphaHideTex.roughnessMap);
  }

  const hideMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: alphaHideTex ? 0xffffff : '#251d1c',
      map: alphaHideTex?.map ?? null,
      normalMap: alphaHideTex?.normalMap ?? null,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: alphaHideTex?.roughnessMap ?? null,
      roughness: 0.84,
      metalness: 0.06,
      clearcoat: 0.24,
      clearcoatRoughness: 0.36,
    })
  );
  const bellyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#5c4138',
      normalMap: alphaHideTex?.normalMap ?? null,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const scarRidgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#b91c1c',
      emissive: '#7f1d1d',
      emissiveIntensity: 0.5,
      roughness: 0.4,
      metalness: 0.1,
    })
  );
  const toothMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f7f1de',
      roughness: 0.26,
      metalness: 0.06,
    })
  );
  const eyeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#fef08a',
      emissive: '#f97316',
      emissiveIntensity: 1.45,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 2.05;
  root.add(bodyPivot);

  // Massive predator torso
  const torsoGeo = trackGeo(new THREE.CapsuleGeometry(0.95, 1.85, 8, 12));
  torsoGeo.rotateX(Math.PI * 0.46);
  const torso = new THREE.Mesh(torsoGeo, hideMat);
  torso.scale.set(0.92, 1.08, 1.15);
  torso.castShadow = !isSoftwareGl;
  bodyPivot.add(torso);

  const bellyGeo = trackGeo(new THREE.CapsuleGeometry(0.76, 1.55, 6, 10));
  bellyGeo.rotateX(Math.PI * 0.46);
  const belly = new THREE.Mesh(bellyGeo, bellyMat);
  belly.position.set(0, -0.22, -0.05);
  bodyPivot.add(belly);

  // Glowing crimson dorsal osteoderms along the spine
  const spineGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.56, 5));
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Mesh(spineGeo, scarRidgeMat);
    sp.position.set(0, 0.92 - i * 0.05, -0.75 + i * 0.42);
    sp.rotation.x = -0.35;
    bodyPivot.add(sp);
  }

  // Thick muscular neck + giant skull facing forward (-Z)
  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.58, 0.82, 1.35, 9));
  neckGeo.rotateX(-0.62);
  const neck = new THREE.Mesh(neckGeo, hideMat);
  neck.position.set(0, 0.58, -1.28);
  bodyPivot.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.05, -1.95);
  bodyPivot.add(headGroup);

  const craniumGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.92, 1.78));
  const cranium = new THREE.Mesh(craniumGeo, hideMat);
  cranium.position.set(0, 0.16, -0.45);
  cranium.castShadow = !isSoftwareGl;
  headGroup.add(cranium);

  const browGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.18, 0.72));
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.13, 8, 8));
  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(browGeo, scarRidgeMat);
    brow.position.set(side * 0.56, 0.54, -0.22);
    brow.rotation.z = side * -0.18;
    headGroup.add(brow);

    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.55, 0.34, -0.3);
    headGroup.add(eye);
  }

  // Upper teeth row
  const toothGeo = trackGeo(new THREE.ConeGeometry(0.065, 0.28, 5));
  toothGeo.rotateX(Math.PI);
  for (const side of [-1, 1]) {
    for (let t = 0; t < 4; t++) {
      const tooth = new THREE.Mesh(toothGeo, toothMat);
      tooth.position.set(side * 0.44, -0.32, -0.38 - t * 0.27);
      headGroup.add(tooth);
    }
  }

  // Articulated roaring lower jaw
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.24, 0.15);
  const jawMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.96, 0.34, 1.56)),
    bellyMat
  );
  jawMesh.position.set(0, -0.1, -0.68);
  jaw.add(jawMesh);
  headGroup.add(jaw);

  // Counterbalancing heavy tail (proportioned cleanly so it never pokes into the chase camera lens)
  const tail = new THREE.Group();
  tail.position.set(0, 0.12, 1.18);
  const tailGeo = trackGeo(new THREE.ConeGeometry(0.58, 2.55, 8));
  tailGeo.rotateX(Math.PI * 0.5);
  const tailMesh = new THREE.Mesh(tailGeo, hideMat);
  tailMesh.position.set(0, -0.04, 1.22);
  tail.add(tailMesh);
  bodyPivot.add(tail);

  // Powerful hind legs
  const thighGeo = trackGeo(new THREE.CapsuleGeometry(0.46, 0.95, 6, 8));
  const shinGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 1.15, 7));
  const footGeo = trackGeo(new THREE.BoxGeometry(0.66, 0.24, 0.95));

  const buildLeg = (side: number) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.86, 1.9, 0.18);

    const thigh = new THREE.Mesh(thighGeo, hideMat);
    thigh.position.set(0, -0.45, 0.08);
    thigh.rotation.x = 0.28;
    thigh.castShadow = !isSoftwareGl;
    leg.add(thigh);

    const shin = new THREE.Mesh(shinGeo, hideMat);
    shin.position.set(0, -1.28, 0.16);
    shin.rotation.x = -0.22;
    leg.add(shin);

    const foot = new THREE.Mesh(footGeo, hideMat);
    foot.position.set(0, -1.8, -0.14);
    leg.add(foot);

    return leg;
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  root.add(leftLeg, rightLeg);

  // Scale Alpha T-Rex to a dramatic towering predator silhouette
  root.scale.setScalar(1.38);

  return {
    root,
    bodyPivot,
    jaw,
    leftLeg,
    rightLeg,
    tail,
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}

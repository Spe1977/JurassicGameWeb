import * as THREE from 'three';
import {
  createContactShadowTexture,
  createDinoScaleTextures,
  createHornTexture,
  createReptileEyeTexture,
} from './textures';
import type { BossDuelState, BossId, DinoColorMeta } from './types';

export interface BossRig {
  bossId: BossId;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  jaw: THREE.Group;
  tailPivot: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  update: (boss: BossDuelState, elapsedTime: number, dt: number) => void;
  dispose: () => void;
}

export interface BossCombatVisuals {
  group: THREE.Group;
  sync: (boss: BossDuelState | null, elapsedTime: number) => void;
  dispose: () => void;
}

const BOSS_PALETTES: Record<BossId, DinoColorMeta> = {
  ankyloCanyon: {
    id: 'bronzeArmor',
    name: 'Ankylosaurus Corazzato',
    primary: '#78502c',
    secondary: '#3c2514',
    belly: '#c29b6c',
    accent: '#f59e0b',
  },
  carnoMagma: {
    id: 'magmaCore',
    name: 'Carnotaurus del Magma',
    primary: '#451212',
    secondary: '#1c0909',
    belly: '#991b1b',
    accent: '#fb923c',
  },
  spinoMeteor: {
    id: 'starlight',
    name: 'Spinosaurus Alfa della Meteora',
    primary: '#23164d',
    secondary: '#0f0926',
    belly: '#4c1d95',
    accent: '#f43f5e',
  },
};

/**
 * Builds a menacing composite 3D Boss Dinosaur facing +Z toward the running player.
 * Each of the 3 Campaign Bosses has a distinct silhouette, articulated limbs/tail/jaw,
 * glowing phase aura, and zero-allocation per-frame animation.
 */
export function buildBossRig(
  bossId: BossId,
  maxAnisotropy: number,
  isSoftwareGl: boolean
): BossRig {
  const palette = BOSS_PALETTES[bossId];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texs.push(t);
    return t;
  };

  const scaleTex = createDinoScaleTextures(palette, 'crest', maxAnisotropy);
  trackTex(scaleTex.map);
  trackTex(scaleTex.normalMap);
  trackTex(scaleTex.roughnessMap);

  const hornTex = createHornTexture(maxAnisotropy);
  trackTex(hornTex.map);
  trackTex(hornTex.bumpMap);

  const eyeTex = trackTex(
    createReptileEyeTexture(
      bossId === 'spinoMeteor' ? '#fb7185' : '#facc15',
      true
    )
  );
  const shadowTex = trackTex(createContactShadowTexture());

  const hideMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: scaleTex.map,
      normalMap: scaleTex.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: scaleTex.roughnessMap,
      roughness: 0.85,
      metalness: bossId === 'ankyloCanyon' ? 0.16 : 0.06,
      clearcoat: 0.24,
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
    })
  );

  const armorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.secondary,
      roughness: 0.56,
      metalness: bossId === 'ankyloCanyon' ? 0.35 : 0.18,
      emissive: new THREE.Color('#000000'),
      emissiveIntensity: 0,
    })
  );

  const energyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.accent,
      emissive: new THREE.Color(palette.accent),
      emissiveIntensity: 1.05,
      roughness: 0.22,
      metalness: 0.18,
    })
  );

  const hornMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f5efe2',
      map: hornTex.map,
      bumpMap: hornTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.42,
      metalness: 0.08,
    })
  );

  const eyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: eyeTex,
      emissive: new THREE.Color(palette.accent),
      emissiveIntensity: 0.55,
      roughness: 0.12,
    })
  );

  const mouthMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#7f1d1d',
      roughness: 0.45,
    })
  );

  const cast = !isSoftwareGl;
  const makeMesh = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = cast;
    return m;
  };

  const root = new THREE.Group();
  root.visible = false;

  // Ground contact shadow & glowing threat ring beneath Boss
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(7.2, 8.2));
  shadowGeo.rotateX(-Math.PI * 0.5);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    })
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.04;
  root.add(shadowMesh);

  const auraRingGeo = trackGeo(new THREE.RingGeometry(2.6, 3.25, 32));
  auraRingGeo.rotateX(-Math.PI * 0.5);
  const auraRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: palette.accent,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  const auraRing = new THREE.Mesh(auraRingGeo, auraRingMat);
  auraRing.position.y = 0.08;
  root.add(auraRing);

  // Facing +Z toward the player!
  const modelRoot = new THREE.Group();
  root.add(modelRoot);

  const bodyPivot = new THREE.Group();
  const headGroup = new THREE.Group();
  const jaw = new THREE.Group();
  const tailPivot = new THREE.Group();
  const leftLeg = new THREE.Group();
  const rightLeg = new THREE.Group();

  modelRoot.add(bodyPivot);
  modelRoot.add(leftLeg);
  modelRoot.add(rightLeg);

  const addEyes = (xOff: number, yOff: number, zOff: number, radius: number) => {
    const eyeGeo = trackGeo(new THREE.SphereGeometry(radius, 12, 10));
    for (const side of [-1, 1]) {
      const e = makeMesh(eyeGeo, eyeMat);
      e.position.set(side * xOff, yOff, zOff);
      headGroup.add(e);
    }
  };

  if (bossId === 'ankyloCanyon') {
    // ═══ BOSS 1: ANKYLOSAURUS CORAZZATO (Low massive fortress with spiked carapace + swinging club tail) ═══
    bodyPivot.position.set(0, 1.65, 0);

    const shellGeo = trackGeo(new THREE.SphereGeometry(1.95, 18, 14));
    const shell = makeMesh(shellGeo, hideMat);
    shell.scale.set(1.22, 0.72, 1.48);
    bodyPivot.add(shell);

    // Armored dorsal carapace bands
    const bandGeo = trackGeo(new THREE.TorusGeometry(1.78, 0.24, 8, 18, Math.PI));
    for (let b = -2; b <= 2; b++) {
      const band = makeMesh(bandGeo, armorMat);
      band.position.set(0, 0.16, b * 0.82);
      band.scale.set(1.18 - Math.abs(b) * 0.1, 0.78, 0.75);
      bodyPivot.add(band);
    }

    // Glowing amber energy seams + side spikes along carapace
    const spikeGeo = trackGeo(new THREE.ConeGeometry(0.28, 1.05, 7));
    for (let sIdx = -2; sIdx <= 2; sIdx++) {
      for (const side of [-1, 1]) {
        const sp = makeMesh(spikeGeo, sIdx === 0 ? energyMat : hornMat);
        sp.position.set(side * (2.22 - Math.abs(sIdx) * 0.16), 0.1, sIdx * 0.86);
        sp.rotation.z = side * -1.18;
        bodyPivot.add(sp);
      }
      const dorsal = makeMesh(spikeGeo, sIdx % 2 === 0 ? energyMat : armorMat);
      dorsal.scale.set(0.85, 0.9, 0.85);
      dorsal.position.set(0, 1.38 - Math.abs(sIdx) * 0.14, sIdx * 0.78);
      bodyPivot.add(dorsal);
    }

    // Armored triangular Ankylosaur Head facing +Z
    headGroup.position.set(0, 0.18, 2.75);
    bodyPivot.add(headGroup);

    const skullGeo = trackGeo(new THREE.SphereGeometry(0.92, 14, 12));
    const skull = makeMesh(skullGeo, hideMat);
    skull.scale.set(1.18, 0.72, 1.25);
    headGroup.add(skull);

    const hornGeo = trackGeo(new THREE.ConeGeometry(0.24, 0.95, 7));
    for (const side of [-1, 1]) {
      const h = makeMesh(hornGeo, hornMat);
      h.position.set(side * 0.92, 0.25, -0.35);
      h.rotation.z = side * -0.95;
      h.rotation.x = -0.35;
      headGroup.add(h);
    }
    addEyes(0.76, 0.16, 0.35, 0.16);

    jaw.position.set(0, -0.32, 0.15);
    headGroup.add(jaw);
    const jawMesh = makeMesh(trackGeo(new THREE.SphereGeometry(0.65, 10, 8)), armorMat);
    jawMesh.scale.set(1.05, 0.38, 1.2);
    jawMesh.position.set(0, 0, 0.32);
    jaw.add(jawMesh);

    // Massive Spiked Tail Club swinging dramatically overhead/sideways!
    tailPivot.position.set(0, 0.35, -2.55);
    bodyPivot.add(tailPivot);
    const tailShaft = makeMesh(
      trackGeo(new THREE.CylinderGeometry(0.26, 0.56, 3.1, 10)),
      hideMat
    );
    tailShaft.rotation.x = Math.PI * 0.5;
    tailShaft.position.set(0, 0.15, -1.45);
    tailPivot.add(tailShaft);

    const clubGeo = trackGeo(new THREE.DodecahedronGeometry(0.95, 0));
    const club = makeMesh(clubGeo, energyMat);
    club.scale.set(1.25, 0.88, 1.15);
    club.position.set(0, 0.25, -3.15);
    tailPivot.add(club);

    // 4 stout pillar legs (grouped into left/right stride pairs)
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.56, 1.65, 10));
    const buildAnkyloPair = (side: number, grp: THREE.Group) => {
      grp.position.set(side * 1.75, 1.55, 0);
      for (const zOff of [-1.25, 1.25]) {
        const leg = makeMesh(legGeo, armorMat);
        leg.position.set(0, -0.78, zOff);
        grp.add(leg);
      }
    };
    buildAnkyloPair(-1, leftLeg);
    buildAnkyloPair(1, rightLeg);
  } else {
    // ═══ BOSS 2 (CARNOTAURUS DEL MAGMA) & BOSS 3 (SPINOSAURUS ALFA SUPER BOSS) ═══
    const isSuper = bossId === 'spinoMeteor';
    const scale = isSuper ? 1.24 : 1.08;
    bodyPivot.position.set(0, 2.45 * scale, 0);

    // Muscular bipedal theropod torso + neck facing +Z
    const chestGeo = trackGeo(new THREE.SphereGeometry(1.18 * scale, 16, 14));
    const chest = makeMesh(chestGeo, hideMat);
    chest.scale.set(0.92, 0.98, 1.72);
    bodyPivot.add(chest);

    const neckGeo = trackGeo(new THREE.CylinderGeometry(0.48 * scale, 0.78 * scale, 1.65 * scale, 12));
    const neck = makeMesh(neckGeo, hideMat);
    neck.position.set(0, 0.72 * scale, 1.62 * scale);
    neck.rotation.x = 0.45;
    bodyPivot.add(neck);

    // Glowing magma veins / cosmic energy core along chest
    const coreGeo = trackGeo(new THREE.OctahedronGeometry(0.55 * scale, 1));
    const core = makeMesh(coreGeo, energyMat);
    core.scale.set(0.85, 1.35, 1.1);
    core.position.set(0, 0.08 * scale, 1.38 * scale);
    bodyPivot.add(core);

    if (isSuper) {
      // Colossal glowing Super-Boss Spinosaurus Dorsal Sail + radial cosmic ribs!
      const sailShape = new THREE.Shape();
      sailShape.moveTo(-1.75 * scale, 0);
      sailShape.bezierCurveTo(-1.6 * scale, 2.25 * scale, -0.45 * scale, 2.95 * scale, 0.32 * scale, 2.82 * scale);
      sailShape.bezierCurveTo(1.25 * scale, 2.6 * scale, 1.85 * scale, 1.55 * scale, 1.72 * scale, 0);
      sailShape.closePath();

      const sailGeo = trackGeo(
        new THREE.ExtrudeGeometry(sailShape, {
          depth: 0.16 * scale,
          bevelEnabled: true,
          bevelThickness: 0.06 * scale,
          bevelSize: 0.05 * scale,
          bevelSegments: 2,
        })
      );
      sailGeo.translate(0, 0, -0.08 * scale);
      sailGeo.rotateY(Math.PI * 0.5);
      const sail = makeMesh(sailGeo, energyMat);
      sail.position.set(0, 0.78 * scale, -0.15 * scale);
      bodyPivot.add(sail);

      const spineGeo = trackGeo(new THREE.CylinderGeometry(0.055 * scale, 0.095 * scale, 2.6 * scale, 6));
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        const h = Math.sin(t * Math.PI) * 0.46 + 0.54;
        const rib = makeMesh(spineGeo, armorMat);
        rib.scale.set(1, h, 1);
        rib.position.set(0, 0.86 * scale + h * 1.02 * scale, (-1.45 + t * 2.85) * scale);
        bodyPivot.add(rib);
      }
    } else {
      // Carnotaurus volcanic ridge spines along back
      const ridgeGeo = trackGeo(new THREE.ConeGeometry(0.24 * scale, 0.85 * scale, 6));
      for (let i = 0; i < 7; i++) {
        const t = i / 6;
        const sp = makeMesh(ridgeGeo, i % 2 === 0 ? energyMat : armorMat);
        sp.position.set(0, 1.05 * scale - Math.abs(t - 0.5) * 0.35 * scale, (-1.35 + t * 2.5) * scale);
        sp.rotation.x = -0.22;
        bodyPivot.add(sp);
      }
    }

    // Ferocious sculpted Predator Skull facing +Z
    headGroup.position.set(0, 1.38 * scale, 2.25 * scale);
    bodyPivot.add(headGroup);

    const skullGeo = trackGeo(new THREE.SphereGeometry(0.76 * scale, 14, 12));
    const skull = makeMesh(skullGeo, hideMat);
    skull.scale.set(isSuper ? 0.72 : 0.94, 0.76, isSuper ? 2.15 : 1.52);
    skull.position.set(0, 0.14 * scale, isSuper ? 0.65 * scale : 0.32 * scale);
    headGroup.add(skull);

    if (!isSuper) {
      // Iconic Carnotaurus twin bull-like brow horns!
      const bullHornGeo = trackGeo(new THREE.ConeGeometry(0.22 * scale, 1.15 * scale, 8));
      for (const side of [-1, 1]) {
        const horn = makeMesh(bullHornGeo, hornMat);
        horn.position.set(side * 0.58 * scale, 0.68 * scale, -0.02 * scale);
        horn.rotation.z = side * -0.58;
        horn.rotation.x = 0.28;
        headGroup.add(horn);
      }
    } else {
      // Spinosaurus Alfa twin radiant crest ridges
      const crestGeo = trackGeo(new THREE.ConeGeometry(0.18 * scale, 0.92 * scale, 6));
      for (const side of [-1, 1]) {
        const c = makeMesh(crestGeo, energyMat);
        c.position.set(side * 0.28 * scale, 0.62 * scale, 0.45 * scale);
        c.rotation.x = -0.55;
        c.rotation.z = side * -0.22;
        headGroup.add(c);
      }
    }

    addEyes(
      (isSuper ? 0.44 : 0.58) * scale,
      0.34 * scale,
      0.48 * scale,
      0.16 * scale
    );

    // Upper fangs
    const fangGeo = trackGeo(new THREE.ConeGeometry(0.065 * scale, 0.28 * scale, 6));
    for (let i = 0; i < 5; i++) {
      const zF = (0.45 + i * (isSuper ? 0.34 : 0.22)) * scale;
      for (const side of [-1, 1]) {
        const fang = makeMesh(fangGeo, hornMat);
        fang.position.set(side * (isSuper ? 0.32 : 0.44) * scale, -0.22 * scale, zF);
        fang.rotation.x = Math.PI;
        headGroup.add(fang);
      }
    }

    // Articulated lower jaw with roaring mouth interior
    jaw.position.set(0, -0.18 * scale, 0.08 * scale);
    headGroup.add(jaw);
    const jawMesh = makeMesh(trackGeo(new THREE.SphereGeometry(0.56 * scale, 10, 8)), hideMat);
    jawMesh.scale.set(isSuper ? 0.68 : 0.9, 0.42, isSuper ? 2.15 : 1.48);
    jawMesh.position.set(0, -0.12 * scale, isSuper ? 0.72 * scale : 0.42 * scale);
    jaw.add(jawMesh);

    const tongue = makeMesh(trackGeo(new THREE.CapsuleGeometry(0.16 * scale, 0.65 * scale, 4, 8)), mouthMat);
    tongue.rotation.x = Math.PI * 0.5;
    tongue.position.set(0, 0.02 * scale, 0.58 * scale);
    jaw.add(tongue);

    // Muscular tail counterbalance extending along -Z
    tailPivot.position.set(0, 0.1 * scale, -1.72 * scale);
    bodyPivot.add(tailPivot);
    const tailGeo = trackGeo(new THREE.ConeGeometry(0.68 * scale, 4.2 * scale, 10));
    tailGeo.rotateX(-Math.PI * 0.5);
    const tailMesh = makeMesh(tailGeo, hideMat);
    tailMesh.position.set(0, 0.05 * scale, -2.0 * scale);
    tailPivot.add(tailMesh);

    // Muscular forelimbs
    const armGeo = trackGeo(new THREE.CapsuleGeometry(0.16 * scale, isSuper ? 1.15 * scale : 0.52 * scale, 5, 8));
    for (const side of [-1, 1]) {
      const arm = makeMesh(armGeo, armorMat);
      arm.position.set(side * 0.95 * scale, -0.15 * scale, 1.12 * scale);
      arm.rotation.x = 0.52;
      arm.rotation.z = side * -0.18;
      bodyPivot.add(arm);
    }

    // Powerful bipedal hind legs
    const thighGeo = trackGeo(new THREE.CapsuleGeometry(0.46 * scale, 1.15 * scale, 6, 10));
    const shinGeo = trackGeo(new THREE.CapsuleGeometry(0.28 * scale, 1.15 * scale, 6, 10));
    const footGeo = trackGeo(new THREE.SphereGeometry(0.46 * scale, 10, 8));
    const buildPredatorLeg = (side: number, grp: THREE.Group) => {
      grp.position.set(side * 1.12 * scale, 2.25 * scale, -0.15 * scale);
      const thigh = makeMesh(thighGeo, hideMat);
      thigh.position.set(0, -0.52 * scale, 0.18 * scale);
      thigh.rotation.x = -0.25;
      grp.add(thigh);

      const shin = makeMesh(shinGeo, armorMat);
      shin.position.set(0, -1.48 * scale, -0.12 * scale);
      shin.rotation.x = 0.22;
      grp.add(shin);

      const foot = makeMesh(footGeo, armorMat);
      foot.scale.set(0.95, 0.42, 1.55);
      foot.position.set(0, -2.08 * scale, 0.22 * scale);
      grp.add(foot);
    };
    buildPredatorLeg(-1, leftLeg);
    buildPredatorLeg(1, rightLeg);
  }

  let stridePhase = 0;

  return {
    bossId,
    root,
    bodyPivot,
    headGroup,
    jaw,
    tailPivot,
    leftLeg,
    rightLeg,
    update: (boss: BossDuelState, elapsedTime: number, dt: number) => {
      const visible = boss.active || (boss.defeated && boss.defeatTimer > 0);
      root.visible = visible;
      if (!visible) return;

      root.position.set(boss.bossX, 0, boss.bossZ);
      stridePhase += dt * (boss.stage === 'attack' ? 11.5 : 8.2 + boss.phase * 0.9);

      const isTelegraph = boss.stage === 'telegraph';
      const isAttack = boss.stage === 'attack';

      // Dramatic KO sink & tilt when Boss is defeated!
      if (boss.defeated) {
        const koProgress = Math.min(1, 1 - boss.defeatTimer / 1.45);
        modelRoot.position.y = -koProgress * 2.4;
        modelRoot.rotation.z = koProgress * 0.65;
        modelRoot.rotation.x = -koProgress * 0.32;
        jaw.rotation.x = 0.55;
        energyMat.emissiveIntensity = Math.max(0, 1.6 * (1 - koProgress));
        auraRingMat.opacity = Math.max(0, 0.5 * (1 - koProgress));
        return;
      }

      modelRoot.position.y = Math.abs(Math.sin(stridePhase)) * 0.24;
      modelRoot.rotation.z = Math.sin(stridePhase * 0.5) * 0.04;
      modelRoot.rotation.x = isTelegraph ? -0.16 : isAttack ? 0.14 : 0;

      // Leg stride animation
      const swing = Math.sin(stridePhase) * 0.52;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;

      // Jaw roar during intro, telegraph, or attack!
      const roarOpen =
        boss.stage === 'intro' || isTelegraph || isAttack
          ? 0.44 + Math.sin(elapsedTime * 16) * 0.12
          : 0.12 + Math.sin(elapsedTime * 4) * 0.04;
      jaw.rotation.x = roarOpen;

      // Tail whip / club slam animation
      tailPivot.rotation.y =
        Math.sin(elapsedTime * (isAttack ? 11 : 4.2)) * (bossId === 'ankyloCanyon' ? 0.72 : 0.38);

      // Hit-flash emissive reaction + phase glow escalation
      const hitFlash = boss.hitFlashTimer > 0 ? boss.hitFlashTimer / 0.16 : 0;
      const phaseBoost = 0.85 + boss.phase * 0.35;
      energyMat.emissiveIntensity = phaseBoost + hitFlash * 2.4 + (isTelegraph ? 0.75 : 0);
      hideMat.emissive.setHex(hitFlash > 0.01 ? 0xfffbeb : 0x000000);
      hideMat.emissiveIntensity = hitFlash * 0.78;
      armorMat.emissive.setHex(hitFlash > 0.01 ? 0xfbbf24 : 0x000000);
      armorMat.emissiveIntensity = hitFlash * 0.65;

      const ringPulse = 1 + Math.sin(elapsedTime * (isTelegraph ? 14 : 5)) * 0.12;
      auraRing.scale.setScalar(ringPulse);
      auraRingMat.opacity = isTelegraph ? 0.75 : 0.38 + boss.phase * 0.1;
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}

interface LaneVisualSlot {
  root: THREE.Group;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  beam: THREE.Mesh;
  beamMat: THREE.MeshBasicMaterial;
  boulder: THREE.Mesh;
  flame: THREE.Mesh;
  meteor: THREE.Mesh;
}

interface WaveVisualSlot {
  root: THREE.Group;
  bar: THREE.Mesh;
  barMat: THREE.MeshStandardMaterial;
  glow: THREE.Mesh;
  glowMat: THREE.MeshBasicMaterial;
}

interface OrbVisualSlot {
  root: THREE.Group;
  core: THREE.Mesh;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
}

interface ShotVisualSlot {
  root: THREE.Group;
  core: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  halo: THREE.Mesh;
  haloMat: THREE.MeshBasicMaterial;
}

/**
 * Pooled zero-GC 3D renderer for Boss attacks, ground telegraphs, Energetic Amber Orbs,
 * and homing player counter-shots!
 */
export function createBossCombatVisuals(
  accentHex: string,
  isSoftwareGl: boolean
): BossCombatVisuals {
  const group = new THREE.Group();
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

  // 1. Pooled lane hazards (telegraph ring + boulder / flame / meteor)
  const ringGeo = trackGeo(new THREE.RingGeometry(0.92, 1.38, 24));
  ringGeo.rotateX(-Math.PI * 0.5);
  const beamGeo = trackGeo(new THREE.CylinderGeometry(0.95, 1.25, 4.2, 12, 1, true));
  const boulderGeo = trackGeo(new THREE.DodecahedronGeometry(1.12, 0));
  const flameGeo = trackGeo(new THREE.ConeGeometry(1.1, 3.6, 10));
  const meteorGeo = trackGeo(new THREE.IcosahedronGeometry(1.18, 0));

  const boulderMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#785a3c',
      emissive: '#9a3412',
      emissiveIntensity: 0.35,
      roughness: 0.72,
    })
  );
  const flameMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fb923c',
      emissive: '#ef4444',
      emissiveIntensity: 1.45,
      roughness: 0.25,
      transparent: true,
      opacity: 0.92,
    })
  );
  const meteorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#312e81',
      emissive: '#f43f5e',
      emissiveIntensity: 1.35,
      roughness: 0.3,
    })
  );

  const laneSlots: LaneVisualSlot[] = [];
  for (let i = 0; i < 12; i++) {
    const slotRoot = new THREE.Group();
    slotRoot.visible = false;

    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#ef4444',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.08;
    slotRoot.add(ring);

    const beamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#f97316',
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.y = 2.1;
    slotRoot.add(beam);

    const boulder = new THREE.Mesh(boulderGeo, boulderMat);
    boulder.castShadow = !isSoftwareGl;
    boulder.position.y = 1.05;
    slotRoot.add(boulder);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.y = 1.8;
    slotRoot.add(flame);

    const meteor = new THREE.Mesh(meteorGeo, meteorMat);
    meteor.position.y = 1.25;
    slotRoot.add(meteor);

    group.add(slotRoot);
    laneSlots.push({
      root: slotRoot,
      ring,
      ringMat,
      beam,
      beamMat,
      boulder,
      flame,
      meteor,
    });
  }

  // 2. Pooled full-width waves (Shockwave to JUMP, Sail Sweep to SLIDE)
  const waveBarGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.42, 16.4, 12));
  waveBarGeo.rotateZ(Math.PI * 0.5);
  const waveGlowGeo = trackGeo(new THREE.PlaneGeometry(16.8, 1.35));
  waveGlowGeo.rotateX(-Math.PI * 0.5);

  const waveSlots: WaveVisualSlot[] = [];
  for (let i = 0; i < 3; i++) {
    const slotRoot = new THREE.Group();
    slotRoot.visible = false;

    const barMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 1.5,
        roughness: 0.2,
      })
    );
    const bar = new THREE.Mesh(waveBarGeo, barMat);
    slotRoot.add(bar);

    const glowMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const glow = new THREE.Mesh(waveGlowGeo, glowMat);
    slotRoot.add(glow);

    group.add(slotRoot);
    waveSlots.push({ root: slotRoot, bar, barMat, glow, glowMat });
  }

  // 3. Pooled Energetic Amber Orbs (safe-lane pickups that launch counter-shots!)
  const orbCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.62, 1));
  const orbRingGeo = trackGeo(new THREE.TorusGeometry(0.92, 0.085, 8, 22));
  const orbBeaconGeo = trackGeo(new THREE.RingGeometry(0.65, 1.15, 22));
  orbBeaconGeo.rotateX(-Math.PI * 0.5);

  const orbCoreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#f59e0b',
      emissiveIntensity: 1.65,
      roughness: 0.14,
      metalness: 0.25,
    })
  );
  const orbRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.9,
    })
  );
  const orbBeaconMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#facc15',
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );

  const orbSlots: OrbVisualSlot[] = [];
  for (let i = 0; i < 6; i++) {
    const slotRoot = new THREE.Group();
    slotRoot.visible = false;

    const core = new THREE.Mesh(orbCoreGeo, orbCoreMat);
    slotRoot.add(core);

    const ringOuter = new THREE.Mesh(orbRingGeo, orbRingMat);
    slotRoot.add(ringOuter);

    const ringInner = new THREE.Mesh(orbRingGeo, orbRingMat);
    ringInner.scale.setScalar(0.76);
    ringInner.rotation.x = Math.PI * 0.5;
    slotRoot.add(ringInner);

    const beacon = new THREE.Mesh(orbBeaconGeo, orbBeaconMat);
    beacon.position.y = -0.95;
    slotRoot.add(beacon);

    group.add(slotRoot);
    orbSlots.push({ root: slotRoot, core, ringOuter, ringInner });
  }

  // 4. Pooled homing Counter-Shots flying into Boss!
  const shotCoreGeo = trackGeo(new THREE.SphereGeometry(0.42, 10, 10));
  const shotHaloGeo = trackGeo(new THREE.SphereGeometry(0.74, 10, 10));

  const shotSlots: ShotVisualSlot[] = [];
  for (let i = 0; i < 8; i++) {
    const slotRoot = new THREE.Group();
    slotRoot.visible = false;

    const coreMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#fef08a',
      })
    );
    const core = new THREE.Mesh(shotCoreGeo, coreMat);
    slotRoot.add(core);

    const haloMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#f59e0b',
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      })
    );
    const halo = new THREE.Mesh(shotHaloGeo, haloMat);
    slotRoot.add(halo);

    group.add(slotRoot);
    shotSlots.push({ root: slotRoot, core, coreMat, halo, haloMat });
  }

  return {
    group,
    sync: (boss: BossDuelState | null, elapsedTime: number) => {
      for (const s of laneSlots) s.root.visible = false;
      for (const w of waveSlots) w.root.visible = false;
      for (const o of orbSlots) o.root.visible = false;
      for (const sh of shotSlots) sh.root.visible = false;

      if (!boss || (!boss.active && !boss.defeated)) return;

      let laneCursor = 0;
      let waveCursor = 0;

      for (const atk of boss.attacks) {
        if (atk.resolved) continue;
        const isTelegraph = !atk.active && atk.telegraphTimer > 0;
        const tNorm =
          atk.telegraphDuration > 0
            ? 1 - Math.min(1, atk.telegraphTimer / atk.telegraphDuration)
            : 1;

        if (atk.kind === 'shockwave' || atk.kind === 'sailSweep') {
          if (waveCursor >= waveSlots.length) continue;
          const slot = waveSlots[waveCursor++];
          slot.root.visible = true;
          const isSweep = atk.kind === 'sailSweep';
          const waveColor = isSweep ? '#f43f5e' : '#f59e0b';
          slot.barMat.color.set(waveColor);
          slot.barMat.emissive.set(waveColor);
          slot.glowMat.color.set(waveColor);

          slot.root.position.set(0, isSweep ? 1.68 : 0.42, atk.z);
          const pulse = isTelegraph ? 0.55 + tNorm * 0.45 : 1.0 + Math.sin(elapsedTime * 18) * 0.12;
          slot.bar.scale.set(1, pulse, pulse);
          slot.glow.position.y = isSweep ? -1.58 : -0.34;
          slot.glowMat.opacity = isTelegraph ? 0.35 + tNorm * 0.4 : 0.58;
          continue;
        }

        // Lane attacks: laneRocks, flameLanes, hornCharge, meteorBarrage
        for (const lx of atk.lanes) {
          if (laneCursor >= laneSlots.length) break;
          const slot = laneSlots[laneCursor++];
          slot.root.visible = true;
          slot.root.position.set(lx, 0, atk.z);

          slot.ring.visible = true;
          const ringScale = isTelegraph ? 0.78 + tNorm * 0.34 : 1.15;
          slot.ring.scale.setScalar(ringScale);
          slot.ringMat.color.set(
            atk.kind === 'meteorBarrage'
              ? '#f43f5e'
              : atk.kind === 'flameLanes'
                ? '#f97316'
                : '#ef4444'
          );
          slot.ringMat.opacity = isTelegraph
            ? 0.55 + Math.sin(elapsedTime * 20) * 0.25
            : 0.85;

          slot.beam.visible = isTelegraph;
          slot.beamMat.opacity = 0.14 + tNorm * 0.26;

          slot.boulder.visible = false;
          slot.flame.visible = false;
          slot.meteor.visible = false;

          if (atk.kind === 'laneRocks') {
            slot.boulder.visible = true;
            slot.boulder.position.y = isTelegraph ? 1.1 + (1 - tNorm) * 7.5 : 1.05;
            slot.boulder.rotation.set(elapsedTime * 2.5, elapsedTime * 1.8, 0);
          } else if (atk.kind === 'flameLanes' || atk.kind === 'hornCharge') {
            slot.flame.visible = !isTelegraph || tNorm > 0.65;
            const hScale = isTelegraph ? 0.25 + tNorm * 0.45 : 1.05 + Math.sin(elapsedTime * 18) * 0.15;
            slot.flame.scale.set(1.0, hScale, 1.0);
            slot.flame.position.y = 1.65 * hScale;
          } else {
            slot.meteor.visible = true;
            slot.meteor.position.y = isTelegraph ? 1.2 + (1 - tNorm) * 11.5 : 1.15;
            slot.meteor.rotation.set(elapsedTime * 3.8, elapsedTime * 2.4, 0);
          }
        }
      }

      // Sync Energetic Amber Orbs
      for (let i = 0; i < boss.orbs.length && i < orbSlots.length; i++) {
        const orb = boss.orbs[i];
        if (orb.collected) continue;
        const slot = orbSlots[i];
        slot.root.visible = true;
        const bob = Math.sin(elapsedTime * 5.2 + orb.id) * 0.22;
        slot.root.position.set(orb.x, orb.y + bob, orb.z);
        slot.core.rotation.set(elapsedTime * 2.4, elapsedTime * 3.1, 0);
        slot.ringOuter.rotation.set(elapsedTime * 2.1, elapsedTime * 1.6, 0);
        slot.ringInner.rotation.set(-elapsedTime * 2.6, elapsedTime * 2.0, 0);
      }

      // Sync Homing Counter-Shots
      for (let i = 0; i < boss.shots.length && i < shotSlots.length; i++) {
        const shot = boss.shots[i];
        const slot = shotSlots[i];
        slot.root.visible = true;
        slot.root.position.set(shot.x, shot.y, shot.z);
        slot.coreMat.color.set('#ffffff');
        slot.haloMat.color.set(shot.colorHex);
        const s = 0.85 + Math.sin(elapsedTime * 24) * 0.18;
        slot.halo.scale.setScalar(s);
      }
    },
    dispose: () => {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

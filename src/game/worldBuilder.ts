import * as THREE from 'three';
import {
  buildBiomeAtmosphere,
  type BuiltAtmosphere,
} from './atmosphereBuilder';
import {
  assemblePterodactylRig,
  createPterodactylAssets,
} from './creaturesBuilder';
import {
  applyFoliageWindSway,
  createCurvedFernGeometry,
  createCurvedPalmTrunkGeometry,
  createOrganicCanopyGeometry,
  createPalmCrownGeometry,
  createRedwoodTrunkGeometry,
  getBiomeFoliageMix,
} from './foliageBuilder';
import {
  createAnimatedWaterfallsGroup,
  createDistantVolcanoLandmark,
  createLayeredMountainRangeGeometry,
  getBiomeHorizonConfig,
} from './horizonBuilder';
import { createSeededRng } from './levels';
import {
  createAtmosphericSkyDome,
  createGodRaysGroup,
} from './skyVisuals';
import {
  createAnimatedStreamMaterial,
  createRiverbankGeometry,
  createSculptedBoulderGeometry,
  getBiomeSurfaceConfig,
} from './terrainVisuals';
import {
  createBarkTextures,
  createContactShadowTexture,
  createRockBumpTexture,
  createRockPbrTextures,
  createTrailTextures,
} from './textures';
import type { LevelLayout, ObstacleInstance, PickupInstance } from './types';

export interface ObstacleMeshBinding {
  data: ObstacleInstance;
  group: THREE.Group;
  rollingMesh?: THREE.Object3D;
  geyserJet?: THREE.Mesh;
  geyserGlow?: THREE.MeshStandardMaterial;
  jawTop?: THREE.Group;
  jawBottom?: THREE.Group;
  emberRock?: THREE.Mesh;
  warningRing?: THREE.Mesh;
  pteroBody?: THREE.Group;
  pteroLeftWing?: THREE.Group;
  pteroRightWing?: THREE.Group;
}

export interface PickupMeshBinding {
  data: PickupInstance;
  group: THREE.Group;
}

export interface FeaturePadMeshBinding {
  data: import('./types').FeaturePadInstance;
  group: THREE.Group;
  capMesh?: THREE.Object3D;
}

export interface BuildWorldOptions {
  startZ?: number;
  omitGoalArch?: boolean;
  omitSky?: boolean;
  omitAtmosphere?: boolean;
}

export interface BuiltWorld {
  group: THREE.Group;
  skyDome: THREE.Mesh | null;
  obstacleBindings: ObstacleMeshBinding[];
  pickupBindings: PickupMeshBinding[];
  padBindings: FeaturePadMeshBinding[];
  swayingCanopies: THREE.InstancedMesh[];
  goalBeacons: THREE.Mesh[];
  atmosphere: BuiltAtmosphere | null;
  updateVisuals: (elapsedTime: number) => void;
  dispose: () => void;
}

export function createSkyDome(
  skyTop: string,
  skyBottom: string,
  profile: import('./types').AmbientProfile = 'sunlitJungle',
  timeUniform: { value: number } = { value: 0 }
): THREE.Mesh {
  return createAtmosphericSkyDome(skyTop, skyBottom, profile, timeUniform);
}

function createEggGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const angle = t * Math.PI;
    const r = Math.sin(angle) * (0.42 - t * 0.11);
    const y = (t - 0.5) * 1.15;
    pts.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  return new THREE.LatheGeometry(pts, 16);
}

export function buildLevelWorld(
  layout: LevelLayout,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  options: BuildWorldOptions = {}
): BuiltWorld {
  const { level, obstacles, pickups, elevatedPaths, featurePads } = layout;
  const startZ = options.startZ ?? 0;
  const isEndlessChunk = Boolean(options.omitGoalArch);
  const pal = level.palette;
  const rng = createSeededRng(9123 + level.index * 541 + Math.abs(Math.round(startZ)));

  const worldGroup = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];
  const instMeshes: THREE.InstancedMesh[] = [];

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
  const trackInst = (m: THREE.InstancedMesh): THREE.InstancedMesh => {
    instMeshes.push(m);
    return m;
  };

  // Shared uniform driving organic GPU wind sway, water flow, clouds, and sunbeams across this world chunk
  const visualTimeUniform = { value: 0 };
  const surfaceCfg = getBiomeSurfaceConfig(level.ambientProfile);
  const foliageMix = getBiomeFoliageMix(level.ambientProfile);

  // Atmospheric Sky Dome with visible sun/moon disc, drifting FBM clouds & valley horizon mist
  let sky: THREE.Mesh | null = null;
  if (!options.omitSky) {
    sky = createAtmosphericSkyDome(
      pal.skyTop,
      pal.skyBottom,
      level.ambientProfile,
      visualTimeUniform
    );
    trackGeo(sky.geometry);
    trackMat(sky.material as THREE.Material);
    worldGroup.add(sky);
  }

  // Shared multi-layer PBR procedural textures (albedo + Sobel tangent normalMap + puddle roughnessMap)
  const trailTex = createTrailTextures(
    pal.pathColor,
    pal.groundColor,
    maxAnisotropy,
    surfaceCfg.wetness,
    surfaceCfg.puddleCount
  );
  trackTex(trailTex.map);
  trackTex(trailTex.normalMap);
  trackTex(trailTex.roughnessMap);
  const isBossZone = Boolean(level.bossId) && !isEndlessChunk;
  const trailLen = isEndlessChunk
    ? startZ === 0
      ? level.length + 50
      : level.length + 2
    : isBossZone
      ? level.length + 560
      : level.length + 110;
  const surfaceCenterZ = isEndlessChunk
    ? startZ === 0
      ? startZ - level.length * 0.5 + 24
      : startZ - level.length * 0.5
    : isBossZone
      ? startZ - level.length * 0.5 - 235
      : startZ - level.length * 0.5 - 10;

  const trailRepeatZ = Math.max(1, Math.round(trailLen / 10));
  trailTex.map.repeat.set(1, trailRepeatZ);
  trailTex.normalMap.repeat.set(1, trailRepeatZ);
  trailTex.roughnessMap.repeat.set(1, trailRepeatZ);

  const barkTex = createBarkTextures(maxAnisotropy);
  trackTex(barkTex.map);
  trackTex(barkTex.bumpMap);

  const rockBump = trackTex(createRockBumpTexture(maxAnisotropy));
  const rockPbr = createRockPbrTextures(pal.cliffColor, pal.foliageSecondary, maxAnisotropy);
  trackTex(rockPbr.map);
  trackTex(rockPbr.normalMap);
  trackTex(rockPbr.roughnessMap);
  const shadowTex = trackTex(createContactShadowTexture());

  // 1. Extended outdoor jungle basin floor (extends well beyond playable trail — never a floating box)
  const basinGeo = trackGeo(
    new THREE.PlaneGeometry(190, isEndlessChunk ? trailLen : trailLen + 90, 1, 1)
  );
  basinGeo.rotateX(-Math.PI * 0.5);
  const basinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.groundColor,
      bumpMap: rockBump,
      bumpScale: 0.08,
      roughness: 0.92,
      metalness: 0.0,
    })
  );
  const basin = new THREE.Mesh(basinGeo, basinMat);
  basin.position.set(0, -0.22, surfaceCenterZ);
  basin.receiveShadow = !isSoftwareGl;
  worldGroup.add(basin);

  // 2. Wide 19.2m 5-lane playable jungle trail surface with tangent normalMap + glossy damp puddle roughnessMap
  const trailGeo = trackGeo(new THREE.PlaneGeometry(19.2, trailLen, 1, 1));
  trailGeo.rotateX(-Math.PI * 0.5);
  const trailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: trailTex.map,
      normalMap: trailTex.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: trailTex.roughnessMap,
      roughness: 1.0,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const trail = new THREE.Mesh(trailGeo, trailMat);
  trail.position.set(0, 0.0, surfaceCenterZ);
  trail.receiveShadow = !isSoftwareGl;
  worldGroup.add(trail);

  // Sculpted organic embankments separating the playable trail from flanking water/lava streams
  const bankMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.groundColor,
      bumpMap: rockBump,
      bumpScale: 0.14,
      roughness: 0.86 - surfaceCfg.wetness * 0.18,
      metalness: 0.02,
    })
  );
  for (const side of [-1, 1] as const) {
    const bankGeo = trackGeo(createRiverbankGeometry(trailLen, side));
    const bankMesh = new THREE.Mesh(bankGeo, bankMat);
    bankMesh.position.set(side * 12.6, 0.02, surfaceCenterZ);
    bankMesh.receiveShadow = !isSoftwareGl;
    worldGroup.add(bankMesh);
  }

  // Smooth sculpted river stones & shore pebbles lining both embankments (InstancedMesh)
  const pebbleCount = isEndlessChunk ? 48 : isBossZone ? 140 : 96;
  const pebbleGeo = trackGeo(createSculptedBoulderGeometry(0.45, 7, true));
  const pebbleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rockPbr.map,
      normalMap: rockPbr.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: Math.max(0.28, 0.72 - surfaceCfg.wetness * 0.34),
      metalness: 0.05,
      vertexColors: true,
    })
  );
  const pebblesInst = trackInst(new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount));
  const pebbleDummy = new THREE.Object3D();
  for (let i = 0; i < pebbleCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const zSpanPeb = isEndlessChunk ? level.length : isBossZone ? trailLen - 24 : level.length + 40;
    const zBasePeb = isEndlessChunk ? startZ : startZ + 18;
    const zp = zBasePeb - (i / pebbleCount) * zSpanPeb + (rng() - 0.5) * 3.0;
    const xp = side * (13.6 + rng() * 2.4);
    pebbleDummy.position.set(xp, 0.04, zp);
    pebbleDummy.rotation.set(rng() * 0.6, rng() * Math.PI * 2, rng() * 0.6);
    pebbleDummy.scale.set(0.75 + rng() * 0.9, 0.35 + rng() * 0.35, 0.7 + rng() * 0.85);
    pebbleDummy.updateMatrix();
    pebblesInst.setMatrixAt(i, pebbleDummy.matrix);
  }
  pebblesInst.instanceMatrix.needsUpdate = true;
  pebblesInst.computeBoundingSphere();
  worldGroup.add(pebblesInst);

  // Flanking animated PBR river/lava streams in outdoor canyon margins
  const streamSegZ = Math.max(20, Math.min(90, Math.round(trailLen / 5)));
  const streamGeo = trackGeo(new THREE.PlaneGeometry(16, trailLen, 10, streamSegZ));
  streamGeo.rotateX(-Math.PI * 0.5);
  const isVolcanic = surfaceCfg.isLava;
  const streamMat = trackMat(
    createAnimatedStreamMaterial(
      pal.waterColor,
      pal.accentEmissive,
      surfaceCfg,
      visualTimeUniform
    )
  );
  for (const side of [-1, 1]) {
    const stream = new THREE.Mesh(streamGeo, streamMat);
    stream.position.set(side * 22.5, -0.05, surfaceCenterZ);
    worldGroup.add(stream);
  }

  // 3. Organic InstancedMesh Prehistoric Jungle: Curved Palms, Fluted Ancient Redwoods & Arching Ferns
  const sceneryLength = isBossZone ? trailLen - 20 : level.length;
  const totalTreeCount = Math.min(isBossZone ? 240 : 180, Math.floor(sceneryLength * 0.3));
  const palmCount = Math.max(4, Math.round(totalTreeCount * foliageMix.palmRatio));
  const redwoodCount = Math.max(4, totalTreeCount - palmCount);

  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: barkTex.map,
      bumpMap: barkTex.bumpMap,
      bumpScale: 0.09,
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  const redwoodTrunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: barkTex.map,
      bumpMap: barkTex.bumpMap,
      bumpScale: 0.1,
      roughness: 0.89,
      metalness: 0.02,
      vertexColors: true,
    })
  );

  const palmTrunkGeo = trackGeo(createCurvedPalmTrunkGeometry());
  const palmCrownGeo = trackGeo(createPalmCrownGeometry());
  const redwoodTrunkGeo = trackGeo(createRedwoodTrunkGeometry());
  const redwoodCanopyGeo = trackGeo(createOrganicCanopyGeometry());

  const palmCrownMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.64,
      metalness: 0.02,
      side: THREE.DoubleSide,
      vertexColors: true,
    })
  );
  applyFoliageWindSway(
    palmCrownMat,
    visualTimeUniform,
    foliageMix.windStrength * 1.15,
    foliageMix.windSpeed,
    6.4
  );

  const redwoodCanopyMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.02,
      vertexColors: true,
    })
  );
  applyFoliageWindSway(
    redwoodCanopyMat,
    visualTimeUniform,
    foliageMix.windStrength * 0.75,
    foliageMix.windSpeed * 0.85,
    5.4
  );

  const palmTrunksInst = trackInst(new THREE.InstancedMesh(palmTrunkGeo, trunkMat, palmCount));
  const palmCrownsInst = trackInst(new THREE.InstancedMesh(palmCrownGeo, palmCrownMat, palmCount));
  const redwoodTrunksInst = trackInst(
    new THREE.InstancedMesh(redwoodTrunkGeo, redwoodTrunkMat, redwoodCount)
  );
  const redwoodCanopiesInst = trackInst(
    new THREE.InstancedMesh(redwoodCanopyGeo, redwoodCanopyMat, redwoodCount)
  );

  palmTrunksInst.castShadow = !isSoftwareGl;
  palmCrownsInst.castShadow = !isSoftwareGl;
  redwoodTrunksInst.castShadow = !isSoftwareGl;
  redwoodCanopiesInst.castShadow = !isSoftwareGl;

  const dummy = new THREE.Object3D();
  const baseFoliageA = new THREE.Color(pal.foliagePrimary);
  const baseFoliageB = new THREE.Color(pal.foliageSecondary);
  const tint = new THREE.Color();

  const zSpanTrees = isEndlessChunk ? level.length : isBossZone ? trailLen - 20 : level.length + 52;
  const zBaseTrees = isEndlessChunk ? startZ : startZ + 22;

  let palmCursor = 0;
  let redwoodCursor = 0;
  for (let i = 0; i < totalTreeCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const zPos = zBaseTrees - (i / totalTreeCount) * zSpanTrees + (rng() - 0.5) * 4.2;
    const xPos = side * (11.8 + rng() * 14.5);
    const adjustedX =
      Math.abs(xPos) > 15.0 && Math.abs(xPos) < 28.0 ? side * (29 + rng() * 10) : xPos;
    const s = 0.85 + rng() * 0.45;

    const choosePalm =
      palmCursor < palmCount &&
      (redwoodCursor >= redwoodCount || rng() < foliageMix.palmRatio);

    dummy.position.set(adjustedX, -0.02, zPos);
    dummy.rotation.set((rng() - 0.5) * 0.08, rng() * Math.PI * 2, (rng() - 0.5) * 0.08);
    dummy.scale.set(s, s * (0.9 + rng() * 0.32), s);
    dummy.updateMatrix();

    tint.copy(baseFoliageA).lerp(baseFoliageB, rng());
    tint.offsetHSL(
      (rng() - 0.5) * foliageMix.canopyLeafTintShift,
      (rng() - 0.35) * 0.08,
      (rng() - 0.4) * 0.08
    );

    if (choosePalm) {
      palmTrunksInst.setMatrixAt(palmCursor, dummy.matrix);
      palmCrownsInst.setMatrixAt(palmCursor, dummy.matrix);
      palmCrownsInst.setColorAt(palmCursor, tint);
      palmCursor++;
    } else if (redwoodCursor < redwoodCount) {
      redwoodTrunksInst.setMatrixAt(redwoodCursor, dummy.matrix);
      redwoodCanopiesInst.setMatrixAt(redwoodCursor, dummy.matrix);
      redwoodCanopiesInst.setColorAt(redwoodCursor, tint);
      redwoodCursor++;
    }
  }

  for (const inst of [palmTrunksInst, palmCrownsInst, redwoodTrunksInst, redwoodCanopiesInst]) {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
  }
  worldGroup.add(palmTrunksInst, palmCrownsInst, redwoodTrunksInst, redwoodCanopiesInst);

  // Instanced lush arching prehistoric jungle ferns lining both edges of the wide trail
  const fernCount = Math.max(
    18,
    Math.min(isBossZone ? 300 : 240, Math.floor(sceneryLength * 0.46 * foliageMix.fernDensity))
  );
  const fernGeo = trackGeo(createCurvedFernGeometry());
  const fernMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.66,
      metalness: 0.02,
      side: THREE.DoubleSide,
      vertexColors: true,
    })
  );
  applyFoliageWindSway(
    fernMat,
    visualTimeUniform,
    foliageMix.windStrength * 0.55,
    foliageMix.windSpeed * 1.25,
    0.05
  );
  const fernsInst = trackInst(new THREE.InstancedMesh(fernGeo, fernMat, fernCount));
  for (let i = 0; i < fernCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const zSpan = isEndlessChunk ? level.length : isBossZone ? trailLen - 24 : level.length + 38;
    const zBase = isEndlessChunk ? startZ : startZ + 18;
    const zPos = zBase - (i / fernCount) * zSpan + (rng() - 0.5) * 2.5;
    const xPos = side * (9.7 + rng() * 3.4);
    const s = 0.78 + rng() * 0.58;
    dummy.position.set(xPos, 0.0, zPos);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s, s * (0.85 + rng() * 0.3), s);
    dummy.updateMatrix();
    fernsInst.setMatrixAt(i, dummy.matrix);
    tint.copy(baseFoliageB).lerp(baseFoliageA, rng() * 0.7);
    tint.offsetHSL((rng() - 0.5) * 0.04, 0.04, (rng() - 0.45) * 0.08);
    fernsInst.setColorAt(i, tint);
  }
  fernsInst.instanceMatrix.needsUpdate = true;
  if (fernsInst.instanceColor) fernsInst.instanceColor.needsUpdate = true;
  fernsInst.computeBoundingSphere();
  worldGroup.add(fernsInst);

  // Sculpted stratified perimeter cliff outcrops flanking the far outer edges (no boxy walls!)
  const cliffCount = isEndlessChunk ? 26 : isBossZone ? 104 : 72;
  const cliffGeo = trackGeo(createSculptedBoulderGeometry(6.5, 43, true));
  const cliffMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rockPbr.map,
      normalMap: rockPbr.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: rockPbr.roughnessMap,
      roughness: 0.94,
      metalness: 0.04,
      vertexColors: true,
    })
  );
  const cliffsInst = trackInst(new THREE.InstancedMesh(cliffGeo, cliffMat, cliffCount));
  for (let i = 0; i < cliffCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const zSpan = isEndlessChunk ? level.length : isBossZone ? trailLen + 40 : level.length + 95;
    const zBase = isEndlessChunk ? startZ : startZ + 25;
    const zPos = zBase - (i / cliffCount) * zSpan;
    const xPos = side * (36 + rng() * 18);
    dummy.position.set(xPos, 3.5 + rng() * 5, zPos);
    dummy.rotation.set(rng() * 0.6, rng() * Math.PI, rng() * 0.4);
    dummy.scale.set(1.1 + rng() * 1.2, 1.3 + rng() * 1.8, 1.4 + rng() * 1.4);
    dummy.updateMatrix();
    cliffsInst.setMatrixAt(i, dummy.matrix);
  }
  cliffsInst.instanceMatrix.needsUpdate = true;
  cliffsInst.computeBoundingSphere();
  worldGroup.add(cliffsInst);

  // Tall silhouette landmarks framed in spawn vista and along the trail!
  const landmarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: rockPbr.map,
      normalMap: rockPbr.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: rockPbr.roughnessMap,
      roughness: 0.88,
      metalness: 0.05,
    })
  );
  const glowAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.accentEmissive,
      emissive: pal.accentEmissive,
      emissiveIntensity: 0.72,
      roughness: 0.25,
      metalness: 0.15,
    })
  );

  // Place tall scenic stone arches / crystal monoliths / volcanic spires every ~65m starting right at -28m so spawn camera sees a grand landmark!
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(1.1, 1.65, 12.2, 7));
  const beamGeo = trackGeo(new THREE.BoxGeometry(24.5, 1.8, 2.2));
  const crystalSpireGeo = trackGeo(new THREE.OctahedronGeometry(2.4, 0));

  const fossilRibGeo = trackGeo(
    new THREE.TorusGeometry(11.8, 0.72, 7, 18, Math.PI * 0.84)
  );
  const iceShardMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 0.28,
      roughness: 0.14,
      metalness: 0.08,
      clearcoat: 0.9,
      transparent: true,
      opacity: 0.88,
    })
  );
  const fossilBoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e7e1d1',
      roughness: 0.78,
      metalness: 0.04,
    })
  );

  const landmarkEndZ = isBossZone
    ? startZ - level.length - 490
    : startZ - level.length + 28;

  for (let lz = startZ - 36; lz > landmarkEndZ; lz -= 78) {
    const landmarkGroup = new THREE.Group();
    landmarkGroup.position.set(0, 0, lz);

    if (level.landmarkStyle === 'arch' || level.landmarkStyle === 'totem') {
      for (const side of [-1, 1]) {
        const p = new THREE.Mesh(pillarGeo, landmarkMat);
        p.position.set(side * 11.4, 6.0, 0);
        landmarkGroup.add(p);

        const gem = new THREE.Mesh(crystalSpireGeo, glowAccentMat);
        gem.scale.set(0.35, 0.78, 0.35);
        gem.position.set(side * 11.4, 12.8, 0);
        landmarkGroup.add(gem);
      }
      if (level.landmarkStyle === 'arch') {
        const beam = new THREE.Mesh(beamGeo, landmarkMat);
        beam.position.set(0, 12.0, 0);
        landmarkGroup.add(beam);
      }
    } else if (level.landmarkStyle === 'crystals') {
      for (const side of [-1, 1]) {
        const c1 = new THREE.Mesh(crystalSpireGeo, glowAccentMat);
        c1.scale.set(0.95, 3.4, 0.95);
        c1.position.set(side * 12.5, 5.8, 0);
        c1.rotation.z = side * 0.22;
        landmarkGroup.add(c1);
      }
    } else if (level.landmarkStyle === 'glacier') {
      for (const side of [-1, 1]) {
        const shardMain = new THREE.Mesh(crystalSpireGeo, iceShardMat);
        shardMain.scale.set(1.25, 4.2, 1.1);
        shardMain.position.set(side * 13.0, 6.8, 0);
        shardMain.rotation.z = side * 0.18;
        landmarkGroup.add(shardMain);

        const shardSide = new THREE.Mesh(crystalSpireGeo, glowAccentMat);
        shardSide.scale.set(0.62, 2.1, 0.62);
        shardSide.position.set(side * 10.6, 3.2, 2.2);
        shardSide.rotation.z = side * -0.14;
        landmarkGroup.add(shardSide);
      }
    } else if (level.landmarkStyle === 'ruins') {
      for (const side of [-1, 1]) {
        const base = new THREE.Mesh(pillarGeo, landmarkMat);
        base.scale.set(1.2, 0.95, 1.2);
        base.position.set(side * 11.8, 5.5, 0);
        landmarkGroup.add(base);

        const rune = new THREE.Mesh(crystalSpireGeo, glowAccentMat);
        rune.scale.set(0.48, 0.9, 0.48);
        rune.position.set(side * 11.8, 12.2, 0);
        landmarkGroup.add(rune);
      }
      const lintel = new THREE.Mesh(beamGeo, landmarkMat);
      lintel.scale.set(1.04, 1.15, 1.25);
      lintel.position.set(0, 11.3, 0);
      landmarkGroup.add(lintel);
    } else if (level.landmarkStyle === 'fossils') {
      const ribArch = new THREE.Mesh(fossilRibGeo, fossilBoneMat);
      ribArch.position.set(0, 1.4, 0);
      ribArch.rotation.z = Math.PI * 0.08;
      landmarkGroup.add(ribArch);
      for (const side of [-1, 1]) {
        const lantern = new THREE.Mesh(crystalSpireGeo, glowAccentMat);
        lantern.scale.set(0.35, 0.65, 0.35);
        lantern.position.set(side * 11.5, 2.4, 0);
        landmarkGroup.add(lantern);
      }
    } else if (level.landmarkStyle === 'meteor') {
      for (const side of [-1, 1]) {
        const monolith = new THREE.Mesh(pillarGeo, landmarkMat);
        monolith.scale.set(1.35, 1.55, 1.35);
        monolith.position.set(side * 13.8, 8.2, 0);
        monolith.rotation.z = side * -0.16;
        landmarkGroup.add(monolith);

        const meteorCore = new THREE.Mesh(crystalSpireGeo, glowAccentMat);
        meteorCore.scale.set(0.85, 1.45, 0.85);
        meteorCore.position.set(side * 11.8, 16.5, 0);
        meteorCore.rotation.z = side * 0.3;
        landmarkGroup.add(meteorCore);
      }
    } else {
      for (const side of [-1, 1]) {
        const spire = new THREE.Mesh(pillarGeo, landmarkMat);
        spire.scale.set(1.3, 1.5, 1.3);
        spire.position.set(side * 13.5, 8.2, 0);
        landmarkGroup.add(spire);
        const cap = new THREE.Mesh(crystalSpireGeo, glowAccentMat);
        cap.scale.set(0.58, 0.95, 0.58);
        cap.position.set(side * 13.5, 17.5, 0);
        landmarkGroup.add(cap);
      }
    }
    worldGroup.add(landmarkGroup);
  }

  // 4. Shared materials & geometries for Obstacles
  const rockObsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ddd6c8',
      map: rockPbr.map,
      normalMap: rockPbr.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: rockPbr.roughnessMap,
      roughness: 0.92,
      metalness: 0.05,
      vertexColors: true,
    })
  );
  const mossCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.foliageSecondary,
      roughness: 0.8,
      metalness: 0.02,
    })
  );
  const mudMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3a2b1c',
      roughness: 0.22,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const crystalObsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pal.accentEmissive,
      emissive: pal.accentEmissive,
      emissiveIntensity: 0.42,
      roughness: 0.18,
      metalness: 0.15,
      transparent: true,
      opacity: 0.92,
    })
  );
  const plantLeafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1e6e3f',
      roughness: 0.65,
      metalness: 0.02,
    })
  );
  const plantJawMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#b82a45',
      emissive: '#590d1f',
      emissiveIntensity: 0.25,
      roughness: 0.42,
      metalness: 0.05,
    })
  );
  const toothMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#f5f0dc',
      roughness: 0.35,
      metalness: 0.05,
    })
  );
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    })
  );

  const shadowDiscGeo = trackGeo(new THREE.CircleGeometry(1.15, 16));
  shadowDiscGeo.rotateX(-Math.PI * 0.5);

  const logTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.52, 3.1, 10));
  logTrunkGeo.rotateZ(Math.PI * 0.5);
  const logStubGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 0.8, 7));
  const logMossGeo = trackGeo(new THREE.SphereGeometry(0.45, 8, 6));
  const boulderGeo = trackGeo(createSculptedBoulderGeometry(1.04, 17, true));
  const rollingBoulderGeo = trackGeo(createSculptedBoulderGeometry(1.02, 31, false));
  const crystalGeo = trackGeo(new THREE.OctahedronGeometry(0.82, 0));
  const steamJetGeo = trackGeo(new THREE.CylinderGeometry(0.65, 0.32, 3.6, 10, 1, true));
  steamJetGeo.translate(0, 1.8, 0);
  const warningRingGeo = trackGeo(new THREE.RingGeometry(0.75, 1.15, 22));
  warningRingGeo.rotateX(-Math.PI * 0.5);

  // Shared obstacle sub-geometries hoisted out of loop (prevents hundreds of duplicate GPU buffers!)
  const vinePostGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.38, 2.75, 8));
  const vineCrossGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 4.9, 8));
  vineCrossGeo.rotateZ(Math.PI * 0.5);
  const vineDrapeGeo = trackGeo(new THREE.ConeGeometry(0.28, 0.95, 5));
  vineDrapeGeo.rotateX(Math.PI);
  const mudPoolGeo = trackGeo(new THREE.CylinderGeometry(1.65, 1.75, 0.08, 16));
  const mudBubbleGeo = trackGeo(new THREE.SphereGeometry(0.2, 8, 8));
  const geyserCraterGeo = trackGeo(new THREE.CylinderGeometry(0.68, 1.15, 0.52, 10));
  const geyserCoreGeo = trackGeo(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 10));
  const snapStemGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.35, 1.0, 8));
  const snapLeafGeo = trackGeo(new THREE.ConeGeometry(0.42, 1.15, 5));
  const snapJawGeo = trackGeo(
    new THREE.SphereGeometry(0.68, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5)
  );
  const snapToothGeo = trackGeo(new THREE.ConeGeometry(0.06, 0.22, 5));
  const rollingRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#f59e0b',
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  const geyserJetMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isVolcanic ? '#ff7b29' : '#e0f7fa',
      emissive: isVolcanic ? '#ff4500' : '#7dd3fc',
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.76,
      depthWrite: false,
    })
  );
  const emberRockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#3b1c17',
      emissive: '#ff5511',
      emissiveIntensity: 1.15,
      roughness: 0.65,
      flatShading: true,
    })
  );
  const pteroAssets = createPterodactylAssets(trackGeo, trackMat);

  const obstacleBindings: ObstacleMeshBinding[] = [];

  for (const obs of obstacles) {
    const group = new THREE.Group();
    group.position.set(obs.x, 0, obs.z);

    // Contact shadow grounding
    const sh = new THREE.Mesh(shadowDiscGeo, shadowMat);
    sh.position.y = 0.018;
    sh.scale.set(obs.width * 0.55, 1, obs.depth * 0.55);
    group.add(sh);

    const binding: ObstacleMeshBinding = { data: obs, group };

    if (obs.kind === 'log') {
      // Composite fallen mossy log: trunk + side branch stub + moss patches
      const trunk = new THREE.Mesh(logTrunkGeo, trunkMat);
      trunk.position.y = 0.5;
      trunk.castShadow = !isSoftwareGl;
      group.add(trunk);

      const stub = new THREE.Mesh(logStubGeo, trunkMat);
      stub.position.set(0.65, 0.85, 0.12);
      stub.rotation.z = -0.55;
      group.add(stub);

      const moss = new THREE.Mesh(logMossGeo, mossCapMat);
      moss.scale.set(1.6, 0.38, 0.85);
      moss.position.set(-0.4, 0.94, 0);
      group.add(moss);
    } else if (obs.kind === 'boulder' || obs.kind === 'rollingBoulder') {
      const rockHolder = new THREE.Group();
      rockHolder.position.y = 0.95;
      const activeBoulderGeo = obs.kind === 'rollingBoulder' ? rollingBoulderGeo : boulderGeo;
      const mainRock = new THREE.Mesh(activeBoulderGeo, rockObsMat);
      mainRock.scale.set(1.05, 0.95, 1.0);
      mainRock.castShadow = !isSoftwareGl;
      rockHolder.add(mainRock);

      const subRock = new THREE.Mesh(activeBoulderGeo, rockObsMat);
      subRock.scale.set(0.58, 0.52, 0.62);
      subRock.position.set(0.62, -0.32, 0.25);
      rockHolder.add(subRock);

      if (obs.kind === 'boulder') {
        const cap = new THREE.Mesh(boulderGeo, mossCapMat);
        cap.scale.set(0.76, 0.32, 0.72);
        cap.position.set(-0.08, 0.68, 0);
        rockHolder.add(cap);
      } else {
        // Rolling boulder warning accent band + spin reference
        const ring = new THREE.Mesh(warningRingGeo, rollingRingMat);
        ring.position.y = 0.025;
        ring.scale.setScalar(1.3);
        group.add(ring);
        binding.rollingMesh = rockHolder;
      }
      group.add(rockHolder);
    } else if (obs.kind === 'vineArch') {
      // Two gnarled pillars flanking an overhead mossy branch with hanging vines (clear crouch opening below y=1.18)
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(vinePostGeo, trunkMat);
        post.position.set(side * 2.15, 1.38, 0);
        post.castShadow = !isSoftwareGl;
        group.add(post);
      }
      const cross = new THREE.Mesh(vineCrossGeo, trunkMat);
      cross.position.set(0, 2.1, 0);
      cross.castShadow = !isSoftwareGl;
      group.add(cross);

      // Dense hanging jungle vine curtain down to y = 1.25 (curved leafy tendrils cueing crouch/slide!)
      for (let v = -3; v <= 3; v++) {
        const drape = new THREE.Mesh(vineDrapeGeo, mossCapMat);
        const lenScale = 0.88 + ((v + 4) % 3) * 0.14;
        drape.position.set(v * 0.52, 1.66 - (lenScale - 1) * 0.25, (v % 2) * 0.16);
        drape.scale.set(0.85, lenScale, 0.85);
        drape.rotation.z = Math.sin(v * 1.4) * 0.12;
        group.add(drape);
      }
    } else if (obs.kind === 'mudPool') {
      const pool = new THREE.Mesh(mudPoolGeo, mudMat);
      pool.scale.set(1.05, 1, 1.18);
      pool.position.y = 0.03;
      group.add(pool);

      for (let b = 0; b < 3; b++) {
        const bub = new THREE.Mesh(mudBubbleGeo, mudMat);
        bub.position.set((b - 1) * 0.72, 0.09, (b % 2 === 0 ? 0.5 : -0.45));
        bub.scale.set(1, 0.55, 1);
        group.add(bub);
      }
    } else if (obs.kind === 'geyser') {
      // Rocky crater vent + glowing heat core + animated steam jet
      const crater = new THREE.Mesh(geyserCraterGeo, landmarkMat);
      crater.position.y = 0.25;
      group.add(crater);

      const coreMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: pal.accentEmissive,
          emissive: pal.accentEmissive,
          emissiveIntensity: 0.2,
          roughness: 0.3,
        })
      );
      const core = new THREE.Mesh(geyserCoreGeo, coreMat);
      core.position.y = 0.48;
      group.add(core);

      const jet = new THREE.Mesh(steamJetGeo, geyserJetMat);
      jet.position.y = 0.38;
      jet.scale.set(1, 0.01, 1);
      jet.visible = false;
      group.add(jet);

      const ring = new THREE.Mesh(
        warningRingGeo,
        trackMat(
          new THREE.MeshBasicMaterial({
            color: '#f97316',
            transparent: true,
            opacity: 0.0,
            depthWrite: false,
          })
        )
      );
      ring.position.y = 0.03;
      ring.scale.setScalar(1.25);
      group.add(ring);

      binding.geyserJet = jet;
      binding.geyserGlow = coreMat;
      binding.warningRing = ring;
    } else if (obs.kind === 'snapPlant') {
      // Prehistoric snapping carnivorous plant with hinged jaws
      const stem = new THREE.Mesh(snapStemGeo, plantLeafMat);
      stem.position.y = 0.5;
      group.add(stem);

      // Base foliage rosette
      for (let l = 0; l < 4; l++) {
        const lf = new THREE.Mesh(snapLeafGeo, plantLeafMat);
        const a = (l / 4) * Math.PI * 2;
        lf.position.set(Math.cos(a) * 0.55, 0.25, Math.sin(a) * 0.55);
        lf.rotation.z = -Math.cos(a) * 1.1;
        lf.rotation.x = Math.sin(a) * 1.1;
        group.add(lf);
      }

      const jawTop = new THREE.Group();
      jawTop.position.set(0, 1.15, 0);
      const topShell = new THREE.Mesh(snapJawGeo, plantJawMat);
      jawTop.add(topShell);
      for (let t = -2; t <= 2; t++) {
        const th = new THREE.Mesh(snapToothGeo, toothMat);
        th.position.set(t * 0.22, -0.05, 0.56);
        th.rotation.x = Math.PI;
        jawTop.add(th);
      }
      group.add(jawTop);

      const jawBottom = new THREE.Group();
      jawBottom.position.set(0, 1.12, 0);
      const botShell = new THREE.Mesh(snapJawGeo, plantJawMat);
      botShell.rotation.x = Math.PI;
      jawBottom.add(botShell);
      group.add(jawBottom);

      binding.jawTop = jawTop;
      binding.jawBottom = jawBottom;
    } else if (obs.kind === 'crystalBarrier') {
      // Cluster of 4 prehistoric faceted quartz crystal spires
      const offsets = [
        { x: -0.75, s: 1.0, h: 2.3, rz: 0.18 },
        { x: 0.0, s: 1.25, h: 2.8, rz: -0.05 },
        { x: 0.78, s: 0.95, h: 2.1, rz: -0.2 },
      ];
      for (const o of offsets) {
        const c = new THREE.Mesh(crystalGeo, crystalObsMat);
        c.scale.set(o.s * 0.68, o.h * 0.65, o.s * 0.68);
        c.position.set(o.x, o.h * 0.48, 0);
        c.rotation.z = o.rz;
        c.castShadow = !isSoftwareGl;
        group.add(c);
      }
    } else if (obs.kind === 'emberDrop') {
      // Ground landing target ring (telegraph!) + dropping volcanic boulder
      const ring = new THREE.Mesh(
        warningRingGeo,
        trackMat(
          new THREE.MeshBasicMaterial({
            color: '#ff4d1a',
            transparent: true,
            opacity: 0.15,
            depthWrite: false,
          })
        )
      );
      ring.position.y = 0.035;
      ring.scale.setScalar(1.3);
      group.add(ring);

      const rock = new THREE.Mesh(boulderGeo, emberRockMat);
      rock.scale.setScalar(0.85);
      rock.position.y = 14;
      rock.visible = false;
      group.add(rock);

      binding.warningRing = ring;
      binding.emberRock = rock;
    } else if (obs.kind === 'pterodactyl') {
      const rig = assemblePterodactylRig(pteroAssets, warningRingGeo, trackMat, isSoftwareGl);
      group.add(rig.group);
      binding.warningRing = rig.warningRing;
      binding.pteroBody = rig.bodyHolder;
      binding.pteroLeftWing = rig.leftWing;
      binding.pteroRightWing = rig.rightWing;
    }

    worldGroup.add(group);
    obstacleBindings.push(binding);
  }

  // 5. Pickups: glowing Amber Gems + sculpted Golden Dinosaur Eggs
  const amberGeo = trackGeo(new THREE.OctahedronGeometry(0.44, 0));
  const amberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffb703',
      emissive: '#f59e0b',
      emissiveIntensity: 0.55,
      roughness: 0.16,
      metalness: 0.18,
    })
  );
  const eggGeo = trackGeo(createEggGeometry());
  const eggMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fde047',
      emissive: '#eab308',
      emissiveIntensity: 0.65,
      roughness: 0.18,
      metalness: 0.45,
    })
  );
  const haloGeo = trackGeo(new THREE.TorusGeometry(0.68, 0.055, 8, 20));
  const haloMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.72,
    })
  );

  // Rare Power-up materials (Magnet cyan, Crystal Shield violet, Slow-Mo aqua, Amber Heart ruby)
  const powerupMats: Record<string, THREE.MeshStandardMaterial> = {
    powerupMagnet: trackMat(
      new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.85,
        roughness: 0.16,
        metalness: 0.35,
      })
    ),
    powerupShield: trackMat(
      new THREE.MeshStandardMaterial({
        color: '#c084fc',
        emissive: '#9333ea',
        emissiveIntensity: 0.85,
        roughness: 0.16,
        metalness: 0.35,
      })
    ),
    powerupSlowMo: trackMat(
      new THREE.MeshStandardMaterial({
        color: '#22d3ee',
        emissive: '#0891b2',
        emissiveIntensity: 0.85,
        roughness: 0.16,
        metalness: 0.35,
      })
    ),
    powerupHeart: trackMat(
      new THREE.MeshStandardMaterial({
        color: '#fb7185',
        emissive: '#e11d48',
        emissiveIntensity: 0.85,
        roughness: 0.16,
        metalness: 0.25,
      })
    ),
  };
  const powerupRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.78,
    })
  );
  const powerupCoreGeo = trackGeo(new THREE.IcosahedronGeometry(0.5, 0));

  const pickupBindings: PickupMeshBinding[] = [];
  for (const p of pickups) {
    const g = new THREE.Group();
    g.position.set(p.x, p.y, p.z);

    if (p.kind === 'amber') {
      const gem = new THREE.Mesh(amberGeo, amberMat);
      gem.scale.set(0.85, 1.25, 0.85);
      g.add(gem);
    } else if (p.kind === 'egg') {
      const egg = new THREE.Mesh(eggGeo, eggMat);
      g.add(egg);
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.rotation.x = Math.PI * 0.5;
      g.add(halo);
    } else {
      // Sculpted glowing rare Power-up crystal with dual orbital energy rings!
      const pMat = powerupMats[p.kind] ?? powerupMats.powerupMagnet;
      const core = new THREE.Mesh(powerupCoreGeo, pMat);
      if (p.kind === 'powerupHeart') {
        core.scale.set(1.05, 1.15, 0.72);
      } else if (p.kind === 'powerupSlowMo') {
        core.scale.set(0.85, 1.35, 0.85);
      }
      g.add(core);
      const ringA = new THREE.Mesh(haloGeo, powerupRingMat);
      ringA.rotation.x = Math.PI * 0.42;
      g.add(ringA);
      const ringB = new THREE.Mesh(haloGeo, powerupRingMat);
      ringB.rotation.y = Math.PI * 0.5;
      ringB.scale.setScalar(0.88);
      g.add(ringB);
    }

    worldGroup.add(g);
    pickupBindings.push({ data: p, group: g });
  }

  // 6. Elevated Shortcut Bridges & Climb Ramps (Alternative Upper Routes!)
  const bridgeWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#a36f3e',
      map: barkTex.map,
      bumpMap: barkTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const bridgeStoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#8c8172',
      bumpMap: rockBump,
      bumpScale: 0.1,
      roughness: 0.82,
      metalness: 0.06,
    })
  );
  const bridgeCrystalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#93c5fd',
      emissive: pal.accentEmissive,
      emissiveIntensity: 0.28,
      roughness: 0.25,
      metalness: 0.18,
    })
  );
  const rampGuideMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#fde047',
      transparent: true,
      opacity: 0.82,
    })
  );

  const chevronGeo = trackGeo(new THREE.ConeGeometry(0.42, 0.85, 3));
  chevronGeo.rotateX(-Math.PI * 0.5);

  for (const ep of elevatedPaths) {
    const epGroup = new THREE.Group();
    const deckMat =
      ep.style === 'crystalWalk'
        ? bridgeCrystalMat
        : ep.style === 'stoneRidge'
          ? bridgeStoneMat
          : bridgeWoodMat;

    const totalLen = Math.abs(ep.zEnd - ep.zStart);
    const flatLen = Math.max(4, totalLen - ep.rampLength);

    // Entry Climb Ramp (tilted slab connecting ground y=0 up to deck y=ep.height)
    const rampHyp = Math.hypot(ep.rampLength, ep.height);
    const rampAngle = Math.atan2(ep.height, ep.rampLength);
    const rampGeo = trackGeo(new THREE.BoxGeometry(ep.width, 0.28, rampHyp));
    const rampMesh = new THREE.Mesh(rampGeo, deckMat);
    rampMesh.position.set(
      ep.x,
      ep.height * 0.5 - 0.12,
      ep.zStart - ep.rampLength * 0.5
    );
    rampMesh.rotation.x = rampAngle;
    rampMesh.receiveShadow = !isSoftwareGl;
    epGroup.add(rampMesh);

    // Glowing yellow guide arrows along the ramp so shortcuts read immediately!
    for (let c = 0; c < 3; c++) {
      const t = (c + 0.6) / 3.4;
      const ch = new THREE.Mesh(chevronGeo, rampGuideMat);
      ch.position.set(
        ep.x,
        ep.height * t + 0.14,
        ep.zStart - ep.rampLength * t
      );
      ch.rotation.x = rampAngle;
      epGroup.add(ch);
    }

    // Main Elevated Shortcut Deck
    const flatGeo = trackGeo(new THREE.BoxGeometry(ep.width, 0.34, flatLen));
    const flatMesh = new THREE.Mesh(flatGeo, deckMat);
    const flatCenterZ = ep.zStart - ep.rampLength - flatLen * 0.5;
    flatMesh.position.set(ep.x, ep.height - 0.17, flatCenterZ);
    flatMesh.receiveShadow = !isSoftwareGl;
    epGroup.add(flatMesh);

    // Support stilts & side border rails grounded cleanly to y = 0
    const stiltGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.24, ep.height, 7));
    const railPostGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 0.72, 6));
    const railBeamGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.12, flatLen));
    const stiltCount = Math.max(2, Math.floor(flatLen / 9) + 1);
    for (let s = 0; s < stiltCount; s++) {
      const sz = ep.zStart - ep.rampLength - (s / Math.max(1, stiltCount - 1)) * flatLen;
      for (const side of [-1, 1]) {
        const stilt = new THREE.Mesh(stiltGeo, trunkMat);
        stilt.position.set(ep.x + side * (ep.width * 0.44), ep.height * 0.5, sz);
        epGroup.add(stilt);

        const post = new THREE.Mesh(railPostGeo, trunkMat);
        post.position.set(ep.x + side * (ep.width * 0.46), ep.height + 0.34, sz);
        epGroup.add(post);
      }
    }
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(railBeamGeo, glowAccentMat);
      rail.position.set(ep.x + side * (ep.width * 0.46), ep.height + 0.58, flatCenterZ);
      epGroup.add(rail);
    }

    worldGroup.add(epGroup);
  }

  // 7. Feature Pads: Turbo Boost Pads & Giant Prehistoric Bounce Mushrooms
  const padBindings: FeaturePadMeshBinding[] = [];
  const boostBaseGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.12, 3.2));
  const boostBaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1e3a4c',
      roughness: 0.4,
      metalness: 0.25,
    })
  );
  const boostGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#38bdf8',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.95,
      roughness: 0.2,
    })
  );
  const mushStalkGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.62, 0.72, 10));
  const mushCapGeo = trackGeo(
    new THREE.SphereGeometry(1.38, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)
  );
  const mushSpotGeo = trackGeo(new THREE.SphereGeometry(0.18, 8, 6));
  const mushStalkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#efe7cf',
      roughness: 0.72,
    })
  );
  const mushCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#e63946',
      emissive: '#9b1c26',
      emissiveIntensity: 0.3,
      roughness: 0.32,
      metalness: 0.05,
    })
  );
  const mushSpotMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#fef08a',
      emissive: '#facc15',
      emissiveIntensity: 0.4,
      roughness: 0.35,
    })
  );

  for (const pad of featurePads) {
    const g = new THREE.Group();
    g.position.set(pad.x, pad.y, pad.z);

    if (pad.kind === 'boostPad') {
      const base = new THREE.Mesh(boostBaseGeo, boostBaseMat);
      base.position.y = 0.06;
      g.add(base);

      for (let i = -1; i <= 1; i++) {
        const ch = new THREE.Mesh(chevronGeo, boostGlowMat);
        ch.scale.set(1.45, 1.0, 0.8);
        ch.position.set(0, 0.16, i * 0.85);
        g.add(ch);
      }
      padBindings.push({ data: pad, group: g });
    } else {
      // Composite Giant Elastic Prehistoric Mushroom!
      const stalk = new THREE.Mesh(mushStalkGeo, mushStalkMat);
      stalk.position.y = 0.36;
      g.add(stalk);

      const capHolder = new THREE.Group();
      capHolder.position.y = 0.52;
      const cap = new THREE.Mesh(mushCapGeo, mushCapMat);
      cap.scale.set(1, 0.58, 1);
      capHolder.add(cap);

      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2;
        const spot = new THREE.Mesh(mushSpotGeo, mushSpotMat);
        spot.position.set(Math.cos(a) * 0.72, 0.52, Math.sin(a) * 0.72);
        spot.scale.set(1, 0.45, 1);
        capHolder.add(spot);
      }
      g.add(capHolder);
      padBindings.push({ data: pad, group: g, capMesh: capHolder });
    }
    worldGroup.add(g);
  }

  const goalBeacons: THREE.Mesh[] = [];
  if (!options.omitGoalArch && !isBossZone) {
    // 8. Grand Sanctuary Goal Arch at z = startZ - level.length (widened for the 16.4m trail!)
    const goalGroup = new THREE.Group();
    goalGroup.position.set(0, 0, startZ - level.length);

    const goalStoneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#787061',
        bumpMap: rockBump,
        bumpScale: 0.14,
        roughness: 0.82,
        metalness: 0.08,
      })
    );
    const goalGoldMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#f59e0b',
        emissiveIntensity: 0.85,
        roughness: 0.22,
        metalness: 0.65,
      })
    );

    const gPillarGeo = trackGeo(new THREE.BoxGeometry(2.1, 9.4, 2.1));
    const gLintelGeo = trackGeo(new THREE.BoxGeometry(20.6, 1.9, 2.5));
    const gBeaconGeo = trackGeo(new THREE.OctahedronGeometry(1.05, 0));

    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(gPillarGeo, goalStoneMat);
      col.position.set(side * 9.0, 4.7, 0);
      goalGroup.add(col);

      const brazier = new THREE.Mesh(gBeaconGeo, goalGoldMat);
      brazier.position.set(side * 9.0, 10.6, 0);
      goalGroup.add(brazier);
      goalBeacons.push(brazier);
    }
    const lintel = new THREE.Mesh(gLintelGeo, goalStoneMat);
    lintel.position.set(0, 9.4, 0);
    goalGroup.add(lintel);

    const crown = new THREE.Mesh(gBeaconGeo, goalGoldMat);
    crown.scale.set(1.25, 1.7, 1.25);
    crown.position.set(0, 11.6, 0);
    goalGroup.add(crown);
    goalBeacons.push(crown);

    // Finish banner ribbon on ground
    const finishStripGeo = trackGeo(new THREE.PlaneGeometry(17.8, 1.6));
    finishStripGeo.rotateX(-Math.PI * 0.5);
    const finishStripMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.8,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    );
    const strip = new THREE.Mesh(finishStripGeo, finishStripMat);
    strip.position.y = 0.03;
    goalGroup.add(strip);

    worldGroup.add(goalGroup);
  }

  // 9. Volumetric Sunbeams (God Rays) & Humid Valley Mist Ribbons
  const godRaysGroup = createGodRaysGroup(
    isBossZone ? trailLen - 20 : level.length,
    startZ,
    level.ambientProfile,
    visualTimeUniform,
    trackGeo,
    trackMat
  );
  worldGroup.add(godRaysGroup);

  // 10. Monumental Horizon: Layered Prehistoric Mountain Ranges, Animated Waterfalls & Distant Smoking Volcano
  const horizonCfg = getBiomeHorizonConfig(level.ambientProfile);
  const nearRidgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: horizonCfg.ridgeColorNear,
      roughness: 0.94,
      metalness: 0.02,
      vertexColors: true,
    })
  );
  const farRidgeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: horizonCfg.ridgeColorFar,
      roughness: 0.96,
      metalness: 0.0,
      vertexColors: true,
    })
  );
  const ridgeSpan = isEndlessChunk ? trailLen : trailLen + 110;
  for (const side of [-1, 1] as const) {
    const nearGeo = trackGeo(
      createLayeredMountainRangeGeometry(ridgeSpan, side, horizonCfg.mountainHeight * 0.72, 11 + level.index * 3 + side)
    );
    const nearMesh = new THREE.Mesh(nearGeo, nearRidgeMat);
    nearMesh.position.set(side * 66, -0.5, surfaceCenterZ);
    worldGroup.add(nearMesh);

    const farGeo = trackGeo(
      createLayeredMountainRangeGeometry(ridgeSpan, side, horizonCfg.mountainHeight * 1.12, 37 + level.index * 5 + side)
    );
    const farMesh = new THREE.Mesh(farGeo, farRidgeMat);
    farMesh.position.set(side * 98, -1.0, surfaceCenterZ);
    worldGroup.add(farMesh);
  }

  if (horizonCfg.hasWaterfalls && horizonCfg.waterfallCount > 0) {
    const wfCount = isEndlessChunk
      ? Math.max(1, Math.round(horizonCfg.waterfallCount * 0.5))
      : horizonCfg.waterfallCount;
    const waterfalls = createAnimatedWaterfallsGroup(
      level.length,
      startZ,
      wfCount,
      pal.waterColor,
      visualTimeUniform,
      trackGeo,
      trackMat
    );
    worldGroup.add(waterfalls);
  }

  if (horizonCfg.hasVolcano && !isEndlessChunk) {
    // Distant towering volcanic peak crowning the far sanctuary horizon,
    // positioned well beyond the extended Boss Duel arena corridor on Boss Zones.
    const trailEndZ = surfaceCenterZ - trailLen * 0.5;
    const volcanoZ = isBossZone
      ? trailEndZ - 110
      : startZ - level.length - 125;
    const volcano = createDistantVolcanoLandmark(
      volcanoZ,
      horizonCfg.volcanoGlow,
      visualTimeUniform,
      trackGeo,
      trackMat
    );
    worldGroup.add(volcano);
  }

  // 11. Living 3D Jurassic Wildlife & Dynamic Biome Weather
  let atmosphere: BuiltAtmosphere | null = null;
  if (!options.omitAtmosphere) {
    atmosphere = buildBiomeAtmosphere(level, isSoftwareGl);
    worldGroup.add(atmosphere.group);
  }

  return {
    group: worldGroup,
    skyDome: sky,
    obstacleBindings,
    pickupBindings,
    padBindings,
    swayingCanopies: [palmCrownsInst, redwoodCanopiesInst, fernsInst],
    goalBeacons,
    atmosphere,
    updateVisuals: (elapsedTime: number) => {
      visualTimeUniform.value = elapsedTime;
    },
    dispose: () => {
      atmosphere?.dispose();
      instMeshes.forEach((im) => im.dispose());
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
      texs.forEach((t) => t.dispose());
    },
  };
}

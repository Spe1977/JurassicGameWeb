import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { LEVELS } from './levels';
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
  createAtmosphericSkyDome,
  createGodRaysGroup,
  getBiomeSkyConfig,
  updateAtmosphericSkyDome,
} from './skyVisuals';
import {
  createAnimatedWaterfallsGroup,
  createDistantVolcanoLandmark,
  createLayeredMountainRangeGeometry,
  getBiomeHorizonConfig,
} from './horizonBuilder';
import {
  computeEffectiveBloomStrength,
  createCinematicPostFx,
  getBiomePostFxProfile,
} from './postFx';
import {
  computeSobelNormal,
  createAnimatedStreamMaterial,
  createRiverbankGeometry,
  createSculptedBoulderGeometry,
  getBiomeSurfaceConfig,
} from './terrainVisuals';
import { buildAlphaTrexRig } from './creaturesBuilder';
import { buildBossRig, createBossCombatVisuals } from './bossBuilder';
import { buildDinosaurRig } from './dinoBuilder';
import { createBossDuelState } from './rules';
import { BOSS_ENCOUNTER_TEMPLATES } from './levels';

function assertValidGeometry(geo: THREE.BufferGeometry, label: string, minVertices = 13): THREE.Box3 {
  const pos = geo.attributes.position;
  assert.ok(pos && pos.count >= minVertices, `${label} should have substantial vertex geometry`);
  const norm = geo.attributes.normal;
  assert.ok(norm && norm.count === pos.count, `${label} should have computed vertex normals`);
  for (let i = 0; i < pos.count; i++) {
    assert.ok(
      Number.isFinite(pos.getX(i)) &&
        Number.isFinite(pos.getY(i)) &&
        Number.isFinite(pos.getZ(i)),
      `${label} vertex ${i} must be finite`
    );
  }
  geo.computeBoundingBox();
  assert.ok(geo.boundingBox !== null, `${label} must have a valid bounding box`);
  return geo.boundingBox!;
}

test('Graphics Step 1: organic palm, redwood, and arching fern geometries are valid, grounded, and wind-shader ready', () => {
  const palmTrunk = createCurvedPalmTrunkGeometry();
  const palmCrown = createPalmCrownGeometry();
  const redwoodTrunk = createRedwoodTrunkGeometry();
  const redwoodCanopy = createOrganicCanopyGeometry();
  const fern = createCurvedFernGeometry();

  try {
    const ptBox = assertValidGeometry(palmTrunk, 'CurvedPalmTrunk');
    const pcBox = assertValidGeometry(palmCrown, 'PalmCrown');
    const rtBox = assertValidGeometry(redwoodTrunk, 'RedwoodTrunk');
    const rcBox = assertValidGeometry(redwoodCanopy, 'OrganicCanopy');
    const fBox = assertValidGeometry(fern, 'CurvedFern');

    // Trunks and ferns must be grounded near y = 0 (never floating)
    assert.ok(Math.abs(ptBox.min.y) < 0.05, 'Palm trunk should sit flush on ground');
    assert.ok(Math.abs(rtBox.min.y) < 0.05, 'Redwood trunk should sit flush on ground');
    assert.ok(fBox.min.y >= -0.3 && fBox.min.y <= 0.15, 'Fern rosette should sit flush on ground');

    // Crowns and canopies must carry baked vertical AO vertex colors and sit above trunks
    assert.ok(palmCrown.attributes.color, 'Palm crown should include vertex AO colors');
    assert.ok(redwoodCanopy.attributes.color, 'Redwood canopy should include vertex AO colors');
    assert.ok(fern.attributes.color, 'Curved fern should include vertex AO colors');
    assert.ok(pcBox.max.y > ptBox.max.y, 'Palm crown should arch above trunk apex');
    assert.ok(rcBox.max.y > rtBox.max.y, 'Redwood canopy should tower above trunk');

    // Every biome maps to valid foliage mix ratios & wind dynamics
    for (const lvl of LEVELS) {
      const mix = getBiomeFoliageMix(lvl.ambientProfile);
      assert.ok(mix.palmRatio > 0 && mix.palmRatio < 1);
      assert.ok(mix.windStrength > 0 && mix.windStrength <= 0.6);
      assert.ok(mix.windSpeed > 0.5 && mix.windSpeed <= 2.5);
      assert.ok(mix.fernDensity > 0 && mix.fernDensity <= 1.5);
    }

    // Wind sway hook attaches cleanly to MeshStandardMaterial with a stable customProgramCacheKey
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff });
    const timeUniform = { value: 0 };
    applyFoliageWindSway(mat, timeUniform, 0.25, 1.2, 5.0);
    assert.ok(mat.customProgramCacheKey().startsWith('jurassic_wind_'));
    mat.dispose();
  } finally {
    palmTrunk.dispose();
    palmCrown.dispose();
    redwoodTrunk.dispose();
    redwoodCanopy.dispose();
    fern.dispose();
  }
});

test('Graphics Step 2: multi-layer terrain Sobel normals, sculpted riverbanks, and animated water/lava PBR shaders', () => {
  // 1. Verify Sobel tangent normal computation for flat and sloped surfaces
  const flat = computeSobelNormal(0.5, 0.5, 0.5, 0.5, 2.4);
  assert.deepEqual(flat, [0, 0, 1], 'Flat heightmap sample must yield pure +Z tangent normal');

  const sloped = computeSobelNormal(0.8, 0.2, 0.3, 0.7, 2.0);
  const len = Math.hypot(sloped[0], sloped[1], sloped[2]);
  assert.ok(Math.abs(len - 1) < 1e-6, 'Sobel normal must be unit-length');
  assert.ok(sloped[0] > 0 && sloped[1] < 0 && sloped[2] > 0, 'Sobel gradient direction must match slope');

  // 2. Verify every biome produces valid surface PBR parameters (wetness, puddles, water vs lava)
  let lavaCount = 0;
  let waterCount = 0;
  for (const lvl of LEVELS) {
    const cfg = getBiomeSurfaceConfig(lvl.ambientProfile);
    assert.ok(cfg.wetness >= 0 && cfg.wetness <= 1);
    assert.ok(cfg.flowSpeed > 0 && cfg.flowSpeed <= 1.5);
    assert.ok(cfg.foamIntensity >= 0 && cfg.foamIntensity <= 1);
    assert.ok(cfg.waveAmplitude > 0 && cfg.waveAmplitude <= 0.2);
    assert.ok(cfg.puddleCount >= 0 && cfg.puddleCount <= 20);
    if (cfg.isLava) {
      lavaCount++;
      assert.equal(cfg.puddleCount, 0, 'Volcanic lava biomes should not generate water puddles');
    } else {
      waterCount++;
    }
  }
  assert.equal(lavaCount, 3, 'Exactly 3 volcanic/meteor zones should use animated molten lava');
  assert.equal(waterCount, 12, '12 non-volcanic zones should use animated water streams');

  // 3. Sculpted riverbank geometries for left and right sides
  const leftBank = createRiverbankGeometry(180, -1);
  const rightBank = createRiverbankGeometry(180, 1);
  const waterMat = createAnimatedStreamMaterial(
    '#2a9d8f',
    '#7dd3fc',
    getBiomeSurfaceConfig('waterfallGorge'),
    { value: 1.5 }
  );
  const lavaMat = createAnimatedStreamMaterial(
    '#d9480f',
    '#ff7b29',
    getBiomeSurfaceConfig('calderaSummit'),
    { value: 1.5 }
  );

  try {
    const lbBox = assertValidGeometry(leftBank, 'LeftRiverbank');
    const rbBox = assertValidGeometry(rightBank, 'RightRiverbank');
    assert.ok(lbBox.max.y > lbBox.min.y + 0.2, 'Left riverbank must have sculpted vertical elevation');
    assert.ok(rbBox.max.y > rbBox.min.y + 0.2, 'Right riverbank must have sculpted vertical elevation');

    assert.ok(waterMat.customProgramCacheKey().startsWith('jurassic_stream_water_'));
    assert.ok(lavaMat.customProgramCacheKey().startsWith('jurassic_stream_lava_'));
  } finally {
    leftBank.dispose();
    rightBank.dispose();
    waterMat.dispose();
    lavaMat.dispose();
  }
});

test('Graphics Step 3: atmospheric sky dome (sun, drifting FBM clouds, horizon mist) and volumetric god rays', () => {
  // Every biome has normalized forward-framed sun vector, valid clouds, and gentle god-ray opacity
  for (const lvl of LEVELS) {
    const cfg = getBiomeSkyConfig(lvl.ambientProfile);
    const sunLen = Math.hypot(...cfg.sunDirection);
    assert.ok(Math.abs(sunLen - 1) < 1e-5, `${lvl.ambientProfile} sunDirection must be unit-length`);
    assert.ok(cfg.sunDirection[2] < -0.5, `${lvl.ambientProfile} sun should frame forward vista`);
    assert.ok(cfg.cloudCoverage > 0 && cfg.cloudCoverage < 1);
    assert.ok(cfg.godRayOpacity > 0 && cfg.godRayOpacity <= 0.3);
  }

  const timeUniform = { value: 4.2 };
  const sky = createAtmosphericSkyDome('#38bdf8', '#fef3c7', 'sunlitJungle', timeUniform);
  const trackedGeos: THREE.BufferGeometry[] = [];
  const trackedMats: THREE.Material[] = [];
  const godRays = createGodRaysGroup(
    260,
    0,
    'sunsetCanyon',
    timeUniform,
    (g) => {
      trackedGeos.push(g);
      return g;
    },
    (m) => {
      trackedMats.push(m);
      return m;
    }
  );

  try {
    const mat = sky.material as THREE.ShaderMaterial;
    assert.ok(mat.uniforms.uTime === timeUniform, 'Sky dome must share live time uniform');
    assert.ok(mat.uniforms.sunDir.value.z < 0);

    // Verify seamless Endless biome uniform transition
    updateAtmosphericSkyDome(sky, '#1e1b4b', '#dc2626', 'calderaSummit');
    assert.equal(mat.uniforms.cloudCoverage.value, getBiomeSkyConfig('calderaSummit').cloudCoverage);

    // God rays group populates light shafts + canyon mist ribbons and tracks all GPU resources
    assert.ok(godRays.children.length >= 10, 'Should place light shafts and valley mist ribbons');
    assert.equal(trackedGeos.length, 2, 'Should share 2 base geometries across shafts and mist');
    assert.equal(trackedMats.length, 2, 'Should share 2 shader materials across shafts and mist');
  } finally {
    sky.geometry.dispose();
    (sky.material as THREE.Material).dispose();
    trackedGeos.forEach((g) => g.dispose());
    trackedMats.forEach((m) => m.dispose());
  }
});

test('Graphics Step 4: sculpted stratified boulder geometry with vertex AO and Alpha T-Rex physical PBR hide', () => {
  const flatBaseRock = createSculptedBoulderGeometry(1.0, 17, true);
  const rollingRock = createSculptedBoulderGeometry(1.0, 31, false);
  const alphaRig = buildAlphaTrexRig(true);

  try {
    const fbBox = assertValidGeometry(flatBaseRock, 'SculptedBoulderFlatBase');
    const rrBox = assertValidGeometry(rollingRock, 'SculptedBoulderRolling');

    assert.ok(flatBaseRock.attributes.color, 'Sculpted boulder must carry baked vertex AO colors');
    assert.ok(rollingRock.attributes.color, 'Rolling boulder must carry baked vertex AO colors');

    // Stationary boulder underside is flatter than rolling boulder underside
    assert.ok(
      fbBox.min.y > rrBox.min.y,
      'Grounded boulder should have a flatter bottom than a free-rolling boulder'
    );

    // Verify radial displacement variance (not a perfect sphere!)
    const pos = flatBaseRock.attributes.position;
    let minR = Infinity;
    let maxR = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (r < minR) minR = r;
      if (r > maxR) maxR = r;
    }
    assert.ok(maxR - minR > 0.2, 'Sculpted rock must exhibit pronounced geological strata relief');

    // Alpha T-Rex rig uses MeshPhysicalMaterial hide & clearcoat eyes and disposes cleanly
    let foundPhysicalHide = false;
    alphaRig.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshPhysicalMaterial) {
        if (obj.material.clearcoat > 0) foundPhysicalHide = true;
      }
    });
    assert.ok(foundPhysicalHide, 'Alpha T-Rex must use MeshPhysicalMaterial with organic clearcoat');
  } finally {
    flatBaseRock.dispose();
    rollingRock.dispose();
    alphaRig.dispose();
  }
});

test('Graphics Step 5: selective biome bloom profiles, dynamic Fury/Turbo glow clamping, and surface splash FX', () => {
  let wetCount = 0;
  for (const lvl of LEVELS) {
    const pfx = getBiomePostFxProfile(lvl.ambientProfile);
    assert.ok(pfx.bloomStrength >= 0.2 && pfx.bloomStrength <= 0.5, 'Base bloom must stay subtle & crisp');
    assert.ok(pfx.bloomThreshold >= 0.68 && pfx.bloomThreshold <= 0.9, 'Threshold must isolate emissives only');
    assert.ok(pfx.exposure >= 1.0 && pfx.exposure <= 1.25);
    assert.ok(/^#[0-9a-f]{6}$/i.test(pfx.footstepParticleHex));
    if (pfx.isWetSplash) wetCount++;
  }
  assert.ok(wetCount >= 3, 'Rainy/waterfall/swamp biomes should trigger wet splash footsteps');

  // Dynamic Fury & Turbo bloom boost stays strictly bounded
  const base = 0.26;
  assert.equal(computeEffectiveBloomStrength(base, false, false), base);
  assert.ok(computeEffectiveBloomStrength(base, true, false) > base);
  assert.ok(computeEffectiveBloomStrength(base, false, true) > base);
  assert.ok(
    computeEffectiveBloomStrength(0.65, true, true) <= 0.72,
    'Effective bloom must clamp safely below overexposure threshold'
  );
});

test('Graphics Step 6: monumental layered mountain ridges, animated waterfalls, and towering smoking volcano', () => {
  let waterfallBiomes = 0;
  let volcanoBiomes = 0;
  for (const lvl of LEVELS) {
    const hcfg = getBiomeHorizonConfig(lvl.ambientProfile);
    assert.ok(hcfg.mountainHeight >= 28 && hcfg.mountainHeight <= 62);
    if (hcfg.hasWaterfalls) {
      assert.ok(hcfg.waterfallCount >= 2);
      waterfallBiomes++;
    }
    if (hcfg.hasVolcano) volcanoBiomes++;
  }
  assert.ok(waterfallBiomes >= 4, 'At least 4 lush/gorge biomes should feature cascading waterfalls');
  assert.ok(volcanoBiomes >= 5, 'Iconic distant volcano should anchor outdoor biomes');

  const trackedGeos: THREE.BufferGeometry[] = [];
  const trackedMats: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    trackedGeos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    trackedMats.push(m);
    return m;
  };
  const timeUniform = { value: 3.1 };

  const ridgeLeft = trackGeo(createLayeredMountainRangeGeometry(320, -1, 46, 17));
  const ridgeRight = trackGeo(createLayeredMountainRangeGeometry(320, 1, 46, 19));
  const waterfalls = createAnimatedWaterfallsGroup(
    280,
    0,
    4,
    '#2a9d8f',
    timeUniform,
    trackGeo,
    trackMat
  );
  const volcano = createDistantVolcanoLandmark(-340, 1.35, timeUniform, trackGeo, trackMat);

  try {
    const lBox = assertValidGeometry(ridgeLeft, 'MountainRangeLeft');
    const rBox = assertValidGeometry(ridgeRight, 'MountainRangeRight');
    assert.ok(lBox.min.y < 0 && lBox.max.y > 20, 'Mountain ridge must be grounded and tower above canyon');
    assert.ok(rBox.min.y < 0 && rBox.max.y > 20, 'Right mountain ridge must be grounded and tall');
    assert.ok(ridgeLeft.attributes.color, 'Mountain ridge must include vertical atmospheric vertex colors');

    // 4 waterfalls = 4 rock ledges + 4 water curtains + 4 churning base mist plumes
    assert.equal(
      waterfalls.children.length,
      12,
      '4 waterfalls should create 4 rock ledges, 4 curtains, and 4 base mist plumes'
    );
    // Volcano = fluted cone + glowing lava caldera cap + animated rising smoke plume
    assert.equal(volcano.children.length, 3, 'Volcano landmark must include cone, caldera glow, and smoke plume');
  } finally {
    trackedGeos.forEach((g) => g.dispose());
    trackedMats.forEach((m) => m.dispose());
  }
});

test('Boss 3D Rigs (Ankylosaurus, Carnotaurus, Spinosaurus Super Boss), Combat Visuals, and Playable Spinosaurus build cleanly', () => {
  const prevDocument = (globalThis as { document?: unknown }).document;
  const noop = () => {};
  const createGradientStub = () => ({ addColorStop: noop });
  const createStubContext = () => ({
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    fillRect: noop,
    strokeRect: noop,
    clearRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    createLinearGradient: createGradientStub,
    createRadialGradient: createGradientStub,
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      data: new Uint8ClampedArray(Math.max(1, w * h * 4)),
    }),
    putImageData: noop,
  });

  if (typeof prevDocument === 'undefined') {
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({
        width: 256,
        height: 256,
        getContext: () => createStubContext(),
      }),
    };
  }

  try {
    const bossIds = ['ankyloCanyon', 'carnoMagma', 'spinoMeteor'] as const;

    for (const bossId of bossIds) {
      const rig = buildBossRig(bossId, 1, true);
      const visuals = createBossCombatVisuals(BOSS_ENCOUNTER_TEMPLATES[bossId].accentHex, true);
      const duel = createBossDuelState({ ...BOSS_ENCOUNTER_TEMPLATES[bossId], startZ: -300 })!;
      duel.active = true;
      duel.stage = 'telegraph';

      try {
        let meshCount = 0;
        let totalVerts = 0;
        rig.root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            meshCount++;
            assertValidGeometry(obj.geometry, `BossRig:${bossId}`, 4);
            totalVerts += obj.geometry.attributes.position.count;
          }
        });
        assert.ok(meshCount >= 12, `Boss ${bossId} should be a detailed multi-part composite rig`);
        assert.ok(totalVerts >= 400, `Boss ${bossId} should have high-detail total geometry`);

        // Frame update and pooled combat visual sync run cleanly without throwing or producing NaN
        rig.update(duel, 1.25, 0.016);
        assert.equal(rig.root.visible, true);
        visuals.sync(duel, 1.25);
        assert.ok(visuals.group.children.length >= 20, 'Combat visuals should pre-allocate pooled meshes');
      } finally {
        rig.dispose();
        visuals.dispose();
      }
    }

    // Playable Spinosaurus 3D dinosaur rig builds with valid dorsal sail & crocodilian skull
    const spinoRig = buildDinosaurRig(
      {
        species: 'spinosaurus',
        colorId: 'starlight',
        patternId: 'crest',
        abilityId: 'roar',
      },
      1,
      true
    );
    try {
      let spinoMeshCount = 0;
      let spinoVerts = 0;
      spinoRig.root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          spinoMeshCount++;
          assertValidGeometry(obj.geometry, 'PlayableSpinosaurus', 4);
          spinoVerts += obj.geometry.attributes.position.count;
        }
      });
      assert.ok(spinoMeshCount >= 20, 'Playable Spinosaurus must have full articulated multi-part anatomy + sail');
      assert.ok(spinoVerts >= 600, 'Playable Spinosaurus should have rich multi-part vertex detail');
      assert.equal(
        spinoRig.tailTip.children.length,
        1,
        'Playable Spinosaurus tailTip must not include Raptor feathered tail fan meshes'
      );
      const jawBox = new THREE.Box3().setFromObject(spinoRig.jaw);
      assert.ok(
        jawBox.max.z - jawBox.min.z > 1.0,
        `Spinosaurus lower jaw should match its elongated crocodile snout (got ${(jawBox.max.z - jawBox.min.z).toFixed(2)}m)`
      );
    } finally {
      spinoRig.dispose();
    }
  } finally {
    if (typeof prevDocument === 'undefined') {
      delete (globalThis as { document?: unknown }).document;
    }
  }
});

test('Extended Graphics: Boss combat visuals sync active attacks, orbs, shots, hit-flash, defeat & PostFX software fallback', () => {
  const prevDocument = (globalThis as { document?: unknown }).document;
  const noop = () => {};
  const createGradientStub = () => ({ addColorStop: noop });
  const createStubContext = () => ({
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    globalAlpha: 1,
    fillRect: noop,
    clearRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    quadraticCurveTo: noop,
    bezierCurveTo: noop,
    arc: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    save: noop,
    restore: noop,
    translate: noop,
    rotate: noop,
    scale: noop,
    createLinearGradient: createGradientStub,
    createRadialGradient: createGradientStub,
    getImageData: (_x: number, _y: number, w: number, h: number) => ({
      data: new Uint8ClampedArray(Math.max(1, w * h * 4)),
    }),
    putImageData: noop,
  });

  if (typeof prevDocument === 'undefined') {
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({
        width: 256,
        height: 256,
        getContext: () => createStubContext(),
      }),
    };
  }

  try {
    const attackKindsByBoss = {
      ankyloCanyon: ['shockwave', 'laneRocks'],
      carnoMagma: ['flameLanes', 'hornCharge'],
      spinoMeteor: ['sailSweep', 'meteorBarrage'],
    } as const;

    for (const bossId of ['ankyloCanyon', 'carnoMagma', 'spinoMeteor'] as const) {
      const cfg = BOSS_ENCOUNTER_TEMPLATES[bossId];
      const rig = buildBossRig(bossId, 1, true);
      const visuals = createBossCombatVisuals(cfg.accentHex, true);
      const duel = createBossDuelState({ ...cfg, startZ: -300 })!;

      try {
        duel.active = true;
        duel.stage = 'attack';
        duel.hitFlashTimer = 0.22;
        duel.attacks = [
          {
            id: 1,
            kind: attackKindsByBoss[bossId][0],
            lanes: [-3, 3],
            z: -310,
            telegraphTimer: 0,
            telegraphDuration: 0.7,
            active: true,
            resolved: false,
            hitPlayer: false,
            requiresJump: attackKindsByBoss[bossId][0] === 'shockwave',
            requiresSlide: attackKindsByBoss[bossId][0] === 'sailSweep',
          },
          {
            id: 2,
            kind: attackKindsByBoss[bossId][1],
            lanes: [0],
            z: -312,
            telegraphTimer: 0.35,
            telegraphDuration: 0.7,
            active: false,
            resolved: false,
            hitPlayer: false,
          },
        ];
        duel.orbs = [{ id: 10, x: -6, y: 1.2, z: -308, collected: false }];
        duel.shots = [
          {
            id: 20,
            x: -6,
            y: 1.5,
            z: -309,
            targetZ: -315,
            progress: 0.5,
            damage: 1,
            colorHex: cfg.accentHex,
          },
        ];

        assert.doesNotThrow(() => {
          rig.update(duel, 2.4, 0.016);
          visuals.sync(duel, 2.4);
        });
        assert.ok(Number.isFinite(rig.root.position.x) && Number.isFinite(rig.root.position.z));

        // Transition to defeated state cleanly hides active attack visuals and triggers defeat fall animation
        duel.defeated = true;
        duel.stage = 'defeated';
        duel.defeatTimer = 0.8;
        duel.attacks = [];
        duel.orbs = [];
        duel.shots = [];
        assert.doesNotThrow(() => {
          rig.update(duel, 3.2, 0.016);
          visuals.sync(duel, 3.2);
        });
      } finally {
        rig.dispose();
        visuals.dispose();
      }
    }

    // Software WebGL PostFX fallback applies all 15 biome exposures and delegates render cleanly
    let renderCalls = 0;
    const mockRenderer = {
      toneMappingExposure: 1.0,
      render: () => {
        renderCalls++;
      },
    } as unknown as THREE.WebGLRenderer;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 100);
    const postFx = createCinematicPostFx(mockRenderer, scene, camera, 1280, 720, true);
    assert.equal(postFx.enabled, false, 'Software WebGL must bypass EffectComposer cleanly');
    for (const lvl of LEVELS) {
      postFx.applyBiome(lvl.ambientProfile);
      assert.equal(
        mockRenderer.toneMappingExposure,
        getBiomePostFxProfile(lvl.ambientProfile).exposure
      );
    }
    postFx.updateDynamic(true, true);
    postFx.resize(640, 360);
    postFx.render();
    assert.equal(renderCalls, 1, 'Software fallback render() must delegate to renderer.render');
    assert.doesNotThrow(() => postFx.dispose());
  } finally {
    if (typeof prevDocument === 'undefined') {
      delete (globalThis as { document?: unknown }).document;
    }
  }
});




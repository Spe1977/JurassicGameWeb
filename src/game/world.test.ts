import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildBiomeAtmosphere } from './atmosphereBuilder';
import { assemblePterodactylRig, createPterodactylAssets } from './creaturesBuilder';
import { buildDinosaurRig } from './dinoBuilder';
import {
  DINO_ABILITIES_LIST,
  DINO_COLORS_LIST,
  DINO_PATTERNS_LIST,
  DINO_SPECIES_LIST,
  LEVELS,
  generateEndlessChunk,
  generateLevelLayout,
} from './levels';
import { heightCanvasToNormalMap } from './terrainVisuals';
import {
  createBarkTextures,
  createContactShadowTexture,
  createDinoScaleTextures,
  createHornTexture,
  createReptileEyeTexture,
  createRockBumpTexture,
  createRockPbrTextures,
  createTrailTextures,
} from './textures';
import { buildLevelWorld, createSkyDome } from './worldBuilder';

function withMockDocument<T>(fn: () => T): T {
  const prevDocument = (globalThis as { document?: unknown }).document;
  const noop = () => {};
  const createGradientStub = () => ({ addColorStop: noop });
  const createStubContext = (canvasRef: { width: number; height: number }) => ({
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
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
    getImageData: (_x: number, _y: number, w: number, h: number) => {
      const width = Math.max(1, w || canvasRef.width || 16);
      const height = Math.max(1, h || canvasRef.height || 16);
      const data = new Uint8ClampedArray(width * height * 4);
      // Seed subtle gradient so Sobel normal calculation exercises non-zero derivatives
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const idx = (y * width + x) * 4;
          const val = (x * 7 + y * 11) & 255;
          data[idx] = val;
          data[idx + 1] = val;
          data[idx + 2] = val;
          data[idx + 3] = 255;
        }
      }
      return { data };
    },
    putImageData: noop,
  });

  if (typeof prevDocument === 'undefined') {
    (globalThis as { document?: unknown }).document = {
      createElement: () => {
        const canvas = {
          width: 256,
          height: 256,
          getContext: () => createStubContext(canvas),
        };
        return canvas;
      },
    };
  }

  try {
    return fn();
  } finally {
    if (typeof prevDocument === 'undefined') {
      delete (globalThis as { document?: unknown }).document;
    }
  }
}

function assertFiniteGeometry(geo: THREE.BufferGeometry, label: string): void {
  const pos = geo.attributes.position;
  assert.ok(pos && pos.count >= 3, `${label} must have valid vertex positions`);
  for (let i = 0; i < pos.count; i++) {
    assert.ok(
      Number.isFinite(pos.getX(i)) &&
        Number.isFinite(pos.getY(i)) &&
        Number.isFinite(pos.getZ(i)),
      `${label} vertex ${i} must be finite`
    );
  }
}

test('World Builder: builds all 15 zones cleanly, matches layout bindings, respects Boss vs Sanctuary goal arches, and disposes resources', () => {
  withMockDocument(() => {
    for (const lvl of LEVELS) {
      const layout = generateLevelLayout(lvl.index);
      const world = buildLevelWorld(layout, 2, true);
      try {
        assert.ok(world.group.children.length > 0, `Zone ${lvl.index} world group must be populated`);
        assert.ok(world.skyDome !== null, `Zone ${lvl.index} standard world must build a skyDome`);
        assert.ok(world.atmosphere !== null, `Zone ${lvl.index} standard world must build atmosphere`);
        assert.equal(
          world.obstacleBindings.length,
          layout.obstacles.length,
          `Zone ${lvl.index} obstacle bindings must match layout count`
        );
        assert.equal(
          world.pickupBindings.length,
          layout.pickups.length,
          `Zone ${lvl.index} pickup bindings must match layout count`
        );
        assert.equal(
          world.padBindings.length,
          layout.featurePads.length,
          `Zone ${lvl.index} feature pad bindings must match layout count`
        );
        assert.equal(
          world.swayingCanopies.length,
          3,
          `Zone ${lvl.index} must expose palm crowns, redwood canopies, and ferns`
        );

        if (lvl.bossId) {
          assert.equal(
            world.goalBeacons.length,
            0,
            `Boss Zone ${lvl.index} must omit the regular Sanctuary goal arch`
          );
        } else {
          assert.equal(
            world.goalBeacons.length,
            3,
            `Non-boss Zone ${lvl.index} must build 3 Sanctuary goal beacons`
          );
        }

        // Verify live visual uniform update works cleanly
        world.updateVisuals(12.5);
        const skyMat = world.skyDome!.material as THREE.ShaderMaterial;
        assert.equal(skyMat.uniforms.uTime.value, 12.5);

        // Spy on geometry & material disposal to prove dispose() releases GPU resources
        let disposedGeos = 0;
        let disposedMats = 0;
        const seenGeos = new Set<THREE.BufferGeometry>();
        const seenMats = new Set<THREE.Material>();
        world.group.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            if (!seenGeos.has(obj.geometry)) {
              seenGeos.add(obj.geometry);
              const orig = obj.geometry.dispose.bind(obj.geometry);
              obj.geometry.dispose = () => {
                disposedGeos++;
                orig();
              };
            }
            const matList = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of matList) {
              if (!seenMats.has(m)) {
                seenMats.add(m);
                const orig = m.dispose.bind(m);
                m.dispose = () => {
                  disposedMats++;
                  orig();
                };
              }
            }
          }
        });

        world.dispose();
        assert.equal(
          disposedGeos,
          seenGeos.size,
          `Zone ${lvl.index} dispose() must release every geometry in scene graph`
        );
        assert.equal(
          disposedMats,
          seenMats.size,
          `Zone ${lvl.index} dispose() must release every material in scene graph`
        );
      } catch (err) {
        world.dispose();
        throw err;
      }
    }

    // Standalone createSkyDome helper smoke test
    const soloSky = createSkyDome('#38bdf8', '#fef3c7', LEVELS[10].ambientProfile, { value: 1.5 });
    assertFiniteGeometry(soloSky.geometry, 'SoloSkyDome');
    soloSky.geometry.dispose();
    (soloSky.material as THREE.Material).dispose();
  });
});

test('World Builder: Endless streaming chunks omit sky/goal/atmosphere and offset cleanly along -Z', () => {
  withMockDocument(() => {
    const startZ = -480;
    const chunkLayout = generateEndlessChunk(3, startZ);
    const world = buildLevelWorld(chunkLayout, 2, false, {
      startZ,
      omitGoalArch: true,
      omitSky: true,
      omitAtmosphere: true,
    });
    try {
      assert.equal(world.skyDome, null, 'Endless chunk must omit duplicate sky dome');
      assert.equal(world.atmosphere, null, 'Endless chunk must omit duplicate atmosphere');
      assert.equal(world.goalBeacons.length, 0, 'Endless chunk must omit goal arch beacons');
      assert.equal(world.obstacleBindings.length, chunkLayout.obstacles.length);
      assert.equal(world.pickupBindings.length, chunkLayout.pickups.length);
      for (const ob of world.obstacleBindings) {
        assert.ok(
          ob.group.position.z <= startZ + 1,
          `Obstacle binding Z (${ob.group.position.z}) must sit within chunk starting at ${startZ}`
        );
      }
    } finally {
      world.dispose();
    }
  });
});

test('Atmosphere Builder: builds and animates all 15 biome weather & wildlife profiles cleanly in hardware & software GL modes', () => {
  for (const lvl of LEVELS) {
    for (const isSoftwareGl of [false, true]) {
      const atm = buildBiomeAtmosphere(lvl, isSoftwareGl);
      try {
        assert.ok(atm.group.children.length >= 2, `Zone ${lvl.index} atmosphere must have weather + fireflies`);

        // Step multiple frames including rapid movement and large dt spike (clamped internally)
        atm.update(0, 0, 0.5, 0.016);
        atm.update(2.4, -120, 4.2, 0.033);
        atm.update(-3.1, -340, 28.0, 2.5);

        // Verify all instanced meshes and child groups remain finite after stepping
        atm.group.traverse((obj) => {
          assert.ok(
            Number.isFinite(obj.position.x) &&
              Number.isFinite(obj.position.y) &&
              Number.isFinite(obj.position.z),
            `Zone ${lvl.index} atmosphere object position must remain finite`
          );
          if (obj instanceof THREE.InstancedMesh) {
            assert.ok(obj.count > 0);
            const arr = obj.instanceMatrix.array;
            for (let i = 0; i < arr.length; i++) {
              assert.ok(Number.isFinite(arr[i]), `Zone ${lvl.index} instanceMatrix[${i}] must be finite`);
            }
          }
        });
      } finally {
        atm.dispose();
      }
    }
  }
});

test('Dinosaur Builder: builds all 5 playable species, 3 camouflage patterns, ability wings, and disposes cleanly', () => {
  withMockDocument(() => {
    // 1. Test every playable species with quadruped vs biped anatomy checks
    for (let idx = 0; idx < DINO_SPECIES_LIST.length; idx++) {
      const sp = DINO_SPECIES_LIST[idx];
      const pattern = DINO_PATTERNS_LIST[idx % DINO_PATTERNS_LIST.length];
      const color = DINO_COLORS_LIST[idx % DINO_COLORS_LIST.length];
      const ability = DINO_ABILITIES_LIST[idx % DINO_ABILITIES_LIST.length];

      const rig = buildDinosaurRig(
        {
          species: sp.id,
          colorId: color.id,
          patternId: pattern.id,
          abilityId: ability.id,
        },
        4,
        false
      );

      try {
        const isQuadruped = sp.id === 'triceratops' || sp.id === 'stegosaurus';
        if (isQuadruped) {
          assert.ok(rig.frontLeftLeg && rig.frontRightLeg, `${sp.id} must build articulated front legs`);
        } else {
          assert.equal(rig.frontLeftLeg, undefined, `${sp.id} biped must not build quadruped front legs`);
          assert.equal(rig.frontRightLeg, undefined, `${sp.id} biped must not build quadruped front legs`);
        }

        if (ability.id === 'doubleJump') {
          assert.ok(rig.leftWing && rig.rightWing, 'doubleJump ability must attach feathered wings');
        } else {
          assert.equal(rig.leftWing, undefined, `${ability.id} must not attach doubleJump wings`);
          assert.equal(rig.rightWing, undefined, `${ability.id} must not attach doubleJump wings`);
        }

        assert.equal(rig.hitFlashMaterials.length, 4, `${sp.id} must expose 4 hit-flashable hide materials`);
        assert.equal(rig.shieldDome.visible, false);
        assert.equal(rig.chargeAura.visible, false);
        assert.equal(rig.roarRing.visible, false);

        let meshCount = 0;
        rig.root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            meshCount++;
            assertFiniteGeometry(obj.geometry, `Dino:${sp.id}`);
          }
        });
        assert.ok(meshCount >= 16, `${sp.id} must have a rich multi-part mesh hierarchy (got ${meshCount})`);
      } finally {
        rig.dispose();
      }
    }

    // 2. Verify doubleJump wings attach cleanly to both quadruped (triceratops) and biped (raptor)
    for (const species of ['raptor', 'triceratops'] as const) {
      const winged = buildDinosaurRig(
        { species, colorId: 'emerald', patternId: 'spots', abilityId: 'doubleJump' },
        2,
        true
      );
      try {
        assert.ok(winged.leftWing && winged.rightWing, `${species} with doubleJump must have both wings`);
        assert.equal(winged.leftWing!.children.length, 5, 'Left wing must have 5 layered feather plumes');
        assert.equal(winged.rightWing!.children.length, 5, 'Right wing must have 5 layered feather plumes');
      } finally {
        winged.dispose();
      }
    }
  });
});

test('Creatures & Procedural PBR Textures: Pterodactyl rig and all procedural texture factories generate valid GPU assets', () => {
  withMockDocument(() => {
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

    const pteroAssets = createPterodactylAssets(trackGeo, trackMat);
    const ringGeo = trackGeo(new THREE.RingGeometry(0.75, 1.15, 16));
    const pteroA = assemblePterodactylRig(pteroAssets, ringGeo, trackMat, false);
    const pteroB = assemblePterodactylRig(pteroAssets, ringGeo, trackMat, true);

    try {
      assert.equal(pteroA.bodyHolder.position.y, 7.5);
      assert.equal(pteroA.leftWing.children.length, 2, 'Left wing must have membrane + bone spar');
      assert.equal(pteroA.rightWing.children.length, 2, 'Right wing must have membrane + bone spar');
      assert.equal(pteroB.rightWing.scale.x, -1, 'Right wing must mirror left wing geometry');
      pteroA.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          assertFiniteGeometry(obj.geometry, 'PterodactylRig');
        }
      });
    } finally {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    }

    // Exercise all procedural texture generators + Sobel normal map conversion
    const scaleTex = createDinoScaleTextures(DINO_COLORS_LIST[0], 'stripes', 4);
    const hornTex = createHornTexture(4);
    const predEye = createReptileEyeTexture('#f59e0b', true);
    const herbEye = createReptileEyeTexture('#d97706', false);
    const trailTex = createTrailTextures('#8b6b43', '#3b5c34', 4, 0.45, 6);
    const barkTex = createBarkTextures(4);
    const rockPbr = createRockPbrTextures('#6b6359', '#4a6b3b', 4);
    const rockBump = createRockBumpTexture(4);
    const shadowTex = createContactShadowTexture();

    const dummyCanvas = document.createElement('canvas');
    dummyCanvas.width = 32;
    dummyCanvas.height = 32;
    const directNormal = heightCanvasToNormalMap(dummyCanvas, 2.5, 4);

    try {
      assert.equal(scaleTex.normalMap.image.width, 512);
      assert.equal(scaleTex.normalMap.image.height, 512);
      assert.equal(trailTex.normalMap.image.width, 512);
      assert.equal(rockPbr.normalMap.image.width, 256);
      assert.equal(directNormal.image.width, 32);
      assert.equal(directNormal.image.height, 32);
      assert.equal(scaleTex.map.colorSpace, THREE.SRGBColorSpace);
      assert.equal(hornTex.map.anisotropy, 4);
      assert.equal(predEye.colorSpace, THREE.SRGBColorSpace);
      assert.equal(herbEye.colorSpace, THREE.SRGBColorSpace);
      assert.equal(barkTex.bumpMap.wrapS, THREE.RepeatWrapping);
      assert.equal(rockBump.wrapT, THREE.RepeatWrapping);
      assert.equal(shadowTex.colorSpace, THREE.SRGBColorSpace);
    } finally {
      scaleTex.map.dispose();
      scaleTex.normalMap.dispose();
      scaleTex.roughnessMap.dispose();
      hornTex.map.dispose();
      hornTex.bumpMap.dispose();
      predEye.dispose();
      herbEye.dispose();
      trailTex.map.dispose();
      trailTex.normalMap.dispose();
      trailTex.roughnessMap.dispose();
      barkTex.map.dispose();
      barkTex.bumpMap.dispose();
      rockPbr.map.dispose();
      rockPbr.normalMap.dispose();
      rockPbr.roughnessMap.dispose();
      rockBump.dispose();
      shadowTex.dispose();
      directNormal.dispose();
    }
  });
});

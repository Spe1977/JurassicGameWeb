import * as THREE from 'three';
import { createSeededRng } from './levels';
import { getBiomeAtmosphere } from './rules';
import type { LevelDefinition } from './types';

export interface BuiltAtmosphere {
  group: THREE.Group;
  update: (playerX: number, playerZ: number, elapsedTime: number, dt: number) => void;
  dispose: () => void;
}

interface WeatherParticleState {
  rx: number; // Relative X in [-18, 18]
  y: number;  // World Y in [0.4, 16]
  rz: number; // Relative Z in [-54, 10]
  phase: number;
  speedJitter: number;
}

interface GrazingBrachiosaur {
  root: THREE.Group;
  neckPivot: THREE.Group;
  tailPivot: THREE.Group;
  phase: number;
}

interface SkyGlider {
  root: THREE.Group;
  leftWing: THREE.Group;
  rightWing: THREE.Group;
  centerX: number;
  radiusX: number;
  radiusZ: number;
  altitude: number;
  angularSpeed: number;
  phase: number;
  zOffset: number;
}

interface FireflyState {
  side: number; // -1 or 1
  laneOffset: number;
  baseY: number;
  rz: number;
  phase: number;
  speed: number;
}

const _dummy = new THREE.Object3D();

/**
 * Builds living 3D Jurassic wildlife & biome-specific dynamic weather:
 * - Pooled InstancedMesh weather (tropical rain, drifting golden sun pollen, bioluminescent spores, canyon sand, volcanic embers)
 * - Distant composite 3D grazing Brachiosaurs along the outer riverbanks
 * - High-circling sky Pterosaur flock riding thermals ahead of the player
 * - Glowing trailside fireflies / dragonflies near jungle ferns
 */
export function buildBiomeAtmosphere(
  level: LevelDefinition,
  isSoftwareGl: boolean
): BuiltAtmosphere {
  const cfg = getBiomeAtmosphere(level.ambientProfile);
  const rng = createSeededRng(4207 + level.index * 997);
  const group = new THREE.Group();

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const instMeshes: THREE.InstancedMesh[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // 1. Pooled Dynamic Weather Particle System (InstancedMesh, zero GC)
  const particleCount = isSoftwareGl
    ? Math.max(28, Math.floor(cfg.particleCount * 0.55))
    : cfg.particleCount;

  const weatherGeo =
    cfg.weather === 'rain'
      ? trackGeo(new THREE.BoxGeometry(1, 1, 1))
      : cfg.weather === 'sandDust'
        ? trackGeo(new THREE.BoxGeometry(1, 1, 1))
        : trackGeo(new THREE.OctahedronGeometry(0.55, 0));

  const weatherMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: cfg.particleColor,
      transparent: true,
      opacity: cfg.weather === 'rain' ? 0.58 : cfg.weather === 'sandDust' ? 0.42 : 0.78,
      depthWrite: false,
    })
  );

  const weatherMesh = new THREE.InstancedMesh(weatherGeo, weatherMat, particleCount);
  weatherMesh.frustumCulled = false;
  instMeshes.push(weatherMesh);
  group.add(weatherMesh);

  const particles: WeatherParticleState[] = [];
  for (let i = 0; i < particleCount; i++) {
    particles.push({
      rx: (rng() - 0.5) * 36,
      y: 0.4 + rng() * 15.6,
      rz: -54 + rng() * 64,
      phase: rng() * Math.PI * 2,
      speedJitter: 0.8 + rng() * 0.45,
    });
  }

  // 2. Distant Grazing Brachiosaurs (Composite Low-Poly 3D Sauropods along outer banks)
  const brachiosaurs: GrazingBrachiosaur[] = [];
  if (cfg.brachiosaurCount > 0) {
    const bodyCol = new THREE.Color(level.palette.cliffColor)
      .lerp(new THREE.Color('#4d6b53'), 0.45);
    const bellyCol = bodyCol.clone().offsetHSL(0, -0.05, 0.14);

    const sauroMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: bodyCol,
        roughness: 0.86,
        metalness: 0.04,
      })
    );
    const sauroBellyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: bellyCol,
        roughness: 0.88,
        metalness: 0.02,
      })
    );

    const torsoGeo = trackGeo(new THREE.SphereGeometry(2.3, 10, 8));
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.56, 4.4, 7));
    const neckGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.88, 7.6, 8));
    const headGeo = trackGeo(new THREE.SphereGeometry(0.76, 8, 6));
    const crestGeo = trackGeo(new THREE.SphereGeometry(0.45, 7, 5));
    const tailGeo = trackGeo(new THREE.ConeGeometry(0.75, 7.2, 7));
    tailGeo.rotateX(Math.PI * 0.5);

    const usableLen = Math.max(120, level.length - 100);
    for (let i = 0; i < cfg.brachiosaurCount; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const distX = side * (17.5 + rng() * 6.5);
      const posZ = -58 - ((i + 0.35) / cfg.brachiosaurCount) * usableLen;
      const scale = 0.85 + rng() * 0.35;

      const root = new THREE.Group();
      root.position.set(distX, 0, posZ);
      root.rotation.y = side < 0 ? Math.PI * 0.32 : -Math.PI * 0.32;
      root.scale.setScalar(scale);

      const torso = new THREE.Mesh(torsoGeo, sauroMat);
      torso.scale.set(0.88, 1.02, 1.55);
      torso.position.set(0, 4.6, 0);
      root.add(torso);

      const belly = new THREE.Mesh(torsoGeo, sauroBellyMat);
      belly.scale.set(0.72, 0.65, 1.28);
      belly.position.set(0, 3.85, 0.1);
      root.add(belly);

      const legCoords = [
        [-1.05, 2.2, 1.4],
        [1.05, 2.2, 1.4],
        [-1.0, 2.0, -1.55],
        [1.0, 2.0, -1.55],
      ];
      for (const [lx, ly, lz] of legCoords) {
        const leg = new THREE.Mesh(legGeo, sauroMat);
        leg.position.set(lx, ly, lz);
        root.add(leg);
      }

      const neckPivot = new THREE.Group();
      neckPivot.position.set(0, 5.4, 2.25);
      neckPivot.rotation.x = 0.42;
      const neck = new THREE.Mesh(neckGeo, sauroMat);
      neck.position.set(0, 3.6, 0);
      neckPivot.add(neck);

      const head = new THREE.Mesh(headGeo, sauroMat);
      head.scale.set(0.85, 0.78, 1.35);
      head.position.set(0, 7.45, 0.45);
      neckPivot.add(head);

      const crest = new THREE.Mesh(crestGeo, sauroBellyMat);
      crest.position.set(0, 7.9, 0.18);
      neckPivot.add(crest);
      root.add(neckPivot);

      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 4.5, -2.55);
      const tail = new THREE.Mesh(tailGeo, sauroMat);
      tail.position.set(0, -0.5, -3.4);
      tail.rotation.x = -0.18;
      tailPivot.add(tail);
      root.add(tailPivot);

      group.add(root);
      brachiosaurs.push({
        root,
        neckPivot,
        tailPivot,
        phase: rng() * Math.PI * 2,
      });
    }
  }

  // 3. High-Circling Sky Pterosaur Flock (follows player Z smoothly)
  const skyFlock: SkyGlider[] = [];
  const flockCount = isSoftwareGl
    ? Math.max(2, Math.floor(cfg.skyFlockCount * 0.6))
    : cfg.skyFlockCount;

  if (flockCount > 0) {
    const birdMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#2e252a',
        roughness: 0.78,
      })
    );
    const birdBodyGeo = trackGeo(new THREE.ConeGeometry(0.24, 1.45, 5));
    birdBodyGeo.rotateX(Math.PI * 0.5);
    const birdWingGeo = trackGeo(new THREE.BoxGeometry(1.65, 0.06, 0.62));

    for (let i = 0; i < flockCount; i++) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(birdBodyGeo, birdMat);
      root.add(body);

      const leftWing = new THREE.Group();
      leftWing.position.set(-0.18, 0.02, 0.05);
      const lw = new THREE.Mesh(birdWingGeo, birdMat);
      lw.position.set(-0.82, 0, 0);
      leftWing.add(lw);
      root.add(leftWing);

      const rightWing = new THREE.Group();
      rightWing.position.set(0.18, 0.02, 0.05);
      const rw = new THREE.Mesh(birdWingGeo, birdMat);
      rw.position.set(0.82, 0, 0);
      rightWing.add(rw);
      root.add(rightWing);

      const scale = 0.85 + rng() * 0.55;
      root.scale.setScalar(scale);
      group.add(root);

      skyFlock.push({
        root,
        leftWing,
        rightWing,
        centerX: (rng() - 0.5) * 18,
        radiusX: 9 + rng() * 14,
        radiusZ: 10 + rng() * 12,
        altitude: 15.5 + rng() * 10.5,
        angularSpeed: (0.28 + rng() * 0.22) * (i % 2 === 0 ? 1 : -1),
        phase: rng() * Math.PI * 2,
        zOffset: -28 - rng() * 34,
      });
    }
  }

  // 4. Trailside Glowing Fireflies / Bioluminescent Dragonflies (InstancedMesh)
  const fireflyCount = isSoftwareGl ? 14 : 24;
  const fireflyGeo = trackGeo(new THREE.OctahedronGeometry(0.11, 0));
  const fireflyMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: cfg.fireflyColor,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    })
  );
  const fireflyMesh = new THREE.InstancedMesh(fireflyGeo, fireflyMat, fireflyCount);
  fireflyMesh.frustumCulled = false;
  instMeshes.push(fireflyMesh);
  group.add(fireflyMesh);

  const fireflies: FireflyState[] = [];
  for (let i = 0; i < fireflyCount; i++) {
    fireflies.push({
      side: i % 2 === 0 ? -1 : 1,
      laneOffset: 8.8 + rng() * 4.2,
      baseY: 0.7 + rng() * 2.8,
      rz: -52 + rng() * 58,
      phase: rng() * Math.PI * 2,
      speed: 1.4 + rng() * 1.6,
    });
  }

  const update = (playerX: number, playerZ: number, elapsedTime: number, dt: number): void => {
    const safeDt = Math.min(0.05, Math.max(0, dt));

    // Step & wrap weather particles inside the moving player volume
    const tiltZ = cfg.weather === 'rain' ? -0.14 : 0;
    const [sx, sy, sz] = cfg.particleScale;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.y -= cfg.fallSpeed * p.speedJitter * safeDt;
      p.rx += (cfg.windX * p.speedJitter + Math.sin(elapsedTime * 1.4 + p.phase) * 0.55) * safeDt;

      // Wrap vertically
      if (p.y < 0.2) {
        p.y = 15.8;
        p.rx = (Math.sin(p.phase + elapsedTime * 3.1) * 0.5) * 34;
      } else if (p.y > 16.2) {
        p.y = 0.4;
      }
      // Wrap laterally
      if (p.rx < -18) p.rx += 36;
      else if (p.rx > 18) p.rx -= 36;

      // Keep Z anchored around playerZ - 22 seamlessly
      const worldZ = playerZ + p.rz;
      _dummy.position.set(playerX + p.rx, p.y, worldZ);
      if (cfg.weather === 'rain') {
        _dummy.rotation.set(0, 0, tiltZ);
      } else {
        _dummy.rotation.set(elapsedTime * 1.2 + p.phase, elapsedTime * 0.9 + p.phase, 0);
      }
      const pulse = cfg.weather === 'rain' ? 1 : 0.78 + Math.sin(elapsedTime * 2.8 + p.phase) * 0.26;
      _dummy.scale.set(sx * pulse, sy * pulse, sz * pulse);
      _dummy.updateMatrix();
      weatherMesh.setMatrixAt(i, _dummy.matrix);
    }
    weatherMesh.instanceMatrix.needsUpdate = true;

    // Animate distant grazing Brachiosaurs (serene neck graze + tail sway)
    for (let i = 0; i < brachiosaurs.length; i++) {
      const b = brachiosaurs[i];
      b.neckPivot.rotation.x = 0.42 + Math.sin(elapsedTime * 0.55 + b.phase) * 0.24;
      b.neckPivot.rotation.y = Math.sin(elapsedTime * 0.35 + b.phase * 1.4) * 0.16;
      b.tailPivot.rotation.y = Math.sin(elapsedTime * 0.85 + b.phase) * 0.18;
    }

    // Animate high-circling sky Pterosaurs riding thermals ahead of playerZ
    for (let i = 0; i < skyFlock.length; i++) {
      const g = skyFlock[i];
      const ang = elapsedTime * g.angularSpeed + g.phase;
      const x = g.centerX + Math.cos(ang) * g.radiusX;
      const z = playerZ + g.zOffset + Math.sin(ang) * g.radiusZ;
      const y = g.altitude + Math.sin(elapsedTime * 0.9 + g.phase) * 1.3;
      g.root.position.set(x, y, z);

      // Face tangent velocity direction
      const vx = -Math.sin(ang) * g.radiusX * g.angularSpeed;
      const vz = Math.cos(ang) * g.radiusZ * g.angularSpeed;
      g.root.rotation.y = Math.atan2(vx, vz);
      g.root.rotation.z = g.angularSpeed > 0 ? 0.22 : -0.22;

      const flap = Math.sin(elapsedTime * 4.4 + g.phase * 2) * 0.32;
      g.leftWing.rotation.z = flap;
      g.rightWing.rotation.z = -flap;
    }

    // Animate glowing trailside fireflies
    for (let i = 0; i < fireflies.length; i++) {
      const f = fireflies[i];
      const x = f.side * f.laneOffset + Math.sin(elapsedTime * f.speed + f.phase) * 1.1;
      const y = f.baseY + Math.sin(elapsedTime * (f.speed * 1.3) + f.phase * 1.7) * 0.65;
      const z = playerZ + f.rz;
      const glow = 0.65 + Math.sin(elapsedTime * 5.2 + f.phase) * 0.45;
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(0, elapsedTime * 2 + f.phase, 0);
      _dummy.scale.setScalar(Math.max(0.25, glow));
      _dummy.updateMatrix();
      fireflyMesh.setMatrixAt(i, _dummy.matrix);
    }
    fireflyMesh.instanceMatrix.needsUpdate = true;
  };

  // Seed initial transforms immediately so frame 0 looks rich even before first tick
  update(0, 0, 0, 0.016);

  return {
    group,
    update,
    dispose: () => {
      instMeshes.forEach((im) => im.dispose());
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}

import * as THREE from 'three';
import type { AmbientProfile } from './types';

export interface BiomeHorizonConfig {
  mountainHeight: number;
  ridgeColorNear: string;
  ridgeColorFar: string;
  hasWaterfalls: boolean;
  waterfallCount: number;
  hasVolcano: boolean;
  volcanoGlow: number;
}

export function getBiomeHorizonConfig(profile: AmbientProfile): BiomeHorizonConfig {
  switch (profile) {
    case 'sunlitJungle':
      return {
        mountainHeight: 38,
        ridgeColorNear: '#2d5a3c',
        ridgeColorFar: '#548278',
        hasWaterfalls: true,
        waterfallCount: 3,
        hasVolcano: true,
        volcanoGlow: 0.25,
      };
    case 'deepForest':
      return {
        mountainHeight: 42,
        ridgeColorNear: '#1e4238',
        ridgeColorFar: '#39625d',
        hasWaterfalls: true,
        waterfallCount: 3,
        hasVolcano: false,
        volcanoGlow: 0.15,
      };
    case 'waterfallGorge':
      return {
        mountainHeight: 50,
        ridgeColorNear: '#2e5c55',
        ridgeColorFar: '#5a8ea0',
        hasWaterfalls: true,
        waterfallCount: 6,
        hasVolcano: true,
        volcanoGlow: 0.2,
      };
    case 'swampGeysers':
      return {
        mountainHeight: 30,
        ridgeColorNear: '#3b4f34',
        ridgeColorFar: '#667a5e',
        hasWaterfalls: false,
        waterfallCount: 0,
        hasVolcano: true,
        volcanoGlow: 0.35,
      };
    case 'sunsetCanyon':
      return {
        mountainHeight: 52,
        ridgeColorNear: '#7c3a25',
        ridgeColorFar: '#b85d38',
        hasWaterfalls: false,
        waterfallCount: 0,
        hasVolcano: true,
        volcanoGlow: 0.55,
      };
    case 'glowingForest':
      return {
        mountainHeight: 40,
        ridgeColorNear: '#133c44',
        ridgeColorFar: '#1f5a69',
        hasWaterfalls: true,
        waterfallCount: 2,
        hasVolcano: false,
        volcanoGlow: 0.2,
      };
    case 'canopyBridge':
      return {
        mountainHeight: 46,
        ridgeColorNear: '#27593b',
        ridgeColorFar: '#4c806c',
        hasWaterfalls: true,
        waterfallCount: 4,
        hasVolcano: true,
        volcanoGlow: 0.3,
      };
    case 'crystalCavern':
      return {
        mountainHeight: 44,
        ridgeColorNear: '#2a2459',
        ridgeColorFar: '#433878',
        hasWaterfalls: false,
        waterfallCount: 0,
        hasVolcano: false,
        volcanoGlow: 0.15,
      };
    case 'volcanicAsh':
      return {
        mountainHeight: 54,
        ridgeColorNear: '#3a2521',
        ridgeColorFar: '#633024',
        hasWaterfalls: false,
        waterfallCount: 0,
        hasVolcano: true,
        volcanoGlow: 1.05,
      };
    case 'calderaSummit':
      return {
        mountainHeight: 58,
        ridgeColorNear: '#2b1817',
        ridgeColorFar: '#70241b',
        hasWaterfalls: false,
        waterfallCount: 0,
        hasVolcano: true,
        volcanoGlow: 1.45,
      };
    case 'glacierTundra':
      return {
        mountainHeight: 56,
        ridgeColorNear: '#6ea4c7',
        ridgeColorFar: '#b8e0f7',
        hasWaterfalls: true,
        waterfallCount: 3,
        hasVolcano: false,
        volcanoGlow: 0.2,
      };
    case 'stormCoast':
      return {
        mountainHeight: 48,
        ridgeColorNear: '#24384a',
        ridgeColorFar: '#496782',
        hasWaterfalls: true,
        waterfallCount: 5,
        hasVolcano: false,
        volcanoGlow: 0.15,
      };
    case 'ancientRuins':
      return {
        mountainHeight: 44,
        ridgeColorNear: '#5c523b',
        ridgeColorFar: '#99835b',
        hasWaterfalls: true,
        waterfallCount: 3,
        hasVolcano: false,
        volcanoGlow: 0.25,
      };
    case 'fossilAbyss':
      return {
        mountainHeight: 52,
        ridgeColorNear: '#22264d',
        ridgeColorFar: '#464e8c',
        hasWaterfalls: false,
        waterfallCount: 0,
        hasVolcano: false,
        volcanoGlow: 0.3,
      };
    case 'meteorCrater':
      return {
        mountainHeight: 62,
        ridgeColorNear: '#331538',
        ridgeColorFar: '#8a2356',
        hasWaterfalls: false,
        waterfallCount: 0,
        hasVolcano: true,
        volcanoGlow: 1.75,
      };
  }
}

/**
 * Generates a continuous multi-peak prehistoric mountain range ridge flanking the outer canyon.
 * Grounded below y=0 with sculpted jagged silhouettes and baked atmospheric vertical vertex colors.
 */
export function createLayeredMountainRangeGeometry(
  length: number,
  side: -1 | 1,
  maxHeight: number,
  seed = 11
): THREE.BufferGeometry {
  const segZ = Math.max(24, Math.min(84, Math.round(length / 7)));
  const segX = 5;
  const width = 38;
  const geo = new THREE.PlaneGeometry(width, length, segX, segZ);
  geo.rotateX(-Math.PI * 0.5);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i); // [-19, +19]
    const lz = pos.getZ(i);
    // u = 0 closest to canyon edge, u = 0.55 main jagged ridge spine, u = 1 back slope
    const u = side === 1 ? (lx + width * 0.5) / width : (width * 0.5 - lx) / width;
    const crossProfile = Math.sin(Math.pow(THREE.MathUtils.clamp(u, 0, 1), 0.78) * Math.PI);

    // Multi-harmonic prehistoric mountain peaks + angular rocky crags
    const peakA = Math.abs(Math.sin(lz * 0.026 + seed * 1.13));
    const peakB = Math.abs(Math.cos(lz * 0.061 - seed * 0.79)) * 0.48;
    const crag = Math.sin(lz * 0.14 + lx * 0.22 + seed) * 0.14;
    const rawH = Math.max(0.18, peakA * 0.78 + peakB + crag);
    const y = crossProfile * rawH * maxHeight - (u < 0.08 || u > 0.92 ? 1.5 : 0.4);

    // Subtle lateral meander along the mountain spine
    const swayX = Math.sin(lz * 0.032 + seed) * 3.8 * crossProfile;
    pos.setXYZ(i, lx + swayX, y, lz);

    // Vertical atmospheric gradient: darker valley shadow at base -> crisp sunlit stone peak
    const hNorm = THREE.MathUtils.clamp(y / Math.max(1, maxHeight), 0, 1);
    const shade = 0.46 + hNorm * 0.62;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade * 1.02;
    colors[i * 3 + 2] = shade * 1.06;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/**
 * Animated cascading cliffside waterfalls + churning whitewater base mist plumes
 * pouring down into the flanking canyon rivers.
 */
export function createAnimatedWaterfallsGroup(
  levelLength: number,
  startZ: number,
  count: number,
  waterHex: string,
  timeUniform: { value: number },
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): THREE.Group {
  const group = new THREE.Group();
  if (count <= 0) return group;

  const fallGeo = trackGeo(new THREE.PlaneGeometry(5.6, 22, 6, 12));
  const fallPos = fallGeo.attributes.position;
  for (let i = 0; i < fallPos.count; i++) {
    const fy = fallPos.getY(i); // [-11, +11]
    const t = (fy + 11) / 22; // 0 bottom -> 1 top cliff lip
    // Natural parabolic water arc bowing outward as it plunges
    const curveOut = Math.sin(t * Math.PI) * 1.65 - (1 - t) * 0.9;
    fallPos.setZ(i, curveOut);
  }
  fallGeo.computeVertexNormals();

  const fallMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uWaterCol: { value: new THREE.Color(waterHex) },
        uTime: timeUniform,
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uWaterCol;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float edgeFade = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
          float topLip = smoothstep(0.84, 0.99, vUv.y);
          float baseFoam = smoothstep(0.24, 0.0, vUv.y);
          float streakA = sin(vUv.x * 26.0 + sin(vUv.y * 9.0 + uTime * 4.2)) * 0.5 + 0.5;
          float streakB = sin(vUv.x * 48.0 - uTime * 1.4 + vUv.y * 18.0 + uTime * 6.8) * 0.5 + 0.5;
          float foam = clamp(streakA * 0.45 + streakB * 0.42 + topLip * 0.65 + baseFoam * 0.78, 0.0, 1.0);
          vec3 col = mix(uWaterCol * 1.15, vec3(0.92, 0.98, 1.0), foam);
          float alpha = edgeFade * (0.58 + foam * 0.34);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    })
  );

  const mistGeo = trackGeo(new THREE.PlaneGeometry(11.5, 6.2, 1, 1));
  const mistMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: timeUniform,
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 d = (vUv - vec2(0.5, 0.42)) * vec2(2.0, 2.2);
          float radial = clamp(1.0 - dot(d, d), 0.0, 1.0);
          float billow = 0.68 + 0.32 * sin(vUv.x * 9.0 - uTime * 2.1 + vUv.y * 6.0);
          float alpha = radial * radial * billow * 0.58;
          gl_FragColor = vec4(0.9, 0.97, 1.0, alpha);
        }
      `,
    })
  );

  const backingGeo = trackGeo(new THREE.DodecahedronGeometry(6.2, 1));
  const backingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4c524b',
      roughness: 0.92,
      metalness: 0.04,
      flatShading: true,
    })
  );

  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const zPos = startZ - 38 - ((i + 0.5) / count) * Math.max(40, levelLength - 58);

    // Sculpted cliff ledge behind each waterfall so water visibly plunges off solid rock
    const ledge = new THREE.Mesh(backingGeo, backingMat);
    ledge.position.set(side * 35.5, 11.5, zPos - 2.4);
    ledge.scale.set(1.15, 2.25, 1.35);
    group.add(ledge);

    const fall = new THREE.Mesh(fallGeo, fallMat);
    fall.position.set(side * 30.2, 10.6, zPos);
    // Angle slightly toward the approaching camera so cascading water reads richly instead of edge-on
    fall.rotation.y = side === -1 ? Math.PI * 0.28 : -Math.PI * 0.28;
    fall.renderOrder = 3;
    group.add(fall);

    const mist = new THREE.Mesh(mistGeo, mistMat);
    mist.position.set(side * 28.2, 2.4, zPos + 0.8);
    mist.rotation.y = side === -1 ? Math.PI * 0.24 : -Math.PI * 0.24;
    mist.renderOrder = 4;
    group.add(mist);
  }

  return group;
}

/**
 * Towering distant Jurassic Volcano peak with fluted ridges, glowing caldera rim,
 * and animated rising volcanic smoke plume.
 */
export function createDistantVolcanoLandmark(
  zPos: number,
  volcanoGlow: number,
  timeUniform: { value: number },
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(16, -2.5, zPos);

  // Fluted volcanic mountain cone with cratered summit
  const coneGeo = trackGeo(new THREE.CylinderGeometry(11.5, 58, 76, 18, 6, false));
  const pos = coneGeo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const r = Math.hypot(vx, vz);
    const hNorm = (vy + 38) / 76; // 0 base -> 1 summit rim
    const flute = 1 + Math.sin(ang * 7 + hNorm * 2.2) * 0.085 + Math.cos(ang * 11) * 0.04;
    // Concave stratovolcano slope profile
    const slopeFlare = 1 + Math.pow(1 - hNorm, 2.1) * 0.24;
    const ny = vy + (hNorm > 0.95 ? Math.sin(ang * 5) * 2.8 : 0);
    pos.setXYZ(i, Math.cos(ang) * r * flute * slopeFlare, ny, Math.sin(ang) * r * flute * slopeFlare);

    // Subtle volcanic ash shading with warm glowing rim near caldera
    const shade = 0.28 + hNorm * 0.35;
    const rimHeat = Math.max(0, (hNorm - 0.86) / 0.14) * volcanoGlow * 0.55;
    colors[i * 3] = Math.min(1.5, shade + rimHeat);
    colors[i * 3 + 1] = shade * 0.92 + rimHeat * 0.32;
    colors[i * 3 + 2] = shade * 0.9;
  }
  coneGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  coneGeo.computeVertexNormals();

  const coneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4a3d3c',
      roughness: 0.94,
      metalness: 0.03,
      vertexColors: true,
    })
  );
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.y = 38;
  group.add(cone);

  // Glowing caldera magma core
  const lavaCapGeo = trackGeo(new THREE.CircleGeometry(10.5, 16));
  lavaCapGeo.rotateX(-Math.PI * 0.5);
  const lavaCapMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ff5511',
      transparent: true,
      opacity: Math.min(1, 0.35 + volcanoGlow * 0.5),
    })
  );
  const lavaCap = new THREE.Mesh(lavaCapGeo, lavaCapMat);
  lavaCap.position.y = 75.5;
  group.add(lavaCap);

  // Animated rising volcanic smoke & ember plume drifting into the sky
  const plumeGeo = trackGeo(new THREE.PlaneGeometry(42, 68, 1, 1));
  const plumeMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: timeUniform,
        uGlow: { value: volcanoGlow },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uGlow;
        varying vec2 vUv;
        void main() {
          // Billowing smoke column widening as it rises
          float driftX = (vUv.x - 0.5) - vUv.y * 0.22 - sin(vUv.y * 6.0 - uTime * 0.9) * 0.06;
          float width = mix(0.14, 0.46, vUv.y);
          float colMask = smoothstep(width, 0.0, abs(driftX));
          float vertMask = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
          float puffs = 0.65 + 0.35 * sin(vUv.y * 14.0 - uTime * 1.65 + vUv.x * 7.0);
          float glowBand = smoothstep(0.42, 0.0, vUv.y) * uGlow * 0.65;
          vec3 smokeCol = mix(vec3(0.26, 0.22, 0.24), vec3(1.0, 0.42, 0.12), clamp(glowBand, 0.0, 0.85));
          float alpha = colMask * vertMask * puffs * (0.34 + min(0.28, uGlow * 0.2));
          gl_FragColor = vec4(smokeCol, alpha);
        }
      `,
    })
  );
  const plume = new THREE.Mesh(plumeGeo, plumeMat);
  plume.position.set(0, 102, 0);
  plume.renderOrder = 1;
  group.add(plume);

  return group;
}

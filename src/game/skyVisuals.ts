import * as THREE from 'three';
import type { AmbientProfile } from './types';

export interface BiomeSkyConfig {
  sunDirection: [number, number, number];
  sunColor: string;
  sunSize: number;
  sunHaloStrength: number;
  cloudCoverage: number;
  cloudSpeed: number;
  cloudTint: string;
  horizonMistColor: string;
  horizonMistHeight: number;
  godRayOpacity: number;
  godRayColor: string;
}

function normalizeVec3(x: number, y: number, z: number): [number, number, number] {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

export function getBiomeSkyConfig(profile: AmbientProfile): BiomeSkyConfig {
  switch (profile) {
    case 'sunlitJungle':
      return {
        sunDirection: normalizeVec3(0.32, 0.36, -0.88),
        sunColor: '#fff4c2',
        sunSize: 0.042,
        sunHaloStrength: 0.85,
        cloudCoverage: 0.44,
        cloudSpeed: 0.018,
        cloudTint: '#fff9eb',
        horizonMistColor: '#bfe6d2',
        horizonMistHeight: 0.16,
        godRayOpacity: 0.19,
        godRayColor: '#fef3c7',
      };
    case 'deepForest':
      return {
        sunDirection: normalizeVec3(-0.24, 0.32, -0.92),
        sunColor: '#d1fae5',
        sunSize: 0.036,
        sunHaloStrength: 0.45,
        cloudCoverage: 0.72,
        cloudSpeed: 0.028,
        cloudTint: '#94b8b0',
        horizonMistColor: '#4c7a6e',
        horizonMistHeight: 0.24,
        godRayOpacity: 0.13,
        godRayColor: '#a7f3d0',
      };
    case 'waterfallGorge':
      return {
        sunDirection: normalizeVec3(0.28, 0.44, -0.85),
        sunColor: '#fffbeb',
        sunSize: 0.045,
        sunHaloStrength: 0.92,
        cloudCoverage: 0.5,
        cloudSpeed: 0.022,
        cloudTint: '#e0f2fe',
        horizonMistColor: '#bae6fd',
        horizonMistHeight: 0.22,
        godRayOpacity: 0.22,
        godRayColor: '#e0f7fa',
      };
    case 'swampGeysers':
      return {
        sunDirection: normalizeVec3(-0.34, 0.26, -0.9),
        sunColor: '#fde68a',
        sunSize: 0.04,
        sunHaloStrength: 0.65,
        cloudCoverage: 0.68,
        cloudSpeed: 0.016,
        cloudTint: '#b7c79c',
        horizonMistColor: '#8ea475',
        horizonMistHeight: 0.26,
        godRayOpacity: 0.15,
        godRayColor: '#d9f99d',
      };
    case 'sunsetCanyon':
      return {
        sunDirection: normalizeVec3(0.2, 0.17, -0.96),
        sunColor: '#ffedd5',
        sunSize: 0.062,
        sunHaloStrength: 1.15,
        cloudCoverage: 0.42,
        cloudSpeed: 0.02,
        cloudTint: '#fdba74',
        horizonMistColor: '#f59e0b',
        horizonMistHeight: 0.2,
        godRayOpacity: 0.24,
        godRayColor: '#fed7aa',
      };
    case 'glowingForest':
      return {
        sunDirection: normalizeVec3(-0.26, 0.38, -0.88),
        sunColor: '#cffafe',
        sunSize: 0.032,
        sunHaloStrength: 0.55,
        cloudCoverage: 0.36,
        cloudSpeed: 0.014,
        cloudTint: '#5eead4',
        horizonMistColor: '#134e4a',
        horizonMistHeight: 0.22,
        godRayOpacity: 0.16,
        godRayColor: '#67e8f9',
      };
    case 'canopyBridge':
      return {
        sunDirection: normalizeVec3(0.36, 0.48, -0.8),
        sunColor: '#fef9c3',
        sunSize: 0.044,
        sunHaloStrength: 0.9,
        cloudCoverage: 0.38,
        cloudSpeed: 0.025,
        cloudTint: '#fefce8',
        horizonMistColor: '#a7f3d0',
        horizonMistHeight: 0.18,
        godRayOpacity: 0.21,
        godRayColor: '#fef08a',
      };
    case 'crystalCavern':
      return {
        sunDirection: normalizeVec3(0.0, 0.62, -0.78),
        sunColor: '#c4b5fd',
        sunSize: 0.038,
        sunHaloStrength: 0.5,
        cloudCoverage: 0.28,
        cloudSpeed: 0.01,
        cloudTint: '#a5b4fc',
        horizonMistColor: '#312e81',
        horizonMistHeight: 0.24,
        godRayOpacity: 0.15,
        godRayColor: '#a5f3fc',
      };
    case 'volcanicAsh':
      return {
        sunDirection: normalizeVec3(0.18, 0.22, -0.95),
        sunColor: '#fb923c',
        sunSize: 0.052,
        sunHaloStrength: 0.95,
        cloudCoverage: 0.78,
        cloudSpeed: 0.034,
        cloudTint: '#7c2d12',
        horizonMistColor: '#9a3412',
        horizonMistHeight: 0.25,
        godRayOpacity: 0.12,
        godRayColor: '#fdba74',
      };
    case 'calderaSummit':
      return {
        sunDirection: normalizeVec3(0.06, 0.19, -0.98),
        sunColor: '#fde047',
        sunSize: 0.058,
        sunHaloStrength: 1.2,
        cloudCoverage: 0.74,
        cloudSpeed: 0.038,
        cloudTint: '#991b1b',
        horizonMistColor: '#dc2626',
        horizonMistHeight: 0.27,
        godRayOpacity: 0.14,
        godRayColor: '#fb923c',
      };
    case 'glacierTundra':
      return {
        sunDirection: normalizeVec3(0.35, 0.28, -0.89),
        sunColor: '#e0f7ff',
        sunSize: 0.046,
        sunHaloStrength: 0.95,
        cloudCoverage: 0.56,
        cloudSpeed: 0.026,
        cloudTint: '#dbeafe',
        horizonMistColor: '#bae6fd',
        horizonMistHeight: 0.23,
        godRayOpacity: 0.2,
        godRayColor: '#7dd3fc',
      };
    case 'stormCoast':
      return {
        sunDirection: normalizeVec3(-0.3, 0.24, -0.92),
        sunColor: '#cbd5e1',
        sunSize: 0.032,
        sunHaloStrength: 0.42,
        cloudCoverage: 0.86,
        cloudSpeed: 0.046,
        cloudTint: '#64748b',
        horizonMistColor: '#475569',
        horizonMistHeight: 0.28,
        godRayOpacity: 0.12,
        godRayColor: '#93c5fd',
      };
    case 'ancientRuins':
      return {
        sunDirection: normalizeVec3(0.24, 0.34, -0.91),
        sunColor: '#fef08a',
        sunSize: 0.05,
        sunHaloStrength: 1.0,
        cloudCoverage: 0.4,
        cloudSpeed: 0.017,
        cloudTint: '#fef3c7',
        horizonMistColor: '#d4b876',
        horizonMistHeight: 0.19,
        godRayOpacity: 0.24,
        godRayColor: '#fde68a',
      };
    case 'fossilAbyss':
      return {
        sunDirection: normalizeVec3(-0.14, 0.55, -0.82),
        sunColor: '#a5b4fc',
        sunSize: 0.036,
        sunHaloStrength: 0.6,
        cloudCoverage: 0.48,
        cloudSpeed: 0.014,
        cloudTint: '#6366f1',
        horizonMistColor: '#312e81',
        horizonMistHeight: 0.26,
        godRayOpacity: 0.16,
        godRayColor: '#818cf8',
      };
    case 'meteorCrater':
      return {
        sunDirection: normalizeVec3(0.04, 0.26, -0.96),
        sunColor: '#f5d0fe',
        sunSize: 0.078,
        sunHaloStrength: 1.45,
        cloudCoverage: 0.72,
        cloudSpeed: 0.04,
        cloudTint: '#a21caf',
        horizonMistColor: '#9d174d',
        horizonMistHeight: 0.27,
        godRayOpacity: 0.22,
        godRayColor: '#f0abfc',
      };
  }
}

/**
 * Atmospheric Sky Dome with visible sun/moon disc, Mie corona halo,
 * drifting layered procedural FBM clouds with sun-lit rims, and height-layered horizon mist.
 */
export function createAtmosphericSkyDome(
  skyTop: string,
  skyBottom: string,
  profile: AmbientProfile,
  timeUniform: { value: number }
): THREE.Mesh {
  const cfg = getBiomeSkyConfig(profile);
  const geo = new THREE.SphereGeometry(290, 32, 20);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(skyTop) },
      bottomColor: { value: new THREE.Color(skyBottom) },
      sunColor: { value: new THREE.Color(cfg.sunColor) },
      sunDir: { value: new THREE.Vector3(...cfg.sunDirection) },
      sunSize: { value: cfg.sunSize },
      sunHaloStrength: { value: cfg.sunHaloStrength },
      cloudCoverage: { value: cfg.cloudCoverage },
      cloudSpeed: { value: cfg.cloudSpeed },
      cloudTint: { value: new THREE.Color(cfg.cloudTint) },
      horizonMistColor: { value: new THREE.Color(cfg.horizonMistColor) },
      horizonMistHeight: { value: cfg.horizonMistHeight },
      uTime: timeUniform,
    },
    vertexShader: `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform vec3 sunColor;
      uniform vec3 sunDir;
      uniform float sunSize;
      uniform float sunHaloStrength;
      uniform float cloudCoverage;
      uniform float cloudSpeed;
      uniform vec3 cloudTint;
      uniform vec3 horizonMistColor;
      uniform float horizonMistHeight;
      uniform float uTime;
      varying vec3 vLocalDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += amp * vnoise(p);
          p = rot * p * 2.02 + vec2(11.3, 7.1);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vLocalDir);
        float h = dir.y;
        float t = clamp(pow(max(h + 0.07, 0.0), 0.68), 0.0, 1.0);
        vec3 col = mix(bottomColor, topColor, t);

        // Solar / lunar disc + Mie scattering corona
        vec3 sDir = normalize(sunDir);
        float sunDot = max(dot(dir, sDir), 0.0);
        float corona = pow(sunDot, 7.0) * 0.42 * sunHaloStrength;
        float innerHalo = pow(sunDot, 42.0) * 0.65 * sunHaloStrength;
        float disc = smoothstep(1.0 - sunSize * 0.085, 1.0 - sunSize * 0.025, sunDot);
        col += sunColor * (corona + innerHalo + disc * 1.45);

        // Layered drifting volumetric clouds projected onto upper sky hemisphere
        if (h > 0.02) {
          vec2 cloudUv = dir.xz / (h + 0.24) * 1.35;
          cloudUv += vec2(uTime * cloudSpeed * 1.4, -uTime * cloudSpeed * 0.75);
          float c1 = fbm(cloudUv);
          float c2 = fbm(cloudUv * 2.1 - vec2(uTime * cloudSpeed * 0.6, 0.0));
          float cloudDensity = smoothstep(1.0 - cloudCoverage * 0.75, 1.02 - cloudCoverage * 0.22, c1 * 0.72 + c2 * 0.28);
          float horizonFade = smoothstep(0.02, 0.22, h);
          float silverLining = pow(sunDot, 4.0) * 0.45 + 0.55;
          vec3 cloudCol = mix(cloudTint * 0.76, mix(cloudTint, sunColor, 0.35), silverLining);
          col = mix(col, cloudCol, cloudDensity * horizonFade * 0.76);
        }

        // Height-layered atmospheric valley mist hugging the distant horizon
        float mistBand = 1.0 - smoothstep(-0.02, horizonMistHeight, h);
        col = mix(col, horizonMistColor, mistBand * 0.52);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return mesh;
}

/**
 * Updates an existing atmospheric sky dome's uniforms seamlessly when switching Endless biomes.
 */
export function updateAtmosphericSkyDome(
  skyDome: THREE.Mesh,
  skyTop: string,
  skyBottom: string,
  profile: AmbientProfile
): void {
  const mat = skyDome.material as THREE.ShaderMaterial;
  if (!mat?.uniforms?.topColor) return;
  const cfg = getBiomeSkyConfig(profile);
  mat.uniforms.topColor.value.set(skyTop);
  mat.uniforms.bottomColor.value.set(skyBottom);
  mat.uniforms.sunColor.value.set(cfg.sunColor);
  mat.uniforms.sunDir.value.set(...cfg.sunDirection);
  mat.uniforms.sunSize.value = cfg.sunSize;
  mat.uniforms.sunHaloStrength.value = cfg.sunHaloStrength;
  mat.uniforms.cloudCoverage.value = cfg.cloudCoverage;
  mat.uniforms.cloudSpeed.value = cfg.cloudSpeed;
  mat.uniforms.cloudTint.value.set(cfg.cloudTint);
  mat.uniforms.horizonMistColor.value.set(cfg.horizonMistColor);
  mat.uniforms.horizonMistHeight.value = cfg.horizonMistHeight;
}

/**
 * Lightweight volumetric sunbeam shafts ("god rays") & humid canyon valley mist ribbons.
 * Uses soft feathered additive shaders with zero depth-write and minimal overdraw.
 */
export function createGodRaysGroup(
  levelLength: number,
  startZ: number,
  profile: AmbientProfile,
  timeUniform: { value: number },
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T
): THREE.Group {
  const group = new THREE.Group();
  const cfg = getBiomeSkyConfig(profile);

  // 1. Diagonal sunbeam shafts piercing through the tall canopy
  const shaftGeo = trackGeo(new THREE.PlaneGeometry(7.2, 26, 1, 1));
  const shaftMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(cfg.godRayColor) },
        uOpacity: { value: cfg.godRayOpacity },
        uTime: timeUniform,
      },
      vertexShader: `
        varying vec2 vUv;
        varying float vWorldZ;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldZ = wp.z;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform float uTime;
        varying vec2 vUv;
        varying float vWorldZ;
        void main() {
          // Smooth horizontal bell curve + subtle ribbed light streaks
          float horiz = sin(vUv.x * 3.14159265);
          horiz = horiz * horiz;
          float ribs = 0.72 + 0.28 * sin(vUv.x * 15.7 + uTime * 0.6 + vWorldZ * 0.08);
          // Soft fade at top and ground contact
          float vert = smoothstep(0.0, 0.28, vUv.y) * smoothstep(1.0, 0.16, vUv.y);
          float shimmer = 0.84 + 0.16 * sin(uTime * 1.15 + vWorldZ * 0.11);
          float alpha = horiz * vert * ribs * shimmer * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    })
  );

  const tiltZ = -cfg.sunDirection[0] * 0.85;
  const shaftStep = 34;
  let idx = 0;
  for (let z = startZ - 22; z > startZ - levelLength + 10; z -= shaftStep) {
    const side = idx % 2 === 0 ? -1 : 1;
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.set(side * (7.5 + (idx % 3) * 2.2), 11.2, z);
    shaft.rotation.set(0.12, side * 0.26, tiltZ);
    shaft.scale.set(0.85 + (idx % 3) * 0.22, 1.0, 1.0);
    shaft.renderOrder = 3;
    group.add(shaft);
    idx++;
  }

  // 2. Soft low-lying canyon mist bands drifting over the flanking water/lava streams
  const mistGeo = trackGeo(new THREE.PlaneGeometry(14, 18, 1, 1));
  const mistMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uMistColor: { value: new THREE.Color(cfg.horizonMistColor) },
        uTime: timeUniform,
      },
      vertexShader: `
        varying vec2 vUv;
        varying float vZ;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vZ = wp.z;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uMistColor;
        uniform float uTime;
        varying vec2 vUv;
        varying float vZ;
        void main() {
          vec2 d = (vUv - 0.5) * 2.0;
          float radial = clamp(1.0 - dot(d, d), 0.0, 1.0);
          float drift = 0.7 + 0.3 * sin(vUv.x * 6.28 + uTime * 0.55 + vZ * 0.06);
          float alpha = radial * radial * drift * 0.16;
          gl_FragColor = vec4(uMistColor, alpha);
        }
      `,
    })
  );

  for (let z = startZ - 28; z > startZ - levelLength + 12; z -= 42) {
    for (const side of [-1, 1]) {
      const mist = new THREE.Mesh(mistGeo, mistMat);
      mist.position.set(side * 22.5, 2.2, z + side * 8);
      mist.rotation.y = side * 0.2;
      mist.renderOrder = 2;
      group.add(mist);
    }
  }

  return group;
}

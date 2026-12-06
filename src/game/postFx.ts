import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { AmbientProfile } from './types';

export interface BiomePostFxProfile {
  bloomStrength: number;
  bloomThreshold: number;
  bloomRadius: number;
  exposure: number;
  footstepParticleHex: string;
  isWetSplash: boolean;
}

export interface CinematicPostFxController {
  enabled: boolean;
  applyBiome: (profile: AmbientProfile) => void;
  updateDynamic: (furyActive: boolean, speedBoosted: boolean) => void;
  resize: (width: number, height: number) => void;
  render: () => void;
  dispose: () => void;
}

export function getBiomePostFxProfile(profile: AmbientProfile): BiomePostFxProfile {
  switch (profile) {
    case 'sunlitJungle':
      return {
        bloomStrength: 0.24,
        bloomThreshold: 0.85,
        bloomRadius: 0.42,
        exposure: 1.1,
        footstepParticleHex: '#c8b082',
        isWetSplash: false,
      };
    case 'deepForest':
      return {
        bloomStrength: 0.26,
        bloomThreshold: 0.82,
        bloomRadius: 0.45,
        exposure: 1.12,
        footstepParticleHex: '#bae6fd',
        isWetSplash: true,
      };
    case 'waterfallGorge':
      return {
        bloomStrength: 0.28,
        bloomThreshold: 0.84,
        bloomRadius: 0.48,
        exposure: 1.11,
        footstepParticleHex: '#e0f7fa',
        isWetSplash: true,
      };
    case 'swampGeysers':
      return {
        bloomStrength: 0.27,
        bloomThreshold: 0.8,
        bloomRadius: 0.46,
        exposure: 1.09,
        footstepParticleHex: '#a3b18a',
        isWetSplash: true,
      };
    case 'sunsetCanyon':
      return {
        bloomStrength: 0.34,
        bloomThreshold: 0.78,
        bloomRadius: 0.52,
        exposure: 1.14,
        footstepParticleHex: '#d97742',
        isWetSplash: false,
      };
    case 'glowingForest':
      return {
        bloomStrength: 0.44,
        bloomThreshold: 0.72,
        bloomRadius: 0.58,
        exposure: 1.15,
        footstepParticleHex: '#5eead4',
        isWetSplash: false,
      };
    case 'canopyBridge':
      return {
        bloomStrength: 0.26,
        bloomThreshold: 0.84,
        bloomRadius: 0.44,
        exposure: 1.12,
        footstepParticleHex: '#b7a06f',
        isWetSplash: false,
      };
    case 'crystalCavern':
      return {
        bloomStrength: 0.46,
        bloomThreshold: 0.7,
        bloomRadius: 0.6,
        exposure: 1.16,
        footstepParticleHex: '#a5f3fc',
        isWetSplash: true,
      };
    case 'volcanicAsh':
      return {
        bloomStrength: 0.38,
        bloomThreshold: 0.74,
        bloomRadius: 0.54,
        exposure: 1.13,
        footstepParticleHex: '#fb923c',
        isWetSplash: false,
      };
    case 'calderaSummit':
      return {
        bloomStrength: 0.45,
        bloomThreshold: 0.7,
        bloomRadius: 0.6,
        exposure: 1.16,
        footstepParticleHex: '#f97316',
        isWetSplash: false,
      };
    case 'glacierTundra':
      return {
        bloomStrength: 0.34,
        bloomThreshold: 0.78,
        bloomRadius: 0.5,
        exposure: 1.14,
        footstepParticleHex: '#e0f2fe',
        isWetSplash: false,
      };
    case 'stormCoast':
      return {
        bloomStrength: 0.32,
        bloomThreshold: 0.78,
        bloomRadius: 0.52,
        exposure: 1.11,
        footstepParticleHex: '#bae6fd',
        isWetSplash: true,
      };
    case 'ancientRuins':
      return {
        bloomStrength: 0.36,
        bloomThreshold: 0.76,
        bloomRadius: 0.5,
        exposure: 1.13,
        footstepParticleHex: '#e7cba0',
        isWetSplash: false,
      };
    case 'fossilAbyss':
      return {
        bloomStrength: 0.46,
        bloomThreshold: 0.7,
        bloomRadius: 0.58,
        exposure: 1.15,
        footstepParticleHex: '#818cf8',
        isWetSplash: true,
      };
    case 'meteorCrater':
      return {
        bloomStrength: 0.5,
        bloomThreshold: 0.68,
        bloomRadius: 0.62,
        exposure: 1.17,
        footstepParticleHex: '#f0abfc',
        isWetSplash: false,
      };
  }
}

export function computeEffectiveBloomStrength(
  baseStrength: number,
  furyActive: boolean,
  speedBoosted: boolean
): number {
  const boost = (furyActive ? 0.16 : 0) + (speedBoosted ? 0.07 : 0);
  return Math.min(0.72, Math.max(0.1, baseStrength + boost));
}

/**
 * Sets up selective ACES-compatible post-processing (half-res UnrealBloomPass + OutputPass)
 * on GPU hardware, while transparently bypassing EffectComposer on software WebGL renderers.
 */
export function createCinematicPostFx(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  isSoftwareGl: boolean
): CinematicPostFxController {
  let activeProfile = getBiomePostFxProfile('sunlitJungle');

  if (isSoftwareGl) {
    return {
      enabled: false,
      applyBiome: (profile: AmbientProfile) => {
        activeProfile = getBiomePostFxProfile(profile);
        renderer.toneMappingExposure = activeProfile.exposure;
      },
      updateDynamic: () => {},
      resize: () => {},
      render: () => {
        renderer.render(scene, camera);
      },
      dispose: () => {},
    };
  }

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(160, Math.floor(width * 0.5)), Math.max(120, Math.floor(height * 0.5))),
    activeProfile.bloomStrength,
    activeProfile.bloomRadius,
    activeProfile.bloomThreshold
  );
  const outputPass = new OutputPass();

  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);
  composer.setSize(width, height);

  return {
    enabled: true,
    applyBiome: (profile: AmbientProfile) => {
      activeProfile = getBiomePostFxProfile(profile);
      bloomPass.strength = activeProfile.bloomStrength;
      bloomPass.threshold = activeProfile.bloomThreshold;
      bloomPass.radius = activeProfile.bloomRadius;
      renderer.toneMappingExposure = activeProfile.exposure;
    },
    updateDynamic: (furyActive: boolean, speedBoosted: boolean) => {
      const target = computeEffectiveBloomStrength(
        activeProfile.bloomStrength,
        furyActive,
        speedBoosted
      );
      bloomPass.strength += (target - bloomPass.strength) * 0.14;
    },
    resize: (w: number, h: number) => {
      composer.setSize(w, h);
      bloomPass.resolution.set(Math.max(160, Math.floor(w * 0.5)), Math.max(120, Math.floor(h * 0.5)));
    },
    render: () => {
      composer.render();
    },
    dispose: () => {
      bloomPass.dispose();
      outputPass.dispose();
      composer.dispose();
    },
  };
}

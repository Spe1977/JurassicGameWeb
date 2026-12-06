import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildBiomeAtmosphere, type BuiltAtmosphere } from './atmosphereBuilder';
import { JurassicAudioEngine } from './audio';
import {
  buildBossRig,
  createBossCombatVisuals,
  type BossCombatVisuals,
  type BossRig,
} from './bossBuilder';
import { buildAlphaTrexRig, type AlphaTrexRig } from './creaturesBuilder';
import { buildDinosaurRig, type DinoRig } from './dinoBuilder';
import {
  ENDLESS_CHUNK_LENGTH,
  LEVELS,
  generateEndlessChunk,
  generateLevelLayout,
} from './levels';
import {
  COMBO_DECAY_DURATION,
  MAX_HP,
  SLOWMO_HAZARD_SCALE,
  applyPowerupPickup,
  applySeismicRoar,
  computeAlphaChaseFraming,
  createAlphaChaseState,
  createBossDuelState,
  createDefaultAbilityLevels,
  createInitialPlayerState,
  createTouchDragState,
  evaluateCloseCall,
  finalizeRunScore,
  getAbilityMeta,
  getComboMultiplier,
  getEffectiveAbilityMeta,
  getSupportHeightAt,
  registerComboEvent,
  resolveFeaturePads,
  resolveObstacleCollision,
  stepAlphaChase,
  stepBossDuel,
  stepHazard,
  stepPlayerPhysics,
  stepTouchDrag,
  triggerBossAbilityStrike,
  type AlphaChaseState,
  type PlayerInputFrame,
  type PlayerSimState,
  type TouchDragState,
} from './rules';
import { createContactShadowTexture } from './textures';
import type {
  ActiveTouchDrag,
  BossDuelState,
  DinoAbilityId,
  DinoConfig,
  ElevatedPathInstance,
  FeaturePadInstance,
  GameMode,
  GamePhase,
  HudSnapshot,
  LevelLayout,
  ObstacleInstance,
  RunSummary,
  SwipeFeedbackEvent,
  SwipeGestureKind,
} from './types';
import {
  createCinematicPostFx,
  getBiomePostFxProfile,
  type BiomePostFxProfile,
  type CinematicPostFxController,
} from './postFx';
import { updateAtmosphericSkyDome } from './skyVisuals';
import {
  getLocalizedBoss,
  getLocalizedLevel,
  getUiStrings,
  translateBossTelegraph,
  translatePowerupLabel,
  type Language,
} from './i18n';
import {
  buildLevelWorld,
  createSkyDome,
  type BuiltWorld,
} from './worldBuilder';

const PARTICLE_POOL_SIZE = 120;

interface PooledParticle {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
  gravity: number;
  color: THREE.Color;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRunEnd: (summary: RunSummary) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onGestureFeedback?: (event: SwipeFeedbackEvent) => void;
  onTouchDragChange?: (drag: ActiveTouchDrag | null) => void;
}

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _lookCurrent = new THREE.Vector3();
const _pDummy = new THREE.Object3D();
const _pColor = new THREE.Color();

export class JurassicEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private postFx: CinematicPostFxController;
  private activeSurfaceFx: BiomePostFxProfile = getBiomePostFxProfile('sunlitJungle');
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;

  private audio = new JurassicAudioEngine();
  private dinoRig: DinoRig | null = null;
  private alphaRig: AlphaTrexRig | null = null;
  private alphaChase: AlphaChaseState | null = null;
  private alphaX = -2.65;
  private alphaFlankSide: -1 | 1 = -1;
  private alphaCamBlend = 0;
  private alphaStompAccum = 0;
  private bossDuel: BossDuelState | null = null;
  private bossRig: BossRig | null = null;
  private bossVisuals: BossCombatVisuals | null = null;
  private bossCamBlend = 0;
  private dinoShadow: THREE.Mesh;
  private builtWorld: BuiltWorld | null = null;
  private currentLayout: LevelLayout | null = null;

  // Endless Mode streaming sectors & shared sky/atmosphere
  private mode: GameMode = 'campaign';
  private endlessSectors: {
    chunkIndex: number;
    startZ: number;
    endZ: number;
    layout: LevelLayout;
    world: BuiltWorld;
  }[] = [];
  private endlessSkyDome: THREE.Mesh | null = null;
  private endlessSkyTimeUniform = { value: 0 };
  private endlessAtmosphere: BuiltAtmosphere | null = null;
  private endlessCurrentSector = 0;
  private endlessNextChunkIndex = 0;
  private endlessCache: {
    elevatedPaths: ElevatedPathInstance[];
    obstacles: ObstacleInstance[];
    featurePads: FeaturePadInstance[];
    obstacleBindings: BuiltWorld['obstacleBindings'];
    pickupBindings: BuiltWorld['pickupBindings'];
    padBindings: BuiltWorld['padBindings'];
  } = {
    elevatedPaths: [],
    obstacles: [],
    featurePads: [],
    obstacleBindings: [],
    pickupBindings: [],
    padBindings: [],
  };
  private hazardClock = 0;

  private particleMesh: THREE.InstancedMesh;
  private particles: PooledParticle[] = [];
  private particleCursor = 0;

  private dinoConfig: DinoConfig;
  private abilityLevels: Record<DinoAbilityId, number> = createDefaultAbilityLevels();
  private language: Language = 'it';
  private levelIndex = 0;
  private phase: GamePhase = 'title';
  private customizerFocus = false;

  private sim: PlayerSimState = createInitialPlayerState();
  private elapsedTime = 0;
  private runTime = 0;
  private hitstopTimer = 0;
  private hitFlashTimer = 0;
  private cameraTrauma = 0;
  private defeatBeatTimer = 0;
  private pendingEndType: 'victory' | 'gameover' | null = null;

  // Animation helpers
  private squashX = 1;
  private squashY = 1;
  private stepAccum = 0;
  private hudEmitAccum = 0;
  private roarRingProgress = 0;
  private telegraphWarning: string | null = null;
  private routeBanner: string | null = null;
  private routeBannerTimer = 0;
  private closeCallBanner: string | null = null;
  private closeCallBannerTimer = 0;
  private lastTelegraphSfxTime = -10;

  // Unified input state (Keyboard + Continuous 1:1 Touch Drag + Vertical Swipes + Double-Tap Ability)
  private heldKeys = new Set<string>();
  private jumpJustPressed = false;
  private jumpJustReleased = false;
  private crouchJustPressed = false;
  private abilityJustPressed = false;
  private touchMoveX = 0;
  private touchCrouch = false;
  private continuousTargetX: number | null = null;
  private touchDrag: TouchDragState | null = null;
  private activePointerId: number | null = null;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private lastDragUiEmitMs = 0;
  private lastTapMs = 0;
  private lastTapX = 0;
  private lastTapY = 0;
  private nextGestureId = 1;

  // Frame loop management
  private frameId = 0;
  private pendingGlSync: WebGLSync | null = null;
  private lastFrameMs = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialConfig: DinoConfig,
    initialLevelIndex: number,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.dinoConfig = { ...initialConfig };
    this.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, initialLevelIndex));

    // Software WebGL detection from GPU renderer string (never user agent)
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.maxAnisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy()
    );

    const rect = this.container.getBoundingClientRect();
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(240, rect.height || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.userSelect = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Mandatory studio environment map on every device via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new RoomEnvironment();
    this.scene.environment = pmrem.fromScene(envScene, 0.04).texture;
    envScene.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(54, w / h, 0.2, 420);
    this.camera.position.set(3.2, 2.6, 5.4);
    _lookCurrent.set(0, 1.15, -0.5);
    this.camera.lookAt(_lookCurrent);

    this.postFx = createCinematicPostFx(
      this.renderer,
      this.scene,
      this.camera,
      w,
      h,
      this.isSoftwareGl
    );

    // Warm/cool 3-point outdoor Jurassic lighting rig (<= 1 shadow caster)
    this.hemiLight = new THREE.HemisphereLight('#a8e0ff', '#4b5a34', 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff1c9', 2.1);
    this.sunLight.position.set(16, 28, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 80;
    const d = 22;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight('#8ad8ff', 0.48);
    this.rimLight.position.set(-14, 10, -24);
    this.scene.add(this.rimLight);

    // Contact shadow disc grounded directly below the dinosaur
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.CircleGeometry(1.18, 20);
    shadowGeo.rotateX(-Math.PI * 0.5);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.dinoShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.dinoShadow.position.y = 0.022;
    this.scene.add(this.dinoShadow);

    // Pooled InstancedMesh particle ring buffer (zero GC!)
    const pGeo = new THREE.DodecahedronGeometry(0.18, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.08,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_POOL_SIZE);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        life: 0,
        maxLife: 1,
        x: 0,
        y: -99,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        scale: 0,
        gravity: -14,
        color: new THREE.Color('#fde047'),
      });
      _pDummy.position.set(0, -99, 0);
      _pDummy.scale.setScalar(0.0001);
      _pDummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _pDummy.matrix);
      this.particleMesh.setColorAt(i, _pColor.set('#fde047'));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.particleMesh);

    // Build Alpha T-Rex boss pursuer rig (shown dynamically during Boss Chase segments)
    this.alphaRig = buildAlphaTrexRig(this.isSoftwareGl);
    this.alphaRig.root.visible = false;
    this.scene.add(this.alphaRig.root);

    // Build initial world & dinosaur
    this.rebuildDinosaur(this.dinoConfig);
    this.loadLevel(this.levelIndex);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind keyboard, pointer/swipe canvas gestures, and resize observers
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('contextmenu', this.handleContextMenu);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    this.emitHudSnapshot();
    this.lastFrameMs = performance.now();
    this.scheduleNextFrame(true);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(320, rect.width || window.innerWidth);
    const h = Math.max(240, rect.height || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.postFx.resize(w, h);
  }

  public setCustomizerFocus(active: boolean): void {
    this.customizerFocus = active;
  }

  public updateDinoConfig(
    config: DinoConfig,
    abilityLevels?: Record<DinoAbilityId, number>
  ): void {
    this.dinoConfig = { ...config };
    if (abilityLevels) {
      this.abilityLevels = { ...abilityLevels };
    }
    this.rebuildDinosaur(this.dinoConfig);
    this.emitHudSnapshot();
  }

  public updateAbilityLevels(abilityLevels: Record<DinoAbilityId, number>): void {
    this.abilityLevels = { ...abilityLevels };
    this.emitHudSnapshot();
  }

  private getActiveAbilityLevel(): number {
    return this.abilityLevels[this.dinoConfig.abilityId] ?? 1;
  }

  private rebuildDinosaur(config: DinoConfig): void {
    if (this.dinoRig) {
      this.scene.remove(this.dinoRig.root);
      this.dinoRig.dispose();
    }
    this.dinoRig = buildDinosaurRig(config, this.maxAnisotropy, this.isSoftwareGl);
    this.dinoRig.root.position.set(this.sim.x, this.sim.y, this.sim.z);
    this.scene.add(this.dinoRig.root);
  }

  private rebuildEndlessCache(): void {
    const elevatedPaths: ElevatedPathInstance[] = [];
    const obstacles: ObstacleInstance[] = [];
    const featurePads: FeaturePadInstance[] = [];
    const obstacleBindings: BuiltWorld['obstacleBindings'] = [];
    const pickupBindings: BuiltWorld['pickupBindings'] = [];
    const padBindings: BuiltWorld['padBindings'] = [];

    for (const sec of this.endlessSectors) {
      elevatedPaths.push(...sec.layout.elevatedPaths);
      obstacles.push(...sec.layout.obstacles);
      featurePads.push(...sec.layout.featurePads);
      obstacleBindings.push(...sec.world.obstacleBindings);
      pickupBindings.push(...sec.world.pickupBindings);
      padBindings.push(...sec.world.padBindings);
    }

    this.endlessCache = {
      elevatedPaths,
      obstacles,
      featurePads,
      obstacleBindings,
      pickupBindings,
      padBindings,
    };
  }

  private clearEndlessWorld(): void {
    for (const sec of this.endlessSectors) {
      this.scene.remove(sec.world.group);
      sec.world.dispose();
    }
    this.endlessSectors = [];
    this.rebuildEndlessCache();
    if (this.endlessSkyDome) {
      this.scene.remove(this.endlessSkyDome);
      this.endlessSkyDome.geometry.dispose();
      (this.endlessSkyDome.material as THREE.Material).dispose();
      this.endlessSkyDome = null;
    }
    if (this.endlessAtmosphere) {
      this.scene.remove(this.endlessAtmosphere.group);
      this.endlessAtmosphere.dispose();
      this.endlessAtmosphere = null;
    }
    this.endlessCurrentSector = 0;
    this.endlessNextChunkIndex = 0;
  }

  private applyBiomeLighting(levelDef: LevelLayout['level']): void {
    const pal = levelDef.palette;
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.set(pal.fogColor);
    } else {
      this.scene.background = new THREE.Color(pal.fogColor);
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.set(pal.fogColor);
      this.scene.fog.near = pal.fogNear;
      this.scene.fog.far = pal.fogFar;
    } else {
      this.scene.fog = new THREE.Fog(pal.fogColor, pal.fogNear, pal.fogFar);
    }

    this.sunLight.color.set(pal.sunColor);
    this.sunLight.intensity = pal.sunIntensity;
    this.hemiLight.color.set(pal.hemiSky);
    this.hemiLight.groundColor.set(pal.hemiGround);
    this.hemiLight.intensity = pal.hemiIntensity;
    this.activeSurfaceFx = getBiomePostFxProfile(levelDef.ambientProfile);
    this.postFx.applyBiome(levelDef.ambientProfile);
    this.audio.setAmbientProfile(levelDef.ambientProfile);
  }

  private spawnEndlessSector(chunkIndex: number): void {
    const startZ = -chunkIndex * ENDLESS_CHUNK_LENGTH;
    const endZ = startZ - ENDLESS_CHUNK_LENGTH;
    const layout = generateEndlessChunk(chunkIndex, startZ);
    const world = buildLevelWorld(layout, this.maxAnisotropy, this.isSoftwareGl, {
      startZ,
      omitGoalArch: true,
      omitSky: true,
      omitAtmosphere: true,
    });
    this.scene.add(world.group);
    this.endlessSectors.push({ chunkIndex, startZ, endZ, layout, world });
    this.endlessNextChunkIndex = chunkIndex + 1;
    this.rebuildEndlessCache();
  }

  private clearBossVisuals(): void {
    if (this.bossRig) {
      this.scene.remove(this.bossRig.root);
      this.bossRig.dispose();
      this.bossRig = null;
    }
    if (this.bossVisuals) {
      this.scene.remove(this.bossVisuals.group);
      this.bossVisuals.dispose();
      this.bossVisuals = null;
    }
    this.bossDuel = null;
    this.bossCamBlend = 0;
  }

  public setLanguage(lang: Language): void {
    this.language = lang;
    this.emitHudSnapshot();
  }

  public loadLevel(levelIndex: number): void {
    const clamped = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
    this.mode = 'campaign';
    this.levelIndex = clamped;
    this.clearEndlessWorld();
    this.clearBossVisuals();

    if (this.builtWorld) {
      this.scene.remove(this.builtWorld.group);
      this.builtWorld.dispose();
      this.builtWorld = null;
    }

    const layout = generateLevelLayout(clamped);
    this.currentLayout = layout;
    this.builtWorld = buildLevelWorld(layout, this.maxAnisotropy, this.isSoftwareGl);
    this.scene.add(this.builtWorld.group);

    if (layout.bossEncounter) {
      this.bossRig = buildBossRig(
        layout.bossEncounter.bossId,
        this.maxAnisotropy,
        this.isSoftwareGl
      );
      this.scene.add(this.bossRig.root);

      this.bossVisuals = createBossCombatVisuals(
        layout.bossEncounter.accentHex,
        this.isSoftwareGl
      );
      this.scene.add(this.bossVisuals.group);
    }

    this.applyBiomeLighting(layout.level);
    this.resetRunState();
    this.emitHudSnapshot();
  }

  private resetRunState(): void {
    this.sim = createInitialPlayerState();
    this.runTime = 0;
    this.hazardClock = 0;
    this.hitstopTimer = 0;
    this.hitFlashTimer = 0;
    this.cameraTrauma = 0;
    this.defeatBeatTimer = 0;
    this.pendingEndType = null;
    this.squashX = 1;
    this.squashY = 1;
    this.stepAccum = 0;
    this.roarRingProgress = 0;
    this.telegraphWarning = null;
    this.routeBanner = null;
    this.routeBannerTimer = 0;
    this.closeCallBanner = null;
    this.closeCallBannerTimer = 0;
    this.lastTelegraphSfxTime = -10;
    this.clearInputs();

    if (this.dinoRig) {
      this.dinoRig.root.position.set(0, 0, 0);
      this.dinoRig.root.rotation.set(0, 0, 0);
      this.dinoRig.root.scale.set(1, 1, 1);
      this.dinoRig.root.visible = true;
      this.dinoRig.shieldDome.visible = false;
      this.dinoRig.chargeAura.visible = false;
      this.dinoRig.roarRing.visible = false;
      for (const mat of this.dinoRig.hitFlashMaterials) {
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0;
      }
    }
    this.alphaChase = createAlphaChaseState(this.currentLayout?.alphaChase ?? null);
    this.alphaFlankSide = -1;
    this.alphaX = -2.65;
    this.alphaCamBlend = 0;
    this.alphaStompAccum = 0;
    if (this.alphaRig) {
      this.alphaRig.root.visible = false;
    }
    this.bossDuel = createBossDuelState(this.currentLayout?.bossEncounter ?? null);
    this.bossCamBlend = 0;
    if (this.bossRig) {
      this.bossRig.root.visible = false;
    }
    this.bossVisuals?.sync(null, this.elapsedTime);
    this.dinoShadow.position.set(0, 0.022, 0);
  }

  public startRun(
    levelIndex?: number,
    options?: { startAtAlphaChase?: boolean; startAtBossDuel?: boolean }
  ): void {
    this.audio.unlock();
    this.audio.setPaused(false);
    if (typeof levelIndex === 'number') {
      this.loadLevel(levelIndex);
    } else {
      // Rebuild level fresh so destroyed obstacles & collected pickups reset cleanly
      this.loadLevel(this.levelIndex);
    }
    this.customizerFocus = false;
    this.setPhase('playing');

    if (options?.startAtBossDuel && this.bossDuel) {
      const spawnZ = this.bossDuel.config.startZ - 2.0;
      this.sim.z = spawnZ;
      this.sim.distanceTraveled = Math.abs(spawnZ);
      // Fast-forward cleanly into active Boss combat with visible telegraphed attack & Energetic Amber Orb!
      stepBossDuel(this.bossDuel, this.sim, this.dinoConfig, 0.02);
      this.bossDuel.stageTimer = 0.01;
      stepBossDuel(this.bossDuel, this.sim, this.dinoConfig, 0.05);
      this.bossCamBlend = 1;
      if (this.dinoRig) {
        this.dinoRig.root.position.set(this.sim.x, this.sim.y, this.sim.z);
      }
      this.bossRig?.update(this.bossDuel, this.elapsedTime, 0.016);
      this.bossVisuals?.sync(this.bossDuel, this.elapsedTime);
      this.camera.position.set(0, 5.95, this.sim.z + 9.4);
      _lookCurrent.set(0, 1.85, this.sim.z - 14.2);
      this.camera.lookAt(_lookCurrent);
      this.emitHudSnapshot();
      return;
    }

    if (options?.startAtAlphaChase && this.alphaChase) {
      const spawnZ = this.alphaChase.startZ - 0.5;
      this.sim.z = spawnZ;
      this.sim.distanceTraveled = Math.abs(spawnZ);
      this.alphaChase.active = true;
      this.alphaChase.gapMeters = 5.4;
      const framing = computeAlphaChaseFraming(
        this.sim.x,
        this.alphaChase.gapMeters,
        this.alphaFlankSide
      );
      this.alphaFlankSide = framing.flankSide;
      this.alphaX = framing.targetAlphaX;
      this.alphaCamBlend = 1;
      if (this.dinoRig) {
        this.dinoRig.root.position.set(this.sim.x, this.sim.y, this.sim.z);
      }
      if (this.alphaRig) {
        this.alphaRig.root.visible = true;
        this.alphaRig.root.position.set(this.alphaX, 0, this.sim.z + framing.visualGapZ);
        this.alphaRig.root.scale.setScalar(framing.alphaScale);
        this.alphaRig.root.rotation.y = framing.alphaYaw;
      }
      this.camera.position.set(
        this.sim.x * 0.58 - this.alphaFlankSide * 0.45,
        4.35 + framing.cameraLiftY,
        this.sim.z + 8.1 + framing.cameraBackZ
      );
      _lookCurrent.set(this.sim.x * 0.62, 1.3, this.sim.z - 12.5);
      this.camera.lookAt(_lookCurrent);
      this.emitHudSnapshot();
      return;
    }

    // Snap camera immediately close behind dinosaur so transition feels snappy & oriented forward
    this.camera.position.set(0, 4.4, 7.6);
    _lookCurrent.set(0, 1.5, -8.0);
    this.camera.lookAt(_lookCurrent);
    this.emitHudSnapshot();
  }

  public startEndlessRun(): void {
    this.audio.unlock();
    this.audio.setPaused(false);
    this.mode = 'endless';
    this.clearBossVisuals();
    if (this.builtWorld) {
      this.scene.remove(this.builtWorld.group);
      this.builtWorld.dispose();
      this.builtWorld = null;
    }
    this.clearEndlessWorld();

    // Stream first 2 sectors ahead + mount shared skyDome & living Jurassic atmosphere
    this.spawnEndlessSector(0);
    this.spawnEndlessSector(1);
    const firstLevel = this.endlessSectors[0].layout.level;
    this.currentLayout = this.endlessSectors[0].layout;
    this.endlessSkyTimeUniform.value = this.elapsedTime;
    this.endlessSkyDome = createSkyDome(
      firstLevel.palette.skyTop,
      firstLevel.palette.skyBottom,
      firstLevel.ambientProfile,
      this.endlessSkyTimeUniform
    );
    this.scene.add(this.endlessSkyDome);
    this.endlessAtmosphere = buildBiomeAtmosphere(firstLevel, this.isSoftwareGl);
    this.scene.add(this.endlessAtmosphere.group);
    this.applyBiomeLighting(firstLevel);

    this.resetRunState();
    this.customizerFocus = false;
    this.setPhase('playing');
    this.showRouteBanner('FUGA INFINITA — Settore 1', 2.0);
    this.camera.position.set(0, 4.4, 7.6);
    _lookCurrent.set(0, 1.5, -8.0);
    this.camera.lookAt(_lookCurrent);
    this.emitHudSnapshot();
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    const bodyState = next === 'victory' ? 'gameover' : next;
    document.body.dataset.state = bodyState;
    if (next === 'paused') {
      this.audio.setPaused(true);
      this.clearInputs();
    } else if (next === 'playing') {
      this.audio.unlock();
      this.audio.setPaused(false);
      this.clearInputs();
    } else if (next === 'title') {
      this.audio.setPaused(false);
      this.loadLevel(this.levelIndex);
    }
    this.callbacks.onPhaseChange(next);
    this.emitHudSnapshot();
  }

  public togglePause(): void {
    if (this.pendingEndType !== null) return;
    if (this.phase === 'playing') {
      this.setPhase('paused');
    } else if (this.phase === 'paused') {
      this.setPhase('playing');
    }
  }

  public toggleMute(): boolean {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.emitHudSnapshot();
    return muted;
  }

  // Touch / on-screen action triggers
  public setTouchMove(dir: number): void {
    this.touchMoveX = dir;
    if (dir !== 0) {
      this.continuousTargetX = null;
    }
  }
  public setTouchCrouch(active: boolean): void {
    if (active && !this.touchCrouch) {
      this.crouchJustPressed = true;
    }
    this.touchCrouch = active;
  }
  public triggerJump(): void {
    this.audio.unlock();
    this.jumpJustPressed = true;
    this.triggerHaptic(16);
  }
  public triggerSlide(): void {
    this.audio.unlock();
    this.crouchJustPressed = true;
    this.triggerHaptic(18);
  }
  public triggerAbility(): void {
    this.audio.unlock();
    this.abilityJustPressed = true;
    this.triggerHaptic([18, 28, 22]);
  }

  private triggerHaptic(pattern: number | number[]): void {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore browsers blocking vibration before gesture or in unsupported contexts
      }
    }
  }

  private emitGestureFeedback(
    kind: SwipeGestureKind,
    startX: number,
    startY: number,
    endX: number,
    endY: number
  ): void {
    this.callbacks.onGestureFeedback?.({
      id: this.nextGestureId++,
      kind,
      startX,
      startY,
      endX,
      endY,
    });
  }

  private clearInputs(): void {
    this.heldKeys.clear();
    this.jumpJustPressed = false;
    this.jumpJustReleased = false;
    this.crouchJustPressed = false;
    this.abilityJustPressed = false;
    this.touchMoveX = 0;
    this.touchCrouch = false;
    this.continuousTargetX = null;
    this.touchDrag = null;
    this.activePointerId = null;
    this.lastTapMs = 0;
    this.callbacks.onTouchDragChange?.(null);
  }

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing' || this.pendingEndType !== null) return;
    this.audio.unlock();

    // Right-click on desktop triggers Special Ability directly
    if (e.button === 2) {
      this.abilityJustPressed = true;
      this.triggerHaptic([18, 28, 22]);
      this.emitGestureFeedback('ability', e.clientX, e.clientY, e.clientX, e.clientY);
      return;
    }

    // Track single primary pointer cleanly so stray touches don't interrupt active steering
    if (this.activePointerId !== null) return;
    this.activePointerId = e.pointerId;
    this.pointerStartX = e.clientX;
    this.pointerStartY = e.clientY;
    this.lastDragUiEmitMs = 0;
    this.touchDrag = createTouchDragState(e.clientX, e.clientY, this.sim.x);
    this.continuousTargetX = this.sim.x;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId || this.phase !== 'playing' || !this.touchDrag) {
      return;
    }

    const viewportWidth = this.container.clientWidth || window.innerWidth || 390;
    const step = stepTouchDrag(this.touchDrag, e.clientX, e.clientY, viewportWidth);

    if (step.isDraggingLateral) {
      this.continuousTargetX = step.targetX;
      this.lastTapMs = 0;
      const now = performance.now();
      if (now - this.lastDragUiEmitMs >= 28) {
        this.lastDragUiEmitMs = now;
        this.callbacks.onTouchDragChange?.({
          anchorX: this.touchDrag.anchorPointerX,
          anchorY: this.touchDrag.anchorPointerY,
          currentX: e.clientX,
          currentY: e.clientY,
          normalizedOffset: step.normalizedOffset,
        });
      }
    }

    if (step.verticalAction === 'jump') {
      this.jumpJustPressed = true;
      this.triggerHaptic(16);
      this.emitGestureFeedback('up', e.clientX, e.clientY + 46, e.clientX, e.clientY);
      this.lastTapMs = 0;
    } else if (step.verticalAction === 'slide') {
      this.crouchJustPressed = true;
      this.triggerHaptic(18);
      this.emitGestureFeedback('down', e.clientX, e.clientY - 46, e.clientX, e.clientY);
      this.lastTapMs = 0;
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (this.activePointerId !== e.pointerId) return;
    this.activePointerId = null;
    const drag = this.touchDrag;
    this.touchDrag = null;
    this.callbacks.onTouchDragChange?.(null);

    if (this.phase !== 'playing') return;

    // Clean double-tap anywhere on playfield activates Special Ability (never fires after a drag or vertical swipe)
    const totalMove = Math.hypot(
      e.clientX - this.pointerStartX,
      e.clientY - this.pointerStartY
    );
    const wasCleanTap = (!drag || (!drag.isDraggingLateral && drag.gestureCount === 0)) && totalMove < 18;
    if (wasCleanTap) {
      const now = performance.now();
      const tapDist = Math.hypot(e.clientX - this.lastTapX, e.clientY - this.lastTapY);
      if (now - this.lastTapMs < 290 && tapDist < 78) {
        this.abilityJustPressed = true;
        this.triggerHaptic([18, 28, 22]);
        this.emitGestureFeedback('ability', e.clientX, e.clientY, e.clientX, e.clientY);
        this.lastTapMs = 0;
      } else {
        this.lastTapMs = now;
        this.lastTapX = e.clientX;
        this.lastTapY = e.clientY;
      }
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.phase === 'playing') {
      e.preventDefault();
    }
  };

  private handleWindowBlur = (): void => {
    this.clearInputs();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      this.phase === 'playing' &&
      (code === 'Space' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight')
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyR' && (this.phase === 'playing' || this.phase === 'paused')) {
      if (this.mode === 'endless') {
        this.startEndlessRun();
      } else {
        this.startRun(this.levelIndex);
      }
      return;
    }

    if (this.phase === 'playing' && this.pendingEndType === null) {
      this.audio.unlock();
      // Intuitive Jump: Space, W, or ArrowUp!
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
        this.jumpJustPressed = true;
      }
      // Intuitive Tap-to-Slide / Fast-Fall: S, ArrowDown, or C!
      if (code === 'KeyS' || code === 'ArrowDown' || code === 'KeyC') {
        this.crouchJustPressed = true;
      }
      if (code === 'KeyE' || code === 'ShiftLeft' || code === 'ShiftRight') {
        this.abilityJustPressed = true;
      }
    }

    this.heldKeys.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.heldKeys.delete(code);
    if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
      this.jumpJustReleased = true;
    }
  };

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    colorHex: string,
    speed: number,
    scale = 1,
    gravity = -14
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
      p.active = true;
      p.life = 0;
      p.maxLife = 0.35 + Math.random() * 0.45;
      p.x = x + (Math.random() - 0.5) * 0.7;
      p.y = y + (Math.random() - 0.5) * 0.5;
      p.z = z + (Math.random() - 0.5) * 0.7;
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.8);
      p.vx = Math.cos(a) * spd;
      p.vy = (0.4 + Math.random() * 0.9) * speed;
      p.vz = Math.sin(a) * spd;
      p.scale = scale * (0.65 + Math.random() * 0.7);
      p.gravity = gravity;
      p.color.set(colorHex);
    }
  }

  private updateParticles(dt: number): void {
    let anyChanged = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyChanged = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _pDummy.position.set(0, -99, 0);
        _pDummy.scale.setScalar(0.0001);
        _pDummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _pDummy.matrix);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;

      const t = 1 - p.life / p.maxLife;
      _pDummy.position.set(p.x, p.y, p.z);
      _pDummy.rotation.set(p.life * 6, p.life * 4, 0);
      _pDummy.scale.setScalar(Math.max(0.001, p.scale * t));
      _pDummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _pDummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyChanged) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private scheduleNextFrame(immediate = false): void {
    if (this.disposed) return;
    if (immediate) {
      this.frameId = requestAnimationFrame(this.tick);
      return;
    }
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick(performance.now());
      });
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (this.pendingGlSync) {
      gl.deleteSync(this.pendingGlSync);
      this.pendingGlSync = null;
    }
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) ?? null;
    this.pendingGlSync = sync;
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (this.pendingGlSync) {
          gl.deleteSync(this.pendingGlSync);
          this.pendingGlSync = null;
        }
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync && this.pendingGlSync === sync) {
          gl.deleteSync(sync);
          this.pendingGlSync = null;
        }
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (nowMs: number): void => {
    if (this.disposed) return;
    const rawDt = Math.max(0.001, (nowMs - this.lastFrameMs) / 1000);
    this.lastFrameMs = nowMs;
    const dt = Math.min(rawDt, 0.05);

    this.elapsedTime += dt;

    // Hit flash and camera shake always tick in real dt even during hitstop
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      if (this.dinoRig) {
        const flashIntensity = this.hitFlashTimer > 0 ? 0.85 : 0;
        for (const mat of this.dinoRig.hitFlashMaterials) {
          mat.emissive.set(flashIntensity > 0 ? '#ffffff' : '#000000');
          mat.emissiveIntensity = flashIntensity;
        }
      }
    }
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 1.9);

    if (this.phase === 'title') {
      this.updateTitleShowcase(dt);
    } else if (this.phase === 'playing') {
      if (this.pendingEndType) {
        // Brief dramatic final beat (0.45s) before showing Victory/Game Over modal
        this.defeatBeatTimer -= dt;
        this.updateParticles(dt);
        this.updateCameraPlaying(dt);
        if (this.defeatBeatTimer <= 0) {
          this.finalizeRun(this.pendingEndType === 'victory');
        }
      } else if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        this.updateParticles(dt * 0.35);
        this.updateCameraPlaying(dt);
      } else {
        this.updateGameplay(dt);
      }
    } else {
      // Paused / Victory / Game Over: keep subtle world glow/beacons alive if not paused
      if (this.phase !== 'paused') {
        this.updateParticles(dt * 0.5);
      }
    }

    this.postFx.updateDynamic(
      this.phase === 'playing' && this.sim.furyTimer > 0,
      this.phase === 'playing' && this.sim.turboTimer > 0
    );
    this.postFx.render();
    this.scheduleNextFrame();
  };

  private updateTitleShowcase(dt: number): void {
    const t = this.elapsedTime;
    if (this.dinoRig) {
      // Hero 3/4 front-facing stance on Title Screen; smooth 360 turntable starting from 3/4 front in Customizer
      this.dinoRig.root.position.set(0, 0, 0);
      this.dinoRig.root.rotation.y = this.customizerFocus
        ? Math.PI * 0.8 + t * 0.52
        : Math.PI * 0.82 + Math.sin(t * 0.45) * 0.14;
      this.dinoRig.bodyPivot.position.y =
        (this.dinoConfig.species === 'trex' || this.dinoConfig.species === 'spinosaurus'
          ? 1.12
          : 0.94) +
        Math.sin(t * 2.4) * 0.03;
      this.dinoRig.headGroup.rotation.y = Math.sin(t * 1.15) * 0.2;
      this.dinoRig.headGroup.rotation.x = Math.sin(t * 0.85) * 0.06;
      // Negative X rotation swings the forward (-Z) lower jaw downward to open mouth naturally
      this.dinoRig.jaw.rotation.x = -Math.max(0, Math.sin(t * 1.35) * 0.22);
      this.dinoRig.tailBase.rotation.y = Math.sin(t * 2.1) * 0.16;
      this.dinoRig.tailTip.rotation.y = Math.sin(t * 2.1 - 0.8) * 0.22;
      if (this.dinoRig.leftWing && this.dinoRig.rightWing) {
        const flap = Math.sin(t * 3.0) * 0.12;
        this.dinoRig.leftWing.rotation.z = flap;
        this.dinoRig.rightWing.rotation.z = -flap;
      }
    }

    // Gentle pollen/leaf drift particles in the sunlit clearing
    if (Math.random() < dt * 7) {
      const pal = LEVELS[this.levelIndex].palette;
      this.spawnParticles(
        (Math.random() - 0.5) * 9,
        1.2 + Math.random() * 2.5,
        (Math.random() - 0.5) * 8 - 3,
        1,
        pal.accentEmissive,
        0.55,
        0.55,
        -0.4
      );
    }
    this.updateParticles(dt);

    // Frame the dinosaur heroically on the right-center so the left 38% calm negative space hosts the Title Lockup cleanly!
    const dampAlpha = 1 - Math.exp(-4.5 * dt);
    if (this.customizerFocus) {
      _camGoal.set(1.6, 1.85, 4.15);
      _lookGoal.set(-0.95, 1.05, 0);
    } else {
      _camGoal.set(
        1.55 + Math.sin(t * 0.28) * 0.55,
        2.05 + Math.sin(t * 0.42) * 0.14,
        4.65 + Math.cos(t * 0.24) * 0.35
      );
      _lookGoal.set(-1.15, 1.12, -0.6);
    }
    this.camera.position.lerp(_camGoal, dampAlpha);
    _lookCurrent.lerp(_lookGoal, dampAlpha);
    this.camera.lookAt(_lookCurrent);
    if (this.builtWorld) {
      if (this.builtWorld.skyDome) {
        this.builtWorld.skyDome.position.set(this.camera.position.x, 0, this.camera.position.z);
      }
      this.builtWorld.updateVisuals(this.elapsedTime);
      this.builtWorld.atmosphere?.update(0, 0, this.elapsedTime, dt);
    }
  }

  private showRouteBanner(label: string, duration = 1.65): void {
    this.routeBanner = label;
    this.routeBannerTimer = duration;
  }

  private showCloseCallBanner(label: string, duration = 1.25): void {
    this.closeCallBanner = label;
    this.closeCallBannerTimer = duration;
  }

  private handleFuryIgnition(): void {
    const t = getUiStrings(this.language);
    this.audio.playFuryActivate();
    this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
    this.triggerHaptic([24, 28, 36]);
    this.showRouteBanner(t.furyBanner, 2.4);
    this.spawnParticles(this.sim.x, this.sim.y + 1.1, this.sim.z, 26, '#fbbf24', 7.5, 1.15, -5);
    if (this.bossDuel && this.bossDuel.active && !this.bossDuel.defeated) {
      const strike = triggerBossAbilityStrike(this.bossDuel, this.sim, true);
      if (strike.fired) {
        this.audio.playBossOrbLaunch();
        this.showCloseCallBanner(t.bossFuryHitBanner, 1.6);
      }
    }
  }

  private updateGameplay(dt: number): void {
    const isEndless = this.mode === 'endless';
    const layout = this.currentLayout;
    const world = this.builtWorld;
    if (!isEndless && (!layout || !world)) return;
    if (isEndless && this.endlessSectors.length === 0) return;

    this.runTime += dt;
    const slowMoScale = this.sim.slowMoTimer > 0 ? SLOWMO_HAZARD_SCALE : 1;
    const hazardDt = dt * slowMoScale;
    this.hazardClock += hazardDt;

    if (isEndless) {
      // Stream sectors ahead and dispose passed sectors behind cleanly
      const secIdx = Math.max(0, Math.floor(Math.max(0, -this.sim.z) / ENDLESS_CHUNK_LENGTH));
      while (this.endlessNextChunkIndex <= secIdx + 1) {
        this.spawnEndlessSector(this.endlessNextChunkIndex);
      }
      let evictedSector = false;
      while (
        this.endlessSectors.length > 2 &&
        this.endlessSectors[0].endZ > this.sim.z + 55
      ) {
        const old = this.endlessSectors.shift()!;
        this.scene.remove(old.world.group);
        old.world.dispose();
        evictedSector = true;
      }
      if (evictedSector) {
        this.rebuildEndlessCache();
      }

      if (secIdx !== this.endlessCurrentSector) {
        this.endlessCurrentSector = secIdx;
        const curSec =
          this.endlessSectors.find((s) => s.chunkIndex === secIdx) ??
          this.endlessSectors[0];
        if (curSec) {
          this.currentLayout = curSec.layout;
          this.applyBiomeLighting(curSec.layout.level);
          if (this.endlessSkyDome) {
            updateAtmosphericSkyDome(
              this.endlessSkyDome,
              curSec.layout.level.palette.skyTop,
              curSec.layout.level.palette.skyBottom,
              curSec.layout.level.ambientProfile
            );
          }
          if (this.endlessAtmosphere) {
            this.scene.remove(this.endlessAtmosphere.group);
            this.endlessAtmosphere.dispose();
          }
          this.endlessAtmosphere = buildBiomeAtmosphere(
            curSec.layout.level,
            this.isSoftwareGl
          );
          this.scene.add(this.endlessAtmosphere.group);
          if (curSec.layout.alphaChase && !this.alphaChase?.active) {
            this.alphaChase = createAlphaChaseState(curSec.layout.alphaChase);
          }
          const secBiomeName = getLocalizedLevel(secIdx % LEVELS.length, this.language).name;
          this.showRouteBanner(
            getUiStrings(this.language).sectorBanner(secIdx + 1, secBiomeName),
            2.1
          );
          this.emitHudSnapshot();
        }
      }
      this.endlessSkyTimeUniform.value = this.elapsedTime;
      for (const sec of this.endlessSectors) {
        sec.world.updateVisuals(this.elapsedTime);
      }
      this.endlessAtmosphere?.update(this.sim.x, this.sim.z, this.elapsedTime, dt);
    } else if (world) {
      world.updateVisuals(this.elapsedTime);
      world.atmosphere?.update(this.sim.x, this.sim.z, this.elapsedTime, dt);
    }

    const activeLayout = isEndless
      ? (this.endlessSectors.find((s) => s.chunkIndex === this.endlessCurrentSector)?.layout ??
        this.endlessSectors[0].layout)
      : layout!;

    const activeElevatedPaths = isEndless
      ? this.endlessCache.elevatedPaths
      : activeLayout.elevatedPaths;
    const activeObstacles = isEndless
      ? this.endlessCache.obstacles
      : activeLayout.obstacles;
    const activeFeaturePads = isEndless
      ? this.endlessCache.featurePads
      : activeLayout.featurePads;
    const activeObstacleBindings = isEndless
      ? this.endlessCache.obstacleBindings
      : world!.obstacleBindings;
    const activePickupBindings = isEndless
      ? this.endlessCache.pickupBindings
      : world!.pickupBindings;
    const activePadBindings = isEndless
      ? this.endlessCache.padBindings
      : world!.padBindings;

    if (this.routeBannerTimer > 0) {
      this.routeBannerTimer = Math.max(0, this.routeBannerTimer - dt);
      if (this.routeBannerTimer === 0) {
        this.routeBanner = null;
      }
    }
    if (this.closeCallBannerTimer > 0) {
      this.closeCallBannerTimer = Math.max(0, this.closeCallBannerTimer - dt);
      if (this.closeCallBannerTimer === 0) {
        this.closeCallBanner = null;
      }
    }

    // Build unified input frame (Free Keyboard Steering OR Continuous 1:1 Touch Dragging)
    let moveX = this.touchMoveX;
    if (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft')) moveX -= 1;
    if (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight')) moveX += 1;
    moveX = Math.max(-1, Math.min(1, moveX));

    // Pressing keyboard steering cancels any continuous touch target immediately
    if (moveX !== 0) {
      this.continuousTargetX = null;
    }

    const input: PlayerInputFrame = {
      moveX,
      targetX: this.continuousTargetX,
      sprint: false,
      crouch:
        this.touchCrouch ||
        this.heldKeys.has('KeyS') ||
        this.heldKeys.has('ArrowDown') ||
        this.heldKeys.has('KeyC'),
      crouchJustPressed: this.crouchJustPressed,
      jumpHeld:
        this.heldKeys.has('Space') ||
        this.heldKeys.has('KeyW') ||
        this.heldKeys.has('ArrowUp'),
      jumpJustPressed: this.jumpJustPressed,
      jumpJustReleased: this.jumpJustReleased,
      abilityJustPressed: this.abilityJustPressed,
    };

    // Consume edge-triggered one-shots
    this.jumpJustPressed = false;
    this.jumpJustReleased = false;
    this.crouchJustPressed = false;
    this.abilityJustPressed = false;

    const activeAbilityLevel = this.getActiveAbilityLevel();
    const events = stepPlayerPhysics(
      this.sim,
      input,
      this.dinoConfig,
      activeLayout.level.baseSpeed,
      dt,
      activeElevatedPaths,
      activeAbilityLevel
    );

    // Squash-and-stretch + Audio + Biome-matched Surface Particles for player verbs
    if (events.jumped) {
      this.squashX = 0.84;
      this.squashY = 1.2;
      this.audio.playJump(false);
      this.spawnParticles(
        this.sim.x,
        this.sim.y + 0.15,
        this.sim.z,
        this.activeSurfaceFx.isWetSplash ? 9 : 6,
        this.activeSurfaceFx.footstepParticleHex,
        this.activeSurfaceFx.isWetSplash ? 3.8 : 3.0,
        0.85,
        -9
      );
    }
    if (events.doubleJumped) {
      this.squashX = 0.82;
      this.squashY = 1.24;
      this.audio.playJump(true);
      this.spawnParticles(this.sim.x, this.sim.y + 0.4, this.sim.z, 12, '#38bdf8', 4.2, 0.9, -4);
    }
    if (events.slid) {
      this.squashX = 1.18;
      this.squashY = 0.72;
      this.audio.playSlide();
      this.spawnParticles(
        this.sim.x,
        this.sim.y + 0.12,
        this.sim.z + 0.4,
        this.activeSurfaceFx.isWetSplash ? 11 : 8,
        this.activeSurfaceFx.footstepParticleHex,
        this.activeSurfaceFx.isWetSplash ? 4.3 : 3.5,
        0.8,
        -8
      );
    }
    if (events.landed) {
      this.squashX = 1.22;
      this.squashY = 0.78;
      this.audio.playLand();
      this.spawnParticles(
        this.sim.x,
        this.sim.y + 0.1,
        this.sim.z,
        this.activeSurfaceFx.isWetSplash ? 11 : 7,
        this.activeSurfaceFx.footstepParticleHex,
        this.activeSurfaceFx.isWetSplash ? 4.1 : 3.4,
        0.85,
        -11
      );
    }
    if (events.enteredShortcut) {
      this.showRouteBanner(getUiStrings(this.language).elevatedShortcutBanner, 1.8);
      this.spawnParticles(this.sim.x, this.sim.y + 0.4, this.sim.z, 10, '#fde047', 4.5, 0.85, -5);
    }
    if (events.abilityTriggered) {
      this.audio.playAbility(this.dinoConfig.abilityId);
      const ab = getAbilityMeta(this.dinoConfig.abilityId);
      this.spawnParticles(this.sim.x, this.sim.y + 1.0, this.sim.z, 14, ab.accentHex, 5.2, 1.0, -5);
      if (this.bossDuel && this.bossDuel.active && !this.bossDuel.defeated) {
        const strike = triggerBossAbilityStrike(this.bossDuel, this.sim, false);
        if (strike.fired) {
          this.audio.playBossOrbLaunch();
          this.showCloseCallBanner(getUiStrings(this.language).abilityCounterBossBanner, 1.35);
        }
      }
    }
    if (events.roarTriggered) {
      this.roarRingProgress = 0.01;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
      const roarRadius = 18 + (activeAbilityLevel - 1) * 3.5;
      const { smashedCount } = applySeismicRoar(this.sim, activeObstacles, roarRadius);
      if (smashedCount > 0) {
        this.audio.playSmash();
      }
    }

    // Resolve Turbo Boost Pads & Giant Elastic Bounce Mushrooms!
    const padEvents = resolveFeaturePads(this.sim, activeFeaturePads);
    if (padEvents.boosted) {
      const comboRes = registerComboEvent(this.sim, 0, 14);
      this.audio.playTurboBoost();
      this.triggerHaptic([14, 24, 14]);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.25);
      this.showRouteBanner(getUiStrings(this.language).shortcutBoostBanner, 1.6);
      this.spawnParticles(this.sim.x, this.sim.y + 0.5, this.sim.z, 18, '#38bdf8', 6.5, 0.95, -4);
      if (comboRes.furyTriggered) this.handleFuryIgnition();
      this.emitHudSnapshot();
    }
    if (padEvents.bounced) {
      const comboRes = registerComboEvent(this.sim, 0, 14);
      this.squashX = 0.78;
      this.squashY = 1.32;
      this.audio.playBounce();
      this.triggerHaptic([16, 20, 16]);
      this.showRouteBanner(getUiStrings(this.language).bouncePadBanner, 1.5);
      this.spawnParticles(this.sim.x, this.sim.y + 0.3, this.sim.z, 16, '#facc15', 5.8, 0.9, -6);
      for (const pb of activePadBindings) {
        if (pb.capMesh && padEvents.triggeredPadIds.includes(pb.data.id)) {
          pb.capMesh.scale.set(1.28, 0.42, 1.28);
        }
      }
      if (comboRes.furyTriggered) this.handleFuryIgnition();
      this.emitHudSnapshot();
    }
    for (const pb of activePadBindings) {
      if (pb.capMesh && pb.data.triggered) {
        const springAlpha = 1 - Math.exp(-9.5 * dt);
        pb.capMesh.scale.x += (1.0 - pb.capMesh.scale.x) * springAlpha;
        pb.capMesh.scale.y += (1.0 - pb.capMesh.scale.y) * springAlpha;
        pb.capMesh.scale.z += (1.0 - pb.capMesh.scale.z) * springAlpha;
      }
    }

    // Distance-synced footsteps & leg gait
    const forwardDist = Math.abs(this.sim.vz) * dt;
    this.stepAccum += forwardDist;
    if (this.sim.grounded && this.stepAccum >= 2.3) {
      this.stepAccum = 0;
      const heavy =
        this.dinoConfig.species === 'trex' ||
        this.dinoConfig.species === 'triceratops' ||
        this.dinoConfig.species === 'spinosaurus';
      this.audio.playFootstep(heavy);
      this.spawnParticles(
        this.sim.x,
        0.08,
        this.sim.z + 0.35,
        this.activeSurfaceFx.isWetSplash ? 5 : 3,
        this.activeSurfaceFx.footstepParticleHex,
        this.activeSurfaceFx.isWetSplash ? 2.6 : 1.8,
        this.activeSurfaceFx.isWetSplash ? 0.68 : 0.6,
        -8
      );
    }

    // Exponentially damp squash-and-stretch back to 1
    const sqDamp = 1 - Math.exp(-13 * dt);
    this.squashX += (1 - this.squashX) * sqDamp;
    this.squashY += (1 - this.squashY) * sqDamp;

    // Update obstacles, telegraphs & collisions (driven by hazardClock so Pause freezes & Slow-Mo slows hazards!)
    let nearWarning: string | null = null;
    for (const b of activeObstacleBindings) {
      const obs = b.data;
      if (obs.destroyed) {
        if (b.group.visible) {
          b.group.visible = false;
          this.spawnParticles(obs.x, 0.9, obs.z, 16, '#9e8f76', 6.5, 1.15, -15);
        }
        continue;
      }

      const distAhead = this.sim.z - obs.z; // positive when ahead
      // Spatial culling: skip simulation, animation & collision for far-behind or far-ahead obstacles
      if (distAhead < -18 || distAhead > 96) {
        continue;
      }

      stepHazard(obs, this.hazardClock, hazardDt);
      b.group.position.x = obs.x;
      if (
        distAhead > 1 &&
        distAhead < 24 &&
        obs.currentPhase === 'telegraph'
      ) {
        const tWarn = getUiStrings(this.language);
        if (obs.kind === 'geyser') nearWarning = tWarn.warningGeyser;
        else if (obs.kind === 'snapPlant') nearWarning = tWarn.warningSnapPlant;
        else if (obs.kind === 'emberDrop') nearWarning = tWarn.warningEmberDrop;
        else if (obs.kind === 'pterodactyl') nearWarning = tWarn.warningPterodactyl;
        if (this.runTime - this.lastTelegraphSfxTime > 0.75) {
          this.lastTelegraphSfxTime = this.runTime;
          if (obs.kind === 'pterodactyl') {
            this.audio.playPterodactylScreech();
          } else {
            this.audio.playHazardTelegraph();
          }
        }
      }

      // Animate dynamic hazard meshes
      if (b.rollingMesh) {
        b.rollingMesh.rotation.z = -obs.x * 1.15;
      }
      if (b.geyserJet && b.geyserGlow && b.warningRing) {
        const ringMat = b.warningRing.material as THREE.MeshBasicMaterial;
        if (obs.currentPhase === 'idle') {
          b.geyserJet.visible = false;
          b.geyserGlow.emissiveIntensity = 0.2;
          ringMat.opacity = 0;
        } else if (obs.currentPhase === 'telegraph') {
          b.geyserJet.visible = true;
          b.geyserJet.scale.set(0.55, 0.18 + obs.activeProgress * 0.22, 0.55);
          b.geyserGlow.emissiveIntensity = 0.5 + obs.activeProgress * 1.4;
          ringMat.opacity = 0.25 + obs.activeProgress * 0.55;
        } else {
          b.geyserJet.visible = true;
          const pulse = 0.9 + Math.sin(this.elapsedTime * 28) * 0.14;
          b.geyserJet.scale.set(pulse, 1.0, pulse);
          b.geyserGlow.emissiveIntensity = 1.9;
          ringMat.opacity = 0.72;
        }
      }
      if (b.jawTop && b.jawBottom) {
        if (obs.currentPhase === 'idle') {
          b.jawTop.rotation.x = -0.15;
          b.jawBottom.rotation.x = 0.15;
        } else if (obs.currentPhase === 'telegraph') {
          const open = 0.2 + obs.activeProgress * 0.72;
          b.jawTop.rotation.x = -open;
          b.jawBottom.rotation.x = open;
        } else {
          const snap = Math.max(0.04, 0.85 - obs.activeProgress * 1.6);
          b.jawTop.rotation.x = -snap;
          b.jawBottom.rotation.x = snap;
        }
      }
      if (b.emberRock && b.warningRing) {
        const ringMat = b.warningRing.material as THREE.MeshBasicMaterial;
        if (obs.currentPhase === 'idle') {
          b.emberRock.visible = false;
          ringMat.opacity = 0;
        } else if (obs.currentPhase === 'telegraph') {
          b.emberRock.visible = true;
          b.emberRock.position.y = 14 - obs.activeProgress * 6.5;
          ringMat.opacity = 0.25 + obs.activeProgress * 0.65;
          b.warningRing.scale.setScalar(1.45 - obs.activeProgress * 0.35);
        } else {
          b.emberRock.visible = true;
          const dropT = Math.min(1, obs.activeProgress * 3.2);
          b.emberRock.position.y = Math.max(0.75, 7.5 * (1 - dropT) + 0.75);
          ringMat.opacity = 0.85;
        }
      }
      if (b.pteroBody && b.pteroLeftWing && b.pteroRightWing && b.warningRing) {
        const ringMat = b.warningRing.material as THREE.MeshBasicMaterial;
        const flap = Math.sin(this.elapsedTime * 15 + obs.id) * 0.55;
        b.pteroLeftWing.rotation.z = flap;
        b.pteroRightWing.rotation.z = flap;
        if (obs.currentPhase === 'idle') {
          b.pteroBody.position.set(0, 8.6 + Math.sin(this.elapsedTime * 3 + obs.id) * 0.5, -5.5);
          b.pteroBody.rotation.x = 0.05;
          ringMat.opacity = 0;
        } else if (obs.currentPhase === 'telegraph') {
          const diveT = obs.activeProgress;
          b.pteroBody.position.set(0, 8.2 - diveT * 5.2, -5.0 * (1 - diveT));
          b.pteroBody.rotation.x = 0.35;
          ringMat.opacity = 0.28 + diveT * 0.58;
          b.warningRing.scale.setScalar(1.65 - diveT * 0.35);
        } else {
          // Low menacing swoop right at y = 1.68 (clearable by crouching/sliding!)
          const arc = Math.sin(obs.activeProgress * Math.PI);
          b.pteroBody.position.set(0, 2.55 - arc * 0.92, (obs.activeProgress - 0.5) * 3.2);
          b.pteroBody.rotation.x = -0.18 + obs.activeProgress * 0.36;
          ringMat.opacity = 0.82;
        }
      }

      // Collision check
      const wasFuriousBeforeObs = this.sim.furyTimer > 0;
      const outcome = resolveObstacleCollision(this.sim, obs, this.dinoConfig);
      if (outcome === 'none') {
        const closeCall = evaluateCloseCall(this.sim, obs);
        if (closeCall.triggered) {
          this.audio.playCloseCall(closeCall.multiplier);
          this.triggerHaptic(10);
          this.spawnParticles(this.sim.x, this.sim.y + 0.9, this.sim.z, 10, '#38bdf8', 4.6, 0.78, -5);
          this.showCloseCallBanner(
            getUiStrings(this.language).closeCallBanner(closeCall.pointsAwarded),
            1.25
          );
          if (closeCall.furyTriggered) this.handleFuryIgnition();
          this.emitHudSnapshot();
        }
      } else if (outcome === 'smashed') {
        b.group.visible = false;
        this.hitstopTimer = 0.045;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.42);
        this.audio.playSmash();
        this.spawnParticles(obs.x, 1.0, obs.z, 20, '#f59e0b', 7.2, 1.2, -14);
        if (!wasFuriousBeforeObs && this.sim.furyTimer > 0) {
          this.handleFuryIgnition();
        }
        this.emitHudSnapshot();
      } else if (outcome === 'shielded') {
        if (obs.destroyed) b.group.visible = false;
        this.hitstopTimer = 0.04;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
        this.audio.playHit(true);
        this.spawnParticles(this.sim.x, this.sim.y + 1.1, this.sim.z, 18, '#facc15', 6.0, 1.0, -6);
        this.emitHudSnapshot();
      } else if (outcome === 'slowed') {
        if (Math.random() < dt * 8) {
          this.spawnParticles(this.sim.x, 0.15, this.sim.z, 3, '#4a3520', 2.4, 0.75, -10);
        }
      } else if (outcome === 'hit') {
        this.hitstopTimer = 0.055;
        this.hitFlashTimer = 0.075;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.65);
        this.audio.playHit(false);
        this.triggerHaptic([28, 35, 20]);
        this.spawnParticles(this.sim.x, this.sim.y + 1.0, this.sim.z, 22, '#ef4444', 6.4, 1.0, -12);
        this.emitHudSnapshot();

        if (this.sim.hp <= 0) {
          this.pendingEndType = 'gameover';
          this.defeatBeatTimer = 0.5;
          this.audio.playGameOver();
          return;
        }
      }
    }
    this.telegraphWarning = nearWarning;

    // Pickups (Amber + Golden Eggs + Rare Power-ups) — Roar OR Magnet Power-up attracts nearby amber!
    const magnetRadius =
      this.sim.magnetTimer > 0
        ? 11.5
        : this.dinoConfig.abilityId === 'roar' && this.sim.abilityActiveTimer > 0
          ? 9.5
          : 0;
    for (const pb of activePickupBindings) {
      const p = pb.data;
      if (p.collected) continue;

      const dzToPlayer = this.sim.z - p.z;
      if (dzToPlayer < -16 || dzToPlayer > 88) continue;

      pb.group.rotation.y += dt * (p.kind === 'egg' ? 2.1 : 2.8);
      pb.group.position.y = p.y + Math.sin(this.elapsedTime * 3.4 + p.id) * 0.14;

      if (magnetRadius > 0 && p.kind === 'amber') {
        const dx = this.sim.x - p.x;
        const dz = this.sim.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d < magnetRadius && d > 0.1) {
          p.x += (dx / d) * 21 * dt;
          p.z += (dz / d) * 21 * dt;
          pb.group.position.x = p.x;
          pb.group.position.z = p.z;
        }
      }

      const dist = Math.hypot(
        this.sim.x - p.x,
        this.sim.y + 0.9 - p.y,
        this.sim.z - p.z
      );
      if (dist < (p.kind === 'amber' ? 1.55 : 1.9)) {
        p.collected = true;
        pb.group.visible = false;
        if (p.kind === 'amber') {
          this.sim.amberCount += 1;
          const comboRes = registerComboEvent(this.sim, 25, 8);
          this.audio.playAmberPickup();
          this.spawnParticles(p.x, p.y, p.z, 8, '#fbbf24', 4.2, 0.75, -6);
          if (comboRes.furyTriggered) this.handleFuryIgnition();
        } else if (p.kind === 'egg') {
          this.sim.eggsCollected += 1;
          const comboRes = registerComboEvent(this.sim, 150, 28);
          this.audio.playGoldenEgg();
          this.spawnParticles(p.x, p.y, p.z, 22, '#fef08a', 6.5, 1.05, -5);
          if (comboRes.furyTriggered) this.handleFuryIgnition();
        } else {
          const fx = applyPowerupPickup(this.sim, p.kind);
          this.audio.playPowerup();
          this.triggerHaptic([14, 18, 22]);
          this.showRouteBanner(translatePowerupLabel(fx.label, this.language), 1.9);
          this.spawnParticles(p.x, p.y, p.z, 20, fx.colorHex, 6.2, 0.95, -4);
          if (fx.furyTriggered) this.handleFuryIgnition();
        }
        this.emitHudSnapshot();
      }
    }

    // Golden ember trail during active Jurassic Fury
    if (this.sim.furyTimer > 0 && Math.random() < dt * 26) {
      this.spawnParticles(
        this.sim.x + (Math.random() - 0.5) * 0.9,
        this.sim.y + 0.6 + Math.random() * 0.9,
        this.sim.z + 0.6,
        1,
        Math.random() < 0.5 ? '#fbbf24' : '#f97316',
        2.2,
        0.72,
        -2
      );
    }

    // Step Alpha T-Rex Boss Chase!
    const wasFuriousBeforeAlpha = this.sim.furyTimer > 0;
    const alphaEvent = stepAlphaChase(this.alphaChase, this.sim, this.dinoConfig, dt);
    if (alphaEvent === 'started') {
      if (this.alphaChase) {
        const initFraming = computeAlphaChaseFraming(
          this.sim.x,
          this.alphaChase.gapMeters,
          this.alphaFlankSide
        );
        this.alphaFlankSide = initFraming.flankSide;
        this.alphaX = initFraming.targetAlphaX;
      }
      this.audio.playAlphaRoar();
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
      this.triggerHaptic([30, 35, 45]);
      this.showRouteBanner(getUiStrings(this.language).alphaAlertBanner, 2.6);
      this.emitHudSnapshot();
    } else if (alphaEvent === 'deflected') {
      this.audio.playHit(true);
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.4);
      this.showRouteBanner(getUiStrings(this.language).alphaDeflectBanner, 1.6);
      this.spawnParticles(this.sim.x, this.sim.y + 1.1, this.sim.z + 1.0, 20, '#facc15', 6.5, 1.0, -6);
      this.emitHudSnapshot();
    } else if (alphaEvent === 'bitten') {
      this.hitstopTimer = 0.06;
      this.hitFlashTimer = 0.085;
      this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.75);
      this.audio.playAlphaRoar();
      this.audio.playHit(false);
      this.triggerHaptic([35, 35, 45]);
      this.spawnParticles(this.sim.x, this.sim.y + 1.1, this.sim.z + 0.5, 24, '#ef4444', 6.8, 1.05, -12);
      this.emitHudSnapshot();
      if (this.sim.hp <= 0) {
        this.pendingEndType = 'gameover';
        this.defeatBeatTimer = 0.5;
        this.audio.playGameOver();
        return;
      }
    } else if (alphaEvent === 'escaped') {
      this.audio.playGoldenEgg();
      this.showRouteBanner(getUiStrings(this.language).alphaEscapedBanner, 2.4);
      this.spawnParticles(this.sim.x, this.sim.y + 1.3, this.sim.z, 26, '#fde047', 7.2, 1.05, -5);
      if (!wasFuriousBeforeAlpha && this.sim.furyTimer > 0) {
        this.handleFuryIgnition();
      }
      this.emitHudSnapshot();
    }

    if (this.alphaRig) {
      if (this.alphaChase && this.alphaChase.active) {
        this.alphaRig.root.visible = true;
        const framing = computeAlphaChaseFraming(
          this.sim.x,
          this.alphaChase.gapMeters,
          this.alphaFlankSide
        );
        this.alphaFlankSide = framing.flankSide;
        this.alphaX += (framing.targetAlphaX - this.alphaX) * (1 - Math.exp(-5.5 * dt));
        const alphaZ = this.sim.z + framing.visualGapZ;
        this.alphaRig.root.position.set(this.alphaX, 0, alphaZ);
        this.alphaRig.root.scale.setScalar(framing.alphaScale);
        this.alphaRig.root.rotation.y +=
          (framing.alphaYaw - this.alphaRig.root.rotation.y) * (1 - Math.exp(-6.5 * dt));

        const stride = this.sim.distanceTraveled * 0.95;
        this.alphaRig.leftLeg.rotation.x = Math.sin(stride) * 0.58;
        this.alphaRig.rightLeg.rotation.x = -Math.sin(stride) * 0.58;
        this.alphaRig.bodyPivot.position.y = 2.05 + Math.abs(Math.sin(stride)) * 0.16;
        this.alphaRig.tail.rotation.y =
          framing.flankSide * 0.34 + Math.sin(stride * 0.5) * 0.22;
        const threat = Math.max(0, Math.min(1, 1 - (this.alphaChase.gapMeters - 2.3) / 10));
        this.alphaRig.jaw.rotation.x = -(
          0.18 +
          threat * 0.36 +
          Math.max(0, Math.sin(this.elapsedTime * 7)) * 0.16
        );

        // Thundering footstep camera tremor proportional to proximity
        this.alphaStompAccum += forwardDist;
        if (this.alphaStompAccum >= 4.4) {
          this.alphaStompAccum = 0;
          this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.06 + threat * 0.1);
          this.audio.playFootstep(true);
          this.spawnParticles(this.alphaX, 0.12, alphaZ, 5, '#786246', 2.8, 0.9, -10);
        }
      } else {
        this.alphaRig.root.visible = false;
      }
    }

    // Step Active Frontal Boss Duel (Campaign Boss Zones 5, 10, 15)!
    if (!isEndless && this.bossDuel && layout) {
      // Seamless Boss Arena runway loop if duel runs long so player never runs off world geometry
      const arenaWrapLimitZ = -(layout.level.length + 340);
      if (this.bossDuel.active && !this.bossDuel.defeated && this.sim.z < arenaWrapLimitZ) {
        const shiftZ = 240;
        this.sim.z += shiftZ;
        this.bossDuel.bossZ += shiftZ;
        this.camera.position.z += shiftZ;
        _lookCurrent.z += shiftZ;
        this.dinoShadow.position.z += shiftZ;
        for (const p of this.particles) {
          if (p.active) p.z += shiftZ;
        }
        for (const atk of this.bossDuel.attacks) atk.z += shiftZ;
        for (const orb of this.bossDuel.orbs) orb.z += shiftZ;
        for (const sh of this.bossDuel.shots) {
          sh.z += shiftZ;
          sh.targetZ += shiftZ;
        }
        world?.atmosphere?.update(this.sim.x, this.sim.z, this.elapsedTime, 0);
      }

      const wasFuriousBeforeBoss = this.sim.furyTimer > 0;
      const bossEvents = stepBossDuel(this.bossDuel, this.sim, this.dinoConfig, hazardDt);
      const tBoss = getUiStrings(this.language);
      const locBossName = getLocalizedBoss(this.bossDuel.config.bossId, this.language).name;
      if (bossEvents.started) {
        this.audio.playBossIntro();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.55);
        this.triggerHaptic([32, 40, 50]);
        this.showRouteBanner(tBoss.bossIntroBanner(locBossName), 2.6);
        this.emitHudSnapshot();
      }
      if (bossEvents.telegraphStarted) {
        this.audio.playHazardTelegraph();
        this.emitHudSnapshot();
      }
      if (bossEvents.orbCollected) {
        this.audio.playBossOrbLaunch();
        this.triggerHaptic(14);
        this.spawnParticles(this.sim.x, this.sim.y + 1.2, this.sim.z - 0.8, 16, '#fde047', 6.2, 0.9, -4);
        this.showCloseCallBanner(tBoss.amberOrbLaunchedBanner, 1.2);
        this.emitHudSnapshot();
      }
      if (bossEvents.dodgedWave) {
        this.audio.playCloseCall(2);
        this.showCloseCallBanner(tBoss.bossWaveDodgedBanner, 1.2);
        this.emitHudSnapshot();
      }
      if (bossEvents.bossHit) {
        this.audio.playBossHit();
        this.hitstopTimer = 0.045;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.45);
        this.triggerHaptic([18, 22, 24]);
        this.spawnParticles(
          this.bossDuel.bossX,
          2.6,
          this.bossDuel.bossZ + 1.2,
          24,
          this.bossDuel.config.accentHex,
          7.8,
          1.2,
          -10
        );
        this.emitHudSnapshot();
      }
      if (bossEvents.phaseChanged) {
        this.audio.playBossPhaseShift();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.6);
        this.showRouteBanner(
          tBoss.bossPhaseBanner(locBossName, this.bossDuel.phase),
          2.2
        );
        this.emitHudSnapshot();
      }
      if (bossEvents.playerDeflected) {
        this.audio.playHit(true);
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.35);
        this.spawnParticles(this.sim.x, this.sim.y + 1.1, this.sim.z, 18, '#facc15', 6.2, 1.0, -6);
        this.emitHudSnapshot();
      }
      if (bossEvents.playerHit) {
        this.hitstopTimer = 0.055;
        this.hitFlashTimer = 0.08;
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.68);
        this.audio.playHit(false);
        this.triggerHaptic([30, 35, 25]);
        this.spawnParticles(this.sim.x, this.sim.y + 1.0, this.sim.z, 22, '#ef4444', 6.6, 1.0, -12);
        this.emitHudSnapshot();
        if (this.sim.hp <= 0) {
          this.pendingEndType = 'gameover';
          this.defeatBeatTimer = 0.5;
          this.audio.playGameOver();
          return;
        }
      }
      if (bossEvents.defeated) {
        this.audio.playBossDefeat();
        this.cameraTrauma = Math.min(1, this.cameraTrauma + 0.8);
        this.triggerHaptic([30, 30, 50, 30, 60]);
        this.showRouteBanner(tBoss.bossDefeatedBanner(locBossName), 2.6);
        this.spawnParticles(
          this.bossDuel.bossX,
          3.0,
          this.bossDuel.bossZ,
          36,
          '#facc15',
          9.2,
          1.35,
          -8
        );
        this.emitHudSnapshot();
      }

      if (!wasFuriousBeforeBoss && this.sim.furyTimer > 0 && !this.bossDuel.defeated) {
        this.handleFuryIgnition();
      }

      this.bossRig?.update(this.bossDuel, this.elapsedTime, dt);
      this.bossVisuals?.sync(this.bossDuel, this.elapsedTime);

      if (this.bossDuel.defeated && this.bossDuel.defeatTimer <= 0) {
        this.pendingEndType = 'victory';
        this.defeatBeatTimer = 0.45;
        this.audio.playVictory();
        this.spawnParticles(this.sim.x, this.sim.y + 1.5, this.sim.z, 28, '#facc15', 8.0, 1.15, -7);
        return;
      }
    }

    // Rotate goal beacons & check Goal Sanctuary crossing (Campaign non-Boss levels!)
    if (!isEndless && world && layout) {
      for (const beacon of world.goalBeacons) {
        beacon.rotation.y += dt * 1.8;
      }
      if (!this.bossDuel && -this.sim.z >= layout.level.length) {
        this.pendingEndType = 'victory';
        this.defeatBeatTimer = 0.45;
        this.audio.playVictory();
        this.spawnParticles(this.sim.x, this.sim.y + 1.5, this.sim.z, 28, '#facc15', 8.0, 1.15, -7);
        return;
      }
    }

    this.updateDinoAnimation(dt);
    this.updateParticles(dt);
    this.updateCameraPlaying(dt);

    // Move directional shadow frustum smoothly with player
    this.sunLight.position.set(this.sim.x + 16, 28, this.sim.z + 18);
    this.sunLight.target.position.set(this.sim.x, 0, this.sim.z - 8);
    this.sunLight.target.updateMatrixWorld();

    // Throttled HUD update (<= 10Hz)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.1) {
      this.hudEmitAccum = 0;
      this.emitHudSnapshot();
    }
  }

  private updateDinoAnimation(dt: number): void {
    const rig = this.dinoRig;
    if (!rig) return;

    rig.root.position.set(this.sim.x, this.sim.y, this.sim.z);

    // Crouch / slide compression + jump squash-and-stretch
    const crouchScaleY = this.sim.crouching ? 0.56 : 1.0;
    const crouchScaleXZ = this.sim.crouching ? 1.16 : 1.0;
    rig.root.scale.set(
      this.squashX * crouchScaleXZ,
      this.squashY * crouchScaleY,
      this.squashX * crouchScaleXZ
    );

    // Smooth organic banking into gradual turns
    const targetRoll = -this.sim.vx * 0.020;
    const targetYaw = -this.sim.vx * 0.024;
    const bankAlpha = 1 - Math.exp(-9.5 * dt);
    rig.root.rotation.z += (targetRoll - rig.root.rotation.z) * bankAlpha;
    rig.root.rotation.y += (targetYaw - rig.root.rotation.y) * bankAlpha;

    // Distance-synced running stride (no skating!)
    const phase = this.sim.distanceTraveled * 1.45;
    const strideAmp = this.sim.grounded ? 0.62 : 0.22;
    rig.leftLeg.rotation.x = Math.sin(phase) * strideAmp;
    rig.rightLeg.rotation.x = -Math.sin(phase) * strideAmp;
    if (rig.frontLeftLeg && rig.frontRightLeg) {
      rig.frontLeftLeg.rotation.x = -Math.sin(phase) * strideAmp * 0.85;
      rig.frontRightLeg.rotation.x = Math.sin(phase) * strideAmp * 0.85;
    }

    // Body bounce, tail counterbalance, jaw roar
    const baseBodyY =
      this.dinoConfig.species === 'trex' || this.dinoConfig.species === 'spinosaurus'
        ? 1.12
        : 0.94;
    rig.bodyPivot.position.y =
      baseBodyY + (this.sim.grounded ? Math.abs(Math.sin(phase)) * 0.11 : 0.05);
    rig.tailBase.rotation.y = Math.sin(phase * 0.5) * 0.22;
    rig.tailTip.rotation.y = Math.sin(phase * 0.5 - 0.7) * 0.28;

    const abilityActive = this.sim.abilityActiveTimer > 0;
    // Negative X rotation opens the lower jaw downward during roar/charge!
    rig.jaw.rotation.x =
      abilityActive && (this.dinoConfig.abilityId === 'roar' || this.dinoConfig.abilityId === 'charge')
        ? -0.44
        : -0.05;

    // Wing flap on Double Jump
    if (rig.leftWing && rig.rightWing) {
      const wingAng = !this.sim.grounded
        ? Math.sin(this.elapsedTime * 16) * 0.55 + 0.2
        : Math.sin(phase) * 0.12;
      rig.leftWing.rotation.z = wingAng;
      rig.rightWing.rotation.z = -wingAng;
    }

    // Shield dome & Charge aura visibility (Amber Shield OR Rare Crystal Shield!)
    rig.shieldDome.visible =
      this.sim.crystalShieldHits > 0 ||
      (this.dinoConfig.abilityId === 'shield' && abilityActive && this.sim.shieldCharges > 0);
    if (rig.shieldDome.visible) {
      rig.shieldDome.rotation.y += dt * 2.2;
    }

    const isFurious = this.sim.furyTimer > 0;
    rig.chargeAura.visible =
      (this.dinoConfig.abilityId === 'charge' && abilityActive) || isFurious;
    if (rig.chargeAura.visible) {
      rig.chargeAura.rotation.z += dt * (isFurious ? 13 : 9);
    }
    if (this.hitFlashTimer <= 0) {
      for (const mat of rig.hitFlashMaterials) {
        if (isFurious) {
          mat.emissive.set('#f59e0b');
          mat.emissiveIntensity = 0.24 + Math.sin(this.elapsedTime * 14) * 0.1;
        } else if (mat.emissiveIntensity > 0) {
          mat.emissive.set('#000000');
          mat.emissiveIntensity = 0;
        }
      }
    }

    // Expanding Seismic Roar shockwave ring
    if (this.roarRingProgress > 0) {
      this.roarRingProgress += dt * 2.2;
      if (this.roarRingProgress >= 1) {
        this.roarRingProgress = 0;
        rig.roarRing.visible = false;
      } else {
        rig.roarRing.visible = true;
        const s = 1 + this.roarRingProgress * 11;
        rig.roarRing.scale.setScalar(s);
        (rig.roarRing.material as THREE.MeshBasicMaterial).opacity =
          (1 - this.roarRingProgress) * 0.85;
      }
    }

    // Invulnerability blink feedback after taking damage
    rig.root.visible =
      this.sim.invulnTimer <= 0 || Math.floor(this.sim.invulnTimer * 16) % 2 === 0;

    // Contact shadow follows player XZ and sits cleanly on elevated bridge or ground!
    const shadowPaths =
      this.mode === 'endless'
        ? this.endlessCache.elevatedPaths
        : (this.currentLayout?.elevatedPaths ?? []);
    const { supportY } = getSupportHeightAt(this.sim.x, this.sim.z, this.sim.y, shadowPaths);
    this.dinoShadow.position.set(this.sim.x, supportY + 0.024, this.sim.z);
    const heightAboveSurface = Math.max(0, this.sim.y - supportY);
    const shScale = Math.max(0.45, 1.15 - heightAboveSurface * 0.14);
    this.dinoShadow.scale.setScalar(shScale);
  }

  private updateCameraPlaying(dt: number): void {
    const isCharging =
      this.dinoConfig.abilityId === 'charge' && this.sim.abilityActiveTimer > 0;
    const isTurbo = this.sim.turboTimer > 0;
    const isFurious = this.sim.furyTimer > 0;

    const isAlphaActive = Boolean(this.alphaChase?.active);
    const chaseTarget = isAlphaActive ? 1 : 0;
    this.alphaCamBlend += (chaseTarget - this.alphaCamBlend) * (1 - Math.exp(-4.8 * dt));
    const chaseFraming = computeAlphaChaseFraming(
      this.sim.x,
      this.alphaChase?.gapMeters ?? 9.2,
      this.alphaFlankSide
    );

    const isBossActive = Boolean(this.bossDuel?.active);
    this.bossCamBlend += ((isBossActive ? 1 : 0) - this.bossCamBlend) * (1 - Math.exp(-4.2 * dt));

    // Portrait-aware FOV & lateral tracking so outer lanes stay cleanly framed on mobile phones
    const portraitBlend = Math.max(0, Math.min(1, (1.0 - this.camera.aspect) / 0.55));
    const baseFov =
      56 +
      portraitBlend * 11 +
      this.alphaCamBlend * chaseFraming.cameraFovBoost +
      this.bossCamBlend * 4.5;
    const targetFov = isCharging || isTurbo || isFurious ? baseFov + 8 : baseFov;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
    }

    const camFollowX = (0.62 + portraitBlend * 0.30) * (1 - this.bossCamBlend * 0.35);
    const lookFollowX = (0.72 + portraitBlend * 0.22) * (1 - this.bossCamBlend * 0.45);
    const extraBackZ =
      portraitBlend * 1.45 +
      this.alphaCamBlend * chaseFraming.cameraBackZ +
      this.bossCamBlend * 1.35;
    const chaseLiftY =
      this.alphaCamBlend * chaseFraming.cameraLiftY +
      this.bossCamBlend * 1.25;

    // Subtle counter-offset on X during Alpha chase keeps both player and flanking boss framed clearly
    const camChaseSideOffset = -this.alphaFlankSide * 0.45 * this.alphaCamBlend;

    _camGoal.set(
      this.sim.x * camFollowX + camChaseSideOffset,
      4.65 + portraitBlend * 0.4 + chaseLiftY + this.sim.y * 0.55,
      this.sim.z + 8.1 + extraBackZ
    );
    _lookGoal.set(
      this.sim.x * lookFollowX,
      1.45 - this.alphaCamBlend * 0.15 + this.bossCamBlend * 0.4 + this.sim.y * 0.45,
      this.sim.z - (10.5 + this.alphaCamBlend * 2.0 + this.bossCamBlend * 3.8)
    );

    const k = 1 - Math.exp(-9.5 * dt);
    this.camera.position.lerp(_camGoal, k);
    _lookCurrent.lerp(_lookGoal, k);

    // Decaying trauma^2 camera shake
    if (this.cameraTrauma > 0.001) {
      const shake = this.cameraTrauma * this.cameraTrauma * 0.42;
      this.camera.position.x += (Math.random() * 2 - 1) * shake;
      this.camera.position.y += (Math.random() * 2 - 1) * shake * 0.7;
    }

    this.camera.lookAt(_lookCurrent);
    if (this.builtWorld?.skyDome) {
      this.builtWorld.skyDome.position.set(this.camera.position.x, 0, this.camera.position.z);
    }
    if (this.endlessSkyDome) {
      this.endlessSkyDome.position.set(this.camera.position.x, 0, this.camera.position.z);
    }
  }

  private finalizeRun(victory: boolean): void {
    const layout = this.currentLayout;
    if (!layout) return;
    const isEndless = this.mode === 'endless';

    const distanceScoreBonus = isEndless ? Math.round(this.sim.distanceTraveled * 2) : 0;
    const finalScore =
      finalizeRunScore(
        this.sim.score,
        this.sim.amberCount,
        this.sim.eggsCollected,
        this.sim.damageTaken,
        isEndless ? false : victory
      ) + distanceScoreBonus;
    this.sim.score = finalScore;
    this.pendingEndType = null;

    const nextPhase: GamePhase = !isEndless && victory ? 'victory' : 'gameover';
    this.phase = nextPhase;
    document.body.dataset.state = 'gameover';
    this.clearInputs();
    this.callbacks.onPhaseChange(nextPhase);
    this.emitHudSnapshot();

    const tEnd = getUiStrings(this.language);
    this.callbacks.onRunEnd({
      victory: isEndless ? false : victory,
      mode: this.mode,
      levelIndex: this.levelIndex,
      levelNumber: isEndless ? this.endlessCurrentSector + 1 : layout.level.number,
      levelName: isEndless
        ? tEnd.endlessSectorHeader(this.endlessCurrentSector + 1)
        : getLocalizedLevel(this.levelIndex, this.language).name,
      score: finalScore,
      bestScore: finalScore, // App merges against saved bestScore
      amberCount: this.sim.amberCount,
      eggsCollected: this.sim.eggsCollected,
      totalEggs: 3,
      distanceReached: isEndless
        ? Math.round(this.sim.distanceTraveled)
        : Math.min(layout.level.length, Math.round(this.sim.distanceTraveled)),
      levelLength: layout.level.length,
      elapsedTime: this.runTime,
      damageTaken: this.sim.damageTaken,
      maxCombo: this.sim.maxCombo,
      closeCalls: this.sim.closeCalls,
      furyActivations: this.sim.furyActivations,
      unlockedNext: false,
      bossDefeatedId:
        !isEndless && victory && this.bossDuel?.defeated
          ? this.bossDuel.config.bossId
          : undefined,
      bossName:
        !isEndless && victory && this.bossDuel?.defeated
          ? getLocalizedBoss(this.bossDuel.config.bossId, this.language).name
          : undefined,
    });
  }

  private emitHudSnapshot(): void {
    const isEndless = this.mode === 'endless';
    const level = isEndless
      ? LEVELS[this.endlessCurrentSector % LEVELS.length]
      : LEVELS[this.levelIndex];
    const ab = getEffectiveAbilityMeta(
      this.dinoConfig.abilityId,
      this.getActiveAbilityLevel()
    );
    const cdRatio =
      ab.cooldown > 0
        ? Math.max(0, Math.min(1, 1 - this.sim.abilityCooldown / ab.cooldown))
        : 1;

    const alphaActive = Boolean(this.alphaChase?.active);
    const alphaThreat =
      this.alphaChase && this.alphaChase.active
        ? Math.max(0, Math.min(1, 1 - (this.alphaChase.gapMeters - 2.3) / 10.5))
        : 0;
    const alphaProgress =
      this.alphaChase && this.alphaChase.active
        ? Math.max(
            0,
            Math.min(
              1,
              (this.alphaChase.startZ - this.sim.z) /
                Math.max(1, this.alphaChase.startZ - this.alphaChase.endZ)
            )
          )
        : 0;

    const tHud = getUiStrings(this.language);
    const localizedLvlName = getLocalizedLevel(level.index, this.language).name;
    const localizedBoss = this.bossDuel
      ? getLocalizedBoss(this.bossDuel.config.bossId, this.language)
      : null;

    document.body.dataset.playerX = this.sim.x.toFixed(2);
    this.callbacks.onHudUpdate({
      phase: this.phase,
      levelIndex: this.levelIndex,
      levelNumber: isEndless ? this.endlessCurrentSector + 1 : level.number,
      levelName: isEndless
        ? tHud.sectorBanner(this.endlessCurrentSector + 1, localizedLvlName)
        : localizedLvlName,
      hp: this.sim.hp,
      maxHp: MAX_HP,
      score: Math.round(
        this.sim.score + (isEndless ? this.sim.distanceTraveled * 2 : 0)
      ),
      amberCount: this.sim.amberCount,
      eggsCollected: this.sim.eggsCollected,
      totalEggs: 3,
      distance: isEndless
        ? Math.round(this.sim.distanceTraveled)
        : Math.min(level.length, Math.round(this.sim.distanceTraveled)),
      levelLength: isEndless ? ENDLESS_CHUNK_LENGTH : level.length,
      abilityId: this.dinoConfig.abilityId,
      abilityCooldownRatio: cdRatio,
      abilityCooldownRemaining: this.sim.abilityCooldown,
      abilityActive: this.sim.abilityActiveTimer > 0,
      speedBoosted:
        this.sim.turboTimer > 0 ||
        this.sim.furyTimer > 0 ||
        (this.dinoConfig.abilityId === 'charge' && this.sim.abilityActiveTimer > 0),
      sliding: this.sim.crouching,
      onShortcut: this.sim.onElevatedPath,
      muted: this.audio.isMuted(),
      elapsedTime: this.runTime,
      telegraphWarning: this.telegraphWarning,
      routeBanner: this.routeBanner,
      closeCallBanner: this.closeCallBanner,
      comboCount: this.sim.comboCount,
      comboMultiplier: getComboMultiplier(this.sim.comboCount),
      comboTimerRatio: Math.max(0, Math.min(1, this.sim.comboTimer / COMBO_DECAY_DURATION)),
      furyGauge: Math.round(this.sim.furyGauge),
      furyActive: this.sim.furyTimer > 0,
      furyTimeRemaining: this.sim.furyTimer,
      alphaChaseActive: alphaActive,
      alphaThreatRatio: alphaThreat,
      alphaProgressRatio: alphaProgress,
      bossActive: Boolean(this.bossDuel?.active),
      bossName: localizedBoss?.name ?? '',
      bossTitle: localizedBoss?.title ?? '',
      bossHp: this.bossDuel?.hp ?? 0,
      bossMaxHp: this.bossDuel?.maxHp ?? 0,
      bossPhase: this.bossDuel?.phase ?? 1,
      bossTotalPhases: this.bossDuel?.config.phases ?? 1,
      bossTelegraph: translateBossTelegraph(
        this.bossDuel?.activeTelegraphLabel ?? null,
        this.language
      ),
      bossDefeated: Boolean(this.bossDuel?.defeated),
      bossAccentHex: this.bossDuel?.config.accentHex ?? '#f59e0b',
      mode: this.mode,
      endlessSector: this.endlessCurrentSector + 1,
      magnetTimer: this.sim.magnetTimer,
      crystalShieldHits: this.sim.crystalShieldHits,
      slowMoTimer: this.sim.slowMoTimer,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    if (this.pendingGlSync) {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      gl.deleteSync(this.pendingGlSync);
      this.pendingGlSync = null;
    }

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    this.resizeObserver.disconnect();

    this.audio.dispose();
    this.dinoRig?.dispose();
    this.alphaRig?.dispose();
    this.clearBossVisuals();
    this.builtWorld?.dispose();
    this.clearEndlessWorld();
    this.particleMesh.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.dinoShadow.geometry.dispose();
    const sm = this.dinoShadow.material as THREE.MeshBasicMaterial;
    sm.map?.dispose();
    sm.dispose();
    this.scene.environment?.dispose();
    this.postFx.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

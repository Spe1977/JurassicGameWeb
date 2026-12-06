export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';

export type DinoSpecies =
  | 'raptor'
  | 'triceratops'
  | 'stegosaurus'
  | 'trex'
  | 'spinosaurus';

export type DinoColorId =
  | 'emerald'
  | 'amber'
  | 'cobalt'
  | 'crimson'
  | 'obsidian'
  | 'jade'
  | 'gold'
  | 'aurora'
  | 'bronzeArmor'
  | 'magmaCore'
  | 'starlight';

export type DinoPatternId = 'stripes' | 'spots' | 'crest';

export type DinoAbilityId = 'doubleJump' | 'charge' | 'roar' | 'shield';

export interface DinoConfig {
  species: DinoSpecies;
  colorId: DinoColorId;
  patternId: DinoPatternId;
  abilityId: DinoAbilityId;
}

export interface DinoSpeciesMeta {
  id: DinoSpecies;
  name: string;
  tagline: string;
  speedBonus: number;
  jumpBonus: number;
  accentDesc: string;
}

export interface DinoColorMeta {
  id: DinoColorId;
  name: string;
  primary: string;
  secondary: string;
  belly: string;
  accent: string;
}

export interface DinoPatternMeta {
  id: DinoPatternId;
  name: string;
  desc: string;
}

export interface DinoAbilityMeta {
  id: DinoAbilityId;
  name: string;
  shortRole: string;
  description: string;
  cooldown: number;
  duration: number;
  accentHex: string;
}

export type ObstacleKind =
  | 'log'
  | 'boulder'
  | 'rollingBoulder'
  | 'vineArch'
  | 'geyser'
  | 'mudPool'
  | 'snapPlant'
  | 'crystalBarrier'
  | 'emberDrop'
  | 'pterodactyl';

export type HazardPhase = 'idle' | 'telegraph' | 'active';

export interface ObstacleInstance {
  id: number;
  kind: ObstacleKind;
  x: number;
  z: number; // Negative Z is forward along the jungle trail
  width: number;
  height: number;
  depth: number;
  smashable: boolean;
  destroyed: boolean;
  /** Used by dynamic hazards (rolling boulders, geysers, snapping plants, embers) */
  phaseOffset: number;
  cycleDuration: number;
  baseX: number;
  baseZ: number;
  moveRange: number;
  moveSpeed: number;
  currentPhase: HazardPhase;
  activeProgress: number; // 0..1 for animation (geyser jet, jaw snap, ember drop height)
  triggeredHit: boolean;
  /** Tracks whether a near-miss Close-Call bonus was already awarded for this obstacle */
  closeCallAwarded?: boolean;
  /** Optional calm timer when stunned by Seismic Roar */
  calmedTimer: number;
}

export type PowerupKind =
  | 'powerupMagnet'
  | 'powerupShield'
  | 'powerupSlowMo'
  | 'powerupHeart';

export type PickupKind = 'amber' | 'egg' | PowerupKind;

export type GameMode = 'campaign' | 'endless';

export interface PickupInstance {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface ElevatedPathInstance {
  id: number;
  x: number;
  width: number;
  zStart: number; // Closer to 0 (entry ramp start, negative Z)
  zEnd: number;   // Further forward (more negative Z)
  rampLength: number;
  height: number; // Deck elevation (e.g. 2.2m)
  style: 'woodBridge' | 'stoneRidge' | 'crystalWalk';
}

export interface FeaturePadInstance {
  id: number;
  kind: 'boostPad' | 'bouncePad';
  x: number;
  y: number;
  z: number;
  radius: number;
  triggered: boolean;
}

export type AmbientProfile =
  | 'sunlitJungle'
  | 'deepForest'
  | 'waterfallGorge'
  | 'swampGeysers'
  | 'sunsetCanyon'
  | 'glowingForest'
  | 'canopyBridge'
  | 'crystalCavern'
  | 'volcanicAsh'
  | 'calderaSummit'
  | 'glacierTundra'
  | 'stormCoast'
  | 'ancientRuins'
  | 'fossilAbyss'
  | 'meteorCrater';

export type WeatherKind =
  | 'sunPollen'
  | 'rain'
  | 'spores'
  | 'sandDust'
  | 'ashEmbers'
  | 'snow';

export interface BiomeAtmosphereConfig {
  weather: WeatherKind;
  particleColor: string;
  particleCount: number;
  fallSpeed: number; // Positive downward, negative rising
  windX: number;
  particleScale: [number, number, number];
  brachiosaurCount: number;
  skyFlockCount: number;
  fireflyColor: string;
}

export interface BiomePalette {
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  groundColor: string;
  pathColor: string;
  cliffColor: string;
  foliagePrimary: string;
  foliageSecondary: string;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  accentEmissive: string;
  waterColor: string;
}

export type BossId = 'ankyloCanyon' | 'carnoMagma' | 'spinoMeteor';

export type BossAttackKind =
  | 'shockwave'
  | 'laneRocks'
  | 'flameLanes'
  | 'hornCharge'
  | 'sailSweep'
  | 'meteorBarrage';

export interface BossEncounterConfig {
  bossId: BossId;
  name: string;
  title: string;
  maxHp: number;
  phases: number;
  startZ: number;
  rewardAmber: number;
  rewardColorId: DinoColorId;
  rewardSpeciesId?: DinoSpecies;
  badgeLabel: string;
  accentHex: string;
}

export interface BossAttackInstance {
  id: number;
  kind: BossAttackKind;
  /** Lane centers blocked (e.g. [-6, 0, 6]) or empty for full-width jump/slide waves */
  lanes: number[];
  /** World Z position of the attack front or impact zone */
  z: number;
  /** Remaining windup time in seconds before becoming active */
  telegraphTimer: number;
  telegraphDuration: number;
  active: boolean;
  resolved: boolean;
  hitPlayer: boolean;
  requiresJump?: boolean;
  requiresSlide?: boolean;
}

export interface BossEnergyOrb {
  id: number;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface BossCounterShot {
  id: number;
  x: number;
  y: number;
  z: number;
  targetZ: number;
  progress: number;
  damage: number;
  colorHex: string;
}

export interface BossDuelState {
  config: BossEncounterConfig;
  active: boolean;
  defeated: boolean;
  defeatTimer: number;
  hp: number;
  maxHp: number;
  phase: number;
  bossX: number;
  targetBossX: number;
  bossZ: number;
  stage: 'idle' | 'intro' | 'telegraph' | 'attack' | 'recover' | 'defeated';
  stageTimer: number;
  attackIndex: number;
  nextEntityId: number;
  attacks: BossAttackInstance[];
  orbs: BossEnergyOrb[];
  shots: BossCounterShot[];
  abilityStrikeCooldown: number;
  hitFlashTimer: number;
  totalHitsLanded: number;
  activeTelegraphLabel: string | null;
}

export interface LevelDefinition {
  index: number; // 0..14
  number: number; // 1..15
  name: string;
  subtitle: string;
  difficultyLabel: string;
  length: number; // meters along -Z
  baseSpeed: number; // m/s
  obstacleSpacing: number;
  allowedObstacles: ObstacleKind[];
  ambientProfile: AmbientProfile;
  palette: BiomePalette;
  landmarkStyle:
    | 'totem'
    | 'waterfall'
    | 'arch'
    | 'crystals'
    | 'volcano'
    | 'glacier'
    | 'ruins'
    | 'fossils'
    | 'meteor';
  bossId?: BossId;
}

export interface AlphaChaseSegment {
  startZ: number;
  endZ: number;
}

export interface LevelLayout {
  level: LevelDefinition;
  obstacles: ObstacleInstance[];
  pickups: PickupInstance[];
  elevatedPaths: ElevatedPathInstance[];
  featurePads: FeaturePadInstance[];
  alphaChase: AlphaChaseSegment | null;
  bossEncounter: BossEncounterConfig | null;
}

export interface HudSnapshot {
  phase: GamePhase;
  levelIndex: number;
  levelNumber: number;
  levelName: string;
  hp: number;
  maxHp: number;
  score: number;
  amberCount: number;
  eggsCollected: number;
  totalEggs: number;
  distance: number;
  levelLength: number;
  abilityId: DinoAbilityId;
  abilityCooldownRatio: number; // 1 = ready, 0 = just used
  abilityCooldownRemaining: number;
  abilityActive: boolean;
  speedBoosted: boolean;
  sliding: boolean;
  onShortcut: boolean;
  muted: boolean;
  elapsedTime: number;
  telegraphWarning: string | null;
  routeBanner: string | null;
  closeCallBanner: string | null;
  comboCount: number;
  comboMultiplier: number;
  comboTimerRatio: number;
  furyGauge: number; // 0..100
  furyActive: boolean;
  furyTimeRemaining: number;
  alphaChaseActive: boolean;
  alphaThreatRatio: number; // 0 = far, 1 = jaws snapping
  alphaProgressRatio: number; // 0..1 escape progress
  bossActive: boolean;
  bossName: string;
  bossTitle: string;
  bossHp: number;
  bossMaxHp: number;
  bossPhase: number;
  bossTotalPhases: number;
  bossTelegraph: string | null;
  bossDefeated: boolean;
  bossAccentHex: string;
  mode: GameMode;
  endlessSector: number;
  magnetTimer: number;
  crystalShieldHits: number;
  slowMoTimer: number;
}

export type StarFlags = [boolean, boolean, boolean];

export interface StarEvaluation {
  stars: number; // 0..3
  flags: StarFlags;
  labels: [string, string, string];
}

export interface RunSummary {
  victory: boolean;
  mode?: GameMode;
  levelIndex: number;
  levelNumber: number;
  levelName: string;
  score: number;
  bestScore: number;
  amberCount: number;
  eggsCollected: number;
  totalEggs: number;
  distanceReached: number;
  levelLength: number;
  elapsedTime: number;
  damageTaken: number;
  maxCombo: number;
  closeCalls: number;
  furyActivations: number;
  unlockedNext: boolean;
  starsEarned?: number;
  starFlags?: StarFlags;
  endlessBestDistance?: number;
  bossDefeatedId?: BossId;
  bossName?: string;
  bossFirstKill?: boolean;
  bossBonusAmber?: number;
  bossUnlockedRewards?: string[];
}

export interface SaveProgress {
  highestUnlockedLevel: number; // 0..14
  bestScores: Record<number, number>;
  bestEggs: Record<number, number>;
  bestStars: Record<number, number>;
  bestStarFlags: Record<number, StarFlags>;
  dinoConfig: DinoConfig;
  amberWallet: number;
  totalEggsCollected: number;
  unlockedSpecies: DinoSpecies[];
  unlockedColors: DinoColorId[];
  abilityLevels: Record<DinoAbilityId, number>; // 1..3
  defeatedBosses: BossId[];
  endlessBestScore: number;
  endlessBestDistance: number;
}

export type SwipeGestureKind = 'left' | 'right' | 'up' | 'down' | 'ability';

export interface SwipeFeedbackEvent {
  id: number;
  kind: SwipeGestureKind;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export interface ActiveTouchDrag {
  anchorX: number;
  anchorY: number;
  currentX: number;
  currentY: number;
  normalizedOffset: number; // -1..1 relative lateral deflection
}


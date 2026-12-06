import {
  BOSS_ENCOUNTER_TEMPLATES,
  DEFAULT_DINO_CONFIG,
  DINO_ABILITIES_LIST,
  DINO_COLORS_LIST,
  DINO_PATTERNS_LIST,
  DINO_SPECIES_LIST,
  LEVELS,
  TRAIL_HALF_WIDTH,
} from './levels';
import type {
  AlphaChaseSegment,
  AmbientProfile,
  BiomeAtmosphereConfig,
  BossAttackKind,
  BossDuelState,
  BossEncounterConfig,
  BossId,
  DinoAbilityId,
  DinoAbilityMeta,
  DinoColorId,
  DinoConfig,
  DinoSpecies,
  DinoSpeciesMeta,
  ElevatedPathInstance,
  FeaturePadInstance,
  ObstacleInstance,
  PowerupKind,
  SaveProgress,
  StarEvaluation,
  StarFlags,
} from './types';

export const POWERUP_MAGNET_DURATION = 8.0;
export const POWERUP_SLOWMO_DURATION = 5.5;
export const SLOWMO_HAZARD_SCALE = 0.56;

export const MAX_HP = 3;
export const GRAVITY = -32.0;
export const BASE_JUMP_VELOCITY = 13.0;
export const BOUNCE_PAD_VELOCITY = 18.2;
export const COYOTE_TIME = 0.13;
export const JUMP_BUFFER_TIME = 0.14;
export const SLIDE_TAP_DURATION = 0.58;
export const TURBO_BOOST_DURATION = 2.2;
export const HIT_INVULN_DURATION = 1.25;
export const PLAYER_RADIUS_X = 0.68;
export const PLAYER_STAND_HEIGHT = 1.85;
export const PLAYER_CROUCH_HEIGHT = 0.92;
export const LANE_X_POSITIONS = [-6.0, -3.0, 0, 3.0, 6.0] as const;
export const TOUCH_DRAG_DEADZONE_PX = 4;
export const TOUCH_VERTICAL_SWIPE_PX = 34;
export const COMBO_DECAY_DURATION = 4.2;
export const FURY_DURATION = 6.0;
export const FURY_MAX_GAUGE = 100;
export const CLOSE_CALL_MARGIN_X = 1.25;
export const CLOSE_CALL_MARGIN_Y = 0.85;

export interface PlayerSimState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  crouching: boolean;
  slideTimer: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  doubleJumpUsed: boolean;
  gliding: boolean;
  onElevatedPath: boolean;
  turboTimer: number;
  hp: number;
  invulnTimer: number;
  mudSlowTimer: number;
  abilityCooldown: number;
  abilityActiveTimer: number;
  shieldCharges: number;
  distanceTraveled: number;
  damageTaken: number;
  score: number;
  amberCount: number;
  eggsCollected: number;
  roarPulseJustTriggered: boolean;
  comboCount: number;
  comboTimer: number;
  maxCombo: number;
  closeCalls: number;
  furyGauge: number;
  furyTimer: number;
  furyActivations: number;
  magnetTimer: number;
  crystalShieldHits: number;
  slowMoTimer: number;
}

export interface PlayerInputFrame {
  moveX: number; // -1..1
  targetX?: number | null; // Continuous 1:1 lateral X target from touch/pointer dragging
  targetLaneX?: number | null; // Optional discrete lane X target
  sprint: boolean;
  crouch: boolean;
  crouchJustPressed?: boolean;
  jumpHeld: boolean;
  jumpJustPressed: boolean;
  jumpJustReleased: boolean;
  abilityJustPressed: boolean;
}

export interface TouchDragState {
  anchorPointerX: number;
  anchorPointerY: number;
  anchorDinoX: number;
  lastPointerX: number;
  lastPointerY: number;
  verticalAnchorX: number;
  verticalAnchorY: number;
  targetX: number;
  isDraggingLateral: boolean;
  gestureCount: number;
}

export interface TouchDragStepResult {
  targetX: number;
  verticalAction: 'jump' | 'slide' | null;
  isDraggingLateral: boolean;
  normalizedOffset: number; // -1..1 relative lateral deflection for subtle HUD guide
}

export interface SimEvents {
  jumped: boolean;
  doubleJumped: boolean;
  landed: boolean;
  slid: boolean;
  abilityTriggered: boolean;
  roarTriggered: boolean;
  enteredShortcut: boolean;
}

export function getSpeciesMeta(speciesId: DinoConfig['species']): DinoSpeciesMeta {
  return (
    DINO_SPECIES_LIST.find((s) => s.id === speciesId) ?? DINO_SPECIES_LIST[0]
  );
}

export function getAbilityMeta(abilityId: DinoConfig['abilityId']): DinoAbilityMeta {
  return (
    DINO_ABILITIES_LIST.find((a) => a.id === abilityId) ?? DINO_ABILITIES_LIST[0]
  );
}

/**
 * Returns the nearest lane index (0..4) for a given lateral X position.
 */
export function getNearestLaneIndex(x: number): number {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < LANE_X_POSITIONS.length; i++) {
    const d = Math.abs(x - LANE_X_POSITIONS[i]);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Computes the next discrete lane index after a horizontal swipe (-1 left, +1 right).
 * Chains cleanly from an active target lane if a rapid second swipe occurs mid-shift.
 */
export function computeNextLaneIndex(
  currentX: number,
  activeTargetLane: number | null,
  delta: -1 | 1
): number {
  const baseIdx =
    activeTargetLane !== null ? activeTargetLane : getNearestLaneIndex(currentX);
  return Math.max(0, Math.min(LANE_X_POSITIONS.length - 1, baseIdx + delta));
}

/**
 * Maps a relative horizontal pointer/touch displacement (px) into a continuous,
 * progressive world X target. Small finger motions yield fine sub-meter precision,
 * while wider sweeps traverse the full 16.4m trail smoothly.
 */
export function computeContinuousDragTargetX(
  anchorDinoX: number,
  deltaPx: number,
  viewportWidth: number
): { targetX: number; clamped: boolean; normalizedOffset: number } {
  const absPx = Math.abs(deltaPx);
  const safeViewport = Math.max(320, viewportWidth || 390);
  // ~72% of phone width (capped at 520px on desktop) spans the full trail width
  const effectiveSpanPx = Math.max(240, Math.min(safeViewport * 0.72, 520));

  if (absPx <= TOUCH_DRAG_DEADZONE_PX) {
    const clampedX = Math.max(-TRAIL_HALF_WIDTH, Math.min(TRAIL_HALF_WIDTH, anchorDinoX));
    return { targetX: clampedX, clamped: false, normalizedOffset: 0 };
  }

  const effectivePx = absPx - TOUCH_DRAG_DEADZONE_PX;
  const norm = effectivePx / effectiveSpanPx;
  // Smooth C0 monotonic progressive curve: ultra-fine near 0, accelerates naturally on wide sweeps
  const curved = norm * (0.68 + 0.52 * Math.min(1.35, norm));
  const worldDelta = Math.sign(deltaPx) * curved * (TRAIL_HALF_WIDTH * 2);
  const rawTargetX = anchorDinoX + worldDelta;
  const targetX = Math.max(-TRAIL_HALF_WIDTH, Math.min(TRAIL_HALF_WIDTH, rawTargetX));
  const clamped = targetX !== rawTargetX;
  const normalizedOffset = Math.max(-1, Math.min(1, (deltaPx / effectiveSpanPx) * 1.35));

  return { targetX, clamped, normalizedOffset };
}

/**
 * Initializes a continuous relative touch drag session anchored at the dinosaur's current X.
 */
export function createTouchDragState(
  pointerX: number,
  pointerY: number,
  dinoX: number
): TouchDragState {
  const clampedX = Math.max(-TRAIL_HALF_WIDTH, Math.min(TRAIL_HALF_WIDTH, dinoX));
  return {
    anchorPointerX: pointerX,
    anchorPointerY: pointerY,
    anchorDinoX: clampedX,
    lastPointerX: pointerX,
    lastPointerY: pointerY,
    verticalAnchorX: pointerX,
    verticalAnchorY: pointerY,
    targetX: clampedX,
    isDraggingLateral: false,
    gestureCount: 0,
  };
}

/**
 * Advances a continuous 1:1 touch drag session cleanly:
 * - Updates lateral targetX smoothly with progressive precision and deadzone
 * - Re-anchors seamlessly if dragged past cliff walls so reversing has zero slack
 * - Detects intentional vertical flicks/swipes (jump / slide) even while steering laterally,
 *   while filtering out unintentional slow vertical drift during horizontal drags.
 */
export function stepTouchDrag(
  drag: TouchDragState,
  pointerX: number,
  pointerY: number,
  viewportWidth: number
): TouchDragStepResult {
  const stepDx = pointerX - drag.lastPointerX;
  const stepDy = pointerY - drag.lastPointerY;
  drag.lastPointerX = pointerX;
  drag.lastPointerY = pointerY;

  const totalDx = pointerX - drag.anchorPointerX;
  const { targetX, clamped, normalizedOffset } = computeContinuousDragTargetX(
    drag.anchorDinoX,
    totalDx,
    viewportWidth
  );
  drag.targetX = targetX;

  if (Math.abs(totalDx) > TOUCH_DRAG_DEADZONE_PX) {
    drag.isDraggingLateral = true;
  }

  // Re-anchor cleanly at trail edge so reversing direction responds immediately with zero slack
  if (clamped) {
    drag.anchorPointerX = pointerX;
    drag.anchorDinoX = targetX;
  }

  // Vertical swipe evaluation (coexists smoothly with continuous horizontal steering)
  const vDx = pointerX - drag.verticalAnchorX;
  const vDy = pointerY - drag.verticalAnchorY;
  const absVDx = Math.abs(vDx);
  const absVDy = Math.abs(vDy);
  const absStepDx = Math.abs(stepDx);
  const absStepDy = Math.abs(stepDy);

  let verticalAction: 'jump' | 'slide' | null = null;
  const sustainedVerticalSwipe =
    absVDy >= TOUCH_VERTICAL_SWIPE_PX && absVDy >= absVDx * 0.95;
  const crispVerticalFlick = absStepDy >= 20 && absStepDy >= absStepDx * 1.45;

  if (sustainedVerticalSwipe || crispVerticalFlick) {
    const dirY = crispVerticalFlick ? stepDy : vDy;
    verticalAction = dirY < 0 ? 'jump' : 'slide';
    drag.verticalAnchorX = pointerX;
    drag.verticalAnchorY = pointerY;
    drag.gestureCount += 1;
  } else if (absStepDx > absStepDy * 1.15 && absStepDx >= 1.5) {
    // Gently drift vertical anchor when gliding horizontally so slight thumb arc never false-triggers jump/slide
    drag.verticalAnchorX += (pointerX - drag.verticalAnchorX) * 0.45;
    drag.verticalAnchorY += (pointerY - drag.verticalAnchorY) * 0.45;
  }

  return {
    targetX: drag.targetX,
    verticalAction,
    isDraggingLateral: drag.isDraggingLateral,
    normalizedOffset,
  };
}

export function createInitialPlayerState(): PlayerSimState {
  return {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    crouching: false,
    slideTimer: 0,
    coyoteTimer: COYOTE_TIME,
    jumpBufferTimer: 0,
    doubleJumpUsed: false,
    gliding: false,
    onElevatedPath: false,
    turboTimer: 0,
    hp: MAX_HP,
    invulnTimer: 0,
    mudSlowTimer: 0,
    abilityCooldown: 0,
    abilityActiveTimer: 0,
    shieldCharges: 0,
    distanceTraveled: 0,
    damageTaken: 0,
    score: 0,
    amberCount: 0,
    eggsCollected: 0,
    roarPulseJustTriggered: false,
    comboCount: 0,
    comboTimer: 0,
    maxCombo: 0,
    closeCalls: 0,
    furyGauge: 0,
    furyTimer: 0,
    furyActivations: 0,
    magnetTimer: 0,
    crystalShieldHits: 0,
    slowMoTimer: 0,
  };
}

/**
 * Returns the active score multiplier (x1..x5) from the current combo streak.
 */
export function getComboMultiplier(comboCount: number): number {
  if (comboCount >= 15) return 5;
  if (comboCount >= 10) return 4;
  if (comboCount >= 6) return 3;
  if (comboCount >= 3) return 2;
  return 1;
}

/**
 * Registers a positive gameplay chain event (pickup, close-call, smash, pad):
 * increments combo, refreshes decay timer, awards multiplied score, fills Fury gauge,
 * and ignites Jurassic Fury automatically at 100%.
 */
export function registerComboEvent(
  state: PlayerSimState,
  basePoints: number,
  furyGain: number
): { pointsAwarded: number; multiplier: number; furyTriggered: boolean } {
  state.comboCount += 1;
  state.comboTimer = COMBO_DECAY_DURATION;
  if (state.comboCount > state.maxCombo) {
    state.maxCombo = state.comboCount;
  }

  const multiplier = getComboMultiplier(state.comboCount);
  const furyBonusMult = state.furyTimer > 0 ? 2 : 1;
  const pointsAwarded = Math.round(basePoints * multiplier * furyBonusMult);
  state.score += pointsAwarded;

  let furyTriggered = false;
  if (state.furyTimer <= 0 && furyGain > 0) {
    state.furyGauge = Math.min(FURY_MAX_GAUGE, state.furyGauge + furyGain);
    if (state.furyGauge >= FURY_MAX_GAUGE) {
      state.furyTimer = FURY_DURATION;
      state.furyActivations += 1;
      furyTriggered = true;
    }
  }

  return { pointsAwarded, multiplier, furyTriggered };
}

export function resetCombo(state: PlayerSimState): void {
  state.comboCount = 0;
  state.comboTimer = 0;
}

/**
 * Detects thrilling near-miss dodges (lateral graze, low jump over obstacle, or tight slide under vine arch).
 * Awards at most once per obstacle passed safely.
 */
export function evaluateCloseCall(
  player: PlayerSimState,
  obs: ObstacleInstance
): { triggered: boolean; pointsAwarded: number; multiplier: number; furyTriggered: boolean } {
  if (obs.destroyed || obs.triggeredHit || obs.closeCallAwarded) {
    return { triggered: false, pointsAwarded: 0, multiplier: getComboMultiplier(player.comboCount), furyTriggered: false };
  }

  // Trigger right after dinosaur clears the back edge of the obstacle along -Z
  const passEdgeZ = obs.z - obs.depth * 0.5;
  if (player.z > passEdgeZ - 0.1 || player.z < passEdgeZ - 2.8) {
    return { triggered: false, pointsAwarded: 0, multiplier: getComboMultiplier(player.comboCount), furyTriggered: false };
  }

  // Dynamic timed hazards only grant close calls when active or telegraphing
  if (
    (obs.kind === 'geyser' ||
      obs.kind === 'snapPlant' ||
      obs.kind === 'emberDrop' ||
      obs.kind === 'pterodactyl') &&
    obs.currentPhase === 'idle'
  ) {
    return { triggered: false, pointsAwarded: 0, multiplier: getComboMultiplier(player.comboCount), furyTriggered: false };
  }

  const dx = Math.abs(player.x - obs.x);
  const hitHalfWidth = obs.width * 0.5 + PLAYER_RADIUS_X * 0.72;

  let isNearMiss = false;
  if (obs.kind === 'vineArch' || obs.kind === 'pterodactyl') {
    // Tight slide directly underneath the low vine curtain or swooping pterodactyl talons!
    if (dx <= hitHalfWidth && player.crouching) {
      isNearMiss = true;
    } else if (dx > hitHalfWidth && dx <= hitHalfWidth + CLOSE_CALL_MARGIN_X && player.y < 1.2) {
      isNearMiss = true;
    }
  } else if (obs.kind === 'mudPool') {
    // Crisp jump right over a mud pool
    if (dx <= hitHalfWidth && player.y > 0.35 && player.y <= 2.4) {
      isNearMiss = true;
    }
  } else {
    // Lateral graze past obstacle edge OR tight vertical vault right over it
    const lateralGraze =
      dx > hitHalfWidth &&
      dx <= hitHalfWidth + CLOSE_CALL_MARGIN_X &&
      player.y < obs.height + 0.35;
    const tightVault =
      dx <= hitHalfWidth &&
      player.y >= obs.height - 0.15 &&
      player.y <= obs.height + CLOSE_CALL_MARGIN_Y + 0.65;
    isNearMiss = lateralGraze || tightVault;
  }

  if (!isNearMiss) {
    return { triggered: false, pointsAwarded: 0, multiplier: getComboMultiplier(player.comboCount), furyTriggered: false };
  }

  obs.closeCallAwarded = true;
  player.closeCalls += 1;
  const comboRes = registerComboEvent(player, 40, 18);
  return { triggered: true, ...comboRes };
}

/**
 * Computes ground / elevated shortcut bridge surface height beneath (x, z)
 * given the player's current elevation so players can run either under or atop bridges.
 */
export function getSupportHeightAt(
  x: number,
  z: number,
  currentY: number,
  elevatedPaths: ElevatedPathInstance[]
): { supportY: number; onElevated: boolean } {
  let supportY = 0;
  let onElevated = false;

  for (const ep of elevatedPaths) {
    if (z > ep.zStart + 0.5 || z < ep.zEnd - 0.5) continue;
    if (Math.abs(x - ep.x) > ep.width * 0.5 + 0.35) continue;

    let deckY = ep.height;
    const distIntoBridge = ep.zStart - z; // 0 at ramp start, grows positive forward
    if (distIntoBridge < ep.rampLength) {
      const t = Math.max(0, Math.min(1, distIntoBridge / ep.rampLength));
      deckY = ep.height * t;
    }

    // Allow climbing smoothly up the ramp or landing on the elevated deck from above
    if (currentY >= deckY - 0.72) {
      if (deckY > supportY) {
        supportY = deckY;
        onElevated = deckY > 0.35;
      }
    }
  }

  return { supportY, onElevated };
}

export function stepPlayerPhysics(
  state: PlayerSimState,
  input: PlayerInputFrame,
  config: DinoConfig,
  baseForwardSpeed: number,
  dt: number,
  elevatedPaths: ElevatedPathInstance[] = [],
  abilityLevel = 1
): SimEvents {
  const events: SimEvents = {
    jumped: false,
    doubleJumped: false,
    landed: false,
    slid: false,
    abilityTriggered: false,
    roarTriggered: false,
    enteredShortcut: false,
  };
  state.roarPulseJustTriggered = false;

  const species = getSpeciesMeta(config.species);
  const ability = getEffectiveAbilityMeta(config.abilityId, abilityLevel);

  // Timers
  if (state.invulnTimer > 0) state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  if (state.mudSlowTimer > 0) state.mudSlowTimer = Math.max(0, state.mudSlowTimer - dt);
  if (state.turboTimer > 0) state.turboTimer = Math.max(0, state.turboTimer - dt);
  if (state.slideTimer > 0) state.slideTimer = Math.max(0, state.slideTimer - dt);
  if (state.abilityCooldown > 0) {
    state.abilityCooldown = Math.max(0, state.abilityCooldown - dt);
  }
  if (state.abilityActiveTimer > 0) {
    state.abilityActiveTimer = Math.max(0, state.abilityActiveTimer - dt);
    if (state.abilityActiveTimer === 0 && config.abilityId === 'shield') {
      state.shieldCharges = 0;
    }
  }
  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - dt);
    if (state.comboTimer === 0) {
      state.comboCount = 0;
    }
  }
  if (state.furyTimer > 0) {
    state.furyTimer = Math.max(0, state.furyTimer - dt);
    state.furyGauge = (state.furyTimer / FURY_DURATION) * FURY_MAX_GAUGE;
  }
  if (state.magnetTimer > 0) state.magnetTimer = Math.max(0, state.magnetTimer - dt);
  if (state.slowMoTimer > 0) state.slowMoTimer = Math.max(0, state.slowMoTimer - dt);

  // Coyote time & jump buffering
  if (state.grounded) {
    state.coyoteTimer = COYOTE_TIME;
    state.doubleJumpUsed = false;
    state.gliding = false;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
  }

  if (input.jumpJustPressed) {
    state.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
  }

  // Intuitive tap-to-slide OR mid-air fast-fall slam
  if (input.crouchJustPressed) {
    if (state.grounded) {
      state.slideTimer = SLIDE_TAP_DURATION;
      events.slid = true;
    } else {
      // Mid-air fast-fall slam straight into a slide upon landing!
      state.vy = Math.min(state.vy, -17.5);
      state.slideTimer = SLIDE_TAP_DURATION;
      state.gliding = false;
    }
  }

  // Trigger ability via E/Shift
  if (input.abilityJustPressed && state.abilityCooldown <= 0) {
    if (config.abilityId === 'doubleJump') {
      state.vy = BASE_JUMP_VELOCITY * species.jumpBonus * 1.1;
      state.grounded = false;
      state.coyoteTimer = 0;
      state.slideTimer = 0;
      state.doubleJumpUsed = true;
      state.gliding = true;
      state.abilityActiveTimer = ability.duration;
      state.abilityCooldown = ability.cooldown;
      events.doubleJumped = true;
      events.abilityTriggered = true;
    } else if (config.abilityId === 'charge') {
      state.abilityActiveTimer = ability.duration;
      state.abilityCooldown = ability.cooldown;
      events.abilityTriggered = true;
    } else if (config.abilityId === 'roar') {
      state.abilityActiveTimer = ability.duration;
      state.abilityCooldown = ability.cooldown;
      state.roarPulseJustTriggered = true;
      events.abilityTriggered = true;
      events.roarTriggered = true;
    } else if (config.abilityId === 'shield') {
      state.abilityActiveTimer = ability.duration;
      state.abilityCooldown = ability.cooldown;
      state.shieldCharges = abilityLevel >= 3 ? 3 : 2;
      events.abilityTriggered = true;
    }
  }

  // Crouch / slide state: active while holding crouch OR during tap-to-slide window!
  state.crouching = (input.crouch || state.slideTimer > 0) && state.grounded;

  // Execute buffered ground/coyote jump (cancels slide cleanly!)
  if (state.jumpBufferTimer > 0 && state.coyoteTimer > 0) {
    state.vy = BASE_JUMP_VELOCITY * species.jumpBonus;
    state.grounded = false;
    state.crouching = false;
    state.slideTimer = 0;
    state.coyoteTimer = 0;
    state.jumpBufferTimer = 0;
    events.jumped = true;
  } else if (
    input.jumpJustPressed &&
    !state.grounded &&
    config.abilityId === 'doubleJump' &&
    !state.doubleJumpUsed &&
    state.abilityCooldown <= 0
  ) {
    state.vy = BASE_JUMP_VELOCITY * species.jumpBonus * 1.0;
    state.doubleJumpUsed = true;
    state.gliding = true;
    state.abilityActiveTimer = ability.duration;
    state.abilityCooldown = ability.cooldown;
    state.jumpBufferTimer = 0;
    events.doubleJumped = true;
    events.abilityTriggered = true;
  }

  // Variable jump height cut on early release
  if (input.jumpJustReleased && state.vy > 4.4) {
    state.vy *= 0.48;
  }

  // Lateral steering: smooth free steering on keyboard OR gradual 1:1 continuous tracking on touch drag
  const lateralMax = 14.8 * species.speedBonus;
  const continuousTargetX =
    typeof input.targetX === 'number'
      ? input.targetX
      : typeof input.targetLaneX === 'number'
        ? input.targetLaneX
        : null;

  if (input.moveX === 0 && continuousTargetX !== null) {
    const clampedTarget = Math.max(-TRAIL_HALF_WIDTH, Math.min(TRAIL_HALF_WIDTH, continuousTargetX));
    const diff = clampedTarget - state.x;
    if (Math.abs(diff) <= 0.015 && Math.abs(state.vx) <= 0.12) {
      state.x = clampedTarget;
      state.vx = 0;
    } else {
      // Mathematically critically-damped proportional tracking (lambda >= 4 * kP):
      // gradual micro-adjustments, fast wide sweeps, and zero overshoot
      const maxTrackSpeed = 16.2 * species.speedBonus;
      const kP = state.grounded ? 8.4 : 6.4;
      const trackLambda = state.grounded ? 34.0 : 26.0;
      const desiredVx = Math.max(-maxTrackSpeed, Math.min(maxTrackSpeed, diff * kP));
      state.vx += (desiredVx - state.vx) * (1 - Math.exp(-trackLambda * dt));
    }
  } else {
    const targetVx = input.moveX * lateralMax;
    const reversing = input.moveX !== 0 && Math.sign(input.moveX) !== Math.sign(state.vx);
    const baseSteerLambda = state.grounded ? 16.5 : 12.5;
    const steerLambda = reversing ? baseSteerLambda * 1.35 : baseSteerLambda;
    state.vx += (targetVx - state.vx) * (1 - Math.exp(-steerLambda * dt));
  }

  // Forward velocity calculation (includes slide glide, turbo pads, Jurassic Fury, and abilities)
  const isCharging = config.abilityId === 'charge' && state.abilityActiveTimer > 0;
  const isShielded = config.abilityId === 'shield' && state.abilityActiveTimer > 0;
  const isFurious = state.furyTimer > 0;
  let forwardMult = species.speedBonus;
  if (input.sprint) forwardMult *= 1.14;
  if (state.crouching && state.slideTimer > 0) forwardMult *= 1.12;
  if (isCharging) forwardMult *= 1.48;
  else if (isShielded) forwardMult *= 1.12;
  if (isFurious) forwardMult *= 1.32;
  if (state.turboTimer > 0) forwardMult *= 1.42;
  if (state.mudSlowTimer > 0 && !isCharging && !isFurious && state.turboTimer <= 0) {
    forwardMult *= 0.62;
  }
  forwardMult = Math.min(2.15, forwardMult);

  const targetForward = baseForwardSpeed * forwardMult;
  state.vz = -targetForward;

  // Vertical physics (feathered glide slows descent gently when jump held or ability active)
  const effectiveGravity =
    config.abilityId === 'doubleJump' &&
    state.abilityActiveTimer > 0 &&
    state.vy < 0 &&
    (input.jumpHeld || state.gliding)
      ? GRAVITY * 0.36
      : GRAVITY;

  const wasGrounded = state.grounded;
  const wasOnElevated = state.onElevatedPath;
  state.vy += effectiveGravity * dt;
  if (crouchFastFallHelper(state, input)) {
    state.vy -= 28 * dt;
  }

  state.x += state.vx * dt;
  state.x = Math.max(-TRAIL_HALF_WIDTH, Math.min(TRAIL_HALF_WIDTH, state.x));
  state.y += state.vy * dt;
  state.z += state.vz * dt;
  state.distanceTraveled = Math.max(state.distanceTraveled, -state.z);

  const { supportY, onElevated } = getSupportHeightAt(
    state.x,
    state.z,
    state.y,
    elevatedPaths
  );

  // Snap smoothly to ramp slopes while running up, or land on top of elevated bridges
  if (state.y <= supportY + (wasGrounded && supportY > 0 && state.vy <= 0.5 ? 0.35 : 0)) {
    state.y = supportY;
    if (!wasGrounded && state.vy < -3.5) {
      events.landed = true;
    }
    state.vy = 0;
    state.grounded = true;
    state.gliding = false;
    state.onElevatedPath = onElevated;
    if (onElevated && !wasOnElevated) {
      events.enteredShortcut = true;
    }
  } else {
    state.grounded = false;
    state.onElevatedPath = false;
  }

  return events;
}

export function resolveFeaturePads(
  player: PlayerSimState,
  pads: FeaturePadInstance[]
): { boosted: boolean; bounced: boolean; triggeredPadIds: number[] } {
  let boosted = false;
  let bounced = false;
  const triggeredPadIds: number[] = [];

  for (const pad of pads) {
    if (pad.triggered) continue;
    const dx = Math.abs(player.x - pad.x);
    const dz = Math.abs(player.z - pad.z);
    const dy = Math.abs(player.y - pad.y);
    if (dx <= pad.radius && dz <= pad.radius + 0.4 && dy <= 1.25) {
      pad.triggered = true;
      triggeredPadIds.push(pad.id);
      if (pad.kind === 'boostPad') {
        player.turboTimer = TURBO_BOOST_DURATION;
        player.score += 40;
        boosted = true;
      } else {
        player.vy = BOUNCE_PAD_VELOCITY;
        player.grounded = false;
        player.crouching = false;
        player.slideTimer = 0;
        player.doubleJumpUsed = false;
        player.score += 30;
        bounced = true;
      }
    }
  }

  return { boosted, bounced, triggeredPadIds };
}

function crouchFastFallHelper(state: PlayerSimState, input: PlayerInputFrame): boolean {
  return !state.grounded && input.crouch && state.vy < 2;
}

export function stepHazard(
  obs: ObstacleInstance,
  elapsedTime: number,
  dt: number
): void {
  if (obs.destroyed) return;

  if (obs.calmedTimer > 0) {
    obs.calmedTimer = Math.max(0, obs.calmedTimer - dt);
    obs.currentPhase = 'idle';
    obs.activeProgress = 0;
    return;
  }

  if (obs.kind === 'rollingBoulder') {
    const angle = elapsedTime * obs.moveSpeed + obs.phaseOffset;
    obs.x = obs.baseX + Math.sin(angle) * obs.moveRange;
    obs.currentPhase = 'active';
    obs.activeProgress = (Math.cos(angle) + 1) * 0.5;
    return;
  }

  if (
    obs.kind === 'geyser' ||
    obs.kind === 'snapPlant' ||
    obs.kind === 'emberDrop' ||
    obs.kind === 'pterodactyl'
  ) {
    const cycle = obs.cycleDuration > 0 ? obs.cycleDuration : 3.2;
    const rawMod = (elapsedTime + obs.phaseOffset) % cycle;
    const t = ((rawMod + cycle) % cycle) / cycle; // Always normalized in [0, 1)
    // 0.00 - 0.45: idle (safe)
    // 0.45 - 0.68: telegraph (0.5-0.8s visual + audio warning!)
    // 0.68 - 1.00: active hazard
    if (t < 0.45) {
      obs.currentPhase = 'idle';
      obs.activeProgress = 0;
    } else if (t < 0.68) {
      obs.currentPhase = 'telegraph';
      obs.activeProgress = (t - 0.45) / 0.23;
    } else {
      obs.currentPhase = 'active';
      obs.activeProgress = (t - 0.68) / 0.32;
    }
  }
}

export type CollisionOutcome = 'none' | 'smashed' | 'shielded' | 'slowed' | 'hit';

export function resolveObstacleCollision(
  player: PlayerSimState,
  obs: ObstacleInstance,
  config: DinoConfig
): CollisionOutcome {
  if (obs.destroyed || obs.triggeredHit) return 'none';

  // Broad-phase Z & X overlap
  const dz = Math.abs(player.z - obs.z);
  const halfDepth = obs.depth * 0.5 + 0.52;
  if (dz > halfDepth) return 'none';

  const dx = Math.abs(player.x - obs.x);
  const halfWidth = obs.width * 0.5 + PLAYER_RADIUS_X * 0.72;
  if (dx > halfWidth) return 'none';

  const playerTop = player.y + (player.crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_STAND_HEIGHT);
  const playerBottom = player.y;

  // Special vertical rules per obstacle kind
  if (obs.kind === 'vineArch') {
    // Low hanging branch/vine spans y in [1.18, 2.65] -> crouching player (top 0.92) clears safely!
    const archBottom = 1.18;
    const archTop = 2.65;
    if (playerTop <= archBottom || playerBottom >= archTop) {
      return 'none';
    }
  } else if (obs.kind === 'pterodactyl') {
    // Swooping pterodactyl only threatens during active swoop pass; sliding ducks cleanly beneath talons!
    if (obs.currentPhase !== 'active') return 'none';
    const swoopBottom = 1.16;
    const swoopTop = 2.75;
    if (playerTop <= swoopBottom || playerBottom >= swoopTop) {
      return 'none';
    }
  } else if (obs.kind === 'mudPool') {
    // Jumping over mud avoids slowing completely
    if (playerBottom > 0.35) return 'none';
    player.mudSlowTimer = 1.35;
    return 'slowed';
  } else if (obs.kind === 'geyser' || obs.kind === 'snapPlant' || obs.kind === 'emberDrop') {
    if (obs.currentPhase !== 'active') return 'none';
    if (obs.kind === 'emberDrop' && obs.activeProgress < 0.22) return 'none';
    if (playerBottom >= obs.height - 0.15) return 'none';
  } else {
    // Solid ground obstacles (log, boulder, rollingBoulder, crystalBarrier)
    if (playerBottom >= obs.height - 0.12) return 'none';
  }

  // Jurassic Fury rampage smashes smashable obstacles and deflects unsmashable hazards!
  if (player.furyTimer > 0) {
    if (obs.smashable) {
      obs.destroyed = true;
      registerComboEvent(player, 60, 0);
      return 'smashed';
    }
    obs.triggeredHit = true;
    return 'shielded';
  }

  // Armored Charge smashes through smashable obstacles for bonus points!
  const isCharging = config.abilityId === 'charge' && player.abilityActiveTimer > 0;
  if (isCharging && obs.smashable) {
    obs.destroyed = true;
    registerComboEvent(player, 50, 14);
    return 'smashed';
  }

  // Invulnerability window protects from repeated hits
  if (player.invulnTimer > 0) return 'none';

  // Crystal Shield rare power-up absorbs 1 hit regardless of equipped ability!
  if (player.crystalShieldHits > 0) {
    player.crystalShieldHits -= 1;
    player.invulnTimer = 0.85;
    obs.triggeredHit = true;
    if (obs.smashable) obs.destroyed = true;
    return 'shielded';
  }

  // Amber Shield absorbs hits without losing HP!
  if (config.abilityId === 'shield' && player.shieldCharges > 0 && player.abilityActiveTimer > 0) {
    player.shieldCharges -= 1;
    player.invulnTimer = 0.75;
    obs.triggeredHit = true;
    if (obs.smashable) obs.destroyed = true;
    if (player.shieldCharges <= 0) player.abilityActiveTimer = 0;
    return 'shielded';
  }

  // Player takes 1 heart of damage (reachable game over at hp === 0!)
  obs.triggeredHit = true;
  player.hp = Math.max(0, player.hp - 1);
  player.damageTaken += 1;
  player.invulnTimer = HIT_INVULN_DURATION;
  resetCombo(player);
  return 'hit';
}

export function applySeismicRoar(
  player: PlayerSimState,
  obstacles: ObstacleInstance[],
  radius = 16
): { smashedCount: number; calmedCount: number } {
  let smashedCount = 0;
  let calmedCount = 0;
  for (const obs of obstacles) {
    if (obs.destroyed) continue;
    const dz = player.z - obs.z; // Positive when obstacle is ahead of player
    const dx = obs.x - player.x;
    const dist = Math.hypot(dx, dz);
    if (dist <= radius && dz > -3) {
      if (obs.smashable) {
        obs.destroyed = true;
        smashedCount++;
        player.score += 35;
      } else if (
        obs.kind === 'geyser' ||
        obs.kind === 'snapPlant' ||
        obs.kind === 'emberDrop' ||
        obs.kind === 'pterodactyl'
      ) {
        obs.calmedTimer = 3.2;
        obs.currentPhase = 'idle';
        calmedCount++;
      }
    }
  }
  return { smashedCount, calmedCount };
}

export interface AlphaChaseState {
  active: boolean;
  completed: boolean;
  startZ: number;
  endZ: number;
  gapMeters: number; // Distance behind player (13m safe -> 2.3m snap!)
  snapCooldown: number;
  escapedBonusAwarded: boolean;
}

export type AlphaChaseEvent = 'none' | 'started' | 'bitten' | 'deflected' | 'escaped';

export interface AlphaChaseVisualFraming {
  visualGapZ: number;
  targetAlphaX: number;
  flankSide: -1 | 1;
  alphaYaw: number;
  alphaScale: number;
  cameraLiftY: number;
  cameraBackZ: number;
  cameraFovBoost: number;
}

/**
 * Pure camera & flank-framing geometry for the Alpha T-Rex boss chase.
 * Guarantees the giant predator stays dramatically visible on the open rear flank
 * while NEVER clipping the camera lens or obstructing the player, obstacles, or gems ahead.
 */
export function computeAlphaChaseFraming(
  playerX: number,
  gapMeters: number,
  previousFlankSide: -1 | 1 = -1
): AlphaChaseVisualFraming {
  const clampedGap = Math.max(2.3, Math.min(13.0, gapMeters));
  const threat = Math.max(0, Math.min(1, 1 - (clampedGap - 2.3) / 10.0));

  // Hysteresis prevents the predator from crossing directly behind the player on small lane wiggles
  let flankSide: -1 | 1 = previousFlankSide;
  if (playerX > 1.8) {
    flankSide = -1; // Player is on the right -> stalk along the open left flank
  } else if (playerX < -1.8) {
    flankSide = 1; // Player is on the left -> stalk along the open right flank
  }

  // Keep Alpha safely in front of the elevated chase camera (camZ >= sim.z + 9.65m)
  // while still closing in menacingly as threat rises: 5.4m (far) -> 2.35m (bite lunge)
  const visualGapZ = 2.35 + (1 - threat) * 3.05;

  // Lateral flank offset keeps the camera-to-player & camera-to-track sightline 100% open;
  // tightens slightly only during the final lunge (< 2.9m)
  const lungeFactor = Math.max(0, Math.min(1, (2.9 - clampedGap) / 0.6));
  const lateralOffset = 2.65 - lungeFactor * 0.9;
  const rawAlphaX = playerX + flankSide * lateralOffset;
  const targetAlphaX = Math.max(-6.9, Math.min(6.9, rawAlphaX));

  return {
    visualGapZ,
    targetAlphaX,
    flankSide,
    alphaYaw: -flankSide * (0.22 + lungeFactor * 0.14),
    alphaScale: 0.76,
    cameraLiftY: 1.65,
    cameraBackZ: 1.55,
    cameraFovBoost: 4.5,
  };
}

export function createAlphaChaseState(segment: AlphaChaseSegment | null): AlphaChaseState | null {
  if (!segment) return null;
  return {
    active: false,
    completed: false,
    startZ: segment.startZ,
    endZ: segment.endZ,
    gapMeters: 12.5,
    snapCooldown: 0,
    escapedBonusAwarded: false,
  };
}

/**
 * Steps the Alpha T-Rex boss chase segment deterministically:
 * - Emerges when player crosses segment.startZ
 * - Creeps closer when player slows (mud/recent hit); falls back on Turbo/Charge/Fury
 * - Lunges at close range (<= 2.3m) unless deflected by Fury or Amber Shield
 * - Awards +250 escape bonus when crossing segment.endZ!
 */
export function stepAlphaChase(
  chase: AlphaChaseState | null,
  player: PlayerSimState,
  config: DinoConfig,
  dt: number
): AlphaChaseEvent {
  if (!chase || chase.completed) return 'none';

  if (chase.snapCooldown > 0) {
    chase.snapCooldown = Math.max(0, chase.snapCooldown - dt);
  }

  if (!chase.active) {
    if (player.z <= chase.startZ) {
      chase.active = true;
      chase.gapMeters = 9.2;
      return 'started';
    }
    return 'none';
  }

  // Escaped Alpha territory!
  if (player.z <= chase.endZ) {
    chase.active = false;
    chase.completed = true;
    if (!chase.escapedBonusAwarded) {
      chase.escapedBonusAwarded = true;
      registerComboEvent(player, 250, 35);
    }
    return 'escaped';
  }

  // Gap dynamics driven by player speed & stumbles
  const isSpeeding =
    player.turboTimer > 0 ||
    player.furyTimer > 0 ||
    (config.abilityId === 'charge' && player.abilityActiveTimer > 0);
  const isStumbling = player.mudSlowTimer > 0 || player.invulnTimer > 0.65;

  let gapDelta = -0.52; // Steady predatory pursuit pressure
  if (isSpeeding) gapDelta = 3.4;
  else if (isStumbling) gapDelta = -3.8;
  else if (player.onElevatedPath) gapDelta = 1.4; // Elevated shortcuts create breathing room!

  chase.gapMeters = Math.max(2.0, Math.min(13.5, chase.gapMeters + gapDelta * dt));

  if (chase.gapMeters <= 2.35 && chase.snapCooldown <= 0) {
    chase.snapCooldown = 2.4;
    if (
      player.furyTimer > 0 ||
      player.crystalShieldHits > 0 ||
      (config.abilityId === 'shield' && player.shieldCharges > 0 && player.abilityActiveTimer > 0)
    ) {
      if (player.furyTimer <= 0) {
        if (player.crystalShieldHits > 0) {
          player.crystalShieldHits -= 1;
        } else if (player.shieldCharges > 0) {
          player.shieldCharges -= 1;
          if (player.shieldCharges <= 0) player.abilityActiveTimer = 0;
        }
      }
      chase.gapMeters = 8.4;
      return 'deflected';
    }

    if (player.invulnTimer <= 0) {
      player.hp = Math.max(0, player.hp - 1);
      player.damageTaken += 1;
      player.invulnTimer = HIT_INVULN_DURATION;
      resetCombo(player);
      chase.gapMeters = 8.8;
      return 'bitten';
    }
  }

  return 'none';
}

export interface PowerupPickupEffect {
  label: string;
  colorHex: string;
  healed: boolean;
  furyTriggered: boolean;
}

/**
 * Applies one of the 4 rare in-run Jurassic Power-ups deterministically:
 * - powerupMagnet: pulls amber gems within 11.5m for 8s
 * - powerupShield: grants +1 Crystal Shield charge (up to 2)
 * - powerupSlowMo: slows dynamic hazards to 56% speed for 5.5s
 * - powerupHeart: restores +1 HP (or awards +150 bonus points if already at full HP)
 */
export function applyPowerupPickup(
  player: PlayerSimState,
  kind: PowerupKind
): PowerupPickupEffect {
  if (kind === 'powerupMagnet') {
    player.magnetTimer = POWERUP_MAGNET_DURATION;
    const combo = registerComboEvent(player, 40, 14);
    return {
      label: 'Calamita Ambra! 8s',
      colorHex: '#38bdf8',
      healed: false,
      furyTriggered: combo.furyTriggered,
    };
  }
  if (kind === 'powerupShield') {
    player.crystalShieldHits = Math.min(2, player.crystalShieldHits + 1);
    const combo = registerComboEvent(player, 40, 14);
    return {
      label: 'Scudo Cristallino!',
      colorHex: '#a855f7',
      healed: false,
      furyTriggered: combo.furyTriggered,
    };
  }
  if (kind === 'powerupSlowMo') {
    player.slowMoTimer = POWERUP_SLOWMO_DURATION;
    const combo = registerComboEvent(player, 40, 14);
    return {
      label: 'Rallentatore Temporale!',
      colorHex: '#22d3ee',
      healed: false,
      furyTriggered: combo.furyTriggered,
    };
  }
  // powerupHeart
  if (player.hp < MAX_HP) {
    player.hp = Math.min(MAX_HP, player.hp + 1);
    const combo = registerComboEvent(player, 40, 14);
    return {
      label: "Cuore d'Ambra! +1 ♥",
      colorHex: '#f43f5e',
      healed: true,
      furyTriggered: combo.furyTriggered,
    };
  }
  const combo = registerComboEvent(player, 150, 18);
  return {
    label: "Cuore d'Ambra! +150",
    colorHex: '#f43f5e',
    healed: false,
    furyTriggered: combo.furyTriggered,
  };
}

/**
 * Pure deterministic mapping from each biome AmbientProfile to its dynamic weather
 * particle physics and 3D ambient wildlife composition (Brachiosaurs, sky Pterosaurs, fireflies).
 */
export function getBiomeAtmosphere(profile: AmbientProfile): BiomeAtmosphereConfig {
  switch (profile) {
    case 'sunlitJungle':
      return {
        weather: 'sunPollen',
        particleColor: '#fde68a',
        particleCount: 64,
        fallSpeed: 0.75,
        windX: 1.1,
        particleScale: [0.11, 0.11, 0.11],
        brachiosaurCount: 4,
        skyFlockCount: 6,
        fireflyColor: '#facc15',
      };
    case 'deepForest':
      return {
        weather: 'rain',
        particleColor: '#bae6fd',
        particleCount: 88,
        fallSpeed: 19.5,
        windX: -2.6,
        particleScale: [0.035, 1.15, 0.035],
        brachiosaurCount: 3,
        skyFlockCount: 4,
        fireflyColor: '#4ade80',
      };
    case 'waterfallGorge':
      return {
        weather: 'rain',
        particleColor: '#cffafe',
        particleCount: 84,
        fallSpeed: 17.0,
        windX: -1.8,
        particleScale: [0.04, 1.05, 0.04],
        brachiosaurCount: 3,
        skyFlockCount: 6,
        fireflyColor: '#38bdf8',
      };
    case 'swampGeysers':
      return {
        weather: 'spores',
        particleColor: '#a3e635',
        particleCount: 70,
        fallSpeed: -1.15,
        windX: 0.65,
        particleScale: [0.13, 0.13, 0.13],
        brachiosaurCount: 3,
        skyFlockCount: 4,
        fireflyColor: '#bef264',
      };
    case 'sunsetCanyon':
      return {
        weather: 'sandDust',
        particleColor: '#fdba74',
        particleCount: 74,
        fallSpeed: 1.35,
        windX: -5.4,
        particleScale: [0.28, 0.07, 0.07],
        brachiosaurCount: 3,
        skyFlockCount: 7,
        fireflyColor: '#fb923c',
      };
    case 'glowingForest':
      return {
        weather: 'spores',
        particleColor: '#67e8f9',
        particleCount: 78,
        fallSpeed: -1.35,
        windX: 0.85,
        particleScale: [0.14, 0.14, 0.14],
        brachiosaurCount: 3,
        skyFlockCount: 5,
        fireflyColor: '#22d3ee',
      };
    case 'canopyBridge':
      return {
        weather: 'sunPollen',
        particleColor: '#bef264',
        particleCount: 68,
        fallSpeed: 1.2,
        windX: 1.9,
        particleScale: [0.14, 0.06, 0.1],
        brachiosaurCount: 4,
        skyFlockCount: 6,
        fireflyColor: '#fde047',
      };
    case 'crystalCavern':
      return {
        weather: 'spores',
        particleColor: '#c4b5fd',
        particleCount: 76,
        fallSpeed: -0.95,
        windX: 0.45,
        particleScale: [0.12, 0.16, 0.12],
        brachiosaurCount: 0,
        skyFlockCount: 3,
        fireflyColor: '#a78bfa',
      };
    case 'volcanicAsh':
      return {
        weather: 'ashEmbers',
        particleColor: '#fb923c',
        particleCount: 84,
        fallSpeed: -2.4,
        windX: -2.2,
        particleScale: [0.12, 0.12, 0.12],
        brachiosaurCount: 2,
        skyFlockCount: 5,
        fireflyColor: '#f97316',
      };
    case 'calderaSummit':
      return {
        weather: 'ashEmbers',
        particleColor: '#fde047',
        particleCount: 90,
        fallSpeed: -3.1,
        windX: -2.9,
        particleScale: [0.13, 0.15, 0.13],
        brachiosaurCount: 2,
        skyFlockCount: 6,
        fireflyColor: '#fbbf24',
      };
    case 'glacierTundra':
      return {
        weather: 'snow',
        particleColor: '#e0f7ff',
        particleCount: 96,
        fallSpeed: 2.6,
        windX: -2.4,
        particleScale: [0.14, 0.14, 0.14],
        brachiosaurCount: 2,
        skyFlockCount: 4,
        fireflyColor: '#38bdf8',
      };
    case 'stormCoast':
      return {
        weather: 'rain',
        particleColor: '#bae6fd',
        particleCount: 98,
        fallSpeed: 19.5,
        windX: -4.2,
        particleScale: [0.05, 0.95, 0.05],
        brachiosaurCount: 2,
        skyFlockCount: 5,
        fireflyColor: '#60a5fa',
      };
    case 'ancientRuins':
      return {
        weather: 'sunPollen',
        particleColor: '#fde68a',
        particleCount: 74,
        fallSpeed: 0.72,
        windX: 1.15,
        particleScale: [0.13, 0.08, 0.13],
        brachiosaurCount: 4,
        skyFlockCount: 6,
        fireflyColor: '#fbbf24',
      };
    case 'fossilAbyss':
      return {
        weather: 'spores',
        particleColor: '#818cf8',
        particleCount: 82,
        fallSpeed: -1.1,
        windX: 0.55,
        particleScale: [0.14, 0.16, 0.14],
        brachiosaurCount: 0,
        skyFlockCount: 4,
        fireflyColor: '#38bdf8',
      };
    case 'meteorCrater':
      return {
        weather: 'ashEmbers',
        particleColor: '#f0abfc',
        particleCount: 98,
        fallSpeed: -3.2,
        windX: -2.6,
        particleScale: [0.14, 0.16, 0.14],
        brachiosaurCount: 0,
        skyFlockCount: 5,
        fireflyColor: '#e879f9',
      };
  }
}

export function computeFinalScore(
  actionScore: number,
  amberCount: number,
  eggsCollected: number,
  damageTaken: number,
  victory: boolean
): number {
  const amberPts = amberCount * 25;
  const eggPts = eggsCollected * 150;
  const clearBonus = victory ? 300 : 0;
  const flawlessBonus = victory && damageTaken === 0 ? 200 : 0;
  return Math.round(actionScore + amberPts + eggPts + clearBonus + flawlessBonus);
}

/**
 * Computes final score from a live PlayerSimState whose `score` already includes
 * live pickup points (+25/amber, +150/egg), avoiding any double-counting at run end.
 */
export function finalizeRunScore(
  liveScore: number,
  amberCount: number,
  eggsCollected: number,
  damageTaken: number,
  victory: boolean
): number {
  const actionOnlyScore = Math.max(0, liveScore - amberCount * 25 - eggsCollected * 150);
  return computeFinalScore(actionOnlyScore, amberCount, eggsCollected, damageTaken, victory);
}

export const MAX_ABILITY_LEVEL = 3;

export const DEFAULT_UNLOCKED_SPECIES: DinoSpecies[] = ['raptor', 'triceratops'];
export const DEFAULT_UNLOCKED_COLORS: DinoColorId[] = ['emerald', 'amber', 'cobalt'];

export function createDefaultAbilityLevels(): Record<DinoAbilityId, number> {
  return {
    doubleJump: 1,
    charge: 1,
    roar: 1,
    shield: 1,
  };
}

export interface UnlockCost {
  amber: number;
  eggs: number;
  bossRequired?: BossId;
}

export const SPECIES_UNLOCK_COSTS: Record<DinoSpecies, UnlockCost> = {
  raptor: { amber: 0, eggs: 0 },
  triceratops: { amber: 0, eggs: 0 },
  stegosaurus: { amber: 120, eggs: 0 },
  trex: { amber: 240, eggs: 6 },
  spinosaurus: { amber: 0, eggs: 0, bossRequired: 'spinoMeteor' },
};

export const COLOR_UNLOCK_COSTS: Record<DinoColorId, UnlockCost> = {
  emerald: { amber: 0, eggs: 0 },
  amber: { amber: 0, eggs: 0 },
  cobalt: { amber: 0, eggs: 0 },
  crimson: { amber: 60, eggs: 0 },
  jade: { amber: 75, eggs: 0 },
  obsidian: { amber: 90, eggs: 0 },
  gold: { amber: 180, eggs: 9 },
  aurora: { amber: 260, eggs: 15 },
  bronzeArmor: { amber: 0, eggs: 0, bossRequired: 'ankyloCanyon' },
  magmaCore: { amber: 0, eggs: 0, bossRequired: 'carnoMagma' },
  starlight: { amber: 0, eggs: 0, bossRequired: 'spinoMeteor' },
};

export const ABILITY_UPGRADE_COSTS: Record<number, number> = {
  2: 100,
  3: 220,
};

/**
 * Returns ability cooldown & duration scaled cleanly by upgrade level (Lv.1 -> Lv.3):
 * Lv.2: -12% cooldown, +15% duration
 * Lv.3: -24% cooldown, +30% duration
 */
export function getEffectiveAbilityMeta(id: DinoAbilityId, level = 1): DinoAbilityMeta {
  const base = getAbilityMeta(id);
  const safeLevel = Number.isFinite(level) ? Math.floor(level) : 1;
  const lv = Math.max(1, Math.min(MAX_ABILITY_LEVEL, safeLevel));
  const cdMult = lv === 1 ? 1 : lv === 2 ? 0.88 : 0.76;
  const durMult = lv === 1 ? 1 : lv === 2 ? 1.15 : 1.3;
  return {
    ...base,
    cooldown: Number((base.cooldown * cdMult).toFixed(2)),
    duration: Number((base.duration * durMult).toFixed(2)),
  };
}

export function canUnlockSpecies(progress: SaveProgress, species: DinoSpecies): boolean {
  if (progress.unlockedSpecies.includes(species)) return true;
  const cost = SPECIES_UNLOCK_COSTS[species];
  if (cost.bossRequired) {
    return (progress.defeatedBosses ?? []).includes(cost.bossRequired);
  }
  return progress.amberWallet >= cost.amber && progress.totalEggsCollected >= cost.eggs;
}

export function purchaseSpeciesUnlock(
  progress: SaveProgress,
  species: DinoSpecies
): { next: SaveProgress; purchased: boolean } {
  if (progress.unlockedSpecies.includes(species)) {
    return { next: progress, purchased: false };
  }
  const cost = SPECIES_UNLOCK_COSTS[species];
  if (cost.bossRequired) {
    if (!(progress.defeatedBosses ?? []).includes(cost.bossRequired)) {
      return { next: progress, purchased: false };
    }
    return {
      purchased: true,
      next: {
        ...progress,
        unlockedSpecies: [...progress.unlockedSpecies, species],
        dinoConfig: { ...progress.dinoConfig, species },
      },
    };
  }
  if (progress.amberWallet < cost.amber || progress.totalEggsCollected < cost.eggs) {
    return { next: progress, purchased: false };
  }
  return {
    purchased: true,
    next: {
      ...progress,
      amberWallet: progress.amberWallet - cost.amber,
      unlockedSpecies: [...progress.unlockedSpecies, species],
      dinoConfig: { ...progress.dinoConfig, species },
    },
  };
}

export function canUnlockColor(progress: SaveProgress, colorId: DinoColorId): boolean {
  if (progress.unlockedColors.includes(colorId)) return true;
  const cost = COLOR_UNLOCK_COSTS[colorId];
  if (cost.bossRequired) {
    return (progress.defeatedBosses ?? []).includes(cost.bossRequired);
  }
  return progress.amberWallet >= cost.amber && progress.totalEggsCollected >= cost.eggs;
}

export function purchaseColorUnlock(
  progress: SaveProgress,
  colorId: DinoColorId
): { next: SaveProgress; purchased: boolean } {
  if (progress.unlockedColors.includes(colorId)) {
    return { next: progress, purchased: false };
  }
  const cost = COLOR_UNLOCK_COSTS[colorId];
  if (cost.bossRequired) {
    if (!(progress.defeatedBosses ?? []).includes(cost.bossRequired)) {
      return { next: progress, purchased: false };
    }
    return {
      purchased: true,
      next: {
        ...progress,
        unlockedColors: [...progress.unlockedColors, colorId],
        dinoConfig: { ...progress.dinoConfig, colorId },
      },
    };
  }
  if (progress.amberWallet < cost.amber || progress.totalEggsCollected < cost.eggs) {
    return { next: progress, purchased: false };
  }
  return {
    purchased: true,
    next: {
      ...progress,
      amberWallet: progress.amberWallet - cost.amber,
      unlockedColors: [...progress.unlockedColors, colorId],
      dinoConfig: { ...progress.dinoConfig, colorId },
    },
  };
}

export function getAbilityUpgradeCost(currentLevel: number): number | null {
  const nextLv = Math.floor(currentLevel) + 1;
  return ABILITY_UPGRADE_COSTS[nextLv] ?? null;
}

export function purchaseAbilityUpgrade(
  progress: SaveProgress,
  abilityId: DinoAbilityId
): { next: SaveProgress; upgraded: boolean; newLevel: number } {
  const cur = progress.abilityLevels[abilityId] ?? 1;
  const cost = getAbilityUpgradeCost(cur);
  if (cost === null || progress.amberWallet < cost) {
    return { next: progress, upgraded: false, newLevel: cur };
  }
  const newLevel = cur + 1;
  return {
    upgraded: true,
    newLevel,
    next: {
      ...progress,
      amberWallet: progress.amberWallet - cost,
      abilityLevels: {
        ...progress.abilityLevels,
        [abilityId]: newLevel,
      },
    },
  };
}

function sumEggMap(bestEggs: Record<number, number>): number {
  return Object.values(bestEggs).reduce((acc, v) => acc + v, 0);
}

export const ZONE_STAR_LABELS: [string, string, string] = [
  'Zona Completata',
  '3/3 Uova Dorate',
  'Senza Danni o Combo 10+',
];

/**
 * Evaluates the 3-Star Challenge for a campaign zone run:
 * ★1: Complete the zone
 * ★2: Collect all 3 Golden Eggs
 * ★3: Finish damage-free OR reach Max Combo >= 10
 */
export function evaluateZoneStars(
  victory: boolean,
  eggsCollected: number,
  damageTaken: number,
  maxCombo: number
): StarEvaluation {
  if (!victory) {
    return {
      stars: 0,
      flags: [false, false, false],
      labels: ZONE_STAR_LABELS,
    };
  }
  const f1 = true;
  const f2 = eggsCollected >= 3;
  const f3 = damageTaken === 0 || maxCombo >= 10;
  const flags: StarFlags = [f1, f2, f3];
  const stars = (f1 ? 1 : 0) + (f2 ? 1 : 0) + (f3 ? 1 : 0);
  return { stars, flags, labels: ZONE_STAR_LABELS };
}

export function getTotalStars(progress: SaveProgress): number {
  return Object.values(progress.bestStars).reduce((acc, v) => acc + v, 0);
}

export function mergeLevelCompletion(
  prev: SaveProgress,
  levelIndex: number,
  score: number,
  eggsCollected: number,
  victory: boolean,
  amberEarned = 0,
  damageTaken = 0,
  maxCombo = 0,
  bossDefeatedId?: BossId
): {
  next: SaveProgress;
  unlockedNext: boolean;
  starsEarned: number;
  starFlags: StarFlags;
  bossFirstKill: boolean;
  bossBonusAmber: number;
  bossUnlockedRewards: string[];
} {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  const safeEggs = Number.isFinite(eggsCollected)
    ? Math.min(3, Math.max(0, Math.floor(eggsCollected)))
    : 0;
  const safeAmber = Number.isFinite(amberEarned) ? Math.max(0, Math.floor(amberEarned)) : 0;
  const safeDamage = Number.isFinite(damageTaken) ? Math.max(0, Math.floor(damageTaken)) : 0;
  const safeCombo = Number.isFinite(maxCombo) ? Math.max(0, Math.floor(maxCombo)) : 0;

  const prevBest = prev.bestScores[levelIndex] ?? 0;
  const prevEggs = prev.bestEggs[levelIndex] ?? 0;
  const maxIdx = LEVELS.length - 1;
  const canUnlock = victory && levelIndex >= prev.highestUnlockedLevel && levelIndex < maxIdx;
  const highestUnlockedLevel = canUnlock
    ? Math.min(maxIdx, levelIndex + 1)
    : prev.highestUnlockedLevel;

  const nextBestEggs = {
    ...prev.bestEggs,
    [levelIndex]: Math.max(prevEggs, safeEggs),
  };

  // Process Boss defeat rewards (first-kill unlocks exclusive skins/species & awards full Amber bounty!)
  const prevDefeated = prev.defeatedBosses ?? [];
  let nextDefeated = prevDefeated;
  let nextUnlockedColors = prev.unlockedColors;
  let nextUnlockedSpecies = prev.unlockedSpecies;
  let bossFirstKill = false;
  let bossBonusAmber = 0;
  const bossUnlockedRewards: string[] = [];

  if (victory && bossDefeatedId && BOSS_ENCOUNTER_TEMPLATES[bossDefeatedId]) {
    const bossCfg = BOSS_ENCOUNTER_TEMPLATES[bossDefeatedId];
    bossFirstKill = !prevDefeated.includes(bossDefeatedId);
    bossBonusAmber = bossFirstKill
      ? bossCfg.rewardAmber
      : Math.round(bossCfg.rewardAmber * 0.4);
    if (bossFirstKill) {
      nextDefeated = [...prevDefeated, bossDefeatedId];
    }
    if (!nextUnlockedColors.includes(bossCfg.rewardColorId)) {
      nextUnlockedColors = [...nextUnlockedColors, bossCfg.rewardColorId];
      const colMeta = DINO_COLORS_LIST.find((c) => c.id === bossCfg.rewardColorId);
      bossUnlockedRewards.push(`Livrea: ${colMeta?.name ?? bossCfg.rewardColorId}`);
    }
    if (bossCfg.rewardSpeciesId && !nextUnlockedSpecies.includes(bossCfg.rewardSpeciesId)) {
      nextUnlockedSpecies = [...nextUnlockedSpecies, bossCfg.rewardSpeciesId];
      const spMeta = DINO_SPECIES_LIST.find((s) => s.id === bossCfg.rewardSpeciesId);
      bossUnlockedRewards.push(`Nuova Specie: ${spMeta?.name ?? bossCfg.rewardSpeciesId}`);
    }
  }

  const bankedAmber = safeAmber + bossBonusAmber;

  // Evaluate run stars and monotonically merge into persisted per-zone best flags
  const runStars = evaluateZoneStars(victory, safeEggs, safeDamage, safeCombo);
  const prevFlags: StarFlags = prev.bestStarFlags[levelIndex] ?? [false, false, false];
  const mergedFlags: StarFlags = [
    prevFlags[0] || runStars.flags[0],
    prevFlags[1] || runStars.flags[1],
    prevFlags[2] || runStars.flags[2],
  ];
  const mergedStarCount =
    (mergedFlags[0] ? 1 : 0) + (mergedFlags[1] ? 1 : 0) + (mergedFlags[2] ? 1 : 0);

  return {
    unlockedNext: canUnlock,
    starsEarned: runStars.stars,
    starFlags: runStars.flags,
    bossFirstKill,
    bossBonusAmber,
    bossUnlockedRewards,
    next: {
      ...prev,
      highestUnlockedLevel,
      bestScores: {
        ...prev.bestScores,
        [levelIndex]: Math.max(prevBest, safeScore),
      },
      bestEggs: nextBestEggs,
      bestStars: {
        ...prev.bestStars,
        [levelIndex]: Math.max(prev.bestStars[levelIndex] ?? 0, mergedStarCount),
      },
      bestStarFlags: {
        ...prev.bestStarFlags,
        [levelIndex]: mergedFlags,
      },
      amberWallet: Math.min(999_999, (prev.amberWallet ?? 0) + bankedAmber),
      totalEggsCollected: sumEggMap(nextBestEggs),
      unlockedSpecies: nextUnlockedSpecies,
      unlockedColors: nextUnlockedColors,
      defeatedBosses: nextDefeated,
    },
  };
}

export function sanitizeDinoConfig(raw: Partial<DinoConfig> | null | undefined): DinoConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_DINO_CONFIG };
  const species = DINO_SPECIES_LIST.some((s) => s.id === raw.species)
    ? raw.species!
    : DEFAULT_DINO_CONFIG.species;
  const colorId = DINO_COLORS_LIST.some((c) => c.id === raw.colorId)
    ? raw.colorId!
    : DEFAULT_DINO_CONFIG.colorId;
  const patternId = DINO_PATTERNS_LIST.some((p) => p.id === raw.patternId)
    ? raw.patternId!
    : DEFAULT_DINO_CONFIG.patternId;
  const abilityId = DINO_ABILITIES_LIST.some((a) => a.id === raw.abilityId)
    ? raw.abilityId!
    : DEFAULT_DINO_CONFIG.abilityId;
  return { species, colorId, patternId, abilityId };
}

function sanitizeLevelRecordMap(
  raw: unknown,
  maxValue: number
): Record<number, number> {
  const clean: Record<number, number> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const idx = Number(k);
    const val = Number(v);
    if (
      Number.isInteger(idx) &&
      idx >= 0 &&
      idx < LEVELS.length &&
      Number.isFinite(val) &&
      val >= 0
    ) {
      clean[idx] = Math.min(maxValue, Math.floor(val));
    }
  }
  return clean;
}

function sanitizeStarFlagsMap(raw: unknown): Record<number, StarFlags> {
  const clean: Record<number, StarFlags> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    const idx = Number(k);
    if (
      Number.isInteger(idx) &&
      idx >= 0 &&
      idx < LEVELS.length &&
      Array.isArray(v) &&
      v.length === 3
    ) {
      clean[idx] = [Boolean(v[0]), Boolean(v[1]), Boolean(v[2])];
    }
  }
  return clean;
}

export function mergeEndlessRun(
  prev: SaveProgress,
  score: number,
  distance: number,
  amberEarned: number
): { next: SaveProgress; isNewBestScore: boolean; isNewBestDistance: boolean } {
  const safeScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  const safeDist = Number.isFinite(distance) ? Math.max(0, Math.floor(distance)) : 0;
  const bankedAmber = Number.isFinite(amberEarned) ? Math.max(0, Math.floor(amberEarned)) : 0;
  const isNewBestScore = safeScore > (prev.endlessBestScore ?? 0);
  const isNewBestDistance = safeDist > (prev.endlessBestDistance ?? 0);

  return {
    isNewBestScore,
    isNewBestDistance,
    next: {
      ...prev,
      amberWallet: Math.min(999_999, (prev.amberWallet ?? 0) + bankedAmber),
      endlessBestScore: Math.max(prev.endlessBestScore ?? 0, safeScore),
      endlessBestDistance: Math.max(prev.endlessBestDistance ?? 0, safeDist),
    },
  };
}

/**
 * Strictly validates persisted localStorage save data so corrupted/NaN values
 * can never break level locks, egg counts, stars, amber wallet, unlocks, or scores.
 */
export function sanitizeSaveProgress(raw: unknown): SaveProgress {
  const baseDefaults = (): SaveProgress => ({
    highestUnlockedLevel: 0,
    bestScores: {},
    bestEggs: {},
    bestStars: {},
    bestStarFlags: {},
    dinoConfig: { ...DEFAULT_DINO_CONFIG },
    amberWallet: 0,
    totalEggsCollected: 0,
    unlockedSpecies: [...DEFAULT_UNLOCKED_SPECIES],
    unlockedColors: [...DEFAULT_UNLOCKED_COLORS],
    abilityLevels: createDefaultAbilityLevels(),
    defeatedBosses: [],
    endlessBestScore: 0,
    endlessBestDistance: 0,
  });

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return baseDefaults();
  }
  const obj = raw as Record<string, unknown>;
  const rawUnlocked = Number(obj.highestUnlockedLevel);
  const highestUnlockedLevel = Number.isFinite(rawUnlocked)
    ? Math.max(0, Math.min(LEVELS.length - 1, Math.floor(rawUnlocked)))
    : 0;

  const bestScores = sanitizeLevelRecordMap(obj.bestScores, 1_000_000);
  const bestEggs = sanitizeLevelRecordMap(obj.bestEggs, 3);
  const bestStarFlags = sanitizeStarFlagsMap(obj.bestStarFlags);
  const rawBestStars = sanitizeLevelRecordMap(obj.bestStars, 3);
  const bestStars: Record<number, number> = { ...rawBestStars };

  // Keep bestStars and bestStarFlags consistent (and upgrade legacy completed zones gracefully)
  for (let i = 0; i < LEVELS.length; i++) {
    const flags = bestStarFlags[i];
    if (flags) {
      const count = (flags[0] ? 1 : 0) + (flags[1] ? 1 : 0) + (flags[2] ? 1 : 0);
      bestStars[i] = Math.max(bestStars[i] ?? 0, count);
    } else if (i < highestUnlockedLevel) {
      const hasEggs = (bestEggs[i] ?? 0) >= 3;
      bestStarFlags[i] = [true, hasEggs, false];
      bestStars[i] = Math.max(bestStars[i] ?? 0, hasEggs ? 2 : 1);
    }
  }

  const dinoConfig = sanitizeDinoConfig(obj.dinoConfig as Partial<DinoConfig> | undefined);

  const rawWallet = Number(obj.amberWallet);
  const amberWallet =
    Number.isFinite(rawWallet) && rawWallet >= 0
      ? Math.min(999_999, Math.floor(rawWallet))
      : 0;

  const rawEndlessScore = Number(obj.endlessBestScore);
  const endlessBestScore =
    Number.isFinite(rawEndlessScore) && rawEndlessScore >= 0
      ? Math.min(9_999_999, Math.floor(rawEndlessScore))
      : 0;

  const rawEndlessDist = Number(obj.endlessBestDistance);
  const endlessBestDistance =
    Number.isFinite(rawEndlessDist) && rawEndlessDist >= 0
      ? Math.min(999_999, Math.floor(rawEndlessDist))
      : 0;

  // Always preserve starter defaults + currently equipped valid legacy config
  const unlockedSpeciesSet = new Set<DinoSpecies>([
    ...DEFAULT_UNLOCKED_SPECIES,
    dinoConfig.species,
  ]);
  if (Array.isArray(obj.unlockedSpecies)) {
    for (const item of obj.unlockedSpecies) {
      if (DINO_SPECIES_LIST.some((s) => s.id === item)) {
        unlockedSpeciesSet.add(item as DinoSpecies);
      }
    }
  }

  const unlockedColorsSet = new Set<DinoColorId>([
    ...DEFAULT_UNLOCKED_COLORS,
    dinoConfig.colorId,
  ]);
  if (Array.isArray(obj.unlockedColors)) {
    for (const item of obj.unlockedColors) {
      if (DINO_COLORS_LIST.some((c) => c.id === item)) {
        unlockedColorsSet.add(item as DinoColorId);
      }
    }
  }

  const validBossIds: BossId[] = ['ankyloCanyon', 'carnoMagma', 'spinoMeteor'];
  const defeatedBossesSet = new Set<BossId>();
  if (Array.isArray(obj.defeatedBosses)) {
    for (const item of obj.defeatedBosses) {
      if (validBossIds.includes(item as BossId)) {
        const bId = item as BossId;
        defeatedBossesSet.add(bId);
        // Guarantee Boss-exclusive rewards stay synced for any defeated Boss
        const bCfg = BOSS_ENCOUNTER_TEMPLATES[bId];
        if (bCfg) {
          unlockedColorsSet.add(bCfg.rewardColorId);
          if (bCfg.rewardSpeciesId) {
            unlockedSpeciesSet.add(bCfg.rewardSpeciesId);
          }
        }
      }
    }
  }

  const abilityLevels = createDefaultAbilityLevels();
  if (obj.abilityLevels && typeof obj.abilityLevels === 'object' && !Array.isArray(obj.abilityLevels)) {
    const rawLv = obj.abilityLevels as Record<string, unknown>;
    for (const ab of DINO_ABILITIES_LIST) {
      const lv = Number(rawLv[ab.id]);
      if (Number.isFinite(lv)) {
        abilityLevels[ab.id] = Math.max(1, Math.min(MAX_ABILITY_LEVEL, Math.floor(lv)));
      }
    }
  }

  return {
    highestUnlockedLevel,
    bestScores,
    bestEggs,
    bestStars,
    bestStarFlags,
    dinoConfig,
    amberWallet,
    totalEggsCollected: sumEggMap(bestEggs),
    unlockedSpecies: Array.from(unlockedSpeciesSet),
    unlockedColors: Array.from(unlockedColorsSet),
    abilityLevels,
    defeatedBosses: Array.from(defeatedBossesSet),
    endlessBestScore,
    endlessBestDistance,
  };
}

// ============================================================================
// Active Running Boss Duels (Zones 5, 10, and 15) — Pure Deterministic Engine
// ============================================================================

export const BOSS_FRONT_LEAD_DISTANCE = 15.2;
export const BOSS_ABILITY_STRIKE_COOLDOWN = 2.6;

export function createBossDuelState(
  config: BossEncounterConfig | null
): BossDuelState | null {
  if (!config) return null;
  return {
    config,
    active: false,
    defeated: false,
    defeatTimer: 0,
    hp: config.maxHp,
    maxHp: config.maxHp,
    phase: 1,
    bossX: 0,
    targetBossX: 0,
    bossZ: config.startZ - BOSS_FRONT_LEAD_DISTANCE,
    stage: 'idle',
    stageTimer: 0,
    attackIndex: 0,
    nextEntityId: 1,
    attacks: [],
    orbs: [],
    shots: [],
    abilityStrikeCooldown: 0,
    hitFlashTimer: 0,
    totalHitsLanded: 0,
    activeTelegraphLabel: null,
  };
}

export function getBossDuelPhase(hp: number, maxHp: number, totalPhases: number): number {
  if (totalPhases <= 1 || maxHp <= 1) return 1;
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  if (totalPhases === 2) {
    return ratio <= 0.5 ? 2 : 1;
  }
  // 3 phases for Super Boss (Zone 15)
  if (ratio <= 0.34) return 3;
  if (ratio <= 0.67) return 2;
  return 1;
}

export interface BossStepEvents {
  started: boolean;
  telegraphStarted: boolean;
  orbCollected: boolean;
  bossHit: boolean;
  bossHitDamage: number;
  phaseChanged: boolean;
  playerHit: boolean;
  playerDeflected: boolean;
  dodgedWave: boolean;
  defeated: boolean;
}

function emptyBossEvents(): BossStepEvents {
  return {
    started: false,
    telegraphStarted: false,
    orbCollected: false,
    bossHit: false,
    bossHitDamage: 0,
    phaseChanged: false,
    playerHit: false,
    playerDeflected: false,
    dodgedWave: false,
    defeated: false,
  };
}

function chooseBossAttackPattern(
  boss: BossDuelState,
  playerX: number
): {
  kind: BossAttackKind;
  lanes: number[];
  safeLanes: number[];
  label: string;
  requiresJump: boolean;
  requiresSlide: boolean;
} {
  const idx = boss.attackIndex;
  const nearestLaneIdx = Math.max(
    0,
    Math.min(4, Math.round((playerX + 6.0) / 3.0))
  );
  const allLanes = [0, 1, 2, 3, 4];

  if (boss.config.bossId === 'ankyloCanyon') {
    const isWave = idx % 2 === 0;
    if (isWave) {
      return {
        kind: 'shockwave',
        lanes: [],
        safeLanes: [LANE_X_POSITIONS[(idx + 2) % 5]],
        label: 'Onda Sismica · SALTA!',
        requiresJump: true,
        requiresSlide: false,
      };
    }
    const dangerIndices =
      boss.phase >= 2
        ? [nearestLaneIdx, (nearestLaneIdx + 2) % 5, (nearestLaneIdx + 4) % 5]
        : [nearestLaneIdx, (nearestLaneIdx + 2) % 5];
    const dangerSet = new Set(dangerIndices);
    const safeLanes = allLanes
      .filter((i) => !dangerSet.has(i))
      .map((i) => LANE_X_POSITIONS[i]);
    return {
      kind: 'laneRocks',
      lanes: Array.from(dangerSet).map((i) => LANE_X_POSITIONS[i]),
      safeLanes,
      label: 'Frana del Canyon · Schiva i massi!',
      requiresJump: false,
      requiresSlide: false,
    };
  }

  if (boss.config.bossId === 'carnoMagma') {
    const mod = boss.phase >= 2 ? idx % 3 : idx % 2;
    if (mod === 2) {
      return {
        kind: 'shockwave',
        lanes: [],
        safeLanes: [LANE_X_POSITIONS[(idx + 1) % 5]],
        label: 'Onda di Brace · SALTA!',
        requiresJump: true,
        requiresSlide: false,
      };
    }
    if (mod === 1) {
      const adj = nearestLaneIdx < 4 ? nearestLaneIdx + 1 : nearestLaneIdx - 1;
      const dangerSet = new Set([nearestLaneIdx, adj]);
      const safeLanes = allLanes
        .filter((i) => !dangerSet.has(i))
        .map((i) => LANE_X_POSITIONS[i]);
      return {
        kind: 'hornCharge',
        lanes: Array.from(dangerSet).map((i) => LANE_X_POSITIONS[i]),
        safeLanes,
        label: 'Carica Cornuta · Spostati di lato!',
        requiresJump: false,
        requiresSlide: false,
      };
    }
    const dangerSet = new Set([
      nearestLaneIdx,
      (nearestLaneIdx + 1) % 5,
      (nearestLaneIdx + 3) % 5,
    ]);
    const safeLanes = allLanes
      .filter((i) => !dangerSet.has(i))
      .map((i) => LANE_X_POSITIONS[i]);
    return {
      kind: 'flameLanes',
      lanes: Array.from(dangerSet).map((i) => LANE_X_POSITIONS[i]),
      safeLanes,
      label: 'Solchi Magmatici · Corsie sicure!',
      requiresJump: false,
      requiresSlide: false,
    };
  }

  // Super Boss Zone 15: Spinosauro Sovrano della Meteora (3 Phases!)
  const patternCycle =
    boss.phase === 1
      ? idx % 2 === 0
        ? 'meteorBarrage'
        : 'shockwave'
      : boss.phase === 2
        ? idx % 3 === 0
          ? 'sailSweep'
          : idx % 3 === 1
            ? 'meteorBarrage'
            : 'shockwave'
        : idx % 3 === 0
          ? 'meteorBarrage'
          : idx % 3 === 1
            ? 'sailSweep'
            : 'shockwave';

  if (patternCycle === 'shockwave') {
    return {
      kind: 'shockwave',
      lanes: [],
      safeLanes: [LANE_X_POSITIONS[(idx + 2) % 5]],
      label: 'Urto Cosmico · SALTA!',
      requiresJump: true,
      requiresSlide: false,
    };
  }
  if (patternCycle === 'sailSweep') {
    return {
      kind: 'sailSweep',
      lanes: [],
      safeLanes: [LANE_X_POSITIONS[(idx + 1) % 5]],
      label: 'Spazzata della Vela · SCIVOLA!',
      requiresJump: false,
      requiresSlide: true,
    };
  }
  const dangerSet = new Set([
    nearestLaneIdx,
    (nearestLaneIdx + 2) % 5,
    (nearestLaneIdx + 3) % 5,
  ]);
  const safeLanes = allLanes
    .filter((i) => !dangerSet.has(i))
    .map((i) => LANE_X_POSITIONS[i]);
  return {
    kind: 'meteorBarrage',
    lanes: Array.from(dangerSet).map((i) => LANE_X_POSITIONS[i]),
    safeLanes,
    label: 'Pioggia di Meteore · Cerca la sfera!',
    requiresJump: false,
    requiresSlide: false,
  };
}

function applyDamageToBoss(
  boss: BossDuelState,
  sim: PlayerSimState,
  damage: number,
  events: BossStepEvents
): void {
  if (!boss.active || boss.defeated || damage <= 0) return;
  const prevPhase = boss.phase;
  boss.hp = Math.max(0, boss.hp - damage);
  boss.hitFlashTimer = 0.16;
  boss.totalHitsLanded += 1;
  events.bossHit = true;
  events.bossHitDamage += damage;
  sim.score += 120 * damage;
  registerComboEvent(sim, 0, 14);

  if (boss.hp <= 0) {
    boss.defeated = true;
    boss.active = false;
    boss.stage = 'defeated';
    boss.defeatTimer = 1.45;
    boss.attacks = [];
    boss.orbs = [];
    boss.shots = [];
    boss.activeTelegraphLabel = null;
    sim.score += 400 * boss.config.phases;
    events.defeated = true;
    return;
  }

  const nextPhase = getBossDuelPhase(boss.hp, boss.maxHp, boss.config.phases);
  if (nextPhase > prevPhase) {
    boss.phase = nextPhase;
    events.phaseChanged = true;
  }
}

/**
 * Triggers a direct energy counter-strike against an active Boss when the player activates
 * their Dinosaur Ability or ignites Jurassic Fury!
 */
export function triggerBossAbilityStrike(
  boss: BossDuelState | null,
  sim: PlayerSimState,
  isFuryStrike = false
): { fired: boolean; damage: number } {
  if (!boss || !boss.active || boss.defeated) {
    return { fired: false, damage: 0 };
  }
  if (!isFuryStrike && boss.abilityStrikeCooldown > 0) {
    return { fired: false, damage: 0 };
  }
  const damage = isFuryStrike ? 2 : 1;
  boss.abilityStrikeCooldown = isFuryStrike ? 1.4 : BOSS_ABILITY_STRIKE_COOLDOWN;
  boss.shots.push({
    id: boss.nextEntityId++,
    x: sim.x,
    y: sim.y + 1.2,
    z: sim.z - 0.8,
    targetZ: boss.bossZ,
    progress: 0,
    damage,
    colorHex: isFuryStrike ? '#fde047' : '#38bdf8',
  });
  return { fired: true, damage };
}

/**
 * Advances the active frontal Boss duel simulation by `dt` seconds.
 * Completely pure & deterministic — manages intro, telegraphed attacks, energetic Amber Orbs,
 * counter-shots, player collision/dodge resolution, phase escalation, and Boss KO!
 */
export function stepBossDuel(
  boss: BossDuelState | null,
  sim: PlayerSimState,
  config: DinoConfig,
  dt: number
): BossStepEvents {
  const events = emptyBossEvents();
  if (!boss) return events;

  boss.hitFlashTimer = Math.max(0, boss.hitFlashTimer - dt);
  boss.abilityStrikeCooldown = Math.max(0, boss.abilityStrikeCooldown - dt);

  if (boss.defeated) {
    boss.defeatTimer = Math.max(0, boss.defeatTimer - dt);
    return events;
  }

  // Trigger Boss entry when player crosses startZ
  if (!boss.active) {
    if (sim.z <= boss.config.startZ) {
      boss.active = true;
      boss.stage = 'intro';
      boss.stageTimer = 1.45;
      boss.bossX = 0;
      boss.targetBossX = 0;
      boss.bossZ = sim.z - (BOSS_FRONT_LEAD_DISTANCE + 7.5);
      boss.activeTelegraphLabel = `${boss.config.name} scende in campo!`;
      events.started = true;
    }
    return events;
  }

  // Keep Boss smoothly positioned ahead of the player so sightlines remain 100% open
  const desiredZ =
    boss.stage === 'intro'
      ? sim.z - (BOSS_FRONT_LEAD_DISTANCE + boss.stageTimer * 5.0)
      : sim.z - BOSS_FRONT_LEAD_DISTANCE;
  boss.bossZ += (desiredZ - boss.bossZ) * Math.min(1, dt * 8.5);
  boss.bossX += (boss.targetBossX - boss.bossX) * Math.min(1, dt * 4.8);

  // 1. Advance active counter-shots flying from player into Boss!
  for (let i = boss.shots.length - 1; i >= 0; i--) {
    const shot = boss.shots[i];
    shot.progress += dt / 0.32;
    shot.targetZ = boss.bossZ;
    const t = Math.min(1, shot.progress);
    shot.x += (boss.bossX - shot.x) * Math.min(1, dt * 11);
    shot.z = sim.z - 0.6 + (boss.bossZ - (sim.z - 0.6)) * t;
    shot.y = 1.35 + Math.sin(t * Math.PI) * 1.65;
    if (shot.progress >= 1) {
      boss.shots.splice(i, 1);
      applyDamageToBoss(boss, sim, shot.damage, events);
      if (boss.defeated) {
        return events;
      }
    }
  }

  // 2. Resolve Energetic Amber Orb collection -> launches counter-shot at Boss!
  const orbPickupRadiusX = sim.magnetTimer > 0 ? 3.2 : 1.75;
  for (const orb of boss.orbs) {
    if (orb.collected) continue;
    if (
      Math.abs(sim.x - orb.x) < orbPickupRadiusX &&
      Math.abs(sim.z - orb.z) < 2.0
    ) {
      orb.collected = true;
      events.orbCollected = true;
      const dmg = sim.furyTimer > 0 ? 2 : 1;
      boss.shots.push({
        id: boss.nextEntityId++,
        x: orb.x,
        y: orb.y + 0.3,
        z: orb.z,
        targetZ: boss.bossZ,
        progress: 0,
        damage: dmg,
        colorHex: '#fbbf24',
      });
    }
  }
  boss.orbs = boss.orbs.filter((o) => !o.collected && o.z < sim.z + 8);

  // 3. Advance & collide active Boss attacks!
  const forwardSpeed = Math.max(12, Math.abs(sim.vz));
  for (const atk of boss.attacks) {
    if (atk.resolved) continue;

    if (atk.telegraphTimer > 0) {
      atk.telegraphTimer = Math.max(0, atk.telegraphTimer - dt);
      if (atk.kind === 'shockwave' || atk.kind === 'sailSweep') {
        // Wave charges up at Boss position before sweeping toward player
        atk.z = boss.bossZ + 1.5;
      } else {
        // Lane hazards stay anchored slightly ahead of the player during telegraph so player can read & dodge
        const leadDist = Math.max(4.5, atk.telegraphTimer * forwardSpeed * 0.92 + 3.2);
        atk.z = Math.min(atk.z, sim.z - leadDist);
      }
      if (atk.telegraphTimer <= 0) {
        atk.active = true;
      }
      continue;
    }

    // Active attack phase!
    if (atk.kind === 'shockwave' || atk.kind === 'sailSweep') {
      // Sweep from bossZ toward +Z with swept anti-tunneling check across player movement
      const prevAtkZ = atk.z;
      const prevSimZ = sim.z - sim.vz * dt;
      const waveAdvanceSpeed = 14.5 + boss.phase * 2.2;
      atk.z += waveAdvanceSpeed * dt;

      const hitMargin = 1.25;
      const crossedPlayer =
        Math.abs(atk.z - sim.z) < hitMargin ||
        (prevAtkZ <= prevSimZ + hitMargin && atk.z >= sim.z - hitMargin);

      if (!atk.hitPlayer && crossedPlayer) {
        const cleared =
          atk.kind === 'shockwave'
            ? sim.y >= 0.65
            : sim.crouching || (sim.slideTimer > 0 && sim.y < 0.35);
        if (cleared) {
          atk.hitPlayer = true;
          events.dodgedWave = true;
          registerComboEvent(sim, 35, 16);
        } else {
          atk.hitPlayer = true;
          applyBossAttackImpactOnPlayer(sim, config, events);
        }
      }
      if (atk.z > sim.z + 5.5) {
        atk.resolved = true;
      }
    } else {
      // Lane impacts stay fixed in world Z as player runs past them
      if (!atk.hitPlayer && Math.abs(atk.z - sim.z) < 1.55) {
        const inDangerLane = atk.lanes.some((lx) => Math.abs(sim.x - lx) < 1.32);
        if (inDangerLane) {
          atk.hitPlayer = true;
          applyBossAttackImpactOnPlayer(sim, config, events);
        }
      }
      if (atk.z > sim.z + 4.5) {
        atk.resolved = true;
      }
    }
  }
  boss.attacks = boss.attacks.filter((a) => !a.resolved);

  // 4. Boss Stage Machine (intro -> telegraph -> attack -> recover -> loop)
  boss.stageTimer -= dt;
  if (boss.stageTimer <= 0) {
    if (boss.stage === 'intro' || boss.stage === 'recover') {
      const pattern = chooseBossAttackPattern(boss, sim.x);
      boss.attackIndex += 1;
      const telegraphDuration = Math.max(
        0.62,
        0.95 - (boss.phase - 1) * 0.12 - (boss.config.bossId === 'spinoMeteor' ? 0.06 : 0)
      );

      // Boss shifts laterally toward the center of its attack focus
      boss.targetBossX =
        pattern.lanes.length > 0
          ? Math.max(-4.5, Math.min(4.5, pattern.lanes[0] * 0.6))
          : (boss.attackIndex % 2 === 0 ? -2.2 : 2.2);

      const spawnZ =
        pattern.kind === 'shockwave' || pattern.kind === 'sailSweep'
          ? boss.bossZ + 1.5
          : sim.z - (forwardSpeed * (telegraphDuration + 0.35) + 4.5);

      boss.attacks.push({
        id: boss.nextEntityId++,
        kind: pattern.kind,
        lanes: pattern.lanes,
        z: spawnZ,
        telegraphTimer: telegraphDuration,
        telegraphDuration,
        active: false,
        resolved: false,
        hitPlayer: false,
        requiresJump: pattern.requiresJump,
        requiresSlide: pattern.requiresSlide,
      });

      // Spawn 1 Energetic Amber Orb (or 2 in Super Boss Phase 3!) in guaranteed SAFE lanes!
      const orbCount =
        boss.config.bossId === 'spinoMeteor' && boss.phase >= 3 ? 2 : 1;
      for (let o = 0; o < orbCount; o++) {
        const orbX =
          pattern.safeLanes[o % Math.max(1, pattern.safeLanes.length)] ?? 0;
        const orbY = pattern.requiresJump
          ? 2.15
          : pattern.requiresSlide
            ? 0.65
            : 1.05;
        const orbZ =
          pattern.kind === 'shockwave' || pattern.kind === 'sailSweep'
            ? sim.z - (forwardSpeed * (telegraphDuration + 0.65) + o * 7.5)
            : spawnZ - 3.5 - o * 6.5;
        boss.orbs.push({
          id: boss.nextEntityId++,
          x: orbX,
          y: orbY,
          z: orbZ,
          collected: false,
        });
      }

      boss.stage = 'telegraph';
      boss.stageTimer = telegraphDuration;
      boss.activeTelegraphLabel = pattern.label;
      events.telegraphStarted = true;
    } else if (boss.stage === 'telegraph') {
      boss.stage = 'attack';
      boss.stageTimer = 0.85;
    } else if (boss.stage === 'attack') {
      boss.stage = 'recover';
      boss.stageTimer = Math.max(0.55, 1.05 - (boss.phase - 1) * 0.16);
      boss.activeTelegraphLabel = null;
    }
  }

  return events;
}

function applyBossAttackImpactOnPlayer(
  sim: PlayerSimState,
  config: DinoConfig,
  events: BossStepEvents
): void {
  if (sim.invulnTimer > 0) return;

  if (sim.furyTimer > 0) {
    sim.invulnTimer = 0.35;
    events.playerDeflected = true;
    return;
  }

  if (
    config.abilityId === 'shield' &&
    sim.shieldCharges > 0 &&
    sim.abilityActiveTimer > 0
  ) {
    sim.shieldCharges -= 1;
    if (sim.shieldCharges <= 0) {
      sim.abilityActiveTimer = 0;
    }
    sim.invulnTimer = 0.85;
    events.playerDeflected = true;
    return;
  }

  if (sim.crystalShieldHits > 0) {
    sim.crystalShieldHits -= 1;
    sim.invulnTimer = 0.85;
    events.playerDeflected = true;
    return;
  }

  sim.hp = Math.max(0, sim.hp - 1);
  sim.damageTaken += 1;
  sim.invulnTimer = HIT_INVULN_DURATION;
  resetCombo(sim);
  events.playerHit = true;
}

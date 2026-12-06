import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_ENCOUNTER_TEMPLATES,
  DEFAULT_DINO_CONFIG,
  DINO_ABILITIES_LIST,
  DINO_COLORS_LIST,
  DINO_PATTERNS_LIST,
  DINO_SPECIES_LIST,
  ENDLESS_CHUNK_LENGTH,
  LEVELS,
  SAFE_START_DISTANCE,
  TRAIL_HALF_WIDTH,
  createSeededRng,
  generateEndlessChunk,
  generateLevelLayout,
  getBridgeStyleForLandmark,
} from './levels';
import {
  BOUNCE_PAD_VELOCITY,
  COMBO_DECAY_DURATION,
  COYOTE_TIME,
  FURY_DURATION,
  FURY_MAX_GAUGE,
  LANE_X_POSITIONS,
  MAX_HP,
  POWERUP_MAGNET_DURATION,
  POWERUP_SLOWMO_DURATION,
  SLOWMO_HAZARD_SCALE,
  TOUCH_DRAG_DEADZONE_PX,
  applyPowerupPickup,
  applySeismicRoar,
  canUnlockColor,
  canUnlockSpecies,
  computeAlphaChaseFraming,
  computeContinuousDragTargetX,
  computeFinalScore,
  computeNextLaneIndex,
  createAlphaChaseState,
  createBossDuelState,
  createInitialPlayerState,
  createTouchDragState,
  evaluateCloseCall,
  evaluateZoneStars,
  finalizeRunScore,
  getAbilityMeta,
  getAbilityUpgradeCost,
  getBiomeAtmosphere,
  getBossDuelPhase,
  getComboMultiplier,
  getEffectiveAbilityMeta,
  getNearestLaneIndex,
  getSpeciesMeta,
  getSupportHeightAt,
  getTotalStars,
  mergeEndlessRun,
  mergeLevelCompletion,
  purchaseAbilityUpgrade,
  purchaseColorUnlock,
  purchaseSpeciesUnlock,
  registerComboEvent,
  resetCombo,
  resolveFeaturePads,
  resolveObstacleCollision,
  sanitizeDinoConfig,
  sanitizeSaveProgress,
  stepAlphaChase,
  stepBossDuel,
  stepHazard,
  stepPlayerPhysics,
  stepTouchDrag,
  triggerBossAbilityStrike,
  type PlayerInputFrame,
} from './rules';
import type { ElevatedPathInstance, FeaturePadInstance, ObstacleInstance } from './types';

const IDLE_INPUT: PlayerInputFrame = {
  moveX: 0,
  sprint: false,
  crouch: false,
  crouchJustPressed: false,
  jumpHeld: false,
  jumpJustPressed: false,
  jumpJustReleased: false,
  abilityJustPressed: false,
};

test('all 15 Jurassic levels are wide, long, varied, and include shortcuts & alternative paths', () => {
  assert.equal(LEVELS.length, 15);
  assert.ok(TRAIL_HALF_WIDTH >= 8.0, 'Trail should be wide enough for 5 lanes and forks');
  const names = new Set(LEVELS.map((l) => l.name));
  assert.equal(names.size, 15);

  for (let i = 0; i < LEVELS.length; i++) {
    const layout = generateLevelLayout(i);
    assert.equal(layout.level.number, i + 1);
    assert.ok(layout.level.length >= 420, `Level ${i + 1} should be long (>= 420m)`);
    assert.ok(layout.obstacles.length >= 16, `Level ${i + 1} should have varied obstacles`);
    assert.ok(layout.elevatedPaths.length >= 3, `Level ${i + 1} should include elevated shortcut bridges`);
    assert.ok(layout.featurePads.length >= 6, `Level ${i + 1} should include boost/bounce pads`);

    const eggs = layout.pickups.filter((p) => p.kind === 'egg');
    assert.equal(eggs.length, 3, `Level ${i + 1} must have exactly 3 golden eggs`);

    for (const obs of layout.obstacles) {
      assert.ok(
        obs.z <= -SAFE_START_DISTANCE + 0.01,
        `Level ${i + 1} obstacle at z=${obs.z} violates safe start runway`
      );
    }

    if (i > 0) {
      assert.ok(
        LEVELS[i].baseSpeed > LEVELS[i - 1].baseSpeed,
        `Level ${i + 1} speed should increase over level ${i}`
      );
      assert.ok(
        LEVELS[i].length > LEVELS[i - 1].length,
        `Level ${i + 1} length should increase over level ${i}`
      );
    }
  }
});

test('tap-to-slide maintains crouch window and mid-air fast-fall slams cleanly', () => {
  const player = createInitialPlayerState();
  const evSlide = stepPlayerPhysics(
    player,
    { ...IDLE_INPUT, crouchJustPressed: true, crouch: true },
    DEFAULT_DINO_CONFIG,
    14,
    0.016
  );
  assert.equal(evSlide.slid, true);
  assert.equal(player.crouching, true);

  // Even after releasing key, tap-to-slide stays crouched for intuitive dodging
  stepPlayerPhysics(player, IDLE_INPUT, DEFAULT_DINO_CONFIG, 14, 0.2);
  assert.equal(player.crouching, true);

  // Mid-air fast-fall slam accelerates downward immediately
  const jumper = createInitialPlayerState();
  jumper.grounded = false;
  jumper.y = 3.0;
  jumper.vy = 2.0;
  stepPlayerPhysics(
    jumper,
    { ...IDLE_INPUT, crouchJustPressed: true, crouch: true },
    DEFAULT_DINO_CONFIG,
    14,
    0.016
  );
  assert.ok(jumper.vy < -15, 'Mid-air crouch should trigger fast-fall slam');
});

test('continuous 1:1 relative touch drag provides deadzone, sub-meter micro-precision, progressive curve, and symmetry', () => {
  const viewport = 390; // Standard mobile portrait width

  // Sub-deadzone micro-jitter does not move the dinosaur
  const jitter = computeContinuousDragTargetX(1.25, TOUCH_DRAG_DEADZONE_PX - 0.5, viewport);
  assert.equal(jitter.targetX, 1.25);
  assert.equal(jitter.normalizedOffset, 0);

  // Small 16px drag yields fine sub-meter micro-adjustment (never a sudden 3m lane jump!)
  const micro = computeContinuousDragTargetX(0, 16, viewport);
  assert.ok(micro.targetX > 0.25 && micro.targetX < 0.85, `Expected fine micro-move, got ${micro.targetX}`);

  // Progressive strictly-increasing curve across medium and wide sweeps
  const med = computeContinuousDragTargetX(0, 60, viewport);
  const wide = computeContinuousDragTargetX(0, 150, viewport);
  const full = computeContinuousDragTargetX(0, 260, viewport);
  assert.ok(micro.targetX < med.targetX && med.targetX < wide.targetX && wide.targetX <= full.targetX);
  assert.ok(med.targetX > 1.8 && med.targetX < 3.4, `Expected smooth medium travel, got ${med.targetX}`);
  assert.ok(full.targetX <= TRAIL_HALF_WIDTH && full.targetX >= TRAIL_HALF_WIDTH - 0.5);

  // Exact left/right symmetry
  const right = computeContinuousDragTargetX(0, 75, viewport);
  const left = computeContinuousDragTargetX(0, -75, viewport);
  assert.ok(Math.abs(right.targetX + left.targetX) < 0.0001);

  // Clamping at cliff boundaries
  const overRight = computeContinuousDragTargetX(6.5, 220, viewport);
  assert.equal(overRight.targetX, TRAIL_HALF_WIDTH);
  assert.equal(overRight.clamped, true);
});

test('touch drag session re-anchors at trail walls and coexists cleanly with vertical jump/slide swipes', () => {
  const viewport = 390;
  const drag = createTouchDragState(180, 500, 0);

  // Gradual horizontal glide with slight natural thumb arc (y drifts 14px over 5 steps) must NOT trigger jump/slide
  for (let i = 1; i <= 5; i++) {
    const res = stepTouchDrag(drag, 180 + i * 16, 500 - i * 3, viewport);
    assert.equal(res.verticalAction, null, 'Slight thumb arc while steering must not false-trigger jump/slide');
    assert.equal(res.isDraggingLateral, true);
  }
  assert.ok(drag.targetX > 2.0 && drag.targetX < 4.5);

  // Intentional upward flick mid-drag triggers jump immediately without losing lateral tracking
  const jumpRes = stepTouchDrag(drag, 262, 448, viewport);
  assert.equal(jumpRes.verticalAction, 'jump');
  assert.ok(jumpRes.targetX > 2.0);

  // Intentional downward flick triggers slide immediately
  const slideRes = stepTouchDrag(drag, 264, 496, viewport);
  assert.equal(slideRes.verticalAction, 'slide');

  // Dragging past right wall clamps and re-anchors so reversing left moves inward immediately (zero dead slack!)
  const wallDrag = createTouchDragState(100, 500, TRAIL_HALF_WIDTH - 0.5);
  const hitWall = stepTouchDrag(wallDrag, 320, 500, viewport);
  assert.equal(hitWall.targetX, TRAIL_HALF_WIDTH);
  const reverseStep = stepTouchDrag(wallDrag, 290, 500, viewport);
  assert.ok(
    reverseStep.targetX < TRAIL_HALF_WIDTH - 0.5,
    `Expected immediate inward reversal after wall clamp, got ${reverseStep.targetX}`
  );
});

test('gradual continuous targetX physics tracks smoothly without overshoot and retains lane helpers', () => {
  assert.equal(LANE_X_POSITIONS.length, 5);
  assert.equal(getNearestLaneIndex(0), 2);
  assert.equal(computeNextLaneIndex(0, null, 1), 3);

  const player = createInitialPlayerState();
  const targetX = 1.65; // Non-lane intermediate position for precise dodging
  let prevX = player.x;
  let maxStepDelta = 0;

  for (let i = 0; i < 45; i++) {
    stepPlayerPhysics(
      player,
      { ...IDLE_INPUT, targetX },
      DEFAULT_DINO_CONFIG,
      14,
      0.016
    );
    const stepDelta = player.x - prevX;
    maxStepDelta = Math.max(maxStepDelta, stepDelta);
    // Monotonic approach with zero overshoot beyond targetX
    assert.ok(player.x >= prevX - 0.0001, 'Continuous tracking should advance monotonically');
    assert.ok(player.x <= targetX + 0.02, `Expected zero overshoot past ${targetX}, got ${player.x}`);
    prevX = player.x;
  }

  assert.ok(
    Math.abs(player.x - targetX) < 0.04,
    `Expected gradual convergence to ${targetX}, got ${player.x}`
  );
  assert.ok(maxStepDelta < 0.35, `Expected gradual per-frame displacement, got ${maxStepDelta}`);
});

test('elevated shortcut bridge ramps lift dinosaur cleanly and boost/bounce pads work', () => {
  const bridge: ElevatedPathInstance = {
    id: 1,
    x: 4.8,
    width: 3.9,
    zStart: -20,
    zEnd: -50,
    rampLength: 8,
    height: 2.25,
    style: 'woodBridge',
  };

  const player = createInitialPlayerState();
  player.x = 4.8;
  player.z = -19.8;

  // Run forward up the ramp onto the elevated bridge deck
  for (let i = 0; i < 40; i++) {
    stepPlayerPhysics(player, IDLE_INPUT, DEFAULT_DINO_CONFIG, 15, 0.02, [bridge]);
  }
  assert.ok(player.y >= 2.1, `Expected dinosaur atop elevated bridge, got y=${player.y}`);
  assert.equal(player.onElevatedPath, true);

  // Test boostPad & bouncePad triggers
  const pads: FeaturePadInstance[] = [
    { id: 1, kind: 'boostPad', x: 4.8, y: player.y, z: player.z, radius: 1.7, triggered: false },
    { id: 2, kind: 'bouncePad', x: -4.8, y: 0, z: -60, radius: 1.6, triggered: false },
  ];
  const resBoost = resolveFeaturePads(player, pads);
  assert.equal(resBoost.boosted, true);
  assert.ok(player.turboTimer > 1.5);

  const bouncer = createInitialPlayerState();
  bouncer.x = -4.8;
  bouncer.z = -60;
  const resBounce = resolveFeaturePads(bouncer, pads);
  assert.equal(resBounce.bounced, true);
  assert.equal(bouncer.vy, BOUNCE_PAD_VELOCITY);
});

test('jump, variable jump cut, and mid-air doubleJump ability work properly', () => {
  const player = createInitialPlayerState();
  const cfg = { ...DEFAULT_DINO_CONFIG, abilityId: 'doubleJump' as const };

  const ev1 = stepPlayerPhysics(
    player,
    { ...IDLE_INPUT, jumpHeld: true, jumpJustPressed: true },
    cfg,
    14,
    0.016
  );
  assert.equal(ev1.jumped, true);
  assert.equal(player.grounded, false);
  assert.ok(player.vy > 10);

  const vyBeforeCut = player.vy;
  stepPlayerPhysics(
    player,
    { ...IDLE_INPUT, jumpJustReleased: true },
    cfg,
    14,
    0.016
  );
  assert.ok(player.vy < vyBeforeCut * 0.6);

  const ev2 = stepPlayerPhysics(
    player,
    { ...IDLE_INPUT, jumpHeld: true, jumpJustPressed: true },
    cfg,
    14,
    0.016
  );
  assert.equal(ev2.doubleJumped, true);
  assert.equal(ev2.abilityTriggered, true);
  assert.ok(player.abilityCooldown > 0);
});

test('crouching clears low vine arches while standing hits them', () => {
  const vine: ObstacleInstance = {
    id: 1,
    kind: 'vineArch',
    x: 0,
    z: -30,
    width: 4.8,
    height: 2.4,
    depth: 1.25,
    smashable: true,
    destroyed: false,
    phaseOffset: 0,
    cycleDuration: 0,
    baseX: 0,
    baseZ: -30,
    moveRange: 0,
    moveSpeed: 0,
    currentPhase: 'active',
    activeProgress: 1,
    triggeredHit: false,
    calmedTimer: 0,
  };

  const crouchingDino = createInitialPlayerState();
  crouchingDino.z = -30;
  crouchingDino.crouching = true;
  assert.equal(resolveObstacleCollision(crouchingDino, vine, DEFAULT_DINO_CONFIG), 'none');

  const standingDino = createInitialPlayerState();
  standingDino.z = -30;
  standingDino.crouching = false;
  assert.equal(resolveObstacleCollision(standingDino, vine, DEFAULT_DINO_CONFIG), 'hit');
  assert.equal(standingDino.hp, MAX_HP - 1);
});

test('Armored Charge smashes obstacles, Amber Shield absorbs hits, and Seismic Roar clears hazards', () => {
  const makeBoulder = (z: number): ObstacleInstance => ({
    id: 10,
    kind: 'boulder',
    x: 0,
    z,
    width: 2.3,
    height: 1.95,
    depth: 2.0,
    smashable: true,
    destroyed: false,
    phaseOffset: 0,
    cycleDuration: 0,
    baseX: 0,
    baseZ: z,
    moveRange: 0,
    moveSpeed: 0,
    currentPhase: 'active',
    activeProgress: 1,
    triggeredHit: false,
    calmedTimer: 0,
  });

  const charger = createInitialPlayerState();
  const chargeCfg = { ...DEFAULT_DINO_CONFIG, abilityId: 'charge' as const };
  stepPlayerPhysics(charger, { ...IDLE_INPUT, abilityJustPressed: true }, chargeCfg, 15, 0.016);
  const b1 = makeBoulder(charger.z);
  assert.equal(resolveObstacleCollision(charger, b1, chargeCfg), 'smashed');
  assert.equal(b1.destroyed, true);
  assert.equal(charger.hp, MAX_HP);

  const shielded = createInitialPlayerState();
  const shieldCfg = { ...DEFAULT_DINO_CONFIG, abilityId: 'shield' as const };
  stepPlayerPhysics(shielded, { ...IDLE_INPUT, abilityJustPressed: true }, shieldCfg, 15, 0.016);
  const b2 = makeBoulder(shielded.z);
  assert.equal(resolveObstacleCollision(shielded, b2, shieldCfg), 'shielded');
  assert.equal(shielded.hp, MAX_HP);

  const roarer = createInitialPlayerState();
  roarer.z = -20;
  const geyser: ObstacleInstance = {
    ...makeBoulder(-28),
    id: 11,
    kind: 'geyser',
    smashable: false,
    currentPhase: 'active',
  };
  const b3 = makeBoulder(-26);
  const res = applySeismicRoar(roarer, [b3, geyser], 16);
  assert.equal(res.smashedCount, 1);
  assert.equal(res.calmedCount, 1);
  assert.equal(b3.destroyed, true);
  assert.equal(geyser.currentPhase, 'idle');
});

test('geyser hazard cycles through idle -> telegraph -> active and defeat is reachable', () => {
  const geyser: ObstacleInstance = {
    id: 20,
    kind: 'geyser',
    x: 0,
    z: -40,
    width: 2.2,
    height: 3.4,
    depth: 2.2,
    smashable: false,
    destroyed: false,
    phaseOffset: 0,
    cycleDuration: 4.0,
    baseX: 0,
    baseZ: -40,
    moveRange: 0,
    moveSpeed: 0,
    currentPhase: 'idle',
    activeProgress: 0,
    triggeredHit: false,
    calmedTimer: 0,
  };

  stepHazard(geyser, 0.5, 0.016);
  assert.equal(geyser.currentPhase, 'idle');

  stepHazard(geyser, 2.2, 0.016);
  assert.equal(geyser.currentPhase, 'telegraph');

  stepHazard(geyser, 3.2, 0.016);
  assert.equal(geyser.currentPhase, 'active');

  const player = createInitialPlayerState();
  player.z = -40;
  for (let i = 0; i < MAX_HP; i++) {
    player.invulnTimer = 0;
    geyser.triggeredHit = false;
    assert.equal(resolveObstacleCollision(player, geyser, DEFAULT_DINO_CONFIG), 'hit');
  }
  assert.equal(player.hp, 0);
});

test('scoring and 10-level progression unlock works deterministically', () => {
  const score = computeFinalScore(100, 10, 3, 0, true);
  assert.equal(score, 100 + 250 + 450 + 300 + 200);

  const initialSave = sanitizeSaveProgress(null);
  const { next, unlockedNext } = mergeLevelCompletion(initialSave, 0, score, 3, true, 18);
  assert.equal(unlockedNext, true);
  assert.equal(next.highestUnlockedLevel, 1);
  assert.equal(next.bestScores[0], score);
  assert.equal(next.bestEggs[0], 3);
  assert.equal(next.amberWallet, 18);
  assert.equal(next.totalEggsCollected, 3);

  // Defeat preserves best records and never unlocks the next zone
  const afterLoss = mergeLevelCompletion(next, 1, 120, 1, false);
  assert.equal(afterLoss.unlockedNext, false);
  assert.equal(afterLoss.next.highestUnlockedLevel, 1);

  // Completing final Zone 15 (index 14) caps highestUnlockedLevel at 14
  const atZone15 = { ...next, highestUnlockedLevel: 14 };
  const afterFinal = mergeLevelCompletion(atZone15, 14, 2500, 3, true);
  assert.equal(afterFinal.next.highestUnlockedLevel, 14);
  assert.equal(afterFinal.unlockedNext, false);
});

test('sanitizeDinoConfig safely handles corrupted, partial, or invalid saved data', () => {
  assert.deepEqual(sanitizeDinoConfig(null), DEFAULT_DINO_CONFIG);
  assert.deepEqual(sanitizeDinoConfig(undefined), DEFAULT_DINO_CONFIG);
  assert.deepEqual(
    sanitizeDinoConfig({
      species: 'invalid' as never,
      colorId: 'neonPink' as never,
      patternId: 'zebra' as never,
      abilityId: 'laser' as never,
    }),
    DEFAULT_DINO_CONFIG
  );

  // Every advertised customization option resolves valid metadata cleanly
  for (const sp of DINO_SPECIES_LIST) {
    assert.equal(getSpeciesMeta(sp.id).id, sp.id);
    assert.ok(sp.speedBonus > 0 && sp.jumpBonus > 0);
  }
  for (const ab of DINO_ABILITIES_LIST) {
    assert.equal(getAbilityMeta(ab.id).id, ab.id);
    assert.ok(ab.cooldown > 0 && ab.duration > 0);
  }
  assert.equal(DINO_SPECIES_LIST.length, 5);
  assert.equal(DINO_COLORS_LIST.length, 11);
  assert.equal(DINO_PATTERNS_LIST.length, 3);
});

test('all dynamic hazards (rollingBoulder, snapPlant, emberDrop, mudPool) behave reliably', () => {
  const roller: ObstacleInstance = {
    id: 30,
    kind: 'rollingBoulder',
    x: 0,
    z: -45,
    width: 2.1,
    height: 1.9,
    depth: 2.1,
    smashable: true,
    destroyed: false,
    phaseOffset: 0,
    cycleDuration: 0,
    baseX: 0,
    baseZ: -45,
    moveRange: 3.5,
    moveSpeed: 2.0,
    currentPhase: 'active',
    activeProgress: 0,
    triggeredHit: false,
    calmedTimer: 0,
  };
  stepHazard(roller, Math.PI / 4, 0.016);
  assert.ok(Math.abs(roller.x - 3.5) < 0.05, 'Rolling boulder should reach +moveRange');
  stepHazard(roller, (3 * Math.PI) / 4, 0.016);
  assert.ok(Math.abs(roller.x + 3.5) < 0.05, 'Rolling boulder should reach -moveRange');

  const plant: ObstacleInstance = {
    ...roller,
    id: 31,
    kind: 'snapPlant',
    cycleDuration: 3.0,
    smashable: false,
  };
  stepHazard(plant, 0.4, 0.016);
  assert.equal(plant.currentPhase, 'idle');
  stepHazard(plant, 1.6, 0.016);
  assert.equal(plant.currentPhase, 'telegraph');
  stepHazard(plant, 2.5, 0.016);
  assert.equal(plant.currentPhase, 'active');

  const ember: ObstacleInstance = {
    ...roller,
    id: 32,
    kind: 'emberDrop',
    cycleDuration: 4.0,
    smashable: false,
  };
  stepHazard(ember, 3.6, 0.016);
  assert.equal(ember.currentPhase, 'active');
  assert.ok(ember.activeProgress > 0.5);

  // Mud pool slows grounded dinosaur without draining HP, and can be jumped over cleanly
  const mud: ObstacleInstance = {
    ...roller,
    id: 33,
    kind: 'mudPool',
    x: 0,
    z: -50,
    height: 0.2,
    smashable: false,
  };
  const groundedDino = createInitialPlayerState();
  groundedDino.z = -50;
  assert.equal(resolveObstacleCollision(groundedDino, mud, DEFAULT_DINO_CONFIG), 'slowed');
  assert.equal(groundedDino.hp, MAX_HP);
  assert.ok(groundedDino.mudSlowTimer > 1.0);

  const jumpingDino = createInitialPlayerState();
  jumpingDino.z = -50;
  jumpingDino.y = 1.2;
  assert.equal(resolveObstacleCollision(jumpingDino, mud, DEFAULT_DINO_CONFIG), 'none');
});

test('jumping clears low logs, invulnerability prevents double-hits, and bridge underpass stays grounded', () => {
  const log: ObstacleInstance = {
    id: 40,
    kind: 'log',
    x: 0,
    z: -35,
    width: 3.4,
    height: 1.05,
    depth: 1.1,
    smashable: true,
    destroyed: false,
    phaseOffset: 0,
    cycleDuration: 0,
    baseX: 0,
    baseZ: -35,
    moveRange: 0,
    moveSpeed: 0,
    currentPhase: 'active',
    activeProgress: 1,
    triggeredHit: false,
    calmedTimer: 0,
  };

  // Jumping above log height clears cleanly
  const jumper = createInitialPlayerState();
  jumper.z = -35;
  jumper.y = 1.2;
  assert.equal(resolveObstacleCollision(jumper, log, DEFAULT_DINO_CONFIG), 'none');

  // Invulnerability window protects from a second immediate obstacle hit
  const victim = createInitialPlayerState();
  victim.z = -35;
  assert.equal(resolveObstacleCollision(victim, log, DEFAULT_DINO_CONFIG), 'hit');
  assert.equal(victim.hp, MAX_HP - 1);
  assert.ok(victim.invulnTimer > 0.5);

  const log2 = { ...log, id: 41, triggeredHit: false };
  assert.equal(resolveObstacleCollision(victim, log2, DEFAULT_DINO_CONFIG), 'none');
  assert.equal(victim.hp, MAX_HP - 1);

  // Running underneath an elevated bridge deck (y=0) does NOT teleport player upward
  const bridge: ElevatedPathInstance = {
    id: 50,
    x: 0,
    width: 4.0,
    zStart: -20,
    zEnd: -60,
    rampLength: 8,
    height: 2.4,
    style: 'stoneRidge',
  };
  const underSupport = getSupportHeightAt(0, -40, 0, [bridge]);
  assert.equal(underSupport.supportY, 0);
  assert.equal(underSupport.onElevated, false);
});

test('coyote time, jump buffering, and trail boundary clamping remain numerically stable', () => {
  // Coyote time: just stepped off a ledge, still within COYOTE_TIME -> jump succeeds
  const runner = createInitialPlayerState();
  runner.grounded = false;
  runner.y = 2.2;
  runner.coyoteTimer = COYOTE_TIME * 0.6;
  const evCoyote = stepPlayerPhysics(
    runner,
    { ...IDLE_INPUT, jumpHeld: true, jumpJustPressed: true },
    DEFAULT_DINO_CONFIG,
    15,
    0.016
  );
  assert.equal(evCoyote.jumped, true);
  assert.ok(runner.vy > 10);

  // Jump buffering: pressing jump slightly before landing fires jump upon touching ground
  const chargeCfg = { ...DEFAULT_DINO_CONFIG, abilityId: 'charge' as const };
  const lander = createInitialPlayerState();
  lander.grounded = false;
  lander.y = 0.08;
  lander.vy = -8.0;
  lander.coyoteTimer = 0;
  stepPlayerPhysics(
    lander,
    { ...IDLE_INPUT, jumpHeld: true, jumpJustPressed: true },
    chargeCfg,
    15,
    0.016
  );
  // Next tick lands and triggers the buffered jump immediately
  const evBuffered = stepPlayerPhysics(
    lander,
    { ...IDLE_INPUT, jumpHeld: true },
    chargeCfg,
    15,
    0.016
  );
  assert.equal(evBuffered.jumped, true);

  // Lateral boundary clamping & zero NaN/Infinity over sustained steering
  const edgeRunner = createInitialPlayerState();
  for (let i = 0; i < 120; i++) {
    stepPlayerPhysics(
      edgeRunner,
      { ...IDLE_INPUT, moveX: 1 },
      DEFAULT_DINO_CONFIG,
      20,
      0.016
    );
  }
  assert.ok(Number.isFinite(edgeRunner.x) && Number.isFinite(edgeRunner.z));
  assert.ok(edgeRunner.x <= TRAIL_HALF_WIDTH + 0.0001);
  assert.ok(edgeRunner.x >= -TRAIL_HALF_WIDTH - 0.0001);
});

test('all 15 generated level layouts are deterministic and spatially valid with finite coordinates', () => {
  for (let i = 0; i < LEVELS.length; i++) {
    const a = generateLevelLayout(i);
    const b = generateLevelLayout(i);

    assert.equal(a.obstacles.length, b.obstacles.length, `Level ${i + 1} obstacle count must be deterministic`);
    assert.equal(a.pickups.length, b.pickups.length, `Level ${i + 1} pickup count must be deterministic`);
    assert.equal(a.elevatedPaths.length, b.elevatedPaths.length, `Level ${i + 1} bridge count must be deterministic`);
    assert.equal(a.featurePads.length, b.featurePads.length, `Level ${i + 1} pad count must be deterministic`);

    for (const obs of a.obstacles) {
      assert.ok(Number.isFinite(obs.x) && Number.isFinite(obs.z));
      assert.ok(Math.abs(obs.x) <= TRAIL_HALF_WIDTH + 0.5, `Level ${i + 1} obstacle x out of bounds`);
      assert.ok(obs.z >= -a.level.length, `Level ${i + 1} obstacle past finish line`);
    }

    for (const ep of a.elevatedPaths) {
      assert.ok(ep.zStart > ep.zEnd, `Level ${i + 1} bridge zStart must precede zEnd`);
      assert.ok(ep.rampLength > 0 && ep.height > 1.0);
    }
  }
});

test('finalizeRunScore never double-counts live amber/egg pickups and applies clear/flawless bonuses accurately', () => {
  // Simulate live run: 4 amber (+100), 2 golden eggs (+300), 1 smashed boulder (+50) -> live score = 450
  const liveScore = 4 * 25 + 2 * 150 + 50;

  // Defeat: final score equals live score (no double-counting!)
  assert.equal(finalizeRunScore(liveScore, 4, 2, 3, false), 450);

  // Victory with 1 hit: live score + 300 clear bonus
  assert.equal(finalizeRunScore(liveScore, 4, 2, 1, true), 750);

  // Flawless victory: live score + 300 clear + 200 flawless bonus
  assert.equal(finalizeRunScore(liveScore, 4, 2, 0, true), 950);
});

test('sanitizeSaveProgress blocks NaN, malformed structures, out-of-range indices, and unsafe keys', () => {
  const corrupted = JSON.parse(
    '{"highestUnlockedLevel":"not-a-number","bestScores":{"0":1250,"99":999,"-1":50,"2":"bad","__proto__":500},"bestEggs":{"0":9,"1":2,"3":-4},"dinoConfig":{"species":"invalid"}}'
  );
  const clean = sanitizeSaveProgress(corrupted);

  assert.equal(clean.highestUnlockedLevel, 0);
  assert.equal(clean.bestScores[0], 1250);
  assert.equal(clean.bestScores[99], undefined);
  assert.equal(clean.bestScores[-1], undefined);
  assert.equal(clean.bestScores[2], undefined);
  assert.equal(clean.bestEggs[0], 3, 'Egg record must clamp to max 3 per level');
  assert.equal(clean.bestEggs[1], 2);
  assert.equal(clean.bestEggs[3], undefined);
  assert.deepEqual(clean.dinoConfig, DEFAULT_DINO_CONFIG);

  // Array / primitive / null inputs fall back safely
  assert.equal(sanitizeSaveProgress(null).highestUnlockedLevel, 0);
  assert.equal(sanitizeSaveProgress([]).highestUnlockedLevel, 0);
  assert.equal(sanitizeSaveProgress('corrupt').highestUnlockedLevel, 0);
});

test('feature pads return triggered IDs once without double-triggering and stepHazard normalizes negative offsets', () => {
  const player = createInitialPlayerState();
  player.x = -4.8;
  player.z = -60;
  const pads: FeaturePadInstance[] = [
    { id: 77, kind: 'bouncePad', x: -4.8, y: 0, z: -60, radius: 1.6, triggered: false },
  ];

  const first = resolveFeaturePads(player, pads);
  assert.equal(first.bounced, true);
  assert.deepEqual(first.triggeredPadIds, [77]);

  // Second frame on same pad never re-triggers
  const second = resolveFeaturePads(player, pads);
  assert.equal(second.bounced, false);
  assert.deepEqual(second.triggeredPadIds, []);

  // Negative phaseOffset in stepHazard stays strictly normalized in [0, 1)
  const geyser: ObstacleInstance = {
    id: 99,
    kind: 'geyser',
    x: 0,
    z: -40,
    width: 2.2,
    height: 3.4,
    depth: 2.2,
    smashable: false,
    destroyed: false,
    phaseOffset: -1.5,
    cycleDuration: 4.0,
    baseX: 0,
    baseZ: -40,
    moveRange: 0,
    moveSpeed: 0,
    currentPhase: 'idle',
    activeProgress: 0,
    triggeredHit: false,
    calmedTimer: 0,
  };
  stepHazard(geyser, 0.2, 0.016);
  assert.ok(geyser.activeProgress >= 0 && geyser.activeProgress <= 1);
  assert.ok(['idle', 'telegraph', 'active'].includes(geyser.currentPhase));
});

test('Step 1: combo multipliers, decay timer, close-call detection, and Jurassic Fury rampage', () => {
  assert.equal(getComboMultiplier(0), 1);
  assert.equal(getComboMultiplier(3), 2);
  assert.equal(getComboMultiplier(6), 3);
  assert.equal(getComboMultiplier(10), 4);
  assert.equal(getComboMultiplier(15), 5);

  const player = createInitialPlayerState();
  // Chain 5 events to build x2 multiplier and reach 100% Fury
  let furyIgnited = false;
  for (let i = 0; i < 5; i++) {
    const res = registerComboEvent(player, 25, 22);
    if (res.furyTriggered) furyIgnited = true;
  }
  assert.equal(furyIgnited, true, 'Fury should auto-ignite at 100% gauge');
  assert.equal(player.furyActivations, 1);
  assert.equal(player.furyTimer, FURY_DURATION);
  assert.equal(player.furyGauge, FURY_MAX_GAUGE);
  assert.equal(player.maxCombo, 5);

  // During Fury, points are additionally doubled (x2 combo * x2 fury = x4 -> 100 pts for 25 base)
  const furyPickup = registerComboEvent(player, 25, 10);
  assert.equal(furyPickup.pointsAwarded, 25 * 3 * 2); // 6th combo is x3, times 2 fury = 150

  // During Fury, smashing a boulder succeeds without HP loss and deflects an active geyser safely
  const boulder: ObstacleInstance = {
    id: 201,
    kind: 'boulder',
    x: 0,
    z: -30,
    width: 2.3,
    height: 1.95,
    depth: 2.0,
    smashable: true,
    destroyed: false,
    phaseOffset: 0,
    cycleDuration: 0,
    baseX: 0,
    baseZ: -30,
    moveRange: 0,
    moveSpeed: 0,
    currentPhase: 'active',
    activeProgress: 1,
    triggeredHit: false,
    calmedTimer: 0,
  };
  player.z = -30;
  assert.equal(resolveObstacleCollision(player, boulder, DEFAULT_DINO_CONFIG), 'smashed');
  assert.equal(boulder.destroyed, true);
  assert.equal(player.hp, MAX_HP);

  const activeGeyser: ObstacleInstance = {
    ...boulder,
    id: 202,
    kind: 'geyser',
    smashable: false,
    destroyed: false,
    triggeredHit: false,
  };
  assert.equal(resolveObstacleCollision(player, activeGeyser, DEFAULT_DINO_CONFIG), 'shielded');
  assert.equal(player.hp, MAX_HP);

  // Stepping past FURY_DURATION drains Fury cleanly; stepping past COMBO_DECAY_DURATION resets combo
  stepPlayerPhysics(player, IDLE_INPUT, DEFAULT_DINO_CONFIG, 15, FURY_DURATION + 0.1);
  assert.equal(player.furyTimer, 0);
  assert.equal(player.furyGauge, 0);
  stepPlayerPhysics(player, IDLE_INPUT, DEFAULT_DINO_CONFIG, 15, COMBO_DECAY_DURATION + 0.1);
  assert.equal(player.comboCount, 0);

  // Close-call lateral graze & tight slide under vineArch award once per obstacle
  const dodger = createInitialPlayerState();
  const grazeRock: ObstacleInstance = {
    ...boulder,
    id: 203,
    x: 0,
    z: -40,
    destroyed: false,
    triggeredHit: false,
  };
  dodger.x = 2.1; // Right outside hitHalfWidth (1.15 + 0.49 = 1.64), inside graze margin (2.89)
  dodger.z = -41.5; // Just past rear edge (-41.0)
  const cc1 = evaluateCloseCall(dodger, grazeRock);
  assert.equal(cc1.triggered, true);
  assert.equal(dodger.closeCalls, 1);
  // Idempotent: second frame does NOT double-award
  assert.equal(evaluateCloseCall(dodger, grazeRock).triggered, false);

  // Taking a real hit resets active combo streak
  const hitRock: ObstacleInstance = { ...boulder, id: 204, x: 2.1, z: -41.5, destroyed: false, triggeredHit: false };
  assert.equal(resolveObstacleCollision(dodger, hitRock, DEFAULT_DINO_CONFIG), 'hit');
  assert.equal(dodger.comboCount, 0);
});

test('Step 2: swooping Pterodactyls cycle phases, allow crouch-slide close-calls, and calm on Seismic Roar', () => {
  const ptero: ObstacleInstance = {
    id: 301,
    kind: 'pterodactyl',
    x: 0,
    z: -60,
    width: 3.8,
    height: 2.7,
    depth: 1.8,
    smashable: false,
    destroyed: false,
    phaseOffset: 0,
    cycleDuration: 4.0,
    baseX: 0,
    baseZ: -60,
    moveRange: 0,
    moveSpeed: 0,
    currentPhase: 'idle',
    activeProgress: 0,
    triggeredHit: false,
    calmedTimer: 0,
  };

  stepHazard(ptero, 0.4, 0.016);
  assert.equal(ptero.currentPhase, 'idle');
  stepHazard(ptero, 2.2, 0.016);
  assert.equal(ptero.currentPhase, 'telegraph');
  stepHazard(ptero, 3.2, 0.016);
  assert.equal(ptero.currentPhase, 'active');

  // Crouching slides cleanly underneath active swoop and earns a Close-Call once past
  const slider = createInitialPlayerState();
  slider.x = 0;
  slider.z = -60;
  slider.crouching = true;
  assert.equal(resolveObstacleCollision(slider, ptero, DEFAULT_DINO_CONFIG), 'none');
  slider.z = -61.2;
  const cc = evaluateCloseCall(slider, ptero);
  assert.equal(cc.triggered, true);

  // Standing in the active swoop path takes damage
  const stander = createInitialPlayerState();
  stander.x = 0;
  stander.z = -60;
  stander.crouching = false;
  assert.equal(resolveObstacleCollision(stander, ptero, DEFAULT_DINO_CONFIG), 'hit');
  assert.equal(stander.hp, MAX_HP - 1);

  // Seismic Roar calms swooping pterodactyls into idle
  const roarer = createInitialPlayerState();
  roarer.z = -52;
  ptero.triggeredHit = false;
  ptero.currentPhase = 'active';
  const roarRes = applySeismicRoar(roarer, [ptero], 16);
  assert.equal(roarRes.calmedCount, 1);
  assert.equal(ptero.currentPhase, 'idle');
  assert.ok(ptero.calmedTimer > 2.5);
});

test('Step 2: Alpha T-Rex boss chase emerges, pressures stumbles, deflects on Fury/Shield, bites, and awards escape bonus', () => {
  // Verify non-Boss Zones 3, 6, 9, 12, 14 have Alpha T-Rex chase segments and pterodactyl zones work cleanly
  for (const idx of [2, 5, 8, 11, 13]) {
    const layout = generateLevelLayout(idx);
    assert.ok(layout.alphaChase !== null, `Zone ${idx + 1} should include an Alpha T-Rex chase`);
    assert.ok(layout.alphaChase!.startZ > layout.alphaChase!.endZ);
  }
  for (const idx of [2, 4, 6, 8, 9, 11, 14]) {
    assert.ok(LEVELS[idx].allowedObstacles.includes('pterodactyl'), `Zone ${idx + 1} should allow pterodactyls`);
  }

  const chase = createAlphaChaseState({ startZ: -100, endZ: -250 });
  assert.ok(chase !== null);
  const player = createInitialPlayerState();
  player.z = -80;
  assert.equal(stepAlphaChase(chase, player, DEFAULT_DINO_CONFIG, 0.1), 'none');
  assert.equal(chase!.active, false);

  // Crossing startZ triggers Alpha emergence
  player.z = -102;
  assert.equal(stepAlphaChase(chase, player, DEFAULT_DINO_CONFIG, 0.1), 'started');
  assert.equal(chase!.active, true);

  // Turbo widens gap; mud slow narrows gap dramatically
  const gapAtStart = chase!.gapMeters;
  player.turboTimer = 2.0;
  stepAlphaChase(chase, player, DEFAULT_DINO_CONFIG, 0.5);
  assert.ok(chase!.gapMeters > gapAtStart, 'Turbo boost should widen gap from Alpha T-Rex');

  player.turboTimer = 0;
  player.mudSlowTimer = 2.0;
  const gapBeforeMud = chase!.gapMeters;
  stepAlphaChase(chase, player, DEFAULT_DINO_CONFIG, 0.5);
  assert.ok(chase!.gapMeters < gapBeforeMud, 'Mud slow should allow Alpha T-Rex to close in');

  // Close-range lunge bites unprotected player and resets combo
  player.mudSlowTimer = 0;
  player.comboCount = 6;
  player.invulnTimer = 0;
  chase!.gapMeters = 2.2;
  chase!.snapCooldown = 0;
  assert.equal(stepAlphaChase(chase, player, DEFAULT_DINO_CONFIG, 0.05), 'bitten');
  assert.equal(player.hp, MAX_HP - 1);
  assert.equal(player.comboCount, 0);

  // Close-range lunge is deflected cleanly while Jurassic Fury is active
  player.furyTimer = 4.0;
  player.invulnTimer = 0;
  chase!.gapMeters = 2.05;
  chase!.snapCooldown = 0;
  const hpBeforeDeflect = player.hp;
  assert.equal(stepAlphaChase(chase, player, DEFAULT_DINO_CONFIG, 0.05), 'deflected');
  assert.equal(player.hp, hpBeforeDeflect);

  // Close-range lunge is also deflected by active Amber Shield (consuming 1 charge)
  player.furyTimer = 0;
  player.shieldCharges = 2;
  player.abilityActiveTimer = 3.0;
  chase!.gapMeters = 2.2;
  chase!.snapCooldown = 0;
  const shieldCfg = { ...DEFAULT_DINO_CONFIG, abilityId: 'shield' as const };
  assert.equal(stepAlphaChase(chase, player, shieldCfg, 0.05), 'deflected');
  assert.equal(player.hp, hpBeforeDeflect);
  assert.equal(player.shieldCharges, 1);

  // Crossing endZ completes chase and awards +250 escape bonus
  player.furyTimer = 0;
  player.z = -252;
  const scoreBeforeEscape = player.score;
  assert.equal(stepAlphaChase(chase, player, DEFAULT_DINO_CONFIG, 0.05), 'escaped');
  assert.equal(chase!.completed, true);
  assert.ok(player.score >= scoreBeforeEscape + 250);
});

test('Step 3: every Jurassic biome maps to valid dynamic weather physics and ambient 3D wildlife', () => {
  const weatherVariety = new Set<string>();

  for (const level of LEVELS) {
    const atmo = getBiomeAtmosphere(level.ambientProfile);
    weatherVariety.add(atmo.weather);

    assert.ok(atmo.particleCount >= 50 && atmo.particleCount <= 100);
    assert.ok(Number.isFinite(atmo.fallSpeed) && atmo.fallSpeed !== 0);
    assert.ok(Number.isFinite(atmo.windX));
    assert.equal(atmo.particleScale.length, 3);
    assert.ok(atmo.particleScale.every((s) => Number.isFinite(s) && s > 0));
    assert.ok(atmo.brachiosaurCount >= 0 && atmo.brachiosaurCount <= 6);
    assert.ok(atmo.skyFlockCount >= 3 && atmo.skyFlockCount <= 10);
    assert.match(atmo.particleColor, /^#[0-9a-f]{6}$/i);
    assert.match(atmo.fireflyColor, /^#[0-9a-f]{6}$/i);
  }

  // Ensure all 6 weather types (sunPollen, rain, spores, sandDust, ashEmbers, snow) are represented across the 15 zones
  assert.equal(weatherVariety.size, 6);
  assert.equal(getBiomeAtmosphere('glacierTundra').weather, 'snow');
  assert.equal(getBiomeAtmosphere('deepForest').weather, 'rain');
  assert.ok(getBiomeAtmosphere('deepForest').fallSpeed > 10, 'Tropical rain should fall downward briskly');
  assert.equal(getBiomeAtmosphere('volcanicAsh').weather, 'ashEmbers');
  assert.ok(getBiomeAtmosphere('volcanicAsh').fallSpeed < 0, 'Volcanic embers should drift upward');
  assert.equal(getBiomeAtmosphere('crystalCavern').brachiosaurCount, 0, 'Cavern interior should omit outdoor Brachiosaurs');
});

test('Step 4: Amber wallet banking, species/color unlocks, Lv.1-3 ability upgrades, and legacy save migration', () => {
  // Legacy v1 save without Step 4 fields migrates cleanly and preserves equipped legacy dino
  const legacySave = sanitizeSaveProgress({
    highestUnlockedLevel: 3,
    bestScores: { 0: 1500, 1: 1800 },
    bestEggs: { 0: 3, 1: 3 },
    dinoConfig: { species: 'trex', colorId: 'obsidian', patternId: 'spots', abilityId: 'roar' },
  });
  assert.equal(legacySave.totalEggsCollected, 6);
  assert.equal(legacySave.amberWallet, 0);
  assert.ok(legacySave.unlockedSpecies.includes('trex'), 'Legacy equipped species must stay unlocked');
  assert.ok(legacySave.unlockedColors.includes('obsidian'), 'Legacy equipped color must stay unlocked');
  assert.equal(legacySave.abilityLevels.roar, 1);

  // Fresh save: cannot buy Stegosaurus (120 Amber) with 0 Amber
  let save = sanitizeSaveProgress(null);
  assert.equal(purchaseSpeciesUnlock(save, 'stegosaurus').purchased, false);

  // Bank amber from runs (even on defeat, amber is kept!)
  save = mergeLevelCompletion(save, 0, 800, 3, true, 150).next;
  save = mergeLevelCompletion(save, 1, 600, 3, false, 200).next;
  assert.equal(save.amberWallet, 350);
  assert.equal(save.totalEggsCollected, 6);

  // Unlock Stegosaurus (120A) -> succeeds, equips, deducts wallet
  const buyStego = purchaseSpeciesUnlock(save, 'stegosaurus');
  assert.equal(buyStego.purchased, true);
  save = buyStego.next;
  assert.equal(save.amberWallet, 230);
  assert.equal(save.dinoConfig.species, 'stegosaurus');
  assert.ok(save.unlockedSpecies.includes('stegosaurus'));

  // Unlock Crimson color (60A)
  const buyColor = purchaseColorUnlock(save, 'crimson');
  assert.equal(buyColor.purchased, true);
  save = buyColor.next;
  assert.equal(save.amberWallet, 170);
  assert.equal(save.dinoConfig.colorId, 'crimson');

  // Upgrade Shield Lv.1 -> Lv.2 (100A), verify insufficient funds for Lv.3 (220A), then bank & reach Lv.3
  const up2 = purchaseAbilityUpgrade(save, 'shield');
  assert.equal(up2.upgraded, true);
  assert.equal(up2.newLevel, 2);
  save = up2.next;
  assert.equal(save.amberWallet, 70);
  assert.equal(purchaseAbilityUpgrade(save, 'shield').upgraded, false);

  save = mergeLevelCompletion(save, 1, 1400, 3, true, 200).next;
  const up3 = purchaseAbilityUpgrade(save, 'shield');
  assert.equal(up3.upgraded, true);
  assert.equal(up3.newLevel, 3);
  save = up3.next;
  // Already MAX Lv.3 -> further upgrade returns false
  assert.equal(purchaseAbilityUpgrade(save, 'shield').upgraded, false);

  // Effective ability stats scale cleanly across Lv.1 -> Lv.2 -> Lv.3
  const lv1 = getEffectiveAbilityMeta('shield', 1);
  const lv2 = getEffectiveAbilityMeta('shield', 2);
  const lv3 = getEffectiveAbilityMeta('shield', 3);
  assert.ok(lv3.cooldown < lv2.cooldown && lv2.cooldown < lv1.cooldown);
  assert.ok(lv3.duration > lv2.duration && lv2.duration > lv1.duration);

  // Lv.3 Amber Shield grants 3 charges instead of 2 in stepPlayerPhysics
  const p = createInitialPlayerState();
  stepPlayerPhysics(
    p,
    { ...IDLE_INPUT, abilityJustPressed: true },
    { ...DEFAULT_DINO_CONFIG, abilityId: 'shield' },
    15,
    0.016,
    [],
    3
  );
  assert.equal(p.shieldCharges, 3);
  assert.equal(p.abilityCooldown, lv3.cooldown);
});

test('Step 5: 3-Star Zone Challenges evaluate cleanly, merge flags monotonically, and sanitize safely', () => {
  // Defeat earns 0 stars regardless of eggs or combo
  const loss = evaluateZoneStars(false, 3, 0, 15);
  assert.equal(loss.stars, 0);
  assert.deepEqual(loss.flags, [false, false, false]);

  // Victory with 2 eggs and 1 hit + low combo -> 1 star
  const s1 = evaluateZoneStars(true, 2, 1, 4);
  assert.equal(s1.stars, 1);
  assert.deepEqual(s1.flags, [true, false, false]);

  // Victory with 3 eggs and 1 hit + combo 10 -> all 3 stars!
  const s3Combo = evaluateZoneStars(true, 3, 1, 10);
  assert.equal(s3Combo.stars, 3);
  assert.deepEqual(s3Combo.flags, [true, true, true]);

  // Victory with 1 egg and 0 damage -> 2 stars (flag 0 + flag 2)
  const s2Flawless = evaluateZoneStars(true, 1, 0, 2);
  assert.equal(s2Flawless.stars, 2);
  assert.deepEqual(s2Flawless.flags, [true, false, true]);

  // Monotonic flag merging across separate runs: Run 1 gets 3 eggs (with damage), Run 2 gets 0 damage (with 1 egg) -> Zone has ALL 3 stars!
  let save = sanitizeSaveProgress(null);
  const run1 = mergeLevelCompletion(save, 0, 1200, 3, true, 20, 2, 4);
  assert.equal(run1.starsEarned, 2);
  save = run1.next;
  assert.equal(save.bestStars[0], 2);

  const run2 = mergeLevelCompletion(save, 0, 1100, 1, true, 15, 0, 3);
  assert.equal(run2.starsEarned, 2);
  save = run2.next;
  assert.equal(save.bestStars[0], 3, 'Monotonic OR merge should grant all 3 stars across runs');
  assert.deepEqual(save.bestStarFlags[0], [true, true, true]);
  assert.equal(getTotalStars(save), 3);

  // Sanitization rejects malformed star maps and upgrades legacy completed zones gracefully
  const legacyCompleted = sanitizeSaveProgress({
    highestUnlockedLevel: 2,
    bestEggs: { 0: 3, 1: 1 },
    bestStarFlags: { 99: [true, true, true], 0: 'bad' },
  });
  assert.equal(legacyCompleted.bestStars[0], 2);
  assert.equal(legacyCompleted.bestStars[1], 1);
  assert.equal(legacyCompleted.bestStarFlags[99], undefined);
});

test('Step 6: rare power-ups apply effects, absorb hits via Crystal Shield, decay cleanly, and stream deterministic Endless sectors', () => {
  // 1) Rare Power-up effects: Magnet, Crystal Shield, Slow-Mo, and Amber Heart (heal + full-HP bonus)
  const p = createInitialPlayerState();
  const magFx = applyPowerupPickup(p, 'powerupMagnet');
  assert.equal(p.magnetTimer, POWERUP_MAGNET_DURATION);
  assert.ok(magFx.label.includes('Calamita'));

  const slowFx = applyPowerupPickup(p, 'powerupSlowMo');
  assert.equal(p.slowMoTimer, POWERUP_SLOWMO_DURATION);
  assert.ok(slowFx.label.includes('Rallentatore'));

  // Crystal Shield grants 1 hit (capped at 2) and absorbs both obstacle hits and Alpha T-Rex lunges
  applyPowerupPickup(p, 'powerupShield');
  assert.equal(p.crystalShieldHits, 1);
  applyPowerupPickup(p, 'powerupShield');
  assert.equal(p.crystalShieldHits, 2);
  applyPowerupPickup(p, 'powerupShield');
  assert.equal(p.crystalShieldHits, 2, 'Crystal Shield charges should cap at 2');

  const rock: ObstacleInstance = {
    id: 601,
    kind: 'boulder',
    x: 0,
    z: -30,
    width: 2.3,
    height: 1.7,
    depth: 2.0,
    smashable: true,
    destroyed: false,
    phaseOffset: 0,
    cycleDuration: 4,
    baseX: 0,
    baseZ: -30,
    moveRange: 0,
    moveSpeed: 0,
    currentPhase: 'active',
    activeProgress: 0,
    triggeredHit: false,
    calmedTimer: 0,
  };
  p.x = 0;
  p.z = -30;
  p.hp = MAX_HP;
  assert.equal(resolveObstacleCollision(p, rock, DEFAULT_DINO_CONFIG), 'shielded');
  assert.equal(p.hp, MAX_HP);
  assert.equal(p.crystalShieldHits, 1);
  assert.equal(rock.destroyed, true);

  // Remaining Crystal Shield hit deflects Alpha T-Rex bite without losing HP
  const chase = createAlphaChaseState({ startZ: -100, endZ: -250 })!;
  p.z = -110;
  p.invulnTimer = 0;
  stepAlphaChase(chase, p, DEFAULT_DINO_CONFIG, 0.05); // start chase
  chase.gapMeters = 2.15;
  chase.snapCooldown = 0;
  assert.equal(stepAlphaChase(chase, p, DEFAULT_DINO_CONFIG, 0.05), 'deflected');
  assert.equal(p.hp, MAX_HP);
  assert.equal(p.crystalShieldHits, 0);

  // Amber Heart heals when damaged, or grants +150 bonus score when already at MAX_HP
  p.hp = MAX_HP - 1;
  const healFx = applyPowerupPickup(p, 'powerupHeart');
  assert.equal(p.hp, MAX_HP);
  assert.equal(healFx.healed, true);

  const scoreBeforeFullHeart = p.score;
  const fullHeartFx = applyPowerupPickup(p, 'powerupHeart');
  assert.equal(p.hp, MAX_HP);
  assert.equal(fullHeartFx.healed, false);
  assert.ok(p.score >= scoreBeforeFullHeart + 150);
  assert.ok(fullHeartFx.label.includes('+150'));

  // Power-up timers decay cleanly in stepPlayerPhysics
  stepPlayerPhysics(p, IDLE_INPUT, DEFAULT_DINO_CONFIG, 15, 2.0);
  assert.ok(p.magnetTimer < POWERUP_MAGNET_DURATION && p.magnetTimer > 0);
  assert.ok(p.slowMoTimer < POWERUP_SLOWMO_DURATION && p.slowMoTimer > 0);

  // 2) Campaign levels include rare power-ups
  for (let i = 0; i < LEVELS.length; i++) {
    const layout = generateLevelLayout(i);
    const powerups = layout.pickups.filter((pk) => pk.kind.startsWith('powerup'));
    assert.ok(powerups.length >= 2, `Campaign Zone ${i + 1} should include at least 2 rare power-ups`);
  }

  // 3) Endless Mode chunk generator: deterministic, safe start on chunk 0, speed ramp, periodic Alpha T-Rex
  const chunk0A = generateEndlessChunk(0, 0);
  const chunk0B = generateEndlessChunk(0, 0);
  assert.deepEqual(chunk0A.obstacles.map((o) => o.z), chunk0B.obstacles.map((o) => o.z));
  assert.equal(chunk0A.level.length, ENDLESS_CHUNK_LENGTH);
  assert.ok(
    chunk0A.obstacles.every((o) => o.z <= -SAFE_START_DISTANCE),
    'Endless Sector 1 must respect safe start distance'
  );
  assert.equal(chunk0A.alphaChase, null, 'Sector 1 should let player warm up without Alpha T-Rex');

  const chunk1 = generateEndlessChunk(1, -ENDLESS_CHUNK_LENGTH);
  const chunk3 = generateEndlessChunk(3, -3 * ENDLESS_CHUNK_LENGTH);
  assert.ok(chunk1.level.baseSpeed > chunk0A.level.baseSpeed, 'Endless speed should ramp across sectors');
  assert.ok(chunk3.level.baseSpeed > chunk1.level.baseSpeed);
  assert.ok(chunk1.alphaChase !== null, 'Sector 2 (chunkIndex 1) should spawn an Alpha T-Rex chase');
  assert.ok(
    chunk1.pickups.filter((pk) => pk.kind.startsWith('powerup')).length >= 2,
    'Endless sectors should spawn rare power-ups'
  );

  // 4) Endless progress persistence & monotonic record updates
  let save = sanitizeSaveProgress(null);
  assert.equal(save.endlessBestDistance, 0);
  assert.equal(save.endlessBestScore, 0);

  const r1 = mergeEndlessRun(save, 1850, 420, 35);
  assert.equal(r1.isNewBestScore, true);
  assert.equal(r1.isNewBestDistance, true);
  save = r1.next;
  assert.equal(save.endlessBestScore, 1850);
  assert.equal(save.endlessBestDistance, 420);
  assert.equal(save.amberWallet, 35);

  // Lower run keeps previous bests while still banking amber
  const r2 = mergeEndlessRun(save, 900, 210, 15);
  assert.equal(r2.isNewBestScore, false);
  assert.equal(r2.isNewBestDistance, false);
  save = r2.next;
  assert.equal(save.endlessBestScore, 1850);
  assert.equal(save.endlessBestDistance, 420);
  assert.equal(save.amberWallet, 50);
});

test('Alpha T-Rex chase framing keeps camera sightline unobstructed to player, obstacles, and gems across all lanes', () => {
  const playerPositions = [-6.4, -3.2, 0, 3.2, 6.4];
  const gaps = [2.3, 2.8, 4.5, 7.5, 9.2, 12.5];

  for (const px of playerPositions) {
    let flank: -1 | 1 = -1;
    for (const gap of gaps) {
      const f = computeAlphaChaseFraming(px, gap, flank);
      flank = f.flankSide;

      // 1. Camera sits well behind Alpha T-Rex (never letting body or tail clip camera lens)
      const camZ = 8.1 + f.cameraBackZ;
      const camY = 4.65 + f.cameraLiftY;
      assert.ok(
        camZ - f.visualGapZ >= 4.0,
        `Alpha at visualGapZ=${f.visualGapZ} must stay >= 4.0m in front of camera at camZ=${camZ}`
      );

      // 2. Camera-to-obstacle sightline (obstacle 10m ahead at y=1.0) clears scaled Alpha head height
      const obsZ = -10;
      const obsY = 1.0;
      const t = (f.visualGapZ - obsZ) / (camZ - obsZ);
      const sightlineYAtAlpha = obsY + (camY - obsY) * t;
      const alphaMaxHeadY = 3.65 * f.alphaScale;
      assert.ok(
        sightlineYAtAlpha - alphaMaxHeadY > 1.2,
        `Obstacle sightline (${sightlineYAtAlpha.toFixed(2)}m) must clearly overlook Alpha head (${alphaMaxHeadY.toFixed(2)}m)`
      );

      // 3. Flank offset stays inside trail bounds and avoids dead-center occlusion of the player
      assert.ok(Math.abs(f.targetAlphaX) <= 6.91, 'Alpha flank position must stay within trail bounds');
      assert.ok(
        Math.abs(f.targetAlphaX - px) >= 1.65,
        `Alpha X (${f.targetAlphaX}) must flank laterally away from player X (${px}) so player stays visible`
      );
    }
  }
});

test('Zones 5, 10, and 15 spawn Boss Encounters with clear duel corridors and all 3 eggs placed before the Boss', () => {
  const bossZones: [number, keyof typeof BOSS_ENCOUNTER_TEMPLATES][] = [
    [4, 'ankyloCanyon'],
    [9, 'carnoMagma'],
    [14, 'spinoMeteor'],
  ];

  for (const [idx, expectedBoss] of bossZones) {
    const layout = generateLevelLayout(idx);
    assert.ok(layout.bossEncounter !== null, `Zone ${idx + 1} must include a Boss Encounter`);
    assert.equal(layout.bossEncounter!.bossId, expectedBoss);
    assert.equal(layout.alphaChase, null, `Boss Zone ${idx + 1} should not overlap an Alpha T-Rex chase`);

    const bossStartZ = layout.bossEncounter!.startZ;
    // All obstacles stay strictly before the Boss arena corridor so duel sightlines stay clean
    for (const obs of layout.obstacles) {
      assert.ok(
        obs.z > bossStartZ + 5,
        `Boss Zone ${idx + 1} obstacle at z=${obs.z} must stay before Boss startZ=${bossStartZ}`
      );
    }
    const eggs = layout.pickups.filter((p) => p.kind === 'egg');
    assert.equal(eggs.length, 3);
    for (const egg of eggs) {
      assert.ok(
        egg.z > bossStartZ + 5,
        `Boss Zone ${idx + 1} egg at z=${egg.z} must be collectible before Boss arena`
      );
    }
  }
});

test('Boss Duel state machine handles frontal positioning, safe-lane Amber Orbs, Ability/Fury strikes, wave dodges, phases, and KO rewards', () => {
  const layout = generateLevelLayout(14); // Zone 15 Super Boss: Spinosaurus Alfa (9 HP, 3 phases)
  const boss = createBossDuelState(layout.bossEncounter);
  assert.ok(boss !== null);
  assert.equal(boss!.hp, 9);
  assert.equal(boss!.config.phases, 3);

  const sim = createInitialPlayerState();
  sim.vz = -20;

  // Before startZ, Boss remains idle
  sim.z = boss!.config.startZ + 25;
  assert.equal(stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.1).started, false);
  assert.equal(boss!.active, false);

  // Crossing startZ triggers Boss intro with Boss positioned strictly AHEAD of player (bossZ < sim.z)
  sim.z = boss!.config.startZ - 2;
  const introEv = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.05);
  assert.equal(introEv.started, true);
  assert.equal(boss!.active, true);
  assert.ok(boss!.bossZ < sim.z, 'Boss must stay ahead of player so sightlines remain 100% open');

  // Step through intro -> telegraph -> spawn attack + guaranteed safe-lane Energetic Amber Orb
  let sawTelegraph = false;
  for (let i = 0; i < 40; i++) {
    sim.z -= 0.8;
    const ev = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.05);
    if (ev.telegraphStarted) {
      sawTelegraph = true;
      break;
    }
  }
  assert.equal(sawTelegraph, true, 'Boss should transition from intro into a telegraphed attack');
  assert.ok(boss!.attacks.length >= 1, 'Telegraph should spawn an attack instance');
  assert.ok(boss!.orbs.length >= 1, 'Telegraph should spawn at least 1 safe-lane Energetic Amber Orb');

  // Collecting the Energetic Amber Orb launches a homing counter-shot that damages the Boss!
  const orb = boss!.orbs[0];
  sim.x = orb.x;
  sim.z = orb.z;
  const collectEv = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.02);
  assert.equal(collectEv.orbCollected, true);
  assert.equal(boss!.shots.length, 1);

  let bossWasHit = false;
  for (let i = 0; i < 15; i++) {
    const ev = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.05);
    if (ev.bossHit) {
      bossWasHit = true;
      break;
    }
  }
  assert.equal(bossWasHit, true, 'Homing orb counter-shot should impact Boss');
  assert.equal(boss!.hp, 8);

  // Ability counter-strike deals 1 HP, Jurassic Fury counter-strike deals 2 HP!
  const abStrike = triggerBossAbilityStrike(boss, sim, false);
  assert.equal(abStrike.fired, true);
  assert.equal(abStrike.damage, 1);
  // Cooldown prevents spamming ability strike immediately
  assert.equal(triggerBossAbilityStrike(boss, sim, false).fired, false);

  const furyStrike = triggerBossAbilityStrike(boss, sim, true);
  assert.equal(furyStrike.fired, true);
  assert.equal(furyStrike.damage, 2);

  for (let i = 0; i < 15; i++) {
    stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.05);
  }
  assert.equal(boss!.hp, 5, 'Ability (1) + Fury (2) strikes should reduce Boss HP from 8 to 5');
  assert.equal(boss!.phase, 2, 'Dropping HP from 9 to 5 should escalate Super Boss to Phase 2');

  // Test Shockwave dodge by jumping & Sail Sweep dodge by sliding!
  boss!.attacks = [
    {
      id: 9001,
      kind: 'shockwave',
      lanes: [],
      z: sim.z - 0.1,
      telegraphTimer: 0,
      telegraphDuration: 0.8,
      active: true,
      resolved: false,
      hitPlayer: false,
      requiresJump: true,
    },
  ];
  sim.y = 1.4; // Jumping clears shockwave!
  const jumpDodgeEv = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.016);
  assert.equal(jumpDodgeEv.dodgedWave, true);
  assert.equal(jumpDodgeEv.playerHit, false);

  boss!.attacks = [
    {
      id: 9002,
      kind: 'sailSweep',
      lanes: [],
      z: sim.z - 0.1,
      telegraphTimer: 0,
      telegraphDuration: 0.8,
      active: true,
      resolved: false,
      hitPlayer: false,
      requiresSlide: true,
    },
  ];
  sim.y = 0;
  sim.crouching = true;
  sim.slideTimer = 0.5;
  const slideDodgeEv = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.016);
  assert.equal(slideDodgeEv.dodgedWave, true);
  assert.equal(slideDodgeEv.playerHit, false);

  // Finish off the Super Boss with Fury strikes -> KO!
  while (!boss!.defeated) {
    triggerBossAbilityStrike(boss, sim, true);
    for (let i = 0; i < 10 && !boss!.defeated; i++) {
      stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.05);
    }
  }
  assert.equal(boss!.defeated, true);
  assert.equal(boss!.hp, 0);

  // Defeating Zone 15 Super Boss unlocks Starlight skin + Spinosaurus species + full 600 Amber bounty!
  const initialSave = sanitizeSaveProgress({ highestUnlockedLevel: 14 });
  assert.equal(purchaseSpeciesUnlock(initialSave, 'spinosaurus').purchased, false);
  const firstClear = mergeLevelCompletion(
    initialSave,
    14,
    5200,
    3,
    true,
    40,
    0,
    12,
    'spinoMeteor'
  );
  assert.equal(firstClear.bossFirstKill, true);
  assert.equal(firstClear.bossBonusAmber, 600);
  assert.ok(firstClear.next.defeatedBosses.includes('spinoMeteor'));
  assert.ok(firstClear.next.unlockedColors.includes('starlight'));
  assert.ok(firstClear.next.unlockedSpecies.includes('spinosaurus'));
  assert.equal(firstClear.next.amberWallet, 640);
  assert.equal(firstClear.bossUnlockedRewards.length, 2);

  // Repeat kill awards 40% Amber bounty (240) without duplicating unlocks
  const repeatClear = mergeLevelCompletion(
    firstClear.next,
    14,
    5400,
    3,
    true,
    20,
    0,
    14,
    'spinoMeteor'
  );
  assert.equal(repeatClear.bossFirstKill, false);
  assert.equal(repeatClear.bossBonusAmber, 240);
  assert.equal(repeatClear.bossUnlockedRewards.length, 0);
  assert.equal(repeatClear.next.amberWallet, 640 + 20 + 240);
});

test('Audit Regression: Boss waves resist high-speed tunneling, airborne sailSweep never false-clears, and KO clears active shots', () => {
  const z15 = generateLevelLayout(14);
  const boss = createBossDuelState(z15.bossEncounter)!;
  const sim = createInitialPlayerState();
  sim.z = z15.bossEncounter!.startZ - 2;
  stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.016);
  assert.equal(boss.active, true);

  // 1) High-speed tunneling check: player running at Fury speed (-32 m/s) while phase-3 shockwave sweeps at +21.1 m/s
  // In a single dt=0.05 frame, relative closing distance is ~2.65m (> 2.4m static window), yet swept check MUST detect it!
  boss.phase = 3;
  sim.vz = -32;
  sim.z = -500;
  sim.y = 0; // grounded -> should get hit
  sim.invulnTimer = 0;
  sim.furyTimer = 0;
  boss.attacks = [
    {
      id: 9501,
      kind: 'shockwave',
      lanes: [],
      z: sim.z + 0.3, // 1.3m ahead of prevSimZ (-498.4) and ends 1.35m behind sim.z (-500) -> pure single-tick tunnel
      telegraphTimer: 0,
      telegraphDuration: 0.7,
      active: true,
      resolved: false,
      hitPlayer: false,
      requiresJump: true,
    },
  ];
  const hpBefore = sim.hp;
  // Simulate player having just moved from sim.z + 1.6 to sim.z during this tick
  const tunnelEv = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.05);
  assert.equal(tunnelEv.playerHit, true, 'High-speed shockwave must not tunnel past grounded player');
  assert.equal(sim.hp, hpBefore - 1);

  // 2) Airborne fast-fall with slideTimer > 0 (y = 1.9, crouching = false) MUST NOT clear sailSweep
  sim.invulnTimer = 0;
  sim.y = 1.9;
  sim.crouching = false;
  sim.slideTimer = 0.35;
  boss.attacks = [
    {
      id: 9502,
      kind: 'sailSweep',
      lanes: [],
      z: sim.z - 0.2,
      telegraphTimer: 0,
      telegraphDuration: 0.7,
      active: true,
      resolved: false,
      hitPlayer: false,
      requiresSlide: true,
    },
  ];
  const hpBeforeAirSweep = sim.hp;
  const airSweepEv = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.016);
  assert.equal(airSweepEv.dodgedWave, false, 'Airborne player at y=1.9 must not falsely clear sailSweep');
  assert.equal(airSweepEv.playerHit, true);
  assert.equal(sim.hp, hpBeforeAirSweep - 1);

  // 3) Boss KO with multiple shots in flight clears boss.shots cleanly so nothing freezes in mid-air
  boss.hp = 1;
  boss.shots = [
    { id: 1, x: 0, y: 1.5, z: sim.z - 14, targetZ: boss.bossZ, progress: 0.98, damage: 1, colorHex: '#fbbf24' },
    { id: 2, x: 1, y: 1.5, z: sim.z - 2, targetZ: boss.bossZ, progress: 0.2, damage: 1, colorHex: '#38bdf8' },
  ];
  const koEv = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.05);
  assert.equal(koEv.defeated, true);
  assert.equal(boss.shots.length, 0, 'All remaining counter-shots must clear immediately on Boss KO');
});

test('Audit Regression: save mergers guard against NaN/negative values and sanitizeSaveProgress syncs defeated Boss rewards', () => {
  const base = mergeLevelCompletion(sanitizeSaveProgress(null), 0, 1400, 2, true, 50, 0, 8).next;
  // Passing NaN / Infinity / negative values must NEVER poison saved bests or wallet
  const badCampaign = mergeLevelCompletion(base, 0, Number.NaN, Number.POSITIVE_INFINITY, true, Number.NaN, -3, Number.NaN);
  assert.equal(badCampaign.next.bestScores[0], 1400);
  assert.equal(badCampaign.next.bestEggs[0], 2);
  assert.equal(badCampaign.next.amberWallet, 50);

  const endlessBase = mergeEndlessRun(base, 2200, 540, 35).next;
  const badEndless = mergeEndlessRun(endlessBase, Number.NaN, Number.POSITIVE_INFINITY, -100);
  assert.equal(badEndless.next.endlessBestScore, 2200);
  assert.equal(badEndless.next.endlessBestDistance, 540);
  assert.equal(badEndless.next.amberWallet, 85);

  // Legacy/partial save listing defeatedBosses without unlockedColors/Species must auto-sync rewards
  const synced = sanitizeSaveProgress({
    defeatedBosses: ['ankyloCanyon', 'spinoMeteor'],
    unlockedColors: ['emerald'],
    unlockedSpecies: ['raptor'],
  });
  assert.ok(
    synced.unlockedColors.includes(BOSS_ENCOUNTER_TEMPLATES.ankyloCanyon.rewardColorId!),
    'Defeated Zone 5 Boss must auto-unlock its reward color',
  );
  assert.ok(
    synced.unlockedColors.includes(BOSS_ENCOUNTER_TEMPLATES.spinoMeteor.rewardColorId!),
    'Defeated Zone 15 Boss must auto-unlock its reward color',
  );
  assert.ok(
    synced.unlockedSpecies.includes(BOSS_ENCOUNTER_TEMPLATES.spinoMeteor.rewardSpeciesId!),
    'Defeated Zone 15 Boss must auto-unlock its reward species',
  );
});

test('Audit Regression: Endless Mode bridge styles match new Zones 11-15 biome landmarks', () => {
  // Chunk 10 = Zone 11 (glacier -> crystalWalk), Chunk 12 = Zone 13 (ruins -> stoneRidge),
  // Chunk 13 = Zone 14 (fossils -> stoneRidge), Chunk 14 = Zone 15 (meteor -> crystalWalk)
  const glacierChunk = generateEndlessChunk(10, -1800);
  const ruinsChunk = generateEndlessChunk(12, -2160);
  const fossilChunk = generateEndlessChunk(13, -2340);
  const meteorChunk = generateEndlessChunk(14, -2520);

  assert.equal(glacierChunk.elevatedPaths[0].style, 'crystalWalk');
  assert.equal(ruinsChunk.elevatedPaths[0].style, 'stoneRidge');
  assert.equal(fossilChunk.elevatedPaths[0].style, 'stoneRidge');
  assert.equal(meteorChunk.elevatedPaths[0].style, 'crystalWalk');
});

test('Block 2: Zone 10 Boss (carnoMagma) exercises flameLanes, hornCharge, shockwave across Phases 1-2, deflections, Magnet radius, and defeat never awards Boss trophies', () => {
  const z10 = generateLevelLayout(9); // Zone 10: Carnotauro Magmatico (6 HP, 2 phases)
  const boss = createBossDuelState(z10.bossEncounter)!;
  assert.equal(boss.config.bossId, 'carnoMagma');
  assert.equal(boss.hp, 6);
  assert.equal(boss.config.phases, 2);

  const sim = createInitialPlayerState();
  sim.vz = -19;
  sim.z = boss.config.startZ - 2;
  assert.equal(stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.05).started, true);

  // Collect attack kinds observed in Phase 1 (flameLanes + hornCharge)
  const phase1Kinds = new Set<string>();
  for (let i = 0; i < 180 && phase1Kinds.size < 2; i++) {
    sim.z -= 0.9;
    sim.invulnTimer = 0.5;
    const ev = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.05);
    if (ev.telegraphStarted && boss.attacks.length > 0) {
      phase1Kinds.add(boss.attacks[boss.attacks.length - 1].kind);
    }
  }
  assert.ok(phase1Kinds.has('flameLanes'), 'Carnotaurus Phase 1 must trigger flameLanes');
  assert.ok(phase1Kinds.has('hornCharge'), 'Carnotaurus Phase 1 must trigger hornCharge');

  // Lane attack hits player in danger lane, and Crystal Shield deflects it cleanly without HP loss
  sim.invulnTimer = 0;
  sim.crystalShieldHits = 1;
  sim.hp = MAX_HP;
  sim.x = 0;
  boss.attacks = [
    {
      id: 9601,
      kind: 'hornCharge',
      lanes: [0, 3],
      z: sim.z - 0.3,
      telegraphTimer: 0,
      telegraphDuration: 0.8,
      active: true,
      resolved: false,
      hitPlayer: false,
      requiresJump: false,
      requiresSlide: false,
    },
  ];
  const shieldEv = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.016);
  assert.equal(shieldEv.playerDeflected, true, 'Crystal Shield must deflect Carnotaurus hornCharge');
  assert.equal(shieldEv.playerHit, false);
  assert.equal(sim.hp, MAX_HP);
  assert.equal(sim.crystalShieldHits, 0);

  // Standing in a safe lane avoids flameLanes damage completely
  sim.x = -6;
  boss.attacks = [
    {
      id: 9602,
      kind: 'flameLanes',
      lanes: [0, 3, 6],
      z: sim.z - 0.2,
      telegraphTimer: 0,
      telegraphDuration: 0.8,
      active: true,
      resolved: false,
      hitPlayer: false,
      requiresJump: false,
      requiresSlide: false,
    },
  ];
  const safeLaneEv = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.016);
  assert.equal(safeLaneEv.playerHit, false);
  assert.equal(sim.hp, MAX_HP);

  // Magnet power-up widens Amber Orb pickup radius so off-center orbs (2.6m away) still launch counter-shots
  sim.x = 0;
  sim.magnetTimer = 4.0;
  boss.orbs = [
    { id: 9603, x: 2.6, y: 1.05, z: sim.z - 0.5, collected: false },
  ];
  const magOrbEv = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.016);
  assert.equal(magOrbEv.orbCollected, true, 'Active Magnet must capture Energetic Amber Orb within 3.2m');

  // Escalate Carnotaurus to Phase 2 (<= 3 HP) and verify Slow-Mo scaled dt + Phase 2 shockwave unlock
  boss.hp = 4;
  boss.abilityStrikeCooldown = 0;
  triggerBossAbilityStrike(boss, sim, true); // 2 damage -> HP 2 -> Phase 2
  let sawPhaseChange = false;
  for (let i = 0; i < 20; i++) {
    const ev = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.05 * SLOWMO_HAZARD_SCALE);
    if (ev.phaseChanged) sawPhaseChange = true;
  }
  assert.equal(sawPhaseChange, true, 'Dropping Carnotaurus to Phase 2 must fire phaseChanged');
  assert.equal(boss.phase, 2);

  // Advance attack cycles in Phase 2 until shockwave ("Onda di Brace") triggers
  const phase2Kinds = new Set<string>();
  for (let i = 0; i < 260 && !phase2Kinds.has('shockwave'); i++) {
    sim.z -= 0.8;
    sim.invulnTimer = 0.5;
    const ev = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, 0.05);
    if (ev.telegraphStarted && boss.attacks.length > 0) {
      phase2Kinds.add(boss.attacks[boss.attacks.length - 1].kind);
    }
  }
  assert.ok(phase2Kinds.has('shockwave'), 'Carnotaurus Phase 2 must unlock shockwave pattern');

  // Defeat during a Boss level (won = false) MUST NEVER register defeatedBosses or unlock Boss rewards!
  const beforeLoss = sanitizeSaveProgress({ highestUnlockedLevel: 9, amberWallet: 100 });
  const lossResult = mergeLevelCompletion(beforeLoss, 9, 950, 2, false, 18, 3, 4, 'carnoMagma');
  assert.equal(lossResult.bossFirstKill, false);
  assert.equal(lossResult.bossBonusAmber, 0);
  assert.equal(lossResult.bossUnlockedRewards.length, 0);
  assert.equal(lossResult.next.defeatedBosses.includes('carnoMagma'), false);
  assert.equal(lossResult.next.unlockedColors.includes('magmaCore'), false);
  assert.equal(lossResult.next.amberWallet, 118, 'Defeat still banks collected run amber without Boss bounty');
});

test('Block 2: bossRequired shop locks resist 9999 amber, getEffectiveAbilityMeta clamps 0/4/NaN, resetCombo & stepPlayerPhysics handle dt extremes', () => {
  // 1) Rich save with 9999 amber & 45 eggs still CANNOT purchase bossRequired species or skins before KO
  const richSave = sanitizeSaveProgress({
    amberWallet: 9999,
    totalEggsCollected: 45,
    defeatedBosses: [],
  });
  assert.equal(canUnlockSpecies(richSave, 'spinosaurus'), false);
  assert.equal(purchaseSpeciesUnlock(richSave, 'spinosaurus').purchased, false);
  for (const bossColor of ['bronzeArmor', 'magmaCore', 'starlight'] as const) {
    assert.equal(canUnlockColor(richSave, bossColor), false);
    const attempt = purchaseColorUnlock(richSave, bossColor);
    assert.equal(attempt.purchased, false, `Boss-locked color "${bossColor}" must reject purchase before KO`);
    assert.equal(attempt.next.amberWallet, 9999);
  }

  // Once the required Boss is in defeatedBosses, claiming the unlock succeeds for 0 amber
  const bossDone = {
    ...richSave,
    defeatedBosses: ['ankyloCanyon', 'carnoMagma', 'spinoMeteor'] as const,
  };
  const claimColor = purchaseColorUnlock(
    { ...bossDone, defeatedBosses: [...bossDone.defeatedBosses] },
    'bronzeArmor'
  );
  assert.equal(claimColor.purchased, true);
  assert.equal(claimColor.next.amberWallet, 9999, 'Boss reward claim must cost 0 amber');

  const claimSpino = purchaseSpeciesUnlock(claimColor.next, 'spinosaurus');
  assert.equal(claimSpino.purchased, true);
  assert.equal(claimSpino.next.amberWallet, 9999);
  assert.equal(claimSpino.next.dinoConfig.species, 'spinosaurus');

  // 2) getEffectiveAbilityMeta clamps out-of-range (0, -3, 4, 99) and NaN/Infinity cleanly
  const lv1 = getEffectiveAbilityMeta('shield', 1);
  const lv3 = getEffectiveAbilityMeta('shield', 3);
  assert.deepEqual(getEffectiveAbilityMeta('shield', 0), lv1);
  assert.deepEqual(getEffectiveAbilityMeta('shield', -3), lv1);
  assert.deepEqual(getEffectiveAbilityMeta('shield', Number.NaN), lv1);
  assert.deepEqual(getEffectiveAbilityMeta('shield', Number.POSITIVE_INFINITY), lv1);
  assert.deepEqual(getEffectiveAbilityMeta('shield', 4), lv3);
  assert.deepEqual(getEffectiveAbilityMeta('shield', 99), lv3);

  // 3) resetCombo clears combo count and decay timer while preserving run maxCombo
  const sim = createInitialPlayerState();
  for (let i = 0; i < 5; i++) {
    registerComboEvent(sim, 25, 10);
  }
  assert.ok(sim.comboCount === 5 && sim.comboTimer > 0 && getComboMultiplier(sim.comboCount) > 1);
  resetCombo(sim);
  assert.equal(sim.comboCount, 0);
  assert.equal(sim.comboTimer, 0);
  assert.equal(getComboMultiplier(sim.comboCount), 1);
  assert.equal(sim.maxCombo, 5, 'resetCombo must preserve peak maxCombo for 3-star evaluation');

  // 4) stepPlayerPhysics stays numerically stable on dt = 0, negative dt, and huge tab-switch dt spikes
  const zBeforeZero = sim.z;
  stepPlayerPhysics(sim, IDLE_INPUT, DEFAULT_DINO_CONFIG, 16, 0);
  assert.equal(sim.z, zBeforeZero, 'dt=0 must not advance player Z');
  stepPlayerPhysics(sim, IDLE_INPUT, DEFAULT_DINO_CONFIG, 16, -0.2);
  assert.ok(Number.isFinite(sim.x) && Number.isFinite(sim.y) && Number.isFinite(sim.z));
  stepPlayerPhysics(
    sim,
    { ...IDLE_INPUT, moveX: 1, jumpJustPressed: true },
    DEFAULT_DINO_CONFIG,
    18,
    1.0
  );
  assert.ok(Number.isFinite(sim.x) && Number.isFinite(sim.y) && Number.isFinite(sim.z));
  assert.ok(Number.isFinite(sim.vy) && Number.isFinite(sim.vz));
  assert.ok(
    Math.abs(sim.x) <= TRAIL_HALF_WIDTH + 1e-6,
    `Player X (${sim.x}) must remain strictly clamped inside TRAIL_HALF_WIDTH (${TRAIL_HALF_WIDTH}) on dt spike`
  );
});

test('Extended Coverage: ability upgrade costs, Boss phase thresholds, Zone 15 cap & repeat Boss kills, Endless run merging, and seeded RNG determinism', () => {
  // 1) getAbilityUpgradeCost edge values
  assert.equal(getAbilityUpgradeCost(1), 100);
  assert.equal(getAbilityUpgradeCost(2), 220);
  assert.equal(getAbilityUpgradeCost(3), null);
  assert.equal(getAbilityUpgradeCost(0), null);
  assert.equal(getAbilityUpgradeCost(-5), null);
  assert.equal(getAbilityUpgradeCost(Number.NaN), null);

  // 2) getBossDuelPhase boundary transitions (1-phase, 2-phase, and 3-phase Super Boss)
  assert.equal(getBossDuelPhase(1, 1, 2), 1);
  assert.equal(getBossDuelPhase(2, 6, 1), 1);
  assert.equal(getBossDuelPhase(4, 6, 2), 1);
  assert.equal(getBossDuelPhase(3, 6, 2), 2); // exactly 50%
  assert.equal(getBossDuelPhase(0, 6, 2), 2);
  assert.equal(getBossDuelPhase(8, 9, 3), 1); // 89%
  assert.equal(getBossDuelPhase(6, 9, 3), 2); // 66.7% <= 67%
  assert.equal(getBossDuelPhase(3, 9, 3), 3); // 33.3% <= 34%
  assert.equal(getBossDuelPhase(0, 9, 3), 3);

  // 3) mergeLevelCompletion on Zone 15 caps highestUnlockedLevel at 14, awards 40% repeat Boss bounty without duplicating unlocks, and clamps wallet at 999_999
  const baseProgress = sanitizeSaveProgress({
    highestUnlockedLevel: 14,
    amberWallet: 999_950,
    defeatedBosses: ['ankyloCanyon', 'carnoMagma'],
  });
  const firstZ15 = mergeLevelCompletion(
    baseProgress,
    14,
    5400,
    3,
    true,
    120,
    0,
    12,
    'spinoMeteor'
  );
  assert.equal(firstZ15.unlockedNext, false, 'Zone 15 is the final zone and must not unlock Zone 16');
  assert.equal(firstZ15.next.highestUnlockedLevel, 14);
  assert.equal(firstZ15.bossFirstKill, true);
  assert.equal(firstZ15.bossBonusAmber, BOSS_ENCOUNTER_TEMPLATES.spinoMeteor.rewardAmber);
  assert.equal(firstZ15.starsEarned, 3);
  assert.equal(firstZ15.next.amberWallet, 999_999, 'Amber wallet must cap cleanly at 999_999');
  assert.ok(firstZ15.next.unlockedSpecies.includes('spinosaurus'));
  assert.ok(firstZ15.next.unlockedColors.includes('starlight'));

  // Repeat kill of Zone 15 Boss gives 40% bounty and does NOT duplicate defeatedBosses/skins/species
  const repeatZ15 = mergeLevelCompletion(
    { ...firstZ15.next, amberWallet: 500 },
    14,
    4200,
    1,
    true,
    50,
    1,
    4,
    'spinoMeteor'
  );
  assert.equal(repeatZ15.bossFirstKill, false);
  assert.equal(
    repeatZ15.bossBonusAmber,
    Math.round(BOSS_ENCOUNTER_TEMPLATES.spinoMeteor.rewardAmber * 0.4)
  );
  assert.equal(repeatZ15.bossUnlockedRewards.length, 0);
  assert.equal(
    repeatZ15.next.defeatedBosses.filter((id) => id === 'spinoMeteor').length,
    1
  );
  assert.equal(
    repeatZ15.next.bestStars[14],
    3,
    'Previously earned 3 stars on Zone 15 must persist monotonically'
  );

  // 4) mergeEndlessRun updates records monotonically and guards NaN/negative inputs
  const endless1 = mergeEndlessRun(sanitizeSaveProgress(null), 2850, 640, 95);
  assert.equal(endless1.isNewBestScore, true);
  assert.equal(endless1.isNewBestDistance, true);
  assert.equal(endless1.next.endlessBestDistance, 640);
  assert.equal(endless1.next.endlessBestScore, 2850);
  assert.equal(endless1.next.amberWallet, 95);
  const endless2 = mergeEndlessRun(endless1.next, Number.NaN, -500, Number.NEGATIVE_INFINITY);
  assert.equal(endless2.isNewBestScore, false);
  assert.equal(endless2.isNewBestDistance, false);
  assert.equal(endless2.next.endlessBestDistance, 640);
  assert.equal(endless2.next.endlessBestScore, 2850);
  assert.equal(endless2.next.amberWallet, 95);

  // 5) createSeededRng determinism & getBridgeStyleForLandmark coverage across all 15 zones
  const rngA = createSeededRng(2026);
  const rngB = createSeededRng(2026);
  const rngC = createSeededRng(9999);
  const seqA = Array.from({ length: 12 }, () => rngA());
  const seqB = Array.from({ length: 12 }, () => rngB());
  const seqC = Array.from({ length: 12 }, () => rngC());
  assert.deepEqual(seqA, seqB, 'Identical seeds must produce identical sequences');
  assert.notDeepEqual(seqA, seqC, 'Distinct seeds must diverge');
  for (const v of seqA) {
    assert.ok(v >= 0 && v < 1, `RNG sample ${v} must lie in [0, 1)`);
  }
  for (const lvl of LEVELS) {
    const style = getBridgeStyleForLandmark(lvl.landmarkStyle);
    assert.ok(
      ['woodBridge', 'stoneRidge', 'crystalWalk'].includes(style),
      `Landmark ${lvl.landmarkStyle} returned invalid bridge style ${style}`
    );
  }
});

test('Extended Coverage: Seismic Roar range clearing, Touch drag/swipe discrimination, and lane clamping', () => {
  // 1) applySeismicRoar destroys smashable hazards within range, calms geysers, and leaves distant ones untouched
  const makeRoarObs = (
    id: number,
    kind: ObstacleInstance['kind'],
    x: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    smashable: boolean
  ): ObstacleInstance => ({
    id,
    kind,
    x,
    z,
    width,
    height,
    depth,
    smashable,
    destroyed: false,
    phaseOffset: 0,
    cycleDuration: 4,
    baseX: x,
    baseZ: z,
    moveRange: 0,
    moveSpeed: 0,
    currentPhase: 'active',
    activeProgress: 1,
    triggeredHit: false,
    calmedTimer: 0,
  });
  const nearLog = makeRoarObs(1, 'log', 0, -106, 2.2, 1.0, 1.4, true);
  const nearGeyser = makeRoarObs(2, 'geyser', 3, -109, 1.8, 2.6, 1.8, false);
  const farBoulder = makeRoarObs(3, 'boulder', 0, -160, 2.0, 2.0, 2.0, true);
  const roarPlayer = createInitialPlayerState();
  roarPlayer.x = 0;
  roarPlayer.z = -100;
  const roarRes = applySeismicRoar(roarPlayer, [nearLog, nearGeyser, farBoulder], 14);
  assert.equal(nearLog.destroyed, true);
  assert.ok((nearGeyser.calmedTimer ?? 0) > 0, 'Geyser within roar range must be calmed');
  assert.equal(farBoulder.destroyed, false, 'Distant boulder outside roar radius must remain intact');
  assert.equal(roarRes.smashedCount, 1);
  assert.equal(roarRes.calmedCount, 1);
  assert.equal(roarPlayer.score, 35, 'Smashing a nearby log via Seismic Roar must award +35 points');

  // 2) stepTouchDrag distinguishes deadzone jitter, horizontal continuous drag, swipe up (jump), and swipe down (slide)
  const dragHoriz = createTouchDragState(200, 500, 0);
  const tinyJitter = stepTouchDrag(dragHoriz, 200 + TOUCH_DRAG_DEADZONE_PX * 0.5, 500, 390);
  assert.equal(tinyJitter.verticalAction, null);
  assert.equal(tinyJitter.isDraggingLateral, false);

  const wideRight = stepTouchDrag(dragHoriz, 290, 502, 390);
  assert.equal(wideRight.isDraggingLateral, true);
  assert.ok(wideRight.targetX > 0, 'Dragging right must move targetX positively');
  assert.equal(wideRight.verticalAction, null);

  const dragJump = createTouchDragState(200, 500, 0);
  const swipeUp = stepTouchDrag(dragJump, 202, 440, 390);
  assert.equal(swipeUp.verticalAction, 'jump', 'Strong upward swipe must trigger jump');

  const dragSlide = createTouchDragState(200, 500, 0);
  const swipeDown = stepTouchDrag(dragSlide, 199, 560, 390);
  assert.equal(swipeDown.verticalAction, 'slide', 'Strong downward swipe must trigger slide');

  // 3) Lane helpers clamp cleanly across extreme X positions and chain rapid swipes
  assert.equal(getNearestLaneIndex(-99), 0);
  assert.equal(getNearestLaneIndex(99), LANE_X_POSITIONS.length - 1);
  assert.equal(computeNextLaneIndex(-6, 0, -1), 0);
  assert.equal(computeNextLaneIndex(6, LANE_X_POSITIONS.length - 1, 1), LANE_X_POSITIONS.length - 1);
  assert.equal(computeNextLaneIndex(0, null, 1), 3);
  assert.equal(computeNextLaneIndex(0, 3, 1), 4);
});

test('Zone 15 Super Boss Regression: spinoMeteor completes all 3 phases, exercises meteorBarrage/sailSweep/shockwave, spawns double Phase 3 orbs, and survives repeated arena Z-wraps cleanly', () => {
  const layout = generateLevelLayout(14);
  assert.equal(layout.level.number, 15);
  assert.ok(layout.bossEncounter, 'Zone 15 must define spinoMeteor bossEncounter');
  assert.equal(layout.bossEncounter.bossId, 'spinoMeteor');
  assert.equal(layout.bossEncounter.maxHp, 9);
  assert.equal(layout.bossEncounter.phases, 3);

  const boss = createBossDuelState(layout.bossEncounter)!;
  const sim = createInitialPlayerState();
  sim.z = layout.bossEncounter.startZ - 1;
  sim.vz = -layout.level.baseSpeed;

  const arenaWrapLimitZ = -(layout.level.length + 340);
  const seenKinds = new Set<string>();
  const seenPhases = new Set<number>([1]);
  let wrapCount = 0;
  let phase3DoubleOrbSeen = false;
  let defeatedTriggered = false;

  const dt = 0.05;
  for (let step = 0; step < 2400; step++) {
    sim.z += sim.vz * dt;
    sim.distanceTraveled += Math.abs(sim.vz * dt);
    sim.furyTimer = 0;
    sim.furyGauge = 0;
    sim.invulnTimer = Math.max(0, sim.invulnTimer - dt);

    // Mirror engine.ts seamless Boss Arena Z-wrap
    if (boss.active && !boss.defeated && sim.z < arenaWrapLimitZ) {
      const shiftZ = 240;
      sim.z += shiftZ;
      boss.bossZ += shiftZ;
      for (const atk of boss.attacks) atk.z += shiftZ;
      for (const orb of boss.orbs) orb.z += shiftZ;
      for (const sh of boss.shots) {
        sh.z += shiftZ;
        sh.targetZ += shiftZ;
      }
      wrapCount++;
    }

    // First survive 2 full arena Z-wraps while dodging safely, then collect Energetic Amber Orbs to clear all 3 phases!
    const activeOrb = boss.orbs.find((o) => !o.collected);
    const activeLaneAtk = boss.attacks.find(
      (a) => !a.resolved && a.lanes.length > 0
    );
    if (wrapCount >= 2 && activeOrb) {
      sim.x = activeOrb.x;
    } else if (activeLaneAtk) {
      const safeX = LANE_X_POSITIONS.find(
        (lx) => !activeLaneAtk.lanes.some((dx) => Math.abs(dx - lx) < 1.5) &&
          (!activeOrb || Math.abs(lx - activeOrb.x) > 2.0)
      );
      if (typeof safeX === 'number') sim.x = safeX;
    } else if (activeOrb) {
      // Stay out of orb lane during initial wrap endurance test
      sim.x = activeOrb.x > 0 ? -6.0 : 6.0;
    }
    const approachingWave = boss.attacks.find(
      (a) => !a.resolved && (a.kind === 'shockwave' || a.kind === 'sailSweep') && a.z > sim.z - 6
    );
    if (approachingWave?.kind === 'shockwave') {
      sim.y = 1.6;
      sim.crouching = false;
    } else if (approachingWave?.kind === 'sailSweep') {
      sim.y = 0;
      sim.crouching = true;
    } else {
      sim.y = 0;
      sim.crouching = false;
    }

    const ev = stepBossDuel(boss, sim, DEFAULT_DINO_CONFIG, dt);
    seenPhases.add(boss.phase);
    for (const atk of boss.attacks) {
      seenKinds.add(atk.kind);
    }
    if (boss.phase === 3 && boss.orbs.filter((o) => !o.collected).length >= 2) {
      phase3DoubleOrbSeen = true;
    }
    if (ev.defeated) {
      defeatedTriggered = true;
    }

    // All coordinates must stay strictly finite across every tick and arena wrap
    assert.ok(Number.isFinite(sim.z) && Number.isFinite(boss.bossZ) && Number.isFinite(boss.bossX));
    assert.ok(sim.z >= -(layout.level.length + 420), `Zone 15 player Z (${sim.z}) must stay within extended Boss Arena bounds`);

    if (boss.defeated && boss.defeatTimer <= 0) {
      break;
    }
  }

  assert.equal(defeatedTriggered, true, 'Zone 15 Super Boss must be defeatable through normal Amber Orb counter-shots');
  assert.equal(boss.defeated, true);
  assert.equal(boss.defeatTimer, 0, 'KO defeatTimer must drain cleanly to 0 for Victory transition');
  assert.ok(seenPhases.has(1) && seenPhases.has(2) && seenPhases.has(3), 'All 3 Super Boss phases must occur');
  assert.ok(seenKinds.has('meteorBarrage'), 'spinoMeteor must fire meteorBarrage');
  assert.ok(seenKinds.has('sailSweep'), 'spinoMeteor must fire sailSweep');
  assert.ok(seenKinds.has('shockwave'), 'spinoMeteor must fire shockwave');
  assert.equal(phase3DoubleOrbSeen, true, 'Phase 3 must spawn double Energetic Amber Orbs');
  assert.ok(wrapCount >= 1, `Expected Zone 15 9-HP Boss duel to wrap arena at least once (got ${wrapCount})`);
  assert.equal(sim.damageTaken, 0, 'Dodging waves & steering to orbs must yield a fair hitless clear');
});




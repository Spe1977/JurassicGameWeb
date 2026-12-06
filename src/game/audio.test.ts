import test from 'node:test';
import assert from 'node:assert/strict';
import { JurassicAudioEngine } from './audio';
import { LEVELS } from './levels';

class MockAudioParam {
  public value = 0;
  public lastTarget: number | null = null;
  public calls: Array<{ method: string; value: number; time: number }> = [];

  public setValueAtTime(value: number, time: number): void {
    this.value = value;
    this.calls.push({ method: 'setValueAtTime', value, time });
  }

  public linearRampToValueAtTime(value: number, time: number): void {
    this.value = value;
    this.calls.push({ method: 'linearRampToValueAtTime', value, time });
  }

  public exponentialRampToValueAtTime(value: number, time: number): void {
    this.value = value;
    this.calls.push({ method: 'exponentialRampToValueAtTime', value, time });
  }

  public setTargetAtTime(value: number, time: number): void {
    this.value = value;
    this.lastTarget = value;
    this.calls.push({ method: 'setTargetAtTime', value, time });
  }
}

class MockNode {
  public connectedTo: unknown[] = [];
  public disconnected = false;
  public started = false;
  public stopped = false;

  public connect(dest: unknown): void {
    this.connectedTo.push(dest);
  }

  public disconnect(): void {
    this.disconnected = true;
  }

  public start(): void {
    this.started = true;
  }

  public stop(): void {
    this.stopped = true;
  }
}

class MockGainNode extends MockNode {
  public gain = new MockAudioParam();
}

class MockOscillatorNode extends MockNode {
  public type = 'sine';
  public frequency = new MockAudioParam();
}

class MockBiquadFilterNode extends MockNode {
  public type = 'lowpass';
  public frequency = new MockAudioParam();
  public Q = new MockAudioParam();
}

class MockBufferSourceNode extends MockNode {
  public buffer: unknown = null;
  public loop = false;
}

class MockAudioContext {
  public state: 'running' | 'suspended' | 'closed' = 'running';
  public currentTime = 1.25;
  public sampleRate = 8000;
  public destination = {};
  public resumeCalls = 0;
  public closeCalls = 0;
  public oscillators: MockOscillatorNode[] = [];
  public gains: MockGainNode[] = [];
  public filters: MockBiquadFilterNode[] = [];
  public bufferSources: MockBufferSourceNode[] = [];

  public createGain(): MockGainNode {
    const g = new MockGainNode();
    this.gains.push(g);
    return g;
  }

  public createOscillator(): MockOscillatorNode {
    const o = new MockOscillatorNode();
    this.oscillators.push(o);
    return o;
  }

  public createBiquadFilter(): MockBiquadFilterNode {
    const f = new MockBiquadFilterNode();
    this.filters.push(f);
    return f;
  }

  public createBuffer(_channels: number, length: number): { getChannelData: () => Float32Array } {
    const arr = new Float32Array(length);
    return { getChannelData: () => arr };
  }

  public createBufferSource(): MockBufferSourceNode {
    const b = new MockBufferSourceNode();
    this.bufferSources.push(b);
    return b;
  }

  public resume(): Promise<void> {
    this.resumeCalls++;
    this.state = 'running';
    return Promise.resolve();
  }

  public close(): Promise<void> {
    this.closeCalls++;
    this.state = 'closed';
    return Promise.resolve();
  }
}

function invokeAllSfx(audio: JurassicAudioEngine): void {
  audio.playFootstep(false);
  audio.playFootstep(true);
  audio.playJump(false);
  audio.playJump(true);
  audio.playLand();
  audio.playSlide();
  audio.playLaneSwipe(-1);
  audio.playLaneSwipe(1);
  audio.playTurboBoost();
  audio.playBounce();
  audio.playAmberPickup();
  audio.playGoldenEgg();
  audio.playAbility('doubleJump');
  audio.playAbility('charge');
  audio.playAbility('roar');
  audio.playAbility('shield');
  audio.playSmash();
  audio.playHit(false);
  audio.playHit(true);
  audio.playHazardTelegraph();
  audio.playCloseCall(1);
  audio.playCloseCall(5);
  audio.playFuryActivate();
  audio.playPterodactylScreech();
  audio.playAlphaRoar();
  audio.playPowerup();
  audio.playBossIntro();
  audio.playBossOrbLaunch();
  audio.playBossHit();
  audio.playBossPhaseShift();
  audio.playBossDefeat();
  audio.playVictory();
  audio.playGameOver();
}

test('Audio Engine: safely handles missing AudioContext, autoplay userActivation gate, and idempotent dispose', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

  try {
    // 1) Completely headless (window undefined)
    delete (globalThis as { window?: unknown }).window;
    const headless = new JurassicAudioEngine();
    assert.equal(headless.isMuted(), false);
    assert.equal(headless.toggleMute(), true);
    assert.equal(headless.isMuted(), true);
    assert.equal(headless.toggleMute(), false);
    assert.doesNotThrow(() => {
      headless.unlock();
      headless.setPaused(true);
      headless.setAmbientProfile('meteorCrater');
      invokeAllSfx(headless);
      headless.dispose();
      headless.dispose();
    });

    // 2) Respects browser autoplay policy when navigator.userActivation.hasBeenActive === false
    let constructed = 0;
    class GuardedAudioCtx extends MockAudioContext {
      constructor() {
        super();
        constructed++;
      }
    }
    (globalThis as { window?: unknown }).window = {
      AudioContext: GuardedAudioCtx,
      setInterval: () => 1,
      clearInterval: () => {},
    };
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { userActivation: { hasBeenActive: false } },
    });

    const gated = new JurassicAudioEngine();
    gated.unlock();
    assert.equal(constructed, 0, 'AudioContext must not be constructed before userActivation');
    assert.doesNotThrow(() => invokeAllSfx(gated));
    gated.dispose();
  } finally {
    if (typeof prevWindow === 'undefined') {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
    if (prevNavigator) {
      Object.defineProperty(globalThis, 'navigator', prevNavigator);
    } else {
      delete (globalThis as { navigator?: unknown }).navigator;
    }
  }
});

test('Audio Engine: configures all 15 biome ambient profiles, respects mute/pause/suspended gating, triggers every SFX, and cleans up on dispose', () => {
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevRandom = Math.random;

  const spy: {
    activeCtx: MockAudioContext | null;
    intervalFn: (() => void) | null;
    clearedIntervalId: number | null;
  } = {
    activeCtx: null,
    intervalFn: null,
    clearedIntervalId: null,
  };

  class SpyAudioCtx extends MockAudioContext {
    constructor() {
      super();
      spy.activeCtx = this;
    }
  }

  try {
    (globalThis as { window?: unknown }).window = {
      AudioContext: SpyAudioCtx,
      setInterval: (fn: () => void) => {
        spy.intervalFn = fn;
        return 77;
      },
      clearInterval: (id: number) => {
        spy.clearedIntervalId = id;
      },
    };
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: { userActivation: { hasBeenActive: true } },
    });

    const audio = new JurassicAudioEngine();
    audio.unlock();
    assert.ok(spy.activeCtx !== null, 'unlock() should initialize AudioContext after user activation');
    const ctx = spy.activeCtx;
    assert.equal(ctx.bufferSources.length, 1, 'Ambient pink noise buffer source should start');
    assert.equal(ctx.bufferSources[0].started, true);
    assert.equal(ctx.bufferSources[0].loop, true);
    assert.ok(spy.intervalFn !== null, 'Ambient wildlife chirp timer should be registered');
    const triggerWildlifeTick = spy.intervalFn;

    const masterGain = ctx.gains[0];
    const ambientGain = ctx.gains[1];
    const ambientFilter = ctx.filters[0];
    const rumbleGain = ctx.gains[3];

    // Verify all 15 biome ambient profiles map to valid cutoff frequencies & rumble levels
    for (const lvl of LEVELS) {
      audio.setAmbientProfile(lvl.ambientProfile);
      const cutoff = ambientFilter.frequency.lastTarget;
      const rumble = rumbleGain.gain.lastTarget;
      assert.ok(
        cutoff !== null && cutoff >= 420 && cutoff <= 1550,
        `Biome ${lvl.ambientProfile} must set a valid ambient filter cutoff (got ${cutoff})`
      );
      assert.ok(
        rumble !== null && rumble >= 0.035 && rumble <= 0.14,
        `Biome ${lvl.ambientProfile} must set a valid rumble gain (got ${rumble})`
      );
    }
    // Spot-check new Zones 11-15 profiles explicitly
    audio.setAmbientProfile('glacierTundra');
    assert.equal(ambientFilter.frequency.lastTarget, 1550);
    audio.setAmbientProfile('stormCoast');
    assert.equal(ambientFilter.frequency.lastTarget, 1350);
    audio.setAmbientProfile('fossilAbyss');
    assert.equal(ambientFilter.frequency.lastTarget, 680);
    audio.setAmbientProfile('meteorCrater');
    assert.equal(ambientFilter.frequency.lastTarget, 420);
    assert.equal(rumbleGain.gain.lastTarget, 0.14);

    // Pause ducks ambient volume to 0.02 and resume restores 0.22
    audio.setPaused(true);
    assert.equal(ambientGain.gain.lastTarget, 0.02);
    audio.setPaused(false);
    assert.equal(ambientGain.gain.lastTarget, 0.22);

    // Mute zeroes masterGain and suppresses SFX creation
    const oscBeforeMute = ctx.oscillators.length;
    assert.equal(audio.toggleMute(), true);
    assert.equal(masterGain.gain.lastTarget, 0);
    invokeAllSfx(audio);
    assert.equal(ctx.oscillators.length, oscBeforeMute, 'Muted engine must not spawn SFX oscillators');

    // Unmute restores masterGain (0.72), but suspended AudioContext still gates SFX until resumed
    assert.equal(audio.toggleMute(), false);
    assert.equal(masterGain.gain.lastTarget, 0.72);
    ctx.state = 'suspended';
    invokeAllSfx(audio);
    assert.equal(ctx.oscillators.length, oscBeforeMute, 'Suspended AudioContext must suppress SFX');

    // Calling unlock() while suspended resumes AudioContext
    audio.unlock();
    assert.equal(ctx.resumeCalls, 1);
    assert.equal(ctx.state, 'running');

    // Every SFX plays cleanly and spawns started + stopped oscillators
    const oscBeforeSfx = ctx.oscillators.length;
    invokeAllSfx(audio);
    const createdSfxOscs = ctx.oscillators.slice(oscBeforeSfx);
    assert.ok(createdSfxOscs.length >= 45, `All 33 SFX triggers should spawn oscillators (got ${createdSfxOscs.length})`);
    for (const osc of createdSfxOscs) {
      assert.equal(osc.started, true);
      assert.equal(osc.stopped, true);
    }

    // Wildlife chirp timer fires both pterosaur (meteorCrater) and tropical bird (sunlitJungle) calls
    Math.random = () => 0.1; // < 0.65 trigger threshold
    const beforePteroChirp = ctx.oscillators.length;
    audio.setAmbientProfile('meteorCrater');
    triggerWildlifeTick();
    assert.equal(ctx.oscillators.length, beforePteroChirp + 1);
    assert.equal(ctx.oscillators[ctx.oscillators.length - 1].type, 'sawtooth');

    const beforeBirdChirp = ctx.oscillators.length;
    audio.setAmbientProfile('sunlitJungle');
    triggerWildlifeTick();
    assert.equal(ctx.oscillators.length, beforeBirdChirp + 1);
    assert.equal(ctx.oscillators[ctx.oscillators.length - 1].type, 'sine');

    // Clean disposal clears interval, stops & disconnects ambient nodes, closes ctx, and is idempotent
    audio.dispose();
    assert.equal(spy.clearedIntervalId, 77);
    assert.equal(ctx.bufferSources[0].stopped, true);
    assert.equal(ctx.bufferSources[0].disconnected, true);
    assert.equal(ambientFilter.disconnected, true);
    assert.equal(masterGain.disconnected, true);
    assert.equal(ctx.closeCalls, 1);
    assert.doesNotThrow(() => audio.dispose());
  } finally {
    Math.random = prevRandom;
    if (typeof prevWindow === 'undefined') {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
    if (prevNavigator) {
      Object.defineProperty(globalThis, 'navigator', prevNavigator);
    } else {
      delete (globalThis as { navigator?: unknown }).navigator;
    }
  }
});

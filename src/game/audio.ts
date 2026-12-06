import type { AmbientProfile } from './types';

/**
 * 100% procedural Web Audio API sound engine:
 * - Layered realistic Jurassic ambient soundscape tailored per biome
 * - Weight-scaled, pitch-varied SFX for steps, jumps, roars, smashes, pickups, and hazards
 */
export class JurassicAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private rumbleOsc: OscillatorNode | null = null;
  private rumbleGain: GainNode | null = null;
  private chirpTimer: number | null = null;

  private muted = false;
  private paused = false;
  private currentProfile: AmbientProfile = 'sunlitJungle';

  private canPlaySfx(): boolean {
    return !this.muted && this.ctx !== null && this.masterGain !== null && this.ctx.state === 'running';
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    // Respect browser autoplay policies: avoid constructing AudioContext before any user activation
    const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } })
      .userActivation;
    if (activation && !activation.hasBeenActive) return;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = this.paused ? 0.02 : 0.22;
      this.ambientGain.connect(this.masterGain);

      this.startAmbientLayers();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : 0.72,
        this.ctx.currentTime,
        0.05
      );
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (this.ambientGain && this.ctx) {
      const target = paused ? 0.02 : 0.22;
      this.ambientGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
    }
  }

  public setAmbientProfile(profile: AmbientProfile): void {
    this.currentProfile = profile;
    if (!this.ctx || !this.ambientFilter || !this.rumbleGain) return;
    const now = this.ctx.currentTime;
    const isVolcanic =
      profile === 'volcanicAsh' ||
      profile === 'calderaSummit' ||
      profile === 'meteorCrater';
    const isWater =
      profile === 'waterfallGorge' ||
      profile === 'swampGeysers' ||
      profile === 'stormCoast';
    const isCavern =
      profile === 'crystalCavern' ||
      profile === 'glowingForest' ||
      profile === 'fossilAbyss';
    const isGlacier = profile === 'glacierTundra';

    const cutoff = isGlacier
      ? 1550
      : isWater
        ? 1350
        : isVolcanic
          ? 420
          : isCavern
            ? 680
            : 920;
    this.ambientFilter.frequency.setTargetAtTime(cutoff, now, 0.35);
    this.rumbleGain.gain.setTargetAtTime(
      isVolcanic ? 0.14 : isWater ? 0.08 : isGlacier ? 0.05 : 0.035,
      now,
      0.35
    );
  }

  private startAmbientLayers(): void {
    if (!this.ctx || !this.ambientGain) return;

    // 2.5s looped pink-ish wind & foliage rustle noise buffer
    const sampleRate = this.ctx.sampleRate;
    const len = Math.floor(sampleRate * 2.5);
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0,
      b1 = 0,
      b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.06) * 0.55;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 920;
    filter.Q.value = 0.7;

    // Gentle wind swell LFO
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.18;
    lfoGain.gain.value = 240;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    this.lfoOsc = lfo;

    noise.connect(filter);
    filter.connect(this.ambientGain);
    noise.start();
    this.noiseSource = noise;
    this.ambientFilter = filter;

    // Subtle deep geological / waterfall rumble bed
    const rumble = this.ctx.createOscillator();
    rumble.type = 'triangle';
    rumble.frequency.value = 52;
    const rGain = this.ctx.createGain();
    rGain.gain.value = 0.035;
    rumble.connect(rGain);
    rGain.connect(this.ambientGain);
    rumble.start();
    this.rumbleOsc = rumble;
    this.rumbleGain = rGain;

    this.setAmbientProfile(this.currentProfile);

    // Periodic realistic jungle bird / prehistoric pterosaur calls
    this.chirpTimer = window.setInterval(() => {
      if (this.muted || this.paused || !this.ctx || this.ctx.state !== 'running') {
        return;
      }
      if (Math.random() < 0.65) {
        this.playAmbientWildlifeCall();
      }
    }, 3400);
  }

  private playAmbientWildlifeCall(): void {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const isPterosaurBiome =
      this.currentProfile === 'volcanicAsh' ||
      this.currentProfile === 'calderaSummit' ||
      this.currentProfile === 'meteorCrater' ||
      this.currentProfile === 'fossilAbyss';

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (isPterosaurBiome) {
      // Distant pterosaur screech glide
      osc.type = 'sawtooth';
      const base = 540 + Math.random() * 180;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.42);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1100;
      osc.connect(lp);
      lp.connect(gain);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      gain.connect(this.ambientGain);
      osc.start(now);
      osc.stop(now + 0.48);
    } else {
      // Two-note tropical prehistoric bird call
      osc.type = 'sine';
      const base = 1050 + Math.random() * 600;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.28, now + 0.09);
      osc.frequency.setValueAtTime(base * 1.12, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(base * 0.85, now + 0.28);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(gain);
      gain.connect(this.ambientGain);
      osc.start(now);
      osc.stop(now + 0.32);
    }
  }

  private jitter(base: number): number {
    return base * (0.92 + Math.random() * 0.16);
  }

  public playFootstep(heavy = false): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.jitter(heavy ? 88 : 122), now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.07);
    gain.gain.setValueAtTime(heavy ? 0.13 : 0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playJump(isDouble = false): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = isDouble ? 'sine' : 'triangle';
    const f0 = this.jitter(isDouble ? 320 : 190);
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 2.15, now + 0.16);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playLand(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.jitter(115), now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.11);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playSlide(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(this.jitter(260), now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.18);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playLaneSwipe(dir: -1 | 1): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const startFreq = dir > 0 ? this.jitter(230) : this.jitter(275);
    const endFreq = dir > 0 ? startFreq * 1.48 : startFreq * 0.72;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.085);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playTurboBoost(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [330, 495, 660, 880];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.15, t + 0.14);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public playBounce(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.22);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playAmberPickup(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const f = this.jitter(680);
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.setValueAtTime(f * 1.25, now + 0.055);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playGoldenEgg(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.17, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  public playAbility(kind: 'doubleJump' | 'charge' | 'roar' | 'shield'): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (kind === 'doubleJump') {
      this.playJump(true);
      return;
    }
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (kind === 'roar') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.45);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 540;
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.5);
    } else if (kind === 'charge') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.22);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 820;
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.3);
    } else {
      // Shield crystalline chime
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(840, now + 0.22);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.34);
    }
  }

  public playSmash(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(this.jitter(145), now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.19);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 480;
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playHit(shielded = false): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = shielded ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(shielded ? 520 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(shielded ? 280 : 42, now + 0.22);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  public playHazardTelegraph(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.16);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playCloseCall(multiplier = 1): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const pitchScale = 1 + Math.min(4, Math.max(0, multiplier - 1)) * 0.12;
    const freqs = [587.33 * pitchScale, 880 * pitchScale];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.04;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, t + 0.1);
      gain.gain.setValueAtTime(0.13, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.13);
    });
  }

  public playFuryActivate(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Deep primal surge + golden harmonic fanfare
    const bass = this.ctx.createOscillator();
    const bassGain = this.ctx.createGain();
    bass.type = 'sawtooth';
    bass.frequency.setValueAtTime(110, now);
    bass.frequency.exponentialRampToValueAtTime(220, now + 0.35);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    bassGain.gain.setValueAtTime(0.24, now);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    bass.connect(lp);
    lp.connect(bassGain);
    bassGain.connect(this.masterGain);
    bass.start(now);
    bass.stop(now + 0.5);

    const chord = [440, 554.37, 659.25, 880];
    chord.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.05;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  public playPterodactylScreech(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const bp = this.ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    bp.type = 'bandpass';
    bp.frequency.value = 1450;
    bp.Q.value = 2.2;
    const base = this.jitter(920);
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.48, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(base * 0.75, now + 0.34);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playAlphaRoar(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(118, now);
    osc1.frequency.exponentialRampToValueAtTime(48, now + 0.65);
    osc2.frequency.setValueAtTime(84, now);
    osc2.frequency.exponentialRampToValueAtTime(34, now + 0.65);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(640, now);
    lp.frequency.exponentialRampToValueAtTime(220, now + 0.65);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.32, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.74);
    osc2.stop(now + 0.74);
  }

  public playPowerup(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.06, t + 0.14);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playBossIntro(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(102, now);
    osc1.frequency.exponentialRampToValueAtTime(38, now + 0.85);
    osc2.frequency.setValueAtTime(68, now);
    osc2.frequency.exponentialRampToValueAtTime(28, now + 0.85);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(720, now);
    lp.frequency.exponentialRampToValueAtTime(180, now + 0.85);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.36, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    osc1.connect(lp);
    osc2.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.95);
    osc2.stop(now + 0.95);
  }

  public playBossOrbLaunch(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.18);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playBossHit(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(this.jitter(190), now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.24);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 620;
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playBossPhaseShift(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [196, 261.63, 329.63, 220];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 880;
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  public playBossDefeat(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const fanfare = [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.5];
    fanfare.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.085;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.2, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  public playVictory(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const chord = [392.0, 493.88, 587.33, 783.99, 987.77];
    chord.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.44);
    });
  }

  public playGameOver(): void {
    if (!this.canPlaySfx() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [293.66, 261.63, 220.0, 174.61];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 600;
      const t = now + i * 0.12;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public dispose(): void {
    if (this.chirpTimer !== null) {
      window.clearInterval(this.chirpTimer);
      this.chirpTimer = null;
    }
    try {
      this.noiseSource?.stop();
      this.lfoOsc?.stop();
      this.rumbleOsc?.stop();
      this.noiseSource?.disconnect();
      this.lfoOsc?.disconnect();
      this.rumbleOsc?.disconnect();
      this.ambientFilter?.disconnect();
      this.rumbleGain?.disconnect();
      this.ambientGain?.disconnect();
      this.masterGain?.disconnect();
    } catch {
      // ignore if already stopped or disconnected
    }
    this.noiseSource = null;
    this.lfoOsc = null;
    this.rumbleOsc = null;
    this.ambientFilter = null;
    this.rumbleGain = null;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.masterGain = null;
    this.ambientGain = null;
  }
}

/**
 * Procedural Web Audio API Engine Sound Synthesizer.
 * Generates distinct ~1.6s rev previews for V6, Supercharged V8, Twin-Turbo, and Electric
 * without requiring external MP3/WAV files.
 */
class EngineSoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.activeStop = null;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled && this.activeStop) {
      this.activeStop();
      this.activeStop = null;
    }
  }

  playPreview(engineId) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (this.activeStop) {
      this.activeStop();
      this.activeStop = null;
    }

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.connect(ctx.destination);

    const nodes = [];
    const register = (n) => { nodes.push(n); return n; };

    if (engineId === 'v6') {
      // Crisp, smooth revving V6 twin-cam sweep
      master.gain.exponentialRampToValueAtTime(0.22, now + 0.10);
      master.gain.setValueAtTime(0.22, now + 0.85);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, now);
      filter.frequency.exponentialRampToValueAtTime(1600, now + 0.65);
      filter.frequency.exponentialRampToValueAtTime(520, now + 1.45);
      filter.Q.value = 3.2;
      filter.connect(master);

      const osc1 = register(ctx.createOscillator());
      const osc2 = register(ctx.createOscillator());
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(98, now);
      osc1.frequency.exponentialRampToValueAtTime(285, now + 0.62);
      osc1.frequency.exponentialRampToValueAtTime(118, now + 1.45);
      osc2.frequency.setValueAtTime(147, now);
      osc2.frequency.exponentialRampToValueAtTime(427, now + 0.62);
      osc2.frequency.exponentialRampToValueAtTime(177, now + 1.45);

      osc1.connect(filter);
      osc2.connect(filter);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 1.6);
      osc2.stop(now + 1.6);
    } else if (engineId === 'supercharged_v8') {
      // Deep throaty V8 rumble + signature high-pitched supercharger blower whine
      master.gain.exponentialRampToValueAtTime(0.28, now + 0.08);
      master.gain.setValueAtTime(0.26, now + 0.95);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 1.75);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(280, now);
      lp.frequency.exponentialRampToValueAtTime(920, now + 0.72);
      lp.frequency.exponentialRampToValueAtTime(320, now + 1.65);
      lp.Q.value = 2.5;
      lp.connect(master);

      const bass = register(ctx.createOscillator());
      const growl = register(ctx.createOscillator());
      bass.type = 'sawtooth';
      growl.type = 'square';
      bass.frequency.setValueAtTime(52, now);
      bass.frequency.exponentialRampToValueAtTime(138, now + 0.68);
      bass.frequency.exponentialRampToValueAtTime(60, now + 1.65);
      growl.frequency.setValueAtTime(78, now);
      growl.frequency.exponentialRampToValueAtTime(207, now + 0.68);
      growl.frequency.exponentialRampToValueAtTime(90, now + 1.65);

      const growlGain = ctx.createGain();
      growlGain.gain.value = 0.42;
      bass.connect(lp);
      growl.connect(growlGain);
      growlGain.connect(lp);

      // Supercharger whine
      const whine = register(ctx.createOscillator());
      const whineGain = ctx.createGain();
      whine.type = 'sine';
      whine.frequency.setValueAtTime(860, now);
      whine.frequency.exponentialRampToValueAtTime(2350, now + 0.68);
      whine.frequency.exponentialRampToValueAtTime(980, now + 1.60);
      whineGain.gain.setValueAtTime(0.02, now);
      whineGain.gain.linearRampToValueAtTime(0.11, now + 0.68);
      whineGain.gain.exponentialRampToValueAtTime(0.001, now + 1.65);
      whine.connect(whineGain);
      whineGain.connect(master);

      bass.start(now);
      growl.start(now);
      whine.start(now);
      bass.stop(now + 1.8);
      growl.stop(now + 1.8);
      whine.stop(now + 1.8);
    } else if (engineId === 'twin_turbo') {
      // Aggressive twin-turbo rev + high spool whistle + blow-off valve flutter
      master.gain.exponentialRampToValueAtTime(0.25, now + 0.08);
      master.gain.setValueAtTime(0.24, now + 0.92);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 1.70);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(360, now);
      filter.frequency.exponentialRampToValueAtTime(1450, now + 0.72);
      filter.frequency.exponentialRampToValueAtTime(420, now + 1.60);
      filter.connect(master);

      const eng = register(ctx.createOscillator());
      eng.type = 'sawtooth';
      eng.frequency.setValueAtTime(72, now);
      eng.frequency.exponentialRampToValueAtTime(215, now + 0.70);
      eng.frequency.exponentialRampToValueAtTime(84, now + 1.60);
      eng.connect(filter);

      // Turbo spool whistle
      const spool = register(ctx.createOscillator());
      const spoolGain = ctx.createGain();
      spool.type = 'sine';
      spool.frequency.setValueAtTime(1600, now);
      spool.frequency.exponentialRampToValueAtTime(3800, now + 0.72);
      spool.frequency.exponentialRampToValueAtTime(1900, now + 1.05);
      spoolGain.gain.setValueAtTime(0.005, now);
      spoolGain.gain.linearRampToValueAtTime(0.08, now + 0.72);
      spoolGain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      spool.connect(spoolGain);
      spoolGain.connect(master);

      // Blow-off valve ("psshhh!") noise burst right on lift-off
      const bufSize = Math.floor(ctx.sampleRate * 0.35);
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = register(ctx.createBufferSource());
      noise.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2900, now + 0.75);
      bp.frequency.exponentialRampToValueAtTime(1200, now + 1.08);
      bp.Q.value = 1.8;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.0001, now + 0.74);
      nGain.gain.linearRampToValueAtTime(0.24, now + 0.79);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.08);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(master);

      eng.start(now);
      spool.start(now);
      noise.start(now + 0.74);
      eng.stop(now + 1.75);
      spool.stop(now + 1.15);
      noise.stop(now + 1.12);
    } else if (engineId === 'electric') {
      // Sleek futuristic tri-motor EV harmonic turbine glide
      master.gain.exponentialRampToValueAtTime(0.20, now + 0.12);
      master.gain.setValueAtTime(0.20, now + 0.85);
      master.gain.exponentialRampToValueAtTime(0.0001, now + 1.60);

      const freqs = [
        [220, 620, 290, 'sine', 0.55],
        [330, 930, 435, 'triangle', 0.28],
        [110, 310, 145, 'sine', 0.45]
      ];
      for (const [f0, f1, f2, type, amp] of freqs) {
        const osc = register(ctx.createOscillator());
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f1, now + 0.70);
        osc.frequency.exponentialRampToValueAtTime(f2, now + 1.50);
        g.gain.value = amp;
        osc.connect(g);
        g.connect(master);
        osc.start(now);
        osc.stop(now + 1.65);
      }
    }

    this.activeStop = () => {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.03);
        nodes.forEach((n) => { try { n.stop(ctx.currentTime + 0.08); } catch (_) {} });
      } catch (_) {}
    };
  }
}

export const engineSound = new EngineSoundEngine();

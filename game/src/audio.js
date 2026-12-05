// KEPLER DRIFT — procedural audio. No sound files: every tone is
// synthesised with WebAudio at run time — a low ambient drone, a scan blip,
// a mining thunk, a trade chime, a storm alarm, and a decode arpeggio.
// The context is created only after a user gesture; staging and headless
// runs never touch it, so screenshots stay silent and deterministic.

/** Create the audio engine. All methods are safe to call before unlock. */
export function createAudio() {
  const engine = {
    ctx: null,
    master: null,
    drone: null,
    muted: false,
    unlocked: false,
    _noiseBuffer: null,
  };

  function ensureContext() {
    if (engine.ctx) return engine.ctx;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      engine.ctx = new Ctor();
      engine.master = engine.ctx.createGain();
      engine.master.gain.value = engine.muted ? 0 : 0.5;
      engine.master.connect(engine.ctx.destination);
    } catch {
      engine.ctx = null;
    }
    return engine.ctx;
  }

  /** Call from a user gesture (key/click). Starts the ambient drone. */
  engine.unlock = function unlock() {
    const ctx = ensureContext();
    if (!ctx || engine.unlocked) return;
    engine.unlocked = true;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    startDrone();
  };

  engine.setMuted = function setMuted(muted) {
    engine.muted = muted;
    if (engine.master && engine.ctx) {
      engine.master.gain.setTargetAtTime(muted ? 0 : 0.5, engine.ctx.currentTime, 0.05);
    }
  };

  function startDrone() {
    const ctx = engine.ctx;
    if (!ctx || engine.drone) return;
    // Two detuned triangle oscillators, a fifth apart, through a slow
    // low-pass: the sound of a ship humming in deep space.
    const gain = ctx.createGain();
    gain.gain.value = 0.05;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    const oscA = ctx.createOscillator();
    oscA.type = 'triangle';
    oscA.frequency.value = 55;
    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.value = 82.5;
    const oscC = ctx.createOscillator();
    oscC.type = 'sine';
    oscC.frequency.value = 110.3;
    const gainC = ctx.createGain();
    gainC.gain.value = 0.3;
    oscA.connect(filter);
    oscB.connect(filter);
    oscC.connect(gainC);
    gainC.connect(filter);
    filter.connect(gain);
    gain.connect(engine.master);
    oscA.start();
    oscB.start();
    oscC.start();
    // Slow breathing on the filter: the drone never sits still.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    engine.drone = { oscA, oscB, oscC, lfo, gain };
  }

  function blip(freq, dur, type, volume, when) {
    const ctx = engine.ctx;
    if (!ctx || !engine.unlocked) return;
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume || 0.2, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(engine.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, volume, filterFreq) {
    const ctx = engine.ctx;
    if (!ctx || !engine.unlocked) return;
    if (!engine._noiseBuffer) {
      const len = ctx.sampleRate * 1;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      engine._noiseBuffer = buf;
    }
    const t0 = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = engine._noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq || 800;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume || 0.25, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(engine.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  /** A scan answers: rising two-note blip, then a confirmation ping. */
  engine.scan = function scan() {
    blip(660, 0.12, 'sine', 0.22, 0);
    blip(990, 0.18, 'sine', 0.22, 0.1);
    blip(1320, 0.3, 'sine', 0.16, 0.24);
  };

  /** A scan finds an anomaly: the 47-second motif, three tones. */
  engine.anomaly = function anomaly() {
    blip(392, 0.25, 'triangle', 0.25, 0);
    blip(523.25, 0.25, 'triangle', 0.25, 0.22);
    blip(659.25, 0.5, 'triangle', 0.28, 0.44);
  };

  /** Mining: a low thunk with a metallic ring. */
  engine.mine = function mine() {
    noiseBurst(0.12, 0.3, 300);
    blip(180, 0.1, 'square', 0.08, 0);
    blip(1200, 0.08, 'sine', 0.1, 0.02);
  };

  /** Trade: a bright two-note chime, money in. */
  engine.trade = function trade() {
    blip(1046.5, 0.15, 'sine', 0.22, 0);
    blip(1568, 0.3, 'sine', 0.2, 0.09);
  };

  /** A mission completes: a four-note rising figure. */
  engine.mission = function mission() {
    blip(523.25, 0.16, 'triangle', 0.24, 0);
    blip(659.25, 0.16, 'triangle', 0.24, 0.14);
    blip(783.99, 0.16, 'triangle', 0.24, 0.28);
    blip(1046.5, 0.4, 'triangle', 0.26, 0.42);
  };

  /** A feat: a single warm bell. */
  engine.feat = function feat() {
    blip(880, 0.5, 'sine', 0.2, 0);
    blip(1318.5, 0.6, 'sine', 0.12, 0.05);
  };

  /** The storm alarm: two low pulses, urgent, not loud. */
  engine.alarm = function alarm() {
    blip(220, 0.22, 'sawtooth', 0.12, 0);
    blip(220, 0.22, 'sawtooth', 0.12, 0.3);
    blip(174.61, 0.3, 'sawtooth', 0.12, 0.6);
  };

  /** The decode: the signal's own arpeggio, slow and major. */
  engine.decode = function decode() {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => blip(f, 0.5, 'sine', 0.18, i * 0.18));
  };

  /** A button click: a short dry tick. */
  engine.click = function click() {
    blip(1200, 0.05, 'square', 0.08, 0);
  };

  /** A burn: filtered noise swell, half a second. */
  engine.burn = function burn() {
    noiseBurst(0.5, 0.2, 500);
    blip(110, 0.5, 'sawtooth', 0.1, 0);
  };

  /** Docking clunk: low thud, then a soft chime. */
  engine.dock = function dock() {
    noiseBurst(0.15, 0.3, 180);
    blip(784, 0.25, 'sine', 0.16, 0.12);
  };

  /** Damage: a dull crunch. */
  engine.damage = function damage() {
    noiseBurst(0.2, 0.28, 240);
    blip(98, 0.25, 'sawtooth', 0.14, 0);
  };


  /** Storm wind: filtered noise that rises with the front. Call every
   *  second with the storm fraction 0..1; it fades itself out. */
  engine.stormWind = function stormWind(frac) {
    const ctx = engine.ctx;
    if (!ctx || !engine.unlocked) return;
    if (!engine._wind) {
      const src = ctx.createBufferSource();
      src.buffer = engine._noiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 400;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(engine.master);
      src.start();
      engine._wind = { gain, filter };
    }
    const t = ctx.currentTime;
    engine._wind.gain.gain.setTargetAtTime(frac * 0.12, t, 0.5);
    engine._wind.filter.frequency.setTargetAtTime(300 + frac * 900, t, 0.5);
  };

  /** Suit breathing on the surface: a slow in-out, barely there. */
  engine.suitBreath = function suitBreath() {
    const ctx = engine.ctx;
    if (!ctx || !engine.unlocked) return;
    noiseBurst(0.6, 0.05, 500);
  };

  /** The jump sound: a rising sweep, then a soft thump on arrival. */
  engine.jump = function jump() {
    const ctx = engine.ctx;
    if (!ctx || !engine.unlocked) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, t0);
    osc.frequency.exponentialRampToValueAtTime(880, t0 + 0.5);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.6);
    osc.connect(gain);
    gain.connect(engine.master);
    osc.start(t0);
    osc.stop(t0 + 0.65);
    noiseBurst(0.2, 0.2, 180);
  };

  /** Thruster loop: a soft filtered saw that follows thrust input. */
  engine.thruster = function thruster(on) {
    const ctx = engine.ctx;
    if (!ctx || !engine.unlocked) return;
    if (!engine._thruster) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(engine.master);
      osc.start();
      engine._thruster = { gain, osc };
    }
    engine._thruster.gain.gain.setTargetAtTime(on ? 0.05 : 0, ctx.currentTime, 0.08);
  };

  return engine;
}

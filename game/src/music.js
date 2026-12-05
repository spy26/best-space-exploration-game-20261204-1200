// KEPLER DRIFT — the music sequencer. A step sequencer on top of the
// audio engine: a slow minor-key progression for deep space, a bass line
// that walks under it, and a sparse arpeggio that answers the 47-second
// signal. Everything is scheduled with the WebAudio clock, in 8th-note
// steps at 72 BPM — slow enough to feel like drifting, fast enough to
// feel like a pulse. No samples, no files: oscillators and gains only.
//
// The sequencer is separate from audio.js on purpose: the engine owns
// one-shots and the drone, the sequencer owns time.

/** Chord progression: Am9 — Fmaj7 — Cmaj7 — G6, in the low register. */
export const PROGRESSION = [
  { root: 110.0, chord: [110.0, 130.81, 164.81, 196.0, 246.94] }, // Am9
  { root: 87.31, chord: [87.31, 130.81, 174.61, 220.0, 261.63] }, // Fmaj7
  { root: 130.81, chord: [130.81, 164.81, 196.0, 246.94, 329.63] }, // Cmaj7
  { root: 98.0, chord: [98.0, 146.83, 196.0, 246.94, 293.66] }, // G6
];

/** The bass line: one note per bar, the root, an octave down on the turn. */
export const BASS_LINE = [55.0, 43.65, 65.41, 49.0];

/** The signal motif: five notes that spell the 47-second pulse in sound. */
export const SIGNAL_MOTIF = [392.0, 523.25, 659.25, 783.99, 1046.5];

/** Create the sequencer. It needs the audio engine's context and master. */
export function createSequencer(audio) {
  return {
    audio,
    playing: false,
    step: 0,
    bar: 0,
    bpm: 72,
    timer: null,
    intensity: 0,
    motifStep: 0,
  };
}

/** Start the sequencer: schedules bars on the WebAudio clock. */
export function startSequencer(seq) {
  if (seq.playing) return;
  const audio = seq.audio;
  if (!audio.ctx || !audio.unlocked) return;
  seq.playing = true;
  seq.step = 0;
  seq.bar = 0;
  scheduleBar(seq);
}

/** Stop the sequencer. */
export function stopSequencer(seq) {
  seq.playing = false;
  if (seq.timer) {
    clearTimeout(seq.timer);
    seq.timer = null;
  }
}

/** One bar: 8 eighth-note steps. Pads on the chord tones, bass on step 0,
 *  a sparse pluck on steps 2 and 6, and the signal motif when the decode
 *  is close. */
export function scheduleBar(seq) {
  if (!seq.playing) return;
  const audio = seq.audio;
  const ctx = audio.ctx;
  if (!ctx) return;
  const stepDur = 60 / seq.bpm / 2;
  const barDur = stepDur * 8;
  const now = ctx.currentTime + 0.06;
  const prog = PROGRESSION[seq.bar % PROGRESSION.length];
  const bass = BASS_LINE[seq.bar % BASS_LINE.length];

  // Pad: the chord, quiet, whole-bar.
  for (const freq of prog.chord) {
    playTone(ctx, audio.master, freq, now, barDur, 'triangle', 0.035);
  }
  // Bass: root on step 0, fifth on step 4.
  playTone(ctx, audio.master, bass, now, stepDur * 3.5, 'sine', 0.09);
  playTone(ctx, audio.master, bass * 1.5, now + stepDur * 4, stepDur * 3.5, 'sine', 0.06);
  // Pluck: a high chord tone on steps 2 and 6, alternating.
  const pluckNotes = [prog.chord[4], prog.chord[3]];
  playTone(ctx, audio.master, pluckNotes[0], now + stepDur * 2, stepDur * 1.5, 'sine', 0.05);
  playTone(ctx, audio.master, pluckNotes[1], now + stepDur * 6, stepDur * 1.5, 'sine', 0.05);
  // Signal motif: when the decode is near, the motif answers every bar.
  if (seq.intensity > 0.5) {
    const note = SIGNAL_MOTIF[seq.motifStep % SIGNAL_MOTIF.length];
    seq.motifStep += 1;
    playTone(ctx, audio.master, note, now + stepDur * 3, stepDur * 2, 'sine', 0.07);
  }
  // Storm: when intensity is high, a low dissonant pulse joins on step 0.
  if (seq.intensity > 0.8) {
    playTone(ctx, audio.master, 55, now, stepDur, 'sawtooth', 0.04);
    playTone(ctx, audio.master, 58.27, now + stepDur * 4, stepDur, 'sawtooth', 0.04);
  }

  seq.bar += 1;
  seq.timer = setTimeout(() => scheduleBar(seq), barDur * 1000);
}

/** One tone: an oscillator through a gain envelope into the master. */
export function playTone(ctx, master, freq, start, dur, type, volume) {
  const osc = ctx.createOscillator();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.08);
  gain.gain.setValueAtTime(volume, start + dur * 0.6);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain);
  gain.connect(master);
  osc.start(start);
  osc.stop(start + dur + 0.05);
}

/** Set the intensity 0..1: 0 is calm drift, 1 is the storm closing in.
 *  The sequencer answers with the motif and the dissonant pulse. */
export function setIntensity(seq, value) {
  seq.intensity = Math.max(0, Math.min(1, value));
}

/** The intensity from live state: storm phase and decode progress. */
export function intensityForState(state) {
  let intensity = 0.15;
  if (state.stormPhase === 'warning') intensity = 0.55;
  if (state.stormPhase === 'critical') intensity = 0.85;
  if (state.stormPhase === 'arrived') intensity = 1;
  if (state.decodeProgress >= state.decodeNeeded * 0.7) intensity = Math.max(intensity, 0.65);
  return intensity;
}

/** A one-bar stinger for mission complete: the progression's lift. */
export function missionStinger(seq) {
  const audio = seq.audio;
  if (!audio.ctx || !audio.unlocked) return;
  const ctx = audio.ctx;
  const now = ctx.currentTime + 0.02;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => playTone(ctx, audio.master, freq, now + i * 0.14, 0.5, 'triangle', 0.08));
}

/** Bridge progression: the lift before the final decode — brighter, major. */
export const BRIDGE_PROGRESSION = [
  { root: 130.81, chord: [130.81, 164.81, 196.0, 261.63, 329.63] }, // C
  { root: 146.83, chord: [146.83, 185.0, 220.0, 293.66, 369.99] }, // D
  { root: 164.81, chord: [164.81, 207.65, 246.94, 329.63, 415.3] }, // E
  { root: 196.0, chord: [196.0, 246.94, 293.66, 392.0, 493.88] }, // G
];

/** Schedule one bridge bar: the same shape as scheduleBar, major key. */
export function scheduleBridgeBar(seq) {
  if (!seq.playing) return;
  const audio = seq.audio;
  const ctx = audio.ctx;
  if (!ctx) return;
  const stepDur = 60 / seq.bpm / 2;
  const barDur = stepDur * 8;
  const now = ctx.currentTime + 0.06;
  const prog = BRIDGE_PROGRESSION[seq.bar % BRIDGE_PROGRESSION.length];
  for (const freq of prog.chord) {
    playTone(ctx, audio.master, freq, now, barDur, 'triangle', 0.04);
  }
  playTone(ctx, audio.master, prog.root / 2, now, stepDur * 4, 'sine', 0.1);
  playTone(ctx, audio.master, prog.chord[4], now + stepDur * 2, stepDur * 2, 'sine', 0.06);
  playTone(ctx, audio.master, SIGNAL_MOTIF[seq.bar % SIGNAL_MOTIF.length], now + stepDur * 5, stepDur * 2, 'sine', 0.08);
  seq.bar += 1;
  seq.timer = setTimeout(() => scheduleBridgeBar(seq), barDur * 1000);
}

/** The decode arpeggio: the signal's motif, played slow and major, once. */
export function decodeArpeggio(seq) {
  const audio = seq.audio;
  if (!audio.ctx || !audio.unlocked) return;
  const ctx = audio.ctx;
  const now = ctx.currentTime + 0.02;
  SIGNAL_MOTIF.forEach((freq, i) => {
    playTone(ctx, audio.master, freq, now + i * 0.22, 0.7, 'sine', 0.09);
    playTone(ctx, audio.master, freq / 2, now + i * 0.22, 0.7, 'triangle', 0.05);
  });
}

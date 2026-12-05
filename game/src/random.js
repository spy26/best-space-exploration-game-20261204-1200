// KEPLER DRIFT — seeded random numbers. Every roll in the game comes from
// here, so the same seed always builds the same system: the same planets in
// the same orbits, the same belt, the same anomalies. The anomaly pulse is
// driven by simulation time, never by the wall clock, so a staged screenshot
// renders identically on every run.

/** mulberry32: a small, fast, deterministic PRNG with a 32-bit seed. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A named random stream: one seed, many independent streams by name, so
 *  adding a roll in one system never shifts the rolls of another. */
export function streamFor(seed, name) {
  let h = seed >>> 0;
  for (let i = 0; i < name.length; i += 1) {
    h = (Math.imul(h, 31) + name.charCodeAt(i)) | 0;
  }
  return mulberry32(h >>> 0);
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function pickWeighted(rng, entries) {
  let total = 0;
  for (const entry of entries) total += entry.weight;
  let roll = rng() * total;
  for (const entry of entries) {
    roll -= entry.weight;
    if (roll <= 0) return entry.value;
  }
  return entries[entries.length - 1].value;
}

export function shuffle(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** A smooth deterministic pulse from simulation time: 0..1, rising and
 *  falling, used for anomaly beacons and engine glow. Never Date.now. */
export function simPulse(simTime, period, phase) {
  const t = (simTime / period + phase) % 1;
  return t < 0.5 ? t * 2 : 2 - t * 2;
}

/** Deterministic twinkle for a star with a fixed index and sim time. */
export function starTwinkle(index, simTime) {
  return 0.55 + 0.45 * Math.sin(simTime * 1.7 + index * 2.399963);
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? value : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function formatClock(totalSeconds) {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function formatNumber(n) {
  return Math.floor(n).toLocaleString('en-US');
}

export function formatCredits(n) {
  return `${formatNumber(n)} CR`;
}

/** A deterministic 32-bit hash of a string, for naming streams by text. */
export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

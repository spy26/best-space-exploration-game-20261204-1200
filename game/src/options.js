// KEPLER DRIFT — options. Difficulty, music, and accessibility settings,
// kept in localStorage and applied at boot. Three difficulties change the
// numbers the simulation spends (fuel, storm time, prices); the fiction
// stays the same, only the margin changes. Nothing here is a cheat: the
// hardest setting is the one the leaderboard assumes.

export const OPTIONS_KEY = 'kepler-drift.options';

/** The three difficulties. */
export const DIFFICULTIES = {
  cadet: {
    id: 'cadet', name: 'CADET', desc: 'Learning the ropes. Generous fuel, a slow storm, kind prices.',
    fuelUse: 0.8, stormSeconds: 330, priceMod: 1.1, damageMod: 0.7,
  },
  captain: {
    id: 'captain', name: 'CAPTAIN', desc: 'The intended survey. Fuel is honest, the storm is on schedule.',
    fuelUse: 1.0, stormSeconds: 252, priceMod: 1.0, damageMod: 1.0,
  },
  veteran: {
    id: 'veteran', name: 'VETERAN', desc: 'For pilots who have flown the arm before. Tight fuel, fast storm.',
    fuelUse: 1.25, stormSeconds: 195, priceMod: 0.9, damageMod: 1.3,
  },
};

/** Default options. */
export function defaultOptions() {
  return {
    difficulty: 'captain',
    music: true,
    musicVolume: 0.5,
    sfxVolume: 0.7,
    reducedMotion: false,
    highContrast: false,
    showHints: true,
    autosave: true,
  };
}

/** Load options from storage, falling back to defaults for anything missing. */
export function loadOptions() {
  const defaults = defaultOptions();
  try {
    const raw = window.localStorage.getItem(OPTIONS_KEY);
    if (!raw) return defaults;
    const data = JSON.parse(raw);
    return { ...defaults, ...data };
  } catch {
    return defaults;
  }
}

/** Persist options. */
export function saveOptions(options) {
  try {
    window.localStorage.setItem(OPTIONS_KEY, JSON.stringify(options));
    return true;
  } catch {
    return false;
  }
}

/** The active difficulty's tuning. */
export function difficultyTuning(options) {
  return DIFFICULTIES[options.difficulty] || DIFFICULTIES.captain;
}

/** Apply difficulty to a fresh state: storm clock and fuel use. */
export function applyDifficulty(state, options) {
  const tuning = difficultyTuning(options);
  state.stormIn = tuning.stormSeconds;
  state.difficulty = tuning.id;
  state.difficultyTuning = tuning;
  return tuning;
}

/** Cycle the difficulty: cadet → captain → veteran → cadet. */
export function nextDifficulty(options) {
  const order = ['cadet', 'captain', 'veteran'];
  const idx = order.indexOf(options.difficulty);
  options.difficulty = order[(idx + 1) % order.length];
  saveOptions(options);
  return options.difficulty;
}

/** Toggle helpers, each persisting immediately. */
export function toggleMusic(options) {
  options.music = !options.music;
  saveOptions(options);
  return options.music;
}

export function toggleSfx(options) {
  options.sfxVolume = options.sfxVolume > 0 ? 0 : 0.7;
  saveOptions(options);
  return options.sfxVolume;
}

export function toggleReducedMotion(options) {
  options.reducedMotion = !options.reducedMotion;
  saveOptions(options);
  return options.reducedMotion;
}

export function toggleHighContrast(options) {
  options.highContrast = !options.highContrast;
  saveOptions(options);
  return options.highContrast;
}

export function toggleHints(options) {
  options.showHints = !options.showHints;
  saveOptions(options);
  return options.showHints;
}

export function toggleAutosave(options) {
  options.autosave = !options.autosave;
  saveOptions(options);
  return options.autosave;
}

/** The options summary line for the title screen's footer. */
export function optionsLine(options) {
  const tuning = difficultyTuning(options);
  const parts = [`${tuning.name}`];
  parts.push(options.music ? 'MUSIC ON' : 'MUSIC OFF');
  if (options.reducedMotion) parts.push('REDUCED MOTION');
  if (options.highContrast) parts.push('HIGH CONTRAST');
  if (!options.showHints) parts.push('HINTS OFF');
  return parts.join(' · ');
}

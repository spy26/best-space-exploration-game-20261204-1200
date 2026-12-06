// KEPLER DRIFT — saving. The expedition persists between visits: three
// save slots in localStorage, an autosave every 30 seconds of mission time,
// and an export/import pair (a JSON string the player can copy) for moving
// a run between browsers. Only plain state is saved — no functions, no
// DOM — so a save can never execute code when it loads.
//
// What is saved: score, credits, cargo, upgrades, feats, missions, the
// discovery log, the ship's position and condition, the clock, and the
// economy. What is not saved: particles, the audio context, the tutorial
// overlay. A loaded run resumes exactly where the player left it, minus
// the dust on the windscreen.

export const SAVE_KEY_PREFIX = 'kepler-drift.save.';
export const SAVE_SLOTS = 3;
export const AUTOSAVE_SECONDS = 30;

/** Serialize the parts of a world worth keeping. */
export function serializeWorld(world) {
  const state = world.state;
  return {
    version: 1,
    savedAtMissionTime: state.missionTime,
    seed: state.seed,
    score: state.score,
    credits: state.credits,
    rank: state.rank,
    missionIndex: state.missionIndex,
    missionsDone: state.missionsDone,
    decodeProgress: state.decodeProgress,
    decoded: state.decoded,
    over: state.over,
    won: state.won,
    ship: {
      x: state.ship.x, y: state.ship.y,
      vx: state.ship.vx, vy: state.ship.vy, angle: state.ship.angle,
      hull: state.ship.hull, shield: state.ship.shield, fuel: state.ship.fuel,
    },
    rover: {
      x: state.rover.x, oxygen: state.rover.oxygen, suit: state.rover.suit,
      cargo: { ...state.rover.cargo }, landed: state.rover.landed,
      planet: state.rover.planet,
    },
    cargo: { ...state.cargo },
    upgradesOwned: [...state.upgradesOwned],
    featsEarned: [...state.featsEarned],
    log: state.log.slice(0, 8).map((e) => ({ ...e })),
    radio: state.radio.slice(-4).map((e) => ({ ...e })),
    planetsScanned: state.planets.filter((p) => p.scanned).map((p) => p.id),
    anomaliesScanned: state.anomalies.filter((a) => a.scanned).map((a) => a.id),
    sectorsSurveyed: [...state.sectorsSurveyed],
    lifepod: { ...state.lifepod },
    stats: JSON.parse(JSON.stringify(state.stats)),
    prices: { ...state.prices },
    economy: {
      wobble: { ...state.economy.wobble },
      totalProfit: state.economy.totalProfit,
      totalTrades: state.economy.totalTrades,
      bestTrade: state.economy.bestTrade,
      bestTradeDesc: state.economy.bestTradeDesc,
      ledger: state.economy.ledger.slice(-8),
    },
  };
}

/** Write a save into a slot. Returns true on success, false when storage
 *  is unavailable (private mode) or the data will not fit. */
export function saveToSlot(world, slot) {
  if (slot < 0 || slot >= SAVE_SLOTS) return false;
  try {
    const data = serializeWorld(world);
    window.localStorage.setItem(SAVE_KEY_PREFIX + slot, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

/** Read a save from a slot: the parsed data, or null when empty/broken. */
export function loadFromSlot(slot) {
  if (slot < 0 || slot >= SAVE_SLOTS) return null;
  try {
    const raw = window.localStorage.getItem(SAVE_KEY_PREFIX + slot);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1) return null;
    return data;
  } catch {
    return null;
  }
}

/** Apply loaded data onto a fresh world of the same seed. */
export function applySave(world, data) {
  const state = world.state;
  state.score = data.score;
  state.credits = data.credits;
  state.rank = data.rank;
  state.missionIndex = data.missionIndex;
  state.missionsDone = data.missionsDone;
  state.decodeProgress = data.decodeProgress;
  state.decoded = data.decoded;
  state.over = data.over;
  state.won = data.won;
  Object.assign(state.ship, data.ship);
  Object.assign(state.rover, data.rover);
  state.rover.cargo = { ...data.rover.cargo };
  state.cargo = { ...data.cargo };
  state.upgradesOwned = [...data.upgradesOwned];
  state.featsEarned = [...data.featsEarned];
  state.log = data.log.map((e) => ({ ...e }));
  state.radio = data.radio.map((e) => ({ ...e }));
  for (const id of data.planetsScanned) {
    const p = state.planets.find((x) => x.id === id);
    if (p) p.scanned = true;
  }
  for (const id of data.anomaliesScanned) {
    const a = state.anomalies.find((x) => x.id === id);
    if (a) a.scanned = true;
  }
  state.sectorsSurveyed = [...data.sectorsSurveyed];
  Object.assign(state.lifepod, data.lifepod);
  state.stats = JSON.parse(JSON.stringify(data.stats));
  state.prices = { ...data.prices };
  Object.assign(state.economy.wobble, data.economy.wobble);
  state.economy.totalProfit = data.economy.totalProfit;
  state.economy.totalTrades = data.economy.totalTrades;
  state.economy.bestTrade = data.economy.bestTrade;
  state.economy.bestTradeDesc = data.economy.bestTradeDesc;
  state.economy.ledger = data.economy.ledger.slice();
  // The clock resumes where it stopped, minus the storm's patience.
  state.missionTime = data.savedAtMissionTime;
  state.stormIn = Math.max(0, 252 - state.missionTime);
  state.view = 'map';
  state.screen = 'play';
  return state;
}

/** List the slots: what each holds, for the load screen. */
export function listSlots() {
  const out = [];
  for (let slot = 0; slot < SAVE_SLOTS; slot += 1) {
    const data = loadFromSlot(slot);
    out.push({
      slot,
      empty: !data,
      score: data ? data.score : 0,
      missions: data ? data.missionsDone : 0,
      missionTime: data ? data.savedAtMissionTime : 0,
      rank: data ? data.rank : '—',
    });
  }
  return out;
}

/** Delete a slot. */
export function deleteSlot(slot) {
  try {
    window.localStorage.removeItem(SAVE_KEY_PREFIX + slot);
    return true;
  } catch {
    return false;
  }
}

/** Export a save as a JSON string the player can copy elsewhere. */
export function exportSave(world) {
  return JSON.stringify(serializeWorld(world));
}

/** Import a save from a JSON string: the parsed data, or null when the
 *  string is not a save. Never evaluates the string. */
export function importSave(text) {
  try {
    const data = JSON.parse(text);
    if (!data || data.version !== 1 || typeof data.score !== 'number') return null;
    return data;
  } catch {
    return null;
  }
}

/** Autosave bookkeeping: how long since the last autosave, in mission
 *  seconds, and whether one is due. */
export function autosaveDue(lastAutosaveAt, missionTime) {
  return missionTime - lastAutosaveAt >= AUTOSAVE_SECONDS;
}

/** A one-line description of a slot for the load screen. */
export function describeSlot(slot) {
  const data = loadFromSlot(slot);
  if (!data) return `Slot ${slot + 1}: empty.`;
  const minutes = Math.floor(data.savedAtMissionTime / 60);
  const seconds = Math.floor(data.savedAtMissionTime % 60);
  return `Slot ${slot + 1}: ${data.rank}, ${data.score.toLocaleString('en-US')} pts, mission ${data.missionsDone + 1}/15, ${minutes}:${String(seconds).padStart(2, '0')} flown.`;
}

/** The slots summary: all three slots in one line each, for the load screen. */
export function slotsSummary() {
  return listSlots().map((s) => {
    if (s.empty) return `Slot ${s.slot + 1}: empty`;
    const minutes = Math.floor(s.missionTime / 60);
    return `Slot ${s.slot + 1}: ${s.rank}, ${s.score.toLocaleString('en-US')} pts, ${s.missions}/15 missions, ${minutes} min`;
  });
}

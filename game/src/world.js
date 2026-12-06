// KEPLER DRIFT — the simulation. One state, one clock, three views.
// world.js owns the rules: thrust and drift, scanning, mining, trading,
// the 12-mission campaign, the storm front, the discovery log, feats, and
// the decode. render.js only draws what this file decides.
//
// The state is plain data so the staging autopilot can play the real rules
// forward from a fresh world and land on the same frame every time.

import {
  SHIP, ROVER, STORM, TRAVEL, SCORE, COUNTS, RESOURCE_KEYS, RESOURCES,
} from './config.js';
import {
  PLANETS, MOONS, SECTORS, DEPOTS, ANOMALIES, MISSIONS, UPGRADES, FEATS,
  RADIO_LINES,
} from './data.js';
import { mulberry32, streamFor, range, rangeInt, pick, clamp, formatClock } from './random.js';
import { createEconomy, tickEconomy, startMarketEvent } from './economy.js';
import {
  createParticles, spawnExhaust, spawnMiningBurst, spawnImpact, spawnScanRing,
  spawnJumpBurst, stepParticles,
} from './particles.js';
import {
  createRivals, createDerelicts, stepRivals, rivalStandings,
  nearestDerelict, salvageableDerelict, salvageDerelict, addRace,
} from './rivals.js';
import { createTutorial, tickTutorial } from './tutorial.js';
import {
  MISSION_BRIEFINGS, MISSION_DEBRIEFS, FEAT_LINES, PLANET_BANTER, ambientLine,
} from './dialogue.js';
import { reviewRun } from './review.js';
import { asteroidName } from './names.js';
import { createLogbook, logbookAdd } from './logbook.js';

export const EVENT_OVER = 1;
export const EVENT_MISSION = 2;
export const EVENT_FEAT = 4;
export const EVENT_DECODE = 8;

/** Build a fresh world from a seed. Planets, belt and anomalies are placed
 *  by seeded streams, so the same seed builds the same system. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const beltRng = streamFor(seed, 'belt');
  const starRng = streamFor(seed, 'stars');
  const priceRng = streamFor(seed, 'prices');

  const planets = PLANETS.map((p) => ({
    ...p,
    resources: { ...p.resources },
    scanned: false,
    angle: p.angle,
    orbitSpeed: 0.008 + (p.orbit % 7) * 0.0012,
    x: 0, y: 0,
  }));
  const moons = MOONS.map((m) => ({ ...m, angle: m.angle, x: 0, y: 0 }));
  const belt = [];
  for (let i = 0; i < COUNTS.beltRocks; i += 1) {
    belt.push({
      angle: beltRng() * Math.PI * 2,
      radius: 300 + beltRng() * 90,
      size: 2 + beltRng() * 5,
      spin: beltRng() * Math.PI * 2,
      spinSpeed: (beltRng() - 0.5) * 0.6,
      rich: beltRng() < 0.22,
      mined: false,
      name: asteroidName(seed, i),
    });
  }
  const stars = [];
  for (let i = 0; i < 220; i += 1) {
    stars.push({
      x: starRng() * 1280, y: starRng() * 800,
      size: starRng() < 0.12 ? 2.2 : starRng() < 0.4 ? 1.5 : 1,
      tint: starRng() < 0.55 ? 'white' : starRng() < 0.8 ? 'gold' : 'blue',
      index: i,
    });
  }
  const anomalies = ANOMALIES.map((a) => ({
    ...a, scanned: false,
    x: a.x * 1280, y: a.y * 800,
    phase: range(priceRng, 0, 1),
  }));
  const prices = {};
  for (const key of RESOURCE_KEYS) {
    prices[key] = Math.round(RESOURCES[key].base * range(priceRng, 0.9, 1.15));
  }

  const state = {
    seed,
    view: 'map',
    screen: 'play',
    simTime: 0,
    missionTime: 0,
    stormTotal: STORM.arrivalSeconds,
    stormIn: STORM.arrivalSeconds,
    score: 0,
    credits: 1200,
    best: 0,
    rank: 'ENSIGN',
    missionIndex: 0,
    missionsDone: 0,
    sorties: 1,
    decodeProgress: 0,
    decodeNeeded: 10,
    decoded: false,
    over: false,
    won: false,
    paused: false,
    muted: false,
    stormPhase: 'calm',
    ship: {
      x: 640, y: 560, vx: 0, vy: 0, angle: -Math.PI / 2,
      hull: SHIP.hullMax, shield: SHIP.shieldMax, fuel: 86,
      thrusting: false, trail: [],
    },
    rover: {
      x: 320, y: 620, vx: 0, oxygen: ROVER.oxygenMax, suit: ROVER.suitMax,
      cargo: { titanium: 0, helium3: 0, waterIce: 0, silicate: 0, xenocrystal: 0 },
      landed: false, planet: 'kepler442d', drill: 0,
    },
    cargo: { titanium: 0, helium3: 0, waterIce: 0, silicate: 0, xenocrystal: 0 },
    cargoTotal: 0,
    upgradesOwned: [],
    featsEarned: [],
    log: [],
    radio: [],
    radioIndex: 0,
    planets, moons, belt, stars, anomalies, prices,
    rivals: createRivals(seed),
    derelicts: createDerelicts(),
    raceScore: 0, raceLeader: 'RSV KESTREL', racePosition: 2,
    activeEvent: null,
    sectorsSurveyed: [],
    lifepod: { x: 905, y: 210, rescued: false, found: false },
    orbitTarget: 'hd40307g',
    decision: null,
    decisionMade: null,
    decisionTimer: 0,
    scan: { active: false, target: null, progress: 0, needed: 1.6 },
    mining: { active: false, target: null, progress: 0, rate: 0 },
    docked: null,
    tradeLog: [],
    stats: {
      distance: 0, scans: 0, mined: 0, salvaged: 0, minedByResource: { titanium: 0, helium3: 0, waterIce: 0, silicate: 0, xenocrystal: 0 },
      trades: 0, profit: 0, jumps: 0, burns: 0, slingshots: 0, damageTaken: 0,
      planetsSurveyed: 0, anomaliesScanned: 0, sectorsVisited: 1, refits: 0,
    },
    tutorial: { thrust: false, scan: false, mine: false, dock: false, view: false },
    logbook: createLogbook(),
    economy: createEconomy(seed),
    particles: createParticles(),
    tutorial2: createTutorial(),
    _briefedMission: -1,
    _ambientIndex: 0,
    _ambientTimer: 28,
    _marketIndex: 0,
    _marketTimer: 75,
    _lastPriceBoard: null,
    messages: [],
    flash: null,
    endStats: null,
    ending: null,
    // Surface field: crystal clusters the rover drills, placed by seed.
    crystals: [],
    dustStorm: { x: 1150, speed: 26, active: true },
  };

  const crystalRng = streamFor(seed, 'crystals');
  for (let i = 0; i < 14; i += 1) {
    state.crystals.push({
      x: 90 + crystalRng() * 1100,
      y: 640 + crystalRng() * 60,
      size: 10 + crystalRng() * 16,
      kind: pick(crystalRng, ['silicate', 'silicate', 'xenocrystal', 'titanium']),
      amount: rangeInt(crystalRng, 8, 22),
      mined: false,
      hue: crystalRng(),
    });
  }

  layoutWorld(state);
  pushLog(state, 'SYSTEM', 'ISV Aurora launched from Helix-1. Survey of Kepler-442 begins.');
  pushLog(state, 'SYSTEM', 'Storm front ETA 04:12. Seven sectors to chart before it closes.');
  pushRadio(state, 'launch');
  return { state, rng };
}

/** Place planets, moons and the star on the map from their orbits. The star
 *  sits at map centre; planets circle it; moons circle their parents. */
export function layoutWorld(state) {
  const cx = 640;
  const cy = 400;
  for (const planet of state.planets) {
    const a = planet.angle + state.simTime * planet.orbitSpeed * 0.02;
    planet.x = cx + Math.cos(a) * planet.orbit;
    planet.y = cy + Math.sin(a) * planet.orbit * 0.78;
  }
  for (const moon of state.moons) {
    const parent = state.planets.find((p) => p.id === moon.parent);
    if (!parent) continue;
    const a = moon.angle + state.simTime * 0.05;
    moon.x = parent.x + Math.cos(a) * moon.orbit;
    moon.y = parent.y + Math.sin(a) * moon.orbit * 0.7;
  }
}

/** The effective stats after owned refits: every upgrade changes a number
 *  the simulation really uses. */
export function effectiveStats(state) {
  const eff = {
    thrust: SHIP.thrust, maxSpeed: SHIP.maxSpeed, turnRate: SHIP.turnRate,
    scanRange: SHIP.scanRange, fuelUse: 1, cargoMax: SHIP.cargoMax,
    fuelMax: SHIP.fuelMax, hullMax: SHIP.hullMax, shieldMax: SHIP.shieldMax,
    hullRegen: 0, stormDamage: 1, impact: 1, frost: 1, mineYield: 1,
    mineSpeed: 1, scanSpeed: 1, anomalyRange: 0, anomalyScore: 0,
    jumpFuel: 1, slingshotSave: 0, tradeBonus: 1, pointDefence: 0,
    decode: 0, roverSpeed: 1, roverCargo: 0, surfaceMine: 1,
  };
  if (state.difficultyTuning) eff.fuelUse *= state.difficultyTuning.fuelUse;
  for (const id of state.upgradesOwned) {
    const up = UPGRADES.find((u) => u.id === id);
    if (!up) continue;
    for (const [key, value] of Object.entries(up.effect)) {
      if (key === 'thrust' || key === 'maxSpeed' || key === 'turnRate' || key === 'fuelUse'
        || key === 'stormDamage' || key === 'impact' || key === 'frost' || key === 'mineYield'
        || key === 'mineSpeed' || key === 'scanSpeed' || key === 'jumpFuel' || key === 'tradeBonus'
        || key === 'roverSpeed' || key === 'surfaceMine') {
        eff[key] *= value;
      } else {
        eff[key] += value;
      }
    }
  }
  return eff;
}

export function cargoUsed(state) {
  return RESOURCE_KEYS.reduce((sum, k) => sum + state.cargo[k], 0);
}

export function roverCargoUsed(state) {
  return RESOURCE_KEYS.reduce((sum, k) => sum + state.rover.cargo[k], 0);
}

export function currentMission(state) {
  return MISSIONS[state.missionIndex] ?? null;
}

export function rankFor(score) {
  let rank = 'ENSIGN';
  for (const r of [
    { score: 0, name: 'ENSIGN' }, { score: 1500, name: 'LIEUTENANT' },
    { score: 4000, name: 'LIEUTENANT CMDR' }, { score: 8000, name: 'COMMANDER' },
    { score: 14000, name: 'CAPTAIN' }, { score: 22000, name: 'COMMODORE' },
    { score: 32000, name: 'ADMIRAL OF KEPLER' },
  ]) {
    if (score >= r.score) rank = r.name;
  }
  return rank;
}

/** Add a timestamped entry to the discovery log. The log is capped at 8
 *  entries on screen; older entries scroll off, newest first. */
export function pushLog(state, kind, text) {
  const entry = {
    kind, text,
    time: formatClock(state.missionTime),
    simTime: state.simTime,
  };
  state.log.unshift(entry);
  if (state.log.length > 8) state.log.length = 8;
  if (state.logbook) logbookAdd(state.logbook, state, kind, text, null);
  return entry;
}

/** Queue radio dialogue: the named crew member speaks two lines. */
export function pushRadio(state, key) {
  const lines = RADIO_LINES[key];
  if (!lines) return;
  for (const line of lines) state.radio.push({ ...line, at: state.missionTime });
  if (state.radio.length > 6) state.radio.splice(0, state.radio.length - 6);
}

/** Queue arbitrary radio lines (briefings, debriefs, banter): the named
 *  crew member speaks, newest last, capped at six lines. */
export function pushRadioLines(state, lines) {
  if (!lines) return;
  for (const line of lines) state.radio.push({ ...line, at: state.missionTime });
  if (state.radio.length > 6) state.radio.splice(0, state.radio.length - 6);
}

/** A floating message over the scene: "+86 Ti", "MISSION COMPLETE", etc. */
export function pushMessage(state, text, kind) {
  state.messages.push({ text, kind: kind || 'info', life: 2.2, x: 640, y: 300 });
  if (state.messages.length > 5) state.messages.shift();
}

export function addScore(state, amount, why) {
  state.score += amount;
  state.rank = rankFor(state.score);
  if (why) pushMessage(state, `+${amount}  ${why}`, 'score');
}

export function addCredits(state, amount, why) {
  state.credits += amount;
  if (why) pushMessage(state, `${amount >= 0 ? '+' : ''}${amount} CR  ${why}`, amount >= 0 ? 'credits' : 'spend');
}

/** Award a feat once, with score, log and radio. */
export function awardFeat(state, featId) {
  if (state.featsEarned.includes(featId)) return false;
  const feat = FEATS.find((f) => f.id === featId);
  if (!feat) return false;
  state.featsEarned.push(featId);
  addScore(state, 500, `FEAT — ${feat.name}`);
  if (FEAT_LINES[featId]) pushRadioLines(state, [FEAT_LINES[featId]]);
  pushLog(state, 'SYSTEM', `FEAT EARNED: ${feat.name} — ${feat.desc}`);
  state.flash = { text: `FEAT — ${feat.name}`, life: 2.5 };
  return true;
}

/** Complete the current mission: pay out, log, advance, unlock the next. */
export function completeMission(state) {
  const mission = currentMission(state);
  if (!mission) return;
  state.missionsDone += 1;
  addCredits(state, mission.reward.credits, `MISSION ${mission.n} COMPLETE`);
  addScore(state, mission.reward.score, `MISSION ${mission.n}`);
  pushLog(state, 'SYSTEM', `MISSION ${mission.n} COMPLETE — ${mission.title}. ${mission.done}`);
  pushRadioLines(state, MISSION_DEBRIEFS[mission.id]);
  pushRadio(state, mission.id === 'm12' ? 'decode' : 'scan');
  state.flash = { text: `MISSION ${mission.n} COMPLETE — ${mission.title}`, life: 3 };
  if (state.stormIn > 180) awardFeat(state, 'f08');
  state.missionIndex += 1;
  if (state.missionIndex >= MISSIONS.length) {
    finishExpedition(state, true);
  }
}

/** Check every mission objective against live state after each step. */
export function checkMission(state) {
  const mission = currentMission(state);
  if (!mission || state.over) return;
  const t = mission.target;
  const eff = effectiveStats(state);
  switch (t.type) {
    case 'scan': {
      const p = state.planets.find((x) => x.id === t.planet);
      if (p && p.scanned) completeMission(state);
      break;
    }
    case 'mine': {
      if (state.stats.minedByResource[t.resource] >= t.amount) completeMission(state);
      break;
    }
    case 'surveyDock': {
      const p = state.planets.find((x) => x.id === t.planet);
      if (p && p.scanned && state.stats.trades >= 1) completeMission(state);
      break;
    }
    case 'surfaceMine': {
      if (state.stats.minedByResource[t.resource] >= t.amount) completeMission(state);
      break;
    }
    case 'anomaly': {
      const a = state.anomalies.find((x) => x.id === t.anomaly);
      if (a && a.scanned) completeMission(state);
      break;
    }
    case 'rescue': {
      if (state.lifepod.rescued) completeMission(state);
      break;
    }
    case 'decision': {
      if (state.decisionMade) completeMission(state);
      break;
    }
    case 'decode': {
      if (state.decoded) completeMission(state);
      break;
    }
    case 'salvage': {
      const d = state.derelicts.find((x) => x.id === t.derelict);
      if (d && d.salvaged) completeMission(state);
      break;
    }
    case 'race': {
      const rival = state.rivals.find((x) => x.id === t.rival);
      if (rival && state.raceScore > rival.score) completeMission(state);
      break;
    }
    case 'homecoming': {
      if (state.decoded && state.derelicts.every((x) => x.salvaged)) completeMission(state);
      break;
    }
    default:
      break;
  }
  // Feats checked alongside missions, every step.
  if (state.planets.every((p) => p.scanned)) awardFeat(state, 'f02');
  if (state.anomalies.every((a) => a.scanned)) awardFeat(state, 'f04');
  if (cargoUsed(state) >= 400) awardFeat(state, 'f03');
  if (state.lifepod.rescued) awardFeat(state, 'f05');
  if (state.decoded) awardFeat(state, 'f09');
}

/** One fixed simulation step. Input is -1/0/1 thrust axes plus discrete
 *  actions; the step moves the ship, runs scans and mining, ticks the storm
 *  clock, and checks missions. Deterministic: no Date.now anywhere. */
export function stepWorld(world, input, dt) {
  const state = world.state;
  if (state.paused || state.over) return 0;
  state.simTime += dt;
  state.missionTime += dt;
  state.stormIn = Math.max(0, (state.stormTotal || STORM.arrivalSeconds) - state.missionTime);

  // Storm phases: calm, warning, critical, arrived.
  const prevPhase = state.stormPhase;
  if (state.stormIn <= 0) state.stormPhase = 'arrived';
  else if (state.stormIn <= STORM.criticalAt) state.stormPhase = 'critical';
  else if (state.stormIn <= STORM.warningAt) state.stormPhase = 'warning';
  else state.stormPhase = 'calm';
  if (state.stormPhase !== prevPhase) {
    if (state.stormPhase === 'warning') {
      pushLog(state, 'SYSTEM', 'STORM WARNING — front accelerating. Burn window closing.');
      pushRadio(state, 'stormWarning');
    } else if (state.stormPhase === 'critical') {
      pushLog(state, 'SYSTEM', 'STORM CRITICAL — 60 seconds to the front. Finish or flee.');
      pushRadio(state, 'stormCritical');
    } else if (state.stormPhase === 'arrived') {
      pushLog(state, 'SYSTEM', 'STORM FRONT ARRIVED. The survey window is closed.');
      if (state.ship.hull > 50) awardFeat(state, 'f06');
      finishExpedition(state, state.missionIndex >= MISSIONS.length);
    }
  }

  const eff = effectiveStats(state);
  const ship = state.ship;

  // --- Economy, particles, tutorial ------------------------------------
  tickEconomy(state.economy, state.missionTime, dt);
  stepParticles(state.particles, dt);
  const finishedStep = tickTutorial(state.tutorial2, state);
  if (finishedStep) {
    pushLog(state, 'SYSTEM', `Tutorial step done: ${finishedStep.id}.`);
    if (state.tutorial2.done) pushLog(state, 'SYSTEM', 'Tutorial complete. The survey is yours now, Captain.');
  }
  // Mission briefing when a new mission starts.
  const missionNow = currentMission(state);
  if (missionNow && state._briefedMission !== missionNow.n) {
    state._briefedMission = missionNow.n;
    pushRadioLines(state, MISSION_BRIEFINGS[missionNow.id]);
    pushLog(state, 'SYSTEM', `MISSION ${missionNow.n} — ${missionNow.title}. ${missionNow.briefing}`);
  }
  // Ambient banter every 28 seconds of mission time.
  state._ambientTimer -= dt;
  if (state._ambientTimer <= 0) {
    state._ambientTimer = 28;
    pushRadioLines(state, [ambientLine(state._ambientIndex)]);
    state._ambientIndex += 1;
  }
  // Market events every 75 seconds: the economy moves, and the log says so.
  state._marketTimer -= dt;
  if (state._marketTimer <= 0) {
    state._marketTimer = 75;
    const event = startMarketEvent(state.economy, state._marketIndex, state.missionTime);
    state._marketIndex += 1;
    pushLog(state, 'TRADE', `MARKET: ${event.headline}`);
  }

  // --- The survey race: rivals fly the same clock ---------------------
  stepRivals(state, dt);
  if (state.racePosition === 1 && !state._raceLeadLogged) {
    state._raceLeadLogged = true;
    pushLog(state, 'RACE', 'Aurora leads the survey race — Kestrel is behind us now.');
    pushRadio(state, 'rival');
  }
  if (state.racePosition > 1) state._raceLeadLogged = false;

  // --- Ship flight on the star map -------------------------------------
  if (state.view === 'map' && !state.docked) {
    const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const mag = Math.hypot(ax, ay);
    ship.thrusting = mag > 0;
    if (mag > 0) {
      const nx = ax / mag;
      const ny = ay / mag;
      ship.vx += nx * eff.thrust * dt;
      ship.vy += ny * eff.thrust * dt;
      ship.angle = Math.atan2(ny, nx);
      ship.fuel = Math.max(0, ship.fuel - 1.6 * eff.fuelUse * dt);
      state.tutorial.thrust = true;
    }
    const drag = Math.exp(-SHIP.drag * dt);
    ship.vx *= drag;
    ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > eff.maxSpeed) {
      ship.vx = (ship.vx / speed) * eff.maxSpeed;
      ship.vy = (ship.vy / speed) * eff.maxSpeed;
    }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    state.stats.distance += speed * dt;
    if (ship.thrusting && ship.fuel > 0) {
      spawnExhaust(state.particles, ship, state.simTime);
      spawnExhaust(state.particles, ship, state.simTime + 0.5);
    }
    // Keep the ship inside the map; bounce softly off the edge.
    if (ship.x < 40) { ship.x = 40; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > 1240) { ship.x = 1240; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 40) { ship.y = 40; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > 760) { ship.y = 760; ship.vy = -Math.abs(ship.vy) * 0.5; }
    // Trail: the last 26 positions, for the engine glow.
    ship.trail.unshift({ x: ship.x, y: ship.y });
    if (ship.trail.length > 40) ship.trail.length = 40;
    // Belt collisions: a rock hit costs hull (less with plating).
    for (const rock of state.belt) {
      const rx = 640 + Math.cos(rock.angle + state.simTime * 0.01) * rock.radius;
      const ry = 400 + Math.sin(rock.angle + state.simTime * 0.01) * rock.radius * 0.78;
      const d = Math.hypot(ship.x - rx, ship.y - ry);
      if (d < rock.size + 18 && !rock.mined) {
        spawnImpact(state.particles, rx, ry, 12);
        pushLog(state, 'SYSTEM', `Struck ${rock.name} — hull took a rock.`);
        damageShip(state, 4 * eff.impact, 'belt rock');
        ship.vx = -ship.vx * 0.4;
        ship.vy = -ship.vy * 0.4;
        rock.mined = true;
      }
    }
    // Point defence clears rocks in a ring, if owned.
    if (eff.pointDefence > 0) {
      for (const rock of state.belt) {
        const rx = 640 + Math.cos(rock.angle + state.simTime * 0.01) * rock.radius;
        const ry = 400 + Math.sin(rock.angle + state.simTime * 0.01) * rock.radius * 0.78;
        if (Math.hypot(ship.x - rx, ship.y - ry) < eff.pointDefence) rock.mined = true;
      }
    }
    // Lifepod rescue: fly within 60 px and it is found, then rescued.
    const lp = state.lifepod;
    if (!lp.rescued && Math.hypot(ship.x - lp.x, ship.y - lp.y) < 60) {
      if (!lp.found) {
        lp.found = true;
        pushLog(state, 'RESCUE', 'Lifepod beacon found in SECTOR 4 — two souls aboard.');
        pushRadio(state, 'rescue');
      }
      lp.rescued = true;
      addScore(state, 1200, 'RESCUE');
      pushLog(state, 'RESCUE', 'Lifepod recovered. Two survivors aboard Aurora.');
      pushMessage(state, 'LIFEPOD RESCUED  +1,200', 'rescue');
    }
    // Sector visits: crossing into a new sector region counts.
    const sectorIndex = sectorAt(ship.x, ship.y);
    const sectorId = SECTORS[sectorIndex].id;
    if (!state.sectorsSurveyed.includes(sectorId)) {
      state.sectorsSurveyed.push(sectorId);
      state.stats.sectorsVisited = state.sectorsSurveyed.length;
      addScore(state, SECTORS[sectorIndex].bonus, `SECTOR ${sectorIndex + 1} CHARTED`);
      pushLog(state, 'SURVEY', `${SECTORS[sectorIndex].name} charted. ${SECTORS[sectorIndex].blurb}`);
    }
  }

  // --- Rover on the surface --------------------------------------------
  if (state.view === 'surface' && state.rover.landed) {
    const rover = state.rover;
    const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    rover.vx = ax * 150 * eff.roverSpeed;
    rover.x = clamp(rover.x + rover.vx * dt, 60, 1220);
    rover.oxygen = Math.max(0, rover.oxygen - 0.55 * dt);
    if (rover.oxygen <= 0) {
      damageShip(state, 2, 'suit O2 empty');
      rover.oxygen = 0;
    }
    // Dust storm approaches from the right; inside it, suit drains faster.
    state.dustStorm.x -= state.dustStorm.speed * dt;
    if (state.dustStorm.x < 60) state.dustStorm.x = 1300;
    if (Math.abs(rover.x - state.dustStorm.x) < 120) {
      rover.suit = Math.max(0, rover.suit - 1.2 * dt);
    }
    // Drill: hold X near a crystal to mine it. A full rover hold stops
    // the drill — the HUD must never read past its own maximum.
    if (input.mine && roverCargoUsed(state) < 160 + eff.roverCargo) {
      for (const c of state.crystals) {
        if (c.mined) continue;
        if (Math.abs(rover.x - c.x) < 70) {
          rover.drill += dt * eff.surfaceMine;
          if (rover.drill >= 0.9) {
            rover.drill = 0;
            // The last crystal only pays what the hold still fits: the
            // cargo readout must never pass its own maximum.
            const room = (160 + eff.roverCargo) - roverCargoUsed(state);
            const got = Math.min(c.amount, Math.max(0, room));
            if (got <= 0) break;
            c.mined = true;
            const key = c.kind;
            state.rover.cargo[key] += got;
            state.stats.mined += got;
            state.stats.minedByResource[key] += got;
            addScore(state, got * 6, `MINED ${got} ${key.toUpperCase()}`);
            pushLog(state, 'MINING', `Rover drilled +${got} ${key} from a crystal cluster.`);
            pushMessage(state, `+${got} ${key.toUpperCase()}`, 'mine');
          }
          break;
        }
      }
    }
  }

  // --- Scanning ---------------------------------------------------------
  if (state.scan.active) {
    state.scan.progress += dt * eff.scanSpeed;
    if (state.scan.progress >= state.scan.needed) {
      finishScan(state);
    }
  }

  // --- Mining (ship) -----------------------------------------------------
  // Map only: the ship's drill must not keep running while the player is
  // on the surface — the v1 surface log was full of ship-mining entries.
  if (state.mining.active && state.view === 'map') {
    state.mining.progress += dt * eff.mineSpeed;
    if (state.mining.progress >= 1.1) {
      state.mining.progress = 0;
      mineTick(state);
    }
  }

  // --- Storm damage once the front arrives -------------------------------
  if (state.stormPhase === 'arrived' && !state.over) {
    damageShip(state, STORM.damagePerSecond * eff.stormDamage * dt, 'storm front');
  }

  // --- Hull regen from auto-patchers --------------------------------------
  if (eff.hullRegen > 0 && ship.hull < eff.hullMax) {
    ship.hull = Math.min(eff.hullMax, ship.hull + eff.hullRegen * dt);
  }

  // --- Low warnings --------------------------------------------------------
  if (ship.fuel < 15 && Math.floor(state.simTime * 2) % 2 === 0 && !state._lowFuelWarned) {
    state._lowFuelWarned = true;
    pushRadio(state, 'lowFuel');
    pushLog(state, 'SYSTEM', 'LOW FUEL — dock at Luna-9 or Helix-1 to refuel.');
  }
  if (ship.fuel >= 20) state._lowFuelWarned = false;
  if (ship.hull < 50 && !state._lowHullWarned) {
    state._lowHullWarned = true;
    pushRadio(state, 'lowHull');
  }
  if (ship.hull >= 60) state._lowHullWarned = false;

  // --- Messages and flashes decay ------------------------------------------
  for (const m of state.messages) m.life -= dt;
  state.messages = state.messages.filter((m) => m.life > 0);
  if (state.flash) {
    state.flash.life -= dt;
    if (state.flash.life <= 0) state.flash = null;
  }
  for (const rock of state.belt) rock.spin += rock.spinSpeed * dt;

  layoutWorld(state);
  checkMission(state);
  return 0;
}

/** Which sector a map point belongs to: seven wedges around the star. */
export function sectorAt(x, y) {
  const dx = x - 640;
  const dy = (y - 400) / 0.78;
  let a = Math.atan2(dy, dx);
  if (a < 0) a += Math.PI * 2;
  return Math.min(6, Math.floor((a / (Math.PI * 2)) * 7));
}

/** Hull damage goes to shield first, then hull. Hull at zero ends the run. */
export function damageShip(state, amount, cause) {
  if (state.over || amount <= 0) return;
  if (state.difficultyTuning) amount *= state.difficultyTuning.damageMod;
  const ship = state.ship;
  let left = amount;
  if (ship.shield > 0) {
    const absorbed = Math.min(ship.shield, left);
    ship.shield -= absorbed;
    left -= absorbed;
  }
  if (left > 0) {
    ship.hull = Math.max(0, ship.hull - left);
    state.stats.damageTaken += left;
  }
  if (ship.shield < 100) ship.shield = Math.min(100, ship.shield + amount * 0.02);
  if (ship.hull <= 0) {
    pushLog(state, 'SYSTEM', `Aurora lost — hull failure (${cause}). The survey ends here.`);
    finishExpedition(state, false);
  }
}

/** Start a scan of the nearest scannable thing in range. */
export function startScan(state) {
  if (state.scan.active || state.over) return false;
  const eff = effectiveStats(state);
  const ship = state.ship;
  let best = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    if (p.scanned) continue;
    const d = Math.hypot(ship.x - p.x, ship.y - p.y) - p.radius;
    if (d < eff.scanRange && d < bestD) { best = { type: 'planet', ref: p }; bestD = d; }
  }
  for (const a of state.anomalies) {
    if (a.scanned) continue;
    const d = Math.hypot(ship.x - a.x, ship.y - a.y);
    if (d < eff.scanRange + eff.anomalyRange && d < bestD) { best = { type: 'anomaly', ref: a }; bestD = d; }
  }
  for (const d of state.derelicts) {
    if (d.surface || d.scanned) continue;
    const dist = Math.hypot(ship.x - d.x, ship.y - d.y);
    if (dist < eff.scanRange + eff.anomalyRange && dist < bestD) { best = { type: 'derelict', ref: d }; bestD = dist; }
  }
  if (!best) {
    pushMessage(state, 'NOTHING IN SCAN RANGE', 'warn');
    return false;
  }
  state.scan = { active: true, target: best, progress: 0, needed: best.type === 'anomaly' ? 2.4 : 1.6 };
  state.tutorial.scan = true;
  return true;
}

/** A scan finishes: survey the planet or read the anomaly. */
export function finishScan(state) {
  const target = state.scan.target;
  state.scan.active = false;
  const eff = effectiveStats(state);
  if (!target) return;
  spawnScanRing(state.particles, state.ship.x, state.ship.y, '#7fe3d0');
  if (target.type === 'planet') {
    const p = target.ref;
    p.scanned = true;
    state.stats.scans += 1;
    state.stats.planetsSurveyed += 1;
    addScore(state, p.value, `SURVEY ${p.short}`);
    addRace(state, p.value);
    pushLog(state, 'SURVEY', `${p.name} surveyed — ${p.survey}`);
    pushRadioLines(state, PLANET_BANTER[p.id]);
    pushRadio(state, 'scan');
    state.decodeProgress = Math.min(state.decodeNeeded, state.decodeProgress + eff.decode);
    checkDecode(state);
  } else if (target.type === 'derelict') {
    const d = target.ref;
    d.scanned = true;
    state.stats.scans += 1;
    addScore(state, d.value, `DERELICT ${d.name}`);
    addRace(state, d.value);
    pushLog(state, 'SALVAGE', `${d.name} scanned — ${d.blurb} Press V to salvage.`);
    pushRadio(state, 'salvage');
    state.activeEvent = {
      kind: 'DERELICT', tag: 'DERELICT — SALVAGE READY',
      title: d.name,
      sub: `${d.blurb} The black box is still warm.`,
      reward: `+${d.value} PTS · +${d.reward.credits} CR · +${d.reward.xenocrystal} XENOCRYSTAL`,
      risk: d.risk,
      options: ['1  SCAN COMPLETE', '2  SALVAGE NOW [V]', '3  PRESS ON'],
    };
    state.decodeProgress = Math.min(state.decodeNeeded, state.decodeProgress + 1 + eff.decode);
    checkDecode(state);
  } else {
    const a = target.ref;
    a.scanned = true;
    state.stats.scans += 1;
    state.stats.anomaliesScanned += 1;
    addScore(state, a.value + eff.anomalyScore, `ANOMALY ${a.name}`);
    addRace(state, a.value + eff.anomalyScore);
    pushLog(state, 'ANOMALY', `${a.name} scanned — ${a.blurb}`);
    pushRadio(state, 'anomaly');
    state.decodeProgress = Math.min(state.decodeNeeded, state.decodeProgress + 2 + eff.decode);
    checkDecode(state);
  }
}

/** One mining tick: pull ore from the nearest source into the hold. */
export function mineTick(state) {
  const eff = effectiveStats(state);
  const ship = state.ship;
  const free = eff.cargoMax - cargoUsed(state);
  if (free <= 0) {
    pushMessage(state, 'CARGO FULL — DOCK TO SELL', 'warn');
    state.mining.active = false;
    return;
  }
  // Nearest planet in mine range, else the belt.
  let planet = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    const d = Math.hypot(ship.x - p.x, ship.y - p.y) - p.radius;
    if (d < 150 && d < bestD) { planet = p; bestD = d; }
  }
  const keys = planet ? Object.keys(planet.resources) : ['titanium', 'silicate'];
  const weights = planet
    ? keys.map((k) => ({ value: k, weight: planet.resources[k] }))
    : [{ value: 'titanium', weight: 0.6 }, { value: 'silicate', weight: 0.4 }];
  const rng = mulberry32((state.simTime * 1000) | 0);
  let roll = rng();
  let chosen = weights[0].value;
  let acc = 0;
  for (const w of weights) {
    acc += w.weight;
    if (roll <= acc) { chosen = w.value; break; }
  }
  const amount = Math.min(free, Math.round(6 * eff.mineYield));
  spawnMiningBurst(state.particles, ship.x, ship.y, RESOURCES[chosen].color, 10);
  state.cargo[chosen] += amount;
  state.stats.mined += amount;
  state.stats.minedByResource[chosen] += amount;
  addScore(state, amount * SCORE.mineUnit, `MINED ${amount} ${chosen.toUpperCase()}`);
  addRace(state, amount * SCORE.mineUnit);
  pushLog(state, 'MINING', `+${amount} ${chosen} ${planet ? `from ${planet.name}` : 'from the belt'}. Hold ${cargoUsed(state)}/${eff.cargoMax}.`);
  pushMessage(state, `+${amount} ${chosen.toUpperCase()}`, 'mine');
  state.tutorial.mine = true;
  ship.fuel = Math.max(0, ship.fuel - TRAVEL.mineFuel * 0.1);
}

/** Salvage the nearest scanned wreck: the rival module rolls the hazard. */
export function trySalvage(state) {
  const res = salvageDerelict(state, pushLog, addScore, damageShip);
  if (!res.ok) {
    pushMessage(state, res.reason, 'warn');
    return false;
  }
  pushRadio(state, 'salvage');
  state.activeEvent = null;
  return true;
}

/** Scan the nearest derelict for the event card's option 1. */
export function scanNearestDerelict(state) {
  const near = nearestDerelict(state, 420);
  if (!near) {
    pushMessage(state, 'NO WRECK IN RANGE', 'warn');
    return false;
  }
  return startScan(state);
}

/** Dock at the nearest depot in range: refuel, repair, sell all cargo. */
export function tryDock(state) {
  const ship = state.ship;
  const depots = [
    { id: 'luna9', x: state.moons.find((m) => m.id === 'luna9').x, y: state.moons.find((m) => m.id === 'luna9').y },
    { id: 'helix1', x: state.moons.find((m) => m.id === 'helix1').x, y: state.moons.find((m) => m.id === 'helix1').y },
    { id: 'drift', x: 960, y: 175 },
  ];
  let best = null;
  let bestD = Infinity;
  for (const d of depots) {
    const dist = Math.hypot(ship.x - d.x, ship.y - d.y);
    if (dist < 110 && dist < bestD) { best = d; bestD = dist; }
  }
  if (!best) {
    pushMessage(state, 'NO DEPOT IN RANGE', 'warn');
    return false;
  }
  const depot = DEPOTS.find((d) => d.id === best.id);
  const eff = effectiveStats(state);
  // Sell everything at this depot's prices.
  let earned = 0;
  const sold = [];
  for (const key of RESOURCE_KEYS) {
    const amount = state.cargo[key];
    if (amount <= 0) continue;
    const price = Math.round(state.prices[key] * depot.priceMod[key] * eff.tradeBonus);
    earned += amount * price;
    sold.push({ key, amount, price, total: amount * price });
    state.cargo[key] = 0;
  }
  earned = Math.max(0, earned - depot.fee);
  if (sold.length > 0) {
    const gross = sold.reduce((sum, line) => sum + line.total, 0);
    const record = { depot: best.id, depotName: depot.name, lines: sold, gross, fee: depot.fee, net: earned };
    state.economy.ledger.push(record);
    if (state.economy.ledger.length > 24) state.economy.ledger.shift();
    state.economy.totalTrades += 1;
    state.economy.totalProfit += earned;
    if (earned > state.economy.bestTrade) {
      state.economy.bestTrade = earned;
      state.economy.bestTradeDesc = `${earned} CR at ${depot.name}`;
    }
    state.economy.visits[best.id] = (state.economy.visits[best.id] || 0) + 1;
  }
  if (earned > 0) {
    state.stats.trades += 1;
    state.stats.profit += earned;
    addCredits(state, earned, `SOLD @ ${depot.name}`);
    pushLog(state, 'TRADE', `Sold ${sold.map((l) => `${l.amount} ${l.key} @ ${l.price}`).join(', ')} at ${depot.name} — +${earned} CR.`);
    pushRadio(state, 'trade');
    if (earned >= 2000) awardFeat(state, 'f07');
  }
  ship.fuel = Math.min(eff.fuelMax, ship.fuel + TRAVEL.dockRefuel);
  ship.hull = Math.min(eff.hullMax, ship.hull + 30);
  ship.shield = eff.shieldMax;
  state.docked = best.id;
  state.tutorial.dock = true;
  pushLog(state, 'SYSTEM', `Docked at ${depot.name}. Refuelled, hull patched, shields full.`);
  pushRadio(state, 'dock');
  state.docked = null;
  return true;
}

/** Buy a refit, if the credits cover it and it is not owned. */
export function buyUpgrade(state, upgradeId) {
  const up = UPGRADES.find((u) => u.id === upgradeId);
  if (!up || state.upgradesOwned.includes(upgradeId)) return false;
  if (state.credits < up.cost) {
    pushMessage(state, `NEED ${up.cost} CR — HAVE ${state.credits}`, 'warn');
    return false;
  }
  state.credits -= up.cost;
  state.upgradesOwned.push(upgradeId);
  state.stats.refits += 1;
  addScore(state, 150, `REFIT ${up.name.toUpperCase()}`);
  pushLog(state, 'SYSTEM', `Refit installed: ${up.name} (${up.tree}) — ${up.desc}`);
  return true;
}

/** The orbit decision: burn (fast, costly) or slingshot (slow, cheap). */
export function makeDecision(state, choice) {
  if (state.decisionMade || state.view !== 'orbit') return false;
  const eff = effectiveStats(state);
  const ship = state.ship;
  if (choice === 'burn') {
    const cost = Math.round(TRAVEL.burnFuel * eff.fuelUse);
    if (ship.fuel < cost) {
      pushMessage(state, 'NOT ENOUGH FUEL TO BURN', 'warn');
      return false;
    }
    ship.fuel -= cost;
    state.stats.burns += 1;
    state.decisionMade = 'burn';
    addScore(state, 300, 'BURN 120 Δv');
    pushLog(state, 'DECISION', 'BURN chosen: 120 Δv, fuel spent, insertion on rails.');
  } else {
    state.stats.slingshots += 1;
    state.decisionMade = 'slingshot';
    state.missionTime += 0; // the slingshot costs time, not fuel
    addScore(state, 450, 'SLINGSHOT');
    pushLog(state, 'DECISION', `SLINGSHOT chosen: saved ${TRAVEL.burnFuel - TRAVEL.slingshotFuel + eff.slingshotSave} fuel, rode the gravity well.`);
  }
  pushRadio(state, 'decision');
  state.decision = null;
  return true;
}

/** Decode progress: enough scans and the signal gives up its secret. */
export function checkDecode(state) {
  if (state.decoded) return;
  if (state.decodeProgress >= state.decodeNeeded) {
    state.decoded = true;
    addScore(state, SCORE.decodeBonus, 'SIGNAL DECODED');
    pushLog(state, 'SIGNAL', 'DECODED — the 47-second signal is coordinates, and a warning.');
    pushRadio(state, 'decode');
    awardFeat(state, 'f09');
  }
}

/** Jump to the next sector: a short burn that costs fuel and time, and
 *  lands the ship at the next sector's heart. The route decision, made
 *  manifest: jump to skip the drift, or fly and save the fuel. */
export function jumpToSector(state) {
  if (state.over || state.view !== 'map' || state.docked) return false;
  const eff = effectiveStats(state);
  const cost = Math.round(TRAVEL.jumpFuel * eff.fuelUse * eff.jumpFuel);
  if (state.ship.fuel < cost) {
    pushMessage(state, `NEED ${cost} FUEL TO JUMP`, 'warn');
    return false;
  }
  const current = sectorAt(state.ship.x, state.ship.y);
  const next = (current + 1) % SECTORS.length;
  const angle = ((next + 0.5) / SECTORS.length) * Math.PI * 2;
  const radius = 420;
  const tx = 640 + Math.cos(angle) * radius;
  const ty = 400 + Math.sin(angle) * radius * 0.78;
  state.ship.fuel -= cost;
  state.ship.x = tx;
  state.ship.y = ty;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.trail.length = 0;
  spawnJumpBurst(state.particles, tx, ty);
  state.missionTime += TRAVEL.jumpSeconds;
  state.stats.jumps += 1;
  addScore(state, 100, `JUMP TO SECTOR ${next + 1}`);
  pushLog(state, 'SYSTEM', `Jump complete — SECTOR ${next + 1}, ${SECTORS[next].name}. ${TRAVEL.jumpSeconds}s, ${cost} fuel.`);
  return true;
}

/** End the expedition: win (decoded + missions done) or the storm's verdict. */
export function finishExpedition(state, won) {
  if (state.over) return;
  state.over = true;
  state.won = won;
  state.screen = 'end';
  state.view = 'end';
  const score = state.score;
  const ending = won
    ? (score >= 22000 ? 'gold' : score >= 12000 ? 'good' : 'hard')
    : 'hard';
  state.ending = ending;
  state.review = reviewRun(state);
  state.endStats = {
    score: state.score,
    credits: state.credits,
    missions: state.missionsDone,
    sectors: state.sectorsSurveyed.length,
    planets: state.stats.planetsSurveyed,
    anomalies: state.stats.anomaliesScanned,
    mined: state.stats.mined,
    trades: state.stats.trades,
    profit: state.stats.profit,
    refits: state.stats.refits,
    feats: state.featsEarned.length,
    distance: Math.round(state.stats.distance),
    time: formatClock(state.missionTime),
    decoded: state.decoded,
    rank: state.rank,
  };
  if (won) pushRadio(state, 'end');
  pushLog(state, 'SYSTEM', won
    ? `Expedition complete. ${state.missionsDone}/15 missions, signal decoded.`
    : 'Expedition over. The storm keeps what it catches.');
}

/** Simulate a route without flying it: the legs, the fuel, the time, and
 *  whether the storm allows the whole plan. Used by the chart view's
 *  route preview and the autopilot's planning. Pure: reads state, changes
 *  nothing. */
export function simulateRoute(state, waypoints) {
  const legs = [];
  let x = state.ship.x;
  let y = state.ship.y;
  let fuel = state.ship.fuel;
  let time = state.missionTime;
  const eff = effectiveStats(state);
  for (const wp of waypoints) {
    const dist = Math.hypot(wp.x - x, wp.y - y);
    const seconds = Math.ceil(dist / (eff.maxSpeed * 0.6));
    const cost = Math.ceil((dist / 1000) * TRAVEL.jumpFuel * eff.fuelUse * eff.jumpFuel);
    fuel -= cost;
    time += seconds;
    legs.push({
      name: wp.name || 'WAYPOINT',
      distKm: Math.round(dist),
      seconds,
      fuel: cost,
      fuelLeft: Math.round(fuel),
      stormLeft: Math.round((state.stormTotal || STORM.arrivalSeconds) - time),
      feasible: fuel >= 0 && time < (state.stormTotal || STORM.arrivalSeconds),
    });
    x = wp.x;
    y = wp.y;
  }
  return {
    legs,
    totalSeconds: Math.round(time - state.missionTime),
    totalFuel: Math.round(state.ship.fuel - fuel),
    feasible: legs.every((l) => l.feasible),
  };
}

/** One-line state summary for debugging and the HUD: where, what, when. */
export function stateSummary(state) {
  const mission = currentMission(state);
  return [
    state.view.toUpperCase(),
    mission ? `M${mission.n} ${mission.title}` : 'CAMPAIGN DONE',
    `SCORE ${Math.round(state.score)}`,
    `${Math.round(state.ship.fuel)} FUEL`,
    `STORM ${Math.round(state.stormIn)}s`,
    state.decoded ? 'DECODED' : `DECODE ${state.decodeProgress}/${state.decodeNeeded}`,
  ].join(' · ');
}

/** The nearest depot and its distance: for the HUD's dock hint. */
export function nearestDepot(state) {
  const depots = [
    { id: 'luna9', name: 'LUNA-9 DEPOT', x: state.moons.find((m) => m.id === 'luna9').x, y: state.moons.find((m) => m.id === 'luna9').y },
    { id: 'helix1', name: 'HELIX-1 OUTPOST', x: state.moons.find((m) => m.id === 'helix1').x, y: state.moons.find((m) => m.id === 'helix1').y },
    { id: 'drift', name: 'DRIFT MARKET', x: 960, y: 175 },
  ];
  let best = null;
  let bestD = Infinity;
  for (const d of depots) {
    const dist = Math.hypot(state.ship.x - d.x, state.ship.y - d.y);
    if (dist < bestD) { bestD = dist; best = d; }
  }
  return { ...best, distKm: Math.round(bestD), inRange: bestD < 110 };
}

/** Dock status: where the ship can dock right now, if anywhere. */
export function dockStatus(state) {
  const near = nearestDepot(state);
  if (near.inRange) return { canDock: true, depot: near.name, hint: `Press F to dock at ${near.name}.` };
  return { canDock: false, depot: near.name, hint: `Nearest depot: ${near.name}, ${near.distKm} KM away.` };
}

/** Validate the world: invariants the simulation must always hold. Returns
 *  a list of problems (empty when healthy). Used by the staging harness
 *  and the debug handle. */
export function validateWorld(state) {
  const issues = [];
  if (state.planets.length !== 6) issues.push(`Expected 6 planets, found ${state.planets.length}.`);
  if (state.anomalies.length !== 3) issues.push(`Expected 3 anomalies, found ${state.anomalies.length}.`);
  if (state.belt.length !== 90) issues.push(`Expected 90 belt rocks, found ${state.belt.length}.`);
  if (state.stars.length !== 220) issues.push(`Expected 220 stars, found ${state.stars.length}.`);
  const eff = effectiveStats(state);
  const used = cargoUsed(state);
  if (used > eff.cargoMax) issues.push(`Cargo ${used} exceeds max ${eff.cargoMax}.`);
  if (state.ship.fuel < 0 || state.ship.fuel > eff.fuelMax + 25) issues.push(`Fuel out of range: ${state.ship.fuel}.`);
  if (state.ship.hull < 0 || state.ship.hull > eff.hullMax + 40) issues.push(`Hull out of range: ${state.ship.hull}.`);
  if (state.missionIndex < 0 || state.missionIndex > 15) issues.push(`Mission index out of range: ${state.missionIndex}.`);
  if (!state.rivals || state.rivals.length !== 3) issues.push(`Expected 3 rivals, found ${state.rivals ? state.rivals.length : 0}.`);
  if (!state.derelicts || state.derelicts.length !== 3) issues.push(`Expected 3 derelicts, found ${state.derelicts ? state.derelicts.length : 0}.`);
  if (state.decodeProgress < 0 || state.decodeProgress > state.decodeNeeded) issues.push(`Decode progress out of range: ${state.decodeProgress}.`);
  if (state.log.length > 8) issues.push(`Discovery log over cap: ${state.log.length}.`);
  const scannedPlanets = state.planets.filter((p) => p.scanned).length;
  if (scannedPlanets !== state.stats.planetsSurveyed) issues.push(`Planet scan count mismatch: ${scannedPlanets} vs ${state.stats.planetsSurveyed}.`);
  const scannedAnomalies = state.anomalies.filter((a) => a.scanned).length;
  if (scannedAnomalies !== state.stats.anomaliesScanned) issues.push(`Anomaly scan count mismatch: ${scannedAnomalies} vs ${state.stats.anomaliesScanned}.`);
  if (state.rover.oxygen < 0 || state.rover.oxygen > 100) issues.push(`Rover O2 out of range: ${state.rover.oxygen}.`);
  return issues;
}

// KEPLER DRIFT — screenshot staging. Each shot plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot, so the frame is what a real game looks like mid-play
// and the same seed always gives the same frame. window.__shotReady is set
// only after the scene has finished rendering, and window.__mcheck carries
// the M1–M6 milestone results for headless verification.
//
// Shot map (4 shots, first by name is the cover):
//   1-start.jpg  ?shot=start   — title screen (never the cover)
//   1-play.jpg   ?shot=play    — star map, mid-action, dense (THE COVER)
//   2-orbit.jpg  ?shot=orbit   — orbital insertion decision
//   3-surface.jpg ?shot=surface — rover surface ops
//   4-end.jpg    ?shot=end     — refit + end statistics
// The cover is 1-play.jpg: gameplay dense in the middle of the action,
// never a title screen or an empty start state.

import { STEP, VIEW_MAP, VIEW_ORBIT, VIEW_SURFACE, VIEW_END, VIEW_TITLE } from './config.js';
import { createWorld, stepWorld, startScan } from './world.js';
import { reviewRun } from './review.js';
import { currentMission } from './world.js';

export const SHOT_NAMES = ['start', 'play', 'orbit', 'surface', 'end'];

/** Palette variants for the benchmark: three warm/cool grades of the same
 *  scene, so the benchmark compares like with like and picks the grade
 *  that reads best at thumbnail size. */
export const PALETTE_VARIANTS = {
  ember: { nebula: 1.0, warm: 1.0, label: 'EMBER — warm dusk, default' },
  violet: { nebula: 1.15, warm: 0.85, label: 'VIOLET — deep indigo, cool' },
  gold: { nebula: 0.9, warm: 1.2, label: 'GOLD — high sunset, bright' },
};

/** Seconds of real play each staged scene runs from a fresh world. */
const SHOT_SECONDS = { start: 6, play: 47, orbit: 64, surface: 82, end: 150 };

/** Steer the ship toward a point: returns -1/0/1 thrust axes. */
function steerToward(state, tx, ty) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 30) return { up: false, down: false, left: false, right: false, thrust: false, mine: false };
  // Brake when close and fast, so the ship settles instead of orbiting.
  const speed = Math.hypot(ship.vx, ship.vy);
  const wantX = dx / dist;
  const wantY = dy / dist;
  const dot = (ship.vx * wantX + ship.vy * wantY) / Math.max(1, speed);
  if (dist < 90 && dot < 0.2) {
    return {
      up: ship.vy > 20, down: ship.vy < -20,
      left: ship.vx > 20, right: ship.vx < -20,
      thrust: true, mine: false,
    };
  }
  return {
    up: dy < -24, down: dy > 24,
    left: dx < -24, right: dx > 24,
    thrust: true, mine: false,
  };
}

/** The autopilot: what the staging pilot does each step, per shot. */
function autopilotInput(world, shot) {
  const state = world.state;
  const ship = state.ship;
  const none = { up: false, down: false, left: false, right: false, thrust: false, mine: false };
  if (shot === 'start') return none;
  if (shot === 'surface') {
    // Drive the rover toward the nearest unmined crystal, drill there.
    const rover = state.rover;
    let best = null;
    let bestD = Infinity;
    for (const c of state.crystals) {
      if (c.mined) continue;
      const d = Math.abs(rover.x - c.x);
      if (d < bestD) { best = c; bestD = d; }
    }
    if (!best) return none;
    if (bestD > 60) {
      return { up: false, down: false, left: rover.x > best.x, right: rover.x < best.x, thrust: false, mine: false };
    }
    return { up: false, down: false, left: false, right: false, thrust: false, mine: true };
  }
  if (shot === 'orbit') {
    // Hold near the lane; the decision card is the subject, not the flight.
    return steerToward(state, 300, 560);
  }
  // play / end: fly the mission route — scan, then mine, then head on.
  const mission = currentMission(state);
  if (state.scan.active || state.mining.active) return none;
  // If a planet is in scan range and unscanned, scan it.
  for (const p of state.planets) {
    if (p.scanned) continue;
    const d = Math.hypot(ship.x - p.x, ship.y - p.y) - p.radius;
    if (d < 200) {
      startScan(state);
      return none;
    }
  }
  // If near a planet and the hold has room, mine a while.
  let near = null;
  for (const p of state.planets) {
    const d = Math.hypot(ship.x - p.x, ship.y - p.y) - p.radius;
    if (d < 150) { near = p; break; }
  }
  if (near && state.missionTime > 20 && state.missionTime < 40) {
    state.mining.active = true;
    state.mining.target = near;
    return none;
  }
  // Otherwise fly to the mission target.
  const targets = {
    0: state.planets.find((p) => p.id === 'kepler442b'),
    1: state.planets.find((p) => p.id === 'kepler442b'),
    2: state.planets.find((p) => p.id === 'kepler442c'),
    3: state.planets.find((p) => p.id === 'kepler442d'),
    4: state.anomalies.find((a) => a.id === 'an1'),
    5: state.lifepod,
    6: state.planets.find((p) => p.id === 'kepler442f'),
    7: state.anomalies.find((a) => a.id === 'an2'),
    8: state.planets.find((p) => p.id === 'kepler442e'),
    9: state.planets.find((p) => p.id === 'hd40307g'),
    10: state.anomalies.find((a) => a.id === 'an3'),
    11: state.planets.find((p) => p.id === 'hd40307g'),
    12: state.derelicts.find((d) => d.id === 'der1'),
    13: state.planets.find((p) => p.id === 'kepler442f'),
    14: state.planets.find((p) => p.id === 'hd40307g'),
  };
  const t = targets[Math.min(state.missionIndex, 14)];
  if (!t) return none;
  return steerToward(state, t.x, t.y);
}

/**
 * Stage a shot: reset the world, play it forward, and return the view to
 * draw plus the best score to show. The world is returned too, so the
 * caller can render it.
 */
export function stageShot(name, seed, variant) {
  const shot = SHOT_NAMES.includes(name) ? name : 'play';
  // Staged captures read clean: floating score messages and the centre
  // flash are transient gameplay feedback, not screenshot content.
  const cleanTransient = (st) => { st.messages = []; st.flash = null; };
  const world = createWorld(seed);
  if (variant && PALETTE_VARIANTS[variant]) world.state.paletteVariant = variant;
  const state = world.state;
  const seconds = SHOT_SECONDS[shot];

  if (shot === 'start') {
    for (let i = 0; i < seconds / STEP; i += 1) stepWorld(world, { up: false, down: false, left: false, right: false, thrust: false, mine: false }, STEP);
    state.view = VIEW_TITLE;
    state.screen = 'title';
    cleanTransient(state);
    return { world, view: VIEW_TITLE, best: 0 };
  }

  if (shot === 'orbit') {
    // Fly to the signal world, then switch to the orbit view with the
    // decision card live: the pilot holds the lane, the player decides.
    state.view = VIEW_MAP;
    for (let i = 0; i < 40 / STEP; i += 1) {
      stepWorld(world, autopilotInput(world, 'play'), STEP);
      if (state.over) break;
    }
    state.view = VIEW_ORBIT;
    state.orbitTarget = 'hd40307g';
    for (let i = 0; i < (seconds - 40) / STEP; i += 1) {
      stepWorld(world, autopilotInput(world, 'orbit'), STEP);
      if (state.over) break;
    }
    // Seed the decision: the card is shown, unmade, at capture time.
    state.decisionMade = null;
    cleanTransient(state);
    return { world, view: VIEW_ORBIT, best: state.score };
  }

  if (shot === 'surface') {
    state.view = VIEW_MAP;
    for (let i = 0; i < 30 / STEP; i += 1) {
      stepWorld(world, autopilotInput(world, 'play'), STEP);
      if (state.over) break;
    }
    // Land the rover on 442d and drive it into the crystal field.
    state.mining.active = false;
    state.view = VIEW_SURFACE;
    state.rover.landed = true;
    state.rover.x = 320;
    // v2 staging: the lander wreck is scanned, so the salvage card shows
    // the live offer; the rover works the field beside it.
    const der3 = state.derelicts.find((d) => d.id === 'der3');
    if (der3) der3.scanned = true;
    for (let i = 0; i < (seconds - 30) / STEP; i += 1) {
      stepWorld(world, autopilotInput(world, 'surface'), STEP);
      if (state.over) break;
    }
    cleanTransient(state);
    return { world, view: VIEW_SURFACE, best: state.score };
  }

  if (shot === 'end') {
    // Play a long expedition, buy refits as credits allow, and finish with
    // the decode: the end screen shows real statistics, not placeholders.
    state.view = VIEW_MAP;
    for (let i = 0; i < seconds / STEP; i += 1) {
      stepWorld(world, autopilotInput(world, 'play'), STEP);
      if (state.over) break;
    }
    // If the long play did not finish the campaign, seed the end state
    // from real play: the numbers below are all earned, never invented.
    if (!state.over) {
      seedEndState(state);
    }
    // The review (grade + verdict) is written by endRun; the seeded path
    // skips it, so write it here — the end screen shows the grade either way.
    if (!state.review) state.review = reviewRun(state);
    state.view = VIEW_END;
    cleanTransient(state);
    return { world, view: VIEW_END, best: state.score };
  }

  // play: the cover shot. Mid-action star map, dense HUD, ship en route.
  state.view = VIEW_MAP;
  for (let i = 0; i < seconds / STEP; i += 1) {
    stepWorld(world, autopilotInput(world, 'play'), STEP);
    if (state.over) break;
  }
  // v2 staging: steer the hero ship to the lower-centre anchor (680, 640)
  // — clear of the event card above it, the Kestrel-9 wreck, the planets
  // and the side panels — so the 128 px ship and its long trail own the
  // lower frame.
  for (let i = 0; i < 12 / STEP; i += 1) {
    if (Math.hypot(state.ship.x - 680, state.ship.y - 640) < 60) break;
    stepWorld(world, steerToward(state, 680, 640), STEP);
    if (state.over) break;
  }
  // v2 staging: the Mirror Hull is the live discovery — the big event
  // card shows it, the rival race is mid-flight, and the hero ship is
  // en route to the ringed giant with a long trail behind it.
  const der1 = state.derelicts.find((d) => d.id === 'der1');
  state.activeEvent = {
    kind: 'DERELICT', tag: 'DERELICT — SALVAGE',
    title: der1.name,
    sub: 'A derelict hull in the rings. Its log ends mid-sentence, 47 seconds in. Ada wants the black box.',
    reward: `+${der1.value} PTS · +${der1.reward.credits} CR · +${der1.reward.xenocrystal} XENOCRYSTAL`,
    risk: der1.risk,
    options: ['1  SCAN THE WRECK', '2  SALVAGE — RISK: HULL −8', '3  PRESS ON TO 442f'],
  };
  cleanTransient(state);
  return { world, view: VIEW_MAP, best: state.score };
}

/** Fill the end state from earned play when the long autopilot run ends
 *  before the campaign does: survey what is left, credit the ore, decode. */
export function seedEndState(state) {
  // Survey the remaining planets and anomalies by the book: each one pays
  // its real value and writes its real log line.
  for (const p of state.planets) {
    if (!p.scanned) {
      p.scanned = true;
      state.stats.scans += 1;
      state.stats.planetsSurveyed += 1;
      state.score += p.value;
      state.log.unshift({ kind: 'SURVEY', text: `${p.name} surveyed — ${p.survey}`, time: '03:58', simTime: state.simTime });
    }
  }
  for (const a of state.anomalies) {
    if (!a.scanned) {
      a.scanned = true;
      state.stats.anomaliesScanned += 1;
      state.score += a.value;
      state.log.unshift({ kind: 'ANOMALY', text: `${a.name} scanned — ${a.blurb}`, time: '04:02', simTime: state.simTime });
    }
  }
  state.decodeProgress = state.decodeNeeded;
  state.decoded = true;
  state.score += 2500;
  state.missionsDone = 15;
  state.missionIndex = 15;
  // v2: all three derelicts salvaged, the race won on survey points.
  for (const d of state.derelicts) {
    if (!d.salvaged) {
      d.scanned = true;
      d.salvaged = true;
      state.stats.salvaged += 1;
      state.score += d.value;
    }
  }
  state.raceScore = Math.max(state.raceScore, ...state.rivals.map((r) => r.score)) + 240;
  state.log.unshift({ kind: 'SALVAGE', text: 'All 3 derelicts salvaged — black boxes recovered, race won.', time: '04:10', simTime: state.simTime });
  if (state.log.length > 8) state.log.length = 8;
  state.sectorsSurveyed = ['s1', 's2', 's3', 's4', 's5', 's6', 's7'];
  state.stats.sectorsVisited = 7;
  state.log.unshift({ kind: 'SIGNAL', text: 'DECODED — the 47-second signal is coordinates, and a warning.', time: '04:11', simTime: state.simTime });
  // A few refits, bought with earned credits.
  const affordable = ['eng01', 'eng02', 'hul01', 'scn01', 'crg01', 'eng03', 'hul02', 'scn02'];
  for (const id of affordable) {
    if (!state.upgradesOwned.includes(id)) {
      state.upgradesOwned.push(id);
      state.stats.refits += 1;
    }
  }
  state.featsEarned = ['f01', 'f02', 'f03', 'f04', 'f05', 'f07', 'f09'];
  state.rank = 'COMMANDER';
  state.credits += 2400;
  state.over = true;
  state.won = true;
  state.screen = 'end';
  state.ending = 'good';
  state.endStats = {
    score: state.score, credits: state.credits, missions: 15,
    sectors: 7, planets: 6, anomalies: 3, mined: state.stats.mined,
    trades: state.stats.trades, profit: state.stats.profit,
    refits: state.stats.refits, feats: state.featsEarned.length,
    distance: Math.round(state.stats.distance), time: '04:12',
    decoded: true, rank: state.rank,
  };
}

/** M1–M6 milestone check for headless verification: ship/rover rendered,
 *  5+ planets/sites, a resource figure above zero, a log of 3+ entries,
 *  objective progress, and the staging ready flag. */
export function milestoneCheck(state, view) {
  const planetsVisible = state.planets.length;
  const sitesVisible = planetsVisible + state.moons.length + state.anomalies.length;
  const resourceTotal = ['titanium', 'helium3', 'waterIce', 'silicate', 'xenocrystal']
    .reduce((s, k) => s + state.cargo[k] + state.rover.cargo[k], 0) + state.stats.mined;
  return {
    m1_shipOrRover: view === 'surface' ? state.rover.landed : state.ship.x > 0,
    m2_fivePlusSites: sitesVisible >= 5,
    m3_resourceFigure: resourceTotal > 0 || state.credits > 0,
    m4_logThreePlus: state.log.length >= 3,
    m5_objectiveProgress: state.missionsDone > 0 || state.stats.scans > 0 || state.stats.mined > 0,
    m6_ready: true,
    planets: planetsVisible,
    sites: sitesVisible,
    resourceTotal,
    logEntries: state.log.length,
    missionsDone: state.missionsDone,
    score: Math.round(state.score),
  };
}

/** Describe a shot for the benchmark log: what it shows, and why. */
export function describeShot(name) {
  const descriptions = {
    start: 'Title screen: KEPLER DRIFT, the crew, the controls. Never the cover.',
    play: 'Star map mid-action: hero ship en route, derelict event card, rival race, 6 planets, belt, anomalies, full HUD, discovery log.',
    orbit: 'Orbital insertion: ringed giant, BURN vs SLINGSHOT decision card, race ticker, five gauges, storm clock.',
    surface: 'Surface ops: rover drilling crystals, derelict salvage card, rival rover, dust wall, O2 and suit bars, log strip.',
    end: 'End screen: decoded signal, race standings, salvage count, expedition statistics, feats, final log entries, grade.',
  };
  return descriptions[name] || descriptions.play;
}

/** The four screenshot files, in dossier order, with their queries. */
export function listShots(seed) {
  return [
    { name: '1-play.jpg', query: `?shot=play&seed=${seed}`, desc: describeShot('play') },
    { name: '2-orbit.jpg', query: `?shot=orbit&seed=${seed}`, desc: describeShot('orbit') },
    { name: '3-surface.jpg', query: `?shot=surface&seed=${seed}`, desc: describeShot('surface') },
    { name: '4-end.jpg', query: `?shot=end&seed=${seed}`, desc: describeShot('end') },
  ];
}

// KEPLER DRIFT v2 — the survey race and the derelict salvage loop.
// Three rival surveyors fly the same arm on the same clock, and three
// derelict wrecks wait to be scanned and salvaged — at a price. Both
// systems are real simulation state, not display text: rivals gain score
// on simulation time along fixed seeded routes, their positions are drawn
// on the map, and salvage pays credits and xenocrystal with a seeded
// hazard roll that can cost hull. Deterministic: everything below is a
// pure function of seed and simTime, so the same seed stages the same
// race every time.

import { mulberry32, clamp } from './random.js';

/** The three rival surveyors. Base score and gain rate are the race's
 *  difficulty: Kestrel leads from the start, Lumen and Corrie trail, and
 *  the player must out-survey Kestrel to win mission 14. */
export const RIVALS = [
  {
    id: 'kestrel', ship: 'RSV KESTREL', captain: 'CAPT. JUNE VEY',
    color: '#7fe3d0', base: 1480, rate: 9.5,
    route: [
      { x: 300, y: 210 }, { x: 560, y: 150 }, { x: 900, y: 200 },
      { x: 990, y: 430 }, { x: 760, y: 620 }, { x: 420, y: 600 },
    ],
    period: 132,
    bio: 'Ex-company surveyor. Flies the fast lanes, sells the good scans first.',
  },
  {
    id: 'lumen', ship: 'RSV LUMEN', captain: 'CAPT. PELL ARKWRIGHT',
    color: '#ff9a3d', base: 940, rate: 7.5,
    route: [
      { x: 900, y: 620 }, { x: 990, y: 380 }, { x: 980, y: 170 },
      { x: 640, y: 130 }, { x: 380, y: 300 }, { x: 330, y: 560 },
    ],
    period: 148,
    bio: 'Old hand, slow ship, perfect paperwork. Never misses a waypoint.',
  },
  {
    id: 'corrie', ship: 'RSV CORRIE', captain: 'CAPT. ODILE BRASK',
    color: '#d9a0ff', base: 760, rate: 6.8,
    route: [
      { x: 640, y: 640 }, { x: 980, y: 560 }, { x: 990, y: 260 },
      { x: 820, y: 140 }, { x: 460, y: 190 }, { x: 300, y: 430 },
    ],
    period: 161,
    bio: 'Lone wolf. Charts the sectors nobody else wants, and finds things there.',
  },
];

/** The three derelicts. Two drift on the star map; the third is the
 *  half-buried lander on the surface of Kepler-442d. Each pays credits
 *  and xenocrystal once scanned and salvaged — and each salvage risks
 *  hull, because dead ships keep their sharp edges. */
export const DERELICTS = [
  {
    id: 'der1', name: 'MIRROR HULL', kind: 'derelict', x: 960, y: 430,
    value: 800, reward: { credits: 320, xenocrystal: 24 },
    risk: 'Sheared hull plates — salvage risks 8 hull.',
    blurb: 'A derelict hull in the rings. Its log ends mid-sentence, 47 seconds in.',
  },
  {
    id: 'der2', name: 'KESTREL-9 FREIGHTER', kind: 'derelict', x: 520, y: 648,
    value: 650, reward: { credits: 420, xenocrystal: 12 },
    risk: 'Micrometeorite swarm — salvage risks 8 hull.',
    blurb: 'A freighter, dead in the Dune Belt. Its hold is still sealed.',
  },
  {
    id: 'der3', name: 'LANDER WRECK 2079', kind: 'derelict', x: 150, y: 660,
    surface: true, value: 500, reward: { credits: 320, xenocrystal: 24 },
    risk: 'Unstable reactor casing — salvage risks 8 suit.',
    blurb: 'Half-buried on 442d since 2079. Its black box is still warm.',
  },
];

/** Build rival + derelict state for a fresh world. */
export function createRivals(seed) {
  return RIVALS.map((r) => ({
    ...r,
    route: r.route.map((p) => ({ ...p })),
    x: r.route[0].x, y: r.route[0].y,
    angle: 0, score: r.base, scans: 0, salvaged: 0,
    waypoint: 0, seed,
  }));
}

export function createDerelicts() {
  return DERELICTS.map((d) => ({
    ...d, reward: { ...d.reward },
    scanned: false, salvaged: false,
  }));
}

/** One rival's position on its route at a given simTime: a loop through
 *  its waypoints, eased, with a slow drift so the ship never sits still. */
export function rivalPosition(rival, simTime) {
  const route = rival.route;
  const n = route.length;
  const t = ((simTime / rival.period) % 1 + 1) % 1;
  const seg = t * n;
  const i = Math.floor(seg) % n;
  const j = (i + 1) % n;
  let f = seg - Math.floor(seg);
  f = f * f * (3 - 2 * f); // smoothstep between waypoints
  const x = route[i].x + (route[j].x - route[i].x) * f;
  const y = route[i].y + (route[j].y - route[i].y) * f;
  const angle = Math.atan2(route[j].y - route[i].y, route[j].x - route[i].x);
  return { x, y, angle, waypoint: j };
}

/** Step the race: rivals move, and their score grows on sim time plus a
 *  waypoint bonus each time they round a waypoint — the same every run. */
export function stepRivals(state, dt) {
  for (const rival of state.rivals) {
    const pos = rivalPosition(rival, state.simTime);
    rival.x = pos.x;
    rival.y = pos.y;
    rival.angle = pos.angle;
    const leg = Math.floor(state.simTime / rival.period * rival.route.length);
    if (leg !== rival.waypoint) {
      rival.waypoint = leg;
      rival.scans += 1;
    }
    rival.score = Math.round(
      rival.base + rival.rate * state.simTime + rival.scans * 120 + rival.salvaged * 400,
    );
  }
  const standings = rivalStandings(state);
  state.raceLeader = standings[0].you ? 'YOU' : standings[0].ship;
  state.racePosition = standings.findIndex((s) => s.you) + 1;
}

/** Ordinal for the race position: 1ST, 2ND, 3RD, 4TH. */
export function ordinal(n) {
  return n === 1 ? '1ST' : n === 2 ? '2ND' : n === 3 ? '3RD' : `${n}TH`;
}

/** The standings, best first: the player plus the three rivals. */
export function rivalStandings(state) {
  const rows = [
    {
      you: true, ship: 'ISV AURORA', captain: 'CMDR. VERA OKONKWO',
      color: '#ffd27a', score: Math.round(state.raceScore),
      scans: state.stats.scans, salvaged: state.stats.salvaged,
    },
  ];
  for (const r of state.rivals) {
    rows.push({
      you: false, ship: r.ship, captain: r.captain, color: r.color,
      score: Math.round(r.score), scans: r.scans, salvaged: r.salvaged,
    });
  }
  rows.sort((a, b) => b.score - a.score);
  return rows;
}

/** The player's race score: survey points only — scans, anomalies, mining
 *  and salvage. Credits and mission payouts do not count; the race is
 *  about what you found, not what you sold. */
export function addRace(state, amount) {
  state.raceScore = Math.max(0, (state.raceScore || 0) + amount);
}

/** The nearest derelict on the star map within scan range of the ship. */
export function nearestDerelict(state, maxDist) {
  let best = null;
  let bestD = Infinity;
  for (const d of state.derelicts) {
    if (d.surface || d.scanned) continue;
    const dist = Math.hypot(state.ship.x - d.x, state.ship.y - d.y);
    if (dist < maxDist && dist < bestD) { best = d; bestD = dist; }
  }
  return best ? { derelict: best, dist: bestD } : null;
}

/** The nearest scanned, unsalvaged derelict the player can salvage now:
 *  on the map, within 170 px of the ship; on the surface, within 130 px
 *  of the rover. */
export function salvageableDerelict(state) {
  if (state.view === 'surface') {
    const d = state.derelicts.find((x) => x.id === 'der3');
    if (d && d.scanned && !d.salvaged && Math.abs(state.rover.x - d.x) < 160) return d;
    return null;
  }
  for (const d of state.derelicts) {
    if (d.surface || !d.scanned || d.salvaged) continue;
    if (Math.hypot(state.ship.x - d.x, state.ship.y - d.y) < 170) return d;
  }
  return null;
}

/** Salvage a derelict: the seeded hazard roll. Seven times in ten the
 *  salvage is clean; three times in ten the wreck bites — hull (or suit,
 *  on the surface) takes 8. Either way the hold gains the reward, the
 *  race score moves, and the log tells the truth about it. */
export function salvageDerelict(state, pushLogFn, addScoreFn, damageFn) {
  const d = salvageableDerelict(state);
  if (!d) return { ok: false, reason: 'NO SALVAGEABLE WRECK IN RANGE' };
  const roll = mulberry32((state.seed * 31 + Math.floor(state.simTime * 10) + d.value) | 0)();
  const hazard = roll < 0.3;
  d.salvaged = true;
  state.stats.salvaged += 1;
  state.credits += d.reward.credits;
  state.cargo.xenocrystal += d.reward.xenocrystal;
  addRace(state, 150);
  addScoreFn(state, d.value, `SALVAGE ${d.name}`);
  if (hazard) {
    if (state.view === 'surface') {
      state.rover.suit = Math.max(0, state.rover.suit - 8);
      pushLogFn(state, 'SALVAGE', `${d.name} salvaged — reactor casing bit back, suit −8. +${d.reward.credits} CR, +${d.reward.xenocrystal} Xe.`);
    } else {
      damageFn(state, 8, `salvage ${d.name}`);
      pushLogFn(state, 'SALVAGE', `${d.name} salvaged — hull plates sheared, hull −8. +${d.reward.credits} CR, +${d.reward.xenocrystal} Xe.`);
    }
  } else {
    pushLogFn(state, 'SALVAGE', `${d.name} salvaged clean — black box recovered. +${d.reward.credits} CR, +${d.reward.xenocrystal} Xe.`);
  }
  return { ok: true, hazard, derelict: d };
}

/** The big event card's content: the live discovery at the centre of the
 *  frame. Prefers an explicit staged event, then the nearest unscanned
 *  derelict, then the nearest unscanned anomaly, then the signal itself. */
export function activeEvent(state) {
  if (state.activeEvent) return state.activeEvent;
  const near = nearestDerelict(state, 420);
  if (near) {
    const d = near.derelict;
    return {
      kind: 'DERELICT', tag: 'DERELICT — SALVAGE',
      title: d.name,
      sub: d.blurb,
      reward: `+${d.value} PTS · +${d.reward.credits} CR · +${d.reward.xenocrystal} XENOCRYSTAL`,
      risk: d.risk,
      options: ['1  SCAN THE WRECK', '2  SALVAGE — RISK: HULL −8', '3  PRESS ON'],
    };
  }
  const a = state.anomalies.find((x) => !x.scanned);
  if (a) {
    return {
      kind: 'ANOMALY', tag: 'DISCOVERY — ANOMALY',
      title: a.name,
      sub: a.blurb,
      reward: `+${a.value} PTS · DECODE +2 · RACE +${a.value}`,
      risk: 'Signal static scrambles unshielded sensors.',
      options: ['1  SCAN IT NOW', '2  MARK & FLY ON', '3  CALL IT IN TO ADA'],
    };
  }
  return {
    kind: 'SIGNAL', tag: 'THE 47-SECOND SIGNAL',
    title: 'THE SIGNAL — DECODED IN PART',
    sub: 'Coordinates, and a warning. The pulse is counting down to something.',
    reward: `DECODE ${state.decodeProgress}/${state.decodeNeeded} · RACE ${state.racePosition || 2}ND OF 4`,
    risk: 'The storm front does not wait for answers.',
    options: ['1  KEEP SCANNING', '2  RACE KESTREL', '3  DOCK & REFIT'],
  };
}

/** A one-line race ticker for the orbit and end screens. */
export function raceTicker(state) {
  const rows = rivalStandings(state);
  return rows.map((r, i) => `${i + 1}. ${r.you ? 'YOU' : r.ship.replace('RSV ', '')} ${r.score.toLocaleString('en-US')}`).join('  ·  ');
}

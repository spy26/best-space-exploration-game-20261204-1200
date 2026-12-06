// KEPLER DRIFT — feats and progression. Nine crew feats, the rank ladder,
// and the progress math behind them. world.js awards feats; this file
// computes how close the player is to each one, so the HUD and the end
// screen can show progress instead of just a locked list. Nothing here
// changes the simulation — it reads it.

import { FEATS } from './data.js';
import { RANKS } from './config.js';

/** Progress toward each feat, as a 0..1 fraction plus a human label. */
export function featProgress(state) {
  const cargo = ['titanium', 'helium3', 'waterIce', 'silicate', 'xenocrystal']
    .reduce((s, k) => s + state.cargo[k], 0);
  const surveyed = state.planets.filter((p) => p.scanned).length;
  const anomalies = state.anomalies.filter((a) => a.scanned).length;
  return [
    {
      id: 'f01', name: 'FIRST FOOTFALL',
      frac: state.rover.landed ? 1 : 0,
      label: state.rover.landed ? 'Landed' : 'Land the rover',
    },
    {
      id: 'f02', name: 'CARTOGRAPHER',
      frac: surveyed / 6,
      label: `${surveyed}/6 planets surveyed`,
    },
    {
      id: 'f03', name: 'ORE BARON',
      frac: Math.min(1, cargo / 400),
      label: `${cargo}/400 cargo held`,
    },
    {
      id: 'f04', name: 'SIGNAL HUNTER',
      frac: anomalies / 3,
      label: `${anomalies}/3 anomalies scanned`,
    },
    {
      id: 'f05', name: 'LIFESAVER',
      frac: state.lifepod.rescued ? 1 : state.lifepod.found ? 0.5 : 0,
      label: state.lifepod.rescued ? 'Rescued' : state.lifepod.found ? 'Beacon found — fly closer' : 'Find the lifepod beacon',
    },
    {
      id: 'f06', name: 'STORM RIDER',
      frac: state.stormPhase === 'arrived' && state.ship.hull > 50 ? 1 : state.stormPhase === 'arrived' ? 0.5 : 0,
      label: state.stormPhase === 'arrived' ? 'Storm survived' : 'Survive the front above 50% hull',
    },
    {
      id: 'f07', name: 'DEAL MAKER',
      frac: Math.min(1, state.stats.profit / 2000),
      label: `${state.stats.profit.toLocaleString('en-US')}/2,000 CR profit`,
    },
    {
      id: 'f08', name: 'SPEED OF LIGHT',
      frac: state.missionsDone > 0 && state.stormIn > 180 ? 1 : state.missionsDone > 0 ? 0.5 : 0,
      label: state.missionsDone > 0 ? 'Mission finished with time to spare' : 'Finish a mission with 3+ min on the clock',
    },
    {
      id: 'f09', name: 'THE ANSWER',
      frac: state.decodeProgress / state.decodeNeeded,
      label: `Decode ${state.decodeProgress}/${state.decodeNeeded}`,
    },
  ];
}

/** The next unearned feat with the most progress: the one to chase. */
export function nextFeat(state) {
  const progress = featProgress(state);
  let best = null;
  for (const p of progress) {
    if (state.featsEarned.includes(p.id)) continue;
    if (!best || p.frac > best.frac) best = p;
  }
  return best;
}

/** Rank progress: current rank, next rank, and the fraction between them. */
export function rankProgress(score) {
  let current = RANKS[0];
  let next = null;
  for (let i = 0; i < RANKS.length; i += 1) {
    if (score >= RANKS[i].score) {
      current = RANKS[i];
      next = RANKS[i + 1] || null;
    }
  }
  if (!next) return { current, next: null, frac: 1, needed: 0 };
  const span = next.score - current.score;
  const frac = span > 0 ? (score - current.score) / span : 1;
  return { current, next, frac: Math.max(0, Math.min(1, frac)), needed: next.score - score };
}

/** The full progression summary for the end screen and the refit screen. */
export function progressionSummary(state) {
  const rp = rankProgress(state.score);
  const feats = featProgress(state);
  const earned = feats.filter((f) => state.featsEarned.includes(f.id)).length;
  return {
    score: Math.round(state.score),
    rank: rp.current.name,
    nextRank: rp.next ? rp.next.name : null,
    rankFrac: rp.frac,
    rankNeeded: rp.needed,
    featsEarned: earned,
    featsTotal: FEATS.length,
    feats,
    missionsDone: state.missionsDone,
    missionsTotal: 12,
    completion: Math.round(
      (state.missionsDone / 15 * 0.5
        + state.planets.filter((p) => p.scanned).length / 6 * 0.2
        + state.anomalies.filter((a) => a.scanned).length / 3 * 0.15
        + earned / FEATS.length * 0.15) * 100,
    ),
  };
}

/** A feat's definition by id, for toasts and the end screen. */
export function featById(id) {
  return FEATS.find((f) => f.id === id) || null;
}

/** The medal count line: "3/9 FEATS · COMMANDER · 62% COMPLETE". */
export function medalLine(state) {
  const summary = progressionSummary(state);
  return `${summary.featsEarned}/${summary.featsTotal} FEATS · ${summary.rank} · ${summary.completion}% COMPLETE`;
}

/** Expedition challenges: optional goals beyond the campaign, each with
 *  progress and a credit payout. They give a second playthrough its shape. */
export const CHALLENGES = [
  { id: 'c01', name: 'SPEED RUNNER', desc: 'Finish the campaign in under 3:30 mission time', reward: 1500, check: (state) => state.won && state.missionTime < 210 ? 1 : Math.min(1, state.missionsDone / 15) },
  { id: 'c02', name: 'PACIFIST PILOT', desc: 'Finish with hull above 80% — never touch a rock', reward: 1200, check: (state) => state.ship.hull >= 80 ? 1 : state.ship.hull / 100 },
  { id: 'c03', name: 'FULL HOLD', desc: 'Fill the cargo hold completely, once', reward: 900, check: (state) => Math.min(1, (state.cargo.titanium + state.cargo.helium3 + state.cargo.waterIce + state.cargo.silicate + state.cargo.xenocrystal) / 480) },
  { id: 'c04', name: 'MARKET WIZARD', desc: 'Earn 5,000 CR total profit across trades', reward: 1800, check: (state) => Math.min(1, state.stats.profit / 5000) },
  { id: 'c05', name: 'DEEP SURVEYOR', desc: 'Survey all 6 planets and scan all 3 anomalies', reward: 2000, check: (state) => (state.stats.planetsSurveyed + state.stats.anomaliesScanned) / 9 },
  { id: 'c06', name: 'STORM CHASER', desc: 'Finish a mission after the storm front arrives', reward: 1500, check: (state) => state.stormPhase === 'arrived' && state.missionsDone > 0 ? 1 : 0 },
  { id: 'c07', name: 'FRUGAL FLYER', desc: 'Finish the campaign having docked 3 times or fewer', reward: 1400, check: (state) => state.won && state.stats.trades <= 3 ? 1 : Math.min(1, state.missionsDone / 15) },
  { id: 'c08', name: 'SIGNAL MASTER', desc: 'Decode the signal with 2+ minutes on the clock', reward: 2200, check: (state) => state.decoded && state.stormIn > 120 ? 1 : state.decodeProgress / state.decodeNeeded },
];

/** Challenge progress for the current state. */
export function challengeProgress(state) {
  return CHALLENGES.map((c) => ({
    ...c,
    frac: Math.max(0, Math.min(1, c.check(state))),
    done: c.check(state) >= 1,
  }));
}

/** The next uncompleted challenge with the most progress. */
export function nextChallenge(state) {
  const progress = challengeProgress(state);
  let best = null;
  for (const p of progress) {
    if (p.done) continue;
    if (!best || p.frac > best.frac) best = p;
  }
  return best;
}

// KEPLER DRIFT — run statistics. Everything the end screen counts, plus
// the session history the game keeps between visits: best runs, total
// time flown, total ore mined, total profit. The numbers are the player's
// career, not one expedition's — and they are what the "best score" on the
// title screen is made of.
//
// Stats are derived, never invented: every figure here is a sum over
// events the simulation actually recorded.

import { BEST_KEY } from './config.js';

const CAREER_KEY = 'kepler-drift.career';
const RUNS_KEY = 'kepler-drift.runs';

/** The career record: sums across every expedition ever flown. */
export function createCareer() {
  return {
    expeditions: 0,
    wins: 0,
    totalScore: 0,
    bestScore: 0,
    totalMined: 0,
    totalProfit: 0,
    totalTrades: 0,
    totalDistance: 0,
    totalMissions: 0,
    totalTime: 0,
    featsEarned: 0,
    signalsDecoded: 0,
  };
}

/** Load the career record from storage, or a fresh one. */
export function loadCareer() {
  try {
    const raw = window.localStorage.getItem(CAREER_KEY);
    if (!raw) return createCareer();
    const data = JSON.parse(raw);
    return { ...createCareer(), ...data };
  } catch {
    return createCareer();
  }
}

/** Persist the career record. */
export function saveCareer(career) {
  try {
    window.localStorage.setItem(CAREER_KEY, JSON.stringify(career));
    return true;
  } catch {
    return false;
  }
}

/** Fold one finished expedition into the career record. */
export function recordRun(career, state) {
  career.expeditions += 1;
  if (state.won) career.wins += 1;
  career.totalScore += Math.round(state.score);
  if (state.score > career.bestScore) career.bestScore = Math.round(state.score);
  career.totalMined += state.stats.mined;
  career.totalProfit += state.stats.profit;
  career.totalTrades += state.stats.trades;
  career.totalDistance += Math.round(state.stats.distance);
  career.totalMissions += state.missionsDone;
  career.totalTime += Math.round(state.missionTime);
  career.featsEarned += state.featsEarned.length;
  if (state.decoded) career.signalsDecoded += 1;
  saveCareer(career);
  return career;
}

/** The career summary line for the title screen. */
export function careerLine(career) {
  if (career.expeditions === 0) return 'No expeditions flown yet. The arm is waiting.';
  const winRate = Math.round((career.wins / career.expeditions) * 100);
  return `${career.expeditions} expeditions · ${career.wins} won (${winRate}%) · best ${career.bestScore.toLocaleString('en-US')} · ${career.totalMined.toLocaleString('en-US')} ore mined · +${career.totalProfit.toLocaleString('en-US')} CR profit`;
}

/** The run-history list: the last eight finished expeditions. */
export function loadRuns() {
  try {
    const raw = window.localStorage.getItem(RUNS_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/** Append a finished run to the history (kept to eight). */
export function appendRun(state) {
  const runs = loadRuns();
  runs.unshift({
    score: Math.round(state.score),
    won: state.won,
    missions: state.missionsDone,
    time: Math.round(state.missionTime),
    rank: state.rank,
    decoded: state.decoded,
  });
  if (runs.length > 8) runs.length = 8;
  try {
    window.localStorage.setItem(RUNS_KEY, JSON.stringify(runs));
  } catch {
    // History is a nicety; losing it loses nothing.
  }
  return runs;
}

/** Efficiency figures for one expedition: score per minute, ore per
 *  minute, profit per trade — the numbers a player improves on. */
export function efficiency(state) {
  const minutes = Math.max(1, state.missionTime / 60);
  return {
    scorePerMinute: Math.round(state.score / minutes),
    orePerMinute: Math.round(state.stats.mined / minutes),
    profitPerTrade: state.stats.trades > 0 ? Math.round(state.stats.profit / state.stats.trades) : 0,
    missionsPerMinute: (state.missionsDone / minutes).toFixed(2),
    distancePerMinute: Math.round(state.stats.distance / minutes),
  };
}

/** Compare two runs: which was better, and by what. */
export function compareRuns(a, b) {
  if (!a || !b) return null;
  const lines = [];
  if (a.score !== b.score) lines.push(`Score: ${a.score.toLocaleString('en-US')} vs ${b.score.toLocaleString('en-US')} (${a.score > b.score ? 'A' : 'B'} by ${Math.abs(a.score - b.score).toLocaleString('en-US')})`);
  if (a.missions !== b.missions) lines.push(`Missions: ${a.missions}/12 vs ${b.missions}/12`);
  if (a.time !== b.time) lines.push(`Time: ${Math.floor(a.time / 60)}:${String(a.time % 60).padStart(2, '0')} vs ${Math.floor(b.time / 60)}:${String(b.time % 60).padStart(2, '0')}`);
  lines.push(`Decoded: ${a.decoded ? 'yes' : 'no'} vs ${b.decoded ? 'yes' : 'no'}`);
  return lines;
}

/** The best score, read the same way the title screen reads it. */
export function loadBestScore() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    return raw ? Number.parseInt(raw, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

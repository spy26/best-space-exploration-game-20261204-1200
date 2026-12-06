// KEPLER DRIFT — the post-run review. When an expedition ends, the game
// grades it: a letter grade, the three best decisions, the three things to
// fix next time, and a one-line verdict. The grade is arithmetic, not
// vibes: missions, decode, feats, profit, hull, and time, each scored
// against the same thresholds every run. A player who reads the review
// flies the next run better — that is the whole point of it.

/** Grade thresholds: score bands for the letter grade. */
export const GRADE_BANDS = [
  { min: 22000, grade: 'S', title: 'LEGEND OF THE ARM' },
  { min: 16000, grade: 'A', title: 'MASTER SURVEYOR' },
  { min: 11000, grade: 'B', title: 'SEASONED CAPTAIN' },
  { min: 6000, grade: 'C', title: 'WORKING PILOT' },
  { min: 2500, grade: 'D', title: 'GREENHORN' },
  { min: 0, grade: 'E', title: 'THE STORM KEEPS WHAT IT CATCHES' },
];

/** Grade a finished run. */
export function gradeRun(state) {
  const score = Math.round(state.score);
  const band = GRADE_BANDS.find((b) => score >= b.min) || GRADE_BANDS[GRADE_BANDS.length - 1];
  const eff = {
    scorePerMinute: Math.round(score / Math.max(1, state.missionTime / 60)),
    missions: state.missionsDone,
    decoded: state.decoded,
    feats: state.featsEarned.length,
    profit: state.stats.profit,
    hull: Math.round(state.ship.hull),
    timeLeft: Math.round(state.stormIn),
  };
  return { grade: band.grade, title: band.title, score, ...eff };
}

/** The three best decisions of the run, as sentences. */
export function bestDecisions(state) {
  const out = [];
  if (state.stats.anomaliesScanned >= 3) out.push('Scanned all three anomalies — the signal had nowhere left to hide.');
  if (state.stats.planetsSurveyed >= 6) out.push('Charted all six planets — the map is yours now.');
  if (state.lifepod.rescued) out.push('Answered the lifepod beacon. Two souls, nine days, one decision.');
  if (state.stats.profit >= 2000) out.push(`Banked ${state.stats.profit.toLocaleString('en-US')} CR profit — the market blinked first.`);
  if (state.stats.burns > 0 && state.stats.slingshots > 0) out.push('Mixed burns and slingshots — certainty where it mattered, thrift where it did not.');
  else if (state.stats.slingshots >= 2) out.push('Flew slingshots instead of burns — the fuel saved bought the survey time.');
  if (state.decoded) out.push('Decoded the 47-second signal. Coordinates, and a warning.');
  if (state.stats.refits >= 10) out.push(`Installed ${state.stats.refits} refits — credits became speed, shields, and answers.`);
  if (state.missionsDone >= 10) out.push(`Finished ${state.missionsDone}/15 missions — the campaign, nearly whole.`);
  if (state.stats.salvaged >= 3) out.push('Salvaged all three derelicts — every black box came home.');
  if (state.racePosition === 1) out.push('Won the survey race — Kestrel finished behind the Aurora.');
  while (out.length < 3) out.push('Kept flying. The arm rewards persistence more than perfection.');
  return out.slice(0, 3);
}

/** The three things to fix next time, as sentences. */
export function fixNextTime(state) {
  const out = [];
  if (state.stats.planetsSurveyed < 6) out.push(`Survey the remaining ${6 - state.stats.planetsSurveyed} planet(s) — every scan pays score and decode.`);
  if (state.stats.anomaliesScanned < 3) out.push(`Scan the remaining ${3 - state.stats.anomaliesScanned} anomal(ies) — they pay the most and decode fastest.`);
  if (!state.lifepod.rescued) out.push('Answer the lifepod beacon in Sector 4 — it pays 1,200 score and a feat.');
  if (state.stats.profit < 1000) out.push('Sell where it pays best: titanium at Luna-9, water ice at Helix-1, xenocrystal at Drift Market.');
  if (state.ship.hull < 50) out.push('Mind the belt rocks and the storm — hull below 50% is a countdown, not a statistic.');
  if (state.ship.fuel < 20) out.push('Dock before the tank runs dry. A drifting survey ship is a very expensive buoy.');
  if (state.stats.refits < 5) out.push('Spend credits on refits — an unspent credit is a mission not flown faster.');
  if (!state.decoded) out.push('Raise the decode meter: every scan moves it. At 10/10 the signal speaks plainly.');
  if (state.missionsDone < 6) out.push('Follow the gold diamond — the mission route is the fastest way through the survey.');
  while (out.length < 3) out.push('Fly it again, faster. The storm will not wait, but the route is learnable.');
  return out.slice(0, 3);
}

/** The one-line verdict for the run. */
export function runVerdict(state) {
  if (state.won && state.score >= 22000) return 'A perfect survey. Earth names a station after the Aurora.';
  if (state.won) return 'The answer is decoded and brought home. The arm remembers this flight.';
  if (state.decoded) return 'The signal is decoded, but the storm took the ship. The answer survives.';
  if (state.missionsDone >= 8) return 'Most of the survey, done. The storm took the rest — next time, fly faster.';
  if (state.missionsDone >= 4) return 'Half a survey. The map is started; the storm finished the sentence.';
  return 'A short flight. The arm is still mostly uncharted — and still waiting.';
}

/** The full review object for the end screen. */
export function reviewRun(state) {
  const grade = gradeRun(state);
  return {
    ...grade,
    best: bestDecisions(state),
    fix: fixNextTime(state),
    verdict: runVerdict(state),
  };
}

/** Compare a run with the player's best: what improved, what did not. */
export function compareWithBest(state, bestScore) {
  const score = Math.round(state.score);
  const diff = score - bestScore;
  if (bestScore <= 0) return 'First expedition on record. Every number after this is a target.';
  if (diff > 0) return `New best by ${diff.toLocaleString('en-US')} points — the previous best was ${bestScore.toLocaleString('en-US')}.`;
  if (diff === 0) return `Tied the best exactly at ${score.toLocaleString('en-US')} points. The arm respects a tie.`;
  return `${Math.abs(diff).toLocaleString('en-US')} points short of the best (${bestScore.toLocaleString('en-US')}). The route is learnable.`;
}

/** Grade breakdown: the score, split into its parts, for the end screen. */
export function gradeBreakdown(state) {
  const parts = [
    { label: 'Missions', value: state.missionsDone * 800, max: 12000 },
    { label: 'Salvage', value: state.stats.salvaged * 650, max: 1950 },
    { label: 'Surveys', value: state.stats.planetsSurveyed * 500, max: 3000 },
    { label: 'Anomalies', value: state.stats.anomaliesScanned * 800, max: 2400 },
    { label: 'Mining', value: state.stats.mined * 6, max: 3000 },
    { label: 'Decode', value: state.decoded ? 2500 : 0, max: 2500 },
    { label: 'Feats', value: state.featsEarned.length * 500, max: 4500 },
  ];
  const total = parts.reduce((s, p) => s + p.value, 0);
  return { parts, total, max: parts.reduce((s, p) => s + p.max, 0) };
}

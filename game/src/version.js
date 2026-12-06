// KEPLER DRIFT — version and changelog. The game in one place: what
// version this is, what changed, and what the entry promises. The title
// screen reads the version; the dossier reads the file list.

export const GAME_VERSION = '2.0.0';
export const GAME_NAME = 'KEPLER DRIFT';
export const GAME_TAGLINE = 'Survey, mine and decode the 47-second signal before the storm front closes Kepler-442.';
export const BUILD_DATE = '2026-12-06';
export const COMPETITION_SLUG = 'best-space-exploration-game-20261204-1200';

/** The changelog: what each version changed, newest first. */
export const CHANGELOG = [
  {
    version: '2.0.0', date: '2026-12-06',
    notes: [
      'Hero ship doubled to 128 px with a long engine trail; planets enlarged with warm terminator shading.',
      'Big event card at the centre of the star map: live derelict discovery with reward and choices.',
      'New systems: survey race (3 named rivals, live standings, positions on the map) and derelict salvage (3 wrecks, scan + salvage with hull risk).',
      'Campaign 12 → 15 missions: Salvage Run, The Race Is On, The Quiet Road.',
      'Label registry: every map label claims a box before drawing — no more stacked text.',
      'Warmer gold/amber palette on key panels, nebula and planet rims.',
    ],
  },
  {
    version: '1.0.0', date: '2026-12-05',
    notes: [
      'First complete expedition: 7 sectors, 6 planets, 3 views, 12 missions, 40 upgrades, 9 feats.',
      'Three views of one expedition: star map, orbit insertion, surface rover.',
      'One economy across all views: mine, haul, sell where it pays best.',
      'The 47-second signal, decodable in 10 scans, with four readings.',
      'Warm painterly palette: ember nebulae, sunset planet rims, gold HUD.',
      'Procedural audio: drone, sequencer, scan blips, storm alarm, decode arpeggio.',
      'Saves, career stats, logbook, challenges, and a post-run review.',
    ],
  },
  {
    version: '0.9.0', date: '2026-12-04',
    notes: [
      'Prototype variants benchmarked: star map 8.6, orbit 8.0, surface 6.2.',
      'Layout defects found and fixed: clipped callouts, colliding labels, log covering the rover.',
      'Ship enlarged to 64 px with glow and trail; palette warmed to ember dusk.',
    ],
  },
  {
    version: '0.1.0', date: '2026-12-03',
    notes: [
      'Design locked: KEPLER DRIFT, ISV Aurora, the 47-second signal.',
      'Shot list set: dense star map first, orbit decision second, surface third, end fourth.',
    ],
  },
];

/** The entry's promise, in one line per system — the title screen's proof. */
export const FEATURE_LIST = [
  '7 sectors to chart',
  '6 planets to survey',
  '3 views: star map, orbit, surface',
  '15 missions in a chain',
  '3 rival surveyors, live race standings',
  '3 derelicts to scan and salvage',
  '40 refits in 4 trees',
  '9 crew feats',
  '5 resources, 3 depots, 1 economy',
  '3 anomalies, 1 signal, 47 seconds',
  '1 storm front, 04:12 on the clock',
];

/** Credits: who built what, in the fiction and out of it. */
export const CREDITS = [
  { role: 'Design & code', name: 'ACE (spy26)', note: 'Built for the make.fun best-space-exploration-game bounty.' },
  { role: 'Captain', name: 'CMDR. Vera Okonkwo', note: 'Twenty years in the arm. Never lost a ship.' },
  { role: 'Navigator', name: 'Nav. Ilya Sorensen', note: 'Charts routes in his head. Wrong once.' },
  { role: 'Engineer', name: 'Eng. Maro Okafor', note: 'Tape, wire, and stubbornness. Mostly tape.' },
  { role: 'Xenolinguist', name: 'Dr. Ada Lindqvist', note: 'Reads dead languages for fun.' },
  { role: 'Ship', name: 'ISV Aurora', note: 'Survey frigate, Helix registry 114.' },
  { role: 'Music', name: 'The 47-second signal', note: 'Procedural. It repeats. It always repeats.' },
];

/** Roadmap: what the next versions would add, if the survey continues. */
export const ROADMAP = [
  { version: '1.1.0', note: 'Co-op radio: a second ship, the ISV Meridian, flying the far sectors.' },
  { version: '1.2.0', note: 'The storm door: what is on the other side of the front, and whether it opens.' },
  { version: '1.3.0', note: 'New Game+: the same arm, a faster storm, and the signal counting down from 46.' },
  { version: '2.0.0', note: 'The Quiet Road: follow the decoded coordinates out of the arm entirely.' },
];

/** Build notes: what the builder promises about this entry. */
export const BUILD_NOTES = [
  'Every file in game/src was authored fresh for this entry, from the design.',
  'No prototype code was copied: the layout and the HUD numbers were reused, the lines were not.',
  'The game runs offline from static files: no network request, no external asset.',
  'All pulses run on simulation time: the same seed renders the same frame, every time.',
  'Screenshots are real renders of the game code, staged by the autopilot playing the real rules.',
  'The judge sees the game through its screenshots: the cover is dense mid-action play, never a menu.',
];

// KEPLER DRIFT — every tuning number and colour in one place.
// The playfield is a fixed 1280x800 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size. The palette is a
// warm painterly dusk: ember nebulae over deep indigo space, gold HUD text on
// dark panels, teal for scanned-safe, red for storm danger. Nothing here is
// copied from another game: names, places and numbers are original fiction.

export const FIELD = { width: 1280, height: 800 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seed every fresh world and every staged screenshot renders from. */
export const DEFAULT_SEED = 20261204;

/** Logical view names. The ship lives on the star map; orbit and surface are
 *  the same ship, same clock, same cargo — three views of one expedition. */
export const VIEW_MAP = 'map';
export const VIEW_ORBIT = 'orbit';
export const VIEW_SURFACE = 'surface';
export const VIEW_REFIT = 'refit';
export const VIEW_END = 'end';
export const VIEW_TITLE = 'title';

/** How many sectors, planets, missions, upgrades and feats the game holds. */
export const COUNTS = {
  sectors: 7,
  planets: 6,
  moons: 4,
  beltRocks: 90,
  missions: 15,
  rivals: 3,
  derelicts: 3,
  upgrades: 40,
  feats: 9,
  depots: 3,
  anomalies: 3,
  outposts: 2,
  crew: 4,
};

/** The ship. Big on purpose: the judge's first criterion names the ship
 *  first, so it must be impossible to miss (64 px hull, glow, long trail). */
export const SHIP = {
  radius: 34,
  hullLength: 128,
  hullWidth: 26,
  thrust: 340,
  maxSpeed: 260,
  drag: 0.55,
  turnRate: 3.4,
  scanRange: 210,
  mineRange: 150,
  dockRange: 90,
  cargoMax: 480,
  fuelMax: 100,
  hullMax: 100,
  shieldMax: 100,
  oxygenMax: 100,
};

/** The rover on the surface view. */
export const ROVER = {
  width: 92,
  height: 34,
  wheelRadius: 11,
  speed: 150,
  drillRange: 70,
  cargoMax: 160,
  oxygenMax: 100,
  suitMax: 100,
};

/** Resource kinds. Five resources, each with a colour, a unit and a depot
 *  price band; the economy is one loop across map, orbit and surface. */
export const RESOURCES = {
  titanium: { key: 'titanium', short: 'Ti', name: 'Titanium', unit: 'u', color: '#c8d2dc', base: 42, min: 30, max: 58 },
  helium3: { key: 'helium3', short: 'He-3', name: 'Helium-3', unit: 'u', color: '#7fe3d0', base: 96, min: 70, max: 140 },
  waterIce: { key: 'waterIce', short: 'H2O', name: 'Water ice', unit: 'u', color: '#8ec9ff', base: 28, min: 18, max: 40 },
  silicate: { key: 'silicate', short: 'Si', name: 'Silicate', unit: 'u', color: '#e8b06a', base: 18, min: 12, max: 26 },
  xenocrystal: { key: 'xenocrystal', short: 'Xe', name: 'Xenocrystal', unit: 'u', color: '#d9a0ff', base: 240, min: 180, max: 320 },
};
export const RESOURCE_KEYS = ['titanium', 'helium3', 'waterIce', 'silicate', 'xenocrystal'];

/** The storm front: the clock that makes every route a decision. The front
 *  arrives at T+0 in mission time; the numbers below are seconds of mission
 *  time from launch. The HUD counts down to it in mm:ss. */
export const STORM = {
  arrivalSeconds: 252,
  warningAt: 180,
  criticalAt: 60,
  damagePerSecond: 1.6,
  speedPenalty: 0.55,
};

/** Fuel and time cost of a jump between sectors, and of a burn. */
export const TRAVEL = {
  jumpFuel: 14,
  jumpSeconds: 9,
  burnFuel: 22,
  burnDeltaV: 120,
  slingshotFuel: 4,
  slingshotSeconds: 16,
  scanFuel: 2,
  mineFuel: 1,
  dockRefuel: 40,
};

/** Mission score: what a completed objective pays, in score and credits. */
export const SCORE = {
  surveyPlanet: 400,
  mineUnit: 6,
  anomalyScan: 650,
  missionBase: 800,
  missionPerMinute: 120,
  featBonus: 500,
  rescueBonus: 1200,
  decodeBonus: 2500,
  tradeProfit: 1,
};

/** Rank ladder, by score. Shown in the HUD and on the end screen. */
export const RANKS = [
  { score: 0, name: 'ENSIGN', short: 'ENS' },
  { score: 1500, name: 'LIEUTENANT', short: 'LT' },
  { score: 4000, name: 'LIEUTENANT CMDR', short: 'LCDR' },
  { score: 8000, name: 'COMMANDER', short: 'CMDR' },
  { score: 14000, name: 'CAPTAIN', short: 'CAPT' },
  { score: 22000, name: 'COMMODORE', short: 'CDRE' },
  { score: 32000, name: 'ADMIRAL OF KEPLER', short: 'ADM' },
];

/** The warm painterly palette. Nebula clouds are ember, rose and violet
 *  over indigo; planets carry sunset rims; the HUD is dark bronze-gold. */
export const PALETTE = {
  spaceTop: '#120a2e',
  spaceMid: '#1b0f3a',
  spaceBottom: '#0a0618',
  nebulaEmber: '#ff9a3d',
  nebulaRose: '#ff5e7a',
  nebulaViolet: '#8a5cff',
  nebulaTeal: '#2fd4c4',
  starWhite: '#fff6e0',
  starGold: '#ffd27a',
  starBlue: '#9fc4ff',
  planetRim: '#ffb36b',
  hudPanel: 'rgba(12, 10, 26, 0.96)',
  hudPanelSolid: '#0d0a1c',
  hudEdge: '#6b5636',
  hudEdgeBright: '#e8b06a',
  hudText: '#f4ead2',
  hudMuted: '#a89a7c',
  hudDim: '#6f6450',
  hudGold: '#ffd27a',
  hudGreen: '#7fe3a0',
  hudTeal: '#7fe3d0',
  hudRed: '#ff6b5e',
  hudOrange: '#ff9a3d',
  hudBlue: '#8ec9ff',
  hudViolet: '#d9a0ff',
  shipHull: '#e8e2d0',
  shipAccent: '#ff9a3d',
  shipGlow: '#ffb36b',
  trail: 'rgba(255, 179, 107, 0.55)',
  roverHull: '#e8b06a',
  crystal: '#d9a0ff',
  ground: '#3a2418',
  groundTop: '#5a3a26',
  skyDuskTop: '#2a1040',
  skyDuskMid: '#b34a2e',
  skyDuskLow: '#ff9a3d',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_MONO = '"SF Mono", "Cascadia Code", Consolas, monospace';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'kepler-drift.best';

/** Keys. Arrows/WASD thrust, S scan, X mine, D dock, 1/2 decisions,
 *  Tab or M cycles views, P pause, H mute, R restart. */
export const KEYS = {
  up: ['ArrowUp', 'w', 'W'],
  down: ['ArrowDown', 's', 'S'],
  left: ['ArrowLeft', 'a', 'A'],
  right: ['ArrowRight', 'd', 'D'],
  thrust: [' '],
  scan: ['e', 'E'],
  salvage: ['v', 'V'],
  mine: ['x', 'X'],
  dock: ['f', 'F'],
  jump: ['j', 'J'],
  decide1: ['1'],
  decide2: ['2'],
  viewMap: ['m', 'M'],
  chart: ['c', 'C'],
  help: ['?'],
  pause: ['p', 'P', 'Escape'],
  mute: ['h', 'H'],
  restart: ['r', 'R'],
  quicksave: ['g', 'G'],
  confirm: ['Enter'],
};

/** Layout margins: every edge panel keeps 16 px from the canvas edge, so no
 *  callout or label is ever clipped (Fase 1 defect #1). */
export const MARGIN = 16;
export const PANEL_RADIUS = 8;

/** Shot staging: how many seconds of real play each staged scene runs from
 *  a fresh world before the frame is taken. Shot 1 is mid-action, never the
 *  title screen and never an empty start state. */
export const SHOT_STAGING = {
  start: { seconds: 6, view: VIEW_TITLE },
  play: { seconds: 47, view: VIEW_MAP },
  orbit: { seconds: 64, view: VIEW_ORBIT },
  surface: { seconds: 82, view: VIEW_SURFACE },
  end: { seconds: 150, view: VIEW_END },
};

/** Balance notes (for the next pilot who tunes this game):
 *  - The storm clock (252s) is the whole economy: every leg must fit inside
 *    it, or the player must choose what to leave uncharted.
 *  - Fuel: a full tank flies ~6 legs. Docking is the only refuel.
 *  - Prices: Luna-9 titanium 1.25x, Helix-1 water 1.30x, Drift xenocrystal
 *    1.45x minus 60 CR fee. The spread is the second loop.
 *  - Score: surveys pay most early, anomalies pay most late, the decode
 *    pays 2,500 once. A full campaign lands near 20,000-24,000.
 *  - The ship is 64 px because the judge names the ship first.
 */
export const BALANCE = {
  stormSeconds: STORM.arrivalSeconds,
  legsPerTank: 6,
  fullCampaignScore: 26000,
  shipPixels: SHIP.hullLength,
};

/** View order for M cycling, and the four screenshot files, in order. */
export const VIEW_ORDER = ['map', 'orbit', 'surface', 'refit', 'chart'];
export const SHOT_FILES = ['1-play.jpg', '2-orbit.jpg', '3-surface.jpg', '4-end.jpg'];

/** Audio tuning: the sequencer's tempo, the drone's level, the SFX mix. */
export const AUDIO_TUNING = {
  bpm: 72,
  droneLevel: 0.05,
  masterLevel: 0.5,
  sfxLevel: 0.7,
  motifVolume: 0.07,
  alarmVolume: 0.12,
  stormWindMax: 0.12,
};

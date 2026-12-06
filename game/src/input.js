// KEPLER DRIFT — input. Keyboard and mouse, one shape for the simulation:
// held directions, discrete actions, and a click position the renderer maps
// to buttons (decision cards, refit rows, view tabs). No input ever reads
// the DOM except the canvas bounds.

import { KEYS } from './config.js';

/** The input state the simulation reads each fixed step. */
export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    thrust: false, mine: false,
    // Discrete actions, consumed by main.js once per press.
    pressed: [],
    click: null,
    mouse: { x: 0, y: 0, inside: false },
  };
}

function keyIn(list, key) {
  return list.includes(key);
}

/** Wire keyboard + mouse listeners onto the window and canvas. Returns a
 *  detach function for tests. */
export function attachInput(input, canvas, hooks) {
  const onKeyDown = (event) => {
    const key = event.key;
    if (keyIn(KEYS.up, key)) { input.up = true; event.preventDefault(); }
    if (keyIn(KEYS.down, key)) { input.down = true; event.preventDefault(); }
    if (keyIn(KEYS.left, key)) { input.left = true; event.preventDefault(); }
    if (keyIn(KEYS.right, key)) { input.right = true; event.preventDefault(); }
    if (keyIn(KEYS.thrust, key)) { input.thrust = true; event.preventDefault(); }
    if (keyIn(KEYS.mine, key)) { input.mine = true; }
    if (keyIn(KEYS.scan, key) && !event.repeat) input.pressed.push('scan');
    if (keyIn(KEYS.dock, key) && !event.repeat) input.pressed.push('dock');
    if (keyIn(KEYS.jump, key) && !event.repeat) input.pressed.push('jump');
    if (keyIn(KEYS.salvage, key) && !event.repeat) input.pressed.push('salvage');
    if (keyIn(KEYS.decide1, key) && !event.repeat) input.pressed.push('decide1');
    if (keyIn(KEYS.decide2, key) && !event.repeat) input.pressed.push('decide2');
    if (keyIn(KEYS.viewMap, key) && !event.repeat) input.pressed.push('cycleView');
    if (keyIn(KEYS.chart, key) && !event.repeat) input.pressed.push('chart');
    if (keyIn(KEYS.help, key) && !event.repeat) input.pressed.push('help');
    if (keyIn(KEYS.pause, key) && !event.repeat) input.pressed.push('pause');
    if (keyIn(KEYS.mute, key) && !event.repeat) input.pressed.push('mute');
    if (keyIn(KEYS.restart, key) && !event.repeat) input.pressed.push('restart');
    if (keyIn(KEYS.quicksave, key) && !event.repeat) input.pressed.push('quicksave');
    if (keyIn(KEYS.confirm, key) && !event.repeat) input.pressed.push('confirm');
    if (key === '1' && !event.repeat) input.pressed.push('one');
    if (key === '2' && !event.repeat) input.pressed.push('two');
    if (key === '3' && !event.repeat) input.pressed.push('three');
    if (key === '4' && !event.repeat) input.pressed.push('four');
    if (hooks && hooks.onKey) hooks.onKey(key, event);
  };
  const onKeyUp = (event) => {
    const key = event.key;
    if (keyIn(KEYS.up, key)) input.up = false;
    if (keyIn(KEYS.down, key)) input.down = false;
    if (keyIn(KEYS.left, key)) input.left = false;
    if (keyIn(KEYS.right, key)) input.right = false;
    if (keyIn(KEYS.thrust, key)) input.thrust = false;
    if (keyIn(KEYS.mine, key)) input.mine = false;
  };
  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = 1280 / rect.width;
    const scaleY = 800 / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  };
  const onMouseMove = (event) => {
    const p = toLogical(event);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.inside = true;
  };
  const onMouseLeave = () => { input.mouse.inside = false; };
  const onClick = (event) => {
    const p = toLogical(event);
    input.click = { x: p.x, y: p.y, at: 0 };
    if (hooks && hooks.onClick) hooks.onClick(p);
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseleave', onMouseLeave);
  canvas.addEventListener('click', onClick);
  return () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mouseleave', onMouseLeave);
    canvas.removeEventListener('click', onClick);
  };
}

/** Drain the pressed queue: returns the actions pressed since last drain. */
export function drainPressed(input) {
  const out = input.pressed;
  input.pressed = [];
  return out;
}

/** Drain the click: returns the click position since last drain, or null. */
export function drainClick(input) {
  const out = input.click;
  input.click = null;
  return out;
}

/** The one-line control card every view shows at the bottom. */
export const CONTROL_LINES = {
  map: 'ARROWS/WASD thrust · E scan · X mine · F dock · V salvage · J jump · C chart · M view · P pause · H mute',
  orbit: '1 BURN 120 Δv · 2 SLINGSHOT · M view · P pause',
  surface: 'A/D drive rover · X hold to drill · V salvage wreck · M view · P pause',
  refit: 'CLICK a refit to buy · M back to map · 1-4 switch trees',
  end: 'R restart expedition · M back to map',
  title: 'ENTER launch · M skip tutorial',
};

/** The full binding table: every action, its keys, and its one-line help.
 *  The help overlay reads this, so the manual can never drift from the
 *  keys the game actually listens to. */
export const BINDINGS = [
  { action: 'Thrust', keys: 'ARROWS / WASD', help: 'Burn in a direction. The ship drifts; brake early.' },
  { action: 'Scan', keys: 'E', help: 'Scan the nearest planet or anomaly in range.' },
  { action: 'Mine', keys: 'X (hold)', help: 'Mine near a planet or in the belt.' },
  { action: 'Dock', keys: 'F', help: 'Dock at a depot in range: sell, refuel, repair.' },
  { action: 'Jump', keys: 'J', help: 'Jump to the next sector. Costs fuel and 9 seconds.' },
  { action: 'Salvage', keys: 'V', help: 'Salvage a scanned derelict in range. Pays credits and xenocrystal; may cost hull.' },
  { action: 'Burn', keys: '1', help: 'Orbital insertion: burn 120 delta-v. Fast, certain, costly.' },
  { action: 'Slingshot', keys: '2', help: 'Orbital insertion: ride gravity. Cheap, slow, +150 score.' },
  { action: 'Cycle view', keys: 'M', help: 'Star map, orbit, surface, refit, sector chart.' },
  { action: 'Sector chart', keys: 'C', help: 'Sectors, depot prices, codex, feats, route preview.' },
  { action: 'Refit trees', keys: '1-4 (in refit)', help: 'ENGINE, HULL, SCANNER, CARGO.' },
  { action: 'Pause', keys: 'P / ESC', help: 'Freeze the clock. The storm waits.' },
  { action: 'Mute', keys: 'H', help: 'Silence music and effects.' },
  { action: 'Quicksave', keys: 'G', help: 'Save the expedition to slot 1.' },
  { action: 'Restart', keys: 'R', help: 'Start a fresh expedition from the same seed.' },
  { action: 'Help', keys: '?', help: 'This manual, on top of whatever you were doing.' },
  { action: 'Launch', keys: 'ENTER / click', help: 'Launch the survey from the title screen.' },
];

/** Find a binding by action name. */
export function bindingFor(action) {
  return BINDINGS.find((b) => b.action === action) || null;
}

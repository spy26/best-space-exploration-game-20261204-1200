// KEPLER DRIFT — the entry point. Boots the world, runs the fixed-step
// loop, routes input to the simulation, picks the view to draw, and stages
// screenshots when the page is opened with ?shot=<name>&seed=<n>.
// A staged page renders its scene synchronously, then sets
// window.__shotReady — the screenshot is only taken after that flag.

import { STEP, DEFAULT_SEED, BEST_KEY, VIEW_MAP, VIEW_ORBIT, VIEW_SURFACE, VIEW_REFIT, VIEW_END, VIEW_TITLE } from './config.js';
import { UPGRADES } from './data.js';
import { createWorld, stepWorld, startScan, tryDock, makeDecision, buyUpgrade, jumpToSector, pushMessage, validateWorld, trySalvage, scanNearestDerelict } from './world.js';
import { createInput, attachInput, drainPressed, drainClick } from './input.js';
import { createAudio } from './audio.js';
import { setupCanvas, drawStarMap } from './render.js';
import { drawOrbit } from './render-orbit.js';
import { drawSurface } from './render-surface.js';
import {
  drawHud, drawTopBar, drawControlLine, drawMessages, drawFlash,
  drawTitle, drawRefit, drawEnd, drawTutorialBar, drawPause, drawHelp,
} from './render-hud.js';
import { drawChart } from './charts.js';
import { stageShot, milestoneCheck } from './shots.js';
import {
  createSequencer, startSequencer, setIntensity, intensityForState,
} from './music.js';
import { saveToSlot, autosaveDue } from './save.js';
import { loadCareer, recordRun, appendRun } from './stats.js';
import { loadOptions, applyDifficulty } from './options.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const variantParam = params.get('variant');
const seedParam = Number.parseInt(params.get('seed') || '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : DEFAULT_SEED;

const input = createInput();
const audio = createAudio();
const sequencer = createSequencer(audio);
const VIEW_CHART = 'chart';
let showHelp = false;

/** Unlock audio on a gesture, and start the music sequencer with it. */
function unlockAudio() {
  audio.unlock();
  startSequencer(sequencer);
}
let world = createWorld(seed);
let view = VIEW_MAP;
let accumulator = 0;
let lastTime = 0;
let staged = null;
let refitTree = null;

/** Read the persisted best score (this browser only). */
function loadBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    return raw ? Number.parseInt(raw, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Private mode or no storage: the best score is session-only.
  }
}

world.state.best = loadBest();
bootDiagnostics(world);
// Debug handle for play-testing: window.__kepler exposes the live world.
window.__kepler = { get world() { return world; }, get state() { return world.state; }, version: '2.0.0' };
const options = loadOptions();
applyDifficulty(world.state, options);
let lastAutosaveAt = 0;

/** Route one pressed action to the game. */
function handleAction(action) {
  const state = world.state;
  switch (action) {
    case 'scan':
      if (state.view === 'map' && !state.over) {
        if (startScan(state)) audio.scan();
      }
      break;
    case 'dock':
      if (state.view === 'map' && !state.over) {
        if (tryDock(state)) audio.dock();
      }
      break;
    case 'jump':
      if (state.view === 'map' && !state.over) {
        if (jumpToSector(state)) audio.burn();
      }
      break;
    case 'decide1':
      if (state.view === 'orbit' && !state.decisionMade) {
        if (makeDecision(state, 'burn')) audio.burn();
      }
      break;
    case 'decide2':
      if (state.view === 'orbit' && !state.decisionMade) {
        if (makeDecision(state, 'slingshot')) audio.burn();
      }
      break;
    case 'salvage':
      if (!state.over) {
        if (trySalvage(state)) audio.trade();
      }
      break;
    case 'cycleView':
      cycleView();
      break;
    case 'chart':
      setView(VIEW_CHART);
      audio.click();
      break;
    case 'help':
      showHelp = !showHelp;
      break;
    case 'one':
      if (state.view === 'refit') refitTree = 'ENGINE';
      else if (state.view === 'orbit') handleAction('decide1');
      else if (state.view === 'map' && !state.over) scanNearestDerelict(state);
      break;
    case 'two':
      if (state.view === 'refit') refitTree = 'HULL';
      else if (state.view === 'orbit') handleAction('decide2');
      else if (!state.over) handleAction('salvage');
      break;
    case 'three':
      if (state.view === 'refit') refitTree = 'SCANNER';
      break;
    case 'four':
      if (state.view === 'refit') refitTree = 'CARGO';
      break;
    case 'pause':
      state.paused = !state.paused;
      break;
    case 'mute':
      state.muted = !state.muted;
      audio.setMuted(state.muted);
      break;
    case 'restart':
      restart();
      break;
    case 'quicksave':
      if (saveToSlot(world, 0)) pushMessage(state, 'EXPEDITION SAVED — SLOT 1', 'score');
      else pushMessage(state, 'SAVE FAILED — STORAGE UNAVAILABLE', 'warn');
      break;
    case 'confirm':
      if (state.view === VIEW_TITLE || state.screen === 'title') {
        state.view = VIEW_MAP;
        state.screen = 'play';
        view = VIEW_MAP;
        audio.unlock();
      }
      break;
    default:
      break;
  }
}

/** Cycle views: map → orbit → surface → refit → map. */
function cycleView() {
  const state = world.state;
  if (state.over) return;
  const order = [VIEW_MAP, VIEW_ORBIT, VIEW_SURFACE, VIEW_REFIT, VIEW_CHART];
  const idx = order.indexOf(state.view);
  const next = order[(idx + 1) % order.length];
  setView(next);
  state.tutorial.view = true;
  audio.click();
}

/** Switch to a view, landing the rover when entering the surface. */
function setView(next) {
  const state = world.state;
  state.view = next;
  view = next;
  if (next === VIEW_SURFACE && !state.rover.landed) {
    state.rover.landed = true;
    state.rover.x = 320;
    state.rover.oxygen = 100;
    state.rover.suit = 100;
  }
  if (next === VIEW_ORBIT) {
    state.orbitTarget = 'hd40307g';
  }
  if (next === VIEW_CHART) {
    state.view = VIEW_CHART;
  }
}

function restart() {
  world = createWorld(seed);
  world.state.best = loadBest();
bootDiagnostics(world);
// Debug handle for play-testing: window.__kepler exposes the live world.
window.__kepler = { get world() { return world; }, get state() { return world.state; }, version: '2.0.0' };
const options = loadOptions();
applyDifficulty(world.state, options);
let lastAutosaveAt = 0;
  view = VIEW_MAP;
  refitTree = null;
}

/** Click handling: decision card, refit rows, and view tabs. */
function handleClick(point) {
  const state = world.state;
  unlockAudio();
  if (state.view === VIEW_ORBIT && !state.decisionMade) {
    // Decision card: two rows, centred at (410..870, 276..398).
    if (point.x >= 426 && point.x <= 854 && point.y >= 276 && point.y <= 332) {
      handleAction('decide1');
      return;
    }
    if (point.x >= 426 && point.x <= 854 && point.y >= 342 && point.y <= 398) {
      handleAction('decide2');
      return;
    }
  }
  if (state.view === VIEW_REFIT) {
    // Refit rows: four columns of ten, rows start at y=148, 58 px each.
    const trees = ['ENGINE', 'HULL', 'SCANNER', 'CARGO'];
    for (let ti = 0; ti < 4; ti += 1) {
      const x = 16 + ti * 308;
      if (point.x < x || point.x > x + 296) continue;
      for (let i = 0; i < 10; i += 1) {
        const y = 148 + i * 58;
        if (point.y >= y && point.y <= y + 52) {
          const ups = UPGRADES.filter((u) => u.tree === trees[ti]);
          const up = ups[i];
          if (up && buyUpgrade(state, up.id)) audio.trade();
          return;
        }
      }
    }
    // Tree tabs at y 96..136.
    for (let ti = 0; ti < 4; ti += 1) {
      const x = 16 + ti * 308;
      if (point.x >= x && point.x <= x + 296 && point.y >= 96 && point.y <= 136) {
        refitTree = trees[ti];
        audio.click();
        return;
      }
    }
  }
  if (state.view === VIEW_TITLE || state.screen === 'title') {
    state.view = VIEW_MAP;
    state.screen = 'play';
    view = VIEW_MAP;
  }
}

attachInput(input, canvas, {
  onKey: () => unlockAudio(),
  onClick: (point) => handleClick(point),
});

/** Draw the current view, then the pause and help overlays on top. */
function render() {
  renderView();
  const state = world.state;
  if (state.paused) drawPause(ctx, state);
  if (showHelp) drawHelp(ctx, state);
}

function renderView() {
  const state = world.state;
  setupCanvas(canvas, ctx);
  if (state.view === VIEW_TITLE || state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  if (state.view === VIEW_ORBIT) {
    drawOrbit(ctx, state);
    drawTopBar(ctx, state);
    // Messages stay off the decision card: its text sits at the same
    // centre anchor the floaters use, and the card must read clean.
    if (state.decisionMade) drawMessages(ctx, state);
    drawFlash(ctx, state);
    drawControlLine(ctx, state, 'orbit');
    return;
  }
  if (state.view === VIEW_SURFACE) {
    drawSurface(ctx, state);
    drawMessages(ctx, state);
    drawFlash(ctx, state);
    return;
  }
  if (state.view === VIEW_REFIT) {
    drawRefit(ctx, state, refitTree);
    drawMessages(ctx, state);
    drawFlash(ctx, state);
    drawControlLine(ctx, state, 'refit');
    return;
  }
  if (state.view === VIEW_CHART) {
    drawChart(ctx, state);
    drawMessages(ctx, state);
    drawFlash(ctx, state);
    return;
  }
  if (state.view === VIEW_END || state.over) {
    drawEnd(ctx, state);
    return;
  }
  // Default: the star map with the full HUD.
  drawStarMap(ctx, state);
  drawHud(ctx, state);
  drawTutorialBar(ctx, state);
}

/** One animation frame: drain input, step the simulation at a fixed rate,
 *  render, and persist the best score when the run ends. */
function frame(time) {
  const dt = Math.min(0.1, (time - lastTime) / 1000 || 0);
  lastTime = time;
  const state = world.state;
  for (const action of drainPressed(input)) handleAction(action);
  const click = drainClick(input);
  if (click) handleClick(click);
  // Mining holds while X is held on the map.
  state.mining.active = Boolean(input.mine) && state.view === VIEW_MAP && !state.over;
  if (state.mining.active && !state.mining.target) {
    state.mining.target = state.planets[0];
  }
  setIntensity(sequencer, intensityForState(state));
  accumulator += dt;
  while (accumulator >= STEP) {
    stepWorld(world, input, STEP);
    accumulator -= STEP;
  }
  if (state.over && state.score > state.best) {
    state.best = Math.round(state.score);
    saveBest(state.best);
  }
  if (!state.over && options.autosave && autosaveDue(lastAutosaveAt, state.missionTime)) {
    lastAutosaveAt = state.missionTime;
    saveToSlot(world, 0);
  }
  if (state.over && !state._runRecorded) {
    state._runRecorded = true;
    recordRun(loadCareer(), state);
    appendRun(state);
  }
  render();
  if (statusEl) {
    statusEl.textContent = `Score ${Math.round(state.score)}, mission ${state.missionsDone + 1} of 15, storm in ${Math.max(0, Math.round(state.stormIn))} seconds.`;
  }
  if (!staged) requestAnimationFrame(frame);
}

// --- Staging: ?shot=<name>&seed=<n> renders one fixed scene --------------
if (shotParam) {
  staged = stageShot(shotParam, seed, variantParam);
  world = staged.world;
  view = staged.view;
  world.state.best = Math.max(loadBest(), staged.best);
  world.state.view = staged.view;
  render();
  const check = milestoneCheck(world.state, staged.view);
  window.__shotReady = true;
  window.__mcheck = check;
  window.__shot = shotParam;
  const mcheckEl = document.getElementById('mcheck');
  if (mcheckEl) mcheckEl.textContent = JSON.stringify(check);
  if (statusEl) {
    statusEl.textContent = `Shot ${shotParam} staged. Score ${check.score}, log ${check.logEntries} entries, resources ${check.resourceTotal}.`;
  }
} else {
  world.state.view = VIEW_TITLE;
  world.state.screen = 'title';
  view = VIEW_TITLE;
  requestAnimationFrame(frame);
}

/** Boot diagnostics: version, seed, world counts, and any invariant
 *  failures, printed once to the console for play-testing. */
function bootDiagnostics(worldArg) {
  try {
    const state = worldArg.state;
    const issues = validateWorld(state);
    // eslint-disable-next-line no-console
    console.log(
      `[KEPLER DRIFT v2.0.0] seed ${state.seed} · ${state.planets.length} planets · ` +
      `${state.anomalies.length} anomalies · ${state.rivals.length} rivals · ${state.derelicts.length} derelicts · ` +
      `${state.belt.length} belt rocks · ` +
      `${state.stars.length} stars · missions ${state.missionsDone}/15 · ` +
      (issues.length === 0 ? 'world valid' : `ISSUES: ${issues.join(' | ')}`),
    );
  } catch {
    // Diagnostics never break the boot.
  }
}

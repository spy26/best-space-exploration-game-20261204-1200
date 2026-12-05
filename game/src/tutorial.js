// KEPLER DRIFT — the tutorial. Mission 1 is a guided first flight: five
// steps, each with a prompt, a key, and a done condition the simulation
// already tracks. The tutorial never blocks play — it watches, prompts, and
// checks off — and it can be skipped with M. The prompt bar is drawn by
// render-hud's drawTutorialBar; this file owns the steps and the state.

import { TUTORIAL } from './data.js';

/** The five tutorial steps, in order, with their prompts and hints. */
export const TUTORIAL_STEPS = [
  {
    id: 'thrust', key: 'ARROWS / WASD', prompt: 'Thrust with ARROWS or WASD. Your ship drifts — plan burns early, brake before the target.',
    hint: 'Hold a direction to burn. Release to coast. The trail shows your heading.',
    check: (state) => state.tutorial.thrust,
  },
  {
    id: 'scan', key: 'E', prompt: 'Fly to KEPLER-442b and press E to scan. Scans pay score and chart the system.',
    hint: 'The gold diamond marks your target. Get inside the teal scan ring.',
    check: (state) => state.tutorial.scan,
  },
  {
    id: 'mine', key: 'X', prompt: 'Hold X near a planet or the belt to mine. Ore fills the hold — watch the cargo bar.',
    hint: 'Titanium is the belt\'s honest wage. Helium-3 pays best, but lives further out.',
    check: (state) => state.tutorial.mine,
  },
  {
    id: 'dock', key: 'F', prompt: 'Fly to LUNA-9 DEPOT and press F to dock. Sell ore, refuel, repair — then fly on.',
    hint: 'Depots pay different prices. Luna-9 loves titanium; Drift Market loves xenocrystal.',
    check: (state) => state.tutorial.dock,
  },
  {
    id: 'view', key: 'M', prompt: 'Press M to switch views: star map, orbit, surface, refit. Each view is a different job.',
    hint: 'Orbit is for decisions. Surface is for the rover. Refit is where credits become speed.',
    check: (state) => state.tutorial.view,
  },
];

/** Create tutorial state: which step is current, and whether it is done. */
export function createTutorial() {
  return {
    current: 0,
    skipped: false,
    done: false,
    shownAt: 0,
    completedAt: [],
  };
}

/** The current step, or null when the tutorial is finished or skipped. */
export function currentStep(tutorial) {
  if (tutorial.done || tutorial.skipped) return null;
  if (tutorial.current >= TUTORIAL_STEPS.length) return null;
  return TUTORIAL_STEPS[tutorial.current];
}

/** Advance the tutorial: check the current step against live state, and
 *  move on when it is done. Returns the step that just completed, or null. */
export function tickTutorial(tutorial, state) {
  if (tutorial.done || tutorial.skipped) return null;
  const step = TUTORIAL_STEPS[tutorial.current];
  if (!step) {
    tutorial.done = true;
    return null;
  }
  if (step.check(state)) {
    tutorial.completedAt.push({ id: step.id, at: state.missionTime });
    tutorial.current += 1;
    if (tutorial.current >= TUTORIAL_STEPS.length) {
      tutorial.done = true;
      return step;
    }
    return step;
  }
  return null;
}

/** Skip the tutorial outright (M during mission 1, or the title screen). */
export function skipTutorial(tutorial) {
  tutorial.skipped = true;
}

/** How many steps are done, for the progress dots. */
export function tutorialProgress(tutorial) {
  return {
    done: Math.min(tutorial.current, TUTORIAL_STEPS.length),
    total: TUTORIAL_STEPS.length,
    finished: tutorial.done || tutorial.skipped,
  };
}

/** The tutorial prompt for the HUD: step number, prompt, key, and hint. */
export function tutorialPrompt(tutorial) {
  const step = currentStep(tutorial);
  if (!step) return null;
  return {
    step: tutorial.current + 1,
    total: TUTORIAL_STEPS.length,
    key: step.key,
    prompt: step.prompt,
    hint: step.hint,
  };
}

/** Contextual hints per view, shown under the tutorial bar once the
 *  tutorial is done — the game keeps teaching after the first five steps. */
export const VIEW_HINTS = {
  map: 'Star map: follow the gold diamond to your mission target. Scan what is close, mine what pays.',
  orbit: 'Orbit: the decision card is the whole game. Burn is certain and costly; slingshot is cheap and slow.',
  surface: 'Surface: the rover drills crystal clusters. Watch O2 and the dust wall — both drain the suit.',
  refit: 'Refit: spend credits where the mission hurts. Engine for speed, hull for storms, scanner for answers.',
  end: 'Expedition over. The numbers above are the story: read them, then fly it better next time.',
};

/** The hint for a view, or the map hint by default. */
export function hintForView(view) {
  return VIEW_HINTS[view] || VIEW_HINTS.map;
}

/** The static tutorial card data from data.js, re-exported for the HUD. */
export function tutorialCard() {
  return TUTORIAL;
}

/** What the crew says when each tutorial step lands. */
export const TUTORIAL_DEBRIEFS = {
  thrust: { who: 'ilya', text: 'Thrust felt. The ship drifts like she means it — plan burns early, brake before the target.' },
  scan: { who: 'ada', text: 'First scan clean. The dish is happy. Eleven more worlds to go, give or take.' },
  mine: { who: 'maro', text: 'First ore in the hold. The drill is warm, the bit is new, and the belt is honest work.' },
  dock: { who: 'vera', text: 'First dock. Sold, refuelled, repaired. That is the whole economy, in one manoeuvre.' },
  view: { who: 'ilya', text: 'Views switched. Map for routes, orbit for decisions, surface for the rover, refit for the money.' },
};

/** Tutorial FAQ: the questions new pilots ask, answered in one line each. */
export const TUTORIAL_FAQ = [
  { q: 'I am out of fuel. What now?', a: 'Drift to the nearest depot and dock — or jump if you can afford it. Fuel is life.' },
  { q: 'Where is my mission target?', a: 'Follow the gold diamond on the star map. It always points at the next objective.' },
  { q: 'How do I decode the signal?', a: 'Scan planets and anomalies. Every scan raises the decode meter. At 10/10, it speaks.' },
  { q: 'Where do I sell ore?', a: 'Luna-9 for titanium, Helix-1 for water ice, Drift Market for xenocrystal. Check the chart (C).' },
  { q: 'What is the storm clock?', a: '04:12 from launch. When it hits zero, the survey window closes. Finish or flee.' },
  { q: 'My hull is low. Help?', a: 'Dock to repair, buy hull refits, and stop hitting rocks. The belt is not a shortcut.' },
];

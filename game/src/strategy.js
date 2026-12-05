// KEPLER DRIFT — the route planner. The navigator's brain: given the live
// state, it answers the three questions a pilot asks before every burn —
// where next, what will it cost, and where do I sell what I am carrying?
// The answers are drawn on the chart view and quoted in the HUD hint line.
// Every number comes from the simulation's own tuning: fuel costs, speeds,
// prices, and the storm clock.
//
// The planner never moves the ship. It advises; the player decides.

import { TRAVEL, STORM, SHIP, RESOURCE_KEYS } from './config.js';
import { DEPOTS, MISSIONS, UPGRADES } from './data.js';
import { effectiveStats, currentMission, cargoUsed } from './world.js';
import { bestDepotFor, holdValue } from './economy.js';

/** The next objective as a route leg: target, distance, fuel, time, and
 *  whether the storm allows it. */
export function nextLeg(state) {
  const mission = currentMission(state);
  const ship = state.ship;
  const eff = effectiveStats(state);
  let target = null;
  let label = 'FREE FLIGHT';
  if (mission) {
    label = `MISSION ${mission.n} — ${mission.title}`;
    target = missionTarget(state, mission);
  }
  if (!target) {
    target = nearestUnscanned(state) || state.planets[5];
    label = target ? `SURVEY ${target.name}` : 'FREE FLIGHT';
  }
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
  const fuel = Math.ceil((dist / 1000) * TRAVEL.jumpFuel * eff.fuelUse * eff.jumpFuel);
  const seconds = Math.ceil(dist / (eff.maxSpeed * 0.6));
  const stormOk = seconds < state.stormIn;
  return {
    label,
    target: { x: target.x, y: target.y, name: target.name || target.short || 'TARGET' },
    distanceKm: Math.round(dist),
    fuel,
    seconds,
    stormOk,
    advice: stormOk
      ? `Reach ${target.name || 'the target'} in ~${seconds}s for ~${fuel} fuel. The storm allows it.`
      : `The storm closes in ${Math.round(state.stormIn)}s — this leg takes ~${seconds}s. Burn or reroute.`,
  };
}

/** Where a mission points: the planet, anomaly, lifepod or depot it needs. */
export function missionTarget(state, mission) {
  const t = mission.target;
  switch (t.type) {
    case 'scan':
    case 'decision':
      return state.planets.find((p) => p.id === t.planet) || null;
    case 'surveyDock':
      return state.planets.find((p) => p.id === t.planet) || null;
    case 'surfaceMine':
      return state.planets.find((p) => p.id === t.planet) || null;
    case 'anomaly':
      return state.anomalies.find((a) => a.id === t.anomaly) || null;
    case 'rescue':
      return { x: state.lifepod.x, y: state.lifepod.y, name: 'LIFEPOD NINE' };
    case 'mine':
      return nearestRichPlanet(state, t.resource);
    case 'decode':
      return state.planets.find((p) => p.id === 'hd40307g') || null;
    default:
      return null;
  }
}

/** The nearest unscanned planet: the survey's default next step. */
export function nearestUnscanned(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    if (p.scanned) continue;
    const d = Math.hypot(state.ship.x - p.x, state.ship.y - p.y);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

/** The nearest planet rich in a resource: where the mining loop points. */
export function nearestRichPlanet(state, resourceKey) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of state.planets) {
    const richness = p.resources[resourceKey] || 0;
    const d = Math.hypot(state.ship.x - p.x, state.ship.y - p.y);
    const score = richness * 1000 - d;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

/** The full route: the next three legs, in order — mission target, nearest
 *  unscanned planet, best sell depot. Each leg carries its own advice. */
export function planRoute(state) {
  const legs = [];
  legs.push(nextLeg(state));
  const unscanned = nearestUnscanned(state);
  if (unscanned) {
    const dist = Math.hypot(unscanned.x - state.ship.x, unscanned.y - state.ship.y);
    legs.push({
      label: `SURVEY ${unscanned.name}`,
      target: { x: unscanned.x, y: unscanned.y, name: unscanned.name },
      distanceKm: Math.round(dist),
      fuel: Math.ceil((dist / 1000) * TRAVEL.jumpFuel),
      seconds: Math.ceil(dist / 160),
      stormOk: dist / 160 < state.stormIn,
      advice: `${unscanned.survey}`,
    });
  }
  const sell = bestSell(state);
  if (sell) legs.push(sell);
  return legs;
}

/** The best sell: which depot pays most for the current hold, and how much. */
export function bestSell(state) {
  const used = cargoUsed(state);
  if (used <= 0) return null;
  let best = null;
  let bestValue = -1;
  for (const depot of DEPOTS) {
    let value = 0;
    for (const key of RESOURCE_KEYS) {
      value += (state.cargo[key] || 0) * Math.round(state.prices[key] * depot.priceMod[key]);
    }
    value -= depot.fee;
    if (value > bestValue) {
      bestValue = value;
      best = depot;
    }
  }
  if (!best) return null;
  const depotPos = depotPosition(state, best.id);
  const dist = Math.hypot(depotPos.x - state.ship.x, depotPos.y - state.ship.y);
  return {
    label: `SELL AT ${best.name}`,
    target: { x: depotPos.x, y: depotPos.y, name: best.name },
    distanceKm: Math.round(dist),
    fuel: Math.ceil((dist / 1000) * TRAVEL.jumpFuel),
    seconds: Math.ceil(dist / 160),
    stormOk: dist / 160 < state.stormIn,
    advice: `Hold is worth ${bestValue.toLocaleString('en-US')} CR at ${best.name} (${best.blurb})`,
    value: bestValue,
  };
}

/** Where a depot sits on the map, for routing. */
export function depotPosition(state, depotId) {
  if (depotId === 'luna9') {
    const m = state.moons.find((x) => x.id === 'luna9');
    return { x: m.x, y: m.y };
  }
  if (depotId === 'helix1') {
    const m = state.moons.find((x) => x.id === 'helix1');
    return { x: m.x, y: m.y };
  }
  return { x: 1090, y: 190 };
}

/** Arbitrage: for each resource in the hold, the best depot and the gain
 *  over the worst depot. The trade the economy rewards, spelled out. */
export function arbitrage(state, economy) {
  const rows = [];
  for (const key of RESOURCE_KEYS) {
    const amount = state.cargo[key] || 0;
    if (amount <= 0) continue;
    const best = bestDepotFor(economy, key, state.prices);
    let worstPrice = Infinity;
    let worst = null;
    for (const depot of DEPOTS) {
      const price = Math.round(state.prices[key] * depot.priceMod[key]);
      if (price < worstPrice) { worstPrice = price; worst = depot; }
    }
    rows.push({
      key,
      amount,
      bestDepot: best.depot.name,
      bestPrice: best.price,
      worstDepot: worst ? worst.name : '—',
      worstPrice,
      gain: (best.price - worstPrice) * amount,
      advice: `Sell ${amount} ${key} at ${best.depot.name} for ${best.price} CR/u — ${(best.price - worstPrice) * amount} CR more than at ${worst ? worst.name : 'the worst depot'}.`,
    });
  }
  rows.sort((a, b) => b.gain - a.gain);
  return rows;
}

/** Can the ship reach a point and still make it to a depot before the
 *  storm? The go/no-go the HUD quotes. */
export function stormFeasible(state, tx, ty) {
  const dist = Math.hypot(tx - state.ship.x, ty - state.ship.y);
  const seconds = dist / 160;
  const eff = effectiveStats(state);
  const fuel = (dist / 1000) * TRAVEL.jumpFuel * eff.fuelUse;
  return {
    seconds: Math.ceil(seconds),
    fuel: Math.ceil(fuel),
    reachable: seconds < state.stormIn && fuel < state.ship.fuel,
    margin: Math.round(state.stormIn - seconds),
  };
}

/** The one-line navigator advice for the HUD: the next leg, in words. */
export function navigatorAdvice(state) {
  const leg = nextLeg(state);
  return `NAV: ${leg.label} — ${Math.round(leg.distanceKm)} KM, ~${leg.fuel} fuel, ~${leg.seconds}s. ${leg.stormOk ? 'Storm allows it.' : 'STORM WARNING.'}`;
}

/** Fuel budget for the rest of the survey: what the remaining missions
 *  will cost at minimum, and whether the tank covers it. */
export function fuelBudget(state) {
  const remaining = MISSIONS.length - state.missionIndex;
  const eff = effectiveStats(state);
  const perMission = TRAVEL.jumpFuel * eff.fuelUse * eff.jumpFuel + 6;
  const needed = Math.ceil(remaining * perMission);
  return {
    remaining,
    needed,
    have: Math.round(state.ship.fuel),
    shortfall: Math.max(0, needed - Math.round(state.ship.fuel)),
    ok: Math.round(state.ship.fuel) >= needed,
    advice: Math.round(state.ship.fuel) >= needed
      ? `Fuel covers the remaining ${remaining} missions with margin.`
      : `Fuel short by ${Math.max(0, needed - Math.round(state.ship.fuel))} — dock before the next leg.`,
  };
}

/** Compare two routes to the same target: fly vs jump, on fuel and time. */
export function compareRoutes(state, tx, ty) {
  const dist = Math.hypot(tx - state.ship.x, ty - state.ship.y);
  const eff = effectiveStats(state);
  const flySeconds = Math.ceil(dist / (eff.maxSpeed * 0.6));
  const flyFuel = Math.ceil((flySeconds * 1.6 * eff.fuelUse) / 10);
  const jumpSeconds = TRAVEL.jumpSeconds;
  const jumpFuel = Math.ceil(TRAVEL.jumpFuel * eff.fuelUse * eff.jumpFuel);
  return {
    distKm: Math.round(dist),
    fly: { seconds: flySeconds, fuel: flyFuel },
    jump: { seconds: jumpSeconds, fuel: jumpFuel },
    better: flyFuel <= jumpFuel ? 'fly' : 'jump',
    advice: flyFuel <= jumpFuel
      ? `Fly it: ${flyFuel} fuel in ${flySeconds}s beats jumping (${jumpFuel} fuel).`
      : `Jump it: ${jumpFuel} fuel in ${jumpSeconds}s beats flying (${flyFuel} fuel).`,
  };
}

/** Suggest the next refit: the tree that helps the current mission most. */
export function suggestRefit(state) {
  const mission = currentMission(state);
  if (!mission) return null;
  const owned = state.upgradesOwned;
  const suggestions = {
    scan: { tree: 'SCANNER', why: 'The mission needs scans — a better dish finds more, faster.' },
    mine: { tree: 'CARGO', why: 'The mission needs ore — a better drill and a bigger hold.' },
    surveyDock: { tree: 'ENGINE', why: 'The mission needs distance — speed buys the storm margin.' },
    surfaceMine: { tree: 'CARGO', why: 'The mission needs surface ore — rover rigs drill faster.' },
    anomaly: { tree: 'SCANNER', why: 'The mission needs the signal — decode upgrades read it sooner.' },
    rescue: { tree: 'ENGINE', why: 'The mission needs speed — the lifepod has waited nine days already.' },
    decision: { tree: 'ENGINE', why: 'The mission needs a burn — fuel efficiency is the decision.' },
    decode: { tree: 'SCANNER', why: 'The mission needs the answer — the Listener reads it in half the scans.' },
  };
  const pick = suggestions[mission.target.type] || suggestions.scan;
  const next = UPGRADES.find((u) => u.tree === pick.tree && !owned.includes(u.id));
  if (!next) return null;
  return { ...pick, upgrade: next, affordable: state.credits >= next.cost };
}

/** Suggest the next scan: the unscanned planet or anomaly with the best
 *  score-per-fuel, for pilots who want the efficient route. */
export function suggestNextScan(state) {
  const eff = effectiveStats(state);
  const candidates = [];
  for (const p of state.planets) {
    if (p.scanned) continue;
    const dist = Math.hypot(p.x - state.ship.x, p.y - state.ship.y);
    const fuel = Math.ceil((dist / 1000) * TRAVEL.jumpFuel * eff.fuelUse);
    candidates.push({
      type: 'planet', name: p.name, value: p.value,
      distKm: Math.round(dist), fuel,
      efficiency: p.value / Math.max(1, fuel),
      advice: `${p.name}: ${p.value} pts for ~${fuel} fuel. ${p.note}`,
    });
  }
  for (const a of state.anomalies) {
    if (a.scanned) continue;
    const dist = Math.hypot(a.x - state.ship.x, a.y - state.ship.y);
    const fuel = Math.ceil((dist / 1000) * TRAVEL.jumpFuel * eff.fuelUse);
    candidates.push({
      type: 'anomaly', name: a.name, value: a.value,
      distKm: Math.round(dist), fuel,
      efficiency: a.value / Math.max(1, fuel),
      advice: `${a.name}: ${a.value} pts for ~${fuel} fuel. ${a.blurb}`,
    });
  }
  candidates.sort((x, y) => y.efficiency - x.efficiency);
  return candidates[0] || null;
}

/** Estimate the rest of the campaign: remaining score, fuel, and time. */
export function estimateCampaign(state) {
  const remaining = MISSIONS.length - state.missionIndex;
  const eff = effectiveStats(state);
  let scoreLeft = 0;
  for (let i = state.missionIndex; i < MISSIONS.length; i += 1) scoreLeft += MISSIONS[i].reward.score;
  const unscanned = state.planets.filter((p) => !p.scanned).length;
  const unanomalies = state.anomalies.filter((a) => !a.scanned).length;
  scoreLeft += unscanned * 500 + unanomalies * 800;
  if (!state.decoded) scoreLeft += 2500;
  const fuelNeeded = Math.ceil(remaining * (TRAVEL.jumpFuel * eff.fuelUse * eff.jumpFuel + 6));
  const timeNeeded = remaining * 20;
  return {
    missionsLeft: remaining,
    scoreLeft,
    fuelNeeded,
    fuelHave: Math.round(state.ship.fuel),
    timeNeeded,
    stormLeft: Math.round(state.stormIn),
    feasible: fuelNeeded <= state.ship.fuel && timeNeeded < state.stormIn,
    advice: fuelNeeded <= state.ship.fuel && timeNeeded < state.stormIn
      ? `The campaign fits: ${scoreLeft.toLocaleString('en-US')} pts left, fuel and storm both allow it.`
      : `The campaign is tight: need ${fuelNeeded} fuel (have ${Math.round(state.ship.fuel)}) and ${timeNeeded}s (storm in ${Math.round(state.stormIn)}s). Dock, or skip a planet.`,
  };
}

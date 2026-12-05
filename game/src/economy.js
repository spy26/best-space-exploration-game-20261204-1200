// KEPLER DRIFT — the economy. Prices, depots, market events, and the trade
// ledger. One loop across all three views: mine it, haul it, sell it where
// it pays best. Prices drift per depot and per visit, market events move
// whole resources at once, and the ledger remembers every trade so the end
// screen can tell the story in credits.
//
// Price rule: base × depot modifier × event modifier × a small seeded
// wobble, rounded to whole credits. No price is ever invented at render
// time: the economy owns the numbers, the HUD only reads them.

import { RESOURCES, RESOURCE_KEYS } from './config.js';
import { DEPOTS } from './data.js';
import { clamp } from './random.js';

/** Market events: named, with a resource, a direction, and a size. */
export const MARKET_EVENTS = [
  { id: 'ev01', resource: 'titanium', dir: 1, size: 0.25, headline: 'TITANIUM SURGE — Helix shipyards order 40 hulls', blurb: 'Shipyards are buying. Titanium pays 25% more everywhere.' },
  { id: 'ev02', resource: 'helium3', dir: 1, size: 0.30, headline: 'HELIUM-3 RUSH — fusion freighters refuel early', blurb: 'Freighters are topping up before the storm. Helium-3 pays 30% more.' },
  { id: 'ev03', resource: 'waterIce', dir: 1, size: 0.20, headline: 'WATER SHORTAGE — Helix-1 reservoirs run low', blurb: 'The outpost is thirsty. Water ice pays 20% more.' },
  { id: 'ev04', resource: 'xenocrystal', dir: 1, size: 0.35, headline: 'XENOCRYSTAL FEVER — Drift Market collectors bid', blurb: 'Collectors are bidding blind. Xenocrystal pays 35% more.' },
  { id: 'ev05', resource: 'silicate', dir: -1, size: 0.15, headline: 'SILICATE GLUT — dune mines flood the market', blurb: 'Too much glass sand. Silicate pays 15% less for now.' },
  { id: 'ev06', resource: 'titanium', dir: -1, size: 0.15, headline: 'TITANIUM DIP — Luna-9 warehouses full', blurb: 'The company store is full. Titanium pays 15% less.' },
  { id: 'ev07', resource: 'helium3', dir: -1, size: 0.20, headline: 'HELIUM-3 SLUMP — freighters delay refuel', blurb: 'Freighters wait out the storm. Helium-3 pays 20% less.' },
  { id: 'ev08', resource: 'waterIce', dir: 1, size: 0.15, headline: 'ICE HAULERS STRIKE — supply tightens', blurb: 'Haulers want better rates. Water ice pays 15% more.' },
];

/** Create the economy state: prices per resource, one active event, and an
 *  empty ledger. The wobble is seeded so the same seed opens the same
 *  market. */
export function createEconomy(seed) {
  let s = seed >>> 0;
  const next = () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const wobble = {};
  for (const key of RESOURCE_KEYS) wobble[key] = 0.9 + next() * 0.25;
  return {
    wobble,
    event: null,
    eventEndsAt: 0,
    ledger: [],
    totalProfit: 0,
    totalTrades: 0,
    bestTrade: 0,
    bestTradeDesc: '',
    visits: { luna9: 0, helix1: 0, drift: 0 },
  };
}

/** The price of one unit of a resource at a depot, right now. */
export function priceFor(economy, depotId, resourceKey, basePrices) {
  const depot = DEPOTS.find((d) => d.id === depotId) || DEPOTS[0];
  const base = basePrices[resourceKey] ?? RESOURCES[resourceKey].base;
  let price = base * depot.priceMod[resourceKey] * economy.wobble[resourceKey];
  if (economy.event && economy.event.resource === resourceKey) {
    price *= 1 + economy.event.dir * economy.event.size;
  }
  return Math.max(1, Math.round(price));
}

/** The full price board for a depot: every resource, its price, and the
 *  direction it moved since the last visit. */
export function priceBoard(economy, depotId, basePrices, previousBoard) {
  const board = [];
  for (const key of RESOURCE_KEYS) {
    const price = priceFor(economy, depotId, key, basePrices);
    const prev = previousBoard ? previousBoard.find((b) => b.key === key) : null;
    const move = prev ? price - prev.price : 0;
    board.push({
      key,
      name: RESOURCES[key].name,
      short: RESOURCES[key].short,
      unit: RESOURCES[key].unit,
      color: RESOURCES[key].color,
      price,
      move,
      trend: move > 0 ? 'up' : move < 0 ? 'down' : 'flat',
    });
  }
  return board;
}

/** Start a market event: pick one by index (seeded rotation), announce it. */
export function startMarketEvent(economy, index, missionTime) {
  const event = MARKET_EVENTS[index % MARKET_EVENTS.length];
  economy.event = event;
  economy.eventEndsAt = missionTime + 90;
  return event;
}

/** Tick the economy: expire events, drift the wobble slowly toward 1. */
export function tickEconomy(economy, missionTime, dt) {
  if (economy.event && missionTime >= economy.eventEndsAt) {
    economy.event = null;
  }
  for (const key of RESOURCE_KEYS) {
    const w = economy.wobble[key];
    economy.wobble[key] = clamp(w + (1 - w) * 0.002 * dt, 0.85, 1.2);
  }
}

/** Sell cargo at a depot. Returns the sale record for the log and ledger.
 *  The caller owns the cargo; this function only prices and records. */
export function sellCargo(economy, depotId, cargo, basePrices, tradeBonus) {
  const depot = DEPOTS.find((d) => d.id === depotId) || DEPOTS[0];
  const lines = [];
  let gross = 0;
  for (const key of RESOURCE_KEYS) {
    const amount = cargo[key] || 0;
    if (amount <= 0) continue;
    const price = Math.round(priceFor(economy, depotId, key, basePrices) * tradeBonus);
    gross += amount * price;
    lines.push({ key, amount, price, total: amount * price });
  }
  const fee = depot.fee;
  const net = Math.max(0, gross - fee);
  const record = {
    depot: depotId,
    depotName: depot.name,
    lines,
    gross,
    fee,
    net,
  };
  economy.ledger.push(record);
  if (economy.ledger.length > 24) economy.ledger.shift();
  economy.totalTrades += 1;
  economy.totalProfit += net;
  if (net > economy.bestTrade) {
    economy.bestTrade = net;
    economy.bestTradeDesc = `${net} CR at ${depot.name}`;
  }
  economy.visits[depotId] = (economy.visits[depotId] || 0) + 1;
  return record;
}

/** The best depot to sell a resource at, right now — the answer the
 *  trade board shows, and the decision the economy rewards. */
export function bestDepotFor(economy, resourceKey, basePrices) {
  let best = null;
  let bestPrice = -1;
  for (const depot of DEPOTS) {
    const price = priceFor(economy, depot.id, resourceKey, basePrices);
    if (price > bestPrice) {
      bestPrice = price;
      best = depot;
    }
  }
  return { depot: best, price: bestPrice };
}

/** Value the whole hold at a depot's prices: what the cargo is worth if
 *  sold there, before fees. */
export function holdValue(economy, depotId, cargo, basePrices) {
  let total = 0;
  for (const key of RESOURCE_KEYS) {
    total += (cargo[key] || 0) * priceFor(economy, depotId, key, basePrices);
  }
  return total;
}

/** A one-line summary of the ledger for the end screen. */
export function ledgerSummary(economy) {
  if (economy.ledger.length === 0) return 'No trades yet. The hold is still full of potential.';
  const last = economy.ledger[economy.ledger.length - 1];
  return `${economy.totalTrades} trades, +${economy.totalProfit.toLocaleString('en-US')} CR profit. Best: ${economy.bestTradeDesc}. Last: ${last.net} CR at ${last.depotName}.`;
}

/** Price history: the last 12 prices per resource, for the chart's trend
 *  arrows. Updated whenever a price is read at a depot. */
export function createPriceHistory() {
  const history = {};
  for (const key of RESOURCE_KEYS) history[key] = [];
  return history;
}

/** Record a price observation. */
export function recordPrice(history, resourceKey, price) {
  const list = history[resourceKey] || (history[resourceKey] = []);
  list.push(price);
  if (list.length > 12) list.shift();
}

/** The trend of a resource: rising, falling, or flat, from its history. */
export function priceTrend(history, resourceKey) {
  const list = history[resourceKey] || [];
  if (list.length < 2) return 'flat';
  const first = list[0];
  const last = list[list.length - 1];
  const change = (last - first) / Math.max(1, first);
  if (change > 0.05) return 'rising';
  if (change < -0.05) return 'falling';
  return 'flat';
}

/** The average price of a resource over its history. */
export function averagePrice(history, resourceKey) {
  const list = history[resourceKey] || [];
  if (list.length === 0) return RESOURCES[resourceKey].base;
  return Math.round(list.reduce((a, b) => a + b, 0) / list.length);
}

/** Describe the active market event for the HUD, or the calm market. */
export function describeEvent(economy) {
  if (!economy.event) return 'Market calm. Prices hold steady across the arm.';
  const event = economy.event;
  const dir = event.dir > 0 ? 'up' : 'down';
  const pct = Math.round(event.size * 100);
  return `${event.headline} — ${event.resource} ${dir} ${pct}%. ${event.blurb}`;
}

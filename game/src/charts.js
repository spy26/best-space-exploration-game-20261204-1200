// KEPLER DRIFT — the sector chart. A full-screen chart view (press C or
// cycle past refit): seven sectors as wedges around the star, each with its
// hazard, its surveyed state, and its first-discovery bonus; the depot
// price board; and the codex. The chart is the player's planning tool —
// the route planner's answers are drawn here, not just computed.
//
// The chart reads the same state the game plays: nothing is invented for
// the view, and every number on it is a number the simulation owns.

import { FIELD, PALETTE, FONT, FONT_MONO, MARGIN } from './config.js';
import { SECTORS, DEPOTS, GALACTIC_CODEX, NOTABLE_SITES, FEATS, TRADE_TIPS, SECTOR_STORIES } from './data.js';
import { panel, text } from './render.js';
import { simulateRoute } from './world.js';
import { nextLeg } from './strategy.js';
import { formatClock } from './random.js';

/** Draw the sector chart view. */
export function drawChart(ctx, state) {
  // Background: dim the map, then draw the chart over it.
  ctx.fillStyle = 'rgba(10, 6, 24, 0.94)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  text(ctx, 'SECTOR CHART — KEPLER-442', MARGIN, 52, { size: 26, color: PALETTE.hudText, font: `700 26px ${FONT}` });
  text(ctx, 'Seven sectors. One storm front. Plan the route before you fly it.', MARGIN, 76, { size: 12, color: PALETTE.hudMuted, font: `600 12px ${FONT}` });
  text(ctx, `STORM IN ${formatClock(state.stormIn)}`, FIELD.width - MARGIN - 14, 52, { size: 20, color: state.stormIn < 60 ? PALETTE.hudRed : PALETTE.hudOrange, align: 'right', font: `700 20px ${FONT_MONO}` });

  drawSectorWheel(ctx, state);
  drawPriceBoardPanel(ctx, state);
  drawCodexPanel(ctx, state);
  drawFeatsPanel(ctx, state);
  drawTradeTips(ctx, state);
  drawRoutePreview(ctx, state);
  drawSectorStories(ctx, state);
  drawChartLegend(ctx, state);
}

/** The sector wheel: seven wedges around the star, surveyed ones lit. */
export function drawSectorWheel(ctx, state) {
  const cx = 330;
  const cy = 400;
  const r = 210;
  panel(ctx, MARGIN, 96, 620, 560, {});
  text(ctx, 'SECTORS', MARGIN + 16, 122, { size: 12, color: PALETTE.hudGold, font: `700 12px ${FONT_MONO}` });
  text(ctx, `${state.sectorsSurveyed.length}/7 charted`, MARGIN + 604, 122, { size: 12, color: PALETTE.hudMuted, align: 'right', font: `700 12px ${FONT_MONO}` });
  // Wedges.
  for (let i = 0; i < 7; i += 1) {
    const a0 = (i / 7) * Math.PI * 2 - Math.PI / 2;
    const a1 = ((i + 1) / 7) * Math.PI * 2 - Math.PI / 2;
    const visited = state.sectorsSurveyed.includes(SECTORS[i].id);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = visited ? 'rgba(127, 227, 208, 0.16)' : 'rgba(244, 234, 210, 0.05)';
    ctx.fill();
    ctx.strokeStyle = visited ? PALETTE.hudTeal : 'rgba(244, 234, 210, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    // Label at the wedge middle.
    const am = (a0 + a1) / 2;
    const lx = cx + Math.cos(am) * (r * 0.62);
    const ly = cy + Math.sin(am) * (r * 0.62);
    text(ctx, `S${i + 1}`, lx, ly - 4, { size: 13, color: visited ? PALETTE.hudTeal : PALETTE.hudText, align: 'center', font: `700 13px ${FONT_MONO}` });
    text(ctx, visited ? 'CHARTED ✓' : SECTORS[i].hazard.toUpperCase(), lx, ly + 10, { size: 8, color: PALETTE.hudMuted, align: 'center', font: `700 8px ${FONT_MONO}` });
  }
  // The star at the centre.
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(cx, cy, 16, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'KEPLER-442', cx, cy + 32, { size: 9, color: PALETTE.hudGold, align: 'center', font: `700 9px ${FONT_MONO}` });
  // Ship marker: where the Aurora is right now.
  const shipA = Math.atan2((state.ship.y - 400) / 0.78, state.ship.x - 640);
  const shipR = Math.min(1, Math.hypot(state.ship.x - 640, (state.ship.y - 400) / 0.78) / 560) * r;
  const sx = cx + Math.cos(shipA) * shipR;
  const sy = cy + Math.sin(shipA) * shipR;
  ctx.fillStyle = PALETTE.shipAccent;
  ctx.beginPath();
  ctx.arc(sx, sy, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudText;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'AURORA', sx, sy - 12, { size: 9, color: PALETTE.hudGold, align: 'center', font: `700 9px ${FONT_MONO}` });
}

/** The depot price board: every resource at every depot, with the best
 *  price highlighted. */
export function drawPriceBoardPanel(ctx, state) {
  const x = 652;
  const y = 96;
  const w = FIELD.width - MARGIN - x;
  const h = 280;
  panel(ctx, x, y, w, h, { topBar: PALETTE.hudGold });
  text(ctx, 'DEPOT PRICE BOARD', x + 16, y + 26, { size: 12, color: PALETTE.hudGold, font: `700 12px ${FONT_MONO}` });
  text(ctx, 'sell where it pays best', x + w - 16, y + 26, { size: 10, color: PALETTE.hudMuted, align: 'right', font: `600 10px ${FONT}` });
  // Header row.
  const colX = [x + 130, x + 250, x + 370, x + 480];
  text(ctx, 'RESOURCE', x + 16, y + 52, { size: 10, color: PALETTE.hudMuted, font: `700 10px ${FONT_MONO}` });
  DEPOTS.forEach((depot, i) => {
    text(ctx, depot.name.replace(' DEPOT', '').replace(' OUTPOST', '').replace(' MARKET', ''), colX[i], y + 52, { size: 10, color: PALETTE.hudMuted, font: `700 10px ${FONT_MONO}` });
  });
  const keys = ['titanium', 'helium3', 'waterIce', 'silicate', 'xenocrystal'];
  keys.forEach((key, ri) => {
    const ry = y + 78 + ri * 36;
    text(ctx, key.toUpperCase(), x + 16, ry, { size: 11, color: PALETTE.hudText, font: `700 11px ${FONT}` });
    text(ctx, `${state.cargo[key]}u`, x + 104, ry, { size: 11, color: PALETTE.hudGold, font: `700 11px ${FONT_MONO}` });
    let bestPrice = -1;
    const prices = DEPOTS.map((depot) => {
      const p = Math.round(state.prices[key] * depot.priceMod[key]);
      if (p > bestPrice) bestPrice = p;
      return p;
    });
    prices.forEach((price, di) => {
      const isBest = price === bestPrice;
      text(ctx, `${price}`, colX[di], ry, {
        size: 12,
        color: isBest ? PALETTE.hudGreen : PALETTE.hudText,
        font: `700 12px ${FONT_MONO}`,
      });
      if (isBest) {
        text(ctx, '★', colX[di] + 34, ry, { size: 11, color: PALETTE.hudGreen, font: `700 11px ${FONT}` });
      }
    });
  });
  text(ctx, '★ = best price for that resource, before fees. Drift Market charges a 60 CR fee.', x + 16, y + h - 12, { size: 10, color: PALETTE.hudMuted, font: `600 10px ${FONT}` });
}

/** The codex panel: twelve entries of lore, two columns. */
export function drawCodexPanel(ctx, state) {
  const x = 652;
  const y = 392;
  const w = FIELD.width - MARGIN - x;
  const h = 264;
  panel(ctx, x, y, w, h, { topBar: '#d9a0ff' });
  text(ctx, 'GALACTIC CODEX', x + 16, y + 26, { size: 12, color: '#d9a0ff', font: `700 12px ${FONT_MONO}` });
  text(ctx, 'what the crew knows', x + w - 16, y + 26, { size: 10, color: PALETTE.hudMuted, align: 'right', font: `600 10px ${FONT}` });
  GALACTIC_CODEX.forEach((entry, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const ex = x + 16 + col * (w / 2);
    const ey = y + 52 + row * 34;
    text(ctx, entry.title, ex, ey, { size: 10, color: PALETTE.hudText, font: `700 10px ${FONT}` });
    const body = entry.body.length > 52 ? entry.body.slice(0, 52) + '…' : entry.body;
    text(ctx, body, ex, ey + 14, { size: 9, color: PALETTE.hudMuted, font: `600 9px ${FONT}` });
  });
}

/** The legend under the wheel: notable sites and the mission target. */
export function drawChartLegend(ctx, state) {
  const x = MARGIN;
  const y = 672;
  const w = 620;
  panel(ctx, x, y, w, 108, {});
  text(ctx, 'NOTABLE SITES', x + 16, y + 22, { size: 11, color: PALETTE.hudGold, font: `700 11px ${FONT_MONO}` });
  NOTABLE_SITES.slice(0, 6).forEach((site, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const sx = x + 16 + col * 200;
    const sy = y + 46 + row * 26;
    ctx.fillStyle = site.kind === 'signal' ? '#d9a0ff' : site.kind === 'wreck' ? '#ff9a3d' : PALETTE.hudTeal;
    ctx.beginPath();
    ctx.arc(sx, sy - 4, 4, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, site.name, sx + 10, sy, { size: 10, color: PALETTE.hudText, font: `700 10px ${FONT}` });
    text(ctx, site.blurb.length > 30 ? site.blurb.slice(0, 30) + '…' : site.blurb, sx + 10, sy + 12, { size: 9, color: PALETTE.hudMuted, font: `600 9px ${FONT}` });
  });
  text(ctx, 'C chart · M cycle views · P pause', FIELD.width / 2, 792, { size: 10, color: PALETTE.hudMuted, align: 'center', font: `600 10px ${FONT_MONO}` });
}

/** The feats panel: nine feats with live progress bars, bottom-right. */
export function drawFeatsPanel(ctx, state) {
  const x = 652;
  const y = 672;
  const w = FIELD.width - MARGIN - x;
  const h = 108;
  panel(ctx, x, y, w, h, { topBar: PALETTE.hudGold });
  text(ctx, `CREW FEATS  ${state.featsEarned.length}/9`, x + 16, y + 22, { size: 11, color: PALETTE.hudGold, font: `700 11px ${FONT_MONO}` });
  const progress = [
    { id: 'f01', frac: state.rover.landed ? 1 : 0 },
    { id: 'f02', frac: state.planets.filter((p) => p.scanned).length / 6 },
    { id: 'f03', frac: Math.min(1, (state.cargo.titanium + state.cargo.helium3 + state.cargo.waterIce + state.cargo.silicate + state.cargo.xenocrystal) / 400) },
    { id: 'f04', frac: state.anomalies.filter((a) => a.scanned).length / 3 },
    { id: 'f05', frac: state.lifepod.rescued ? 1 : 0 },
    { id: 'f06', frac: state.stormPhase === 'arrived' && state.ship.hull > 50 ? 1 : 0 },
    { id: 'f07', frac: Math.min(1, state.stats.profit / 2000) },
    { id: 'f08', frac: state.missionsDone > 0 && state.stormIn > 180 ? 1 : 0 },
    { id: 'f09', frac: state.decodeProgress / state.decodeNeeded },
  ];
  progress.forEach((p, i) => {
    const feat = FEATS.find((f) => f.id === p.id);
    const col = i % 3;
    const row = Math.floor(i / 3);
    const fx = x + 16 + col * Math.floor((w - 32) / 3);
    const fy = y + 40 + row * 22;
    const earned = state.featsEarned.includes(p.id);
    ctx.fillStyle = earned ? PALETTE.hudGold : 'rgba(244,234,210,0.3)';
    ctx.beginPath();
    ctx.arc(fx, fy - 3, 5, 0, Math.PI * 2);
    ctx.fill();
    if (earned) text(ctx, '✓', fx, fy + 1, { size: 8, color: '#0d0a1c', align: 'center', font: `700 8px ${FONT}` });
    text(ctx, feat.name, fx + 10, fy, { size: 9, color: earned ? PALETTE.hudText : PALETTE.hudMuted, font: `700 9px ${FONT}` });
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(fx + 10, fy + 5, 120, 4);
    ctx.fillStyle = earned ? PALETTE.hudGreen : PALETTE.hudGold;
    ctx.fillRect(fx + 10, fy + 5, Math.max(0, 120 * p.frac), 4);
  });
}

/** Trade tips: one rotating tip under the price board, from mission time. */
export function drawTradeTips(ctx, state) {
  const x = 652;
  const y = 384;
  const tip = TRADE_TIPS[Math.floor(state.missionTime / 20) % TRADE_TIPS.length];
  text(ctx, `TIP — ${tip}`, x + 2, y, { size: 10, color: PALETTE.hudGold, font: `600 10px ${FONT}` });
}

/** Sector stories: one line of history per sector, under the wheel. */
export function drawSectorStories(ctx, state) {
  const x = MARGIN;
  const y = 560;
  text(ctx, 'SECTOR STORIES', x + 2, y + 8, { size: 10, color: PALETTE.hudGold, font: `700 10px ${FONT_MONO}` });
  const idx = Math.min(6, Math.floor(state.missionTime / 36));
  text(ctx, SECTOR_STORIES[idx], x + 2, y + 26, { size: 11, color: PALETTE.hudText, font: `600 11px ${FONT}` });
  text(ctx, `Story ${idx + 1}/7 — changes as the mission runs on.`, x + 2, y + 42, { size: 9, color: PALETTE.hudMuted, font: `600 9px ${FONT}` });
}

/** Route preview: the planner's next leg, simulated and drawn on the chart. */
export function drawRoutePreview(ctx, state) {
  const x = MARGIN;
  const y = 610;
  const w = 620;
  const h = 52;
  panel(ctx, x, y, w, h, { topBar: PALETTE.hudTeal });
  const leg = nextLeg(state);
  text(ctx, 'ROUTE PREVIEW', x + 14, y + 18, { size: 10, color: PALETTE.hudTeal, font: `700 10px ${FONT_MONO}` });
  text(ctx, `${leg.label} — ${leg.distanceKm} KM, ~${leg.fuel} fuel, ~${leg.seconds}s`, x + 14, y + 36, { size: 12, color: PALETTE.hudText, font: `700 12px ${FONT}` });
  const sim = simulateRoute(state, [{ x: leg.target.x, y: leg.target.y, name: leg.target.name }]);
  text(ctx, sim.feasible ? 'FEASIBLE ✓' : 'NOT FEASIBLE — STORM', x + w - 14, y + 18, { size: 10, color: sim.feasible ? PALETTE.hudGreen : PALETTE.hudRed, align: 'right', font: `700 10px ${FONT_MONO}` });
  text(ctx, leg.advice, x + 14, y + 48, { size: 10, color: PALETTE.hudMuted, font: `600 10px ${FONT}` });
}

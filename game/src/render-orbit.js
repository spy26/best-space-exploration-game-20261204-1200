// KEPLER DRIFT — rendering, part 2: the orbit view (shot 2).
// A big ringed planet fills the frame, the ship threads the ring lane, and
// the decision card sits dead centre: BURN 120 Δv vs SLINGSHOT, with the
// consequence of each choice printed under it. Five gauges run along the
// bottom strip; fuel, hull and storm countdown sit at right. The mining
// label that collided with the auto-commit text in the Fase 1 prototype now
// lives at the top-right of the modal, clear of everything.

import { FIELD, PALETTE, FONT, FONT_MONO, MARGIN } from './config.js';
import { clamp, formatClock } from './random.js';
import { drawNebula, drawStars, panel, text, bar } from './render.js';
import { raceTicker, ordinal } from './rivals.js';
import { drawParticles } from './particles.js';

/** The orbit view: insertion at the target planet. */
export function drawOrbit(ctx, state) {
  drawNebula(ctx, state);
  drawStars(ctx, state);
  const planet = state.planets.find((p) => p.id === state.orbitTarget) || state.planets[5];
  drawOrbitPlanet(ctx, state, planet);
  drawRingLane(ctx, state);
  drawOrbitDetails(ctx, state);
  drawOrbitShip(ctx, state);
  if (state.particles) drawParticles(ctx, state.particles);
  drawOrbitGauges(ctx, state);
  drawOrbitSide(ctx, state, planet);
  drawOrbitRivals(ctx, state);
  drawRaceTicker(ctx, state);
  if (state.view === 'orbit' && !state.decisionMade) {
    drawDecisionCard(ctx, state, planet);
  } else if (state.decisionMade) {
    drawDecisionResult(ctx, state);
  }
}

/** The ringed giant, huge: it fills the right two-thirds of the frame. */
export function drawOrbitPlanet(ctx, state, planet) {
  const cx = 880;
  const cy = 345;
  const r = 195;
  // Glow.
  const glow = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r * 1.6);
  glow.addColorStop(0, planet.rim);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Body with sunset shading.
  const lit = ctx.createRadialGradient(cx - r * 0.45, cy - r * 0.45, r * 0.1, cx, cy, r * 1.1);
  lit.addColorStop(0, '#ffe9b0');
  lit.addColorStop(0.35, planet.color);
  lit.addColorStop(0.75, '#6a4a2a');
  lit.addColorStop(1, '#2a1a10');
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // Bands.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  for (let i = -3; i <= 3; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(cx - r, cy + i * r * 0.22 - 8, r * 2, 16);
  }
  // Storm spot.
  ctx.fillStyle = 'rgba(255, 94, 122, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.35, cy + r * 0.3, 46, 22, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Warm terminator wash: amber light spilling across the lit face.
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const wash = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  wash.addColorStop(0, 'rgba(255, 190, 110, 0.25)');
  wash.addColorStop(0.5, 'rgba(255, 190, 110, 0)');
  wash.addColorStop(1, 'rgba(20, 8, 30, 0.35)');
  ctx.fillStyle = wash;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.restore();
  // Rings, tilted, crossing in front of the planet's lower half.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.28);
  ctx.strokeStyle = 'rgba(255, 233, 176, 0.9)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.75, r * 0.34, 0, Math.PI * 0.08, Math.PI * 0.92);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 233, 176, 0.4)';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 2.05, r * 0.4, 0, Math.PI * 0.12, Math.PI * 0.88);
  ctx.stroke();
  ctx.restore();
  // Name plate: clear of the top bar (the plate sat half under it when
  // the planet was taller) and short enough to clear the status panel.
  text(ctx, planet.name, cx, cy - r - 30, { size: 22, color: PALETTE.hudText, align: 'center', font: `700 22px ${FONT}`, shadow: true });
  text(ctx, `${planet.kind.toUpperCase()} · ${planet.atmosphere.toUpperCase()} · ${planet.temp}`, cx, cy - r - 12, { size: 11, color: PALETTE.hudMuted, align: 'center', font: `600 11px ${FONT_MONO}`, shadow: true });
  // Mining yield callout at the TOP-LEFT, below the top bar (Fase 1 fix #2:
  // never over the decision card, never over the auto-commit line, and
  // never under the top bar).
  panel(ctx, MARGIN, MARGIN + 68, 250, 64, { topBar: PALETTE.hudGold });
  text(ctx, 'RING SKIM YIELD', MARGIN + 12, MARGIN + 88, { size: 10, color: PALETTE.hudGold, font: `700 10px ${FONT_MONO}` });
  text(ctx, `+${planet.yieldPerPass} He-3 / pass`, MARGIN + 12, MARGIN + 108, { size: 15, color: PALETTE.hudText, font: `700 15px ${FONT}` });
  text(ctx, 'helium-3 · upper clouds', MARGIN + 12, MARGIN + 124, { size: 10, color: PALETTE.hudMuted, font: `600 10px ${FONT}` });
}

/** The ring lane: a dashed approach corridor the ship must thread. */
export function drawRingLane(ctx, state) {
  const cx = 880;
  const cy = 330;
  ctx.save();
  ctx.strokeStyle = 'rgba(127, 227, 208, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(120, 640);
  ctx.quadraticCurveTo(420, 560, 700, 470);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.hudTeal;
  text(ctx, 'APPROACH LANE', 130, 668, { size: 10, color: PALETTE.hudTeal, font: `700 10px ${FONT_MONO}`, shadow: true });
  text(ctx, 'thread the rings · miss the rocks', 130, 684, { size: 10, color: PALETTE.hudMuted, font: `600 10px ${FONT}` });
  // Debris in the lane.
  for (let i = 0; i < 9; i += 1) {
    const t = i / 8;
    const x = 180 + t * 480 + Math.sin(i * 2.7 + state.simTime * 0.3) * 14;
    const y = 620 - t * 150 + Math.cos(i * 1.9) * 12;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(i + state.simTime * 0.2);
    ctx.fillStyle = '#8a7a68';
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
  ctx.restore();
}

/** The ship in orbit view: larger, side-on, engine burning toward the lane. */
export function drawOrbitShip(ctx, state) {
  const ship = state.ship;
  const x = 300 + Math.sin(state.simTime * 0.4) * 8;
  const y = 560 + Math.cos(state.simTime * 0.5) * 6;
  const pulse = 0.6 + 0.4 * Math.sin(state.simTime * 6);
  const glow = ctx.createRadialGradient(x, y, 4, x, y, 60);
  glow.addColorStop(0, `rgba(255, 179, 107, ${0.3 + 0.2 * pulse})`);
  glow.addColorStop(1, 'rgba(255, 179, 107, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.5);
  ctx.scale(1.5, 1.5);
  ctx.fillStyle = PALETTE.shipHull;
  ctx.strokeStyle = '#8a7a5a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(40, 0);
  ctx.lineTo(14, -13);
  ctx.lineTo(-26, -15);
  ctx.lineTo(-34, -7);
  ctx.lineTo(-34, 7);
  ctx.lineTo(-26, 15);
  ctx.lineTo(14, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7fe3d0';
  ctx.beginPath();
  ctx.arc(16, 0, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.shipAccent;
  ctx.fillRect(-24, -2, 40, 4);
  const fl = 20 + pulse * 14;
  const flame = ctx.createLinearGradient(-34, 0, -34 - fl, 0);
  flame.addColorStop(0, 'rgba(255, 220, 140, 0.95)');
  flame.addColorStop(1, 'rgba(255, 94, 122, 0)');
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.moveTo(-34, -7);
  ctx.lineTo(-34 - fl, 0);
  ctx.lineTo(-34, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  text(ctx, 'ISV AURORA — INSERTION BURN', x, y + 52, { size: 11, color: PALETTE.hudGold, align: 'center', font: `700 11px ${FONT_MONO}`, shadow: true });
  text(ctx, `VEL 2.4 KM/S · ALT 412 KM`, x, y + 68, { size: 10, color: PALETTE.hudMuted, align: 'center', font: `600 10px ${FONT_MONO}`, shadow: true });
}

/** Five gauges along the bottom strip, top-3 style: fuel, hull, shield,
 *  velocity, and storm distance. */
export function drawOrbitGauges(ctx, state) {
  const y = FIELD.height - MARGIN - 64;
  panel(ctx, MARGIN, y, FIELD.width - MARGIN * 2, 64, { topBar: PALETTE.hudEdgeBright });
  const gauges = [
    { label: 'FUEL', frac: state.ship.fuel / 100, value: `${Math.round(state.ship.fuel)}%`, fill: state.ship.fuel < 20 ? PALETTE.hudRed : PALETTE.hudGold },
    { label: 'HULL', frac: state.ship.hull / 100, value: `${Math.round(state.ship.hull)}%`, fill: state.ship.hull < 50 ? PALETTE.hudRed : PALETTE.hudGreen },
    { label: 'SHIELD', frac: state.ship.shield / 100, value: `${Math.round(state.ship.shield)}%`, fill: PALETTE.hudTeal },
    { label: 'VELOCITY', frac: 0.62, value: '2.4 KM/S', fill: PALETTE.hudBlue },
    { label: 'STORM DIST', frac: clamp(state.stormIn / 252, 0, 1), value: formatClock(state.stormIn), fill: state.stormIn < 60 ? PALETTE.hudRed : PALETTE.hudOrange },
  ];
  const w = (FIELD.width - MARGIN * 2 - 32) / 5;
  gauges.forEach((g, i) => {
    const x = MARGIN + 16 + i * w;
    text(ctx, g.label, x, y + 18, { size: 10, color: PALETTE.hudMuted, font: `700 10px ${FONT_MONO}` });
    text(ctx, g.value, x + w - 16, y + 18, { size: 12, color: PALETTE.hudText, align: 'right', font: `700 12px ${FONT_MONO}` });
    bar(ctx, x, y + 26, w - 16, 14, g.frac, { fill: g.fill });
    text(ctx, i === 4 ? 'front closing' : i === 0 ? 'burn reserve' : i === 3 ? 'insertion speed' : '', x, y + 54, { size: 9, color: PALETTE.hudDim, font: `600 9px ${FONT}` });
  });
}

/** Right-side column: fuel/hull/damage numbers and the storm countdown. */
export function drawOrbitSide(ctx, state, planet) {
  const x = FIELD.width - MARGIN - 250;
  const y = MARGIN + 80;
  panel(ctx, x, y, 250, 190, {});
  text(ctx, 'SHIP STATUS', x + 14, y + 22, { size: 11, color: PALETTE.hudGold, font: `700 11px ${FONT_MONO}` });
  const rows = [
    ['FUEL', `${Math.round(state.ship.fuel)} / 100`, state.ship.fuel < 20 ? PALETTE.hudRed : PALETTE.hudText],
    ['HULL', `${Math.round(state.ship.hull)} / 100`, state.ship.hull < 50 ? PALETTE.hudRed : PALETTE.hudText],
    ['SHIELD', `${Math.round(state.ship.shield)} / 100`, PALETTE.hudText],
    ['CARGO', `${state.cargoTotal || 0} / ${480}`, PALETTE.hudText],
    ['DAMAGE', `${Math.round(state.stats.damageTaken)} PTS`, PALETTE.hudText],
    ['SCORE', `${Math.round(state.score).toLocaleString('en-US')}`, PALETTE.hudGold],
  ];
  rows.forEach((row, i) => {
    const ry = y + 46 + i * 22;
    text(ctx, row[0], x + 14, ry, { size: 11, color: PALETTE.hudMuted, font: `700 11px ${FONT_MONO}` });
    text(ctx, row[1], x + 236, ry, { size: 12, color: row[2], align: 'right', font: `700 12px ${FONT_MONO}` });
  });
  // Storm countdown block.
  const sy = y + 206;
  panel(ctx, x, sy, 250, 84, { edge: state.stormIn < 60 ? PALETTE.hudRed : PALETTE.hudEdge, topBar: state.stormIn < 60 ? PALETTE.hudRed : PALETTE.hudOrange });
  text(ctx, 'STORM FRONT', x + 14, sy + 20, { size: 10, color: PALETTE.hudOrange, font: `700 10px ${FONT_MONO}` });
  text(ctx, formatClock(state.stormIn), x + 14, sy + 58, { size: 30, color: state.stormIn < 60 ? PALETTE.hudRed : PALETTE.hudText, font: `700 30px ${FONT_MONO}` });
  text(ctx, state.stormPhase === 'critical' ? 'CRITICAL' : state.stormPhase === 'warning' ? 'CLOSING IN' : 'ON SCHEDULE', x + 236, sy + 20, { size: 10, color: PALETTE.hudMuted, align: 'right', font: `700 10px ${FONT_MONO}` });
  text(ctx, planet.name, x + 14, sy + 76, { size: 10, color: PALETTE.hudMuted, font: `600 10px ${FONT}` });
}

/** The decision card, dead centre: BURN vs SLINGSHOT, consequences printed,
 *  auto-commit timer underneath — and nothing overlapping it. */
export function drawDecisionCard(ctx, state, planet) {
  const w = 460;
  const h = 210;
  const x = (FIELD.width - w) / 2;
  const y = 210;
  panel(ctx, x, y, w, h, { edge: PALETTE.hudEdgeBright, edgeWidth: 2, topBar: PALETTE.hudGold });
  text(ctx, 'ORBITAL INSERTION — YOUR CALL', x + 20, y + 28, { size: 12, color: PALETTE.hudGold, font: `700 12px ${FONT_MONO}` });
  text(ctx, `CMDR. VERA: "Burn and be sure — or slingshot and be clever."`, x + 20, y + 50, { size: 12, color: PALETTE.hudText, font: `600 12px ${FONT}` });
  // Option 1: BURN.
  panel(ctx, x + 16, y + 66, w - 32, 56, { fill: 'rgba(255, 154, 61, 0.14)', edge: PALETTE.hudOrange });
  text(ctx, '1', x + 30, y + 102, { size: 22, color: PALETTE.hudOrange, font: `700 22px ${FONT_MONO}` });
  text(ctx, 'BURN  120 Δv', x + 58, y + 92, { size: 16, color: PALETTE.hudText, font: `700 16px ${FONT}` });
  text(ctx, 'Costs 22 fuel · insertion on rails · safe, now', x + 58, y + 110, { size: 11, color: PALETTE.hudMuted, font: `600 11px ${FONT}` });
  // Option 2: SLINGSHOT.
  panel(ctx, x + 16, y + 132, w - 32, 56, { fill: 'rgba(127, 227, 208, 0.10)', edge: PALETTE.hudTeal });
  text(ctx, '2', x + 30, y + 168, { size: 22, color: PALETTE.hudTeal, font: `700 22px ${FONT_MONO}` });
  text(ctx, 'SLINGSHOT', x + 58, y + 158, { size: 16, color: PALETTE.hudText, font: `700 16px ${FONT}` });
  text(ctx, 'Costs 4 fuel · +16 s · +150 score if clean', x + 58, y + 176, { size: 11, color: PALETTE.hudMuted, font: `600 11px ${FONT}` });
  const remain = Math.max(0, 12 - Math.floor(state.simTime % 13));
  text(ctx, `PRESS 1 OR 2 — auto-commit in ${remain} s`, x + w / 2, y + h - 12, { size: 11, color: PALETTE.hudOrange, align: 'center', font: `700 11px ${FONT_MONO}` });
}

/** v2 — the race ticker: one gold pill above the decision card, so the
 *  rival race is visible in the orbit shot too, not just on the map. */
export function drawRaceTicker(ctx, state) {
  const w = 640;
  const x = (FIELD.width - w) / 2;
  const y = 168;
  panel(ctx, x, y, w, 30, { fill: 'rgba(12, 10, 26, 0.88)', edge: PALETTE.hudTeal });
  text(ctx, `SURVEY RACE   ${raceTicker(state)}`, x + w / 2, y + 20, { size: 10, color: PALETTE.hudTeal, align: 'center', font: `700 10px ${FONT_MONO}` });
}

/** v2 — rival standings mini-panel, top-left under the yield callout. */
export function drawOrbitRivals(ctx, state) {
  const x = MARGIN;
  const y = MARGIN + 140;
  const w = 250;
  const h = 128;
  panel(ctx, x, y, w, h, { topBar: PALETTE.hudTeal });
  text(ctx, 'SURVEY RACE', x + 14, y + 22, { size: 11, color: PALETTE.hudTeal, font: `700 11px ${FONT_MONO}` });
  text(ctx, `YOU ${ordinal(state.racePosition || 2)} OF 4`, x + w - 14, y + 22, { size: 10, color: PALETTE.hudGold, align: 'right', font: `700 10px ${FONT_MONO}` });
  const rows = [
    { name: 'YOU · AURORA', score: Math.round(state.raceScore), color: '#ffd27a' },
    ...state.rivals.map((r) => ({ name: r.ship, score: Math.round(r.score), color: r.color })),
  ].sort((a, b) => b.score - a.score);
  rows.forEach((r, i) => {
    const ry = y + 46 + i * 20;
    text(ctx, `${i + 1}. ${r.name}`, x + 14, ry, { size: 11, color: r.color, font: `700 11px ${FONT}` });
    text(ctx, `${r.score.toLocaleString('en-US')}`, x + w - 14, ry, { size: 11, color: r.color, align: 'right', font: `700 11px ${FONT_MONO}` });
  });
}

/** After the decision: what happened, in one line. */
export function drawDecisionResult(ctx, state) {
  const w = 460;
  const x = (FIELD.width - w) / 2;
  const y = 250;
  const burn = state.decisionMade === 'burn';
  panel(ctx, x, y, w, 92, { edge: burn ? PALETTE.hudOrange : PALETTE.hudTeal, topBar: burn ? PALETTE.hudOrange : PALETTE.hudTeal });
  text(ctx, burn ? 'BURN COMPLETE — INSERTION ON RAILS' : 'SLINGSHOT COMPLETE — GRAVITY DID THE WORK', x + 20, y + 30, { size: 13, color: PALETTE.hudText, font: `700 13px ${FONT}` });
  text(ctx, burn ? '120 Δv spent. The lane is yours. Vera nods once.' : 'Fuel saved, sixteen seconds spent. Ilya is already plotting the next one.', x + 20, y + 54, { size: 12, color: PALETTE.hudMuted, font: `600 12px ${FONT}` });
  text(ctx, 'MISSION 10 COMPLETE  ·  +1,500', x + 20, y + 76, { size: 12, color: PALETTE.hudGold, font: `700 12px ${FONT_MONO}` });
}

/** Orbit details: shepherd moons, a fuel depot skiff, and the lane buoys
 *  that mark the safe corridor through the rings. */
export function drawOrbitDetails(ctx, state) {
  // Shepherd moons.
  for (const [mx, my, mr] of [[620, 180, 10], [1130, 480, 8]]) {
    ctx.fillStyle = '#c8d2dc';
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.arc(mx - 3, my + 2, mr * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, 'SHEPHERD MOONS', 620, 148, { size: 9, color: PALETTE.hudMuted, align: 'center', font: `700 9px ${FONT_MONO}` });
  // Fuel skiff near the lane.
  const sx = 430;
  const sy = 520;
  ctx.fillStyle = '#e8b06a';
  ctx.fillRect(sx - 18, sy - 6, 36, 12);
  ctx.fillStyle = '#7fe3d0';
  ctx.fillRect(sx + 8, sy - 4, 8, 8);
  text(ctx, 'FUEL SKIFF', sx, sy - 22, { size: 9, color: PALETTE.hudMuted, align: 'center', font: `700 9px ${FONT_MONO}` });
  // Lane buoys: pulsing teal dots along the approach.
  for (let i = 0; i < 5; i += 1) {
    const t = i / 4;
    const bx = 160 + t * 480;
    const by = 630 - t * 150;
    const pulse = 0.5 + 0.5 * Math.sin(state.simTime * 2 + i);
    ctx.fillStyle = `rgba(127, 227, 208, ${0.4 + 0.5 * pulse})`;
    ctx.beginPath();
    ctx.arc(bx, by, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

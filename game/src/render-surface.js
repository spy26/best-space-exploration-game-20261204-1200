// KEPLER DRIFT — rendering, part 3: the surface view (shot 3).
// A dusk sky over a desert world, the parent planet hanging low, the rover
// MULE-2 drilling a crystal field, the outpost behind it, and a dust wall
// rolling in from the right. Fase 1 fix #3: the discovery log is a 90 px
// strip along the bottom — it never covers the rover, the crystals, or the
// outpost — and the resource bar cannot overflow its panel.

import { FIELD, PALETTE, FONT, FONT_MONO, MARGIN, ROVER } from './config.js';
import { RESOURCE_KEYS } from './config.js';
import { simPulse } from './random.js';
import { panel, text, bar, rr } from './render.js';
import { drawParticles } from './particles.js';

/** The surface view: rover ops on the planet named in state.rover.planet. */
export function drawSurface(ctx, state) {
  drawDuskSky(ctx, state);
  drawParentPlanet(ctx, state);
  drawTerrain(ctx, state);
  drawOutpost(ctx, state);
  drawCrystals(ctx, state);
  drawDustStorm(ctx, state);
  drawSurfaceDetails(ctx, state);
  drawRover(ctx, state);
  if (state.particles) drawParticles(ctx, state.particles);
  drawSurfaceHud(ctx, state);
  drawSalvageCard(ctx, state);
  drawSurfaceLogStrip(ctx, state);
}

/** Dusk sky: violet at the top, ember at the horizon, a low sun. */
export function drawDuskSky(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, PALETTE.skyDuskTop);
  g.addColorStop(0.55, '#7a2a4a');
  g.addColorStop(0.8, PALETTE.skyDuskMid);
  g.addColorStop(1, PALETTE.skyDuskLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, 560);
  // Low sun, half-set.
  const sx = 980;
  const sy = 430;
  const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 180);
  glow.addColorStop(0, 'rgba(255, 220, 150, 0.9)');
  glow.addColorStop(0.4, 'rgba(255, 154, 61, 0.5)');
  glow.addColorStop(1, 'rgba(255, 154, 61, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, 180, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff0c0';
  ctx.beginPath();
  ctx.arc(sx, sy, 42, 0, Math.PI * 2);
  ctx.fill();
  // Early stars in the violet upper sky.
  for (let i = 0; i < 40; i += 1) {
    const x = (i * 173.3) % 1280;
    const y = (i * 61.7) % 180;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(state.simTime * 0.9 + i));
    ctx.save();
    ctx.globalAlpha = tw * 0.8;
    ctx.fillStyle = '#fff6e0';
    ctx.fillRect(x, y, 2, 2);
    ctx.restore();
  }
  // Thin cloud bands.
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#ffb36b';
  for (let i = 0; i < 4; i += 1) {
    const y = 90 + i * 62;
    ctx.fillRect(0, y, FIELD.width, 10 + (i % 2) * 6);
  }
  ctx.restore();
}

/** The parent planet hanging low over the horizon. */
export function drawParentPlanet(ctx, state) {
  const x = 240;
  const y = 210;
  const r = 86;
  const glow = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 1.5);
  glow.addColorStop(0, 'rgba(142, 201, 255, 0.35)');
  glow.addColorStop(1, 'rgba(142, 201, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.5, 0, Math.PI * 2);
  ctx.fill();
  const lit = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  lit.addColorStop(0, '#bcd8e8');
  lit.addColorStop(0.6, '#5a8ab0');
  lit.addColorStop(1, '#1e3a52');
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath();
  ctx.ellipse(x - 20, y - 30, 50, 14, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + 30, y + 26, 40, 10, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  text(ctx, 'KEPLER-442 — PARENT WORLD', x, y + r + 20, { size: 10, color: PALETTE.hudText, align: 'center', font: `700 10px ${FONT_MONO}`, shadow: true });
}

/** Terrain: layered dunes, a flat working plain, and distance mesas. */
export function drawTerrain(ctx, state) {
  // Far mesas.
  ctx.fillStyle = '#4a2a20';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(120, 470);
  ctx.lineTo(220, 470);
  ctx.lineTo(300, 540);
  ctx.lineTo(520, 480);
  ctx.lineTo(640, 480);
  ctx.lineTo(720, 545);
  ctx.lineTo(980, 460);
  ctx.lineTo(1120, 460);
  ctx.lineTo(1200, 530);
  ctx.lineTo(1280, 560);
  ctx.closePath();
  ctx.fill();
  // Ground gradient.
  const g = ctx.createLinearGradient(0, 540, 0, 710);
  g.addColorStop(0, PALETTE.groundTop);
  g.addColorStop(1, PALETTE.ground);
  ctx.fillStyle = g;
  ctx.fillRect(0, 540, FIELD.width, 170);
  // Dune ripples.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i += 1) {
    const y = 570 + i * 22;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 1280; x += 80) {
      ctx.lineTo(x, y + Math.sin(x * 0.008 + i * 1.7) * 5);
    }
    ctx.stroke();
  }
  // Wheel tracks behind the rover.
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.moveTo(60, 668);
  ctx.lineTo(state.rover.x - 40, 668);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Helix-1 surface outpost: habitat dome, comm mast, landing pad. */
export function drawOutpost(ctx, state) {
  const x = 1080;
  const y = 560;
  // Landing pad.
  ctx.fillStyle = '#2a2018';
  ctx.beginPath();
  ctx.ellipse(x, y + 108, 110, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudGold;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y + 108, 110, 14, 0, 0, Math.PI * 2);
  ctx.stroke();
  text(ctx, 'H', x, y + 114, { size: 16, color: PALETTE.hudGold, align: 'center', font: `700 16px ${FONT}` });
  // Habitat dome.
  const dome = ctx.createRadialGradient(x - 30, y + 30, 10, x, y + 60, 90);
  dome.addColorStop(0, '#e8dcc0');
  dome.addColorStop(0.7, '#b09a72');
  dome.addColorStop(1, '#6a5636');
  ctx.fillStyle = dome;
  ctx.beginPath();
  ctx.arc(x, y + 96, 62, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  // Dome windows, warm lit.
  ctx.fillStyle = '#ffd27a';
  for (let i = -2; i <= 2; i += 1) {
    ctx.fillRect(x + i * 20 - 5, y + 62, 10, 14);
  }
  // Comm mast with blinking beacon (sim time).
  ctx.strokeStyle = '#d8d2c0';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 80, y + 96);
  ctx.lineTo(x + 80, y - 10);
  ctx.stroke();
  const blink = simPulse(state.simTime, 1.4, 0) > 0.5;
  ctx.fillStyle = blink ? '#ff6b5e' : '#7a2a20';
  ctx.beginPath();
  ctx.arc(x + 80, y - 14, 6, 0, Math.PI * 2);
  ctx.fill();
  // Dish.
  ctx.strokeStyle = '#d8d2c0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x - 84, y + 40, 18, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 84, y + 40);
  ctx.lineTo(x - 70, y + 96);
  ctx.stroke();
  text(ctx, 'HELIX-1 OUTPOST', x, y - 30, { size: 11, color: PALETTE.hudText, align: 'center', font: `700 11px ${FONT_MONO}`, shadow: true });
  text(ctx, 'repair · refuel · hot coffee', x, y - 16, { size: 9, color: PALETTE.hudMuted, align: 'center', font: `600 9px ${FONT}`, shadow: true });
}

/** Crystal clusters: the rover's mining targets, violet and gold. */
export function drawCrystals(ctx, state) {
  for (const c of state.crystals) {
    if (c.mined) continue;
    const pulse = simPulse(state.simTime, 2.1, c.hue);
    const base = c.kind === 'xenocrystal' ? '#d9a0ff' : c.kind === 'titanium' ? '#c8d2dc' : '#e8b06a';
    // Glow.
    const glow = ctx.createRadialGradient(c.x, c.y - c.size, 2, c.x, c.y - c.size, c.size * 2.2);
    glow.addColorStop(0, base);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.2 * pulse;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(c.x, c.y - c.size, c.size * 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Three shards.
    ctx.fillStyle = base;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    const shards = [
      { dx: -12, h: c.size * 1.5, w: 9 },
      { dx: 0, h: c.size * 2.1, w: 11 },
      { dx: 13, h: c.size * 1.3, w: 8 },
    ];
    for (const s of shards) {
      ctx.beginPath();
      ctx.moveTo(c.x + s.dx - s.w / 2, c.y);
      ctx.lineTo(c.x + s.dx, c.y - s.h);
      ctx.lineTo(c.x + s.dx + s.w / 2, c.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    text(ctx, `${c.amount} ${c.kind.toUpperCase()}`, c.x, c.y - c.size * 2.1 - 8, { size: 9, color: PALETTE.hudText, align: 'center', font: `700 9px ${FONT_MONO}`, shadow: true });
  }
}

/** The dust wall rolling in from the right: a brown-orange wall with a
 *  ragged leading edge. */
export function drawDustStorm(ctx, state) {
  const x = state.dustStorm.x;
  const g = ctx.createLinearGradient(x, 0, x + 320, 0);
  g.addColorStop(0, 'rgba(160, 90, 40, 0.55)');
  g.addColorStop(0.5, 'rgba(160, 90, 40, 0.35)');
  g.addColorStop(1, 'rgba(160, 90, 40, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(x, 120, 320, 590);
  // Ragged edge: big, soft, uneven puffs at varied depths — a wall,
  // not a beaded column.
  ctx.fillStyle = 'rgba(200, 120, 50, 0.28)';
  for (let i = 0; i < 12; i += 1) {
    const y = 140 + i * 46;
    const w = 30 + ((i * 37) % 30);
    const ox = Math.sin(i * 2.3) * 34;
    ctx.beginPath();
    ctx.ellipse(x + w / 2 + ox, y, w, 22 + ((i * 13) % 16), 0, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, 'DUST WALL', x + 60, 160, { size: 11, color: '#ffd27a', align: 'center', font: `700 11px ${FONT_MONO}`, shadow: true });
  text(ctx, 'suit drains inside', x + 60, 176, { size: 9, color: '#f4ead2', align: 'center', font: `600 9px ${FONT}` });
}

/** The rover MULE-2: six wheels, drill arm, cargo bed, headlight beam. */
export function drawRover(ctx, state) {
  const rover = state.rover;
  const x = rover.x;
  const y = 640;
  // Headlight beam.
  const beam = ctx.createLinearGradient(x + 40, y - 10, x + 260, y - 60);
  beam.addColorStop(0, 'rgba(255, 240, 192, 0.35)');
  beam.addColorStop(1, 'rgba(255, 240, 192, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x + 40, y - 16);
  ctx.lineTo(x + 260, y - 70);
  ctx.lineTo(x + 260, y - 10);
  ctx.closePath();
  ctx.fill();
  // Drill arm, lowered while mining.
  const drilling = state.view === 'surface' && rover.landed;
  ctx.save();
  ctx.translate(x + 30, y - 26);
  ctx.rotate(drilling ? 0.5 : 0.15);
  ctx.strokeStyle = '#8a7a5a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(34, 26);
  ctx.stroke();
  ctx.fillStyle = '#c8d2dc';
  ctx.beginPath();
  ctx.moveTo(34, 20);
  ctx.lineTo(44, 34);
  ctx.lineTo(38, 38);
  ctx.lineTo(30, 26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Body.
  ctx.fillStyle = PALETTE.roverHull;
  ctx.strokeStyle = '#6a4a1a';
  ctx.lineWidth = 2;
  rr(ctx, x - 46, y - 34, 92, 26, 6);
  ctx.fill();
  ctx.stroke();
  // Cab.
  ctx.fillStyle = '#e8dcc0';
  rr(ctx, x + 12, y - 52, 30, 22, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7fe3d0';
  ctx.fillRect(x + 16, y - 49, 22, 12);
  // Cargo bed with ore.
  ctx.fillStyle = '#8a6a3a';
  ctx.fillRect(x - 42, y - 40, 44, 8);
  ctx.fillStyle = '#e8b06a';
  ctx.fillRect(x - 40, y - 46, 12, 6);
  ctx.fillStyle = '#d9a0ff';
  ctx.fillRect(x - 26, y - 48, 10, 8);
  // Wheels.
  for (const wx of [-34, 0, 34]) {
    ctx.fillStyle = '#1e1a16';
    ctx.beginPath();
    ctx.arc(x + wx, y - 2, ROVER.wheelRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a4a3a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#8a7a68';
    ctx.beginPath();
    ctx.arc(x + wx, y - 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, 'MULE-2', x, y + 26, { size: 11, color: PALETTE.hudText, align: 'center', font: `700 11px ${FONT_MONO}`, shadow: true });
  if (rover.drill > 0) {
    text(ctx, `DRILLING ${Math.round(rover.drill * 100)}%`, x, y - 64, { size: 11, color: PALETTE.hudOrange, align: 'center', font: `700 11px ${FONT_MONO}`, shadow: true });
  }
}

/** Surface HUD: top bar with O2, suit, rover cargo, and the drill hint. */
export function drawSurfaceHud(ctx, state) {
  const rover = state.rover;
  panel(ctx, MARGIN, MARGIN, FIELD.width - MARGIN * 2, 54, { topBar: PALETTE.hudOrange });
  text(ctx, 'SURFACE OPS — KEPLER-442d', MARGIN + 14, MARGIN + 22, { size: 13, color: PALETTE.hudText, font: `700 13px ${FONT}` });
  text(ctx, 'DUNE BELT · 63°C · DUST STORM INBOUND', MARGIN + 14, MARGIN + 40, { size: 10, color: PALETTE.hudMuted, font: `600 10px ${FONT_MONO}` });
  // O2 and suit bars, sized to fit inside the panel (Fase 1 fix #3).
  const bx = 560;
  text(ctx, 'O2', bx, MARGIN + 20, { size: 10, color: PALETTE.hudMuted, font: `700 10px ${FONT_MONO}` });
  bar(ctx, bx + 24, MARGIN + 10, 108, 14, rover.oxygen / 100, { fill: PALETTE.hudBlue });
  text(ctx, `${Math.round(rover.oxygen)}%`, bx + 138, MARGIN + 20, { size: 10, color: PALETTE.hudText, font: `700 10px ${FONT_MONO}` });
  text(ctx, 'SUIT', bx + 180, MARGIN + 20, { size: 10, color: PALETTE.hudMuted, font: `700 10px ${FONT_MONO}` });
  bar(ctx, bx + 218, MARGIN + 10, 108, 14, rover.suit / 100, { fill: PALETTE.hudGreen });
  text(ctx, `${Math.round(rover.suit)}%`, bx + 332, MARGIN + 20, { size: 10, color: PALETTE.hudText, font: `700 10px ${FONT_MONO}` });
  const used = RESOURCE_KEYS.reduce((s, k) => s + rover.cargo[k], 0);
  text(ctx, `ROVER CARGO ${used}/160`, bx + 380, MARGIN + 40, { size: 11, color: PALETTE.hudText, font: `700 11px ${FONT_MONO}` });
  text(ctx, 'A/D drive · hold X to drill', FIELD.width - MARGIN - 14, MARGIN + 40, { size: 10, color: PALETTE.hudGold, align: 'right', font: `600 10px ${FONT}` });
}

/** The discovery log as a 90 px bottom strip: full width, four entries in
 *  columns, never covering the rover or the crystals. */
export function drawSurfaceLogStrip(ctx, state) {
  const y = FIELD.height - 90;
  ctx.fillStyle = 'rgba(12, 10, 26, 0.92)';
  ctx.fillRect(0, y, FIELD.width, 90);
  ctx.fillStyle = PALETTE.hudEdgeBright;
  ctx.fillRect(0, y, FIELD.width, 2);
  text(ctx, 'DISCOVERY LOG', MARGIN + 2, y + 20, { size: 11, color: PALETTE.hudGold, font: `700 11px ${FONT_MONO}` });
  const entries = state.log.slice(0, 4);
  entries.forEach((entry, i) => {
    const x = MARGIN + 2 + i * 310;
    const kindColor = { SURVEY: '#8ec9ff', MINING: '#e8b06a', ANOMALY: '#d9a0ff', TRADE: '#7fe3a0', RESCUE: '#ffd27a', SYSTEM: '#a89a7c', DECISION: '#ff9a3d', SIGNAL: '#ff5e7a' }[entry.kind] || '#a89a7c';
    text(ctx, `[${entry.time}]`, x, y + 42, { size: 10, color: PALETTE.hudMuted, font: `700 10px ${FONT_MONO}` });
    text(ctx, entry.kind, x + 62, y + 42, { size: 10, color: kindColor, font: `700 10px ${FONT_MONO}` });
    const words = entry.text.length > 44 ? entry.text.slice(0, 44) + '…' : entry.text;
    text(ctx, words, x, y + 62, { size: 11, color: PALETTE.hudText, font: `600 11px ${FONT}` });
  });
  text(ctx, 'M view · P pause', FIELD.width - MARGIN - 2, y + 20, { size: 10, color: PALETTE.hudMuted, align: 'right', font: `600 10px ${FONT_MONO}` });
}

/** v2 — the derelict salvage card, top-right of the surface view: the
 *  lander wreck's scan state, its reward, its risk, and the key to take
 *  it. The surface shot shows the second system, not just the rover. */
export function drawSalvageCard(ctx, state) {
  const d = state.derelicts ? state.derelicts.find((x) => x.id === 'der3') : null;
  if (!d) return;
  const x = FIELD.width - MARGIN - 324;
  const y = MARGIN + 68;
  const w = 324;
  const h = 118;
  panel(ctx, x, y, w, h, { edge: PALETTE.hudEdgeBright, edgeWidth: 2, topBar: PALETTE.hudGold });
  text(ctx, 'DERELICT — LANDER WRECK 2079', x + 14, y + 24, { size: 11, color: PALETTE.hudGold, font: `700 11px ${FONT_MONO}` });
  text(ctx, d.salvaged ? 'SALVAGED ✓ — BLACK BOX RECOVERED' : d.scanned ? 'SCANNED — SALVAGE READY' : 'UNSCANNED — DRIVE CLOSE & SCAN [E]', x + 14, y + 46, {
    size: 11, color: d.salvaged ? PALETTE.hudGreen : d.scanned ? PALETTE.hudTeal : PALETTE.hudText, font: `700 11px ${FONT}`,
  });
  text(ctx, `+${d.value} PTS · +${d.reward.credits} CR · +${d.reward.xenocrystal} XENOCRYSTAL`, x + 14, y + 68, { size: 11, color: PALETTE.hudGold, font: `700 11px ${FONT_MONO}` });
  text(ctx, d.risk, x + 14, y + 88, { size: 10, color: PALETTE.hudOrange, font: `600 10px ${FONT}` });
  text(ctx, d.salvaged ? 'LOGGED — MISSION 13 PROGRESS' : 'PRESS V TO SALVAGE WHEN CLOSE', x + 14, y + 106, { size: 10, color: PALETTE.hudMuted, font: `700 10px ${FONT_MONO}` });
}

/** Surface details: scattered rocks, old bones of a lander, and the
 *  survey flags marking drilled ground. The plain is not empty. */
export function drawSurfaceDetails(ctx, state) {
  // Scattered rocks, placed by seed.
  for (let i = 0; i < 16; i += 1) {
    const x = 70 + ((i * 173) % 1140);
    const y = 560 + ((i * 47) % 110);
    const size = 4 + (i % 5) * 2;
    ctx.fillStyle = i % 3 === 0 ? '#5a3a26' : '#3a2418';
    ctx.beginPath();
    ctx.ellipse(x, y, size, size * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // The bones of an old lander, half-buried at the left — v2: a real
  // salvage site, bigger, with a blinking beacon and a hazard ring.
  const wreck = state.derelicts ? state.derelicts.find((x) => x.id === 'der3') : null;
  const wreckBlink = simPulse(state.simTime, 1.4, 0.2) > 0.5;
  ctx.save();
  ctx.strokeStyle = wreck && wreck.salvaged ? PALETTE.hudTeal : '#ffb36b';
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.arc(150, 660, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  ctx.save();
  ctx.translate(150, 660);
  ctx.rotate(0.12);
  ctx.fillStyle = '#8a7a68';
  ctx.fillRect(-40, -8, 80, 16);
  ctx.fillStyle = '#5a4a3a';
  ctx.fillRect(-52, -4, 18, 8);
  ctx.strokeStyle = '#d8d2c0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, -8);
  ctx.lineTo(44, -34);
  ctx.stroke();
  ctx.fillStyle = wreckBlink ? '#ff6b5e' : '#7a2a20';
  ctx.beginPath();
  ctx.arc(44, -38, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  text(ctx, wreck && wreck.salvaged ? 'LANDER WRECK — 2079 ✓ SALVAGED' : 'LANDER WRECK — 2079 · DERELICT', 150, 700, { size: 9, color: PALETTE.hudGold, align: 'center', font: `700 9px ${FONT_MONO}` });
  // Rival rover: RSV Kestrel's machine, high on the far mesa — above
  // every crystal label and clear of MULE-2's path and the outpost pad.
  ctx.save();
  ctx.translate(1180, 530);
  ctx.fillStyle = '#7fe3d0';
  ctx.fillRect(-30, -14, 60, 12);
  ctx.fillStyle = '#1e1a16';
  ctx.beginPath();
  ctx.arc(-18, 0, 8, 0, Math.PI * 2);
  ctx.arc(0, 0, 8, 0, Math.PI * 2);
  ctx.arc(18, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7fe3d0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(24, -14);
  ctx.lineTo(24, -34);
  ctx.stroke();
  ctx.fillStyle = '#7fe3d0';
  ctx.beginPath();
  ctx.moveTo(24, -34);
  ctx.lineTo(40, -30);
  ctx.lineTo(24, -26);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  text(ctx, 'RSV KESTREL ROVER', 1180, 556, { size: 9, color: '#7fe3d0', align: 'center', font: `700 9px ${FONT_MONO}` });
  // Survey flags where crystals were drilled.
  for (const c of state.crystals) {
    if (!c.mined) continue;
    ctx.strokeStyle = PALETTE.hudTeal;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(c.x, c.y - 26);
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudTeal;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - 26);
    ctx.lineTo(c.x + 12, c.y - 22);
    ctx.lineTo(c.x, c.y - 18);
    ctx.closePath();
    ctx.fill();
  }
  // Footprints: the rover's path, faint.
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.moveTo(60, 690);
  ctx.lineTo(state.rover.x - 50, 690);
  ctx.stroke();
  ctx.setLineDash([]);
}

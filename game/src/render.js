// KEPLER DRIFT — rendering, part 1: shared canvas helpers and the star map.
// Every view is drawn on one 1280x800 canvas in logical pixels. Panels keep
// a 16 px margin from every edge (Fase 1 defect #1: clipped callouts). The
// palette is warm painterly dusk: ember nebulae, sunset planet rims, gold
// HUD text on dark bronze panels. All pulses run on simulation time.

import { FIELD, PALETTE, FONT, FONT_MONO } from './config.js';
import { SECTORS } from './data.js';
import { clamp, simPulse } from './random.js';
import { drawParticles } from './particles.js';

/** Set up the canvas for a frame: scale the logical field to the window. */
export function setupCanvas(canvas, ctx) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  const ox = (canvas.width - FIELD.width * scale) / 2;
  const oy = (canvas.height - FIELD.height * scale) / 2;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
}

export function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, opts) {
  const o = opts || {};
  ctx.save();
  ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
  rr(ctx, x, y, w, h, 8);
  ctx.fillStyle = o.fill || PALETTE.hudPanel;
  ctx.fill();
  ctx.lineWidth = o.edgeWidth || 1;
  ctx.strokeStyle = o.edge || PALETTE.hudEdge;
  ctx.stroke();
  if (o.topBar) {
    ctx.fillStyle = o.topBar;
    ctx.fillRect(x + 1, y + 1, w - 2, 3);
  }
  ctx.restore();
}

export function text(ctx, str, x, y, opts) {
  const o = opts || {};
  ctx.save();
  ctx.font = o.font || `600 ${o.size || 13}px ${FONT}`;
  ctx.fillStyle = o.color || PALETTE.hudText;
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.baseline || 'alphabetic';
  if (o.shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.8)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1;
  }
  ctx.fillText(str, x, y);
  ctx.restore();
}

/** v2 — one label registry per frame: every floating map label claims
 *  a box before it is drawn, and a claim that would overlap an earlier
 *  label is shifted until it is clear. That is what ends the label
 *  pile-ups in the top planet cluster and over the depot. */
const labelBoxes = [];
export function resetLabels() { labelBoxes.length = 0; }
function boxesOverlap(a, b) {
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
}
/** Claim a centred label box at (cx, topY); returns a clear topY. */
export function claimLabel(ctx, str, cx, topY, opts) {
  const o = opts || {};
  ctx.save();
  ctx.font = o.font || `700 ${o.size || 11}px ${'"Trebuchet MS", "Segoe UI", system-ui, sans-serif'}`;
  const w = ctx.measureText(str).width + 10;
  ctx.restore();
  const h = o.height || (o.size || 11) + 9;
  // Panel-aware clamp: labels whose anchor sits near the side HUD panels
  // (x 16-268 left, x 1012-1264 right, y 84-560) must stay clear of them —
  // the panels are drawn after the scene and would swallow the text.
  // Anchors at the far rim (sectors, far moons) are left alone: they sit
  // behind panels already, as in v1, and shifting them would float them.
  if (cx >= 200 && cx <= 1150) {
    cx = clamp(cx, 276 + w / 2, 1004 - w / 2);
    topY = Math.max(topY, 80);
  }
  const offsets = [0, 15, -15, 30, -30, 45, -45, 60, -60, 78];
  for (const off of offsets) {
    const y = topY + off;
    const box = { x0: cx - w / 2, y0: y, x1: cx + w / 2, y1: y + h };
    if (box.x0 < 8 || box.x1 > 1272 || box.y0 < 8 || box.y1 > 792) continue;
    if (!labelBoxes.some((b) => boxesOverlap(box, b))) {
      labelBoxes.push(box);
      return y;
    }
  }
  const y = topY + 78;
  labelBoxes.push({ x0: cx - w / 2, y0: y, x1: cx + w / 2, y1: y + h });
  return y;
}
/** Draw a centred label through the registry (single line). */
export function placeLabel(ctx, str, cx, topY, opts) {
  const o = opts || {};
  const y = claimLabel(ctx, str, cx, topY, o);
  text(ctx, str, cx, y + (o.size || 11), { ...o, align: 'center' });
  return y;
}

export function mono(ctx, str, x, y, opts) {
  const o = opts || {};
  text(ctx, str, x, y, { ...o, font: `${o.weight || 600} ${o.size || 12}px ${FONT_MONO}` });
}

/** A horizontal bar with a label, a fill, and a value — fuel, hull, shield. */
export function bar(ctx, x, y, w, h, frac, opts) {
  const o = opts || {};
  const f = clamp(frac, 0, 1);
  ctx.save();
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = o.back || 'rgba(0,0,0,0.55)';
  ctx.fill();
  if (f > 0) {
    rr(ctx, x, y, Math.max(h, w * f), h, h / 2);
    ctx.fillStyle = o.fill || PALETTE.hudGreen;
    ctx.fill();
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = o.edge || 'rgba(255,255,255,0.25)';
  rr(ctx, x, y, w, h, h / 2);
  ctx.stroke();
  if (o.label) {
    text(ctx, o.label, x + 6, y + h / 2 + 4, { size: 10, color: o.labelColor || '#0d0a1c', font: `700 10px ${FONT}` });
  }
  if (o.value) {
    text(ctx, o.value, x + w - 6, y + h / 2 + 4, { size: 10, color: o.valueColor || PALETTE.hudText, align: 'right', font: `700 10px ${FONT_MONO}` });
  }
  ctx.restore();
}

/** The warm nebula backdrop: three radial glows (ember, rose, violet) over
 *  an indigo gradient, plus a soft teal wisp. Deterministic, no per-frame
 *  allocation beyond gradients. */
export function drawNebula(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  g.addColorStop(0, PALETTE.spaceTop);
  g.addColorStop(0.55, PALETTE.spaceMid);
  g.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);

  const variant = state.paletteVariant === 'violet'
    ? { ember: 0.14, rose: 0.18, violet: 0.22, teal: 0.10 }
    : state.paletteVariant === 'gold'
      ? { ember: 0.28, rose: 0.12, violet: 0.10, teal: 0.08 }
      : { ember: 0.22, rose: 0.16, violet: 0.15, teal: 0.08 };
  const clouds = [
    { x: 210, y: 150, r: 330, color: PALETTE.nebulaEmber, a: variant.ember },
    { x: 1050, y: 120, r: 300, color: PALETTE.nebulaViolet, a: variant.violet },
    { x: 980, y: 640, r: 360, color: PALETTE.nebulaRose, a: variant.rose },
    { x: 180, y: 640, r: 280, color: PALETTE.nebulaTeal, a: variant.teal },
    { x: 640, y: 400, r: 420, color: PALETTE.nebulaEmber, a: 0.08 },
    { x: 640, y: 110, r: 300, color: '#ffcf7a', a: 0.10 },
  ];
  for (const c of clouds) {
    const rg = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r);
    rg.addColorStop(0, c.color);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = c.a;
    ctx.fillStyle = rg;
    ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
    ctx.restore();
  }
}

/** The deterministic starfield: twinkle from sim time, never wall clock. */
export function drawStars(ctx, state) {
  for (const s of state.stars) {
    const tw = 0.55 + 0.45 * Math.sin(state.simTime * 1.7 + s.index * 2.399963);
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.65 * tw;
    ctx.fillStyle = s.tint === 'gold' ? PALETTE.starGold : s.tint === 'blue' ? PALETTE.starBlue : PALETTE.starWhite;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** The star at map centre: a warm K-dwarf with corona and flare arcs. */
export function drawStar(ctx, state) {
  const cx = 640;
  const cy = 400;
  const pulse = 0.5 + 0.5 * Math.sin(state.simTime * 0.8);
  const corona = ctx.createRadialGradient(cx, cy, 10, cx, cy, 120 + pulse * 14);
  corona.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
  corona.addColorStop(0.25, 'rgba(255, 154, 61, 0.55)');
  corona.addColorStop(0.6, 'rgba(255, 94, 122, 0.14)');
  corona.addColorStop(1, 'rgba(255, 94, 122, 0)');
  ctx.fillStyle = corona;
  ctx.beginPath();
  ctx.arc(cx, cy, 134, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(cx - 6, cy - 6, 2, cx, cy, 34);
  core.addColorStop(0, '#fff6d8');
  core.addColorStop(0.5, '#ffd27a');
  core.addColorStop(1, '#ff9a3d');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, 34, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'KEPLER-442', cx, cy + 56, { size: 11, color: PALETTE.hudGold, align: 'center', font: `700 11px ${FONT_MONO}` });
  text(ctx, 'K-DWARF · 1,206 LY', cx, cy + 71, { size: 9, color: PALETTE.hudMuted, align: 'center', font: `600 9px ${FONT_MONO}` });
}

/** Orbit rings: faint ellipses with a brighter arc where the planet sits. */
export function drawOrbits(ctx, state) {
  for (const p of state.planets) {
    ctx.save();
    ctx.strokeStyle = p.scanned ? 'rgba(127, 227, 208, 0.35)' : 'rgba(244, 234, 210, 0.16)';
    ctx.lineWidth = p.scanned ? 1.5 : 1;
    ctx.beginPath();
    ctx.ellipse(640, 400, p.orbit, p.orbit * 0.78, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // The asteroid belt: a band of 90 rocks between orbits 300 and 390.
  for (const rock of state.belt) {
    if (rock.mined) continue;
    const a = rock.angle + state.simTime * 0.01;
    const x = 640 + Math.cos(a) * rock.radius;
    const y = 400 + Math.sin(a) * rock.radius * 0.78;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rock.spin);
    ctx.fillStyle = rock.rich ? '#e8b06a' : '#8a7a68';
    ctx.globalAlpha = rock.rich ? 0.95 : 0.7;
    ctx.fillRect(-rock.size / 2, -rock.size / 2, rock.size, rock.size * 0.7);
    ctx.restore();
  }
  placeLabel(ctx, 'ASTEROID BELT — 90 ROCKS', 640, 400 - 300 * 0.78 - 18, { size: 9, color: PALETTE.hudMuted, font: `600 9px ${FONT_MONO}` });
}

/** A planet: shaded disc with sunset rim, terminator, and label. Big, warm,
 *  painterly — the Fase 1 fix for the flat black-blue palette. */
export function drawPlanet(ctx, planet, state) {
  const { x, y, radius: r } = planet;
  // Atmosphere halo.
  const halo = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 1.7);
  halo.addColorStop(0, planet.rim);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Body: radial shading, lit from the star (upper-left toward centre).
  const lit = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r * 1.15);
  lit.addColorStop(0, lighten(planet.color, 70));
  lit.addColorStop(0.45, planet.color);
  lit.addColorStop(0.8, darken(planet.color, 45));
  lit.addColorStop(1, darken(planet.color, 70));
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // Surface bands for gas/ice worlds; craters for rocky ones.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  if (planet.kind === 'gas') {
    for (let i = -2; i <= 2; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)';
      ctx.fillRect(x - r, y + i * r * 0.32 - 4, r * 2, 8);
    }
    // Rings.
    ctx.strokeStyle = 'rgba(255, 233, 176, 0.75)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 233, 176, 0.35)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 2.0, r * 0.5, -0.25, 0, Math.PI * 2);
    ctx.stroke();
  } else if (planet.kind === 'ocean') {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.ellipse(x - r * 0.25, y - r * 0.3, r * 0.5, r * 0.18, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + r * 0.3, y + r * 0.25, r * 0.4, r * 0.14, 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (planet.kind === 'signal') {
    // The signal world: violet veins that pulse on sim time.
    const pulse = simPulse(state.simTime, 2.35, 0);
    ctx.strokeStyle = `rgba(217, 160, 255, ${0.35 + 0.5 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.7, y + r * 0.2);
    ctx.lineTo(x - r * 0.1, y - r * 0.3);
    ctx.lineTo(x + r * 0.4, y + r * 0.35);
    ctx.lineTo(x + r * 0.75, y - r * 0.1);
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.arc(x - r * 0.3, y + r * 0.2, r * 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + r * 0.35, y - r * 0.25, r * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + r * 0.1, y + r * 0.45, r * 0.09, 0, Math.PI * 2); ctx.fill();
  }
  // Warm terminator wash: amber on the star side, deep shade opposite,
  // so the disc reads as a lit world instead of a flat circle.
  const wash = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
  wash.addColorStop(0, 'rgba(255, 190, 110, 0.22)');
  wash.addColorStop(0.45, 'rgba(255, 190, 110, 0)');
  wash.addColorStop(1, 'rgba(0, 0, 0, 0.30)');
  ctx.fillStyle = wash;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  // Sunset rim on the star side, with a soft outer glow.
  ctx.strokeStyle = planet.rim;
  ctx.lineWidth = 6;
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.arc(x, y, r + 1, Math.PI * 0.6, Math.PI * 1.5);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(x, y, r - 1, Math.PI * 0.6, Math.PI * 1.5);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();
  // Scanned tick.
  if (planet.scanned) {
    ctx.save();
    ctx.fillStyle = PALETTE.hudTeal;
    ctx.beginPath();
    ctx.arc(x + r * 0.72, y - r * 0.72, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '✓', x + r * 0.72, y - r * 0.72 + 4, { size: 10, color: '#0d0a1c', align: 'center', font: `700 10px ${FONT}` });
    ctx.restore();
  }
  // Label through the registry: the top cluster (442e, HELIX-1, the
  // anomaly, the depot) can no longer stack text on text.
  const labelTop = claimLabel(ctx, planet.name, x, y - r - 22, { size: 11, height: 32, font: `700 11px ${FONT_MONO}` });
  text(ctx, planet.name, x, labelTop + 11, { size: 11, color: planet.scanned ? PALETTE.hudTeal : PALETTE.hudText, align: 'center', font: `700 11px ${FONT_MONO}`, shadow: true });
  text(ctx, planet.kind.toUpperCase(), x, labelTop + 22, { size: 8, color: PALETTE.hudMuted, align: 'center', font: `600 8px ${FONT_MONO}`, shadow: true });
}

export function lighten(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + amount);
  const g = Math.min(255, ((n >> 8) & 255) + amount);
  const b = Math.min(255, (n & 255) + amount);
  return `rgb(${r},${g},${b})`;
}

export function darken(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) - amount);
  const g = Math.max(0, ((n >> 8) & 255) - amount);
  const b = Math.max(0, (n & 255) - amount);
  return `rgb(${r},${g},${b})`;
}

/** The ship: a 128 px hull, impossible to miss (v2: twice the v1 hero).
 *  A survey frigate — long hull, swept wings, bridge dome, engine glow and
 *  a long fading trail. Rotates to its velocity heading. */
export function drawShip(ctx, state) {
  const ship = state.ship;
  // Trail: fading gold line behind the ship.
  if (ship.trail.length > 1) {
    for (let i = 1; i < ship.trail.length; i += 1) {
      const a = 1 - i / ship.trail.length;
      ctx.save();
      ctx.globalAlpha = a * 0.5;
      ctx.strokeStyle = PALETTE.trail;
      ctx.lineWidth = 1 + a * 6;
      ctx.beginPath();
      ctx.moveTo(ship.trail[i - 1].x, ship.trail[i - 1].y);
      ctx.lineTo(ship.trail[i].x, ship.trail[i].y);
      ctx.stroke();
      ctx.restore();
    }
  }
  const pulse = 0.6 + 0.4 * Math.sin(state.simTime * 6);
  // Engine glow.
  const glow = ctx.createRadialGradient(ship.x, ship.y, 8, ship.x, ship.y, 92);
  glow.addColorStop(0, `rgba(255, 179, 107, ${0.35 + 0.2 * pulse})`);
  glow.addColorStop(1, 'rgba(255, 179, 107, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, 92, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  // Hull.
  ctx.fillStyle = PALETTE.shipHull;
  ctx.strokeStyle = '#8a7a5a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(68, 0);
  ctx.lineTo(24, -22);
  ctx.lineTo(-44, -26);
  ctx.lineTo(-60, -12);
  ctx.lineTo(-60, 12);
  ctx.lineTo(-44, 26);
  ctx.lineTo(24, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Wings.
  ctx.fillStyle = '#c9b896';
  ctx.beginPath();
  ctx.moveTo(-12, -22);
  ctx.lineTo(-52, -52);
  ctx.lineTo(-60, -44);
  ctx.lineTo(-32, -18);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-12, 22);
  ctx.lineTo(-52, 52);
  ctx.lineTo(-60, 44);
  ctx.lineTo(-32, 18);
  ctx.closePath();
  ctx.fill();
  // Bridge dome.
  ctx.fillStyle = '#7fe3d0';
  ctx.beginPath();
  ctx.arc(28, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2a4a44';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Accent stripe.
  ctx.fillStyle = PALETTE.shipAccent;
  ctx.fillRect(-40, -4, 68, 8);
  // Engine flame when thrusting.
  if (ship.thrusting) {
    const fl = 34 + pulse * 26;
    const flame = ctx.createLinearGradient(-60, 0, -60 - fl, 0);
    flame.addColorStop(0, 'rgba(255, 220, 140, 0.95)');
    flame.addColorStop(0.5, 'rgba(255, 154, 61, 0.8)');
    flame.addColorStop(1, 'rgba(255, 94, 122, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-60, -12);
    ctx.lineTo(-60 - fl, 0);
    ctx.lineTo(-60, 12);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Route line: from the ship to the current mission target.
  drawRoute(ctx, state);
  // Scan ring while scanning.
  if (state.scan.active) {
    const frac = state.scan.progress / state.scan.needed;
    ctx.save();
    ctx.strokeStyle = PALETTE.hudTeal;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 70 + frac * 140, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(ship.x, ship.y, 70 + frac * 140, 0, Math.PI * 2 * frac);
    ctx.stroke();
    ctx.restore();
    text(ctx, `SCANNING ${Math.round(frac * 100)}%`, ship.x, ship.y - 104, { size: 11, color: PALETTE.hudTeal, align: 'center', font: `700 11px ${FONT_MONO}`, shadow: true });
  }
  // Mining beam.
  if (state.mining.active) {
    ctx.save();
    ctx.strokeStyle = PALETTE.hudOrange;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    const t = state.mining.target;
    if (t) ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.restore();
  }
  // Ship label, through the registry so it never sits on a planet label.
  placeLabel(ctx, 'ISV AURORA', ship.x, ship.y + 76, { size: 11, color: PALETTE.hudGold, font: `700 11px ${FONT_MONO}`, shadow: true });
}

/** The dashed route from the ship to the active objective, with a distance
 *  readout. Routes make the map readable at a glance. */
export function drawRoute(ctx, state) {
  const target = routeTarget(state);
  if (!target) return;
  const ship = state.ship;
  const dist = Math.hypot(target.x - ship.x, target.y - ship.y);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 210, 122, 0.7)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  // Target marker: pulsing diamond.
  const pulse = simPulse(state.simTime, 1.6, 0);
  ctx.strokeStyle = PALETTE.hudGold;
  ctx.lineWidth = 2;
  const s = 10 + pulse * 4;
  ctx.beginPath();
  ctx.moveTo(target.x, target.y - s);
  ctx.lineTo(target.x + s, target.y);
  ctx.lineTo(target.x, target.y + s);
  ctx.lineTo(target.x - s, target.y);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
  const mx = (ship.x + target.x) / 2;
  const my = (ship.y + target.y) / 2 - 12;
  placeLabel(ctx, `${target.label} · ${Math.round(dist)} KM`, mx, my, { size: 10, color: PALETTE.hudGold, font: `700 10px ${FONT_MONO}`, shadow: true });
}

/** Where the route points: the current mission's target, else the nearest
 *  unscanned planet, else the signal world. */
export function routeTarget(state) {
  const idx = state.missionIndex;
  const targets = [
    () => state.planets.find((p) => p.id === 'kepler442b'),
    () => nearestPlanet(state),
    () => state.planets.find((p) => p.id === 'kepler442c'),
    () => state.planets.find((p) => p.id === 'kepler442d'),
    () => state.anomalies.find((a) => a.id === 'an1'),
    () => ({ x: state.lifepod.x, y: state.lifepod.y, label: 'LIFEPOD' }),
    () => state.planets.find((p) => p.id === 'kepler442f'),
    () => state.anomalies.find((a) => a.id === 'an2'),
    () => state.planets.find((p) => p.id === 'kepler442e'),
    () => state.planets.find((p) => p.id === 'hd40307g'),
    () => state.anomalies.find((a) => a.id === 'an3'),
    () => state.planets.find((p) => p.id === 'hd40307g'),
  ];
  const pickFn = targets[Math.min(idx, targets.length - 1)];
  const t = pickFn ? pickFn() : null;
  if (!t) return null;
  if (t.x != null && t.label) return t;
  if (t.x != null) return { x: t.x, y: t.y, label: t.name || t.short || 'TARGET' };
  return null;
}

export function nearestPlanet(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.planets) {
    if (p.scanned) continue;
    const d = Math.hypot(state.ship.x - p.x, state.ship.y - p.y);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best || state.planets[0];
}

/** Anomalies: pulsing beacons on sim time, with labels that never clip. */
export function drawAnomalies(ctx, state) {
  for (const a of state.anomalies) {
    const pulse = simPulse(state.simTime, 2.35, a.phase);
    const r = 14 + pulse * 10;
    const grad = ctx.createRadialGradient(a.x, a.y, 2, a.x, a.y, r * 2.4);
    grad.addColorStop(0, `rgba(217, 160, 255, ${0.5 + 0.3 * pulse})`);
    grad.addColorStop(1, 'rgba(217, 160, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(a.x, a.y, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.strokeStyle = a.scanned ? PALETTE.hudTeal : '#d9a0ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(a.x, a.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = a.scanned ? PALETTE.hudTeal : '#d9a0ff';
    ctx.beginPath();
    ctx.arc(a.x, a.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    const label = a.scanned ? `${a.name} ✓` : a.name;
    // Dark pill behind the name: A-02 'MIRROR' sits on the bright limb of
    // 442e, and bare violet text on an ice-blue disc is unreadable. The
    // pill's position is claimed through the registry, so it can no longer
    // land on the depot label or a planet label.
    const pillTop = claimLabel(ctx, label, a.x, a.y - r - 24, { size: 10, font: `700 10px ${FONT_MONO}` });
    ctx.save();
    ctx.font = `700 10px ${FONT_MONO}`;
    const lw = ctx.measureText(label).width;
    rr(ctx, a.x - lw / 2 - 7, pillTop, lw + 14, 17, 8);
    ctx.fillStyle = 'rgba(10, 6, 24, 0.78)';
    ctx.fill();
    ctx.restore();
    text(ctx, label, a.x, pillTop + 12, { size: 10, color: a.scanned ? PALETTE.hudTeal : '#d9a0ff', align: 'center', font: `700 10px ${FONT_MONO}`, shadow: true });
    // Kind line below the beacon — unless a planet disc covers that spot
    // (A-03 sits on 442f's limb), in which case it goes above the pill.
    let kindY = a.y + r + 6;
    for (const pl of state.planets) {
      if (Math.hypot(a.x - pl.x, kindY + 4 - pl.y) < pl.radius + 8) { kindY = a.y - r - 40; break; }
    }
    placeLabel(ctx, a.kind.toUpperCase(), a.x, kindY, { size: 8, color: PALETTE.hudMuted, font: `600 8px ${FONT_MONO}`, shadow: true });
  }
}

/** Moons and depots: small bodies with their own labels and dock rings. */
export function drawMoons(ctx, state) {
  for (const m of state.moons) {
    ctx.save();
    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(244, 234, 210, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    if (m.kind === 'depot' || m.kind === 'outpost') {
      ctx.strokeStyle = PALETTE.hudGreen;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
    // Collision fix: a moon that sits just above its parent (HELIX-1 over
    // 442e, ROSS-128b over HD-40307g) had its label land 10-15 px from the
    // planet's own label. Push it 30 px higher when the two rows collide.
    let labelY = m.y - m.radius - 6;
    const parent = state.planets.find((p) => p.id === m.parent);
    // A moon hanging left of its parent (Luna-9 off 442c) gets its label
    // BELOW it: above, it collides with the parent's own label and the
    // registry shoves it 80 px away from the moon it names.
    const below = parent && m.x < parent.x - 20;
    if (!below && parent && Math.abs(m.x - parent.x) < 110 && Math.abs(labelY - (parent.y - parent.radius - 8)) < 24) {
      labelY -= 30;
    }
    if (below) {
      placeLabel(ctx, m.name, m.x, m.y + m.radius + 2, { size: 9, color: m.kind === 'depot' ? PALETTE.hudGreen : PALETTE.hudText, font: `700 9px ${FONT_MONO}`, shadow: true });
    } else {
      placeLabel(ctx, m.name, m.x, labelY - 9, { size: 9, color: m.kind === 'depot' ? PALETTE.hudGreen : PALETTE.hudText, font: `700 9px ${FONT_MONO}`, shadow: true });
    }
  }
  // Drift Market: a free-floating station in the ring shadow. It sits
  // in the open at (990, 175) — the old spot (1090, 190) hid behind the
  // resource panel and ghosted through it.
  const dx = 960;
  const dy = 175;
  ctx.save();
  ctx.fillStyle = '#e8b06a';
  ctx.fillRect(dx - 14, dy - 6, 28, 12);
  ctx.fillStyle = '#8a5cff';
  ctx.fillRect(dx - 6, dy - 12, 12, 6);
  ctx.strokeStyle = PALETTE.hudGold;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(dx, dy, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  placeLabel(ctx, 'DRIFT MARKET', dx, dy - 38, { size: 9, color: PALETTE.hudGold, font: `700 9px ${FONT_MONO}`, shadow: true });
  // Lifepod beacon.
  if (!state.lifepod.rescued) {
    const pulse = simPulse(state.simTime, 1.2, 0.3);
    ctx.save();
    ctx.fillStyle = `rgba(255, 210, 122, ${0.5 + 0.5 * pulse})`;
    ctx.beginPath();
    ctx.arc(state.lifepod.x, state.lifepod.y, 5 + pulse * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.hudGold;
    ctx.beginPath();
    ctx.arc(state.lifepod.x, state.lifepod.y, 12 + pulse * 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    placeLabel(ctx, 'LIFEPOD SOS', state.lifepod.x, state.lifepod.y - 32, { size: 9, color: PALETTE.hudGold, font: `700 9px ${FONT_MONO}`, shadow: true });
  }
}

/** Sector labels around the rim: the map reads as seven named places. */
export function drawSectorLabels(ctx, state) {
  for (let i = 0; i < SECTORS.length; i += 1) {
    const a = (i / 7) * Math.PI * 2 + Math.PI / 7;
    const x = 640 + Math.cos(a) * 600;
    const y = 400 + Math.sin(a) * 0.78 * 600;
    const visited = state.sectorsSurveyed.includes(SECTORS[i].id);
    placeLabel(ctx, `SECTOR ${i + 1}${visited ? ' ✓' : ''}`, clamp(x, 70, 1210), clamp(y, 24, 776), {
      size: 9, color: visited ? PALETTE.hudTeal : 'rgba(244, 234, 210, 0.45)',
      font: `700 9px ${FONT_MONO}`,
    });
  }
}

/** The full star-map scene: nebula, stars, orbits, planets, anomalies,
 *  ship, moons, sectors. This is shot 1. */
export function drawStarMap(ctx, state) {
  resetLabels();
  drawNebula(ctx, state);
  drawStars(ctx, state);
  drawOrbits(ctx, state);
  drawStar(ctx, state);
  for (const p of state.planets) drawPlanet(ctx, p, state);
  drawAnomalies(ctx, state);
  drawMoons(ctx, state);
  drawSectorLabels(ctx, state);
  drawComets(ctx, state);
  drawHazards(ctx, state);
  drawDerelicts(ctx, state);
  drawRivals(ctx, state);
  drawShip(ctx, state);
  if (state.particles) drawParticles(ctx, state.particles);
}

/** Sector hazards, drawn on the star map: solar flare arcs near the star,
 *  ion squalls in Sector 2, dust static in Sector 3, cryo vents in
 *  Sector 4, and the storm wall itself gathering at the rim. All motion
 *  runs on simulation time, so the hazards are identical every render. */
export function drawHazards(ctx, state) {
  // Solar flare arcs: bright tongues off the star, pulsing on sim time.
  const flarePulse = 0.5 + 0.5 * Math.sin(state.simTime * 1.3);
  ctx.save();
  ctx.strokeStyle = `rgba(255, 180, 80, ${0.25 + 0.3 * flarePulse})`;
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i += 1) {
    const a = 0.6 + i * 1.1 + Math.sin(state.simTime * 0.4 + i) * 0.15;
    const x1 = 640 + Math.cos(a) * 36;
    const y1 = 400 + Math.sin(a) * 36;
    const x2 = 640 + Math.cos(a + 0.12) * 78;
    const y2 = 400 + Math.sin(a + 0.12) * 78;
    const xc = 640 + Math.cos(a + 0.06) * 62;
    const yc = 400 + Math.sin(a + 0.06) * 62 - 14;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(xc, yc, x2, y2);
    ctx.stroke();
  }
  ctx.restore();
  // Ion squalls in Sector 2 (upper right): drifting cyan streaks.
  drawSquall(ctx, state, 980, 180, '#7fe3d0', 0);
  drawSquall(ctx, state, 1080, 260, '#7fe3d0', 1.4);
  // Dust static in Sector 3 (lower left): amber motes.
  drawSquall(ctx, state, 220, 620, '#ff9a3d', 2.8);
  drawSquall(ctx, state, 330, 690, '#ff9a3d', 4.1);
  // Cryo vents in Sector 4 (upper left): pale blue jets.
  drawVent(ctx, state, 300, 130);
  drawVent(ctx, state, 380, 90);
  // The storm wall at the rim: a red-violet arc closing in, its radius
  // shrinking as the storm clock runs down.
  const stormFrac = 1 - state.stormIn / (state.stormTotal || 252);
  const wallR = 640 - stormFrac * 90;
  ctx.save();
  ctx.strokeStyle = `rgba(255, 94, 122, ${0.12 + 0.25 * stormFrac})`;
  ctx.lineWidth = 26;
  ctx.beginPath();
  ctx.arc(640, 400, wallR, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 94, 122, ${0.3 + 0.4 * stormFrac})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(640, 400, wallR - 14, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.restore();
  if (stormFrac > 0.05) {
    text(ctx, 'STORM WALL', 640, 400 - wallR + 30, { size: 11, color: '#ff5e7a', align: 'center', font: `700 11px ${FONT_MONO}`, shadow: true });
  }
}

/** One ion squall: five short streaks drifting on sim time. */
export function drawSquall(ctx, state, x, y, color, phase) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    const dx = Math.sin(state.simTime * 0.7 + phase + i * 1.3) * 18;
    const dy = Math.cos(state.simTime * 0.5 + phase + i) * 10;
    const sx = x + (i - 2) * 26 + dx;
    const sy = y + (i % 2) * 18 + dy;
    ctx.beginPath();
    ctx.moveTo(sx - 12, sy);
    ctx.lineTo(sx + 12, sy + 6);
    ctx.stroke();
  }
  ctx.restore();
}

/** One cryo vent: a pale jet, pulsing on the 47-second rhythm. */
export function drawVent(ctx, state, x, y) {
  const pulse = simPulse(state.simTime, 2.35, 0.2);
  const grad = ctx.createLinearGradient(x, y, x, y - 46);
  grad.addColorStop(0, `rgba(188, 216, 232, ${0.5 + 0.3 * pulse})`);
  grad.addColorStop(1, 'rgba(188, 216, 232, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - 8, y);
  ctx.lineTo(x + 8, y);
  ctx.lineTo(x + 3, y - 46);
  ctx.lineTo(x - 3, y - 46);
  ctx.closePath();
  ctx.fill();
}

/** Comets: three seeded wanderers with dust tails, crossing the map on
 *  slow, fixed paths driven by simulation time. */
export function drawComets(ctx, state) {
  const comets = [
    { period: 90, offset: 0, color: '#bcd8e8' },
    { period: 140, offset: 0.35, color: '#ffd27a' },
    { period: 210, offset: 0.7, color: '#d9a0ff' },
  ];
  for (const comet of comets) {
    const t = ((state.simTime / comet.period) + comet.offset) % 1;
    const x = 80 + t * 1120;
    const y = 120 + Math.sin(t * Math.PI * 2) * 90 + t * 420;
    // Tail: fading line behind the head.
    const tail = ctx.createLinearGradient(x, y, x - 90, y + 40);
    tail.addColorStop(0, comet.color);
    tail.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = tail;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 90, y + 40);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#fff6e0';
    ctx.beginPath();
    ctx.arc(x, y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** v2 — the rival surveyors, visible on the map: small coloured hulls
 *  with engine glints and name labels, flying their seeded routes. */
export function drawRivals(ctx, state) {
  if (!state.rivals) return;
  for (const r of state.rivals) {
    // Fading dots behind the rival: its trail, without storing one.
    for (let i = 1; i <= 4; i += 1) {
      const bx = r.x - Math.cos(r.angle) * i * 16;
      const by = r.y - Math.sin(r.angle) * i * 16;
      ctx.save();
      ctx.globalAlpha = 0.55 - i * 0.11;
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(bx, by, 3.5 - i * 0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(r.angle);
    ctx.fillStyle = '#e8e2d0';
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(4, -8);
    ctx.lineTo(-14, -9);
    ctx.lineTo(-18, 0);
    ctx.lineTo(-14, 9);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = r.color;
    ctx.fillRect(-12, -2, 18, 4);
    const pulse = 0.6 + 0.4 * Math.sin(state.simTime * 6 + r.base);
    ctx.fillStyle = `rgba(255, 220, 140, ${0.7 * pulse})`;
    ctx.beginPath();
    ctx.moveTo(-18, -4);
    ctx.lineTo(-18 - 10 - pulse * 8, 0);
    ctx.lineTo(-18, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    placeLabel(ctx, r.ship, r.x, r.y + 32, { size: 9, color: r.color, font: `700 9px ${FONT_MONO}`, shadow: true });
  }
}

/** v2 — the derelict wrecks on the map: broken hulls with a blinking
 *  amber beacon and a dashed hazard ring. Scanned wrecks show a tick. */
export function drawDerelicts(ctx, state) {
  if (!state.derelicts) return;
  for (const d of state.derelicts) {
    if (d.surface) continue;
    const blink = simPulse(state.simTime, 1.4, d.value) > 0.5;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(0.5);
    ctx.fillStyle = '#8a7a68';
    ctx.strokeStyle = '#d8d2c0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(26, -6);
    ctx.lineTo(-8, -10);
    ctx.lineTo(-22, -4);
    ctx.lineTo(-22, 4);
    ctx.lineTo(-8, 10);
    ctx.lineTo(26, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sheared-off bow, drifting a little apart.
    ctx.beginPath();
    ctx.moveTo(34, -4);
    ctx.lineTo(46, -8);
    ctx.lineTo(52, 2);
    ctx.lineTo(40, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.strokeStyle = d.salvaged ? PALETTE.hudTeal : '#ffb36b';
    ctx.setLineDash([4, 5]);
    ctx.beginPath();
    ctx.arc(d.x, d.y, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = blink ? '#ff6b5e' : '#7a2a20';
    ctx.beginPath();
    ctx.arc(d.x, d.y - 18, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    placeLabel(ctx, d.salvaged ? `${d.name} ✓ SALVAGED` : d.name, d.x, d.y + 40, {
      size: 9, color: d.salvaged ? PALETTE.hudTeal : '#ffb36b',
      font: `700 9px ${FONT_MONO}`, shadow: true,
    });
    placeLabel(ctx, d.salvaged ? '' : 'DERELICT · SALVAGEABLE', d.x, d.y + 54, {
      size: 8, color: PALETTE.hudMuted, font: `600 8px ${FONT_MONO}`, shadow: true,
    });
  }
}

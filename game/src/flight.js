// KEPLER DRIFT — flight model helpers. The numbers behind the flying:
// burn planning, intercept geometry, gravity assists, and fuel estimates.
// The simulation calls these; the strategy planner quotes them. Every
// function is pure — same inputs, same outputs — so the autopilot, the
// planner, and the HUD can all agree on what a burn will cost before the
// player commits to it.

import { SHIP, TRAVEL } from './config.js';
import { clamp } from './random.js';

/** Time to reach a point at current velocity, assuming no thrust. */
export function timeToPoint(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 1) return { seconds: dist / 120, dist };
  const closing = (ship.vx * dx + ship.vy * dy) / dist;
  if (closing <= 0) return { seconds: dist / 120, dist, closing: false };
  return { seconds: dist / closing, dist, closing: true };
}

/** The burn needed to stop at a point: direction and magnitude. */
export function brakingBurn(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 1 || dist < 1) return { angle: 0, magnitude: 0, seconds: 0 };
  // Brake along the velocity vector, opposite to motion.
  const angle = Math.atan2(ship.vy, ship.vx) + Math.PI;
  const decel = SHIP.thrust;
  const seconds = speed / decel;
  const distance = (speed * seconds) / 2;
  return {
    angle,
    magnitude: speed,
    seconds,
    overshoot: distance > dist,
    advice: distance > dist
      ? `Braking takes ${seconds.toFixed(1)}s over ${Math.round(distance)} px — you will overshoot by ${Math.round(distance - dist)} px. Brake now.`
      : `Braking takes ${seconds.toFixed(1)}s over ${Math.round(distance)} px — inside the target.`,
  };
}

/** Intercept a moving target: where to aim, given its velocity. */
export function interceptPoint(ship, target, targetVx, targetVy) {
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const speed = SHIP.maxSpeed * 0.8;
  const t = dist / speed;
  return {
    x: target.x + targetVx * t,
    y: target.y + targetVy * t,
    seconds: t,
    dist,
  };
}

/** Gravity assist: what a slingshot around a planet is worth, in delta-v
 *  saved, for a given approach speed and planet mass class. */
export function slingshotValue(approachSpeed, planetRadius, planetKind) {
  const massFactor = planetKind === 'gas' ? 1.6 : planetKind === 'signal' ? 1.2 : 1.0;
  const capture = Math.min(1, planetRadius / 60);
  const saved = Math.round(approachSpeed * 0.35 * massFactor * capture);
  return {
    saved,
    seconds: 16,
    advice: saved >= 20
      ? `Slingshot saves ~${saved} delta-v — worth the 16 seconds.`
      : `Slingshot saves only ~${saved} delta-v here — burn instead.`,
  };
}

/** Fuel estimate for a leg: distance, thrust, and the efficiency of the
 *  ship's current refits. */
export function fuelForLeg(distPx, thrust, maxSpeed, fuelUse) {
  const seconds = distPx / (maxSpeed * 0.6);
  const burnFuel = (seconds * 1.6 * fuelUse) / 10;
  const jumpFuel = TRAVEL.jumpFuel * fuelUse;
  return {
    flyFuel: Math.ceil(burnFuel),
    jumpFuel: Math.ceil(jumpFuel),
    seconds: Math.ceil(seconds),
    cheaper: burnFuel < jumpFuel ? 'fly' : 'jump',
    advice: burnFuel < jumpFuel
      ? `Flying costs ~${Math.ceil(burnFuel)} fuel; jumping costs ~${Math.ceil(jumpFuel)}. Fly it.`
      : `Jumping costs ~${Math.ceil(jumpFuel)} fuel; flying costs ~${Math.ceil(burnFuel)}. Jump it.`,
  };
}

/** The Hohmann-style transfer estimate between two orbits: the cheapest
 *  way to change altitude in the system, in delta-v and seconds. */
export function transferEstimate(fromOrbit, toOrbit) {
  const r1 = Math.max(1, fromOrbit);
  const r2 = Math.max(1, toOrbit);
  const ratio = r2 / r1;
  const dv = Math.abs(Math.sqrt(2 * ratio / (1 + ratio)) - 1) * 120;
  const seconds = Math.PI * Math.sqrt(Math.pow((r1 + r2) / 2, 3) / 1000);
  return {
    deltaV: Math.round(dv),
    seconds: Math.ceil(seconds),
    advice: `Transfer: ~${Math.round(dv)} Δv, ~${Math.ceil(seconds)}s. The outer planets are expensive; plan the order.`,
  };
}

/** Drift prediction: where the ship will be in N seconds if it coasts. */
export function driftPrediction(ship, seconds, drag) {
  const d = drag || SHIP.drag;
  const decay = Math.exp(-d * seconds);
  const vx = ship.vx * decay;
  const vy = ship.vy * decay;
  const x = ship.x + ship.vx * ((1 - decay) / d);
  const y = ship.y + ship.vy * ((1 - decay) / d);
  return { x, y, vx, vy, speed: Math.hypot(vx, vy) };
}

/** Closest approach between the ship's drift line and a point. */
export function closestApproach(ship, tx, ty) {
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed < 1) return { dist: Math.hypot(dx, dy), seconds: 0, willHit: false };
  const t = (ship.vx * dx + ship.vy * dy) / (speed * speed);
  const cx = ship.x + ship.vx * Math.max(0, t);
  const cy = ship.y + ship.vy * Math.max(0, t);
  const dist = Math.hypot(tx - cx, ty - cy);
  return { dist, seconds: Math.max(0, t), willHit: dist < 60 };
}

/** The turn to face a target: angle and turn time at the ship's rate. */
export function turnToFace(ship, tx, ty, turnRate) {
  const want = Math.atan2(ty - ship.y, tx - ship.x);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const rate = turnRate || SHIP.turnRate;
  return {
    angle: want,
    diff,
    direction: diff > 0 ? 1 : -1,
    seconds: Math.abs(diff) / rate,
  };
}

/** Clamp a planned burn to the fuel on board: what the ship can afford. */
export function affordableBurn(fuel, wantedDeltaV, fuelUse) {
  const costPerDeltaV = 0.18 * fuelUse;
  const affordable = Math.floor(fuel / costPerDeltaV);
  const granted = Math.min(wantedDeltaV, affordable);
  return {
    granted,
    cost: Math.round(granted * costPerDeltaV),
    full: granted >= wantedDeltaV,
    advice: granted >= wantedDeltaV
      ? `Burn approved: ${granted} Δv for ${Math.round(granted * costPerDeltaV)} fuel.`
      : `Fuel covers ${granted} of ${wantedDeltaV} Δv — partial burn, or dock first.`,
  };
}

/** Rendezvous: the burn to match a moving depot's velocity, for docking. */
export function rendezvousBurn(ship, target, targetVx, targetVy) {
  const dvx = targetVx - ship.vx;
  const dvy = targetVy - ship.vy;
  const dv = Math.hypot(dvx, dvy);
  const angle = Math.atan2(dvy, dvx);
  const fuel = Math.ceil(dv * 0.18);
  return {
    deltaV: Math.round(dv),
    angle,
    fuel,
    advice: dv < 40
      ? `Rendezvous is cheap: ${Math.round(dv)} Δv, ${fuel} fuel. Dock.`
      : `Rendezvous costs ${Math.round(dv)} Δv and ${fuel} fuel — approach slower next time.`,
  };
}

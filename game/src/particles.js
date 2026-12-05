// KEPLER DRIFT — particles. Engine exhaust, mining chips, scan rings,
// impact sparks, storm static, and the decode shimmer. One fixed pool,
// allocated once: no per-frame allocation, no garbage-collection pauses
// mid-flight. Particles are cosmetic — they never change the simulation —
// but they are what makes thrust look like thrust and mining look like work.

/** Particle kinds and their draw rules. */
export const PARTICLE_KINDS = {
  exhaust: { gravity: 0, drag: 0.92, shrink: 0.94 },
  chip: { gravity: 60, drag: 0.98, shrink: 0.97 },
  spark: { gravity: 0, drag: 0.9, shrink: 0.9 },
  ring: { gravity: 0, drag: 1, shrink: 1 },
  static: { gravity: 0, drag: 0.99, shrink: 0.96 },
  shimmer: { gravity: -12, drag: 0.99, shrink: 0.97 },
};

const POOL_SIZE = 320;

/** Create the particle pool. */
export function createParticles() {
  const pool = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    pool.push({
      active: false, kind: 'spark', x: 0, y: 0, vx: 0, vy: 0,
      life: 0, maxLife: 1, size: 2, color: '#ffffff', rotation: 0, spin: 0,
    });
  }
  return { pool, next: 0, count: 0 };
}

/** Spawn one particle, reusing the oldest slot in the pool. */
export function spawnParticle(system, kind, x, y, vx, vy, opts) {
  const o = opts || {};
  const p = system.pool[system.next];
  system.next = (system.next + 1) % POOL_SIZE;
  p.active = true;
  p.kind = kind;
  p.x = x;
  p.y = y;
  p.vx = vx;
  p.vy = vy;
  p.maxLife = o.life || 0.8;
  p.life = p.maxLife;
  p.size = o.size || 3;
  p.color = o.color || '#ffd27a';
  p.rotation = o.rotation || 0;
  p.spin = o.spin || 0;
  return p;
}

/** Engine exhaust: two particles a step, trailing behind the ship. */
export function spawnExhaust(system, ship, simTime) {
  const backX = ship.x - Math.cos(ship.angle) * 32;
  const backY = ship.y - Math.sin(ship.angle) * 32;
  const spread = 0.5;
  const a = ship.angle + Math.PI + (Math.sin(simTime * 13) * spread);
  const speed = 60 + Math.sin(simTime * 29) * 20;
  spawnParticle(system, 'exhaust', backX, backY, Math.cos(a) * speed, Math.sin(a) * speed, {
    life: 0.5, size: 3.5, color: '#ffb36b',
  });
  spawnParticle(system, 'exhaust', backX, backY, Math.cos(a + 0.2) * speed * 0.7, Math.sin(a + 0.2) * speed * 0.7, {
    life: 0.35, size: 2.5, color: '#ff9a3d',
  });
}

/** Mining chips: a burst of ore-coloured shards from the drill point. */
export function spawnMiningBurst(system, x, y, color, count) {
  for (let i = 0; i < (count || 10); i += 1) {
    const a = (i / (count || 10)) * Math.PI * 2 + 0.3;
    const speed = 40 + (i % 4) * 22;
    spawnParticle(system, 'chip', x, y, Math.cos(a) * speed, Math.sin(a) * speed - 30, {
      life: 0.7, size: 2 + (i % 3), color: color || '#e8b06a', rotation: a, spin: (i % 5 - 2) * 2,
    });
  }
}

/** Impact sparks: a white-orange flash where the hull meets a rock. */
export function spawnImpact(system, x, y, count) {
  for (let i = 0; i < (count || 12); i += 1) {
    const a = (i / (count || 12)) * Math.PI * 2;
    const speed = 80 + (i % 3) * 40;
    spawnParticle(system, 'spark', x, y, Math.cos(a) * speed, Math.sin(a) * speed, {
      life: 0.4, size: 2, color: i % 2 ? '#ffd27a' : '#ffffff',
    });
  }
}

/** A scan ring: an expanding circle that fades as it grows. */
export function spawnScanRing(system, x, y, color) {
  spawnParticle(system, 'ring', x, y, 0, 0, {
    life: 1.2, size: 10, color: color || '#7fe3d0',
  });
}

/** Storm static: violet-white motes drifting across the frame. */
export function spawnStormStatic(system, x, y) {
  spawnParticle(system, 'static', x, y, -30 - (x % 40), 10 + (y % 20), {
    life: 1.1, size: 1.5, color: '#d9a0ff',
  });
}

/** Decode shimmer: slow-rising violet motes around the signal world. */
export function spawnDecodeShimmer(system, x, y) {
  spawnParticle(system, 'shimmer', x + ((x * 7) % 60) - 30, y + ((y * 3) % 40) - 20, 0, -14, {
    life: 1.6, size: 2.5, color: '#d9a0ff',
  });
}

/** Step every active particle: velocity, drag, gravity, shrink, death. */
export function stepParticles(system, dt) {
  let count = 0;
  for (const p of system.pool) {
    if (!p.active) continue;
    const rule = PARTICLE_KINDS[p.kind] || PARTICLE_KINDS.spark;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      continue;
    }
    count += 1;
    p.vx *= Math.pow(rule.drag, dt * 60);
    p.vy *= Math.pow(rule.drag, dt * 60);
    p.vy += rule.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rotation += p.spin * dt;
    if (p.kind === 'ring') p.size += 260 * dt;
    else p.size *= Math.pow(rule.shrink, dt * 60);
  }
  system.count = count;
}

/** Draw every active particle. Rings are stroked circles; the rest are
 *  small rects or dots, faded by remaining life. */
export function drawParticles(ctx, system) {
  for (const p of system.pool) {
    if (!p.active) continue;
    const alpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'chip') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
    } else if (p.kind === 'static' || p.kind === 'shimmer') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.size), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** How many particles are alive: a cheap health signal for the HUD. */
export function particleCount(system) {
  return system.count;
}

/** Jump burst: a ring and a spray of gold sparks where the ship arrives. */
export function spawnJumpBurst(system, x, y) {
  spawnScanRing(system, x, y, '#ffd27a');
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const speed = 60 + (i % 4) * 30;
    spawnParticle(system, 'spark', x, y, Math.cos(a) * speed, Math.sin(a) * speed, {
      life: 0.6, size: 2.5, color: i % 2 ? '#ffd27a' : '#ff9a3d',
    });
  }
}

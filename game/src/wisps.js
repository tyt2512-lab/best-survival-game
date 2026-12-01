// Emberwood — the night's threat. Wisps are pale spirits that drift in after
// dusk, hunt the player, and burn away at dawn. Campfire light holds them off;
// a spear ends them.
import { CAMPFIRE, PLAYER, WISP, WORLD } from './config.js';
import { dist, range } from './random.js';

export function createWisp(rng, x, y, day) {
  return {
    x, y,
    hp: WISP.hp,
    phase: range(rng, 0, Math.PI * 2),
    touchTimer: 0,
    speed: WISP.speed + day * 3, // later nights are faster
    hitFlash: 0,
    dead: false,
  };
}

/** Spawn the night's wisps at the world's edges, away from the player. */
export function spawnNight(rng, state) {
  const count = Math.min(8, WISP.spawnPerNight + state.day - 1);
  const spawned = [];
  for (let i = 0; i < count; i += 1) {
    const edge = Math.floor(rng() * 4);
    let x;
    let y;
    if (edge === 0) { x = range(rng, 60, WORLD.width - 60); y = 60; }
    else if (edge === 1) { x = range(rng, 60, WORLD.width - 60); y = WORLD.height - 60; }
    else if (edge === 2) { x = 60; y = range(rng, 60, WORLD.height - 60); }
    else { x = WORLD.width - 60; y = range(rng, 60, WORLD.height - 60); }
    if (dist(x, y, state.player.x, state.player.y) < 500) continue;
    spawned.push(createWisp(rng, x, y, state.day));
  }
  state.wisps.push(...spawned);
  return spawned.length;
}

/** Steer one wisp: toward the player, but never into campfire or torch light. */
function steer(wisp, state, dt) {
  const p = state.player;
  let dx = p.x - wisp.x;
  let dy = p.y - wisp.y;
  const d = Math.hypot(dx, dy) || 1;
  dx /= d;
  dy /= d;
  // Campfire glow repels: slide around it instead of through it.
  for (const fire of state.world.campfires) {
    const fd = dist(wisp.x, wisp.y, fire.x, fire.y);
    if (fd < WISP.fireRepelRadius) {
      const push = (WISP.fireRepelRadius - fd) / WISP.fireRepelRadius;
      dx += ((wisp.x - fire.x) / (fd || 1)) * push * 1.6;
      dy += ((wisp.y - fire.y) / (fd || 1)) * push * 1.6;
    }
  }
  if (p.hasTorch) {
    const td = dist(wisp.x, wisp.y, p.x, p.y);
    if (td < WISP.torchRepelRadius) {
      dx += ((wisp.x - p.x) / (td || 1)) * 0.9;
      dy += ((wisp.y - p.y) / (td || 1)) * 0.9;
    }
  }
  const len = Math.hypot(dx, dy) || 1;
  const wobble = Math.sin(state.animTime * 2.2 + wisp.phase) * 0.5;
  const nx = dx / len;
  const ny = dy / len;
  wisp.x += (nx - ny * wobble * 0.3) * wisp.speed * dt;
  wisp.y += (ny + nx * wobble * 0.3) * wisp.speed * dt;
  wisp.x = Math.max(20, Math.min(WORLD.width - 20, wisp.x));
  wisp.y = Math.max(20, Math.min(WORLD.height - 20, wisp.y));
}

/**
 * Advance all wisps one step. Returns 'dead' when the player was killed by one.
 * `onTouch` is called with the wisp that reached the player.
 */
export function updateWisps(state, dt, onTouch) {
  const p = state.player;
  for (const wisp of state.wisps) {
    if (wisp.dead) continue;
    wisp.touchTimer = Math.max(0, wisp.touchTimer - dt);
    wisp.hitFlash = Math.max(0, wisp.hitFlash - dt);
    steer(wisp, state, dt);
    const d = dist(wisp.x, wisp.y, p.x, p.y);
    if (d < PLAYER.radius + 16 && wisp.touchTimer <= 0) {
      wisp.touchTimer = WISP.touchCooldown;
      // A touch shoves the player away from the wisp.
      const push = 26;
      const away = Math.atan2(p.y - wisp.y, p.x - wisp.x);
      p.x = Math.max(24, Math.min(WORLD.width - 24, p.x + Math.cos(away) * push));
      p.y = Math.max(24, Math.min(WORLD.height - 24, p.y + Math.sin(away) * push));
      onTouch(wisp);
    }
  }
  state.wisps = state.wisps.filter((w) => !w.dead);
}

/** Apply one spear swing: wisps in the arc take a hit. Returns how many were hit. */
export function swingHits(state) {
  const p = state.player;
  let hits = 0;
  for (const wisp of state.wisps) {
    if (wisp.dead) continue;
    const d = dist(wisp.x, wisp.y, p.x, p.y);
    if (d > PLAYER.swingRange + 14) continue;
    const ang = Math.atan2(wisp.y - p.y, wisp.x - p.x);
    let diff = Math.abs(ang - p.swingAngle);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > PLAYER.swingArc / 2) continue;
    wisp.hp -= 1;
    wisp.hitFlash = 0.18;
    hits += 1;
    if (wisp.hp <= 0) {
      wisp.dead = true;
      state.stats.wispsSlain += 1;
      p.inv.ember += 1;
    }
  }
  return hits;
}

/** Dawn burns every wisp away in a puff of sparks. */
export function burnWisps(state) {
  for (const wisp of state.wisps) {
    wisp.dead = true;
    burst(state, wisp.x, wisp.y, '#bfe6ff', 8);
  }
  state.wisps = [];
}

export function burst(state, x, y, color, n) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const sp = 30 + Math.random() * 90;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: 0.5 + Math.random() * 0.4, maxLife: 0.9, color, size: 2 + Math.random() * 3,
    });
  }
}

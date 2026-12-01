// Emberwood — the forager. Movement, gathering, eating and the spear swing live
// here; the day/night clock and the threats live in main.js and wisps.js.
import { NODE_YIELD, PLAYER, WORLD } from './config.js';
import { clamp, dist } from './random.js';
import { nearestNode } from './world.js';

export function createPlayer() {
  return {
    x: WORLD.width / 2,
    y: WORLD.height / 2,
    facing: -Math.PI / 2, // looking up the screen
    moving: false,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, ember: 0 },
    hasTorch: false,
    hasSpear: false,
    swing: 0, // seconds left in the current swing, 0 when idle
    swingAngle: 0,
    gatherTimer: 0,
    hurtFlash: 0, // seconds left of the red flash after a hit
    steps: 0, // distance walked, drives the walk bob
  };
}

/** Move the player by the held keys; returns true when the player actually moved. */
export function movePlayer(player, input, dt) {
  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  if (dx === 0 && dy === 0) {
    player.moving = false;
    return false;
  }
  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  player.x = clamp(player.x + dx * PLAYER.speed * dt, 24, WORLD.width - 24);
  player.y = clamp(player.y + dy * PLAYER.speed * dt, 24, WORLD.height - 24);
  player.facing = Math.atan2(dy, dx);
  player.moving = true;
  player.steps += PLAYER.speed * dt;
  return true;
}

const GATHER_VERB = { tree: 'wood', rock: 'stone', bush: 'berries', grass: 'fiber' };

/**
 * Gather from the nearest node in reach. Returns a short event string for the
 * HUD toast, or null when nothing is in reach or the hands are still busy.
 */
export function gather(player, world) {
  if (player.gatherTimer > 0) return null;
  const node = nearestNode(world, player.x, player.y, PLAYER.gatherRange);
  if (!node) return null;
  player.gatherTimer = PLAYER.gatherCooldown;
  node.amount -= 1;
  node.hits -= 1;
  const verb = GATHER_VERB[node.kind];
  if (node.kind === 'tree') player.inv.wood += NODE_YIELD.tree;
  if (node.kind === 'rock') player.inv.stone += NODE_YIELD.rock;
  if (node.kind === 'bush') {
    player.inv.berry += NODE_YIELD.bush;
    node.berries = Math.max(0, node.berries - 3);
  }
  if (node.kind === 'grass') player.inv.fiber += NODE_YIELD.grass;
  if (node.amount <= 0) return `Gathered the last ${verb} here`;
  return `+${NODE_YIELD[node.kind]} ${verb}`;
}

/** Eat one berry: restores hunger and a little health. Null when none to eat. */
export function eatBerry(player) {
  if (player.inv.berry <= 0) return null;
  player.inv.berry -= 1;
  player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 26);
  player.health = Math.min(PLAYER.maxHealth, player.health + 5);
  return 'Ate a berry (+26 food, +5 health)';
}

/** Start a spear swing toward (tx, ty) in world coordinates. */
export function startSwing(player, tx, ty) {
  if (player.swing > 0) return false;
  player.swing = PLAYER.swingTime;
  player.swingAngle = Math.atan2(ty - player.y, tx - player.x);
  player.facing = player.swingAngle;
  return true;
}

/** Damage the player, with the red flash the renderer shows. */
export function hurtPlayer(player, amount) {
  player.health = Math.max(0, player.health - amount);
  player.hurtFlash = 0.35;
  return player.health <= 0;
}

/** Is the player standing in any campfire's warm light? */
export function nearFire(player, world, radius) {
  for (const fire of world.campfires) {
    if (dist(player.x, player.y, fire.x, fire.y) < radius) return true;
  }
  return false;
}

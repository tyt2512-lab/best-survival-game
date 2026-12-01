// Emberwood — gathering that leads to crafting that answers a danger. Three
// recipes, each one a trade: wood and stone spent now for safety tonight.
import { CAMPFIRE, RECIPES } from './config.js';
import { dist } from './random.js';

export function canCraft(player, world, kind) {
  const recipe = RECIPES[kind];
  if (!recipe) return false;
  if (kind === 'torch' && player.hasTorch) return false;
  if (kind === 'spear' && player.hasSpear) return false;
  if (kind === 'campfire' && world) {
    // A fire goes down a step ahead of the player; too close to one, no room.
    const fx = player.x + Math.cos(player.facing) * 44;
    const fy = player.y + Math.sin(player.facing) * 44;
    if (world.campfires.some((f) => dist(f.x, f.y, fx, fy) < 90)) return false;
  }
  return Object.entries(recipe).every(([item, cost]) => {
    if (item === 'label' || item === 'key') return true;
    return (player.inv[item] ?? 0) >= cost;
  });
}

function spend(player, kind) {
  const recipe = RECIPES[kind];
  for (const [item, cost] of Object.entries(recipe)) {
    if (item === 'label' || item === 'key') continue;
    player.inv[item] -= cost;
  }
}

/**
 * Craft `kind`. Returns a message for the HUD toast, or null when the
 * ingredients (or the need) are missing.
 */
export function craft(player, world, kind) {
  if (kind === 'campfire') {
    const fx = player.x + Math.cos(player.facing) * 44;
    const fy = player.y + Math.sin(player.facing) * 44;
    if (world.campfires.some((f) => dist(f.x, f.y, fx, fy) < 90)) {
      return 'Too close to another campfire';
    }
  }
  if (!canCraft(player, world, kind)) {
    if (kind === 'torch' && player.hasTorch) return 'You already carry a torch';
    if (kind === 'spear' && player.hasSpear) return 'You already carry a spear';
    const recipe = RECIPES[kind];
    const missing = Object.entries(recipe)
      .filter(([item, cost]) => item !== 'label' && item !== 'key' && (player.inv[item] ?? 0) < cost)
      .map(([item, cost]) => `${cost - (player.inv[item] ?? 0)} more ${item}`)
      .join(', ');
    return missing ? `Need ${missing} for a ${recipe.label.toLowerCase()}` : 'No room for another campfire here';
  }
  spend(player, kind);
  if (kind === 'campfire') {
    // The fire goes down a step ahead of the player.
    const fx = player.x + Math.cos(player.facing) * 44;
    const fy = player.y + Math.sin(player.facing) * 44;
    world.campfires.push({ x: fx, y: fy, fuel: CAMPFIRE.fuelSeconds });
    return 'Campfire built — its light holds the wisps off';
  }
  if (kind === 'torch') {
    player.hasTorch = true;
    return 'Torch lit — wisps keep their distance';
  }
  player.hasSpear = true;
  return 'Spear crafted — click to swing at wisps';
}

/** One-line recipe list for the HUD's craft hint. */
export function recipeLine(kind) {
  const r = RECIPES[kind];
  const parts = Object.entries(r)
    .filter(([item]) => item !== 'label' && item !== 'key')
    .map(([item, cost]) => `${cost} ${item}`)
    .join(' + ');
  return `[${r.key}] ${r.label} (${parts})`;
}

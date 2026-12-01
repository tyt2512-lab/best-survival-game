// Emberwood — the DOM head-up display. The canvas draws the world; this module
// draws the numbers that tell the player how they are doing: health, hunger,
// the day, the inventory and what to do next.
import { DAY_LENGTH, PLAYER, RECIPES } from './config.js';
import { phaseOf } from './render.js';
import { canCraft, recipeLine } from './crafting.js';
import { nearestNode } from './world.js';

const $ = (id) => document.getElementById(id);

const INV_LABELS = [
  ['wood', 'Wood', '#c98a4b'],
  ['stone', 'Stone', '#9aa0a8'],
  ['berry', 'Berries', '#d23b4e'],
  ['fiber', 'Fiber', '#a8c66a'],
  ['ember', 'Embers', '#7fc4e8'],
];

/** Build the inventory chips once; update() only rewrites their counts. */
export function buildHud() {
  const inv = $('inv');
  inv.innerHTML = '';
  for (const [key, label, color] of INV_LABELS) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.id = `inv-${key}`;
    chip.innerHTML = `<i style="background:${color}"></i>${label} <b>0</b>`;
    inv.appendChild(chip);
  }
}

function setBar(id, value, max) {
  const el = $(id);
  if (!el) return;
  el.style.width = `${Math.max(0, Math.min(100, (value / max) * 100)).toFixed(1)}%`;
  el.classList.toggle('low', value / max < 0.3);
}

/** Refresh every HUD element from the game state. */
export function updateHud(state) {
  const p = state.player;
  const phase = phaseOf(state.time);
  setBar('hp-fill', p.health, PLAYER.maxHealth);
  setBar('food-fill', p.hunger, PLAYER.maxHunger);
  $('hp-num').textContent = `${Math.ceil(p.health)}`;
  $('food-num').textContent = `${Math.ceil(p.hunger)}`;
  $('day-label').textContent = `Day ${state.day} — ${phase.name}`;
  $('clock-dot').style.left = `${((state.time / DAY_LENGTH) * 100).toFixed(1)}%`;
  $('clock-dot').className = phase.name === 'Night' ? 'moon' : 'sun';
  for (const [key] of INV_LABELS) {
    const chip = $(`inv-${key}`);
    if (chip) chip.querySelector('b').textContent = String(p.inv[key] ?? 0);
  }
  $('prompt').textContent = contextPrompt(state);
}

function contextPrompt(state) {
  const p = state.player;
  if (state.over) return 'Press R to try again';
  const node = nearestNode(state.world, p.x, p.y, PLAYER.gatherRange);
  if (node) {
    const verb = { tree: 'chop wood', rock: 'mine stone', bush: 'pick berries', grass: 'cut fiber' }[node.kind];
    return `E — ${verb}`;
  }
  const craftable = ['campfire', 'torch', 'spear'].filter((k) => canCraft(p, state.world, k));
  if (craftable.length > 0) return recipeLine(craftable[0]);
  if (p.inv.berry > 0 && p.hunger < 70) return 'Q — eat a berry';
  if (phaseOf(state.time).name === 'Night') return 'Night — stay near firelight, or fight with your spear';
  return 'WASD — move · E — gather · 1/2/3 — craft';
}

/** Show a short toast message above the prompt line. */
export function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.remove('show');
  void el.offsetWidth; // restart the fade animation
  el.classList.add('show');
}

export function showTitle() {
  $('title-screen').classList.remove('hidden');
  $('gameover-screen').classList.add('hidden');
}

export function showGameOver(state) {
  $('gameover-screen').classList.remove('hidden');
  $('gameover-stats').textContent =
    `You survived ${state.day - 1} night${state.day - 1 === 1 ? '' : 's'} · ` +
    `${state.stats.gathered} gathered · ${state.stats.crafted} crafted · ${state.stats.wispsSlain} wisps slain`;
}

export function hideOverlays() {
  $('title-screen').classList.add('hidden');
  $('gameover-screen').classList.add('hidden');
}

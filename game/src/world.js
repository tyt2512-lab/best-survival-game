// Emberwood — the forest itself. generate() grows every gatherable node from a
// seed: trees, rocks, berry bushes and grass tufts, plus the flowers and fallen
// leaves that make the ground read as a place rather than a flat colour.
import { COUNTS, SPAWN_CLEAR, WORLD } from './config.js';
import { dist, int, mulberry32, pick, range } from './random.js';

const TREE_KINDS = ['pine', 'oak', 'ember']; // ember trees turn orange in autumn
const TREE_COLORS = {
  pine: ['#2e6b34', '#357a3b', '#2a6130'],
  oak: ['#4d7a2e', '#5a8a35', '#6b9a3a'],
  ember: ['#c96a1e', '#d97b26', '#b85a16'],
};

function clearOfSpawn(x, y) {
  return dist(x, y, WORLD.width / 2, WORLD.height / 2) > SPAWN_CLEAR;
}

function scatter(rng, count, place) {
  const nodes = [];
  let guard = 0;
  while (nodes.length < count && guard < count * 40) {
    guard += 1;
    const x = range(rng, 50, WORLD.width - 50);
    const y = range(rng, 50, WORLD.height - 50);
    if (!clearOfSpawn(x, y)) continue;
    nodes.push(place(x, y));
  }
  return nodes;
}

/** Grow a fresh world from `seed`. Deterministic: the same seed, the same forest. */
export function generateWorld(seed) {
  const rng = mulberry32(seed);
  const trees = scatter(rng, COUNTS.trees, (x, y) => {
    const kind = pick(rng, TREE_KINDS);
    return {
      kind: 'tree', treeKind: kind, x, y,
      radius: range(rng, 20, 30),
      color: pick(rng, TREE_COLORS[kind]),
      hits: 3, amount: 3, sway: range(rng, 0, Math.PI * 2),
    };
  });
  const rocks = scatter(rng, COUNTS.rocks, (x, y) => ({
    kind: 'rock', x, y, radius: range(rng, 12, 22), hits: 3, amount: 3,
    shade: pick(rng, ['#8a8f96', '#7d838a', '#979ca3']),
  }));
  const bushes = scatter(rng, COUNTS.bushes, (x, y) => ({
    kind: 'bush', x, y, radius: range(rng, 14, 20), hits: 2, amount: 2,
    berries: int(rng, 4, 7),
  }));
  const grass = scatter(rng, COUNTS.grassTufts, (x, y) => ({
    kind: 'grass', x, y, radius: range(rng, 8, 13), hits: 1, amount: 1,
    lean: range(rng, -0.4, 0.4),
  }));
  const flowers = scatter(rng, COUNTS.flowers, (x, y) => ({
    x, y, color: pick(rng, ['#e8e36a', '#e58bb0', '#f2f2f2', '#d98a3d']),
  }));
  const leaves = scatter(rng, 90, (x, y) => ({
    x, y, color: pick(rng, ['#b5762a', '#8a6a2f', '#c98a2e']), rot: range(rng, 0, Math.PI),
  }));
  return { seed, trees, rocks, bushes, grass, flowers, leaves, campfires: [] };
}

/** Every gatherable node in one flat list, for the nearest-node search. */
export function allNodes(world) {
  return [...world.trees, ...world.rocks, ...world.bushes, ...world.grass];
}

/** The nearest node with anything left to gather, within `maxDist` of (x, y). */
export function nearestNode(world, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const node of allNodes(world)) {
    if (node.amount <= 0) continue;
    const d = dist(x, y, node.x, node.y) - node.radius;
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

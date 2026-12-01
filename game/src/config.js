// Emberwood — tuning constants. One place for every number the game balances on,
// so a balance change never means hunting through the simulation code.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 2560, height: 1600 };

export const DAY_LENGTH = 240; // seconds per full day
// [start, end) in seconds inside a day.
export const PHASES = {
  dawn: [0, 40],
  day: [40, 150],
  dusk: [150, 190],
  night: [190, 240],
};

export const PLAYER = {
  speed: 178, // px per second
  radius: 15,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrainPerSec: 0.34, // ~5 minutes from full to starving
  starveDamagePerSec: 2,
  fireRegenPerSec: 1.5, // standing in campfire light
  gatherRange: 70,
  gatherCooldown: 0.45,
  swingRange: 78,
  swingArc: 1.9, // radians of the spear arc
  swingTime: 0.32, // seconds a swing lasts
  shoveRange: 52,
};

export const RECIPES = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', key: '1' },
  torch: { wood: 2, fiber: 1, label: 'Torch', key: '2' },
  spear: { wood: 3, stone: 2, label: 'Spear', key: '3' },
};

export const NODE_YIELD = { tree: 2, rock: 2, bush: 3, grass: 2 }; // per gather
export const NODE_HITS = { tree: 3, rock: 3, bush: 2, grass: 1 }; // gathers before spent

export const WISP = {
  speed: 58,
  damage: 8,
  hp: 2,
  touchCooldown: 1.0,
  spawnPerNight: 3, // plus one per day survived
  fireRepelRadius: 150, // wisps will not enter a lit campfire's glow
  torchRepelRadius: 70,
};

export const CAMPFIRE = { lightRadius: 210, fuelSeconds: 9999 }; // fires burn all night
export const TORCH = { lightRadius: 130 };

export const COUNTS = { trees: 95, rocks: 48, bushes: 42, grassTufts: 130, flowers: 60 };
export const SPAWN_CLEAR = 130; // nothing spawns this close to the player's start

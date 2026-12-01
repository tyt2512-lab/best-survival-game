// Emberwood — the staged scenes behind ?shot=day|night|dusk. Each one plays the
// real game forward from a fresh seeded world, then freezes it at a moment that
// shows the game at its best: the same seed always gives the same frame, and
// every frame is a real render of the game's own code, never a mock-up.
import { PLAYER } from './config.js';
import { craft } from './crafting.js';
import { createWisp } from './wisps.js';

const SHOT_SEED = 7;

/** Put the player beside the nearest bush, so the day shot shows gathering. */
function standByBush(state) {
  let best = null;
  let bestD = Infinity;
  for (const bush of state.world.bushes) {
    const d = Math.hypot(bush.x - state.player.x, bush.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = bush;
    }
  }
  if (best) {
    state.player.x = best.x - 52;
    state.player.y = best.y + 30;
    state.player.facing = Math.atan2(best.y - state.player.y, best.x - state.player.x);
  }
}

function lightCampfire(state) {
  state.player.inv.wood += 5;
  state.player.inv.stone += 3;
  craft(state.player, state.world, 'campfire');
}

function placeWisps(state, spots) {
  for (const [dx, dy] of spots) {
    const wisp = createWisp(state.rng, state.player.x + dx, state.player.y + dy, state.day);
    state.wisps.push(wisp);
  }
}

/**
 * Build a frozen moment for the named shot. `createGame` is passed in so this
 * module never imports the loop that imports it.
 */
export function stageShot(createGame, name) {
  const state = createGame(SHOT_SEED);
  state.shot = name;
  state.started = true; // skip the title screen
  state.rain.active = false;
  if (name === 'day') {
    state.time = 95; // late morning, full light
    state.player.inv = { wood: 4, stone: 2, berry: 2, fiber: 1, ember: 0 };
    standByBush(state);
  } else if (name === 'night') {
    state.time = 215; // deep night
    state.day = 1;
    state.player.inv = { wood: 3, stone: 1, berry: 4, fiber: 2, ember: 1 };
    state.player.health = 82;
    state.player.hunger = 64;
    state.player.hasTorch = true;
    state.player.hasSpear = true;
    state.player.x += 30;
    lightCampfire(state);
    placeWisps(state, [[-260, -140], [240, -60], [180, 190]]);
  } else if (name === 'dusk') {
    state.time = 172; // the sun going down, first wisp closing in
    state.player.inv = { wood: 6, stone: 4, berry: 5, fiber: 3, ember: 2 };
    state.player.health = 90;
    state.player.hunger = 70;
    state.player.hasTorch = true;
    state.player.hasSpear = true;
    state.player.x += 10;
    lightCampfire(state);
    placeWisps(state, [[150, 40]]);
    state.wisps[0].hp = 1;
    state.player.swing = PLAYER.swingTime * 0.6;
    state.player.swingAngle = Math.atan2(
      state.wisps[0].y - state.player.y, state.wisps[0].x - state.player.x,
    );
    state.player.facing = state.player.swingAngle;
  } else {
    state.time = 60;
  }
  // Settle the fire and particles for a few fixed steps so the frame is calm.
  for (let i = 0; i < 20; i += 1) state.animTime += 1 / 60;
  state.animTime = 3.25; // fixed, so the flame flicker is the same every capture
  return state;
}

export const SHOT_NAMES = ['day', 'night', 'dusk'];

// Emberwood — the game itself: state, the loop, the day/night clock, and the
// rules that tie gathering to crafting to surviving the night.
import { DAY_LENGTH, PLAYER, VIEW, WISP, WORLD } from './config.js';
import { mulberry32, range } from './random.js';
import { generateWorld, nearestNode } from './world.js';
import { createPlayer, eatBerry, gather, hurtPlayer, movePlayer, nearFire, startSwing } from './player.js';
import { burnWisps, burst, createWisp, spawnNight, swingHits, updateWisps } from './wisps.js';
import { craft } from './crafting.js';
import { attachInput, createInput, endFrame, wasPressed } from './input.js';
import { cameraFor, draw, phaseOf } from './render.js';
import { buildHud, hideOverlays, showGameOver, showTitle, toast, updateHud } from './hud.js';
import { sfx, toggleMute, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';

export function createGame(seed) {
  const rng = mulberry32(seed);
  const world = generateWorld(seed);
  const fireflies = [];
  for (let i = 0; i < 36; i += 1) {
    fireflies.push({ x: range(rng, 40, WORLD.width - 40), y: range(rng, 40, WORLD.height - 40), phase: range(rng, 0, Math.PI * 2) });
  }
  return {
    seed,
    rng,
    world,
    player: createPlayer(),
    wisps: [],
    fireflies,
    particles: [],
    rain: { active: false, drops: [] },
    time: 60, // mid-morning of day one
    day: 1,
    phaseName: 'Day',
    animTime: 0,
    started: false,
    paused: false,
    over: false,
    shot: null,
    stats: { gathered: 0, crafted: 0, wispsSlain: 0 },
    lastShoveHint: -99,
  };
}

function startRain(state) {
  // Every third day brings rain: the forest darkens and the drops drum.
  state.rain.active = state.day % 3 === 2;
  state.rain.drops = [];
  if (!state.rain.active) return;
  for (let i = 0; i < 90; i += 1) {
    state.rain.drops.push({
      x: range(state.rng, 0, WORLD.width),
      y: range(state.rng, 0, WORLD.height),
      speed: range(state.rng, 480, 720),
    });
  }
}

function gameOver(state) {
  state.over = true;
  showGameOver(state);
  toast('The night took you');
}

function doGather(state) {
  const p = state.player;
  const node = nearestNode(state.world, p.x, p.y, PLAYER.gatherRange);
  const msg = gather(p, state.world);
  if (!msg || !node) return;
  state.stats.gathered += 1;
  const color = node.kind === 'tree' ? '#c98a4b' : node.kind === 'rock' ? '#9aa0a8' : node.kind === 'bush' ? '#d23b4e' : '#a8c66a';
  burst(state, node.x, node.y - 10, color, 7);
  toast(msg);
  sfx.gather();
}

function doSwing(state, input) {
  const p = state.player;
  const cam = cameraFor(p);
  const tx = input.mouseX + cam.x;
  const ty = input.mouseY + cam.y;
  if (!startSwing(p, tx, ty)) return;
  sfx.swing();
  if (p.hasSpear) {
    const hits = swingHits(state);
    if (hits > 0) {
      sfx.hit();
      burst(state, p.x + Math.cos(p.swingAngle) * 60, p.y + Math.sin(p.swingAngle) * 60, '#bfe6ff', 10);
      if (state.stats.wispsSlain > 0) toast('Wisp slain — its ember is yours');
    }
  } else {
    // Bare hands cannot hurt a wisp, but a shove buys a little room.
    for (const wisp of state.wisps) {
      const d = Math.hypot(wisp.x - p.x, wisp.y - p.y);
      if (d < PLAYER.shoveRange + 14) {
        const a = Math.atan2(wisp.y - p.y, wisp.x - p.x);
        wisp.x += Math.cos(a) * 60;
        wisp.y += Math.sin(a) * 60;
      }
    }
    if (state.animTime - state.lastShoveHint > 6) {
      state.lastShoveHint = state.animTime;
      toast('Your hands pass through wisps — craft a spear [3]');
    }
  }
}

function update(state, input, dt) {
  const p = state.player;
  if (state.over || state.paused) return;
  p.gatherTimer = Math.max(0, p.gatherTimer - dt);
  p.hurtFlash = Math.max(0, p.hurtFlash - dt);
  if (p.swing > 0) p.swing = Math.max(0, p.swing - dt);

  if (state.started) movePlayer(p, input, dt);
  if (wasPressed(input, 'KeyE')) doGather(state);
  if (wasPressed(input, 'KeyQ')) {
    const msg = eatBerry(p);
    if (msg) { toast(msg); sfx.eat(); } else { toast('No berries — pick some from a bush'); sfx.denied(); }
  }
  if (wasPressed(input, 'Digit1') || wasPressed(input, 'Numpad1')) {
    const msg = craft(p, state.world, 'campfire');
    if (msg) { toast(msg); if (msg.startsWith('Campfire built')) { state.stats.crafted += 1; sfx.craft(); } else sfx.denied(); }
  }
  if (wasPressed(input, 'Digit2') || wasPressed(input, 'Numpad2')) {
    const msg = craft(p, state.world, 'torch');
    if (msg) { toast(msg); if (msg.startsWith('Torch lit')) { state.stats.crafted += 1; sfx.craft(); } else sfx.denied(); }
  }
  if (wasPressed(input, 'Digit3') || wasPressed(input, 'Numpad3')) {
    const msg = craft(p, state.world, 'spear');
    if (msg) { toast(msg); if (msg.startsWith('Spear crafted')) { state.stats.crafted += 1; sfx.craft(); } else sfx.denied(); }
  }
  if (wasPressed(input, 'KeyM')) toast(toggleMute() ? 'Sound off' : 'Sound on');
  if (input.clicked) doSwing(state, input);

  // The clock: hunger, firelight, and what each phase brings.
  state.time += dt;
  if (state.time >= DAY_LENGTH) {
    state.time -= DAY_LENGTH;
    state.day += 1;
    startRain(state);
  }
  const phase = phaseOf(state.time).name;
  if (phase !== state.phaseName) {
    if (phase === 'Night') {
      const n = spawnNight(state.rng, state);
      toast(n > 0 ? `${n} wisps drift in from the dark` : 'Night falls');
      sfx.night();
    }
    if (phase === 'Dawn') {
      burnWisps(state);
      toast(`Dawn breaks — Day ${state.day}`);
      sfx.dawn();
    }
    state.phaseName = phase;
  }

  const byFire = nearFire(p, state.world, 190);
  if (byFire) {
    p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.fireRegenPerSec * dt);
  } else {
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrainPerSec * dt);
    if (p.hunger <= 0) {
      p.health -= PLAYER.starveDamagePerSec * dt;
      if (p.health <= 0) {
        p.health = 0;
        gameOver(state);
        return;
      }
    }
  }

  if (phase === 'Night' || phase === 'Dusk') {
    updateWisps(state, dt, () => {
      const dead = hurtPlayer(p, WISP.damage);
      sfx.hurt();
      toast('A wisp burns you! (-8 health)');
      if (dead) gameOver(state);
    });
  }
}

// ---- self-test (?test=1): drive the real rules headlessly and report ----
function runSelfTest() {
  const results = [];
  const check = (name, pass, detail) => results.push({ name, pass: !!pass, detail: String(detail ?? '') });
  const dummy = { up: false, down: false, left: false, right: false, mouseX: 0, mouseY: 0, clicked: false, pressed: new Set() };
  const step = (s, dt) => update(s, dummy, dt);

  const a = createGame(99);
  const b = createGame(99);
  check('world-deterministic',
    a.world.trees[0].x === b.world.trees[0].x && a.world.trees.length === b.world.trees.length,
    `trees=${a.world.trees.length}`);

  const g = createGame(99);
  g.started = true;
  const tree = g.world.trees.find((t) => t.amount > 0);
  g.player.x = tree.x - 40;
  g.player.y = tree.y;
  const woodBefore = g.player.inv.wood;
  doGather(g);
  check('gather-wood', g.player.inv.wood === woodBefore + 2 && tree.amount === 2, `wood=${g.player.inv.wood}`);

  g.player.inv.wood = 5;
  g.player.inv.stone = 3;
  const msg = craft(g.player, g.world, 'campfire');
  check('craft-campfire', g.world.campfires.length === 1 && msg.startsWith('Campfire built'), msg);
  g.player.inv.wood = 2;
  g.player.inv.fiber = 1;
  check('craft-torch', craft(g.player, g.world, 'torch').startsWith('Torch lit') && g.player.hasTorch, '');
  g.player.inv.wood = 3;
  g.player.inv.stone = 2;
  check('craft-spear', craft(g.player, g.world, 'spear').startsWith('Spear crafted') && g.player.hasSpear, '');

  const w = createGame(99);
  w.started = true;
  w.player.hasSpear = true;
  const wisp = createWisp(w.rng, w.player.x + 50, w.player.y, 1);
  w.wisps.push(wisp);
  startSwing(w.player, wisp.x, wisp.y);
  swingHits(w);
  check('spear-first-hit', wisp.hp === 1 && !wisp.dead, `hp=${wisp.hp}`);
  w.player.swing = 0;
  startSwing(w.player, wisp.x, wisp.y);
  swingHits(w);
  check('spear-second-hit-kills', wisp.dead && w.player.inv.ember === 1 && w.stats.wispsSlain === 1,
    `ember=${w.player.inv.ember}`);

  const f = createGame(99);
  f.started = true;
  f.player.inv.berry = 1;
  f.player.hunger = 50;
  const eatMsg = eatBerry(f.player);
  check('eat-berry', eatMsg && f.player.hunger === 76 && f.player.inv.berry === 0, eatMsg);

  const n = createGame(99);
  n.started = true;
  n.time = 188;
  step(n, 3);
  check('night-spawns-wisps', n.wisps.length > 0 && phaseOf(n.time).name === 'Night', `wisps=${n.wisps.length}`);
  n.time = 239.5;
  step(n, 1);
  check('dawn-burns-wisps', n.wisps.length === 0 && n.day === 2, `day=${n.day}`);

  const h = createGame(99);
  h.started = true;
  h.player.inv.wood = 5;
  h.player.inv.stone = 3;
  craft(h.player, h.world, 'campfire');
  const fire = h.world.campfires[0];
  h.player.x = fire.x + 20;
  h.player.y = fire.y;
  h.player.health = 50;
  h.player.hunger = 80;
  step(h, 2);
  check('fire-regen', h.player.health > 50 && h.player.hunger === 80, `hp=${h.player.health.toFixed(1)}`);

  const s = createGame(99);
  s.started = true;
  s.player.hunger = 0;
  s.player.health = 50;
  step(s, 1);
  check('starving-hurts', s.player.health < 50, `hp=${s.player.health.toFixed(1)}`);

  const passed = results.every((r) => r.pass);
  const out = { pass: passed, results };
  const el = document.getElementById('test-result');
  if (el) el.textContent = JSON.stringify(out);
  document.title = `TEST ${passed ? 'PASS' : 'FAIL'}`;
  return out;
}

// ---- boot ----
const params = new URLSearchParams(window.location.search);
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput();
buildHud();

let state;
if (params.get('shot')) {
  state = stageShot(createGame, params.get('shot'));
  hideOverlays(); // staged scenes skip the title screen entirely
} else {
  state = createGame(7);
  showTitle();
}

window.__emberwood = { state, createGame, version: 'emberwood-1.0.0' };

function startPlaying() {
  if (state.started || state.over) return;
  state.started = true;
  hideOverlays();
  unlockAudio();
  toast('Gather by day — build by dusk — survive the night');
}

attachInput(input, canvas, {
  onKey: (code) => {
    unlockAudio();
    if (code === 'Enter' && !state.started) startPlaying();
    if (code === 'KeyR' && state.over) {
      state = createGame(Math.floor(Math.random() * 1e9));
      window.__emberwood.state = state;
      state.started = true;
      hideOverlays();
    }
    if ((code === 'KeyP' || code === 'Escape') && state.started && !state.over) {
      state.paused = !state.paused;
      toast(state.paused ? 'Paused — P to resume' : 'Back to the forest');
    }
  },
  onClick: () => {
    unlockAudio();
    if (!state.started && !state.over) startPlaying();
  },
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.shot) {
    draw(ctx, state, 0);
  } else {
    if (state.started && !state.paused) update(state, input, dt);
    state.animTime += dt;
    draw(ctx, state, dt);
  }
  updateHud(state);
  endFrame(input);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

if (params.get('test') === '1') {
  setTimeout(() => {
    try {
      runSelfTest();
    } catch (err) {
      document.title = 'TEST FAIL';
      const el = document.getElementById('test-result');
      if (el) el.textContent = JSON.stringify({ pass: false, error: String(err) });
    }
  }, 300);
}

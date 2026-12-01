// Emberwood — everything the eye sees. One canvas, drawn in layers: ground,
// the forest, the player and the night's wisps, then the dark itself, cut open
// by firelight. No images ship with the game; every tree and flame is drawn.
import { CAMPFIRE, DAY_LENGTH, PHASES, PLAYER, TORCH, VIEW, WORLD } from './config.js';
import { clamp } from './random.js';

/** Which part of the day `t` (seconds into the day) is, and how dark it is. */
export function phaseOf(t) {
  if (t < PHASES.dawn[1]) {
    const k = t / (PHASES.dawn[1] - PHASES.dawn[0]);
    return { name: 'Dawn', darkness: 0.34 - 0.26 * k, tint: '255,190,110' };
  }
  if (t < PHASES.day[1]) return { name: 'Day', darkness: 0.05, tint: '255,240,200' };
  if (t < PHASES.dusk[1]) {
    const k = (t - PHASES.dusk[0]) / (PHASES.dusk[1] - PHASES.dusk[0]);
    return { name: 'Dusk', darkness: 0.12 + 0.38 * k, tint: '255,140,60' };
  }
  return { name: 'Night', darkness: 0.62, tint: '90,120,200' };
}

/** Top-left of the camera that keeps the player centred, clamped to the world. */
export function cameraFor(player) {
  return {
    x: clamp(player.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(player.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, state, cam) {
  ctx.fillStyle = '#55763a';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Mown patches of darker grass, so the ground is not one flat colour.
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (const leaf of state.world.leaves) {
    const x = leaf.x - cam.x;
    const y = leaf.y - cam.y;
    if (x < -20 || x > VIEW.width + 20 || y < -20 || y > VIEW.height + 20) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(leaf.rot);
    ctx.fillStyle = leaf.color;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(-5, -2, 10, 4);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  for (const f of state.world.flowers) {
    const x = f.x - cam.x;
    const y = f.y - cam.y;
    if (x < -10 || x > VIEW.width + 10 || y < -10 || y > VIEW.height + 10) continue;
    ctx.fillStyle = f.color;
    circle(ctx, x, y, 2.5);
    ctx.fillStyle = '#3d6b2a';
    ctx.fillRect(x - 0.5, y + 2, 1, 5);
  }
}

function drawTree(ctx, tree, cam, animTime) {
  const x = tree.x - cam.x;
  const y = tree.y - cam.y;
  if (x < -60 || x > VIEW.width + 60 || y < -70 || y > VIEW.height + 60) return;
  const sway = Math.sin(animTime * 0.9 + tree.sway) * 2;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 6, tree.radius, tree.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trunk.
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(x - 4, y - 6, 8, 16);
  // Canopy, three stacked puffs; a spent tree is bare.
  if (tree.amount > 0) {
    ctx.fillStyle = tree.color;
    circle(ctx, x + sway, y - 26, tree.radius * 0.72);
    circle(ctx, x - tree.radius * 0.42 + sway, y - 12, tree.radius * 0.5);
    circle(ctx, x + tree.radius * 0.42 + sway, y - 12, tree.radius * 0.5);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    circle(ctx, x - 6 + sway, y - 30, tree.radius * 0.3);
  } else {
    ctx.strokeStyle = '#5a3d24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x - 8, y - 30);
    ctx.moveTo(x, y - 6);
    ctx.lineTo(x + 9, y - 34);
    ctx.stroke();
  }
}

function drawRock(ctx, rock, cam) {
  const x = rock.x - cam.x;
  const y = rock.y - cam.y;
  if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) return;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 5, rock.radius, rock.radius * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = rock.amount > 0 ? rock.shade : '#6e7278';
  ctx.beginPath();
  ctx.moveTo(x - rock.radius, y + 4);
  ctx.lineTo(x - rock.radius * 0.6, y - rock.radius * 0.7);
  ctx.lineTo(x + rock.radius * 0.5, y - rock.radius * 0.85);
  ctx.lineTo(x + rock.radius, y + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(x - rock.radius * 0.6, y - rock.radius * 0.7);
  ctx.lineTo(x + rock.radius * 0.1, y - rock.radius * 0.9);
  ctx.lineTo(x + rock.radius * 0.5, y - rock.radius * 0.85);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, bush, cam) {
  const x = bush.x - cam.x;
  const y = bush.y - cam.y;
  if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) return;
  ctx.fillStyle = '#2f5d23';
  circle(ctx, x, y, bush.radius);
  circle(ctx, x - bush.radius * 0.55, y + 3, bush.radius * 0.6);
  circle(ctx, x + bush.radius * 0.55, y + 3, bush.radius * 0.6);
  ctx.fillStyle = '#3c7030';
  circle(ctx, x, y - 3, bush.radius * 0.6);
  // Berries left on the bush.
  ctx.fillStyle = '#d23b4e';
  for (let i = 0; i < bush.berries; i += 1) {
    const a = (i / Math.max(1, bush.berries)) * Math.PI * 2 + 0.6;
    circle(ctx, x + Math.cos(a) * bush.radius * 0.55, y + Math.sin(a) * bush.radius * 0.4, 3);
  }
}

function drawGrassTuft(ctx, tuft, cam) {
  const x = tuft.x - cam.x;
  const y = tuft.y - cam.y;
  if (x < -20 || x > VIEW.width + 20 || y < -20 || y > VIEW.height + 20) return;
  if (tuft.amount <= 0) return;
  ctx.strokeStyle = '#7fae4e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = -1; i <= 1; i += 1) {
    ctx.moveTo(x + i * 4, y + 4);
    ctx.quadraticCurveTo(x + i * 5 + tuft.lean * 8, y - 6, x + i * 6 + tuft.lean * 12, y - 10);
  }
  ctx.stroke();
}

function drawCampfire(ctx, fire, cam, animTime) {
  const x = fire.x - cam.x;
  const y = fire.y - cam.y;
  if (x < -260 || x > VIEW.width + 260 || y < -260 || y > VIEW.height + 260) return;
  const flick = Math.sin(animTime * 9 + fire.x) * 0.5 + Math.sin(animTime * 13.7) * 0.5;
  // Stone ring.
  ctx.fillStyle = '#8d9299';
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    circle(ctx, x + Math.cos(a) * 20, y + Math.sin(a) * 14, 5);
  }
  // Logs.
  ctx.strokeStyle = '#5a3d24';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 4);
  ctx.lineTo(x + 12, y - 4);
  ctx.moveTo(x - 12, y - 4);
  ctx.lineTo(x + 12, y + 4);
  ctx.stroke();
  // Flame: three tongues that flicker with time.
  const flame = (r, color, h) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.quadraticCurveTo(x - r * 0.4, y - h - flick * 3, x + flick * 2, y - h * 1.5 - flick * 4);
    ctx.quadraticCurveTo(x + r * 0.4, y - h - flick * 3, x + r, y);
    ctx.closePath();
    ctx.fill();
  };
  flame(13, '#e8641c', 26);
  flame(9, '#f2a541', 20);
  flame(5, '#ffe08a', 13);
  // Embers rising.
  ctx.fillStyle = '#ffb347';
  for (let i = 0; i < 3; i += 1) {
    const p = ((animTime * 0.6 + i / 3) % 1);
    circle(ctx, x + Math.sin(i * 7 + animTime) * 8, y - 12 - p * 42, 2 * (1 - p) + 0.5);
  }
}

function drawPlayer(ctx, player, cam, animTime) {
  const x = player.x - cam.x;
  const y = player.y - cam.y;
  const bob = player.moving ? Math.sin(player.steps * 0.09) * 2 : Math.sin(animTime * 2) * 0.8;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#2e6f6a';
  ctx.beginPath();
  ctx.moveTo(x, y - 16 + bob);
  ctx.quadraticCurveTo(x + 13, y - 6 + bob, x + 10, y + 12);
  ctx.lineTo(x - 10, y + 12);
  ctx.quadraticCurveTo(x - 13, y - 6 + bob, x, y - 16 + bob);
  ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#27605b';
  circle(ctx, x, y - 12 + bob, 9);
  ctx.fillStyle = '#f2c89b';
  circle(ctx, x + Math.cos(player.facing) * 3, y - 11 + bob + Math.sin(player.facing) * 2, 5.5);
  // Satchel.
  ctx.fillStyle = '#8a5a2b';
  ctx.fillRect(x - 12, y - 2 + bob, 6, 8);
  // Spear in hand, when crafted.
  if (player.hasSpear) {
    const a = player.swing > 0 ? player.swingAngle : player.facing;
    ctx.strokeStyle = '#7a5a34';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 6, y + Math.sin(a) * 6);
    ctx.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 36, y + Math.sin(a) * 36);
    ctx.lineTo(x + Math.cos(a + 2.6) * 30, y + Math.sin(a + 2.6) * 30);
    ctx.lineTo(x + Math.cos(a - 2.6) * 30, y + Math.sin(a - 2.6) * 30);
    ctx.closePath();
    ctx.fill();
  }
  // Swing arc.
  if (player.swing > 0) {
    const k = 1 - player.swing / PLAYER.swingTime;
    const a0 = player.swingAngle - PLAYER.swingArc / 2 + k * PLAYER.swingArc;
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - k)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, PLAYER.swingRange * 0.7, a0, a0 + 0.5);
    ctx.stroke();
  }
}

function drawWisp(ctx, wisp, cam, animTime) {
  const x = wisp.x - cam.x;
  const y = wisp.y - cam.y;
  if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
  const pulse = 1 + Math.sin(animTime * 5 + wisp.phase) * 0.15;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 30 * pulse);
  glow.addColorStop(0, 'rgba(170,220,255,0.75)');
  glow.addColorStop(1, 'rgba(120,170,255,0)');
  ctx.fillStyle = glow;
  circle(ctx, x, y, 30 * pulse);
  // Tail.
  ctx.strokeStyle = 'rgba(190,225,255,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y);
  const tail = Math.sin(animTime * 3 + wisp.phase) * 8;
  ctx.quadraticCurveTo(x - 14, y + 10 + tail, x - 22, y + 22);
  ctx.stroke();
  // Body and eyes.
  ctx.fillStyle = wisp.hitFlash > 0 ? '#ffffff' : '#cfe9ff';
  circle(ctx, x, y, 11 * pulse);
  ctx.fillStyle = '#1d2f45';
  circle(ctx, x - 4, y - 2, 2);
  circle(ctx, x + 4, y - 2, 2);
}

function drawParticles(ctx, state, cam, dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 40 * dt;
    if (p.life <= 0) continue;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    circle(ctx, p.x - cam.x, p.y - cam.y, p.size);
  }
  ctx.globalAlpha = 1;
  state.particles = state.particles.filter((p) => p.life > 0);
}

function drawRain(ctx, state, cam, dt) {
  if (!state.rain.active) return;
  ctx.strokeStyle = 'rgba(180,200,230,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const drop of state.rain.drops) {
    drop.y += drop.speed * dt;
    drop.x -= drop.speed * 0.2 * dt;
    if (drop.y > WORLD.height) {
      drop.y = cam.y - 20;
      drop.x = cam.x + Math.random() * VIEW.width;
    }
    const x = drop.x - cam.x;
    const y = drop.y - cam.y;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + 12);
  }
  ctx.stroke();
}

function drawFireflies(ctx, state, cam, animTime) {
  if (phaseOf(state.time).name !== 'Night' && phaseOf(state.time).name !== 'Dusk') return;
  for (const f of state.fireflies) {
    const x = f.x - cam.x;
    const y = f.y - cam.y;
    if (x < -10 || x > VIEW.width + 10 || y < -10 || y > VIEW.height + 10) continue;
    const glow = 0.35 + 0.35 * Math.sin(animTime * 2 + f.phase);
    ctx.fillStyle = `rgba(220,255,150,${glow.toFixed(2)})`;
    circle(ctx, x + Math.sin(animTime * 0.7 + f.phase) * 10, y + Math.cos(animTime * 0.9 + f.phase) * 8, 2.2);
  }
}

/** Paint one frame of the game. `dt` advances particles and rain. */
export function draw(ctx, state, dt) {
  const cam = cameraFor(state.player);
  const phase = phaseOf(state.time);
  drawGround(ctx, state, cam);
  for (const tuft of state.world.grass) drawGrassTuft(ctx, tuft, cam);
  // Draw the world far-to-near so nearer things overlap farther ones.
  const drawables = [];
  for (const t of state.world.trees) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, cam, state.animTime) });
  for (const r of state.world.rocks) drawables.push({ y: r.y, fn: () => drawRock(ctx, r, cam) });
  for (const b of state.world.bushes) drawables.push({ y: b.y, fn: () => drawBush(ctx, b, cam) });
  for (const f of state.world.campfires) drawables.push({ y: f.y, fn: () => drawCampfire(ctx, f, cam, state.animTime) });
  for (const w of state.wisps) drawables.push({ y: w.y, fn: () => drawWisp(ctx, w, cam, state.animTime) });
  drawables.push({ y: state.player.y, fn: () => drawPlayer(ctx, state.player, cam, state.animTime) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();
  drawParticles(ctx, state, cam, dt);
  drawFireflies(ctx, state, cam, state.animTime);
  drawRain(ctx, state, cam, dt);

  // The dark itself, then the light that cuts it open.
  if (phase.darkness > 0.02) {
    ctx.fillStyle = `rgba(10,16,40,${phase.darkness.toFixed(2)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    if (phase.name === 'Dusk') {
      ctx.fillStyle = 'rgba(255,110,40,0.08)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
  }
  const lights = [];
  for (const f of state.world.campfires) lights.push({ x: f.x - cam.x, y: f.y - cam.y, r: CAMPFIRE.lightRadius, warm: 1 });
  if (state.player.hasTorch) lights.push({ x: state.player.x - cam.x, y: state.player.y - cam.y, r: TORCH.lightRadius, warm: 0.8 });
  if (phase.darkness > 0.25) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const g = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
      g.addColorStop(0, `rgba(255,170,70,${(0.34 * l.warm).toFixed(2)})`);
      g.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = g;
      circle(ctx, l.x, l.y, l.r);
    }
    ctx.restore();
  }
  // Vignette, and the red flash of a fresh wound.
  const vg = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.45, VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.85);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  if (state.player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(200,30,30,${(state.player.hurtFlash * 0.5).toFixed(2)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

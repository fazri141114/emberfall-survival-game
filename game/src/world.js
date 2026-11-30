// Emberfall — world.js
// The island itself: terrain decoration, gatherable resources (trees, rocks,
// berry bushes), campfires the player builds, and the ambient particles
// (embers, leaves, rain). The world never draws anything; render.js does.
import { CFG } from './config.js';
import { makeRng, randRange, randInt, pickOne, clamp } from './random.js';

// One island, generated from a seed. Resources keep their own hit points so
// gathering can wear a tree or a rock down, and bushes regrow their berries.
export function createWorld(seed) {
  const rng = makeRng(seed);
  const w = { seed, trees: [], rocks: [], bushes: [], fires: [], wolves: [], particles: [], tufts: [], flowers: [], rain: 0, rainTimer: 40 + rng() * 50, time: 0 };
  const cx = CFG.worldW / 2;
  const cy = CFG.worldH / 2;

  // Scatter trees in loose groves, keeping the middle clearing open for the
  // player's first campfire.
  for (let i = 0; i < 90; i++) {
    const a = rng() * Math.PI * 2;
    const r = 180 + Math.pow(rng(), 0.7) * 850;
    const x = clamp(cx + Math.cos(a) * r, 90, CFG.worldW - 90);
    const y = clamp(cy + Math.sin(a) * r * 0.62, 90, CFG.worldH - 90);
    if (Math.hypot(x - cx, y - cy) < 190) continue;
    w.trees.push({ x, y, hits: CFG.treeHits, maxHits: CFG.treeHits, sway: rng() * Math.PI * 2, kind: pickOne(rng, ['pine', 'pine', 'oak']) });
  }
  // Rocks hug the shore and the north ridge.
  for (let i = 0; i < 42; i++) {
    const edge = rng();
    let x;
    let y;
    if (edge < 0.5) { x = randRange(rng, 90, CFG.worldW - 90); y = randRange(rng, 90, 260); }
    else { x = rng() < 0.5 ? randRange(rng, 90, 260) : randRange(rng, CFG.worldW - 260, CFG.worldW - 90); y = randRange(rng, 90, CFG.worldH - 90); }
    w.rocks.push({ x, y, hits: CFG.rockHits, maxHits: CFG.rockHits, size: randRange(rng, 16, 30) });
  }
  // Berry bushes cluster near the groves.
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2;
    const r = 240 + rng() * 700;
    const x = clamp(cx + Math.cos(a) * r, 100, CFG.worldW - 100);
    const y = clamp(cy + Math.sin(a) * r * 0.6, 100, CFG.worldH - 100);
    w.bushes.push({ x, y, berries: CFG.bushBerries, regrow: 0 });
  }
  // Grass tufts and wildflowers for texture; purely decorative.
  for (let i = 0; i < 320; i++) {
    w.tufts.push({ x: randRange(rng, 60, CFG.worldW - 60), y: randRange(rng, 60, CFG.worldH - 60), s: randRange(rng, 0.6, 1.4), ph: rng() * 6 });
  }
  for (let i = 0; i < 60; i++) {
    w.flowers.push({ x: randRange(rng, 80, CFG.worldW - 80), y: randRange(rng, 80, CFG.worldH - 80), c: pickOne(rng, ['#e86a7a', '#f2c14e', '#c9a7eb', '#ffffff']) });
  }
  return w;
}

export function addFire(world, x, y) {
  world.fires.push({ x, y, fuel: 9999, flame: 0 });
}

export function nearestFire(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const f of world.fires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) { bestD = d; best = f; }
  }
  return best ? { fire: best, d: bestD } : null;
}

export function nearestResource(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const t of world.trees) {
    const d = Math.hypot(t.x - x, t.y - y);
    if (d < bestD) { bestD = d; best = { kind: 'tree', node: t, d }; }
  }
  for (const r of world.rocks) {
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < bestD) { bestD = d; best = { kind: 'rock', node: r, d }; }
  }
  for (const b of world.bushes) {
    if (b.berries <= 0) continue;
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < bestD) { bestD = d; best = { kind: 'bush', node: b, d }; }
  }
  return best;
}

export function spawnParticles(world, x, y, kind, n) {
  for (let i = 0; i < n; i++) {
    world.particles.push({
      x, y,
      vx: randRange(Math.random, -40, 40),
      vy: randRange(Math.random, -70, -10),
      life: randRange(Math.random, 0.4, 0.9),
      maxLife: 0.9,
      kind,
      size: randRange(Math.random, 2, 5),
    });
  }
}

// Rain comes and goes on its own timer; the game loop calls this every frame.
export function updateWeather(world, dt, rng) {
  world.rainTimer -= dt;
  if (world.rainTimer <= 0) {
    world.rain = world.rain > 0 ? 0 : 1;
    world.rainTimer = world.rain > 0 ? randRange(rng, 25, 45) : randRange(rng, 50, 110);
  }
  // Bushes regrow berries over time.
  for (const b of world.bushes) {
    if (b.berries < CFG.bushBerries) {
      b.regrow += dt;
      if (b.regrow >= CFG.bushRegrowTime) { b.berries = CFG.bushBerries; b.regrow = 0; }
    }
  }
  // Particles age out.
  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) world.particles.splice(i, 1);
  }
  // Campfire flames flicker.
  for (const f of world.fires) f.flame += dt * 9;
}

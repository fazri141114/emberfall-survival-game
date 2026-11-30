// Emberfall — shots.js
// Screenshot staging: ?shot=day|gather|night|craft sets the game to a fixed,
// readable scene so the screenshots show the survival loop at its best —
// a campfire in daylight, gathering from a tree, wolves closing in at night,
// and the crafting panel. Used only for the entry's screenshots; the real
// game starts from the title screen.
import { CFG } from './config.js';
import { addFire } from './world.js';

export function applyShot(S, name) {
  const { world, player } = S;
  const cx = CFG.worldW / 2;
  const cy = CFG.worldH / 2;
  S.state = 'play';
  if (name === 'day') {
    S.day = 2;
    world.time = 0.28;
    world.rain = 0;
    player.x = cx + 60;
    player.y = cy + 40;
    player.hp = 96;
    player.hunger = 82;
    player.warmth = 94;
    player.wood = 8;
    player.stone = 5;
    player.berries = 4;
    player.hasTorch = true;
    player.hasSpear = false;
    addFire(world, cx - 40, cy + 90);
    world.trees.push({ x: cx + 260, y: cy - 120, hits: 3, maxHits: 3, sway: 0.5, kind: 'pine' });
    world.trees.push({ x: cx - 300, y: cy - 60, hits: 3, maxHits: 3, sway: 1.2, kind: 'oak' });
    S.messages.push({ text: 'Day 2 — the campfire is lit. Gather more before dusk.', at: S.elapsed });
  } else if (name === 'gather') {
    S.day = 1;
    world.time = 0.2;
    world.rain = 0;
    player.x = cx + 120;
    player.y = cy + 30;
    player.hp = 100;
    player.hunger = 74;
    player.warmth = 100;
    player.wood = 4;
    player.stone = 2;
    player.berries = 1;
    const tree = { x: cx + 168, y: cy + 12, hits: 2, maxHits: 3, sway: 0.2, kind: 'oak' };
    world.trees.push(tree);
    player.gatherTarget = tree;
    player.gatherKind = 'tree';
    player.gatherProgress = 0.35;
    player.dir = 0;
    world.bushes.push({ x: cx + 320, y: cy + 140, berries: 3, regrow: 0 });
    S.messages.push({ text: '+2 Wood — keep chopping, night is coming.', at: S.elapsed });
  } else if (name === 'night') {
    S.day = 3;
    world.time = 0.8;
    world.rain = 0;
    player.x = cx + 40;
    player.y = cy + 30;
    player.hp = 71;
    player.hunger = 58;
    player.warmth = 46;
    player.wood = 3;
    player.stone = 1;
    player.berries = 2;
    player.hasTorch = true;
    player.hasSpear = true;
    player.dir = -0.5;
    addFire(world, cx - 60, cy + 110);
    world.wolves.push({ x: cx + 220, y: cy - 40, hp: 30, state: 'chase', biteCooldown: 0, lungeT: 0, dir: Math.PI, seed: 1.5, growled: true });
    world.wolves.push({ x: cx + 280, y: cy + 120, hp: 18, state: 'chase', biteCooldown: 0, lungeT: 0, dir: Math.PI * 0.9, seed: 3.1, growled: true });
    world.wolves.push({ x: cx - 260, y: cy + 200, hp: 30, state: 'stalk', biteCooldown: 0, lungeT: 0, dir: 0, seed: 5.2, growled: true });
    S.messages.push({ text: 'Night 3 — ashwolves! Stay by the fire, spear ready.', at: S.elapsed });
  } else if (name === 'craft') {
    S.day = 2;
    world.time = 0.58;
    world.rain = 0;
    player.x = cx + 60;
    player.y = cy + 40;
    player.hp = 88;
    player.hunger = 66;
    player.warmth = 90;
    player.wood = 9;
    player.stone = 6;
    player.berries = 5;
    player.hasTorch = true;
    player.hasSpear = false;
    S.showCraft = true;
    addFire(world, cx - 40, cy + 90);
    S.messages.push({ text: 'Campfire built — now craft a spear (3) before dark.', at: S.elapsed });
  }
  // Center the camera on the player for the shot.
  S.cam.x = player.x - CFG.canvasW / 2;
  S.cam.y = player.y - CFG.canvasH / 2;
}

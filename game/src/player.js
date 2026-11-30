// Emberfall — player.js
// The survivor: movement, gathering (chop trees, mine rocks, pick berries),
// crafting (campfire, torch, spear), eating, and the melee swing. The player
// never touches the canvas; main.js passes it the world and the input.
import { CFG } from './config.js';
import { clamp, dist } from './random.js';
import { nearestResource, nearestFire, addFire, spawnParticles } from './world.js';
import { sfxChop, sfxPickup, sfxCraft, sfxEat, sfxFire } from './audio.js';

export function createPlayer(x, y) {
  return {
    x, y, dir: 0, moving: false, sprinting: false,
    hp: 100, hunger: 100, warmth: 100,
    wood: 0, stone: 0, berries: 2, pelts: 0,
    hasTorch: false, hasSpear: false,
    swingT: 0, swingCooldown: 0, hurtT: 0,
    gatherTarget: null, gatherProgress: 0,
    gatheredTotal: 0, craftedTotal: 0, kills: 0,
    aimX: x + 40, aimY: y,
  };
}

export function canAfford(player, recipe) {
  return player.wood >= recipe.wood && player.stone >= recipe.stone && player.berries >= recipe.berries;
}

export function payCost(player, recipe) {
  player.wood -= recipe.wood;
  player.stone -= recipe.stone;
  player.berries -= recipe.berries;
}

export function tryCraft(player, world, kind, addMessage) {
  const recipe = CFG.recipes[kind];
  if (!recipe) return false;
  if (kind === 'torch' && player.hasTorch) { addMessage('You already carry a torch.'); return false; }
  if (kind === 'spear' && player.hasSpear) { addMessage('You already carry a spear.'); return false; }
  if (!canAfford(player, recipe)) {
    addMessage('Not enough resources for ' + recipe.label + ' (' + recipe.wood + ' wood, ' + recipe.stone + ' stone).');
    return false;
  }
  payCost(player, recipe);
  player.craftedTotal++;
  if (kind === 'campfire') {
    addFire(world, player.x + Math.cos(player.dir) * 46, player.y + Math.sin(player.dir) * 46);
    sfxFire();
    addMessage('Campfire built — its warmth keeps the night away.');
  } else if (kind === 'torch') {
    player.hasTorch = true;
    addMessage('Torch crafted — light follows you into the dark.');
  } else {
    player.hasSpear = true;
    addMessage('Wooden spear crafted — wolves beware.');
  }
  sfxCraft();
  return true;
}

export function eatBerry(player, addMessage) {
  if (player.berries <= 0) { addMessage('No berries to eat. Pick some from a bush.'); return false; }
  if (player.hunger >= 100 && player.hp >= 100) { addMessage('Already full and healthy.'); return false; }
  player.berries--;
  player.hunger = clamp(player.hunger + CFG.berryHunger, 0, 100);
  player.hp = clamp(player.hp + CFG.berryHealth, 0, 100);
  sfxEat();
  addMessage('Ate a berry. (+' + CFG.berryHunger + ' hunger)');
  return true;
}

// One frame of the survivor: move, drain stats, gather, swing.
export function updatePlayer(player, world, input, cam, dt, addMessage) {
  if (player.hp <= 0) return;
  const mv = moveVec(input);
  player.sprinting = (input.keys.has('Shift')) && (mv.x !== 0 || mv.y !== 0);
  const speed = player.sprinting ? CFG.playerSprint : CFG.playerSpeed;
  if (mv.x !== 0 || mv.y !== 0) {
    player.moving = true;
    player.x = clamp(player.x + mv.x * speed * dt, 50, CFG.worldW - 50);
    player.y = clamp(player.y + mv.y * speed * dt, 50, CFG.worldH - 50);
    player.dir = Math.atan2(mv.y, mv.x);
  } else {
    player.moving = false;
  }
  // Aim follows the mouse (screen space -> world space).
  player.aimX = cam.x + input.mouseX;
  player.aimY = cam.y + input.mouseY;
  const aimD = dist(player.x, player.y, player.aimX, player.aimY);
  if (aimD > 8) player.dir = Math.atan2(player.aimY - player.y, player.aimX - player.x);

  // Survival drains.
  player.hunger = clamp(player.hunger - (player.sprinting ? CFG.hungerSprintDrain : CFG.hungerDrain) * dt, 0, 100);
  const near = nearestFire(world, player.x, player.y);
  const nearFire = near && near.d < CFG.fireLightRadius;
  if (world.rain > 0) {
    player.warmth = clamp(player.warmth - CFG.warmthRainDrain * dt, 0, 100);
  } else if (isNightTime(world)) {
    if (nearFire) player.warmth = clamp(player.warmth + CFG.warmthFireRegen * dt, 0, 100);
    else player.warmth = clamp(player.warmth - (player.hasTorch ? CFG.warmthNightDrain * 0.4 : CFG.warmthNightDrain) * dt, 0, 100);
  } else if (nearFire) {
    player.warmth = clamp(player.warmth + CFG.warmthFireRegen * dt, 0, 100);
  } else {
    player.warmth = clamp(player.warmth + 0.8 * dt, 0, 100);
  }
  if (player.hunger <= 0) player.hp = clamp(player.hp - CFG.healthStarveDrain * dt, 0, 100);
  if (player.warmth <= 0) player.hp = clamp(player.hp - CFG.healthFreezeDrain * dt, 0, 100);
  if (player.hunger > 60 && player.warmth > 60 && player.hp > 0 && player.hp < 100) {
    player.hp = clamp(player.hp + CFG.healthRegen * dt, 0, 100);
  }
  if (player.swingT > 0) player.swingT -= dt;
  if (player.swingCooldown > 0) player.swingCooldown -= dt;
  if (player.hurtT > 0) player.hurtT -= dt;

  // Gathering: hold E or click near a resource.
  const res = nearestResource(world, player.x, player.y);
  const wantGather = input.keys.has('e') || input.mouseDown;
  if (res && res.d < CFG.gatherRange && wantGather && player.swingCooldown <= 0) {
    if (player.gatherTarget !== res.node || player.gatherKind !== res.kind) {
      player.gatherTarget = res.node;
      player.gatherKind = res.kind;
      player.gatherProgress = 0;
    }
    player.gatherProgress += dt;
    if (player.gatherProgress >= CFG.gatherHitTime) {
      player.gatherProgress = 0;
      applyGatherHit(player, world, res, addMessage);
    }
  } else {
    player.gatherTarget = null;
    player.gatherProgress = 0;
  }

  // Melee swing on click, when nothing is in gather range.
  if (input.mouseClicked && (!res || res.d >= CFG.gatherRange) && player.swingCooldown <= 0) {
    player.swingT = 0.22;
    player.swingCooldown = CFG.attackCooldown;
    player.swingDidHit = false;
  }
}

function moveVec(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('a') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('d') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('w') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('s') || input.keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
  return { x, y };
}

function applyGatherHit(player, world, res, addMessage) {
  const node = res.node;
  if (res.kind === 'tree') {
    node.hits--;
    player.wood += CFG.treeWoodPerHit;
    player.gatheredTotal += CFG.treeWoodPerHit;
    sfxChop();
    spawnParticles(world, node.x, node.y - 20, 'leaf', 6);
    addMessage('+' + CFG.treeWoodPerHit + ' Wood');
    if (node.hits <= 0) {
      world.trees.splice(world.trees.indexOf(node), 1);
      spawnParticles(world, node.x, node.y, 'leaf', 16);
      addMessage('The tree comes down. +' + CFG.treeWoodPerHit + ' Wood');
    }
  } else if (res.kind === 'rock') {
    node.hits--;
    player.stone += CFG.rockStonePerHit;
    player.gatheredTotal += CFG.rockStonePerHit;
    sfxChop();
    spawnParticles(world, node.x, node.y - 10, 'chip', 6);
    addMessage('+' + CFG.rockStonePerHit + ' Stone');
    if (node.hits <= 0) {
      world.rocks.splice(world.rocks.indexOf(node), 1);
      spawnParticles(world, node.x, node.y, 'chip', 14);
    }
  } else if (res.kind === 'bush') {
    const take = Math.min(CFG.bushBerries, node.berries);
    node.berries -= take;
    player.berries += take;
    player.gatheredTotal += take;
    sfxPickup();
    spawnParticles(world, node.x, node.y - 8, 'berry', 8);
    addMessage('+' + take + ' Berries — press F to eat');
  }
}

export function isNightTime(world) {
  const t = world.time;
  return t >= 0.64 && t < 0.94;
}

export function hurtPlayer(player, dmg) {
  if (player.hp <= 0) return;
  player.hp = clamp(player.hp - dmg, 0, 100);
  player.hurtT = 0.4;
}

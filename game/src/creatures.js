// Emberfall — creatures.js
// The ashwolves: they prowl in from the dark at dusk, circle the survivor,
// and lunge when close. In daylight they slink away. A slain wolf leaves a
// pelt behind. Nothing here draws; render.js draws the wolves.
import { CFG } from './config.js';
import { clamp, dist, angleTo, randRange } from './random.js';
import { hurtPlayer } from './player.js';
import { sfxWolf, sfxWolfDie } from './audio.js';

export function wolfCountForNight(day) {
  return Math.min(CFG.wolvesMax, CFG.wolvesBase + Math.floor((day - 1) / 2) * CFG.wolvesPerTwoDays);
}

export function spawnWolves(world, player, day, rng) {
  const n = wolfCountForNight(day);
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2;
    const d = 620 + rng() * 260;
    world.wolves.push({
      x: clamp(player.x + Math.cos(a) * d, 60, CFG.worldW - 60),
      y: clamp(player.y + Math.sin(a) * d, 60, CFG.worldH - 60),
      hp: CFG.wolfHealth,
      state: 'stalk',
      biteCooldown: 0,
      lungeT: 0,
      dir: 0,
      seed: rng() * 10,
      growled: false,
    });
  }
  return n;
}

// One frame of wolf behaviour for every wolf on the island.
export function updateWolves(world, player, dt, time, addMessage) {
  const night = time >= 0.64 && time < 0.94;
  for (let i = world.wolves.length - 1; i >= 0; i--) {
    const w = world.wolves[i];
    const d = dist(w.x, w.y, player.x, player.y);
    if (w.biteCooldown > 0) w.biteCooldown -= dt;
    if (w.lungeT > 0) w.lungeT -= dt;
    if (!night) {
      // Daylight: the pack melts back into the treeline.
      const a = angleTo(player.x, player.y, w.x, w.y);
      w.x += Math.cos(a) * CFG.wolfSpeed * 1.2 * dt;
      w.y += Math.sin(a) * CFG.wolfSpeed * 1.2 * dt;
      w.dir = a;
      if (d > 900) { world.wolves.splice(i, 1); continue; }
    } else {
      if (!w.growled && d < 420) { w.growled = true; sfxWolf(); addMessage('A growl in the dark — an ashwolf is near!'); }
      if (w.state === 'stalk' && d < 260) w.state = 'chase';
      if (w.state === 'chase') {
        const a = angleTo(w.x, w.y, player.x, player.y);
        const wobble = Math.sin(time * 40 + w.seed) * 0.35;
        const speed = CFG.wolfSpeed * (d < 120 ? 1.35 : 1);
        w.x += Math.cos(a + wobble) * speed * dt;
        w.y += Math.sin(a + wobble) * speed * dt;
        w.dir = a;
        if (d < CFG.wolfBiteRange && w.biteCooldown <= 0) {
          w.biteCooldown = CFG.wolfBiteCooldown;
          w.lungeT = 0.25;
          hurtPlayer(player, CFG.wolfBiteDamage);
          addMessage('The ashwolf bites! -' + CFG.wolfBiteDamage + ' HP');
        }
      }
    }
    // The survivor's swing: an arc in front of the player.
    if (player.swingT > 0 && !player.swingDidHit) {
      const wd = dist(w.x, w.y, player.x, player.y);
      if (wd < CFG.attackRange + 14) {
        const wa = angleTo(player.x, player.y, w.x, w.y);
        let diff = Math.abs(wa - player.dir);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < CFG.attackArc) {
          const dmg = player.hasSpear ? CFG.spearDamage : CFG.attackDamage;
          w.hp -= dmg;
          player.swingDidHit = true;
          w.x += Math.cos(wa) * 26;
          w.y += Math.sin(wa) * 26;
          if (w.hp <= 0) {
            world.wolves.splice(i, 1);
            player.pelts++;
            player.kills++;
            sfxWolfDie();
            addMessage('Ashwolf slain! +1 Pelt');
          }
          continue;
        }
      }
    }
  }
}

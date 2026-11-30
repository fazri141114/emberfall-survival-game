// Emberfall — render.js
// Everything the eye sees: the island terrain, trees, rocks, bushes, the
// campfire's glow, the survivor, the ashwolves, the day/night light, the rain,
// and the HUD (health / hunger / warmth, inventory, day and clock, crafting
// panel, toasts, title and game-over screens). Pure drawing: it reads state
// and never changes it.
import { CFG, daylightAt, phaseNameAt, clockAt } from './config.js';
import { clamp, lerp } from './random.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, icon) {
  ctx.fillStyle = 'rgba(12,16,12,0.72)';
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();
  ctx.fillStyle = '#20261f';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = fill;
  if (frac > 0.01) { roundRect(ctx, x, y, Math.max(6, w * frac), h, 4); ctx.fill(); }
  ctx.fillStyle = '#f5efdd';
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(icon + ' ' + label, x + 8, y + h / 2 + 0.5);
}

export function drawGame(ctx, S) {
  const { world, player, cam } = S;
  const W = CFG.canvasW;
  const H = CFG.canvasH;
  const t = world.time;
  const dl = daylightAt(t);
  const night = dl < 0.35;

  // Sky-tinted ground base.
  const ground = night ? '#1d2b1e' : lerpColor('#7da65c', '#a8bf6a', clamp(dl, 0, 1));
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

  drawTerrain(ctx, world, dl);
  for (const b of world.bushes) drawBush(ctx, b, world.time);
  for (const r of world.rocks) drawRock(ctx, r);
  for (const f of world.fires) drawFire(ctx, f, dl);
  // Trees and actors sort roughly by y so nearer things overlap.
  const actors = [];
  for (const tr of world.trees) actors.push({ y: tr.y, f: () => drawTree(ctx, tr, world.time) });
  for (const w of world.wolves) actors.push({ y: w.y, f: () => drawWolf(ctx, w, night) });
  actors.push({ y: player.y, f: () => drawPlayer(ctx, player, world.time) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.f();
  drawParticles(ctx, world);
  ctx.restore();

  drawNightOverlay(ctx, S, dl);
  if (world.rain > 0) drawRain(ctx, world.time);
  drawHUD(ctx, S);
  if (S.showCraft) drawCraftPanel(ctx, player);
  drawToasts(ctx, S);
  if (S.state === 'title') drawTitle(ctx, S);
  if (S.state === 'over') drawGameOver(ctx, S);
  if (player.hurtT > 0) {
    ctx.fillStyle = 'rgba(200,30,20,' + (player.hurtT * 0.45).toFixed(3) + ')';
    ctx.fillRect(0, 0, W, H);
  }
}

function lerpColor(a, b, t) {
  const pa = [parseInt(a.slice(1, 3), 16), parseInt(a.slice(3, 5), 16), parseInt(a.slice(5, 7), 16)];
  const pb = [parseInt(b.slice(1, 3), 16), parseInt(b.slice(3, 5), 16), parseInt(b.slice(5, 7), 16)];
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
}

function drawTerrain(ctx, world, dl) {
  // Shore: sand ring, then a darker forest floor near the edges.
  ctx.fillStyle = nightShade('#c9b078', dl);
  ctx.beginPath();
  ctx.ellipse(CFG.worldW / 2, CFG.worldH / 2, CFG.worldW / 2 - 30, CFG.worldH / 2 - 30, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = nightShade('#8aa864', dl);
  ctx.beginPath();
  ctx.ellipse(CFG.worldW / 2, CFG.worldH / 2, CFG.worldW / 2 - 110, CFG.worldH / 2 - 100, 0, 0, Math.PI * 2);
  ctx.fill();
  // Dirt clearing at the island's heart, where the survivor wakes.
  ctx.fillStyle = nightShade('#a5875e', dl);
  ctx.beginPath();
  ctx.ellipse(CFG.worldW / 2, CFG.worldH / 2, 210, 150, 0, 0, Math.PI * 2);
  ctx.fill();
  // Grass tufts and flowers.
  for (const tu of world.tufts) {
    ctx.strokeStyle = nightShade('#5d8a44', dl);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tu.x, tu.y);
    ctx.lineTo(tu.x - 3 * tu.s, tu.y - 8 * tu.s);
    ctx.moveTo(tu.x + 2, tu.y);
    ctx.lineTo(tu.x + 2 * tu.s, tu.y - 9 * tu.s);
    ctx.stroke();
  }
  for (const fl of world.flowers) {
    ctx.fillStyle = fl.c;
    ctx.beginPath();
    ctx.arc(fl.x, fl.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Water beyond the shore.
  ctx.fillStyle = nightShade('#3f6d8e', dl);
  ctx.fillRect(-200, -200, CFG.worldW + 400, 130);
  ctx.fillRect(-200, CFG.worldH + 70, CFG.worldW + 400, 130);
  ctx.fillRect(-200, -200, 130, CFG.worldH + 400);
  ctx.fillRect(CFG.worldW + 70, -200, 130, CFG.worldH + 400);
}

function nightShade(hex, dl) {
  const f = 0.45 + 0.55 * dl;
  const r = Math.round(parseInt(hex.slice(1, 3), 16) * f);
  const g = Math.round(parseInt(hex.slice(3, 5), 16) * f);
  const b = Math.round(parseInt(hex.slice(5, 7), 16) * f);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function drawTree(ctx, tr, time) {
  const sway = Math.sin(time * 2 + tr.sway) * 2;
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(tr.x - 4, tr.y - 8, 8, 22);
  if (tr.kind === 'pine') {
    ctx.fillStyle = '#2c5d33';
    ctx.beginPath();
    ctx.moveTo(tr.x + sway - 26, tr.y - 6);
    ctx.lineTo(tr.x + sway, tr.y - 58);
    ctx.lineTo(tr.x + sway + 26, tr.y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#37703d';
    ctx.beginPath();
    ctx.moveTo(tr.x + sway - 19, tr.y - 22);
    ctx.lineTo(tr.x + sway, tr.y - 66);
    ctx.lineTo(tr.x + sway + 19, tr.y - 22);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#3c7038';
    ctx.beginPath();
    ctx.arc(tr.x + sway - 14, tr.y - 26, 18, 0, Math.PI * 2);
    ctx.arc(tr.x + sway + 14, tr.y - 26, 18, 0, Math.PI * 2);
    ctx.arc(tr.x + sway, tr.y - 42, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4c8a44';
    ctx.beginPath();
    ctx.arc(tr.x + sway - 8, tr.y - 34, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  // A chopped tree shows its missing canopy where the axe bit.
  if (tr.hits < tr.maxHits) {
    ctx.fillStyle = 'rgba(245,239,221,0.9)';
    ctx.beginPath();
    ctx.arc(tr.x + sway, tr.y - 30, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(r.x + 3, r.y + 8, r.size, r.size * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8d8f96';
  ctx.beginPath();
  ctx.moveTo(r.x - r.size, r.y + 6);
  ctx.lineTo(r.x - r.size * 0.5, r.y - r.size * 0.9);
  ctx.lineTo(r.x + r.size * 0.6, r.y - r.size * 0.7);
  ctx.lineTo(r.x + r.size, r.y + 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9abb2';
  ctx.beginPath();
  ctx.moveTo(r.x - r.size * 0.5, r.y - r.size * 0.9);
  ctx.lineTo(r.x + r.size * 0.1, r.y - r.size * 1.05);
  ctx.lineTo(r.x + r.size * 0.6, r.y - r.size * 0.7);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, b, time) {
  ctx.fillStyle = '#2f5c2a';
  ctx.beginPath();
  ctx.arc(b.x - 12, b.y, 13, 0, Math.PI * 2);
  ctx.arc(b.x + 12, b.y, 13, 0, Math.PI * 2);
  ctx.arc(b.x, b.y - 8, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d7434';
  ctx.beginPath();
  ctx.arc(b.x - 6, b.y - 6, 9, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < b.berries; i++) {
    const a = -0.6 + i * 0.9;
    ctx.fillStyle = '#d94f5c';
    ctx.beginPath();
    ctx.arc(b.x + Math.cos(a) * 12, b.y - 6 + Math.sin(a) * 8, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFire(ctx, f, dl) {
  const fl = Math.sin(f.flame) * 3;
  // Warm glow on the ground.
  const glow = ctx.createRadialGradient(f.x, f.y, 8, f.x, f.y, 120 + fl * 4);
  glow.addColorStop(0, 'rgba(255,170,60,0.55)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(f.x, f.y, 130, 0, Math.PI * 2);
  ctx.fill();
  // Stone ring.
  ctx.fillStyle = '#7c7f88';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(f.x - 12, f.y + 4);
  ctx.lineTo(f.x + 12, f.y - 2);
  ctx.moveTo(f.x - 12, f.y - 2);
  ctx.lineTo(f.x + 12, f.y + 4);
  ctx.stroke();
  // Flame.
  ctx.fillStyle = '#f2822a';
  ctx.beginPath();
  ctx.moveTo(f.x - 11, f.y);
  ctx.quadraticCurveTo(f.x - 6, f.y - 26 - fl, f.x, f.y - 30 - fl * 2);
  ctx.quadraticCurveTo(f.x + 6, f.y - 26 - fl, f.x + 11, f.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.moveTo(f.x - 6, f.y);
  ctx.quadraticCurveTo(f.x - 3, f.y - 14 - fl, f.x, f.y - 17 - fl);
  ctx.quadraticCurveTo(f.x + 3, f.y - 14 - fl, f.x + 6, f.y);
  ctx.closePath();
  ctx.fill();
}

function drawPlayer(ctx, p, time) {
  const bob = p.moving ? Math.sin(time * 14) * 2 : Math.sin(time * 2) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak.
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath();
  ctx.moveTo(p.x - 12, p.y + 12);
  ctx.quadraticCurveTo(p.x - 13, p.y - 8 + bob, p.x, p.y - 12 + bob);
  ctx.quadraticCurveTo(p.x + 13, p.y - 8 + bob, p.x + 12, p.y + 12);
  ctx.closePath();
  ctx.fill();
  // Hood + face.
  ctx.fillStyle = '#8a5636';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 12 + bob, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.dir) * 3, p.y - 11 + bob, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Eyes look where the survivor faces.
  ctx.fillStyle = '#20241f';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.dir) * 5 - 2, p.y - 12 + bob, 1.4, 0, Math.PI * 2);
  ctx.arc(p.x + Math.cos(p.dir) * 5 + 2, p.y - 12 + bob, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Spear in hand, or a torch flame.
  if (p.hasSpear) {
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x + 10, p.y + 10);
    ctx.lineTo(p.x + 22, p.y - 18 + bob);
    ctx.stroke();
    ctx.fillStyle = '#c9ccd2';
    ctx.beginPath();
    ctx.moveTo(p.x + 22, p.y - 18 + bob);
    ctx.lineTo(p.x + 18, p.y - 10 + bob);
    ctx.lineTo(p.x + 26, p.y - 10 + bob);
    ctx.closePath();
    ctx.fill();
  }
  if (p.hasTorch) {
    const fl = Math.sin(time * 11) * 2;
    const tx = p.x - 14;
    const ty = p.y - 4 + bob;
    ctx.strokeStyle = '#5a3a22';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx, ty + 10);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = '#f2822a';
    ctx.beginPath();
    ctx.arc(tx, ty - 4, 5 + fl * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(tx, ty - 4, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Swing arc.
  if (p.swingT > 0) {
    const a0 = p.dir - 0.9;
    const a1 = p.dir + 0.9;
    ctx.strokeStyle = 'rgba(255,240,200,' + (p.swingT * 4).toFixed(2) + ')';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 52, a0, a1);
    ctx.stroke();
  }
  // Gather progress ring over the target.
  if (p.gatherTarget) {
    const need = 0.45;
    const frac = clamp(p.gatherProgress / need, 0, 1);
    ctx.strokeStyle = '#20261f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(p.gatherTarget.x, p.gatherTarget.y - 44, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(p.gatherTarget.x, p.gatherTarget.y - 44, 14, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
}

function drawWolf(ctx, w, night) {
  const run = w.state === 'chase' ? Math.sin(w.lungeT * 40 + w.seed) * 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + 10, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(w.x, w.y + run);
  ctx.rotate(w.dir);
  // Body, head, ears, tail.
  ctx.fillStyle = night ? '#5a5f66' : '#6e7278';
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-18, -4);
  ctx.lineTo(-30, -10);
  ctx.lineTo(-28, 2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(16, 0, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = night ? '#4a4e54' : '#5d6167';
  ctx.beginPath();
  ctx.moveTo(12, -8);
  ctx.lineTo(16, -16);
  ctx.lineTo(20, -7);
  ctx.closePath();
  ctx.fill();
  // Snout + glowing eyes.
  ctx.fillStyle = '#3c3f45';
  ctx.beginPath();
  ctx.ellipse(24, 0, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = night ? '#ff5340' : '#c22e1e';
  ctx.beginPath();
  ctx.arc(18, -4, 2, 0, Math.PI * 2);
  ctx.arc(18, 4, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Health ticks above a hurt wolf.
  if (w.hp < 30) {
    ctx.fillStyle = 'rgba(12,16,12,0.7)';
    ctx.fillRect(w.x - 14, w.y - 26, 28, 5);
    ctx.fillStyle = '#d94f5c';
    ctx.fillRect(w.x - 13, w.y - 25, 26 * (w.hp / 30), 3);
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    if (p.kind === 'leaf') ctx.fillStyle = 'rgba(90,140,60,' + a + ')';
    else if (p.kind === 'chip') ctx.fillStyle = 'rgba(160,162,170,' + a + ')';
    else ctx.fillStyle = 'rgba(217,79,92,' + a + ')';
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * a + 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNightOverlay(ctx, S, dl) {
  const { world, player, cam } = S;
  const darkness = clamp(1 - dl, 0, 1) * 0.78;
  if (darkness <= 0.02 && world.fires.length === 0 && !player.hasTorch) return;
  const W = CFG.canvasW;
  const H = CFG.canvasH;
  const off = document.createElement('canvas');
  off.width = W;
  off.height = H;
  const o = off.getContext('2d');
  o.fillStyle = 'rgba(8,12,28,' + darkness.toFixed(3) + ')';
  o.fillRect(0, 0, W, H);
  // Cut light holes with destination-out.
  o.globalCompositeOperation = 'destination-out';
  const lights = [];
  for (const f of world.fires) lights.push({ x: f.x - cam.x, y: f.y - cam.y, r: CFG.fireLightRadius });
  if (player.hasTorch) lights.push({ x: player.x - cam.x, y: player.y - cam.y, r: CFG.torchLightRadius });
  for (const L of lights) {
    const g = o.createRadialGradient(L.x, L.y, 10, L.x, L.y, L.r);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.7, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    o.fillStyle = g;
    o.beginPath();
    o.arc(L.x, L.y, L.r, 0, Math.PI * 2);
    o.fill();
  }
  ctx.drawImage(off, 0, 0);
}

function drawRain(ctx, time) {
  ctx.strokeStyle = 'rgba(180,200,220,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {
    const x = ((i * 173 + time * 900) % 1400) - 60;
    const y = ((i * 97 + time * 1400) % 820) - 50;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 18);
  }
  ctx.stroke();
}

function drawHUD(ctx, S) {
  const { player, world } = S;
  const W = CFG.canvasW;
  // Top-left: survival bars.
  bar(ctx, 18, 16, 220, 18, player.hp / 100, '#d94f5c', 'HP  ' + Math.ceil(player.hp), '♥');
  bar(ctx, 18, 40, 220, 18, player.hunger / 100, '#e8a13c', 'Food  ' + Math.ceil(player.hunger), '🍖');
  bar(ctx, 18, 64, 220, 18, player.warmth / 100, '#4f9fd8', 'Warmth  ' + Math.ceil(player.warmth), '🔥');
  // Top-right: day, clock, phase.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(12,16,12,0.72)';
  roundRect(ctx, W - 218, 12, 200, 58, 8);
  ctx.fill();
  ctx.fillStyle = '#f5efdd';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('DAY ' + S.day, W - 30, 34);
  ctx.font = '15px Georgia, serif';
  ctx.fillText(clockAt(world.time) + '  ·  ' + phaseNameAt(world.time), W - 30, 56);
  // Sun/moon dial.
  const dialX = W - 196;
  const dialY = 41;
  ctx.strokeStyle = '#f5efdd';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(dialX, dialY, 13, 0, Math.PI * 2);
  ctx.stroke();
  const da = world.time * Math.PI * 2 - Math.PI / 2;
  ctx.fillStyle = daylightAt(world.time) > 0.4 ? '#ffd23e' : '#dfe6f2';
  ctx.beginPath();
  ctx.arc(dialX + Math.cos(da) * 13, dialY + Math.sin(da) * 13, 5, 0, Math.PI * 2);
  ctx.fill();
  // Bottom: inventory slots.
  const slots = [
    { icon: '🪵', label: 'Wood', n: player.wood },
    { icon: '🪨', label: 'Stone', n: player.stone },
    { icon: '🫐', label: 'Berries', n: player.berries },
    { icon: '🦴', label: 'Pelts', n: player.pelts },
    { icon: '🔥', label: 'Torch', n: player.hasTorch ? 1 : 0 },
    { icon: '🗡', label: 'Spear', n: player.hasSpear ? 1 : 0 },
  ];
  const slotW = 86;
  const totalW = slots.length * slotW + (slots.length - 1) * 8;
  let sx = (W - totalW) / 2;
  const sy = CFG.canvasH - 62;
  ctx.textAlign = 'center';
  for (const s of slots) {
    ctx.fillStyle = 'rgba(12,16,12,0.72)';
    roundRect(ctx, sx, sy, slotW, 48, 8);
    ctx.fill();
    ctx.font = '20px Georgia, serif';
    ctx.fillText(s.icon, sx + slotW / 2, sy + 22);
    ctx.fillStyle = '#f5efdd';
    ctx.font = 'bold 13px Georgia, serif';
    ctx.fillText(s.label + '  ×' + s.n, sx + slotW / 2, sy + 40);
    sx += slotW + 8;
  }
  // Objective line.
  ctx.fillStyle = 'rgba(12,16,12,0.6)';
  const obj = objectiveText(S);
  ctx.font = '15px Georgia, serif';
  const ow = ctx.measureText(obj).width + 24;
  roundRect(ctx, (W - ow) / 2, 88, ow, 26, 13);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText(obj, W / 2, 102);
  // Controls hint, bottom-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(245,239,221,0.85)';
  ctx.font = '12px Georgia, serif';
  ctx.fillText('WASD move · Click/E gather & attack · F eat · 1/2/3 craft · C recipes · M mute', W - 16, CFG.canvasH - 70);
}

function objectiveText(S) {
  const { player, world } = S;
  if (player.hp <= 0) return '';
  if (world.fires.length === 0) return 'Objective: gather 5 wood + 3 stone, then press 1 to build a campfire before nightfall.';
  if (!player.hasTorch) return 'Objective: craft a torch (2) — the nights here are dark and cold.';
  if (!player.hasSpear) return 'Objective: craft a spear (3) — ashwolves hunt after dusk.';
  return 'Objective: survive the night. Gather, eat, stay warm — dawn is coming.';
}

function drawCraftPanel(ctx, player) {
  const W = CFG.canvasW;
  const H = CFG.canvasH;
  ctx.fillStyle = 'rgba(8,10,8,0.55)';
  ctx.fillRect(0, 0, W, H);
  const pw = 460;
  const ph = 250;
  const px = (W - pw) / 2;
  const py = (H - ph) / 2;
  ctx.fillStyle = '#f5efdd';
  roundRect(ctx, px, py, pw, ph, 12);
  ctx.fill();
  ctx.fillStyle = '#20261f';
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillText('Crafting — press 1 / 2 / 3', px + 24, py + 36);
  ctx.font = '15px Georgia, serif';
  const rows = [
    ['1', 'Campfire', '5 wood · 3 stone', 'Warmth & light. Keeps the cold off at night.', CFG.recipes.campfire],
    ['2', 'Torch', '2 wood', 'Light that follows you. Slows the night chill.', CFG.recipes.torch],
    ['3', 'Wooden Spear', '3 wood · 2 stone', 'Stronger attacks against ashwolves.', CFG.recipes.spear],
  ];
  let y = py + 66;
  for (const [key, name, cost, desc, recipe] of rows) {
    const afford = player.wood >= recipe.wood && player.stone >= recipe.stone && player.berries >= recipe.berries;
    ctx.fillStyle = afford ? '#2c6b34' : '#8a2f2f';
    roundRect(ctx, px + 24, y, 26, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#f5efdd';
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(key, px + 37, y + 14);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#20261f';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(name + '  —  ' + cost, px + 62, y + 11);
    ctx.font = '13px Georgia, serif';
    ctx.fillStyle = '#5a5a4a';
    ctx.fillText(desc, px + 62, y + 28);
    y += 52;
  }
  ctx.fillStyle = '#5a5a4a';
  ctx.font = '13px Georgia, serif';
  ctx.fillText('You carry: ' + player.wood + ' wood · ' + player.stone + ' stone · ' + player.berries + ' berries', px + 24, py + ph - 16);
}

function drawToasts(ctx, S) {
  ctx.textAlign = 'center';
  let y = 128;
  const now = S.elapsed;
  for (const m of S.messages) {
    const age = now - m.at;
    if (age > 4) continue;
    const a = age < 0.4 ? age / 0.4 : age > 3.2 ? (4 - age) / 0.8 : 1;
    ctx.fillStyle = 'rgba(12,16,12,' + (0.72 * a).toFixed(2) + ')';
    const w = ctx.measureText(m.text).width + 28;
    roundRect(ctx, (CFG.canvasW - w) / 2, y, w, 26, 13);
    ctx.fill();
    ctx.fillStyle = 'rgba(245,239,221,' + a.toFixed(2) + ')';
    ctx.font = '14px Georgia, serif';
    ctx.fillText(m.text, CFG.canvasW / 2, y + 14);
    y += 32;
  }
}

function drawTitle(ctx, S) {
  const W = CFG.canvasW;
  const H = CFG.canvasH;
  ctx.fillStyle = 'rgba(8,12,10,0.62)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERFALL', W / 2, H / 2 - 96);
  ctx.fillStyle = '#f5efdd';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('Survive the Ashen Isle', W / 2, H / 2 - 58);
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Washed ashore with nothing but the clothes on your back, gather wood and', W / 2, H / 2 - 8);
  ctx.fillText('stone, build a campfire before dark, and hold the line when the ashwolves come.', W / 2, H / 2 + 16);
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('WASD / arrows — move      Click or E — gather & attack', W / 2, H / 2 + 58);
  ctx.fillText('F — eat a berry      1 / 2 / 3 — craft      C — recipes', W / 2, H / 2 + 82);
  ctx.fillStyle = '#f5efdd';
  ctx.font = 'bold 18px Georgia, serif';
  const blink = Math.sin(S.elapsed * 3) > 0 ? 1 : 0.35;
  ctx.globalAlpha = blink;
  ctx.fillText('— Click or press any key to begin —', W / 2, H / 2 + 128);
  ctx.globalAlpha = 1;
}

function drawGameOver(ctx, S) {
  const W = CFG.canvasW;
  const H = CFG.canvasH;
  ctx.fillStyle = 'rgba(10,6,6,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d94f5c';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('THE ISLE CLAIMS YOU', W / 2, H / 2 - 60);
  ctx.fillStyle = '#f5efdd';
  ctx.font = '20px Georgia, serif';
  ctx.fillText('You survived ' + (S.day - 1) + ' day' + (S.day - 1 === 1 ? '' : 's') + ' · ' + S.player.kills + ' ashwolves slain · ' + S.player.gatheredTotal + ' resources gathered', W / 2, H / 2 - 16);
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillStyle = '#ffd23e';
  ctx.fillText('Score: ' + S.score, W / 2, H / 2 + 28);
  ctx.fillStyle = '#f5efdd';
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Press R to try again', W / 2, H / 2 + 72);
}

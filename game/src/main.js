// Emberfall — main.js
// The game loop and the state machine: title -> play -> game over. It owns
// the single state object S, advances the day clock, spawns the nightly wolf
// packs, runs the player and the wolves, and hands every frame to render.js.
import { CFG, daylightAt } from './config.js';
import { createWorld, updateWeather } from './world.js';
import { createPlayer, updatePlayer, tryCraft, eatBerry } from './player.js';
import { spawnWolves, updateWolves } from './creatures.js';
import { createInput, consumePressed, endFrameInput } from './input.js';
import { drawGame } from './render.js';
import { applyShot } from './shots.js';
import { ensureAudio, setMuted, isMuted, sfxDawn, sfxGameOver } from './audio.js';
import { makeRng, clamp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const rng = makeRng((Math.random() * 1e9) | 0);

const S = {
  state: 'title', // 'title' | 'play' | 'over'
  day: 1,
  score: 0,
  elapsed: 0,
  world: createWorld(20261130),
  player: null,
  cam: { x: 0, y: 0 },
  messages: [],
  showCraft: false,
  wolvesSpawnedTonight: false,
  lastPhase: 'DAWN',
};
S.player = createPlayer(CFG.worldW / 2 + 60, CFG.worldH / 2 + 40);
S.cam.x = S.player.x - CFG.canvasW / 2;
S.cam.y = S.player.y - CFG.canvasH / 2;

function addMessage(text) {
  S.messages.push({ text, at: S.elapsed });
  if (S.messages.length > 5) S.messages.shift();
}

// Screenshot staging: ?shot=day|gather|night|craft
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) applyShot(S, shot);

function startGame() {
  ensureAudio();
  if (S.state === 'title') {
    S.state = 'play';
    addMessage('Day 1 — gather wood and stone before nightfall.');
  }
}

window.addEventListener('keydown', () => { if (S.state === 'title') startGame(); });
canvas.addEventListener('mousedown', () => { ensureAudio(); if (S.state === 'title') startGame(); });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  S.elapsed += dt;
  step(dt);
  drawGame(ctx, S);
  endFrameInput(input);
  requestAnimationFrame(frame);
}

function step(dt) {
  const { world, player } = S;
  if (S.state === 'title') return;
  if (S.state === 'over') {
    if (consumePressed(input, 'r') || consumePressed(input, 'R')) restart();
    return;
  }

  // Keys that act once per press.
  if (consumePressed(input, 'm') || consumePressed(input, 'M')) setMuted(!isMuted());
  if (consumePressed(input, 'c') || consumePressed(input, 'C')) S.showCraft = !S.showCraft;
  if (consumePressed(input, 'f') || consumePressed(input, 'F')) eatBerry(player, addMessage);
  if (consumePressed(input, '1')) tryCraft(player, world, 'campfire', addMessage);
  if (consumePressed(input, '2')) tryCraft(player, world, 'torch', addMessage);
  if (consumePressed(input, '3')) tryCraft(player, world, 'spear', addMessage);

  // The day clock.
  const prevTime = world.time;
  world.time += dt / CFG.dayLength;
  if (world.time >= 1) {
    world.time -= 1;
    S.day++;
    S.score += CFG.scorePerDay;
    S.wolvesSpawnedTonight = false;
    sfxDawn();
    addMessage('Dawn of day ' + S.day + ' — you survived the night! (+' + CFG.scorePerDay + ' score)');
  }
  updateWeather(world, dt, rng);

  // Dusk: the pack comes in.
  if (!S.wolvesSpawnedTonight && prevTime < 0.64 && world.time >= 0.64) {
    const n = spawnWolves(world, player, S.day, rng);
    S.wolvesSpawnedTonight = true;
    addMessage('Dusk — ' + n + ' ashwolf' + (n === 1 ? '' : 'ves') + ' stalk the treeline...');
  }

  updatePlayer(player, world, input, S.cam, dt, addMessage);
  updateWolves(world, player, dt, world.time, addMessage);

  // Camera follows the survivor, clamped to the island.
  const tx = clamp(player.x - CFG.canvasW / 2, 0, CFG.worldW - CFG.canvasW);
  const ty = clamp(player.y - CFG.canvasH / 2, 0, CFG.worldH - CFG.canvasH);
  S.cam.x += (tx - S.cam.x) * Math.min(1, dt * 6);
  S.cam.y += (ty - S.cam.y) * Math.min(1, dt * 6);

  S.score = (S.day - 1) * CFG.scorePerDay + player.kills * CFG.scorePerPelt + player.gatheredTotal;

  if (player.hp <= 0 && S.state === 'play') {
    S.state = 'over';
    sfxGameOver();
  }
}

function restart() {
  S.world = createWorld(20261130 + S.day);
  S.player = createPlayer(CFG.worldW / 2 + 60, CFG.worldH / 2 + 40);
  S.day = 1;
  S.score = 0;
  S.messages = [];
  S.showCraft = false;
  S.wolvesSpawnedTonight = false;
  S.state = 'play';
  addMessage('Day 1 — gather wood and stone before nightfall.');
}

requestAnimationFrame(frame);

// Emberfall — Survive the Ashen Isle. config.js
// Every tunable number for the game lives here: world size, day length,
// survival drain rates, gathering yields and crafting recipes. Nothing in
// this file knows about the canvas or the DOM.
export const CFG = {
  canvasW: 1280,
  canvasH: 720,
  worldW: 2400,
  worldH: 1600,
  // One full day (dawn to dawn) in seconds of real play.
  dayLength: 150,
  // Survival drains, per second.
  hungerDrain: 0.42,
  hungerSprintDrain: 0.85,
  warmthNightDrain: 1.15,
  warmthRainDrain: 1.6,
  warmthFireRegen: 3.5,
  healthStarveDrain: 2.0,
  healthFreezeDrain: 2.0,
  healthRegen: 1.0,
  // Movement, in pixels per second.
  playerSpeed: 155,
  playerSprint: 205,
  wolfSpeed: 98,
  wolfBiteDamage: 9,
  wolfBiteRange: 36,
  wolfBiteCooldown: 1.2,
  wolfHealth: 30,
  // Gathering: how close you must stand, and how long one hit takes.
  gatherRange: 70,
  gatherHitTime: 0.45,
  treeHits: 3,
  treeWoodPerHit: 2,
  rockHits: 2,
  rockStonePerHit: 2,
  bushBerries: 3,
  bushRegrowTime: 60,
  // Combat.
  attackRange: 78,
  attackArc: 1.15,
  attackDamage: 12,
  spearDamage: 24,
  attackCooldown: 0.38,
  // Eating.
  berryHunger: 30,
  berryHealth: 5,
  // Crafting recipes: [wood, stone, berries] costs.
  recipes: {
    campfire: { wood: 5, stone: 3, berries: 0, label: 'Campfire', key: '1' },
    torch: { wood: 2, stone: 0, berries: 0, label: 'Torch', key: '2' },
    spear: { wood: 3, stone: 2, berries: 0, label: 'Wooden Spear', key: '3' },
  },
  fireLightRadius: 260,
  torchLightRadius: 170,
  // Scoring.
  scorePerDay: 100,
  scorePerPelt: 25,
  // Wolves per night: 1 + one extra every two days, capped.
  wolvesBase: 1,
  wolvesPerTwoDays: 1,
  wolvesMax: 4,
};

// Daylight as a function of the day fraction t in [0, 1).
// t = 0 is dawn (06:00), 0.25 is noon, 0.5 is dusk (18:00), 0.75 is midnight.
export function daylightAt(t) {
  // Smooth bell: full sun at noon, dark at midnight, dim but visible at dawn.
  const s = Math.sin((t - 0.25) * Math.PI * 2 + Math.PI / 2);
  const v = (s + 1) / 2;
  return Math.pow(v, 0.8);
}

export function phaseNameAt(t) {
  if (t < 0.06) return 'DAWN';
  if (t < 0.52) return 'DAY';
  if (t < 0.64) return 'DUSK';
  if (t < 0.94) return 'NIGHT';
  return 'PRE-DAWN';
}

export function clockAt(t) {
  // t = 0 is 06:00, t = 0.5 is 18:00.
  const minutes = Math.floor(((6 + t * 24) % 24) * 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

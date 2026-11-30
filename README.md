# Emberfall — Survive the Ashen Isle

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/fazri141114/emberfall-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/fazri141114/emberfall-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A complete 2D survival game for [make.fun's "Build the best survival game" bounty](https://make.fun/bounty/best-survival-game-20261130-2200). Washed ashore on the Ashen Isle with nothing but the clothes on your back: gather wood, stone and berries, build a campfire before dark, craft a torch and a spear, and hold the line when the ashwolves hunt at night.

## How to play

Open `game/index.html` in desktop Chrome — no build step, no network request, everything is static files under `game/`.

- **WASD / arrows** — move (hold **Shift** to sprint, it costs extra hunger)
- **Click or E** — gather from a tree, rock or berry bush; swing at wolves when nothing is in reach
- **F** — eat a berry (+30 hunger)
- **1 / 2 / 3** — craft a campfire (5 wood + 3 stone), a torch (2 wood), a wooden spear (3 wood + 2 stone)
- **C** — crafting panel, **M** — mute, **R** — restart after game over

## The survival loop

- **Day / night**: a full day lasts 150 seconds. Daylight, dusk and deep night change what is safe — warmth drains at night and in the rain, and recovers beside a campfire.
- **Health / hunger / warmth**: three readouts in the HUD. Hunger drains as you work; starving or freezing drains health. Eating and staying warm lets health recover.
- **Gather → craft → survive**: chop trees and mine rocks for wood and stone, pick berries to eat, craft a campfire for warmth and light, a torch to carry light with you, and a spear to fight back.
- **The threat**: ashwolves prowl in at dusk and hunt through the night — more of them each night you survive. They retreat at dawn. A slain wolf leaves a pelt.
- **Score**: days survived, wolves slain and resources gathered.

## Layout

- `game/index.html` + `game/src/*.js` — the game (canvas 2D, vanilla ES modules, synthesized WebAudio sounds, no assets, no libraries)
- `screenshots/` — 4 real renders of the game (day, gathering, night, crafting)
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged

Screenshots were staged with `?shot=day|gather|night|craft` URL parameters built into the game (`game/src/shots.js`).

# The Meridian Survey

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/zero-two-1836/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/zero-two-1836/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

Pilot the survey ship **Meridian** across an unmapped star sector. Chart all
seven worlds of Meridian Prime, recover three ancient relic signals, and come
home — before your fuel runs out, the asteroids take your hull, or a solar
flare catches you in the open.

## How to play

- **WASD / arrow keys** — thrust (burns fuel)
- **Click anywhere** — set an autopilot course; the ship flies there itself
- **E** — scan a world or relic signal in range (costs fuel); **click a world**
  to scan it too
- **Dock at a station** (fly close to the blue ring):
  - **Hold E** — refuel (1 mineral = 4 fuel)
  - **Q** — sell survey data for credits
  - **1 / 2 / 3** — buy a bigger fuel tank, a longer-range scanner, or
    reinforced hull plating
- **P** — pause · **M** — mute · **R** — restart the survey

## The loop

Every scan reveals a world's minerals and survey data and writes it into the
discovery log. Minerals buy fuel, data sells for credits, credits buy
upgrades — and upgrades let you reach the far worlds. Asteroid fields damage
your hull, solar flares punish anyone caught away from a station, and running
dry far from help strands the ship. Win by charting all 7 worlds and
recovering all 3 relic signals.

## How to run it

No build step, no network, no libraries — pure canvas + WebAudio, all files
under `game/`:

```
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. Or serve `game/` with
any static server (`python3 -m http.server` inside `game/`).

Screenshots are deterministic poses of the real game:
`?shot=start|play|discovery|end&seed=1` (see `shots.json`).

## Files

- `game/src/config.js` — all tuning numbers in one place
- `game/src/world.js` — seeded sector generation (star, worlds, stations,
  relic signals, asteroid fields)
- `game/src/ship.js` — ship physics, scanning, docking economy, upgrades
- `game/src/input.js` — keyboard + mouse
- `game/src/render.js` — canvas drawing: starfield, planets, ship, particles
- `game/src/hud.js` — HUD, discovery log, minimap, dock menu, screens
- `game/src/audio.js` — synthesized WebAudio bleeps (no audio files)
- `game/src/shots.js` — deterministic screenshot poses
- `game/src/main.js` — game loop, state machine, flares, win/lose

Original work by zero-two-1836, MIT licensed. All art, names and sounds are
invented for this game.

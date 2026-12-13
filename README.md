# Lantern Maze

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200/lcr126/maze-game-lcr/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200/lcr126/maze-game-lcr/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

An original maze game for the [make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

## How to play

You carry a lantern through a dark maze. The lantern only lights a
small circle around you — the rest stays dark until you have been there.
The explored map on the side fills in as you walk.

- **Move:** arrow keys or WASD, click a floor tile to stroll there, or
  use the on-screen arrows.
- **Goal:** reach the glowing green EXIT.
- **Embers:** pick up the three glowing embers on each level for points.
- **Levels:** 3 levels, each a bigger maze. Finishing fast and in few
  moves earns a bonus against the level's par.
- **Best run:** your best total time and score are kept in the browser.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no dependencies, no network: plain static files.

## Files

- `game/index.html` — page shell and HUD
- `game/src/maze.js` — seeded maze generation
- `game/src/game.js` — game state, movement, scoring
- `game/src/render.js` — lantern light and explored minimap
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/main.js` — wiring: keyboard, mouse, buttons, screens
- `main.ts` — builds `dossier.json` for the bounty with the vendored
  make.fun library (`vendor/makefun-game.ts`, unchanged from the kit)

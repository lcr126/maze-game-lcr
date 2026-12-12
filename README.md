[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/lcr126/maze-game-lcr/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/lcr126/maze-game-lcr/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

# Ember Maze

An original lantern maze game for the [make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200): carry a lantern through four hand-generated mazes, collect every ember, and reach the glowing green EXIT gate.

## How to play

- **WASD / arrow keys** — walk
- **Click a cell** — walk there along the shortest path
- **P** — pause, **R** — restart the level, **M** — mute

Each level is a fresh maze (recursive backtracker with a few loops knocked in, so there is always more than one route). The exit is the cell farthest from the start, so the way out is a real trek. The map in the side panel fills in as you explore — dark cells are places you have not been yet. The run is timed and counted: time, steps, embers and score are shown in the header, and clearing a level earns a time and step bonus. Four mazes; the final screen totals the whole run.

## Running it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome:

```sh
node serve.ts
```

No network, no accounts, no build step — the game is plain static files, and its sounds are synthesized with WebAudio.

## Hand-in

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library in `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

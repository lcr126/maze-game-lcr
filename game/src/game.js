// Game state and loop for Lantern Maze.
//
// Flow: title -> playing -> (level clear) -> next level -> victory.
// The player moves one cell at a time with arrows/WASD, by clicking a
// neighbouring cell, or with the on-screen arrows. Every step costs a
// move; the clock runs from the first step of level 1. Embers are worth
// points; finishing a level banks a time bonus against its shortest
// path. Best totals are kept in localStorage.

import { buildMaze, pathLength } from './maze.js';
import { drawMaze, drawMinimap, TILE } from './render.js';
import { SoundBank } from './audio.js';

export const LEVELS = [
  // Level 1 seed chosen so all 3 embers can be collected before the
  // exit: with the first seed (20261212) the only route to the last
  // ember ran through the exit cell, which ends the level early.
  { cols: 11, rows: 11, seed: 20261219, light: 3.2, par: 40 },
  { cols: 15, rows: 15, seed: 20261213, light: 3.0, par: 90 },
  { cols: 19, rows: 19, seed: 20261214, light: 2.8, par: 160 },
];

const BEST_KEY = 'lantern-maze-best-v1';

export class Game {
  constructor(canvas, minimap, hud) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mapCanvas = minimap;
    this.mapCtx = minimap.getContext('2d');
    this.hud = hud;
    this.sounds = new SoundBank();
    this.screen = 'title'; // title | playing | clear | victory
    this.levelIndex = 0;
    this.maze = null;
    this.player = { x: 1, y: 1 };
    this.seen = null;
    this.moves = 0;
    this.embersGot = 0;
    this.embersTotal = 0;
    this.score = 0;
    this.startedAt = 0;
    this.elapsedMs = 0;
    this.levelStartedAt = 0;
    this.levelMoves = 0;
    this.best = this.loadBest();
    this.raf = 0;
    this.lastTs = 0;
    this.path = []; // click-to-move queue of cells
    this.onClear = null;
    this.onWin = null;
  }

  loadBest() {
    try {
      const raw = localStorage.getItem(BEST_KEY);
      if (!raw) return null;
      const b = JSON.parse(raw);
      if (typeof b.ms === 'number' && typeof b.score === 'number') return b;
    } catch {
      // no stored best
    }
    return null;
  }

  saveBest() {
    const total = { ms: this.elapsedMs, score: this.score, moves: this.moves };
    if (!this.best || total.score > this.best.score ||
      (total.score === this.best.score && total.ms < this.best.ms)) {
      this.best = total;
      try {
        localStorage.setItem(BEST_KEY, JSON.stringify(total));
      } catch {
        // storage unavailable
      }
    }
  }

  startLevel(index) {
    const spec = LEVELS[index];
    this.levelIndex = index;
    this.maze = buildMaze(spec.cols, spec.rows, spec.seed);
    this.player = { ...this.maze.start };
    this.seen = new Uint8Array(this.maze.w * this.maze.h);
    this.levelMoves = 0;
    this.path = [];
    this.markSeen();
    this.canvas.width = this.maze.w * TILE;
    this.canvas.height = this.maze.h * TILE;
    this.levelStartedAt = performance.now();
    this.screen = 'playing';
    this.sounds.startHum();
    this.render(performance.now());
    this.updateHud();
  }

  startGame() {
    this.moves = 0;
    this.embersGot = 0;
    this.embersTotal = 0;
    this.score = 0;
    this.startedAt = performance.now();
    this.elapsedMs = 0;
    this.startLevel(0);
    this.lastTs = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame((t) => this.loop(t));
  }

  // Mark the player's cell and its neighbours as explored.
  markSeen() {
    const { w, h } = this.maze;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = this.player.x + dx;
        const y = this.player.y + dy;
        if (x >= 0 && y >= 0 && x < w && y < h) this.seen[y * w + x] = 1;
      }
    }
  }

  canStep(x, y) {
    const { w, h, walls } = this.maze;
    return x >= 0 && y >= 0 && x < w && y < h && walls[y * w + x] === 0;
  }

  step(dx, dy) {
    if (this.screen !== 'playing') return;
    const nx = this.player.x + dx;
    const ny = this.player.y + dy;
    if (!this.canStep(nx, ny)) {
      this.sounds.blocked();
      return;
    }
    this.player.x = nx;
    this.player.y = ny;
    this.moves++;
    this.levelMoves++;
    this.sounds.step();
    this.markSeen();
    this.collectEmber();
    if (this.player.x === this.maze.exit.x && this.player.y === this.maze.exit.y) {
      this.finishLevel();
      return;
    }
    this.updateHud();
  }

  collectEmber() {
    for (const e of this.maze.embers) {
      if (!e.taken && e.x === this.player.x && e.y === this.player.y) {
        e.taken = true;
        this.embersGot++;
        this.embersTotal++;
        this.score += 50;
        this.sounds.ember();
      }
    }
  }

  finishLevel() {
    const spec = LEVELS[this.levelIndex];
    const levelMs = performance.now() - this.levelStartedAt;
    const best = pathLength(this.maze, this.maze.start, this.maze.exit);
    const bonus = Math.max(0, (spec.par - this.levelMoves) * 5) +
      Math.max(0, Math.round((spec.par * 1000 - levelMs) / 100));
    this.score += bonus;
    this.sounds.clear();
    this.sounds.stopHum();
    this.elapsedMs = performance.now() - this.startedAt;
    this.screen = 'clear';
    this.updateHud();
    if (this.onClear) this.onClear({ level: this.levelIndex + 1, bonus, best, levelMs });
    if (this.levelIndex + 1 >= LEVELS.length) {
      this.screen = 'victory';
      this.saveBest();
      this.sounds.win();
      if (this.onWin) this.onWin({ ms: this.elapsedMs, score: this.score, moves: this.moves });
    }
  }

  nextLevel() {
    if (this.levelIndex + 1 < LEVELS.length) this.startLevel(this.levelIndex + 1);
  }

  // Click-to-move: walk the shortest open path to the clicked cell,
  // one step per animation frame.
  clickTo(x, y) {
    if (this.screen !== 'playing') return;
    const { w, h, walls } = this.maze;
    if (x < 0 || y < 0 || x >= w || y >= h || walls[y * w + x] === 1) return;
    const at = (cx, cy) => cy * w + cx;
    const prev = new Int32Array(w * h).fill(-1);
    const queue = [{ x: this.player.x, y: this.player.y }];
    prev[at(this.player.x, this.player.y)] = -2;
    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur.x === x && cur.y === y) break;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        if (walls[at(nx, ny)] === 1 || prev[at(nx, ny)] !== -1) continue;
        prev[at(nx, ny)] = at(cur.x, cur.y);
        queue.push({ x: nx, y: ny });
      }
    }
    if (prev[at(x, y)] === -1) return;
    const cells = [];
    let cur = { x, y };
    while (!(cur.x === this.player.x && cur.y === this.player.y)) {
      cells.push(cur);
      const p = prev[at(cur.x, cur.y)];
      cur = { x: p % w, y: Math.floor(p / w) };
    }
    cells.reverse();
    this.path = cells;
  }

  loop(ts) {
    if (this.screen === 'playing') {
      this.elapsedMs = ts - this.startedAt;
      if (this.path.length > 0) {
        const next = this.path[0];
        const dx = Math.sign(next.x - this.player.x);
        const dy = Math.sign(next.y - this.player.y);
        this.path.shift();
        this.step(dx, dy);
      }
      this.render(ts);
      this.updateHud();
      this.raf = requestAnimationFrame((t) => this.loop(t));
    } else {
      this.render(ts);
    }
  }

  render(ts) {
    if (!this.maze) return;
    const spec = LEVELS[this.levelIndex];
    drawMaze(this.ctx, this.maze, this.player, this.seen, spec.light, ts);
    drawMinimap(this.mapCtx, this.maze, this.player, this.seen, 148);
  }

  updateHud() {
    const ms = this.screen === 'playing' ? this.elapsedMs : this.elapsedMs;
    const total = Math.floor(ms / 1000);
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    const set = (id, text) => {
      const el = this.hud[id];
      if (el) el.textContent = text;
    };
    set('time', `${mm}:${ss}`);
    set('moves', String(this.moves));
    set('embers', `${this.embersGot}/3`);
    set('level', `${this.levelIndex + 1}/${LEVELS.length}`);
    set('score', String(this.score));
    const best = this.best;
    set('best', best ? `${fmtMs(best.ms)} · ${best.score} pts` : '—');
  }
}

export function fmtMs(ms) {
  const total = Math.floor(ms / 1000);
  const mm = String(Math.floor(total / 60)).padStart(2, '0');
  const ss = String(total % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

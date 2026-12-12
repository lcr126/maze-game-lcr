// Ember Maze — game state, input and the main loop.
// The player carries a lantern through a fresh maze on every level,
// collects embers, and reaches the marked green exit gate.

import { mulberry32, generateMaze, bfsDistances, findPath, DIRS } from './maze.js';
import { SoundBank } from './audio.js';

export const LEVELS = [
  { rows: 11, cols: 15, embers: 8, par: 45 },
  { rows: 15, cols: 21, embers: 12, par: 90 },
  { rows: 19, cols: 25, embers: 16, par: 150 },
  { rows: 21, cols: 31, embers: 20, par: 220 },
];

const STEP_MS = 150; // milliseconds per cell while walking

export class Game {
  constructor(hooks) {
    this.hooks = hooks; // { onHud, onLevelDone, onWin, onPause }
    this.sound = new SoundBank();
    this.levelIndex = 0;
    this.score = 0;
    this.totalSteps = 0;
    this.totalTimeMs = 0;
    this.runLog = [];
    this.resetRun();
  }

  resetRun() {
    this.levelIndex = 0;
    this.score = 0;
    this.totalSteps = 0;
    this.totalTimeMs = 0;
    this.runLog = [];
    this.state = 'title'; // title | playing | paused | levelDone | won
    this.loadLevel(0);
  }

  loadLevel(index) {
    const spec = LEVELS[index];
    const seed = (Date.now() % 2147483647) ^ (index * 2654435761);
    const rand = mulberry32(seed);
    const open = generateMaze(spec.rows, spec.cols, rand);
    const dist = bfsDistances(open, spec.rows, spec.cols, 0, 0);
    // Exit is the cell farthest from the start, so the way out is a real trek.
    let exit = [0, 0];
    let best = -1;
    for (let r = 0; r < spec.rows; r++) {
      for (let c = 0; c < spec.cols; c++) {
        if (dist[r][c] > best) { best = dist[r][c]; exit = [r, c]; }
      }
    }
    // Scatter embers on floor cells away from the start and the exit.
    const embers = new Set();
    let guard = 0;
    while (embers.size < spec.embers && guard < 5000) {
      guard++;
      const r = Math.floor(rand() * spec.rows);
      const c = Math.floor(rand() * spec.cols);
      if ((r === 0 && c === 0) || (r === exit[0] && c === exit[1])) continue;
      if (dist[r][c] < 3) continue;
      embers.add(`${r},${c}`);
    }
    this.rows = spec.rows;
    this.cols = spec.cols;
    this.open = open;
    this.exit = exit;
    this.embers = embers;
    this.embersTotal = embers.size;
    this.embersGot = 0;
    this.visited = Array.from({ length: spec.rows }, () => new Array(spec.cols).fill(false));
    this.visited[0][0] = true;
    this.player = { r: 0, c: 0, pr: 0, pc: 0, moving: false, moveT: 0, fromR: 0, fromC: 0, toR: 0, toC: 0 };
    this.queue = []; // mouse path: cells to walk, in order
    this.dir = null; // held keyboard direction {dr, dc, bit}
    this.steps = 0;
    this.levelTimeMs = 0;
    this.levelStarted = false;
    this.par = spec.par;
  }

  start() {
    if (this.state === 'title' || this.state === 'won') this.resetRun();
    this.state = 'playing';
    this.hooks.onHud(this.snapshot());
  }

  nextLevel() {
    this.levelIndex++;
    if (this.levelIndex >= LEVELS.length) return;
    this.loadLevel(this.levelIndex);
    this.state = 'playing';
    this.hooks.onHud(this.snapshot());
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.hooks.onPause(true);
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.hooks.onPause(false);
    }
  }

  restartLevel() {
    this.loadLevel(this.levelIndex);
    this.state = 'playing';
    this.hooks.onHud(this.snapshot());
  }

  toggleMute() {
    const muted = this.sound.toggleMute();
    this.hooks.onHud(this.snapshot());
    return muted;
  }

  snapshot() {
    return {
      state: this.state,
      level: this.levelIndex + 1,
      levels: LEVELS.length,
      timeMs: this.totalTimeMs + this.levelTimeMs,
      steps: this.totalSteps,
      embersGot: this.embersGot,
      embersTotal: this.embersTotal,
      score: this.score,
      muted: this.sound.muted,
      runLog: this.runLog.slice(),
    };
  }

  // --- input ---

  keyDown(key) {
    const k = key.toLowerCase();
    if (k === 'p' || k === 'escape') { this.togglePause(); return; }
    if (k === 'm') { this.toggleMute(); return; }
    if (k === 'r') { this.restartLevel(); return; }
    if (this.state !== 'playing') return;
    const map = {
      arrowup: { dr: -1, dc: 0 }, w: { dr: -1, dc: 0 },
      arrowdown: { dr: 1, dc: 0 }, s: { dr: 1, dc: 0 },
      arrowleft: { dr: 0, dc: -1 }, a: { dr: 0, dc: -1 },
      arrowright: { dr: 0, dc: 1 }, d: { dr: 0, dc: 1 },
    };
    const dir = map[k];
    if (!dir) return;
    this.queue = []; // keyboard takes over from a mouse path
    this.dir = dir;
    this.levelStarted = true;
  }

  keyUp(key) {
    const k = key.toLowerCase();
    const map = {
      arrowup: 'u', w: 'u', arrowdown: 'd', s: 'd',
      arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r',
    };
    const want = map[k];
    if (!want) return;
    const cur = this.dir;
    if (!cur) return;
    const curKey = cur.dr === -1 ? 'u' : cur.dr === 1 ? 'd' : cur.dc === -1 ? 'l' : 'r';
    if (curKey === want) this.dir = null;
  }

  clickCell(r, c) {
    if (this.state !== 'playing') return;
    if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) return;
    const path = findPath(this.open, this.rows, this.cols,
      this.player.r, this.player.c, r, c);
    if (path && path.length > 0) {
      this.queue = path;
      this.dir = null;
      this.levelStarted = true;
    }
  }

  // --- update ---

  update(dtMs) {
    if (this.state !== 'playing') return;
    if (this.levelStarted) this.levelTimeMs += dtMs;
    const p = this.player;
    if (p.moving) {
      p.moveT += dtMs;
      const t = Math.min(1, p.moveT / STEP_MS);
      p.r = p.fromR + (p.toR - p.fromR) * t;
      p.c = p.fromC + (p.toC - p.fromC) * t;
      if (t >= 1) {
        p.r = p.toR;
        p.c = p.toC;
        p.moving = false;
        this.arrive(p.toR, p.toC);
      }
      return;
    }
    let next = null;
    if (this.queue.length > 0) {
      next = this.queue.shift();
    } else if (this.dir) {
      const nr = p.r + this.dir.dr;
      const nc = p.c + this.dir.dc;
      if (this.canStep(p.r, p.c, nr, nc)) next = [nr, nc];
    }
    if (next) this.beginStep(next[0], next[1]);
  }

  canStep(r, c, nr, nc) {
    if (nr < 0 || nr >= this.rows || nc < 0 || nc >= this.cols) return false;
    for (const d of DIRS) {
      if (r + d.dr === nr && c + d.dc === nc) return (this.open[r][c] & d.bit) !== 0;
    }
    return false;
  }

  beginStep(nr, nc) {
    const p = this.player;
    if (!this.canStep(p.r, p.c, nr, nc)) {
      this.sound.bump();
      this.queue = [];
      return;
    }
    p.fromR = p.r; p.fromC = p.c;
    p.toR = nr; p.toC = nc;
    p.moveT = 0;
    p.moving = true;
    this.steps++;
    this.totalSteps++;
    this.sound.step();
  }

  arrive(r, c) {
    this.visited[r][c] = true;
    const key = `${r},${c}`;
    if (this.embers.has(key)) {
      this.embers.delete(key);
      this.embersGot++;
      this.score += 10;
      this.sound.ember();
    }
    if (r === this.exit[0] && c === this.exit[1]) {
      this.finishLevel();
      return;
    }
    this.hooks.onHud(this.snapshot());
  }

  finishLevel() {
    const seconds = this.levelTimeMs / 1000;
    const timeBonus = Math.max(0, Math.round(600 - seconds * 5));
    const stepBonus = Math.max(0, Math.round((this.par * 2 - this.steps) * 2));
    const gained = timeBonus + stepBonus;
    this.score += gained;
    this.totalTimeMs += this.levelTimeMs;
    this.levelTimeMs = 0;
    const entry = {
      level: this.levelIndex + 1,
      seconds,
      steps: this.steps,
      embers: `${this.embersGot}/${this.embersTotal}`,
      bonus: gained,
    };
    this.runLog.push(entry);
    this.state = this.levelIndex + 1 >= LEVELS.length ? 'won' : 'levelDone';
    if (this.state === 'won') this.sound.win();
    else this.sound.exit();
    this.hooks.onHud(this.snapshot());
    if (this.state === 'won') this.hooks.onWin(this.snapshot(), entry);
    else this.hooks.onLevelDone(this.snapshot(), entry);
  }
}

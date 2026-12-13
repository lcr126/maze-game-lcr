// Bootstrap for Lantern Maze: wires the canvas, HUD, keyboard, mouse
// and on-screen buttons to the Game, and swaps the title / playing /
// clear / victory screens.

import { Game, LEVELS, fmtMs } from './game.js';
import { TILE } from './render.js';

const $ = (id) => document.getElementById(id);

const game = new Game($('board'), $('minimap'), {
  time: $('hud-time'),
  moves: $('hud-moves'),
  embers: $('hud-embers'),
  level: $('hud-level'),
  score: $('hud-score'),
  best: $('hud-best'),
});

function showScreen(name) {
  for (const id of ['screen-title', 'screen-clear', 'screen-victory']) {
    $(id).classList.toggle('hidden', id !== `screen-${name}`);
  }
  $('board-wrap').classList.toggle('dimmed', name !== 'playing');
}

function showTitle() {
  game.screen = 'title';
  showScreen('title');
  $('title-best').textContent = game.best
    ? `Best run: ${fmtMs(game.best.ms)} · ${game.best.score} pts`
    : 'No runs yet — light the lantern and go.';
}

$('btn-start').addEventListener('click', () => {
  game.sounds.ensure();
  showScreen('playing');
  game.startGame();
});

$('btn-next').addEventListener('click', () => {
  showScreen('playing');
  game.nextLevel();
  game.lastTs = performance.now();
  cancelAnimationFrame(game.raf);
  game.raf = requestAnimationFrame((t) => game.loop(t));
});

$('btn-again').addEventListener('click', () => {
  showScreen('playing');
  game.startGame();
});

$('btn-title').addEventListener('click', () => {
  showTitle();
});

$('btn-mute').addEventListener('click', (ev) => {
  const muted = game.sounds.toggleMute();
  ev.currentTarget.textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
});

game.onClear = ({ level, bonus, best, levelMs }) => {
  const last = level >= LEVELS.length;
  $('clear-title').textContent = last ? 'Maze complete!' : `Level ${level} clear!`;
  $('clear-detail').textContent =
    `Shortest path: ${best} steps · your time: ${fmtMs(levelMs)} · bonus +${bonus} pts`;
  $('btn-next').textContent = last ? 'See results' : 'Next level →';
  if (last) {
    $('btn-next').onclick = () => {
      showScreen('victory');
      $('victory-detail').textContent =
        `Total time ${fmtMs(game.elapsedMs)} · ${game.moves} moves · score ${game.score}`;
    };
  } else {
    $('btn-next').onclick = null;
  }
  showScreen('clear');
};

game.onWin = ({ ms, score, moves }) => {
  $('victory-detail').textContent =
    `Total time ${fmtMs(ms)} · ${moves} moves · score ${score}`;
};

// Keyboard: arrows/WASD move, Enter starts.
const KEYS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};
window.addEventListener('keydown', (ev) => {
  if (ev.code === 'Enter' && game.screen === 'title') {
    $('btn-start').click();
    return;
  }
  const dir = KEYS[ev.code];
  if (!dir) return;
  ev.preventDefault();
  game.path = [];
  game.step(dir[0], dir[1]);
});

// Mouse: click a floor cell to walk there; click the canvas anywhere.
$('board').addEventListener('click', (ev) => {
  const rect = ev.currentTarget.getBoundingClientRect();
  const scaleX = ev.currentTarget.width / rect.width;
  const scaleY = ev.currentTarget.height / rect.height;
  const cx = Math.floor(((ev.clientX - rect.left) * scaleX) / TILE);
  const cy = Math.floor(((ev.clientY - rect.top) * scaleY) / TILE);
  game.clickTo(cx, cy);
});

// On-screen arrows for mouse-only play.
for (const [id, dx, dy] of [
  ['pad-up', 0, -1],
  ['pad-down', 0, 1],
  ['pad-left', -1, 0],
  ['pad-right', 1, 0],
]) {
  $(id).addEventListener('click', () => {
    game.path = [];
    game.step(dx, dy);
  });
}

showTitle();

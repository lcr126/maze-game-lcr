// Ember Maze — bootstrap: DOM wiring, HUD, overlays, input and the loop.
import { Game } from './game.js';
import { Renderer } from './render.js';

const $ = (id) => document.getElementById(id);
const board = $('board');
const minimap = $('minimap');
const overlay = $('overlay');
const overlayCard = $('overlay-card');

const renderer = new Renderer(board, minimap);

function fmtTime(ms) {
  const total = Math.max(0, ms) / 1000;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

function showOverlay(html) {
  overlayCard.innerHTML = html;
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

function titleHtml() {
  return `
    <h1>EMBER MAZE</h1>
    <p class="big">Carry your lantern through four mazes.</p>
    <p>Collect every ember, then find the green <b>EXIT</b> gate.
    The map on the right fills in as you explore — dark cells are places
    you have not been yet.</p>
    <p class="keys">Move: WASD or arrow keys — or click any cell to walk there.<br>
    P pause &nbsp;·&nbsp; R restart level &nbsp;·&nbsp; M mute</p>
    <button id="btn-start" type="button">LIGHT THE LANTERN</button>`;
}

function levelDoneHtml(snap, entry) {
  return `
    <h2>LEVEL ${entry.level} CLEAR</h2>
    <p class="big">Time ${fmtTime(entry.seconds * 1000)} &nbsp;·&nbsp; ${entry.steps} steps &nbsp;·&nbsp; embers ${entry.embers}</p>
    <p>Time + step bonus: <b>+${entry.bonus}</b> &nbsp;·&nbsp; Score: <b>${snap.score}</b></p>
    <button id="btn-next" type="button">NEXT MAZE</button>`;
}

function winHtml(snap) {
  const rows = snap.runLog.map((e) =>
    `<div>Level ${e.level}: ${fmtTime(e.seconds * 1000)} · ${e.steps} steps · embers ${e.embers} · +${e.bonus}</div>`).join('');
  return `
    <h2>YOU ESCAPED!</h2>
    <p class="big">All four mazes cleared.</p>
    ${rows}
    <p>Total time <b>${fmtTime(snap.timeMs)}</b> · total steps <b>${snap.steps}</b> · final score <b>${snap.score}</b></p>
    <button id="btn-again" type="button">PLAY AGAIN</button>`;
}

function updateHud(snap) {
  $('hud-time').textContent = fmtTime(snap.timeMs);
  $('hud-steps').textContent = String(snap.steps);
  $('hud-embers').textContent = `${snap.embersGot} / ${snap.embersTotal}`;
  $('hud-level').textContent = `${snap.level} / ${snap.levels}`;
  $('hud-score').textContent = String(snap.score);
  $('btn-sound').textContent = snap.muted ? 'SOUND OFF' : 'SOUND ON';
  const log = $('run-log');
  if (snap.runLog.length === 0) {
    log.textContent = 'No levels cleared yet.';
  } else {
    log.innerHTML = snap.runLog.map((e) =>
      `<div class="done">Level ${e.level} clear — ${fmtTime(e.seconds * 1000)}, ${e.steps} steps, +${e.bonus}</div>`).join('');
  }
}

const game = new Game({
  onHud: updateHud,
  onLevelDone: (snap, entry) => showOverlay(levelDoneHtml(snap, entry)),
  onWin: (snap) => showOverlay(winHtml(snap)),
  onPause: (paused) => {
    if (paused) {
      showOverlay(`<h2>PAUSED</h2><p>Take a breath. The lantern is still lit.</p>
        <button id="btn-resume" type="button">RESUME</button>`);
    } else {
      hideOverlay();
    }
  },
});

overlayCard.addEventListener('click', (ev) => {
  const id = ev.target.id;
  if (id === 'btn-start' || id === 'btn-again') {
    game.start();
    hideOverlay();
  } else if (id === 'btn-next') {
    game.nextLevel();
    hideOverlay();
  } else if (id === 'btn-resume') {
    game.togglePause();
  }
});

$('btn-restart').addEventListener('click', () => {
  game.restartLevel();
  hideOverlay();
});
$('btn-sound').addEventListener('click', () => game.toggleMute());

window.addEventListener('keydown', (ev) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(ev.key)) {
    ev.preventDefault();
  }
  if (ev.key === 'Enter' && !overlay.classList.contains('hidden')) {
    const btn = overlayCard.querySelector('button');
    if (btn) btn.click();
    return;
  }
  game.keyDown(ev.key);
});
window.addEventListener('keyup', (ev) => game.keyUp(ev.key));

board.addEventListener('click', (ev) => {
  const rect = board.getBoundingClientRect();
  const scaleX = board.width / rect.width;
  const scaleY = board.height / rect.height;
  const x = (ev.clientX - rect.left) * scaleX;
  const y = (ev.clientY - rect.top) * scaleY;
  const { x: ox, y: oy, cs } = renderer.origin(game);
  const c = Math.floor((x - ox) / cs);
  const r = Math.floor((y - oy) / cs);
  game.clickCell(r, c);
});

showOverlay(titleHtml());
updateHud(game.snapshot());

// Debug handle for automated play-testing (read-only state for tests).
window.__emberGame = game;
window.__emberRenderer = renderer;

let last = performance.now();
function frame(now) {
  const dt = Math.min(100, now - last);
  last = now;
  game.update(dt);
  renderer.draw(game, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

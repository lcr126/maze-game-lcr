// Canvas rendering for Ember Maze: the board, the lantern glow, the
// embers, the marked exit gate, and the minimap that fills as you explore.

import { NORTH, EAST, SOUTH, WEST } from './maze.js';

const WALL = '#2c3a5e';
const WALL_TOP = '#43578c';
const FLOOR_A = '#171d31';
const FLOOR_B = '#131829';
const TRAIL = 'rgba(255, 179, 71, 0.13)';
const AMBER = '#ffb347';
const EMBER = '#ff7a2f';
const GREEN = '#58d68d';

export class Renderer {
  constructor(boardCanvas, miniCanvas) {
    this.board = boardCanvas;
    this.bctx = boardCanvas.getContext('2d');
    this.mini = miniCanvas;
    this.mctx = miniCanvas.getContext('2d');
  }

  cellSize(game) {
    const pad = 26;
    return Math.min(
      (this.board.width - pad * 2) / game.cols,
      (this.board.height - pad * 2) / game.rows,
    );
  }

  origin(game) {
    const cs = this.cellSize(game);
    return {
      x: (this.board.width - cs * game.cols) / 2,
      y: (this.board.height - cs * game.rows) / 2,
      cs,
    };
  }

  draw(game, now) {
    const ctx = this.bctx;
    const { x: ox, y: oy, cs } = this.origin(game);
    ctx.clearRect(0, 0, this.board.width, this.board.height);
    ctx.fillStyle = '#0a0e1a';
    ctx.fillRect(0, 0, this.board.width, this.board.height);

    // Floor tiles.
    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? FLOOR_A : FLOOR_B;
        ctx.fillRect(ox + c * cs, oy + r * cs, cs, cs);
        if (game.visited[r][c]) {
          ctx.fillStyle = TRAIL;
          ctx.fillRect(ox + c * cs, oy + r * cs, cs, cs);
        }
      }
    }

    // Embers.
    const pulse = 0.65 + 0.35 * Math.sin(now / 260);
    for (const key of game.embers) {
      const [r, c] = key.split(',').map(Number);
      const cx = ox + (c + 0.5) * cs;
      const cy = oy + (r + 0.5) * cs;
      const rad = cs * 0.2 * pulse + cs * 0.06;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad * 2.4);
      g.addColorStop(0, 'rgba(255, 122, 47, 0.9)');
      g.addColorStop(1, 'rgba(255, 122, 47, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, rad * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = EMBER;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Exit gate: a glowing green doorway, always marked.
    {
      const [er, ec] = game.exit;
      const cx = ox + (ec + 0.5) * cs;
      const cy = oy + (er + 0.5) * cs;
      const glow = 0.55 + 0.35 * Math.sin(now / 320);
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, cs * 1.1);
      g.addColorStop(0, `rgba(88, 214, 141, ${0.55 * glow + 0.25})`);
      g.addColorStop(1, 'rgba(88, 214, 141, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, cs * 1.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = GREEN;
      ctx.lineWidth = Math.max(2, cs * 0.07);
      ctx.strokeRect(cx - cs * 0.3, cy - cs * 0.34, cs * 0.6, cs * 0.68);
      ctx.fillStyle = GREEN;
      ctx.font = `bold ${Math.max(9, cs * 0.24)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('EXIT', cx, cy - cs * 0.52);
    }

    // Walls: thick bars with a lighter top edge.
    ctx.lineCap = 'square';
    const w = Math.max(3, cs * 0.14);
    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        const x = ox + c * cs;
        const y = oy + r * cs;
        const open = game.open[r][c];
        ctx.strokeStyle = WALL;
        ctx.lineWidth = w;
        if (!(open & NORTH)) this.wallLine(ctx, x, y, x + cs, y);
        if (!(open & WEST)) this.wallLine(ctx, x, y, x, y + cs);
        if (r === game.rows - 1 && !(open & SOUTH)) this.wallLine(ctx, x, y + cs, x + cs, y + cs);
        if (c === game.cols - 1 && !(open & EAST)) this.wallLine(ctx, x + cs, y, x + cs, y + cs);
      }
    }
    // Lighter top edge on horizontal walls, for depth.
    ctx.strokeStyle = WALL_TOP;
    ctx.lineWidth = Math.max(1, w * 0.35);
    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        const x = ox + c * cs;
        const y = oy + r * cs;
        if (!(game.open[r][c] & NORTH)) this.wallLine(ctx, x, y + w * 0.22, x + cs, y + w * 0.22);
      }
    }

    // Player: a lantern-bearer, an amber orb with a warm glow.
    {
      const px = ox + (game.player.c + 0.5) * cs;
      const py = oy + (game.player.r + 0.5) * cs;
      const flicker = 0.8 + 0.2 * Math.sin(now / 130) * Math.sin(now / 47);
      const g = ctx.createRadialGradient(px, py, 0, px, py, cs * 1.6);
      g.addColorStop(0, `rgba(255, 179, 71, ${0.5 * flicker})`);
      g.addColorStop(1, 'rgba(255, 179, 71, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, cs * 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = AMBER;
      ctx.beginPath();
      ctx.arc(px, py, cs * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.beginPath();
      ctx.arc(px - cs * 0.08, py - cs * 0.08, cs * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a4d12';
      ctx.lineWidth = Math.max(2, cs * 0.05);
      ctx.beginPath();
      ctx.arc(px, py, cs * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    }

    this.drawMinimap(game);
  }

  wallLine(ctx, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  drawMinimap(game) {
    const ctx = this.mctx;
    const W = this.mini.width;
    const H = this.mini.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#080c17';
    ctx.fillRect(0, 0, W, H);
    const cs = Math.min(W / game.cols, H / game.rows);
    const ox = (W - cs * game.cols) / 2;
    const oy = (H - cs * game.rows) / 2;
    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        if (!game.visited[r][c]) continue;
        ctx.fillStyle = '#3d4c74';
        ctx.fillRect(ox + c * cs, oy + r * cs, Math.ceil(cs), Math.ceil(cs));
      }
    }
    // Start marker.
    ctx.fillStyle = AMBER;
    ctx.fillRect(ox, oy, Math.ceil(cs), Math.ceil(cs));
    // Exit marker, only once its cell has been seen nearby or always shown
    // faintly so the goal is findable: draw it when visited or adjacent.
    const [er, ec] = game.exit;
    if (game.visited[er][ec] || this.adjacentVisited(game, er, ec)) {
      ctx.fillStyle = GREEN;
      ctx.fillRect(ox + ec * cs, oy + er * cs, Math.ceil(cs), Math.ceil(cs));
    }
    // Player dot.
    ctx.fillStyle = '#ffffff';
    const px = ox + (game.player.c + 0.5) * cs;
    const py = oy + (game.player.r + 0.5) * cs;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(2, cs * 0.45), 0, Math.PI * 2);
    ctx.fill();
  }

  adjacentVisited(game, r, c) {
    return (
      (r > 0 && game.visited[r - 1][c]) ||
      (r + 1 < game.rows && game.visited[r + 1][c]) ||
      (c > 0 && game.visited[r][c - 1]) ||
      (c + 1 < game.cols && game.visited[r][c + 1])
    );
  }
}

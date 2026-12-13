// Canvas rendering for Lantern Maze: the main view with a lantern-lit
// circle of light, and the minimap that fills in as the player explores.
// The minimap is the "map that fills as you go": a cell appears on it
// only after the player has stood next to it.

export const TILE = 34;

export function cellCenter(cx, cy) {
  return { x: cx * TILE + TILE / 2, y: cy * TILE + TILE / 2 };
}

// Draw the maze, embers, exit and player on ctx. `seen` is a Uint8Array
// marking which cells the player has observed; unobserved cells render
// as darkness. `light` is the lantern radius in cells.
export function drawMaze(ctx, maze, player, seen, light, timeMs) {
  const { w, h, walls, exit, embers } = maze;
  const px = player.x * TILE + TILE / 2;
  const py = player.y * TILE + TILE / 2;

  ctx.fillStyle = '#07080d';
  ctx.fillRect(0, 0, w * TILE, h * TILE);

  // Floor and walls for observed cells only.
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!seen[y * w + x]) continue;
      if (walls[y * w + x] === 1) {
        ctx.fillStyle = '#232839';
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        ctx.fillStyle = '#2f3650';
        ctx.fillRect(x * TILE, y * TILE, TILE, 4);
      } else {
        ctx.fillStyle = '#12141d';
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      }
    }
  }

  // Embers (still uncollected) glow orange.
  for (const e of embers) {
    if (e.taken || !seen[e.y * w + e.x]) continue;
    const c = cellCenter(e.x, e.y);
    const pulse = 0.7 + 0.3 * Math.sin(timeMs / 240 + e.x + e.y);
    const r = 7 * pulse;
    const grad = ctx.createRadialGradient(c.x, c.y, 1, c.x, c.y, r + 9);
    grad.addColorStop(0, 'rgba(255, 170, 60, 0.95)');
    grad.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(c.x, c.y, r + 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(c.x, c.y, r * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }

  // Exit portal: a green ringed doorway, gently pulsing.
  if (seen[exit.y * w + exit.x]) {
    const c = cellCenter(exit.x, exit.y);
    const pulse = 0.75 + 0.25 * Math.sin(timeMs / 300);
    ctx.strokeStyle = `rgba(90, 230, 150, ${pulse})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(90, 230, 150, ${0.25 * pulse})`;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b8ffd4';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('EXIT', c.x, c.y + 24);
  }

  // Lantern light: a radial gradient centred on the player, dark outside.
  const lightR = light * TILE;
  const lightGrad = ctx.createRadialGradient(px, py, TILE * 0.6, px, py, lightR);
  lightGrad.addColorStop(0, 'rgba(255, 214, 130, 0.10)');
  lightGrad.addColorStop(0.55, 'rgba(255, 190, 90, 0.05)');
  lightGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = lightGrad;
  ctx.fillRect(0, 0, w * TILE, h * TILE);

  // Darkness beyond the lantern: dim everything outside the light disc.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w * TILE, h * TILE);
  ctx.arc(px, py, lightR, 0, Math.PI * 2, true);
  ctx.fillStyle = 'rgba(3, 4, 8, 0.82)';
  ctx.fill('evenodd');
  ctx.restore();

  // Player: a little lantern-bearer with a warm glow.
  const glow = ctx.createRadialGradient(px, py, 2, px, py, 26);
  glow.addColorStop(0, 'rgba(255, 220, 140, 0.9)');
  glow.addColorStop(1, 'rgba(255, 180, 60, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(px, py, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath();
  ctx.arc(px, py, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a2118';
  ctx.beginPath();
  ctx.arc(px, py - 2, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

// Draw the minimap: explored cells only, player as a dot, exit as a ring.
export function drawMinimap(ctx, maze, player, seen, size) {
  const { w, h, walls, exit } = maze;
  const s = size / Math.max(w, h);
  ctx.fillStyle = '#0a0b12';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!seen[y * w + x]) continue;
      ctx.fillStyle = walls[y * w + x] === 1 ? '#2a3049' : '#1a1e2e';
      ctx.fillRect(x * s, y * s, Math.ceil(s), Math.ceil(s));
    }
  }
  if (seen[exit.y * w + exit.x]) {
    ctx.strokeStyle = '#5ae696';
    ctx.lineWidth = 2;
    ctx.strokeRect(exit.x * s + 1, exit.y * s + 1, s - 2, s - 2);
  }
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(player.x * s + s / 2, player.y * s + s / 2, Math.max(3, s * 0.4), 0, Math.PI * 2);
  ctx.fill();
}

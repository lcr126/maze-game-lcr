// Seeded maze generation: a recursive-backtracker maze on an odd-sized
// grid, plus a few ember pickups and a marked exit. Deterministic for a
// given seed so a run can be replayed and judged.

// A tiny deterministic RNG (mulberry32) so levels are stable per seed.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Build a maze of width x height cells (both odd). Returns:
//   walls: Uint8Array of (w*h) cells, 1 = wall, 0 = open floor
//   start: {x, y} player cell, exit: {x, y} exit cell
//   embers: [{x, y}] pickup cells
export function buildMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const w = cols % 2 === 1 ? cols : cols + 1;
  const h = rows % 2 === 1 ? rows : rows + 1;
  const walls = new Uint8Array(w * h).fill(1);
  const at = (x, y) => y * w + x;

  // Carve passages starting from (1, 1).
  const stack = [[1, 1]];
  walls[at(1, 1)] = 0;
  const dirs = [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ];
  while (stack.length > 0) {
    const [cx, cy] = stack[stack.length - 1];
    const options = [];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx > 0 && nx < w - 1 && ny > 0 && ny < h - 1 && walls[at(nx, ny)] === 1) {
        options.push([nx, ny, cx + dx / 2, cy + dy / 2]);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const pick = options[Math.floor(rng() * options.length)];
    walls[at(pick[0], pick[1])] = 0;
    walls[at(pick[2], pick[3])] = 0;
    stack.push([pick[0], pick[1]]);
  }

  // Knock a few extra loops so the maze is not a single perfect tree:
  // open a handful of interior walls at random.
  let loops = Math.floor((w * h) / 60);
  while (loops-- > 0) {
    const x = 1 + Math.floor(rng() * (w - 2));
    const y = 1 + Math.floor(rng() * (h - 2));
    if (walls[at(x, y)] === 1) {
      const open = (walls[at(x - 1, y)] === 0 ? 1 : 0) + (walls[at(x + 1, y)] === 0 ? 1 : 0) +
        (walls[at(x, y - 1)] === 0 ? 1 : 0) + (walls[at(x, y + 1)] === 0 ? 1 : 0);
      if (open === 2) walls[at(x, y)] = 0;
    }
  }

  const start = { x: 1, y: 1 };
  const exit = { x: w - 2, y: h - 2 };

  // Embers on open floor, away from the start and the exit.
  const embers = [];
  const taken = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`]);
  let guard = 0;
  while (embers.length < 3 && guard++ < 500) {
    const x = 1 + Math.floor(rng() * (w - 2));
    const y = 1 + Math.floor(rng() * (h - 2));
    const key = `${x},${y}`;
    if (walls[at(x, y)] === 0 && !taken.has(key)) {
      taken.add(key);
      embers.push({ x, y });
    }
  }

  return { w, h, walls, start, exit, embers };
}

// Breadth-first shortest path length between two cells (for the
// level-clear bonus display). Returns -1 when unreachable.
export function pathLength(maze, from, to) {
  const { w, h, walls } = maze;
  const at = (x, y) => y * w + x;
  const dist = new Int32Array(w * h).fill(-1);
  const queue = [from];
  dist[at(from.x, from.y)] = 0;
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) return dist[at(cur.x, cur.y)];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (walls[at(nx, ny)] === 1 || dist[at(nx, ny)] !== -1) continue;
      dist[at(nx, ny)] = dist[at(cur.x, cur.y)] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return -1;
}

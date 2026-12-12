// Seeded random numbers (mulberry32) so a level can be replayed exactly
// from its seed, and the maze generator (iterative recursive backtracker).
// No network, no dependencies.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A maze is a grid of cells; walls live between cells. `open[r][c]` is a
// bitmask of open passages: 1 = north, 2 = east, 4 = south, 8 = west.
export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 4;
export const WEST = 8;
export const DIRS = [
  { dr: -1, dc: 0, bit: NORTH, opposite: SOUTH },
  { dr: 0, dc: 1, bit: EAST, opposite: WEST },
  { dr: 1, dc: 0, bit: SOUTH, opposite: NORTH },
  { dr: 0, dc: -1, bit: WEST, opposite: EAST },
];

export function generateMaze(rows, cols, rand) {
  const open = Array.from({ length: rows }, () => new Array(cols).fill(0));
  const seen = Array.from({ length: rows }, () => new Array(cols).fill(false));
  const stack = [[0, 0]];
  seen[0][0] = true;
  while (stack.length > 0) {
    const [r, c] = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !seen[nr][nc]) {
        options.push(d);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = options[Math.floor(rand() * options.length)];
    const nr = r + d.dr;
    const nc = c + d.dc;
    open[r][c] |= d.bit;
    open[nr][nc] |= d.opposite;
    seen[nr][nc] = true;
    stack.push([nr, nc]);
  }
  // Knock a few extra doors so the maze has loops and alternate routes.
  const loops = Math.floor((rows * cols) / 14);
  for (let i = 0; i < loops; i++) {
    const r = Math.floor(rand() * rows);
    const c = Math.floor(rand() * cols);
    const d = DIRS[Math.floor(rand() * DIRS.length)];
    const nr = r + d.dr;
    const nc = c + d.dc;
    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
    open[r][c] |= d.bit;
    open[nr][nc] |= d.opposite;
  }
  return open;
}

// Breadth-first distances from (sr, sc) over the open passages.
export function bfsDistances(open, rows, cols, sr, sc) {
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  const queue = [[sr, sc]];
  dist[sr][sc] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [r, c] = queue[head];
    for (const d of DIRS) {
      if (!(open[r][c] & d.bit)) continue;
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (dist[nr][nc] !== -1) continue;
      dist[nr][nc] = dist[r][c] + 1;
      queue.push([nr, nc]);
    }
  }
  return dist;
}

// Shortest path from (sr, sc) to (tr, tc); returns a list of cells
// excluding the start, or null when unreachable.
export function findPath(open, rows, cols, sr, sc, tr, tc) {
  if (sr === tr && sc === tc) return [];
  const prev = Array.from({ length: rows }, () => new Array(cols).fill(null));
  const queue = [[sr, sc]];
  prev[sr][sc] = [-1, -1];
  for (let head = 0; head < queue.length; head++) {
    const [r, c] = queue[head];
    for (const d of DIRS) {
      if (!(open[r][c] & d.bit)) continue;
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      if (prev[nr][nc] !== null) continue;
      prev[nr][nc] = [r, c];
      if (nr === tr && nc === tc) {
        const path = [];
        let cur = [tr, tc];
        while (!(cur[0] === sr && cur[1] === sc)) {
          path.push(cur);
          cur = prev[cur[0]][cur[1]];
        }
        path.reverse();
        return path;
      }
      queue.push([nr, nc]);
    }
  }
  return null;
}

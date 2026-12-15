/* Puzzle generator: builds a Queens board with exactly one solution from (size, seed).
   1. Place n queens: one per row and column, none touching. That placement is the answer.
   2. Grow one colour zone out from each queen until the board is full.
   3. Count solutions; keep the board only if there is exactly one, otherwise try again.
   Every step draws from the same seeded RNG, so the result never changes for a given seed. */

// Counts solutions of a region grid (reg[r][c] = zone index), stopping once it reaches `limit`.
function countSolutions(reg, limit = 2) {
  const n = reg.length, colUsed = Array(n).fill(false), zoneUsed = Array(n).fill(false);
  let count = 0;
  (function place(r, prev) {
    if (r === n) { count++; return; }
    for (let c = 0; c < n && count < limit; c++) {
      const z = reg[r][c];
      if (colUsed[c] || zoneUsed[z] || Math.abs(c - prev) <= 1) continue;
      colUsed[c] = zoneUsed[z] = true;
      place(r + 1, c);
      colUsed[c] = zoneUsed[z] = false;
    }
  })(0, -9);
  return count;
}

function placeQueens(n, rng) {
  const sol = [], used = Array(n).fill(false);
  (function go(r) {
    if (r === n) return true;
    for (const c of shuffle([...Array(n).keys()], rng)) {
      if (used[c] || (r && Math.abs(c - sol[r - 1]) <= 1)) continue;
      used[c] = true; sol[r] = c;
      if (go(r + 1)) return true;
      used[c] = false;
    }
    return false;
  })(0);
  return sol;
}

// Grows zones from each queen. Zones grow at different speeds, which makes a mix of small and
// large zones; small zones are what make a board's solution unique.
function growRegions(n, sol, rng) {
  const reg = Array.from({ length: n }, () => Array(n).fill(-1));
  const speed = Array.from({ length: n }, () => 0.1 + rng() ** 2 * 3);
  sol.forEach((c, r) => { reg[r][c] = r; });
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let left = n * n - n; left > 0; left--) {
    const front = Array.from({ length: n }, () => []);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (reg[r][c] !== -1) continue;
      for (const [dr, dc] of dirs) {
        const z = reg[r + dr]?.[c + dc];
        if (z >= 0) front[z].push([r, c]);
      }
    }
    let total = 0;
    front.forEach((f, z) => { if (f.length) total += speed[z]; });
    let pick = rng() * total, z = 0;
    for (; z < n; z++) if (front[z].length && (pick -= speed[z]) <= 0) break;
    if (z === n) z = front.findIndex(f => f.length);
    const [r, c] = front[z][Math.floor(rng() * front[z].length)];
    reg[r][c] = z;
  }
  return reg;
}

const _puzzleCache = new Map();

// Returns { rows, sol } in the same format as a hand-written puzzle.
function generate(size, seed) {
  const key = size + ":" + seed;
  if (_puzzleCache.has(key)) return _puzzleCache.get(key);
  const rng = mulberry32(Math.imul(seed, 2654435761) ^ size);
  for (let attempt = 0; attempt < 20000; attempt++) {
    const sol = placeQueens(size, rng);
    const reg = growRegions(size, sol, rng);
    if (countSolutions(reg) !== 1) continue;
    const letters = shuffle([...Array(size).keys()], rng);   // so colours don't follow row order
    const puzzle = { rows: reg.map(row => row.map(z => String.fromCharCode(65 + letters[z])).join("")), sol };
    _puzzleCache.set(key, puzzle);
    return puzzle;
  }
  throw new Error(`No unique ${size}x${size} puzzle found for seed ${seed}`);
}

const toZones = rows => rows.map(r => [...r].map(ch => ch.charCodeAt(0) - 65));

// Dev check, run from the console: every puzzle in CHAPTERS must have exactly one solution,
// and the hand-written `sol` must be that solution.
function validateAll() {
  const problems = [];
  CHAPTERS.forEach(ch => ch.puzzles.forEach((p, i) => {
    const t = performance.now();
    const { rows, sol } = p.rows ? p : generate(p.size, p.seed);
    const reg = toZones(rows), n = rows.length;
    const ms = Math.round(performance.now() - t);
    const count = countSolutions(reg);
    const solOk = sol.length === n && sol.every((c, r) => sol.indexOf(c) === r && (r === 0 || Math.abs(c - sol[r - 1]) > 1))
      && new Set(sol.map((c, r) => reg[r][c])).size === n;
    const label = `${ch.id}:${i} (${n}x${n}${p.rows ? ", hand-made" : ", seed " + p.seed}, ${ms}ms)`;
    if (count !== 1 || !solOk) problems.push(`${label}: ${count === 1 ? "sol is wrong" : count + "+ solutions"}`);
    else console.log("ok", label);
  }));
  problems.forEach(p => console.warn(p));
  console.log(problems.length ? `${problems.length} problem(s)` : "All puzzles valid.");
  return problems;
}

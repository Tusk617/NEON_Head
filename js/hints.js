/* Scan: finds the next logical step on a board and says why.
   findHint(game) returns { msg, target, context } or null.
     target   cells the hint is about (they flash)
     context  cells that explain it (they light up)
   Checks, in order:
     1. a bug or × that disagrees with the solution
     2. a row, column or zone with only one open block left
     3. open blocks that would leave some row, column or zone with nowhere to put its bug
     4. last resort: point at a block from the solution */
const ZONE_NAMES = ["pink", "cyan", "yellow", "green", "purple", "orange", "blue", "white", "mint", "rose"];

function findHint(game) {
  const { n, reg, cells, sol } = game;
  const isX = v => v === 1 || v === 3;
  const bugs = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (cells[r][c] !== 2) continue;
    if (sol[r] !== c) return { msg: "This bug is in the wrong block. Pull it out.", target: [[r, c]] };
    bugs.push([r, c]);
  }
  for (let r = 0; r < n; r++) {
    if (isX(cells[r][sol[r]])) return { msg: "This × is sitting on a block a bug needs. Clear it.", target: [[r, sol[r]]] };
  }

  // Two cells "hit" each other if they can't both hold a bug.
  const hits = (a, b, r, c) => a === r || b === c || reg[a][b] === reg[r][c] || (Math.abs(a - r) <= 1 && Math.abs(b - c) <= 1);
  const open = ([r, c]) => cells[r][c] === 0 && !bugs.some(([a, b]) => hits(a, b, r, c));

  const units = [];
  for (let i = 0; i < n; i++) {
    units.push({ name: `row ${i + 1}`, cells: Array.from({ length: n }, (_, c) => [i, c]) });
    units.push({ name: `column ${i + 1}`, cells: Array.from({ length: n }, (_, r) => [r, i]) });
    const zone = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (reg[r][c] === i) zone.push([r, c]);
    units.push({ name: `the ${ZONE_NAMES[i] || "next"} zone`, cells: zone });
  }
  // Only units still waiting for their bug matter.
  const live = units.filter(u => !u.cells.some(([r, c]) => cells[r][c] === 2));
  live.forEach(u => { u.cands = u.cells.filter(open); });
  if (!live.length) return null;

  const single = live.find(u => u.cands.length === 1);
  if (single) {
    return { msg: `Only one open block left in ${single.name}. The bug goes there.`, target: single.cands, context: single.cells };
  }

  const all = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (open([r, c])) all.push([r, c]);
  let best = null;
  for (const u of live) {
    const inside = new Set(u.cells.map(([r, c]) => r * n + c));
    const kill = all.filter(([r, c]) => !inside.has(r * n + c) && u.cands.every(([a, b]) => hits(r, c, a, b)));
    if (kill.length && (!best || u.cands.length < best.u.cands.length)) best = { u, kill };
  }
  if (best) {
    const many = best.kill.length > 1;
    return {
      msg: `A bug on ${many ? "any flashing block" : "the flashing block"} would leave ${best.u.name} with nowhere to go. Mark ${many ? "them" : "it"} ×.`,
      target: best.kill, context: best.u.cands
    };
  }

  const u = live.reduce((a, b) => (b.cands.length < a.cands.length ? b : a));
  return { msg: "Deep scan: a bug belongs on this block.", target: [u.cells.find(([r, c]) => sol[r] === c)], context: u.cells };
}

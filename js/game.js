/* Board engine: plays one Queens board at a time and keeps the save up to date.
   Screens (js/screens.js) decide which board to open and what happens after a solve. */
const $ = id => document.getElementById(id);
const boardEl = $("board"), statusEl = $("status"), tabsEl = $("tabs");
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// The save. Replaced by Storage.load() at boot (see screens.js).
//   solved:   { "ch1:0": { time } }                   best time in seconds; this is what unlocks things
//   progress: { "ch1:3": { cells, history, elapsed } } unfinished boards
//   seen:     ["ch1:intro", "ch1:outro"]              story screens already shown
let save = { solved: {}, progress: {}, seen: [] };
const persist = () => Storage.save(save);

const keyOf = (ci, pi) => CHAPTERS[ci].id + ":" + pi;
const puzzleData = p => (p.rows ? p : generate(p.size, p.seed));

const games = new Map();   // live board state per puzzle, built on first visit
let cur = null;            // the board being played
const g = () => cur;

function getGame(ci, pi) {
  const key = keyOf(ci, pi);
  if (games.has(key)) return games.get(key);
  const { rows, sol } = puzzleData(CHAPTERS[ci].puzzles[pi]);
  const n = rows.length, saved = save.progress[key], done = save.solved[key];
  const game = {
    key, ci, pi, n, sol,
    reg: toZones(rows),
    cells: saved ? saved.cells : rows.map(() => Array(n).fill(0)),
    history: saved ? saved.history : [],
    cur: [0, 0], elapsed: saved ? saved.elapsed : 0, startedAt: null,
    solved: !saved && !!done
  };
  // A solved board with no newer attempt shows its solution.
  if (game.solved) {
    game.cells = sol.map(sc => Array.from({ length: n }, (_, c) => (sc === c ? 2 : 0)));
    game.elapsed = done.time * 1000;
  }
  games.set(key, game);
  return game;
}

function stopClock(game) {
  if (game?.startedAt) { game.elapsed += Date.now() - game.startedAt; game.startedAt = null; }
}

function persistGame(game) {
  const key = game.key;
  if (game.solved) {
    const t = seconds(game), best = save.solved[key]?.time;
    save.solved[key] = { time: best === undefined ? t : Math.min(best, t) };
    delete save.progress[key];
  } else if (game.history.length) {
    save.progress[key] = { cells: game.cells, history: game.history, elapsed: seconds(game) * 1000 };
  } else {
    delete save.progress[key];
  }
  persist();
}

function conflicts(game) {
  const { n, reg, cells } = game, qs = [], bad = new Set();
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (cells[r][c] === 2) qs.push([r, c]);
  for (let i = 0; i < qs.length; i++) for (let j = i + 1; j < qs.length; j++) {
    const [a, b] = qs[i], [c, d] = qs[j];
    if (a === c || b === d || reg[a][b] === reg[c][d] || (Math.abs(a - c) <= 1 && Math.abs(b - d) <= 1)) {
      bad.add(a + "," + b); bad.add(c + "," + d);
    }
  }
  return { count: qs.length, bad };
}

const seconds = game => Math.floor((game.elapsed + (game.startedAt ? Date.now() - game.startedAt : 0)) / 1000);
const clock = s => String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");

// Build the blocks once per puzzle; later updates only change classes so animations aren't cut off.
let seq = 0;   // bumped to cancel a finale that's still playing
let els = [];

function build() {
  const game = g();
  seq++;
  boardEl.style.setProperty("--n", game.n);
  boardEl.textContent = "";
  boardEl.className = game.solved ? "done" : "";
  $("log").hidden = true;
  els = game.reg.map((row, r) => row.map((reg, c) => {
    const b = document.createElement("div");
    b.className = "cell c" + reg;
    b.setAttribute("role", "gridcell");
    b.dataset.r = r; b.dataset.c = c;
    b.addEventListener("animationend", e => { if (e.animationName !== "alarm") b.classList.remove("wave", "pop"); });
    boardEl.append(b);
    return b;
  }));
  update();
  if (game.solved) { showCleared(); onCleared(game, false); }
}

function showCleared() {
  const d = document.createElement("div");
  d.className = "cleared";
  const b = document.createElement("b"), s = document.createElement("span");
  b.textContent = "SOLVED";
  s.textContent = `TIME ${clock(seconds(g()))} · RESET TO REPLAY`;
  d.append(b, s);
  boardEl.append(d);
}

// Last queen placed: ripple, then the board glitches red and drips away as binary.
function finale(r0, c0) {
  const my = ++seq, game = g(), n = game.n;
  const later = (ms, fn) => setTimeout(() => { if (my === seq) fn(); }, ms);
  const end = () => { boardEl.classList.remove("fizzle"); boardEl.classList.add("done"); showCleared(); onCleared(game, true); };
  if (reducedMotion()) { later(400, end); return; }
  let maxD = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) maxD = Math.max(maxD, Math.hypot(r - r0, c - c0) * 70);
  const fizzleAt = maxD + 650, meltAt = fizzleAt + 800, rowGap = 120;

  later(fizzleAt, () => {
    els.flat().forEach(b => { b.classList.remove("wave", "pop"); b.style.setProperty("--j", -Math.random() * .3 + "s"); });
    boardEl.classList.add("fizzle");
  });
  later(meltAt, () => {
    els.forEach((row, r) => row.forEach(b => {
      later(r * rowGap + Math.random() * 220, () => {
        b.classList.add("melt");
        drip(b.getBoundingClientRect());
      });
    }));
  });
  later(meltAt + n * rowGap + 1700, end);
}

function update() {
  const game = g(), { count, bad } = conflicts(game);
  const names = ["empty", "marked", "bug"];
  els.forEach((row, r) => row.forEach((b, c) => {
    const v = game.cells[r][c];
    b.classList.toggle("x", v === 1);
    b.classList.toggle("q", v === 2);
    b.classList.toggle("bad", bad.has(r + "," + c));
    b.classList.toggle("cur", game.cur[0] === r && game.cur[1] === c);
    b.setAttribute("aria-label", `Row ${r + 1}, column ${c + 1}, ${names[v]}`);
  }));
  if (!game.solved && count === game.n && bad.size === 0) {
    game.solved = true;
    stopClock(game);
  }
  renderStatus(count, bad.size);
  renderTabs();
}

function ripple(r0, c0) {
  els.forEach((row, r) => row.forEach((b, c) => {
    b.classList.remove("wave", "pop");
    void b.offsetWidth;   // restart the animation if it's already running
    if (r === r0 && c === c0) { b.classList.add("pop"); return; }
    b.style.setProperty("--d", Math.hypot(r - r0, c - c0) * 70 + "ms");
    b.classList.add("wave");
  }));
}

function renderStatus(count, badCount) {
  const game = g();
  if (count === undefined) { const k = conflicts(game); count = k.count; badCount = k.bad.size; }
  const t = clock(seconds(game));
  statusEl.className = game.solved ? "win" : "";
  statusEl.textContent = game.solved
    ? `> SOLVED IN ${t}  ·  ${chapterDone(game.ci) ? "chapter memory restored" : "log fragment recovered"}`
    : `> BUGS ${count}/${game.n}   TIME ${t}` + (badCount ? `   ${badCount} in conflict` : "");
}

function renderTabs() {
  const game = g(), total = CHAPTERS[game.ci].puzzles.length;
  tabsEl.textContent = `CH${game.ci + 1} · ${game.pi + 1}/${total} · ${game.n}×${game.n}${game.solved ? " · solved" : ""}`;
}

function setCell(r, c, v) {
  const game = g();
  if (game.solved || game.cells[r][c] === v) return;
  if (!game.startedAt) game.startedAt = Date.now();
  game.history.push([r, c, game.cells[r][c]]);
  game.cells[r][c] = v;
  update();
  persistGame(game);
  if (v === 2 && game.sol[r] === c) ripple(r, c);
  if (game.solved) finale(r, c);
}
const cycle = (r, c) => setCell(r, c, (g().cells[r][c] + 1) % 3);

boardEl.addEventListener("click", e => {
  const cell = e.target.closest(".cell");
  if (!cell) return;
  const r = +cell.dataset.r, c = +cell.dataset.c;
  g().cur = [r, c];
  cycle(r, c);
  update();
});

boardEl.addEventListener("keydown", e => {
  const game = g(), [r, c] = game.cur, n = game.n;
  const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  const k = e.key;
  if (moves[k]) {
    game.cur = [Math.min(n - 1, Math.max(0, r + moves[k][0])), Math.min(n - 1, Math.max(0, c + moves[k][1]))];
    update();
  } else if (k === " " || k === "Enter") cycle(r, c);
  else if (k === "x" || k === "X") setCell(r, c, game.cells[r][c] === 1 ? 0 : 1);
  else if ("qQbB".includes(k)) setCell(r, c, game.cells[r][c] === 2 ? 0 : 2);
  else if (k === "Backspace" || k === "Delete") setCell(r, c, 0);
  else return;
  e.preventDefault();
});

$("undo").onclick = () => {
  const game = g();
  if (game.solved || !game.history.length) return;
  const [r, c, v] = game.history.pop();
  game.cells[r][c] = v;
  update();
  persistGame(game);
};
// Replaying a solved board doesn't re-lock anything: the solve stays in save.solved.
$("reset").onclick = () => {
  const game = g();
  game.cells = game.cells.map(row => row.map(() => 0));
  game.history = []; game.elapsed = 0; game.startedAt = null; game.solved = false;
  persistGame(game);
  build();
};

setInterval(() => { if (cur?.startedAt) renderStatus(); }, 500);

/* ---- Red binary drip: streams of 0s and 1s pour out of each melting block and fall away. ---- */
const drip = (() => {
  const cv = $("drip"), ctx = cv.getContext("2d"), FS = 13;
  let streams = [], running = false, last = 0, dpr = 1;
  const bit = () => (Math.random() < .5 ? "0" : "1");
  function size() {
    dpr = devicePixelRatio || 1;
    cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr);
  }
  addEventListener("resize", size);
  size();

  function step(t) {
    const dt = Math.min(.05, (t - last) / 1000); last = t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.font = `${FS}px "Share Tech Mono", ui-monospace, monospace`;
    ctx.textAlign = "center";
    for (const s of streams) {
      s.age += dt;
      if (s.age < s.delay) continue;
      const a = s.age - s.delay, fade = 1 - a / s.life;
      if (fade <= 0) { s.dead = true; continue; }
      s.vy += s.g * dt; s.y += s.vy * dt;
      if (Math.random() < .08) s.chars[Math.floor(Math.random() * s.len)] = bit();
      for (let k = 0; k < s.len; k++) {
        ctx.globalAlpha = fade * (1 - k / s.len);
        ctx.fillStyle = k === 0 ? "#ffd6dc" : "#ff1f3d";
        ctx.fillText(s.chars[k], s.x - scrollX, s.y - k * FS * s.stretch - scrollY);
      }
    }
    ctx.globalAlpha = 1;
    streams = streams.filter(s => !s.dead);
    if (streams.length) requestAnimationFrame(step);
    else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  return rect => {
    const cols = Math.max(3, Math.floor(rect.width / 11));
    for (let i = 0; i < cols; i++) {
      const len = 3 + Math.floor(Math.random() * 6);
      streams.push({
        x: rect.left + scrollX + (i + .5) * rect.width / cols,
        y: rect.top + scrollY + Math.random() * rect.height,
        vy: 10 + Math.random() * 40, g: 200 + Math.random() * 260,
        delay: Math.random() * .35, life: 1.3 + Math.random() * 1.3, age: 0,
        len, stretch: .8 + Math.random() * .5, chars: Array.from({ length: len }, bit)
      });
    }
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); }
  };
})();

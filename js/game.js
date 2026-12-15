/* Board engine: plays one Queens board at a time and keeps the save up to date.
   Screens (js/screens.js) decide which board to open and what happens after a solve. */
const $ = id => document.getElementById(id);
const boardEl = $("board"), statusEl = $("status"), tabsEl = $("tabs");
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// The save. Replaced by Storage.load() at boot (see screens.js).
//   solved:   { "ch1:0": { time } }                   best time in seconds; this is what unlocks things
//   progress: { "ch1:3": { cells, history, elapsed } } unfinished boards
//   seen:     ["ch1:intro", "ch1:outro"]              story screens already shown
//   daily:    { streak, best, last: "2026-12-15" }      daily-board streak
//   settings: { sound, auto }
// Board cells hold 0 empty, 1 ×, 2 bug, 3 × placed by the Auto × assist.
const freshSave = () => ({
  solved: {}, progress: {}, seen: [],
  daily: { streak: 0, best: 0, last: "" },
  settings: { sound: true, auto: false }
});
let save = freshSave();
const persist = () => Storage.save(save);

// Rank for one solve: S needs a fast, scan-free run. Par grows with the board's area.
const RANKS = "SABC";
function rankOf(n, secs, hints) {
  const par = Math.round(n * n * 2.2);
  if (!hints && secs <= par) return "S";
  if (hints <= 1 && secs <= par * 2) return "A";
  if (hints <= 3 && secs <= par * 4) return "B";
  return "C";
}
const betterRank = (a, b) => (!a ? b : !b ? a : RANKS.indexOf(a) <= RANKS.indexOf(b) ? a : b);

/* ---- Daily board: one generated puzzle per calendar day, the same for everyone. ---- */
const fmtDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dayKey = () => fmtDay(new Date());
const dayBefore = day => { const d = new Date(day + "T12:00:00"); d.setDate(d.getDate() - 1); return fmtDay(d); };
const DAILY_SIZES = [9, 6, 7, 7, 8, 8, 9];   // Sunday first: small early in the week, big at the weekend
function dailySpec() {
  const d = new Date();
  return { day: fmtDay(d), size: DAILY_SIZES[d.getDay()], seed: d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() };
}
const streakNow = () => (save.daily.last === dayKey() || save.daily.last === dayBefore(dayKey()) ? save.daily.streak : 0);
function bumpStreak(day) {
  const d = save.daily;
  if (d.last === day) return;
  d.streak = d.last === dayBefore(day) ? d.streak + 1 : 1;
  d.last = day;
  d.best = Math.max(d.best, d.streak);
  persist();
}

const keyOf = (ci, pi) => CHAPTERS[ci].id + ":" + pi;
const puzzleData = p => (p.rows ? p : generate(p.size, p.seed));

const games = new Map();   // live board state per puzzle, built on first visit
let cur = null;            // the board being played
const g = () => cur;

function getGame(ci, pi) {
  const key = keyOf(ci, pi);
  return games.get(key) || makeGame(key, ci, pi, puzzleData(CHAPTERS[ci].puzzles[pi]));
}
// The daily board lives outside the chapters: ci is -1 and `daily` holds its date.
function getDailyGame() {
  const { day, size, seed } = dailySpec(), key = "daily:" + day;
  if (games.has(key)) return games.get(key);
  const game = makeGame(key, -1, 0, generate(size, seed));
  game.daily = day;
  return game;
}

function makeGame(key, ci, pi, { rows, sol }) {
  const n = rows.length, saved = save.progress[key], done = save.solved[key];
  const game = {
    key, ci, pi, n, sol,
    reg: toZones(rows),
    cells: saved ? saved.cells : rows.map(() => Array(n).fill(0)),
    history: saved ? saved.history : [],
    hints: saved?.hints || 0,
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
    const t = seconds(game), prev = save.solved[key];
    save.solved[key] = { time: prev ? Math.min(prev.time, t) : t, rank: betterRank(prev?.rank, game.rank) };
    delete save.progress[key];
  } else if (game.history.length || game.hints) {
    save.progress[key] = { cells: game.cells, history: game.history, elapsed: seconds(game) * 1000, hints: game.hints };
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
  hinted = null;
  $("hint").textContent = "";
  const powerOn = !game.solved && !reducedMotion();
  els = game.reg.map((row, r) => row.map((reg, c) => {
    const b = document.createElement("div");
    b.className = "cell c" + reg + (powerOn ? " boot" : "");
    b.style.setProperty("--d", (r + c) * 35 + "ms");   // power-on sweeps in from the top-left corner
    b.setAttribute("role", "gridcell");
    b.dataset.r = r; b.dataset.c = c;
    b.style.setProperty("--bob", -Math.random() * 3 + "s");   // each bug idles out of step with the others
    b.addEventListener("animationend", e => { if (e.animationName !== "alarm" && e.animationName !== "ping") b.classList.remove("wave", "pop", "boot"); });
    boardEl.append(b);
    return b;
  }));
  Motion.attach(els, powerOn);
  update();
  if (game.solved) { showCleared(); onCleared(game, false); }
}

function showCleared() {
  const d = document.createElement("div");
  d.className = "cleared";
  const b = document.createElement("b"), s = document.createElement("span");
  b.textContent = "SOLVED";
  s.textContent = `TIME ${clock(seconds(g()))} · RESET TO REPLAY`;
  // This run's rank right after a solve; the best rank on a later visit.
  const rank = g().rank || save.solved[g().key]?.rank;
  if (rank) {
    const k = document.createElement("i");
    k.className = "rank r-" + rank;
    k.textContent = rank;
    k.setAttribute("aria-label", "Rank " + rank);
    d.append(k);
  }
  d.append(b, s);
  boardEl.append(d);
}

// Last queen placed: ripple, then the board glitches red and drips away as binary.
function finale(r0, c0) {
  const my = ++seq, game = g(), n = game.n;
  const later = (ms, fn) => setTimeout(() => { if (my === seq) fn(); }, ms);
  const end = () => { boardEl.classList.remove("fizzle"); boardEl.classList.add("done"); showCleared(); Sfx.win(); onCleared(game, true); };
  if (reducedMotion()) { later(400, end); return; }
  let maxD = 0;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) maxD = Math.max(maxD, Math.hypot(r - r0, c - c0) * 70);
  const fizzleAt = maxD + 650, meltAt = fizzleAt + 800, rowGap = 120;

  later(fizzleAt, () => {
    els.flat().forEach(b => { b.classList.remove("wave", "pop"); b.style.setProperty("--j", -Math.random() * .3 + "s"); });
    boardEl.classList.add("fizzle");
    Sfx.glitch();
  });
  later(meltAt, () => {
    Sfx.melt();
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
  const names = ["empty", "marked", "bug", "marked"];
  els.forEach((row, r) => row.forEach((b, c) => {
    const v = game.cells[r][c];
    b.classList.toggle("x", v === 1 || v === 3);
    b.classList.toggle("auto", v === 3);
    b.classList.toggle("q", v === 2);
    b.classList.toggle("bad", bad.has(r + "," + c));
    b.classList.toggle("cur", game.cur[0] === r && game.cur[1] === c);
    b.setAttribute("aria-label", `Row ${r + 1}, column ${c + 1}, ${names[v]}`);
  }));
  if (!game.solved && count === game.n && bad.size === 0) {
    game.solved = true;
    stopClock(game);
    game.rank = rankOf(game.n, seconds(game), game.hints);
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
  Motion.ripple(r0, c0);   // the hop itself; the classes above only add the flash
}

function renderStatus(count, badCount) {
  const game = g();
  if (count === undefined) { const k = conflicts(game); count = k.count; badCount = k.bad.size; }
  const t = clock(seconds(game));
  statusEl.className = game.solved ? "win" : "";
  statusEl.textContent = game.solved
    ? `> SOLVED IN ${t}  ·  ${game.daily ? "daily signal decoded" : chapterDone(game.ci) ? "chapter memory restored" : "log fragment recovered"}`
    : `> BUGS ${count}/${game.n}   TIME ${t}` + (game.hints ? `   SCANS ${game.hints}` : "") + (badCount ? `   ${badCount} in conflict` : "");
}

function renderTabs() {
  const game = g(), tail = `${game.n}×${game.n}${game.solved ? " · solved" : ""}`;
  tabsEl.textContent = game.daily
    ? `DAILY SIGNAL · ${game.daily} · ${tail}`
    : `CH${game.ci + 1} · ${game.pi + 1}/${CHAPTERS[game.ci].puzzles.length} · ${tail}`;
}

/* ---- Moves. History entries are [row, col, previous value, group]; one undo takes back a whole
   group, so a drag stroke or a bug plus its auto-× marks come off together. ---- */
let gidSeq = Date.now();
const isX = v => v === 1 || v === 3;
const reaches = (game, a, b, r, c) =>
  a === r || b === c || game.reg[a][b] === game.reg[r][c] || (Math.abs(a - r) <= 1 && Math.abs(b - c) <= 1);

function record(game, r, c, v, gid) {
  game.history.push([r, c, game.cells[r][c], gid]);
  game.cells[r][c] = v;
}
// Auto ×: mark every empty block a bug rules out.
function autoMark(game, r0, c0, gid) {
  for (let r = 0; r < game.n; r++) for (let c = 0; c < game.n; c++) {
    if (game.cells[r][c] === 0 && reaches(game, r0, c0, r, c)) record(game, r, c, 3, gid);
  }
}
// When a bug comes off, drop the auto marks that no remaining bug still explains.
function autoClear(game, gid) {
  const bugs = [];
  for (let r = 0; r < game.n; r++) for (let c = 0; c < game.n; c++) if (game.cells[r][c] === 2) bugs.push([r, c]);
  for (let r = 0; r < game.n; r++) for (let c = 0; c < game.n; c++) {
    if (game.cells[r][c] === 3 && !bugs.some(([a, b]) => reaches(game, a, b, r, c))) record(game, r, c, 0, gid);
  }
}

function setCell(r, c, v, gid = ++gidSeq) {
  const game = g(), old = game.cells[r][c];
  if (game.solved || old === v) return;
  if (!game.startedAt) game.startedAt = Date.now();
  clearHint();
  const from = game.history.length;
  record(game, r, c, v, gid);
  if (v === 2 && save.settings.auto) autoMark(game, r, c, gid);
  if (old === 2) autoClear(game, gid);
  update();
  persistGame(game);
  // Auto × marks that came or went with this move ripple outward from it.
  for (const [ar, ac] of game.history.slice(from + 1))
    Motion.kick(ar, ac, game.cells[ar][ac] ? "mark" : "clear", 60 + Math.hypot(ar - r, ac - c) * 35);
  if (v === 2) {
    const right = game.sol[r] === c, bad = els[r][c].classList.contains("bad");
    if (bad) Sfx.bad();
    else { Sfx.place(c); if (right) Sfx.good(c); }
    Motion.kick(r, c, bad ? "bad" : "bug");
    Motion.thump(bad);
    if (right) ripple(r, c);
  } else if (v === 0) { Sfx.clear(); Motion.kick(r, c, "clear"); }
  else { Sfx.mark(); Motion.kick(r, c, "mark"); }
  if (game.solved) {
    if (game.daily) bumpStreak(game.daily);
    finale(r, c);
  }
}
// empty → × → bug → empty. An auto × counts as a ×.
const cycle = (r, c) => { const v = g().cells[r][c]; setCell(r, c, v === 0 ? 1 : v === 2 ? 0 : 2); };

function undo() {
  const game = g();
  if (!game || game.solved || !game.history.length) return;
  clearHint();
  const gid = game.history.at(-1)[3];
  do {
    const [r, c, v] = game.history.pop();
    game.cells[r][c] = v;
    Motion.kick(r, c, "clear");
  } while (gid != null && game.history.length && game.history.at(-1)[3] === gid);
  update();
  persistGame(game);
  Sfx.clear();
}

// Turning Auto × on mid-board catches up on the bugs already placed.
function setAuto(on) {
  save.settings.auto = on;
  $("auto").setAttribute("aria-pressed", String(on));
  persist();
  const game = g();
  if (!on || !game || game.solved || $("game").hidden) return;
  const gid = ++gidSeq, before = game.history.length;
  for (let r = 0; r < game.n; r++) for (let c = 0; c < game.n; c++) if (game.cells[r][c] === 2) autoMark(game, r, c, gid);
  if (game.history.length === before) return;
  update();
  persistGame(game);
}

/* ---- Scan: highlight the next logical step (js/hints.js) and explain it. Each scan costs rank. ---- */
let hinted = null;
function clearHint() {
  if (!hinted) return;
  hinted = null;
  $("hint").textContent = "";
  els.flat().forEach(b => b.classList.remove("hint", "ctx"));
}
function scan() {
  const game = g();
  if (!game || game.solved) return;
  const h = findHint(game);
  if (!h) return;
  clearHint();
  hinted = h;
  game.hints++;
  if (!game.startedAt) game.startedAt = Date.now();
  (h.context || []).forEach(([r, c]) => els[r][c].classList.add("ctx"));
  h.target.forEach(([r, c]) => { els[r][c].classList.add("hint"); Motion.kick(r, c, "mark"); });
  $("hint").textContent = `> SCAN ${game.hints}: ${h.msg}`;
  Sfx.hint();
  persistGame(game);
  renderStatus();
}

/* ---- Pointer input: a tap cycles one block; a drag paints × across empty blocks
   (or wipes ×s, if the drag started on one). ---- */
let drag = null;
const cellAt = e => {
  const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest?.(".cell");
  return cell && boardEl.contains(cell) ? [+cell.dataset.r, +cell.dataset.c] : null;
};
function paint(r, c) {
  const v = g().cells[r][c];
  if (drag.to === 1 ? v === 0 : isX(v)) setCell(r, c, drag.to, drag.gid);
}
boardEl.addEventListener("pointerdown", e => {
  const cell = e.target.closest(".cell");
  if (!cell || e.button) return;
  const r = +cell.dataset.r, c = +cell.dataset.c, v = g().cells[r][c];
  drag = { id: e.pointerId, r, c, moved: false, to: v === 0 ? 1 : isX(v) ? 0 : null, gid: ++gidSeq };
});
addEventListener("pointermove", e => {
  if (!drag || e.pointerId !== drag.id) return;
  const at = cellAt(e);
  if (!at) return;
  const [r, c] = at;
  if (!drag.moved) {
    if (r === drag.r && c === drag.c) return;
    drag.moved = true;
    if (drag.to !== null) paint(drag.r, drag.c);
  }
  if (drag.to !== null) paint(r, c);
});
addEventListener("pointerup", e => {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (d.moved) return;
  g().cur = [d.r, d.c];
  cycle(d.r, d.c);
  update();
});
addEventListener("pointercancel", () => { drag = null; });
// Stops the browser treating a quick swipe on the board as a fling, which would swallow the next tap.
boardEl.addEventListener("touchmove", e => e.preventDefault(), { passive: false });

boardEl.addEventListener("keydown", e => {
  const game = g(), [r, c] = game.cur, n = game.n;
  const moves = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  const k = e.key;
  if (moves[k]) {
    game.cur = [Math.min(n - 1, Math.max(0, r + moves[k][0])), Math.min(n - 1, Math.max(0, c + moves[k][1]))];
    update();
  } else if (k === " " || k === "Enter") cycle(r, c);
  else if (e.ctrlKey || e.metaKey || e.altKey) return;
  else if (k === "x" || k === "X") setCell(r, c, isX(game.cells[r][c]) ? 0 : 1);
  else if ("qQbB".includes(k)) setCell(r, c, game.cells[r][c] === 2 ? 0 : 2);
  else if (k === "Backspace" || k === "Delete") setCell(r, c, 0);
  else if (k === "h" || k === "H") scan();
  else if (k === "z" || k === "Z") undo();
  else return;
  e.preventDefault();
});

$("undo").onclick = undo;
$("scan").onclick = scan;
$("auto").onclick = () => setAuto(!save.settings.auto);
// Replaying a solved board doesn't re-lock anything: the solve stays in save.solved.
$("reset").onclick = () => {
  const game = g();
  game.cells = game.cells.map(row => row.map(() => 0));
  game.history = []; game.elapsed = 0; game.startedAt = null; game.solved = false;
  game.hints = 0; game.rank = null;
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

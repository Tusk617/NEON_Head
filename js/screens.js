/* Screen flow: menu → chapters → puzzle list → game, with story screens in between.
   Unlocking: a chapter opens when its `unlockAfter` chapter is fully solved; inside a chapter,
   each puzzle opens when the one before it is solved. */
const SEQUENTIAL = true;                                  // false: every puzzle in an open chapter is playable
const UNLOCK_ALL = /[?&]unlock\b/.test(location.search);  // dev: open index.html?unlock to skip the locks

const isSolved = (ci, pi) => !!save.solved[keyOf(ci, pi)];
const solvedCount = ci => CHAPTERS[ci].puzzles.filter((_, pi) => isSolved(ci, pi)).length;
const chapterDone = ci => solvedCount(ci) === CHAPTERS[ci].puzzles.length;
function chapterOpen(ci) {
  const after = CHAPTERS[ci].unlockAfter;
  return UNLOCK_ALL || !after || chapterDone(CHAPTERS.findIndex(c => c.id === after));
}
const puzzleOpen = (ci, pi) =>
  chapterOpen(ci) && (UNLOCK_ALL || !SEQUENTIAL || pi === 0 || isSolved(ci, pi) || isSolved(ci, pi - 1));
const seen = id => save.seen.includes(id);
const markSeen = id => { if (!seen(id)) { save.seen.push(id); persist(); } };

let chIdx = 0;   // chapter shown on the puzzle list

const SCREENS = ["menu", "chapters", "puzzles", "game", "story"];
function show(name) {
  if (name !== "game" && cur?.startedAt) { stopClock(cur); persistGame(cur); }
  if (name !== "story") stopTyping();
  SCREENS.forEach(s => { $(s).hidden = s !== name; });
  // Replay the short power-up flash on the screen that just opened.
  const el = $(name);
  el.classList.remove("enter");
  void el.offsetWidth;
  el.classList.add("enter");
  scrollTo(0, 0);
  if (name === "menu") {
    const total = CHAPTERS.reduce((a, ch) => a + ch.puzzles.length, 0);
    $("menuSub").textContent = `A Queens logic story · ${CHAPTERS.length} chapters · ${total} boards`;
    const started = Object.keys({ ...save.solved, ...save.progress }).some(k => !k.startsWith("daily:"));
    $("start").textContent = started ? "CONTINUE" : "START";
    const { day, size } = dailySpec(), streak = streakNow();
    $("dailySub").textContent = (save.solved["daily:" + day] ? "✓ decoded" : `${size}×${size} · new today`)
      + (streak ? ` · streak ${streak}` : "");
    $("start").focus({ preventScroll: true });
  }
  if (name === "chapters") { renderChapters(); $("chapterGrid").querySelector("button:enabled")?.focus({ preventScroll: true }); }
  if (name === "puzzles") { renderPuzzles(); $("puzzleGrid").querySelector("button:enabled")?.focus({ preventScroll: true }); }
  // The screen's pieces spring in one after another (js/motion.js). The board deals itself in.
  const pieces = { menu: ".logo .l1, .logo .l2, .menu-sub, .menu-btns button", chapters: ".sel-title, .level-card, .sel-row button",
    puzzles: ".sel-title, .level-card, .sel-row button", story: ":scope > *" }[name];
  if (pieces) Motion.deal([...el.querySelectorAll(pieces)], name === "menu" ? 80 : 45);
}

function card(className, label, onClick, disabled) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "level-card " + className;
  b.disabled = !!disabled;
  b.setAttribute("aria-label", label);
  if (!disabled) b.onclick = onClick;
  return b;
}
function span(className, text) {
  const s = document.createElement("span");
  s.className = className; s.textContent = text;
  return s;
}

function renderChapters() {
  const grid = $("chapterGrid");
  grid.textContent = "";
  CHAPTERS.forEach((ch, ci) => {
    const open = chapterOpen(ci), done = chapterDone(ci), n = solvedCount(ci), total = ch.puzzles.length;
    const state = !open ? "Locked" : done ? "✓ Restored" : n ? `${n}/${total} recovered` : "New";
    const b = card("chapter-card" + (done ? " solved" : ""), `Chapter ${ci + 1}, ${ch.title}, ${state}`, () => openChapter(ci), !open);
    const meter = document.createElement("div");
    meter.className = "meter";
    meter.innerHTML = "<i></i>";
    meter.style.setProperty("--p", (100 * n / total) + "%");
    b.append(span("num", `CHAPTER ${ci + 1}`), span("title", open ? ch.title : "▒▒▒▒ ▒▒▒▒"), meter, span("state", state));
    grid.append(b);
  });
}

function openChapter(ci) {
  chIdx = ci;
  const ch = CHAPTERS[ci], id = ch.id + ":intro";
  if (ch.intro && !seen(id)) {
    markSeen(id);
    playStory(`Chapter ${ci + 1}`, ch.title, ch.intro, "", () => show("puzzles"));
  } else show("puzzles");
}

function renderPuzzles() {
  const ch = CHAPTERS[chIdx], grid = $("puzzleGrid");
  $("puzzlesTitle").textContent = `CH${chIdx + 1} // ${ch.title}`;
  $("logList").hidden = true;
  $("logsBtn").setAttribute("aria-pressed", "false");
  grid.textContent = "";
  ch.puzzles.forEach((p, pi) => {
    const open = puzzleOpen(chIdx, pi), key = keyOf(chIdx, pi);
    const solved = save.solved[key], prog = save.progress[key];
    const size = p.rows ? p.rows.length : p.size;
    const state = !open ? "Locked" : solved ? `✓ Solved · ${clock(solved.time)}`
      : prog ? "In progress" : "New";
    const b = card(solved ? "solved" : "", `Puzzle ${pi + 1}, ${size} by ${size}, ${state}${solved?.rank ? ", rank " + solved.rank : ""}`, () => play(chIdx, pi), !open);
    if (solved?.rank) b.append(span("rank r-" + solved.rank, solved.rank));
    if (open) {
      // Only open boards are generated, so a long locked chapter costs nothing to list.
      const game = getGame(chIdx, pi), preview = document.createElement("div");
      preview.className = "preview";
      preview.style.setProperty("--n", game.n);
      game.reg.forEach((row, r) => row.forEach((reg, c) => {
        const px = document.createElement("i");
        px.className = "c" + reg + (game.cells[r][c] === 2 ? " q" : "");
        preview.append(px);
      }));
      b.append(preview);
    } else b.append(span("lock", "?"));
    b.append(span("num", `${String(pi + 1).padStart(2, "0")}`), span("size", `${size} × ${size}`), span("state", state));
    grid.append(b);
  });
}

// Every fragment recovered so far in the open chapter, plus its intro and outro once seen.
function renderLogs() {
  const ch = CHAPTERS[chIdx], list = $("logList");
  list.textContent = "";
  const add = (head, text) => {
    const li = document.createElement("li");
    li.className = "terminal";
    li.append(span("head", head), document.createTextNode(text));
    list.append(li);
  };
  if (ch.intro && seen(ch.id + ":intro")) add("INTRO", ch.intro);
  ch.puzzles.forEach((p, pi) => { if (isSolved(chIdx, pi)) add(`PUZZLE ${pi + 1}`, p.fragment); });
  if (ch.outro && seen(ch.id + ":outro")) add("CHAPTER END", ch.outro);
  if (!list.children.length) add("NO DATA", "Solve a puzzle to recover a log.");
}
$("logsBtn").onclick = () => {
  const list = $("logList"), open = list.hidden;
  if (open) renderLogs();
  list.hidden = !open;
  $("logsBtn").setAttribute("aria-pressed", String(open));
};

function play(ci, pi) {
  chIdx = ci;
  startBoard(getGame(ci, pi));
}
function playDaily() { startBoard(getDailyGame()); }
function startBoard(game) {
  cur = game;
  $("toPuzzles").textContent = game.daily ? "Menu" : "Puzzles";
  show("game");
  if (!cur.solved && cur.history.length) cur.startedAt = Date.now();
  build();
  boardEl.focus({ preventScroll: true });
}

/* ---- Typewriter ---- */
let typing = null;
function stopTyping() { if (typing) { clearInterval(typing.timer); typing = null; } }
// Types `text` into `el`; `then` runs once the whole text is shown (also when skipped).
function typeInto(el, text, instant, then) {
  stopTyping();
  el.classList.remove("typing");
  if (instant || reducedMotion()) { el.textContent = text; then?.(); return; }
  let i = 0;
  el.textContent = "";
  el.classList.add("typing");
  const finish = () => { stopTyping(); el.textContent = text; el.classList.remove("typing"); then?.(); };
  typing = { finish, timer: setInterval(() => {
    i += 2;
    el.textContent = text.slice(0, i);
    if (i % 4 === 0 && /\S/.test(text[i - 1] || "")) Sfx.type();
    if (i >= text.length) finish();
  }, 24) };
}
const skipTyping = () => { if (typing) { typing.finish(); return true; } return false; };

/* ---- After a solve: the puzzle's fragment types out under the board. ---- */
function onCleared(game, fresh) {
  const log = $("log"), next = $("logNext");
  log.hidden = false;
  if (game.daily) {
    const { streak, best } = save.daily, rank = game.rank || save.solved[game.key]?.rank;
    $("logHead").textContent = `DAILY SIGNAL · ${game.daily}`;
    next.textContent = "Menu";
    next.onclick = () => { if (!skipTyping()) show("menu"); };
    typeInto($("logText"),
      `Signal decoded in ${clock(seconds(game))}${rank ? " · rank " + rank : ""}.\n` +
      `Streak: ${streak} day${streak === 1 ? "" : "s"} · best ${best}.\nNext signal arrives at midnight.`, !fresh);
    if (fresh) log.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "nearest" });
    return;
  }
  const ch = CHAPTERS[game.ci], p = ch.puzzles[game.pi];
  $("logHead").textContent = `RECOVERED · PUZZLE ${game.pi + 1}`;
  const outroDue = chapterDone(game.ci) && ch.outro && !seen(ch.id + ":outro");
  const hasNext = game.pi + 1 < ch.puzzles.length;
  next.textContent = outroDue ? "Continue ▸" : hasNext ? "Next puzzle ▸" : "Chapters";
  next.onclick = () => {
    if (skipTyping()) return;
    if (outroDue) playOutro(game.ci);
    else if (hasNext) play(game.ci, game.pi + 1);
    else show("chapters");
  };
  typeInto($("logText"), p.fragment || "", !fresh);
  if (fresh) log.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "nearest" });
}

function playOutro(ci) {
  const ch = CHAPTERS[ci];
  markSeen(ch.id + ":outro");
  const unlocked = CHAPTERS.findIndex(c => c.unlockAfter === ch.id);
  const extra = unlocked >= 0 ? `>> CHAPTER ${unlocked + 1} UNLOCKED: ${CHAPTERS[unlocked].title}` : ">> END OF RECOVERED MEMORY";
  playStory(`Chapter ${ci + 1} complete`, ch.title, ch.outro, extra, () => show("chapters"));
}

/* ---- Story screen ---- */
let storyDone = null;
function playStory(kicker, title, text, unlockLine, done) {
  $("storyKicker").textContent = kicker;
  $("storyTitle").textContent = title;
  storyDone = done;
  show("story");
  const el = $("storyText"), btn = $("storyNext");
  btn.textContent = "Skip ▸▸";
  typeInto(el, text, false, () => {
    if (unlockLine) el.append(span("unlock", unlockLine));
    btn.textContent = "Continue";
  });
  btn.focus({ preventScroll: true });
}
$("storyNext").onclick = () => { if (!skipTyping()) storyDone?.(); };
$("storyText").onclick = skipTyping;

/* ---- Buttons ---- */
$("start").onclick = () => show("chapters");
$("toMenu").onclick = () => show("menu");
$("toChapters").onclick = () => show("chapters");
$("toPuzzles").onclick = () => show(cur?.daily ? "menu" : "puzzles");
$("daily").onclick = playDaily;
function applySettings() {
  Sfx.setOn(save.settings.sound);
  $("sound").setAttribute("aria-pressed", String(save.settings.sound));
  $("sound").textContent = save.settings.sound ? "Sound on" : "Sound off";
  $("auto").setAttribute("aria-pressed", String(save.settings.auto));
}
$("sound").onclick = () => { save.settings.sound = !save.settings.sound; persist(); applySettings(); };
$("wipe").onclick = async () => {
  if (!confirm("Erase all progress and story? This can't be undone.")) return;
  await Storage.clear();
  save = { ...freshSave(), settings: save.settings };   // sound and assist choices survive a wipe
  persist();
  games.clear();
  cur = null;
  show("menu");
};

/* ---- Boot: load the save, then show the menu. ---- */
(async () => {
  const loaded = await Storage.load();
  const fresh = freshSave();
  if (loaded) {
    save = { ...fresh, ...loaded, daily: { ...fresh.daily, ...loaded.daily }, settings: { ...fresh.settings, ...loaded.settings } };
  }
  // Yesterday's daily board is gone for good; only the streak carries over.
  const today = "daily:" + dayKey();
  for (const bag of [save.solved, save.progress]) {
    for (const k of Object.keys(bag)) if (k.startsWith("daily:") && k !== today) delete bag[k];
  }
  applySettings();
  show("menu");
})();

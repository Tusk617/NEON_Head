/* Springy motion for the board and the menus: blocks, cards and buttons squash when pressed, lean
   toward the cursor, and hop, wobble and settle when something happens to them. Every moving
   thing is a "body" whose offset, scale and rotation each chase a target on a damped spring, so
   motion overshoots and settles instead of playing a fixed clip.
   Bodies are written through the separate `translate`, `scale` and `rotate` CSS properties, which
   stack with the `transform` used by the keyframe animations in neon.css (glitch, melt, shake).
   Loaded before game.js. game.js calls Motion.attach() per board and Motion.kick() per move;
   screens.js calls Motion.deal() when a screen opens. Buttons need no wiring: any <button> on the
   page reacts to the pointer. */
const Motion = (() => {
  const board = document.getElementById("board");
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  // [stiffness, damping, "close enough" distance]. Lower damping = more bounce.
  const SPEC = {
    x:  [240, 12, .02], y:  [240, 12, .02],     // px
    s:  [260, 13, .0005],                       // scale
    rx: [180, 16, .02], ry: [180, 16, .02],     // tilt toward the cursor, degrees
    rz: [200, 9, .02]                           // wobble, degrees
  };
  const PROPS = Object.keys(SPEC);
  // How a body answers the pointer: scale under the cursor, scale while held down, and the most
  // it tilts in degrees (0 = work it out from the element's size, so big cards tilt less).
  const CELL = { lift: 1.06, press: .88, tilt: 16, raise: true };
  const BUTTON = { lift: 1.05, press: .93, tilt: 0, raise: false };
  const CARD = { lift: 1.05, press: .95, tilt: 0, raise: true };
  const REACTIVE = ".cell, button";

  const byEl = new WeakMap();
  const body = (el, kind = BUTTON) => {
    const b = { el, kind };
    for (const p of PROPS) b[p] = { x: p === "s" ? 1 : 0, v: 0, t: p === "s" ? 1 : 0 };
    byEl.set(el, b);
    return b;
  };
  const bodyOf = el => byEl.get(el) || body(el, el.classList.contains("level-card") ? CARD : BUTTON);

  let cells = [];                 // board bodies, [row][col]
  const live = new Set();         // bodies still moving
  const held = new Set();         // bodies shrunk out of sight, waiting for their turn to be dealt in
  let queue = [];                 // delayed actions: { at, fn, tag }
  let running = false, last = 0, hover = null, pressed = null;

  // Things that lean a few degrees toward the mouse wherever it is on the page.
  const leaners = [[body(board), 3], [body(document.querySelector(".logo")), 5]];

  // Advance one body; returns false once it has come to rest.
  function step(b, dt) {
    const n = Math.ceil(dt * 120), h = dt / n;
    let moving = false;
    for (const p of PROPS) {
      const q = b[p], [k, d, eps] = SPEC[p];
      for (let i = 0; i < n; i++) {
        q.v += (-k * (q.x - q.t) - d * q.v) * h;
        q.x += q.v * h;
      }
      if (Math.abs(q.x - q.t) < eps && Math.abs(q.v) < eps * 10) { q.x = q.t; q.v = 0; }
      else moving = true;
    }
    return moving;
  }

  function write(b) {
    const st = b.el.style, { x, y, s, rx, ry, rz } = b;
    st.translate = x.x || y.x ? `${x.x.toFixed(2)}px ${y.x.toFixed(2)}px` : "";
    st.scale = s.x !== 1 ? s.x.toFixed(4) : "";
    // The three small rotations are combined into one turn about a single axis.
    const a = Math.hypot(rx.x, ry.x, rz.x);
    st.rotate = a > .01 ? `${(rx.x / a).toFixed(4)} ${(ry.x / a).toFixed(4)} ${(rz.x / a).toFixed(4)} ${a.toFixed(2)}deg` : "";
    if (b.kind.raise) st.zIndex = s.x > 1.02 ? "3" : "";   // a lifted block sits above its neighbours
  }

  function frame(t) {
    const dt = Math.min(.05, (t - last) / 1000);
    last = t;
    if (queue.length) {
      const due = queue.filter(q => q.at <= t);
      queue = queue.filter(q => q.at > t);
      due.forEach(q => q.fn());
    }
    if (dt > 0) for (const b of live) {
      if (!step(b, dt)) live.delete(b);
      write(b);
    }
    if (live.size || queue.length) requestAnimationFrame(frame);
    else running = false;
  }
  function run() {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  }
  const wake = b => { live.add(b); run(); };
  const later = (ms, fn, tag) => { queue.push({ at: performance.now() + ms, fn, tag }); run(); };

  const spin = max => (Math.random() < .5 ? -1 : 1) * max * (.6 + Math.random() * .4);
  // Impulses: a shove to a body's velocity; the spring brings it back.
  const KICKS = {
    mark:  b => { b.s.v += 2.2; b.rz.v += spin(70); },
    clear: b => { b.s.v -= 2.4; b.rz.v += spin(50); },
    bug:   b => { b.s.v += 5; b.y.v -= 160; b.rz.v += spin(190); },
    bad:   b => { b.s.v += 3; b.rz.v += spin(430); },
    wave:  b => { b.s.v += 2.4; b.y.v -= 230; b.rz.v += spin(60); }
  };

  // Where a body wants to rest, given whether it is pressed or under the cursor.
  function settle(b) {
    if (held.has(b)) return;
    b.s.t = b === pressed ? b.kind.press : b === hover ? b.kind.lift : 1;
    if (b !== hover) b.rx.t = b.ry.t = 0;
    wake(b);
  }
  function setHover(b) {
    if (b === hover) return;
    const old = hover;
    hover = b;
    if (old) settle(old);
    if (b) settle(b);
  }
  // The block, card or button under a pointer event, if it is one that reacts.
  function reactive(e) {
    const el = e.target.closest?.(REACTIVE);
    return el && !el.disabled ? bodyOf(el) : null;
  }

  const clamp = v => Math.max(-1, Math.min(1, v));
  addEventListener("pointermove", e => {
    if (still.matches || e.pointerType === "touch") return;
    const b = reactive(e);
    setHover(b);
    if (b && !held.has(b)) {
      // Lean so the corner under the cursor dips away, like pressing on a floating tile.
      const r = b.el.getBoundingClientRect();
      const tilt = b.kind.tilt || Math.max(3, Math.min(12, 1300 / Math.max(r.width, r.height)));
      b.ry.t = clamp((e.clientX - r.left) / r.width * 2 - 1) * tilt;
      b.rx.t = -clamp((e.clientY - r.top) / r.height * 2 - 1) * tilt;
      wake(b);
    }
    for (const [lb, max] of leaners) {
      if (!lb.el.offsetParent) continue;           // on a hidden screen
      const r = lb.el.getBoundingClientRect();
      lb.ry.t = clamp((e.clientX - (r.left + r.width / 2)) / (innerWidth / 2)) * max;
      lb.rx.t = -clamp((e.clientY - (r.top + r.height / 2)) / (innerHeight / 2)) * max;
      wake(lb);
    }
  });
  document.documentElement.addEventListener("pointerleave", () => setHover(null));
  addEventListener("pointerdown", e => {
    if (still.matches || e.button) return;
    const b = reactive(e);
    if (!b) return;
    pressed = b;
    settle(b);
  });
  const release = () => {
    if (!pressed) return;
    const b = pressed;
    pressed = null;
    settle(b);
  };
  addEventListener("pointerup", release);
  addEventListener("pointercancel", release);

  function reset(b) {
    held.delete(b);
    for (const p of PROPS) Object.assign(b[p], { x: p === "s" ? 1 : 0, v: 0, t: p === "s" ? 1 : 0 });
    write(b);
  }
  still.addEventListener?.("change", () => {
    if (!still.matches) return;
    queue = []; hover = pressed = null;
    [...live, ...held, ...cells.flat(), ...leaners.map(l => l[0])].forEach(reset);
    live.clear();
  });

  return {
    /* Take over a freshly built board. `els` is the [row][col] grid of blocks. With `dealIn`,
       blocks start small and low and spring into place along the power-on sweep. */
    attach(els, dealIn) {
      queue = queue.filter(q => q.tag !== "board");
      cells.flat().forEach(b => live.delete(b));
      reset(leaners[0][0]);
      cells = els.map(row => row.map(el => body(el, CELL)));
      if (!dealIn || still.matches) return;
      cells.forEach((row, r) => row.forEach((b, c) => {
        b.s.x = b.s.t = .5;
        b.y.x = b.y.t = 14;
        write(b);
        later((r + c) * 35, () => { b.s.t = 1; b.y.t = 0; b.rz.v += spin(90); wake(b); }, "board");
      }));
    },
    // Shove one block: "mark", "clear", "bug", "bad" or "wave", optionally after a delay.
    kick(r, c, kind, delay = 0) {
      const b = cells[r]?.[c];
      if (!b || still.matches) return;
      const go = () => { KICKS[kind](b); wake(b); };
      if (delay) later(delay, go, "board"); else go();
    },
    // A wave of hops spreading out from one block.
    ripple(r0, c0) {
      if (still.matches) return;
      cells.forEach((row, r) => row.forEach((b, c) => {
        if (r !== r0 || c !== c0) later(Math.hypot(r - r0, c - c0) * 70, () => { KICKS.wave(b); wake(b); }, "board");
      }));
    },
    // Jolt the board itself: a downward thump for a good move, a sideways rattle for a bad one.
    thump(bad) {
      if (still.matches) return;
      const b = leaners[0][0];
      if (bad) { b.x.v += spin(320); b.rz.v += spin(40); }
      else b.y.v += 150;
      wake(b);
    },
    /* Deal a list of elements onto the screen one after another, `gap` ms apart: each stays out
       of sight until its turn, then pops up from below with a little twist. */
    deal(els, gap = 45) {
      if (still.matches) return;
      els.forEach((el, i) => {
        const b = bodyOf(el);
        reset(b);
        held.add(b);
        b.s.x = b.s.t = 0;
        write(b);
        later(40 + i * gap, () => {
          if (!held.delete(b)) return;             // already dealt, or reset meanwhile
          b.s.x = .6; b.y.x = 22; b.rz.x = spin(5);
          settle(b);
        });
      });
    }
  };
})();

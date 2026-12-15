/* Background effects: the menu eye that follows the cursor, and the pixel rain. */

/* ---- Menu eye follows the cursor; after 3s without movement it goes back to scanning. ---- */
(() => {
  const svg = document.querySelector("#menu .eye");
  // Give the menu eye its own copy of the parts, so moving its pupil doesn't move the other eyes.
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.replaceChildren(...[...$("robot-eye").children].map(n => n.cloneNode(true)));
  // The logo eye and the eye of the head in the backdrop both follow the cursor.
  const eyes = [svg, document.querySelector("#scene .sc-eye")].filter(Boolean)
    .map(el => ({ el, pupil: el.querySelector(".pupil") }));
  const MAX = 11;                                        // how far a pupil can travel inside its lens
  let idle;
  addEventListener("pointermove", e => {
    if ($("menu").hidden) return;
    for (const { el, pupil } of eyes) {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const dist = Math.hypot(dx, dy);
      const k = dist ? MAX * Math.min(1, dist / (r.width * 3)) / dist : 0;
      pupil.classList.add("tracking");
      pupil.style.transform = `translate(${(dx * k).toFixed(2)}px, ${(dy * k).toFixed(2)}px)`;
    }
    clearTimeout(idle);
    idle = setTimeout(() => eyes.forEach(({ pupil }) => { pupil.classList.remove("tracking"); pupil.style.transform = ""; }), 3000);
  });
})();

/* ---- Pixel rain: drawn on a low-res canvas, then scaled up with hard pixel edges. ---- */
(() => {
  const PX = 3;                                   // one rain pixel = 3 screen pixels
  const cv = $("rain"), ctx = cv.getContext("2d");
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const COLORS = ["#00e5ff", "#7fd8ff", "#ff2bd6", "#a855ff"];
  let W = 0, H = 0, drops = [], splashes = [], last = 0;

  const newDrop = top => ({
    x: Math.floor(Math.random() * W),
    y: top ? -Math.random() * H * .3 : Math.random() * H,
    len: 3 + Math.floor(Math.random() * 5),
    v: 55 + Math.random() * 70,                   // rain pixels per second
    col: Math.random() < .8 ? COLORS[Math.floor(Math.random() * 2)] : COLORS[2 + Math.floor(Math.random() * 2)],
    a: .2 + Math.random() * .35,
    stop: H - Math.floor(Math.random() * H * .5)   // lands somewhere in the lower half
  });

  function resize() {
    W = Math.ceil(innerWidth / PX); H = Math.ceil(innerHeight / PX);
    cv.width = W; cv.height = H;
    const count = Math.round(W * H / 380);
    drops = Array.from({ length: count }, () => newDrop(false));
    splashes = [];
    if (still.matches) draw(0);
  }

  function draw(dt) {
    ctx.clearRect(0, 0, W, H);
    for (const d of drops) {
      d.y += d.v * dt;
      if (d.y >= d.stop) {
        splashes.push({ x: d.x, y: Math.floor(d.stop), t: 0, col: d.col, a: d.a });
        Object.assign(d, newDrop(true));
      }
      ctx.globalAlpha = d.a;
      ctx.fillStyle = d.col;
      const y = Math.floor(d.y);
      ctx.fillRect(d.x, y - d.len, 1, d.len);
      ctx.globalAlpha = Math.min(1, d.a + .35);
      ctx.fillRect(d.x, y, 1, 1);                 // bright leading pixel
    }
    splashes = splashes.filter(s => (s.t += dt) < .28);
    for (const s of splashes) {
      const k = Math.floor(s.t / .07) + 1;        // splash spreads one pixel per step
      ctx.globalAlpha = s.a * (1 - s.t / .28);
      ctx.fillStyle = s.col;
      ctx.fillRect(s.x - k, s.y - Math.max(0, 2 - k), 1, 1);
      ctx.fillRect(s.x + k, s.y - Math.max(0, 2 - k), 1, 1);
      if (k === 1) ctx.fillRect(s.x, s.y - 2, 1, 1);
    }
    ctx.globalAlpha = 1;
  }

  function loop(t) {
    const dt = Math.min(.05, (t - last) / 1000 || 0);
    last = t;
    if (!still.matches) draw(dt);
    requestAnimationFrame(loop);
  }

  addEventListener("resize", resize);
  still.addEventListener?.("change", resize);
  resize();
  requestAnimationFrame(loop);
})();

/* Sound: every effect is synthesised with WebAudio, so there are no audio files to load.
   Browsers only allow sound after a tap or key press, so the audio context is created on the
   first one. Sfx.setOn(false) silences everything, including the rain ambience. */
const Sfx = (() => {
  let ctx = null, master = null, noiseBuf = null, on = true;
  const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];   // minor pentatonic: any two notes sound fine together

  function init() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (ctx || !AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = .5;
    master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    ambience();
  }
  function wake() {
    if (!on || document.hidden) return;
    init();
    if (ctx?.state === "suspended") ctx.resume();
  }
  addEventListener("pointerdown", wake, true);
  addEventListener("keydown", wake, true);
  document.addEventListener("visibilitychange", () => { if (document.hidden) ctx?.suspend(); else if (ctx) wake(); });

  const ready = () => on && ctx && ctx.state === "running";

  function tone(freq, dur, { type = "square", vol = .1, at = 0, slide = 0 } = {}) {
    if (!ready()) return;
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t); o.stop(t + dur + .02);
  }
  function burst(dur, { vol = .08, at = 0, freq = 2000, q = 1 } = {}) {
    if (!ready()) return;
    const t = ctx.currentTime + at, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf;
    f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random()); src.stop(t + dur + .02);
  }

  // Looping rain hiss and a low two-oscillator hum. Runs for as long as the context does.
  function ambience() {
    const rain = ctx.createBufferSource(), lp = ctx.createBiquadFilter(), rg = ctx.createGain();
    rain.buffer = noiseBuf; rain.loop = true;
    lp.type = "lowpass"; lp.frequency.value = 1400;
    rg.gain.value = .035;
    rain.connect(lp).connect(rg).connect(master);
    rain.start();
    const hp = ctx.createBiquadFilter(), hg = ctx.createGain();
    hp.type = "lowpass"; hp.frequency.value = 180;
    hg.gain.value = .05;
    hp.connect(hg).connect(master);
    for (const f of [55, 55.6]) {
      const o = ctx.createOscillator();
      o.type = "sawtooth"; o.frequency.value = f;
      o.connect(hp); o.start();
    }
  }

  const note = i => 330 * 2 ** (SCALE[i % SCALE.length] / 12);
  return {
    get on() { return on; },
    setOn(v) { on = !!v; if (on) wake(); else ctx?.suspend(); },
    ui()    { tone(660, .03, { vol: .04 }); },
    mark()  { tone(990, .035, { vol: .04 }); },
    clear() { tone(330, .06, { vol: .05, slide: .6 }); },
    place(col) { tone(note(col), .09, { vol: .08 }); },
    good(col) {
      tone(note(col) * 1.5, .09, { type: "triangle", vol: .12, at: .07 });
      tone(note(col) * 2, .16, { type: "triangle", vol: .12, at: .14 });
    },
    bad() {
      tone(110, .2, { type: "sawtooth", vol: .09, slide: .7 });
      tone(117, .2, { type: "sawtooth", vol: .09, slide: .7 });
    },
    hint() {
      tone(1320, .5, { type: "sine", vol: .1 });
      tone(1320, .4, { type: "sine", vol: .04, at: .2 });
    },
    type()  { tone(1100 + Math.random() * 400, .012, { vol: .012 }); },
    glitch() {
      for (let i = 0; i < 12; i++) {
        const at = Math.random() * .8;
        if (i % 2) burst(.05, { at, freq: 600 + Math.random() * 4000, q: 4, vol: .1 });
        else tone(80 + Math.random() * 900, .04, { at, type: "sawtooth", vol: .05 });
      }
    },
    melt()  { burst(1.6, { freq: 900, q: .7, vol: .07 }); tone(440, 1.4, { type: "sawtooth", vol: .04, slide: .12 }); },
    win()   { [0, 2, 3, 5].forEach((s, i) => tone(note(s) * (i === 3 ? 2 : 1), i === 3 ? .5 : .12, { type: "square", vol: .09, at: i * .11 })); }
  };
})();

document.addEventListener("click", e => { if (e.target.closest?.("button")) Sfx.ui(); });

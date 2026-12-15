/* Main-menu backdrop: the robot head lying in rain-soaked ruins.
   Flat cel-shaded vector art, built here as one SVG so the game still needs no image files.
   The drawing is 1600x900 and is cropped to fill the screen, anchored bottom-centre, so the head
   (centre-bottom) stays in view on a phone in portrait. Keep anything important between x=600 and x=1000. */
(() => {
  const host = $("scene");
  if (!host) return;

  // Seeded, so the ruins look the same on every load.
  let seed = 7714;
  const rnd = () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const R = (a, b) => a + rnd() * (b - a);
  const I = (a, b) => Math.floor(R(a, b + 1));
  const pick = list => list[Math.floor(rnd() * list.length)];

  /* ---- Far city: intact towers with a few lit windows. ---- */
  function skyline(base, minH, maxH, fill, lit) {
    let out = "", x = -20;
    while (x < 1620) {
      const w = I(36, 104), h = I(minH, maxH), y = base - h;
      out += `<rect x="${x}" y="${y}" width="${w}" height="${h + 60}" fill="${fill}"/>`;
      if (rnd() < .3) out += `<rect x="${x + I(6, w - 8)}" y="${y - I(14, 46)}" width="2" height="48" fill="${fill}"/>`;
      for (let wy = y + 10; wy < base - 12; wy += 14)
        for (let wx = x + 6; wx < x + w - 8; wx += 10)
          if (rnd() < lit) out += `<rect x="${wx}" y="${wy}" width="4" height="6" fill="${pick(["#ff2bd6", "#ff2bd6", "#00e5ff", "#ffb36b"])}" opacity="${R(.25, .7).toFixed(2)}"/>`;
      x += w + I(-6, 12);
    }
    return out;
  }

  /* ---- A ruined block: jagged top that collapses toward one side, gutted windows, rebar. ---- */
  function ruin(x, w, base, h, slope, fill, edge) {
    const top = [];
    for (let px = 0; px <= w; px += I(12, 26)) {
      const t = px / w;
      top.push([x + px, base - h + (slope > 0 ? t : 1 - t) * Math.abs(slope) + R(0, 38)]);
    }
    top.push([x + w, top[top.length - 1][1] + R(0, 20)]);
    const topAt = px => top.reduce((best, p) => Math.abs(p[0] - px) < Math.abs(best[0] - px) ? p : best)[1];
    let out = `<path d="M${x} ${base + 40} L${top.map(p => p.map(Math.round).join(" ")).join(" L")} L${x + w} ${base + 40}Z" fill="${fill}"/>`;
    out += `<path d="M${x} ${base + 40} L${top.slice(0, 3).map(p => p.map(Math.round).join(" ")).join(" L")}" fill="none" stroke="${edge}" stroke-width="2"/>`;
    for (let wy = base - h + 30; wy < base - 20; wy += 34)
      for (let wx = x + 14; wx < x + w - 22; wx += 30) {
        if (wy < topAt(wx + 8) + 16 || rnd() < .2) continue;
        const through = rnd() < .22;                       // some windows show the sky behind
        out += `<rect x="${wx}" y="${wy}" width="16" height="20" fill="${through ? "#3b1650" : "#07060f"}"/>`;
        if (!through && rnd() < .3) out += `<path d="M${wx} ${wy} l16 0 l-10 8z" fill="${edge}"/>`;
      }
    for (let i = 0; i < 4; i++) {
      const p = pick(top);
      out += `<path d="M${Math.round(p[0])} ${Math.round(p[1]) + 4} l${I(-8, 8)} ${-I(16, 44)}" stroke="${fill}" stroke-width="2" fill="none"/>`;
    }
    return out;
  }

  /* ---- Loose rubble on the ground. ---- */
  function rubble(count, y0, y1) {
    let out = "";
    for (let i = 0; i < count; i++) {
      const x = R(-20, 1600), y = R(y0, y1), s = R(8, 34) * (.6 + (y - y0) / (y1 - y0));
      const a = [x, y], b = [x + s * R(.5, 1), y - s * R(.3, .7)], c = [x + s * R(1.2, 1.7), y - s * R(0, .3)], d = [x + s * R(.9, 1.4), y + s * R(.1, .3)];
      const f = n => n.map(v => v.toFixed(0)).join(" ");
      out += `<path d="M${f(a)} L${f(b)} L${f(c)} L${f(d)}Z" fill="${pick(["#15102b", "#1d1638", "#100c22"])}"/>`;
      out += `<path d="M${f(a)} L${f(b)} L${f(c)}" fill="none" stroke="#33285c" stroke-width="1.5"/>`;
    }
    return out;
  }

  // The bug icon from the board, reused as a neon shop sign.
  const BUG = "M2 0h1v1h-1zM8 0h1v1h-1zM3 1h1v1h-1zM7 1h1v1h-1zM2 2h7v1h-7zM2 3h1v1h-1zM4 3h3v1h-3zM8 3h1v1h-1zM0 4h1v1h-1zM2 4h7v1h-7zM10 4h1v1h-1zM1 5h4v1h-4zM6 5h4v1h-4zM2 6h3v1h-3zM6 6h3v1h-3zM0 7h5v1h-5zM6 7h5v1h-5zM2 8h3v1h-3zM6 8h3v1h-3zM1 9h4v1h-4zM6 9h4v1h-4zM0 10h1v1h-1zM3 10h5v1h-5zM10 10h1v1h-1z";

  let barbs = "";
  for (let x = 1240; x < 1610; x += 20) barbs += `<circle cx="${x}" cy="${556 - (x - 1240) * .055}" r="11"/>`;

  // The eye is the same drawing as the logo eye, plus two shutter lids for the blink.
  const eye = $("robot-eye").innerHTML;

  host.innerHTML = `
<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs>
    <linearGradient id="sc-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#07060f"/><stop offset=".3" stop-color="#07060f"/>
      <stop offset=".3" stop-color="#0d0a20"/><stop offset=".48" stop-color="#0d0a20"/>
      <stop offset=".48" stop-color="#170f33"/><stop offset=".62" stop-color="#170f33"/>
      <stop offset=".62" stop-color="#25123f"/><stop offset=".74" stop-color="#25123f"/>
      <stop offset=".74" stop-color="#3a154d"/><stop offset=".84" stop-color="#3a154d"/>
      <stop offset=".84" stop-color="#551a5a"/><stop offset=".93" stop-color="#551a5a"/>
      <stop offset=".93" stop-color="#74205f"/><stop offset="1" stop-color="#74205f"/>
    </linearGradient>
    <radialGradient id="sc-red"><stop offset="0" stop-color="#ff1f3d" stop-opacity=".55"/><stop offset=".5" stop-color="#ff1f3d" stop-opacity=".16"/><stop offset="1" stop-color="#ff1f3d" stop-opacity="0"/></radialGradient>
    <radialGradient id="sc-cyan"><stop offset="0" stop-color="#00e5ff" stop-opacity=".4"/><stop offset="1" stop-color="#00e5ff" stop-opacity="0"/></radialGradient>
    <radialGradient id="sc-pink"><stop offset="0" stop-color="#ff2bd6" stop-opacity=".35"/><stop offset="1" stop-color="#ff2bd6" stop-opacity="0"/></radialGradient>
    <pattern id="sc-mesh" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M0 7L7 0L14 7L7 14Z" fill="none" stroke="#3d376a" stroke-width="1.3"/></pattern>
    <clipPath id="sc-lens"><circle cx="50" cy="50" r="31.5"/></clipPath>
  </defs>

  <rect width="1600" height="660" fill="url(#sc-sky)"/>
  <circle cx="1150" cy="330" r="150" fill="#5a1c62"/>
  <circle cx="1150" cy="330" r="150" fill="#74205f" clip-path="inset(55% 0 0 0)"/>
  <path d="M1000 300h300M1010 356h280M1040 404h220" stroke="#25123f" stroke-width="7" opacity=".7"/>

  <g>${skyline(610, 120, 330, "#1b1138", .1)}</g>
  <g class="sc-fog"><ellipse cx="500" cy="590" rx="620" ry="46" fill="#74205f" opacity=".35"/><ellipse cx="1300" cy="560" rx="520" ry="38" fill="#551a5a" opacity=".4"/></g>

  <g>
    ${ruin(30, 250, 650, 430, 170, "#120c27", "#2f2055")}
    ${ruin(300, 170, 650, 230, -80, "#150e2c", "#2f2055")}
    ${ruin(520, 110, 650, 120, 50, "#120c27", "#2f2055")}
    ${ruin(915, 150, 650, 250, -110, "#150e2c", "#2f2055")}
    ${ruin(1190, 230, 650, 400, -190, "#120c27", "#2f2055")}
    ${ruin(1430, 190, 650, 300, 120, "#150e2c", "#2f2055")}
  </g>

  <!-- Neon sign, half dead -->
  <g transform="translate(938 470)">
    <path d="M-22 6h24M-22 58h24" stroke="#07060f" stroke-width="4"/>
    <rect width="70" height="78" fill="#07060f" stroke="#2f2055" stroke-width="2"/>
    <circle cx="35" cy="39" r="70" fill="url(#sc-cyan)" class="sc-neon"/>
    <path class="sc-neon" transform="translate(10 12) scale(4.6)" fill="#9df6ff" d="${BUG}"/>
  </g>

  <!-- Ground -->
  <path d="M0 648 L140 640 L330 652 L520 642 L700 650 L900 640 L1100 652 L1330 642 L1600 650 V900 H0Z" fill="#0b0919"/>
  <path d="M0 648 L140 640 L330 652 L520 642 L700 650 L900 640 L1100 652 L1330 642 L1600 650" fill="none" stroke="#2f2055" stroke-width="2"/>
  <g>${rubble(70, 660, 800)}</g>

  <!-- Fence and barrier, right -->
  <g>
    <path fill-rule="evenodd" fill="url(#sc-mesh)" d="M1240 558 L1610 538 V800 H1250Z M1380 640 l40 -22 l34 30 l-12 50 l-46 8 l-26 -30Z"/>
    <path d="M1240 550 L1252 810 M1430 540 L1436 810" stroke="#231d42" stroke-width="9"/>
    <path d="M1240 550 L1252 810" stroke="#4a4378" stroke-width="2" transform="translate(-4 0)"/>
    <path d="M1240 556 L1610 536" stroke="#3d376a" stroke-width="2"/>
    <g fill="none" stroke="#3d376a" stroke-width="1.6">${barbs}</g>
    <path d="M1290 880 L1312 792 L1334 764 L1506 764 L1528 792 L1552 880Z" fill="#221d3f"/>
    <path d="M1334 764 L1506 764 L1528 792 L1312 792Z" fill="#3a3364"/>
    <path d="M1440 792 L1552 880 L1528 792Z" fill="#17132e"/>
    <path d="M1380 792 l10 30 l-14 22 l8 36" fill="none" stroke="#0b0919" stroke-width="3"/>
  </g>

  <!-- Dead monitors, left -->
  <g>
    <ellipse cx="250" cy="850" rx="230" ry="44" fill="url(#sc-cyan)" class="sc-crt"/>
    <g transform="rotate(7 250 640)">
      <rect x="182" y="588" width="134" height="110" fill="#262140"/><rect x="182" y="588" width="134" height="9" fill="#4a4378"/>
      <rect x="296" y="597" width="20" height="101" fill="#18142d"/>
      <rect x="194" y="606" width="92" height="76" rx="9" fill="#06070e"/>
      <path d="M210 612 l22 26 l-10 12 l26 28 M232 638 l30 -14" fill="none" stroke="#2c2750" stroke-width="2"/>
    </g>
    <rect x="140" y="700" width="186" height="140" fill="#2a2546"/><rect x="140" y="700" width="186" height="10" fill="#575088"/>
    <rect x="296" y="710" width="30" height="130" fill="#1a1631"/>
    <circle cx="311" cy="800" r="6" fill="#0b0919"/><circle cx="311" cy="820" r="6" fill="#0b0919"/><rect x="304" y="724" width="14" height="4" fill="#ff1f3d" class="sc-blip"/>
    <rect x="154" y="722" width="130" height="100" rx="11" fill="#06070e"/>
    <g class="sc-crt">
      <rect x="158" y="726" width="122" height="92" rx="9" fill="#0a3340"/>
      <path d="M158 742h122M158 760h122M158 778h122M158 796h122" stroke="#0f5466" stroke-width="3"/>
      <text x="219" y="768" text-anchor="middle" font-family="'Share Tech Mono',monospace" font-size="17" fill="#9df6ff">NO SIGNAL</text>
      <rect x="182" y="780" width="74" height="5" fill="#9df6ff" opacity=".6"/>
    </g>
    <g transform="rotate(-18 400 810)">
      <rect x="340" y="772" width="124" height="96" fill="#221d3f"/><rect x="340" y="772" width="124" height="8" fill="#4a4378"/>
      <rect x="350" y="788" width="88" height="68" rx="8" fill="#06070e"/>
      <g class="sc-crt2"><rect x="353" y="791" width="82" height="62" rx="6" fill="#3a0f3a"/><path d="M353 802h82M353 816h60M353 830h82M353 844h40" stroke="#ff2bd6" stroke-width="4" opacity=".7"/></g>
    </g>
  </g>

  <!-- Torn neck cables trailing off across the ground -->
  <g fill="none" stroke-linecap="round">
    <path d="M822 800 Q900 850 1010 812 T1200 836" stroke="#07060f" stroke-width="9"/>
    <path d="M822 800 Q900 850 1010 812 T1200 836" stroke="#2c2f4c" stroke-width="5"/>
    <path d="M830 796 Q930 800 980 850 T1130 872" stroke="#4d1550" stroke-width="5"/>
    <path d="M812 804 Q760 846 640 826 T470 852" stroke="#0e4354" stroke-width="5"/>
    <path d="M818 802 Q800 860 700 866" stroke="#2c2f4c" stroke-width="4"/>
  </g>

  <!-- The mound the head rests on -->
  <path d="M560 842 L628 786 L706 766 L800 778 L902 760 L972 794 L1040 842Z" fill="#171231"/>
  <path d="M628 786 L706 766 L800 778 L760 800 L670 808Z" fill="#241c48"/>
  <path d="M902 760 L972 794 L1040 842 L930 820Z" fill="#0f0b22"/>

  <circle cx="800" cy="690" r="250" fill="url(#sc-red)" class="sc-eyelight"/>

  <!-- The head -->
  <g transform="translate(800 692) rotate(-14)">
    <path d="M-48 86 L52 86 L42 124 L-38 124Z" fill="#1a1c2e"/>
    <path d="M-48 86 L52 86 L50 96 L-46 96Z" fill="#0b0c16"/>
    <path d="M-20 124 l-6 22 M4 124 l2 30 M26 124 l10 18" stroke="#2c2f4c" stroke-width="5" stroke-linecap="round"/>
    <path d="M-120 -30 L-128 -92 L-156 -126" stroke="#565d80" stroke-width="5" fill="none"/>
    <circle class="sc-blip" cx="-156" cy="-126" r="5" fill="#ff1f3d"/>
    <rect x="-130" y="-36" width="28" height="64" fill="#2b2f48"/><rect x="-130" y="-36" width="28" height="9" fill="#6f78a0"/>
    <rect x="104" y="-36" width="24" height="64" fill="#191b2e"/>
    <path d="M-106 44 L-110 -34 Q-106 -104 -44 -114 L48 -114 Q106 -104 110 -34 L106 44 L72 96 L-68 96Z" fill="#3b4160"/>
    <path d="M36 -114 L48 -114 Q106 -104 110 -34 L106 44 L72 96 L-68 96 L-92 62 L24 62 L56 16Z" fill="#252943"/>
    <path d="M-100 -46 Q-96 -98 -44 -107 L22 -107 L10 -95 L-40 -95 Q-82 -88 -88 -46Z" fill="#6f78a0"/>
    <path d="M62 -109 L101 -80 L105 -40 L76 -58Z" fill="#090a13"/>
    <path d="M70 -96 q14 10 10 30 M80 -86 q12 14 16 34" fill="none" stroke="#ff2bd6" stroke-width="2.5"/>
    <path d="M74 -70 q10 4 22 22" fill="none" stroke="#00e5ff" stroke-width="2.5"/>
    <path d="M-84 -72 L86 -72 L80 46 L-76 46Z" fill="#121422" stroke="#07080f" stroke-width="3"/>
    <path d="M-84 -72 L86 -72 L85 -62 L-83 -62Z" fill="#1d2036"/>
    <circle cx="-70" cy="34" r="3.5" fill="#6f78a0"/><circle cx="68" cy="34" r="3.5" fill="#3b4160"/>
    <path d="M26 -114 L40 -90 L30 -78 L48 -70" fill="none" stroke="#07080f" stroke-width="3"/>
    <path d="M-44 56h8v30h-8zM-28 56h8v30h-8zM-12 56h8v30h-8zM4 56h8v30h-8zM20 56h8v30h-8zM36 56h8v30h-8z" fill="#090a13"/>
    <circle cx="2" cy="-12" r="74" fill="url(#sc-red)" class="sc-eyelight"/>
    <!-- Turned back upright so the pupil moves in screen directions. -->
    <g class="sc-eye" transform="translate(2 -12) rotate(14) scale(.94) translate(-50 -50)">
      ${eye}
      <g clip-path="url(#sc-lens)">
        <rect class="sc-lid sc-lid-top" x="17" y="17" width="66" height="34" fill="#30333f"/>
        <rect class="sc-lid sc-lid-bot" x="17" y="49" width="66" height="34" fill="#262836"/>
      </g>
    </g>
    <path d="M-110 -34 Q-106 -104 -44 -114 L10 -114" fill="none" stroke="#ff2bd6" stroke-width="3" opacity=".75"/>
    <path d="M110 -34 L106 44 L72 96" fill="none" stroke="#00e5ff" stroke-width="3" opacity=".45"/>
  </g>
  <g class="sc-spark" transform="translate(842 806)"><path d="M0 0 l9 -11 l-3 8 l11 -7 M2 2 l12 4" fill="none" stroke="#fff7b0" stroke-width="2"/></g>

  <!-- Puddle in front, with the eye reflected in it -->
  <ellipse cx="800" cy="864" rx="390" ry="30" fill="#130e31"/>
  <ellipse cx="800" cy="860" rx="390" ry="30" fill="none" stroke="#2f2055" stroke-width="2" clip-path="inset(0 0 50% 0)"/>
  <ellipse cx="792" cy="862" rx="110" ry="14" fill="url(#sc-red)" class="sc-eyelight"/>
  <path d="M560 858h70M1010 868h90M900 874h40" stroke="#ff2bd6" stroke-width="3" opacity=".35"/>
  <path d="M480 868h60M1090 858h50M660 876h36" stroke="#00e5ff" stroke-width="3" opacity=".3"/>
  <g fill="none" stroke="#7f86a8" stroke-width="1.5">
    <ellipse class="sc-ripple" cx="640" cy="864" rx="26" ry="5"/>
    <ellipse class="sc-ripple" cx="960" cy="870" rx="26" ry="5" style="animation-delay:-1.1s"/>
    <ellipse class="sc-ripple" cx="1080" cy="862" rx="26" ry="5" style="animation-delay:-2s"/>
  </g>

  <!-- Foreground frame: broken wall, girder, hanging cables -->
  <path d="M0 900 V240 L58 254 L92 296 L80 330 L116 384 L104 520 L124 900Z" fill="#05040c"/>
  <path d="M58 254 L92 296 L80 330 L116 384 L104 520 L124 900" fill="none" stroke="#ff2bd6" stroke-width="2" opacity=".3"/>
  <path d="M1600 400 L1556 414 L1500 900 H1600Z" fill="#05040c"/>
  <path d="M1556 414 L1500 900" fill="none" stroke="#00e5ff" stroke-width="2" opacity=".25"/>
  <g fill="none" stroke="#05040c" stroke-linecap="round">
    <path d="M-10 70 Q330 250 640 50 T1130 -10" stroke-width="6"/>
    <path d="M300 -10 Q470 150 700 -10" stroke-width="4"/>
    <path d="M1010 -10 Q1250 190 1610 120" stroke-width="7"/>
    <path d="M1180 -10 V150 l-6 14 M1180 150 l7 12" stroke-width="4"/>
  </g>
  <rect class="sc-drip" x="1179" y="166" width="2" height="9" fill="#7fd8ff"/>
  <ellipse cx="640" cy="900" rx="700" ry="120" fill="url(#sc-pink)" opacity=".35"/>
</svg>`;
})();

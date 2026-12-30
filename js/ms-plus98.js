/* Starfield — Microsoft Plus! for Windows 95, Microsoft Plus! 98, and Windows 98 Screen Savers
 * Zero external dependencies or images. Authentic procedural recreations of all 17 classic
 * themes & standalone screen savers, running smoothly at 60fps across all 4 color palettes.
 */
(function () {
  "use strict";

  const LIST = [
    // Microsoft Plus! for Windows 95 (12)
    { id: "plus95_golden", label: "Plus! 95: The Golden Era", pack: "Plus! 95" },
    { id: "plus95_davinci", label: "Plus! 95: Leonardo da Vinci", pack: "Plus! 95" },
    { id: "plus95_science", label: "Plus! 95: Science", pack: "Plus! 95" },
    { id: "plus95_mystery", label: "Plus! 95: Mystery", pack: "Plus! 95" },
    { id: "plus95_nature", label: "Plus! 95: Nature", pack: "Plus! 95" },
    { id: "plus95_insidepc", label: "Plus! 95: Inside Your Computer", pack: "Plus! 95" },
    { id: "plus95_space", label: "Plus! 95: Space", pack: "Plus! 95" },
    { id: "plus95_underwater", label: "Plus! 95: Underwater", pack: "Plus! 95" },
    { id: "plus95_danger", label: "Plus! 95: Dangerous Creatures", pack: "Plus! 95" },
    { id: "plus95_60s", label: "Plus! 95: The 60's USA", pack: "Plus! 95" },
    { id: "plus95_jungle", label: "Plus! 95: Jungle", pack: "Plus! 95" },
    { id: "plus95_travel", label: "Plus! 95: Travel", pack: "Plus! 95" },
    // Windows 98 & Microsoft Plus! 98 (5)
    { id: "win98_flag", label: "Win98: Flying Windows 98", pack: "Plus! 98" },
    { id: "win98_leaves", label: "Plus! 98: Falling Leaves", pack: "Plus! 98" },
    { id: "win98_geometry", label: "Plus! 98: Geometry", pack: "Plus! 98" },
    { id: "win98_organic", label: "Plus! 98: Organic Art", pack: "Plus! 98" },
    { id: "win98_scifi", label: "Plus! 98: Science Fiction", pack: "Plus! 98" }
  ];

  const MODE_IDS = new Set(LIST.map((m) => m.id));

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function palTint(palKey, r, g, b) {
    if (palKey === "ega") return [r, g, b];
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    if (palKey === "amber") return [Math.round(255 * Math.pow(lum, 0.75)), Math.round(186 * Math.pow(lum, 1.15)), Math.round(52 * Math.pow(lum, 2.0))];
    if (palKey === "phosphor") return [Math.round(92 * Math.pow(lum, 1.9)), Math.round(255 * Math.pow(lum, 0.75)), Math.round(108 * Math.pow(lum, 1.8))];
    const gr = Math.round(255 * lum);
    return [gr, gr, gr];
  }

  function rgba(palKey, r, g, b, a = 1) {
    const [tr, tg, tb] = palTint(palKey, r, g, b);
    return a >= 1 ? `rgb(${tr},${tg},${tb})` : `rgba(${tr},${tg},${tb},${clamp01(a).toFixed(3)})`;
  }

  // Cached 3D starfield for Flying Windows 98
  const WIN98_FLAGS = (() => {
    const r = rng(0x19980625);
    const out = [];
    for (let i = 0; i < 42; i++) {
      out.push({ x: (r() * 2 - 1) * 1.15, y: (r() * 2 - 1) * 1.05, z0: r(), tint: i % 5 });
    }
    return out;
  })();

  // Cached leaf silhouettes for Falling Leaves
  const LEAVES = (() => {
    const r = rng(0x19981015);
    const out = [];
    for (let i = 0; i < 36; i++) {
      out.push({
        x: r(),
        phase: r(),
        speed: 0.08 + r() * 0.09,
        swayAmp: 0.025 + r() * 0.045,
        swayFreq: 1.2 + r() * 1.6,
        size: 0.65 + r() * 0.75,
        rotSpeed: (r() < 0.5 ? -1 : 1) * (0.6 + r() * 1.2),
        kind: i % 3, // 0=maple, 1=oak, 2=birch
        colIdx: i % 5
      });
    }
    return out;
  })();

  // Compiled Pixel-Art Sprites for Microsoft Plus! 95 & Plus! 98 (bats, owl, butterflies, daisies, peace emblem, biplane, autumn leaves)
  let plusSprites = null;
  function getPlusSprites() {
    if (plusSprites) return plusSprites;
    const hw = window.StarfieldVintageHW;
    if (!hw || !hw.compileSprite) return null;

    // 2-Cel Pixel-Art Haunted Mansion Bat (17x9)
    const batUp = hw.compileSprite([
      ".K.............K.",
      "KDK...........KDK",
      "KDDK...K.K...KDDK",
      ".KDDK..KDK..KDDK.",
      "..KDDKKDRDKKDDK..",
      "...KDDDDDDDDDK...",
      "....KKDDDDDKK....",
      "......K.K.K......"
    ], { K: "#000000", D: "#1d142b", R: "#ff4422" });
    const batDn = hw.compileSprite([
      ".......K.K.......",
      ".......KDK.......",
      "...KKKKDRDKKKK...",
      ".KKDDDDDDDDDDDKK.",
      "KDDDKKDDDDDKKDDDK",
      "KDDK..KDDDK..KDDK",
      "KDK....K.K....KDK",
      ".K.............K."
    ], { K: "#000000", D: "#1d142b", R: "#ff4422" });

    // 2-Cel Pixel-Art Butterfly (Blue Morpho & Monarch, 16x14)
    const BFLY_OPEN = [
      ".KKK........KKK.",
      "KBBBK......KBBBK",
      "KBLLBK.KK.KBLLBK",
      "KBWWLBKKKKBLWWBK",
      ".KBBBLBKKBLBBBK.",
      "..KKKKK22KKKKK..",
      "..KBBBK22KBBBK..",
      ".KBLLBKKKKBLLBK.",
      ".KBBBK.22.KBBBK.",
      "..KKK......KKK.."
    ];
    const BFLY_HALF = [
      "....KK....KK....",
      "...KBBK..KBBK...",
      "...KBLBKKBLBK...",
      "...KBWLKKLWBK...",
      "....KBKKKKBK....",
      "....KKK22KKK....",
      "...KBBK22KBBK...",
      "...KBLBKKBLBK...",
      "....KK.22.KK...."
    ];
    const morpho = [
      hw.compileSprite(BFLY_OPEN, { K: "#000000", B: "#0b58cc", L: "#38b6ff", W: "#d8f6ff", "2": "#1a1a1a" }),
      hw.compileSprite(BFLY_HALF, { K: "#000000", B: "#0b58cc", L: "#38b6ff", W: "#d8f6ff", "2": "#1a1a1a" })
    ];
    const monarch = [
      hw.compileSprite(BFLY_OPEN, { K: "#000000", B: "#d94e00", L: "#ff9d1c", W: "#fff2a6", "2": "#1a1a1a" }),
      hw.compileSprite(BFLY_HALF, { K: "#000000", B: "#d94e00", L: "#ff9d1c", W: "#fff2a6", "2": "#1a1a1a" })
    ];

    // Pixel-Art 60's Flower-Power Daisy (17x17) & Peace Medallion (15x15)
    const DAISY_MASK = [
      ".....KKK.KKK.....",
      "....KPPPKPPPK....",
      "....KPPPKPPPK....",
      ".KKKKPPPKPPPKKKK.",
      "KPPPPKKYYYKKPPPPK",
      "KPPPPKYYYYYKPPPPK",
      ".KKKKYYYYYYYKKKK.",
      "....KYYYWWYYK....",
      ".KKKKYYYYYYYKKKK.",
      "KPPPPKYYYYYKPPPPK",
      "KPPPPKKYYYKKPPPPK",
      ".KKKKPPPKPPPKKKK.",
      "....KPPPKPPPK....",
      "....KPPPKPPPK....",
      ".....KKK.KKK....."
    ];
    const daisies = [
      hw.compileSprite(DAISY_MASK, { K: "#000000", P: "#ffffff", Y: "#ffcc00", W: "#fff6a8" }),
      hw.compileSprite(DAISY_MASK, { K: "#000000", P: "#ff66aa", Y: "#ffe033", W: "#ffffff" }),
      hw.compileSprite(DAISY_MASK, { K: "#000000", P: "#44e5d8", Y: "#ff8822", W: "#fff0aa" }),
    ];
    const peace = hw.compileSprite([
      "....KKKKKKK....",
      "..KKGGGGGGGKK..",
      ".KGGGGKCKGGGGK.",
      ".KGGGGKCKGGGGK.",
      "KGGGGGKCKGGGGGK",
      "KGGGGGKCKGGGGGK",
      "KGGGGGKCKGGGGGK",
      "KGGGGKCCCKGGGGK",
      "KGGGKCKCKCKGGGK",
      "KGGKCK.K.KCKGGK",
      "KGKCK.KCK.KCKGK",
      ".KGGK.KCK.KGGK.",
      ".KGGGGKCKGGGGK.",
      "..KKGGGGGGGKK..",
      "....KKKKKKK...."
    ], { K: "#000000", G: "#ffd833", C: "#fff8cc" });

    // Pixel-Art Plus! 98 Autumn Leaves (Maple & Oak, 15x15 in 4 rich autumn palettes)
    const MAPLE = [
      ".......K.......",
      "......KLK......",
      "..K..KLLLK..K..",
      ".KLK.KLMLK.KLK.",
      "KLLLKLLMLLKLLLK",
      ".KLLLLMVLLLLLK.",
      "..KLLLMVMLLLK..",
      "KLLLLVVVVVLLLLK",
      ".KLLMMMMMMMLLK.",
      "..KKMMMMMMMKK..",
      "...KMMMVMMMK...",
      "....KKKVK.KK...",
      ".......K.......",
      ".......K......."
    ];
    const OAK = [
      "......KKK......",
      ".....KLLLK.....",
      "...KKLLMLLKK...",
      "..KLLLLVLLLLK..",
      "...KKMMVMMKK...",
      "..KLLLMVMLLLK..",
      ".KLLLLMVLLLLLK.",
      "..KKMMMVMMMKK..",
      "...KMMMVMMMK...",
      "....KKMVMMK....",
      "......KVK......",
      ".......K.......",
      ".......K......."
    ];
    const leafPals = [
      { K: "#1a0804", L: "#ff5c28", M: "#cc2810", V: "#7a1204" },
      { K: "#1a0c02", L: "#ffa41c", M: "#d96608", V: "#7a3304" },
      { K: "#1a1202", L: "#ffe038", M: "#d49c12", V: "#785206" },
      { K: "#160606", L: "#d93226", M: "#8c1610", V: "#4a0806" }
    ];
    const leaves = leafPals.map((pal, idx) => hw.compileSprite(idx % 2 === 0 ? MAPLE : OAK, pal));

    // Pixel-Art Plus! 95 Travel Vintage Biplane (18x10)
    const plane = hw.compileSprite([
      "....KKKKKKKKKK....",
      "...KRRRRRRRRRRK...",
      ".....K..KK..K.....",
      "KKK..K.KYYK.K..KK.",
      "KRRKKKKYYYYKKKKWWK",
      "KRRRRYYYYYYYYYYK..",
      ".KKKKKKKKKKKKKK...",
      ".....KRRRRRRK.....",
      "......KK..KK......",
      "......WW..WW......"
    ], { K: "#000000", R: "#dd3322", Y: "#ffd23f", W: "#ffffff" });

    plusSprites = { bat: [batUp, batDn], morpho, monarch, daisies, peace, leaves, plane };
    return plusSprites;
  }
  let smoothBands = false;
  // Helper: Stepped 1995 SVGA 16-band dithered sky/backdrop in Original mode, smooth gradient in HD mode
  function fillSteppedBands(ctx, w, h, topRGB, midRGB, botRGB, pk, bands = 16) {
    if (smoothBands) {
      const gr = ctx.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, rgba(pk, topRGB[0], topRGB[1], topRGB[2], 1));
      gr.addColorStop(0.5, rgba(pk, midRGB[0], midRGB[1], midRGB[2], 1));
      gr.addColorStop(1, rgba(pk, botRGB[0], botRGB[1], botRGB[2], 1));
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, w, h);
      return;
    }
    const bh = Math.ceil(h / bands);
    const px = Math.max(1, Math.round(Math.min(w, h) / 240));
    for (let i = 0; i < bands; i++) {
      const f = i / (bands - 1);
      const a = f < 0.5 ? topRGB : midRGB;
      const b = f < 0.5 ? midRGB : botRGB;
      const u = f < 0.5 ? f * 2 : (f - 0.5) * 2;
      const r = Math.round(a[0] + (b[0] - a[0]) * u);
      const g = Math.round(a[1] + (b[1] - a[1]) * u);
      const bl = Math.round(a[2] + (b[2] - a[2]) * u);
      ctx.fillStyle = rgba(pk, r, g, bl, 1);
      ctx.fillRect(0, i * bh, w, bh);
      // Ordered 1px horizontal scanline dither seam between bands
      if (i > 0) {
        const pf = (i - 1) / (bands - 1);
        const pa = pf < 0.5 ? topRGB : midRGB, pb = pf < 0.5 ? midRGB : botRGB;
        const pu = pf < 0.5 ? pf * 2 : (pf - 0.5) * 2;
        ctx.fillStyle = rgba(pk, Math.round(pa[0] + (pb[0] - pa[0]) * pu), Math.round(pa[1] + (pb[1] - pa[1]) * pu), Math.round(pa[2] + (pb[2] - pa[2]) * pu), 1);
        ctx.fillRect(0, i * bh, w, px);
      }
    }
  }

  // 1. Plus! 95: The Golden Era (Art Deco gold sunburst, stepped Chrysler arches, gilded chevrons)
  function drawGoldenEra(ctx, w, h, t, pk) {
    fillSteppedBands(ctx, w, h, [14, 10, 6], [38, 24, 10], [64, 42, 14], pk, 14);
    const cx = Math.round(w * 0.5), cy = Math.round(h * 0.58);

    // Rotating Art Deco sunburst rays
    const maxR = Math.hypot(w, h) * 0.72;
    const rays = 24;
    for (let i = 0; i < rays; i++) {
      const a0 = (i / rays) * Math.PI * 2 + t * 0.08;
      const a1 = a0 + Math.PI / rays * 0.52;
      const shimmer = 0.09 + 0.06 * Math.sin(t * 1.5 + i * 0.9);
      ctx.fillStyle = rgba(pk, 232, 188, 72, shimmer);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, maxR, a0, a1); ctx.closePath(); ctx.fill();
    }

    // Concentric gilded Chrysler-style skyscraper arches
    const minS = Math.min(w, h);
    ctx.lineWidth = Math.max(1.2, minS * 0.005);
    for (let k = 1; k <= 5; k++) {
      const rad = minS * (0.12 + k * 0.095 + Math.sin(t * 0.5 + k) * 0.01);
      ctx.strokeStyle = rgba(pk, 245, 206, 98, 0.35 + k * 0.10);
      ctx.beginPath(); ctx.arc(cx, cy, rad, Math.PI, Math.PI * 2); ctx.stroke();
      // Art Deco scalloped inner ticks
      ctx.beginPath();
      for (let d = 0; d <= 10; d++) {
        const a = Math.PI + (d / 10) * Math.PI;
        ctx.moveTo(cx + Math.cos(a) * (rad - 6), cy + Math.sin(a) * (rad - 6));
        ctx.lineTo(cx + Math.cos(a) * (rad + 6), cy + Math.sin(a) * (rad + 6));
      }
      ctx.stroke();
    }

    // Diamond emblem & gilded shimmer dust
    ctx.save(); ctx.translate(cx, cy - minS * 0.08);
    ctx.rotate(t * 0.22);
    ctx.strokeStyle = rgba(pk, 255, 224, 130, 0.85);
    ctx.lineWidth = Math.max(1.5, minS * 0.006);
    const ds = minS * 0.12;
    ctx.strokeRect(-ds * 0.5, -ds * 0.5, ds, ds);
    ctx.rotate(Math.PI * 0.25);
    ctx.strokeRect(-ds * 0.5, -ds * 0.5, ds, ds);
    ctx.restore();
  }

  // 2. Plus! 95: Leonardo da Vinci (stippled parchment codex, Vitruvian geometry, gears, ornithopter)
  function drawDaVinci(ctx, w, h, t, pk) {
    fillSteppedBands(ctx, w, h, [186, 156, 108], [226, 204, 158], [176, 144, 96], pk, 16);

    const cx = w * 0.5, cy = h * 0.5, minS = Math.min(w, h);
    const ink = rgba(pk, 84, 52, 26, 0.72);
    const faint = rgba(pk, 96, 62, 32, 0.28);

    // Subtle mirror-writing codex ruled lines on edges
    ctx.strokeStyle = faint; ctx.lineWidth = 1;
    for (let i = 0; i < 14; i++) {
      const y = h * (0.1 + i * 0.06);
      ctx.beginPath(); ctx.moveTo(w * 0.06, y); ctx.lineTo(w * 0.24, y); ctx.moveTo(w * 0.76, y); ctx.lineTo(w * 0.94, y); ctx.stroke();
    }

    // Vitruvian circle + inscribed rotating square + golden ratio spiral
    const R = minS * 0.36;
    ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.2, minS * 0.004);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.save(); ctx.translate(cx, cy + R * 0.11); ctx.rotate(Math.sin(t * 0.25) * 0.08);
    ctx.strokeRect(-R * 0.81, -R * 0.81, R * 1.62, R * 1.62);
    ctx.restore();

    // Animated ornithopter flapping wing sketch inside circle
    const flap = Math.sin(t * 2.2) * 0.28;
    ctx.strokeStyle = rgba(pk, 72, 42, 18, 0.85);
    ctx.lineWidth = Math.max(1.2, minS * 0.004);
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(cx, cy); ctx.scale(side, 1); ctx.rotate(flap);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(R * 0.45, -R * 0.38, R * 0.85, -R * 0.12);
      ctx.quadraticCurveTo(R * 0.55, R * 0.18, 0, R * 0.08);
      for (let f = 1; f <= 4; f++) {
        ctx.moveTo(R * 0.18 * f, -R * 0.05);
        ctx.lineTo(R * 0.16 * f + R * 0.1, R * 0.12);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Interlocking drafting gears in corners
    const drawGear = (gx, gy, gr, teeth, ang) => {
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(ang);
      ctx.strokeStyle = faint; ctx.lineWidth = Math.max(1, minS * 0.003);
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i / (teeth * 2)) * Math.PI * 2;
        const rr = i % 2 === 0 ? gr : gr * 0.84;
        i === 0 ? ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr) : ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, gr * 0.42, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    };
    drawGear(w * 0.17, h * 0.72, minS * 0.12, 12, t * 0.55);
    drawGear(w * 0.83, h * 0.28, minS * 0.14, 14, -t * 0.48);
  }

  // 3. Plus! 95: Science (Bohr atom, bubbling flasks, sine oscilloscope)
  function drawScience(ctx, w, h, t, pk) {
    fillSteppedBands(ctx, w, h, [6, 24, 46], [5, 16, 32], [3, 8, 18], pk, 12);

    // Fine lab grid
    ctx.strokeStyle = rgba(pk, 40, 130, 180, 0.14); ctx.lineWidth = 1;
    const step = Math.max(16, Math.round(Math.min(w, h) * 0.08));
    ctx.beginPath();
    for (let x = 0; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = 0; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();

    // Central Bohr Atom with 3 orbiting electrons
    const cx = w * 0.5, cy = h * 0.48, minS = Math.min(w, h);
    ctx.fillStyle = rgba(pk, 255, 198, 56, 0.95);
    ctx.beginPath(); ctx.arc(cx, cy, Math.max(4, minS * 0.036), 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate((i * Math.PI) / 3 + t * 0.12);
      const rx = minS * 0.30, ry = minS * 0.11;
      ctx.strokeStyle = rgba(pk, 72, 220, 255, 0.65); ctx.lineWidth = Math.max(1.2, minS * 0.004);
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      const ea = t * (2.2 + i * 0.55) + i * 2.1;
      const ex = Math.cos(ea) * rx, ey = Math.sin(ea) * ry;
      ctx.fillStyle = rgba(pk, 120, 255, 180, 1);
      ctx.beginPath(); ctx.arc(ex, ey, Math.max(2.5, minS * 0.018), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Bubbling Erlenmeyer flask on left & green oscilloscope wave across bottom
    const fx = w * 0.17, fy = h * 0.72, fs = minS * 0.15;
    ctx.fillStyle = rgba(pk, 48, 220, 145, 0.65);
    ctx.beginPath(); ctx.moveTo(fx - fs * 0.52, fy + fs * 0.48); ctx.lineTo(fx + fs * 0.52, fy + fs * 0.48); ctx.lineTo(fx + fs * 0.30, fy); ctx.lineTo(fx - fs * 0.30, fy); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(pk, 200, 235, 255, 0.72); ctx.lineWidth = Math.max(1.2, minS * 0.004);
    ctx.beginPath();
    ctx.moveTo(fx - fs * 0.16, fy - fs * 0.55); ctx.lineTo(fx - fs * 0.16, fy - fs * 0.15);
    ctx.lineTo(fx - fs * 0.55, fy + fs * 0.52); ctx.lineTo(fx + fs * 0.55, fy + fs * 0.52);
    ctx.lineTo(fx + fs * 0.16, fy - fs * 0.15); ctx.lineTo(fx + fs * 0.16, fy - fs * 0.55);
    ctx.stroke();
    for (let b = 0; b < 5; b++) {
      const bf = ((t * 0.9 + b * 0.22) % 1);
      ctx.beginPath(); ctx.arc(fx + Math.sin(t * 4 + b) * fs * 0.12, fy + fs * 0.38 - bf * fs * 0.9, Math.max(1.5, fs * 0.06), 0, Math.PI * 2); ctx.stroke();
    }

    ctx.strokeStyle = rgba(pk, 80, 255, 130, 0.75); ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let x = w * 0.62; x <= w * 0.94; x += 4) {
      const u = (x - w * 0.62) / (w * 0.32);
      const y = h * 0.80 + Math.sin(u * 12 + t * 5.2) * (h * 0.05) * Math.sin(u * Math.PI);
      x === w * 0.62 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 4. Plus! 95: Mystery (Authentic Haunted Victorian Mansard Mansion on pure black night sky, glowing yellow windows, crooked bare trees & half-moon!)
  function drawMystery(ctx, w, h, t, pk) {
    const px = Math.max(1, Math.round(Math.min(w, h) / 240));
    const flash = (t % 11.5) < 0.14 || ((t % 11.5) > 0.22 && (t % 11.5) < 0.30);
    if (flash) {
      fillSteppedBands(ctx, w, h, [110, 125, 175], [75, 88, 138], [32, 38, 68], pk, 10);
    } else {
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, w, h);
    }

    // Pale crescent / half-moon near top-right
    const mx = Math.round(w * 0.72), my = Math.round(h * 0.21), mr = Math.max(12, Math.round(Math.min(w, h) * 0.105));
    for (let dy = -mr; dy <= mr; dy += px) {
      const span = Math.round(Math.sqrt(Math.max(0, mr * mr - dy * dy)));
      ctx.fillStyle = rgba(pk, 236, 232, 198, 1);
      ctx.fillRect(mx - span, my + dy, span * 2, px);
    }
    // Crescent cutout shadow
    ctx.fillStyle = flash ? rgba(pk, 92, 106, 156, 1) : "#000000";
    for (let dy = -mr; dy <= mr; dy += px) {
      const span = Math.round(Math.sqrt(Math.max(0, mr * mr - dy * dy)));
      ctx.fillRect(mx + Math.round(mr * 0.34) - span, my + dy - px, span * 2, px);
    }

    // Hilltop silhouette + wrought-iron cemetery fence
    const hillY = Math.round(h * 0.80);
    ctx.fillStyle = rgba(pk, 18, 16, 24, 1);
    for (let x = 0; x < w; x += px * 4) {
      const u = (x - w * 0.50) / (w * 0.52);
      const arch = Math.max(0, 1 - u * u) * h * 0.09;
      ctx.fillRect(x, Math.round(hillY - arch), px * 4 + 1, h);
    }
    const fenceY = Math.round(h * 0.88);
    ctx.fillStyle = "#08070e";
    ctx.fillRect(0, fenceY + px * 3, w, px * 2);
    for (let fx = px * 4; fx < w; fx += px * 8) {
      ctx.fillRect(fx, fenceY, px * 2, h - fenceY);
      ctx.fillRect(fx - px, fenceY + px, px * 4, px);
    }

    // Centered Haunted Victorian Mansard Mansion with warm dark slate facade & bright yellow toggling windows
    const bx = Math.round(w * 0.50), base = Math.round(hillY - h * 0.06);
    const mw = Math.round(w * 0.36), mh = Math.round(h * 0.32);
    ctx.fillStyle = rgba(pk, 38, 34, 46, 1);
    ctx.fillRect(bx - (mw >> 1), base - mh, mw, mh + px * 6);
    const tw = Math.round(mw * 0.30), th = Math.round(mh * 1.38);
    ctx.fillRect(bx - (tw >> 1), base - th, tw, th);
    // Stepped mansard & peaked Victorian roofs + chimneys
    ctx.fillStyle = rgba(pk, 22, 20, 30, 1);
    for (let s = 0; s < 10; s++) {
      const f = s / 10;
      const rw = Math.round(mw * (1.08 - f * 0.34));
      ctx.fillRect(bx - (rw >> 1), base - mh - s * px * 2, rw, px * 2 + 1);
      const trw = Math.round(tw * (1.16 - f * 0.92));
      ctx.fillRect(bx - (trw >> 1), base - th - s * px * 3, trw, px * 3 + 1);
    }
    ctx.fillRect(bx - (mw >> 1) + px * 4, base - mh - px * 26, px * 5, px * 16);
    ctx.fillRect(bx + (mw >> 1) - px * 9, base - mh - px * 24, px * 5, px * 14);

    // Toggling bright yellow square haunted windows
    const winCoords = [
      [-0.36, 0.74], [-0.19, 0.74], [0.19, 0.74], [0.36, 0.74],
      [-0.36, 0.38], [-0.19, 0.38], [0.0, 0.44], [0.19, 0.38], [0.36, 0.38],
      [0.0, 1.08]
    ];
    const ww = Math.max(px * 4, Math.round(mw * 0.082)), wh = Math.max(px * 6, Math.round(mh * 0.20));
    for (let i = 0; i < winCoords.length; i++) {
      const slot = Math.floor(t * 0.45 + i * 1.7);
      const lit = ((slot * 13 + i * 7) % 5) < 3;
      const wx = Math.round(bx + winCoords[i][0] * mw - (ww >> 1));
      const wy = Math.round(base - winCoords[i][1] * mh);
      ctx.fillStyle = lit ? rgba(pk, 255, 224, 68, 1) : rgba(pk, 16, 14, 24, 1);
      ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = rgba(pk, 22, 20, 30, 1);
      ctx.fillRect(wx + (ww >> 1), wy, px, wh);
      ctx.fillRect(wx, wy + (wh >> 1), ww, px);
    }

    // Crooked bare dead trees framing BOTH left & right sides (matching real Plus! 95 Mystery!)
    for (const side of [-1, 1]) {
      const tx0 = Math.round(w * (side < 0 ? 0.14 : 0.86)), ty0 = Math.round(hillY - h * 0.02);
      ctx.fillStyle = rgba(pk, 32, 28, 36, 1);
      ctx.fillRect(tx0 - px * 3, ty0 - px * 48, px * 6, px * 52);
      for (let b = 0; b < 9; b++) {
        ctx.fillRect(tx0 - px * (3 + b * 2), ty0 - px * (24 + b * 3), px * 4, px * 2);
        ctx.fillRect(tx0 + px * (2 + b * 2), ty0 - px * (28 + b * 3), px * 4, px * 2);
      }
      if (side < 0) {
        const ox = tx0 + px * 12, oy = ty0 - px * 52;
        ctx.fillStyle = rgba(pk, 40, 34, 48, 1);
        ctx.fillRect(ox - px * 3, oy, px * 6, px * 8);
        if ((t % 4.2) > 0.18) {
          ctx.fillStyle = rgba(pk, 255, 214, 52, 1);
          ctx.fillRect(ox - px * 2, oy + px * 2, px, px);
          ctx.fillRect(ox + px, oy + px * 2, px, px);
        }
      }
    }

    // Multi-cel pixel-art bats flying across night sky
    const spr = getPlusSprites();
    const hw = window.StarfieldVintageHW;
    if (spr && hw) {
      for (let i = 0; i < 4; i++) {
        const bp = ((t * (0.11 + i * 0.03) + i * 0.27) % 1.3) - 0.15;
        const dir = i % 2 === 0 ? 1 : -1;
        const bx2 = Math.round((dir === 1 ? bp : 1 - bp) * w);
        const by2 = Math.round(h * (0.15 + i * 0.08 + Math.sin(t * 3.4 + i) * 0.03));
        const cel = Math.floor(t * 9 + i * 1.5) & 1;
        hw.drawSprite(ctx, spr.bat[cel], bx2, by2, px, dir === -1);
      }
    }
  }

  // 5. Plus! 95: Nature (Mountain valley, pixel-stepped clouds, flying birds, stepped sky)
  function drawNature(ctx, w, h, t, pk) {
    fillSteppedBands(ctx, w, h, [44, 118, 198], [116, 178, 232], [198, 228, 248], pk, 14);
    const px = Math.max(1, Math.round(Math.min(w, h) / 240));
    for (let i = 0; i < 4; i++) {
      const cx = Math.round((((t * (0.04 + i * 0.01) + i * 0.28) % 1.3) - 0.15) * w);
      const cy = Math.round(h * (0.14 + (i % 2) * 0.11));
      const cw = Math.round(w * (0.10 + (i % 3) * 0.03));
      const ch = Math.max(px * 4, Math.round(cw * 0.28));
      ctx.fillStyle = rgba(pk, 220, 232, 245, 1);
      ctx.fillRect(cx - cw, cy + px * 2, cw * 2, ch);
      ctx.fillStyle = rgba(pk, 255, 255, 255, 1);
      ctx.fillRect(cx - cw + px * 2, cy, cw * 2 - px * 4, ch);
      ctx.fillRect(cx - Math.round(cw * 0.55), cy - Math.round(ch * 0.55), Math.round(cw * 1.1), ch);
    }

    // Layered alpine mountain ridges
    const layers = [
      { base: 0.54, amp: 0.16, col: [98, 134, 168], seed: 1 },
      { base: 0.66, amp: 0.12, col: [46, 108, 72], seed: 2 },
      { base: 0.78, amp: 0.08, col: [22, 68, 42], seed: 3 }
    ];
    for (const l of layers) {
      ctx.fillStyle = rgba(pk, l.col[0], l.col[1], l.col[2], 1);
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 16) {
        const u = x / w;
        const n = Math.sin(u * 7.5 + l.seed * 2.1) * 0.5 + Math.cos(u * 15.2 - l.seed * 1.4) * 0.35;
        ctx.lineTo(x, h * (l.base - Math.abs(n) * l.amp));
      }
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    }

    // Pixel-art valley birds & Monarch butterflies
    const spr = getPlusSprites();
    const hw = window.StarfieldVintageHW;
    for (let b = 0; b < 5; b++) {
      const bx = Math.round((((t * 0.08 + b * 0.21) % 1.2) - 0.1) * w);
      const by = Math.round(h * (0.24 + (b % 3) * 0.06) + Math.sin(t * 2.2 + b) * 4 * px);
      const up = Math.sin(t * 8 + b * 1.7) > 0;
      ctx.fillStyle = rgba(pk, 24, 32, 44, 1);
      ctx.fillRect(bx - px, by, px * 3, px);
      ctx.fillRect(bx - px * 4, by + (up ? -px * 2 : px), px * 3, px);
      ctx.fillRect(bx + px * 2, by + (up ? -px * 2 : px), px * 3, px);
    }
    if (spr && hw) {
      const fx = Math.round((((t * 0.11) % 1.2) - 0.1) * w);
      const fy = Math.round(h * 0.72 + Math.sin(t * 2.8) * h * 0.05);
      hw.drawSprite(ctx, spr.monarch[Math.floor(t * 10) & 1], fx, fy, px, false);
    }
  }

  // 6. Plus! 95: Inside Your Computer (Authentic pixel-art green PCB, DIP IC chips, gold ISA pins, CPU socket)
  function drawInsidePC(ctx, w, h, t, pk) {
    const px = Math.max(1, Math.round(Math.min(w, h) / 240));
    ctx.fillStyle = rgba(pk, 0, 56, 28, 1);
    ctx.fillRect(0, 0, w, h);

    // Copper PCB traces + solder via pads + travelling data pulses
    ctx.fillStyle = rgba(pk, 24, 138, 76, 1);
    for (let i = 0; i < 14; i++) {
      const y = Math.round(h * (0.08 + i * 0.062));
      ctx.fillStyle = rgba(pk, 24, 138, 76, 1);
      ctx.fillRect(0, y, w, px * 2);
      for (let v = 0; v < 5; v++) {
        const vx = Math.round(((i * 37 + v * 71) % 96 + 2) * 0.01 * w);
        ctx.fillStyle = rgba(pk, 192, 198, 204, 1);
        ctx.fillRect(vx - px * 2, y - px, px * 4, px * 4);
        ctx.fillStyle = rgba(pk, 0, 32, 16, 1);
        ctx.fillRect(vx - px, y, px * 2, px * 2);
      }
      const pulseX = Math.round((((t * (0.32 + (i % 4) * 0.11) + i * 0.17) % 1.1) - 0.05) * w);
      ctx.fillStyle = rgba(pk, 255, 232, 72, 1);
      ctx.fillRect(pulseX - px * 6, y, px * 12, px * 2);
    }

    // Dual-Inline Package (DIP) IC chips with silver pins on left & right
    const chips = [[0.10, 0.18, 0.18, 0.13], [0.10, 0.56, 0.18, 0.13], [0.72, 0.20, 0.18, 0.13], [0.72, 0.58, 0.18, 0.13]];
    for (const [cx0, cy0, cw0, ch0] of chips) {
      const x = Math.round(cx0 * w), y = Math.round(cy0 * h), cw = Math.round(cw0 * w), ch = Math.round(ch0 * h);
      ctx.fillStyle = rgba(pk, 198, 206, 214, 1);
      for (let p = px * 3; p < cw - px * 3; p += px * 5) {
        ctx.fillRect(x + p, y - px * 3, px * 2, ch + px * 6);
      }
      ctx.fillStyle = rgba(pk, 24, 26, 30, 1);
      ctx.fillRect(x, y, cw, ch);
      ctx.fillStyle = rgba(pk, 68, 72, 80, 1);
      ctx.fillRect(x + px, y + px, cw - px * 2, px);
      ctx.fillRect(x, y + Math.round(ch * 0.35), px * 3, Math.round(ch * 0.3));
    }

    // Gold ISA/PCI edge-connector fingers along bottom
    const slotY = Math.round(h * 0.90);
    ctx.fillStyle = rgba(pk, 18, 20, 22, 1);
    ctx.fillRect(Math.round(w * 0.22), slotY, Math.round(w * 0.56), h - slotY);
    ctx.fillStyle = rgba(pk, 232, 186, 44, 1);
    for (let x = Math.round(w * 0.24); x < Math.round(w * 0.76); x += px * 4) {
      ctx.fillRect(x, slotY + px * 2, px * 2, h - slotY - px * 3);
    }

    // Ceramic PGA 486DX2 CPU package + stepped 4-frame pixel cooler blades in center
    const cx = Math.round(w * 0.5), cy = Math.round(h * 0.48), fr = Math.round(Math.min(w, h) * 0.22);
    ctx.fillStyle = rgba(pk, 122, 96, 118, 1); // classic ceramic purple-grey 486 PGA package
    ctx.fillRect(cx - fr, cy - fr, fr * 2, fr * 2);
    ctx.fillStyle = rgba(pk, 224, 184, 52, 1);
    ctx.strokeStyle = rgba(pk, 224, 184, 52, 1);
    ctx.lineWidth = px * 2;
    ctx.strokeRect(cx - fr + px * 4, cy - fr + px * 4, fr * 2 - px * 8, fr * 2 - px * 8);
    ctx.fillStyle = rgba(pk, 20, 22, 26, 1);
    ctx.fillRect(cx - Math.round(fr * 0.72), cy - Math.round(fr * 0.72), Math.round(fr * 1.44), Math.round(fr * 1.44));
    // Stepped pixel fan blades
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.floor(t * 18) * (Math.PI / 8));
    ctx.fillStyle = rgba(pk, 86, 92, 104, 1);
    const br = Math.round(fr * 0.62), bw2 = Math.round(fr * 0.22);
    ctx.fillRect(-br, -bw2, br * 2, bw2 * 2);
    ctx.fillRect(-bw2, -br, bw2 * 2, br * 2);
    ctx.fillStyle = rgba(pk, 188, 194, 204, 1);
    ctx.fillRect(-bw2, -bw2, bw2 * 2, bw2 * 2);
    ctx.restore();

    // Square pixel diagnostic LEDs
    for (let i = 0; i < 4; i++) {
      const on = Math.sin(t * (3.5 + i * 2.1) + i) > 0;
      ctx.fillStyle = on ? rgba(pk, i % 2 ? 255 : 48, i % 2 ? 48 : 255, 48, 1) : rgba(pk, 36, 36, 36, 1);
      ctx.fillRect(Math.round(w * 0.08 + i * px * 10), Math.round(h * 0.88), px * 5, px * 5);
    }
  }

  // 7. Plus! 95: Space (Pixel-banded ringed Saturn gas giant, pixel moons, integer starfield)
  function drawSpace(ctx, w, h, t, pk) {
    const px = Math.max(1, Math.round(Math.min(w, h) / 240));
    ctx.fillStyle = "#000000"; ctx.fillRect(0, 0, w, h);
    const r = rng(0x199559AC);
    for (let i = 0; i < 150; i++) {
      const sx = Math.round(r() * w), sy = Math.round(r() * h), big = r() > 0.88;
      if (Math.sin(t * (1.2 + (i % 5) * 0.4) + i) < -0.6) continue;
      ctx.fillStyle = rgba(pk, 255, 250, 240, 1);
      ctx.fillRect(sx, sy, (big ? 2 : 1) * px, (big ? 2 : 1) * px);
    }

    const cx = Math.round(w * 0.5 + Math.sin(t * 0.25) * w * 0.05);
    const cy = Math.round(h * 0.5 + Math.cos(t * 0.21) * h * 0.04);
    const pr = Math.round(Math.min(w, h) * 0.21);

    ctx.strokeStyle = rgba(pk, 198, 168, 122, 1);
    ctx.lineWidth = Math.max(px * 3, Math.round(pr * 0.20));
    ctx.beginPath(); ctx.ellipse(cx, cy, pr * 2.1, pr * 0.42, -0.26, Math.PI, Math.PI * 2); ctx.stroke();

    // Pixel-scanline atmospheric bands across Saturn disc (zero CSS radial gradient!)
    const satBands = [[242,216,162],[214,174,116],[186,136,82],[232,198,142],[168,116,68],[212,172,118],[138,92,52],[92,58,34]];
    for (let dy = -pr; dy <= pr; dy += px) {
      const span = Math.round(Math.sqrt(Math.max(0, pr * pr - dy * dy)));
      const bi = Math.min(satBands.length - 1, Math.max(0, Math.floor(((dy + pr) / (2 * pr)) * satBands.length)));
      const c = satBands[bi];
      // Left-lit crescent limb shadow on right edge
      const litSpan = Math.round(span * 1.72);
      ctx.fillStyle = rgba(pk, Math.round(c[0] * 0.32), Math.round(c[1] * 0.32), Math.round(c[2] * 0.35), 1);
      ctx.fillRect(cx - span, cy + dy, span * 2, px);
      ctx.fillStyle = rgba(pk, c[0], c[1], c[2], 1);
      ctx.fillRect(cx - span, cy + dy, Math.min(span * 2, litSpan), px);
    }

    ctx.strokeStyle = rgba(pk, 236, 208, 158, 1);
    ctx.lineWidth = Math.max(px * 3, Math.round(pr * 0.20));
    ctx.beginPath(); ctx.ellipse(cx, cy, pr * 2.1, pr * 0.42, -0.26, 0, Math.PI); ctx.stroke();

    const ma = t * 0.85;
    const mx = Math.round(cx + Math.cos(ma) * pr * 2.45), my = Math.round(cy + Math.sin(ma) * pr * 0.75);
    const mr = Math.max(px * 2, Math.round(pr * 0.12));
    ctx.fillStyle = rgba(pk, 212, 218, 232, 1);
    ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  }

  // 8. Plus! 95: Underwater (Matched to real Plus! 95 capture: pure pitch-black sea, gliding spotted golden-brown stingrays, narrow white bubble columns & tropical fish!)
  function drawUnderwater(ctx, w, h, t, pk, dMul = 1) {
    const px = Math.max(1, Math.round(Math.min(w, h) / 240));
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);

    // Narrow rising columns of crisp white pixel bubbles (exact signature of Plus! 95 Underwater)
    const spr = window.StarfieldThirdParty?.getADSprites?.() || window.StarfieldVintageHW?.adSprites;
    const hw = window.StarfieldVintageHW;
    const cols = [0.22, 0.48, 0.78];
    for (let c = 0; c < cols.length; c++) {
      const colX = Math.round(cols[c] * w);
      for (let b = 0; b < 7; b++) {
        const by = Math.round((1 - ((t * (0.16 + c * 0.025) + b / 7 + c * 0.17) % 1)) * h);
        const bx = colX + Math.round(Math.sin(t * 3.2 + b * 1.7 + c) * px * 2);
        if (spr && hw) {
          hw.drawSprite(ctx, b % 3 === 0 ? spr.bubbleLg : spr.bubbleSm, bx, by, px, false);
        } else {
          ctx.fillStyle = rgba(pk, 220, 240, 255, 1);
          ctx.fillRect(bx, by, px * 2, px * 2);
        }
      }
    }

    // Gliding spotted golden-brown manta / stingrays flapping smoothly across pure black
    const nRays = Math.max(2, Math.round(3 * dMul));
    for (let i = 0; i < nRays; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const spd = 0.065 + i * 0.014;
      const prog = ((t * spd + i * 0.34) % 1.36) - 0.18;
      const rx = Math.round((dir === 1 ? prog : 1 - prog) * w);
      const ry = Math.round(h * (0.24 + i * 0.23) + Math.sin(t * 1.5 + i * 2.1) * h * 0.04);
      const flap = Math.sin(t * 4.2 + i * 2.4);
      const wingSpan = px * 17;
      // Long whip tail trailing behind
      ctx.fillStyle = rgba(pk, 138, 108, 62, 1);
      for (let ts = 1; ts <= 14; ts++) {
        const tx = rx - dir * (px * 10 + ts * px * 2);
        const ty = ry + Math.round(Math.sin(t * 5.0 + ts * 0.45 + i) * px * 1.6);
        ctx.fillRect(tx, ty, px * 2, px);
      }
      // Flapping diamond body with golden-tan spotted dorsal skin
      for (let dx = -12; dx <= 12; dx++) {
        const frac = 1 - Math.abs(dx) / 13;
        const halfH = Math.max(1, Math.round(frac * (9 + flap * 4))) * px;
        const x0 = rx + dir * dx * px * 1.3;
        const yOff = Math.round(flap * (1 - frac) * px * 5);
        ctx.fillStyle = Math.abs(dx) < 5 ? rgba(pk, 198, 156, 86, 1) : rgba(pk, 162, 122, 64, 1);
        ctx.fillRect(Math.round(x0), ry + yOff - halfH, px * 2, halfH * 2);
        // Lighter golden spots across the ray's wings
        if ((Math.abs(dx) % 3 === 1) && halfH > px * 3) {
          ctx.fillStyle = rgba(pk, 236, 206, 138, 1);
          ctx.fillRect(Math.round(x0), ry + yOff - (halfH >> 1), px, px);
          ctx.fillRect(Math.round(x0), ry + yOff + (halfH >> 2), px, px);
        }
      }
      // Pale belly edge highlight
      ctx.fillStyle = rgba(pk, 238, 224, 182, 1);
      ctx.fillRect(rx - wingSpan * 0.35, ry + px * 2, Math.round(wingSpan * 0.7), px);
    }

    // Occasional brightly lit tropical fish sprites gliding through the dark reef
    if (spr && hw) {
      const nFish = Math.max(3, Math.round(5 * dMul));
      for (let i = 0; i < nFish; i++) {
        const dir = ((i * 3) & 2) ? 1 : -1;
        const spd = 0.055 + (i % 4) * 0.016;
        const prog = ((t * spd + i * 0.23) % 1.3) - 0.15;
        const fx = Math.round((dir === 1 ? prog : 1 - prog) * w);
        const fy = Math.round(h * (0.16 + ((i * 31) % 62) * 0.01 + Math.sin(t * 1.6 + i) * 0.02));
        hw.drawSprite(ctx, spr.fish[i % 4][Math.floor(t * 7.5 + i) & 1], fx, fy, px, dir === -1);
      }
    }
  }

  // 9. Plus! 95: Dangerous Creatures (Pixel-stepped jungle fern fronds + blinking amber jaguar/viper predator eyes)
  function drawDangerousCreatures(ctx, w, h, t, pk) {
    const px = Math.max(1, Math.round(Math.min(w, h) / 240));
    ctx.fillStyle = rgba(pk, 3, 9, 5, 1);
    ctx.fillRect(0, 0, w, h);

    // Pixel-stepped dark rainforest fern fronds framing left & right edges
    for (let i = 0; i < 7; i++) {
      const yBase = Math.round(h * (0.08 + i * 0.14));
      const sway = Math.round(Math.sin(t * 0.9 + i) * 2) * px;
      ctx.fillStyle = rgba(pk, 10, 28, 16, 1);
      for (let s = 0; s < 10; s++) {
        ctx.fillRect(s * px * 5, yBase + sway + ((s * s) >> 2) * px, px * 5, px * (6 - (s >> 1)));
        ctx.fillRect(w - (s + 1) * px * 5, yBase - sway + ((s * s) >> 2) * px, px * 5, px * (6 - (s >> 1)));
      }
    }

    const pairs = [
      { x: 0.28, y: 0.34, phase: 0.0, col: [255, 198, 36] },
      { x: 0.68, y: 0.42, phase: 2.1, col: [110, 255, 72] },
      { x: 0.48, y: 0.66, phase: 4.3, col: [255, 132, 24] }
    ];
    for (const p of pairs) {
      const cyc = (t * 0.45 + p.phase) % 5.0;
      const open = cyc < 0.25 ? cyc / 0.25 : cyc < 3.6 ? 1 : cyc < 3.9 ? 1 - (cyc - 3.6) / 0.3 : 0;
      if (open <= 0.12) continue;
      const ex = Math.round(p.x * w), ey = Math.round(p.y * h), gap = px * 11;
      const ew = px * 6, eh = Math.max(px, Math.round(px * 4 * open));
      for (const s of [-1, 1]) {
        const cx0 = ex + s * gap;
        ctx.fillStyle = rgba(pk, p.col[0], p.col[1], p.col[2], 1);
        ctx.fillRect(cx0 - ew, ey - (eh >> 1), ew * 2, eh);
        if (eh >= px * 2) ctx.fillRect(cx0 - ew + px * 2, ey - eh, (ew - px * 2) * 2, eh * 2);
        // Vertical slit pupil
        ctx.fillStyle = "#000000";
        ctx.fillRect(cx0 - px, ey - eh, px * 2, eh * 2);
      }
    }
  }

  // 10. Plus! 95: The 60's USA (Psychedelic stepped pop-art bands + pixel-art Flower-Power Daisies & Peace Medallions!)
  function draw60sUSA(ctx, w, h, t, pk, dMul = 1) {
    const px = Math.max(1, Math.round(Math.min(w, h) / 240));
    fillSteppedBands(ctx, w, h, [224, 92, 28], [182, 32, 114], [26, 132, 148], pk, 12);

    // Expanding stepped groovy pop-art target rings
    const cx = Math.round(w * 0.5), cy = Math.round(h * 0.5), minS = Math.min(w, h);
    const ringCols = [[255, 224, 56], [255, 88, 156], [52, 224, 204]];
    for (let k = 0; k < 3; k++) {
      const r = Math.round(minS * (0.08 + ((t * 0.16 + k / 3) % 1) * 0.44));
      const rc = ringCols[k];
      ctx.strokeStyle = rgba(pk, rc[0], rc[1], rc[2], 1);
      ctx.lineWidth = px * 3;
      ctx.strokeRect(cx - r, cy - Math.round(r * 0.68), r * 2, Math.round(r * 1.36));
    }

    const spr = getPlusSprites();
    const hw = window.StarfieldVintageHW;
    if (spr && hw) {
      const n = Math.max(6, Math.round(9 * dMul));
      for (let i = 0; i < n; i++) {
        const bx = Math.round(cx + Math.sin(t * (0.55 + i * 0.11) + i * 1.4) * w * 0.36);
        const by = Math.round(cy + Math.cos(t * (0.48 + i * 0.09) + i * 1.9) * h * 0.32);
        const icon = i % 3 === 0 ? spr.peace : spr.daisies[i % spr.daisies.length];
        hw.drawSprite(ctx, icon, bx, by, px * (i % 2 === 0 ? 2 : 1), false);
      }
    }
  }

  // 11. Plus! 95: Jungle (Layered pixel rainforest canopy, swaying liana vines & multi-cel Blue Morpho butterflies)
  function drawJungle(ctx, w, h, t, pk) {
    const px = Math.max(1, Math.round(Math.min(w, h) / 240));
    fillSteppedBands(ctx, w, h, [44, 116, 58], [18, 64, 34], [6, 24, 14], pk, 14);

    // Pixel-stepped hanging liana vines + leaf clusters
    for (let i = 0; i < 9; i++) {
      const vx0 = Math.round(w * (0.06 + i * 0.115));
      const segs = 10 + (i % 4) * 3;
      for (let s = 0; s < segs; s++) {
        const sw = Math.round(Math.sin(t * 1.1 + i + s * 0.25) * (s * 0.35)) * px;
        ctx.fillStyle = rgba(pk, 24, 88, 38, 1);
        ctx.fillRect(vx0 + sw, s * px * 5, px * 2, px * 5);
        if (s % 3 === 2) {
          ctx.fillStyle = rgba(pk, 58, 156, 72, 1);
          ctx.fillRect(vx0 + sw + (s % 2 ? px * 2 : -px * 5), s * px * 5, px * 5, px * 3);
        }
      }
    }

    const spr = getPlusSprites();
    const hw = window.StarfieldVintageHW;
    if (spr && hw) {
      for (let b = 0; b < 3; b++) {
        const bx = Math.round((((t * (0.12 + b * 0.03) + b * 0.35) % 1.25) - 0.12) * w);
        const by = Math.round(h * (0.32 + b * 0.18) + Math.sin(t * 2.6 + b * 2) * h * 0.08);
        const list = b === 1 ? spr.monarch : spr.morpho;
        hw.drawSprite(ctx, list[Math.floor(t * 10 + b) & 1], bx, by, px * 2, false);
      }
    }
  }

  // 12. Plus! 95: Travel (Pixel-art rotating world globe with green continents + flying vintage red biplane!)
  function drawTravel(ctx, w, h, t, pk) {
    const px = Math.max(1, Math.round(Math.min(w, h) / 240));
    fillSteppedBands(ctx, w, h, [16, 28, 48], [36, 64, 98], [14, 24, 38], pk, 14);

    const cx = Math.round(w * 0.5), cy = Math.round(h * 0.52), R = Math.round(Math.min(w, h) * 0.34);
    // Pixel-scanline rotating globe with scrolling emerald continents!
    const rotLon = t * 0.55;
    for (let dy = -R; dy <= R; dy += px * 2) {
      const span = Math.round(Math.sqrt(Math.max(0, R * R - dy * dy)));
      const lat = dy / R;
      ctx.fillStyle = rgba(pk, 24, 82, 148, 1);
      ctx.fillRect(cx - span, cy + dy, span * 2, px * 2);
      for (let dx = -span; dx < span; dx += px * 3) {
        const lon = Math.asin(Math.max(-1, Math.min(1, dx / Math.max(1, span)))) + rotLon;
        const land = Math.sin(lon * 2.2 + lat * 2.8) + Math.cos(lon * 3.7 - lat * 4.1) * 0.65;
        if (Math.abs(lat) > 0.84) {
          ctx.fillStyle = rgba(pk, 232, 242, 252, 1);
          ctx.fillRect(cx + dx, cy + dy, Math.min(px * 3, span - dx), px * 2);
        } else if (land > 0.32) {
          ctx.fillStyle = rgba(pk, land > 0.78 ? 176 : 58, land > 0.78 ? 148 : 148, land > 0.78 ? 88 : 74, 1);
          ctx.fillRect(cx + dx, cy + dy, Math.min(px * 3, span - dx), px * 2);
        }
      }
    }
    // Brass meridian ring + compass ticks
    ctx.strokeStyle = rgba(pk, 224, 192, 118, 1);
    ctx.lineWidth = px * 2;
    ctx.beginPath(); ctx.arc(cx, cy, R + px * 3, 0, Math.PI * 2); ctx.stroke();

    // Dotted pixel flight trail + vintage biplane sprite orbiting globe
    const f = (t * 0.24) % 1;
    const ax0 = cx - Math.round(R * 1.15), ay0 = cy + Math.round(R * 0.15);
    const ax1 = cx + Math.round(R * 1.15), ay1 = cy - Math.round(R * 0.22);
    const ctrlY = cy - Math.round(R * 1.15);
    ctx.fillStyle = rgba(pk, 255, 224, 112, 1);
    for (let s = 0; s < 18; s++) {
      const u = (s / 18);
      if (u > f) break;
      const qx = Math.round((1 - u) * (1 - u) * ax0 + 2 * (1 - u) * u * cx + u * u * ax1);
      const qy = Math.round((1 - u) * (1 - u) * ay0 + 2 * (1 - u) * u * ctrlY + u * u * ay1);
      ctx.fillRect(qx, qy, px * 2, px * 2);
    }
    const planeX = Math.round((1 - f) * (1 - f) * ax0 + 2 * (1 - f) * f * cx + f * f * ax1);
    const planeY = Math.round((1 - f) * (1 - f) * ay0 + 2 * (1 - f) * f * ctrlY + f * f * ay1);
    const spr = getPlusSprites();
    const hw = window.StarfieldVintageHW;
    if (spr && hw) {
      hw.drawSprite(ctx, spr.plane, planeX, planeY, px * 2, false);
    }
  }

  // 13. Windows 98: Flying Windows 98 (back-to-front Z-sorted integer pixel-stepped Wingdings 0xFF waving flags!)
  const FLAG_ORDER = [];
  function drawFlyingWin98(ctx, w, h, t, pk, dMul = 1) {
    const px = Math.max(1, Math.round(Math.min(w, h) / 240));
    ctx.fillStyle = "#000000"; ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5;
    const panes = [
      [242, 68, 36], [64, 198, 72], [38, 128, 245], [250, 206, 44],
      [64, 224, 240], [224, 72, 212], [242, 246, 255]
    ];
    const count = Math.min(WIN98_FLAGS.length, Math.max(16, Math.round(28 * dMul)));
    FLAG_ORDER.length = 0;
    for (let i = 0; i < count; i++) {
      const z = Math.max(0.06, 1 - ((WIN98_FLAGS[i].z0 + t * 0.26) % 1));
      FLAG_ORDER.push({ i, z });
    }
    FLAG_ORDER.sort((a, b) => b.z - a.z);
    for (let k = 0; k < FLAG_ORDER.length; k++) {
      const { i, z } = FLAG_ORDER[k];
      const fl = WIN98_FLAGS[i];
      const p = 1 / z;
      const sx = Math.round(cx + fl.x * w * 0.48 * p);
      const sy = Math.round(cy + fl.y * h * 0.48 * p);
      const sz = Math.max(6, Math.round(Math.min(w, h) * 0.036 * p));
      if (sx + sz * 2 < 0 || sx - sz * 2 > w || sy + sz < 0 || sy - sz > h) continue;
      const half = Math.max(2, Math.round(sz * 0.42));
      const gap = Math.max(px, Math.round(sz * 0.09));
      const fade = Math.min(1, (1 - z) * 2.4);
      // Authentic Windows 98 Flying Windows.scr uses solid-color Wingdings 0xFF glyphs (with occasional 4-color hero flag)
      const monoCol = (i % 6 === 0) ? null : panes[i % panes.length];
      const cols = 6, colW = Math.max(1, Math.ceil(half / cols));

      // Crisp pixel-column S-wave 4-pane Windows flag (zero blurred quadraticCurveTo!)
      for (let q = 0; q < 4; q++) {
        const isRight = (q & 1) === 1;
        const isBot = q >= 2;
        const xBase = sx + (isRight ? (gap >> 1) : -half - (gap >> 1));
        const yBase = sy + (isBot ? (gap >> 1) : -half - (gap >> 1));
        const c = monoCol || panes[q];
        ctx.fillStyle = rgba(pk, Math.round(c[0] * fade), Math.round(c[1] * fade), Math.round(c[2] * fade), 1);
        for (let cl = 0; cl < cols; cl++) {
          const u = (isRight ? cols + cl : cl) / (cols * 2);
          const waveY = Math.round(Math.sin(u * Math.PI * 2 + t * 4.5 + i) * sz * 0.10);
          const cx0 = xBase + Math.round((cl / cols) * half);
          ctx.fillRect(cx0, yBase + waveY, Math.min(colW, xBase + half - cx0), half);
        }
      }
      // Detached Wingdings 0xFF pixel blocks streaming behind left edge
      const blk = Math.max(px, Math.round(sz * 0.13));
      for (let b = 0; b < 5; b++) {
        const bx = sx - half - gap - Math.round((1 + (b >> 1) * 1.4) * blk);
        const by = sy + Math.round(((b % 3) - 1) * half * 0.62 + ((b & 1) ? blk * 0.5 : -blk * 0.4));
        const bc = monoCol || panes[b & 3];
        const bf = fade * (0.95 - b * 0.12);
        ctx.fillStyle = rgba(pk, Math.round(bc[0] * bf), Math.round(bc[1] * bf), Math.round(bc[2] * bf), 1);
        ctx.fillRect(bx, by, blk, blk);
      }
    }
  }

  // 14. Plus! 98: Falling Leaves (stepped autumn dusk bands + compiled pixel-art Maple & Oak leaf sprites!)
  function drawFallingLeaves(ctx, w, h, t, pk, dMul = 1) {
    const px = Math.max(1, Math.round(Math.min(w, h) / 240));
    fillSteppedBands(ctx, w, h, [44, 26, 12], [24, 14, 6], [10, 6, 3], pk, 12);

    const spr = getPlusSprites();
    const hw = window.StarfieldVintageHW;
    const count = Math.min(LEAVES.length, Math.max(14, Math.round(24 * dMul)));
    for (let i = 0; i < count; i++) {
      const lf = LEAVES[i];
      const p = (lf.phase + t * lf.speed) % 1;
      const x = Math.round((lf.x + Math.sin(t * lf.swayFreq + i) * lf.swayAmp) * w);
      const y = Math.round((p * 1.18 - 0.09) * h);
      if (spr && hw) {
        const sc = px * (lf.size > 1.05 ? 2 : 1);
        const flip = Math.sin(t * lf.rotSpeed + i) < 0;
        hw.drawSprite(ctx, spr.leaves[i % spr.leaves.length], x, y, sc, flip);
      } else {
        ctx.fillStyle = rgba(pk, 224, 92, 28, 1);
        ctx.fillRect(x - 4, y - 4, 8, 8);
      }
    }
  }

  // 15. Plus! 98: Geometry (colorful translucent shifting polygons & rosettes)
  function drawGeometry(ctx, w, h, t, pk) {
    ctx.fillStyle = "#000000"; ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5, minS = Math.min(w, h);
    const shapes = 6;
    const pal = [[64, 224, 255], [255, 84, 184], [255, 224, 52], [92, 248, 128], [156, 110, 255], [255, 134, 48]];
    for (let i = 0; i < shapes; i++) {
      const sides = 3 + (i % 5);
      const rad = minS * (0.14 + (i / shapes) * 0.32 + 0.04 * Math.sin(t * 1.2 + i));
      const rot = t * (0.4 + i * 0.14) * (i % 2 === 0 ? 1 : -1);
      const c = pal[i % pal.length];
      ctx.fillStyle = rgba(pk, c[0], c[1], c[2], 0.18);
      ctx.strokeStyle = rgba(pk, c[0], c[1], c[2], 0.88);
      ctx.lineWidth = Math.max(1.2, minS * 0.004);
      ctx.beginPath();
      for (let s = 0; s < sides; s++) {
        const a = rot + (s / sides) * Math.PI * 2;
        const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
        s === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  // 16. Plus! 98: Organic Art (bioluminescent radial tendrils & coral membrane)
  function drawOrganicArt(ctx, w, h, t, pk) {
    ctx.fillStyle = rgba(pk, 4, 8, 18, 1); ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5, minS = Math.min(w, h);
    ctx.save(); ctx.translate(cx, cy);
    const arms = 18;
    for (let i = 0; i < arms; i++) {
      const baseA = (i / arms) * Math.PI * 2 + t * 0.22;
      const g = (i % 3 === 0) ? [64, 245, 224] : (i % 3 === 1) ? [196, 98, 255] : [255, 118, 168];
      ctx.strokeStyle = rgba(pk, g[0], g[1], g[2], 0.65);
      ctx.lineWidth = Math.max(1.2, minS * 0.006);
      ctx.beginPath();
      for (let s = 0; s <= 18; s++) {
        const f = s / 18;
        const r = minS * 0.04 + f * minS * 0.42;
        const a = baseA + Math.sin(t * 1.4 + f * 4.5 + i * 0.6) * 0.32 * f;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        s === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.stroke();
      const tipR = minS * 0.46;
      const tipA = baseA + Math.sin(t * 1.4 + 4.5 + i * 0.6) * 0.32;
      ctx.fillStyle = rgba(pk, g[0], g[1], g[2], 0.92);
      ctx.beginPath(); ctx.arc(Math.cos(tipA) * tipR, Math.sin(tipA) * tipR, Math.max(2, minS * 0.012), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 17. Plus! 98: Science Fiction (Rotating orbital space station ring above sunlit planet)
  function drawSciFi(ctx, w, h, t, pk) {
    ctx.fillStyle = "#010208"; ctx.fillRect(0, 0, w, h);
    const r = rng(0x19985C1F);
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = rgba(pk, 240, 245, 255, 0.35 + r() * 0.65);
      ctx.fillRect(r() * w, r() * h * 0.72, 1.4, 1.4);
    }

    // Stepped sunlit curved planet limb across lower frame (zero CSS radial gradient!)
    const pR = Math.round(Math.hypot(w, h) * 0.85);
    const limbCols = [[76, 192, 255], [42, 128, 212], [22, 74, 142], [12, 38, 82]];
    for (let k = 0; k < limbCols.length; k++) {
      const c = limbCols[k];
      ctx.fillStyle = rgba(pk, c[0], c[1], c[2], 1);
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.75 + pR, pR * (1.02 - k * 0.018), Math.PI * 1.15, Math.PI * 1.85);
      ctx.fill();
    }

    // Rotating orbital wheel station
    const cx = w * 0.5, cy = h * 0.42, minS = Math.min(w, h);
    const rx = minS * 0.34, ry = rx * 0.36;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.18);
    ctx.strokeStyle = rgba(pk, 212, 224, 240, 0.92);
    ctx.lineWidth = Math.max(3, minS * 0.022);
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = Math.max(1.5, minS * 0.008);
    for (let s = 0; s < 4; s++) {
      const a = t * 0.65 + (s * Math.PI) / 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * rx, Math.sin(a) * ry); ctx.stroke();
      ctx.fillStyle = rgba(pk, 255, 214, 96, 0.9);
      ctx.beginPath(); ctx.arc(Math.cos(a) * rx, Math.sin(a) * ry, Math.max(2, minS * 0.010), 0, Math.PI * 2); ctx.fill();
    }
    // Central docking hub + blinking red beacon
    ctx.fillStyle = rgba(pk, 232, 238, 248, 1);
    ctx.beginPath(); ctx.ellipse(0, 0, minS * 0.045, minS * 0.065, 0, 0, Math.PI * 2); ctx.fill();
    if (Math.sin(t * 4.2) > 0) {
      ctx.fillStyle = rgba(pk, 255, 56, 48, 1);
      ctx.beginPath(); ctx.arc(0, -minS * 0.07, Math.max(2, minS * 0.010), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function draw(mode, ctx, w, h, elapsed, palKey, density, isHD) {
    if (!MODE_IDS.has(mode)) return false;
    smoothBands = Boolean(isHD);
    const realSec = elapsed / 0.22;
    const dMul = density === "low" ? 0.65 : density === "high" ? 1.45 : 1.0;
    switch (mode) {
      case "plus95_golden": drawGoldenEra(ctx, w, h, realSec, palKey); return true;
      case "plus95_davinci": drawDaVinci(ctx, w, h, realSec, palKey); return true;
      case "plus95_science": drawScience(ctx, w, h, realSec, palKey); return true;
      case "plus95_mystery": drawMystery(ctx, w, h, realSec, palKey); return true;
      case "plus95_nature": drawNature(ctx, w, h, realSec, palKey); return true;
      case "plus95_insidepc": drawInsidePC(ctx, w, h, realSec, palKey); return true;
      case "plus95_space": drawSpace(ctx, w, h, realSec, palKey); return true;
      case "plus95_underwater": drawUnderwater(ctx, w, h, realSec, palKey, dMul); return true;
      case "plus95_danger": drawDangerousCreatures(ctx, w, h, realSec, palKey); return true;
      case "plus95_60s": draw60sUSA(ctx, w, h, realSec, palKey, dMul); return true;
      case "plus95_jungle": drawJungle(ctx, w, h, realSec, palKey); return true;
      case "plus95_travel": drawTravel(ctx, w, h, realSec, palKey); return true;
      case "win98_flag": drawFlyingWin98(ctx, w, h, realSec, palKey, dMul); return true;
      case "win98_leaves": drawFallingLeaves(ctx, w, h, realSec, palKey, dMul); return true;
      case "win98_geometry": drawGeometry(ctx, w, h, realSec, palKey); return true;
      case "win98_organic": drawOrganicArt(ctx, w, h, realSec, palKey); return true;
      case "win98_scifi": drawSciFi(ctx, w, h, realSec, palKey); return true;
    }
    return false;
  }

  window.StarfieldMSPlus98 = { LIST, draw };
})();

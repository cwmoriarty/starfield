/* Starfield — 50 Third-Party & Non-IBM / Non-Mac Vintage Computing Screensavers
 * Covers:
 *   - After Dark / 3rd-Party Classics (8)
 *   - Unix / XScreenSaver / SGI IRIX / NeXTSTEP / BeOS (14)
 *   - Commodore 64 / Amiga / Atari ST (14)
 *   - ZX Spectrum / BBC Micro / Acorn Archimedes / Sharp X68000 / NEC PC-98 / MSX2 / Apple II (14)
 * Zero external dependencies. Fast at both Original (240p) and HD resolutions.
 */
(function () {
  "use strict";

  const LIST = [
    // After Dark / 3rd-Party (8)
    { id: "ad_toasters", label: "Flying Toasters" },
    { id: "ad_starrynight", label: "Starry Night" },
    { id: "ad_mowingman", label: "Mowing Man" },
    { id: "ad_spotlight", label: "Spotlight" },
    { id: "ad_stringart", label: "String Art" },
    { id: "ad_lunatic", label: "Lunatic Fringe" },
    { id: "ad_baddog", label: "Bad Dog" },
    { id: "ad_aquarium", label: "Tropical Reef" },
    // Unix / XScreenSaver / SGI / NeXT / BeOS (14)
    { id: "x11_boids", label: "Flocking Boids" },
    { id: "x11_substrate", label: "Substrate" },
    { id: "x11_truchet", label: "Truchet Tiles" },
    { id: "x11_penrose", label: "Penrose Aperiodic" },
    { id: "x11_pyro", label: "Pyro" },
    { id: "x11_rorschach", label: "Rorschach" },
    { id: "x11_coral", label: "Coral Growth" },
    { id: "x11_glmatrix", label: "GLMatrix" },
    { id: "x11_voronoi", label: "Voronoi Cells" },
    { id: "sgi_gears", label: "Gears (glxgears)" },
    { id: "sgi_atlantis", label: "Atlantis" },
    { id: "sgi_hypercube", label: "4D Hypercube" },
    { id: "next_swirl", label: "Color Swirl" },
    { id: "beos_teapot", label: "Floating Cubes" },
    // Commodore 64 / Amiga / Atari ST (14)
    { id: "c64_10print", label: "10 PRINT Maze" },
    { id: "c64_basic", label: "READY Cursor" },
    { id: "c64_rasters", label: "VIC-II Rasters" },
    { id: "c64_dycp", label: "DYCP Scroller" },
    { id: "c64_sprites", label: "Sprite Mux" },
    { id: "amiga_guru", label: "Guru Meditation" },
    { id: "amiga_vectorballs", label: "Vector Balls" },
    { id: "amiga_glenz", label: "Glenz Vectors" },
    { id: "amiga_twister", label: "Twister Bar" },
    { id: "amiga_bobs", label: "Unlimited Bobs" },
    { id: "st_tunnel", label: "Star Tunnel" },
    { id: "st_palette", label: "Palette Cycle" },
    { id: "st_cubes", label: "Wire Cubes" },
    { id: "st_wave", label: "Blitter Wave" },
    // ZX / BBC / Acorn / X68000 / PC-98 / MSX / Apple II (14)
    { id: "zx_tapeloader", label: "Tape Loader" },
    { id: "zx_attrclash", label: "Attribute Clash" },
    { id: "zx_elite", label: "Wireframe Ship" },
    { id: "bbc_teletext", label: "Mode 7 Teletext" },
    { id: "acorn_solid", label: "Archimedes Solid" },
    { id: "acorn_mandel", label: "RISC Plasma" },
    { id: "x68k_cybergrid", label: "Neon Grid" },
    { id: "x68k_starlanes", label: "Star Lanes" },
    { id: "pc98_sunset", label: "Dither Sunset" },
    { id: "pc98_kanji", label: "Terminal Rain" },
    { id: "msx_sprites", label: "VDP Waves" },
    { id: "msx_city", label: "Night Flight" },
    { id: "a2_hgr", label: "HGR Spirograph" },
    { id: "a2_lores", label: "Lo-Res Quilt" },
  ];

  // Deterministic PRNG helper
  function hash(n) {
    let x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  const IS_LE = new Uint8Array(new Uint32Array([0x11223344]).buffer)[0] === 0x44;
  function packRGBA(r, g, b, a = 255) {
    return IS_LE
      ? (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0
      : (((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255)) >>> 0;
  }

  const SIN1024 = new Float32Array(1024);
  const SIN256 = new Float32Array(256);
  for (let i = 0; i < 1024; i++) SIN1024[i] = Math.sin((i / 1024) * Math.PI * 2);
  for (let i = 0; i < 256; i++) SIN256[i] = Math.sin((i / 256) * Math.PI * 2);

  // Precomputed 32-bit packed raster LUTs (zero per-pixel arrays or Math.sin in inner loops)
  const BAYER16 = new Float32Array([0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5].map(v => (v - 7.5) / 16 * 0.14));
  const PC98_PAL32 = new Uint32Array([
    packRGBA(16, 12, 42), packRGBA(72, 22, 88), packRGBA(168, 42, 102),
    packRGBA(238, 108, 68), packRGBA(255, 206, 88), packRGBA(255, 245, 190)
  ]);
  const ACORN_PAL32 = new Uint32Array([
    packRGBA(20,40,100), packRGBA(40,140,200), packRGBA(180,220,255), packRGBA(220,255,200),
    packRGBA(255,160,40), packRGBA(240,60,160), packRGBA(80,220,120), packRGBA(30,180,255)
  ]);
  const ST_PAL32 = new Uint32Array(16);
  for (let v = 0; v < 16; v++) ST_PAL32[v] = packRGBA((v * 35 + 40) & 255, (v * 19 + 100) & 255, (255 - v * 16) & 255);
  const ST_W = 100, ST_H = 64;
  const ST_RAD = new Int32Array(ST_W * ST_H);
  const ST_ANG = new Float32Array(ST_W * ST_H);
  for (let y = 0; y < ST_H; y++) {
    const dy = (y - ST_H * 0.5) / (ST_H * 0.5);
    for (let x = 0; x < ST_W; x++) {
      const dx = (x - ST_W * 0.5) / (ST_H * 0.5);
      ST_RAD[y * ST_W + x] = (Math.hypot(dx, dy) * 1140) | 0;
      ST_ANG[y * ST_W + x] = Math.atan2(dy, dx) * 2.5;
    }
  }
  const VORONOI_LUT32 = new Uint32Array(12 * 32);
  for (let idx = 0; idx < 12; idx++) {
    for (let s = 0; s < 32; s++) {
      const shade = 0.25 + (s / 31) * 0.75;
      VORONOI_LUT32[idx * 32 + s] = packRGBA(((idx * 67 + 40) & 255) * shade, ((idx * 113 + 70) & 255) * shade, ((idx * 181 + 120) & 255) * shade);
    }
  }
  const VORONOI_EDGE32 = packRGBA(240, 250, 255);
  const VOR_N = 12, VOR_W = 96, VOR_H = 64;
  const vorDX2 = new Float32Array(VOR_N * VOR_W);
  const vorSY = new Float32Array(VOR_N);
  const vorDY2 = new Float32Array(VOR_N);
  const SQRT16K = new Float32Array(16384);
  for (let i = 0; i < 16384; i++) SQRT16K[i] = Math.sqrt(i);

  // Discrete 4-frame After Dark Flying Toasters wing-flap cel table (6-step ping-pong cycle!)
  const TOASTER_WING_CELS = [0.95, 0.32, -0.34, -0.95, -0.34, 0.32];

  function drawRomOrFont(ctx, text, x, y, pxSize, col, align, isHD) {
    if (!isHD && window.StarfieldVintageHW) {
      const sc = Math.max(1, Math.round(pxSize / 8));
      window.StarfieldVintageHW.drawBitmapText(ctx, text, x, y - sc * 4, sc, col, align || "left");
      return;
    }
    ctx.fillStyle = col;
    ctx.textAlign = align || "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y);
  }

  // Cached offscreen glossy chrome-blue sphere sprite (replaces 26 per-frame createRadialGradient calls)
  let ballSprite = null;
  function getBallSprite() {
    if (ballSprite) return ballSprite;
    ballSprite = document.createElement("canvas");
    ballSprite.width = 96; ballSprite.height = 96;
    const gx = ballSprite.getContext("2d");
    const g = gx.createRadialGradient(31, 31, 4, 48, 48, 46);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.45, "#55aaff");
    g.addColorStop(1, "#0b2255");
    gx.fillStyle = g;
    gx.beginPath(); gx.arc(48, 48, 46, 0, Math.PI * 2); gx.fill();
    return ballSprite;
  }

  // Reusable small offscreen pixel canvas with Int/Uint32 view
  let offC = null, offCtx = null, offImg = null, offBuf32 = null, offW = 0, offH = 0;
  function getOff(w, h) {
    if (!offC) {
      offC = document.createElement("canvas");
      offCtx = offC.getContext("2d");
    }
    if (offW !== w || offH !== h) {
      offC.width = offW = w;
      offC.height = offH = h;
      offImg = offCtx.createImageData(w, h);
      offBuf32 = new Uint32Array(offImg.data.buffer);
    }
    return { c: offC, ctx: offCtx, img: offImg, buf32: offBuf32 };
  }

  function clear(ctx, w, h, col) {
    ctx.fillStyle = col || "#000";
    ctx.fillRect(0, 0, w, h);
  }

  // Project 3D point with simple perspective
  function proj3(x, y, z, w, h, fov, dist) {
    const pz = z + dist;
    if (pz <= 0.1) return null;
    const s = fov / pz;
    return { x: w * 0.5 + x * s, y: h * 0.5 + y * s, s, z: pz };
  }

  function rotXY(x, y, z, ax, ay) {
    const cy = Math.cos(ay), sy = Math.sin(ay);
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const cx = Math.cos(ax), sx = Math.sin(ax);
    return { x: x1, y: y * cx - z1 * sx, z: y * sx + z1 * cx };
  }

  // Palette helpers
  const C64 = [
    "#000000","#ffffff","#883932","#67b6bd","#8b3f96","#55a049","#40318d","#bfce72",
    "#8b5429","#574200","#b86962","#505050","#787878","#94e089","#7869c4","#9f9f9f"
  ];
  const ZX = ["#000000","#0000d8","#d80000","#d800d8","#00d800","#00d8d8","#d8d800","#d8d8d8"];
  const BBC = ["#000000","#ff0000","#00ff00","#ffff00","#0000ff","#ff00ff","#00ffff","#ffffff"];
  const A2 = ["#000000","#dd0033","#000099","#dd22dd","#007722","#555555","#2222ff","#66aaff",
              "#885500","#ff6600","#aaaaaa","#ff9988","#11dd00","#ffff00","#44ff99","#ffffff"];

  // Precomputed star arrays / stateful boids
  const Boids = (() => {
    const N = 48;
    const pts = [];
    for (let i = 0; i < N; i++) {
      pts.push({
        x: hash(i * 3.1),
        y: hash(i * 7.3),
        vx: (hash(i * 11.7) - 0.5) * 0.35,
        vy: (hash(i * 13.9) - 0.5) * 0.35,
      });
    }
    let lastT = -1;
    return {
      update(t) {
        if (lastT < 0 || Math.abs(t - lastT) > 0.5) { lastT = t; return pts; }
        const dt = Math.min(0.05, Math.max(0.001, t - lastT));
        lastT = t;
        for (let i = 0; i < N; i++) {
          const b = pts[i];
          let cx = 0, cy = 0, ax = 0, ay = 0, sx = 0, sy = 0, cnt = 0;
          for (let j = 0; j < N; j++) {
            if (i === j) continue;
            const o = pts[j];
            const dx = o.x - b.x, dy = o.y - b.y;
            const d2 = dx * dx + dy * dy;
            if (d2 < 0.028) {
              cx += o.x; cy += o.y;
              ax += o.vx; ay += o.vy;
              if (d2 < 0.0032 && d2 > 1e-6) { sx -= dx / d2 * 0.0005; sy -= dy / d2 * 0.0005; }
              cnt++;
            }
          }
          if (cnt > 0) {
            b.vx += ((cx / cnt - b.x) * 1.1 + (ax / cnt - b.vx) * 1.6 + sx) * dt;
            b.vy += ((cy / cnt - b.y) * 1.1 + (ay / cnt - b.vy) * 1.6 + sy) * dt;
          }
          const sp = Math.hypot(b.vx, b.vy) || 1;
          const tgt = Math.min(0.32, Math.max(0.14, sp));
          b.vx = (b.vx / sp) * tgt;
          b.vy = (b.vy / sp) * tgt;
          b.x = (b.x + b.vx * dt + 1) % 1;
          b.y = (b.y + b.vy * dt + 1) % 1;
        }
        return pts;
      }
    };
  })();

  // Prebuilt 4D hypercube vertices & edges
  const TESS_V = [];
  const TESS_E = [];
  for (let i = 0; i < 16; i++) {
    TESS_V.push([(i & 1 ? 1 : -1), (i & 2 ? 1 : -1), (i & 4 ? 1 : -1), (i & 8 ? 1 : -1)]);
  }
  for (let i = 0; i < 16; i++) {
    for (let j = i + 1; j < 16; j++) {
      const d = i ^ j;
      if (d === 1 || d === 2 || d === 4 || d === 8) TESS_E.push([i, j]);
    }
  }

  // Cube geometry
  const CUBE_V = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
  const CUBE_E = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
  const CUBE_F = [[0,1,2,3],[4,7,6,5],[0,4,5,1],[2,6,7,3],[0,3,7,4],[1,5,6,2]];

  // Prebuilt Elite Cobra Mk III-inspired wireframe ship
  const ELITE_V = [
    [0, 0, -2.2], [-1.8, -0.35, 1.1], [1.8, -0.35, 1.1],
    [-0.9, 0.45, 0.6], [0.9, 0.45, 0.6], [-2.5, -0.1, 1.2],
    [2.5, -0.1, 1.2], [-0.9, -0.4, 1.25], [0.9, -0.4, 1.25],
    [-0.45, 0.35, 1.25], [0.45, 0.35, 1.25]
  ];
  const ELITE_E = [
    [0,1],[0,2],[0,3],[0,4],[3,4],[1,3],[2,4],[1,5],[2,6],[5,3],[6,4],
    [1,7],[2,8],[7,8],[3,9],[4,10],[9,10],[7,9],[8,10],[5,7],[6,8]
  ];

  // Octahedron
  const OCT_V = [[0,1.3,0],[1.2,0,0],[0,0,1.2],[-1.2,0,0],[0,0,-1.2],[0,-1.3,0]];
  const OCT_F = [[0,1,2],[0,2,3],[0,3,4],[0,4,1],[5,2,1],[5,3,2],[5,4,3],[5,1,4]];

  // Precomputed substrate cracks: true Tarbell intersection termination (T-junctions) + preformatted sand wash colors
  const SUBSTRATE = (() => {
    const segs = [];
    let seed = 42;
    const rng = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    function clipToExisting(x1, y1, ang, maxLen) {
      const dx = Math.cos(ang) * maxLen, dy = Math.sin(ang) * maxLen;
      let bestT = 1.0;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const sx = s.x2 - s.x1, sy = s.y2 - s.y1;
        const denom = dx * sy - dy * sx;
        if (Math.abs(denom) < 1e-6) continue;
        const qx = s.x1 - x1, qy = s.y1 - y1;
        const t = (qx * sy - qy * sx) / denom;
        const u = (qx * dy - qy * dx) / denom;
        if (t > 0.03 && t < bestT && u >= 0 && u <= 1) bestT = t;
      }
      // Also clip against canvas boundary
      if (x1 + dx * bestT < -0.02) bestT = Math.min(bestT, (-0.02 - x1) / dx);
      if (x1 + dx * bestT > 1.02) bestT = Math.min(bestT, (1.02 - x1) / dx);
      if (y1 + dy * bestT < -0.02) bestT = Math.min(bestT, (-0.02 - y1) / dy);
      if (y1 + dy * bestT > 1.02) bestT = Math.min(bestT, (1.02 - y1) / dy);
      bestT = Math.max(0.05, bestT);
      return { x2: x1 + dx * bestT, y2: y1 + dy * bestT, actualLen: maxLen * bestT };
    }
    const queue = [
      { x: 0.12, y: 0.36, a: 0.22, len: 0.92, d: 0 },
      { x: 0.78, y: 0.85, a: -1.85, len: 0.88, d: 0 },
      { x: 0.48, y: 0.08, a: 1.25, len: 0.92, d: 0 },
      { x: 0.85, y: 0.24, a: 2.85, len: 0.84, d: 0 },
    ];
    while (queue.length && segs.length < 185) {
      const s = queue.shift();
      const clipped = clipToExisting(s.x, s.y, s.a, s.len);
      if (clipped.actualLen < 0.04) continue;
      const hue = ((s.d * 34 + rng() * 28) % 360) | 0;
      const nx = -Math.sin(s.a), ny = Math.cos(s.a);
      segs.push({
        x1: s.x, y1: s.y, x2: clipped.x2, y2: clipped.y2, nx, ny,
        washCol: `hsla(${hue},62%,44%,0.13)`,
        washCol2: `hsla(${hue},55%,48%,0.06)`,
      });
      if (s.d < 6) {
        const kids = 2 + (rng() > 0.45 ? 1 : 0);
        for (let k = 0; k < kids; k++) {
          const f = 0.16 + rng() * 0.7;
          queue.push({
            x: s.x + (clipped.x2 - s.x) * f,
            y: s.y + (clipped.y2 - s.y) * f,
            a: s.a + (rng() > 0.5 ? 1 : -1) * (Math.PI * 0.5 + (rng() - 0.5) * 0.2),
            len: 0.35 + rng() * 0.55,
            d: s.d + 1
          });
        }
      }
    }
    return segs;
  })();

  // ---- Individual Drawers ----
  let toasterGrad = null, toasterSideGrad = null;
  function getToasterGrad(ctx) {
    if (!toasterGrad) {
      const g = ctx.createLinearGradient(-18, -14, 22, 14);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.24, "#d2d8de");
      g.addColorStop(0.45, "#68707a");
      g.addColorStop(0.62, "#ffffff");
      g.addColorStop(0.85, "#8d96a0");
      g.addColorStop(1, "#dce2e8");
      toasterGrad = g;
    }
    return toasterGrad;
  }
  function getToasterSideGrad(ctx) {
    if (!toasterSideGrad) {
      const g = ctx.createLinearGradient(-22, -12, -6, 12);
      g.addColorStop(0, "#eef2f6");
      g.addColorStop(0.5, "#9aa2ac");
      g.addColorStop(1, "#4e555e");
      toasterSideGrad = g;
    }
    return toasterSideGrad;
  }

  function drawFeatheredWing(ctx, dir, flap, shade) {
    // Articulated 3-feather After Dark angel wing (dir = -1 front-left, +1 back-right)
    ctx.save();
    ctx.scale(dir, 1);
    ctx.rotate(-0.26 - flap * 0.78);
    const spread = 0.16 + Math.max(0, flap) * 0.12;
    for (let f = 2; f >= 0; f--) {
      ctx.save();
      ctx.rotate(f * spread);
      const len = 36 - f * 5;
      const wid = 9 - f * 1.1;
      ctx.fillStyle = f === 0 ? shade : (f === 1 ? "#efefef" : "#dcdcdc");
      ctx.strokeStyle = "#202024";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-len * 0.45, -wid * 1.8, -len, -wid * 0.35);
      ctx.quadraticCurveTo(-len * 0.65, wid * 0.85, -3, wid * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawToaster(ctx, x, y, s, flap) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    // Back feathered wing
    ctx.save();
    ctx.translate(7, -11);
    drawFeatheredWing(ctx, -1, -flap * 0.92, "#eaeaea");
    ctx.restore();

    // 3/4 Isometric Sunbeam Radiant Chrome Body
    ctx.strokeStyle = "#1c1e22";
    ctx.lineWidth = 1.4;
    // Main curved chrome shell
    ctx.fillStyle = getToasterGrad(ctx);
    ctx.beginPath();
    ctx.moveTo(-21, 10);
    ctx.lineTo(-20, -7);
    ctx.quadraticCurveTo(-19, -15, -10, -16);
    ctx.lineTo(13, -15);
    ctx.quadraticCurveTo(22, -14, 23, -5);
    ctx.lineTo(24, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Front-left end-cap face (isometric 3D depth)
    ctx.fillStyle = getToasterSideGrad(ctx);
    ctx.beginPath();
    ctx.moveTo(-21, 10);
    ctx.lineTo(-20, -7);
    ctx.quadraticCurveTo(-19, -14, -12, -14);
    ctx.quadraticCurveTo(-6, -13, -5, -5);
    ctx.lineTo(-5, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright chrome specular reflection band across side dome
    ctx.fillStyle = "rgba(255,255,255,0.68)";
    ctx.beginPath();
    ctx.moveTo(-2, -13);
    ctx.lineTo(5, -13);
    ctx.lineTo(1, 10);
    ctx.lineTo(-4, 10);
    ctx.closePath();
    ctx.fill();

    // Dark Bakelite crumb-tray base rim
    ctx.fillStyle = "#1c1e22";
    ctx.beginPath();
    ctx.moveTo(-22, 10);
    ctx.lineTo(-5, 12.5);
    ctx.lineTo(25, 11);
    ctx.lineTo(24, 13.8);
    ctx.lineTo(-5, 15.2);
    ctx.lineTo(-22, 12.6);
    ctx.closePath();
    ctx.fill();

    // Vertical carriage slot + black Bakelite lever knob on front end-cap
    ctx.fillStyle = "#141416";
    ctx.fillRect(-14, -7, 2.2, 14);
    ctx.fillRect(-25, 0, 11, 3.6);

    // Two parallel dark bread-carriage slots on top dome with subtle warm coil glow
    ctx.fillStyle = "#241308";
    ctx.beginPath();
    ctx.moveTo(-8, -14.2); ctx.lineTo(14, -13.4); ctx.lineTo(13, -11.4); ctx.lineTo(-9, -12.2); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-5, -10.8); ctx.lineTo(17, -10.0); ctx.lineTo(16, -8.0); ctx.lineTo(-6, -8.8); ctx.closePath(); ctx.fill();

    // Front feathered wing (mounted at mid-rib so top slots & chrome dome shine clearly)
    ctx.save();
    ctx.translate(4, 0);
    drawFeatheredWing(ctx, 1, flap, "#ffffff");
    ctx.restore();
    ctx.restore();
  }

  const TOAST_TONES = [
    { crust: "#8a5220", rim: "#683b12", crumb: "#eac47e" }, // Light golden
    { crust: "#754116", rim: "#522b0c", crumb: "#cfa058" }, // Classic medium
    { crust: "#4a2810", rim: "#2c1607", crumb: "#8f6334" }, // Dark roast
  ];

  function drawToastSlice(ctx, x, y, s, rot, toneIdx) {
    const tone = TOAST_TONES[(toneIdx | 0) % 3];
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(s, s);
    // 3D lower crust thickness
    ctx.fillStyle = tone.rim;
    ctx.strokeStyle = "#1c1208";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-12, 13); ctx.lineTo(-11, -3);
    ctx.quadraticCurveTo(-14, -11, 0, -11);
    ctx.quadraticCurveTo(14, -11, 11, -3);
    ctx.lineTo(12, 13); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Top crust
    ctx.fillStyle = tone.crust;
    ctx.beginPath();
    ctx.moveTo(-12, 10); ctx.lineTo(-11, -6);
    ctx.quadraticCurveTo(-14, -14, 0, -14);
    ctx.quadraticCurveTo(14, -14, 11, -6);
    ctx.lineTo(12, 10); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Toasted crumb face
    ctx.fillStyle = tone.crumb;
    ctx.beginPath();
    ctx.moveTo(-9.2, 8); ctx.lineTo(-8.4, -5);
    ctx.quadraticCurveTo(-10.5, -11, 0, -11);
    ctx.quadraticCurveTo(10.5, -11, 8.4, -5);
    ctx.lineTo(9.2, 8); ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function buildGearPath(ctx, rOuter, rInner, rHole, teeth) {
    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * step;
      const p0x = Math.cos(a0) * rInner, p0y = Math.sin(a0) * rInner;
      if (i === 0) ctx.moveTo(p0x, p0y); else ctx.lineTo(p0x, p0y);
      ctx.lineTo(Math.cos(a0 + step * 0.16) * rOuter, Math.sin(a0 + step * 0.16) * rOuter);
      ctx.lineTo(Math.cos(a0 + step * 0.44) * rOuter, Math.sin(a0 + step * 0.44) * rOuter);
      ctx.lineTo(Math.cos(a0 + step * 0.6) * rInner, Math.sin(a0 + step * 0.6) * rInner);
    }
    ctx.closePath();
    ctx.moveTo(rHole, 0);
    ctx.arc(0, 0, rHole, 0, Math.PI * 2, true);
  }

  function drawGear(ctx, cx, cy, rOuter, rInner, rHole, teeth, angle, color, hi, dark) {
    const dx = rOuter * 0.085, dy = rOuter * 0.1;
    // 1. Extruded 3D rear gear body + shaded tooth flanks (authentic OpenGL glxgears 3D look!)
    ctx.save();
    ctx.translate(cx + dx, cy + dy);
    ctx.rotate(angle);
    ctx.fillStyle = dark || "#222";
    buildGearPath(ctx, rOuter, rInner, rHole, teeth);
    ctx.fill("evenodd");
    ctx.restore();

    // 2. Connecting 3D tooth side walls
    const step = (Math.PI * 2) / teeth;
    ctx.fillStyle = dark || "#222";
    for (let i = 0; i < teeth; i++) {
      const a1 = angle + i * step + step * 0.16;
      const a2 = angle + i * step + step * 0.44;
      const x1 = cx + Math.cos(a1) * rOuter, y1 = cy + Math.sin(a1) * rOuter;
      const x2 = cx + Math.cos(a2) * rOuter, y2 = cy + Math.sin(a2) * rOuter;
      ctx.beginPath();
      ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      ctx.lineTo(x2 + dx, y2 + dy); ctx.lineTo(x1 + dx, y1 + dy);
      ctx.closePath(); ctx.fill();
    }

    // 3. Lit front gear face with specular bevel highlight
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const fg = ctx.createLinearGradient(-rOuter, -rOuter, rOuter, rOuter);
    fg.addColorStop(0, hi);
    fg.addColorStop(0.45, color);
    fg.addColorStop(1, dark || color);
    ctx.fillStyle = fg;
    ctx.strokeStyle = hi;
    ctx.lineWidth = Math.max(1, rOuter * 0.022);
    buildGearPath(ctx, rOuter, rInner, rHole, teeth);
    ctx.fill("evenodd");
    ctx.stroke();
    ctx.restore();
  }

  function draw(mode, ctx, w, h, elapsed, palKey, clockText, isHD, density) {
    const t = elapsed / 0.22; // real seconds at Normal speed
    const u = Math.min(w, h);
    const snap = isHD ? (v) => v : (v) => Math.round(v);
    const dMul = density === "low" ? 0.65 : density === "high" ? 1.5 : 1.0;

    switch (mode) {
      // ==================== AFTER DARK & 3RD PARTY ====================
      case "ad_toasters": {
        clear(ctx, w, h, "#000000");
        const count = Math.max(6, Math.round(12 * dMul));
        for (let i = 0; i < count; i++) {
          const spd = 0.085 + hash(i * 5.7) * 0.075;
          const p = (t * spd + hash(i * 11.3)) % 1.4 - 0.2;
          const lane = (hash(i * 3.9) * 1.15 - 0.08);
          const x = snap(w * (1.15 - p * 1.05));
          const y = snap(h * (lane + (p - 0.5) * 0.55));
          const sc = (u / 330) * (0.68 + hash(i * 9.1) * 0.46);
          if (i % 3 === 1) {
            const rot = isHD ? (-0.26 + Math.sin(t * 2 + i) * 0.12) : (-0.26 + ((Math.floor(t * 4 + i) % 3) - 1) * 0.07);
            drawToastSlice(ctx, x, y, sc, rot, i);
          } else {
            const flap = isHD
              ? Math.sin(t * 7.5 + i * 1.9)
              : TOASTER_WING_CELS[(Math.floor(t * 9.5 + i * 2) % 6 + 6) % 6];
            drawToaster(ctx, x, y, sc, flap);
          }
        }
        return true;
      }

      case "ad_starrynight": {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#020312");
        g.addColorStop(0.7, "#070b2b");
        g.addColorStop(1, "#11163a");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        // Twinkling stars
        for (let i = 0; i < 95; i++) {
          const sx = hash(i * 2.1) * w;
          const sy = hash(i * 4.7) * h * 0.68;
          const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (1.2 + hash(i) * 3) + i));
          ctx.fillStyle = `rgba(255,255,${210 + ((i * 17) & 45)},${tw})`;
          const sz = Math.max(1, (u / 260) * (i % 7 === 0 ? 2 : 1));
          ctx.fillRect(sx, sy, sz, sz);
        }
        // Crescent moon
        const mx = w * 0.78, my = h * 0.2, mr = u * 0.08;
        ctx.fillStyle = "#fff5cc";
        ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#04061b";
        ctx.beginPath(); ctx.arc(mx + mr * 0.35, my - mr * 0.15, mr * 0.88, 0, Math.PI * 2); ctx.fill();
        // Shooting star
        const sp = (t * 0.22) % 4;
        if (sp < 0.7) {
          const sx = w * (0.15 + sp * 0.9), sy = h * (0.1 + sp * 0.28);
          const sg = ctx.createLinearGradient(sx, sy, sx - u * 0.16, sy - u * 0.05);
          sg.addColorStop(0, "rgba(255,255,255,0.95)");
          sg.addColorStop(1, "rgba(255,255,255,0)");
          ctx.strokeStyle = sg; ctx.lineWidth = Math.max(1.2, u * 0.005);
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - u * 0.16, sy - u * 0.05); ctx.stroke();
        }
        // Growing city skyline with lit windows
        const cols = 18;
        const bw = w / cols;
        for (let i = 0; i < cols; i++) {
          const bh = h * (0.18 + hash(i * 6.3) * 0.34);
          const x = i * bw;
          const y = h - bh;
          ctx.fillStyle = "#06080f";
          ctx.fillRect(x, y, bw + 1, bh);
          const wr = Math.max(2, bw * 0.14), gap = wr * 1.9;
          for (let wy = y + gap; wy < h - gap; wy += gap) {
            for (let wx = x + wr; wx < x + bw - wr; wx += gap) {
              const phase = hash(i * 19 + wx * 0.1 + wy * 0.2);
              const lit = Math.sin(t * 0.25 + phase * 30) > -0.35;
              if (lit) {
                ctx.fillStyle = phase > 0.75 ? "#ffe680" : (phase > 0.4 ? "#ffd15c" : "#d8eeff");
                ctx.fillRect(wx, wy, wr, wr * 1.15);
              }
            }
          }
        }
        return true;
      }

      case "ad_mowingman": {
        clear(ctx, w, h, "#1e6e24");
        const rows = 8;
        const rh = h / rows;
        const total = rows * w;
        const cycle = (t * w * 0.45) % (total * 1.12);
        const curRow = Math.min(rows - 1, Math.floor(cycle / w));
        const rowX = cycle - curRow * w;
        // Cut grass rows
        for (let r = 0; r < rows; r++) {
          const ry = r * rh;
          const cutCol = r % 2 === 0 ? "#48b048" : "#3fa03f";
          ctx.fillStyle = cutCol;
          if (r < curRow) ctx.fillRect(0, ry, w, rh);
          else if (r === curRow) {
            if (r % 2 === 0) ctx.fillRect(0, ry, rowX, rh);
            else ctx.fillRect(w - rowX, ry, rowX, rh);
          }
          // Uncut blades texture
          ctx.fillStyle = "#16571b";
          const startX = r < curRow ? w + 10 : (r === curRow && r % 2 === 0 ? rowX : 0);
          const endX = r === curRow && r % 2 === 1 ? w - rowX : w;
          for (let gx = Math.floor(startX / 12) * 12; gx < endX; gx += 12) {
            ctx.fillRect(gx, ry + rh * 0.35, 2, rh * 0.25);
            ctx.fillRect(gx + 5, ry + rh * 0.7, 2, rh * 0.22);
          }
        }
        // Mower + operator silhouette
        const dir = curRow % 2 === 0 ? 1 : -1;
        const mx = dir === 1 ? Math.min(w - 16, rowX) : Math.max(16, w - rowX);
        const my = curRow * rh + rh * 0.5;
        const ms = Math.max(0.7, rh / 36);
        ctx.save();
        ctx.translate(mx, my);
        ctx.scale(dir * ms, ms);
        // Handle
        ctx.strokeStyle = "#333"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-6, -2); ctx.lineTo(-18, -10); ctx.stroke();
        // Mower body
        ctx.fillStyle = "#d92b2b";
        ctx.fillRect(-10, -7, 20, 14);
        ctx.fillStyle = "#222";
        ctx.fillRect(-8, -9, 5, 3); ctx.fillRect(3, -9, 5, 3);
        ctx.fillRect(-8, 6, 5, 3); ctx.fillRect(3, 6, 5, 3);
        // Operator hat & shoulders
        ctx.fillStyle = "#e8c840";
        ctx.beginPath(); ctx.arc(-20, -10, 6, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        return true;
      }

      case "ad_spotlight": {
        clear(ctx, w, h, "#000000");
        const sx = w * (0.5 + 0.38 * Math.sin(t * 0.65));
        const sy = h * (0.5 + 0.36 * Math.cos(t * 0.91));
        const sr = u * 0.24;
        ctx.save();
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.clip();
        // Colorful retro geometric desktop hidden in the dark
        ctx.fillStyle = "#183868"; ctx.fillRect(0, 0, w, h);
        const tile = Math.max(16, Math.round(u * 0.09));
        for (let y = 0; y < h; y += tile) {
          for (let x = 0; x < w; x += tile) {
            const idx = ((x / tile) ^ (y / tile)) & 7;
            ctx.fillStyle = ["#2b5b9e","#d94e4e","#e6b83a","#3bb273","#7b52ab","#22a6b3","#f0932b","#535c68"][idx];
            ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
            ctx.fillStyle = "rgba(255,255,255,0.22)";
            ctx.beginPath(); ctx.arc(x + tile * 0.5, y + tile * 0.5, tile * 0.24, 0, Math.PI * 2); ctx.fill();
          }
        }
        const rg = ctx.createRadialGradient(sx, sy, sr * 0.15, sx, sy, sr);
        rg.addColorStop(0, "rgba(255,255,220,0.12)");
        rg.addColorStop(0.8, "rgba(0,0,0,0.22)");
        rg.addColorStop(1, "rgba(0,0,0,1)");
        ctx.fillStyle = rg;
        ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
        ctx.restore();
        return true;
      }

      case "ad_stringart": {
        clear(ctx, w, h, "#000000");
        const cx = w * 0.5, cy = h * 0.5, rx = w * 0.44, ry = h * 0.44;
        const lines = 36;
        for (let s = 0; s < 3; s++) {
          const rot = t * (0.28 + s * 0.11) + s * 2.09;
          const hue = (t * 40 + s * 110) % 360;
          ctx.strokeStyle = `hsla(${hue},95%,65%,0.75)`;
          ctx.lineWidth = Math.max(1, u / 320);
          ctx.beginPath();
          for (let i = 0; i < lines; i++) {
            const p = i / lines;
            const a1 = rot + p * Math.PI;
            const a2 = rot + (p * 2.3 + 0.6) * Math.PI;
            ctx.moveTo(cx + Math.cos(a1) * rx, cy + Math.sin(a1) * ry);
            ctx.lineTo(cx + Math.cos(a2) * rx, cy + Math.sin(a2) * ry);
          }
          ctx.stroke();
        }
        return true;
      }

      case "ad_lunatic": {
        clear(ctx, w, h, "#000000");
        // Stars
        ctx.fillStyle = "#aaa";
        for (let i = 0; i < 40; i++) {
          ctx.fillRect(hash(i * 4.1) * w, hash(i * 7.9) * h, 1.5, 1.5);
        }
        // Rotating ship in center
        const sx = w * 0.5, sy = h * 0.5, ang = t * 1.1;
        ctx.strokeStyle = "#55ffff"; ctx.lineWidth = Math.max(1.4, u / 220);
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(u * 0.055, 0);
        ctx.lineTo(-u * 0.04, -u * 0.03);
        ctx.lineTo(-u * 0.022, 0);
        ctx.lineTo(-u * 0.04, u * 0.03);
        ctx.closePath(); ctx.stroke();
        // Thruster flame
        if (Math.sin(t * 24) > 0) {
          ctx.strokeStyle = "#ffaa33";
          ctx.beginPath(); ctx.moveTo(-u * 0.026, -u * 0.012); ctx.lineTo(-u * 0.068, 0); ctx.lineTo(-u * 0.026, u * 0.012); ctx.stroke();
        }
        ctx.restore();
        // Laser bolts
        ctx.fillStyle = "#ffff55";
        for (let b = 0; b < 4; b++) {
          const bp = (t * 1.8 + b * 0.25) % 1;
          const ba = ang - b * 0.08;
          ctx.beginPath(); ctx.arc(sx + Math.cos(ba) * bp * u * 0.5, sy + Math.sin(ba) * bp * u * 0.5, Math.max(1.5, u * 0.006), 0, Math.PI * 2); ctx.fill();
        }
        // Vector asteroids
        ctx.strokeStyle = "#ffffff";
        for (let a = 0; a < 9; a++) {
          const p = (t * (0.08 + hash(a) * 0.06) + hash(a * 5.3)) % 1;
          const ax = w * ((hash(a * 2.7) + Math.cos(a) * p) % 1 + 1) % w;
          const ay = h * ((hash(a * 8.1) + Math.sin(a * 1.3) * p) % 1 + 1) % h;
          const ar = u * (0.04 + hash(a * 3.1) * 0.04);
          ctx.save(); ctx.translate(ax, ay); ctx.rotate(t * (0.4 + hash(a)) * (a % 2 ? 1 : -1));
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const ka = (k / 8) * Math.PI * 2;
            const kr = ar * (0.7 + hash(a * 13 + k) * 0.45);
            if (k === 0) ctx.moveTo(Math.cos(ka) * kr, Math.sin(ka) * kr);
            else ctx.lineTo(Math.cos(ka) * kr, Math.sin(ka) * kr);
          }
          ctx.closePath(); ctx.stroke(); ctx.restore();
        }
        return true;
      }

      case "ad_baddog": {
        clear(ctx, w, h, "#2d4b59");
        // Wallpaper tiles with bite-holes chewed away
        const tile = Math.max(20, Math.round(u * 0.1));
        ctx.fillStyle = "#3c6475";
        for (let y = 0; y < h; y += tile) {
          for (let x = 0; x < w; x += tile) {
            if (((x / tile + y / tile) | 0) % 2 === 0) ctx.fillRect(x, y, tile, tile);
          }
        }
        // Chewed spots
        const holes = 14;
        for (let i = 0; i < holes; i++) {
          const hx = hash(i * 6.1) * w, hy = hash(i * 9.3) * h;
          const visible = (t * 0.4 + i * 0.7) % holes > 1;
          if (!visible) continue;
          ctx.fillStyle = "#0a0a0a";
          const hr = u * (0.03 + hash(i * 2.2) * 0.035);
          ctx.beginPath();
          ctx.arc(hx, hy, hr, 0, Math.PI * 2);
          ctx.arc(hx + hr * 0.65, hy - hr * 0.25, hr * 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
        // Bouncing playful dog silhouette
        const dx = w * ((t * 0.22) % 1.2 - 0.1);
        const dy = h * (0.62 - Math.abs(Math.sin(t * 4.5)) * 0.14);
        const sc = u / 260;
        ctx.save(); ctx.translate(dx, dy); ctx.scale(sc, sc);
        ctx.fillStyle = "#5c3b1f";
        ctx.fillRect(-16, -6, 30, 14); // body
        ctx.beginPath(); ctx.arc(16, -8, 9, 0, Math.PI * 2); ctx.fill(); // head
        ctx.fillRect(18, -8, 10, 7); // snout
        ctx.fillStyle = "#3a2210";
        ctx.beginPath(); ctx.ellipse(12, -5, 4, 8, 0.3, 0, Math.PI * 2); ctx.fill(); // ear
        const leg = Math.sin(t * 14) * 6;
        ctx.fillStyle = "#5c3b1f";
        ctx.fillRect(-14 + leg, 6, 5, 11); ctx.fillRect(8 - leg, 6, 5, 11);
        ctx.strokeStyle = "#5c3b1f"; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(-16, -4); ctx.quadraticCurveTo(-26, -14 + leg * 0.5, -22, -20); ctx.stroke();
        ctx.restore();
        return true;
      }

      case "ad_aquarium": {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#006994");
        g.addColorStop(0.7, "#003d5c");
        g.addColorStop(1, "#001f33");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        // Sand floor
        ctx.fillStyle = "#c9a86a";
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(0, h * 0.87);
        for (let x = 0; x <= w; x += w / 10) ctx.lineTo(x, h * (0.86 + Math.sin(x * 0.02) * 0.02));
        ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
        // Seaweed
        ctx.strokeStyle = "#2b9e4b";
        ctx.lineWidth = Math.max(2, u * 0.012);
        for (let i = 0; i < 8; i++) {
          const sx = w * (0.06 + i * 0.13);
          const sh = h * (0.18 + hash(i * 4.4) * 0.18);
          ctx.beginPath(); ctx.moveTo(sx, h * 0.9);
          ctx.quadraticCurveTo(sx + Math.sin(t * 1.8 + i) * 14, h * 0.9 - sh * 0.5, sx + Math.sin(t * 1.8 + i + 1) * 18, h * 0.9 - sh);
          ctx.stroke();
        }
        // Rising bubbles
        ctx.strokeStyle = "rgba(210,245,255,0.65)"; ctx.lineWidth = 1;
        for (let i = 0; i < 18; i++) {
          const bx = hash(i * 5.2) * w + Math.sin(t * 2 + i) * 8;
          const by = h * (0.95 - ((t * (0.14 + hash(i) * 0.1) + hash(i * 8.1)) % 1.0));
          ctx.beginPath(); ctx.arc(bx, by, Math.max(1.5, u * 0.008 * (1 + hash(i))), 0, Math.PI * 2); ctx.stroke();
        }
        // Tropical reef fish
        const cols = ["#ff9f1c","#ff4d6d","#ffd166","#4cc9f0","#9ef01a","#c77dff"];
        for (let i = 0; i < 8; i++) {
          const dir = i % 2 === 0 ? 1 : -1;
          const spd = 0.08 + hash(i * 3.7) * 0.07;
          const fx = w * (((t * spd + hash(i * 7.3)) % 1.3 - 0.15) * dir + (dir === -1 ? 1 : 0));
          const fy = h * (0.18 + hash(i * 9.9) * 0.58 + Math.sin(t * 2 + i) * 0.02);
          const fs = u * (0.045 + hash(i * 2.1) * 0.025);
          ctx.save(); ctx.translate(fx, fy); ctx.scale(dir, 1);
          ctx.fillStyle = cols[i % cols.length];
          ctx.beginPath(); ctx.ellipse(0, 0, fs, fs * 0.55, 0, 0, Math.PI * 2); ctx.fill();
          const wag = Math.sin(t * 9 + i) * fs * 0.18;
          ctx.beginPath(); ctx.moveTo(-fs * 0.8, 0); ctx.lineTo(-fs * 1.45, -fs * 0.5 + wag); ctx.lineTo(-fs * 1.45, fs * 0.5 + wag); ctx.closePath(); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.fillRect(-fs * 0.2, -fs * 0.5, fs * 0.22, fs);
          ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(fs * 0.52, -fs * 0.12, fs * 0.12, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        return true;
      }

      // ==================== UNIX / X11 / SGI / NeXT / BeOS ====================
      case "x11_boids": {
        clear(ctx, w, h, "#05070e");
        const pts = Boids.update(t);
        const sz = Math.max(4, u * 0.022);
        for (let i = 0; i < pts.length; i++) {
          const b = pts[i];
          const a = Math.atan2(b.vy, b.vx);
          ctx.fillStyle = `hsl(${(i * 9 + t * 22) % 360},85%,68%)`;
          ctx.save();
          ctx.translate(b.x * w, b.y * h);
          ctx.rotate(a);
          ctx.beginPath();
          ctx.moveTo(sz, 0);
          ctx.lineTo(-sz * 0.7, -sz * 0.45);
          ctx.lineTo(-sz * 0.35, 0);
          ctx.lineTo(-sz * 0.7, sz * 0.45);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        return true;
      }

      case "x11_substrate": {
        clear(ctx, w, h, "#f6f3ea");
        const step = (t * 14) % (SUBSTRATE.length + 28);
        const maxDraw = Math.min(SUBSTRATE.length, Math.floor(step));
        const inkW = Math.max(1, u / 340);
        const washW1 = Math.max(4, u * 0.018);
        const washW2 = Math.max(7, u * 0.032);
        for (let i = 0; i < maxDraw; i++) {
          const s = SUBSTRATE[i];
          const frac = i === maxDraw - 1 ? Math.min(1, (step - i) + 0.1) : 1;
          const x1 = s.x1 * w, y1 = s.y1 * h;
          const x2 = x1 + (s.x2 - s.x1) * frac * w;
          const y2 = y1 + (s.y2 - s.y1) * frac * h;
          // Multi-layered watercolor sand bloom offset on one side of crack
          ctx.strokeStyle = s.washCol2;
          ctx.lineWidth = washW2;
          ctx.beginPath(); ctx.moveTo(x1 + s.nx * washW1 * 0.85, y1 + s.ny * washW1 * 0.85); ctx.lineTo(x2 + s.nx * washW1 * 0.85, y2 + s.ny * washW1 * 0.85); ctx.stroke();
          ctx.strokeStyle = s.washCol;
          ctx.lineWidth = washW1;
          ctx.beginPath(); ctx.moveTo(x1 + s.nx * washW1 * 0.4, y1 + s.ny * washW1 * 0.4); ctx.lineTo(x2 + s.nx * washW1 * 0.4, y2 + s.ny * washW1 * 0.4); ctx.stroke();
          // Ink crack terminating cleanly at T-junctions
          ctx.strokeStyle = "#1e1c18";
          ctx.lineWidth = inkW;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
        return true;
      }

      case "x11_truchet": {
        clear(ctx, w, h, "#0e1522");
        const sz = Math.max(18, Math.round(u / 9));
        const cols = Math.ceil(w / sz) + 1, rows = Math.ceil(h / sz) + 1;
        ctx.lineWidth = Math.max(2, sz * 0.18);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const seed = hash(c * 13.7 + r * 31.3);
            const flip = (Math.floor(t * 0.35 + seed * 4) + (seed > 0.5 ? 1 : 0)) & 1;
            const x = c * sz, y = r * sz;
            ctx.strokeStyle = `hsl(${(180 + (c + r) * 8 + t * 25) % 360},75%,65%)`;
            ctx.beginPath();
            if (flip === 0) {
              ctx.arc(x, y, sz * 0.5, 0, Math.PI * 0.5);
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(x + sz, y + sz, sz * 0.5, Math.PI, Math.PI * 1.5);
            } else {
              ctx.arc(x + sz, y, sz * 0.5, Math.PI * 0.5, Math.PI);
              ctx.stroke();
              ctx.beginPath();
              ctx.arc(x, y + sz, sz * 0.5, Math.PI * 1.5, Math.PI * 2);
            }
            ctx.stroke();
          }
        }
        return true;
      }

      case "x11_penrose": {
        clear(ctx, w, h, "#0a0d16");
        const cx = w * 0.5, cy = h * 0.5;
        const rings = 7;
        const rot = t * 0.14;
        ctx.lineWidth = Math.max(1, u / 280);
        for (let r = 1; r <= rings; r++) {
          const rad = (r / rings) * u * 0.65;
          const n = 10;
          for (let i = 0; i < n; i++) {
            const a0 = rot + (i / n) * Math.PI * 2 + (r % 2) * (Math.PI / n);
            const a1 = a0 + (Math.PI / n);
            const a2 = a0 + (Math.PI * 2 / n);
            const px0 = cx + Math.cos(a0) * (rad - u * 0.085);
            const py0 = cy + Math.sin(a0) * (rad - u * 0.085);
            const px1 = cx + Math.cos(a1) * rad;
            const py1 = cy + Math.sin(a1) * rad;
            const px2 = cx + Math.cos(a2) * (rad - u * 0.085);
            const py2 = cy + Math.sin(a2) * (rad - u * 0.085);
            const px3 = cx + Math.cos(a1) * (rad - u * 0.16);
            const py3 = cy + Math.sin(a1) * (rad - u * 0.16);
            const hue = (r * 36 + i * 18 + t * 30) % 360;
            ctx.fillStyle = `hsla(${hue},72%,${36 + (r % 2) * 14}%,0.78)`;
            ctx.strokeStyle = `hsla(${hue},90%,75%,0.65)`;
            ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(px1, py1); ctx.lineTo(px2, py2); ctx.lineTo(px3, py3); ctx.closePath();
            ctx.fill(); ctx.stroke();
          }
        }
        return true;
      }

      case "x11_pyro": {
        clear(ctx, w, h, "#000000");
        for (let b = 0; b < 5; b++) {
          const life = (t * 0.72 + b * 0.2) % 1;
          const bx = w * (0.18 + hash(Math.floor(t * 0.72 + b * 0.2) * 13 + b * 7) * 0.64);
          const by = h * (0.18 + hash(Math.floor(t * 0.72 + b * 0.2) * 19 + b * 3) * 0.45);
          const hue = (hash(b * 41 + Math.floor(t * 0.72 + b * 0.2)) * 360) | 0;
          const rays = 28;
          for (let r = 0; r < rays; r++) {
            const ang = (r / rays) * Math.PI * 2 + hash(b * 9 + r) * 0.18;
            const v = (0.55 + hash(r * 5 + b) * 0.55) * u * 0.36;
            const x = bx + Math.cos(ang) * v * life;
            const y = by + Math.sin(ang) * v * life + life * life * u * 0.28;
            ctx.fillStyle = `hsla(${hue},100%,${Math.max(25, 78 - life * 50)}%,${1 - life})`;
            ctx.fillRect(x, y, Math.max(2, u * 0.008), Math.max(2, u * 0.008));
          }
        }
        return true;
      }

      case "x11_rorschach": {
        clear(ctx, w, h, "#000000");
        const pts = 220;
        const hue = (t * 32) % 360;
        const drift = t * 0.45;
        let x = 0, y = 0;
        ctx.fillStyle = `hsl(${hue},85%,62%)`;
        const dot = Math.max(2, u / 100);
        for (let i = 0; i < pts; i++) {
          x += (Math.sin(i * 1.7 + drift) * 0.018 + Math.cos(i * 0.9 - drift * 0.6) * 0.014);
          y += (Math.cos(i * 1.3 + drift * 0.8) * 0.018 + Math.sin(i * 2.1 + drift * 0.4) * 0.012);
          const px = w * 0.5 + x * u * 1.9;
          const py = h * 0.5 + y * u * 1.5;
          ctx.fillStyle = `hsl(${(hue + i * 0.8) % 360},85%,62%)`;
          ctx.fillRect(px, py, dot, dot);
          ctx.fillRect(w - px, py, dot, dot);
          ctx.fillRect(px, h - py, dot, dot);
          ctx.fillRect(w - px, h - py, dot, dot);
        }
        return true;
      }

      case "x11_coral": {
        clear(ctx, w, h, "#02050c");
        const drawBranch = (x, y, ang, len, depth) => {
          if (depth <= 0 || len < 3) return;
          const sway = Math.sin(t * 0.8 + depth * 0.9 + x * 0.01) * 0.12;
          const nx = x + Math.cos(ang + sway) * len;
          const ny = y + Math.sin(ang + sway) * len;
          ctx.strokeStyle = `hsl(${(18 + depth * 18) % 360},88%,${42 + depth * 6}%)`;
          ctx.lineWidth = Math.max(1, depth * u * 0.0042);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(nx, ny); ctx.stroke();
          drawBranch(nx, ny, ang - 0.42, len * 0.72, depth - 1);
          drawBranch(nx, ny, ang + 0.36, len * 0.74, depth - 1);
        };
        drawBranch(w * 0.25, h * 0.95, -Math.PI * 0.5, u * 0.2, 6);
        drawBranch(w * 0.5, h * 0.95, -Math.PI * 0.52, u * 0.24, 6);
        drawBranch(w * 0.76, h * 0.95, -Math.PI * 0.48, u * 0.19, 6);
        return true;
      }

      case "x11_glmatrix": {
        clear(ctx, w, h, "#000000");
        const cols = Math.max(18, Math.floor(w / Math.max(9, u * 0.045)));
        const cw = w / cols;
        const fs = Math.max(8, Math.round(cw * 0.92));
        if (isHD) { ctx.font = `bold ${fs}px monospace`; ctx.textAlign = "center"; }
        const glyphs = "0123456789ABCDEFZ<>+*=";
        for (let c = 0; c < cols; c++) {
          const spd = 6 + hash(c * 4.3) * 14;
          const head = ((t * spd + hash(c * 11.7) * 40) % 36) - 8;
          const trail = 12 + ((c * 7) % 10);
          for (let k = 0; k < trail; k++) {
            const r = Math.floor(head) - k;
            const y = r * cw * 1.15;
            if (y < -cw || y > h + cw) continue;
            const ch = glyphs[Math.abs((r * 7 + c * 13 + Math.floor(t * 4)) % glyphs.length)];
            const col = k === 0
              ? "#e8ffe8"
              : `rgb(0,${Math.max(24, Math.round((240 - k * 15) * (1 - k / (trail + 1))))},${Math.max(6, Math.round((55 - k * 4) * (1 - k / (trail + 1))))})`;
            drawRomOrFont(ctx, ch, c * cw + cw * 0.5, y, fs, col, "center", isHD);
          }
        }
        return true;
      }

      case "x11_voronoi": {
        const ow = VOR_W, oh = VOR_H;
        const { c, ctx: oc, img, buf32 } = getOff(ow, oh);
        for (let i = 0; i < VOR_N; i++) {
          const sx = (0.5 + 0.42 * Math.sin(t * (0.4 + hash(i) * 0.6) + i * 1.7)) * ow;
          vorSY[i] = (0.5 + 0.42 * Math.cos(t * (0.35 + hash(i + 5) * 0.55) + i * 2.3)) * oh;
          const base = i * ow;
          for (let x = 0; x < ow; x++) {
            const dx = x - sx;
            vorDX2[base + x] = dx * dx;
          }
        }
        for (let y = 0; y < oh; y++) {
          for (let i = 0; i < VOR_N; i++) {
            const dy = y - vorSY[i];
            vorDY2[i] = dy * dy;
          }
          const row = y * ow;
          for (let x = 0; x < ow; x++) {
            let d1 = 1e9, d2 = 1e9, idx = 0;
            for (let i = 0; i < VOR_N; i++) {
              const dd = vorDX2[i * ow + x] + vorDY2[i];
              if (dd < d1) { d2 = d1; d1 = dd; idx = i; }
              else if (dd < d2) d2 = dd;
            }
            const i1 = d1 | 0, i2 = d2 | 0;
            const sd1 = i1 < 16384 ? SQRT16K[i1] : Math.sqrt(d1);
            const sd2 = i2 < 16384 ? SQRT16K[i2] : Math.sqrt(d2);
            if (sd2 - sd1 < 1.2) buf32[row + x] = VORONOI_EDGE32;
            else {
              const shade = Math.max(0, Math.min(31, ((1 - sd1 / 36) * 31) | 0));
              buf32[row + x] = VORONOI_LUT32[idx * 32 + shade];
            }
          }
        }
        oc.putImageData(img, 0, 0);
        ctx.drawImage(c, 0, 0, w, h);
        return true;
      }

      case "sgi_gears": {
        clear(ctx, w, h, "#07080c");
        const r = u * 0.215;
        const cx = w * 0.42, cy = h * 0.56;
        // 3D tilted OpenGL glxgears assembly with shaded extruded teeth
        ctx.save();
        ctx.translate(w * 0.5, h * 0.5);
        ctx.scale(1, 0.92);
        ctx.translate(-w * 0.5, -h * 0.5);
        drawGear(ctx, cx, cy - r * 1.48, r * 0.56, r * 0.44, r * 0.16, 10, -t * 1.5 + 0.22, "#2f62e6", "#9ec2ff", "#122668");
        drawGear(ctx, cx + r * 1.48, cy, r * 0.56, r * 0.44, r * 0.16, 10, -t * 1.5 + 0.31, "#26c43a", "#96ffa4", "#0e5218");
        drawGear(ctx, cx, cy, r, r * 0.84, r * 0.24, 20, t * 0.75, "#d82626", "#ff9494", "#630d0d");
        ctx.restore();
        return true;
      }

      case "sgi_atlantis": {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#056396"); g.addColorStop(0.55, "#022d52"); g.addColorStop(1, "#000e1f");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        // Dynamic volumetric sunbeams + caustic shimmer
        for (let i = 0; i < 6; i++) {
          const rx = w * (0.14 + i * 0.16 + Math.sin(t * 0.45 + i * 1.1) * 0.035);
          ctx.fillStyle = `rgba(140,228,255,${0.045 + 0.025 * Math.sin(t * 1.3 + i)})`;
          ctx.beginPath(); ctx.moveTo(rx - 18, 0); ctx.lineTo(rx + 22, 0); ctx.lineTo(rx + 105, h); ctx.lineTo(rx - 60, h); ctx.closePath(); ctx.fill();
        }
        // Rising bubble curtains
        ctx.fillStyle = "rgba(200,245,255,0.45)";
        for (let b = 0; b < 22; b++) {
          const bx = hash(b * 6.3) * w + Math.sin(t * 2.4 + b) * 6;
          const by = h * (1 - ((t * (0.09 + hash(b) * 0.07) + hash(b * 3.1)) % 1));
          ctx.beginPath(); ctx.arc(bx, by, Math.max(1.2, u * 0.005 * (0.6 + hash(b))), 0, Math.PI * 2); ctx.fill();
        }
        // Counter-shaded whales, dolphins & shark (SGI IRIS GL Atlantis tribute)
        for (let i = 0; i < 6; i++) {
          const ph = t * (0.48 + i * 0.055) + i * 1.18;
          const x = w * (0.5 + 0.44 * Math.sin(ph));
          const y = h * (0.18 + i * 0.125 + 0.055 * Math.cos(ph * 2));
          const dir = Math.cos(ph) >= 0 ? 1 : -1;
          const pitch = -Math.sin(ph * 2) * 0.14 * dir;
          const isWhale = i === 0;
          const isShark = i === 2;
          const sc = u * (isWhale ? 0.115 : isShark ? 0.075 : 0.056);
          ctx.save(); ctx.translate(x, y); ctx.rotate(pitch); ctx.scale(dir, 1);
          const bg2 = ctx.createLinearGradient(0, -sc * 0.72, 0, sc * 0.72);
          if (isWhale) { bg2.addColorStop(0, "#1d324a"); bg2.addColorStop(0.55, "#456c92"); bg2.addColorStop(1, "#bcd8ee"); }
          else if (isShark) { bg2.addColorStop(0, "#354657"); bg2.addColorStop(0.58, "#64778a"); bg2.addColorStop(1, "#b8c7d6"); }
          else { bg2.addColorStop(0, "#245f8a"); bg2.addColorStop(0.55, "#5ca8d6"); bg2.addColorStop(1, "#cbe8fa"); }
          ctx.fillStyle = bg2;
          const fluke = Math.sin(t * (isWhale ? 4.2 : 7.5) + i) * sc * 0.2;
          ctx.beginPath();
          if (isWhale) {
            // Humpback whale: rounded rostrum, arched back, deep throat pleats, broad tail flukes
            ctx.moveTo(sc * 1.32, sc * 0.04);
            ctx.quadraticCurveTo(sc * 1.36, -sc * 0.22, sc * 0.85, -sc * 0.34);
            ctx.quadraticCurveTo(sc * 0.15, -sc * 0.44, -sc * 0.72, -sc * 0.10);
            ctx.lineTo(-sc * 1.36, -sc * 0.38 + fluke);
            ctx.lineTo(-sc * 1.08, fluke * 0.35);
            ctx.lineTo(-sc * 1.36, sc * 0.38 + fluke);
            ctx.lineTo(-sc * 0.72, sc * 0.11);
            ctx.quadraticCurveTo(sc * 0.35, sc * 0.48, sc * 1.15, sc * 0.22);
            ctx.quadraticCurveTo(sc * 1.32, sc * 0.14, sc * 1.32, sc * 0.04);
          } else if (isShark) {
            // Reef shark: pointed snout, streamlined fuselage, asymmetric vertical crescent caudal fin
            ctx.moveTo(sc * 1.44, 0);
            ctx.quadraticCurveTo(sc * 0.55, -sc * 0.36, -sc * 0.68, -sc * 0.09);
            ctx.lineTo(-sc * 1.46, -sc * 0.52 + fluke * 0.5);
            ctx.lineTo(-sc * 1.06, -sc * 0.02);
            ctx.lineTo(-sc * 1.32, sc * 0.34 + fluke * 0.5);
            ctx.lineTo(-sc * 0.68, sc * 0.10);
            ctx.quadraticCurveTo(sc * 0.52, sc * 0.32, sc * 1.44, 0);
          } else {
            // Bottlenose dolphin: distinct beak rostrum, melon forehead, sleek flukes
            ctx.moveTo(sc * 1.46, sc * 0.05);
            ctx.lineTo(sc * 1.18, -sc * 0.05);
            ctx.quadraticCurveTo(sc * 0.72, -sc * 0.44, -sc * 0.64, -sc * 0.10);
            ctx.lineTo(-sc * 1.36, -sc * 0.40 + fluke);
            ctx.lineTo(-sc * 1.06, fluke * 0.35);
            ctx.lineTo(-sc * 1.36, sc * 0.40 + fluke);
            ctx.lineTo(-sc * 0.64, sc * 0.11);
            ctx.quadraticCurveTo(sc * 0.52, sc * 0.38, sc * 1.46, sc * 0.05);
          }
          ctx.closePath(); ctx.fill();
          // Dorsal & pectoral fins + subtle eye/gill details
          ctx.fillStyle = isWhale ? "#1a2d42" : isShark ? "#2d3c4b" : "#1f537a";
          ctx.beginPath();
          if (isWhale) {
            ctx.moveTo(-sc * 0.18, -sc * 0.25);
            ctx.quadraticCurveTo(-sc * 0.34, -sc * 0.46, -sc * 0.46, -sc * 0.18);
          } else {
            ctx.moveTo(sc * 0.16, -sc * 0.26);
            ctx.quadraticCurveTo(-sc * 0.12, -sc * (isShark ? 0.92 : 0.70), -sc * 0.34, -sc * 0.20);
          }
          ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(sc * 0.42, sc * 0.16);
          ctx.quadraticCurveTo(sc * (isWhale ? -0.05 : 0.10), sc * (isWhale ? 1.02 : 0.58), -sc * (isWhale ? 0.24 : 0.12), sc * 0.18);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = "rgba(10,20,32,0.75)";
          ctx.beginPath(); ctx.arc(sc * 0.95, -sc * 0.04, Math.max(1.1, sc * 0.035), 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        return true;
      }

      case "sgi_hypercube": {
        clear(ctx, w, h, "#04060d");
        const a1 = t * 0.55, a2 = t * 0.37, a3 = t * 0.29;
        const c1 = Math.cos(a1), s1 = Math.sin(a1);
        const c2 = Math.cos(a2), s2 = Math.sin(a2);
        const c3 = Math.cos(a3), s3 = Math.sin(a3);
        const pts = TESS_V.map(([x, y, z, v]) => {
          // XW rotation
          const x1 = x * c1 - v * s1, v1 = x * s1 + v * c1;
          // ZW rotation
          const z1 = z * c2 - v1 * s2, v2 = z * s2 + v1 * c2;
          // XY rotation
          const x2 = x1 * c3 - y * s3, y2 = x1 * s3 + y * c3;
          // 4D -> 3D perspective
          const w4 = 1 / (2.9 - v2);
          const p = proj3(x2 * w4, y2 * w4, z1 * w4, w, h, u * 1.15, 2.1);
          return p;
        });
        ctx.lineWidth = Math.max(1.2, u / 220);
        for (let i = 0; i < TESS_E.length; i++) {
          const [a, b] = TESS_E[i];
          const pa = pts[a], pb = pts[b];
          if (!pa || !pb) continue;
          ctx.strokeStyle = i < 16 ? "#55ffff" : (i < 24 ? "#ff55ff" : "#ffff55");
          ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
        }
        return true;
      }

      case "next_swirl": {
        clear(ctx, w, h, "#08080a");
        const cx = w * 0.5, cy = h * 0.5;
        ctx.lineWidth = Math.max(1.4, u * 0.012);
        for (let i = 0; i < 14; i++) {
          const a = t * 0.9 + (i / 14) * Math.PI * 2;
          ctx.strokeStyle = `hsla(${(i * 25 + t * 50) % 360},90%,60%,0.75)`;
          ctx.beginPath();
          for (let s = 0; s <= 24; s++) {
            const p = s / 24;
            const rad = p * u * 0.48;
            const ang = a + p * 3.2 + Math.sin(t + p * 4) * 0.4;
            const px = cx + Math.cos(ang) * rad, py = cy + Math.sin(ang) * rad;
            if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        return true;
      }

      case "beos_teapot": {
        clear(ctx, w, h, "#1e3a5f");
        const drawCube = (ox, oy, oz, rx, ry, sc, col) => {
          const pv = CUBE_V.map(([vx, vy, vz]) => {
            const r = rotXY(vx * sc, vy * sc, vz * sc, rx, ry);
            return proj3(r.x + ox, r.y + oy, r.z + oz, w, h, u * 0.85, 5.2);
          });
          CUBE_F.forEach((f, fi) => {
            const p0 = pv[f[0]], p1 = pv[f[1]], p2 = pv[f[2]], p3 = pv[f[3]];
            if (!p0 || !p1 || !p2 || !p3) return;
            const cross = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
            if (cross < 0) return;
            ctx.fillStyle = col[fi % col.length];
            ctx.strokeStyle = "#111"; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y); ctx.closePath();
            ctx.fill(); ctx.stroke();
          });
        };
        drawCube(-1.1, Math.sin(t * 1.4) * 0.4, 0.3, t * 0.9, t * 0.65, 0.72, ["#3366cc","#ffdd33","#cc3333"]);
        drawCube(1.05, Math.cos(t * 1.2) * 0.45, -0.2, -t * 0.75, t * 1.0, 0.68, ["#ffdd33","#3366cc","#eeeeee"]);
        return true;
      }

      // ==================== COMMODORE 64 / AMIGA / ATARI ST ====================
      case "c64_10print": {
        // Authentic C64 light blue border + dark blue interior
        clear(ctx, w, h, C64[14]);
        const pad = Math.max(8, Math.round(u * 0.06));
        ctx.fillStyle = C64[6];
        ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2);
        const cell = Math.max(8, Math.round(u / 18));
        const cols = Math.floor((w - pad * 2) / cell);
        const rows = Math.floor((h - pad * 2) / cell);
        const scroll = Math.floor(t * 3);
        ctx.strokeStyle = C64[14];
        ctx.lineWidth = Math.max(1.5, cell * 0.22);
        ctx.beginPath();
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const bit = hash(c * 17.3 + (r + scroll) * 41.7) > 0.5;
            const x = pad + c * cell, y = pad + r * cell;
            if (bit) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y + cell); }
            else { ctx.moveTo(x + cell, y); ctx.lineTo(x, y + cell); }
          }
        }
        ctx.stroke();
        return true;
      }

      case "c64_basic": {
        clear(ctx, w, h, C64[14]);
        const pad = Math.max(8, Math.round(u * 0.08));
        ctx.fillStyle = C64[6];
        ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2);
        const fs = Math.max(8, Math.round((w - pad * 2) / 40));
        if (isHD) ctx.font = `bold ${fs}px monospace`;
        const cx = w * 0.5, x0 = pad + fs;
        drawRomOrFont(ctx, "**** COMMODORE 64 BASIC V2 ****", cx, pad + fs * 1.9, fs, C64[14], "center", isHD);
        drawRomOrFont(ctx, "64K RAM SYSTEM  38911 BASIC BYTES FREE", cx, pad + fs * 3.5, fs, C64[14], "center", isHD);
        drawRomOrFont(ctx, "READY.", x0, pad + fs * 5.4, fs, C64[14], "left", isHD);
        const cmd = "LOAD \"*\",8,1";
        const typed = cmd.slice(0, Math.min(cmd.length, Math.floor((t * 3.5) % (cmd.length + 14))));
        drawRomOrFont(ctx, typed, x0, pad + fs * 7.0, fs, C64[14], "left", isHD);
        if (Math.floor(t * 2.5) % 2 === 0) {
          const charAdv = !isHD && window.StarfieldVintageHW ? Math.max(1, Math.round(fs / 8)) * 8 : ctx.measureText(typed).width;
          ctx.fillStyle = C64[14];
          ctx.fillRect(Math.round(x0 + typed.length * (isHD ? charAdv / Math.max(1, typed.length) : charAdv)), Math.round(pad + fs * 6.5), Math.max(6, Math.round(fs)), Math.max(6, Math.round(fs)));
        }
        return true;
      }

      case "c64_rasters": {
        clear(ctx, w, h, C64[0]);
        const bars = 12;
        const bh = Math.max(6, Math.round(h / 18));
        for (let i = 0; i < bars; i++) {
          const y = snap(h * (0.5 + 0.38 * Math.sin(t * 1.9 + i * 0.48)) - bh * 0.5);
          const col = C64[1 + ((i + 1) % 15)];
          ctx.fillStyle = "#000"; ctx.fillRect(0, y - 1, w, bh + 2);
          ctx.fillStyle = col; ctx.fillRect(0, y, w, bh);
          ctx.fillStyle = "rgba(255,255,255,0.55)"; ctx.fillRect(0, y + ((bh * 0.25) | 0), w, Math.max(1, (bh * 0.22) | 0));
        }
        return true;
      }

      case "c64_dycp": {
        clear(ctx, w, h, C64[6]);
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = C64[2 + i];
          ctx.fillRect(0, i * 4, w, 4);
          ctx.fillRect(0, h - (i + 1) * 4, w, 4);
        }
        const msg = "   GREETINGS FROM THE COMMODORE 64 DEMOSCENE  ***  STARFIELD   ";
        const fs = Math.max(12, Math.round(u * 0.12));
        if (isHD) ctx.font = `bold ${fs}px monospace`;
        const cw = !isHD && window.StarfieldVintageHW ? Math.max(1, Math.round(fs / 8)) * 8 : fs * 0.72;
        const vis = Math.ceil(w / cw) + 2;
        const scroll = t * 5.2;
        const startIdx = Math.floor(scroll);
        const frac = scroll - startIdx;
        for (let i = 0; i < vis; i++) {
          const ch = msg[(startIdx + i) % msg.length];
          if (ch === " ") continue;
          const x = snap((i - frac) * cw);
          const y = snap(h * 0.5 + Math.sin(t * 3.8 + i * 0.45) * h * 0.24);
          drawRomOrFont(ctx, ch, x, y + Math.max(1, fs * 0.08), fs, C64[(i + 7) % 16], "center", isHD);
          drawRomOrFont(ctx, ch, x, y, fs, C64[1], "center", isHD);
        }
        return true;
      }

      case "c64_sprites": {
        clear(ctx, w, h, C64[0]);
        for (let i = 0; i < 24; i++) {
          const x = snap(w * (0.5 + 0.44 * Math.sin(t * (0.9 + (i % 5) * 0.1) + i * 0.42)));
          const y = snap(h * (0.12 + 0.76 * (i / 24) + Math.cos(t * 2.2 + i * 0.5) * 0.06));
          const r = Math.max(4, Math.round(u * 0.036));
          ctx.fillStyle = C64[1 + (i % 15)];
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.fillRect(Math.round(x - r * 0.4), Math.round(y - r * 0.4), Math.max(2, Math.round(r * 0.35)), Math.max(2, Math.round(r * 0.35)));
        }
        return true;
      }

      case "amiga_guru": {
        clear(ctx, w, h, "#000000");
        const flash = Math.floor(t * 1.8) % 2 === 0;
        const pad = Math.max(8, Math.round(u * 0.05));
        const bw = Math.max(3, Math.round(u * 0.022));
        if (flash) {
          ctx.strokeStyle = "#ff1818";
          ctx.lineWidth = bw;
          ctx.strokeRect(pad, Math.round(h * 0.18), w - pad * 2, Math.round(h * 0.36));
        }
        const fs = Math.max(8, Math.round(w / 46));
        if (isHD) ctx.font = `bold ${fs}px monospace`;
        drawRomOrFont(ctx, "Software Failure.   Press left mouse button to continue.", w * 0.5, h * 0.31, fs, "#ff1818", "center", isHD);
        drawRomOrFont(ctx, "Guru Meditation #80000004.0000AAC0", w * 0.5, h * 0.42, fs, "#ff1818", "center", isHD);
        return true;
      }

      case "amiga_vectorballs": {
        clear(ctx, w, h, "#060914");
        // Subtle Amiga horizon copper beam
        ctx.fillStyle = "rgba(35,85,180,0.16)";
        ctx.fillRect(0, h * 0.72, w, h * 0.28);
        const balls = [];
        const morph = 0.5 + 0.5 * Math.sin(t * 0.65);
        for (let x = -1; x <= 1; x++) {
          for (let y = -1; y <= 1; y++) {
            for (let z = -1; z <= 1; z++) {
              // Skip core center and center of each face for open sculpted lattice / sphere morph
              if (x === 0 && y === 0 && z === 0) continue;
              const l = Math.hypot(x, y, z) || 1;
              const sx = (x / l) * 1.48, sy = (y / l) * 1.48, sz = (z / l) * 1.48;
              const bx = x * (1 - morph) + sx * morph;
              const by = y * (1 - morph) + sy * morph;
              const bz = z * (1 - morph) + sz * morph;
              const r = rotXY(bx, by, bz, t * 0.85, t * 1.15);
              const p = proj3(r.x, r.y, r.z, w, h, u * 0.85, 4.4);
              if (p) balls.push(p);
            }
          }
        }
        balls.sort((a, b) => b.z - a.z);
        const spr = getBallSprite();
        for (let i = 0; i < balls.length; i++) {
          const p = balls[i];
          const r = Math.max(3, p.s * 0.24);
          ctx.drawImage(spr, p.x - r, p.y - r, r * 2, r * 2);
        }
        return true;
      }

      case "amiga_glenz": {
        clear(ctx, w, h, "#050010");
        const pv = OCT_V.map(([vx, vy, vz]) => {
          const r = rotXY(vx, vy, vz, t * 0.8, t * 1.15);
          return proj3(r.x, r.y, r.z, w, h, u * 0.9, 3.6);
        });
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        OCT_F.forEach((f, i) => {
          const a = pv[f[0]], b = pv[f[1]], c = pv[f[2]];
          if (!a || !b || !c) return;
          ctx.fillStyle = i % 2 === 0 ? "rgba(255,40,140,0.48)" : "rgba(40,180,255,0.48)";
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.closePath();
          ctx.fill();
        });
        ctx.restore();
        return true;
      }

      case "amiga_twister": {
        clear(ctx, w, h, "#04040a");
        const cols = ["#ff3366", "#33ddff", "#ffdd33", "#66ff66"];
        const sliceH = Math.max(2, Math.round(h / 95));
        const cx = w * 0.5, rad = u * 0.24;
        for (let y = 0; y < h; y += sliceH) {
          const a = t * 2.2 + (y / h) * 3.8 + Math.sin(t * 1.1 + y * 0.01) * 1.1;
          for (let s = 0; s < 4; s++) {
            const x1 = cx + Math.sin(a + s * Math.PI * 0.5) * rad;
            const x2 = cx + Math.sin(a + (s + 1) * Math.PI * 0.5) * rad;
            if (x2 > x1) {
              ctx.fillStyle = cols[s];
              ctx.fillRect(x1, y, x2 - x1, sliceH + 1);
            }
          }
        }
        return true;
      }

      case "amiga_bobs": {
        clear(ctx, w, h, "#02030a");
        const n = 36;
        for (let i = 0; i < n; i++) {
          const a = t * 1.6 + i * 0.22;
          const x = w * 0.5 + Math.sin(a * 1.15) * w * 0.36;
          const y = h * 0.5 + Math.sin(a * 1.85 + 0.5) * h * 0.36;
          const r = Math.max(4, u * 0.055);
          ctx.fillStyle = `hsla(${(i * 12 + t * 50) % 360},90%,60%,0.85)`;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.45)";
          ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.32, 0, Math.PI * 2); ctx.fill();
        }
        return true;
      }

      case "st_tunnel": {
        clear(ctx, w, h, "#000022");
        const cx = w * 0.5, cy = h * 0.5;
        ctx.lineWidth = Math.max(1.5, u / 180);
        for (let i = 0; i < 16; i++) {
          const p = ((i / 16) + t * 0.45) % 1;
          const s = p * p * u * 0.95;
          ctx.strokeStyle = `hsl(${(i * 22 + t * 40) % 360},95%,65%)`;
          ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.3 + p * 1.2);
          ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s, 0); ctx.lineTo(0, s); ctx.lineTo(-s, 0); ctx.closePath(); ctx.stroke();
          ctx.restore();
        }
        return true;
      }

      case "st_palette": {
        const ow = ST_W, oh = ST_H;
        const { c, ctx: oc, img, buf32 } = getOff(ow, oh);
        const p1 = (t * 488) | 0;
        const t2 = t * 2;
        const len = ow * oh;
        for (let i = 0; i < len; i++) {
          const v = (((SIN1024[(ST_RAD[i] - p1) & 1023] + ST_ANG[i] + t2) * 3) | 0) & 15;
          buf32[i] = ST_PAL32[v];
        }
        oc.putImageData(img, 0, 0);
        ctx.drawImage(c, 0, 0, w, h);
        return true;
      }

      case "st_cubes": {
        clear(ctx, w, h, "#000018");
        ctx.lineWidth = Math.max(1.2, u / 220);
        for (let k = 0; k < 4; k++) {
          const ox = Math.cos(t * 0.8 + k * 1.57) * 1.3;
          const oy = Math.sin(t * 0.95 + k * 1.57) * 0.7;
          ctx.strokeStyle = ["#00ff88","#ff44aa","#44ddff","#ffdd44"][k];
          const pv = CUBE_V.map(([vx, vy, vz]) => {
            const r = rotXY(vx * 0.52, vy * 0.52, vz * 0.52, t + k, t * 0.8 + k);
            return proj3(r.x + ox, r.y + oy, r.z, w, h, u * 0.9, 4.4);
          });
          ctx.beginPath();
          CUBE_E.forEach(([a, b]) => {
            if (pv[a] && pv[b]) { ctx.moveTo(pv[a].x, pv[a].y); ctx.lineTo(pv[b].x, pv[b].y); }
          });
          ctx.stroke();
        }
        return true;
      }

      case "st_wave": {
        clear(ctx, w, h, "#000814");
        const bands = 10;
        for (let b = 0; b < bands; b++) {
          ctx.strokeStyle = `hsl(${(190 + b * 14 + t * 30) % 360},90%,60%)`;
          ctx.lineWidth = Math.max(1.5, u / 180);
          ctx.beginPath();
          for (let x = 0; x <= w; x += Math.max(4, w / 64)) {
            const y = h * 0.5 + Math.sin(x * 0.025 + t * 2.5 + b * 0.45) * h * 0.25 + (b - bands * 0.5) * u * 0.04;
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        return true;
      }

      // ==================== ZX / BBC / ACORN / X68000 / PC-98 / MSX / APPLE II ====================
      case "zx_tapeloader": {
        // Authentic ZX Spectrum border stripes (cyan/yellow pilot + blue/red data)
        const dataPhase = (t * 0.35) % 1 > 0.35;
        const stripeH = Math.max(3, Math.round(h / (dataPhase ? 48 : 26)));
        for (let y = 0; y < h; y += stripeH) {
          const idx = dataPhase
            ? (Math.floor(hash(y * 1.7 + Math.floor(t * 24)) * 2) ? 1 : 2)
            : (Math.floor((y / stripeH + Math.floor(t * 14)) % 2) ? 5 : 6);
          ctx.fillStyle = ZX[idx];
          ctx.fillRect(0, y, w, stripeH);
        }
        // Inner 256x192 screen filling progressively
        const padX = Math.round(w * 0.14), padY = Math.round(h * 0.12);
        const iw = w - padX * 2, ih = h - padY * 2;
        ctx.fillStyle = ZX[7]; ctx.fillRect(padX, padY, iw, ih);
        const prog = dataPhase ? ((t * 0.45) % 1) : 0;
        const rows = Math.floor(prog * 24);
        ctx.fillStyle = ZX[0];
        for (let r = 0; r < rows; r++) {
          ctx.fillRect(padX, padY + (r / 24) * ih, iw * (0.6 + hash(r * 7) * 0.4), ih / 48);
        }
        if (dataPhase) {
          const fs = Math.max(8, Math.round(ih * 0.08));
          if (isHD) ctx.font = `bold ${fs}px monospace`;
          drawRomOrFont(ctx, "Bytes: STARFIELD", w * 0.5, padY + ih * 0.5, fs, ZX[2], "center", isHD);
        }
        return true;
      }

      case "zx_attrclash": {
        const cols = 32, rows = 24;
        const cw = w / cols, ch = h / rows;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const v = Math.floor((Math.sin(c * 0.3 + t * 2) + Math.cos(r * 0.35 - t * 1.7)) * 3 + 4) & 7;
            ctx.fillStyle = ZX[v];
            ctx.fillRect(c * cw, r * ch, cw + 1, ch + 1);
            ctx.fillStyle = ZX[(v + 3) & 7];
            ctx.fillRect(c * cw + cw * 0.25, r * ch + ch * 0.25, cw * 0.5, ch * 0.5);
          }
        }
        return true;
      }

      case "zx_elite": {
        clear(ctx, w, h, "#000000");
        const hudY = Math.round(h * 0.72);
        // Starfield in upper viewport
        ctx.fillStyle = "#ffffff";
        for (let i = 0; i < 28; i++) {
          const sx = Math.round(hash(i * 3.3) * w);
          const sy = Math.round(hash(i * 9.7) * (hudY - 6));
          ctx.fillRect(sx, sy, 1, 1);
        }
        // Rotating Cobra Mk III wireframe above cockpit dashboard
        const viewCY = hudY * 0.5;
        const pv = ELITE_V.map(([vx, vy, vz]) => {
          const r = rotXY(vx, vy, vz, Math.sin(t * 0.5) * 0.5 + 0.2, t * 0.9);
          const pz = r.z + 4.8;
          if (pz <= 0.1) return null;
          const s = (u * 0.65) / pz;
          return { x: snap(w * 0.5 + r.x * s), y: snap(viewCY + r.y * s) };
        });
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = isHD ? Math.max(1.2, u / 240) : 1;
        ctx.beginPath();
        ELITE_E.forEach(([a, b]) => {
          if (pv[a] && pv[b]) { ctx.moveTo(pv[a].x, pv[a].y); ctx.lineTo(pv[b].x, pv[b].y); }
        });
        ctx.stroke();

        // Authentic 1984 ZX Spectrum Elite ULA split-screen cockpit instrument panel!
        ctx.strokeStyle = ZX[6]; // yellow border frame
        ctx.lineWidth = Math.max(1, Math.round(u / 192));
        ctx.strokeRect(2, 2, w - 4, hudY - 2);
        ctx.strokeRect(2, hudY, w - 4, h - hudY - 2);
        // Left & right ULA 8x8 attribute-colored shield/energy/speed bars
        const barLabels = [["FS", ZX[4]], ["AS", ZX[4]], ["FU", ZX[6]], ["CT", ZX[2]]];
        const barRLabels = [["SP", ZX[5]], ["RL", ZX[3]], ["DC", ZX[4]], ["EN", ZX[6]]];
        const rowH = (h - hudY - 8) / 4;
        for (let b = 0; b < 4; b++) {
          const by = Math.round(hudY + 5 + b * rowH);
          const valL = 0.55 + 0.35 * Math.sin(t * 0.9 + b);
          const valR = 0.5 + 0.4 * Math.cos(t * 1.1 + b * 1.4);
          ctx.fillStyle = barLabels[b][1];
          ctx.fillRect(Math.round(w * 0.08), by, Math.round(w * 0.16 * valL), Math.max(2, Math.round(rowH * 0.55)));
          ctx.fillStyle = barRLabels[b][1];
          ctx.fillRect(Math.round(w * 0.76), by, Math.round(w * 0.16 * valR), Math.max(2, Math.round(rowH * 0.55)));
        }
        // Center 3D elliptical scanner disc + target blip stalk
        const scX = w * 0.5, scY = hudY + (h - hudY) * 0.55;
        const scRX = w * 0.19, scRY = (h - hudY) * 0.34;
        ctx.strokeStyle = ZX[4];
        ctx.beginPath(); ctx.ellipse(scX, scY, scRX, scRY, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(scX - scRX, scY); ctx.lineTo(scX + scRX, scY); ctx.moveTo(scX, scY - scRY); ctx.lineTo(scX, scY + scRY); ctx.stroke();
        const bx = snap(scX + Math.cos(t * 0.9) * scRX * 0.48);
        const by = snap(scY + Math.sin(t * 0.9) * scRY * 0.35);
        ctx.strokeStyle = ZX[6];
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx, by - scRY * 0.55); ctx.stroke();
        ctx.fillStyle = ZX[6];
        ctx.fillRect(bx - 2, Math.round(by - scRY * 0.55) - 2, 4, 3);
        return true;
      }

      case "bbc_teletext": {
        clear(ctx, w, h, "#000000");
        const cols = 40, rows = 25;
        const cw = w / cols, ch = h / rows;
        ctx.fillStyle = BBC[4]; ctx.fillRect(0, 0, w, Math.round(ch * 2));
        const fs = Math.max(8, Math.round(ch * 1.1));
        if (isHD) ctx.font = `bold ${fs}px monospace`;
        drawRomOrFont(ctx, "P100 CEEFAX 100  BBC MICRO MODE 7", cw, ch, fs, BBC[3], "left", isHD);
        for (let r = 3; r < rows - 2; r++) {
          for (let c = 1; c < cols - 1; c++) {
            const wave = Math.sin(c * 0.25 + t * 2.2) + Math.cos(r * 0.35 - t * 1.8);
            if (wave > 0.2) {
              ctx.fillStyle = BBC[1 + ((Math.floor(wave * 3 + t * 2) % 6 + 6) % 6)];
              ctx.fillRect(Math.round(c * cw), Math.round(r * ch), Math.ceil(cw - 1), Math.ceil(ch - 1));
            }
          }
        }
        return true;
      }

      case "acorn_solid": {
        clear(ctx, w, h, "#0a1020");
        // RISC perspective ground grid
        ctx.strokeStyle = "rgba(60,180,255,0.28)"; ctx.lineWidth = 1;
        for (let i = -4; i <= 4; i++) {
          ctx.beginPath(); ctx.moveTo(w * 0.5 + i * w * 0.06, h * 0.55); ctx.lineTo(w * 0.5 + i * w * 0.24, h); ctx.stroke();
        }
        const pv = OCT_V.map(([vx, vy, vz]) => {
          const r = rotXY(vx, vy, vz, t * 0.75, t * 1.1);
          return proj3(r.x, r.y - 0.15, r.z, w, h, u * 0.9, 3.8);
        });
        OCT_F.forEach((f, fi) => {
          const a = pv[f[0]], b = pv[f[1]], c = pv[f[2]];
          if (!a || !b || !c) return;
          const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
          if (cross < 0) return;
          const shade = 45 + (fi % 4) * 14;
          ctx.fillStyle = `hsl(${(200 + fi * 15) % 360},75%,${shade}%)`;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.closePath(); ctx.fill();
        });
        return true;
      }

      case "acorn_mandel": {
        const ow = 96, oh = 64;
        const { c, ctx: oc, img, buf32 } = getOff(ow, oh);
        const p1 = (t * 293) | 0, p2 = (t * 244) | 0, p3 = (t * 391) | 0;
        const hx = ow * 0.5, hy = oh * 0.5;
        for (let y = 0; y < oh; y++) {
          const sy = SIN1024[((y * 26 - p2) | 0) & 1023];
          const dy2 = (y - hy) * (y - hy);
          const row = y * ow;
          for (let x = 0; x < ow; x++) {
            const sx = SIN1024[((x * 23 + p1) | 0) & 1023];
            const dist = Math.sqrt((x - hx) * (x - hx) + dy2);
            const sr = SIN1024[(((dist * 41) | 0) - p3) & 1023];
            const band = (((sx + sy + sr + 3) * 2.6) | 0) & 7;
            buf32[row + x] = ACORN_PAL32[band];
          }
        }
        oc.putImageData(img, 0, 0);
        ctx.drawImage(c, 0, 0, w, h);
        return true;
      }

      case "x68k_cybergrid": {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#110022"); g.addColorStop(0.55, "#420545"); g.addColorStop(1, "#090018");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        // Retro sliced sun
        const sr = u * 0.22, sx = w * 0.5, sy = h * 0.44;
        const sg = ctx.createLinearGradient(sx, sy - sr, sx, sy + sr);
        sg.addColorStop(0, "#ffee55"); sg.addColorStop(1, "#ff2277");
        ctx.save(); ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.clip();
        ctx.fillStyle = sg; ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
        ctx.fillStyle = "#2b0332";
        for (let i = 0; i < 6; i++) ctx.fillRect(sx - sr, sy + i * sr * 0.16, sr * 2, sr * 0.045);
        ctx.restore();
        // Perspective scrolling neon floor
        const hz = h * 0.56;
        ctx.strokeStyle = "#ff44dd"; ctx.lineWidth = Math.max(1, u / 260);
        for (let i = -8; i <= 8; i++) {
          ctx.beginPath(); ctx.moveTo(w * 0.5 + i * w * 0.04, hz); ctx.lineTo(w * 0.5 + i * w * 0.22, h); ctx.stroke();
        }
        ctx.strokeStyle = "#44ffff";
        for (let r = 0; r < 10; r++) {
          const p = ((r / 10) + t * 0.65) % 1;
          const y = hz + p * p * (h - hz);
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }
        return true;
      }

      case "x68k_starlanes": {
        clear(ctx, w, h, "#040610");
        for (let layer = 0; layer < 3; layer++) {
          const spd = 0.22 + layer * 0.28;
          ctx.fillStyle = ["#446688", "#88ccff", "#ffffff"][layer];
          const sz = Math.max(1, u * (0.005 + layer * 0.003));
          for (let i = 0; i < 24; i++) {
            const x = hash(layer * 50 + i * 3.7) * w;
            const y = ((hash(layer * 31 + i * 7.1) + t * spd) % 1) * h;
            ctx.fillRect(x, y, sz, sz * (1 + layer * 1.8));
          }
        }
        // Subtle parallax horizontal lane dividers
        ctx.strokeStyle = "rgba(80,255,200,0.18)";
        for (let i = 0; i < 6; i++) {
          const y = ((i / 6 + t * 0.16) % 1) * h;
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        }
        return true;
      }

      case "pc98_sunset": {
        // NEC PC-98 16-color ordered 4x4 Bayer-dithered sunset over bay + crisp pixelated draw
        const ow = 192, oh = 120;
        const { c, ctx: oc, img, buf32 } = getOff(ow, oh);
        const palLen = PC98_PAL32.length;
        const sunCX = ow * 0.5, sunCY = oh * 0.58, sunR2 = (oh * 0.23) * (oh * 0.23);
        const tw = (t * 326) | 0;
        for (let y = 0; y < oh; y++) {
          const fy = y / oh;
          const by4 = (y & 3) * 4;
          const isSky = y < oh * 0.62;
          const row = y * ow;
          const dy = y - sunCY;
          for (let x = 0; x < ow; x++) {
            const thr = BAYER16[by4 + (x & 3)];
            const dx = x - sunCX;
            if (isSky && dx * dx + dy * dy < sunR2) {
              const sVal = 0.72 + (1 - (y / (oh * 0.62))) * 0.28 + thr;
              buf32[row + x] = PC98_PAL32[sVal > 0.85 ? 5 : 4];
              continue;
            }
            let grad = isSky
              ? (fy / 0.62) * 0.82
              : 0.74 - (fy - 0.62) * 1.45 + SIN1024[((x * 38 + y * 48 + tw) | 0) & 1023] * 0.09 + (Math.abs(dx) < ow * 0.18 * (fy - 0.4) ? 0.22 : 0);
            grad = grad + thr;
            if (grad < 0) grad = 0; else if (grad > 0.999) grad = 0.999;
            buf32[row + x] = PC98_PAL32[(grad * palLen) | 0];
          }
        }
        oc.putImageData(img, 0, 0);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(c, 0, 0, w, h);
        ctx.restore();
        return true;
      }

      case "pc98_kanji": {
        clear(ctx, w, h, "#050a05");
        const cols = 20;
        const cw = w / cols;
        const fs = Math.max(8, Math.round(cw * 0.72));
        if (isHD) ctx.font = `bold ${fs}px monospace`;
        const tokens = ["PC98","NEC","640","400","RAM","DOS","VRAM","GDC","FM","OPN"];
        for (let i = 0; i < cols; i++) {
          const yHead = ((t * (3 + hash(i) * 5) + hash(i * 4.9) * 20) % 24) - 4;
          for (let k = 0; k < 6; k++) {
            const y = (Math.floor(yHead) - k) * cw * 0.9;
            if (y < 0 || y > h) continue;
            const col = k === 0 ? "#ffe066" : `rgb(${Math.round(255 * (1 - k / 6.5))},${Math.round(176 * (1 - k / 6.5))},24)`;
            drawRomOrFont(ctx, tokens[(i + k + Math.floor(t * 2)) % tokens.length], i * cw + cw * 0.5, y, fs, col, "center", isHD);
          }
        }
        return true;
      }

      case "msx_sprites": {
        clear(ctx, w, h, "#060b24");
        for (let r = 0; r < 6; r++) {
          for (let i = 0; i < 16; i++) {
            const x = ((i / 16) + t * 0.08 * (r % 2 ? -1 : 1) + 2) % 1 * w;
            const y = h * (0.18 + r * 0.13) + Math.sin(t * 3 + i * 0.55 + r) * h * 0.05;
            ctx.fillStyle = ["#ff4444","#ffaa22","#ffff44","#44ff66","#44ddff","#cc66ff"][r];
            ctx.fillRect(x - 4, y - 4, Math.max(6, u * 0.032), Math.max(6, u * 0.032));
          }
        }
        return true;
      }

      case "msx_city": {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#050618"); g.addColorStop(0.75, "#1a1f4d"); g.addColorStop(1, "#090a1c");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        const scroll = t * 48;
        const bw = Math.max(18, Math.round(w / 14));
        for (let i = -1; i < 16; i++) {
          const idx = Math.floor(scroll / bw) + i;
          const x = i * bw - (scroll % bw);
          const bh = h * (0.18 + hash(idx * 5.7) * 0.36);
          ctx.fillStyle = "#080b1f"; ctx.fillRect(x, h - bh, bw - 2, bh);
          ctx.fillStyle = "#ffdd55";
          for (let wy = h - bh + 6; wy < h - 6; wy += 9) {
            if (hash(idx * 17 + wy) > 0.35) ctx.fillRect(x + 4, wy, 4, 4);
            if (hash(idx * 23 + wy) > 0.45) ctx.fillRect(x + bw - 10, wy, 4, 4);
          }
        }
        return true;
      }

      case "a2_hgr": {
        clear(ctx, w, h, "#000000");
        const cx = w * 0.5, cy = h * 0.5, R = u * 0.4;
        const k = 3 + Math.sin(t * 0.28) * 1.4;
        ctx.lineWidth = Math.max(1.2, u / 220);
        for (let pass = 0; pass < 3; pass++) {
          ctx.strokeStyle = ["#ff6600","#44ff44","#66aaff"][pass];
          ctx.beginPath();
          for (let i = 0; i <= 180; i++) {
            const a = (i / 180) * Math.PI * 2 + pass * 0.2 + t * 0.35;
            const r = R * (0.45 + 0.5 * Math.cos(k * a + pass));
            const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        return true;
      }

      case "a2_lores": {
        // Authentic Apple II 40x48 chunky 16-color Lo-Res quilt
        const cols = 40, rows = 24;
        const cw = w / cols, ch = h / rows;
        const phase = Math.floor(t * 4);
        for (let r = 0; r < rows / 2; r++) {
          for (let c = 0; c < cols / 2; c++) {
            const ci = (Math.floor(Math.hypot(c - 10, r - 6) + c * 0.3) + phase) & 15;
            ctx.fillStyle = A2[ci];
            ctx.fillRect(c * cw, r * ch, cw + 1, ch + 1);
            ctx.fillRect((cols - 1 - c) * cw, r * ch, cw + 1, ch + 1);
            ctx.fillRect(c * cw, (rows - 1 - r) * ch, cw + 1, ch + 1);
            ctx.fillRect((cols - 1 - c) * cw, (rows - 1 - r) * ch, cw + 1, ch + 1);
          }
        }
        return true;
      }
    }
    return false;
  }

  window.StarfieldThirdParty = { LIST, draw };
})();

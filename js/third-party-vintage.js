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
    // After Dark / Sierra / 3rd-Party (11)
    { id: "ad_toasters", label: "Flying Toasters" },
    { id: "sierra_castaway", label: "Johnny Castaway" },
    { id: "ad_daredevil", label: "Daredevil Dan" },
    { id: "ad_hardrain", label: "Hard Rain" },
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
    { id: "next_swirl", label: "BackSpace Cube" },
    { id: "beos_teapot", label: "Utah Teapot 3D" },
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
  for (let i = 0; i < 1024; i++) SIN1024[i] = Math.sin((i / 1024) * Math.PI * 2);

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

  // Authentic 16x16 Amiga OCS 4-bitplane pixel-art Bob spheres (zero CSS radial gradients!)
  let amigaBobSprites = null;
  function getAmigaBobSprites() {
    if (amigaBobSprites) return amigaBobSprites;
    const hw = window.StarfieldVintageHW;
    if (!hw || !hw.compileSprite) return null;
    const MASK = [
      ".....KKKKKK.....",
      "...KKDDDDDDKK...",
      "..KDDMMMMMMDDK..",
      ".KDMLLLLLLLLMDK.",
      ".KDMLWWLLLLMMDK.",
      "KDMLLWWLLLLMMMDK",
      "KDMLLLLLLLMMMMDK",
      "KDMMMMLLLMMMMDDK",
      "KDMMMMMMMMMMMDDK",
      "KDDMMMMMMMMMDDDK",
      "KDDDMMMMMMMDDDDK",
      ".KDDDDMMMMDDDDK.",
      ".KDDDDDDDDDDDDK.",
      "..KDDDDDDDDDDK..",
      "...KKDDDDDDKK...",
      ".....KKKKKK....."
    ];
    const sets = [
      { K: "#000011", D: "#113377", M: "#3377cc", L: "#77bbff", W: "#ffffff" }, // Classic Amiga Chrome Blue
      { K: "#110000", D: "#771122", M: "#cc3344", L: "#ff7788", W: "#ffffff" }, // Ruby Bob
      { K: "#111100", D: "#775500", M: "#cc9911", L: "#ffdd55", W: "#ffffff" }, // Gold Bob
      { K: "#001100", D: "#116633", M: "#22bb55", L: "#77ffaa", W: "#ffffff" }, // Emerald Bob
    ];
    amigaBobSprites = sets.map((pal) => hw.compileSprite(MASK, pal));
    return amigaBobSprites;
  }

  // Authentic 24x21 Commodore 64 VIC-II hardware sprites (exact 24x21 single-color/multicolor pixel grid!)
  let c64Sprites = null;
  function getC64Sprites() {
    if (c64Sprites) return c64Sprites;
    const hw = window.StarfieldVintageHW;
    if (!hw || !hw.compileSprite) return null;
    // Sprite 0: Iconic 24x21 Commodore 64 Hot-Air Balloon ("C=") VIC-II test sprite
    const BALLOON = [
      ".......XXXXXXXXXX.......",
      ".....XXXXXXXXXXXXXX.....",
      "....XXXXXXXXXXXXXXXX....",
      "...XXXX...XXXXXXX.XXX...",
      "..XXXX..XXXXXXXXX..XXX..",
      "..XXX..XXXXXX.....XXXX..",
      ".XXXX..XXXXXXXXXXXXXXX..",
      ".XXXX..XXXXXX.....XXXX..",
      ".XXXX..XXXXXXXXXXXXXXX..",
      "..XXX..XXXXXX.....XXXX..",
      "..XXXX..XXXXXXXXX..XXX..",
      "...XXXX...XXXXXXX.XXX...",
      "....XXXXXXXXXXXXXXXX....",
      ".....XXXXXXXXXXXXXX.....",
      ".......XXXXXXXXXX.......",
      ".........XX..XX.........",
      ".........XX..XX.........",
      "..........XXXX..........",
      ".........XXXXXX.........",
      ".........XXXXXX.........",
      "..........XXXX.........."
    ];
    // Sprite 1: 24x21 C64 Shoot-em-up Starfighter sprite
    const FIGHTER = [
      "...........XX...........",
      "...........XX...........",
      "..........XXXX..........",
      "..........XWWX..........",
      ".........XXWWXX.........",
      ".........XWWWWX.........",
      "........XXXXXXXX........",
      "......XXXXWWWWXXXX......",
      "....XXXXXXWWWWXXXXXX....",
      "..XXXXXXXXXXXX.XXXXXXX..",
      ".XXXXXXXXXXXXXXXXXXXXXX.",
      "XXXX.XXXXXXXXXXXXXX.XXXX",
      "XX...XXXX.XXXX.XXXX...XX",
      ".....XXX..XXXX..XXX.....",
      ".........XXXXXX.........",
      "........XX.XX.XX........",
      "........X..XX..X........",
      "...........OO...........",
      "..........OOOO..........",
      "...........OO...........",
      "........................"
    ];
    c64Sprites = [];
    for (let c = 1; c < 16; c++) {
      if (c === 6) continue;
      c64Sprites.push(hw.compileSprite(c % 2 === 0 ? BALLOON : FIGHTER, {
        X: C64[c],
        W: C64[1],
        O: C64[7]
      }));
    }
    return c64Sprites;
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
        if (Math.abs(t - lastT) < 1e-6) return pts;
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

  // =========================================================================
  // AUTHENTIC HAND-PIXELED AFTER DARK BITMAP SPRITES & SGI GL_FLAT 3D MESHES
  // =========================================================================
  let adSprites = null;
  function buildIndexedSprite(w, h, drawFn, pal) {
    const grid = new Uint8Array(w * h);
    drawFn(grid, w, h);
    // Automatic 1px black (#1) pixel outline around any filled pixel > 1
    const out = new Uint8Array(grid);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (grid[y * w + x] !== 0) continue;
        if ((x > 0 && grid[y * w + x - 1] > 1) ||
            (x + 1 < w && grid[y * w + x + 1] > 1) ||
            (y > 0 && grid[(y - 1) * w + x] > 1) ||
            (y + 1 < h && grid[(y + 1) * w + x] > 1)) {
          out[y * w + x] = 1;
        }
      }
    }
    const chars = " .123456789ABCDEF";
    const rows = [];
    const map = {};
    for (let i = 1; i < pal.length; i++) map[chars[i + 1]] = pal[i];
    for (let y = 0; y < h; y++) {
      let s = "";
      for (let x = 0; x < w; x++) {
        const v = out[y * w + x];
        s += v === 0 ? "." : chars[v + 1];
      }
      rows.push(s);
    }
    return window.StarfieldVintageHW.compileSprite(rows, map);
  }

  function stampLine(g, w, h, x0, y0, x1, y1, col, thick) {
    let ix0 = Math.round(x0), iy0 = Math.round(y0), ix1 = Math.round(x1), iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0), sx = ix0 < ix1 ? 1 : -1;
    const dy = -Math.abs(iy1 - iy0), sy = iy0 < iy1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      for (let ty = 0; ty < thick; ty++) {
        for (let tx = 0; tx < thick; tx++) {
          const px = ix0 + tx, py = iy0 + ty;
          if (px >= 0 && px < w && py >= 0 && py < h) g[py * w + px] = col;
        }
      }
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; ix0 += sx; }
      if (e2 <= dx) { err += dx; iy0 += sy; }
    }
  }

  function getADSprites() {
    if (adSprites) return adSprites;
    const hw = window.StarfieldVintageHW;
    if (!hw || !hw.compileSprite) return null;

    // 1. 4-Cel 60x50 After Dark Flying Toasters (1px black outline, 2x2 Bayer chrome dithering, glowing coils, large feathered pixel wings)
    // Palette: 1=black, 2=dark Bakelite #222, 3=steel #555, 4=mid chrome #888, 5=silver #ccc, 6=white #fff, 7=coil red #bb2200, 8=coil orange #ff7700
    const TOASTER_PAL = [null, "#000000", "#222222", "#555555", "#888888", "#cccccc", "#ffffff", "#bb2200", "#ff7700"];
    const wingPoses = [
      // Cel 0: Wings swept high above dome (4 bold separated primary feathers!)
      {
        back:  [[-6,-13], [-11,-17], [-15,-15], [-16,-11]],
        front: [[6,-15],  [12,-19],  [17,-16],  [20,-11]]
      },
      // Cel 1: Wings mid-upstroke
      {
        back:  [[-9,-8],  [-14,-11], [-17,-8],  [-16,-4]],
        front: [[9,-9],   [15,-12],  [19,-8],   [20,-3]]
      },
      // Cel 2: Wings spread wide horizontal glide
      {
        back:  [[-11,-3], [-16,-3],  [-17,1],   [-14,4]],
        front: [[11,-2],  [17,-2],   [21,2],    [18,6]]
      },
      // Cel 3: Wings swept deep down power-stroke
      {
        back:  [[-8,6],   [-13,10],  [-14,14],  [-10,16]],
        front: [[9,7],    [15,11],   [17,15],   [13,18]]
      },
    ];
    const drawWingPixels = (g, w, h, ox, oy, tips, dir) => {
      // Feathered wing shoulder covert patch
      for (let dy = -1; dy <= 4; dy++) {
        for (let dx = 0; dx <= 3; dx++) {
          const px = ox + dir * dx, py = oy + dy;
          if (px >= 1 && px < w - 1 && py >= 1 && py < h - 1) g[py * w + px] = dx < 2 ? 6 : 5;
        }
      }
      for (let f = 0; f < tips.length; f++) {
        const tx = ox + tips[f][0], ty = oy + tips[f][1];
        stampLine(g, w, h, ox, oy + f, tx, ty, f <= 1 ? 6 : 5, 2);
        stampLine(g, w, h, ox + dir * 2, oy + f + 1, tx - dir, ty + 1, f === tips.length - 1 ? 5 : 6, 2);
        // Individual 1px dark grey feather shaft separator
        if (f > 0) {
          stampLine(g, w, h, ox + dir * 3, oy + f, Math.round(ox + (tx - ox) * 0.72), Math.round(oy + f + (ty - (oy + f)) * 0.72), 4, 1);
        }
      }
    };
    const toasters = wingPoses.map((pose) => buildIndexedSprite(60, 50, (g, w, h) => {
      // Back wing (emerging behind top-left of chrome shell)
      drawWingPixels(g, w, h, 24, 21, pose.back, -1);

      // Isometric 3/4 Sunbeam Radiant Chrome Body (x: 17..41, y: 20..36)
      for (let y = 20; y <= 36; y++) {
        const dy = y - 20;
        const archL = dy < 4 ? (4 - dy) >> 1 : 0;
        const archR = dy < 4 ? (4 - dy) >> 1 : 0;
        const xL = 17 + archL, xR = 41 - archR;
        for (let x = xL; x <= xR; x++) {
          const dither = (x + y) & 1;
          if (x === 26) {
            g[y * w + x] = 1; // 1px black seam separating front end-cap from side dome
          } else if (x < 26) {
            // Front-left isometric end-cap face
            const u = x - xL;
            g[y * w + x] = u < 2 ? (dither ? 6 : 5) : u < 6 ? (dither ? 5 : 4) : 3;
          } else {
            // Curved chrome side dome with diagonal white specular reflection band!
            const band = (x - 27) + ((y - 20) >> 1);
            if (band >= 5 && band <= 8) g[y * w + x] = 6;
            else if (band === 4 || band === 9) g[y * w + x] = dither ? 6 : 5;
            else if (band < 4) g[y * w + x] = dither ? 5 : 4;
            else if (band <= 13) g[y * w + x] = dither ? 4 : 3;
            else g[y * w + x] = dither ? 5 : 4;
          }
        }
      }
      // Two top bread slots with warm orange/red glowing heating coils
      for (let x = 23; x <= 36; x++) {
        g[21 * w + x] = 1;
        g[22 * w + x] = (x & 1) ? 8 : 7;
        g[24 * w + x + 2] = 1;
        g[25 * w + x + 2] = (x & 1) ? 7 : 8;
      }
      // Front vertical carriage slot & iconic red-brown Bakelite toast lever knob sticking out front-left
      for (let y = 25; y <= 33; y++) g[y * w + 21] = 1;
      for (let x = 13; x <= 21; x++) { g[29 * w + x] = 8; g[30 * w + x] = 1; }
      g[28 * w + 14] = 7; g[28 * w + 15] = 7;
      // Black Bakelite crumb-tray base + rubber feet
      for (let x = 16; x <= 42; x++) {
        g[37 * w + x] = 2;
        g[38 * w + x] = 1;
      }
      g[39 * w + 18] = 1; g[39 * w + 19] = 1;
      g[39 * w + 39] = 1; g[39 * w + 40] = 1;

      // Front angel wing mounted on right chrome flank (1px black outline separates it cleanly from chrome body!)
      drawWingPixels(g, w, h, 34, 27, pose.front, 1);
    }, TOASTER_PAL));

    // 2. 4-Shade 22x18 Pixel-Art Toast Slices (Light Golden, Classic Medium, Dark, Burnt!)
    const toastSets = [
      [null, "#000000", "#8e5822", "#b47834", "#f0c874", "#ffe49e"],
      [null, "#000000", "#683b12", "#8e5522", "#d9a95b", "#f2cf88"],
      [null, "#000000", "#4d270a", "#733f15", "#b8823c", "#d9a85c"],
      [null, "#000000", "#1a0c04", "#2e1608", "#482a14", "#623d20"],
    ];
    const toasts = toastSets.map((pal) => buildIndexedSprite(22, 18, (g, w, h) => {
      // Isometric angled flat slice of bread with curved crown & 2px 3D bottom/right crust thickness
      for (let y = 4; y <= 13; y++) {
        const crown = y < 7 ? 1 : 0;
        const shift = (y - 4) >> 2;
        const xL = 4 - crown + shift, xR = 16 + crown + shift;
        for (let x = xL; x <= xR; x++) {
          const isCrust = y === 4 || y === 13 || x === xL || x === xR;
          g[y * w + x] = isCrust ? 3 : (((x + y) & 1) ? 5 : 4);
          // 3D lower crust rim
          if (y + 2 < h && x + 1 < w && g[(y + 2) * w + (x + 1)] === 0) {
            g[(y + 2) * w + (x + 1)] = 2;
          }
        }
      }
    }, pal));

    // 3. 4 Species x 2 Tail-Wag Cels Pixel-Art Aquarium Fish + Pixel Bubble Rings
    const makeFish = (kind, wag) => {
      if (kind === 0) {
        // Clownfish (26x16): bright orange, 2 white vertical bands bordered by black, 2 tail cels
        const pal = [null, "#000000", "#cc3d00", "#ff6a00", "#ffffff"];
        return buildIndexedSprite(26, 16, (g, w) => {
          for (let y = 3; y <= 12; y++) {
            const dy = Math.abs(y - 7.5);
            const hw2 = Math.round(8.5 - dy * 1.25);
            for (let x = 9 - hw2; x <= 11 + hw2; x++) {
              if (x < 3 || x > 22) continue;
              const stripe = (x === 10 || x === 11 || x === 16 || x === 17);
              const blk = (x === 9 || x === 12 || x === 15 || x === 18);
              g[y * w + x] = blk ? 1 : stripe ? 4 : (((x + y) & 1) && y > 8 ? 2 : 3);
            }
          }
          // Dorsal & caudal tail fin
          for (let x = 10; x <= 16; x++) g[2 * w + x] = 3;
          const tyOff = wag ? 1 : -1;
          for (let y = 4; y <= 11; y++) {
            const tw2 = Math.abs(y - 7.5) > 1.5 ? 4 : 2;
            for (let dx = 0; dx < tw2; dx++) g[(y + (dx > 1 ? tyOff : 0)) * w + (3 + dx)] = 3;
          }
          g[6 * w + 19] = 4; g[6 * w + 20] = 1; // crisp pixel eye
        }, pal);
      }
      if (kind === 1) {
        // Tall Emperor Angelfish (26x24): tapered crescent dorsal/ventral streamers, blue/gold/black stripes
        const pal = [null, "#000000", "#0d3b8e", "#2b88ff", "#ffd833", "#ffffff"];
        return buildIndexedSprite(26, 24, (g, w) => {
          // Tapered backward-swept dorsal & ventral crescent streamers
          for (let s = 0; s < 6; s++) {
            const span = 2 + (s >> 1) * 2;
            const x0 = 4 + s;
            for (let dx = 0; dx < span; dx++) {
              const c = (dx === 0 || s === 0) ? 4 : 3;
              g[(2 + s) * w + (x0 + dx)] = c;
              g[(21 - s) * w + (x0 + dx)] = c;
            }
          }
          for (let y = 7; y <= 16; y++) {
            const dy = Math.abs(y - 11.5);
            const rx = Math.round(7.4 - dy * 0.82);
            for (let x = 12 - rx; x <= 13 + rx; x++) {
              const band = (x + (y >> 1)) % 5;
              g[y * w + x] = band === 0 ? 4 : (((x + y) & 1) ? 3 : 2);
            }
          }
          const ty = wag ? 1 : 0;
          for (let y = 9; y <= 14; y++) {
            g[(y + ty) * w + 3] = 4; g[(y + ty) * w + 4] = 4; g[y * w + 5] = 3;
          }
          g[10 * w + 18] = 5; g[10 * w + 19] = 1;
        }, pal);
      }
      if (kind === 2) {
        // Yellow Tang (24x18)
        const pal = [null, "#000000", "#cc8800", "#ffd011", "#fff277", "#ffffff"];
        return buildIndexedSprite(24, 18, (g, w) => {
          for (let y = 3; y <= 14; y++) {
            const dy = Math.abs(y - 8.5);
            const rx = Math.round(8.2 - dy * 1.05);
            for (let x = 11 - rx; x <= 12 + rx; x++) {
              g[y * w + x] = y < 6 ? 4 : (((x + y) & 1) ? 3 : 2);
            }
          }
          const ty = wag ? -1 : 1;
          for (let y = 6; y <= 11; y++) { g[(y + ty) * w + 2] = 3; g[y * w + 3] = 3; }
          g[7 * w + 18] = 5; g[7 * w + 19] = 1;
        }, pal);
      }
      // Neon Tetra (18x10): electric cyan dorsal stripe + bright red tail belly
      const pal = [null, "#000000", "#114477", "#00eeff", "#ff1e38", "#ffffff"];
      return buildIndexedSprite(18, 10, (g, w) => {
        for (let y = 3; y <= 6; y++) {
          for (let x = 4; x <= 14; x++) {
            if ((y === 3 || y === 6) && (x < 6 || x > 13)) continue;
            g[y * w + x] = y <= 4 ? 3 : (x < 10 ? 4 : 2);
          }
        }
        const ty = wag ? 1 : 0;
        g[(3 + ty) * w + 2] = 2; g[4 * w + 3] = 2; g[5 * w + 3] = 2; g[(6 - ty) * w + 2] = 2;
        g[4 * w + 13] = 5; g[4 * w + 14] = 1;
      }, pal);
    };
    const fish = [
      [makeFish(0, 0), makeFish(0, 1)],
      [makeFish(1, 0), makeFish(1, 1)],
      [makeFish(2, 0), makeFish(2, 1)],
      [makeFish(3, 0), makeFish(3, 1)],
    ];

    const bubbleSm = hw.compileSprite([
      ".BBB.",
      "BW..B",
      "B...B",
      "B...B",
      ".BBB."
    ], { B: "#66ccff", W: "#ffffff" });
    const bubbleLg = hw.compileSprite([
      "..BBB..",
      ".BWW.B.",
      "BW....B",
      "B.....B",
      "B.....B",
      ".B...B.",
      "..BBB.."
    ], { B: "#66ccff", W: "#ffffff" });

    // 4. 2-Cel 28x20 Pixel-Art Mowing Man & Rotary Mower
    const MOWER_PAL = [null, "#000000", "#2b55aa", "#ffcc33", "#f2b888", "#dd2222", "#999999", "#ffffff"];
    const mower = [0, 1].map((step) => buildIndexedSprite(28, 20, (g, w) => {
      // Cap & head
      for (let x = 5; x <= 9; x++) g[2 * w + x] = 3;
      for (let x = 5; x <= 11; x++) g[3 * w + x] = 3;
      for (let y = 4; y <= 6; y++) for (let x = 6; x <= 9; x++) g[y * w + x] = 4;
      g[4 * w + 9] = 1;
      // Shirt & blue overalls torso
      for (let y = 7; y <= 12; y++) for (let x = 5; x <= 9; x++) g[y * w + x] = y < 9 ? 7 : 2;
      // Walking legs (2 discrete pixel cels)
      if (step === 0) {
        stampLine(g, w, 20, 6, 13, 4, 17, 2, 2);
        stampLine(g, w, 20, 8, 13, 10, 17, 2, 2);
      } else {
        stampLine(g, w, 20, 7, 13, 7, 17, 2, 2);
        stampLine(g, w, 20, 6, 13, 9, 16, 2, 2);
      }
      // Arms + steel mower handle
      stampLine(g, w, 20, 9, 8, 13, 10, 4, 1);
      stampLine(g, w, 20, 11, 9, 18, 14, 6, 1);
      // Red rotary mower deck + engine + grey wheels
      for (let y = 13; y <= 16; y++) for (let x = 16; x <= 25; x++) g[y * w + x] = 5;
      for (let y = 11; y <= 12; y++) for (let x = 19; x <= 22; x++) g[y * w + x] = 6;
      g[17 * w + 17] = 6; g[17 * w + 18] = 6;
      g[17 * w + 23] = 6; g[17 * w + 24] = 6;
    }, MOWER_PAL));

    // 5. 2-Cel 26x18 Pixel-Art After Dark "Bad Dog" Spotted Terrier
    const DOG_PAL = [null, "#000000", "#ffffff", "#7a4419", "#cc2222"];
    const dog = [0, 1].map((step) => buildIndexedSprite(26, 18, (g, w) => {
      // Terrier body (white with brown saddle patch)
      for (let y = 7; y <= 11; y++) {
        for (let x = 6; x <= 17; x++) g[y * w + x] = (x >= 10 && x <= 14 && y <= 9) ? 3 : 2;
      }
      // Red collar + head + snout + black nose + floppy brown ear
      g[6 * w + 16] = 4; g[7 * w + 17] = 4; g[8 * w + 18] = 4;
      for (let y = 3; y <= 7; y++) for (let x = 16; x <= 21; x++) g[y * w + x] = 2;
      for (let y = 5; y <= 7; y++) for (let x = 22; x <= 24; x++) g[y * w + x] = 2;
      g[5 * w + 24] = 1; // nose
      g[4 * w + 20] = 1; // eye
      for (let y = 3; y <= 6; y++) { g[y * w + 16] = 3; g[y * w + 17] = 3; } // floppy ear
      // Wagging tail & trotting legs
      stampLine(g, w, 18, 6, 7, step ? 3 : 4, step ? 3 : 4, 2, 2);
      if (step === 0) {
        stampLine(g, w, 18, 7, 12, 5, 16, 2, 2);
        stampLine(g, w, 18, 16, 12, 18, 16, 2, 2);
      } else {
        stampLine(g, w, 18, 9, 12, 10, 16, 2, 2);
        stampLine(g, w, 18, 14, 12, 13, 16, 2, 2);
      }
    }, DOG_PAL));

    // 6. 2-Cel 20x26 Sierra "Johnny Castaway" Stranded Castaway + Daredevil Dan Stunt Bike
    const CAST_PAL = [null, "#000000", "#d98c5f", "#5c3317", "#cc2222", "#e8dec8", "#3b6e8c"];
    const castaway = [0, 1].map((wave) => buildIndexedSprite(20, 26, (g, w) => {
      for (let x = 7; x <= 12; x++) g[2 * w + x] = 3;
      for (let y = 3; y <= 7; y++) for (let x = 7; x <= 12; x++) g[y * w + x] = 2;
      g[4 * w + 10] = 1;
      for (let y = 6; y <= 9; y++) for (let x = 7; x <= 12; x++) if (y >= 7 || x === 7 || x >= 11) g[y * w + x] = 3;
      for (let y = 10; y <= 15; y++) for (let x = 7; x <= 12; x++) g[y * w + x] = ((x + y) & 1) && y === 15 ? 2 : 5;
      for (let y = 16; y <= 19; y++) for (let x = 7; x <= 12; x++) g[y * w + x] = 4;
      for (let y = 20; y <= 24; y++) { g[y * w + 8] = 2; g[y * w + 11] = 2; }
      stampLine(g, w, 26, 7, 11, wave ? 3 : 4, wave ? 6 : 14, 2, 2);
      stampLine(g, w, 26, 12, 11, 16, wave ? 7 : 10, 2, 2);
    }, CAST_PAL));

    const BIKE_PAL = [null, "#000000", "#dd2222", "#ffffff", "#2255cc", "#888888", "#ffcc22", "#333333"];
    const daredevil = buildIndexedSprite(28, 20, (g, w) => {
      const wheel = (cx, cy) => {
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -3; dx <= 3; dx++) {
            const d2 = dx * dx + dy * dy;
            if (d2 <= 10) g[(cy + dy) * w + (cx + dx)] = d2 <= 2 ? 5 : 7;
          }
        }
      };
      wheel(7, 15);
      wheel(21, 15);
      stampLine(g, w, 20, 7, 15, 13, 10, 5, 1);
      stampLine(g, w, 20, 21, 15, 17, 9, 5, 1);
      for (let x = 10; x <= 18; x++) { g[11 * w + x] = 2; g[12 * w + x] = 3; }
      g[9 * w + 19] = 6; g[10 * w + 19] = 6;
      stampLine(g, w, 20, 12, 12, 14, 6, 3, 2);
      stampLine(g, w, 20, 14, 7, 18, 9, 3, 1);
      stampLine(g, w, 20, 12, 12, 11, 15, 4, 2);
      for (let y = 3; y <= 6; y++) for (let x = 13; x <= 16; x++) g[y * w + x] = y === 3 ? 2 : 3;
      g[4 * w + 16] = 4;
      stampLine(g, w, 20, 12, 6, 4, 4, 2, 2);
      stampLine(g, w, 20, 11, 7, 5, 7, 6, 1);
    }, BIKE_PAL);

    adSprites = { toasters, toasts, fish, bubbleSm, bubbleLg, mower, dog, castaway, daredevil };
    hw.adSprites = adSprites; // shared with classics-hd.js Fish Tank!
    return adSprites;
  }

  // Precomputed Golden-Ratio Robinson-Triangle Penrose P2/P3 Aperiodic Subdivision
  const PENROSE_TRIS = (() => {
    const PHI = (1 + Math.sqrt(5)) * 0.5;
    let tris = [];
    for (let i = 0; i < 10; i++) {
      const a1 = ((2 * i - 1) * Math.PI) / 10;
      const a2 = ((2 * i + 1) * Math.PI) / 10;
      const b = [Math.cos(a1), Math.sin(a1)];
      const c = [Math.cos(a2), Math.sin(a2)];
      tris.push(i % 2 === 0 ? [0, [0, 0], b, c] : [0, [0, 0], c, b]);
    }
    const lerpPt = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    for (let s = 0; s < 4; s++) {
      const next = [];
      for (let i = 0; i < tris.length; i++) {
        const [kind, A, B, C] = tris[i];
        if (kind === 0) {
          const P = lerpPt(A, B, 1 / PHI);
          next.push([0, C, P, B], [1, P, C, A]);
        } else {
          const Q = lerpPt(B, A, 1 / PHI);
          const R = lerpPt(B, C, 1 / PHI);
          next.push([1, R, C, A], [1, Q, R, B], [0, R, Q, A]);
        }
      }
      tris = next;
    }
    return tris;
  })();

  // Precomputed Diffusion-Limited Aggregation (DLA) Pixel Coral Reef Cluster
  const CORAL_DLA = (() => {
    const GW = 128, GH = 80;
    const grid = new Uint8Array(GW * GH);
    const pts = [];
    for (let x = 16; x < GW - 16; x += 3) {
      grid[(GH - 2) * GW + x] = 1;
      pts.push({ x: x / GW, y: (GH - 2) / GH, age: 0 });
    }
    let seed = 0x1997C02A;
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    let highest = GH - 6;
    for (let p = 0; p < 420; p++) {
      let wx = 12 + Math.floor(rnd() * (GW - 24));
      let wy = Math.max(4, highest - 8);
      for (let step = 0; step < 900; step++) {
        const r = rnd();
        if (r < 0.27) wx--;
        else if (r < 0.54) wx++;
        else if (r < 0.88) wy++;
        else wy--;
        if (wx < 4 || wx >= GW - 4 || wy < 3) break;
        if (wy >= GH - 2) wy = GH - 3;
        if (
          grid[(wy + 1) * GW + wx] || grid[(wy - 1) * GW + wx] ||
          grid[wy * GW + wx - 1] || grid[wy * GW + wx + 1] ||
          grid[(wy + 1) * GW + wx - 1] || grid[(wy + 1) * GW + wx + 1]
        ) {
          grid[wy * GW + wx] = 1;
          if (wy < highest) highest = wy;
          pts.push({ x: wx / GW, y: wy / GH, age: (p + 1) / 420 });
          break;
        }
      }
    }
    return pts;
  })();

  // Precomputed 3D Utah Teapot Lathed Surface + Spout + Handle Mesh (BeOS Teapot)
  const TEAPOT_QUADS = (() => {
    const quads = [];
    const prof = [
      [0.0, -0.75], [0.52, -0.75], [0.78, -0.55], [0.96, -0.22], [0.92, 0.14],
      [0.68, 0.44], [0.54, 0.52], [0.58, 0.56], [0.42, 0.66], [0.14, 0.72],
      [0.20, 0.82], [0.0, 0.88]
    ];
    const segs = 14;
    for (let r = 0; r < prof.length - 1; r++) {
      const [r0, y0] = prof[r], [r1, y1] = prof[r + 1];
      for (let s = 0; s < segs; s++) {
        const a0 = (s / segs) * Math.PI * 2, a1 = ((s + 1) / segs) * Math.PI * 2;
        quads.push([
          [Math.cos(a0) * r0, -y0, Math.sin(a0) * r0],
          [Math.cos(a1) * r0, -y0, Math.sin(a1) * r0],
          [Math.cos(a1) * r1, -y1, Math.sin(a1) * r1],
          [Math.cos(a0) * r1, -y1, Math.sin(a0) * r1]
        ]);
      }
    }
    const tube = (spine, sides) => {
      for (let i = 0; i < spine.length - 1; i++) {
        const [x0, y0, rad0] = spine[i], [x1, y1, rad1] = spine[i + 1];
        for (let s = 0; s < sides; s++) {
          const a0 = (s / sides) * Math.PI * 2, a1 = ((s + 1) / sides) * Math.PI * 2;
          quads.push([
            [x0 + Math.cos(a0) * rad0 * 0.45, -y0 + Math.cos(a0) * rad0 * 0.7, Math.sin(a0) * rad0],
            [x0 + Math.cos(a1) * rad0 * 0.45, -y0 + Math.cos(a1) * rad0 * 0.7, Math.sin(a1) * rad0],
            [x1 + Math.cos(a1) * rad1 * 0.45, -y1 + Math.cos(a1) * rad1 * 0.7, Math.sin(a1) * rad1],
            [x1 + Math.cos(a0) * rad1 * 0.45, -y1 + Math.cos(a0) * rad1 * 0.7, Math.sin(a0) * rad1]
          ]);
        }
      }
    };
    tube([[0.86, -0.15, 0.22], [1.18, 0.08, 0.16], [1.38, 0.42, 0.12], [1.50, 0.62, 0.10]], 6);
    tube([[-0.76, 0.36, 0.11], [-1.24, 0.32, 0.11], [-1.32, -0.02, 0.11], [-1.14, -0.34, 0.11], [-0.84, -0.38, 0.11]], 6);
    return quads;
  })();

  // =========================================================================
  // REAL 3D OPENGL GL_FLAT GEAR & CETACEAN MESH RENDERERS (NO 2D CSS GRADIENTS)
  // =========================================================================
  function shadeFlatRGB(baseRGB, nx, ny, nz) {
    // OpenGL GL_LIGHT0 directional vector toward upper-right-front camera (+0.40, -0.56, -0.72) + ambient 0.28
    const len = Math.hypot(nx, ny, nz) || 1;
    const dot = Math.max(0, (nx * 0.40 - ny * 0.56 - nz * 0.72) / len);
    const k = Math.min(1.16, 0.28 + dot * 0.88);
    return `rgb(${Math.min(255, (baseRGB[0] * k) | 0)},${Math.min(255, (baseRGB[1] * k) | 0)},${Math.min(255, (baseRGB[2] * k) | 0)})`;
  }

  function push3DGearQuads(quads, ox, oy, rInner, rOuter, teeth, thickness, rotZ, rgb, camRX, camRY, w, h, fov) {
    const r0 = rInner, r1 = rOuter - (rOuter - rInner) * 0.55, r2 = rOuter;
    const step = (Math.PI * 2) / teeth;
    const hz = thickness * 0.5;
    const xform = (lx, ly, lz) => {
      const cz = Math.cos(rotZ), sz = Math.sin(rotZ);
      const gx = ox + lx * cz - ly * sz;
      const gy = oy + lx * sz + ly * cz;
      const r = rotXY(gx, gy, lz, camRX, camRY);
      return { wx: r.x, wy: r.y, wz: r.z, p: proj3(r.x, r.y, r.z, w, h, fov, 9.5) };
    };
    const emitQuad = (a, b, c, d) => {
      if (!a.p || !b.p || !c.p || !d.p) return;
      const ux = b.wx - a.wx, uy = b.wy - a.wy, uz = b.wz - a.wz;
      const vx = c.wx - a.wx, vy = c.wy - a.wy, vz = c.wz - a.wz;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      // Back-face cull in screen space (camera is at -Z looking toward +Z, +Y is down -> outward front faces have cross2D < 0)
      const cross2D = (b.p.x - a.p.x) * (c.p.y - a.p.y) - (b.p.y - a.p.y) * (c.p.x - a.p.x);
      if (cross2D >= 0) return;
      quads.push({
        z: (a.p.z + b.p.z + c.p.z + d.p.z) * 0.25,
        col: shadeFlatRGB(rgb, nx, ny, nz),
        pts: [a.p, b.p, c.p, d.p]
      });
    };

    for (let i = 0; i < teeth; i++) {
      const a0 = i * step, a1 = a0 + step * 0.25, a2 = a0 + step * 0.5, a3 = a0 + step * 0.75, a4 = a0 + step;
      const p = (rad, ang, z) => xform(Math.cos(ang) * rad, Math.sin(ang) * rad, z);
      // Front gear ring & tooth face (z = -hz, closest to camera, outward normal -Z)
      emitQuad(p(r0, a0, -hz), p(r0, a4, -hz), p(r1, a4, -hz), p(r1, a0, -hz));
      emitQuad(p(r1, a0, -hz), p(r1, a3, -hz), p(r2, a2, -hz), p(r2, a1, -hz));
      // Back gear ring & tooth face (z = +hz, outward normal +Z)
      emitQuad(p(r1, a0, hz), p(r1, a4, hz), p(r0, a4, hz), p(r0, a0, hz));
      emitQuad(p(r2, a1, hz), p(r2, a2, hz), p(r1, a3, hz), p(r1, a0, hz));
      // 4 outward extruded 3D tooth walls (outward radial normals, exact Brian Paul glxgears GL_FLAT quads!)
      emitQuad(p(r1, a0, hz), p(r1, a0, -hz), p(r2, a1, -hz), p(r2, a1, hz));
      emitQuad(p(r2, a1, hz), p(r2, a1, -hz), p(r2, a2, -hz), p(r2, a2, hz));
      emitQuad(p(r2, a2, hz), p(r2, a2, -hz), p(r1, a3, -hz), p(r1, a3, hz));
      emitQuad(p(r1, a3, hz), p(r1, a3, -hz), p(r1, a4, -hz), p(r1, a4, hz));
      // Inner axle cylinder bore (inward radial normal)
      emitQuad(p(r0, a0, -hz), p(r0, a0, hz), p(r0, a4, hz), p(r0, a4, -hz));
    }
  }

  function push3DCetacean(tris, cx, cy, cz, yaw, pitch, scale, phase, rgb, isShark, isWhale, w, h, fov) {
    // 7-ring 3D octagonal spine cross-sections -> genuine faceted 3D OpenGL Atlantis mesh
    const ringsZ = [-1.45, -0.85, -0.25, 0.35, 0.85, 1.22, 1.50];
    const radii  = isWhale
      ? [0.05, 0.16, 0.34, 0.42, 0.36, 0.22, 0.05]
      : isShark
      ? [0.04, 0.12, 0.26, 0.30, 0.24, 0.14, 0.02]
      : [0.04, 0.13, 0.27, 0.32, 0.25, 0.15, 0.03];
    const cyYaw = Math.cos(yaw), syYaw = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const xform = (lx, ly, lz) => {
      const x0 = lx * scale, y0 = ly * scale, z0 = lz * scale;
      // Pitch around X, then Yaw around Y
      const y1 = y0 * cp - z0 * sp, z1 = y0 * sp + z0 * cp;
      const wx = cx + z1 * cyYaw + x0 * syYaw;
      const wy = cy + y1;
      const wz = cz - z1 * syYaw + x0 * cyYaw;
      return { wx, wy, wz, p: proj3(wx, wy, wz, w, h, fov, 8.0) };
    };
    const emitTri = (a, b, c, colOverride, outNorm) => {
      if (!a.p || !b.p || !c.p) return;
      let nx, ny, nz;
      if (outNorm) {
        nx = outNorm[0]; ny = outNorm[1]; nz = outNorm[2];
      } else {
        const ux = b.wx - a.wx, uy = b.wy - a.wy, uz = b.wz - a.wz;
        const vx = c.wx - a.wx, vy = c.wy - a.wy, vz = c.wz - a.wz;
        nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx;
        const cross2D = (b.p.x - a.p.x) * (c.p.y - a.p.y) - (b.p.y - a.p.y) * (c.p.x - a.p.x);
        if (cross2D > 0) { nx = -nx; ny = -ny; nz = -nz; }
      }
      tris.push({
        z: (a.p.z + b.p.z + c.p.z) / 3,
        col: shadeFlatRGB(colOverride || rgb, nx, ny, nz),
        pts: [a.p, b.p, c.p]
      });
    };

    const sides = 6;
    const rings = [];
    const spineCenters = [];
    for (let r = 0; r < ringsZ.length; r++) {
      const rz = ringsZ[r];
      const rad = radii[r];
      // Shark sweeps tail side-to-side (X); whales & dolphins sweep tail up-and-down (Y)!
      const wave = Math.sin(phase - rz * 1.9) * Math.max(0, (0.6 - rz) * 0.16);
      const wxOff = isShark ? wave : 0;
      const wyOff = isShark ? 0 : wave;
      spineCenters.push(xform(wxOff, wyOff, rz));
      const ring = [];
      for (let s = 0; s < sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        ring.push(xform(Math.cos(a) * rad + wxOff, Math.sin(a) * rad * 0.82 + wyOff, rz));
      }
      rings.push(ring);
    }
    const bellyRGB = [Math.min(255, rgb[0] + 75), Math.min(255, rgb[1] + 75), Math.min(255, rgb[2] + 70)];
    for (let r = 0; r < rings.length - 1; r++) {
      const sc0 = spineCenters[r], sc1 = spineCenters[r + 1];
      const midSX = (sc0.wx + sc1.wx) * 0.5, midSY = (sc0.wy + sc1.wy) * 0.5, midSZ = (sc0.wz + sc1.wz) * 0.5;
      for (let s = 0; s < sides; s++) {
        const ns = (s + 1) % sides;
        const v00 = rings[r][s], v01 = rings[r][ns], v10 = rings[r + 1][s], v11 = rings[r + 1][ns];
        const mx = (v00.wx + v01.wx + v10.wx + v11.wx) * 0.25 - midSX;
        const my = (v00.wy + v01.wy + v10.wy + v11.wy) * 0.25 - midSY;
        const mz = (v00.wz + v01.wz + v10.wz + v11.wz) * 0.25 - midSZ;
        const outN = [mx, my, mz];
        const cRGB = (s === 1 || s === 2) ? bellyRGB : rgb;
        emitTri(v00, v10, v11, cRGB, outN);
        emitTri(v00, v11, v01, cRGB, outN);
      }
    }
    // 3D Dorsal Fin
    const dTop = xform(0, -(isShark ? 0.72 : isWhale ? 0.50 : 0.58), isWhale ? -0.25 : 0.05);
    const dA = xform(0, -0.24, 0.35), dB = xform(0, -0.18, -0.35), dS = xform(0.06, -0.22, 0.0);
    emitTri(dA, dTop, dB, rgb, null); emitTri(dB, dTop, dS, rgb, null);
    // 3D Pectoral Flippers
    const pSpan = isWhale ? 0.92 : 0.58;
    for (const dir of [-1, 1]) {
      const tip = xform(dir * pSpan, 0.28, 0.12);
      emitTri(xform(dir * 0.24, 0.12, 0.48), tip, xform(dir * 0.20, 0.12, 0.15), rgb, null);
    }
    // 3D Caudal Tail Flukes (horizontal for whales/dolphins, vertical for shark)
    const tailWave = Math.sin(phase + 2.75) * 0.33;
    if (isShark) {
      const base = xform(tailWave, 0, -1.35);
      emitTri(base, xform(tailWave * 1.3, -0.58, -1.88), xform(tailWave * 1.1, 0, -1.58), rgb, null);
      emitTri(base, xform(tailWave * 1.1, 0, -1.58), xform(tailWave * 1.2, 0.42, -1.78), rgb, null);
    } else {
      const base = xform(0, tailWave, -1.35);
      emitTri(base, xform(-0.68, tailWave * 1.25, -1.82), xform(0, tailWave * 1.1, -1.58), rgb, null);
      emitTri(base, xform(0, tailWave * 1.1, -1.58), xform(0.68, tailWave * 1.25, -1.82), rgb, null);
    }
  }

  function draw(mode, ctx, w, h, elapsed, palKey, clockText, isHD, density) {
    const t = elapsed / 0.22; // real seconds at Normal speed
    const u = Math.min(w, h);
    const snap = isHD ? (v) => v : (v) => Math.round(v);
    const dMul = density === "low" ? 0.65 : density === "high" ? 1.5 : 1.0;

    switch (mode) {
      // ==================== AFTER DARK & 3RD PARTY (100% PIXEL-ART SPRITES) ====================
      case "ad_toasters": {
        clear(ctx, w, h, "#000000");
        const spr = getADSprites();
        const hw = window.StarfieldVintageHW;
        const pixScale = Math.max(1, Math.round(u / 230));
        const count = Math.max(6, Math.round(11 * dMul));
        const celSeq = [0, 1, 2, 3, 2, 1];
        for (let i = 0; i < count; i++) {
          const spd = 0.085 + hash(i * 5.7) * 0.065;
          const p = (t * spd + hash(i * 11.3)) % 1.4 - 0.2;
          const lane = hash(i * 3.9) * 1.12 - 0.08;
          const x = Math.round(w * (1.15 - p * 1.08));
          const y = Math.round(h * (lane + (p - 0.5) * 0.56));
          if (spr && hw) {
            if (i % 3 === 1) {
              const td = window.__starfieldSaverOpts?.toastDarkness;
              const tIdx = td === "light" ? 0 : td === "medium" ? 1 : td === "dark" ? 2 : td === "burnt" ? 3 : (i % 4);
              hw.drawSprite(ctx, spr.toasts[tIdx], x, y, pixScale, false);
            } else {
              const cel = celSeq[(Math.floor(t * 9.5 + i * 2) % 6 + 6) % 6];
              hw.drawSprite(ctx, spr.toasters[cel], x, y, pixScale, false);
            }
          } else {
            ctx.fillStyle = "#cccccc";
            ctx.fillRect(x - 12, y - 10, 24, 20);
          }
        }
        return true;
      }

      case "sierra_castaway": {
        // Authentic 1992 Sierra On-Line / Dynamix "Johnny Castaway" (matched to real EGA/VGA YouTube capture):
        // vivid bright cyan-turquoise sky, deep royal-indigo rolling ocean waves, golden-yellow sandbar right-of-center,
        // tall curved segmented palm & Johnny pacing, fishing, and swimming in the deep blue water!
        const px = Math.max(1, Math.round(u / 230));
        const seaY = Math.round(h * 0.56);
        const sky = ["#00ccf0", "#00dcf8", "#18e8fc", "#56f2ff"];
        const sbh = Math.ceil(seaY / sky.length);
        for (let i = 0; i < sky.length; i++) {
          ctx.fillStyle = sky[i];
          ctx.fillRect(0, i * sbh, w, sbh);
        }
        for (let c = 0; c < 3; c++) {
          const cx0 = Math.round((((t * (0.015 + c * 0.006) + c * 0.36) % 1.3) - 0.15) * w);
          const cy0 = Math.round(h * (0.12 + c * 0.08));
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(cx0 - px * 12, cy0, px * 24, px * 5);
          ctx.fillRect(cx0 - px * 7, cy0 - px * 4, px * 14, px * 4);
        }
        const boatX = Math.round((((t * 0.022) % 1.4) - 0.2) * w);
        ctx.fillStyle = "#ffffff";
        for (let sy = 0; sy < 7; sy++) ctx.fillRect(boatX, seaY - px * (9 - sy), px * (sy + 1), px);
        ctx.fillStyle = "#6e3b1e";
        ctx.fillRect(boatX - px * 2, seaY - px * 2, px * 10, px * 2);

        // Deep royal-indigo rolling ocean with animated horizontal wave bands & cyan horizon surf
        ctx.fillStyle = "#1620c8";
        ctx.fillRect(0, seaY, w, h - seaY);
        ctx.fillStyle = "#2250e4";
        ctx.fillRect(0, seaY, w, Math.round((h - seaY) * 0.34));
        ctx.fillStyle = "#7cf4ff";
        ctx.fillRect(0, seaY, w, px * 2);
        for (let row = 0; row < 9; row++) {
          const wy = seaY + px * 4 + row * Math.round((h - seaY) / 9.5);
          ctx.fillStyle = row % 2 === 0 ? "#2a6cf0" : "#10189c";
          for (let seg = 0; seg < 6; seg++) {
            const wx = Math.round((((seg * 0.18 + row * 0.07 + t * (0.04 + (row % 3) * 0.015)) % 1.15) - 0.08) * w);
            ctx.fillRect(wx, wy, px * (10 + (seg % 3) * 5), px * 2);
          }
        }

        const ix = Math.round(w * 0.55), iy = Math.round(h * 0.72);
        const irx = Math.round(w * 0.19), iry = Math.round(h * 0.075);
        for (let dy = -iry; dy <= Math.round(iry * 0.35); dy += px) {
          const norm = dy / iry;
          const span = Math.round(irx * Math.sqrt(Math.max(0, 1 - norm * norm)));
          ctx.fillStyle = dy < -iry * 0.30 ? "#f4dc48" : "#d4b222";
          ctx.fillRect(ix - span, iy + dy, span * 2, px);
        }
        ctx.fillStyle = "#a8f8ff";
        const foamW = Math.round(irx * (1.05 + Math.sin(t * 2.8) * 0.04));
        ctx.fillRect(ix - foamW, iy + Math.round(iry * 0.30), foamW * 2, px * 2);

        const tx0 = ix - Math.round(irx * 0.18), ty0 = iy - Math.round(iry * 0.55);
        let topX = tx0, topY = ty0;
        for (let s = 0; s < 16; s++) {
          const f = s / 15;
          topX = tx0 - Math.round(Math.sin(f * 1.45) * px * 11 + Math.sin(t * 1.6) * f * px * 2);
          topY = ty0 - s * px * 4;
          ctx.fillStyle = (s & 1) ? "#965824" : "#6e3c14";
          ctx.fillRect(topX - px * 2, topY, px * 5, px * 4);
        }
        const frondAngles = [-2.65, -2.05, -1.25, -0.50, 0.22, 0.65];
        for (let fa = 0; fa < frondAngles.length; fa++) {
          const baseA = frondAngles[fa] + Math.sin(t * 2.0 + fa) * 0.08;
          for (let k = 1; k <= 11; k++) {
            const droop = k * k * 0.025;
            const fx = topX + Math.round(Math.cos(baseA) * k * px * 2.7);
            const fy = topY + Math.round((Math.sin(baseA) * k * 1.9 + droop) * px * 2);
            ctx.fillStyle = k < 7 ? "#22a834" : "#147824";
            ctx.fillRect(fx, fy, px * 3, px * 2);
          }
        }
        ctx.fillStyle = "#522a0e";
        ctx.fillRect(topX - px * 2, topY + px * 2, px * 3, px * 3);
        ctx.fillRect(topX + px * 2, topY + px * 3, px * 3, px * 3);

        const spr = getADSprites();
        const hw = window.StarfieldVintageHW;
        const act = Math.floor(t / 5.5) % 4;
        if (act === 3) {
          // Iconic Sierra gag: Johnny swimming in the deep royal-blue water beside the sandbar!
          const swimX = Math.round(w * (0.28 + 0.09 * Math.sin(t * 1.6)));
          const swimY = Math.round(h * 0.78 + Math.sin(t * 4.5) * px * 2);
          ctx.fillStyle = "#f4c090"; // head & raised swimming arm
          ctx.fillRect(swimX - px * 3, swimY - px * 5, px * 6, px * 5);
          ctx.fillStyle = "#e0a030"; // tousled blond hair
          ctx.fillRect(swimX - px * 3, swimY - px * 7, px * 6, px * 2);
          const armSwing = Math.sin(t * 8.0) > 0 ? -px * 5 : px * 4;
          ctx.fillStyle = "#f4c090";
          ctx.fillRect(swimX + armSwing, swimY - px * 4, px * 4, px * 3);
          ctx.fillStyle = "#ffffff"; // splash foam around swimmer
          ctx.fillRect(swimX - px * 8, swimY, px * 16, px * 2);
          ctx.fillRect(swimX - px * 5, swimY - px * 2, px * 2, px * 2);
          ctx.fillRect(swimX + px * 4, swimY - px * 2, px * 2, px * 2);
        } else {
          const pace = act === 0 ? Math.sin(t * 1.8) * irx * 0.34 : irx * 0.24;
          const jx = Math.round(ix + pace);
          const jy = iy - Math.round(iry * 0.65) - px * 10;
          const flip = act === 0 ? Math.cos(t * 1.8) < 0 : false;
          if (spr && hw) {
            const cel = act === 0 ? (Math.floor(t * 6) & 1) : act === 1 ? 0 : (Math.floor(t * 5) & 1);
            hw.drawSprite(ctx, spr.castaway[cel], jx, jy, px, flip);
          }
          if (act === 1) {
            ctx.strokeStyle = "#d4a85c";
            ctx.lineWidth = px;
            ctx.beginPath();
            ctx.moveTo(jx + px * 6, jy + px * 2);
            ctx.lineTo(jx + px * 24, jy - px * 12);
            ctx.stroke();
            ctx.strokeStyle = "#cceeff";
            ctx.beginPath();
            ctx.moveTo(jx + px * 24, jy - px * 12);
            ctx.lineTo(jx + px * 26, iy + px * 5);
            ctx.stroke();
          }
        }
        return true;
      }

      case "ad_daredevil": {
        // Authentic 1993 After Dark "Daredevil Dan": pixel-art motorcycle stunt jump over flaming barrels!
        clear(ctx, w, h, "#0b0d1c");
        const px = Math.max(1, Math.round(u / 230));
        const groundY = Math.round(h * 0.80);
        ctx.fillStyle = "#161c38";
        ctx.fillRect(0, Math.round(h * 0.45), w, groundY - Math.round(h * 0.45));
        ctx.fillStyle = "#3a3228";
        ctx.fillRect(0, groundY, w, h - groundY);
        ctx.fillStyle = "#666666";
        ctx.fillRect(0, groundY, w, px * 2);

        const rampW = Math.round(w * 0.20), rampH = Math.round(h * 0.17);
        const lx1 = Math.round(w * 0.27), rx0 = Math.round(w * 0.73);
        ctx.fillStyle = "#b83228";
        for (let s = 0; s < rampW; s += px * 2) {
          const rh = Math.max(px, Math.round((s / rampW) * rampH));
          ctx.fillRect(lx1 - rampW + s, groundY - rh, px * 2, rh);
          ctx.fillRect(rx0 + rampW - s - px * 2, groundY - rh, px * 2, rh);
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(lx1 - px * 3, groundY - rampH, px * 3, rampH);
        ctx.fillRect(rx0, groundY - rampH, px * 3, rampH);

        for (let b = 0; b < 5; b++) {
          const bx = Math.round(w * (0.36 + b * 0.07));
          const bw2 = px * 8, bh2 = px * 12;
          ctx.fillStyle = b % 2 === 0 ? "#2255bb" : "#cc8811";
          ctx.fillRect(bx - (bw2 >> 1), groundY - bh2, bw2, bh2);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(bx - (bw2 >> 1), groundY - px * 7, bw2, px * 2);
          const fh = px * (4 + ((Math.floor(t * 14 + b * 3) % 4)));
          ctx.fillStyle = "#ff5500";
          ctx.fillRect(bx - px * 3, groundY - bh2 - fh, px * 6, fh);
          ctx.fillStyle = "#ffee33";
          ctx.fillRect(bx - px * 2, groundY - bh2 - (fh >> 1), px * 4, fh >> 1);
        }

        const cyc = (t * 0.42) % 1.3 - 0.15;
        let dx = Math.round(cyc * w), dy = groundY - px * 9;
        const lStart = lx1 - rampW, rEnd = rx0 + rampW;
        if (dx >= lStart && dx <= lx1) {
          dy -= Math.round(((dx - lStart) / rampW) * rampH);
        } else if (dx > lx1 && dx < rx0) {
          const uJump = (dx - lx1) / (rx0 - lx1);
          const arc = 4 * uJump * (1 - uJump) * h * 0.28;
          dy -= rampH + Math.round(arc);
        } else if (dx >= rx0 && dx <= rEnd) {
          dy -= Math.round((1 - (dx - rx0) / rampW) * rampH);
        }
        const spr = getADSprites();
        const hw = window.StarfieldVintageHW;
        if (spr && hw) {
          hw.drawSprite(ctx, spr.daredevil, dx, dy, px, false);
        }
        ctx.fillStyle = "#cccccc";
        for (let p = 1; p <= 4; p++) {
          ctx.fillRect(dx - p * px * 7, dy + px * (4 + (p & 1) * 2), px * 3, px * 2);
        }
        return true;
      }

      case "ad_hardrain": {
        // Authentic 1991 After Dark 2.0 "Hard Rain": multi-colored diagonal pixel storm streaks + colorful puddle splashes!
        clear(ctx, w, h, "#000000");
        const px = Math.max(1, Math.round(u / 230));
        const pal = ["#33ccff", "#ff44aa", "#ffee33", "#44ff77", "#aa66ff", "#ff7733"];
        const drops = Math.max(36, Math.round(68 * dMul));
        for (let i = 0; i < drops; i++) {
          const col = pal[i % pal.length];
          const spd = 0.75 + hash(i * 3.1) * 0.65;
          const p = (t * spd + hash(i * 7.7)) % 1;
          const splashY = Math.round(h * (0.72 + (i % 7) * 0.038));
          const x = Math.round((hash(i * 5.3) * 1.2 - p * 0.22) * w);
          const y = Math.round(p * splashY);
          ctx.fillStyle = col;
          if (p < 0.90) {
            for (let k = 0; k < 5; k++) {
              ctx.fillRect(x + k * px, y - k * px * 2, px * 2, px * 2);
            }
          } else {
            const rp = Math.round(((p - 0.90) / 0.10) * px * 8) + px * 2;
            ctx.fillRect(x - rp, splashY, px * 2, px);
            ctx.fillRect(x + rp, splashY, px * 2, px);
            ctx.fillRect(x - (rp >> 1), splashY - px, rp, px);
            ctx.fillRect(x - (rp >> 1), splashY + px, rp, px);
          }
        }
        return true;
      }

      case "ad_starrynight": {
        // Pure Mac System 7 / After Dark midnight sky (crisp stepped dither band, zero smooth CSS gradients!)
        clear(ctx, w, h, "#000000");
        const px = Math.max(1, Math.round(u / 240));
        ctx.fillStyle = "#000033";
        ctx.fillRect(0, Math.round(h * 0.34), w, h);
        // 2x2 pixel checkerboard horizon dither band (authentic 1-bit/8-bit QuickDraw dither)
        ctx.fillStyle = "#000000";
        const bandTop = Math.round(h * 0.30), bandBot = Math.round(h * 0.38);
        for (let y = bandTop; y < bandBot; y += px * 2) {
          ctx.fillRect(0, y, w, px);
        }
        // Crisp integer square stars
        const starCount = Math.max(55, Math.round(95 * dMul));
        for (let i = 0; i < starCount; i++) {
          const sx = Math.round(hash(i * 2.1) * w);
          const sy = Math.round(hash(i * 4.7) * h * 0.68);
          const lit = Math.sin(t * (1.4 + hash(i) * 3) + i) > -0.45;
          if (!lit) continue;
          ctx.fillStyle = (i % 5 === 0) ? "#ffff99" : (i % 3 === 0 ? "#99ccff" : "#ffffff");
          const sz = (i % 7 === 0 ? 2 : 1) * px;
          ctx.fillRect(sx, sy, sz, sz);
        }
        // Pixel-stepped crescent moon
        const mx = Math.round(w * 0.78), my = Math.round(h * 0.19), mr = Math.max(6, Math.round(u * 0.065));
        for (let dy = -mr; dy <= mr; dy += px) {
          for (let dx = -mr; dx <= mr; dx += px) {
            if (dx * dx + dy * dy <= mr * mr) {
              const cx2 = dx - mr * 0.36, cy2 = dy + mr * 0.14;
              if (cx2 * cx2 + cy2 * cy2 > (mr * 0.86) * (mr * 0.86)) {
                ctx.fillStyle = "#ffffcc";
                ctx.fillRect(mx + dx, my + dy, px, px);
              }
            }
          }
        }
        // Stepped pixel shooting star
        const sp = (t * 0.22) % 4;
        if (sp < 0.65) {
          const sx = Math.round(w * (0.15 + sp * 0.85)), sy = Math.round(h * (0.1 + sp * 0.26));
          for (let k = 0; k < 10; k++) {
            ctx.fillStyle = k < 3 ? "#ffffff" : (k < 7 ? "#99ccff" : "#003399");
            ctx.fillRect(sx - k * px * 3, sy - k * px, px * 2, px);
          }
        }
        // Integer-grid skyscraper silhouettes with crisp toggling pixel windows
        const cols = 18;
        const bw = Math.ceil(w / cols);
        for (let i = 0; i < cols; i++) {
          const bh = Math.round(h * (0.18 + hash(i * 6.3) * 0.35));
          const x = i * bw, y = h - bh;
          ctx.fillStyle = "#000000";
          ctx.fillRect(x, y, bw - px, bh);
          ctx.fillStyle = "#111122";
          ctx.fillRect(x, y, px, bh);
          const wr = Math.max(2 * px, Math.round(bw * 0.14)), gap = wr * 2;
          for (let wy = y + gap; wy < h - gap; wy += gap) {
            for (let wx = x + wr; wx < x + bw - wr * 1.5; wx += gap) {
              const phase = hash(i * 19 + wx * 0.1 + wy * 0.2);
              if (Math.sin(t * 0.28 + phase * 30) > -0.25) {
                ctx.fillStyle = phase > 0.7 ? "#ffcc33" : (phase > 0.35 ? "#ffff99" : "#99ddff");
                ctx.fillRect(wx, wy, wr, wr);
              }
            }
          }
        }
        return true;
      }

      case "ad_mowingman": {
        const px = Math.max(1, Math.round(u / 230));
        const rows = 8;
        const rh = Math.ceil(h / rows);
        const total = rows * w;
        const cycle = (t * w * 0.42) % (total * 1.08);
        const curRow = Math.min(rows - 1, Math.floor(cycle / w));
        const rowX = Math.round(cycle - curRow * w);
        clear(ctx, w, h, "#116611");
        for (let r = 0; r < rows; r++) {
          const ry = r * rh;
          ctx.fillStyle = r % 2 === 0 ? "#44bb44" : "#339933";
          if (r < curRow) ctx.fillRect(0, ry, w, rh);
          else if (r === curRow) {
            if (r % 2 === 0) ctx.fillRect(0, ry, rowX, rh);
            else ctx.fillRect(w - rowX, ry, rowX, rh);
          }
          // Crisp pixel grass tufts on uncut lawn
          ctx.fillStyle = "#004400";
          const startX = r < curRow ? w + 10 : (r === curRow && r % 2 === 0 ? rowX : 0);
          const endX = r === curRow && r % 2 === 1 ? w - rowX : w;
          for (let gx = Math.floor(startX / (10 * px)) * (10 * px); gx < endX; gx += 10 * px) {
            ctx.fillRect(gx, ry + Math.round(rh * 0.3), px * 2, px * 3);
            ctx.fillRect(gx + px * 5, ry + Math.round(rh * 0.65), px * 2, px * 3);
          }
        }
        const dir = curRow % 2 === 0 ? 1 : -1;
        const mx = dir === 1 ? Math.min(w - 16 * px, rowX) : Math.max(16 * px, w - rowX);
        const my = Math.round(curRow * rh + rh * 0.5);
        const spr = getADSprites();
        const hw = window.StarfieldVintageHW;
        if (spr && hw) {
          hw.drawSprite(ctx, spr.mower[Math.floor(t * 9) & 1], mx, my, px, dir === -1);
        }
        // Flying green pixel grass clippings shooting out mower chute
        ctx.fillStyle = "#88ff55";
        for (let c = 0; c < 5; c++) {
          const cp = ((t * 9 + c * 0.23) % 1);
          const cx2 = Math.round(mx + dir * (10 - cp * 18) * px);
          const cy2 = Math.round(my + (2 - Math.sin(cp * Math.PI) * 10) * px);
          ctx.fillRect(cx2, cy2, px * 2, px * 2);
        }
        return true;
      }

      case "ad_spotlight": {
        clear(ctx, w, h, "#000000");
        const sx = Math.round(w * (0.5 + 0.36 * Math.sin(t * 0.65)));
        const sy = Math.round(h * (0.5 + 0.34 * Math.cos(t * 0.91)));
        const sr = Math.round(u * 0.23);
        ctx.save();
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.clip();
        // Crisp QuickDraw desktop tile mosaic (no CSS radial blur!)
        ctx.fillStyle = "#65678f"; ctx.fillRect(sx - sr, sy - sr, sr * 2, sr * 2);
        const tile = Math.max(16, Math.round(u * 0.09));
        const pal = ["#336699","#cc3333","#ffcc33","#339966","#663399","#009999","#ff9933","#cccccc"];
        for (let y = Math.floor((sy - sr) / tile) * tile; y < sy + sr; y += tile) {
          for (let x = Math.floor((sx - sr) / tile) * tile; x < sx + sr; x += tile) {
            const idx = ((Math.abs(x / tile) | 0) ^ (Math.abs(y / tile) | 0)) & 7;
            ctx.fillStyle = "#000000";
            ctx.fillRect(x + 2, y + 2, tile - 3, tile - 3);
            ctx.fillStyle = pal[idx];
            ctx.fillRect(x + 1, y + 1, tile - 4, tile - 4);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(x + 3, y + 3, Math.max(2, (tile * 0.25) | 0), Math.max(2, (tile * 0.25) | 0));
          }
        }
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
        // Authentic After Dark "Lunatic Fringe" arcade space dogfight: maneuvering player ship + enemy fighters + laser fire + asteroids!
        clear(ctx, w, h, "#000000");
        const px = Math.max(1, Math.round(u / 230));
        ctx.fillStyle = "#bbbbbb";
        for (let i = 0; i < 42; i++) {
          const sx = Math.round(((hash(i * 4.1) - t * 0.04) % 1 + 1) % 1 * w);
          const sy = Math.round(hash(i * 7.9) * h);
          ctx.fillRect(sx, sy, px, px);
        }
        const sx = w * (0.5 + 0.28 * Math.sin(t * 0.85));
        const sy = h * (0.5 + 0.24 * Math.sin(t * 1.7));
        const vx = 0.28 * 0.85 * Math.cos(t * 0.85) * w;
        const vy = 0.24 * 1.7 * Math.cos(t * 1.7) * h;
        const ang = Math.atan2(vy, vx);

        const drawShip = (ox, oy, dirA, col, flameCol) => {
          ctx.save();
          ctx.translate(ox, oy);
          ctx.rotate(dirA);
          ctx.strokeStyle = col;
          ctx.lineWidth = Math.max(1.2, u / 210);
          ctx.beginPath();
          ctx.moveTo(u * 0.048, 0);
          ctx.lineTo(-u * 0.036, -u * 0.028);
          ctx.lineTo(-u * 0.018, 0);
          ctx.lineTo(-u * 0.036, u * 0.028);
          ctx.closePath();
          ctx.stroke();
          if (Math.sin(t * 24) > -0.2) {
            ctx.strokeStyle = flameCol;
            ctx.beginPath();
            ctx.moveTo(-u * 0.022, -u * 0.010);
            ctx.lineTo(-u * 0.058, 0);
            ctx.lineTo(-u * 0.022, u * 0.010);
            ctx.stroke();
          }
          ctx.restore();
        };
        drawShip(sx, sy, ang, "#55ffff", "#ffaa33");

        for (let e = 0; e < 3; e++) {
          const et = t * (0.62 + e * 0.14) + e * 2.1;
          const ex = w * (0.5 + 0.36 * Math.cos(et));
          const ey = h * (0.5 + 0.30 * Math.sin(et * 1.3 + e));
          const eAng = Math.atan2(sy - ey, sx - ex);
          const hitCycle = (t * 0.35 + e * 0.37) % 1;
          if (hitCycle > 0.88) {
            const burst = (hitCycle - 0.88) / 0.12;
            ctx.fillStyle = burst < 0.5 ? "#ffff55" : "#ff5533";
            for (let k = 0; k < 10; k++) {
              const ka = (k / 10) * Math.PI * 2;
              ctx.fillRect(
                Math.round(ex + Math.cos(ka) * burst * u * 0.09),
                Math.round(ey + Math.sin(ka) * burst * u * 0.09),
                px * 2, px * 2
              );
            }
          } else {
            drawShip(ex, ey, eAng, e === 0 ? "#ff4466" : "#55ff66", "#ffff55");
          }
        }

        ctx.fillStyle = "#ffff55";
        for (let b = 0; b < 4; b++) {
          const bp = (t * 2.2 + b * 0.25) % 1;
          const lx = Math.round(sx + Math.cos(ang) * bp * u * 0.55);
          const ly = Math.round(sy + Math.sin(ang) * bp * u * 0.55);
          ctx.fillRect(lx - px, ly - px, px * 3, px * 3);
        }
        ctx.strokeStyle = "#cccccc";
        ctx.lineWidth = Math.max(1, u / 240);
        for (let a = 0; a < 5; a++) {
          const p = (t * (0.07 + hash(a) * 0.05) + hash(a * 5.3)) % 1;
          const ax = w * ((hash(a * 2.7) + Math.cos(a) * p) % 1 + 1) % w;
          const ay = h * ((hash(a * 8.1) + Math.sin(a * 1.3) * p) % 1 + 1) % h;
          const ar = u * (0.036 + hash(a * 3.1) * 0.032);
          ctx.save(); ctx.translate(ax, ay); ctx.rotate(t * (0.5 + hash(a)) * (a % 2 ? 1 : -1));
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const ka = (k / 8) * Math.PI * 2;
            const kr = ar * (0.72 + hash(a * 13 + k) * 0.42);
            if (k === 0) ctx.moveTo(Math.cos(ka) * kr, Math.sin(ka) * kr);
            else ctx.lineTo(Math.cos(ka) * kr, Math.sin(ka) * kr);
          }
          ctx.closePath(); ctx.stroke(); ctx.restore();
        }
        return true;
      }

      case "ad_baddog": {
        const px = Math.max(1, Math.round(u / 230));
        // Classic Mac System 7 2x2 pixel desktop pattern
        clear(ctx, w, h, "#65678f");
        const tile = px * 4;
        ctx.fillStyle = "#7b7da6";
        for (let y = 0; y < h; y += tile) {
          for (let x = (y / tile & 1) * (tile >> 1); x < w; x += tile) {
            ctx.fillRect(x, y, tile >> 1, tile >> 1);
          }
        }
        // Jagged pixel-dug holes chewed out of the desktop
        const holes = 12;
        for (let i = 0; i < holes; i++) {
          if ((t * 0.45 + i * 0.7) % holes <= 1) continue;
          const hx = Math.round(hash(i * 6.1) * (w - 40 * px) + 20 * px);
          const hy = Math.round(hash(i * 9.3) * (h - 40 * px) + 20 * px);
          const hr = Math.round((8 + hash(i * 2.2) * 8) * px);
          ctx.fillStyle = "#000000";
          ctx.fillRect(hx - hr, hy - (hr >> 1), hr * 2, hr);
          ctx.fillRect(hx - (hr >> 1), hy - hr, hr, hr * 2);
          ctx.fillStyle = "#5c3b1f";
          ctx.fillRect(hx - hr - px * 3, hy + (hr >> 1), px * 2, px * 2);
          ctx.fillRect(hx + hr + px * 2, hy + (hr >> 1) - px * 2, px * 2, px * 2);
        }
        // Pixel-art spotted terrier sprite trotting across screen
        const cyc = (t * 0.24) % 2.4;
        const dir = cyc < 1.2 ? 1 : -1;
        const prog = (cyc % 1.2) / 1.2;
        const dx = Math.round((dir === 1 ? -0.1 + prog * 1.2 : 1.1 - prog * 1.2) * w);
        const dy = Math.round(h * (0.62 - Math.abs(Math.sin(t * 6.5)) * 0.08));
        const spr = getADSprites();
        const hw = window.StarfieldVintageHW;
        if (spr && hw) {
          hw.drawSprite(ctx, spr.dog[Math.floor(t * 10) & 1], dx, dy, px * 2, dir === -1);
        }
        return true;
      }

      case "ad_aquarium": {
        // Authentic 1991 After Dark Aquarium: pitch-black water, pixel gravel/coral/kelp, pixel-art fish sprites
        clear(ctx, w, h, "#000000");
        const px = Math.max(1, Math.round(u / 230));
        const floorY = Math.round(h * 0.87);
        // Pixel-dithered reef sand & pebbles
        ctx.fillStyle = "#8c6d3f";
        ctx.fillRect(0, floorY, w, h - floorY);
        ctx.fillStyle = "#b8945a";
        for (let i = 0; i < 65; i++) {
          const gx = Math.round(hash(i * 4.1) * w);
          const gy = floorY + Math.round(hash(i * 8.3) * (h - floorY - px * 2));
          ctx.fillRect(gx, gy, px * (2 + (i % 3)), px * 2);
        }
        // Pixel-stepped swaying kelp stalks & coral heads
        for (let i = 0; i < 9; i++) {
          const sx = Math.round(w * (0.06 + i * 0.115));
          const segs = 9 + (i % 4) * 2;
          ctx.fillStyle = i % 2 === 0 ? "#229944" : "#117733";
          for (let s = 0; s < segs; s++) {
            const sway = Math.round(Math.sin(t * 2.1 + i + s * 0.45) * 2.5) * px;
            ctx.fillRect(sx + sway, floorY - (s + 1) * px * 5, px * 3, px * 5);
          }
        }
        const spr = getADSprites();
        const hw = window.StarfieldVintageHW;
        if (spr && hw) {
          for (let i = 0; i < 16; i++) {
            const bx = Math.round(hash(i * 5.2) * w + Math.sin(t * 2.4 + i) * 4 * px);
            const by = Math.round(floorY * (1 - ((t * (0.13 + hash(i) * 0.09) + hash(i * 8.1)) % 1)));
            hw.drawSprite(ctx, i % 3 === 0 ? spr.bubbleLg : spr.bubbleSm, bx, by, px, false);
          }
          const count = Math.max(6, Math.round(10 * dMul));
          for (let i = 0; i < count; i++) {
            const dir = ((i * 3) & 2) ? 1 : -1;
            const spd = 0.065 + hash(i * 3.7) * 0.065;
            const prog = (t * spd + hash(i * 7.3)) % 1.3 - 0.15;
            const fx = Math.round((dir === 1 ? prog : 1 - prog) * w);
            const fy = Math.round(h * (0.14 + hash(i * 9.9) * 0.64 + Math.sin(t * 1.8 + i) * 0.02));
            const kind = i % 4;
            const wag = (Math.floor(t * 7 + i * 1.7) & 1);
            hw.drawSprite(ctx, spr.fish[kind][wag], fx, fy, px, dir === -1);
          }
        }
        return true;
      }

      // ==================== UNIX / X11 / SGI / NeXT / BeOS ====================
      case "x11_boids": {
        clear(ctx, w, h, "#05070e");
        const pts = Boids.update(t);
        const sz = Math.max(4, u * 0.022);
        const nDraw = Math.min(pts.length, Math.max(20, Math.round(36 * dMul)));
        for (let i = 0; i < nDraw; i++) {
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
        // Authentic Golden-Ratio Robinson-Triangle Penrose Aperiodic Tiling (kite & dart / rhomb deflation!)
        clear(ctx, w, h, "#0a0d16");
        const cx = w * 0.5, cy = h * 0.5;
        const rad = Math.hypot(w, h) * 0.56;
        const rot = t * 0.08;
        const cr = Math.cos(rot), sr = Math.sin(rot);
        const baseHue = (t * 14) % 360;
        const col0 = `hsl(${baseHue | 0},68%,38%)`;
        const col1 = `hsl(${((baseHue + 52) % 360) | 0},76%,52%)`;
        ctx.strokeStyle = "#121828";
        ctx.lineWidth = Math.max(0.8, u / 340);
        for (let pass = 0; pass < 2; pass++) {
          ctx.fillStyle = pass === 0 ? col0 : col1;
          ctx.beginPath();
          for (let i = 0; i < PENROSE_TRIS.length; i++) {
            const [kind, A, B, C] = PENROSE_TRIS[i];
            if (kind !== pass) continue;
            const ax = cx + (A[0] * cr - A[1] * sr) * rad, ay = cy + (A[0] * sr + A[1] * cr) * rad;
            const bx = cx + (B[0] * cr - B[1] * sr) * rad, by = cy + (B[0] * sr + B[1] * cr) * rad;
            const dx = cx + (C[0] * cr - C[1] * sr) * rad, dy = cy + (C[0] * sr + C[1] * cr) * rad;
            ctx.moveTo(ax, ay);
            ctx.lineTo(bx, by);
            ctx.lineTo(dx, dy);
            ctx.closePath();
          }
          ctx.fill();
        }
        ctx.beginPath();
        for (let i = 0; i < PENROSE_TRIS.length; i++) {
          const [, A, B, C] = PENROSE_TRIS[i];
          const ax = cx + (A[0] * cr - A[1] * sr) * rad, ay = cy + (A[0] * sr + A[1] * cr) * rad;
          const bx = cx + (B[0] * cr - B[1] * sr) * rad, by = cy + (B[0] * sr + B[1] * cr) * rad;
          const dx = cx + (C[0] * cr - C[1] * sr) * rad, dy = cy + (C[0] * sr + C[1] * cr) * rad;
          ctx.moveTo(bx, by); ctx.lineTo(ax, ay); ctx.lineTo(dx, dy);
        }
        ctx.stroke();
        return true;
      }

      case "x11_pyro": {
        clear(ctx, w, h, "#000000");
        const bursts = Math.max(3, Math.round(5 * dMul));
        for (let b = 0; b < bursts; b++) {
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
        // Authentic XScreenSaver Jamie Zawinski "Rorschach": bilateral 2-fold stippled psychological inkblot on parchment card!
        clear(ctx, w, h, "#f0eadc");
        const card = Math.floor(t / 5.0);
        const phase = (t % 5.0) / 5.0;
        const grow = Math.min(1, phase * 1.45);
        const cx = Math.round(w * 0.5);
        ctx.fillStyle = "#dfd7c4";
        ctx.fillRect(cx, 0, 1, h);

        const steps = Math.floor(420 * grow);
        const px = Math.max(2, Math.round(u / 115));
        let wx = 0.02, wy = 0.48;
        ctx.fillStyle = (card % 3 === 1) ? "#3b1216" : "#141318";
        for (let i = 0; i < steps; i++) {
          const r1 = hash(card * 977 + i * 3.1) - 0.485;
          const r2 = hash(card * 613 + i * 7.7) - 0.5;
          wx = Math.max(0, Math.min(0.38, wx + r1 * 0.048));
          wy = Math.max(0.14, Math.min(0.86, wy + r2 * 0.052));
          const blob = px * (1 + ((i % 5 === 0) ? 2 : 1));
          const ox = Math.round(wx * u * 0.92);
          const oy = Math.round(wy * h);
          ctx.fillRect(cx + ox, oy, blob, blob);
          ctx.fillRect(cx - ox - blob, oy, blob, blob);
        }
        return true;
      }

      case "x11_coral": {
        // Authentic XScreenSaver Diffusion-Limited Aggregation (DLA) Pixel Coral Reef Growth!
        clear(ctx, w, h, "#040814");
        const px = Math.max(2, Math.round(u / 96));
        ctx.fillStyle = "#261c14";
        ctx.fillRect(0, Math.round(h * 0.96), w, h);
        const cyc = (t * 0.14) % 1.18;
        const maxPts = Math.min(CORAL_DLA.length, Math.floor(Math.min(1, cyc) * CORAL_DLA.length));
        for (let i = 0; i < maxPts; i++) {
          const pt = CORAL_DLA[i];
          ctx.fillStyle = pt.age < 0.25 ? "#8c3b5a" : pt.age < 0.55 ? "#d95b72" : pt.age < 0.82 ? "#ff8c66" : "#ffe6b8";
          ctx.fillRect(Math.round(pt.x * w), Math.round(pt.y * h), px, px);
        }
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
        const prevSmooth = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = Boolean(isHD);
        ctx.drawImage(c, 0, 0, w, h);
        ctx.imageSmoothingEnabled = prevSmooth;
        return true;
      }

      case "sgi_gears": {
        // Authentic Brian Paul 3D OpenGL glxgears: real 3D tooth quads + GL_FLAT directional face lighting on pure #000
        clear(ctx, w, h, "#000000");
        const quads = [];
        const camRX = -0.32 + Math.sin(t * 0.35) * 0.14;
        const camRY =  0.48 + Math.cos(t * 0.28) * 0.18;
        const fov = u * 1.48;
        const ang = t * 1.25;
        push3DGearQuads(quads, -0.82,  0.62, 0.38, 1.92, 20, 0.62, ang, [224, 38, 32], camRX, camRY, w, h, fov);
        push3DGearQuads(quads,  2.04,  0.62, 0.26, 1.08, 10, 0.62, -ang * 2 - 0.16, [38, 212, 52], camRX, camRY, w, h, fov);
        push3DGearQuads(quads, -0.82, -2.24, 0.26, 1.08, 10, 0.42, -ang * 2 - 0.28, [48, 108, 246], camRX, camRY, w, h, fov);
        quads.sort((a, b) => b.z - a.z);
        for (let i = 0; i < quads.length; i++) {
          const q = quads[i];
          const p = q.pts;
          ctx.fillStyle = q.col;
          ctx.strokeStyle = q.col;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(p[1].x, p[1].y);
          ctx.lineTo(p[2].x, p[2].y); ctx.lineTo(p[3].x, p[3].y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        return true;
      }

      case "sgi_atlantis": {
        // Authentic Mark Kilgard SGI IRIS GL / OpenGL Atlantis: solid deep ocean blue + 3D GL_FLAT polygonal whales, shark & dolphins
        clear(ctx, w, h, "#001a3d");
        const tris = [];
        const fov = u * 1.25;
        const creatures = [
          { r: 2.6, y:  0.15, spd:  0.42, sc: 1.05, rgb: [72, 118, 168], whale: true,  shark: false, ph: 0.0 },
          { r: 2.1, y: -0.95, spd: -0.62, sc: 0.68, rgb: [110, 128, 146], whale: false, shark: true,  ph: 2.1 },
          { r: 1.8, y:  0.85, spd:  0.78, sc: 0.50, rgb: [78, 158, 214], whale: false, shark: false, ph: 1.1 },
          { r: 1.9, y:  0.55, spd:  0.78, sc: 0.48, rgb: [78, 158, 214], whale: false, shark: false, ph: 1.7 },
          { r: 2.3, y: -0.35, spd:  0.68, sc: 0.52, rgb: [88, 168, 224], whale: false, shark: false, ph: 3.8 },
        ];
        for (let i = 0; i < creatures.length; i++) {
          const c = creatures[i];
          const orb = t * c.spd + c.ph;
          const cx = Math.cos(orb) * c.r;
          const cz = Math.sin(orb) * c.r * 0.72;
          const cy = c.y + Math.sin(orb * 2) * 0.28;
          // Tangent heading along 3D elliptical orbit
          const dx = -Math.sin(orb) * c.r * Math.sign(c.spd);
          const dz =  Math.cos(orb) * c.r * 0.72 * Math.sign(c.spd);
          const yaw = Math.atan2(-dz, dx);
          const pitch = -Math.cos(orb * 2) * 0.16;
          push3DCetacean(tris, cx, cy, cz, yaw, pitch, c.sc, t * (c.whale ? 4.2 : 6.8) + i, c.rgb, c.shark, c.whale, w, h, fov);
        }
        tris.sort((a, b) => b.z - a.z);
        for (let i = 0; i < tris.length; i++) {
          const tr = tris[i];
          const p = tr.pts;
          ctx.fillStyle = tr.col;
          ctx.strokeStyle = tr.col;
          ctx.lineWidth = 0.6;
          ctx.beginPath();
          ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(p[1].x, p[1].y); ctx.lineTo(p[2].x, p[2].y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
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
        // Authentic NeXTSTEP BackSpace.app: 3D Revolving Matte-Black Magnesium NeXT Cube + Display PostScript spline ribbons!
        clear(ctx, w, h, "#060608");
        const cx = w * 0.5, cy = h * 0.5;
        ctx.lineWidth = Math.max(1, u / 260);
        const badgeCols = ["#33cc66", "#ffcc22", "#ee4422", "#9944cc"];
        for (let r = 0; r < 4; r++) {
          ctx.strokeStyle = badgeCols[r];
          ctx.beginPath();
          for (let s = 0; s <= 28; s++) {
            const p = s / 28;
            const ang = t * 0.75 + r * (Math.PI * 0.5) + p * 3.6;
            const radX = u * (0.20 + p * 0.28);
            const radY = u * (0.10 + p * 0.18);
            const px = cx + Math.cos(ang) * radX;
            const py = cy + Math.sin(ang) * radY;
            s === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        const rx = t * 0.58, ry = t * 0.82;
        const sc = 1.08;
        const wv = CUBE_V.map(([vx, vy, vz]) => {
          const v = rotXY(vx * sc, vy * sc, vz * sc, rx, ry);
          return { wx: v.x, wy: v.y, wz: v.z, p: proj3(v.x, v.y, v.z, w, h, u * 0.92, 4.6) };
        });
        const faces = [];
        for (let fi = 0; fi < CUBE_F.length; fi++) {
          const f = CUBE_F[fi];
          const a = wv[f[0]], b = wv[f[1]], c = wv[f[2]], d = wv[f[3]];
          if (!a.p || !b.p || !c.p || !d.p) continue;
          const cross = (b.p.x - a.p.x) * (c.p.y - a.p.y) - (b.p.y - a.p.y) * (c.p.x - a.p.x);
          if (cross < 0) continue;
          const ux = b.wx - a.wx, uy = b.wy - a.wy, uz = b.wz - a.wz;
          const vx2 = c.wx - a.wx, vy2 = c.wy - a.wy, vz2 = c.wz - a.wz;
          faces.push({
            fi,
            z: (a.p.z + b.p.z + c.p.z + d.p.z) * 0.25,
            col: shadeFlatRGB([74, 78, 84], -(uy * vz2 - uz * vy2), -(uz * vx2 - ux * vz2), -(ux * vy2 - uy * vx2)),
            pts: [a.p, b.p, c.p, d.p]
          });
        }
        faces.sort((a, b) => b.z - a.z);
        for (let i = 0; i < faces.length; i++) {
          const fc = faces[i], p = fc.pts;
          ctx.fillStyle = fc.col;
          ctx.strokeStyle = "#9aa0a8";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(p[1].x, p[1].y);
          ctx.lineTo(p[2].x, p[2].y); ctx.lineTo(p[3].x, p[3].y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          if (fc.fi === 1) {
            const bx = (p[0].x + p[1].x + p[2].x + p[3].x) * 0.25;
            const by = (p[0].y + p[1].y + p[2].y + p[3].y) * 0.25;
            ctx.strokeStyle = "#111111";
            ctx.lineWidth = Math.max(1.5, u / 180);
            ctx.beginPath();
            ctx.moveTo(p[0].x * 0.7 + p[3].x * 0.3, p[0].y * 0.7 + p[3].y * 0.3);
            ctx.lineTo(p[1].x * 0.7 + p[2].x * 0.3, p[1].y * 0.7 + p[2].y * 0.3);
            ctx.stroke();
            const jSz = Math.max(3, Math.round(u * 0.024));
            ctx.fillStyle = "#33cc66"; ctx.fillRect(bx - jSz, by, jSz, jSz);
            ctx.fillStyle = "#ffcc22"; ctx.fillRect(bx, by, jSz, jSz);
            ctx.fillStyle = "#ee4422"; ctx.fillRect(bx - jSz, by + jSz, jSz, jSz);
            ctx.fillStyle = "#9944cc"; ctx.fillRect(bx, by + jSz, jSz, jSz);
          }
        }
        return true;
      }

      case "beos_teapot": {
        // Authentic BeOS R4/R5 OpenGL 3D Revolving Golden Utah Teapot (GL_FLAT Z-sorted lathed mesh!)
        clear(ctx, w, h, "#10243e");
        const rx = 0.36 + Math.sin(t * 0.55) * 0.24;
        const ry = t * 1.05;
        const fov = u * 1.18;
        const baseRGB = [235, 184, 52];
        const quads = [];
        for (let i = 0; i < TEAPOT_QUADS.length; i++) {
          const q = TEAPOT_QUADS[i];
          const w0 = rotXY(q[0][0], q[0][1], q[0][2], rx, ry);
          const w1 = rotXY(q[1][0], q[1][1], q[1][2], rx, ry);
          const w2 = rotXY(q[2][0], q[2][1], q[2][2], rx, ry);
          const w3 = rotXY(q[3][0], q[3][1], q[3][2], rx, ry);
          const p0 = proj3(w0.x, w0.y, w0.z, w, h, fov, 4.4);
          const p1 = proj3(w1.x, w1.y, w1.z, w, h, fov, 4.4);
          const p2 = proj3(w2.x, w2.y, w2.z, w, h, fov, 4.4);
          const p3 = proj3(w3.x, w3.y, w3.z, w, h, fov, 4.4);
          if (!p0 || !p1 || !p2 || !p3) continue;
          const ux = w1.x - w0.x, uy = w1.y - w0.y, uz = w1.z - w0.z;
          const vx = w2.x - w0.x, vy = w2.y - w0.y, vz = w2.z - w0.z;
          let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
          const cross2D = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
          if (cross2D > 0) { nx = -nx; ny = -ny; nz = -nz; }
          quads.push({
            z: (p0.z + p1.z + p2.z + p3.z) * 0.25,
            col: shadeFlatRGB(baseRGB, nx, ny, nz),
            pts: [p0, p1, p2, p3]
          });
        }
        quads.sort((a, b) => b.z - a.z);
        for (let i = 0; i < quads.length; i++) {
          const q = quads[i], p = q.pts;
          ctx.fillStyle = q.col;
          ctx.strokeStyle = q.col;
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(p[0].x, p[0].y); ctx.lineTo(p[1].x, p[1].y);
          ctx.lineTo(p[2].x, p[2].y); ctx.lineTo(p[3].x, p[3].y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        return true;
      }

      // ==================== COMMODORE 64 / AMIGA / ATARI ST ====================
      case "c64_10print": {
        // Authentic C64 40x25 PETSCII CHR$(205)/CHR$(206) 8x8 bitmap character grid inside VIC-II border
        clear(ctx, w, h, C64[14]);
        const pad = Math.max(8, Math.round(u * 0.06));
        const px = Math.max(1, Math.round((h - pad * 2) / 200));
        const cell = 8 * px;
        const cols = Math.max(8, Math.floor((w - pad * 2) / cell));
        const rows = Math.max(6, Math.floor((h - pad * 2) / cell));
        const ox = Math.floor((w - cols * cell) * 0.5);
        const oy = Math.floor((h - rows * cell) * 0.5);
        ctx.fillStyle = C64[6];
        ctx.fillRect(ox, oy, cols * cell, rows * cell);
        const scroll = Math.floor(t * 4);
        ctx.fillStyle = C64[14];
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const bit = hash(c * 17.3 + (r + scroll) * 41.7) > 0.5;
            const x0 = ox + c * cell, y0 = oy + r * cell;
            // Exact 8x8 2px-thick Commodore 64 PETSCII diagonal character ROM bitmap!
            for (let k = 0; k < 8; k++) {
              const gx = bit ? k : (7 - k);
              ctx.fillRect(x0 + gx * px, y0 + k * px, px * (gx < 7 ? 2 : 1), px);
              if (gx > 0 && !bit) ctx.fillRect(x0 + (gx - 1) * px, y0 + k * px, px, px);
            }
          }
        }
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
        clear(ctx, w, h, C64[6]);
        // Authentic VIC-II raster interrupt zone bars + multiplexed 24x21 hardware sprites!
        const px = Math.max(1, Math.round(u / 200));
        for (let z = 0; z < 4; z++) {
          ctx.fillStyle = C64[14];
          ctx.fillRect(0, Math.round(h * (0.22 + z * 0.2)), w, px);
        }
        const sprs = getC64Sprites();
        const hw = window.StarfieldVintageHW;
        for (let i = 0; i < 24; i++) {
          const x = Math.round(w * (0.5 + 0.42 * Math.sin(t * (0.9 + (i % 5) * 0.1) + i * 0.42)));
          const y = Math.round(h * (0.10 + 0.80 * (i / 24) + Math.cos(t * 2.2 + i * 0.5) * 0.05));
          if (sprs && hw) {
            hw.drawSprite(ctx, sprs[i % sprs.length], x, y, px, false);
          } else {
            ctx.fillStyle = C64[1 + (i % 15)];
            ctx.fillRect(x - 6, y - 6, 12, 12);
          }
        }
        return true;
      }

      case "amiga_guru": {
        // Authentic Amiga Kickstart Top-of-Screen Guru Meditation Alert (fits 100% inside 320..352px width!)
        clear(ctx, w, h, "#000000");
        const flash = Math.floor(t * 1.4) % 2 === 0;
        const px = Math.max(1, Math.floor(w / 320));
        const pad = 4 * px;
        const boxY = 4 * px;
        const boxH = Math.max(36 * px, Math.round(h * 0.22));
        if (flash) {
          ctx.fillStyle = "#ff0000";
          ctx.fillRect(pad, boxY, w - pad * 2, px * 3);
          ctx.fillRect(pad, boxY + boxH - px * 3, w - pad * 2, px * 3);
          ctx.fillRect(pad, boxY, px * 3, boxH);
          ctx.fillRect(w - pad - px * 3, boxY, px * 3, boxH);
        }
        const line1 = w < 368
          ? "Software Failure. Press left mouse."
          : "Software Failure.  Press left mouse button to continue.";
        const line2 = "Guru Meditation #80000004.0000AAC0";
        const fs = Math.max(8, Math.floor((w - pad * 4) / Math.max(36, line1.length)));
        if (isHD) ctx.font = `bold ${fs}px monospace`;
        drawRomOrFont(ctx, line1, Math.round(w * 0.5), Math.round(boxY + boxH * 0.36), fs, "#ff0000", "center", isHD);
        drawRomOrFont(ctx, line2, Math.round(w * 0.5), Math.round(boxY + boxH * 0.68), fs, "#ff0000", "center", isHD);
        return true;
      }

      case "amiga_vectorballs": {
        clear(ctx, w, h, "#000011");
        // Authentic Amiga Copper horizon bars (stepped 12-bit OCS scanlines, zero CSS alpha blur)
        const hzY = Math.round(h * 0.72);
        const copper = ["#111133", "#112255", "#223377", "#335599", "#223366", "#111133"];
        const bh = Math.max(2, Math.ceil((h - hzY) / copper.length));
        for (let c = 0; c < copper.length; c++) {
          ctx.fillStyle = copper[c];
          ctx.fillRect(0, hzY + c * bh, w, bh);
        }
        const balls = [];
        const morph = 0.5 + 0.5 * Math.sin(t * 0.65);
        let idx = 0;
        for (let x = -1; x <= 1; x++) {
          for (let y = -1; y <= 1; y++) {
            for (let z = -1; z <= 1; z++) {
              if (x === 0 && y === 0 && z === 0) continue;
              const l = Math.hypot(x, y, z) || 1;
              const sx = (x / l) * 1.48, sy = (y / l) * 1.48, sz = (z / l) * 1.48;
              const bx = x * (1 - morph) + sx * morph;
              const by = y * (1 - morph) + sy * morph;
              const bz = z * (1 - morph) + sz * morph;
              const r = rotXY(bx, by, bz, t * 0.85, t * 1.15);
              const p = proj3(r.x, r.y, r.z, w, h, u * 0.85, 4.4);
              if (p) balls.push({ p, cIdx: (Math.abs(x) + Math.abs(y) + Math.abs(z) + (idx++)) & 3 });
            }
          }
        }
        balls.sort((a, b) => b.p.z - a.p.z);
        const bobs = getAmigaBobSprites();
        const prev = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = false;
        for (let i = 0; i < balls.length; i++) {
          const { p, cIdx } = balls[i];
          const sz = Math.max(8, Math.round(p.s * 0.46));
          if (bobs && bobs[cIdx]?.canvas) {
            ctx.drawImage(bobs[cIdx].canvas, Math.round(p.x - sz * 0.5), Math.round(p.y - sz * 0.5), sz, sz);
          } else {
            ctx.fillStyle = "#55aaff";
            ctx.fillRect(Math.round(p.x - sz * 0.5), Math.round(p.y - sz * 0.5), sz, sz);
          }
        }
        ctx.imageSmoothingEnabled = prev;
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
        clear(ctx, w, h, "#000000");
        const bobs = getAmigaBobSprites();
        const hw = window.StarfieldVintageHW;
        const px = Math.max(1, Math.round(u / 200));
        const n = Math.max(24, Math.round(44 * dMul));
        for (let i = 0; i < n; i++) {
          const a = t * 1.7 + i * 0.16;
          const x = Math.round(w * 0.5 + Math.sin(a * 1.15) * w * 0.36);
          const y = Math.round(h * 0.5 + Math.sin(a * 1.85 + 0.5) * h * 0.36);
          if (bobs && hw) {
            hw.drawSprite(ctx, bobs[i & 3], x, y, px, false);
          } else {
            ctx.fillStyle = "#3388ff";
            ctx.fillRect(x - 6, y - 6, 12, 12);
          }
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
        const prevSmooth = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = Boolean(isHD);
        ctx.drawImage(c, 0, 0, w, h);
        ctx.imageSmoothingEnabled = prevSmooth;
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
        // Authentic Sinclair ZX Spectrum 32x24 8x8 ULA Attribute Clash:
        // Moving 1-bit pixel sprites overwrite the entire 8x8 attribute block's INK & PAPER colors!
        const cols = 32, rows = 24;
        const cw = w / cols, ch = h / rows;
        const movers = [
          { x: 16 + Math.sin(t * 1.35) * 11, y: 12 + Math.cos(t * 1.85) * 8, r: 3.6, ink: 6, paper: 1 },
          { x: 16 + Math.cos(t * 1.65 + 1.2) * 12, y: 12 + Math.sin(t * 1.15) * 8.5, r: 3.4, ink: 5, paper: 2 },
          { x: 16 + Math.sin(t * 0.95 + 2.5) * 10, y: 12 + Math.sin(t * 2.1) * 7.5, r: 3.2, ink: 4, paper: 3 }
        ];
        const pxW = cw / 8, pxH = ch / 8;
        for (let r = 0; r < rows; r++) {
          const isGround = r >= 20;
          for (let c = 0; c < cols; c++) {
            let ink = isGround ? 4 : (((c + r) & 1) ? 7 : 5);
            let paper = isGround ? ((c & 1) ? 0 : 1) : 0;
            for (let m = 0; m < movers.length; m++) {
              const mv = movers[m];
              const dx = (c + 0.5) - mv.x, dy = (r + 0.5) - mv.y;
              if (dx * dx + dy * dy <= (mv.r + 0.75) * (mv.r + 0.75)) {
                ink = mv.ink;
                paper = mv.paper;
              }
            }
            const x0 = Math.floor(c * cw), y0 = Math.floor(r * ch);
            const cellW = Math.ceil((c + 1) * cw) - x0, cellH = Math.ceil((r + 1) * ch) - y0;
            ctx.fillStyle = ZX[paper];
            ctx.fillRect(x0, y0, cellW, cellH);

            ctx.fillStyle = ZX[ink];
            if (isGround) {
              ctx.fillRect(x0, y0, cellW, Math.max(1, Math.round(pxH * 2)));
              if ((c + r) & 1) ctx.fillRect(x0 + Math.round(pxW * 2), y0 + Math.round(pxH * 4), Math.round(pxW * 4), Math.max(1, Math.round(pxH * 2)));
            } else if (((c * 7 + r * 13) % 11) === 0) {
              ctx.fillRect(x0 + Math.round(pxW * 3), y0 + Math.round(pxH * 3), Math.max(1, Math.round(pxW * 2)), Math.max(1, Math.round(pxH * 2)));
            }
            for (let m = 0; m < movers.length; m++) {
              const mv = movers[m];
              const dx = (c + 0.5) - mv.x, dy = (r + 0.5) - mv.y;
              if (dx * dx + dy * dy > (mv.r + 0.9) * (mv.r + 0.9)) continue;
              for (let py = 0; py < 8; py += 2) {
                for (let px = 0; px < 8; px += 2) {
                  const gx = c + (px + 1) / 8 - mv.x;
                  const gy = r + (py + 1) / 8 - mv.y;
                  const d2 = gx * gx + gy * gy;
                  if (d2 <= mv.r * mv.r && (((px >> 1) + (py >> 1)) & 1 || d2 > (mv.r - 1.1) * (mv.r - 1.1))) {
                    ctx.fillRect(
                      Math.round(c * cw + px * pxW),
                      Math.round(r * ch + py * pxH),
                      Math.max(1, Math.ceil(pxW * 2)),
                      Math.max(1, Math.ceil(pxH * 2))
                    );
                  }
                }
              }
            }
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
        // Authentic BBC Micro SAA5050 40x25 Mode 7 Teletext (CEEFAX P100) with live clock, 2x3 sixel banner & Fastext bar!
        clear(ctx, w, h, "#000000");
        const cols = 40, rows = 25;
        const cw = w / cols, ch = h / rows;
        const fs = Math.max(8, Math.floor(Math.min(cw * 1.1, ch * 0.92)));
        if (isHD) ctx.font = `bold ${fs}px monospace`;

        const pageNum = 100 + (Math.floor(t / 7) % 4);
        const clk = clockText || "19:54:32";
        drawRomOrFont(ctx, `P${pageNum} CEEFAX 1 ${pageNum}`, Math.round(cw), Math.round(ch * 0.7), fs, BBC[7], "left", isHD);
        drawRomOrFont(ctx, clk, Math.round(w - cw), Math.round(ch * 0.7), fs, BBC[3], "right", isHD);

        ctx.fillStyle = BBC[4];
        ctx.fillRect(Math.round(cw * 0.5), Math.round(ch * 1.3), Math.round(w - cw), Math.round(ch * 3.4));
        const sxW = Math.max(2, Math.floor(cw * 0.46)), sxH = Math.max(2, Math.floor(ch * 0.30));
        const banner = "BBC CEEFAX";
        const bSc = Math.max(1, Math.min(Math.floor((w * 0.62) / (banner.length * 8)), Math.round(ch * 2.1 / 8)));
        if (window.StarfieldVintageHW) {
          window.StarfieldVintageHW.drawBitmapText(ctx, banner, Math.round(cw * 1.8), Math.round(ch * 2.1), bSc, BBC[3], "left");
        } else {
          drawRomOrFont(ctx, banner, Math.round(cw * 1.8), Math.round(ch * 3.0), fs * 1.8, BBC[3], "left", true);
        }
        for (let s = 0; s < 6; s++) {
          const lit = ((Math.floor(t * 3) + s) % 6);
          ctx.fillStyle = lit < 2 ? BBC[6] : lit < 4 ? BBC[2] : BBC[3];
          ctx.fillRect(Math.round(w - cw * 8.2 + s * (sxW * 2 + 2)), Math.round(ch * 2.0), sxW * 2, sxH * 5);
        }

        ctx.fillStyle = BBC[3];
        ctx.fillRect(Math.round(cw), Math.round(ch * 5.2), Math.round(w - cw * 2), Math.max(2, sxH));

        const pages = [
          [BBC[6], "BBC MICRO SETS 2MHZ 6502 MARK", "102"],
          [BBC[7], "HOME MICROS TOP UK GAME CHARTS", "104"],
          [BBC[2], "FINANCE: FTSE 100 & STERLING", "200"],
          [BBC[3], "WEATHER: SUNNY ACROSS SOUTH", "400"],
          [BBC[6], "SCIENCE: TELETEXT SATELLITE", "152"],
          [BBC[7], "SPORT: GRAND PRIX QUALIFYING", "300"],
          [BBC[5], "TV: BBC1 / BBC2 EVENING GUIDE", "600"]
        ];
        const rot = Math.floor(t / 7) % pages.length;
        for (let i = 0; i < 6; i++) {
          const item = pages[(i + rot) % pages.length];
          const ry = Math.round(ch * (7.0 + i * 2.4));
          drawRomOrFont(ctx, item[1], Math.round(cw * 1.2), ry, fs, item[0], "left", isHD);
          drawRomOrFont(ctx, item[2], Math.round(w - cw * 1.2), ry, fs, BBC[3], "right", isHD);
        }

        ctx.fillStyle = BBC[6];
        ctx.fillRect(Math.round(cw), Math.round(ch * 21.8), Math.round(w - cw * 2), Math.max(1, sxH));
        const fastext = [
          ["NEWS", BBC[1], BBC[7]],
          ["SPORT", BBC[2], BBC[0]],
          ["WEATHER", BBC[3], BBC[0]],
          ["INDEX", BBC[6], BBC[0]]
        ];
        const fw = (w - cw * 2) / 4;
        for (let f = 0; f < 4; f++) {
          const fx = Math.round(cw + f * fw);
          ctx.fillStyle = fastext[f][1];
          ctx.fillRect(fx, Math.round(ch * 22.7), Math.floor(fw - 2), Math.round(ch * 1.6));
          drawRomOrFont(ctx, fastext[f][0], Math.round(fx + fw * 0.5), Math.round(ch * 23.5), fs, fastext[f][2], "center", isHD);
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
        const prevSmooth = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = Boolean(isHD);
        ctx.drawImage(c, 0, 0, w, h);
        ctx.imageSmoothingEnabled = prevSmooth;
        return true;
      }

      case "x68k_cybergrid": {
        // Sharp X68000 stepped raster bands + sliced pixel outrun sun (zero CSS linear gradients)
        const skyBands = ["#100020","#1b0030","#280240","#380448","#4a064e","#5c0850"];
        const hz = Math.round(h * 0.56);
        const bh = Math.ceil(hz / skyBands.length);
        for (let i = 0; i < skyBands.length; i++) {
          ctx.fillStyle = skyBands[i];
          ctx.fillRect(0, i * bh, w, bh);
        }
        ctx.fillStyle = "#080016";
        ctx.fillRect(0, hz, w, h - hz);
        const sr = Math.round(u * 0.22), sx = Math.round(w * 0.5), sy = Math.round(h * 0.44);
        const sunCols = ["#ffee44","#ffcc33","#ff9933","#ff6655","#ff3377","#dd1177"];
        const px = Math.max(1, Math.round(u / 240));
        for (let dy = -sr; dy <= sr; dy += px) {
          if (dy > 0 && ((dy / (px * 4)) | 0) % 2 === 1) continue;
          const span = Math.round(Math.sqrt(Math.max(0, sr * sr - dy * dy)));
          const ci = Math.min(5, Math.max(0, Math.floor(((dy + sr) / (2 * sr)) * 6)));
          ctx.fillStyle = sunCols[ci];
          ctx.fillRect(sx - span, sy + dy, span * 2, px);
        }
        ctx.strokeStyle = "#ff44dd"; ctx.lineWidth = px;
        for (let i = -8; i <= 8; i++) {
          ctx.beginPath(); ctx.moveTo(Math.round(w * 0.5 + i * w * 0.04), hz); ctx.lineTo(Math.round(w * 0.5 + i * w * 0.22), h); ctx.stroke();
        }
        ctx.strokeStyle = "#44ffff";
        for (let r = 0; r < 10; r++) {
          const p = ((r / 10) + t * 0.65) % 1;
          const y = Math.round(hz + p * p * (h - hz));
          ctx.fillStyle = "#44ffff";
          ctx.fillRect(0, y, w, px);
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
        // Authentic NEC PC-9801 uPD7220 GDC Half-Width Katakana & Kanji Matrix Rain (8x8 pixel glyphs!)
        clear(ctx, w, h, "#020802");
        const px = Math.max(1, Math.round(u / 200));
        const cell = 10 * px;
        const cols = Math.max(12, Math.floor(w / cell));
        const rows = Math.max(10, Math.floor(h / cell));
        // 16 authentic 8x8 JIS half-width Katakana bitmaps (ｱ ｲ ｳ ｴ ｵ ｶ ｷ ｸ ｹ ｺ ｻ ｼ ｽ ｾ ｿ ﾀ)
        const KANA = [
          [0xfe,0x04,0x08,0x10,0x10,0x10,0x20,0x00], [0x04,0x0c,0x1c,0x34,0x64,0x04,0x04,0x00],
          [0x10,0x10,0x7e,0x42,0x02,0x04,0x18,0x00], [0x00,0x7e,0x10,0x10,0x10,0x10,0xff,0x00],
          [0x08,0x7e,0x08,0x18,0x28,0x48,0x18,0x00], [0x20,0xfe,0x22,0x22,0x42,0x42,0x8c,0x00],
          [0x10,0x7c,0x10,0xfe,0x10,0x08,0x08,0x00], [0x18,0x24,0x42,0x04,0x08,0x10,0x60,0x00],
          [0x40,0x7e,0x48,0x88,0x08,0x10,0x60,0x00], [0x00,0x7e,0x02,0x02,0x02,0x02,0x7e,0x00],
          [0x48,0xfe,0x48,0x48,0x48,0x08,0x30,0x00], [0x62,0x02,0x64,0x04,0x08,0x10,0x60,0x00],
          [0x00,0x7c,0x04,0x08,0x18,0x24,0xc2,0x00], [0x20,0xfe,0x22,0x24,0x20,0x20,0x1e,0x00],
          [0x42,0x22,0x04,0x04,0x08,0x10,0x60,0x00], [0x3c,0x44,0x54,0x08,0x10,0x20,0xc0,0x00],
        ];
        for (let c = 0; c < cols; c++) {
          const yHead = ((t * (4 + hash(c) * 6) + hash(c * 4.9) * 24) % (rows + 10)) - 2;
          const x0 = Math.round(c * (w / cols) + px);
          for (let k = 0; k < 9; k++) {
            const rIdx = Math.floor(yHead) - k;
            if (rIdx < 0 || rIdx >= rows) continue;
            const y0 = rIdx * cell;
            const glyph = KANA[(c * 7 + rIdx * 3 + (k === 0 ? (t * 10) | 0 : 0)) & 15];
            ctx.fillStyle = k === 0 ? "#ffffaa" : k < 3 ? "#55ff66" : k < 6 ? "#11aa33" : "#084418";
            for (let gy = 0; gy < 7; gy++) {
              const bits = glyph[gy];
              if (!bits) continue;
              for (let gx = 0; gx < 8; gx++) {
                if (bits & (128 >> gx)) ctx.fillRect(x0 + gx * px, y0 + gy * px, px, px);
              }
            }
          }
        }
        return true;
      }

      case "msx_sprites": {
        // Authentic MSX2 Yamaha V9938 16x16 Hardware Sprites (Konami Vic Viper, TwinBee Bell & Alien Wave!)
        clear(ctx, w, h, "#000000");
        const px = Math.max(1, Math.round(u / 212));
        for (let i = 0; i < 42; i++) {
          const sx = Math.round(((hash(i * 3.7) - t * (0.14 + (i % 3) * 0.09)) % 1 + 1) % 1 * w);
          const sy = Math.round(hash(i * 9.1) * h);
          ctx.fillStyle = i % 3 === 0 ? "#ffffff" : "#5455ed";
          ctx.fillRect(sx, sy, px, px);
        }
        const hw = window.StarfieldVintageHW;
        if (!draw._msxSpr && hw && hw.compileSprite) {
          const VIPER = [
            ".......BB.......",
            "......BWWB......",
            "....BBWWWWBB....",
            "..BBWWCCCCWWBB..",
            ".BWWWWCCCCWWWWB.",
            "BWWWWWWWWWWWWWWB",
            "RRWWWWBBBBWWWWRR",
            "OOOO..BBBB..OOOO",
            "......B..B......"
          ];
          const ALIEN = [
            "...GGGG..GGGG...",
            "..GGGGGGGGGGGG..",
            ".GGGWWGGGGWWGGG.",
            "GGGGKKGGGGKKGGGG",
            "GGGGGGGGGGGGGGGG",
            ".GG.GGGGGGGG.GG.",
            "GG..GG....GG..GG",
            "...GG......GG..."
          ];
          const BELL = [
            ".....YYYYYY.....",
            "...YYYYWWYYYY...",
            "..YYYWWYYYYYYY..",
            "..YYYYYYYYYYYY..",
            ".YYYYYYYYYYYYYY.",
            ".YYYYYYYYYYYYYY.",
            "WWWWWWWWWWWWWWWW",
            "......OOOO......"
          ];
          draw._msxSpr = [
            hw.compileSprite(VIPER, { B: "#5455ed", W: "#ffffff", C: "#42ebf5", R: "#fc5554", O: "#e6ce80" }),
            hw.compileSprite(ALIEN, { G: "#5edc78", W: "#ffffff", K: "#000000" }),
            hw.compileSprite(ALIEN, { G: "#c95bba", W: "#ffffff", K: "#000000" }),
            hw.compileSprite(BELL,  { Y: "#e6ce80", W: "#ffffff", O: "#fc5554" }),
          ];
        }
        const msx = draw._msxSpr;
        if (msx && hw) {
          // Player Vic Viper + 2 glowing Option orbs on left
          const py = Math.round(h * (0.5 + 0.28 * Math.sin(t * 1.9)));
          const px0 = Math.round(w * 0.18);
          hw.drawSprite(ctx, msx[0], px0, py, px * 2, false);
          for (let k = 1; k <= 2; k++) {
            const oy = Math.round(h * (0.5 + 0.28 * Math.sin(t * 1.9 - k * 0.45)));
            ctx.fillStyle = "#ff7978";
            ctx.fillRect(px0 - k * px * 14 - px * 4, oy - px * 2, px * 7, px * 5);
            ctx.fillStyle = "#e6ce80";
            ctx.fillRect(px0 - k * px * 14 - px * 2, oy - px, px * 3, px * 3);
          }
          // Twin laser bolts
          ctx.fillStyle = "#42ebf5";
          for (let b = 0; b < 3; b++) {
            const lx = Math.round(px0 + px * 18 + ((t * 2.4 + b * 0.33) % 1) * (w * 0.75));
            ctx.fillRect(lx, py - px, px * 10, px * 2);
          }
          // Sine-wave alien formation + TwinBee powerup bells
          for (let r = 0; r < 4; r++) {
            for (let i = 0; i < 6; i++) {
              const x = Math.round(((i / 6 + 0.32 - t * 0.11 * (r % 2 ? 0.8 : 1.1)) % 1 + 1) % 1 * (w * 0.68) + w * 0.30);
              const y = Math.round(h * (0.18 + r * 0.21) + Math.sin(t * 3.2 + i * 0.7 + r) * h * 0.06);
              const spr = (i === 5 && r % 2 === 0) ? msx[3] : msx[1 + (r & 1)];
              hw.drawSprite(ctx, spr, x, y, px, false);
            }
          }
        }
        return true;
      }

      case "msx_city": {
        // MSX2 V9938 16-color stepped night sky bands (zero CSS linear gradients)
        const bands = ["#000000", "#000033", "#222266", "#5455ed"];
        const bh = Math.ceil((h * 0.78) / bands.length);
        for (let b = 0; b < bands.length; b++) {
          ctx.fillStyle = bands[b];
          ctx.fillRect(0, b * bh, w, bh);
        }
        ctx.fillStyle = "#000000";
        ctx.fillRect(0, Math.round(h * 0.78), w, h);
        const px = Math.max(1, Math.round(u / 212));
        const scroll = Math.round(t * 48);
        const bw = Math.max(18, Math.round(w / 14));
        for (let i = -1; i < 16; i++) {
          const idx = Math.floor(scroll / bw) + i;
          const x = Math.round(i * bw - (scroll % bw));
          const bldH = Math.round(h * (0.18 + hash(idx * 5.7) * 0.36));
          ctx.fillStyle = "#000000"; ctx.fillRect(x, h - bldH, bw - px * 2, bldH);
          ctx.fillStyle = "#e6ce80";
          for (let wy = h - bldH + px * 4; wy < h - px * 4; wy += px * 6) {
            if (hash(idx * 17 + wy) > 0.35) ctx.fillRect(x + px * 3, wy, px * 3, px * 3);
            if (hash(idx * 23 + wy) > 0.45) ctx.fillRect(x + bw - px * 8, wy, px * 3, px * 3);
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

  window.StarfieldThirdParty = { LIST, draw, getADSprites };
})();

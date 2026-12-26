/* Starfield — 5 Win95 OpenGL 3D (2D fallbacks) + 50 Classic 1991–1998 screensaver renderers
 * Note: 5 Win95 3D modes render in hardware WebGL via gl-win95.js, and 13 pixel-shader/demoscene
 * modes render via classics-hd.js; all remaining 37 classic modes render here with authentic
 * 1990s physics, precomputed strange attractors, persistent arcade simulations, and 60fps pacing.
 */
(function () {
  "use strict";

  const LIST = [
    // Win95 OpenGL 3D (5)
    { id: "pipes3d", label: "3D Pipes", pack: "Win95 3D" },
    { id: "maze3d", label: "3D Maze", pack: "Win95 3D" },
    { id: "flowerbox3d", label: "3D FlowerBox", pack: "Win95 3D" },
    { id: "flyingobjects3d", label: "3D Flying Objects", pack: "Win95 3D" },
    { id: "text3d", label: "3D Text", pack: "Win95 3D" },
    // 1991-1998 Classics (50)
    { id: "bezier", label: "Bezier", pack: "90s Classics" },
    { id: "marquee", label: "Marquee", pack: "90s Classics" },
    { id: "fishtank", label: "Fish Tank", pack: "90s Classics" },
    { id: "moire", label: "Moire", pack: "90s Classics" },
    { id: "kaleidoscope", label: "Kaleidoscope", pack: "90s Classics" },
    { id: "life", label: "Game of Life", pack: "90s Classics" },
    { id: "plasma", label: "Plasma", pack: "90s Classics" },
    { id: "fireworks", label: "Fireworks", pack: "90s Classics" },
    { id: "tunnel3d", label: "3D Tunnel", pack: "90s Classics" },
    { id: "lissajous", label: "Lissajous", pack: "90s Classics" },
    { id: "fire", label: "Fire", pack: "90s Classics" },
    { id: "rain", label: "Rain", pack: "90s Classics" },
    { id: "snowfall", label: "Snowfall", pack: "90s Classics" },
    { id: "lightning", label: "Lightning", pack: "90s Classics" },
    { id: "spirograph", label: "Spirograph", pack: "90s Classics" },
    { id: "radar", label: "Radar", pack: "90s Classics" },
    { id: "bouncingclock", label: "Bouncing Clock", pack: "90s Classics" },
    { id: "rasterbars", label: "Raster Bars", pack: "90s Classics" },
    { id: "ribbons", label: "Ribbons", pack: "90s Classics" },
    { id: "spiral", label: "Spiral", pack: "90s Classics" },
    { id: "swirl", label: "Swirl", pack: "90s Classics" },
    { id: "waves", label: "Waves", pack: "90s Classics" },
    { id: "checkerboard", label: "Checkerboard", pack: "90s Classics" },
    { id: "gridflight", label: "Grid Flight", pack: "90s Classics" },
    { id: "starburst", label: "Starburst", pack: "90s Classics" },
    { id: "metaballs", label: "Metaballs", pack: "90s Classics" },
    { id: "julia", label: "Julia", pack: "90s Classics" },
    { id: "mandelbrot", label: "Mandelbrot", pack: "90s Classics" },
    { id: "sierpinski", label: "Sierpinski", pack: "90s Classics" },
    { id: "dragoncurve", label: "Dragon Curve", pack: "90s Classics" },
    { id: "fractaltree", label: "Fractal Tree", pack: "90s Classics" },
    { id: "kochsnowflake", label: "Koch Snowflake", pack: "90s Classics" },
    { id: "hopalong", label: "Hopalong", pack: "90s Classics" },
    { id: "lorenz", label: "Lorenz", pack: "90s Classics" },
    { id: "rossler", label: "Rossler", pack: "90s Classics" },
    { id: "harmonograph", label: "Harmonograph", pack: "90s Classics" },
    { id: "pendulumwave", label: "Pendulum Wave", pack: "90s Classics" },
    { id: "orbits", label: "Orbits", pack: "90s Classics" },
    { id: "helix", label: "Helix", pack: "90s Classics" },
    { id: "cubefield", label: "Cube Field", pack: "90s Classics" },
    { id: "cityskyline", label: "City Skyline", pack: "90s Classics" },
    { id: "raindropsglass", label: "Window Rain", pack: "90s Classics" },
    { id: "bounceball", label: "Bounce Ball", pack: "90s Classics" },
    { id: "breakout", label: "Breakout", pack: "90s Classics" },
    { id: "pong", label: "Pong", pack: "90s Classics" },
    { id: "snake", label: "Snake", pack: "90s Classics" },
    { id: "langtonsant", label: "Langton's Ant", pack: "90s Classics" },
    { id: "circuit", label: "Circuit", pack: "90s Classics" },
    { id: "sonar", label: "Sonar", pack: "90s Classics" },
    { id: "tvstatic", label: "TV Static", pack: "90s Classics" }
  ];

  const ACCENTS = {
    ega: [[64,234,245],[245,82,76],[76,240,102],[250,230,71],[242,92,242],[107,158,255]],
    amber: [[255,199,56],[224,138,15],[255,224,117],[189,107,10],[245,168,36],[148,82,5]],
    phosphor: [[102,255,115],[46,199,66],[179,255,184],[26,148,46],[71,230,92],[20,107,31]],
    mono: [[255,255,255],[209,209,209],[173,173,173],[235,235,235],[138,138,138],[194,194,194]]
  };

  function shaded(palKey, idx, intensity, alpha) {
    const arr = ACCENTS[palKey] || ACCENTS.ega;
    const b = arr[((idx % arr.length) + arr.length) % arr.length];
    const k = Math.max(0.12, Math.min(1.2, intensity));
    const r = Math.min(255, Math.max(0, Math.round(b[0] * k)));
    const g = Math.min(255, Math.max(0, Math.round(b[1] * k)));
    const bl = Math.min(255, Math.max(0, Math.round(b[2] * k)));
    return alpha === undefined ? `rgb(${r},${g},${bl})` : `rgba(${r},${g},${bl},${alpha.toFixed(3)})`;
  }

  function mix(a, b, f) {
    return `rgb(${Math.round(a[0]+(b[0]-a[0])*f)},${Math.round(a[1]+(b[1]-a[1])*f)},${Math.round(a[2]+(b[2]-a[2])*f)})`;
  }

  function ramp(palKey, t) {
    const v = Math.max(0, Math.min(1, t));
    if (palKey === "ega") {
      if (v < 0.25) return mix([10,16,90],[0,132,245], v * 4);
      if (v < 0.5) return mix([0,132,245],[44,238,175], (v - 0.25) * 4);
      if (v < 0.75) return mix([44,238,175],[255,192,38], (v - 0.5) * 4);
      return mix([255,192,38],[255,72,120], (v - 0.75) * 4);
    }
    if (palKey === "amber") return mix([36,15,0],[255,224,122], v * v * 0.35 + v * 0.65);
    if (palKey === "phosphor") return mix([3,26,5],[199,255,204], v * v * 0.35 + v * 0.65);
    const g = Math.round((0.08 + v * 0.92) * 255);
    return `rgb(${g},${g},${g})`;
  }

  function hueColor(palKey, deg, lum = 60, alpha) {
    if (palKey !== "ega") {
      const f = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin((deg * Math.PI) / 180));
      return shaded(palKey, 0, f, alpha);
    }
    const h = ((Math.round(deg) % 360) + 360) % 360;
    return alpha === undefined ? `hsl(${h}, 92%, ${lum}%)` : `hsla(${h}, 92%, ${lum}%, ${alpha.toFixed(3)})`;
  }

  function tri(v) {
    const m = ((v % 2) + 2) % 2;
    return m <= 1 ? m : 2 - m;
  }

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function fillPoly(ctx, pts, color, stroke) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // -------- Crisp 7-Segment LED Digit Renderer (for Bouncing Clock, Pong, Breakout) --------
  // Bitmask order: 0=top, 1=topRight, 2=botRight, 3=bottom, 4=botLeft, 5=topLeft, 6=middle
  const SEG7 = {
    "0": 0x3F, "1": 0x06, "2": 0x5B, "3": 0x4F, "4": 0x66,
    "5": 0x6D, "6": 0x7D, "7": 0x07, "8": 0x7F, "9": 0x6F, "-": 0x40
  };

  function draw7SegDigit(ctx, ch, x, y, dw, dh, litCol, ghostCol) {
    const mask = SEG7[ch];
    if (mask === undefined) return;
    const t = Math.max(1.5, dw * 0.17);
    const hh = dh * 0.5;
    const segs = [
      [x + t*0.5, y, dw - t, t],                 // 0 top
      [x + dw - t, y + t*0.5, t, hh - t*0.75],   // 1 top-right
      [x + dw - t, y + hh + t*0.25, t, hh - t*0.75], // 2 bot-right
      [x + t*0.5, y + dh - t, dw - t, t],        // 3 bottom
      [x, y + hh + t*0.25, t, hh - t*0.75],      // 4 bot-left
      [x, y + t*0.5, t, hh - t*0.75],            // 5 top-left
      [x + t*0.5, y + hh - t*0.5, dw - t, t]     // 6 middle
    ];
    for (let i = 0; i < 7; i++) {
      const on = ((mask >> i) & 1) !== 0;
      if (!on && !ghostCol) continue;
      ctx.fillStyle = on ? litCol : ghostCol;
      const s = segs[i];
      ctx.fillRect(s[0], s[1], s[2], s[3]);
    }
  }

  function draw7SegString(ctx, str, x0, y0, dw, dh, gap, litCol, ghostCol) {
    let cx = x0;
    const t = Math.max(1.8, dw * 0.18);
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === ":") {
        ctx.fillStyle = litCol;
        ctx.fillRect(cx + gap * 0.3, y0 + dh * 0.28 - t * 0.5, t, t);
        ctx.fillRect(cx + gap * 0.3, y0 + dh * 0.72 - t * 0.5, t, t);
        cx += t + gap * 1.1;
      } else if (ch === " ") {
        cx += dw * 0.65 + gap;
      } else {
        draw7SegDigit(ctx, ch, cx, y0, dw, dh, litCol, ghostCol);
        cx += dw + gap;
      }
    }
  }

  function measure7SegString(str, dw, gap) {
    const t = Math.max(1.8, dw * 0.18);
    let w = 0;
    for (let i = 0; i < str.length; i++) {
      if (str[i] === ":") w += t + gap * 1.1;
      else if (str[i] === " ") w += dw * 0.65 + gap;
      else w += dw + gap;
    }
    return Math.max(0, w - gap);
  }

  // -------- Precomputed Strange Attractors & Fractals (Zero ODE/recursion overhead per frame!) --------
  const LORENZ_PTS = (() => {
    const N = 3200;
    const arr = new Float32Array(N * 3);
    let x = 0.1, y = 0.0, z = 0.0;
    const dt = 0.0065;
    // Warmup 250 steps onto attractor manifold so there is no stray line from origin
    for (let i = 0; i < 250; i++) {
      const dx = 10 * (y - x), dy = x * (28 - z) - y, dz = x * y - (8 / 3) * z;
      x += dx * dt; y += dy * dt; z += dz * dt;
    }
    for (let i = 0; i < N; i++) {
      const dx = 10 * (y - x), dy = x * (28 - z) - y, dz = x * y - (8 / 3) * z;
      x += dx * dt; y += dy * dt; z += dz * dt;
      arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z - 25.0;
    }
    return arr;
  })();

  const ROSSLER_PTS = (() => {
    const N = 3200;
    const arr = new Float32Array(N * 3);
    let x = 0.1, y = 0.0, z = 0.0;
    const dt = 0.028;
    for (let i = 0; i < 350; i++) {
      const dx = -y - z, dy = x + 0.2 * y, dz = 0.2 + z * (x - 5.7);
      x += dx * dt; y += dy * dt; z += dz * dt;
    }
    for (let i = 0; i < N; i++) {
      const dx = -y - z, dy = x + 0.2 * y, dz = 0.2 + z * (x - 5.7);
      x += dx * dt; y += dy * dt; z += dz * dt;
      arr[i * 3] = x; arr[i * 3 + 1] = y; arr[i * 3 + 2] = z - 5.0;
    }
    return arr;
  })();

  // Precomputed Order-11 Heighway Dragon Curve normalized to [-0.5, 0.5] bounding box!
  const DRAGON_DATA = (() => {
    let turns = [];
    for (let ord = 0; ord < 11; ord++) {
      const rev = new Array(turns.length);
      for (let i = 0; i < turns.length; i++) rev[i] = !turns[turns.length - 1 - i];
      turns = turns.concat([true], rev);
    }
    const nPts = turns.length + 2;
    const xs = new Float32Array(nPts), ys = new Float32Array(nPts);
    let x = 0, y = 0, d = 0;
    const dx = [1, 0, -1, 0], dy = [0, 1, 0, -1];
    xs[0] = 0; ys[0] = 0;
    let minX = 0, maxX = 0, minY = 0, maxY = 0;
    for (let i = 0; i <= turns.length; i++) {
      x += dx[d]; y += dy[d];
      xs[i + 1] = x; ys[i + 1] = y;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (i < turns.length) d = (d + (turns[i] ? 1 : 3)) & 3;
    }
    const span = Math.max(maxX - minX, maxY - minY) || 1;
    const midX = (minX + maxX) * 0.5, midY = (minY + maxY) * 0.5;
    for (let i = 0; i < nPts; i++) {
      xs[i] = (xs[i] - midX) / span;
      ys[i] = (ys[i] - midY) / span;
    }
    return { xs, ys, nPts };
  })();

  // Precomputed Order-4 Koch Snowflake unit vertices
  const KOCH_PTS = (() => {
    let pts = [0, 1, 2].map((i) => ({
      x: Math.cos(-Math.PI * 0.5 + (i * Math.PI * 2) / 3),
      y: Math.sin(-Math.PI * 0.5 + (i * Math.PI * 2) / 3)
    }));
    for (let it = 0; it < 4; it++) {
      const nx = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i], b = pts[(i + 1) % pts.length];
        const p1 = { x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 };
        const p3 = { x: a.x + ((b.x - a.x) * 2) / 3, y: a.y + ((b.y - a.y) * 2) / 3 };
        const dx = p3.x - p1.x, dy = p3.y - p1.y;
        nx.push(a, p1, { x: p1.x + dx * 0.5 + dy * 0.866025, y: p1.y + dy * 0.5 - dx * 0.866025 }, p3);
      }
      pts = nx;
    }
    return pts;
  })();

  // Precomputed Barry Martin Fractint Hopalong Orbital Presets (4500 points each!)
  const HOPALONG_PRESETS = [
    { a: 0.4,  b: 1.0,  c: 0.0 },
    { a: -1.1, b: 0.35, c: -0.2 },
    { a: 2.1,  b: 0.42, c: 0.8 },
    { a: -0.64, b: 0.78, c: 0.15 },
    { a: 0.82, b: 1.25, c: -0.45 }
  ].map(({ a, b, c }) => {
    const N = 4200;
    const xs = new Float32Array(N), ys = new Float32Array(N);
    let x = 0.0, y = 0.0, maxR = 0.01;
    for (let i = 0; i < N; i++) {
      const nx = y - (x < 0 ? -1 : 1) * Math.sqrt(Math.abs(b * x - c));
      const ny = a - x;
      x = nx; y = ny;
      xs[i] = x; ys[i] = y;
      const r = Math.max(Math.abs(x), Math.abs(y));
      if (r > maxR) maxR = r;
    }
    const inv = 0.45 / maxR;
    for (let i = 0; i < N; i++) { xs[i] *= inv; ys[i] *= inv; }
    return { xs, ys, N };
  });

  // Precomputed 3D Fireworks unit sphere burst vectors
  const FIREWORK_DIRS = (() => {
    const r = rng(0x1995F12E);
    const dirs = [];
    for (let i = 0; i < 64; i++) {
      const u = r() * 2 - 1;
      const th = r() * Math.PI * 2;
      const s = Math.sqrt(Math.max(0, 1 - u * u));
      const rad = 0.72 + r() * 0.38;
      dirs.push({ x: s * Math.cos(th) * rad, y: s * Math.sin(th) * rad, z: u * rad, tw: r() });
    }
    return dirs;
  })();

  // Precomputed PCB Circuit Board Layout (IC packages + orthogonal/45-deg traces + vias!)
  const PCB_LAYOUT = (() => {
    const r = rng(0x1996CECB);
    const chips = [
      { x: 0.24, y: 0.30, w: 0.13, h: 0.18, qfp: true, label: "i486DX2" },
      { x: 0.66, y: 0.28, w: 0.15, h: 0.10, qfp: false, label: "ROM BIOS" },
      { x: 0.34, y: 0.70, w: 0.14, h: 0.09, qfp: false, label: "VGA DAC" },
      { x: 0.72, y: 0.66, w: 0.12, h: 0.16, qfp: true, label: "FPU 387" }
    ];
    const traces = [];
    for (let i = 0; i < 36; i++) {
      const cA = chips[i % chips.length];
      let x = cA.x + (r() - 0.5) * cA.w;
      let y = cA.y + (r() < 0.5 ? -0.52 : 0.52) * cA.h;
      const pts = [{ x, y }];
      let dir = r() < 0.5 ? 0 : 2;
      const segs = 3 + Math.floor(r() * 4);
      for (let s = 0; s < segs; s++) {
        const len = 0.05 + r() * 0.15;
        if (s % 2 === 1 && r() < 0.55) {
          // 45-degree PCB miter jog
          const jog = 0.035 + r() * 0.045;
          x += (r() < 0.5 ? -1 : 1) * jog;
          y += (r() < 0.5 ? -1 : 1) * jog;
        } else if (dir === 0) {
          x += (r() < 0.5 ? -1 : 1) * len;
          dir = 2;
        } else {
          y += (r() < 0.5 ? -1 : 1) * len;
          dir = 0;
        }
        x = Math.max(0.05, Math.min(0.95, x));
        y = Math.max(0.06, Math.min(0.94, y));
        pts.push({ x, y });
      }
      traces.push({ pts, speed: 0.25 + r() * 0.4, phase: r(), bus: i % 5 === 0 });
    }
    return { chips, traces };
  })();

  // -------- Persistent Arcade & Cellular Automaton State (60Hz fixed-timestep!) --------
  // 1. Atari Pong State
  const pong = {
    tick: -1,
    bx: 0.5, by: 0.5, vx: 0.0095, vy: 0.0068,
    pL: 0.5, pR: 0.5, scoreL: 0, scoreR: 0
  };
  function stepPongOnce() {
    pong.bx += pong.vx;
    pong.by += pong.vy;
    if (pong.by < 0.05) { pong.by = 0.05; pong.vy = Math.abs(pong.vy); }
    if (pong.by > 0.95) { pong.by = 0.95; pong.vy = -Math.abs(pong.vy); }

    // Smooth autonomous AI paddles (incoming side tracks keenly; opposite side drifts back toward center)
    const targetL = pong.vx < 0 ? pong.by : 0.5;
    const targetR = pong.vx > 0 ? pong.by : 0.5;
    pong.pL += Math.max(-0.012, Math.min(0.012, (targetL - pong.pL) * 0.16));
    pong.pR += Math.max(-0.012, Math.min(0.012, (targetR - pong.pR) * 0.16));
    pong.pL = Math.max(0.12, Math.min(0.88, pong.pL));
    pong.pR = Math.max(0.12, Math.min(0.88, pong.pR));

    // Left paddle collision at x = 0.065
    if (pong.vx < 0 && pong.bx <= 0.072 && pong.bx >= 0.045 && Math.abs(pong.by - pong.pL) <= 0.115) {
      pong.bx = 0.072;
      pong.vx = Math.min(0.0145, Math.abs(pong.vx) * 1.02);
      pong.vy = Math.max(-0.012, Math.min(0.012, pong.vy + (pong.by - pong.pL) * 0.06));
    }
    // Right paddle collision at x = 0.935
    if (pong.vx > 0 && pong.bx >= 0.928 && pong.bx <= 0.955 && Math.abs(pong.by - pong.pR) <= 0.115) {
      pong.bx = 0.928;
      pong.vx = -Math.min(0.0145, Math.abs(pong.vx) * 1.02);
      pong.vy = Math.max(-0.012, Math.min(0.012, pong.vy + (pong.by - pong.pR) * 0.06));
    }
    // Scoring
    if (pong.bx < 0.0) {
      pong.scoreR = (pong.scoreR + 1) % 12;
      pong.bx = 0.5; pong.by = 0.5; pong.vx = 0.0095; pong.vy = (pong.scoreR % 2 ? 1 : -1) * 0.0065;
    } else if (pong.bx > 1.0) {
      pong.scoreL = (pong.scoreL + 1) % 12;
      pong.bx = 0.5; pong.by = 0.5; pong.vx = -0.0095; pong.vy = (pong.scoreL % 2 ? -1 : 1) * 0.0065;
    }
  }

  // 2. Atari Breakout State
  const BR_COLS = 11, BR_ROWS = 6;
  const breakout = {
    tick: -1,
    bricks: new Uint8Array(BR_COLS * BR_ROWS).fill(1),
    alive: BR_COLS * BR_ROWS,
    bx: 0.5, by: 0.62, vx: 0.0072, vy: -0.0092,
    px: 0.5, score: 0
  };
  function resetBreakoutBricks() {
    breakout.bricks.fill(1);
    breakout.alive = BR_COLS * BR_ROWS;
    breakout.bx = 0.5; breakout.by = 0.65;
    breakout.vx = 0.0074; breakout.vy = -0.0094;
  }
  function stepBreakoutOnce() {
    if (breakout.alive <= 0) resetBreakoutBricks();
    breakout.bx += breakout.vx;
    breakout.by += breakout.vy;
    if (breakout.bx < 0.025) { breakout.bx = 0.025; breakout.vx = Math.abs(breakout.vx); }
    if (breakout.bx > 0.975) { breakout.bx = 0.975; breakout.vx = -Math.abs(breakout.vx); }
    if (breakout.by < 0.11)  { breakout.by = 0.11;  breakout.vy = Math.abs(breakout.vy); }

    // Paddle tracks ball with slight offset so shots angle into remaining columns
    const aimOff = Math.sin(breakout.tick * 0.03) * 0.035;
    breakout.px += (breakout.bx + aimOff - breakout.px) * 0.26;
    breakout.px = Math.max(0.09, Math.min(0.91, breakout.px));

    // Paddle bounce at y = 0.90
    if (breakout.vy > 0 && breakout.by >= 0.885 && breakout.by <= 0.93) {
      if (Math.abs(breakout.bx - breakout.px) <= 0.10) {
        breakout.by = 0.885;
        breakout.vy = -Math.abs(breakout.vy);
        breakout.vx = Math.max(-0.011, Math.min(0.011, breakout.vx + (breakout.bx - breakout.px) * 0.08));
        if (Math.abs(breakout.vx) < 0.003) breakout.vx = breakout.vx < 0 ? -0.004 : 0.004;
      }
    }
    if (breakout.by > 0.98) {
      breakout.bx = breakout.px; breakout.by = 0.86; breakout.vy = -0.0094;
    }

    // Brick grid occupies x in [0.04..0.96], y in [0.15..0.45]
    if (breakout.by >= 0.14 && breakout.by <= 0.46) {
      const col = Math.floor(((breakout.bx - 0.04) / 0.92) * BR_COLS);
      const row = Math.floor(((breakout.by - 0.15) / 0.30) * BR_ROWS);
      if (col >= 0 && col < BR_COLS && row >= 0 && row < BR_ROWS) {
        const idx = row * BR_COLS + col;
        if (breakout.bricks[idx]) {
          breakout.bricks[idx] = 0;
          breakout.alive--;
          breakout.score = (breakout.score + (BR_ROWS - row) * 10) % 10000;
          breakout.vy = -breakout.vy;
        }
      }
    }
  }

  // 3. Autonomous QBasic Nibbles / Snake State
  const SN_W = 32, SN_H = 20;
  const snakeSim = {
    tick: -1,
    body: [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }],
    dir: 0,
    food: { x: 22, y: 10 },
    rng: rng(0x1991BACC),
    score: 0
  };
  function spawnSnakeFood() {
    for (let tries = 0; tries < 120; tries++) {
      const fx = 1 + Math.floor(snakeSim.rng() * (SN_W - 2));
      const fy = 1 + Math.floor(snakeSim.rng() * (SN_H - 2));
      if (!snakeSim.body.some((p) => p.x === fx && p.y === fy)) {
        snakeSim.food = { x: fx, y: fy };
        return;
      }
    }
  }
  function stepSnakeOnce() {
    const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
    const head = snakeSim.body[0];
    const occ = new Set(snakeSim.body.slice(0, -1).map((p) => p.y * SN_W + p.x));

    // Evaluate all 4 candidate moves: safe inside border + not hitting body + reachable free neighbors + Manhattan distance to food!
    let bestD = -1, bestScore = 1e9;
    for (let d = 0; d < 4; d++) {
      if (d === (snakeSim.dir ^ 2)) continue;
      const nx = head.x + dirs[d][0], ny = head.y + dirs[d][1];
      if (nx < 1 || nx >= SN_W - 1 || ny < 1 || ny >= SN_H - 1) continue;
      if (occ.has(ny * SN_W + nx)) continue;
      // Count open exits from (nx, ny) so snake avoids dead-end pockets
      let exits = 0;
      for (let d2 = 0; d2 < 4; d2++) {
        const ex = nx + dirs[d2][0], ey = ny + dirs[d2][1];
        if (ex >= 1 && ex < SN_W - 1 && ey >= 1 && ey < SN_H - 1 && !occ.has(ey * SN_W + ex)) exits++;
      }
      const dist = Math.abs(nx - snakeSim.food.x) + Math.abs(ny - snakeSim.food.y);
      const heuristic = dist - (exits >= 2 ? 20 : exits === 1 ? 4 : -40);
      if (heuristic < bestScore) { bestScore = heuristic; bestD = d; }
    }
    if (bestD < 0) {
      // Boxed in -> reset match cleanly
      snakeSim.body = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }];
      snakeSim.dir = 0;
      snakeSim.score = 0;
      spawnSnakeFood();
      return;
    }
    snakeSim.dir = bestD;
    const nh = { x: head.x + dirs[bestD][0], y: head.y + dirs[bestD][1] };
    snakeSim.body.unshift(nh);
    if (nh.x === snakeSim.food.x && nh.y === snakeSim.food.y) {
      snakeSim.score += 10;
      if (snakeSim.body.length > 52) snakeSim.body.pop();
      spawnSnakeFood();
    } else {
      snakeSim.body.pop();
    }
  }

  // 4. Persistent High-Resolution Langton's Ant (112 x 70 grid -> builds real 10,000+ step emergent diagonal highway!)
  const ANT_W = 112, ANT_H = 70;
  const antCanvas = document.createElement("canvas");
  antCanvas.width = ANT_W * 3;
  antCanvas.height = ANT_H * 3;
  const antCtx = antCanvas.getContext("2d");
  const antImg = antCtx.createImageData(ANT_W * 3, ANT_H * 3);
  const antBuf32 = new Uint32Array(antImg.data.buffer);
  const IS_LE_R = new Uint8Array(new Uint32Array([0x11223344]).buffer)[0] === 0x44;
  function pack32R(r, g, b) {
    return IS_LE_R ? ((0xff000000 | (b << 16) | (g << 8) | r) >>> 0) : (((r << 24) | (g << 16) | (b << 8) | 0xff) >>> 0);
  }
  const FOG_RED64 = Array.from({ length: 65 }, (_, i) => { const f = i / 64; return `rgb(${Math.round(235 * f)},${Math.round(45 * f)},${Math.round(75 * f)})`; });
  const FOG_WHT64 = Array.from({ length: 65 }, (_, i) => { const f = i / 64; return `rgb(${Math.round(235 * f)},${Math.round(238 * f)},${Math.round(248 * f)})`; });
  const antSim = {
    tick: -1,
    grid: new Uint8Array(ANT_W * ANT_H),
    x: Math.floor(ANT_W * 0.5),
    y: Math.floor(ANT_H * 0.45),
    dir: 0,
    steps: 0
  };
  function resetAnt() {
    antSim.grid.fill(0);
    antSim.x = Math.floor(ANT_W * 0.5);
    antSim.y = Math.floor(ANT_H * 0.45);
    antSim.dir = 0;
    antSim.steps = 0;
  }
  function stepAntBatch(nSteps) {
    const dx = [0, 1, 0, -1], dy = [-1, 0, 1, 0];
    for (let i = 0; i < nSteps; i++) {
      if (antSim.steps > 13600) resetAnt();
      const idx = antSim.y * ANT_W + antSim.x;
      const state = antSim.grid[idx];
      // Classic RL Langton's Ant rule (with 2 age tints for visual clarity!)
      antSim.dir = (antSim.dir + (state ? 3 : 1)) & 3;
      antSim.grid[idx] = state ? 0 : 1;
      antSim.x = (antSim.x + dx[antSim.dir] + ANT_W) % ANT_W;
      antSim.y = (antSim.y + dy[antSim.dir] + ANT_H) % ANT_H;
      antSim.steps++;
    }
  }

  // Recursive midpoint-displacement forked lightning generator
  function drawLightningBranch(ctx, x0, y0, x1, y1, depth, rand, mainWidth, alpha, palKey) {
    const segs = 1 << depth;
    const xs = new Float32Array(segs + 1);
    const ys = new Float32Array(segs + 1);
    xs[0] = x0; ys[0] = y0; xs[segs] = x1; ys[segs] = y1;
    let disp = Math.hypot(x1 - x0, y1 - y0) * 0.22;
    for (let step = segs; step > 1; step >>= 1) {
      const half = step >> 1;
      for (let i = 0; i < segs; i += step) {
        const mx = (xs[i] + xs[i + step]) * 0.5 + (rand() - 0.5) * disp;
        const my = (ys[i] + ys[i + step]) * 0.5 + (rand() - 0.5) * disp * 0.25;
        xs[i + half] = mx;
        ys[i + half] = my;
      }
      disp *= 0.52;
    }
    // Outer atmospheric glow + crisp white core
    ctx.beginPath();
    ctx.moveTo(xs[0], ys[0]);
    for (let i = 1; i <= segs; i++) ctx.lineTo(xs[i], ys[i]);
    ctx.strokeStyle = palKey === "ega" ? `rgba(135, 185, 255, ${(alpha * 0.42).toFixed(3)})` : shaded(palKey, 0, 0.9, alpha * 0.4);
    ctx.lineWidth = mainWidth * 3.2;
    ctx.stroke();

    ctx.strokeStyle = palKey === "ega" ? `rgba(255, 255, 255, ${alpha.toFixed(3)})` : shaded(palKey, 0, 1.15, alpha);
    ctx.lineWidth = mainWidth;
    ctx.stroke();

    if (depth >= 3) {
      for (let k = 2; k < segs - 1; k += 3) {
        if (rand() < 0.42) {
          const bx = xs[k], by = ys[k];
          const ang = Math.PI * 0.5 + (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.55);
          const len = Math.hypot(x1 - x0, y1 - y0) * (0.22 + rand() * 0.22);
          drawLightningBranch(ctx, bx, by, bx + Math.cos(ang) * len, by + Math.sin(ang) * len, depth - 2, rand, mainWidth * 0.55, alpha * 0.72, palKey);
        }
      }
    }
  }

  // 3D helpers for 2D Canvas fallbacks / 3D wireframe modes
  const v3 = (x, y, z) => ({ x, y, z });
  const vRot = (v, rx, ry, rz) => {
    const cx = Math.cos(rx), sx = Math.sin(rx), y1 = v.y * cx - v.z * sx, z1 = v.y * sx + v.z * cx;
    const cy = Math.cos(ry), sy = Math.sin(ry), x2 = v.x * cy + z1 * sy, z2 = -v.x * sy + z1 * cy;
    const cz = Math.cos(rz), sz = Math.sin(rz);
    return { x: x2 * cz - y1 * sz, y: x2 * sz + y1 * cz, z: z2 };
  };

  function draw(mode, ctx, w, h, elapsed, palKey, clockText, isHD, density) {
    void isHD;
    const realSec = elapsed / 0.22;
    const t = elapsed * 0.42;
    const cx = w * 0.5, cy = h * 0.5;
    const minS = Math.min(w, h);
    const dMul = density === "low" ? 0.6 : density === "high" ? 1.5 : 1.0;

    // Lightweight 2D Canvas fallbacks for the Win95 3D modes (only used if WebGL is unavailable)
    if (mode === "pipes3d" || mode === "maze3d" || mode === "flowerbox3d" || mode === "flyingobjects3d" || mode === "text3d") {
      ctx.fillStyle = shaded(palKey, 0, 1);
      ctx.font = `bold ${Math.max(12, Math.round(minS * 0.09))}px 'Times New Roman', serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(clockText || "OpenGL", cx, cy);
      return true;
    }

    switch (mode) {
      case "marquee": {
        // Authentic Windows 3.1 / 95 ssmarque.scr:
        // Steady horizontal right-to-left TrueType banner (ZERO sine-wave bobbing!), changing row & color each pass!
        const msg = clockText || "Windows 95";
        const fontPx = Math.max(15, Math.round(h * 0.145));
        ctx.save();
        ctx.font = `bold ${fontPx}px 'Times New Roman', Georgia, serif`;
        ctx.textBaseline = "middle";
        const textW = ctx.measureText(msg).width;
        const span = w + textW + 40;
        const speedPx = Math.max(45, w * 0.24);
        const totalPx = realSec * speedPx;
        const pass = Math.floor(totalPx / span);
        const x = w + 20 - (totalPx % span);
        const rows = [0.22, 0.50, 0.76, 0.36, 0.64];
        const y = h * rows[pass % rows.length];
        ctx.fillStyle = shaded(palKey, pass % 6, 1.05);
        ctx.fillText(msg, Math.round(x), Math.round(y));
        ctx.restore();
        return true;
      }

      case "bouncingclock": {
        // Authentic 7-segment glowing LED digital clock (always live HH:MM:SS!) bouncing off all 4 walls
        let str = clockText;
        if (!str) {
          const now = new Date();
          const hh = (now.getHours() % 12) || 12;
          str = `${hh}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;
        }
        const dw = Math.max(7, Math.round(minS * 0.068));
        const dh = Math.round(dw * 1.78);
        const gap = Math.max(2, Math.round(dw * 0.26));
        const bw = measure7SegString(str, dw, gap);
        const pad = Math.max(6, Math.round(minS * 0.04));
        const tx = realSec * 0.19, ty = realSec * 0.145 + 0.27;
        const x0 = Math.round(pad + tri(tx) * Math.max(1, w - bw - pad * 2));
        const y0 = Math.round(pad + tri(ty) * Math.max(1, h - dh - pad * 2));
        const wallBounces = Math.floor(tx) + Math.floor(ty);
        const lit = shaded(palKey, wallBounces % 6, 1.08);
        const ghost = shaded(palKey, wallBounces % 6, 0.35, 0.14);
        draw7SegString(ctx, str, x0, y0, dw, dh, gap, lit, ghost);
        return true;
      }

      case "moire": {
        // Authentic 1990s optical Moire interference fringes: crisp 1px concentric rings per drifting center!
        const mr = Math.hypot(w, h) * 0.66;
        const rings = Math.max(20, Math.round((w < 320 ? 32 : 54) * dMul));
        const sp = mr / rings;
        const centers = [
          [cx + Math.cos(realSec * 0.48) * w * 0.22, cy + Math.sin(realSec * 0.61) * h * 0.20],
          [cx + Math.cos(realSec * 0.39 + 2.3) * w * 0.22, cy + Math.sin(realSec * 0.52 + 1.4) * h * 0.20],
          [cx + Math.sin(realSec * 0.67) * w * 0.15, cy + Math.cos(realSec * 0.43) * h * 0.16]
        ];
        ctx.lineWidth = 1;
        for (let c = 0; c < centers.length; c++) {
          ctx.strokeStyle = palKey === "ega"
            ? hueColor("ega", realSec * 18 + c * 115, 62, 0.82)
            : shaded(palKey, c * 2, 0.85, 0.82);
          ctx.beginPath();
          const [ox, oy] = centers[c];
          for (let k = 1; k <= rings; k++) {
            const rad = k * sp;
            ctx.moveTo(ox + rad, oy);
            ctx.arc(ox, oy, rad, 0, Math.PI * 2);
          }
          ctx.stroke();
        }
        return true;
      }

      case "kaleidoscope": {
        // Authentic 12-fold mirrored stained-glass geometric kaleidoscope!
        const sectors = 12;
        const rad = minS * 0.45;
        ctx.save();
        ctx.translate(cx, cy);
        for (let s = 0; s < sectors; s++) {
          ctx.save();
          ctx.rotate((s * Math.PI * 2) / sectors);
          if (s & 1) ctx.scale(1, -1);
          for (let k = 0; k < 10; k++) {
            const r1 = rad * (0.08 + 0.82 * (0.5 + 0.5 * Math.sin(realSec * 0.75 + k * 1.13)));
            const r2 = rad * (0.12 + 0.80 * (0.5 + 0.5 * Math.cos(realSec * 0.62 + k * 1.71)));
            const r3 = rad * (0.15 + 0.76 * (0.5 + 0.5 * Math.sin(realSec * 0.53 - k * 0.94)));
            const a1 = 0.02 + 0.24 * (0.5 + 0.5 * Math.sin(realSec * 0.9 + k));
            const a2 = 0.04 + 0.26 * (0.5 + 0.5 * Math.cos(realSec * 0.8 + k * 1.4));
            ctx.fillStyle = hueColor(palKey, realSec * 22 + k * 36, 56, 0.36);
            ctx.strokeStyle = hueColor(palKey, realSec * 22 + k * 36, 72, 0.88);
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a1) * r1, Math.sin(a1) * r1);
            ctx.lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2);
            ctx.lineTo(Math.cos((a1 + a2) * 0.5) * r3, Math.sin((a1 + a2) * 0.5) * r3);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }
        ctx.restore();
        return true;
      }

      case "fireworks": {
        // Authentic 3D spherical fireworks with mortar comet trails, parabolic gravity & twinkling crackle tips!
        const fBursts = Math.max(3, Math.round(5 * dMul));
        for (let b = 0; b < fBursts; b++) {
          const per = 3.1 + (b % 3) * 0.65;
          const raw = realSec * 1.05 + b * 0.83;
          const loc = raw % per;
          const cyc = Math.floor(raw / per);
          const r = rng(cyc * 7919 + b * 131 + 1995);
          const tx = (0.16 + r() * 0.68) * w;
          const ty = (0.16 + r() * 0.34) * h;
          const hue = Math.floor(r() * 360);
          const isWillow = (cyc + b) % 3 === 0;

          if (loc < 0.75) {
            const u = loc / 0.75;
            const ease = 1 - (1 - u) * (1 - u);
            const ry = h - (h - ty) * ease;
            const prevY = h - (h - ty) * Math.max(0, ease - 0.08);
            ctx.strokeStyle = palKey === "ega" ? "rgba(255, 220, 130, 0.85)" : shaded(palKey, 3, 1, 0.85);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(tx, prevY);
            ctx.lineTo(tx, ry);
            ctx.stroke();
          } else {
            const age = loc - 0.75;
            const dur = per - 0.75;
            const fade = Math.max(0, 1 - age / dur);
            const dragAge = (1 - Math.exp(-age * 2.1)) * 0.62;
            const prevAge = Math.max(0, age - 0.085);
            const dragPrev = (1 - Math.exp(-prevAge * 2.1)) * 0.62;
            const radius = minS * (isWillow ? 0.36 : 0.30);
            const grav = minS * (isWillow ? 0.22 : 0.13);

            ctx.strokeStyle = hueColor(palKey, hue, 64, fade * 0.92);
            ctx.lineWidth = w < 320 ? 1.1 : 1.7;
            ctx.beginPath();
            for (let s = 0; s < FIREWORK_DIRS.length; s++) {
              const d = FIREWORK_DIRS[s];
              const x0 = tx + d.x * radius * dragPrev;
              const y0 = ty + d.y * radius * dragPrev + grav * prevAge * prevAge;
              const x1 = tx + d.x * radius * dragAge;
              const y1 = ty + d.y * radius * dragAge + grav * age * age;
              ctx.moveTo(x0, y0);
              ctx.lineTo(x1, y1);
            }
            ctx.stroke();

            // Twinkling bright crackle tips near end of burst
            if (fade < 0.65 && fade > 0.08) {
              ctx.fillStyle = palKey === "ega" ? `rgba(255,255,240,${fade.toFixed(2)})` : shaded(palKey, 0, 1.2, fade);
              for (let s = 0; s < FIREWORK_DIRS.length; s += 2) {
                const d = FIREWORK_DIRS[s];
                if (Math.sin(realSec * 28 + s * 3.1) > 0.2) {
                  const x1 = tx + d.x * radius * dragAge;
                  const y1 = ty + d.y * radius * dragAge + grav * age * age;
                  ctx.fillRect(x1 - 1, y1 - 1, 2, 2);
                }
              }
            }
          }
        }
        return true;
      }

      case "lissajous": {
        // Authentic CRT Vector Oscilloscope with dark graticule grid + glowing phosphor Lissajous beam!
        const gw = w * 0.84, gh = h * 0.82, gx0 = (w - gw) * 0.5, gy0 = (h - gh) * 0.5;
        ctx.strokeStyle = palKey === "ega" ? "rgba(35, 95, 70, 0.35)" : shaded(palKey, 0, 0.4, 0.22);
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let i = 0; i <= 10; i++) {
          const x = Math.round(gx0 + (gw * i) / 10) + 0.5;
          ctx.moveTo(x, gy0); ctx.lineTo(x, gy0 + gh);
        }
        for (let j = 0; j <= 8; j++) {
          const y = Math.round(gy0 + (gh * j) / 8) + 0.5;
          ctx.moveTo(gx0, y); ctx.lineTo(gx0 + gw, y);
        }
        ctx.stroke();

        const freqPairs = [[3, 2], [5, 4], [3, 4], [5, 6]];
        const [fx, fy] = freqPairs[Math.floor(realSec / 14) % freqPairs.length];
        const delta = realSec * 0.85;
        ctx.beginPath();
        const N = 360;
        for (let i = 0; i <= N; i++) {
          const u = (i / N) * Math.PI * 2;
          const x = cx + Math.sin(fx * u + delta) * (gw * 0.43);
          const y = cy + Math.sin(fy * u) * (gh * 0.43);
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.strokeStyle = palKey === "ega" ? "rgba(40, 255, 140, 0.28)" : shaded(palKey, 0, 0.9, 0.28);
        ctx.lineWidth = w < 320 ? 3.5 : 6;
        ctx.stroke();
        ctx.strokeStyle = palKey === "ega" ? "#80ffbe" : shaded(palKey, 0, 1.15);
        ctx.lineWidth = w < 320 ? 1.2 : 2;
        ctx.stroke();
        return true;
      }

      case "rain": {
        // Falling diagonal rain streaks + expanding perspective puddle ripples on the wet ground!
        const r = rng(0x2A111994);
        ctx.strokeStyle = palKey === "ega" ? "rgba(155, 205, 255, 0.62)" : shaded(palKey, 0, 0.9, 0.62);
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        const rainDrops = Math.max(40, Math.round(85 * dMul));
        for (let i = 0; i < rainDrops; i++) {
          const x0 = r() * (w + 80);
          const spd = 0.85 + r() * 0.75;
          const p = (realSec * spd + r() * 5) % 1;
          const splashY = h * (0.68 + (i % 10) * 0.03);
          const y = p * splashY;
          const x = x0 - p * 42;
          const len = Math.max(8, h * 0.045);
          if (y < splashY - 4) {
            ctx.moveTo(x, y);
            ctx.lineTo(x - 4, Math.min(splashY, y + len));
          }
        }
        ctx.stroke();

        // Expanding elliptical puddle ripples across bottom third
        for (let i = 0; i < 22; i++) {
          const per = 1.4 + (i % 5) * 0.35;
          const raw = realSec + i * 0.41;
          const age = (raw % per) / per;
          const cyc = Math.floor(raw / per);
          const rr = rng(cyc * 2903 + i * 97 + 7);
          const rx = (0.06 + rr() * 0.88) * w;
          const depthF = rr();
          const ry = h * (0.68 + depthF * 0.29);
          const maxR = (16 + depthF * 34) * (w / 640);
          ctx.strokeStyle = palKey === "ega"
            ? `rgba(170, 220, 255, ${((1 - age) * 0.65).toFixed(3)})`
            : shaded(palKey, 0, 0.95, (1 - age) * 0.65);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(rx, ry, Math.max(1, maxR * age), Math.max(0.5, maxR * age * 0.34), 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        return true;
      }

      case "snowfall": {
        // 3-layer parallax winter snowfall + gentle ground snowbank silhouette
        ctx.fillStyle = palKey === "ega" ? "#1e2a3d" : shaded(palKey, 5, 0.22);
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 24) {
          ctx.lineTo(x, h - Math.max(4, h * 0.045) - Math.sin(x * 0.02) * (h * 0.015));
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();

        const r = rng(0x51001993);
        const flakes = Math.max(60, Math.round(135 * dMul));
        for (let i = 0; i < flakes; i++) {
          const depth = 0.28 + r() * 0.72;
          const bx = r() * w;
          const spd = 0.08 + depth * 0.16;
          const p = (realSec * spd + r() * 10) % 1;
          const sway = Math.sin(realSec * (0.9 + depth) + i) * (16 * depth);
          const px = ((bx + sway + realSec * 8 * depth) % w + w) % w;
          const py = p * h * 0.96;
          const rad = Math.max(1, depth * (minS / 190));
          ctx.fillStyle = palKey === "ega"
            ? `rgba(245, 250, 255, ${(0.35 + depth * 0.65).toFixed(2)})`
            : shaded(palKey, 0, 0.45 + depth * 0.65);
          ctx.beginPath();
          ctx.arc(px, py, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        return true;
      }

      case "lightning": {
        // Recursive forked storm lightning + illuminated storm-cloud horizon!
        const period = 2.15;
        const cyc = Math.floor(realSec / period);
        const loc = (realSec % period) / period;
        // Double-strike flash envelope common in real cloud-to-ground lightning!
        const strike1 = loc < 0.18 ? 1 - loc / 0.18 : 0;
        const strike2 = loc >= 0.20 && loc < 0.42 ? 1 - (loc - 0.20) / 0.22 : 0;
        const flash = Math.max(strike1, strike2);

        if (flash > 0.01) {
          ctx.fillStyle = palKey === "ega"
            ? `rgba(110, 145, 220, ${(flash * 0.18).toFixed(3)})`
            : shaded(palKey, 0, 0.8, flash * 0.16);
          ctx.fillRect(0, 0, w, h);

          const r = rng(cyc * 4993 + 1995);
          const bolts = 1 + (cyc % 2);
          for (let b = 0; b < bolts; b++) {
            const x0 = (0.18 + r() * 0.64) * w;
            const x1 = x0 + (r() - 0.5) * w * 0.28;
            drawLightningBranch(ctx, x0, 0, x1, h * 0.92, 5, r, w < 320 ? 1.3 : 2.2, flash, palKey);
          }
        }

        // Horizon silhouette hills
        ctx.fillStyle = "#05060c";
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 20) {
          ctx.lineTo(x, h * 0.90 + Math.sin(x * 0.015) * (h * 0.025) + Math.cos(x * 0.04) * (h * 0.01));
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
        return true;
      }

      case "spirograph": {
        // High-precision 720-segment multi-gear hypotrochoid Spirograph (incremental phasor recurrence: zero inner-loop sin/cos!)
        const sc = minS * 0.25 * 1.45;
        const ratios = [2 / 7, 3 / 11, 5 / 13];
        const loops = [2, 3, 5];
        for (let l = 0; l < 3; l++) {
          const kRatio = ratios[l];
          const rk = 1.0 - kRatio;
          const dPen = (0.52 + 0.24 * Math.sin(realSec * 0.35 + l * 1.9)) * kRatio;
          const innerMul = rk / kRatio;
          const rot = realSec * (0.28 - l * 0.11);
          const cr = Math.cos(rot), sr = Math.sin(rot);
          const N = 720;
          const du = (Math.PI * 2 * loops[l]) / N;
          const dv = innerMul * du;
          const cdu = Math.cos(du), sdu = Math.sin(du);
          const cdv = Math.cos(dv), sdv = Math.sin(dv);
          let cu = 1, su = 0, cv = 1, sv = 0;
          ctx.beginPath();
          for (let i = 0; i <= N; i++) {
            const x0 = rk * cu + dPen * cv;
            const y0 = rk * su - dPen * sv;
            const px = cx + (x0 * cr - y0 * sr) * sc;
            const py = cy + (x0 * sr + y0 * cr) * sc;
            i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
            const ncu = cu * cdu - su * sdu; su = cu * sdu + su * cdu; cu = ncu;
            const ncv = cv * cdv - sv * sdv; sv = cv * sdv + sv * cdv; cv = ncv;
          }
          ctx.strokeStyle = hueColor(palKey, realSec * 18 + l * 120, 62, 0.88);
          ctx.lineWidth = w < 320 ? 1.0 : 1.5;
          ctx.stroke();
        }
        return true;
      }

      case "rasterbars": {
        // Authentic Amiga Copper Raster Bars: 10 Z-sorted cylindrical metallic scanline bars with white specular core!
        const bh = Math.max(12, h * 0.075);
        const bars = [];
        for (let i = 0; i < 10; i++) {
          const ang = realSec * 2.1 + i * 0.52;
          bars.push({ y: cy + Math.sin(ang) * (h * 0.34), z: Math.cos(ang), i });
        }
        bars.sort((a, b) => a.z - b.z);
        const slices = 15;
        const sh = bh / slices;
        for (const b of bars) {
          const arr = ACCENTS[palKey] || ACCENTS.ega;
          const base = arr[b.i % arr.length];
          const depthScale = 0.65 + 0.35 * ((b.z + 1) * 0.5);
          for (let s = 0; s < slices; s++) {
            const f = 1 - Math.abs(s / (slices - 1) - 0.5) * 2; // 0 at rim -> 1 at center
            const core = Math.pow(f, 3.2) * (palKey === "ega" ? 185 : 95);
            const k = (0.12 + 0.88 * Math.pow(f, 0.85)) * depthScale;
            const rC = Math.min(255, Math.round(base[0] * k + core));
            const gC = Math.min(255, Math.round(base[1] * k + core));
            const bC = Math.min(255, Math.round(base[2] * k + core));
            ctx.fillStyle = `rgb(${rC},${gC},${bC})`;
            ctx.fillRect(0, b.y - bh * 0.5 + s * sh, w, sh + 0.7);
          }
        }
        return true;
      }

      case "ribbons": {
        // Authentic 1991 "Qix" / "Mystic Lines" bouncing dual-endpoint line-fan screensaver!
        const echoes = Math.max(10, Math.round((w < 320 ? 18 : 28) * dMul));
        ctx.lineWidth = 1.2;
        for (let g = 0; g < 2; g++) {
          const off = g * 11.7;
          for (let e = echoes - 1; e >= 0; e--) {
            const tt = realSec * 0.42 - e * 0.024;
            const x1 = tri(0.13 + off + tt * 0.89) * w;
            const y1 = tri(0.29 + off + tt * 0.73) * h;
            const x2 = tri(0.77 + off + tt * 0.67) * w;
            const y2 = tri(0.61 + off + tt * 0.94) * h;
            const fade = 1 - e / echoes;
            ctx.strokeStyle = hueColor(palKey, realSec * 36 + g * 170 + e * 3.5, 58, 0.16 + fade * 0.84);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
          }
        }
        return true;
      }

      case "spiral": {
        // Golden-angle phyllotaxis vortex spiral (depth-cued glowing orbs)
        const mr = minS * 0.46;
        const N = Math.max(96, Math.round((w < 320 ? 180 : 320) * dMul));
        const rot = realSec * 1.4;
        const pulse = 0.88 + 0.12 * Math.sin(realSec * 1.8);
        for (let i = 0; i < N; i++) {
          const f = i / N;
          const r = mr * Math.sqrt(f) * pulse;
          const a = i * 2.39996323 + rot + f * Math.sin(realSec * 0.8) * 1.6;
          ctx.fillStyle = hueColor(palKey, i * 2.2 + realSec * 40, 60, 0.35 + (1 - f) * 0.65);
          const sz = Math.max(1.2, (1.4 + f * 2.8) * (minS / 480));
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, sz, 0, Math.PI * 2);
          ctx.fill();
        }
        return true;
      }

      case "swirl": {
        // 8-arm logarithmic galaxy ribbon vortex
        const ox = cx + Math.sin(realSec * 0.6) * w * 0.06;
        const oy = cy + Math.cos(realSec * 0.48) * h * 0.06;
        const mr = Math.hypot(w, h) * 0.50;
        for (let arm = 0; arm < 8; arm++) {
          ctx.beginPath();
          for (let s = 0; s <= 70; s++) {
            const f = s / 70;
            const an = (arm / 8) * Math.PI * 2 + f * 5.6 - realSec * 2.1;
            const r = mr * f * f;
            const px = ox + Math.cos(an) * r, py = oy + Math.sin(an) * r;
            s === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.strokeStyle = hueColor(palKey, arm * 45 + realSec * 30, 62, 0.88);
          ctx.lineWidth = Math.max(1.4, minS * 0.005);
          ctx.stroke();
        }
        return true;
      }

      case "waves": {
        // Classic 90s Hidden-Line Occluded 3D Horizon Wave Ridges!
        const rows = 20;
        for (let r = 0; r < rows; r++) {
          const f = r / (rows - 1);
          const by = h * (0.18 + f * 0.76);
          ctx.beginPath();
          ctx.moveTo(0, h);
          for (let i = 0; i <= 56; i++) {
            const u = i / 56;
            const env = Math.sin(u * Math.PI);
            const wv = (Math.sin(u * 11 + realSec * 2.6 + f * 5.2) * 0.045 +
                        Math.cos(u * 19 - realSec * 1.9 + f * 8.1) * 0.022) * h * env * (0.45 + f * 0.75);
            ctx.lineTo(u * w, by - wv);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fillStyle = "#000000";
          ctx.fill();

          // Stroke only the ridge crest
          ctx.beginPath();
          for (let i = 0; i <= 56; i++) {
            const u = i / 56;
            const env = Math.sin(u * Math.PI);
            const wv = (Math.sin(u * 11 + realSec * 2.6 + f * 5.2) * 0.045 +
                        Math.cos(u * 19 - realSec * 1.9 + f * 8.1) * 0.022) * h * env * (0.45 + f * 0.75);
            i === 0 ? ctx.moveTo(u * w, by - wv) : ctx.lineTo(u * w, by - wv);
          }
          ctx.strokeStyle = ramp(palKey, 0.18 + f * 0.82);
          ctx.lineWidth = w < 320 ? 1.1 : 1.8;
          ctx.stroke();
        }
        return true;
      }

      case "checkerboard": {
        // Geometrically exact 1/z raycast Amiga 3D Perspective Checkerboard Plane + Stepped Copper Horizon Bars
        const hor = Math.floor(h * 0.40);
        const copper = ["#000008", "#050414", "#0b0822", "#130d30", "#1c123f", "#271752"];
        const bh = Math.ceil(hor / copper.length);
        for (let b = 0; b < copper.length; b++) {
          ctx.fillStyle = palKey === "ega" ? copper[b] : shaded(palKey, 5, 0.04 + b * 0.04);
          ctx.fillRect(0, b * bh, w, bh + 1);
        }

        const strips = w < 320 ? 34 : 64;
        const floorH = h - hor;
        const scrollZ = realSec * 3.6;
        const swayX = Math.sin(realSec * 0.75) * 1.1;

        for (let s = 0; s < strips; s++) {
          const y0 = hor + (s / strips) * floorH;
          const y1 = hor + ((s + 1) / strips) * floorH;
          const ym = ((s + 0.5) / strips); // normalized screen distance below horizon (0..1)
          const z = 1.6 / Math.max(0.025, ym); // exact projective plane depth!
          const zRow = Math.floor(z + scrollZ);
          const fog = Math.min(1, ym * 1.45);
          const tileScreenW = (w * 0.34) / z;
          const firstCol = Math.floor((-cx) / tileScreenW - swayX) - 1;
          const lastCol = Math.ceil(cx / tileScreenW - swayX) + 1;

          const redCol = palKey === "ega" ? FOG_RED64[(fog * 64) | 0] : shaded(palKey, 0, fog);
          const whtCol = palKey === "ega" ? FOG_WHT64[(fog * 64) | 0] : shaded(palKey, 4, fog * 0.25);
          for (let col = firstCol; col <= lastCol; col++) {
            const sx0 = cx + (col + swayX) * tileScreenW;
            const sx1 = sx0 + tileScreenW + 0.6;
            if (sx1 < 0 || sx0 > w) continue;
            const light = ((zRow + col) & 1) === 0;
            ctx.fillStyle = light ? redCol : whtCol;
            ctx.fillRect(sx0, y0, sx1 - sx0, y1 - y0 + 0.7);
          }
        }
        return true;
      }

      case "gridflight": {
        // Hidden-line occluded 3D Vector Terrain Canyon Flight + Segmented Horizon Sun!
        const hor = h * 0.38;
        const sr = minS * 0.16;
        // Segmented synth/vector sun disc above horizon
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, w, hor);
        ctx.clip();
        ctx.fillStyle = palKey === "ega" ? "#ff9e22" : shaded(palKey, 3, 1.0);
        ctx.beginPath();
        ctx.arc(cx, hor - sr * 0.05, sr, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#000000";
        for (let sl = 0; sl < 5; sl++) {
          const sy = hor - sr * 0.65 + sl * sr * 0.16;
          ctx.fillRect(cx - sr, sy, sr * 2, 1.5 + sl * 1.1);
        }
        ctx.restore();

        // Back-to-front hidden-line terrain quads
        const rows = 15, cols = 16;
        const scroll = realSec * 2.8;
        const rowStep = Math.floor(scroll), frac = scroll - rowStep;
        const heightAt = (worldRow, c) => {
          const nx = (c / cols - 0.5) * 2;
          const canyon = Math.max(0, Math.abs(nx) - 0.28);
          const n = Math.sin(worldRow * 0.55 + c * 0.9) * 0.5 + Math.cos(worldRow * 0.31 - c * 1.3) * 0.5;
          return canyon * (0.45 + 0.55 * Math.abs(n)) * h * 0.26;
        };
        const projectPt = (rIdx, c) => {
          const z = Math.max(0.35, rows - rIdx - frac);
          const p = 2.1 / z;
          const nx = (c / cols - 0.5) * 2.4;
          const worldRow = rowStep + (rows - rIdx);
          const elev = heightAt(worldRow, c);
          return {
            x: cx + nx * w * 0.42 * p,
            y: hor + (h - hor) * 0.32 * p - elev * p * 0.55,
            p
          };
        };

        ctx.lineWidth = w < 320 ? 0.9 : 1.3;
        for (let r = 0; r < rows - 1; r++) {
          const fog = Math.min(1, (r + 1) / rows);
          const stroke = palKey === "ega"
            ? `rgba(64, 240, 255, ${(0.18 + fog * 0.82).toFixed(2)})`
            : shaded(palKey, 0, 0.25 + fog * 0.85);
          for (let c = 0; c < cols; c++) {
            const p0 = projectPt(r, c), p1 = projectPt(r, c + 1);
            const p2 = projectPt(r + 1, c + 1), p3 = projectPt(r + 1, c);
            fillPoly(ctx, [p0, p1, p2, p3], "#03040a", stroke);
          }
        }
        return true;
      }

      case "starburst": {
        const mr = Math.hypot(w, h) * 0.58;
        const rays = Math.max(32, Math.round(64 * dMul));
        for (let i = 0; i < rays; i++) {
          const a = (i / rays) * Math.PI * 2 + realSec * 0.35;
          const p = (realSec * 0.72 + (i * 0.173) % 1) % 1;
          const r0 = mr * p * p;
          const r1 = mr * Math.pow(Math.min(1, p + 0.16), 2);
          ctx.strokeStyle = hueColor(palKey, i * 11 + realSec * 35, 62, 0.25 + p * 0.75);
          ctx.lineWidth = Math.max(1, (1 + p * 3.2) * (minS / 520));
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
          ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
          ctx.stroke();
        }
        return true;
      }

      case "sierpinski": {
        // Order-6 (729 sub-triangles) crisp Sierpinski Gasket centered on true visual bounding center!
        const R = minS * 0.46;
        const rot = Math.sin(realSec * 0.45) * 0.18;
        const cyShift = cy + Math.cos(rot) * R * 0.14;
        const p = [0, 1, 2].map((i) => ({
          x: cx + Math.cos(-Math.PI * 0.5 + (i * Math.PI * 2) / 3 + rot) * R,
          y: cyShift + Math.sin(-Math.PI * 0.5 + (i * Math.PI * 2) / 3 + rot) * R
        }));
        const depth = w < 320 ? 5 : 6;
        ctx.strokeStyle = hueColor(palKey, realSec * 20 + 180, 62, 0.92);
        ctx.lineWidth = 1;
        ctx.beginPath();
        const sub = (a, b, c, d) => {
          if (d === 0) {
            ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.closePath();
            return;
          }
          const ab = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
          const bc = { x: (b.x + c.x) * 0.5, y: (b.y + c.y) * 0.5 };
          const ca = { x: (c.x + a.x) * 0.5, y: (c.y + a.y) * 0.5 };
          sub(a, ab, ca, d - 1);
          sub(ab, b, bc, d - 1);
          sub(ca, bc, c, d - 1);
        };
        sub(p[0], p[1], p[2], depth);
        ctx.stroke();
        return true;
      }

      case "dragoncurve": {
        // Precomputed Order-11 (2048-segment) Heighway Dragon Curve, auto-centered & rainbow spectrum shaded!
        const sc = minS * 0.82;
        const total = DRAGON_DATA.nPts;
        const prog = tri(realSec * 0.085); // unfolds smoothly 64 -> 2049 -> 64
        const vis = Math.max(64, Math.min(total, Math.floor(64 + prog * (total - 64))));
        const band = 128;
        ctx.lineWidth = w < 320 ? 1.0 : 1.4;
        for (let start = 0; start < vis - 1; start += band) {
          const end = Math.min(vis - 1, start + band);
          ctx.strokeStyle = hueColor(palKey, (start / total) * 300 + realSec * 25, 62, 0.92);
          ctx.beginPath();
          ctx.moveTo(cx + DRAGON_DATA.xs[start] * sc, cy + DRAGON_DATA.ys[start] * sc);
          for (let i = start + 1; i <= end; i++) {
            ctx.lineTo(cx + DRAGON_DATA.xs[i] * sc, cy + DRAGON_DATA.ys[i] * sc);
          }
          ctx.stroke();
        }
        return true;
      }

      case "fractaltree": {
        const wind = Math.sin(realSec * 1.35) * 0.10 + Math.sin(realSec * 2.9) * 0.03;
        const maxD = w < 320 ? 8 : 9;
        const drawBranch = (x, y, len, ang, d) => {
          const nx = x + Math.cos(ang) * len;
          const ny = y + Math.sin(ang) * len;
          if (palKey === "ega") {
            ctx.strokeStyle = d > 3 ? `rgb(${115 + (9 - d) * 10}, ${74 + (9 - d) * 8}, 42)` : (d > 1 ? "#36c85e" : "#80ff9e");
          } else {
            ctx.strokeStyle = shaded(palKey, d <= 2 ? 2 : 0, 0.45 + (1 - d / maxD) * 0.65);
          }
          ctx.lineWidth = Math.max(1, d * (minS / 420));
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(nx, ny);
          ctx.stroke();
          if (d > 0) {
            drawBranch(nx, ny, len * 0.73, ang - 0.42 + wind * (1 + (maxD - d) * 0.12), d - 1);
            drawBranch(nx, ny, len * 0.71, ang + 0.40 + wind * (1 + (maxD - d) * 0.12), d - 1);
          }
        };
        drawBranch(cx, h * 0.93, minS * 0.23, -Math.PI * 0.5, maxD);
        return true;
      }

      case "kochsnowflake": {
        // Nested counter-rotating Order-4 crystalline Koch Snowflakes!
        const layers = [
          { r: minS * 0.41, sp: 0.28, hue: 195 },
          { r: minS * 0.24, sp: -0.42, hue: 225 },
          { r: minS * 0.11, sp: 0.65, hue: 175 }
        ];
        ctx.lineWidth = w < 320 ? 1.0 : 1.5;
        for (let l = 0; l < layers.length; l++) {
          const { r, sp, hue } = layers[l];
          const ca = Math.cos(realSec * sp), sa = Math.sin(realSec * sp);
          ctx.strokeStyle = hueColor(palKey, hue + realSec * 12, 68, 0.9);
          ctx.beginPath();
          for (let i = 0; i < KOCH_PTS.length; i++) {
            const p = KOCH_PTS[i];
            const px = cx + (p.x * ca - p.y * sa) * r;
            const py = cy + (p.x * sa + p.y * ca) * r;
            i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
        return true;
      }

      case "hopalong": {
        // Authentic 1991 DOS Fractint Barry Martin Hopalong Orbital Attractor (4200 jewel-ring orbit points!)
        const per = 7.0;
        const idx = Math.floor(realSec / per) % HOPALONG_PRESETS.length;
        const loc = (realSec % per) / per;
        const preset = HOPALONG_PRESETS[idx];
        const grow = Math.min(1, loc * 1.45);
        const vis = Math.floor(preset.N * grow);
        const sc = minS * 0.96;
        const rot = realSec * 0.16;
        const ca = Math.cos(rot), sa = Math.sin(rot);
        const band = 350;
        const dot = w < 320 ? 1 : 2;
        for (let b = 0; b < vis; b += band) {
          const end = Math.min(vis, b + band);
          ctx.fillStyle = hueColor(palKey, (b / preset.N) * 320 + idx * 70, 62, 0.92);
          for (let i = b; i < end; i++) {
            const x = preset.xs[i], y = preset.ys[i];
            const px = cx + (x * ca - y * sa) * sc;
            const py = cy + (x * sa + y * ca) * sc;
            ctx.fillRect(px, py, dot, dot);
          }
        }
        return true;
      }

      case "lorenz": {
        // Precomputed 3200-step 3D Lorenz Butterfly Strange Attractor (both wings in full smooth 3D!)
        const sc = minS * 0.0175;
        const ry = realSec * 0.55, rx = 0.25 * Math.sin(realSec * 0.35);
        const cyR = Math.cos(ry), syR = Math.sin(ry), cxR = Math.cos(rx), sxR = Math.sin(rx);
        const N = LORENZ_PTS.length / 3;
        const band = 200;
        ctx.lineWidth = w < 320 ? 1.0 : 1.5;
        for (let b = 0; b < N - 1; b += band) {
          const end = Math.min(N - 1, b + band);
          ctx.strokeStyle = hueColor(palKey, 185 + (b / N) * 160 + realSec * 18, 62, 0.88);
          ctx.beginPath();
          for (let i = b; i <= end; i++) {
            const x = LORENZ_PTS[i * 3], y = LORENZ_PTS[i * 3 + 1], z = LORENZ_PTS[i * 3 + 2];
            const x1 = x * cyR + z * syR, z1 = -x * syR + z * cyR;
            const y2 = y * cxR - z1 * sxR;
            const px = cx + x1 * sc, py = cy + y2 * sc;
            i === b ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        return true;
      }

      case "rossler": {
        // Precomputed 3200-step 3D Rössler Strange Attractor (spiral disk + signature vertical folded loop!)
        const sc = minS * 0.029;
        const ry = realSec * 0.58;
        const cr = Math.cos(ry), sr = Math.sin(ry);
        const tilt = 1.05; // 60-degree pitch so vertical Z-fold stands tall above spiral disk
        const ct = Math.cos(tilt), st = Math.sin(tilt);
        const N = ROSSLER_PTS.length / 3;
        const band = 200;
        ctx.lineWidth = w < 320 ? 1.0 : 1.5;
        for (let b = 0; b < N - 1; b += band) {
          const end = Math.min(N - 1, b + band);
          ctx.strokeStyle = hueColor(palKey, 25 + (b / N) * 150 + realSec * 18, 62, 0.88);
          ctx.beginPath();
          for (let i = b; i <= end; i++) {
            const x = ROSSLER_PTS[i * 3], y = ROSSLER_PTS[i * 3 + 1], z = ROSSLER_PTS[i * 3 + 2];
            const xr = x * cr - y * sr;
            const yr = x * sr + y * cr;
            const yp = yr * ct - z * st;
            const px = cx + xr * sc, py = h * 0.60 + yp * sc;
            i === b ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        return true;
      }

      case "harmonograph": {
        // High-resolution 900-step damped rotary-table Harmonograph (phasor recurrence + exponential decay multiplier)
        const amp = minS * 0.42 * 0.5;
        const p1 = realSec * 0.85, p2 = realSec * 0.61;
        const N = 900, band = 300, du = 0.052;
        const dec = Math.exp(-du * 0.024);
        const ca = Math.cos(du * 2.008), sa = Math.sin(du * 2.008);
        const cb = Math.cos(du * 3.0),   sb = Math.sin(du * 3.0);
        const cc = Math.cos(du * 3.012), sc2 = Math.sin(du * 3.012);
        const cd = Math.cos(du * 2.0),   sd = Math.sin(du * 2.0);
        let c1 = Math.cos(p1), s1 = Math.sin(p1);
        let c2 = Math.cos(p2), s2 = Math.sin(p2);
        let c3 = Math.cos(p2 * 0.7), s3 = Math.sin(p2 * 0.7);
        let c4 = Math.cos(-p1 * 0.4), s4 = Math.sin(-p1 * 0.4);
        let d = 1;
        ctx.lineWidth = w < 320 ? 0.9 : 1.3;
        let lastX = cx + (s1 + s2) * amp;
        let lastY = cy + (s3 + c4) * amp;
        for (let b = 0; b < N; b += band) {
          const end = Math.min(N, b + band);
          ctx.strokeStyle = hueColor(palKey, 190 + (b / N) * 110 + realSec * 16, 65, 0.82 - (b / N) * 0.25);
          ctx.beginPath();
          ctx.moveTo(lastX, lastY);
          for (let i = b + 1; i <= end; i++) {
            const n1 = c1 * ca - s1 * sa; s1 = c1 * sa + s1 * ca; c1 = n1;
            const n2 = c2 * cb - s2 * sb; s2 = c2 * sb + s2 * cb; c2 = n2;
            const n3 = c3 * cc - s3 * sc2; s3 = c3 * sc2 + s3 * cc; c3 = n3;
            const n4 = c4 * cd - s4 * sd; s4 = c4 * sd + s4 * cd; c4 = n4;
            d *= dec;
            lastX = cx + (s1 + s2) * d * amp;
            lastY = cy + (s3 + c4) * d * amp;
            ctx.lineTo(lastX, lastY);
          }
          ctx.stroke();
        }
        return true;
      }

      case "pendulumwave": {
        const topY = h * 0.10;
        ctx.strokeStyle = shaded(palKey, 5, 0.65);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w * 0.20, topY);
        ctx.lineTo(w * 0.80, topY);
        ctx.stroke();

        const count = 16;
        for (let i = 0; i < count; i++) {
          const f = i / (count - 1);
          const ax = w * (0.22 + f * 0.56);
          const l = h * (0.24 + f * 0.58);
          // True pendulum physics: shorter strings (smaller f) have higher angular frequency omega!
          const omega = 2.1 + (count - 1 - i) * 0.115;
          const a = Math.sin(realSec * omega) * 0.34;
          const bx = ax + Math.sin(a) * l, by = topY + Math.cos(a) * l;
          ctx.strokeStyle = shaded(palKey, 5, 0.45, 0.55);
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(ax, topY);
          ctx.lineTo(bx, by);
          ctx.stroke();

          const rad = Math.max(3, minS * 0.017);
          ctx.fillStyle = hueColor(palKey, f * 280 + 180, 62);
          ctx.beginPath();
          ctx.arc(bx, by, rad, 0, Math.PI * 2);
          ctx.fill();
        }
        return true;
      }

      case "orbits": {
        // Keplerian Solar System with stepped Sun corona, Earth + orbiting Moon, Saturn + tilted rings
        const mr = minS * 0.44;
        const sunR = Math.max(6, mr * 0.105);
        ctx.fillStyle = palKey === "ega" ? "#3b2200" : shaded(palKey, 3, 0.25);
        ctx.beginPath(); ctx.arc(cx, cy, sunR * 1.65, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = palKey === "ega" ? "#995c00" : shaded(palKey, 3, 0.55);
        ctx.beginPath(); ctx.arc(cx, cy, sunR * 1.28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = palKey === "ega" ? "#ffe45c" : shaded(palKey, 3, 1.15);
        ctx.beginPath(); ctx.arc(cx, cy, sunR, 0, Math.PI * 2); ctx.fill();

        const planets = [
          { r: 0.20, sp: 2.40, sz: 0.016, col: "#b5b0a8" }, // Mercury
          { r: 0.31, sp: 1.65, sz: 0.024, col: "#f0c37a" }, // Venus
          { r: 0.45, sp: 1.15, sz: 0.027, col: "#3399ff", moon: true }, // Earth + Moon
          { r: 0.58, sp: 0.82, sz: 0.021, col: "#e65c3a" }, // Mars
          { r: 0.76, sp: 0.46, sz: 0.046, col: "#e0a96d" }, // Jupiter
          { r: 0.94, sp: 0.29, sz: 0.038, col: "#ebd38f", ring: true }  // Saturn + Rings
        ];
        const tilt = 0.58;
        for (let i = 0; i < planets.length; i++) {
          const p = planets[i];
          const rx = mr * p.r, ry = rx * tilt;
          ctx.strokeStyle = palKey === "ega" ? "rgba(110, 140, 190, 0.24)" : shaded(palKey, 5, 0.4, 0.24);
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();

          const a = realSec * p.sp + i * 1.4;
          const px = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry;
          const pr = Math.max(2.2, mr * p.sz);

          if (p.ring) {
            ctx.strokeStyle = palKey === "ega" ? "rgba(235, 210, 145, 0.78)" : shaded(palKey, 3, 0.85, 0.75);
            ctx.lineWidth = Math.max(1.5, pr * 0.42);
            ctx.beginPath();
            ctx.ellipse(px, py, pr * 2.35, pr * 0.75, -0.25, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.fillStyle = palKey === "ega" ? p.col : shaded(palKey, i % 6, 1.0);
          ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();

          if (p.moon) {
            const ma = realSec * 5.2;
            const mx = px + Math.cos(ma) * (pr * 2.6), my = py + Math.sin(ma) * (pr * 1.7);
            ctx.fillStyle = palKey === "ega" ? "#e2e6ec" : shaded(palKey, 0, 0.9);
            ctx.beginPath(); ctx.arc(mx, my, Math.max(1.2, pr * 0.36), 0, Math.PI * 2); ctx.fill();
          }
        }
        return true;
      }

      case "helix": {
        // Properly Z-sorted 3D DNA Double Helix (back strand -> base-pair rungs -> front glossy strand!)
        const amp = minS * 0.24;
        const N = 26;
        const items = [];
        for (let i = 0; i < N; i++) {
          const f = i / (N - 1);
          const x = w * (0.08 + f * 0.84);
          const a = f * Math.PI * 4 + realSec * 2.4;
          const y1 = cy + Math.sin(a) * amp, z1 = Math.cos(a);
          const y2 = cy + Math.sin(a + Math.PI) * amp, z2 = -z1;
          const midY = (y1 + y2) * 0.5;
          items.push({ kind: "rung", x, y1, y2, midY, z: 0, pair: i & 1 });
          items.push({ kind: "node", x, y: y1, z: z1, strand: 0 });
          items.push({ kind: "node", x, y: y2, z: z2, strand: 1 });
        }
        items.sort((a, b) => a.z - b.z);
        const baseR = Math.max(2.5, minS * 0.017);
        for (const it of items) {
          if (it.kind === "rung") {
            ctx.lineWidth = Math.max(1.2, baseR * 0.42);
            ctx.strokeStyle = palKey === "ega" ? (it.pair ? "#ffcf48" : "#54f078") : shaded(palKey, 2, 0.72);
            ctx.beginPath(); ctx.moveTo(it.x, it.y1); ctx.lineTo(it.x, it.midY); ctx.stroke();
            ctx.strokeStyle = palKey === "ega" ? (it.pair ? "#ff5c6c" : "#4ca6ff") : shaded(palKey, 4, 0.72);
            ctx.beginPath(); ctx.moveTo(it.x, it.midY); ctx.lineTo(it.x, it.y2); ctx.stroke();
          } else {
            const depth01 = (it.z + 1) * 0.5;
            const r = baseR * (0.68 + depth01 * 0.55);
            ctx.fillStyle = palKey === "ega"
              ? (it.strand === 0
                  ? `rgb(${Math.round(45 + 60*depth01)},${Math.round(140 + 115*depth01)},255)`
                  : `rgb(255,${Math.round(60 + 70*depth01)},${Math.round(130 + 100*depth01)})`)
              : shaded(palKey, it.strand ? 4 : 0, 0.4 + depth01 * 0.75);
            ctx.beginPath(); ctx.arc(it.x, it.y, r, 0, Math.PI * 2); ctx.fill();
            if (depth01 > 0.45) {
              ctx.fillStyle = "rgba(255,255,255,0.6)";
              ctx.beginPath(); ctx.arc(it.x - r * 0.28, it.y - r * 0.28, r * 0.26, 0, Math.PI * 2); ctx.fill();
            }
          }
        }
        return true;
      }

      case "cubefield": {
        // Z-sorted 3D tumbling hidden-line cubes flying past camera
        const f = minS * 0.86;
        const verts = [
          v3(-0.42,-0.42,-0.42), v3(0.42,-0.42,-0.42), v3(0.42,0.42,-0.42), v3(-0.42,0.42,-0.42),
          v3(-0.42,-0.42, 0.42), v3(0.42,-0.42, 0.42), v3(0.42,0.42, 0.42), v3(-0.42,0.42, 0.42)
        ];
        const faces = [[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]];
        const r = rng(0xC0BE1996);
        const cubes = [];
        const nCubes = Math.max(10, Math.round(18 * dMul));
        for (let i = 0; i < nCubes; i++) {
          const bx = (r() - 0.5) * 7.8;
          const by = (r() - 0.5) * 4.6;
          const z = 1.2 + (1 - ((realSec * 0.36 + r()) % 1)) * 10.5;
          if (Math.hypot(bx, by) < 0.7 && z < 2.5) continue;
          cubes.push({ i, bx, by, z });
        }
        cubes.sort((a, b) => b.z - a.z);
        for (const cb of cubes) {
          const fog = Math.max(0.16, 1 - cb.z / 12.0);
          const rot = verts.map((v) => vRot(v, realSec * 1.4 + cb.i, realSec * 1.9 + cb.i * 0.7, 0));
          const stroke = shaded(palKey, cb.i % 6, fog * 1.05);
          const fill = shaded(palKey, cb.i % 6, fog * 0.18);
          for (const [a, b, c, d] of faces) {
            const va = rot[a], vb = rot[b], vd = rot[d];
            // Backface culling in view space
            const ux = vb.x - va.x, uy = vb.y - va.y, uz = vb.z - va.z;
            const wx = vd.x - va.x, wy = vd.y - va.y, wz = vd.z - va.z;
            const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
            if (nx * (va.x + cb.bx) + ny * (va.y + cb.by) + nz * (va.z + cb.z) >= 0) continue;
            const prj = (v) => {
              const s = f / Math.max(0.25, v.z + cb.z);
              return { x: cx + (v.x + cb.bx) * s, y: cy + (v.y + cb.by) * s };
            };
            fillPoly(ctx, [prj(va), prj(vb), prj(rot[c]), prj(vd)], fill, stroke);
          }
        }
        return true;
      }

      case "raindropsglass": {
        // Night city lights behind dark glass + sliding water droplets (stepped 16-bit bands, zero smooth CSS gradient)
        const bands = ["#040712", "#060a17", "#080d1d", "#0b1223", "#0d1629"];
        const bh = Math.ceil(h / bands.length);
        for (let b = 0; b < bands.length; b++) {
          ctx.fillStyle = palKey === "ega" ? bands[b] : "#050505";
          ctx.fillRect(0, b * bh, w, bh + 1);
        }

        const br = rng(0xB04E1997);
        for (let i = 0; i < 18; i++) {
          const bx = br() * w, by = (0.25 + br() * 0.65) * h, rad = (16 + br() * 34) * (minS / 480);
          ctx.fillStyle = palKey === "ega"
            ? ["rgba(255,180,70,0.12)", "rgba(255,70,90,0.10)", "rgba(80,190,255,0.11)"][i % 3]
            : shaded(palKey, i % 4, 0.7, 0.09);
          ctx.beginPath(); ctx.arc(bx, by, rad, 0, Math.PI * 2); ctx.fill();
        }

        const r = rng(0xD2091997);
        const nDrops = Math.max(18, Math.round(36 * dMul));
        for (let i = 0; i < nDrops; i++) {
          const baseX = r() * w;
          const spd = 0.06 + r() * 0.14;
          const p = (realSec * spd + r() * 5) % 1;
          // Slight jerky surface-tension slip + meander
          const slip = p + Math.sin(p * 22 + i) * 0.008;
          const y = slip * (h + 24) - 12;
          const x = baseX + Math.sin(p * 9 + i * 1.7) * 4;
          const rad = Math.max(2.2, (3.2 + r() * 5.2) * (minS / 480));

          // Glistening wet bead trail above sliding drop
          ctx.fillStyle = palKey === "ega" ? "rgba(180, 215, 255, 0.16)" : shaded(palKey, 0, 0.8, 0.16);
          for (let k = 1; k <= 4; k++) {
            ctx.beginPath(); ctx.arc(x, y - k * rad * 1.5, rad * (0.38 - k * 0.06), 0, Math.PI * 2); ctx.fill();
          }

          // Drop shadow/upper dark rim + bright bottom meniscus refraction
          ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
          ctx.beginPath(); ctx.ellipse(x, y - rad * 0.18, rad * 0.92, rad * 1.15, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = palKey === "ega" ? "rgba(165, 215, 255, 0.52)" : shaded(palKey, 0, 0.85, 0.5);
          ctx.beginPath(); ctx.ellipse(x, y, rad * 0.88, rad * 1.1, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
          ctx.beginPath(); ctx.arc(x, y + rad * 0.42, rad * 0.36, 0, Math.PI * 2); ctx.fill();
        }
        return true;
      }

      case "breakout": {
        // Real persistent autonomous Atari Breakout simulation!
        const target = Math.floor(realSec * 60);
        if (breakout.tick < 0) breakout.tick = target - 1;
        const steps = Math.min(20, Math.max(0, target - breakout.tick));
        for (let k = 0; k < steps; k++) { breakout.tick++; stepBreakoutOnce(); }
        breakout.tick = target;

        // Score HUD at top
        const dh = Math.max(8, Math.round(h * 0.055)), dw = Math.round(dh * 0.56);
        const sStr = String(breakout.score).padStart(4, "0");
        draw7SegString(ctx, sStr, w * 0.06, h * 0.03, dw, dh, Math.max(2, dw * 0.25), shaded(palKey, 0, 0.95), null);

        // 6-row Atari rainbow brick wall
        const rowCols = ["#e8352c", "#f2851d", "#f5d423", "#2fd452", "#28c7e8", "#4f6ef7"];
        const wallX = w * 0.04, wallW = w * 0.92, wallY = h * 0.15, wallH = h * 0.30;
        const cw = wallW / BR_COLS, ch = wallH / BR_ROWS;
        const pad = Math.max(1, Math.min(cw, ch) * 0.09);
        for (let r = 0; r < BR_ROWS; r++) {
          ctx.fillStyle = palKey === "ega" ? rowCols[r] : shaded(palKey, r % 6, 0.95);
          for (let c = 0; c < BR_COLS; c++) {
            if (!breakout.bricks[r * BR_COLS + c]) continue;
            ctx.fillRect(wallX + c * cw + pad, wallY + r * ch + pad, cw - pad * 2, ch - pad * 2);
          }
        }

        // Paddle & Ball
        const pw = w * 0.15, ph = Math.max(4, h * 0.024);
        ctx.fillStyle = palKey === "ega" ? "#45d9ff" : shaded(palKey, 0, 1.05);
        ctx.fillRect(breakout.px * w - pw * 0.5, h * 0.90, pw, ph);

        const br = Math.max(2.5, minS * 0.014);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(breakout.bx * w - br, breakout.by * h - br, br * 2, br * 2);
        return true;
      }

      case "pong": {
        // Real persistent autonomous Atari Pong simulation with 7-segment arcade scoreboard!
        const target = Math.floor(realSec * 60);
        if (pong.tick < 0) pong.tick = target - 1;
        const steps = Math.min(20, Math.max(0, target - pong.tick));
        for (let k = 0; k < steps; k++) { pong.tick++; stepPongOnce(); }
        pong.tick = target;

        const fg = palKey === "ega" ? "#f0f4f8" : shaded(palKey, 0, 1.05);
        const dim = palKey === "ega" ? "rgba(240,244,248,0.42)" : shaded(palKey, 0, 0.55);

        // Dashed center net
        const netW = Math.max(2, Math.round(w * 0.006));
        const dashH = Math.max(5, Math.round(h * 0.032));
        ctx.fillStyle = dim;
        for (let y = dashH * 0.5; y < h - dashH * 0.5; y += dashH * 1.8) {
          ctx.fillRect(Math.round(cx - netW * 0.5), Math.round(y), netW, dashH);
        }

        // Classic big Atari 7-segment scores left & right of net
        const dh = Math.max(12, Math.round(h * 0.11)), dw = Math.round(dh * 0.55), gap = Math.max(2, Math.round(dw * 0.25));
        const sL = String(pong.scoreL).padStart(2, "0"), sR = String(pong.scoreR).padStart(2, "0");
        draw7SegString(ctx, sL, cx - w * 0.18 - dw, h * 0.07, dw, dh, gap, dim, null);
        draw7SegString(ctx, sR, cx + w * 0.10, h * 0.07, dw, dh, gap, dim, null);

        // Paddles & Square Ball
        const pw = Math.max(3, Math.round(w * 0.015)), ph = Math.round(h * 0.18);
        ctx.fillStyle = fg;
        ctx.fillRect(Math.round(w * 0.055), Math.round(pong.pL * h - ph * 0.5), pw, ph);
        ctx.fillRect(Math.round(w * 0.945 - pw), Math.round(pong.pR * h - ph * 0.5), pw, ph);

        const bs = Math.max(4, Math.round(minS * 0.024));
        ctx.fillRect(Math.round(pong.bx * w - bs * 0.5), Math.round(pong.by * h - bs * 0.5), bs, bs);
        return true;
      }

      case "snake": {
        // Real persistent autonomous QBasic NIBBLES.BAS / Snake simulation!
        const target = Math.floor(realSec * 13);
        if (snakeSim.tick < 0) snakeSim.tick = target - 1;
        const steps = Math.min(15, Math.max(0, target - snakeSim.tick));
        for (let k = 0; k < steps; k++) { snakeSim.tick++; stepSnakeOnce(); }
        snakeSim.tick = target;

        const cw = w / SN_W, ch = h / SN_H;
        // Classic QBasic coral/crimson arena border wall
        ctx.fillStyle = palKey === "ega" ? "#b83232" : shaded(palKey, 4, 0.55);
        ctx.fillRect(0, 0, w, ch * 0.85);
        ctx.fillRect(0, h - ch * 0.85, w, ch * 0.85);
        ctx.fillRect(0, 0, cw * 0.85, h);
        ctx.fillRect(w - cw * 0.85, 0, cw * 0.85, h);

        // Glowing apple target
        const fx = snakeSim.food.x * cw, fy = snakeSim.food.y * ch;
        ctx.fillStyle = palKey === "ega" ? "#ff3b30" : shaded(palKey, 3, 1.15);
        ctx.fillRect(fx + 1, fy + 1, Math.max(2, cw - 2), Math.max(2, ch - 2));

        // Snake body + bright yellow/green head
        for (let i = snakeSim.body.length - 1; i >= 0; i--) {
          const seg = snakeSim.body[i];
          const fade = 0.52 + 0.48 * (1 - i / snakeSim.body.length);
          ctx.fillStyle = palKey === "ega"
            ? (i === 0 ? "#ffff55" : `rgb(${Math.round(55*fade)},${Math.round(235*fade)},${Math.round(85*fade)})`)
            : shaded(palKey, i === 0 ? 3 : 0, fade);
          ctx.fillRect(seg.x * cw + 1, seg.y * ch + 1, Math.max(2, cw - 2), Math.max(2, ch - 2));
        }
        return true;
      }

      case "langtonsant": {
        // Persistent 112x70 Langton's Ant building the famous 10,000+ step emergent diagonal highway!
        const target = Math.floor(realSec * 60);
        if (antSim.tick < 0) {
          resetAnt();
          stepAntBatch(850); // start mid-evolution so screen isn't a single dot on frame 0
          antSim.tick = target;
        } else {
          const ticks = Math.min(12, Math.max(0, target - antSim.tick));
          if (ticks > 0) stepAntBatch(ticks * 22);
          antSim.tick = target;
        }

        const BW = ANT_W * 3;
        const black32 = pack32R(0, 0, 0);
        const cellRGB = palKey === "ega" ? [82, 230, 245] : (ACCENTS[palKey] || ACCENTS.ega)[0];
        const cell32 = pack32R(cellRGB[0], cellRGB[1], cellRGB[2]);
        const antRGB = palKey === "ega" ? [255, 58, 48] : (ACCENTS[palKey] || ACCENTS.ega)[2];
        const ant32 = pack32R(antRGB[0], antRGB[1], antRGB[2]);
        antBuf32.fill(black32);
        const grid = antSim.grid;
        for (let y = 0; y < ANT_H; y++) {
          const gRow = y * ANT_W, yBase = y * 3;
          const r0 = yBase * BW, r1 = (yBase + 1) * BW;
          for (let x = 0; x < ANT_W; x++) {
            if (grid[gRow + x]) {
              const xb = x * 3;
              antBuf32[r0 + xb] = cell32; antBuf32[r0 + xb + 1] = cell32;
              antBuf32[r1 + xb] = cell32; antBuf32[r1 + xb + 1] = cell32;
            }
          }
        }
        // Bright red/amber Ant cursor (3x3)
        const ax = antSim.x * 3, ay = antSim.y * 3;
        for (let py = 0; py < 3; py++) {
          const row = (ay + py) * BW + ax;
          antBuf32[row] = ant32; antBuf32[row + 1] = ant32; antBuf32[row + 2] = ant32;
        }
        antCtx.putImageData(antImg, 0, 0);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(antCanvas, 0, 0, w, h);
        ctx.restore();
        return true;
      }

      case "circuit": {
        // Authentic 90s PCB Motherboard: dark solder mask, DIP/QFP IC packages with pins, 45/90 copper traces, vias & live signal pulses!
        ctx.fillStyle = palKey === "ega" ? "#04160e" : "#040404";
        ctx.fillRect(0, 0, w, h);

        const traceCol = palKey === "ega" ? "#1d8a56" : shaded(palKey, 0, 0.55);
        const padCol = palKey === "ega" ? "#d6b24a" : shaded(palKey, 3, 0.85);
        const pulseCol = palKey === "ega" ? "#7dffb3" : shaded(palKey, 0, 1.2);

        // Copper traces + annular via pads + traveling logic pulses
        ctx.lineWidth = Math.max(1.1, minS * 0.003);
        for (let i = 0; i < PCB_LAYOUT.traces.length; i++) {
          const tr = PCB_LAYOUT.traces[i];
          const pts = tr.pts;
          ctx.strokeStyle = traceCol;
          ctx.beginPath();
          for (let k = 0; k < pts.length; k++) {
            const px = pts[k].x * w, py = pts[k].y * h;
            k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.stroke();

          // End via pad with dark drill hole
          const last = pts[pts.length - 1];
          const vr = Math.max(1.8, minS * 0.006);
          ctx.fillStyle = padCol;
          ctx.beginPath(); ctx.arc(last.x * w, last.y * h, vr, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#04160e";
          ctx.beginPath(); ctx.arc(last.x * w, last.y * h, vr * 0.45, 0, Math.PI * 2); ctx.fill();

          // Signal packet gliding along segments
          const u = ((realSec * tr.speed + tr.phase) % 1) * (pts.length - 1);
          const sIdx = Math.min(pts.length - 2, Math.floor(u));
          const sf = u - sIdx;
          const sx = (pts[sIdx].x + (pts[sIdx + 1].x - pts[sIdx].x) * sf) * w;
          const sy = (pts[sIdx].y + (pts[sIdx + 1].y - pts[sIdx].y) * sf) * h;
          ctx.fillStyle = pulseCol;
          ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.6, minS * 0.0055), 0, Math.PI * 2); ctx.fill();
        }

        // DIP / QFP Microchips with silver gull-wing pins & silkscreen
        for (const ch of PCB_LAYOUT.chips) {
          const cw = ch.w * w, chH = ch.h * h;
          const x0 = ch.x * w - cw * 0.5, y0 = ch.y * h - chH * 0.5;
          const pinL = Math.max(2, minS * 0.01);
          ctx.fillStyle = palKey === "ega" ? "#b8c0c8" : shaded(palKey, 0, 0.75);
          const nPins = 7;
          for (let p = 0; p < nPins; p++) {
            const fx = x0 + cw * (0.14 + (0.72 * p) / (nPins - 1));
            ctx.fillRect(fx - 1, y0 - pinL, 2, pinL);
            ctx.fillRect(fx - 1, y0 + chH, 2, pinL);
            if (ch.qfp) {
              const fy = y0 + chH * (0.14 + (0.72 * p) / (nPins - 1));
              ctx.fillRect(x0 - pinL, fy - 1, pinL, 2);
              ctx.fillRect(x0 + cw, fy - 1, pinL, 2);
            }
          }
          ctx.fillStyle = "#16181c";
          ctx.fillRect(x0, y0, cw, chH);
          ctx.strokeStyle = "#3a4048";
          ctx.lineWidth = 1;
          ctx.strokeRect(x0, y0, cw, chH);
          if (w >= 320) {
            ctx.fillStyle = "rgba(220,228,235,0.75)";
            ctx.font = `${Math.max(8, Math.round(minS * 0.022))}px monospace`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(ch.label, ch.x * w, ch.y * h);
          }
        }
        return true;
      }

      case "sonar": {
        // Submarine Active Acoustic Sonar Scope with polar grid, expanding ping waves & submerged echo returns!
        const R = minS * 0.44;
        ctx.strokeStyle = palKey === "ega" ? "rgba(32, 185, 195, 0.28)" : shaded(palKey, 0, 0.6, 0.28);
        ctx.lineWidth = 1;
        for (let k = 1; k <= 4; k++) {
          ctx.beginPath(); ctx.arc(cx, cy, R * k * 0.25, 0, Math.PI * 2); ctx.stroke();
        }
        for (let d = 0; d < 6; d++) {
          const a = (d * Math.PI) / 6;
          ctx.beginPath();
          ctx.moveTo(cx - Math.cos(a) * R, cy - Math.sin(a) * R);
          ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
          ctx.stroke();
        }

        // Expanding acoustic ping waves + illuminated submerged contacts when wave passes over them!
        const contacts = [
          { a: 0.75, d: 0.58 }, { a: 2.35, d: 0.42 }, { a: 4.10, d: 0.74 }, { a: 5.45, d: 0.33 }
        ];
        for (let i = 0; i < 3; i++) {
          const f = (realSec * 0.38 + i / 3) % 1;
          const alpha = (1 - f) * (1 - f);
          ctx.strokeStyle = palKey === "ega" ? `rgba(64, 245, 255, ${alpha.toFixed(3)})` : shaded(palKey, 0, 1.05, alpha);
          ctx.lineWidth = 1.2 + (1 - f) * 2.5;
          ctx.beginPath(); ctx.arc(cx, cy, R * f, 0, Math.PI * 2); ctx.stroke();

          for (const c of contacts) {
            const distWave = f - c.d;
            if (distWave >= 0 && distWave < 0.32) {
              const ca = 1 - distWave / 0.32;
              const bx = cx + Math.cos(c.a + realSec * 0.03) * (R * c.d);
              const by = cy + Math.sin(c.a + realSec * 0.03) * (R * c.d);
              ctx.fillStyle = palKey === "ega" ? `rgba(130, 255, 255, ${(ca * 0.85).toFixed(3)})` : shaded(palKey, 0, 1.15, ca * 0.85);
              ctx.beginPath(); ctx.arc(bx, by, Math.max(2.5, R * 0.025), 0, Math.PI * 2); ctx.fill();
              ctx.strokeStyle = palKey === "ega" ? `rgba(130, 255, 255, ${(ca * 0.45).toFixed(3)})` : shaded(palKey, 0, 1.0, ca * 0.45);
              ctx.lineWidth = 1;
              ctx.beginPath(); ctx.arc(bx, by, Math.max(4, R * 0.025 + distWave * R * 0.25), 0, Math.PI * 2); ctx.stroke();
            }
          }
        }
        ctx.fillStyle = palKey === "ega" ? "#7dffff" : shaded(palKey, 0, 1.1);
        ctx.beginPath(); ctx.arc(cx, cy, Math.max(2.5, R * 0.018), 0, Math.PI * 2); ctx.fill();
        return true;
      }
    }
    return false;
  }

  window.StarfieldRetroModes = { LIST, draw };
})();

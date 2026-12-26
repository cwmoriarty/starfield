/* Starfield — High-fidelity, zero-GC 60fps renderers for 13 iconic 1991–1998 classics:
 *   Fire (Doom/Iguana VGA heat buffer), Plasma (Second Reality LUT sine plasma),
 *   3D Tunnel (1994 DOS polar LUT texture-mapped tunnel), Mandelbrot & Julia (Fractint DAC cycle),
 *   Metaballs, TV Static, Conway's Game of Life (with glider/spaceship injectors),
 *   Bézier (authentic Win95 ssbezier.scr), Bounce Ball (Amiga Boing!),
 *   Fish Tank (After Dark Fish!), Radar (ATC PPI scope), City Skyline (After Dark Starry Night)
 */
(function () {
  "use strict";

  const offCanvas = document.createElement("canvas");
  const offCtx = offCanvas.getContext("2d");

  const imgCache = new Map();
  function ensureBuf(w, h) {
    if (offCanvas.width !== w || offCanvas.height !== h) {
      offCanvas.width = w;
      offCanvas.height = h;
    }
    const key = `${w}x${h}`;
    let img = imgCache.get(key);
    if (!img) {
      img = offCtx.createImageData(w, h);
      imgCache.set(key, img);
    }
    return img;
  }

  let useSmoothBlit = true;
  function blit(dstCtx, w, h, smooth) {
    dstCtx.save();
    dstCtx.imageSmoothingEnabled = useSmoothBlit && smooth;
    dstCtx.drawImage(offCanvas, 0, 0, w, h);
    dstCtx.restore();
  }

  function palRampRGB(palKey, v) {
    const t = Math.max(0, Math.min(1, v));
    if (palKey === "amber") return [Math.round(255 * Math.pow(t, 0.72)), Math.round(190 * Math.pow(t, 1.15)), Math.round(80 * Math.pow(t, 2.2))];
    if (palKey === "phosphor") return [Math.round(160 * Math.pow(t, 2.0)), Math.round(255 * Math.pow(t, 0.75)), Math.round(150 * Math.pow(t, 1.9))];
    if (palKey === "mono") { const g = Math.round(255 * t); return [g, g, g]; }
    // Cyclic smooth 256-color VGA DAC spectrum (wraps cleanly 0 -> 1 -> 0 for Fractint/Plasma palette cycling!)
    const a = t * Math.PI * 2;
    const r = Math.round(128 + 127 * Math.sin(a));
    const g = Math.round(128 + 127 * Math.sin(a + 2.094395));
    const b = Math.round(128 + 127 * Math.sin(a + 4.188790));
    return [r, g, b];
  }

  function fireRampRGB(palKey, h) {
    const v = Math.max(0, Math.min(1, h / 255));
    if (palKey !== "ega") {
      if (palKey === "mono") { const g = Math.round(255 * v); return [g, g, g]; }
      return palRampRGB(palKey, v);
    }
    if (v < 0.06) return [0, 0, 0];
    if (v < 0.28) { const f = (v - 0.06) / 0.22; return [Math.round(f * 155), 0, Math.round(f * 12)]; }
    if (v < 0.56) { const f = (v - 0.28) / 0.28; return [155 + Math.round(f * 100), Math.round(f * 125), 0]; }
    if (v < 0.84) { const f = (v - 0.56) / 0.28; return [255, 125 + Math.round(f * 123), Math.round(f * 50)]; }
    const f = (v - 0.84) / 0.16; return [255, 248 + Math.round(f * 7), 50 + Math.round(f * 205)];
  }

  // Precomputed 256-entry VGA DAC palettes
  const PAL_LUT = {};
  const FIRE_LUT = {};
  for (const pk of ["ega", "amber", "phosphor", "mono"]) {
    const p = new Uint8Array(256 * 3);
    const f = new Uint8Array(256 * 3);
    for (let i = 0; i < 256; i++) {
      const [r, g, b] = palRampRGB(pk, i / 255);
      p[i * 3] = r; p[i * 3 + 1] = g; p[i * 3 + 2] = b;
      const [fr, fg, fb] = fireRampRGB(pk, i);
      f[i * 3] = fr; f[i * 3 + 1] = fg; f[i * 3 + 2] = fb;
    }
    PAL_LUT[pk] = p;
    FIRE_LUT[pk] = f;
  }

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }

  function tri(v) { const m = ((v % 2) + 2) % 2; return m <= 1 ? m : 2 - m; }

  // -------- Precomputed Sine & Tunnel Polar LUTs (authentic 1994 DOS demoscene speed!) --------
  const SIN1024 = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) SIN1024[i] = Math.sin((i / 1024) * Math.PI * 2);

  // Seamless 64x64 procedural riveted stone/tech panel tunnel texture (values 0..255)
  const TUN_TEX = new Uint8Array(64 * 64);
  (function initTunnelTex() {
    const r = rng(0x1994FC20);
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        // Running-bond stone/panel tiles (16x16 tiles) with beveled mortar & noisy surface grain
        const row = y >> 4;
        const bx = (x + (row & 1) * 16) & 31;
        const by = y & 15;
        const mortar = bx < 2 || by < 2;
        const bevelHi = !mortar && (bx === 2 || by === 2);
        const bevelLo = !mortar && (bx === 31 || by === 15);
        const checkerTint = (((x >> 5) + row) & 1) ? 176 : 118;
        const grain = Math.round((r() - 0.5) * 34);
        let val = mortar ? 28 : checkerTint + grain + (bevelHi ? 42 : bevelLo ? -36 : 0);
        TUN_TEX[y * 64 + x] = Math.max(8, Math.min(252, val));
      }
    }
  })();

  // Centered 400x240 polar lookup table so any 200x120 shifted tunnel window needs ZERO atan2/hypot per pixel!
  const TW = 200, TH = 120, TLW = 400, TLH = 240;
  const TUN_DEPTH = new Uint16Array(TLW * TLH);
  const TUN_ANGLE = new Uint16Array(TLW * TLH);
  const TUN_SHADE = new Uint8Array(TLW * TLH);
  (function initTunnelPolar() {
    const cx = TLW * 0.5, cy = TLH * 0.5;
    for (let y = 0; y < TLH; y++) {
      const dy = (y - cy) / TH;
      for (let x = 0; x < TLW; x++) {
        const dx = ((x - cx) / TW) * 1.65;
        const dist = Math.hypot(dx, dy);
        const idx = y * TLW + x;
        const safeD = Math.max(0.018, dist);
        TUN_DEPTH[idx] = Math.round((28.0 / safeD) * 16) & 0xFFFF;
        // 4 full texture wraps around 2*PI -> exact integer wrap, ZERO seam at +-PI!
        const ang01 = Math.atan2(dy, dx) / (Math.PI * 2) + 0.5;
        TUN_ANGLE[idx] = Math.round(ang01 * 256 * 16) & 0xFFFF;
        TUN_SHADE[idx] = Math.min(255, Math.max(0, Math.round(Math.min(1, dist * 2.65) * 255)));
      }
    }
  })();

  // -------- Persistent 60Hz Fire Buffer --------
  const FW = 160, FH = 100;
  const fireBuf = new Float32Array(FW * FH);
  let fireSimStep = -1;
  let fireSeed = 0x1993D00D;

  // -------- Persistent Metaballs Scratch --------
  const metaBX = new Float32Array(6);
  const metaBY = new Float32Array(6);
  const metaBR = new Float32Array([0.017, 0.025, 0.016, 0.023, 0.018, 0.021]);
  const metaDX2 = new Float32Array(6 * 160);

  // -------- Persistent Conway's Game of Life (96x54 crisp cells + glider/spaceship injectors) --------
  const LW = 96, LH = 54;
  let lifeCur = new Uint8Array(LW * LH);
  let lifeNext = new Uint8Array(LW * LH);
  let lifeTrail = new Uint8Array(LW * LH);
  let lifeLastTick = -1;
  let lifeStagnantTicks = 0;

  const LIFE_PATTERNS = [
    // Gosper-class gliders (4 orientations), LWSS spaceship, R-pentomino, Acorn
    [[1,0],[2,1],[0,2],[1,2],[2,2]],
    [[0,0],[1,0],[2,0],[0,1],[1,2]],
    [[1,0],[2,0],[3,0],[4,0],[0,1],[4,1],[4,2],[0,3],[3,3]], // LWSS
    [[1,0],[2,0],[0,1],[1,1],[1,2]], // R-pentomino
    [[1,0],[3,1],[0,2],[1,2],[4,2],[5,2],[6,2]] // Acorn
  ];

  function stampLifePattern(grid, pat, ox, oy, flipX, flipY) {
    for (const [px, py] of pat) {
      const x = (ox + (flipX ? -px : px) + LW) % LW;
      const y = (oy + (flipY ? -py : py) + LH) % LH;
      const idx = y * LW + x;
      grid[idx] = 1;
      lifeTrail[idx] = 255;
    }
  }

  (function seedLife() {
    const r = rng(0x199211FE);
    for (let i = 0; i < LW * LH; i++) {
      const on = r() < 0.24 ? 1 : 0;
      lifeCur[i] = on;
      lifeTrail[i] = on ? 255 : 0;
    }
  })();

  // -------- Precomputed Mandelbrot/Julia Coordinate Scratch --------
  const fracX = new Float32Array(200);
  const fracY = new Float32Array(120);

  // -------- Precomputed Starry Night City Skyline Geometry --------
  const SKYLINE_BLDGS = (() => {
    const r = rng(0x1991AD57);
    const layers = [[], [], []];
    for (let ly = 0; ly < 3; ly++) {
      let x = -0.02;
      while (x < 1.02) {
        const w = (ly === 0 ? 0.055 : ly === 1 ? 0.068 : 0.082) * (0.7 + r() * 0.75);
        const h = (ly === 0 ? 0.26 : ly === 1 ? 0.20 : 0.14) + r() * (ly === 0 ? 0.34 : ly === 1 ? 0.36 : 0.32);
        const style = Math.floor(r() * 4); // 0=flat, 1=stepped Art Deco, 2=spire, 3=gable/crown
        const cols = Math.max(3, Math.floor(w * 95));
        const rows = Math.max(5, Math.floor(h * 55));
        const seed = Math.floor(r() * 100000);
        layers[ly].push({ x, w, h, style, cols, rows, seed, hasBeacon: ly >= 1 && h > 0.38 && r() < 0.55 });
        x += w * (0.82 + r() * 0.24);
      }
    }
    return layers;
  })();

  function stepFireOnce() {
    let s = fireSeed | 0;
    const nextRand = () => {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return (s >>> 0) / 4294967296;
    };
    const tPlume = fireSimStep * 0.055;
    // Bottom 2 rows: convective ember bed + dancing hot plumes
    for (let x = 0; x < FW; x++) {
      const plume = 0.5 + 0.5 * Math.sin(x * 0.11 + tPlume) * Math.cos(x * 0.07 - tPlume * 0.8);
      const hot = nextRand() < (0.68 + plume * 0.28);
      fireBuf[(FH - 1) * FW + x] = hot ? 225 + nextRand() * 30 : 85 + nextRand() * 85;
      fireBuf[(FH - 2) * FW + x] = nextRand() < 0.76 ? 210 + nextRand() * 45 : fireBuf[(FH - 1) * FW + x] * 0.88;
    }
    // Upward advection + lateral turbulence + calibrated cooling (reaches ~72% screen height)
    for (let y = 0; y < FH - 2; y++) {
      const row = y * FW, r1 = (y + 1) * FW, r2 = (y + 2) * FW;
      for (let x = 0; x < FW; x++) {
        const xL = x === 0 ? FW - 1 : x - 1;
        const xR = x === FW - 1 ? 0 : x + 1;
        const avg = (fireBuf[r1 + xL] + fireBuf[r1 + x] + fireBuf[r1 + xR] + fireBuf[r2 + x]) * 0.25;
        const cool = 0.72 + nextRand() * 1.95;
        const drift = nextRand() < 0.28 ? (nextRand() < 0.5 ? -1 : 1) : 0;
        const dst = (x + drift + FW) % FW;
        fireBuf[row + dst] = avg > cool ? avg - cool : 0;
      }
    }
    fireSeed = s;
  }

  let tvSeed = 0x1995CAFE;

  function draw(mode, ctx, w, h, elapsed, palKey, isHD) {
    useSmoothBlit = isHD !== false;
    // Note: elapsed advances at 0.22 * speedStep per real second (~1.0 in 4.54s at Normal speed)
    const realSec = elapsed / 0.22;
    const t = elapsed * 0.42;

    if (mode === "fire") {
      const targetStep = Math.floor(realSec * 50);
      if (fireSimStep < 0) {
        fireSimStep = targetStep - 36;
        for (let k = 0; k < 36; k++) { fireSimStep++; stepFireOnce(); }
      } else {
        const diff = targetStep - fireSimStep;
        const steps = diff < 0 ? 1 : Math.min(3, diff);
        for (let k = 0; k < steps; k++) { fireSimStep++; stepFireOnce(); }
      }
      fireSimStep = targetStep;

      const visH = FH - 2; // hide raw 2-row generator strip at very bottom
      const img = ensureBuf(FW, visH);
      const d = img.data;
      const lut = FIRE_LUT[palKey] || FIRE_LUT.ega;
      for (let i = 0; i < FW * visH; i++) {
        const li = Math.min(255, Math.max(0, fireBuf[i] | 0)) * 3;
        const p = i * 4;
        d[p] = lut[li]; d[p + 1] = lut[li + 1]; d[p + 2] = lut[li + 2]; d[p + 3] = 255;
      }
      offCtx.putImageData(img, 0, 0);
      blit(ctx, w, h, true);
      return true;
    }

    if (mode === "plasma") {
      const W = 160, H = 100;
      const img = ensureBuf(W, H), d = img.data;
      const lut = PAL_LUT[palKey] || PAL_LUT.ega;
      const p1 = (realSec * 95) | 0;
      const p2 = (realSec * -72) | 0;
      const p3 = (realSec * 58) | 0;
      const palShift = (realSec * 42) | 0;
      const cx0 = W * 0.5 + Math.sin(realSec * 0.7) * 42;
      const cy0 = H * 0.5 + Math.cos(realSec * 0.55) * 28;

      for (let y = 0; y < H; y++) {
        const sY = SIN1024[(y * 13 + p2) & 1023] + SIN1024[(y * 7 - p1) & 1023] * 0.6;
        const dy2 = (y - cy0) * (y - cy0);
        for (let x = 0; x < W; x++) {
          const sX = SIN1024[(x * 11 + p1) & 1023] + SIN1024[((x + y) * 8 + p3) & 1023] * 0.75;
          const dist = Math.sqrt((x - cx0) * (x - cx0) + dy2);
          const sR = SIN1024[(((dist * 19) | 0) + p2) & 1023];
          const idx = ((((sX + sY + sR) * 42 + 128 + palShift) | 0) & 255) * 3;
          const p = (y * W + x) * 4;
          d[p] = lut[idx]; d[p + 1] = lut[idx + 1]; d[p + 2] = lut[idx + 2]; d[p + 3] = 255;
        }
      }
      offCtx.putImageData(img, 0, 0);
      blit(ctx, w, h, true);
      return true;
    }

    if (mode === "metaballs") {
      const W = 160, H = 96;
      const img = ensureBuf(W, H), d = img.data;
      const lut = PAL_LUT[palKey] || PAL_LUT.ega;
      const aspect = 1.65;
      for (let i = 0; i < 6; i++) {
        metaBX[i] = 0.5 + 0.33 * Math.cos(realSec * (0.48 + i * 0.11) + i * 1.4);
        metaBY[i] = 0.5 + 0.33 * Math.sin(realSec * (0.41 + i * 0.09) + i * 2.1);
        const bx = metaBX[i];
        const base = i * W;
        for (let x = 0; x < W; x++) {
          const dx = (x / W - bx) * aspect;
          metaDX2[base + x] = dx * dx;
        }
      }
      const palShift = (realSec * 22) | 0;
      for (let y = 0; y < H; y++) {
        const ny = y / H;
        const dy0 = ny - metaBY[0], dy02 = dy0 * dy0;
        const dy1 = ny - metaBY[1], dy12 = dy1 * dy1;
        const dy2 = ny - metaBY[2], dy22 = dy2 * dy2;
        const dy3 = ny - metaBY[3], dy32 = dy3 * dy3;
        const dy4 = ny - metaBY[4], dy42 = dy4 * dy4;
        const dy5 = ny - metaBY[5], dy52 = dy5 * dy5;
        for (let x = 0; x < W; x++) {
          const sum =
            metaBR[0] / (0.0025 + metaDX2[x] + dy02) +
            metaBR[1] / (0.0025 + metaDX2[W + x] + dy12) +
            metaBR[2] / (0.0025 + metaDX2[2 * W + x] + dy22) +
            metaBR[3] / (0.0025 + metaDX2[3 * W + x] + dy32) +
            metaBR[4] / (0.0025 + metaDX2[4 * W + x] + dy42) +
            metaBR[5] / (0.0025 + metaDX2[5 * W + x] + dy52);
          const p = (y * W + x) * 4;
          if (sum > 0.92) {
            const body = Math.min(1, (sum - 0.92) * 0.55);
            const spec = sum > 2.3 ? Math.min(1, (sum - 2.3) * 0.5) : 0;
            const ci = (((body * 140 + palShift) | 0) & 255) * 3;
            const rim = 0.35 + body * 0.65;
            const add = (spec * 135) | 0;
            d[p]     = Math.min(255, ((lut[ci] * rim) | 0) + add);
            d[p + 1] = Math.min(255, ((lut[ci + 1] * rim) | 0) + add);
            d[p + 2] = Math.min(255, ((lut[ci + 2] * rim) | 0) + add);
          } else {
            // Subtle dark halo glow right outside iso-surface
            const halo = sum > 0.55 ? (sum - 0.55) / 0.37 : 0;
            if (halo > 0) {
              const ci = ((palShift) & 255) * 3;
              const hk = halo * halo * 0.22;
              d[p] = (lut[ci] * hk) | 0; d[p + 1] = (lut[ci + 1] * hk) | 0; d[p + 2] = (lut[ci + 2] * hk) | 0;
            } else {
              d[p] = 0; d[p + 1] = 0; d[p + 2] = 0;
            }
          }
          d[p + 3] = 255;
        }
      }
      offCtx.putImageData(img, 0, 0);
      blit(ctx, w, h, true);
      return true;
    }

    if (mode === "mandelbrot" || mode === "julia") {
      // Authentic DOS Fractint: smooth ping-pong zoom (zero jump-cut!) + cyclic 256-color VGA DAC rotation!
      const W = 192, H = 112;
      const img = ensureBuf(W, H), d = img.data;
      const lut = PAL_LUT[palKey] || PAL_LUT.ega;
      const isJulia = mode === "julia";
      const jcr = -0.745 + 0.085 * Math.cos(realSec * 0.38);
      const jci = 0.186 + 0.085 * Math.sin(realSec * 0.31);
      const zoom = tri(realSec * 0.045) * 9.5;
      const scale = isJulia ? 2.15 : 2.7 / Math.pow(2.0, zoom);
      const maxIt = isJulia ? 40 : Math.min(84, 38 + ((zoom * 5) | 0));
      const dacCycle = realSec * 36;

      for (let x = 0; x < W; x++) {
        fracX[x] = isJulia
          ? (x / W - 0.5) * scale * 1.68
          : -0.743643887037 + (x / W - 0.5) * scale * 1.68;
      }
      for (let y = 0; y < H; y++) {
        fracY[y] = isJulia
          ? (y / H - 0.5) * scale
          : 0.131825904205 + (y / H - 0.5) * scale;
      }

      const invLn2 = 1 / Math.log(2);
      for (let y = 0; y < H; y++) {
        const fy = fracY[y];
        for (let x = 0; x < W; x++) {
          let zx, zy, cr, ci;
          if (isJulia) { zx = fracX[x]; zy = fy; cr = jcr; ci = jci; }
          else { zx = 0; zy = 0; cr = fracX[x]; ci = fy; }
          let it = 0, zx2 = zx * zx, zy2 = zy * zy;
          while (zx2 + zy2 < 16 && it < maxIt) {
            zy = 2 * zx * zy + ci;
            zx = zx2 - zy2 + cr;
            zx2 = zx * zx; zy2 = zy * zy;
            it++;
          }
          const p = (y * W + x) * 4;
          if (it >= maxIt) {
            d[p] = 0; d[p + 1] = 0; d[p + 2] = 0;
          } else {
            const smooth = it + 1 - Math.log(0.5 * Math.log(zx2 + zy2)) * invLn2;
            const ciIdx = (((smooth * 11.5 + dacCycle) | 0) & 255) * 3;
            d[p] = lut[ciIdx]; d[p + 1] = lut[ciIdx + 1]; d[p + 2] = lut[ciIdx + 2];
          }
          d[p + 3] = 255;
        }
      }
      offCtx.putImageData(img, 0, 0);
      blit(ctx, w, h, true);
      return true;
    }

    if (mode === "tunnel3d") {
      // Authentic 1994 DOS Demoscene LUT Texture-Mapped Tunnel (zero atan2/hypot per pixel!)
      const img = ensureBuf(TW, TH), d = img.data;
      const lut = PAL_LUT[palKey] || PAL_LUT.ega;
      const offX = Math.round(TW * 0.5 + Math.sin(realSec * 0.95) * 38);
      const offY = Math.round(TH * 0.5 + Math.cos(realSec * 0.72) * 24);
      const scrollU = (realSec * 155 * 16) | 0;
      const scrollV = (realSec * 38 * 16) | 0;
      const tintShift = (realSec * 16) | 0;

      for (let y = 0; y < TH; y++) {
        const lutRow = (y + offY) * TLW + offX;
        const dstRow = y * TW * 4;
        for (let x = 0; x < TW; x++) {
          const li = lutRow + x;
          const u = ((TUN_DEPTH[li] + scrollU) >> 4) & 63;
          const v = ((TUN_ANGLE[li] + scrollV) >> 4) & 63;
          const texVal = TUN_TEX[(v << 6) | u];
          const shade = TUN_SHADE[li];
          const lit = (texVal * shade) >> 8;
          const p = dstRow + (x << 2);
          if (palKey === "ega") {
            // Classic warm copper/cobalt demoscene stone tunnel tint
            const cIdx = (((u >> 2) * 8 + tintShift) & 255) * 3;
            d[p]     = ((lit * 185 + lut[cIdx] * (lit >> 2)) >> 8);
            d[p + 1] = ((lit * 155 + lut[cIdx + 1] * (lit >> 2)) >> 8);
            d[p + 2] = ((lit * 195 + lut[cIdx + 2] * (lit >> 2)) >> 8);
          } else {
            const cIdx = Math.min(255, lit) * 3;
            d[p] = lut[cIdx]; d[p + 1] = lut[cIdx + 1]; d[p + 2] = lut[cIdx + 2];
          }
          d[p + 3] = 255;
        }
      }
      offCtx.putImageData(img, 0, 0);
      blit(ctx, w, h, true);
      return true;
    }

    if (mode === "tvstatic") {
      // Fast xorshift CRT off-air VHF snow + 60Hz rolling AC hum bar
      const W = 280, H = 180;
      const img = ensureBuf(W, H), d = img.data;
      const lut = PAL_LUT[palKey] || PAL_LUT.ega;
      const isColor = palKey === "ega" || palKey === "mono";
      const barY = ((realSec * 0.45) % 1) * H;
      let s = (tvSeed + ((realSec * 1000) | 0)) | 1;

      for (let y = 0; y < H; y++) {
        let distBar = Math.abs(y - barY);
        if (distBar > H * 0.5) distBar = H - distBar;
        const hum = distBar < 18 ? (130 + ((distBar * 125 / 18) | 0)) : 256;
        const rowOff = y * W * 4;
        for (let x = 0; x < W; x++) {
          s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
          const rnd = s & 255;
          const lum = (rnd * hum) >> 8;
          const p = rowOff + (x << 2);
          if (isColor) {
            d[p] = lum; d[p + 1] = lum; d[p + 2] = Math.min(255, lum + (lum >> 4));
          } else {
            const ci = lum * 3;
            d[p] = lut[ci]; d[p + 1] = lut[ci + 1]; d[p + 2] = lut[ci + 2];
          }
          d[p + 3] = 255;
        }
      }
      tvSeed = s;
      offCtx.putImageData(img, 0, 0);
      blit(ctx, w, h, false);
      return true;
    }

    if (mode === "life") {
      // Crisp 96x54 pixel cellular grid + phosphor decay + glider/spaceship stagnation injector!
      const stepIdx = Math.floor(realSec * 12);
      if (stepIdx !== lifeLastTick) {
        lifeLastTick = stepIdx;
        let aliveCount = 0, births = 0;
        for (let y = 0; y < LH; y++) {
          const yP = ((y - 1 + LH) % LH) * LW, yM = y * LW, yN = ((y + 1) % LH) * LW;
          for (let x = 0; x < LW; x++) {
            const xL = x === 0 ? LW - 1 : x - 1, xR = x === LW - 1 ? 0 : x + 1;
            const n =
              lifeCur[yP + xL] + lifeCur[yP + x] + lifeCur[yP + xR] +
              lifeCur[yM + xL] +                   lifeCur[yM + xR] +
              lifeCur[yN + xL] + lifeCur[yN + x] + lifeCur[yN + xR];
            const idx = yM + x;
            const was = lifeCur[idx];
            const now = (n === 3 || (was === 1 && n === 2)) ? 1 : 0;
            lifeNext[idx] = now;
            if (now) {
              aliveCount++;
              if (!was) births++;
              lifeTrail[idx] = 255;
            } else if (lifeTrail[idx] > 0) {
              lifeTrail[idx] = lifeTrail[idx] > 28 ? lifeTrail[idx] - 28 : 0;
            }
          }
        }
        const tmp = lifeCur; lifeCur = lifeNext; lifeNext = tmp;

        if (births < 9 || aliveCount < 55) lifeStagnantTicks++;
        else lifeStagnantTicks = 0;

        if (lifeStagnantTicks > 10 || (stepIdx % 180) === 0) {
          lifeStagnantTicks = 0;
          const r = rng(stepIdx * 7919 + 0x1995);
          for (let k = 0; k < 5; k++) {
            const pat = LIFE_PATTERNS[Math.floor(r() * LIFE_PATTERNS.length)];
            stampLifePattern(lifeCur, pat, Math.floor(r() * LW), Math.floor(r() * LH), r() > 0.5, r() > 0.5);
          }
        }
      }

      // Render 4x4 cell blocks into 384x216 ImageData with crisp 1px dark cell grid!
      const CS = 4, BW = LW * CS, BH = LH * CS;
      const img = ensureBuf(BW, BH), d = img.data;
      const lut = PAL_LUT[palKey] || PAL_LUT.ega;
      d.fill(0);
      for (let y = 0; y < LH; y++) {
        for (let x = 0; x < LW; x++) {
          const idx = y * LW + x;
          const tr = lifeTrail[idx];
          if (tr === 0 && d[(y * CS * BW + x * CS) * 4 + 3] === 0) {
            // Leave background black (alpha set below)
          }
          if (tr > 0) {
            const alive = lifeCur[idx] === 1;
            let rC, gC, bC;
            if (palKey === "ega") {
              if (alive) { rC = 85; gC = 255; bC = 130; }
              else { rC = 12; gC = (tr * 0.55) | 0; bC = (tr * 0.72) | 0; }
            } else {
              const li = (alive ? 248 : (tr >> 1)) * 3;
              rC = lut[li]; gC = lut[li + 1]; bC = lut[li + 2];
            }
            for (let py = 0; py < CS - 1; py++) {
              const row = ((y * CS + py) * BW + x * CS) * 4;
              for (let px = 0; px < CS - 1; px++) {
                const p = row + px * 4;
                d[p] = rC; d[p + 1] = gC; d[p + 2] = bC; d[p + 3] = 255;
              }
            }
          }
        }
      }
      // Ensure opaque alpha across background grid lines
      for (let p = 3; p < d.length; p += 4) d[p] = 255;
      offCtx.putImageData(img, 0, 0);
      blit(ctx, w, h, false);
      return true;
    }

    if (mode === "bounceball") {
      // Authentic Amiga Boing! Ball: purple perspective room grid, true parabolic gravity bounce, 16 deg tilt & wall-hit spin reversal!
      const wallCol = palKey === "ega" ? "#b82ce0" : `rgb(${palRampRGB(palKey, 0.62).join(",")})`;
      ctx.fillStyle = palKey === "ega" ? "#16131c" : "#050505";
      ctx.fillRect(0, 0, w, h);

      const insetX = w * 0.14, insetY = h * 0.11;
      ctx.strokeStyle = wallCol;
      ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.0024);
      ctx.beginPath();
      const nx = 12, ny = 8;
      for (let i = 0; i <= nx; i++) {
        const u = i / nx;
        const bx0 = insetX + u * (w - insetX * 2);
        ctx.moveTo(bx0, insetY);
        ctx.lineTo(bx0, h - insetY);
        ctx.lineTo(u * w, h);
      }
      for (let j = 0; j <= ny; j++) {
        const by0 = insetY + (j / ny) * (h - insetY * 2);
        ctx.moveTo(insetX, by0);
        ctx.lineTo(w - insetX, by0);
      }
      for (let k = 1; k <= 4; k++) {
        const f = k / 4, yy = (h - insetY) + f * insetY;
        ctx.moveTo(insetX * (1 - f), yy);
        ctx.lineTo(w - insetX * (1 - f), yy);
      }
      ctx.stroke();

      const R = Math.min(w, h) * 0.185;
      const xTrack = realSec * 0.24;
      const spinDir = (Math.floor(xTrack) & 1) === 0 ? 1 : -1; // reverses spin on left/right wall impact!
      const bx = (insetX + R * 0.85) + tri(xTrack) * Math.max(1, w - (insetX + R * 0.85) * 2);
      const uB = (realSec * 0.92) % 1;
      const parabola = 4 * uB * (1 - uB); // exact constant-gravity projectile arc!
      const floorY = h - insetY * 0.55 - R;
      const by = floorY - parabola * (h * 0.46);

      // Cast drop shadow on back grid wall
      ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
      ctx.beginPath();
      ctx.arc(bx + R * 0.34, by + R * 0.10, R * 0.96, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(0.28); // authentic 16-degree right tilt
      const rot = spinDir * realSec * 2.8;
      const lats = 8, lons = 16;
      for (let la = 0; la < lats; la++) {
        const p0 = -Math.PI * 0.5 + (la / lats) * Math.PI;
        const p1 = -Math.PI * 0.5 + ((la + 1) / lats) * Math.PI;
        const cp0 = Math.cos(p0) * R, sp0 = Math.sin(p0) * R;
        const cp1 = Math.cos(p1) * R, sp1 = Math.sin(p1) * R;
        const pm = (p0 + p1) * 0.5, cpm = Math.cos(pm), spm = Math.sin(pm);
        for (let lo = 0; lo < lons; lo++) {
          const l0 = (lo / lons) * Math.PI * 2 + rot;
          const l1 = ((lo + 1) / lons) * Math.PI * 2 + rot;
          const lm = (l0 + l1) * 0.5;
          const zm = cpm * Math.sin(lm);
          if (zm < -0.08) continue;
          const xm = cpm * Math.cos(lm);
          const diff = Math.min(1, Math.max(0.32, xm * -0.32 + spm * -0.45 + zm * 0.86));
          const isRed = ((la + lo) & 1) === 0;
          if (palKey === "ega") {
            const hi = Math.round(252 * diff);
            ctx.fillStyle = isRed ? `rgb(${hi},${Math.round(26 * diff)},${Math.round(22 * diff)})` : `rgb(${hi},${hi},${Math.min(255, hi + 4)})`;
          } else {
            const [rC, gC, bC] = palRampRGB(palKey, isRed ? diff * 0.96 : diff * 0.40);
            ctx.fillStyle = `rgb(${rC},${gC},${bC})`;
          }
          const cl0 = Math.cos(l0), cl1 = Math.cos(l1);
          ctx.beginPath();
          ctx.moveTo(cp0 * cl0, sp0);
          ctx.lineTo(cp0 * cl1, sp0);
          ctx.lineTo(cp1 * cl1, sp1);
          ctx.lineTo(cp1 * cl0, sp1);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
      return true;
    }

    if (mode === "fishtank") {
      // Classic 1992 After Dark "Fish!" deep-blue/black aquarium with angelfish, clownfish, neon tetras, airstone bubble stream & swaying plants
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      if (palKey === "ega") {
        bgGrad.addColorStop(0, "#072d54");
        bgGrad.addColorStop(0.65, "#03162b");
        bgGrad.addColorStop(1, "#010812");
      } else {
        const [r1, g1, b1] = palRampRGB(palKey, 0.25);
        bgGrad.addColorStop(0, `rgb(${r1},${g1},${b1})`);
        bgGrad.addColorStop(1, "#000000");
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      const r = rng(0xF1541992);
      // Background plants
      for (let i = 0; i < 12; i++) {
        const kx = (0.04 + (i / 11) * 0.92) * w;
        const kh = h * (0.22 + r() * 0.34);
        ctx.strokeStyle = palKey === "ega" ? (i % 2 ? "#197a3a" : "#249c48") : `rgb(${palRampRGB(palKey, 0.48).join(",")})`;
        ctx.lineWidth = Math.max(3, w * 0.007);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(kx, h * 0.91);
        for (let s = 1; s <= 8; s++) {
          const f = s / 8;
          ctx.lineTo(kx + Math.sin(realSec * 1.4 + i * 1.2 + f * 3.5) * (w * 0.018) * f, h * 0.91 - kh * f);
        }
        ctx.stroke();
      }

      // Aquarium gravel bed with colorful pebbles
      ctx.fillStyle = palKey === "ega" ? "#5c4628" : `rgb(${palRampRGB(palKey, 0.24).join(",")})`;
      ctx.fillRect(0, h * 0.89, w, h * 0.11);
      for (let i = 0; i < 55; i++) {
        const px = r() * w, py = h * (0.895 + r() * 0.095), pr = Math.max(2, w * 0.005 * (0.6 + r()));
        const v = r();
        ctx.fillStyle = palKey === "ega"
          ? (v < 0.33 ? "#8c6d43" : v < 0.66 ? "#3f5d78" : "#a88b5c")
          : `rgb(${palRampRGB(palKey, 0.18 + v * 0.3).join(",")})`;
        ctx.beginPath(); ctx.ellipse(px, py, pr * 1.3, pr * 0.8, 0, 0, Math.PI * 2); ctx.fill();
      }

      // Airstone rising bubble stream on right + scattered bubbles
      for (let i = 0; i < 26; i++) {
        const stream = i < 16;
        const bx = (stream ? w * 0.82 + Math.sin(realSec * 3.2 + i * 0.9) * (w * 0.012) : (0.08 + r() * 0.7) * w + Math.sin(realSec * 2 + i) * 6);
        const spd = stream ? 0.22 + (i % 5) * 0.025 : 0.14 + r() * 0.12;
        const by = (1 - ((realSec * spd + i * 0.071) % 1)) * (h * 0.88);
        const br = Math.max(1.8, Math.min(w, h) * (stream ? 0.005 + (i % 3) * 0.002 : 0.006));
        ctx.strokeStyle = "rgba(200,242,255,0.72)";
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.beginPath(); ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.28, 0, Math.PI * 2); ctx.fill();
      }

      // Multi-species tropical fish (0 = Clownfish, 1 = Tall Angelfish, 2 = Yellow Tang, 3 = Neon Tetra)
      const scaleF = Math.min(w, h) / 480;
      const species = [
        { kind: 1, body: "#f2e8cf", stripe: "#1c1c22", s: 26 }, // Angelfish
        { kind: 0, body: "#ff6d14", stripe: "#ffffff", s: 20 }, // Clownfish
        { kind: 2, body: "#ffd21f", stripe: "#e09f00", s: 22 }, // Yellow Tang
        { kind: 1, body: "#4ad4ff", stripe: "#0b3d78", s: 24 }, // Blue Angelfish
        { kind: 3, body: "#1ee8ff", stripe: "#ff2a44", s: 13 }, // Neon Tetra 1
        { kind: 3, body: "#1ee8ff", stripe: "#ff2a44", s: 13 }, // Neon Tetra 2
        { kind: 3, body: "#1ee8ff", stripe: "#ff2a44", s: 12 }, // Neon Tetra 3
        { kind: 0, body: "#ff5478", stripe: "#ffe380", s: 18 }, // Coral Damsel
        { kind: 2, body: "#54eb7a", stripe: "#136332", s: 19 }  // Green Chromis
      ];
      for (let i = 0; i < species.length; i++) {
        const sp = species[i];
        const dir = i % 2 === 0 ? 1 : -1;
        const speed = 0.055 + (i % 4) * 0.016;
        const prog = ((realSec * speed + i * 0.19) % 1.28) - 0.14;
        const fx = (dir > 0 ? prog : 1 - prog) * w;
        const fy = (0.14 + ((i * 37) % 62) * 0.01) * h + Math.sin(realSec * 1.6 + i * 1.7) * (h * 0.02);
        const s = Math.max(7, sp.s * scaleF);
        const wag = Math.sin(realSec * 7.5 + i * 2.1) * 0.20;
        const bCol = palKey === "ega" ? sp.body : `rgb(${palRampRGB(palKey, 0.86).join(",")})`;
        const sCol = palKey === "ega" ? sp.stripe : `rgb(${palRampRGB(palKey, 0.28).join(",")})`;

        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(dir, 1);
        ctx.fillStyle = bCol;

        // Tail
        ctx.beginPath();
        ctx.moveTo(-s * 0.75, 0);
        ctx.lineTo(-s * 1.45, -s * (0.52 + wag));
        ctx.lineTo(-s * 1.22, 0);
        ctx.lineTo(-s * 1.45, s * (0.52 - wag));
        ctx.closePath();
        ctx.fill();

        if (sp.kind === 1) {
          // Tall swept Angelfish dorsal & ventral fins + diamond body
          ctx.beginPath();
          ctx.moveTo(-s * 0.2, -s * 0.45);
          ctx.lineTo(-s * 0.85, -s * 1.45);
          ctx.lineTo(s * 0.35, -s * 0.35);
          ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-s * 0.2, s * 0.45);
          ctx.lineTo(-s * 0.85, s * 1.45);
          ctx.lineTo(s * 0.35, s * 0.35);
          ctx.closePath(); ctx.fill();
          ctx.beginPath();
          ctx.ellipse(0, 0, s * 0.88, s * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(-s * 0.35, -s * 0.36); ctx.quadraticCurveTo(0, -s * 0.82, s * 0.35, -s * 0.38); ctx.fill();
          ctx.beginPath();
          ctx.ellipse(0, 0, s, s * (sp.kind === 3 ? 0.36 : 0.50), 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Stripes
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(0, 0, s * (sp.kind === 1 ? 0.88 : 1), s * (sp.kind === 1 ? 0.72 : sp.kind === 3 ? 0.36 : 0.50), 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = sCol;
        if (sp.kind === 3) {
          // Horizontal glowing neon lateral stripe!
          ctx.fillRect(-s, 0, s * 1.8, s * 0.24);
        } else {
          ctx.fillRect(-s * 0.34, -s, s * 0.16, s * 2);
          ctx.fillRect(s * 0.12, -s, s * 0.15, s * 2);
        }
        ctx.restore();

        // Eye
        ctx.fillStyle = "#ffffff";
        ctx.beginPath(); ctx.arc(s * 0.52, -s * 0.10, Math.max(1.3, s * 0.13), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#000000";
        ctx.beginPath(); ctx.arc(s * 0.55, -s * 0.10, Math.max(0.8, s * 0.07), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      return true;
    }

    if (mode === "bezier") {
      // Authentic Windows NT / 95 / 98 ssbezier.scr:
      // Closed C1-continuous cubic Bezier loops whose 4 independent knots + tangents bounce off all 4 walls!
      const echoes = w < 320 ? 12 : 18;
      const loops = 2;
      ctx.lineWidth = 1;
      for (let g = 0; g < loops; g++) {
        const hue = Math.round((realSec * 28 + g * 165) % 360);
        ctx.strokeStyle = palKey === "ega"
          ? `hsl(${hue}, 95%, 60%)`
          : `rgb(${palRampRGB(palKey, g === 0 ? 0.92 : 0.62).join(",")})`;

        // 8 independent wall-bouncing control coordinates per loop (zero fake mirror symmetry!)
        const sp = 0.26 + g * 0.03;
        const seedOff = g * 17.3;
        ctx.beginPath();
        for (let e = echoes - 1; e >= 0; e--) {
          const tt = realSec * sp - e * 0.034;
          // 2 anchors (A0, A1) + 2 control handles (H0, H1) -> C1-mirrored handles form a smooth closed loop!
          const a0x = tri(0.17 + seedOff + tt * 0.71) * w, a0y = tri(0.31 + seedOff + tt * 0.59) * h;
          const h0x = tri(0.63 + seedOff + tt * 0.83) * w, h0y = tri(0.19 + seedOff + tt * 0.77) * h;
          const a1x = tri(0.81 + seedOff + tt * 0.64) * w, a1y = tri(0.73 + seedOff + tt * 0.68) * h;
          const h1x = tri(0.39 + seedOff + tt * 0.79) * w, h1y = tri(0.87 + seedOff + tt * 0.53) * h;

          // Smooth C1 tangent reflections at A0 and A1
          const r0x = 2 * a0x - h0x, r0y = 2 * a0y - h0y;
          const r1x = 2 * a1x - h1x, r1y = 2 * a1y - h1y;

          ctx.moveTo(a0x, a0y);
          ctx.bezierCurveTo(h0x, h0y, h1x, h1y, a1x, a1y);
          ctx.bezierCurveTo(r1x, r1y, r0x, r0y, a0x, a0y);
        }
        ctx.stroke();
      }
      return true;
    }

    if (mode === "radar") {
      // Authentic 1990s ATC / NORAD PPI Phosphor Scope with moving aircraft tracks & 3-sweep history trails
      const cx = w * 0.5, cy = h * 0.5, R = Math.min(w, h) * 0.44;
      const baseRGB = palKey === "ega" ? [48, 255, 96] : palRampRGB(palKey, 0.92);
      const col = (a) => `rgba(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]},${a.toFixed(3)})`;

      ctx.strokeStyle = col(0.28);
      ctx.lineWidth = 1;
      for (let k = 1; k <= 4; k++) {
        ctx.beginPath(); ctx.arc(cx, cy, R * k * 0.25, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy);
      ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R);
      ctx.stroke();

      ctx.beginPath();
      for (let deg = 0; deg < 360; deg += 10) {
        const a = (deg * Math.PI) / 180;
        const inner = deg % 30 === 0 ? R * 0.93 : R * 0.965;
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      }
      ctx.stroke();

      const omega = 1.35; // rad/sec (~4.65s per 360 sweep)
      const sweep = (realSec * omega) % (Math.PI * 2);
      for (let s = 0; s < 36; s++) {
        const a0 = sweep - s * 0.026, a1 = a0 - 0.029;
        const f = 1 - s / 36;
        ctx.fillStyle = col(f * f * 0.30);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a1, a0); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = col(0.95);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * R, cy + Math.sin(sweep) * R); ctx.stroke();

      // Moving aircraft radar contacts quantized to the latest radar sweep pass + 3 trailing history dots!
      const r = rng(0x2AD41996);
      const period = (Math.PI * 2) / omega;
      for (let i = 0; i < 10; i++) {
        const x0 = (r() * 2 - 1) * 0.62, y0 = (r() * 2 - 1) * 0.62;
        const heading = r() * Math.PI * 2, spd = 0.018 + r() * 0.022;
        const vx = Math.cos(heading) * spd, vy = Math.sin(heading) * spd;

        // Current aircraft position wrapped softly inside [-0.78, 0.78]
        const pxNow = (tri(0.5 + x0 * 0.5 + realSec * vx * 0.25) * 2 - 1) * 0.75;
        const pyNow = (tri(0.5 + y0 * 0.5 + realSec * vy * 0.25) * 2 - 1) * 0.75;
        const ba = (Math.atan2(pyNow, pxNow) + Math.PI * 2) % (Math.PI * 2);
        let diff = sweep - ba;
        if (diff < 0) diff += Math.PI * 2;
        const alpha = Math.max(0.08, Math.pow(1 - diff / (Math.PI * 2), 2.1));

        const bx = cx + pxNow * R, by = cy + pyNow * R;
        ctx.fillStyle = col(alpha * 0.34);
        ctx.beginPath(); ctx.arc(bx, by, Math.max(3, R * 0.032), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = col(alpha);
        ctx.fillRect(bx - 2, by - 2, 4, 4);

        // 3 faint trailing radar sweep history crumbs
        for (let hIdx = 1; hIdx <= 3; hIdx++) {
          const tPast = realSec - hIdx * period;
          const hx = cx + ((tri(0.5 + x0 * 0.5 + tPast * vx * 0.25) * 2 - 1) * 0.75) * R;
          const hy = cy + ((tri(0.5 + y0 * 0.5 + tPast * vy * 0.25) * 2 - 1) * 0.75) * R;
          ctx.fillStyle = col(alpha * (0.45 - hIdx * 0.11));
          ctx.fillRect(hx - 1, hy - 1, 2, 2);
        }
      }
      return true;
    }

    if (mode === "cityskyline") {
      // Authentic 1991 After Dark "Starry Night": stationary night metropolitan skyline,
      // twinkling stars, crescent moon, shooting star, and individual office windows clicking ON and OFF!
      const sky = ctx.createLinearGradient(0, 0, 0, h * 0.85);
      if (palKey === "ega") {
        sky.addColorStop(0, "#02030d");
        sky.addColorStop(0.65, "#090f29");
        sky.addColorStop(1, "#181d3d");
      } else {
        const [r1, g1, b1] = palRampRGB(palKey, 0.14);
        sky.addColorStop(0, "#000000");
        sky.addColorStop(1, `rgb(${r1},${g1},${b1})`);
      }
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Twinkling crisp pixel stars
      const sr = rng(0xC1711991);
      for (let i = 0; i < 130; i++) {
        const sx = Math.floor(sr() * w), sy = Math.floor(sr() * h * 0.62);
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(realSec * (0.8 + sr() * 1.8) + i * 2.3));
        const sz = sr() > 0.86 ? 2 : 1;
        ctx.fillStyle = palKey === "ega"
          ? `rgba(255,255,240,${tw.toFixed(2)})`
          : `rgba(${palRampRGB(palKey, 0.92).join(",")},${tw.toFixed(2)})`;
        ctx.fillRect(sx, sy, sz, sz);
      }

      // Crisp Crescent Moon
      const mx = w * 0.80, my = h * 0.17, mr = Math.max(8, Math.min(w, h) * 0.055);
      ctx.fillStyle = palKey === "ega" ? "#fff6d6" : `rgb(${palRampRGB(palKey, 0.96).join(",")})`;
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = palKey === "ega" ? "#050716" : "#000000";
      ctx.beginPath(); ctx.arc(mx - mr * 0.36, my - mr * 0.16, mr * 0.88, 0, Math.PI * 2); ctx.fill();

      // Occasional shooting star streaking across the upper night sky every ~9 seconds
      const meteorCycle = realSec % 9.0;
      if (meteorCycle < 0.75) {
        const mf = meteorCycle / 0.75;
        const mSeed = Math.floor(realSec / 9.0);
        const mrng = rng(mSeed * 4999 + 71);
        const sx0 = (0.15 + mrng() * 0.55) * w, sy0 = (0.06 + mrng() * 0.18) * h;
        const dx = w * 0.22, dy = h * 0.14;
        const hx = sx0 + dx * mf, hy = sy0 + dy * mf;
        const tx = sx0 + dx * Math.max(0, mf - 0.22), ty = sy0 + dy * Math.max(0, mf - 0.22);
        ctx.strokeStyle = palKey === "ega" ? `rgba(255,255,255,${(1 - mf).toFixed(2)})` : `rgba(${palRampRGB(palKey, 1).join(",")},${(1 - mf).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(hx, hy); ctx.stroke();
      }

      // Stationary multi-layer metropolitan skyline where individual windows click on/off
      const layerFills = ["#0e1328", "#070a17", "#020308"];
      const winWarm = ["#ffe699", "#ffd166", "#fff4cc", "#99d6ff"];
      const tickSlot = Math.floor(realSec * 3.5);

      for (let ly = 0; ly < 3; ly++) {
        const bldgs = SKYLINE_BLDGS[ly];
        const bCol = palKey === "ega" ? layerFills[ly] : (ly === 2 ? "#000000" : `rgb(${palRampRGB(palKey, 0.08 - ly * 0.03).join(",")})`);
        for (let bi = 0; bi < bldgs.length; bi++) {
          const b = bldgs[bi];
          const x = Math.floor(b.x * w), bw = Math.ceil(b.w * w), bh = Math.floor(b.h * h), y = h - bh;
          ctx.fillStyle = bCol;
          ctx.fillRect(x, y, bw, bh);

          // Architectural setbacks & spires
          if (b.style === 1 || b.style === 2) {
            const sw = Math.floor(bw * 0.62), sh = Math.floor(bh * 0.16);
            ctx.fillRect(x + Math.floor((bw - sw) * 0.5), y - sh, sw, sh + 2);
            if (b.style === 2) {
              const tw2 = Math.max(2, Math.floor(bw * 0.06)), th2 = Math.floor(bh * 0.22);
              ctx.fillRect(x + Math.floor((bw - tw2) * 0.5), y - sh - th2, tw2, th2 + 2);
            }
          }

          // Lit office window grid (individual rooms toggle smoothly at deterministic pseudo-random intervals!)
          const padX = Math.max(2, Math.floor(bw * 0.10));
          const padY = Math.max(3, Math.floor(bh * 0.05));
          const cellW = (bw - padX * 2) / b.cols;
          const cellH = (bh - padY * 2) / b.rows;
          const ww = Math.max(1, Math.floor(cellW * 0.58));
          const wh = Math.max(1, Math.floor(cellH * 0.58));

          if (ww >= 1 && wh >= 1) {
            for (let rIdx = 0; rIdx < b.rows; rIdx++) {
              const wy = Math.floor(y + padY + rIdx * cellH);
              if (wy > h - 6) break;
              for (let cIdx = 0; cIdx < b.cols; cIdx++) {
                // Deterministic room schedule: each window flips state every ~12-40 seconds asynchronously!
                let hash = Math.imul(b.seed + rIdx * 31 + cIdx * 17, 2654435761) >>> 0;
                const periodSlots = 35 + (hash % 95);
                const phaseSlot = Math.floor((tickSlot + (hash >>> 8)) / periodSlots);
                hash = Math.imul(hash ^ phaseSlot, 1664525) >>> 0;
                const litProb = ly === 0 ? 0.18 : ly === 1 ? 0.28 : 0.34;
                if ((hash / 4294967296) < litProb) {
                  ctx.fillStyle = palKey === "ega"
                    ? winWarm[(hash >>> 12) & 3]
                    : `rgb(${palRampRGB(palKey, ly === 2 ? 0.92 : 0.65).join(",")})`;
                  ctx.fillRect(Math.floor(x + padX + cIdx * cellW), wy, ww, wh);
                }
              }
            }
          }

          // Blinking red FAA rooftop beacon
          if (b.hasBeacon) {
            const topY = b.style === 2 ? y - Math.floor(bh * 0.38) : b.style === 1 ? y - Math.floor(bh * 0.16) : y;
            const bx = x + Math.floor(bw * 0.5);
            ctx.fillStyle = bCol;
            ctx.fillRect(bx, topY - 10, 1, 10);
            if (Math.sin(realSec * 3.4 + bi * 1.9) > 0.15) {
              ctx.fillStyle = palKey === "ega" ? "#ff2a22" : `rgb(${palRampRGB(palKey, 1).join(",")})`;
              ctx.fillRect(bx - 1, topY - 12, 3, 3);
            }
          }
        }
      }
      return true;
    }

    return false;
  }

  window.StarfieldClassicsHD = { draw };
})();

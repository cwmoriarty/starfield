/* Starfield — Authentic Mac OS X 10.0–10.5 (PowerPC G3 / G4 / G5 Era, 2001–2007) Screen Savers
 * Zero external dependencies or images. Lazy-cached offscreen canvases & typed-array particle pools
 * keep all 15 modes locked at 60fps.
 *
 * Modes (15):
 *   Flurry (10.2), Spectrum (10.4), Arabesque (10.5), Shell (10.5), RSS Visualizer (10.4),
 *   Computer Name (10.0), Word of the Day (10.5), iTunes Artwork (10.4), Abstract (10.0),
 *   Cosmos (10.0), Beach (10.0), Forest (10.0), Nature Patterns (10.3), Paper Shadow (10.5),
 *   Aqua Apple (10.1)
 */
(function () {
  "use strict";

  const LIST = [
    { id: "osx_flurry", label: "OS X: Flurry (10.2)", pack: "OS X PPC" },
    { id: "osx_spectrum", label: "OS X: Spectrum (10.4)", pack: "OS X PPC" },
    { id: "osx_arabesque", label: "OS X: Arabesque (10.5)", pack: "OS X PPC" },
    { id: "osx_shell", label: "OS X: Shell (10.5)", pack: "OS X PPC" },
    { id: "osx_rss", label: "OS X: RSS Visualizer (10.4)", pack: "OS X PPC" },
    { id: "osx_computername", label: "OS X: Computer Name (10.0)", pack: "OS X PPC" },
    { id: "osx_wordoftheday", label: "OS X: Word of the Day (10.5)", pack: "OS X PPC" },
    { id: "osx_itunes", label: "OS X: iTunes Artwork (10.4)", pack: "OS X PPC" },
    { id: "osx_abstract", label: "OS X: Abstract (10.0)", pack: "OS X PPC" },
    { id: "osx_cosmos", label: "OS X: Cosmos (10.0)", pack: "OS X PPC" },
    { id: "osx_beach", label: "OS X: Beach (10.0)", pack: "OS X PPC" },
    { id: "osx_forest", label: "OS X: Forest (10.0)", pack: "OS X PPC" },
    { id: "osx_naturepatterns", label: "OS X: Nature Patterns (10.3)", pack: "OS X PPC" },
    { id: "osx_papershadow", label: "OS X: Paper Shadow (10.5)", pack: "OS X PPC" },
    { id: "osx_floatingapple", label: "OS X: Aqua Apple (10.1)", pack: "OS X PPC" }
  ];

  const MODE_IDS = new Set(LIST.map((m) => m.id));

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function smoothstep(a, b, x) {
    const t = clamp01((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }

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

  function hslToRgb(hDeg, s, l) {
    const h = (((hDeg % 360) + 360) % 360) / 60;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((h % 2) - 1));
    let r = 0, g = 0, b = 0;
    if (h < 1) { r = c; g = x; }
    else if (h < 2) { r = x; g = c; }
    else if (h < 3) { g = c; b = x; }
    else if (h < 4) { g = x; b = c; }
    else if (h < 5) { r = x; b = c; }
    else { r = c; b = x; }
    const m = l - c * 0.5;
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
  }

  function hsla(palKey, hDeg, s, l, a = 1) {
    const [r, g, b] = hslToRgb(hDeg, s, l);
    return rgba(palKey, r, g, b, a);
  }

  // Classic crisp Apple silhouette path centered at (0, 0) scaled by size S
  function traceApplePath(ctx, S) {
    ctx.beginPath();
    // Leaf
    ctx.moveTo(0.03 * S, -0.44 * S);
    ctx.bezierCurveTo(0.03 * S, -0.64 * S, 0.20 * S, -0.80 * S, 0.36 * S, -0.80 * S);
    ctx.bezierCurveTo(0.36 * S, -0.59 * S, 0.21 * S, -0.43 * S, 0.03 * S, -0.44 * S);
    ctx.closePath();

    // Body with signature right-side bite
    ctx.moveTo(0.00 * S, -0.34 * S);
    ctx.bezierCurveTo(-0.18 * S, -0.42 * S, -0.40 * S, -0.41 * S, -0.54 * S, -0.20 * S);
    ctx.bezierCurveTo(-0.68 * S, 0.02 * S, -0.61 * S, 0.42 * S, -0.40 * S, 0.68 * S);
    ctx.bezierCurveTo(-0.29 * S, 0.80 * S, -0.17 * S, 0.81 * S, -0.02 * S, 0.74 * S);
    ctx.bezierCurveTo(0.10 * S, 0.69 * S, 0.16 * S, 0.70 * S, 0.26 * S, 0.75 * S);
    ctx.bezierCurveTo(0.42 * S, 0.82 * S, 0.54 * S, 0.74 * S, 0.65 * S, 0.56 * S);
    ctx.bezierCurveTo(0.71 * S, 0.46 * S, 0.74 * S, 0.38 * S, 0.76 * S, 0.33 * S);
    // Bite cutout
    ctx.bezierCurveTo(0.55 * S, 0.25 * S, 0.49 * S, -0.04 * S, 0.70 * S, -0.18 * S);
    ctx.bezierCurveTo(0.58 * S, -0.37 * S, 0.40 * S, -0.42 * S, 0.25 * S, -0.41 * S);
    ctx.bezierCurveTo(0.13 * S, -0.40 * S, 0.06 * S, -0.34 * S, 0.00 * S, -0.34 * S);
    ctx.closePath();
  }

  // Apply monochrome CRT phosphor tint when user selects Amber / Green Phosphor / White Mono
  function applyMonochromeOverlay(ctx, w, h, palKey) {
    if (!palKey || palKey === "ega") return;
    ctx.save();
    ctx.globalCompositeOperation = "saturation";
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    if (palKey === "amber" || palKey === "phosphor") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = palKey === "amber" ? "#ffb432" : "#52ff6e";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 1. OS X 10.2 FLURRY (Calum Robinson-style 3D additive glowing light nebula)
  // -------------------------------------------------------------------------
  const FLURRY_SPRITE_COUNT = 12;
  let flurrySprites = null;
  function getFlurrySprites() {
    if (flurrySprites) return flurrySprites;
    flurrySprites = [];
    for (let i = 0; i < FLURRY_SPRITE_COUNT; i++) {
      const hue = (i / FLURRY_SPRITE_COUNT) * 360;
      const [r, g, b] = hslToRgb(hue, 0.95, 0.58);
      const c = document.createElement("canvas");
      c.width = 48;
      c.height = 48;
      const cx = c.getContext("2d");
      const grad = cx.createRadialGradient(24, 24, 0, 24, 24, 24);
      grad.addColorStop(0.0, `rgba(${Math.min(255, r + 95)},${Math.min(255, g + 95)},${Math.min(255, b + 95)},0.78)`);
      grad.addColorStop(0.28, `rgba(${r},${g},${b},0.42)`);
      grad.addColorStop(0.62, `rgba(${r},${g},${b},0.12)`);
      grad.addColorStop(1.0, `rgba(${r},${g},${b},0.0)`);
      cx.fillStyle = grad;
      cx.fillRect(0, 0, 48, 48);
      flurrySprites.push(c);
    }
    return flurrySprites;
  }

  const MAX_FP = 560;
  const flurryState = {
    tick: -1,
    cursor: 0,
    x: new Float32Array(MAX_FP),
    y: new Float32Array(MAX_FP),
    z: new Float32Array(MAX_FP),
    vx: new Float32Array(MAX_FP),
    vy: new Float32Array(MAX_FP),
    vz: new Float32Array(MAX_FP),
    life: new Float32Array(MAX_FP),
    hueIdx: new Uint8Array(MAX_FP),
    size: new Float32Array(MAX_FP),
    seed: 0x2002F102,
    trailCanvas: null,
    trailCtx: null,
    tw: 0,
    th: 0
  };

  function flurryRand() {
    let s = flurryState.seed | 0;
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    flurryState.seed = s;
    return (s >>> 0) / 4294967296;
  }

  function stepFlurryOnce(simT) {
    // 5 wide-sweeping orbiting 3D Flurry streams (Classic Mac OS X 10.2 preset)
    const cx = Math.sin(simT * 0.36) * 0.06;
    const cy = Math.cos(simT * 0.29) * 0.05;

    for (let s = 0; s < 5; s++) {
      const ang = simT * (1.15 + s * 0.21) + s * 1.2566;
      const tilt = simT * (0.62 - s * 0.11) + s * 0.9;
      const emitR = 0.09 + 0.065 * Math.sin(simT * 0.55 + s * 1.7);
      const ex = cx + Math.cos(ang) * emitR;
      const ey = cy + Math.sin(ang) * Math.cos(tilt) * emitR;
      const ez = Math.sin(tilt) * emitR;
      const baseHue = ((simT * 1.6 + s * 2.4) % FLURRY_SPRITE_COUNT + FLURRY_SPRITE_COUNT) % FLURRY_SPRITE_COUNT;

      // Spawn 2 sparks per stream per tick with high tangential velocity for sweeping ribbons
      for (let k = 0; k < 2; k++) {
        const idx = flurryState.cursor;
        flurryState.cursor = (idx + 1) % MAX_FP;
        const speed = 0.0145 + flurryRand() * 0.0085;
        const dirA = ang + Math.PI * 0.42 + (flurryRand() - 0.5) * 0.52;
        flurryState.x[idx] = ex;
        flurryState.y[idx] = ey;
        flurryState.z[idx] = ez;
        flurryState.vx[idx] = Math.cos(dirA) * speed;
        flurryState.vy[idx] = Math.sin(dirA) * speed * (0.72 + 0.28 * Math.cos(tilt));
        flurryState.vz[idx] = (flurryRand() - 0.5) * 0.012;
        flurryState.life[idx] = 1.0;
        flurryState.hueIdx[idx] = baseHue | 0;
        flurryState.size[idx] = 0.48 + flurryRand() * 0.62;
      }
    }

    // Gentle central pull + swirling curl + low drag (produces broad glowing flame arcs)
    for (let i = 0; i < MAX_FP; i++) {
      let lf = flurryState.life[i];
      if (lf <= 0) continue;
      let px = flurryState.x[i], py = flurryState.y[i], pz = flurryState.z[i];
      const dx = cx - px, dy = cy - py, dz = -pz;
      const d2 = dx * dx + dy * dy + dz * dz + 0.032;
      const pull = 0.00024 / d2;
      let vx = (flurryState.vx[i] + dx * pull - dy * 0.00135) * 0.990;
      let vy = (flurryState.vy[i] + dy * pull + dx * 0.00135) * 0.990;
      let vz = (flurryState.vz[i] + dz * pull) * 0.990;
      flurryState.vx[i] = vx; flurryState.vy[i] = vy; flurryState.vz[i] = vz;
      flurryState.x[i] = px + vx;
      flurryState.y[i] = py + vy;
      flurryState.z[i] = pz + vz;
      flurryState.life[i] = lf - 0.019;
    }
  }

  function drawFlurry(ctx, w, h, realSec, palKey) {
    const targetTick = Math.floor(realSec * 50);
    let clearTrail = false;
    if (flurryState.tick < 0 || Math.abs(targetTick - flurryState.tick) > 18) {
      clearTrail = true;
      flurryState.tick = targetTick - 55;
      for (let k = 0; k < 55; k++) {
        flurryState.tick++;
        stepFlurryOnce(flurryState.tick / 50);
      }
    } else {
      const diff = targetTick - flurryState.tick;
      const steps = diff < 0 ? 1 : Math.min(4, diff);
      for (let k = 0; k < steps; k++) {
        flurryState.tick++;
        stepFlurryOnce(flurryState.tick / 50);
      }
    }
    flurryState.tick = targetTick;

    // Persistent offscreen fade buffer (gives silky Mac OS X smoke-ribbon trails at low cost)
    const scale = w < 320 ? 1 : 0.65;
    const tw = Math.max(120, Math.round(w * scale));
    const th = Math.max(80, Math.round(h * scale));
    if (!flurryState.trailCanvas) {
      flurryState.trailCanvas = document.createElement("canvas");
      flurryState.trailCtx = flurryState.trailCanvas.getContext("2d");
    }
    if (flurryState.tw !== tw || flurryState.th !== th || clearTrail) {
      flurryState.tw = tw;
      flurryState.th = th;
      if (flurryState.trailCanvas.width !== tw) flurryState.trailCanvas.width = tw;
      if (flurryState.trailCanvas.height !== th) flurryState.trailCanvas.height = th;
      if (flurryState.trailCtx) {
        flurryState.trailCtx.fillStyle = "#000000";
        flurryState.trailCtx.fillRect(0, 0, tw, th);
      }
    }

    const tc = flurryState.trailCtx;
    if (tc) {
      tc.save();
      tc.globalCompositeOperation = "source-over";
      tc.fillStyle = "rgba(0, 0, 0, 0.085)";
      tc.fillRect(0, 0, tw, th);
      tc.globalCompositeOperation = "lighter";

      const sprites = getFlurrySprites();
      const midX = tw * 0.5, midY = th * 0.5;
      const unit = Math.min(tw, th);
      for (let i = 0; i < MAX_FP; i++) {
        const lf = flurryState.life[i];
        if (lf <= 0) continue;
        const p = 1 / Math.max(0.58, 1.0 + flurryState.z[i] * 0.95);
        const sx = midX + flurryState.x[i] * unit * 1.15 * p;
        const sy = midY + flurryState.y[i] * unit * 1.15 * p;
        const sz = unit * (0.042 + flurryState.size[i] * 0.052) * (0.35 + lf * 0.72) * p;
        const svx = flurryState.vx[i] * unit * 1.15 * p;
        const svy = flurryState.vy[i] * unit * 1.15 * p;
        const spd = Math.hypot(svx, svy);
        const stretchLen = Math.max(sz, sz + spd * 2.2);
        tc.globalAlpha = Math.min(0.28, lf * 0.24);
        if (spd > 1.2) {
          tc.save();
          tc.translate(sx, sy);
          tc.rotate(Math.atan2(svy, svx));
          tc.drawImage(sprites[flurryState.hueIdx[i]], -stretchLen * 0.5, -sz * 0.5, stretchLen, sz);
          tc.restore();
        } else {
          tc.drawImage(sprites[flurryState.hueIdx[i]], sx - sz * 0.5, sy - sz * 0.5, sz, sz);
        }
      }
      tc.restore();
      ctx.drawImage(flurryState.trailCanvas, 0, 0, w, h);
    } else {
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, w, h);
    }
    applyMonochromeOverlay(ctx, w, h, palKey);
  }

  // -------------------------------------------------------------------------
  // 2. OS X 10.4 SPECTRUM (Smooth flowing Quartz Composer light-field ribbons)
  // -------------------------------------------------------------------------
  function drawSpectrum(ctx, w, h, realSec, palKey) {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    const stops = 10;
    for (let i = 0; i <= stops; i++) {
      const f = i / stops;
      const hue = (realSec * 16 + f * 260 + Math.sin(realSec * 0.4 + f * 4.5) * 32) % 360;
      const lum = 44 + 14 * Math.sin(realSec * 0.65 + f * 6.2);
      grad.addColorStop(f, hsla(palKey, hue, 0.88, lum / 100, 1));
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Drifting translucent vertical Aqua prism curtains
    const bars = 8;
    for (let i = 0; i < bars; i++) {
      const f = (i + 0.5) / bars;
      const cx = (f + Math.sin(realSec * (0.28 + i * 0.04) + i * 1.4) * 0.09) * w;
      const bw = w * (0.16 + 0.06 * Math.cos(realSec * 0.5 + i));
      const g = ctx.createLinearGradient(cx - bw, 0, cx + bw, 0);
      const h2 = (realSec * 22 + i * 48) % 360;
      g.addColorStop(0.0, hsla(palKey, h2, 0.9, 0.65, 0));
      g.addColorStop(0.5, hsla(palKey, h2, 0.95, 0.72, 0.34));
      g.addColorStop(1.0, hsla(palKey, h2, 0.9, 0.65, 0));
      ctx.fillStyle = g;
      ctx.fillRect(cx - bw, 0, bw * 2, h);
    }

    // Subtle soft vertical glass vignette matching Quartz Composer Tiger output
    const vg = ctx.createLinearGradient(0, 0, 0, h);
    vg.addColorStop(0.0, "rgba(0,0,0,0.34)");
    vg.addColorStop(0.45, "rgba(255,255,255,0.08)");
    vg.addColorStop(1.0, "rgba(0,0,0,0.42)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
  }

  // -------------------------------------------------------------------------
  // 3. OS X 10.5 ARABESQUE (Symmetrical glowing Leopard curve ribbons)
  // -------------------------------------------------------------------------
  function drawArabesque(ctx, w, h, realSec, palKey) {
    // Deep sapphire-obsidian background
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.58);
    bg.addColorStop(0, rgba(palKey, 12, 22, 42, 1));
    bg.addColorStop(1, "#000000");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5, cy = h * 0.5;
    const minS = Math.min(w, h);
    const petals = 6;
    const layers = w < 320 ? 12 : 20;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    for (let l = 0; l < layers; l++) {
      const f = l / layers;
      const t = realSec * 0.28 - f * 0.55;
      const baseRot = t * 0.55 + Math.sin(t * 0.7) * 0.4;
      const r1 = minS * (0.20 + 0.22 * Math.sin(t * 1.13 + 0.4));
      const r2 = minS * (0.28 + 0.19 * Math.cos(t * 0.91 + 1.2));
      const a1 = t * 1.2 + Math.sin(t * 0.8) * 1.5;
      const a2 = -t * 0.85 + Math.cos(t * 0.6) * 1.8;

      const x0 = Math.cos(a1) * r1 * 0.42;
      const y0 = Math.sin(a1) * r1 * 0.42;
      const c1x = Math.cos(a1 + 0.9) * r2;
      const c1y = Math.sin(a1 + 0.9) * r2;
      const c2x = Math.cos(a2 - 0.7) * r2 * 0.92;
      const c2y = Math.sin(a2 - 0.7) * r2 * 0.92;
      const x3 = Math.cos(a2) * r1;
      const y3 = Math.sin(a2) * r1;

      const hue = 188 + f * 78 + Math.sin(realSec * 0.35) * 38;
      const alpha = (1 - f) * 0.26 + 0.04;
      ctx.strokeStyle = hsla(palKey, hue, 0.86, 0.68, alpha);
      ctx.lineWidth = Math.max(0.8, (1.2 + (1 - f) * 2.2) * (minS / 480));

      for (let p = 0; p < petals; p++) {
        ctx.save();
        ctx.rotate(baseRot + (p * Math.PI * 2) / petals);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x3, y3);
        ctx.stroke();
        // Mirror half creates classic Leopard Arabesque lace symmetry
        ctx.scale(1, -1);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x3, y3);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 4. OS X 10.5 SHELL (Iridescent 3D spiraled nautilus shell — precomputed trig & cached bg)
  // -------------------------------------------------------------------------
  const SHELL_SEGS = 32;
  const SHELL_COS = new Float32Array(SHELL_SEGS + 1);
  const SHELL_SIN = new Float32Array(SHELL_SEGS + 1);
  for (let j = 0; j <= SHELL_SEGS; j++) {
    const phi = (j / SHELL_SEGS) * Math.PI * 2;
    SHELL_COS[j] = Math.cos(phi);
    SHELL_SIN[j] = Math.sin(phi);
  }
  let shellBgCanvas = null, shellBgKey = "";

  function drawShell(ctx, w, h, realSec, palKey) {
    const bgKey = `${w}x${h}|${palKey}`;
    if (!shellBgCanvas) shellBgCanvas = document.createElement("canvas");
    if (shellBgKey !== bgKey) {
      shellBgKey = bgKey;
      shellBgCanvas.width = w; shellBgCanvas.height = h;
      const bc = shellBgCanvas.getContext("2d");
      const bg = bc.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.55);
      bg.addColorStop(0, rgba(palKey, 16, 22, 40, 1));
      bg.addColorStop(1, "#000000");
      bc.fillStyle = bg;
      bc.fillRect(0, 0, w, h);
    }
    ctx.drawImage(shellBgCanvas, 0, 0);

    const cx = w * 0.5, cy = h * 0.5;
    const minS = Math.min(w, h);
    const invMinS = 1 / (minS * 1.25);
    const rings = w < 320 ? 48 : 72;
    const rotY = realSec * 0.36;
    const rotX = 0.52 + Math.sin(realSec * 0.25) * 0.24;
    const cY = Math.cos(rotY), sY = Math.sin(rotY);
    const cX = Math.cos(rotX), sX = Math.sin(rotX);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const lw = Math.max(0.9, minS * 0.0042);

    const breathe = 0.94 + 0.06 * Math.sin(realSec * 0.6);
    for (let i = 0; i < rings; i++) {
      const f = i / (rings - 1);
      const theta = f * Math.PI * 4.8 + realSec * 0.45;
      const cT = Math.cos(theta), sT = Math.sin(theta);
      const majorR = minS * 0.055 * Math.pow(1.48, theta / (Math.PI * 1.15)) * breathe;
      const tubeR = majorR * 0.52;
      const mx = cT * majorR * 0.88;
      const my = sT * majorR * 0.88;
      const mz = (f - 0.50) * minS * 0.28;
      const ctTube = cT * tubeR, stTube = sT * tubeR;

      const hue = 178 + f * 165 + realSec * 18;
      const env = Math.sin(f * Math.PI);
      ctx.fillStyle = hsla(palKey, hue, 0.88, 0.60, 0.018 + env * 0.052);
      ctx.strokeStyle = hsla(palKey, hue + 12, 0.92, 0.72, 0.14 + env * 0.36);
      ctx.lineWidth = lw * (0.65 + env * 0.65);

      ctx.beginPath();
      for (let j = 0; j <= SHELL_SEGS; j++) {
        const cp = SHELL_COS[j];
        const lx = mx + ctTube * cp;
        const ly = my + stTube * cp;
        const lz = mz + SHELL_SIN[j] * tubeR;

        const rx = lx * cY + lz * sY;
        const rz1 = -lx * sY + lz * cY;
        const ry = ly * cX - rz1 * sX;
        const rz = ly * sX + rz1 * cX;
        const denom = 1.16 + rz * invMinS;
        const p = 1 / (denom > 0.45 ? denom : 0.45);
        const px = cx + rx * p;
        const py = cy + ry * p;
        j === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 5. OS X 10.4 RSS VISUALIZER (Floating translucent frosted-blue glass panels)
  // -------------------------------------------------------------------------
  const RSS_ARTICLES = [
    { source: "APPLE NEWSROOM", title: "Mac OS X 10.4 Tiger Ships with Spotlight", body: "Quartz Composer and Safari RSS debut across PowerPC G4 and G5 desktops." },
    { source: "MACWORLD", title: "Power Mac G5 Dual 2.7 GHz Reviewed", body: "Liquid-cooled dual 64-bit processors push OpenGL and video editing to new marks." },
    { source: "ARS TECHNICA", title: "Inside Core Image & Core Video", body: "GPU-accelerated filter pipelines offload real-time screen savers from the CPU." },
    { source: "DARING FIREBALL", title: "Dashboard Widgets & Automator", body: "Lightweight desktop tools bring instant RSS headlines, weather, and dictionary lookup." },
    { source: "MACRUMORS", title: "iBook G4 & PowerBook G4 Update", body: "Sudden Motion Sensor, scrolling trackpads, and longer battery life ship standard." },
    { source: "APPLE.COM", title: "iTunes 4.9 Adds Built-In Podcasts", body: "Browse, subscribe, and sync feeds automatically alongside album artwork visualization." }
  ];

  function drawRSS(ctx, w, h, realSec, palKey) {
    // Tiger's signature deep indigo-slate glossy gradient backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, rgba(palKey, 10, 26, 56, 1));
    bg.addColorStop(0.55, rgba(palKey, 4, 10, 24, 1));
    bg.addColorStop(1.0, "#000000");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle floating horizon glow
    const glow = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, w * 0.5);
    glow.addColorStop(0, rgba(palKey, 40, 120, 220, 0.16));
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    const perCard = 5.5;
    const active = Math.floor(realSec / perCard) % RSS_ARTICLES.length;
    const phase = (realSec % perCard) / perCard; // 0..1
    const alphaIn = smoothstep(0.0, 0.14, phase);
    const alphaOut = 1 - smoothstep(0.84, 1.0, phase);
    const cardAlpha = alphaIn * alphaOut;

    const art = RSS_ARTICLES[active];
    const nextArt = RSS_ARTICLES[(active + 1) % RSS_ARTICLES.length];

    // Background & foreground cards along Mac OS X 10.4 Tiger's 3D angled Quartz Composer RSS wall
    const drawCard = (item, scale, xShift, yShift, alpha, tilt) => {
      if (alpha <= 0.01) return;
      const cw = Math.min(w * 0.72, 620) * scale;
      const ch = cw * 0.44;
      const x0 = -cw * 0.5;
      const y0 = -ch * 0.5;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(w * 0.5 + xShift, h * 0.44 + yShift);
      // 3D perspective wall yaw foreshortening + vertical keystoning shear
      ctx.transform(Math.cos(tilt), Math.sin(tilt) * 0.14, 0, 1, 0, 0);
      // Frosted translucent Aqua glass card
      const cg = ctx.createLinearGradient(x0, y0, x0, y0 + ch);
      cg.addColorStop(0.0, rgba(palKey, 44, 96, 168, 0.66));
      cg.addColorStop(0.16, rgba(palKey, 18, 44, 86, 0.74));
      cg.addColorStop(1.0, rgba(palKey, 8, 22, 46, 0.84));
      ctx.fillStyle = cg;
      ctx.fillRect(x0, y0, cw, ch);

      // Glossy top bevel strip + outer border
      ctx.fillStyle = rgba(palKey, 180, 220, 255, 0.22);
      ctx.fillRect(x0, y0, cw, Math.max(2, ch * 0.13));
      ctx.strokeStyle = rgba(palKey, 130, 195, 255, 0.58);
      ctx.lineWidth = Math.max(1, scale * 1.4);
      ctx.strokeRect(x0, y0, cw, ch);

      // Floor reflection silhouette
      const rg = ctx.createLinearGradient(x0, y0 + ch + 4, x0, y0 + ch * 1.48);
      rg.addColorStop(0, rgba(palKey, 40, 95, 165, 0.22));
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.fillRect(x0, y0 + ch + 4, cw, ch * 0.42);

      // Crisp Typography
      const pad = cw * 0.065;
      if (cw >= 120) {
        ctx.fillStyle = rgba(palKey, 145, 205, 255, 0.92);
        ctx.font = `700 ${Math.max(7, Math.round(cw * 0.026))}px 'Lucida Grande', Helvetica, Arial, sans-serif`;
        ctx.textAlign = "left";
        ctx.textBaseline = "top";
        ctx.fillText(item.source, x0 + pad, y0 + ch * 0.042);

        ctx.fillStyle = rgba(palKey, 255, 255, 255, 0.98);
        ctx.font = `700 ${Math.max(9, Math.round(cw * 0.052))}px 'Lucida Grande', Helvetica, Arial, sans-serif`;
        ctx.fillText(item.title, x0 + pad, y0 + ch * 0.24, cw - pad * 2);

        ctx.fillStyle = rgba(palKey, 210, 228, 248, 0.88);
        ctx.font = `400 ${Math.max(7, Math.round(cw * 0.036))}px 'Lucida Grande', Helvetica, Arial, sans-serif`;
        const words = item.body.split(" ");
        let line = "", ly = y0 + ch * 0.46;
        const maxW = cw - pad * 2;
        const lh = Math.max(9, cw * 0.054);
        for (let i = 0; i < words.length; i++) {
          const test = line ? `${line} ${words[i]}` : words[i];
          if (ctx.measureText(test).width > maxW && line) {
            ctx.fillText(line, x0 + pad, ly);
            line = words[i];
            ly += lh;
          } else {
            line = test;
          }
        }
        if (line) ctx.fillText(line, x0 + pad, ly);
      }
      ctx.restore();
    };

    // Next card softly waiting behind along angled 3D RSS ribbon
    drawCard(nextArt, 0.68 + phase * 0.16, w * 0.16 * (1 - phase), -h * 0.06 * (1 - phase), 0.28 * phase, -0.32 * (1 - phase));
    // Active headline card rotating smoothly into front plane
    drawCard(art, 0.92 + phase * 0.10, (phase - 0.5) * -w * 0.08, 0, cardAlpha, (0.5 - phase) * 0.24);
  }

  // -------------------------------------------------------------------------
  // 6. OS X 10.0 COMPUTER NAME (Basic.saver bouncing translucent Apple + host)
  // -------------------------------------------------------------------------
  const PPC_NAMES = ["Power Mac G5", "PowerBook G4", "iMac G4", "iBook G3", "Power Mac G4 Cube"];
  function drawComputerName(ctx, w, h, realSec, palKey, clockText) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);

    const period = 4.5;
    const cyc = Math.floor(realSec / period);
    const loc = (realSec % period) / period;
    const alpha = smoothstep(0.0, 0.18, loc) * (1 - smoothstep(0.78, 1.0, loc));
    if (alpha <= 0.01) return;

    const r = rng(cyc * 7907 + 101);
    const minS = Math.min(w, h);
    const label = clockText || PPC_NAMES[cyc % PPC_NAMES.length];
    const fontSize = Math.max(11, Math.round(minS * 0.068));
    const appleS = Math.max(12, minS * 0.068);
    const px = (0.24 + r() * 0.52) * w;
    const py = (0.26 + r() * 0.48) * h;

    ctx.save();
    ctx.globalAlpha = alpha * 0.88;
    ctx.translate(px, py);
    ctx.fillStyle = rgba(palKey, 232, 236, 242, 1);

    // Classic translucent monochrome Apple mark above text (just like Mac OS X Basic.saver)
    ctx.save();
    ctx.translate(0, -appleS * 0.95);
    traceApplePath(ctx, appleS);
    ctx.fill();
    ctx.restore();

    ctx.font = `600 ${fontSize}px 'Lucida Grande', Helvetica, Arial, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText(label, 0, appleS * 0.12);
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 7. OS X 10.5 WORD OF THE DAY (Clean serif dictionary card)
  // -------------------------------------------------------------------------
  const WOTD_LIST = [
    { word: "perspicacious", pron: "/ˌpɜːspɪˈkeɪʃəs/", pos: "adjective", def: "Having a ready insight into and understanding of things." },
    { word: "ephemeral", pron: "/ɪˈfɛmərəl/", pos: "adjective", def: "Lasting for a very short time; transitory." },
    { word: "serendipity", pron: "/ˌsɛrənˈdɪpɪti/", pos: "noun", def: "The occurrence of finding valuable things by chance." },
    { word: "luminous", pron: "/ˈluːmɪnəs/", pos: "adjective", def: "Full of or shedding steady, clear light; bright or shining." },
    { word: "halcyon", pron: "/ˈhælsiən/", pos: "adjective", def: "Denoting a period of time in the past that was calm and peaceful." },
    { word: "chiaroscuro", pron: "/kiˌɑːrəˈskʊəroʊ/", pos: "noun", def: "The treatment of light and shade in drawing and painting." }
  ];

  function drawWordOfTheDay(ctx, w, h, realSec, palKey) {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.45, Math.hypot(w, h) * 0.55);
    bg.addColorStop(0, rgba(palKey, 18, 20, 26, 1));
    bg.addColorStop(1, "#000000");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const period = 7.0;
    const idx = Math.floor(realSec / period) % WOTD_LIST.length;
    const loc = (realSec % period) / period;
    const alpha = smoothstep(0.0, 0.14, loc) * (1 - smoothstep(0.86, 1.0, loc));
    const entry = WOTD_LIST[idx];
    const minS = Math.min(w, h);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const marginX = w * 0.12;
    const maxW = w * 0.76;
    const wordSize = Math.max(18, Math.round(minS * 0.115));
    const subSize = Math.max(8, Math.round(minS * 0.042));
    const defSize = Math.max(9, Math.round(minS * 0.052));
    const baseY = h * 0.44;

    ctx.fillStyle = rgba(palKey, 248, 248, 250, 1);
    ctx.font = `700 ${wordSize}px Georgia, 'Times New Roman', serif`;
    ctx.fillText(entry.word, marginX, baseY, maxW);

    ctx.fillStyle = rgba(palKey, 165, 175, 192, 1);
    ctx.font = `italic ${subSize}px Georgia, 'Times New Roman', serif`;
    ctx.fillText(`${entry.pos}   ${entry.pron}`, marginX, baseY + subSize * 1.45, maxW);

    // Subtle hairline divider
    ctx.fillStyle = rgba(palKey, 120, 130, 150, 0.45);
    ctx.fillRect(marginX, baseY + subSize * 2.05, Math.min(maxW, wordSize * 4.5), 1);

    ctx.fillStyle = rgba(palKey, 224, 228, 234, 1);
    ctx.font = `400 ${defSize}px Georgia, 'Times New Roman', serif`;
    const words = entry.def.split(" ");
    let line = "", ly = baseY + subSize * 2.05 + defSize * 1.45;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, marginX, ly);
        line = words[i];
        ly += defSize * 1.35;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, marginX, ly);
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 8. OS X 10.4 iTUNES ARTWORK (Wall of 3D flipping album cover tiles)
  // -------------------------------------------------------------------------
  let albumTiles = null;
  function getAlbumTiles() {
    if (albumTiles) return albumTiles;
    albumTiles = [];
    const palettes = [
      ["#1a1d24", "#e63946", "#f1faee"],
      ["#0b3954", "#087e8b", "#bfd7ea"],
      ["#2d142c", "#ee4540", "#ffd166"],
      ["#114b5f", "#f45b69", "#e4fde1"],
      ["#22223b", "#c9ada7", "#f2e9e4"],
      ["#1b4332", "#52b788", "#d8f3dc"],
      ["#ff5400", "#141414", "#ffbd00"],
      ["#3a0ca3", "#f72585", "#4cc9f0"],
      ["#264653", "#2a9d8f", "#e9c46a"],
      ["#3d405b", "#e07a5f", "#f4f1de"],
      ["#03045e", "#0077b6", "#90e0ef"],
      ["#590d22", "#c9184a", "#ffb3c1"],
      ["#2b2d42", "#8d99ae", "#edf2f4"],
      ["#10002b", "#7b2cbf", "#e0aaff"],
      ["#333333", "#e6c229", "#d11149"],
      ["#0f4c5c", "#fb8b24", "#e36414"]
    ];
    for (let i = 0; i < 16; i++) {
      const c = document.createElement("canvas");
      c.width = 144; c.height = 144;
      const g = c.getContext("2d");
      g.scale(1.5, 1.5);
      const [c0, c1, c2] = palettes[i];
      const grad = g.createLinearGradient(0, 0, 96, 96);
      grad.addColorStop(0, c0); grad.addColorStop(1, c1);
      g.fillStyle = grad;
      g.fillRect(0, 0, 96, 96);

      const style = i % 5;
      g.fillStyle = c2;
      if (style === 0) {
        g.beginPath(); g.arc(48, 44, 24, 0, Math.PI * 2); g.fill();
        g.fillStyle = c0; g.fillRect(16, 70, 64, 6);
      } else if (style === 1) {
        g.fillRect(0, 56, 96, 14);
        g.fillStyle = c0; g.fillRect(18, 22, 46, 8);
      } else if (style === 2) {
        g.beginPath(); g.moveTo(48, 14); g.lineTo(82, 76); g.lineTo(14, 76); g.closePath(); g.fill();
      } else if (style === 3) {
        for (let k = 0; k < 4; k++) g.fillRect(16, 18 + k * 15, 64 - k * 10, 8);
      } else {
        g.strokeStyle = c2; g.lineWidth = 6;
        g.strokeRect(18, 18, 60, 60);
        g.fillStyle = c1; g.beginPath(); g.arc(48, 48, 14, 0, Math.PI * 2); g.fill();
      }
      // Subtle gloss diagonal sheen
      const sheen = g.createLinearGradient(0, 0, 96, 48);
      sheen.addColorStop(0, "rgba(255,255,255,0.22)");
      sheen.addColorStop(0.5, "rgba(255,255,255,0.03)");
      sheen.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = sheen;
      g.fillRect(0, 0, 96, 96);
      albumTiles.push(c);
    }
    return albumTiles;
  }

  function drawITunesArtwork(ctx, w, h, realSec, palKey) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    const tiles = getAlbumTiles();
    const cols = 6, rows = 4;
    const gap = Math.max(1, Math.round(Math.min(w, h) * 0.008));
    const tw = (w - gap * (cols + 1)) / cols;
    const th = (h - gap * (rows + 1)) / rows;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = r * cols + c;
        const period = 4.2 + (cell % 5) * 1.1;
        const raw = realSec + cell * 0.73;
        const slot = Math.floor(raw / period);
        const loc = (raw % period) / period;
        // Flip smoothly during last 18% of cycle
        const flipU = loc > 0.82 ? (loc - 0.82) / 0.18 : 0;
        const scaleX = flipU > 0 ? Math.cos(flipU * Math.PI) : 1;
        const showNext = scaleX < 0;
        const tileIdx = ((cell * 3 + slot + (showNext ? 1 : 0)) % tiles.length + tiles.length) % tiles.length;
        const absSX = Math.max(0.02, Math.abs(scaleX));

        const x = gap + c * (tw + gap);
        const y = gap + r * (th + gap);
        const drawW = tw * absSX;
        const drawX = x + (tw - drawW) * 0.5;
        ctx.drawImage(tiles[tileIdx], drawX, y, drawW, th);
        if (flipU > 0) {
          ctx.fillStyle = `rgba(0,0,0,${(1 - absSX) * 0.45})`;
          ctx.fillRect(drawX, y, drawW, th);
        }
      }
    }
    applyMonochromeOverlay(ctx, w, h, palKey);
  }

  // -------------------------------------------------------------------------
  // 9–13. OS X .slideSaver KEN BURNS GALLERIES (Abstract, Cosmos, Beach, Forest, Nature Patterns)
  // -------------------------------------------------------------------------
  const slideCache = new Map();

  function makeSlide(w, h, drawFn) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    drawFn(c.getContext("2d"), w, h);
    return c;
  }

  function getSlides(theme) {
    if (slideCache.has(theme)) return slideCache.get(theme);
    const W = 640, H = 400;
    let slides = [];

    if (theme === "osx_abstract") {
      const specs = [
        { bg: ["#0a1d4f", "#1864c9", "#5ac8fa"], ribbons: ["#74d4ff", "#2557d6", "#b8ecff"], seed: 11 },
        { bg: ["#3b0a2a", "#c9184a", "#ff8c42"], ribbons: ["#ffd166", "#ff4d6d", "#ffb3c1"], seed: 23 },
        { bg: ["#063b3b", "#0e9aa7", "#3da4ab"], ribbons: ["#a8f0f0", "#f6cd61", "#48cae4"], seed: 37 },
        { bg: ["#240046", "#5a189a", "#c77dff"], ribbons: ["#e0aaff", "#72efdd", "#9d4edd"], seed: 53 }
      ];
      slides = specs.map((sp) => makeSlide(W, H, (g, w, h) => {
        const gr = g.createLinearGradient(0, 0, w, h);
        gr.addColorStop(0, sp.bg[0]); gr.addColorStop(0.55, sp.bg[1]); gr.addColorStop(1, sp.bg[2]);
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        const r = rng(sp.seed);
        for (let k = 0; k < 7; k++) {
          g.save();
          g.globalAlpha = 0.24 + r() * 0.28;
          g.fillStyle = sp.ribbons[k % sp.ribbons.length];
          g.beginPath();
          const y0 = r() * h;
          g.moveTo(-20, y0);
          g.bezierCurveTo(w * 0.3, y0 + (r() - 0.5) * 180, w * 0.7, y0 + (r() - 0.5) * 180, w + 20, r() * h);
          g.lineTo(w + 20, h + 20);
          g.lineTo(-20, h + 20);
          g.closePath();
          g.fill();
          g.restore();
        }
        // Soft glossy Aqua highlight orb
        const og = g.createRadialGradient(w * (0.3 + r() * 0.4), h * (0.25 + r() * 0.3), 10, w * 0.5, h * 0.5, w * 0.55);
        og.addColorStop(0, "rgba(255,255,255,0.34)");
        og.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = og;
        g.fillRect(0, 0, w, h);
      }));
    } else if (theme === "osx_cosmos") {
      slides = [
        // 1. Deep magenta/blue nebula + starfield
        makeSlide(W, H, (g, w, h) => {
          g.fillStyle = "#03030c"; g.fillRect(0, 0, w, h);
          const neb = [
            [w * 0.35, h * 0.42, 180, "rgba(180,45,165,0.45)"],
            [w * 0.65, h * 0.55, 200, "rgba(38,110,220,0.42)"],
            [w * 0.50, h * 0.46, 130, "rgba(255,140,85,0.28)"]
          ];
          for (const [x, y, rad, col] of neb) {
            const gr = g.createRadialGradient(x, y, 8, x, y, rad);
            gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)");
            g.fillStyle = gr; g.fillRect(0, 0, w, h);
          }
          const r = rng(1001);
          for (let i = 0; i < 240; i++) {
            const sz = r() > 0.94 ? 2.2 : 1.1;
            g.fillStyle = `rgba(255,255,${220 + Math.floor(r() * 35)},${(0.45 + r() * 0.55).toFixed(2)})`;
            g.fillRect(r() * w, r() * h, sz, sz);
          }
        }),
        // 2. Ringed gas giant above sunlit limb
        makeSlide(W, H, (g, w, h) => {
          g.fillStyle = "#02040a"; g.fillRect(0, 0, w, h);
          const r = rng(1002);
          for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${(0.35 + r() * 0.65).toFixed(2)})`; g.fillRect(r() * w, r() * h, 1.2, 1.2); }
          const px = w * 0.52, py = h * 0.54, pr = 72;
          g.strokeStyle = "rgba(225,205,165,0.68)"; g.lineWidth = 16;
          g.beginPath(); g.ellipse(px, py, pr * 2.1, pr * 0.42, -0.24, Math.PI, Math.PI * 2); g.stroke();
          const pg = g.createRadialGradient(px - 24, py - 24, 12, px, py, pr);
          pg.addColorStop(0, "#f2d6a2"); pg.addColorStop(0.58, "#b07d4f"); pg.addColorStop(1, "#1e120c");
          g.fillStyle = pg; g.beginPath(); g.arc(px, py, pr, 0, Math.PI * 2); g.fill();
          g.strokeStyle = "rgba(235,215,175,0.78)"; g.lineWidth = 15;
          g.beginPath(); g.ellipse(px, py, pr * 2.1, pr * 0.42, -0.24, 0, Math.PI); g.stroke();
        }),
        // 3. Spiral galaxy tilted diagonally
        makeSlide(W, H, (g, w, h) => {
          g.fillStyle = "#010207"; g.fillRect(0, 0, w, h);
          const r = rng(1003);
          for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(220,235,255,${(0.3 + r() * 0.7).toFixed(2)})`; g.fillRect(r() * w, r() * h, 1.2, 1.2); }
          const cg = g.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, 80);
          cg.addColorStop(0, "rgba(255,244,210,0.95)"); cg.addColorStop(0.35, "rgba(180,150,255,0.35)"); cg.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = cg; g.fillRect(0, 0, w, h);
          for (let i = 0; i < 420; i++) {
            const arm = i % 2;
            const d = r();
            const a = arm * Math.PI + d * 4.4 + (r() - 0.5) * 0.55;
            const x = w * 0.5 + Math.cos(a) * d * 190;
            const y = h * 0.5 + Math.sin(a) * d * 88;
            g.fillStyle = d < 0.3 ? "rgba(255,232,180,0.6)" : "rgba(130,190,255,0.52)";
            g.fillRect(x, y, 2, 2);
          }
        }),
        // 4. Teal/gold pillars nebula
        makeSlide(W, H, (g, w, h) => {
          const bg = g.createLinearGradient(0, 0, 0, h);
          bg.addColorStop(0, "#051924"); bg.addColorStop(1, "#2b160d");
          g.fillStyle = bg; g.fillRect(0, 0, w, h);
          const cols = [[0.28, 0.55, 65], [0.50, 0.42, 78], [0.72, 0.58, 56]];
          for (const [fx, fy, rad] of cols) {
            const gr = g.createRadialGradient(w * fx, h * fy, 10, w * fx, h * fy, rad * 1.4);
            gr.addColorStop(0, "rgba(245,180,95,0.65)");
            gr.addColorStop(0.55, "rgba(65,135,145,0.38)");
            gr.addColorStop(1, "rgba(0,0,0,0)");
            g.fillStyle = gr; g.fillRect(0, 0, w, h);
          }
          const r = rng(1004);
          for (let i = 0; i < 190; i++) { g.fillStyle = "rgba(255,252,240,0.75)"; g.fillRect(r() * w, r() * h, 1.4, 1.4); }
        })
      ];
    } else if (theme === "osx_beach") {
      slides = [
        // 1. Turquoise lagoon & white surf
        makeSlide(W, H, (g, w, h) => {
          const sky = g.createLinearGradient(0, 0, 0, h * 0.48);
          sky.addColorStop(0, "#2484d6"); sky.addColorStop(1, "#9fe0ff");
          g.fillStyle = sky; g.fillRect(0, 0, w, h * 0.48);
          const sea = g.createLinearGradient(0, h * 0.48, 0, h * 0.78);
          sea.addColorStop(0, "#006994"); sea.addColorStop(1, "#2ec4b6");
          g.fillStyle = sea; g.fillRect(0, h * 0.48, w, h * 0.30);
          g.fillStyle = "#f4e1c1"; g.fillRect(0, h * 0.76, w, h * 0.24);
          g.fillStyle = "rgba(255,255,255,0.72)";
          g.beginPath(); g.moveTo(0, h * 0.75);
          for (let x = 0; x <= w; x += 24) g.lineTo(x, h * 0.75 + Math.sin(x * 0.04) * 6);
          g.lineTo(w, h * 0.79); g.lineTo(0, h * 0.79); g.closePath(); g.fill();
        }),
        // 2. Golden sunset over ocean horizon
        makeSlide(W, H, (g, w, h) => {
          const sky = g.createLinearGradient(0, 0, 0, h * 0.56);
          sky.addColorStop(0, "#1d3557"); sky.addColorStop(0.55, "#e76f51"); sky.addColorStop(1, "#ffd166");
          g.fillStyle = sky; g.fillRect(0, 0, w, h * 0.56);
          const sun = g.createRadialGradient(w * 0.52, h * 0.52, 6, w * 0.52, h * 0.52, 68);
          sun.addColorStop(0, "#fff8d6"); sun.addColorStop(0.5, "rgba(255,190,90,0.65)"); sun.addColorStop(1, "rgba(255,120,50,0)");
          g.fillStyle = sun; g.fillRect(0, 0, w, h * 0.65);
          const sea = g.createLinearGradient(0, h * 0.56, 0, h);
          sea.addColorStop(0, "#4a2545"); sea.addColorStop(1, "#0b132b");
          g.fillStyle = sea; g.fillRect(0, h * 0.56, w, h * 0.44);
          g.fillStyle = "rgba(255,214,120,0.55)";
          for (let y = h * 0.58; y < h; y += 8) {
            const rw = 24 + (y - h * 0.56) * 0.9;
            g.fillRect(w * 0.52 - rw * 0.5, y, rw, 2.5);
          }
        }),
        // 3. Pale curved sand dunes under cerulean sky
        makeSlide(W, H, (g, w, h) => {
          const sky = g.createLinearGradient(0, 0, 0, h * 0.45);
          sky.addColorStop(0, "#3a86ff"); sky.addColorStop(1, "#bde0fe");
          g.fillStyle = sky; g.fillRect(0, 0, w, h * 0.45);
          const dune1 = g.createLinearGradient(0, h * 0.35, 0, h);
          dune1.addColorStop(0, "#f7e7ce"); dune1.addColorStop(1, "#d4b483");
          g.fillStyle = dune1;
          g.beginPath(); g.moveTo(0, h * 0.52); g.quadraticCurveTo(w * 0.35, h * 0.36, w, h * 0.56); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
          g.fillStyle = "#e6cfa8";
          g.beginPath(); g.moveTo(0, h * 0.72); g.quadraticCurveTo(w * 0.65, h * 0.50, w, h * 0.78); g.lineTo(w, h); g.lineTo(0, h); g.closePath(); g.fill();
        }),
        // 4. Twilight aqua cove
        makeSlide(W, H, (g, w, h) => {
          const gr = g.createLinearGradient(0, 0, 0, h);
          gr.addColorStop(0, "#0b2545"); gr.addColorStop(0.5, "#134074"); gr.addColorStop(1, "#2a9d8f");
          g.fillStyle = gr; g.fillRect(0, 0, w, h);
          g.fillStyle = "#08121e";
          g.beginPath(); g.moveTo(0, h * 0.62); g.lineTo(w * 0.28, h * 0.42); g.lineTo(w * 0.42, h * 0.66); g.lineTo(0, h * 0.72); g.closePath(); g.fill();
        })
      ];
    } else if (theme === "osx_forest") {
      slides = [
        // 1. Sunbeams through tall redwoods
        makeSlide(W, H, (g, w, h) => {
          const bg = g.createLinearGradient(0, 0, 0, h);
          bg.addColorStop(0, "#1d4d32"); bg.addColorStop(1, "#0b1f14");
          g.fillStyle = bg; g.fillRect(0, 0, w, h);
          const r = rng(3001);
          for (let i = 0; i < 6; i++) {
            const x = w * (0.1 + i * 0.16);
            const bm = g.createLinearGradient(x, 0, x + 70, h);
            bm.addColorStop(0, "rgba(255,246,190,0.22)"); bm.addColorStop(1, "rgba(255,246,190,0)");
            g.fillStyle = bm;
            g.beginPath(); g.moveTo(x - 18, 0); g.lineTo(x + 28, 0); g.lineTo(x + 120, h); g.lineTo(x + 30, h); g.closePath(); g.fill();
          }
          for (let i = 0; i < 14; i++) {
            const tx = r() * w, tw = 12 + r() * 24;
            g.fillStyle = i < 7 ? "#1f140d" : "#0e0a07";
            g.fillRect(tx, 0, tw, h);
          }
        }),
        // 2. Misty emerald pines
        makeSlide(W, H, (g, w, h) => {
          const bg = g.createLinearGradient(0, 0, 0, h);
          bg.addColorStop(0, "#a8c7b8"); bg.addColorStop(0.55, "#4d7c66"); bg.addColorStop(1, "#122b20");
          g.fillStyle = bg; g.fillRect(0, 0, w, h);
          const r = rng(3002);
          for (let l = 0; l < 3; l++) {
            g.fillStyle = l === 0 ? "rgba(32,72,54,0.65)" : l === 1 ? "rgba(20,52,38,0.82)" : "#0b2016";
            for (let i = 0; i < 14; i++) {
              const cx = (i / 13) * w + (r() - 0.5) * 28;
              const topY = h * (0.18 + l * 0.16 + r() * 0.14);
              const bw = 28 + l * 14;
              g.beginPath(); g.moveTo(cx, topY); g.lineTo(cx - bw, h); g.lineTo(cx + bw, h); g.closePath(); g.fill();
            }
          }
        }),
        // 3. Golden autumn canopy
        makeSlide(W, H, (g, w, h) => {
          const bg = g.createLinearGradient(0, 0, 0, h);
          bg.addColorStop(0, "#3d220a"); bg.addColorStop(1, "#140b03");
          g.fillStyle = bg; g.fillRect(0, 0, w, h);
          const r = rng(3003);
          const leafCols = ["#e85d04", "#f48c06", "#faa307", "#dc2f02", "#9d0208"];
          for (let i = 0; i < 220; i++) {
            g.fillStyle = leafCols[i % leafCols.length];
            g.globalAlpha = 0.35 + r() * 0.5;
            g.beginPath(); g.arc(r() * w, r() * h * 0.85, 8 + r() * 22, 0, Math.PI * 2); g.fill();
          }
          g.globalAlpha = 1;
        }),
        // 4. Mossy forest stream
        makeSlide(W, H, (g, w, h) => {
          const bg = g.createLinearGradient(0, 0, 0, h);
          bg.addColorStop(0, "#0f2e1d"); bg.addColorStop(0.5, "#1b4332"); bg.addColorStop(1, "#081c15");
          g.fillStyle = bg; g.fillRect(0, 0, w, h);
          const st = g.createLinearGradient(w * 0.3, 0, w * 0.7, h);
          st.addColorStop(0, "#52b788"); st.addColorStop(1, "#1d6a78");
          g.fillStyle = st;
          g.beginPath(); g.moveTo(w * 0.44, 0); g.quadraticCurveTo(w * 0.6, h * 0.5, w * 0.75, h); g.lineTo(w * 0.25, h); g.quadraticCurveTo(w * 0.42, h * 0.5, w * 0.38, 0); g.closePath(); g.fill();
        })
      ];
    } else {
      // osx_naturepatterns
      slides = [
        // 1. Concentric zen water ripples
        makeSlide(W, H, (g, w, h) => {
          const bg = g.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, w * 0.6);
          bg.addColorStop(0, "#197278"); bg.addColorStop(1, "#06272e");
          g.fillStyle = bg; g.fillRect(0, 0, w, h);
          for (let i = 1; i <= 14; i++) {
            g.strokeStyle = `rgba(180,245,250,${(0.55 - i * 0.032).toFixed(2)})`;
            g.lineWidth = 3;
            g.beginPath(); g.ellipse(w * 0.5, h * 0.5, i * 24, i * 16, 0, 0, Math.PI * 2); g.stroke();
          }
        }),
        // 2. Bamboo stalks in soft mist
        makeSlide(W, H, (g, w, h) => {
          const bg = g.createLinearGradient(0, 0, 0, h);
          bg.addColorStop(0, "#cfe3c8"); bg.addColorStop(1, "#2f5d3a");
          g.fillStyle = bg; g.fillRect(0, 0, w, h);
          const r = rng(4002);
          for (let i = 0; i < 16; i++) {
            const x = i * (w / 14) + (r() - 0.5) * 14, bw = 8 + r() * 14;
            g.fillStyle = i % 2 ? "#4a8a44" : "#30662f";
            g.fillRect(x, 0, bw, h);
            g.fillStyle = "#1b3d1a";
            for (let y = 22 + (i % 3) * 18; y < h; y += 54) g.fillRect(x - 1, y, bw + 2, 3);
          }
        }),
        // 3. Warm golden hexagonal honeycomb
        makeSlide(W, H, (g, w, h) => {
          g.fillStyle = "#3a1f00"; g.fillRect(0, 0, w, h);
          const rad = 26, dx = rad * 1.5, dy = rad * Math.sqrt(3);
          for (let col = -1; col < w / dx + 2; col++) {
            for (let row = -1; row < h / dy + 2; row++) {
              const cx = col * dx, cy = row * dy + (col & 1 ? dy * 0.5 : 0);
              g.fillStyle = ((col + row) % 3 === 0) ? "#e09f1f" : "#c77a08";
              g.strokeStyle = "#5c3400"; g.lineWidth = 3;
              g.beginPath();
              for (let k = 0; k < 6; k++) {
                const a = (k * Math.PI) / 3;
                const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
                k === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
              }
              g.closePath(); g.fill(); g.stroke();
            }
          }
        }),
        // 4. Golden fern / spiral phyllotaxis macro
        makeSlide(W, H, (g, w, h) => {
          g.fillStyle = "#0e2b17"; g.fillRect(0, 0, w, h);
          for (let i = 0; i < 240; i++) {
            const f = i / 240;
            const r = Math.sqrt(f) * 210;
            const a = i * 2.3999632;
            g.fillStyle = `hsl(${105 + f * 35}, 72%, ${(42 + (1 - f) * 28).toFixed(0)}%)`;
            g.beginPath(); g.arc(w * 0.5 + Math.cos(a) * r, h * 0.5 + Math.sin(a) * r, 4 + f * 7, 0, Math.PI * 2); g.fill();
          }
        })
      ];
    }

    slideCache.set(theme, slides);
    return slides;
  }

  function drawKenBurnsSlideshow(theme, ctx, w, h, realSec, palKey) {
    const slides = getSlides(theme);
    const dur = 7.0;
    const fade = 1.4;
    const idx = Math.floor(realSec / dur) % slides.length;
    const nextIdx = (idx + 1) % slides.length;
    const loc = realSec % dur;

    const blitSlide = (slide, sIdx, u, alpha) => {
      if (alpha <= 0.01) return;
      const zoom = 1.06 + (sIdx % 2 === 0 ? u : 1 - u) * 0.14;
      const panX = (sIdx % 2 === 0 ? u - 0.5 : 0.5 - u) * w * 0.06;
      const panY = (Math.sin(sIdx * 2.1) * (u - 0.5)) * h * 0.05;
      const dw = w * zoom, dh = h * zoom;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(slide, (w - dw) * 0.5 + panX, (h - dh) * 0.5 + panY, dw, dh);
      ctx.restore();
    };

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    blitSlide(slides[idx], idx, loc / dur, 1);
    if (loc > dur - fade) {
      const f = (loc - (dur - fade)) / fade;
      blitSlide(slides[nextIdx], nextIdx, (loc - (dur - fade)) / dur, smoothstep(0, 1, f));
    }
    applyMonochromeOverlay(ctx, w, h, palKey);
  }

  // -------------------------------------------------------------------------
  // 14. OS X 10.5 PAPER SHADOW (Layered white-bordered photo cards + drop shadows)
  // -------------------------------------------------------------------------
  let paperPhotos = null;
  function drawPaperShadow(ctx, w, h, realSec, palKey) {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, rgba(palKey, 232, 234, 238, 1));
    bg.addColorStop(1, rgba(palKey, 186, 190, 198, 1));
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    if (!paperPhotos) paperPhotos = getSlides("osx_cosmos").concat(getSlides("osx_beach"));
    const photos = paperPhotos;
    const cards = 5;
    const minS = Math.min(w, h);
    const cw = minS * 0.48, ch = cw * 0.68;
    const pad = Math.max(4, cw * 0.048);

    for (let i = 0; i < cards; i++) {
      const phase = ((realSec * 0.14 + i / cards) % 1);
      const slide = photos[(i + Math.floor(realSec * 0.14 + i / cards)) % photos.length];
      const x = w * (0.14 + phase * 0.72) - cw * 0.5 + Math.sin(i * 2.3) * w * 0.08;
      const y = h * (0.50 + Math.cos(i * 1.9 + phase * 3.1) * 0.18) - ch * 0.5;
      const rot = (Math.sin(i * 3.7) * 0.22) + (phase - 0.5) * 0.08;
      const alpha = smoothstep(0.0, 0.14, phase) * (1 - smoothstep(0.86, 1.0, phase));

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x + cw * 0.5, y + ch * 0.5);
      ctx.rotate(rot);
      // Soft angled paper drop shadow
      ctx.fillStyle = "rgba(0,0,0,0.22)";
      ctx.fillRect(-cw * 0.5 + 8, -ch * 0.5 + 10, cw, ch);
      // White photo matte border
      ctx.fillStyle = "#fafaf8";
      ctx.fillRect(-cw * 0.5, -ch * 0.5, cw, ch);
      ctx.strokeStyle = "rgba(0,0,0,0.12)";
      ctx.lineWidth = 1;
      ctx.strokeRect(-cw * 0.5, -ch * 0.5, cw, ch);
      // Inner image
      ctx.drawImage(slide, -cw * 0.5 + pad, -ch * 0.5 + pad, cw - pad * 2, ch - pad * 2.3);
      ctx.restore();
    }
    applyMonochromeOverlay(ctx, w, h, palKey);
  }

  // -------------------------------------------------------------------------
  // 15. OS X 10.1 AQUA APPLE (Translucent glossy blue/graphite glass Apple emblem)
  // -------------------------------------------------------------------------
  function drawAquaApple(ctx, w, h, realSec, palKey) {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.58);
    bg.addColorStop(0, rgba(palKey, 16, 36, 68, 1));
    bg.addColorStop(1, "#000000");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5 + Math.sin(realSec * 0.36) * w * 0.14;
    const cy = h * 0.5 + Math.cos(realSec * 0.29) * h * 0.09;
    const S = Math.min(w, h) * (0.28 + 0.025 * Math.sin(realSec * 0.9));

    // Ambient Aqua aura
    const aura = ctx.createRadialGradient(cx, cy, S * 0.15, cx, cy, S * 1.45);
    aura.addColorStop(0, rgba(palKey, 75, 175, 255, 0.38));
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(cx, cy, S * 1.45, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(cx, cy);
    traceApplePath(ctx, S);
    const bodyGrad = ctx.createLinearGradient(0, -S * 0.8, 0, S * 0.8);
    bodyGrad.addColorStop(0.0, rgba(palKey, 180, 232, 255, 0.98));
    bodyGrad.addColorStop(0.45, rgba(palKey, 36, 134, 232, 0.96));
    bodyGrad.addColorStop(0.75, rgba(palKey, 10, 68, 168, 0.96));
    bodyGrad.addColorStop(1.0, rgba(palKey, 92, 192, 255, 0.98));
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    // Classic Aqua top specular glass pill highlight clipped inside silhouette
    ctx.save();
    ctx.clip();
    const spec = ctx.createLinearGradient(0, -S * 0.72, 0, -S * 0.02);
    spec.addColorStop(0.0, "rgba(255,255,255,0.78)");
    spec.addColorStop(1.0, "rgba(255,255,255,0.06)");
    ctx.fillStyle = spec;
    ctx.beginPath();
    ctx.ellipse(-S * 0.04, -S * 0.32, S * 0.62, S * 0.34, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    traceApplePath(ctx, S);
    ctx.strokeStyle = rgba(palKey, 220, 245, 255, 0.55);
    ctx.lineWidth = Math.max(1, S * 0.015);
    ctx.stroke();
    ctx.restore();
  }

  function draw(mode, ctx, w, h, elapsed, palKey, clockText) {
    if (!MODE_IDS.has(mode)) return false;
    const realSec = elapsed / 0.22;

    switch (mode) {
      case "osx_flurry": drawFlurry(ctx, w, h, realSec, palKey); return true;
      case "osx_spectrum": drawSpectrum(ctx, w, h, realSec, palKey); return true;
      case "osx_arabesque": drawArabesque(ctx, w, h, realSec, palKey); return true;
      case "osx_shell": drawShell(ctx, w, h, realSec, palKey); return true;
      case "osx_rss": drawRSS(ctx, w, h, realSec, palKey); return true;
      case "osx_computername": drawComputerName(ctx, w, h, realSec, palKey, clockText); return true;
      case "osx_wordoftheday": drawWordOfTheDay(ctx, w, h, realSec, palKey); return true;
      case "osx_itunes": drawITunesArtwork(ctx, w, h, realSec, palKey); return true;
      case "osx_abstract":
      case "osx_cosmos":
      case "osx_beach":
      case "osx_forest":
      case "osx_naturepatterns":
        drawKenBurnsSlideshow(mode, ctx, w, h, realSec, palKey);
        return true;
      case "osx_papershadow": drawPaperShadow(ctx, w, h, realSec, palKey); return true;
      case "osx_floatingapple": drawAquaApple(ctx, w, h, realSec, palKey); return true;
    }
    return false;
  }

  window.StarfieldMacOSPPC = { LIST, draw };
})();

/* Starfield — Commercial-Grade Hi-Def Showcase Renderers
 * Activated ONLY when global Render Mode is set to Hi-Def (isHD === true).
 * Original mode remains untouched and strictly pixel-accurate in the vintage modules.
 *
 * Uses per-pixel 3D FBM normal-mapped terrain & coral reef caching (OffscreenCanvas / <canvas>),
 * real-time animated underwater caustic webs, refracted water surface ripples, feathered volumetric
 * god-rays, and depth-layered 3D-shaded tropical fish — locked at 60fps.
 */
(function () {
  "use strict";

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Polynomial smooth-max for seamless organic limestone reef blending (eliminates geometric boulder seams!)
  function smax(a, b, k) {
    const h = Math.max(k - Math.abs(a - b), 0.0) / k;
    return Math.max(a, b) + h * h * k * 0.25;
  }

  // Fast deterministic 2D value noise + FBM & ridged noise for photorealistic rock, sand & clouds
  function hash2(ix, iy) {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function vnoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function fbm(x, y, octaves = 4) {
    let val = 0, amp = 0.5, freq = 1.0;
    for (let o = 0; o < octaves; o++) {
      val += vnoise(x * freq, y * freq) * amp;
      freq *= 2.04;
      amp *= 0.5;
    }
    return val;
  }

  function ridgedFbm(x, y, octaves = 4) {
    let val = 0, amp = 0.5, freq = 1.0;
    for (let o = 0; o < octaves; o++) {
      const n = 1.0 - Math.abs(vnoise(x * freq, y * freq) * 2.0 - 1.0);
      val += n * n * amp;
      freq *= 2.08;
      amp *= 0.5;
    }
    return val;
  }

  function createLayerCanvas(w, h) {
    if (typeof OffscreenCanvas !== "undefined") {
      try {
        return new OffscreenCanvas(Math.max(1, w), Math.max(1, h));
      } catch (_) {}
    }
    const c = document.createElement("canvas");
    c.width = Math.max(1, w);
    c.height = Math.max(1, h);
    return c;
  }

  function applyPaletteOverlay(ctx, w, h, palKey) {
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

  // =========================================================================
  // 1. PHOTOREALISTIC HI-DEF MARINE AQUARIUM (fishtank & ad_aquarium)
  //    Per-pixel 3D FBM normal-mapped live-rock coral reef + sculpted sand +
  //    live animated caustic light web + refracted liquid ceiling + depth-layered fish
  // =========================================================================
  const reefCache = {
    key: "",
    bgCanvas: null,
    fgCanvas: null,
    causticW: 224,
    causticH: 126,
    causticMask: null,
    causticCanvas: null,
    causticCtx: null,
    causticImg: null,
    surfCanvas: null,
    surfCtx: null,
    surfImg: null
  };

  // Organic tapered branching Staghorn / Acropora coral (continuous smooth limbs + fine polyp texture, ZERO beaded circles!)
  function drawTaperedCoralLimb(ctx, x0, y0, x1, y1, r0, r1, baseRGB, tipRGB, seed) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 1.5) return;
    const nx = -dy / len, ny = dx / len;
    const mx = (x0 + x1) * 0.5 + nx * (Math.sin(seed * 7.3) * len * 0.14);
    const my = (y0 + y1) * 0.5 + ny * (Math.sin(seed * 7.3) * len * 0.14);
    const rm = (r0 + r1) * 0.52;

    // Cross-branch cylindrical directional lighting (top-left sunlit, deep reef shadow on lower-right)
    const g = ctx.createLinearGradient(mx - nx * rm * 1.4, my - ny * rm * 1.4, mx + nx * rm * 1.4, my + ny * rm * 1.4);
    g.addColorStop(0.0, `rgb(${Math.min(255, tipRGB[0] + 24)},${Math.min(255, tipRGB[1] + 22)},${Math.min(255, tipRGB[2] + 26)})`);
    g.addColorStop(0.32, `rgb(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]})`);
    g.addColorStop(0.80, `rgb(${Math.max(0, baseRGB[0] - 68)},${Math.max(0, baseRGB[1] - 58)},${Math.max(0, baseRGB[2] - 46)})`);
    g.addColorStop(1.0, `rgb(${Math.max(0, baseRGB[0] - 96)},${Math.max(0, baseRGB[1] - 84)},${Math.max(0, baseRGB[2] - 68)})`);

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 - nx * r0, y0 - ny * r0);
    ctx.quadraticCurveTo(mx - nx * rm, my - ny * rm, x1 - nx * r1, y1 - ny * r1);
    ctx.arc(x1, y1, r1, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
    ctx.quadraticCurveTo(mx + nx * rm, my + ny * rm, x0 + nx * r0, y0 + ny * r0);
    ctx.closePath();
    ctx.fill();

    // Pale calcified sunlit growing tip (signature of real Acropora staghorn coral!)
    if (r1 < r0 * 0.85) {
      const tg = ctx.createRadialGradient(x1 - r1 * 0.25, y1 - r1 * 0.25, 0, x1, y1, r1 * 1.45);
      tg.addColorStop(0, `rgba(${Math.min(255, tipRGB[0] + 45)},${Math.min(255, tipRGB[1] + 42)},${Math.min(255, tipRGB[2] + 45)}, 0.92)`);
      tg.addColorStop(1, `rgba(${tipRGB[0]},${tipRGB[1]},${tipRGB[2]}, 0)`);
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.arc(x1, y1, r1 * 1.35, 0, Math.PI * 2); ctx.fill();
    }

    // Fine calcareous polyp stipple dots along sunlit flank
    const dots = Math.max(2, Math.floor(len / 4.2));
    for (let i = 1; i < dots; i++) {
      const f = i / dots;
      const inv = 1 - f;
      const px = inv * inv * x0 + 2 * inv * f * mx + f * f * x1;
      const py = inv * inv * y0 + 2 * inv * f * my + f * f * y1;
      const off = (hash2(Math.round(px * 3), Math.round(py * 3)) - 0.5) * rm * 1.1;
      ctx.fillStyle = i % 2 === 0 ? "rgba(255, 245, 250, 0.22)" : "rgba(18, 8, 22, 0.22)";
      ctx.beginPath(); ctx.arc(px + nx * off, py + ny * off, Math.max(0.6, rm * 0.20), 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawStaghornColony(ctx, x, y, len, angle, radius, depth, baseRGB, tipRGB, r) {
    if (depth <= 0 || len < 4.5) return;
    // Soft ambient shadow behind limb onto rock
    const ex = x + Math.cos(angle) * len;
    const ey = y + Math.sin(angle) * len;
    const rEnd = radius * (depth === 1 ? 0.52 : 0.72);

    ctx.save();
    ctx.strokeStyle = "rgba(2, 12, 26, 0.26)";
    ctx.lineWidth = radius * 2.1;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x + 2, y + 3); ctx.lineTo(ex + 2, ey + 3); ctx.stroke();
    ctx.restore();

    drawTaperedCoralLimb(ctx, x, y, ex, ey, radius, rEnd, baseRGB, tipRGB, r() * 100);

    const spread = 0.34 + r() * 0.24;
    const lift = -0.06; // phototropism: coral tips curve slightly upward toward sunlight
    drawStaghornColony(ctx, ex, ey, len * (0.68 + r() * 0.14), angle - spread + lift, rEnd * 0.94, depth - 1, baseRGB, tipRGB, r);
    drawStaghornColony(ctx, ex, ey, len * (0.66 + r() * 0.14), angle + spread + lift, rEnd * 0.94, depth - 1, baseRGB, tipRGB, r);
    if (depth >= 3 && r() > 0.30) {
      const f = 0.42 + r() * 0.25;
      drawStaghornColony(ctx, x + (ex - x) * f, y + (ey - y) * f, len * 0.58, angle + (r() - 0.5) * 0.95, radius * 0.68, depth - 2, baseRGB, tipRGB, r);
    }
  }

  // Lacy fine-filigree Gorgonian Sea Fan (natural marine reef depth accent)
  function drawGorgonianFan(ctx, x, y, len, angle, width, depth, col, tipCol, r) {
    if (depth <= 0 || len < 3) return;
    const ex = x + Math.cos(angle) * len;
    const ey = y + Math.sin(angle) * len;
    const mx = (x + ex) * 0.5 + (r() - 0.5) * len * 0.22;
    const my = (y + ey) * 0.5 + (r() - 0.5) * len * 0.18;
    ctx.strokeStyle = depth <= 2 ? tipCol : col;
    ctx.lineWidth = Math.max(0.7, width);
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();
    const branches = depth >= 4 ? 3 : 2;
    for (let i = 0; i < branches; i++) {
      const f = 0.45 + (i / branches) * 0.55;
      const bx = (1 - f) * (1 - f) * x + 2 * (1 - f) * f * mx + f * f * ex;
      const by = (1 - f) * (1 - f) * y + 2 * (1 - f) * f * my + f * f * ey;
      const da = (i % 2 === 0 ? -1 : 1) * (0.28 + r() * 0.36);
      drawGorgonianFan(ctx, bx, by, len * (0.64 + r() * 0.14), angle + da, width * 0.68, depth - 1, col, tipCol, r);
    }
  }

  // Sculpted Multi-Petal Whorled Montipora / Cabbage Plate Coral with radial septa ridges & cast crevices
  function drawPlateCoral(ctx, cx, cy, rx, ry, topCol, midCol, botCol, rimCol, seed) {
    ctx.save();
    // Deep contact shadow grounding plate tightly into reef crevice
    const sh = ctx.createRadialGradient(cx, cy + ry * 0.85, rx * 0.12, cx, cy + ry * 0.85, rx * 1.18);
    sh.addColorStop(0, "rgba(1, 9, 22, 0.78)");
    sh.addColorStop(0.65, "rgba(2, 12, 28, 0.35)");
    sh.addColorStop(1, "rgba(2, 12, 28, 0)");
    ctx.fillStyle = sh;
    ctx.beginPath(); ctx.ellipse(cx, cy + ry * 0.85, rx * 1.12, ry * 1.28, 0, 0, Math.PI * 2); ctx.fill();

    // 4 overlapping organically whorled rosette petals
    const petals = [
      { dx: 0.0, dy: 0.12, sx: 1.04, sy: 1.00 },
      { dx: -0.26, dy: -0.24, sx: 0.72, sy: 0.76 },
      { dx: 0.24, dy: -0.20, sx: 0.70, sy: 0.74 },
      { dx: 0.02, dy: -0.46, sx: 0.56, sy: 0.62 }
    ];
    for (let p = 0; p < petals.length; p++) {
      const pt = petals[p];
      const px0 = cx + pt.dx * rx, py0 = cy + pt.dy * ry;
      const prx = rx * pt.sx, pry = ry * pt.sy;

      ctx.save();
      ctx.beginPath();
      const segs = 48;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const n = fbm(Math.cos(a) * 3.2 + seed + p * 4.1, Math.sin(a) * 3.2 + seed + p * 2.3, 3);
        const frill = 0.82 + 0.30 * n + 0.05 * Math.sin(a * 9 + p * 2);
        const px = px0 + Math.cos(a) * prx * frill;
        const py = py0 + Math.sin(a) * pry * frill;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();

      const g = ctx.createRadialGradient(px0 - prx * 0.18, py0 - pry * 0.45, prx * 0.06, px0, py0, prx * 1.15);
      g.addColorStop(0.0, botCol); // recessed central cup in shadow!
      g.addColorStop(0.42, midCol);
      g.addColorStop(0.84, topCol);
      g.addColorStop(1.0, rimCol); // pale calcified growth edge
      ctx.fillStyle = g;
      ctx.fill();

      // Clip to petal and paint fine radial calcareous septa growth lines!
      ctx.clip();
      ctx.strokeStyle = "rgba(255, 248, 232, 0.20)";
      ctx.lineWidth = Math.max(0.7, ry * 0.055);
      for (let r = 0; r < 24; r++) {
        const a = (r / 24) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(px0 + Math.cos(a) * prx * 0.18, py0 + Math.sin(a) * pry * 0.18);
        ctx.lineTo(px0 + Math.cos(a) * prx * 1.12, py0 + Math.sin(a) * pry * 1.12);
        ctx.stroke();
      }
      ctx.restore();

      // Delicate sunlit fluorescent rim highlight along outer scallop
      ctx.strokeStyle = rimCol;
      ctx.globalAlpha = 0.52;
      ctx.lineWidth = Math.max(0.9, ry * 0.08);
      ctx.stroke();
      ctx.globalAlpha = 1.0;
    }
    ctx.restore();
  }

  // Evaluate 3D sculpted SereneScreen-style live-rock reef arch & twin coral bommies (100% smooth-unioned organic rock!)
  function evalReefField(nx, ny, seed) {
    // Asymmetric twin coral bommies + rugged natural limestone arch bridge
    const dLeftMain  = Math.hypot((nx - 0.14) * 1.18, (ny - 0.67) * 1.68);
    const dLeftPeak  = Math.hypot((nx - 0.24) * 1.50, (ny - 0.56) * 1.90);
    const dRightMain = Math.hypot((nx - 0.85) * 1.16, (ny - 0.63) * 1.60);
    const dRightPeak = Math.hypot((nx - 0.72) * 1.48, (ny - 0.53) * 1.88);
    const dArchTop   = Math.hypot((nx - 0.46) * 1.25, (ny - 0.59) * 2.85);
    const dLeftBase  = Math.hypot((nx - 0.31) * 1.55, (ny - 0.78) * 2.75);
    const dRightBase = Math.hypot((nx - 0.61) * 1.50, (ny - 0.77) * 2.65);

    // Seamless organic smooth-max union (ZERO flat geometric seams between boulders!)
    let baseMound = smax(0.40 - dLeftMain, 0.28 - dLeftPeak, 0.11);
    baseMound = smax(baseMound, 0.42 - dRightMain, 0.11);
    baseMound = smax(baseMound, 0.30 - dRightPeak, 0.11);
    baseMound = smax(baseMound, 0.23 - dArchTop, 0.14);
    baseMound = smax(baseMound, 0.23 - dLeftBase, 0.10);
    baseMound = smax(baseMound, 0.24 - dRightBase, 0.10);

    // Craggy asymmetric natural cave opening eroded underneath the central arch!
    const caveCrag = (fbm(nx * 13.0 + seed, ny * 13.0 + 2.4, 3) - 0.5) * 0.15
      + (ridgedFbm(nx * 20.0 + 4.1, ny * 20.0, 2) - 0.45) * 0.06;
    const dCave = Math.hypot((nx - 0.455) * 2.45 + (ny - 0.72) * 0.35, (ny - 0.745) * 3.35) + caveCrag;
    const caveCut = smoothstep(0.28, 0.13, dCave) * 0.42;

    // Mask reef cleanly above the foreground bright coral sand floor (`ny <= 0.855`)
    const sandMask = smoothstep(0.875, 0.775, ny);
    const core = (baseMound - caveCut) * sandMask - (1 - sandMask) * 0.12;

    // Keep FBM displacement strictly attached to rock mass (ZERO floating speckles!)
    const attach = smoothstep(-0.04, 0.12, core);
    if (attach <= 0.001) return { field: core, strata: 0, crag: 0, grain: 0, brain: 0 };

    const warp = fbm(nx * 4.5 + seed, ny * 4.5, 3) * 0.18;
    const strata = fbm(nx * 5.5 + warp + seed, ny * 11.5 - warp * 0.5, 4);
    const crag = ridgedFbm(nx * 9.5 + seed * 1.7, ny * 9.5 + warp, 4);
    const grain = fbm(nx * 42.0 + seed * 3.1, ny * 42.0, 2);

    // Prominent sunlit Meandroid Brain Coral heads embedded seamlessly into reef pockets
    const dBrain1 = Math.hypot((nx - 0.30) * 3.3, (ny - 0.735) * 4.7);
    const dBrain2 = Math.hypot((nx - 0.65) * 3.7, (ny - 0.725) * 5.1);
    const brain1 = Math.max(0, 0.19 - dBrain1);
    const brain2 = Math.max(0, 0.16 - dBrain2);
    const brainDome = Math.max(brain1, brain2);
    let brainMaze = 0;
    if (brainDome > 0.005) {
      const bw = fbm(nx * 22.0 + seed, ny * 22.0 + seed, 3) * 4.4;
      brainMaze = Math.sin((nx * 62.0 + ny * 38.0) + bw * 2.9) * 0.5 + 0.5;
      brainMaze = brainMaze * brainMaze * smoothstep(0.005, 0.032, brainDome);
    }

    const field = core
      + attach * ((strata - 0.48) * 0.125 + (crag - 0.42) * 0.095 + (grain - 0.5) * 0.022)
      + brainDome * 0.58 + brainMaze * 0.030;

    return { field, strata, crag, grain, brain: brainDome > 0.015 ? (0.35 + brainMaze * 0.65) : 0 };
  }

  function buildPhotorealReefLayers(w, h, isTropicalReef) {
    const rw = Math.min(760, Math.max(480, Math.round(w * 0.68)));
    const rh = Math.max(270, Math.round((rw * h) / Math.max(1, w)));
    const key = `${rw}x${rh}|${isTropicalReef ? 1 : 0}`;
    if (reefCache.key === key && reefCache.bgCanvas) return reefCache;

    const bg = createLayerCanvas(rw, rh);
    const bctx = bg.getContext("2d");
    const fg = createLayerCanvas(rw, rh);
    const fctx = fg.getContext("2d");

    const img = bctx.createImageData(rw, rh);
    const d = img.data;
    const seed = isTropicalReef ? 19.3 : 5.7;

    // Caustic illumination mask at 224x126 for real-time 60fps shimmering sunlight caustics!
    const cw = reefCache.causticW, ch = reefCache.causticH;
    const cmask = new Float32Array(cw * ch);

    // Overhead metal-halide aquarium light vector (slightly upper-left)
    const lx = -0.22, ly = -0.84, lz = 0.50;

    for (let y = 0; y < rh; y++) {
      const ny = y / rh;
      for (let x = 0; x < rw; x++) {
        const nx = x / rw;
        const idx = (y * rw + x) * 4;

        // 1. Vibrant SereneScreen Caribbean Reef Water Column (luminous cyan-blue top -> deep cobalt depth)
        const lampDist = Math.hypot((nx - 0.50) * 0.95, ny * 1.05);
        const lamp = Math.max(0, 1.0 - lampDist * 0.88);
        const lampSq = lamp * lamp;
        let R = (isTropicalReef ? 8 : 6)  + (1 - ny) * (isTropicalReef ? 26 : 20) + lampSq * 46;
        let G = (isTropicalReef ? 54 : 44) + (1 - ny) * (isTropicalReef ? 116 : 104) + lampSq * 98;
        let B = (isTropicalReef ? 102 : 90) + (1 - ny) * (isTropicalReef ? 118 : 112) + lampSq * 74;

        // Subtle atmospheric distant reef silhouettes veiled in deep turquoise-blue water haze
        const farRidge = 0.50 + Math.sin(nx * 5.2 + 0.8) * 0.08 + (fbm(nx * 4.2 + seed, 1.8, 3) - 0.5) * 0.16;
        if (ny > farRidge && ny < 0.84) {
          const farTex = 0.78 + 0.22 * fbm(nx * 14.0, ny * 14.0, 2);
          const blend = smoothstep(farRidge, farRidge + 0.018, ny) * 0.42;
          R = R * (1 - blend) + (4 * farTex) * blend;
          G = G * (1 - blend) + (34 * farTex) * blend;
          B = B * (1 - blend) + (70 * farTex) * blend;
        }

        // Deep dark-indigo cave interior glow inside asymmetric eroded reef archway
        const dCaveBg = Math.hypot((nx - 0.455) * 2.45 + (ny - 0.72) * 0.35, (ny - 0.74) * 3.35);
        if (dCaveBg < 0.32) {
          const dark = smoothstep(0.32, 0.11, dCaveBg) * 0.76;
          R *= (1 - dark); G *= (1 - dark * 0.84); B *= (1 - dark * 0.66);
        }

        let causticStrength = 0.0;

        // 2. Per-pixel 3D Normal-Mapped & Self-Shadowed Live-Rock Coral Reef Arch!
        const rf = evalReefField(nx, ny, seed);
        if (rf.field > 0.0) {
          const eps = 0.0028;
          const rxH = evalReefField(nx + eps, ny, seed).field;
          const ryH = evalReefField(nx, ny + eps, seed).field;
          let gx = (rf.field - rxH) / eps;
          let gy = (rf.field - ryH) / eps;
          let gz = 4.2; // crisp stony micro-relief without clay-blobby distortion!
          const invLen = 1.0 / Math.hypot(gx, gy, gz);
          gx *= invLen; gy *= invLen; gz *= invLen;

          const ndl = Math.max(0, gx * lx + gy * ly + gz * lz);

          // 3-step directional self-shadow march toward the overhead aquarium lamp!
          let shadow = 1.0;
          for (let st = 1; st <= 3; st++) {
            const sDist = st * 0.014;
            const sH = evalReefField(nx + lx * sDist * 0.7, ny + ly * sDist, seed).field;
            if (sH > rf.field + st * 0.012) shadow -= 0.22;
          }
          shadow = clamp(shadow, 0.34, 1.0);

          // High-frequency porous calcium-carbonate pitting & micro-crevice AO
          const microGrit = (hash2(x, y) - 0.5) * 16.0;
          const pore = smoothstep(0.18, 0.72, rf.strata * 0.55 + rf.crag * 0.45);
          const cavity = clamp(0.36 + pore * 0.64, 0.30, 1.0);
          const diff = (0.20 + 0.84 * ndl * shadow) * cavity;

          // Base porous limestone reef rock color
          let rBase = 148 + rf.grain * 38 + microGrit;
          let gBase = 136 + rf.grain * 32 + microGrit * 0.9;
          let bBase = 114 + rf.grain * 24 + microGrit * 0.7;

          if (rf.brain > 0.05) {
            // Vivid sunlit golden-olive Meandroid Brain Coral labyrinth ridges!
            const ridge = clamp((rf.brain - 0.35) / 0.65, 0, 1);
            rBase = 62 + ridge * 192;
            gBase = 104 + ridge * 144;
            bBase = 48 + ridge * 58;
          } else {
            // Warm sand dusting settled on flat sunlit top ledges!
            const sandDust = smoothstep(0.38, 0.78, -gy) * shadow * 0.62;
            if (sandDust > 0.01) {
              rBase = rBase * (1 - sandDust) + 216 * sandDust;
              gBase = gBase * (1 - sandDust) + 202 * sandDust;
              bBase = bBase * (1 - sandDust) + 164 * sandDust;
            }
            // Encrusted plum-rose Coralline Algae patches
            const coralline = smoothstep(0.55, 0.76, fbm(nx * 8.5 + 3.1, ny * 8.5 + 1.4, 3)) * 0.78;
            if (coralline > 0.01) {
              rBase = rBase * (1 - coralline) + 184 * coralline;
              gBase = gBase * (1 - coralline) + 74 * coralline;
              bBase = bBase * (1 - coralline) + 132 * coralline;
            }
            // Warm rust/ochre encrusting reef sponge pockets
            const ochre = smoothstep(0.62, 0.80, fbm(nx * 11.0 + 7.2, ny * 11.0 + 9.1, 3)) * 0.65;
            if (ochre > 0.01) {
              rBase = rBase * (1 - ochre) + 188 * ochre;
              gBase = gBase * (1 - ochre) + 112 * ochre;
              bBase = bBase * (1 - ochre) + 52 * ochre;
            }
          }

          // Combine directional sunlight + deep oceanic blue shadow fill + gentle Beer-Lambert haze
          let rCol = rBase * diff + 8 * (1 - diff);
          let gCol = gBase * diff + 40 * (1 - diff);
          let bCol = bBase * diff + 68 * (1 - diff);

          const edge = smoothstep(0.0, 0.012, rf.field);
          R = R * (1 - edge) + rCol * edge;
          G = G * (1 - edge) + gCol * edge;
          B = B * (1 - edge) + bCol * edge;

          causticStrength = Math.max(0, -gy) * ndl * shadow * edge * 0.92;
        }

        // 3. BRIGHT SUN-DRENCHED CORAL SAND FLOOR (composited cleanly in FRONT of reef base!)
        const sandY = 0.785 + Math.sin(nx * 5.8 + 0.9) * 0.016 + (fbm(nx * 4.5 + seed, 8.2, 3) - 0.5) * 0.032;
        if (ny >= sandY) {
          const depthSand = (ny - sandY) / Math.max(0.01, 1.0 - sandY);
          const edgeSand = smoothstep(sandY, sandY + 0.010, ny);
          // Perspective foreshortened current sand ripples
          const perspY = Math.pow(depthSand, 0.68);
          const warp = fbm(nx * 6.0 + seed, perspY * 7.5, 3) * 3.2;
          const rip = Math.sin(perspY * 34.0 + nx * 7.5 + warp);
          const ripSlope = Math.cos(perspY * 34.0 + nx * 7.5 + warp);
          const grain = (hash2(x, y) - 0.5) * 16.0;
          const glint = hash2(x * 3 + 5, y * 7 + 13) > 0.990 ? 38.0 : 0.0;

          // Bright warm sunlit ivory coral sand! (lit crests #f0e4c6 -> cool aqua-tinted troughs)
          const centerPool = 0.88 + 0.20 * Math.max(0, 1.0 - Math.abs(nx - 0.50) * 1.55);
          const sLight = clamp((0.86 + ripSlope * 0.13 + rip * 0.05 - depthSand * 0.14) * centerPool, 0.54, 1.14);
          let sR = 226 * sLight + grain + glint;
          let sG = 214 * sLight + grain * 0.92 + glint;
          let sB = 180 * sLight + grain * 0.78 + glint * 0.85;

          // Cool turquoise shadow fill in sand ripple troughs
          const trough = Math.max(0, -ripSlope) * 0.24;
          sR = sR * (1 - trough) + 74 * trough;
          sG = sG * (1 - trough) + 148 * trough;
          sB = sB * (1 - trough) + 172 * trough;

          // Soft ambient shadow cast onto the sand directly beneath the left/right reef ledges
          const dShL = Math.hypot((nx - 0.19) * 1.6, (ny - 0.815) * 5.8);
          const dShR = Math.hypot((nx - 0.81) * 1.6, (ny - 0.810) * 5.8);
          const dShC = Math.hypot((nx - 0.49) * 2.2, (ny - 0.805) * 6.5);
          const castSh = Math.max(
            smoothstep(0.42, 0.12, dShL) * 0.52,
            smoothstep(0.42, 0.12, dShR) * 0.52,
            smoothstep(0.28, 0.08, dShC) * 0.36
          );
          sR *= (1 - castSh);
          sG *= (1 - castSh * 0.82);
          sB *= (1 - castSh * 0.62);

          // Gentle rear water haze right at the sand horizon
          const haze = (1 - depthSand) * 0.26;
          sR = sR * (1 - haze) + 16 * haze;
          sG = sG * (1 - haze) + 92 * haze;
          sB = sB * (1 - haze) + 132 * haze;

          R = R * (1 - edgeSand) + sR * edgeSand;
          G = G * (1 - edgeSand) + sG * edgeSand;
          B = B * (1 - edgeSand) + sB * edgeSand;

          // Bright open sand catches vivid dancing ocean caustics!
          causticStrength = Math.max(causticStrength, (1.0 - castSh * 0.72) * edgeSand * 1.0);
        }

        d[idx]     = clamp(Math.round(R), 0, 255);
        d[idx + 1] = clamp(Math.round(G), 0, 255);
        d[idx + 2] = clamp(Math.round(B), 0, 255);
        d[idx + 3] = 255;

        const cx = Math.min(cw - 1, Math.floor((x / rw) * cw));
        const cy = Math.min(ch - 1, Math.floor((y / rh) * ch));
        if (causticStrength > cmask[cy * cw + cx]) cmask[cy * cw + cx] = causticStrength;
      }
    }
    bctx.putImageData(img, 0, 0);

    // Overlay photorealistic smooth-tapered corals & lacy gorgonians seated INTO the live-rock ledges!
    const u = Math.min(rw, rh);
    const cr = rng(isTropicalReef ? 0xC08A1999 : 0xC08A2026);

    // Delicate Gorgonian Sea Fans tucked behind upper reef ridges (lacy organic reef depth)
    drawGorgonianFan(bctx, rw * 0.10, rh * 0.56, u * 0.085, -Math.PI * 0.62, u * 0.008, 5, "rgba(176, 62, 54, 0.82)", "rgba(248, 152, 108, 0.72)", cr);
    drawGorgonianFan(bctx, rw * 0.90, rh * 0.52, u * 0.092, -Math.PI * 0.38, u * 0.008, 5, "rgba(148, 48, 128, 0.82)", "rgba(232, 134, 212, 0.72)", cr);

    // Smooth tapered branching Acropora / Staghorn coral colonies anchored right into rock saddles
    drawStaghornColony(bctx, rw * 0.22, rh * 0.50, u * 0.074, -Math.PI * 0.56, u * 0.011, 4, [186, 54, 114], [255, 198, 228], cr);
    drawStaghornColony(bctx, rw * 0.78, rh * 0.48, u * 0.078, -Math.PI * 0.45, u * 0.011, 4, [206, 86, 62], [255, 206, 174], cr);
    drawStaghornColony(bctx, rw * 0.63, rh * 0.60, u * 0.056, -Math.PI * 0.60, u * 0.009, 3, [126, 72, 196], [224, 188, 255], cr);
    if (isTropicalReef) {
      drawStaghornColony(bctx, rw * 0.44, rh * 0.54, u * 0.062, -Math.PI * 0.50, u * 0.009, 4, [38, 154, 146], [174, 250, 236], cr);
    }

    // Whorled multi-petal Montipora plate corals with radial septa ridges
    drawPlateCoral(bctx, rw * 0.25, rh * 0.64, u * 0.088, u * 0.030, "#d88d58", "#964d2c", "#3a1d14", "#f8dcc0", 2.1);
    drawPlateCoral(bctx, rw * 0.75, rh * 0.64, u * 0.094, u * 0.032, "#46b89e", "#226e5e", "#10322c", "#c8f8ea", 6.4);

    // Natural scattered ivory coral rubble, clam shell halves & pebbles resting on bright coral sand
    for (let i = 0; i < 64; i++) {
      const px = cr() * rw;
      const py = rh * 0.81 + cr() * (rh * 0.17);
      const prx = u * (0.0035 + cr() * 0.0095);
      const pry = prx * (0.38 + cr() * 0.28);
      bctx.fillStyle = "rgba(18, 42, 58, 0.28)";
      bctx.beginPath(); bctx.ellipse(px + 1.2, py + pry * 0.55, prx * 1.12, pry * 0.85, 0, 0, Math.PI * 2); bctx.fill();
      const pg = bctx.createRadialGradient(px - prx * 0.3, py - pry * 0.35, 0, px, py, prx * 1.2);
      const t2 = cr();
      if (t2 < 0.45) { pg.addColorStop(0, "#f8f0da"); pg.addColorStop(1, "#9c8f74"); }
      else if (t2 < 0.75) { pg.addColorStop(0, "#cfdbe0"); pg.addColorStop(1, "#5c707a"); }
      else { pg.addColorStop(0, "#e6b89c"); pg.addColorStop(1, "#7c523c"); }
      bctx.fillStyle = pg;
      bctx.beginPath(); bctx.ellipse(px, py, prx, pry, (cr() - 0.5) * 0.35, 0, Math.PI * 2); bctx.fill();
    }

    // Subtle foreground Montipora coral shelf overhang (`fgCanvas`) so distant fish swim cleanly behind mid-reef ledges
    // while keeping the luminous sunlit coral sand completely open across the front glass!
    drawPlateCoral(fctx, rw * 0.25, rh * 0.64, u * 0.088, u * 0.030, "#d88d58", "#964d2c", "#3a1d14", "#f8dcc0", 2.1);
    drawPlateCoral(fctx, rw * 0.75, rh * 0.64, u * 0.094, u * 0.032, "#46b89e", "#226e5e", "#10322c", "#c8f8ea", 6.4);

    const cCan = createLayerCanvas(cw, ch);
    const cCtx = cCan.getContext("2d");
    const cImg = cCtx.createImageData(cw, ch);

    const sCan = createLayerCanvas(220, 26);
    const sCtx = sCan.getContext("2d");
    const sImg = sCtx.createImageData(220, 26);

    reefCache.key = key;
    reefCache.bgCanvas = bg;
    reefCache.fgCanvas = fg;
    reefCache.causticMask = cmask;
    reefCache.causticCanvas = cCan;
    reefCache.causticCtx = cCtx;
    reefCache.causticImg = cImg;
    reefCache.surfCanvas = sCan;
    reefCache.surfCtx = sCtx;
    reefCache.surfImg = sImg;
    return reefCache;
  }

  // Render live perspective-foreshortened shimmering ocean caustic web onto rock ledges & coral sand!
  function updateLiveCaustics(cache, t) {
    const cw = cache.causticW, ch = cache.causticH;
    const mask = cache.causticMask;
    const data = cache.causticImg.data;
    const t1 = t * 1.42, t2 = t * 1.08;
    for (let y = 0; y < ch; y++) {
      const row = y * cw;
      const ny = y / ch;
      // Perspective foreshortening: tighter rippling cells in the distance, wider cells near front glass!
      const py = Math.pow(Math.max(0.05, ny), 0.72) * 28.0;
      const xScale = 0.21 - ny * 0.06;
      for (let x = 0; x < cw; x++) {
        const m = mask[row + x];
        const idx = (row + x) * 4;
        if (m < 0.04) {
          data[idx] = 0; data[idx + 1] = 0; data[idx + 2] = 0; data[idx + 3] = 0;
          continue;
        }
        const px = x * xScale;
        const w1 = Math.sin(px + t1 + Math.sin(py * 1.15 - t2));
        const w2 = Math.cos(py * 1.28 - t1 * 0.78 + Math.cos(px * 0.95 + t2 * 1.12));
        const w3 = Math.sin((px - py) * 0.68 + t2 * 0.9);
        const ridge = 1.0 - Math.min(1.0, Math.abs(w1 + w2 + w3 * 0.45) * 0.62);
        const fil = ridge * ridge * ridge * ridge;
        const intensity = fil * m;
        data[idx]     = Math.min(255, Math.round(155 * intensity));
        data[idx + 1] = Math.min(255, Math.round(244 * intensity));
        data[idx + 2] = Math.min(255, Math.round(255 * intensity));
        data[idx + 3] = Math.min(255, Math.round(196 * intensity));
      }
    }
    cache.causticCtx.putImageData(cache.causticImg, 0, 0);
  }

  // Render shimmering refracted underwater liquid ceiling (seen looking up from inside the tank)
  function updateWaterSurface(cache, t) {
    const sw = 220, sh = 26;
    const data = cache.surfImg.data;
    for (let y = 0; y < sh; y++) {
      const ny = y / sh; // 0 = top edge, 1 = bottom fade into water
      const fade = (1 - ny) * (1 - ny);
      for (let x = 0; x < sw; x++) {
        const nx = x / sw;
        const w1 = Math.sin(nx * 26.0 + t * 2.4 + ny * 4.5);
        const w2 = Math.sin(nx * 44.0 - t * 3.1 + Math.cos(nx * 12.0 + t) * 1.8);
        const crest = Math.max(0, (w1 * 0.55 + w2 * 0.45));
        const spec = crest * crest * crest;
        const edgeBand = Math.exp(-Math.pow((ny - 0.35 - w1 * 0.08) * 6.5, 2));
        const alpha = clamp((fade * 0.42 + spec * fade * 0.55 + edgeBand * 0.38), 0, 0.92);
        const idx = (y * sw + x) * 4;
        data[idx]     = Math.round(145 + spec * 110);
        data[idx + 1] = Math.round(226 + spec * 29);
        data[idx + 2] = 255;
        data[idx + 3] = Math.round(alpha * 255);
      }
    }
    cache.surfCtx.putImageData(cache.surfImg, 0, 0);
  }

  // Delicate tapered translucent swaying marine kelp / sea-grass blades (pointed tips, no blunt noodles!)
  function drawTaperedKelpBlade(ctx, bx, by, bh, baseW, sway1, sway2, alpha) {
    const grad = ctx.createLinearGradient(bx, by, bx + sway2, by - bh);
    grad.addColorStop(0.0, `rgba(14, 72, 38, ${(alpha * 0.95).toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(38, 146, 68, ${(alpha * 0.85).toFixed(3)})`);
    grad.addColorStop(1.0, `rgba(132, 224, 118, ${(alpha * 0.72).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx - baseW * 0.5, by);
    ctx.bezierCurveTo(
      bx - baseW * 0.42 + sway1, by - bh * 0.36,
      bx - baseW * 0.18 - sway1 * 0.3, by - bh * 0.74,
      bx + sway2, by - bh
    );
    ctx.bezierCurveTo(
      bx + baseW * 0.18 - sway1 * 0.3, by - bh * 0.74,
      bx + baseW * 0.42 + sway1, by - bh * 0.36,
      bx + baseW * 0.5, by
    );
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit leaf midrib vein
    ctx.strokeStyle = `rgba(182, 248, 162, ${(alpha * 0.28).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.6, baseW * 0.14);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.bezierCurveTo(bx + sway1, by - bh * 0.36, bx - sway1 * 0.3, by - bh * 0.74, bx + sway2, by - bh);
    ctx.stroke();
  }

  // Deterministic 18-fish marine reef cast (10 distinct real aquarium species + schooling chromis)
  const AQUARIUM_FISH = [
    { species: "emperor",    z: 0.96, size: 0.108, yBase: 0.34, yAmp: 0.08, speed: 0.044, phase: 0.12, dir: 1 },
    { species: "moorish",    z: 0.91, size: 0.102, yBase: 0.47, yAmp: 0.09, speed: 0.050, phase: 0.64, dir: -1 },
    { species: "bluetang",   z: 0.86, size: 0.094, yBase: 0.27, yAmp: 0.07, speed: 0.062, phase: 0.38, dir: 1 },
    { species: "yellowtang", z: 0.80, size: 0.086, yBase: 0.58, yAmp: 0.08, speed: 0.056, phase: 0.85, dir: -1 },
    { species: "clownfish",  z: 0.75, size: 0.066, yBase: 0.67, yAmp: 0.05, speed: 0.046, phase: 0.22, dir: 1 },
    { species: "copperband", z: 0.71, size: 0.088, yBase: 0.41, yAmp: 0.07, speed: 0.048, phase: 0.51, dir: 1 },
    { species: "flame",      z: 0.65, size: 0.072, yBase: 0.62, yAmp: 0.06, speed: 0.054, phase: 0.92, dir: -1 },
    { species: "powderblue", z: 0.60, size: 0.084, yBase: 0.31, yAmp: 0.06, speed: 0.058, phase: 0.08, dir: -1 },
    { species: "gramma",     z: 0.54, size: 0.062, yBase: 0.71, yAmp: 0.04, speed: 0.052, phase: 0.73, dir: 1 },
    { species: "clownfish",  z: 0.48, size: 0.058, yBase: 0.56, yAmp: 0.05, speed: 0.042, phase: 0.45, dir: -1 },
    { species: "yellowtang", z: 0.44, size: 0.072, yBase: 0.38, yAmp: 0.06, speed: 0.046, phase: 0.19, dir: 1 },
    { species: "bluetang",   z: 0.40, size: 0.070, yBase: 0.51, yAmp: 0.05, speed: 0.052, phase: 0.81, dir: -1 },
    // Schooling Blue-Green Chromis (upper mid-water formation)
    { species: "chromis",    z: 0.35, size: 0.044, yBase: 0.19, yAmp: 0.035, speed: 0.070, phase: 0.30, dir: 1 },
    { species: "chromis",    z: 0.33, size: 0.042, yBase: 0.22, yAmp: 0.035, speed: 0.070, phase: 0.33, dir: 1 },
    { species: "chromis",    z: 0.31, size: 0.040, yBase: 0.17, yAmp: 0.035, speed: 0.070, phase: 0.36, dir: 1 },
    { species: "chromis",    z: 0.29, size: 0.039, yBase: 0.24, yAmp: 0.035, speed: 0.070, phase: 0.39, dir: 1 },
    { species: "chromis",    z: 0.27, size: 0.037, yBase: 0.20, yAmp: 0.035, speed: 0.070, phase: 0.42, dir: 1 }
  ];

  function drawDetailedFish(ctx, species, L, tailWag, finWag, depthFade, causticPulse) {
    const H = species === "moorish" || species === "emperor" || species === "copperband" ? L * 0.72
      : species === "yellowtang" || species === "powderblue" ? L * 0.62
      : species === "clownfish" || species === "gramma" || species === "chromis" ? L * 0.48
      : L * 0.56;

    const tw = tailWag * L * 0.13;
    const fw = finWag * L * 0.05;

    ctx.save();
    let tailCol1 = "rgba(255, 224, 96, 0.84)", tailCol2 = "rgba(255, 160, 32, 0.35)";
    if (species === "bluetang" || species === "powderblue") { tailCol1 = "rgba(255, 228, 42, 0.94)"; tailCol2 = "rgba(255, 204, 18, 0.74)"; }
    else if (species === "clownfish") { tailCol1 = "rgba(255, 120, 20, 0.94)"; tailCol2 = "rgba(22, 16, 12, 0.88)"; }
    else if (species === "emperor") { tailCol1 = "rgba(250, 184, 34, 0.94)"; tailCol2 = "rgba(220, 128, 18, 0.68)"; }
    else if (species === "moorish") { tailCol1 = "rgba(24, 24, 30, 0.94)"; tailCol2 = "rgba(18, 18, 24, 0.74)"; }
    else if (species === "flame") { tailCol1 = "rgba(248, 72, 24, 0.94)"; tailCol2 = "rgba(46, 108, 245, 0.78)"; }
    else if (species === "copperband") { tailCol1 = "rgba(235, 244, 250, 0.58)"; tailCol2 = "rgba(190, 215, 232, 0.24)"; }
    else if (species === "gramma") { tailCol1 = "rgba(255, 214, 38, 0.94)"; tailCol2 = "rgba(255, 184, 18, 0.58)"; }
    else if (species === "chromis") { tailCol1 = "rgba(92, 238, 224, 0.68)"; tailCol2 = "rgba(48, 188, 210, 0.24)"; }

    const tg = ctx.createLinearGradient(-L * 0.42, 0, -L * 0.86, tw);
    tg.addColorStop(0, tailCol1);
    tg.addColorStop(1, tailCol2);
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(-L * 0.40, -H * 0.14);
    if (species === "clownfish" || species === "flame" || species === "emperor") {
      ctx.bezierCurveTo(-L * 0.68, -H * 0.44 + tw, -L * 0.86, -H * 0.30 + tw, -L * 0.82, tw);
      ctx.bezierCurveTo(-L * 0.86, H * 0.30 + tw, -L * 0.68, H * 0.44 + tw, -L * 0.40, H * 0.14);
    } else {
      ctx.quadraticCurveTo(-L * 0.64, -H * 0.32 + tw * 0.6, -L * 0.86, -H * 0.44 + tw);
      ctx.quadraticCurveTo(-L * 0.68, tw * 0.7, -L * 0.86, H * 0.44 + tw);
      ctx.quadraticCurveTo(-L * 0.64, H * 0.32 + tw * 0.6, -L * 0.40, H * 0.14);
    }
    ctx.closePath();
    ctx.fill();

    // Translucent radial caudal fin rays
    ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
    ctx.lineWidth = Math.max(0.6, L * 0.012);
    for (let r = -2; r <= 2; r++) {
      ctx.beginPath();
      ctx.moveTo(-L * 0.42, r * H * 0.04);
      ctx.lineTo(-L * 0.78, r * H * 0.16 + tw * 0.85);
      ctx.stroke();
    }

    // Dorsal & Anal fins (translucent delicate rayed membranes + silky Moorish Idol dorsal filament)
    if (species === "moorish") {
      // Wispy razor-tapered flowing silk dorsal streamer!
      ctx.fillStyle = "rgba(246, 250, 255, 0.92)";
      ctx.beginPath();
      ctx.moveTo(L * 0.08, -H * 0.44);
      ctx.bezierCurveTo(-L * 0.02, -H * 1.10, -L * 0.56, -H * 1.18 + tw * 0.55, -L * 1.38, -H * 0.72 + tw * 1.65);
      ctx.bezierCurveTo(-L * 0.66, -H * 1.02 + tw * 0.45, -L * 0.14, -H * 0.88, -L * 0.18, -H * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(18, 22, 32, 0.88)";
      ctx.beginPath();
      ctx.moveTo(-L * 0.02, H * 0.38);
      ctx.quadraticCurveTo(-L * 0.24, H * 0.76 - fw, -L * 0.44, H * 0.26 + tw * 0.2);
      ctx.lineTo(-L * 0.32, H * 0.14);
      ctx.closePath();
      ctx.fill();
    } else {
      const dfCol = species === "yellowtang" ? ["rgba(255, 228, 42, 0.82)", "rgba(255, 244, 136, 0.32)"]
        : species === "bluetang" ? ["rgba(24, 96, 226, 0.86)", "rgba(86, 178, 255, 0.38)"]
        : species === "powderblue" ? ["rgba(255, 224, 48, 0.90)", "rgba(255, 246, 152, 0.42)"]
        : species === "emperor" ? ["rgba(38, 128, 242, 0.84)", "rgba(128, 224, 255, 0.40)"]
        : species === "flame" ? ["rgba(42, 102, 244, 0.86)", "rgba(96, 168, 255, 0.38)"]
        : species === "clownfish" ? ["rgba(244, 114, 20, 0.90)", "rgba(18, 14, 14, 0.82)"]
        : species === "gramma" ? ["rgba(176, 40, 220, 0.82)", "rgba(232, 148, 255, 0.34)"]
        : ["rgba(154, 232, 242, 0.56)", "rgba(210, 248, 255, 0.18)"];
      const dg = ctx.createLinearGradient(0, -H * 0.34, 0, -H * 0.78);
      dg.addColorStop(0, dfCol[0]); dg.addColorStop(1, dfCol[1]);
      ctx.fillStyle = dg;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(L * 0.20, -H * 0.36);
      ctx.quadraticCurveTo(-L * 0.10, -H * 0.78 + fw, -L * 0.42, -H * 0.30 + tw * 0.25);
      ctx.lineTo(-L * 0.34, -H * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.clip();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
      ctx.lineWidth = Math.max(0.5, L * 0.009);
      for (let r = 0; r < 6; r++) {
        const fx = L * (0.14 - r * 0.10);
        ctx.beginPath(); ctx.moveTo(fx, -H * 0.26); ctx.lineTo(fx - L * 0.08, -H * 0.74 + fw * 0.7); ctx.stroke();
      }
      ctx.restore();

      const ag = ctx.createLinearGradient(0, H * 0.34, 0, H * 0.74);
      ag.addColorStop(0, dfCol[0]); ag.addColorStop(1, dfCol[1]);
      ctx.fillStyle = ag;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(L * 0.04, H * 0.34);
      ctx.quadraticCurveTo(-L * 0.16, H * 0.72 - fw, -L * 0.42, H * 0.28 + tw * 0.25);
      ctx.lineTo(-L * 0.34, H * 0.16);
      ctx.closePath();
      ctx.fill();
      ctx.clip();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = Math.max(0.5, L * 0.009);
      for (let r = 0; r < 5; r++) {
        const fx = L * (0.04 - r * 0.10);
        ctx.beginPath(); ctx.moveTo(fx, H * 0.24); ctx.lineTo(fx - L * 0.08, H * 0.68 - fw * 0.7); ctx.stroke();
      }
      ctx.restore();
    }

    // Anatomical body silhouette
    ctx.beginPath();
    if (species === "copperband" || species === "moorish") {
      ctx.moveTo(L * 0.58, 0);
      ctx.bezierCurveTo(L * 0.34, -H * 0.14, L * 0.14, -H * 0.56, -L * 0.12, -H * 0.50);
      ctx.bezierCurveTo(-L * 0.34, -H * 0.44, -L * 0.42, -H * 0.20, -L * 0.44, 0);
      ctx.bezierCurveTo(-L * 0.42, H * 0.20, -L * 0.34, H * 0.44, -L * 0.12, H * 0.50);
      ctx.bezierCurveTo(L * 0.14, H * 0.56, L * 0.34, H * 0.14, L * 0.58, 0);
    } else {
      ctx.moveTo(L * 0.50, 0);
      ctx.bezierCurveTo(L * 0.34, -H * 0.48, -L * 0.18, -H * 0.54, -L * 0.44, -H * 0.14);
      ctx.quadraticCurveTo(-L * 0.48, 0, -L * 0.44, H * 0.14);
      ctx.bezierCurveTo(-L * 0.18, H * 0.54, L * 0.34, H * 0.48, L * 0.50, 0);
    }
    ctx.closePath();

    ctx.save();
    ctx.clip();

    if (species === "clownfish") {
      const bg = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
      bg.addColorStop(0, "#ffa432"); bg.addColorStop(0.52, "#f25b14"); bg.addColorStop(1, "#9c2804");
      ctx.fillStyle = bg; ctx.fillRect(-L, -H, L * 2, H * 2);
      const drawBar = (bx, bw, bulge) => {
        ctx.fillStyle = "#161210";
        ctx.beginPath(); ctx.ellipse(bx, 0, bw * 1.24, H * 0.65, bulge, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#f4f8fc";
        ctx.beginPath(); ctx.ellipse(bx, 0, bw * 0.90, H * 0.64, bulge, 0, Math.PI * 2); ctx.fill();
      };
      drawBar(L * 0.24, L * 0.075, 0.16);
      drawBar(-L * 0.03, L * 0.095, -0.08);
      drawBar(-L * 0.34, L * 0.062, 0.04);
    } else if (species === "bluetang") {
      const bg = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
      bg.addColorStop(0, "#3898ff"); bg.addColorStop(0.5, "#1156d6"); bg.addColorStop(1, "#072872");
      ctx.fillStyle = bg; ctx.fillRect(-L, -H, L * 2, H * 2);
      ctx.fillStyle = "#0b111c";
      ctx.beginPath();
      ctx.moveTo(L * 0.30, -H * 0.28);
      ctx.bezierCurveTo(L * 0.08, -H * 0.44, -L * 0.22, -H * 0.42, -L * 0.44, -H * 0.12);
      ctx.lineTo(-L * 0.44, H * 0.08);
      ctx.bezierCurveTo(-L * 0.20, H * 0.06, -L * 0.04, -H * 0.14, L * 0.26, -H * 0.10);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#1b6ef3";
      ctx.beginPath(); ctx.ellipse(-L * 0.06, -H * 0.16, L * 0.13, H * 0.12, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffe026";
      ctx.beginPath(); ctx.moveTo(-L * 0.22, 0); ctx.lineTo(-L * 0.46, -H * 0.16); ctx.lineTo(-L * 0.46, H * 0.16); ctx.closePath(); ctx.fill();
    } else if (species === "yellowtang") {
      const bg = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
      bg.addColorStop(0, "#fff468"); bg.addColorStop(0.52, "#ffd014"); bg.addColorStop(1, "#c48804");
      ctx.fillStyle = bg; ctx.fillRect(-L, -H, L * 2, H * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(-L * 0.42, -H * 0.025, L * 0.09, H * 0.05);
    } else if (species === "moorish") {
      ctx.fillStyle = "#f4f6fa"; ctx.fillRect(-L, -H, L * 2, H * 2);
      const gg = ctx.createLinearGradient(-L * 0.08, 0, -L * 0.44, 0);
      gg.addColorStop(0, "#f5f6f8"); gg.addColorStop(0.5, "#ffd842"); gg.addColorStop(1, "#e8a818");
      ctx.fillStyle = gg; ctx.fillRect(-L * 0.45, -H, L * 0.42, H * 2);
      ctx.fillStyle = "#14161e";
      ctx.fillRect(L * 0.08, -H, L * 0.24, H * 2);
      ctx.fillRect(-L * 0.30, -H, L * 0.17, H * 2);
      ctx.fillStyle = "#ff8a18";
      ctx.beginPath(); ctx.ellipse(L * 0.42, -H * 0.02, L * 0.10, H * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    } else if (species === "emperor") {
      const bg = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
      bg.addColorStop(0, "#2466e0"); bg.addColorStop(0.5, "#103da6"); bg.addColorStop(1, "#09215e");
      ctx.fillStyle = bg; ctx.fillRect(-L, -H, L * 2, H * 2);
      ctx.strokeStyle = "#ffd83b";
      ctx.lineWidth = Math.max(1.2, H * 0.048);
      for (let s = -4; s <= 4; s++) {
        ctx.beginPath();
        ctx.moveTo(L * 0.14, s * H * 0.11);
        ctx.quadraticCurveTo(-L * 0.12, s * H * 0.095 - H * 0.06, -L * 0.46, s * H * 0.08 - H * 0.09);
        ctx.stroke();
      }
      ctx.fillStyle = "#0a1228"; ctx.fillRect(L * 0.18, -H * 0.5, L * 0.16, H * 1.0);
      ctx.strokeStyle = "#48e0ff"; ctx.lineWidth = Math.max(1, L * 0.02);
      ctx.beginPath(); ctx.moveTo(L * 0.18, -H * 0.5); ctx.lineTo(L * 0.18, H * 0.5); ctx.stroke();
    } else if (species === "copperband") {
      const bg = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
      bg.addColorStop(0, "#ffffff"); bg.addColorStop(0.6, "#dce8f2"); bg.addColorStop(1, "#9bb2c4");
      ctx.fillStyle = bg; ctx.fillRect(-L, -H, L * 2, H * 2);
      for (const bx of [0.24, 0.05, -0.14, -0.34]) {
        ctx.fillStyle = "#3a2210"; ctx.fillRect(L * (bx - 0.055), -H, L * 0.11, H * 2);
        ctx.fillStyle = "#e68828"; ctx.fillRect(L * (bx - 0.042), -H, L * 0.084, H * 2);
      }
      ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(-L * 0.18, -H * 0.18, L * 0.072, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#101218"; ctx.beginPath(); ctx.arc(-L * 0.18, -H * 0.18, L * 0.052, 0, Math.PI * 2); ctx.fill();
    } else if (species === "flame") {
      const bg = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
      bg.addColorStop(0, "#ff781c"); bg.addColorStop(0.45, "#f03614"); bg.addColorStop(1, "#a6120c");
      ctx.fillStyle = bg; ctx.fillRect(-L, -H, L * 2, H * 2);
      ctx.fillStyle = "rgba(18, 12, 16, 0.78)";
      for (let b = 0; b < 5; b++) {
        ctx.beginPath(); ctx.ellipse(L * (0.16 - b * 0.11), -H * 0.04, L * 0.028, H * 0.42, 0.1, 0, Math.PI * 2); ctx.fill();
      }
    } else if (species === "powderblue") {
      const bg = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
      bg.addColorStop(0, "#8ee2ff"); bg.addColorStop(0.5, "#3eb8f0"); bg.addColorStop(1, "#1e74ad");
      ctx.fillStyle = bg; ctx.fillRect(-L, -H, L * 2, H * 2);
      ctx.fillStyle = "#10141c";
      ctx.beginPath(); ctx.ellipse(L * 0.34, -H * 0.08, L * 0.22, H * 0.38, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.fillRect(L * 0.14, H * 0.14, L * 0.24, H * 0.14);
    } else if (species === "gramma") {
      const bg = ctx.createLinearGradient(L * 0.5, 0, -L * 0.45, 0);
      bg.addColorStop(0.0, "#b824e6"); bg.addColorStop(0.46, "#9a18d6");
      bg.addColorStop(0.58, "#ff9e18"); bg.addColorStop(1.0, "#ffe026");
      ctx.fillStyle = bg; ctx.fillRect(-L, -H, L * 2, H * 2);
    } else {
      const bg = ctx.createLinearGradient(0, -H * 0.5, 0, H * 0.5);
      bg.addColorStop(0, "#7affec"); bg.addColorStop(0.45, "#28d4c8"); bg.addColorStop(1, "#1c789a");
      ctx.fillStyle = bg; ctx.fillRect(-L, -H, L * 2, H * 2);
    }

    // 3D cylindrical volume shading + wet specular dorsal sheen + warm coral-sand belly bounce light!
    const vol = ctx.createLinearGradient(0, -H * 0.56, 0, H * 0.56);
    vol.addColorStop(0.0, `rgba(255, 255, 255, ${(0.36 + causticPulse * 0.28).toFixed(3)})`);
    vol.addColorStop(0.24, `rgba(220, 248, 255, ${(0.12 + causticPulse * 0.10).toFixed(3)})`);
    vol.addColorStop(0.55, "rgba(0, 14, 34, 0.04)");
    vol.addColorStop(0.84, "rgba(2, 16, 36, 0.44)");
    vol.addColorStop(1.0, "rgba(210, 204, 168, 0.22)"); // warm sunlight bounce from coral sand below!
    ctx.fillStyle = vol;
    ctx.fillRect(-L, -H, L * 2, H * 2);

    // Wet specular flank gleam
    const spec = ctx.createRadialGradient(L * 0.04, -H * 0.22, 0, L * 0.02, -H * 0.20, L * 0.36);
    spec.addColorStop(0, `rgba(255, 255, 255, ${(0.22 + causticPulse * 0.16).toFixed(3)})`);
    spec.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = spec;
    ctx.beginPath(); ctx.ellipse(L * 0.02, -H * 0.20, L * 0.34, H * 0.14, -0.08, 0, Math.PI * 2); ctx.fill();

    // Subtle iridescent metallic scale shimmer arcs
    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.lineWidth = Math.max(0.5, L * 0.008);
    for (let sx = -3; sx <= 2; sx++) {
      ctx.beginPath();
      ctx.arc(sx * L * 0.11, 0, H * 0.25, -0.68, 0.68);
      ctx.stroke();
    }

    // Curved gill operculum + subtle mouth crease
    ctx.strokeStyle = "rgba(0, 14, 32, 0.34)";
    ctx.lineWidth = Math.max(0.7, L * 0.014);
    ctx.beginPath(); ctx.arc(L * 0.16, 0, H * 0.25, Math.PI * 0.68, Math.PI * 1.32); ctx.stroke();

    if (depthFade > 0.02) {
      ctx.fillStyle = `rgba(6, 62, 108, ${depthFade.toFixed(3)})`;
      ctx.fillRect(-L, -H, L * 2, H * 2);
    }
    ctx.restore();

    // Fluttering translucent rayed pectoral fin
    ctx.save();
    ctx.translate(L * 0.09, H * 0.09);
    ctx.rotate(0.24 + finWag * 0.42);
    const pg = ctx.createLinearGradient(0, 0, -L * 0.22, H * 0.10);
    pg.addColorStop(0, "rgba(225, 248, 255, 0.44)");
    pg.addColorStop(1, "rgba(180, 232, 255, 0.12)");
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-L * 0.16, -H * 0.10, -L * 0.21, H * 0.14);
    ctx.quadraticCurveTo(-L * 0.08, H * 0.18, 0, 0);
    ctx.fill();
    ctx.restore();

    // Realistic smaller anatomical iridescent fish eye (recessed orbital ring, NO cartoon googly eyes!)
    const ex = species === "copperband" || species === "moorish" ? L * 0.25 : L * 0.28;
    const ey = -H * 0.10;
    const er = Math.max(1.5, L * 0.044);
    ctx.fillStyle = "rgba(4, 10, 18, 0.55)"; ctx.beginPath(); ctx.arc(ex, ey, er * 1.18, 0, Math.PI * 2); ctx.fill();
    const iris = ctx.createRadialGradient(ex - er * 0.2, ey - er * 0.2, 0, ex, ey, er);
    iris.addColorStop(0, "#f2e4aa"); iris.addColorStop(0.68, "#b89c4c"); iris.addColorStop(1, "#3a321c");
    ctx.fillStyle = iris; ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#06080d"; ctx.beginPath(); ctx.arc(ex + er * 0.10, ey, er * 0.58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255, 255, 255, 0.92)"; ctx.beginPath(); ctx.arc(ex - er * 0.26, ey - er * 0.28, Math.max(0.7, er * 0.24), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function drawSwayingAnemone(ctx, cx, cy, scale, t, phase, baseCol, tipCol) {
    // Soft contact shadow + plush shaded fleshy pedal base nestled tightly into the reef crevice
    ctx.fillStyle = "rgba(2, 10, 22, 0.52)";
    ctx.beginPath(); ctx.ellipse(cx, cy + scale * 0.24, scale * 0.64, scale * 0.24, 0, 0, Math.PI * 2); ctx.fill();

    const halo = ctx.createRadialGradient(cx, cy - scale * 0.26, 0, cx, cy - scale * 0.26, scale * 1.45);
    halo.addColorStop(0, tipCol.replace("rgb", "rgba").replace(")", ", 0.22)"));
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(cx, cy - scale * 0.26, scale * 1.45, 0, Math.PI * 2); ctx.fill();

    // Back tentacle layer (slightly darker/deeper)
    const drawLayer = (count, depthMul, alpha) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      for (let i = 0; i < count; i++) {
        const f = (i / (count - 1)) - 0.5;
        const baseAngle = -Math.PI * 0.5 + f * 2.35;
        const len = scale * depthMul * (0.68 + 0.34 * Math.sin(i * 2.9 + phase));
        const sway = Math.sin(t * 1.7 + i * 0.58 + phase) * 0.32;
        const sx = cx + f * scale * 0.70;
        const sy = cy + Math.abs(f) * scale * 0.14;
        const mx = sx + Math.cos(baseAngle + sway * 0.55) * len * 0.56;
        const my = sy + Math.sin(baseAngle + sway * 0.55) * len * 0.56;
        const ex = sx + Math.cos(baseAngle + sway) * len;
        const ey = sy + Math.sin(baseAngle + sway) * len;

        const grad = ctx.createLinearGradient(sx, sy, ex, ey);
        grad.addColorStop(0, baseCol);
        grad.addColorStop(0.72, tipCol);
        grad.addColorStop(1, "#ffffff");
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1.5, scale * 0.085 * depthMul);
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke();

        // Swollen bioluminescent bubble-tip bulb
        ctx.fillStyle = tipCol;
        ctx.beginPath(); ctx.arc(ex, ey, Math.max(1.4, scale * 0.068 * depthMul), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    };
    drawLayer(16, 1.08, 0.58);
    // Shaded fleshy oral disc dome
    const footG = ctx.createRadialGradient(cx, cy, scale * 0.06, cx, cy + scale * 0.08, scale * 0.52);
    footG.addColorStop(0, baseCol); footG.addColorStop(1, "rgba(18, 12, 24, 0.88)");
    ctx.fillStyle = footG;
    ctx.beginPath(); ctx.ellipse(cx, cy + scale * 0.12, scale * 0.46, scale * 0.22, 0, 0, Math.PI * 2); ctx.fill();
    drawLayer(22, 0.90, 0.96);
  }

  function drawGlassBubble(ctx, x, y, r) {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.08, x, y, r);
    g.addColorStop(0.0, "rgba(255, 255, 255, 0.56)");
    g.addColorStop(0.38, "rgba(180, 240, 255, 0.16)");
    g.addColorStop(0.84, "rgba(92, 204, 240, 0.26)");
    g.addColorStop(1.0, "rgba(218, 250, 255, 0.68)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.beginPath();
    ctx.ellipse(x - r * 0.34, y - r * 0.34, Math.max(0.8, r * 0.28), Math.max(0.6, r * 0.18), -0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawHiDefAquarium(ctx, w, h, elapsed, palKey, density, isTropicalReef) {
    const t = elapsed * 1.15;
    const u = Math.min(w, h);
    const dMul = density === "low" ? 0.65 : density === "high" ? 1.25 : 1.0;

    // 1. Blit photorealistic normal-mapped 3D FBM coral reef backdrop (cached!)
    const cache = buildPhotorealReefLayers(w, h, isTropicalReef);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(cache.bgCanvas, 0, 0, w, h);

    // 2. Live animated caustic light net projected onto upward-facing sand ripples & reef rock ledges!
    updateLiveCaustics(cache, t);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.54;
    ctx.drawImage(cache.causticCanvas, 0, 0, w, h);
    ctx.restore();

    // 3. Soft feathered volumetric god-rays (smooth horizontal bell curve — ZERO hard trapezoid edges!)
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 6; i++) {
      const bx = w * (0.14 + i * 0.145) + Math.sin(t * (0.38 + (i % 3) * 0.12) + i * 1.6) * w * 0.05;
      const beamW = w * (0.14 + (i % 2) * 0.06);
      const intensity = 0.075 + 0.055 * (0.5 + 0.5 * Math.sin(t * 0.95 + i * 1.9));
      ctx.save();
      ctx.translate(bx, 0);
      ctx.transform(1, 0, 0.14, 1, 0, 0); // subtle 8-degree sunlit slant
      const hg = ctx.createLinearGradient(-beamW * 0.5, 0, beamW * 0.5, 0);
      hg.addColorStop(0.0, "rgba(110, 238, 255, 0)");
      hg.addColorStop(0.28, `rgba(110, 238, 255, ${(intensity * 0.48).toFixed(3)})`);
      hg.addColorStop(0.50, `rgba(176, 248, 255, ${intensity.toFixed(3)})`);
      hg.addColorStop(0.72, `rgba(110, 238, 255, ${(intensity * 0.48).toFixed(3)})`);
      hg.addColorStop(1.0, "rgba(110, 238, 255, 0)");
      ctx.fillStyle = hg;
      ctx.fillRect(-beamW * 0.5, 0, beamW, h * 0.86);
      ctx.restore();
    }
    ctx.restore();

    // 4. Swaying delicate tapered sea-grass / kelp clusters along reef edges & luminous Sea Anemones
    const kelpAnchors = [0.05, 0.09, 0.13, 0.87, 0.91, 0.95];
    for (let k = 0; k < kelpAnchors.length; k++) {
      const kx = kelpAnchors[k] * w;
      const kh = h * (0.20 + (k % 3) * 0.085);
      const baseY = h * 0.84;
      for (let b = -2; b <= 2; b++) {
        const bx = kx + b * u * 0.0085;
        const bh = kh * (1.0 - Math.abs(b) * 0.16);
        const sw1 = Math.sin(t * 1.35 + k * 1.4 + b * 0.6) * u * 0.020;
        const sw2 = Math.sin(t * 1.35 + k * 1.4 + b * 0.6 + 1.3) * u * 0.042;
        drawTaperedKelpBlade(ctx, bx, baseY, bh, u * (b === 0 ? 0.013 : 0.009), sw1, sw2, b === 0 ? 0.82 : 0.64);
      }
    }
    drawSwayingAnemone(ctx, w * 0.18, h * 0.72, u * 0.056, t, 0.4, "rgb(156, 36, 104)", "rgb(255, 146, 224)");
    drawSwayingAnemone(ctx, w * 0.82, h * 0.71, u * 0.052, t, 2.1, "rgb(28, 126, 102)", "rgb(126, 255, 218)");

    // 5. Depth-sorted tropical fish with foreground coral occlusion & overhead caustic shimmer!
    const activeCount = Math.max(8, Math.min(AQUARIUM_FISH.length, Math.round(AQUARIUM_FISH.length * dMul)));
    const activeFish = AQUARIUM_FISH.slice(0, activeCount).sort((a, b) => a.z - b.z);
    let drewFgReef = false;

    for (let i = 0; i < activeFish.length; i++) {
      const f = activeFish[i];
      // Composite foreground coral overhang between distant (`z < 0.68`) and foreground (`z >= 0.68`) fish!
      if (!drewFgReef && f.z >= 0.68) {
        ctx.drawImage(cache.fgCanvas, 0, 0, w, h);
        drewFgReef = true;
      }

      const prog = ((t * f.speed + f.phase) % 1.36) - 0.18;
      const fx = (f.dir > 0 ? prog : 1 - prog) * w;
      const yWave = Math.sin(t * (0.72 + f.speed * 4.5) + f.phase * 12.0) * f.yAmp
        + Math.cos(t * 0.42 + f.phase * 7.0) * (f.yAmp * 0.35);
      const fy = (f.yBase + yWave) * h;

      const dyDt = Math.cos(t * (0.72 + f.speed * 4.5) + f.phase * 12.0) * f.yAmp * (0.72 + f.speed * 4.5);
      const pitch = clamp(dyDt * 0.68, -0.22, 0.22);
      const scaleZ = 0.56 + f.z * 0.56;
      const fishLen = u * f.size * scaleZ;
      const tailWag = Math.sin(t * (5.0 + f.speed * 26.0) + f.phase * 15.0);
      const finWag = Math.sin(t * (6.6 + f.speed * 22.0) + f.phase * 11.0 + 1.1);
      const causticPulse = 0.5 + 0.5 * Math.sin(fx * 0.018 + t * 2.4 + fy * 0.01);

      if (fy > h * 0.44) {
        const heightAboveSand = Math.max(0.05, 0.88 - fy / h);
        const sAlpha = clamp(0.28 * (1 - heightAboveSand * 1.8) * f.z, 0, 0.26);
        if (sAlpha > 0.02) {
          ctx.fillStyle = `rgba(4, 16, 30, ${sAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(fx + u * 0.014, h * 0.87 + (1 - f.z) * h * 0.03, fishLen * 0.42, fishLen * 0.085, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(f.dir, 1);
      ctx.rotate(pitch);
      drawDetailedFish(ctx, f.species, fishLen, tailWag, finWag, (1 - f.z) * 0.34, causticPulse);
      ctx.restore();
    }
    if (!drewFgReef) ctx.drawImage(cache.fgCanvas, 0, 0, w, h);

    // 6. Glass-refraction airstone bubble column + ambient bubbles
    const bubbleCount = Math.round(32 * dMul);
    for (let i = 0; i < bubbleCount; i++) {
      const isAirstone = i < Math.round(bubbleCount * 0.68);
      const spd = isAirstone ? (0.16 + (i % 7) * 0.024) : (0.10 + (i % 5) * 0.018);
      const life = (t * spd + i * 0.073) % 1;
      const by = h * (0.87 - life * 0.83);
      const wobble = Math.sin(t * 3.6 + i * 1.4 + life * 9.0) * u * (0.008 + life * 0.016);
      const bx = (isAirstone ? w * 0.80 : w * (0.08 + ((i * 37) % 84) * 0.01)) + wobble;
      const br = u * (isAirstone ? (0.0035 + (i % 4) * 0.0022 + life * 0.003) : (0.003 + (i % 3) * 0.002));
      drawGlassBubble(ctx, bx, by, Math.max(1.8, br));
    }

    // 7. Sunlit floating marine plankton motes
    ctx.fillStyle = "rgba(210, 250, 255, 0.34)";
    for (let m = 0; m < 28; m++) {
      const mx = (((m * 0.193 + t * 0.007 * (m % 2 ? 1 : -1)) % 1) + 1) % 1 * w;
      const my = (((m * 0.317 + Math.sin(t * 0.6 + m) * 0.02) % 0.82) + 0.82) % 0.82 * h;
      const mr = 0.8 + (m % 3) * 0.5;
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    }

    // 8. Shimmering refracted underwater water ceiling (replaces cartoon white line!)
    updateWaterSurface(cache, t);
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.drawImage(cache.surfCanvas, 0, 0, w, Math.round(h * 0.085));
    ctx.restore();

    // 9. Subtle curved aquarium glass edge vignette
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, u * 0.36, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    vig.addColorStop(0, "rgba(0, 0, 0, 0)");
    vig.addColorStop(1, "rgba(1, 8, 18, 0.44)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 2. COMMERCIAL-GRADE HI-DEF FLYING TOASTERS (ad_toasters)
  // =========================================================================
  const TOASTER_CAST = (() => {
    const r = rng(0xAF7E2026);
    const out = [];
    for (let i = 0; i < 16; i++) {
      out.push({
        isToast: i % 3 === 2,
        x0: r(),
        y0: r(),
        z: 0.42 + (i / 15) * 0.64,
        speed: 0.055 + r() * 0.045,
        flapPhase: r() * Math.PI * 2,
        flapFreq: 5.4 + r() * 1.8,
        toastDarkness: 0.35 + r() * 0.45
      });
    }
    return out;
  })();

  function drawFeatheredWing(ctx, sz, flapAngle, isBack) {
    ctx.save();
    ctx.rotate(flapAngle);
    const feathers = 7;
    for (let f = feathers - 1; f >= 0; f--) {
      const frac = f / (feathers - 1);
      const len = sz * (0.98 - frac * 0.34);
      const ang = -0.34 + frac * 0.60;
      ctx.save();
      ctx.rotate(ang);
      const wg = ctx.createLinearGradient(0, -sz * 0.1, len, sz * 0.08);
      if (isBack) {
        wg.addColorStop(0, "#9aa6be"); wg.addColorStop(0.6, "#cfd9ea"); wg.addColorStop(1, "#e8eef8");
      } else {
        wg.addColorStop(0, "#d8e0ef"); wg.addColorStop(0.45, "#ffffff"); wg.addColorStop(1, "#eef4ff");
      }
      ctx.fillStyle = wg;
      ctx.strokeStyle = isBack ? "rgba(62, 74, 98, 0.45)" : "rgba(110, 126, 154, 0.45)";
      ctx.lineWidth = Math.max(0.8, sz * 0.016);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(len * 0.35, -sz * 0.14, len * 0.84, -sz * 0.12, len, 0);
      ctx.bezierCurveTo(len * 0.82, sz * 0.14, len * 0.32, sz * 0.12, 0, sz * 0.04);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawHiDefToaster(ctx, sz, flap) {
    ctx.save();
    ctx.translate(sz * 0.10, -sz * 0.24);
    drawFeatheredWing(ctx, sz * 0.90, -0.58 + flap * 0.72, true);
    ctx.restore();

    const bw = sz * 1.18, bh = sz * 0.84;
    const bx = -bw * 0.5, by = -bh * 0.45;
    const rad = sz * 0.18;

    const chrome = ctx.createLinearGradient(bx, by, bx + bw * 0.7, by + bh);
    chrome.addColorStop(0.0, "#eef6ff");
    chrome.addColorStop(0.24, "#92b4db");
    chrome.addColorStop(0.46, "#ffffff");
    chrome.addColorStop(0.56, "#3a4962");
    chrome.addColorStop(0.74, "#8a9cb8");
    chrome.addColorStop(1.0, "#242e40");

    ctx.fillStyle = chrome;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.68)";
    ctx.lineWidth = Math.max(1, sz * 0.024);
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, rad); ctx.fill(); ctx.stroke();

    const topDeck = ctx.createLinearGradient(bx, by, bx, by + bh * 0.32);
    topDeck.addColorStop(0, "#ffffff"); topDeck.addColorStop(1, "#7b90ad");
    ctx.fillStyle = topDeck;
    ctx.beginPath(); ctx.roundRect(bx + bw * 0.08, by + bh * 0.04, bw * 0.84, bh * 0.28, rad * 0.55); ctx.fill();

    for (let s = 0; s < 2; s++) {
      const sy = by + bh * (0.10 + s * 0.11);
      ctx.fillStyle = "#160d0a";
      ctx.beginPath(); ctx.roundRect(bx + bw * 0.18, sy, bw * 0.64, bh * 0.065, sz * 0.03); ctx.fill();
      ctx.fillStyle = "rgba(255, 118, 28, 0.72)";
      ctx.fillRect(bx + bw * 0.23, sy + bh * 0.02, bw * 0.54, bh * 0.022);
    }

    ctx.fillStyle = "#1c2028";
    ctx.beginPath(); ctx.roundRect(bx + bw * 0.06, by + bh * 0.82, bw * 0.88, bh * 0.16, sz * 0.06); ctx.fill();
    ctx.fillStyle = "#10141c";
    ctx.beginPath(); ctx.roundRect(bx - bw * 0.08, by + bh * 0.44, bw * 0.16, bh * 0.12, sz * 0.05); ctx.fill();

    ctx.fillStyle = "rgba(10, 18, 34, 0.28)";
    ctx.beginPath(); ctx.ellipse(sz * 0.12, sz * 0.06, sz * 0.26, sz * 0.12, -0.2, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(sz * 0.02, -sz * 0.05);
    drawFeatheredWing(ctx, sz * 1.0, -0.45 + flap * 0.82, false);
    ctx.restore();
  }

  function drawHiDefToast(ctx, sz, darkness) {
    const w = sz * 0.80, h = sz * 0.86;
    ctx.fillStyle = "#6c3912";
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, h * 0.48);
    ctx.lineTo(-w * 0.46, -h * 0.18);
    ctx.bezierCurveTo(-w * 0.56, -h * 0.46, -w * 0.18, -h * 0.54, 0, -h * 0.48);
    ctx.bezierCurveTo(w * 0.18, -h * 0.54, w * 0.56, -h * 0.46, w * 0.46, -h * 0.18);
    ctx.lineTo(w * 0.42, h * 0.48);
    ctx.closePath();
    ctx.fill();

    const g = ctx.createRadialGradient(-w * 0.08, -h * 0.08, w * 0.05, 0, 0, w * 0.72);
    g.addColorStop(0, darkness > 0.6 ? "#d69442" : "#f4c96b");
    g.addColorStop(0.65, darkness > 0.6 ? "#a86224" : "#d4943e");
    g.addColorStop(1, "#7c4218");
    ctx.fillStyle = g;
    ctx.save(); ctx.scale(0.86, 0.88); ctx.fill(); ctx.restore();

    ctx.fillStyle = "rgba(255, 224, 92, 0.42)";
    ctx.beginPath(); ctx.ellipse(w * 0.02, h * 0.02, w * 0.24, h * 0.18, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff199";
    ctx.save(); ctx.rotate(0.18); ctx.fillRect(-w * 0.12, -h * 0.10, w * 0.24, h * 0.20); ctx.restore();
  }

  function drawHiDefToasters(ctx, w, h, elapsed, palKey, density) {
    const t = elapsed * 1.1;
    const u = Math.min(w, h);
    const dMul = density === "low" ? 0.65 : density === "high" ? 1.25 : 1.0;

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#020511"); sky.addColorStop(0.6, "#060e24"); sky.addColorStop(1, "#0b1836");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

    const r = rng(0xAF7E57A8);
    for (let i = 0; i < 95; i++) {
      const sx = r() * w, sy = r() * h;
      const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.7));
      ctx.fillStyle = `rgba(218, 234, 255, ${(tw * 0.78).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(sx, sy, 0.7 + (i % 3) * 0.45, 0, Math.PI * 2); ctx.fill();
    }

    const count = Math.max(7, Math.min(TOASTER_CAST.length, Math.round(TOASTER_CAST.length * dMul)));
    for (let i = 0; i < count; i++) {
      const item = TOASTER_CAST[i];
      const prog = ((t * item.speed + item.x0) % 1.32) - 0.16;
      const px = (1 - prog) * w;
      const py = (((item.y0 + prog * 0.68) % 1.26) - 0.13) * h;
      const sz = u * (0.062 + item.z * 0.064);
      const bob = Math.sin(t * item.flapFreq + item.flapPhase) * sz * 0.08;

      ctx.save();
      ctx.translate(px, py + bob);
      if (item.isToast) {
        ctx.rotate(Math.sin(t * 1.8 + item.flapPhase) * 0.16);
        drawHiDefToast(ctx, sz, item.toastDarkness);
      } else {
        drawHiDefToaster(ctx, sz, Math.sin(t * item.flapFreq + item.flapPhase));
      }
      ctx.restore();
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 3. COMMERCIAL-GRADE HI-DEF JOHNNY CASTAWAY (per-pixel volumetric cumulus clouds,
  //    3D sunlit sparkling ocean swells, sculpted turquoise cove & detailed palm)
  // =========================================================================
  const castawayBgCache = { key: "", skyCanvas: null, seaCanvas: null, islandCanvas: null };

  function buildCastawayBackdrop(w, h) {
    const rw = Math.min(640, Math.max(400, Math.round(w * 0.56)));
    const rh = Math.max(225, Math.round((rw * h) / Math.max(1, w)));
    const key = `${rw}x${rh}`;
    if (castawayBgCache.key === key && castawayBgCache.skyCanvas) return castawayBgCache;

    const skyH = Math.round(rh * 0.56);
    const skyC = createLayerCanvas(rw, skyH);
    const sctx = skyC.getContext("2d");
    const simg = sctx.createImageData(rw, skyH);
    const sd = simg.data;

    // 1. Per-pixel volumetric FBM tropical sky + sunlit cumulus clouds (zero flat circles!)
    for (let y = 0; y < skyH; y++) {
      const ny = y / skyH;
      const horizonMix = Math.pow(ny, 1.55);
      for (let x = 0; x < rw; x++) {
        const nx = x / rw;
        // Rich tropical azure-to-warm-horizon Rayleigh sky
        let R = 18 + horizonMix * 168;
        let G = 94 + horizonMix * 134;
        let B = 186 + horizonMix * 64;

        // Warm tropical sun glow halo at (0.74, 0.36)
        const sunD = Math.hypot((nx - 0.74) * (rw / rh), (ny - 0.34) * 0.56);
        const sunHalo = Math.exp(-sunD * 3.8);
        const sunCore = Math.exp(-sunD * 22.0);
        R += sunHalo * 88 + sunCore * 140;
        G += sunHalo * 64 + sunCore * 130;
        B += sunHalo * 22 + sunCore * 90;

        // Volumetric trade-wind cumulus cloud bank (soft self-lit top, cool blue-slate base)
        const cloudEnv = smoothstep(0.06, 0.22, ny) * smoothstep(0.84, 0.50, ny);
        if (cloudEnv > 0.01) {
          const cx = nx * 4.4;
          const cy = ny * 3.2;
          const base = fbm(cx + 2.1, cy + 1.3, 5);
          const puff = fbm(cx * 2.1 - 4.0, cy * 2.1 + 0.7, 3);
          const dens = smoothstep(0.50, 0.74, base * 0.76 + puff * 0.24) * cloudEnv;
          if (dens > 0.01) {
            // Directional sun-lit top-right rim vs cool blue cloud base
            const topLight = clamp(fbm(cx + 2.15, cy + 1.18, 4) - base + 0.56, 0.15, 1.0);
            const warmSun = Math.exp(-sunD * 2.4) * 0.35;
            const cR = 164 + topLight * 92 + warmSun * 55;
            const cG = 180 + topLight * 74 + warmSun * 35;
            const cB = 204 + topLight * 50 + warmSun * 12;
            const a = clamp(dens * 0.94, 0, 0.94);
            R = R * (1 - a) + cR * a;
            G = G * (1 - a) + cG * a;
            B = B * (1 - a) + cB * a;
          }
        }

        const idx = (y * rw + x) * 4;
        sd[idx] = clamp(Math.round(R), 0, 255);
        sd[idx + 1] = clamp(Math.round(G), 0, 255);
        sd[idx + 2] = clamp(Math.round(B), 0, 255);
        sd[idx + 3] = 255;
      }
    }
    sctx.putImageData(simg, 0, 0);

    // 2. Per-pixel perspective 3D ocean surface + shallow turquoise reef lagoon + sculpted sandy beach
    const seaH = rh - skyH;
    const seaC = createLayerCanvas(rw, seaH);
    const octx = seaC.getContext("2d");
    const oimg = octx.createImageData(rw, seaH);
    const od = oimg.data;

    for (let y = 0; y < seaH; y++) {
      const ny = y / seaH; // 0 = horizon, 1 = bottom
      const persp = 1.0 / (0.08 + ny * 0.92); // perspective depth compression!
      for (let x = 0; x < rw; x++) {
        const nx = x / rw;
        // 3D ocean wave facet normals
        const wx = (nx - 0.5) * persp * 6.5;
        const wy = persp * 2.8;
        const w1 = fbm(wx * 1.4, wy * 3.8, 3);
        const w2 = fbm(wx * 3.2 + 5.1, wy * 8.2, 2);
        const slope = (w1 - 0.5) * 0.8 + (w2 - 0.5) * 0.5;

        // Deep Pacific sapphire -> sunlit aqua near horizon -> shallow turquoise around island
        let R = 6 + (1 - ny) * 26 + slope * 18;
        let G = 46 + (1 - ny) * 76 + slope * 32;
        let B = 96 + (1 - ny) * 86 + slope * 38;

        // Shallow coral reef turquoise lagoon halo surrounding island at (0.50, 0.48)
        const lagD = Math.hypot((nx - 0.50) * 1.0, (ny - 0.48) * 2.65);
        const lagNoise = (fbm(nx * 9.0, ny * 18.0, 3) - 0.5) * 0.04;
        const lag = smoothstep(0.34, 0.16, lagD + lagNoise);
        if (lag > 0.01) {
          R = R * (1 - lag) + (38 + slope * 22) * lag;
          G = G * (1 - lag) + (192 + slope * 28) * lag;
          B = B * (1 - lag) + (198 + slope * 20) * lag;
        }

        // Organic FBM sculpted sandy tropical islet with wet shoreline & sunlit sand dune!
        const ang = Math.atan2((ny - 0.48) * 2.95, nx - 0.50);
        const coastWob = 0.88 + 0.18 * fbm(Math.cos(ang) * 2.4 + 3.2, Math.sin(ang) * 2.4 + 1.8, 3);
        const islD = Math.hypot((nx - 0.50) / (0.205 * coastWob), (ny - 0.48) / (0.175 * coastWob));
        if (islD < 1.12) {
          // Translucent white surf foam lapping shoreline
          const foamBand = smoothstep(1.12, 1.02, islD) * smoothstep(0.95, 1.01, islD);
          if (foamBand > 0.01) {
            const fNoise = smoothstep(0.35, 0.72, fbm(nx * 36.0, ny * 48.0, 2));
            const fa = foamBand * (0.42 + fNoise * 0.52);
            R = R * (1 - fa) + 242 * fa;
            G = G * (1 - fa) + 250 * fa;
            B = B * (1 - fa) + 255 * fa;
          }
          if (islD < 1.0) {
            // Sculpted sunlit coral sand mound (warm sunlit top-right crown, wet dark sand rim!)
            const domeH = Math.sqrt(Math.max(0, 1 - islD * islD));
            const grain = (hash2(x, y) - 0.5) * 14.0;
            const duneRipple = fbm(nx * 24.0, ny * 38.0, 3) * 16.0;
            const sunSide = clamp(0.74 + (nx - 0.46) * 0.75 + domeH * 0.24, 0.48, 1.12);
            const wetEdge = smoothstep(0.82, 0.99, islD);
            const sR = (242 * sunSide + duneRipple + grain) * (1 - wetEdge * 0.34);
            const sG = (212 * sunSide + duneRipple * 0.85 + grain * 0.9) * (1 - wetEdge * 0.36);
            const sB = (148 * sunSide + duneRipple * 0.55 + grain * 0.7) * (1 - wetEdge * 0.38);
            const edgeA = smoothstep(1.0, 0.96, islD);
            R = R * (1 - edgeA) + sR * edgeA;
            G = G * (1 - edgeA) + sG * edgeA;
            B = B * (1 - edgeA) + sB * edgeA;
          }
        }

        const idx = (y * rw + x) * 4;
        od[idx] = clamp(Math.round(R), 0, 255);
        od[idx + 1] = clamp(Math.round(G), 0, 255);
        od[idx + 2] = clamp(Math.round(B), 0, 255);
        od[idx + 3] = 255;
      }
    }
    octx.putImageData(oimg, 0, 0);

    castawayBgCache.key = key;
    castawayBgCache.skyCanvas = skyC;
    castawayBgCache.seaCanvas = seaC;
    return castawayBgCache;
  }

  function drawHiDefCastaway(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 1.0;
    const u = Math.min(w, h);
    const horizon = Math.round(h * 0.56);
    const bg = buildCastawayBackdrop(w, h);

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(bg.skyCanvas, 0, 0, w, horizon + 1);
    ctx.drawImage(bg.seaCanvas, 0, horizon, w, h - horizon);

    // Sparkling wave-facet golden sun reflection glints across ocean swells
    const sunX = w * 0.74;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const gr = rng(0x51E22A93);
    for (let i = 0; i < 190; i++) {
      const f = Math.pow(gr(), 1.65);
      const gy = horizon + 2 + f * (h - horizon - 6);
      const spread = u * (0.03 + f * 0.24);
      const gx = sunX + (gr() - 0.5) * spread * 2.0 + Math.sin(t * 1.4 + i) * u * 0.009;
      const tw = 0.5 + 0.5 * Math.sin(t * (2.8 + (i % 5) * 0.55) + i * 2.1);
      if (tw < 0.32) continue;
      const spark = (tw - 0.32) / 0.68;
      const gw = u * (0.005 + f * 0.022) * (0.5 + spark * 0.7);
      const gh = Math.max(0.7, (0.55 + f * 0.95) * spark);
      ctx.fillStyle = `rgba(255, 244, 198, ${(spark * spark * (0.64 - f * 0.24)).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(gx, gy, gw, gh, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Distant circling shark fin with soft foamy wake ripples
    const finX = w * 0.19 + Math.cos(t * 0.42) * w * 0.08;
    const finY = horizon + (h - horizon) * (0.34 + Math.sin(t * 0.42) * 0.07);
    const wakeG = ctx.createRadialGradient(finX - u * 0.015, finY + 1, 1, finX - u * 0.015, finY + 1, u * 0.045);
    wakeG.addColorStop(0, "rgba(218, 248, 255, 0.34)");
    wakeG.addColorStop(1, "rgba(218, 248, 255, 0)");
    ctx.fillStyle = wakeG;
    ctx.beginPath(); ctx.ellipse(finX - u * 0.015, finY + 1, u * 0.045, u * 0.009, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#162a40";
    ctx.beginPath();
    ctx.moveTo(finX - u * 0.016, finY);
    ctx.quadraticCurveTo(finX - u * 0.002, finY - u * 0.036, finX + u * 0.012, finY - u * 0.030);
    ctx.quadraticCurveTo(finX + u * 0.006, finY - u * 0.010, finX + u * 0.015, finY);
    ctx.closePath(); ctx.fill();

    // Island anchor coordinates matching cached per-pixel sandy islet!
    const ix = w * 0.50, iy = horizon + (h - horizon) * 0.48;
    const irx = w * 0.195, iry = (h - horizon) * 0.155;

    // Animated rhythmic shoreline surf foam wash
    const surfPhase = 0.5 + 0.5 * Math.sin(t * 1.4);
    ctx.strokeStyle = `rgba(240, 252, 255, ${(0.22 + surfPhase * 0.18).toFixed(3)})`;
    ctx.lineWidth = Math.max(1.5, u * 0.004);
    ctx.beginPath();
    ctx.ellipse(ix, iy + iry * 0.05, irx * (1.03 + surfPhase * 0.035), iry * (1.05 + surfPhase * 0.045), 0, 0.15, Math.PI - 0.15);
    ctx.stroke();

    // Detailed woven bamboo & thatched palm-leaf lean-to shelter with cast shadow
    const hx = ix + irx * 0.36, hy = iy - iry * 0.18;
    ctx.fillStyle = "rgba(44, 30, 12, 0.28)";
    ctx.beginPath(); ctx.ellipse(hx - u * 0.012, hy + u * 0.006, u * 0.068, u * 0.020, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#5c391a"; ctx.lineWidth = Math.max(2.5, u * 0.0085); ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(hx - u * 0.044, hy); ctx.lineTo(hx - u * 0.048, hy - u * 0.068);
    ctx.moveTo(hx + u * 0.038, hy + u * 0.004); ctx.lineTo(hx + u * 0.036, hy - u * 0.052);
    ctx.moveTo(hx - u * 0.006, hy - u * 0.012); ctx.lineTo(hx - u * 0.008, hy - u * 0.060);
    ctx.stroke();
    // Layered thatched palm roof fronds
    const roofG = ctx.createLinearGradient(hx, hy - u * 0.095, hx, hy - u * 0.025);
    roofG.addColorStop(0, "#e2c272"); roofG.addColorStop(0.55, "#b6883c"); roofG.addColorStop(1, "#6e4b1c");
    ctx.fillStyle = roofG;
    ctx.beginPath();
    ctx.moveTo(hx - u * 0.072, hy - u * 0.070);
    ctx.lineTo(hx + u * 0.062, hy - u * 0.050);
    ctx.lineTo(hx + u * 0.050, hy - u * 0.026);
    ctx.lineTo(hx - u * 0.058, hy - u * 0.042);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(86, 56, 18, 0.45)"; ctx.lineWidth = 1;
    for (let st = -5; st <= 5; st++) {
      const fx0 = hx + st * u * 0.011;
      ctx.beginPath(); ctx.moveTo(fx0 - u * 0.006, hy - u * 0.064); ctx.lineTo(fx0 + u * 0.004, hy - u * 0.034); ctx.stroke();
    }

    // Glowing ringed-stone campfire + soft smoke & sparks
    const fx = ix + irx * 0.14, fy = iy + iry * 0.18;
    const flick = 0.86 + 0.14 * Math.sin(t * 14.0);
    const fireGlow = ctx.createRadialGradient(fx, fy, 1, fx, fy, u * 0.085 * flick);
    fireGlow.addColorStop(0, "rgba(255, 198, 72, 0.48)");
    fireGlow.addColorStop(1, "rgba(255, 110, 20, 0)");
    ctx.fillStyle = fireGlow; ctx.beginPath(); ctx.arc(fx, fy, u * 0.085 * flick, 0, Math.PI * 2); ctx.fill();
    // Ring of dark camp stones
    ctx.fillStyle = "#544c44";
    for (let st = 0; st < 7; st++) {
      const a = (st / 7) * Math.PI * 2;
      ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * u * 0.016, fy + Math.sin(a) * u * 0.007, u * 0.005, u * 0.0035, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#4d2b12"; ctx.fillRect(fx - u * 0.013, fy - u * 0.004, u * 0.026, u * 0.007);
    ctx.fillStyle = "#ff6814"; ctx.beginPath(); ctx.ellipse(fx, fy - u * 0.012 * flick, u * 0.009, u * 0.017 * flick, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff288"; ctx.beginPath(); ctx.ellipse(fx, fy - u * 0.009 * flick, u * 0.0045, u * 0.010 * flick, 0, 0, Math.PI * 2); ctx.fill();

    for (let s = 0; s < 6; s++) {
      const sp = (t * 0.32 + s * 0.166) % 1;
      const sx = fx + Math.sin(t * 1.8 + s * 1.4) * u * 0.016 + sp * u * 0.036;
      const sy = fy - u * 0.024 - sp * u * 0.14;
      ctx.fillStyle = `rgba(232, 238, 246, ${((1 - sp) * 0.24).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(sx, sy, u * (0.005 + sp * 0.018), 0, Math.PI * 2); ctx.fill();
    }

    // Lush swaying tropical coconut palm (curved ringed trunk, sunlit shadows, full feathered fronds!)
    const sway = Math.sin(t * 1.25) * u * 0.016;
    const pbx = ix - irx * 0.34, pby = iy - iry * 0.12;
    const ptx = pbx - u * 0.048 + sway, pty = pby - u * 0.255;
    // Soft palm shadow stretched across sand
    ctx.fillStyle = "rgba(44, 32, 12, 0.26)";
    ctx.beginPath(); ctx.ellipse(pbx - u * 0.032, pby + u * 0.010, u * 0.068, u * 0.015, -0.06, 0, Math.PI * 2); ctx.fill();

    for (let seg = 0; seg < 18; seg++) {
      const f0 = seg / 18, f1 = (seg + 1) / 18;
      const x0 = pbx + (ptx - pbx) * f0 - Math.sin(f0 * Math.PI) * u * 0.032;
      const y0 = pby + (pty - pby) * f0;
      const x1 = pbx + (ptx - pbx) * f1 - Math.sin(f1 * Math.PI) * u * 0.032;
      const y1 = pby + (pty - pby) * f1;
      const wSeg = u * (0.022 - f0 * 0.011);
      const tg = ctx.createLinearGradient(x0 - wSeg, y0, x0 + wSeg, y0);
      tg.addColorStop(0, seg % 2 === 0 ? "#4e3018" : "#3e2410");
      tg.addColorStop(0.65, seg % 2 === 0 ? "#8e5f36" : "#764c28");
      tg.addColorStop(1, "#c49464"); // warm sun-lit right edge!
      ctx.strokeStyle = tg; ctx.lineWidth = wSeg; ctx.lineCap = "butt";
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    // Shaded coconuts nested at crown
    for (const [cxo, cyo] of [[-0.009, 0.010], [0.009, 0.012], [0.0, 0.018]]) {
      const cg = ctx.createRadialGradient(ptx + u * cxo + 1.5, pty + u * cyo - 1.5, 0, ptx + u * cxo, pty + u * cyo, u * 0.011);
      cg.addColorStop(0, "#9a6634"); cg.addColorStop(1, "#3c200c");
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(ptx + u * cxo, pty + u * cyo, u * 0.0095, 0, Math.PI * 2); ctx.fill();
    }

    // Full multi-layered feathered palm fronds (back darker layer + sunlit top fronds!)
    const frondSpecs = [
      { a: -2.68, l: 0.148, back: true }, { a: -2.18, l: 0.168, back: true },
      { a: -1.48, l: 0.155, back: true }, { a: -0.78, l: 0.166, back: true },
      { a: -2.42, l: 0.162, back: false }, { a: -1.78, l: 0.150, back: false },
      { a: -0.35, l: 0.168, back: false }, { a: 0.28, l: 0.158, back: false },
      { a: 0.72, l: 0.138, back: false }
    ];
    for (let fi = 0; fi < frondSpecs.length; fi++) {
      const fs = frondSpecs[fi];
      const a = fs.a + Math.sin(t * 1.5 + fi) * 0.055;
      const len = u * fs.l;
      const cx2 = ptx + Math.cos(a) * len * 0.56;
      const cy2 = pty + Math.sin(a) * len * 0.50 - u * 0.036;
      const ex = ptx + Math.cos(a) * len;
      const ey = pty + Math.sin(a) * len * 0.48 + u * 0.062;
      const fg = ctx.createLinearGradient(ptx, pty, ex, ey);
      if (fs.back) {
        fg.addColorStop(0, "#154820"); fg.addColorStop(1, "#2c7c32");
      } else {
        fg.addColorStop(0, "#1e6828"); fg.addColorStop(0.55, "#42a442"); fg.addColorStop(1, "#84d658");
      }
      ctx.strokeStyle = fg; ctx.lineWidth = Math.max(1.8, u * 0.0065); ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(ptx, pty); ctx.quadraticCurveTo(cx2, cy2, ex, ey); ctx.stroke();

      // Tapered curved palm leaflets hanging naturally along the frond arch
      for (let lf = 1; lf <= 13; lf++) {
        const u0 = lf / 14, inv = 1 - u0;
        const lx = inv * inv * ptx + 2 * inv * u0 * cx2 + u0 * u0 * ex;
        const ly = inv * inv * pty + 2 * inv * u0 * cy2 + u0 * u0 * ey;
        const leafLen = u * (0.012 + Math.sin(u0 * Math.PI) * 0.028);
        const dirX = Math.cos(a) * 0.35;
        ctx.fillStyle = fs.back ? "#1e5e26" : (u0 > 0.5 ? "#5cba4a" : "#328836");
        ctx.beginPath();
        ctx.moveTo(lx - 1.2, ly);
        ctx.quadraticCurveTo(lx + dirX * leafLen * 0.6, ly + leafLen * 0.6, lx + dirX * leafLen, ly + leafLen);
        ctx.quadraticCurveTo(lx + 1.5, ly + leafLen * 0.45, lx + 1.5, ly);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Articulated shaded Johnny Castaway (walking, pausing to wave at passing horizon!)
    const jx = ix - irx * 0.05 + Math.sin(t * 0.55) * irx * 0.24;
    const jy = iy + iry * 0.06;
    const jh = u * 0.072;
    ctx.fillStyle = "rgba(38, 28, 12, 0.32)";
    ctx.beginPath(); ctx.ellipse(jx, jy + jh * 0.14, jh * 0.26, jh * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    const step = Math.sin(t * 4.5) * jh * 0.12;
    ctx.strokeStyle = "#d4986a"; ctx.lineWidth = Math.max(2, jh * 0.095); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(jx - jh * 0.06, jy - jh * 0.22); ctx.lineTo(jx - jh * 0.08 + step, jy + jh * 0.10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(jx + jh * 0.06, jy - jh * 0.22); ctx.lineTo(jx + jh * 0.08 - step, jy + jh * 0.10); ctx.stroke();
    ctx.fillStyle = "#eceae0"; ctx.fillRect(jx - jh * 0.14, jy - jh * 0.34, jh * 0.28, jh * 0.16);
    ctx.fillStyle = "#c83c34"; ctx.beginPath(); ctx.roundRect(jx - jh * 0.15, jy - jh * 0.66, jh * 0.30, jh * 0.36, jh * 0.06); ctx.fill();
    const wave = Math.sin(t * 6.0) * 0.45;
    ctx.strokeStyle = "#e0a272";
    ctx.beginPath(); ctx.moveTo(jx - jh * 0.14, jy - jh * 0.58); ctx.lineTo(jx - jh * 0.34, jy - jh * (0.82 + wave * 0.2)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(jx + jh * 0.14, jy - jh * 0.58); ctx.lineTo(jx + jh * 0.34, jy - jh * (0.78 - wave * 0.2)); ctx.stroke();
    ctx.fillStyle = "#e8ac7a"; ctx.beginPath(); ctx.arc(jx, jy - jh * 0.80, jh * 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e0b444"; ctx.beginPath(); ctx.arc(jx, jy - jh * 0.84, jh * 0.15, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#a86a2a"; ctx.beginPath(); ctx.arc(jx, jy - jh * 0.74, jh * 0.12, 0, Math.PI); ctx.fill();

    // Distant soaring seagulls
    ctx.strokeStyle = "rgba(28, 42, 66, 0.72)";
    ctx.lineWidth = Math.max(1.2, u * 0.0024);
    for (let g = 0; g < 4; g++) {
      const gx = (((t * 0.036 + g * 0.24) % 1.2) - 0.1) * w;
      const gy = horizon * (0.24 + g * 0.11) + Math.sin(t * 1.8 + g) * u * 0.015;
      const wing = Math.sin(t * 5.2 + g * 1.9) * u * 0.012;
      ctx.beginPath();
      ctx.moveTo(gx - u * 0.020, gy - wing);
      ctx.quadraticCurveTo(gx - u * 0.009, gy - u * 0.007, gx, gy);
      ctx.quadraticCurveTo(gx + u * 0.009, gy - u * 0.007, gx + u * 0.020, gy - wing);
      ctx.stroke();
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 4. HI-DEF WINDOW RAIN (city night bokeh + wet glass droplets)
  // =========================================================================
  const bokehCache = { key: "", canvas: null };
  function buildRainBokeh(w, h) {
    const key = `${w}x${h}`;
    if (bokehCache.key === key && bokehCache.canvas) return bokehCache.canvas;
    const c = createLayerCanvas(w, h);
    const ctx = c.getContext("2d");
    const u = Math.min(w, h);
    const r = rng(0x2A14B0CE);

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#081224"); bg.addColorStop(0.55, "#111b30"); bg.addColorStop(1, "#0a0e18");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    const cols = [[255,198,92],[255,114,72],[86,210,255],[255,240,188],[238,86,146],[98,232,184]];
    for (let i = 0; i < 48; i++) {
      const bx = r() * w, by = h * (0.12 + r() * 0.82);
      const br = u * (0.022 + r() * 0.075);
      const col = cols[i % cols.length];
      const a = 0.14 + r() * 0.28;
      const g = ctx.createRadialGradient(bx, by, br * 0.1, bx, by, br);
      g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${(a * 0.95).toFixed(3)})`);
      g.addColorStop(0.76, `rgba(${col[0]},${col[1]},${col[2]},${(a * 0.65).toFixed(3)})`);
      g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    }
    bokehCache.key = key; bokehCache.canvas = c;
    return c;
  }

  function drawHiDefWindowRain(ctx, w, h, elapsed, palKey, density) {
    const t = elapsed * 1.1, u = Math.min(w, h);
    const dMul = density === "low" ? 0.65 : density === "high" ? 1.3 : 1.0;
    ctx.drawImage(buildRainBokeh(w, h), 0, 0);

    const r = rng(0x2A1461A5);
    for (let i = 0; i < Math.round(90 * dMul); i++) {
      const bx = r() * w, by = r() * h, br = u * (0.002 + r() * 0.0055);
      ctx.fillStyle = "rgba(180, 215, 245, 0.24)"; ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)"; ctx.beginPath(); ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.32, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < Math.round(28 * dMul); i++) {
      const x0 = r() * w, spd = 0.08 + r() * 0.14;
      const prog = (t * spd + r()) % 1.15;
      const y = prog * h, wobble = Math.sin(prog * 14.0 + i * 2.1) * u * 0.009;
      const x = x0 + wobble, rad = u * (0.0065 + (i % 4) * 0.0028);

      const trLen = u * 0.18;
      const tg = ctx.createLinearGradient(x, y - trLen, x, y);
      tg.addColorStop(0, "rgba(180, 218, 255, 0)"); tg.addColorStop(1, "rgba(205, 232, 255, 0.28)");
      ctx.strokeStyle = tg; ctx.lineWidth = rad * 0.85; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(x0, y - trLen); ctx.quadraticCurveTo(x - wobble * 0.5, y - trLen * 0.45, x, y); ctx.stroke();

      ctx.fillStyle = "rgba(6, 12, 22, 0.48)";
      ctx.beginPath(); ctx.ellipse(x + 1, y + 2, rad * 0.95, rad * 1.25, 0, 0, Math.PI * 2); ctx.fill();
      const dg = ctx.createRadialGradient(x, y + rad * 0.35, rad * 0.1, x, y, rad * 1.25);
      dg.addColorStop(0, "rgba(255, 226, 175, 0.65)"); dg.addColorStop(0.65, "rgba(130, 185, 235, 0.32)"); dg.addColorStop(1, "rgba(24, 38, 58, 0.55)");
      ctx.fillStyle = dg; ctx.beginPath(); ctx.ellipse(x, y, rad * 0.92, rad * 1.22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)"; ctx.beginPath(); ctx.arc(x - rad * 0.28, y - rad * 0.36, rad * 0.26, 0, Math.PI * 2); ctx.fill();
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 5. HI-DEF CITY SKYLINE & STARRY NIGHT (harbor reflections & beacons)
  // =========================================================================
  function drawHiDefSkyline(ctx, w, h, elapsed, palKey, density, isStarryNight) {
    const t = elapsed * 1.0, u = Math.min(w, h), waterY = h * 0.78;
    const sky = ctx.createLinearGradient(0, 0, 0, waterY);
    sky.addColorStop(0.0, "#030614"); sky.addColorStop(0.58, "#0d1636"); sky.addColorStop(1.0, isStarryNight ? "#1c2650" : "#2e244c");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, waterY);

    const r = rng(isStarryNight ? 0x57A82026 : 0xC1772026);
    for (let i = 0; i < (density === "low" ? 65 : 135); i++) {
      const sx = r() * w, sy = r() * waterY * 0.78;
      const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 2.5 + i * 1.9));
      ctx.fillStyle = `rgba(225, 238, 255, ${(tw * 0.88).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(sx, sy, 0.6 + (i % 3) * 0.45, 0, Math.PI * 2); ctx.fill();
    }
    const mx = w * 0.82, my = waterY * 0.22, mr = u * 0.052;
    const mg = ctx.createRadialGradient(mx, my, mr * 0.3, mx, my, mr * 3.6);
    mg.addColorStop(0, "rgba(255, 248, 212, 0.38)"); mg.addColorStop(1, "rgba(180, 200, 255, 0)");
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, mr * 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff8dc"; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();

    const br = rng(0xB1D61995);
    ctx.fillStyle = "#0b1126";
    for (let i = 0; i < 24; i++) {
      const bw = w * (0.04 + br() * 0.045), bh = waterY * (0.24 + br() * 0.36);
      ctx.fillRect((i / 23) * w - bw * 0.4, waterY - bh, bw, bh);
    }

    const count = 16, slotW = w / count;
    const litPalette = ["#ffe28a", "#ffd066", "#fff4cc", "#9be2ff", "#ffba66"];
    const bldData = [];
    for (let i = 0; i < count; i++) {
      const bw = slotW * (0.78 + br() * 0.30), bh = waterY * (0.26 + br() * 0.48);
      const bx = i * slotW + (slotW - bw) * 0.5, by = waterY - bh;
      bldData.push({ bx, by, bw, bh });
      const bg = ctx.createLinearGradient(bx, by, bx + bw, waterY);
      bg.addColorStop(0, "#18223d"); bg.addColorStop(0.45, "#0d1428"); bg.addColorStop(1, "#060914");
      ctx.fillStyle = bg; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = "rgba(130, 168, 224, 0.26)"; ctx.fillRect(bx, by, bw, 1.5);

      if (bh > waterY * 0.56) {
        const spX = bx + bw * 0.5;
        ctx.strokeStyle = "#485878"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(spX, by); ctx.lineTo(spX, by - u * 0.065); ctx.stroke();
        const blink = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 3.8 + i));
        const lg = ctx.createRadialGradient(spX, by - u * 0.065, 0.5, spX, by - u * 0.065, u * 0.022);
        lg.addColorStop(0, `rgba(255, 68, 52, ${blink.toFixed(3)})`); lg.addColorStop(1, "rgba(255, 40, 30, 0)");
        ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(spX, by - u * 0.065, u * 0.022, 0, Math.PI * 2); ctx.fill();
      }
      const wCols = Math.max(3, Math.floor(bw / Math.max(7, u * 0.015)));
      const wRows = Math.max(4, Math.floor(bh / Math.max(9, u * 0.020)));
      const padX = bw * 0.14, padY = bh * 0.06, cellW = (bw - padX * 2) / wCols, cellH = (bh - padY * 2) / wRows;
      for (let wr = 0; wr < wRows; wr++) {
        for (let wc = 0; wc < wCols; wc++) {
          const hashV = ((i * 73 + wr * 31 + wc * 17) ^ Math.floor(t * 0.25 + (i + wr) * 0.7)) & 15;
          if (hashV < 9) {
            ctx.fillStyle = litPalette[(i + wr * 3 + wc) % litPalette.length];
            ctx.fillRect(bx + padX + wc * cellW + 1, by + padY + wr * cellH + 1, Math.max(2, cellW * 0.62), Math.max(2, cellH * 0.52));
          }
        }
      }
    }

    const wg = ctx.createLinearGradient(0, waterY, 0, h);
    wg.addColorStop(0, "#0b1530"); wg.addColorStop(1, "#03060f");
    ctx.fillStyle = wg; ctx.fillRect(0, waterY, w, h - waterY);
    for (let i = 0; i < bldData.length; i++) {
      const b = bldData[i];
      for (let strip = 0; strip < 14; strip++) {
        const sf = strip / 13;
        const ry = waterY + 3 + sf * (h - waterY - 4);
        const shift = Math.sin(t * 2.4 + strip * 0.9 + i) * u * (0.006 + sf * 0.014);
        ctx.fillStyle = `rgba(255, 214, 118, ${((1 - sf * 0.78) * 0.28).toFixed(3)})`;
        ctx.fillRect(b.bx + b.bw * 0.16 + shift, ry, b.bw * 0.68, Math.max(1.2, (h - waterY) / 28));
      }
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 6. HI-DEF STARFIELD, WARP DRIVE & FIREWORKS
  // =========================================================================
  const HD_STARS = (() => {
    const r = rng(0x5EED2026);
    const temps = [[182,214,255],[225,238,255],[255,255,255],[255,242,208],[255,216,168]];
    const out = [];
    for (let i = 0; i < 620; i++) {
      let x = r() * 2 - 1, y = r() * 2 - 1;
      if (Math.hypot(x, y) < 0.08) { const a = r() * Math.PI * 2; x = Math.cos(a) * 0.1; y = Math.sin(a) * 0.1; }
      out.push({ x, y, z0: r(), rgb: temps[i % temps.length], mag: 0.7 + r() * 0.6 });
    }
    return out;
  })();

  function drawHiDefStarfield(ctx, w, h, elapsed, palKey, density, isWarp) {
    const u = Math.min(w, h), cx = w * 0.5, cy = h * 0.5, sx = w * 0.54, sy = h * 0.54;
    const progress = ((elapsed % 1) + 1) % 1;
    const count = density === "low" ? 240 : density === "high" ? 600 : 420;

    const bg = ctx.createRadialGradient(cx, cy, u * 0.05, cx, cy, Math.max(w, h) * 0.8);
    bg.addColorStop(0, "#050914"); bg.addColorStop(0.55, "#02040a"); bg.addColorStop(1, "#000103");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const trail = isWarp ? 0.048 : 0.006;

    for (let i = 0; i < count; i++) {
      const st = HD_STARS[i];
      const rawZ = 1 - ((st.z0 + progress) % 1);
      const z = Math.max(0.012, rawZ);
      const px = cx + (st.x * sx) / z, py = cy + (st.y * sy) / z;
      if (px < -24 || px > w + 24 || py < -24 || py > h + 24) continue;
      const bright = clamp(1.15 - z * 1.05, 0.08, 1.0);
      const [cr, cg, cb] = st.rgb;
      if (isWarp) {
        const tz = Math.min(1, rawZ + trail);
        const tx = cx + (st.x * sx) / tz, ty = cy + (st.y * sy) / tz;
        const g = ctx.createLinearGradient(tx, ty, px, py);
        g.addColorStop(0, `rgba(${cr},${cg},${cb},0)`);
        g.addColorStop(0.65, `rgba(${cr},${cg},${cb},${(bright * 0.55).toFixed(3)})`);
        g.addColorStop(1, `rgba(255,255,255,${bright.toFixed(3)})`);
        ctx.strokeStyle = g; ctx.lineWidth = Math.max(1.0, (1 - z) * 3.4 * st.mag); ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(px, py); ctx.stroke();
      } else {
        const rad = Math.max(0.8, (1 - z) * 2.8 * st.mag * (u / 720));
        if (z < 0.42) {
          const halo = ctx.createRadialGradient(px, py, 0, px, py, rad * 3.6);
          halo.addColorStop(0, `rgba(255,255,255,${(bright * 0.92).toFixed(3)})`);
          halo.addColorStop(0.35, `rgba(${cr},${cg},${cb},${(bright * 0.36).toFixed(3)})`);
          halo.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
          ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(px, py, rad * 3.6, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.fillStyle = `rgba(${cr},${cg},${cb},${bright.toFixed(3)})`;
          ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  function drawHiDefFireworks(ctx, w, h, elapsed, palKey, density) {
    const t = elapsed * 1.1, u = Math.min(w, h);
    const waterY = h * 0.84;
    const sky = ctx.createLinearGradient(0, 0, 0, waterY);
    sky.addColorStop(0, "#02040d"); sky.addColorStop(0.75, "#070c22"); sky.addColorStop(1, "#0f1938");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, waterY);
    const sea = ctx.createLinearGradient(0, waterY, 0, h);
    sea.addColorStop(0, "#081228"); sea.addColorStop(1, "#02050c");
    ctx.fillStyle = sea; ctx.fillRect(0, waterY, w, h - waterY);

    const bursts = density === "low" ? 4 : density === "high" ? 8 : 6;
    const sparks = density === "low" ? 36 : 56;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (let b = 0; b < bursts; b++) {
      const period = 2.4 + (b % 3) * 0.55;
      const local = (t + b * 1.23) % period;
      const cycle = Math.floor((t + b * 1.23) / period);
      const r = rng((cycle * 7919 + b * 271 + 1995) >>> 0);
      const tx = (0.14 + r() * 0.72) * w, ty = (0.14 + r() * 0.40) * h;
      const hue = Math.floor(r() * 360);

      if (local < 0.58) {
        const f = local / 0.58, ry = waterY * (1 - f) + ty * f;
        const rg = ctx.createLinearGradient(tx, ry + u * 0.08, tx, ry);
        rg.addColorStop(0, "rgba(255, 190, 80, 0)"); rg.addColorStop(1, "rgba(255, 245, 200, 0.95)");
        ctx.strokeStyle = rg; ctx.lineWidth = Math.max(2, u * 0.004);
        ctx.beginPath(); ctx.moveTo(tx, ry + u * 0.08); ctx.lineTo(tx, ry); ctx.stroke();
      } else {
        const age = local - 0.58, dur = period - 0.58, fade = clamp(1 - age / dur, 0, 1);
        if (age < 0.4) {
          const fa = (1 - age / 0.4) * 0.44;
          const fg = ctx.createRadialGradient(tx, ty, 0, tx, ty, u * 0.26);
          fg.addColorStop(0, `hsla(${hue}, 95%, 80%, ${fa.toFixed(3)})`);
          fg.addColorStop(1, `hsla(${hue}, 95%, 55%, 0)`);
          ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(tx, ty, u * 0.26, 0, Math.PI * 2); ctx.fill();
        }
        // Shimmering water reflection of burst color
        const refG = ctx.createRadialGradient(tx, waterY + (h - waterY) * 0.45, 2, tx, waterY + (h - waterY) * 0.45, u * 0.22);
        refG.addColorStop(0, `hsla(${hue}, 95%, 65%, ${(fade * 0.24).toFixed(3)})`);
        refG.addColorStop(1, `hsla(${hue}, 95%, 50%, 0)`);
        ctx.fillStyle = refG;
        ctx.beginPath(); ctx.ellipse(tx, waterY + (h - waterY) * 0.45, u * 0.22, (h - waterY) * 0.42, 0, 0, Math.PI * 2); ctx.fill();

        for (let s = 0; s < sparks; s++) {
          const ang = (s / sparks) * Math.PI * 2 + (r() - 0.5) * 0.16;
          const spd = (0.12 + r() * 0.22) * u;
          const drag = 1 - Math.exp(-age * 2.1);
          const prevDrag = 1 - Math.exp(-Math.max(0, age - 0.09) * 2.1);
          const sx = tx + Math.cos(ang) * spd * drag, sy = ty + Math.sin(ang) * spd * drag + age * age * u * 0.11;
          const px = tx + Math.cos(ang) * spd * prevDrag, py = ty + Math.sin(ang) * spd * prevDrag + Math.max(0, age - 0.09) ** 2 * u * 0.11;
          const spHue = (hue + (s % 3) * 24) % 360;
          ctx.strokeStyle = `hsla(${spHue}, 98%, ${Math.round(58 + fade * 34)}%, ${(fade * 0.88).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.3, (1.2 + fade * 1.8) * (u / 720)); ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(sx, sy); ctx.stroke();
          ctx.fillStyle = `rgba(255, 255, 240, ${(fade * 0.95).toFixed(3)})`;
          ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.1, fade * 2.2), 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 7. HI-DEF FLYING APPLES (3D glossy backlit rainbow glass Apple emblems in deep cosmos)
  // =========================================================================
  const HD_APPLES = (() => {
    const r = rng(0xA991E2026);
    const out = [];
    for (let i = 0; i < 64; i++) {
      let x = r() * 2 - 1, y = r() * 2 - 1;
      if (Math.hypot(x, y) < 0.14) { const a = r() * Math.PI * 2; x = Math.cos(a) * 0.18; y = Math.sin(a) * 0.18; }
      out.push({ x, y, z0: r(), rot: (r() - 0.5) * 0.4 });
    }
    return out;
  })();

  function traceAppleSilhouette(ctx, s) {
    // Classic 1977–1998 Rob Janoff Apple emblem silhouette
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.52);
    ctx.bezierCurveTo(s * 0.30, -s * 0.68, s * 0.72, -s * 0.44, s * 0.70, -s * 0.04);
    // Iconic bite cutout on right flank
    ctx.bezierCurveTo(s * 0.50, -s * 0.02, s * 0.48, s * 0.32, s * 0.68, s * 0.38);
    ctx.bezierCurveTo(s * 0.58, s * 0.70, s * 0.36, s * 0.86, s * 0.16, s * 0.78);
    ctx.bezierCurveTo(s * 0.06, s * 0.74, -s * 0.06, s * 0.74, -s * 0.16, s * 0.78);
    ctx.bezierCurveTo(-s * 0.38, s * 0.86, -s * 0.64, s * 0.64, -s * 0.72, s * 0.18);
    ctx.bezierCurveTo(-s * 0.78, -s * 0.32, -s * 0.44, -s * 0.68, 0, -s * 0.52);
    ctx.closePath();
  }

  function drawHiDefApples(ctx, w, h, elapsed, palKey, density) {
    const cx = w * 0.5, cy = h * 0.5, sx = w * 0.52, sy = h * 0.52;
    const progress = ((elapsed % 1) + 1) % 1;
    const count = density === "low" ? 24 : density === "high" ? 64 : 44;

    const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
    bg.addColorStop(0.0, "#0b142c"); bg.addColorStop(0.55, "#040814"); bg.addColorStop(1.0, "#010208");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Painter's depth order (far -> near)
    const items = [];
    for (let i = 0; i < count; i++) {
      const a = HD_APPLES[i];
      const z = Math.max(0.04, 1 - ((a.z0 + progress) % 1));
      items.push({ a, z });
    }
    items.sort((p, q) => q.z - p.z);

    const stripes = ["#61bb46", "#fdb827", "#f5821f", "#e03a3e", "#963d97", "#009ddc"];
    for (let i = 0; i < items.length; i++) {
      const { a, z } = items[i];
      const p = 1 / z;
      const px = cx + a.x * sx * p, py = cy + a.y * sy * p;
      const rad = Math.max(6, Math.min(w, h) * 0.036 * p);
      if (px + rad * 1.5 < 0 || px - rad * 1.5 > w || py + rad * 1.5 < 0 || py - rad * 1.5 > h) continue;

      const alpha = clamp((1 - z) * 1.65, 0.08, 1.0);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(px, py);
      ctx.rotate(a.rot * (1 - z));

      // Subtle glossy backlight halo
      const halo = ctx.createRadialGradient(0, 0, rad * 0.2, 0, 0, rad * 1.35);
      halo.addColorStop(0, "rgba(180, 224, 255, 0.24)"); halo.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, rad * 1.35, 0, Math.PI * 2); ctx.fill();

      // Leaf above stem
      ctx.fillStyle = "#61bb46";
      ctx.beginPath();
      ctx.moveTo(rad * 0.04, -rad * 0.58);
      ctx.quadraticCurveTo(rad * 0.08, -rad * 0.96, rad * 0.40, -rad * 0.98);
      ctx.quadraticCurveTo(rad * 0.36, -rad * 0.62, rad * 0.04, -rad * 0.58);
      ctx.fill();

      // Clip & draw 6 classic rainbow enamel stripes + glossy 3D glass highlight!
      ctx.save();
      traceAppleSilhouette(ctx, rad);
      ctx.clip();
      const top = -rad * 0.65, bh = rad * 1.50;
      for (let st = 0; st < 6; st++) {
        ctx.fillStyle = stripes[st];
        ctx.fillRect(-rad, top + (st / 6) * bh, rad * 2, bh / 6 + 1);
      }
      // Curved 3D Aqua specular sheen + bottom dark curvature
      const gloss = ctx.createLinearGradient(-rad * 0.6, -rad * 0.7, rad * 0.5, rad * 0.8);
      gloss.addColorStop(0.0, "rgba(255,255,255,0.52)");
      gloss.addColorStop(0.35, "rgba(255,255,255,0.12)");
      gloss.addColorStop(0.70, "rgba(0,0,0,0.06)");
      gloss.addColorStop(1.0, "rgba(0,0,0,0.45)");
      ctx.fillStyle = gloss; ctx.fillRect(-rad, -rad, rad * 2, rad * 2);
      ctx.restore();

      traceAppleSilhouette(ctx, rad);
      ctx.strokeStyle = "rgba(255,255,255,0.36)";
      ctx.lineWidth = Math.max(0.8, rad * 0.04);
      ctx.stroke();
      ctx.restore();
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 8. HI-DEF MYSTIFY YOUR MIND (luminous additive neon silk polygon ribbons)
  // =========================================================================
  function drawHiDefMystify(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 1.25;
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
    bg.addColorStop(0, "#070b1a"); bg.addColorStop(1, "#010207");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const bounce = (v) => { const m = ((v % 2) + 2) % 2; return m > 1 ? 2 - m : m; };
    const polys = [
      { hue0: 192, hueRate: 14, seeds: [[0.13, 0.27, 0.31, 0.43], [0.71, 0.19, -0.37, 0.29], [0.83, 0.77, -0.27, -0.41], [0.22, 0.81, 0.41, -0.33]] },
      { hue0: 318, hueRate: 19, seeds: [[0.62, 0.12, -0.29, 0.44], [0.18, 0.64, 0.39, -0.28], [0.88, 0.42, -0.35, -0.31], [0.44, 0.88, 0.28, -0.37]] }
    ];
    const trails = 16;
    for (let p = 0; p < polys.length; p++) {
      const poly = polys[p];
      const baseHue = (poly.hue0 + t * poly.hueRate) % 360;
      for (let tr = trails - 1; tr >= 0; tr--) {
        const tt = t - tr * 0.042;
        const f = 1 - tr / trails;
        const pts = poly.seeds.map(s => [
          bounce(s[0] + tt * s[2]) * w,
          bounce(s[1] + tt * s[3]) * h
        ]);
        const hue = (baseHue + tr * 3.5) % 360;

        // Soft outer luminous neon aura
        ctx.strokeStyle = `hsla(${hue}, 96%, 62%, ${(f * f * 0.16).toFixed(3)})`;
        ctx.lineWidth = Math.max(4, Math.min(w, h) * 0.012 * f);
        ctx.lineJoin = "round";
        ctx.beginPath();
        pts.forEach((pt, i) => i === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1]));
        ctx.closePath(); ctx.stroke();

        // Crisp glowing silk filament core
        ctx.strokeStyle = `hsla(${hue}, 100%, ${Math.round(56 + f * 38)}%, ${(f * 0.86).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, Math.min(w, h) * 0.0028 * (0.4 + f * 0.8));
        ctx.stroke();
      }
    }
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 9. HI-DEF LIGHTNING STORM (per-pixel FBM thunderhead clouds + volumetric branching bolts)
  // =========================================================================
  const stormCache = { key: "", canvas: null };
  function buildStormBackdrop(w, h) {
    const rw = Math.min(560, Math.max(360, Math.round(w * 0.5)));
    const rh = Math.max(200, Math.round((rw * h) / Math.max(1, w)));
    const key = `${rw}x${rh}`;
    if (stormCache.key === key && stormCache.canvas) return stormCache.canvas;
    const c = createLayerCanvas(rw, rh);
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(rw, rh);
    const d = img.data;
    for (let y = 0; y < rh; y++) {
      const ny = y / rh;
      for (let x = 0; x < rw; x++) {
        const nx = x / rw;
        // Turbulent brooding thunderhead FBM clouds in upper 68%
        const cloud = fbm(nx * 4.8 + 1.3, ny * 3.8 + 0.5, 5);
        const ridge = ridgedFbm(nx * 7.5 + 3.2, ny * 6.0, 3);
        const cEnv = smoothstep(0.76, 0.14, ny);
        let R = 7 + cloud * 22 * cEnv + ridge * 10 * cEnv;
        let G = 10 + cloud * 26 * cEnv + ridge * 14 * cEnv;
        let B = 22 + cloud * 48 * cEnv + ridge * 24 * cEnv;
        // Layered dark alpine ridge silhouette at bottom
        const m1 = 0.74 + (fbm(nx * 5.2 + 2.1, 0.8, 4) - 0.5) * 0.18;
        const m2 = 0.83 + (fbm(nx * 8.4 + 6.7, 1.4, 3) - 0.5) * 0.12;
        if (ny > m1) { R = 8; G = 10; B = 18; }
        if (ny > m2) { R = 4; G = 5; B = 10; }
        const idx = (y * rw + x) * 4;
        d[idx] = clamp(Math.round(R), 0, 255);
        d[idx + 1] = clamp(Math.round(G), 0, 255);
        d[idx + 2] = clamp(Math.round(B), 0, 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    stormCache.key = key; stormCache.canvas = c;
    return c;
  }

  function drawHiDefLightning(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 1.15, u = Math.min(w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(buildStormBackdrop(w, h), 0, 0, w, h);

    // 2 staggered volumetric thunderstorm discharges (vivid luminous sky illumination & jagged plasma forks)
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let b = 0; b < 2; b++) {
      const period = 1.9 + b * 0.7;
      const local = (t + b * 0.95) % period;
      const cycle = Math.floor((t + b * 0.95) / period);
      if (local > 0.95) continue;
      const flicker = Math.exp(-local * 2.2) * (0.72 + 0.28 * Math.sin(local * 58.0));
      const r = rng((cycle * 9187 + b * 541 + 1995) >>> 0);
      const bx0 = w * (0.20 + r() * 0.60), by0 = h * (0.04 + r() * 0.08);

      // Electric violet-cyan cloud scatter illumination burst!
      const glow = ctx.createRadialGradient(bx0, by0 + h * 0.14, 4, bx0, by0 + h * 0.20, u * 0.72);
      glow.addColorStop(0, `rgba(205, 224, 255, ${(flicker * 0.76).toFixed(3)})`);
      glow.addColorStop(0.45, `rgba(116, 134, 240, ${(flicker * 0.34).toFixed(3)})`);
      glow.addColorStop(1, "rgba(40, 48, 120, 0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);

      // Recursive jagged forked bolt
      const drawBolt = (x, y, ang, len, thick, depth) => {
        if (depth <= 0 || len < 14) return;
        const steps = 8;
        const pts = [[x, y]];
        let cx = x, cy = y;
        for (let s = 1; s <= steps; s++) {
          const jitter = (r() - 0.5) * len * 0.28;
          cx += Math.cos(ang) * (len / steps) + Math.cos(ang + 1.57) * jitter;
          cy += Math.sin(ang) * (len / steps) + Math.sin(ang + 1.57) * jitter;
          pts.push([cx, cy]);
          if (depth > 1 && s > 2 && s < steps - 1 && r() > 0.58) {
            drawBolt(cx, cy, ang + (r() > 0.5 ? 0.55 : -0.55) + (r() - 0.5) * 0.3, len * 0.56, thick * 0.55, depth - 1);
          }
        }
        // Outer violet plasma corona + crisp white-blue core
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.strokeStyle = `rgba(136, 174, 255, ${(flicker * 0.42).toFixed(3)})`;
        ctx.lineWidth = thick * 4.2;
        ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();

        ctx.strokeStyle = `rgba(240, 248, 255, ${(flicker * 0.98).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.2, thick);
        ctx.stroke();
      };
      drawBolt(bx0, by0, Math.PI * 0.5 + (r() - 0.5) * 0.25, h * 0.78, Math.max(2.6, u * 0.005), 3);
    }
    ctx.restore();

    // Fine driving windblown rain streaks
    ctx.strokeStyle = "rgba(182, 210, 244, 0.16)";
    ctx.lineWidth = 1;
    const rr = rng(0x5708A1);
    ctx.beginPath();
    for (let i = 0; i < 90; i++) {
      const rx = ((rr() * w + t * 180) % (w + 60)) - 30;
      const ry = ((rr() * h + t * 540) % (h + 60)) - 30;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 8, ry + 26);
    }
    ctx.stroke();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 10. HI-DEF SNOWFALL (alpine twilight pine forest + warm cabin + 3-depth bokeh snow)
  // =========================================================================
  function drawHiDefSnowfall(ctx, w, h, elapsed, palKey, density) {
    const t = elapsed * 0.85, u = Math.min(w, h);
    const dMul = density === "low" ? 0.6 : density === "high" ? 1.35 : 1.0;

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0.0, "#050b1c"); sky.addColorStop(0.50, "#102244"); sky.addColorStop(0.82, "#1c345a"); sky.addColorStop(1.0, "#0c182c");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

    // Pale moon halo behind misty winter haze
    const mx = w * 0.76, my = h * 0.22;
    const mg = ctx.createRadialGradient(mx, my, u * 0.015, mx, my, u * 0.34);
    mg.addColorStop(0, "rgba(232, 244, 255, 0.78)"); mg.addColorStop(0.25, "rgba(156, 198, 245, 0.28)"); mg.addColorStop(1, "rgba(60, 100, 160, 0)");
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, u * 0.34, 0, Math.PI * 2); ctx.fill();

    // Distant snow-draped alpine ridge
    ctx.fillStyle = "#162a4a";
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= 40; x++) {
      const f = x / 40;
      ctx.lineTo(f * w, h * (0.64 + Math.sin(f * 5.2 + 1.1) * 0.06 + (fbm(f * 6.0, 1.5, 3) - 0.5) * 0.14));
    }
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();

    // Rolling snow-covered foreground hills
    const hillG = ctx.createLinearGradient(0, h * 0.74, 0, h);
    hillG.addColorStop(0, "#b8d2ea"); hillG.addColorStop(0.45, "#7c9ec2"); hillG.addColorStop(1, "#385272");
    ctx.fillStyle = hillG;
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= 32; x++) {
      const f = x / 32;
      ctx.lineTo(f * w, h * (0.82 + Math.sin(f * 4.4 + 0.5) * 0.035));
    }
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();

    // Layered pine tree silhouettes with snow-dusted boughs
    const pr = rng(0x540F2026);
    for (let i = 0; i < 24; i++) {
      const tx = (i / 23) * w + (pr() - 0.5) * w * 0.03;
      const th = h * (0.14 + pr() * 0.18);
      const ty = h * (0.85 + Math.sin((tx / w) * 4.4 + 0.5) * 0.03);
      const tw = th * 0.36;
      ctx.fillStyle = i % 3 === 0 ? "#0a182c" : "#11243e";
      for (let tier = 0; tier < 4; tier++) {
        const yTop = ty - th * (0.42 + tier * 0.20);
        const yBot = ty - th * (0.04 + tier * 0.18);
        const wT = tw * (1.0 - tier * 0.20);
        ctx.beginPath(); ctx.moveTo(tx, yTop); ctx.lineTo(tx - wT, yBot); ctx.lineTo(tx + wT, yBot); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "rgba(218, 236, 255, 0.34)";
        ctx.beginPath(); ctx.moveTo(tx, yTop); ctx.lineTo(tx - wT * 0.72, yTop + (yBot - yTop) * 0.38); ctx.lineTo(tx + wT * 0.72, yTop + (yBot - yTop) * 0.38); ctx.closePath(); ctx.fill();
        ctx.fillStyle = i % 3 === 0 ? "#0a182c" : "#11243e";
      }
    }

    // Warm cozy glowing amber cabin window nestled in the valley
    const cx = w * 0.34, cy = h * 0.81;
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, u * 0.12);
    cg.addColorStop(0, "rgba(255, 198, 96, 0.65)"); cg.addColorStop(1, "rgba(255, 150, 40, 0)");
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(cx, cy, u * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#141a24"; ctx.fillRect(cx - u * 0.024, cy - u * 0.016, u * 0.048, u * 0.032);
    ctx.fillStyle = "#ffd674"; ctx.fillRect(cx - u * 0.012, cy - u * 0.008, u * 0.010, u * 0.011);
    ctx.fillRect(cx + u * 0.003, cy - u * 0.008, u * 0.010, u * 0.011);

    // 3-depth soft bokeh snow particles drifting smoothly in wind
    const sr = rng(0x540B0CE4);
    const total = Math.round(180 * dMul);
    for (let i = 0; i < total; i++) {
      const layer = i < total * 0.55 ? 0 : i < total * 0.85 ? 1 : 2;
      const spd = layer === 0 ? 0.06 : layer === 1 ? 0.11 : 0.19;
      const x0 = sr(), y0 = sr(), ph = sr() * Math.PI * 2;
      const fx = (((x0 + t * (0.02 + layer * 0.018) + Math.sin(t * 1.1 + ph) * (0.014 + layer * 0.008)) % 1.08) + 1.08) % 1.08 - 0.04;
      const fy = ((y0 + t * spd) % 1.08) - 0.04;
      const rad = u * (layer === 0 ? 0.0022 : layer === 1 ? 0.0046 : 0.011);
      const px = fx * w, py = fy * h;
      if (layer === 2) {
        const bg2 = ctx.createRadialGradient(px, py, 0, px, py, rad);
        bg2.addColorStop(0, "rgba(255, 255, 255, 0.58)"); bg2.addColorStop(0.55, "rgba(220, 238, 255, 0.28)"); bg2.addColorStop(1, "rgba(220, 238, 255, 0)");
        ctx.fillStyle = bg2; ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = layer === 0 ? "rgba(204, 226, 250, 0.54)" : "rgba(244, 250, 255, 0.86)";
        ctx.beginPath(); ctx.arc(px, py, Math.max(1.0, rad), 0, Math.PI * 2); ctx.fill();
      }
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 11. HI-DEF STORM RAIN & HARD RAIN (nocturnal reflection pond + rain splashes)
  // =========================================================================
  function drawHiDefStormRain(ctx, w, h, elapsed, palKey, density) {
    const t = elapsed * 1.25, u = Math.min(w, h);
    const dMul = density === "low" ? 0.65 : density === "high" ? 1.35 : 1.0;

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, "#050c18"); bg.addColorStop(0.45, "#0a1c30"); bg.addColorStop(1.0, "#040d18");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Reflected distant city streetlamp ambient color pools in dark wet surface (smooth scaled radial fade — zero clipped edges!)
    const pools = [[0.22, 0.56, "255,186,84"], [0.54, 0.48, "84,196,245"], [0.80, 0.60, "245,112,148"]];
    for (const [px, py, rgb] of pools) {
      ctx.save();
      ctx.translate(w * px, h * py);
      ctx.scale(1, 0.48);
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, u * 0.42);
      g.addColorStop(0, `rgba(${rgb}, 0.16)`); g.addColorStop(0.55, `rgba(${rgb}, 0.06)`); g.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, u * 0.42, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Perspective expanding silver water-drop ripple rings on pond surface!
    const ripples = Math.round(32 * dMul);
    for (let i = 0; i < ripples; i++) {
      const period = 1.6 + (i % 5) * 0.32;
      const age = ((t + i * 0.41) % period) / period;
      const cycle = Math.floor((t + i * 0.41) / period);
      const r = rng((cycle * 4099 + i * 193) >>> 0);
      const rx = (0.06 + r() * 0.88) * w;
      const ry = (0.28 + r() * 0.68) * h;
      const persp = 0.4 + ((ry / h) - 0.25) * 0.85;
      const maxR = u * (0.045 + persp * 0.065);
      const fade = (1 - age) * (1 - age);

      for (let ring = 0; ring < 2; ring++) {
        const ra = clamp(age - ring * 0.18, 0, 1);
        if (ra <= 0.01) continue;
        const rad = ra * maxR;
        ctx.strokeStyle = `rgba(182, 228, 255, ${(fade * (ring === 0 ? 0.62 : 0.32)).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.8, (1.8 - ra) * persp);
        ctx.beginPath(); ctx.ellipse(rx, ry, rad, rad * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
      }
      // Bright impact crown splash droplet at start
      if (age < 0.14) {
        const sh = (1 - age / 0.14) * u * 0.018 * persp;
        ctx.fillStyle = "rgba(232, 248, 255, 0.85)";
        ctx.beginPath(); ctx.arc(rx, ry - sh, Math.max(1.2, persp * 1.8), 0, Math.PI * 2); ctx.fill();
      }
    }

    // Slanted backlit silver falling rain streaks
    const rr = rng(0x7A145708);
    ctx.strokeStyle = "rgba(188, 224, 255, 0.28)";
    ctx.lineWidth = Math.max(1, u * 0.0016);
    ctx.beginPath();
    for (let i = 0; i < Math.round(130 * dMul); i++) {
      const rx = ((rr() * w - t * 140) % (w + 80) + w + 80) % (w + 80) - 40;
      const ry = ((rr() * h + t * 680) % (h + 80)) - 40;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 9, ry + 34);
    }
    ctx.stroke();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 12. HI-DEF PLUS! 95 SPACE (cached Hubble emission nebula + 3D Phong Saturn & rings)
  // =========================================================================
  const spaceCache = { key: "", canvas: null };
  function buildHubbleSpaceBackdrop(w, h) {
    const rw = Math.min(600, Math.max(380, Math.round(w * 0.55)));
    const rh = Math.max(210, Math.round((rw * h) / Math.max(1, w)));
    const key = `${rw}x${rh}`;
    if (spaceCache.key === key && spaceCache.canvas) return spaceCache.canvas;
    const c = createLayerCanvas(rw, rh);
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(rw, rh);
    const d = img.data;
    for (let y = 0; y < rh; y++) {
      const ny = y / rh;
      for (let x = 0; x < rw; x++) {
        const nx = x / rw;
        const wx = nx * 3.4 + fbm(nx * 2.5, ny * 2.5, 3) * 0.9;
        const wy = ny * 3.4 + fbm(nx * 2.5 + 4.1, ny * 2.5 + 2.3, 3) * 0.9;
        const neb1 = smoothstep(0.36, 0.80, fbm(wx, wy, 5));
        const neb2 = smoothstep(0.42, 0.84, ridgedFbm(wx * 1.4 + 2.0, wy * 1.4, 4));
        const diag = Math.exp(-Math.pow((ny - 0.58 + (nx - 0.5) * 0.45) * 2.5, 2));
        const R = 3 + neb1 * 62 * diag + neb2 * 96 * diag;
        const G = 5 + neb1 * 48 * diag + neb2 * 38 * diag;
        const B = 14 + neb1 * 112 * diag + neb2 * 82 * diag;
        const idx = (y * rw + x) * 4;
        d[idx] = clamp(Math.round(R), 0, 255);
        d[idx + 1] = clamp(Math.round(G), 0, 255);
        d[idx + 2] = clamp(Math.round(B), 0, 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // Crisp multi-temperature starfield baked into nebula layer
    const r = rng(0x910595);
    const cols = ["#ffffff", "#cce0ff", "#ffe8c2", "#a8ccff", "#ffd0a8"];
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.globalAlpha = 0.35 + r() * 0.65;
      const sx = r() * rw, sy = r() * rh, sr = 0.5 + Math.pow(r(), 3) * 1.8;
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    spaceCache.key = key; spaceCache.canvas = c;
    return c;
  }

  function drawHiDefPlusSpace(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.65, u = Math.min(w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(buildHubbleSpaceBackdrop(w, h), 0, 0, w, h);

    // 3D Banded Saturn with crisp rear/front translucent Cassini rings!
    const px = w * 0.54 + Math.sin(t * 0.25) * w * 0.03;
    const py = h * 0.48 + Math.cos(t * 0.20) * h * 0.025;
    const pr = u * 0.175;
    const tilt = -0.34;

    const drawRingHalf = (isFront) => {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(tilt);
      ctx.scale(1, 0.30);
      const start = isFront ? 0 : Math.PI;
      const end = isFront ? Math.PI : Math.PI * 2;
      const bands = [
        { r: pr * 1.44, lw: pr * 0.16, col: "rgba(182, 162, 128, 0.46)" },
        { r: pr * 1.66, lw: pr * 0.22, col: "rgba(232, 212, 168, 0.78)" },
        { r: pr * 1.94, lw: pr * 0.14, col: "rgba(198, 178, 140, 0.62)" },
        { r: pr * 2.12, lw: pr * 0.08, col: "rgba(154, 140, 118, 0.34)" }
      ];
      for (const b of bands) {
        ctx.strokeStyle = b.col;
        ctx.lineWidth = b.lw;
        ctx.beginPath(); ctx.arc(0, 0, b.r, start, end); ctx.stroke();
      }
      ctx.restore();
    };

    // 1. Rear ring arc behind Saturn
    drawRingHalf(false);

    // 2. 3D Banded Phong-shaded Saturn sphere
    ctx.save();
    ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.clip();
    ctx.save();
    ctx.translate(px, py); ctx.rotate(tilt);
    const bandG = ctx.createLinearGradient(0, -pr, 0, pr);
    bandG.addColorStop(0.0, "#7c7258"); bandG.addColorStop(0.18, "#d4c094");
    bandG.addColorStop(0.32, "#e8d6a8"); bandG.addColorStop(0.46, "#c2a270");
    bandG.addColorStop(0.58, "#f0dfba"); bandG.addColorStop(0.76, "#b49668");
    bandG.addColorStop(1.0, "#6c5d46");
    ctx.fillStyle = bandG; ctx.fillRect(-pr, -pr, pr * 2, pr * 2);
    ctx.restore();
    // 3D spherical terminator shadow from upper-left sun
    const lit = ctx.createRadialGradient(px - pr * 0.36, py - pr * 0.34, pr * 0.1, px, py, pr * 1.15);
    lit.addColorStop(0.0, "rgba(255, 250, 232, 0.24)");
    lit.addColorStop(0.55, "rgba(0, 0, 0, 0.06)");
    lit.addColorStop(0.84, "rgba(4, 6, 16, 0.72)");
    lit.addColorStop(1.0, "rgba(2, 4, 12, 0.94)");
    ctx.fillStyle = lit; ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    ctx.restore();

    // 3. Front ring arc crossing in front of Saturn
    drawRingHalf(true);

    // Orbiting icy moons & twinkling distant shuttle beacon
    for (let m = 0; m < 3; m++) {
      const ang = t * (0.45 + m * 0.22) + m * 2.3;
      const mx = px + Math.cos(ang) * pr * (2.5 + m * 0.45);
      const my = py + Math.sin(ang) * pr * (0.65 + m * 0.18);
      const mr = u * (0.011 - m * 0.002);
      const mg = ctx.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, 0, mx, my, mr);
      mg.addColorStop(0, "#eef4fc"); mg.addColorStop(0.7, "#8a9cb4"); mg.addColorStop(1, "#182030");
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 13. HI-DEF PLUS! 95 NATURE (cached FBM snow-capped alpine alpenglow + mirror lake)
  // =========================================================================
  const natureCache = { key: "", canvas: null };
  function buildAlpineNatureBackdrop(w, h) {
    const rw = Math.min(640, Math.max(400, Math.round(w * 0.56)));
    const rh = Math.max(225, Math.round((rw * h) / Math.max(1, w)));
    const key = `${rw}x${rh}`;
    if (natureCache.key === key && natureCache.canvas) return natureCache.canvas;
    const c = createLayerCanvas(rw, rh);
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(rw, rh);
    const d = img.data;
    const lakeY = Math.round(rh * 0.62);

    // Precompute mountain ridge heights across x
    const mFar = new Float32Array(rw), mMid = new Float32Array(rw), mNear = new Float32Array(rw);
    for (let x = 0; x < rw; x++) {
      const nx = x / rw;
      mFar[x] = 0.22 + (1 - ridgedFbm(nx * 3.8 + 1.4, 0.7, 5)) * 0.34;
      mMid[x] = 0.34 + (1 - ridgedFbm(nx * 5.2 + 5.1, 1.8, 4)) * 0.26;
      mNear[x] = 0.50 + (fbm(nx * 9.0 + 2.2, 3.1, 3) - 0.5) * 0.14;
    }

    for (let y = 0; y < lakeY; y++) {
      const ny = y / lakeY;
      for (let x = 0; x < rw; x++) {
        const nx = x / rw;
        // Golden alpine twilight sky
        let R = 28 + Math.pow(ny, 1.2) * 212;
        let G = 44 + Math.pow(ny, 1.45) * 116;
        let B = 104 + Math.sin(ny * Math.PI) * 58;
        const sunD = Math.hypot((nx - 0.32) * (rw / rh), (ny - 0.76) * 0.62);
        const sg = Math.exp(-sunD * 3.2);
        R += sg * 92; G += sg * 54; B += sg * 12;

        // Soft glowing pink-gold wispy clouds
        const cl = smoothstep(0.52, 0.76, fbm(nx * 4.5 + 1.0, ny * 5.2, 4)) * smoothstep(0.85, 0.20, ny);
        if (cl > 0.01) {
          R = R * (1 - cl * 0.6) + 252 * cl * 0.6;
          G = G * (1 - cl * 0.6) + 188 * cl * 0.6;
          B = B * (1 - cl * 0.6) + 158 * cl * 0.6;
        }

        const fy = y / rh;
        // Far snow-capped jagged granite peaks lit with warm sunset alpenglow!
        if (fy > mFar[x]) {
          const slope = (mFar[Math.min(rw - 1, x + 1)] - mFar[Math.max(0, x - 1)]) * rw * 0.5;
          const lit = clamp(0.55 - slope * 0.85, 0.12, 1.0);
          const snow = smoothstep(0.46, 0.32, fy + (fbm(nx * 18, fy * 18, 3) - 0.5) * 0.08);
          let mR = (68 + snow * 172) * (0.45 + lit * 0.65);
          let mG = (66 + snow * 142) * (0.42 + lit * 0.58);
          let mB = (94 + snow * 128) * (0.50 + lit * 0.50);
          // Warm sunset alpenglow on sunlit rock/snow faces
          mR += lit * 44; mG += lit * 16;
          R = mR; G = mG; B = mB;
        }
        // Midground forested purple-indigo ridge
        if (fy > mMid[x]) {
          const tex = 0.78 + 0.22 * fbm(nx * 24, fy * 24, 2);
          R = 36 * tex; G = 40 * tex; B = 64 * tex;
        }
        // Foreground dark pine forest edge
        if (fy > mNear[x]) {
          const pine = (hash2(x, Math.floor(fy * 60)) - 0.5) * 14;
          R = 14 + pine * 0.4; G = 24 + pine * 0.6; B = 32 + pine * 0.5;
        }

        const idx = (y * rw + x) * 4;
        d[idx] = clamp(Math.round(R), 0, 255);
        d[idx + 1] = clamp(Math.round(G), 0, 255);
        d[idx + 2] = clamp(Math.round(B), 0, 255);
        d[idx + 3] = 255;
      }
    }
    // Mirror alpine sky & snow peaks into calm twilight lake below!
    for (let y = lakeY; y < rh; y++) {
      const dy = y - lakeY;
      const srcY = clamp(lakeY - 1 - Math.round(dy * 1.15), 0, lakeY - 1);
      const f = dy / Math.max(1, rh - lakeY);
      for (let x = 0; x < rw; x++) {
        const wob = Math.round(Math.sin(dy * 0.55 + x * 0.08) * (1.0 + f * 3.5));
        const sx = clamp(x + wob, 0, rw - 1);
        const sIdx = (srcY * rw + sx) * 4;
        const idx = (y * rw + x) * 4;
        const dim = 0.72 - f * 0.24;
        d[idx] = Math.round(d[sIdx] * dim * 0.92);
        d[idx + 1] = Math.round(d[sIdx + 1] * dim * 0.96);
        d[idx + 2] = Math.round(d[sIdx + 2] * dim * 1.08 + 8);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    natureCache.key = key; natureCache.canvas = c;
    return c;
  }

  function drawHiDefPlusNature(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.8, u = Math.min(w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(buildAlpineNatureBackdrop(w, h), 0, 0, w, h);

    // Gentle animated shimmering lake reflection ripples + drifting golden autumn leaves
    const lakeY = h * 0.62;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 28; i++) {
      const f = i / 27;
      const ry = lakeY + 4 + Math.pow(f, 1.35) * (h - lakeY - 8);
      const rx = w * 0.32 + Math.sin(t * 1.4 + i * 1.3) * u * 0.06;
      const rw = u * (0.04 + f * 0.16) * (0.7 + 0.3 * Math.sin(t * 2.1 + i));
      ctx.fillStyle = `rgba(255, 206, 134, ${(0.22 * (1 - f * 0.55)).toFixed(3)})`;
      ctx.fillRect(rx - rw * 0.5, ry, rw, Math.max(1.0, f * 2.2));
    }
    ctx.restore();

    // Distant V-formation of soaring birds across the alpenglow sky
    ctx.strokeStyle = "rgba(38, 28, 42, 0.72)";
    ctx.lineWidth = Math.max(1.2, u * 0.0022);
    for (let b = 0; b < 6; b++) {
      const bx = (((t * 0.045 + 0.18 - b * 0.025) % 1.2) + 1.2) % 1.2 * w - w * 0.1;
      const by = h * (0.24 + Math.abs(b - 2.5) * 0.022) + Math.sin(t * 2.0 + b) * u * 0.008;
      const wg = Math.sin(t * 6.0 + b * 1.3) * u * 0.009;
      ctx.beginPath(); ctx.moveTo(bx - u * 0.014, by - wg); ctx.quadraticCurveTo(bx, by - u * 0.005, bx + u * 0.014, by - wg); ctx.stroke();
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 14. HI-DEF PLUS! 95 GOLDEN ERA (Art Deco brushed gold & obsidian Chrysler skyline + volumetric spotlights)
  // =========================================================================
  function drawHiDefPlusGolden(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.9, u = Math.min(w, h);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, "#08070a"); bg.addColorStop(0.58, "#1b1410"); bg.addColorStop(1.0, "#2c1e0e");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Opulent Art Deco radial sunburst filigree behind skyline
    const cx = w * 0.5, cy = h * 0.86;
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 24; i++) {
      const a = -Math.PI + (i / 23) * Math.PI + Math.sin(t * 0.3) * 0.03;
      const rayG = ctx.createLinearGradient(cx, cy, cx + Math.cos(a) * w * 0.75, cy + Math.sin(a) * h * 0.95);
      rayG.addColorStop(0, "rgba(255, 206, 92, 0.22)"); rayG.addColorStop(0.55, "rgba(214, 156, 48, 0.06)"); rayG.addColorStop(1, "rgba(214, 156, 48, 0)");
      ctx.fillStyle = rayG;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a - 0.025) * w, cy + Math.sin(a - 0.025) * w);
      ctx.lineTo(cx + Math.cos(a + 0.025) * w, cy + Math.sin(a + 0.025) * w);
      ctx.closePath(); ctx.fill();
    }
    // Dramatic sweeping Hollywood premiere volumetric spotlights!
    for (let s = 0; s < 4; s++) {
      const sx = w * (0.14 + s * 0.24);
      const ang = -Math.PI * 0.5 + Math.sin(t * (0.7 + s * 0.18) + s * 1.9) * 0.52;
      const len = Math.max(w, h) * 1.15;
      const sg = ctx.createLinearGradient(sx, h, sx + Math.cos(ang) * len, h + Math.sin(ang) * len);
      sg.addColorStop(0, "rgba(255, 232, 158, 0.36)"); sg.addColorStop(0.6, "rgba(240, 192, 92, 0.10)"); sg.addColorStop(1, "rgba(240, 192, 92, 0)");
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.moveTo(sx - u * 0.014, h); ctx.lineTo(sx + u * 0.014, h);
      ctx.lineTo(sx + Math.cos(ang + 0.065) * len, h + Math.sin(ang + 0.065) * len);
      ctx.lineTo(sx + Math.cos(ang - 0.065) * len, h + Math.sin(ang - 0.065) * len);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // Sculpted stepped Art Deco skyscrapers with brushed-gold trim & glowing amber windows
    const towers = [
      { x: 0.08, bw: 0.11, bh: 0.42 }, { x: 0.21, bw: 0.12, bh: 0.56 },
      { x: 0.35, bw: 0.10, bh: 0.48 }, { x: 0.50, bw: 0.14, bh: 0.76, spire: true },
      { x: 0.66, bw: 0.11, bh: 0.54 }, { x: 0.79, bw: 0.12, bh: 0.60 }, { x: 0.92, bw: 0.10, bh: 0.44 }
    ];
    for (const tw of towers) {
      const tx = tw.x * w, bw = tw.bw * w, bh = tw.bh * h, top = h - bh;
      const tg = ctx.createLinearGradient(tx - bw * 0.5, top, tx + bw * 0.5, h);
      tg.addColorStop(0, "#241d15"); tg.addColorStop(0.5, "#120e0b"); tg.addColorStop(1, "#060506");
      ctx.fillStyle = tg;
      ctx.fillRect(tx - bw * 0.5, top + bh * 0.12, bw, bh * 0.88);
      ctx.fillRect(tx - bw * 0.34, top + bh * 0.04, bw * 0.68, bh * 0.10);
      ctx.strokeStyle = "rgba(232, 186, 86, 0.56)"; ctx.lineWidth = 1.4;
      ctx.strokeRect(tx - bw * 0.5, top + bh * 0.12, bw, bh * 0.88);
      if (tw.spire) {
        // Iconic tiered Chrysler Art Deco crown & gleaming needle!
        for (let arch = 0; arch < 4; arch++) {
          const aw = bw * (0.34 - arch * 0.065), ay = top + bh * (0.04 - arch * 0.045);
          ctx.fillStyle = "#1c150f"; ctx.strokeStyle = "#f0c868"; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(tx, ay, aw, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.strokeStyle = "#ffe292"; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(tx, top - bh * 0.10); ctx.lineTo(tx, top - bh * 0.24); ctx.stroke();
      }
      // Illuminated warm champagne Art Deco vertical window ribs
      ctx.fillStyle = "rgba(255, 220, 128, 0.72)";
      for (let c = -2; c <= 2; c++) {
        for (let r = 0; r < 10; r++) {
          if (((c * 13 + r * 7 + Math.round(tw.x * 50)) & 3) === 0) continue;
          ctx.fillRect(tx + c * bw * 0.16 - 2, top + bh * 0.17 + r * bh * 0.075, Math.max(2, bw * 0.05), Math.max(3, bh * 0.042));
        }
      }
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 15. HI-DEF PLUS! 95 INSIDE YOUR COMPUTER (lit fiberglass PCB, ceramic gold Pentium & data pulses)
  // =========================================================================
  function drawHiDefInsidePC(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 1.2, u = Math.min(w, h);
    // Rich emerald-teal fiberglass motherboard substrate with glossy sheen
    const pcb = ctx.createRadialGradient(w * 0.48, h * 0.44, u * 0.05, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    pcb.addColorStop(0.0, "#125c3e"); pcb.addColorStop(0.55, "#083c28"); pcb.addColorStop(1.0, "#041c14");
    ctx.fillStyle = pcb; ctx.fillRect(0, 0, w, h);

    // Fine copper trace bus lanes + animated golden data packets racing along traces!
    const grid = Math.max(20, Math.round(u * 0.036));
    ctx.strokeStyle = "rgba(56, 168, 108, 0.34)"; ctx.lineWidth = 1.4;
    for (let i = 0; i < 26; i++) {
      const y0 = (i / 25) * h;
      const bendX = w * (0.22 + (i % 5) * 0.14);
      ctx.beginPath();
      ctx.moveTo(0, y0); ctx.lineTo(bendX, y0); ctx.lineTo(bendX + grid, y0 + (i % 2 ? grid : -grid)); ctx.lineTo(w, y0 + (i % 2 ? grid : -grid));
      ctx.stroke();

      // Solder via holes (gold plated!)
      ctx.fillStyle = "#e6ba4c"; ctx.beginPath(); ctx.arc(bendX, y0, 3.0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#041c14"; ctx.beginPath(); ctx.arc(bendX, y0, 1.3, 0, Math.PI * 2); ctx.fill();

      // Luminous gold-cyan signal packet zipping along the bus!
      const prog = ((t * (0.28 + (i % 4) * 0.08) + i * 0.19) % 1);
      const px = prog * w;
      const py = px < bendX ? y0 : (px < bendX + grid ? y0 + ((px - bendX) / grid) * (i % 2 ? grid : -grid) : y0 + (i % 2 ? grid : -grid));
      const pg = ctx.createRadialGradient(px, py, 0, px, py, u * 0.020);
      pg.addColorStop(0, "rgba(182, 255, 224, 0.95)"); pg.addColorStop(0.4, "rgba(82, 240, 178, 0.42)"); pg.addColorStop(1, "rgba(82, 240, 178, 0)");
      ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(px, py, u * 0.020, 0, Math.PI * 2); ctx.fill();
    }

    // Centerpiece 3D Ceramic Gold-Lidded Pentium Processor Package with gold PGA pin array!
    const cx = w * 0.50, cy = h * 0.50, sz = u * 0.34;
    ctx.fillStyle = "rgba(0, 8, 6, 0.56)";
    ctx.beginPath(); ctx.roundRect(cx - sz * 0.5 + 8, cy - sz * 0.5 + 10, sz, sz, 8); ctx.fill();
    // Brushed gold pin perimeter
    for (let p = 0; p < 16; p++) {
      const f = (p + 0.5) / 16 - 0.5;
      ctx.fillStyle = "#f2ca58";
      ctx.fillRect(cx + f * sz * 0.88 - 2, cy - sz * 0.55, 4, sz * 1.10);
      ctx.fillRect(cx - sz * 0.55, cy + f * sz * 0.88 - 2, sz * 1.10, 4);
    }
    const cer = ctx.createLinearGradient(cx - sz * 0.5, cy - sz * 0.5, cx + sz * 0.5, cy + sz * 0.5);
    cer.addColorStop(0, "#46424a"); cer.addColorStop(0.5, "#28262e"); cer.addColorStop(1, "#16141a");
    ctx.fillStyle = cer; ctx.strokeStyle = "#d8b048"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.roundRect(cx - sz * 0.5, cy - sz * 0.5, sz, sz, 6); ctx.fill(); ctx.stroke();

    // Brushed 24K gold heatspreader center cap
    const cap = sz * 0.52;
    const goldG = ctx.createLinearGradient(cx - cap * 0.5, cy - cap * 0.5, cx + cap * 0.5, cy + cap * 0.5);
    goldG.addColorStop(0, "#fff0a8"); goldG.addColorStop(0.4, "#e6b43c"); goldG.addColorStop(0.75, "#b8821c"); goldG.addColorStop(1, "#f2cf68");
    ctx.fillStyle = goldG;
    ctx.beginPath(); ctx.roundRect(cx - cap * 0.5, cy - cap * 0.5, cap, cap, 4); ctx.fill();
    ctx.fillStyle = "#2c2008"; ctx.font = `bold ${Math.round(cap * 0.18)}px monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("PENTIUM", cx, cy - cap * 0.10);
    ctx.font = `${Math.round(cap * 0.11)}px monospace`;
    ctx.fillText("133 MHz", cx, cy + cap * 0.14);

    // Metallic cylindrical electrolytic capacitors in corners
    const caps = [[0.18, 0.24], [0.24, 0.24], [0.78, 0.74], [0.84, 0.74]];
    for (const [kx, ky] of caps) {
      const cr = u * 0.032;
      ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.beginPath(); ctx.arc(w * kx + 4, h * ky + 5, cr, 0, Math.PI * 2); ctx.fill();
      const cg = ctx.createRadialGradient(w * kx - cr * 0.3, h * ky - cr * 0.3, 1, w * kx, h * ky, cr);
      cg.addColorStop(0, "#eef4fa"); cg.addColorStop(0.55, "#8ca0b8"); cg.addColorStop(1, "#2a3444");
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(w * kx, h * ky, cr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#3a4658"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(w * kx - cr * 0.55, h * ky); ctx.lineTo(w * kx + cr * 0.55, h * ky);
      ctx.moveTo(w * kx, h * ky - cr * 0.55); ctx.lineTo(w * kx, h * ky + cr * 0.55); ctx.stroke();
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 16. HI-DEF PLUS! 95 TRAVEL (3D Phong-shaded FBM Earth globe + clouds + Rayleigh Fresnel rim)
  // =========================================================================
  const earthCache = { size: 0, canvas: null, ctx: null, img: null };
  function drawHiDefPlusTravel(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.45, u = Math.min(w, h);
    // Deep starry orbital backdrop
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, u * 0.22, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    bg.addColorStop(0, "#081a38"); bg.addColorStop(0.45, "#030816"); bg.addColorStop(1, "#000105");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    const sr = rng(0x78A7E1);
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = `rgba(220, 236, 255, ${(0.3 + sr() * 0.65).toFixed(2)})`;
      ctx.fillRect(sr() * w, sr() * h, 1.4, 1.4);
    }

    // Per-pixel rotating 3D Earth sphere rendered onto compact 220x220 buffer (runs at < 2ms/frame!)
    const gSize = 220;
    if (earthCache.size !== gSize) {
      earthCache.size = gSize;
      earthCache.canvas = createLayerCanvas(gSize, gSize);
      earthCache.ctx = earthCache.canvas.getContext("2d");
      earthCache.img = earthCache.ctx.createImageData(gSize, gSize);
    }
    const d = earthCache.img.data;
    const half = gSize * 0.5;
    const lx = -0.58, ly = -0.34, lz = 0.74;

    for (let y = 0; y < gSize; y++) {
      const ny = (y - half) / (half * 0.96);
      for (let x = 0; x < gSize; x++) {
        const nx = (x - half) / (half * 0.96);
        const r2 = nx * nx + ny * ny;
        const idx = (y * gSize + x) * 4;
        if (r2 >= 1.0) { d[idx + 3] = 0; continue; }
        const nz = Math.sqrt(1 - r2);
        const lon = Math.atan2(nx, nz) + t * 0.55;
        const lat = Math.asin(clamp(ny, -1, 1));
        const ndl = Math.max(0.05, nx * lx + ny * ly + nz * lz);

        // Procedural Earth continents + mountain relief + polar ice caps!
        const cx = Math.cos(lon) * Math.cos(lat) * 2.1 + 3.2;
        const cy = Math.sin(lon) * Math.cos(lat) * 2.1 + 1.4;
        const cz = Math.sin(lat) * 2.4;
        const land = fbm(cx + cz * 0.7, cy - cz * 0.5, 4);
        const isPolar = Math.abs(lat) > 1.18 + (land - 0.5) * 0.22;

        let R, G, B;
        if (isPolar) {
          R = 236; G = 244; B = 252;
        } else if (land > 0.52) {
          const elev = clamp((land - 0.52) / 0.30, 0, 1);
          const arid = smoothstep(0.18, 0.55, Math.abs(lat) < 0.55 ? fbm(cx * 2.1, cy * 2.1, 2) : 0);
          R = 54 + arid * 124 + elev * 72;
          G = 128 + arid * 42 + elev * 52;
          B = 52 + arid * 36 + elev * 40;
        } else {
          // Deep ocean + sunlit specular glint!
          const shallow = smoothstep(0.45, 0.52, land);
          R = 12 + shallow * 26;
          G = 66 + shallow * 82;
          B = 148 + shallow * 58;
          const hx = lx, hy = ly, hz = lz + 1.0;
          const hLen = Math.hypot(hx, hy, hz);
          const spec = Math.pow(Math.max(0, (nx * hx + ny * hy + nz * hz) / hLen), 24) * 0.75;
          R += spec * 200; G += spec * 215; B += spec * 240;
        }

        // Swirling white atmospheric clouds rotating slightly faster
        const cl = smoothstep(0.56, 0.78, fbm(cx * 1.8 + t * 0.14, cy * 1.8 + cz * 1.4, 3));
        R = R * (1 - cl * 0.85) + 248 * cl * 0.85;
        G = G * (1 - cl * 0.85) + 250 * cl * 0.85;
        B = B * (1 - cl * 0.85) + 255 * cl * 0.85;

        // Diffuse sunlight + atmospheric Rayleigh blue Fresnel rim glow!
        const rim = Math.pow(1 - nz, 2.8) * Math.max(0.18, ndl);
        R = R * ndl + rim * 76;
        G = G * ndl + rim * 168;
        B = B * ndl + rim * 255;

        const aa = smoothstep(1.0, 0.96, r2);
        d[idx] = clamp(Math.round(R), 0, 255);
        d[idx + 1] = clamp(Math.round(G), 0, 255);
        d[idx + 2] = clamp(Math.round(B), 0, 255);
        d[idx + 3] = Math.round(aa * 255);
      }
    }
    earthCache.ctx.putImageData(earthCache.img, 0, 0);

    const cx = w * 0.5, cy = h * 0.5, rad = u * 0.34;
    // Outer blue atmospheric aura halo
    const aura = ctx.createRadialGradient(cx - rad * 0.15, cy - rad * 0.12, rad * 0.88, cx, cy, rad * 1.24);
    aura.addColorStop(0, "rgba(72, 168, 255, 0.44)"); aura.addColorStop(1, "rgba(40, 110, 255, 0)");
    ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(cx, cy, rad * 1.24, 0, Math.PI * 2); ctx.fill();

    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(earthCache.canvas, cx - rad, cy - rad, rad * 2, rad * 2);

    // Golden great-circle airliner arc trails orbiting globe
    ctx.save();
    ctx.strokeStyle = "rgba(255, 218, 122, 0.52)";
    ctx.lineWidth = Math.max(1.2, u * 0.0024);
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.ellipse(cx, cy, rad * 1.18, rad * 0.42, -0.32, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    const pa = t * 1.1;
    const jx = cx + Math.cos(pa) * rad * 1.18 * Math.cos(-0.32) - Math.sin(pa) * rad * 0.42 * Math.sin(-0.32);
    const jy = cy + Math.cos(pa) * rad * 1.18 * Math.sin(-0.32) + Math.sin(pa) * rad * 0.42 * Math.cos(-0.32);
    ctx.fillStyle = "#fff4c2"; ctx.beginPath(); ctx.arc(jx, jy, Math.max(2.5, u * 0.006), 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 17. HI-DEF PLUS! 95 MYSTERY (stormy moonlit Victorian hilltop manor + volumetric mist + lightning)
  // =========================================================================
  function drawHiDefPlusMystery(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.85, u = Math.min(w, h);
    const flash = ((t % 6.2) < 0.22) ? (1 - (t % 6.2) / 0.22) * 0.42 : 0;

    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0.0, flash > 0.1 ? "#2b2a46" : "#070712");
    sky.addColorStop(0.55, flash > 0.1 ? "#3c3258" : "#151228");
    sky.addColorStop(1.0, "#0a0814");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

    // Full harvest moon behind drifting gothic mist
    const mx = w * 0.72, my = h * 0.24, mr = u * 0.088;
    const mg = ctx.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 3.8);
    mg.addColorStop(0, "rgba(255, 240, 198, 0.72)"); mg.addColorStop(0.35, "rgba(176, 152, 208, 0.22)"); mg.addColorStop(1, "rgba(80, 68, 120, 0)");
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, mr * 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff4d4"; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();

    // Hilltop silhouette & spooky Victorian gothic manor
    const hx = w * 0.44, hy = h * 0.74;
    ctx.fillStyle = "#080710";
    ctx.beginPath(); ctx.moveTo(0, h); ctx.quadraticCurveTo(w * 0.44, h * 0.58, w, h * 0.82); ctx.lineTo(w, h); ctx.closePath(); ctx.fill();

    const mw = u * 0.34, mh = u * 0.24;
    ctx.fillStyle = "#0e0c18";
    ctx.fillRect(hx - mw * 0.5, hy - mh, mw, mh);
    // Steep gothic gables & central spire tower
    ctx.beginPath();
    ctx.moveTo(hx - mw * 0.58, hy - mh); ctx.lineTo(hx - mw * 0.28, hy - mh * 1.48); ctx.lineTo(hx, hy - mh);
    ctx.moveTo(hx - mw * 0.14, hy - mh); ctx.lineTo(hx, hy - mh * 1.88); ctx.lineTo(hx + mw * 0.14, hy - mh);
    ctx.moveTo(hx, hy - mh); ctx.lineTo(hx + mw * 0.32, hy - mh * 1.44); ctx.lineTo(hx + mw * 0.58, hy - mh);
    ctx.fill();

    // Glowing amber candlelit manor windows!
    const winFlick = 0.82 + 0.18 * Math.sin(t * 7.5);
    const wins = [[-0.32, -0.68], [-0.14, -0.68], [0.14, -0.68], [0.32, -0.68], [-0.28, -0.32], [0.28, -0.32], [0, -1.24]];
    for (const [wx, wy] of wins) {
      const px = hx + wx * mw, py = hy + wy * mh;
      const wg = ctx.createRadialGradient(px, py, 1, px, py, u * 0.048);
      wg.addColorStop(0, `rgba(255, 192, 68, ${(0.55 * winFlick).toFixed(3)})`); wg.addColorStop(1, "rgba(255, 132, 24, 0)");
      ctx.fillStyle = wg; ctx.beginPath(); ctx.arc(px, py, u * 0.048, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffcf58"; ctx.fillRect(px - u * 0.010, py - u * 0.015, u * 0.020, u * 0.030);
    }

    // Sweeping silhouettes of fluttering bats
    ctx.fillStyle = "#08060e";
    for (let b = 0; b < 7; b++) {
      const bx = (((t * 0.08 + b * 0.15) % 1.2) - 0.1) * w;
      const by = h * (0.18 + (b % 3) * 0.10) + Math.sin(t * 3.0 + b) * u * 0.024;
      const fl = Math.sin(t * 12.0 + b * 1.7) * u * 0.012;
      ctx.beginPath();
      ctx.moveTo(bx, by); ctx.quadraticCurveTo(bx - u * 0.014, by - fl - u * 0.008, bx - u * 0.024, by + fl * 0.4);
      ctx.lineTo(bx, by + u * 0.005);
      ctx.lineTo(bx + u * 0.024, by + fl * 0.4); ctx.quadraticCurveTo(bx + u * 0.014, by - fl - u * 0.008, bx, by);
      ctx.fill();
    }

    // Drifting low volumetric graveyard fog banks across foreground (scaled smooth radial fade — zero hard oval rims!)
    for (let f = 0; f < 6; f++) {
      const fx = (((t * 0.025 * (f % 2 ? 1 : -1) + f * 0.22) % 1.4) + 1.4) % 1.4 * w - w * 0.2;
      const fy = h * (0.78 + (f % 3) * 0.07);
      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(1, 0.28);
      const fg = ctx.createRadialGradient(0, 0, u * 0.02, 0, 0, u * 0.38);
      fg.addColorStop(0, "rgba(164, 174, 212, 0.24)"); fg.addColorStop(0.55, "rgba(136, 148, 192, 0.09)"); fg.addColorStop(1, "rgba(120, 130, 178, 0)");
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, u * 0.38, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 18. HI-DEF SGI ATLANTIS (pelagic deep ocean shafts + gliding whale & sharks)
  // =========================================================================
  function drawHiDefAtlantis(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.85, u = Math.min(w, h);
    const ocean = ctx.createLinearGradient(0, 0, 0, h);
    ocean.addColorStop(0.0, "#1284ba"); ocean.addColorStop(0.40, "#074a7e"); ocean.addColorStop(1.0, "#021834");
    ctx.fillStyle = ocean; ctx.fillRect(0, 0, w, h);

    // Feathered volumetric oceanic sunlight shafts (smooth vertical falloff all the way into deep abyss!)
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 6; i++) {
      const bx = w * (0.12 + i * 0.16) + Math.sin(t * 0.4 + i * 1.5) * w * 0.04;
      const bw = w * 0.15;
      ctx.save(); ctx.translate(bx, 0); ctx.transform(1, 0, 0.16, 1, 0, 0);
      const g = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
      g.addColorStop(0, "rgba(110, 232, 255, 0)"); g.addColorStop(0.5, "rgba(160, 245, 255, 0.12)"); g.addColorStop(1, "rgba(110, 232, 255, 0)");
      ctx.fillStyle = g; ctx.fillRect(-bw * 0.5, 0, bw, h * 1.05);
      ctx.restore();
    }
    ctx.restore();
    // Smooth abyssal depth shadow vignette from bottom so shafts fade naturally without any horizontal seam!
    const abyss = ctx.createLinearGradient(0, h * 0.45, 0, h);
    abyss.addColorStop(0, "rgba(2, 22, 48, 0)"); abyss.addColorStop(1, "rgba(2, 18, 42, 0.88)");
    ctx.fillStyle = abyss; ctx.fillRect(0, h * 0.45, w, h * 0.55);

    // Majestic humpback whale gliding smoothly across mid-frame marine haze
    const wx = ((t * 0.045 + 0.48) % 1.5 - 0.25) * w, wy = h * 0.46 + Math.sin(t * 0.55) * h * 0.05;
    const wl = u * 0.58;
    ctx.save();
    ctx.translate(wx, wy);
    const wg = ctx.createLinearGradient(0, -wl * 0.18, 0, wl * 0.18);
    wg.addColorStop(0, "#24567c"); wg.addColorStop(0.55, "#123454"); wg.addColorStop(1, "#54829c");
    ctx.fillStyle = wg;
    const tailBeat = Math.sin(t * 1.4) * wl * 0.06;
    ctx.beginPath();
    ctx.moveTo(wl * 0.48, 0);
    ctx.bezierCurveTo(wl * 0.30, -wl * 0.15, -wl * 0.10, -wl * 0.16, -wl * 0.46, tailBeat);
    ctx.lineTo(-wl * 0.60, -wl * 0.10 + tailBeat * 1.4);
    ctx.lineTo(-wl * 0.52, tailBeat * 1.1);
    ctx.lineTo(-wl * 0.60, wl * 0.10 + tailBeat * 1.4);
    ctx.lineTo(-wl * 0.46, tailBeat + wl * 0.02);
    ctx.bezierCurveTo(-wl * 0.10, wl * 0.14, wl * 0.28, wl * 0.16, wl * 0.48, 0);
    ctx.closePath(); ctx.fill();
    // Long graceful pectoral flipper
    ctx.fillStyle = "#184266";
    ctx.beginPath(); ctx.moveTo(wl * 0.14, wl * 0.08);
    ctx.quadraticCurveTo(wl * 0.04, wl * 0.24, -wl * 0.14, wl * 0.22);
    ctx.quadraticCurveTo(0, wl * 0.12, wl * 0.04, wl * 0.06); ctx.closePath(); ctx.fill();
    ctx.restore();

    // 4 sleek reef sharks patrolling in depth-sorted foreground & midground
    for (let s = 0; s < 4; s++) {
      const dir = s % 2 === 0 ? 1 : -1;
      const prog = ((t * (0.07 + s * 0.015) + s * 0.28) % 1.4) - 0.2;
      const sx = (dir > 0 ? prog : 1 - prog) * w;
      const sy = h * (0.24 + s * 0.18) + Math.sin(t * 1.1 + s * 2.0) * h * 0.04;
      const sl = u * (0.14 + (s % 2) * 0.07);
      const wag = Math.sin(t * 4.2 + s * 1.8) * sl * 0.08;
      ctx.save(); ctx.translate(sx, sy); ctx.scale(dir, 1);
      const sg = ctx.createLinearGradient(0, -sl * 0.14, 0, sl * 0.14);
      sg.addColorStop(0, "#4c728c"); sg.addColorStop(0.55, "#7498b0"); sg.addColorStop(1, "#cfe0ec");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(sl * 0.50, 0);
      ctx.bezierCurveTo(sl * 0.26, -sl * 0.14, -sl * 0.16, -sl * 0.12, -sl * 0.48, wag);
      ctx.lineTo(-sl * 0.64, -sl * 0.18 + wag); ctx.lineTo(-sl * 0.54, wag); ctx.lineTo(-sl * 0.60, sl * 0.12 + wag);
      ctx.lineTo(-sl * 0.48, wag + sl * 0.02);
      ctx.bezierCurveTo(-sl * 0.14, sl * 0.10, sl * 0.26, sl * 0.12, sl * 0.50, 0);
      ctx.closePath(); ctx.fill();
      // Iconic shark dorsal fin
      ctx.fillStyle = "#3c6078";
      ctx.beginPath(); ctx.moveTo(sl * 0.10, -sl * 0.09); ctx.quadraticCurveTo(sl * 0.02, -sl * 0.28, -sl * 0.08, -sl * 0.08); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 19. HI-DEF OS X FLURRY (luminous silky multi-tendril additive incandescent plasma star)
  // =========================================================================
  function drawHiDefFlurry(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.95, u = Math.min(w, h);
    ctx.fillStyle = "#000000"; ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const cx = w * 0.5 + Math.sin(t * 0.55) * u * 0.08;
    const cy = h * 0.5 + Math.cos(t * 0.47) * u * 0.06;

    // Incandescent pulsing plasma star core
    const coreG = ctx.createRadialGradient(cx, cy, 0, cx, cy, u * 0.16);
    coreG.addColorStop(0.0, "rgba(255, 250, 255, 0.92)");
    coreG.addColorStop(0.28, `hsla(${(t * 28) % 360}, 95%, 65%, 0.42)`);
    coreG.addColorStop(1.0, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = coreG; ctx.beginPath(); ctx.arc(cx, cy, u * 0.16, 0, Math.PI * 2); ctx.fill();

    // 7 lush swirling Mac OS X Flurry plasma tendrils radiating out from the glowing core!
    const streams = 7;
    for (let s = 0; s < streams; s++) {
      const baseHue = (s * 48 + t * 24) % 360;
      const baseAng = (s / streams) * Math.PI * 2 + Math.sin(t * 0.65 + s) * 0.65;
      for (let p = 0; p < 44; p++) {
        const age = p / 43;
        const pt = t - age * 0.85;
        const swirl = baseAng + Math.sin(pt * 1.45 + s * 1.7 + age * 2.8) * 1.15 + age * 1.65;
        const rad = age * u * 0.48 * (0.75 + 0.25 * Math.sin(pt * 1.1 + s));
        const px = cx + Math.cos(swirl) * rad;
        const py = cy + Math.sin(swirl) * rad * 0.84;
        const puffR = u * (0.014 + Math.sin(age * Math.PI) * 0.062 + age * 0.025);
        const alpha = Math.pow(1 - age, 1.35) * 0.28;
        const hue = (baseHue + age * 72) % 360;
        const g = ctx.createRadialGradient(px, py, 0, px, py, puffR);
        g.addColorStop(0.0, `hsla(${hue}, 100%, ${Math.round(84 - age * 28)}%, ${(alpha * 1.5).toFixed(3)})`);
        g.addColorStop(0.45, `hsla(${hue}, 96%, 56%, ${alpha.toFixed(3)})`);
        g.addColorStop(1.0, `hsla(${hue}, 92%, 38%, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(px, py, puffR, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 20. HI-DEF AFTER DARK DAREDEVIL DAN (stadium spotlights, school buses, blazing fire ring & stunt jumper)
  // =========================================================================
  function drawHiDefDaredevil(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.95, u = Math.min(w, h);
    const groundY = h * 0.80;
    const sky = ctx.createLinearGradient(0, 0, 0, groundY);
    sky.addColorStop(0, "#040818"); sky.addColorStop(0.65, "#101b3a"); sky.addColorStop(1, "#242c4c");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, groundY);

    // Sweeping night stadium spotlight beams
    ctx.save(); ctx.globalCompositeOperation = "screen";
    for (let s = 0; s < 3; s++) {
      const sx = w * (0.16 + s * 0.34);
      const ang = -Math.PI * 0.5 + Math.sin(t * (0.9 + s * 0.3) + s * 2) * 0.45;
      const g = ctx.createLinearGradient(sx, groundY, sx + Math.cos(ang) * h, groundY + Math.sin(ang) * h);
      g.addColorStop(0, "rgba(255, 246, 198, 0.24)"); g.addColorStop(1, "rgba(200, 224, 255, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(sx - 8, groundY); ctx.lineTo(sx + 8, groundY);
      ctx.lineTo(sx + Math.cos(ang + 0.08) * h * 1.1, groundY + Math.sin(ang + 0.08) * h * 1.1);
      ctx.lineTo(sx + Math.cos(ang - 0.08) * h * 1.1, groundY + Math.sin(ang - 0.08) * h * 1.1);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // Stadium dirt arena ground
    const dirt = ctx.createLinearGradient(0, groundY, 0, h);
    dirt.addColorStop(0, "#3a2e22"); dirt.addColorStop(1, "#18120c");
    ctx.fillStyle = dirt; ctx.fillRect(0, groundY, w, h - groundY);

    // Launch & landing ramps
    ctx.fillStyle = "#6e4c2a";
    ctx.beginPath(); ctx.moveTo(w * 0.14, groundY); ctx.lineTo(w * 0.28, groundY - u * 0.11); ctx.lineTo(w * 0.28, groundY); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(w * 0.72, groundY); ctx.lineTo(w * 0.72, groundY - u * 0.11); ctx.lineTo(w * 0.86, groundY); ctx.closePath(); ctx.fill();

    // Row of 4 detailed yellow school buses parked between ramps
    for (let b = 0; b < 4; b++) {
      const bx = w * (0.33 + b * 0.092), bw = w * 0.078, bh = u * 0.095;
      const bg = ctx.createLinearGradient(bx, groundY - bh, bx, groundY);
      bg.addColorStop(0, "#ffd432"); bg.addColorStop(0.7, "#e2a212"); bg.addColorStop(1, "#8c5c08");
      ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(bx, groundY - bh, bw, bh * 0.84, 5); ctx.fill();
      ctx.fillStyle = "#18283c"; ctx.fillRect(bx + bw * 0.10, groundY - bh * 0.84, bw * 0.80, bh * 0.28);
      ctx.fillStyle = "#141418";
      ctx.beginPath(); ctx.arc(bx + bw * 0.22, groundY - bh * 0.12, u * 0.015, 0, Math.PI * 2);
      ctx.arc(bx + bw * 0.78, groundY - bh * 0.12, u * 0.015, 0, Math.PI * 2); ctx.fill();
    }

    // Blazing ring of fire suspended above buses
    const fx = w * 0.50, fy = groundY - u * 0.26, fr = u * 0.105;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const fg = ctx.createRadialGradient(fx, fy, fr * 0.55, fx, fy, fr * 1.55);
    fg.addColorStop(0, "rgba(255, 168, 36, 0)"); fg.addColorStop(0.58, "rgba(255, 112, 20, 0.52)"); fg.addColorStop(1, "rgba(255, 48, 8, 0)");
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(fx, fy, fr * 1.55, 0, Math.PI * 2); ctx.fill();
    for (let a = 0; a < 28; a++) {
      const ang = (a / 28) * Math.PI * 2;
      const fl = 0.7 + 0.3 * Math.sin(t * 15 + a * 2.1);
      const px = fx + Math.cos(ang) * fr * 0.44, py = fy + Math.sin(ang) * fr;
      ctx.fillStyle = a % 2 ? "rgba(255, 224, 92, 0.85)" : "rgba(255, 92, 18, 0.85)";
      ctx.beginPath(); ctx.arc(px, py - fl * u * 0.014, u * 0.014 * fl, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Leaping stunt motorcyclist arcing smoothly through the flaming hoop!
    const prog = (t * 0.42) % 1;
    const jx = w * (0.08 + prog * 0.84);
    const arc = Math.sin(clamp((prog - 0.16) / 0.68, 0, 1) * Math.PI);
    const jy = groundY - u * 0.025 - arc * u * 0.26;
    const pitch = prog > 0.16 && prog < 0.84 ? -Math.cos(((prog - 0.16) / 0.68) * Math.PI) * 0.48 : 0;

    ctx.save(); ctx.translate(jx, jy); ctx.rotate(pitch);
    // Glowing exhaust stream
    ctx.fillStyle = "rgba(255, 228, 178, 0.34)";
    ctx.beginPath(); ctx.ellipse(-u * 0.048, u * 0.008, u * 0.036, u * 0.008, 0, 0, Math.PI * 2); ctx.fill();
    // Wheels + red stunt chassis + rider in white star helmet
    ctx.fillStyle = "#16181e"; ctx.strokeStyle = "#bcc8d8"; ctx.lineWidth = 2;
    for (const wx of [-u * 0.026, u * 0.026]) { ctx.beginPath(); ctx.arc(wx, 0, u * 0.016, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = "#e02828"; ctx.fillRect(-u * 0.024, -u * 0.018, u * 0.048, u * 0.014);
    ctx.fillStyle = "#f2f4fa"; ctx.fillRect(-u * 0.010, -u * 0.044, u * 0.018, u * 0.026);
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(u * 0.004, -u * 0.052, u * 0.011, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  function draw(mode, ctx, w, h, elapsed, palKey, density) {
    if (mode === "fishtank") return drawHiDefAquarium(ctx, w, h, elapsed, palKey, density, false);
    if (mode === "ad_aquarium" || mode === "plus95_underwater") return drawHiDefAquarium(ctx, w, h, elapsed, palKey, density, true);
    if (mode === "ad_toasters") return drawHiDefToasters(ctx, w, h, elapsed, palKey, density);
    if (mode === "sierra_castaway") return drawHiDefCastaway(ctx, w, h, elapsed, palKey);
    if (mode === "raindropsglass") return drawHiDefWindowRain(ctx, w, h, elapsed, palKey, density);
    if (mode === "cityskyline") return drawHiDefSkyline(ctx, w, h, elapsed, palKey, density, false);
    if (mode === "ad_starrynight") return drawHiDefSkyline(ctx, w, h, elapsed, palKey, density, true);
    if (mode === "starfield") return drawHiDefStarfield(ctx, w, h, elapsed, palKey, density, false);
    if (mode === "warp") return drawHiDefStarfield(ctx, w, h, elapsed, palKey, density, true);
    if (mode === "fireworks") return drawHiDefFireworks(ctx, w, h, elapsed, palKey, density);
    if (mode === "apples") return drawHiDefApples(ctx, w, h, elapsed, palKey, density);
    if (mode === "mystify") return drawHiDefMystify(ctx, w, h, elapsed, palKey);
    if (mode === "lightning") return drawHiDefLightning(ctx, w, h, elapsed, palKey);
    if (mode === "snowfall") return drawHiDefSnowfall(ctx, w, h, elapsed, palKey, density);
    if (mode === "rain" || mode === "ad_hardrain") return drawHiDefStormRain(ctx, w, h, elapsed, palKey, density);
    if (mode === "plus95_space") return drawHiDefPlusSpace(ctx, w, h, elapsed, palKey);
    if (mode === "plus95_nature") return drawHiDefPlusNature(ctx, w, h, elapsed, palKey);
    if (mode === "plus95_golden") return drawHiDefPlusGolden(ctx, w, h, elapsed, palKey);
    if (mode === "plus95_insidepc") return drawHiDefInsidePC(ctx, w, h, elapsed, palKey);
    if (mode === "plus95_travel") return drawHiDefPlusTravel(ctx, w, h, elapsed, palKey);
    if (mode === "plus95_mystery") return drawHiDefPlusMystery(ctx, w, h, elapsed, palKey);
    if (mode === "sgi_atlantis") return drawHiDefAtlantis(ctx, w, h, elapsed, palKey);
    if (mode === "osx_flurry") return drawHiDefFlurry(ctx, w, h, elapsed, palKey);
    if (mode === "ad_daredevil") return drawHiDefDaredevil(ctx, w, h, elapsed, palKey);
    return false;
  }

  window.StarfieldHiDefShowcase = { draw };
})();

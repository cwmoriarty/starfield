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

  // Lazy-loaded clean-room 16:9 WebP scenic plates (rendered on Metal GPU, ~30-60 KB each)
  const SCENIC_PLATES = {};
  function getScenicPlate(name) {
    let entry = SCENIC_PLATES[name];
    if (!entry) {
      entry = { img: new Image(), ready: false, failed: false };
      entry.img.decoding = "async";
      entry.img.onload = () => { entry.ready = entry.img.naturalWidth > 0; };
      entry.img.onerror = () => { entry.failed = true; };
      entry.img.src = `assets/plates/${name}.webp`;
      SCENIC_PLATES[name] = entry;
    }
    return entry.ready ? entry.img : null;
  }

  function drawCoverPlate(ctx, img, x, y, w, h) {
    const iw = img.naturalWidth || img.width || 1600;
    const ih = img.naturalHeight || img.height || 900;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, x + (w - dw) * 0.5, y + (h - dh) * 0.5, dw, dh);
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

  // Giant Tridacna Reef Clam with fluted calcium shell valves & iridescent electric-blue velvet mantle!
  function drawTridacnaClam(ctx, cx, cy, scale) {
    ctx.save();
    // Contact shadow grounding clam onto sunlit rock shelf
    ctx.fillStyle = "rgba(2, 10, 24, 0.58)";
    ctx.beginPath(); ctx.ellipse(cx, cy + scale * 0.24, scale * 0.72, scale * 0.24, 0, 0, Math.PI * 2); ctx.fill();

    // Fluted cream-ivory calcareous lower shell valve
    const shG = ctx.createLinearGradient(cx, cy - scale * 0.15, cx, cy + scale * 0.32);
    shG.addColorStop(0.0, "#efe6cf"); shG.addColorStop(0.55, "#b6aa8c"); shG.addColorStop(1.0, "#4c4a42");
    ctx.fillStyle = shG;
    ctx.beginPath();
    ctx.moveTo(cx - scale * 0.62, cy - scale * 0.04);
    ctx.quadraticCurveTo(cx - scale * 0.45, cy + scale * 0.34, cx, cy + scale * 0.30);
    ctx.quadraticCurveTo(cx + scale * 0.45, cy + scale * 0.34, cx + scale * 0.62, cy - scale * 0.04);
    ctx.closePath();
    ctx.fill();

    // Vertical shell flute ribs
    ctx.strokeStyle = "rgba(52, 46, 36, 0.42)";
    ctx.lineWidth = Math.max(1, scale * 0.045);
    for (let r = -3; r <= 3; r++) {
      ctx.beginPath();
      ctx.moveTo(cx + r * scale * 0.14, cy - scale * 0.02);
      ctx.lineTo(cx + r * scale * 0.09, cy + scale * 0.28);
      ctx.stroke();
    }

    // Luminous iridescent electric-cobalt & turquoise ruffled mantle
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const f = i / 28;
      const x = cx - scale * 0.64 + f * scale * 1.28;
      const wave = Math.sin(f * Math.PI * 7.0) * scale * 0.08;
      const arch = Math.sin(f * Math.PI) * scale * 0.26;
      const y = cy - arch + wave;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.quadraticCurveTo(cx, cy + scale * 0.18, cx - scale * 0.64, cy);
    ctx.closePath();
    const mG = ctx.createLinearGradient(cx, cy - scale * 0.32, cx, cy + scale * 0.12);
    mG.addColorStop(0.0, "#3cf4ff");
    mG.addColorStop(0.45, "#145ef5");
    mG.addColorStop(1.0, "#0b1952");
    ctx.fillStyle = mG;
    ctx.fill();

    // Iridescent cyan mantle spots & glowing rim
    ctx.strokeStyle = "rgba(156, 255, 255, 0.72)";
    ctx.lineWidth = Math.max(1, scale * 0.036);
    ctx.stroke();
    ctx.restore();
  }

  // Clustered jewel-like Zoanthid soft coral polyp carpet hugging rock contours
  function drawZoanthidColony(ctx, cx, cy, rx, ry, innerRGB, rimRGB, r) {
    ctx.save();
    // Dark porous calcareous live-rock encrusting mat grounding the polyp bed naturally!
    const mat = ctx.createRadialGradient(cx, cy, rx * 0.1, cx, cy, rx * 1.15);
    mat.addColorStop(0.0, "rgba(6, 16, 26, 0.72)");
    mat.addColorStop(0.7, "rgba(10, 22, 34, 0.42)");
    mat.addColorStop(1.0, "rgba(10, 22, 34, 0)");
    ctx.fillStyle = mat;
    ctx.beginPath(); ctx.ellipse(cx, cy + ry * 0.12, rx * 1.16, ry * 1.18, 0, 0, Math.PI * 2); ctx.fill();

    for (let i = 0; i < 24; i++) {
      const a = r() * Math.PI * 2;
      const dist = Math.sqrt(r());
      const px = cx + Math.cos(a) * rx * dist;
      const py = cy + Math.sin(a) * ry * dist;
      const pr = Math.max(1.8, rx * (0.09 + r() * 0.06));

      ctx.fillStyle = "rgba(2, 10, 22, 0.52)";
      ctx.beginPath(); ctx.arc(px + 0.8, py + 1.0, pr * 1.14, 0, Math.PI * 2); ctx.fill();
      const g = ctx.createRadialGradient(px, py, pr * 0.12, px, py, pr);
      g.addColorStop(0.0, `rgb(${innerRGB[0]},${innerRGB[1]},${innerRGB[2]})`);
      g.addColorStop(0.55, `rgb(${rimRGB[0]},${rimRGB[1]},${rimRGB[2]})`);
      g.addColorStop(1.0, `rgb(${Math.max(0, rimRGB[0] - 90)},${Math.max(0, rimRGB[1] - 80)},${Math.max(0, rimRGB[2] - 60)})`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Textured crimson reef starfish resting naturally on bright coral sand (perspective foreshortened!)
  function drawReefStarfish(ctx, cx, cy, scale) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1.0, 0.44); // lies flat on the receding coral sand plane!
    ctx.rotate(0.28);

    const traceStar = (ox, oy, radMul) => {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const bend = i % 2 === 0 ? Math.sin(i * 1.7) * 0.08 : 0;
        const rad = scale * radMul * (i % 2 === 0 ? 1.0 : 0.34);
        const px = ox + Math.cos(a + bend) * rad;
        const py = oy + Math.sin(a + bend) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    traceStar(scale * 0.08, scale * 0.16, 1.04);
    ctx.fillStyle = "rgba(8, 22, 36, 0.34)";
    ctx.fill();

    traceStar(0, 0, 1.0);
    const g = ctx.createRadialGradient(-scale * 0.15, -scale * 0.15, scale * 0.05, 0, 0, scale);
    g.addColorStop(0.0, "#ff7644"); g.addColorStop(0.55, "#d4341e"); g.addColorStop(1.0, "#6c140e");
    ctx.fillStyle = g;
    ctx.fill();

    // Fine pale calcareous tubercles along dorsal arms
    ctx.fillStyle = "rgba(255, 224, 186, 0.62)";
    for (let arm = 0; arm < 5; arm++) {
      const a = (arm / 5) * Math.PI * 2;
      for (let d = 1; d <= 4; d++) {
        const dist = scale * (0.18 + d * 0.16);
        ctx.beginPath(); ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, Math.max(0.8, scale * 0.045), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  // Evaluate 3D sculpted ASYMMETRIC SereneScreen-style live-rock coral reef pinnacle & grotto arch!
  function evalReefField(nx, ny, seed) {
    // True rule-of-thirds asymmetric aquascape (ZERO bilateral symmetry!):
    // Towering coral pinnacle on left-center (0.26, 0.50), rocky left terrace (0.08, 0.64),
    // sweeping natural limestone arch over a jagged right-of-center grotto (0.58, 0.72),
    // descending into a lower sunlit coral outcrop on the far right (0.87, 0.66).
    const dPeakMain   = Math.hypot((nx - 0.26) * 1.18, (ny - 0.56) * 1.50);
    const dLeftSpire  = Math.hypot((nx - 0.15) * 1.45, (ny - 0.50) * 1.80);
    const dLeftFlank  = Math.hypot((nx - 0.06) * 1.18, (ny - 0.69) * 1.72);
    const dMidRidge   = Math.hypot((nx - 0.44) * 1.38, (ny - 0.63) * 2.25);
    const dArchBridge = Math.hypot((nx - 0.60) * 1.32, (ny - 0.60) * 2.95);
    const dRightShelf = Math.hypot((nx - 0.85) * 1.16, (ny - 0.67) * 1.75);
    const dRightCrown = Math.hypot((nx - 0.77) * 1.58, (ny - 0.58) * 2.10);

    let baseMound = smax(0.42 - dPeakMain, 0.29 - dLeftSpire, 0.11);
    baseMound = smax(baseMound, 0.34 - dLeftFlank, 0.10);
    baseMound = smax(baseMound, 0.28 - dMidRidge, 0.12);
    baseMound = smax(baseMound, 0.24 - dArchBridge, 0.13);
    baseMound = smax(baseMound, 0.36 - dRightShelf, 0.11);
    baseMound = smax(baseMound, 0.26 - dRightCrown, 0.10);

    // Jagged asymmetric eroded underwater grotto tunnel right-of-center (x = 0.58)
    const caveCrag = (fbm(nx * 14.0 + seed, ny * 14.0 + 2.4, 3) - 0.5) * 0.16
      + (ridgedFbm(nx * 22.0 + 4.1, ny * 22.0, 2) - 0.45) * 0.07;
    const dCave = Math.hypot((nx - 0.575) * 2.45 + (ny - 0.72) * 0.42, (ny - 0.745) * 3.30) + caveCrag;
    const caveCut = smoothstep(0.28, 0.12, dCave) * 0.46;

    // Mask reef cleanly above the sweeping foreground coral sand floor (`ny <= 0.855`)
    const sandMask = smoothstep(0.875, 0.775, ny);
    const core = (baseMound - caveCut) * sandMask - (1 - sandMask) * 0.12;

    const attach = smoothstep(-0.04, 0.12, core);
    if (attach <= 0.001) return { field: core, strata: 0, crag: 0, grain: 0, brain: 0 };

    const warp = fbm(nx * 4.8 + seed, ny * 4.8, 3) * 0.18;
    const strata = fbm(nx * 6.0 + warp + seed, ny * 12.5 - warp * 0.5, 4);
    const crag = ridgedFbm(nx * 10.5 + seed * 1.7, ny * 10.5 + warp, 4);
    const grain = fbm(nx * 48.0 + seed * 3.1, ny * 48.0, 2);

    // Asymmetric embedded Meandroid Brain Coral boulders (varied scale & height!)
    const dBrain1 = Math.hypot((nx - 0.25) * 3.0, (ny - 0.735) * 4.4);
    const dBrain2 = Math.hypot((nx - 0.76) * 4.2, (ny - 0.695) * 5.8);
    const brain1 = Math.max(0, 0.20 - dBrain1);
    const brain2 = Math.max(0, 0.15 - dBrain2);
    const brainDome = Math.max(brain1, brain2);
    let brainMaze = 0;
    if (brainDome > 0.005) {
      const bw = fbm(nx * 24.0 + seed, ny * 24.0 + seed, 3) * 4.6;
      brainMaze = Math.sin((nx * 66.0 + ny * 40.0) + bw * 2.9) * 0.5 + 0.5;
      brainMaze = brainMaze * brainMaze * smoothstep(0.005, 0.032, brainDome);
    }

    const field = core
      + attach * ((strata - 0.48) * 0.13 + (crag - 0.42) * 0.10 + (grain - 0.5) * 0.026)
      + brainDome * 0.58 + brainMaze * 0.032;

    return { field, strata, crag, grain, brain: brainDome > 0.015 ? (0.35 + brainMaze * 0.65) : 0 };
  }

  function buildPhotorealReefLayers(w, h, isTropicalReef) {
    // High-resolution 960x540 cached reef layer for razor-sharp limestone & sand detail on 1080p/Retina displays!
    const rw = Math.min(960, Math.max(560, Math.round(w * 0.78)));
    const rh = Math.max(315, Math.round((rw * h) / Math.max(1, w)));
    const key = `${rw}x${rh}|${isTropicalReef ? 1 : 0}`;
    if (reefCache.key === key && reefCache.bgCanvas) return reefCache;

    const bg = createLayerCanvas(rw, rh);
    const bctx = bg.getContext("2d");
    const fg = createLayerCanvas(rw, rh);
    const fctx = fg.getContext("2d");

    const img = bctx.createImageData(rw, rh);
    const d = img.data;
    const seed = isTropicalReef ? 19.3 : 5.7;

    const cw = reefCache.causticW, ch = reefCache.causticH;
    const cmask = new Float32Array(cw * ch);
    const lx = -0.24, ly = -0.84, lz = 0.49;

    for (let y = 0; y < rh; y++) {
      const ny = y / rh;
      for (let x = 0; x < rw; x++) {
        const nx = x / rw;
        const idx = (y * rw + x) * 4;

        // 1. Vibrant SereneScreen Caribbean Reef Water Column (overhead halide shimmer right-of-center!)
        const lampDist = Math.hypot((nx - 0.56) * 0.92, ny * 1.04);
        const lamp = Math.max(0, 1.0 - lampDist * 0.88);
        const lampSq = lamp * lamp;
        let R = (isTropicalReef ? 8 : 6)  + (1 - ny) * (isTropicalReef ? 26 : 20) + lampSq * 48;
        let G = (isTropicalReef ? 56 : 46) + (1 - ny) * (isTropicalReef ? 118 : 106) + lampSq * 102;
        let B = (isTropicalReef ? 104 : 92) + (1 - ny) * (isTropicalReef ? 118 : 112) + lampSq * 76;

        // Distant atmospheric reef silhouettes veiled in deep turquoise-blue water haze
        const farRidge = 0.49 + Math.sin(nx * 4.6 + 1.4) * 0.09 + (fbm(nx * 4.4 + seed, 1.8, 3) - 0.5) * 0.16;
        if (ny > farRidge && ny < 0.84) {
          const farTex = 0.78 + 0.22 * fbm(nx * 14.0, ny * 14.0, 2);
          const blend = smoothstep(farRidge, farRidge + 0.018, ny) * 0.40;
          R = R * (1 - blend) + (4 * farTex) * blend;
          G = G * (1 - blend) + (34 * farTex) * blend;
          B = B * (1 - blend) + (72 * farTex) * blend;
        }

        // Deep dark-indigo grotto interior inside asymmetric archway (x = 0.575)
        const dCaveBg = Math.hypot((nx - 0.575) * 2.45 + (ny - 0.72) * 0.42, (ny - 0.74) * 3.30);
        if (dCaveBg < 0.32) {
          const dark = smoothstep(0.32, 0.11, dCaveBg) * 0.78;
          R *= (1 - dark); G *= (1 - dark * 0.84); B *= (1 - dark * 0.66);
        }

        let causticStrength = 0.0;

        // 2. Per-pixel 3D Normal-Mapped & Self-Shadowed Live-Rock Coral Reef Pinnacle & Arch!
        const rf = evalReefField(nx, ny, seed);
        if (rf.field > 0.0) {
          const eps = 0.0024;
          const rxH = evalReefField(nx + eps, ny, seed).field;
          const ryH = evalReefField(nx, ny + eps, seed).field;
          let gx = (rf.field - rxH) / eps;
          let gy = (rf.field - ryH) / eps;
          let gz = 4.0;
          const invLen = 1.0 / Math.hypot(gx, gy, gz);
          gx *= invLen; gy *= invLen; gz *= invLen;

          const ndl = Math.max(0, gx * lx + gy * ly + gz * lz);
          let shadow = 1.0;
          for (let st = 1; st <= 3; st++) {
            const sDist = st * 0.014;
            const sH = evalReefField(nx + lx * sDist * 0.7, ny + ly * sDist, seed).field;
            if (sH > rf.field + st * 0.012) shadow -= 0.22;
          }
          shadow = clamp(shadow, 0.32, 1.0);

          const microGrit = (hash2(x, y) - 0.5) * 18.0;
          const pore = smoothstep(0.18, 0.72, rf.strata * 0.55 + rf.crag * 0.45);
          const cavity = clamp(0.34 + pore * 0.66, 0.28, 1.0);
          const diff = (0.19 + 0.85 * ndl * shadow) * cavity;

          let rBase = 150 + rf.grain * 40 + microGrit;
          let gBase = 138 + rf.grain * 34 + microGrit * 0.9;
          let bBase = 114 + rf.grain * 26 + microGrit * 0.7;

          if (rf.brain > 0.05) {
            const ridge = clamp((rf.brain - 0.35) / 0.65, 0, 1);
            rBase = 62 + ridge * 194;
            gBase = 104 + ridge * 146;
            bBase = 48 + ridge * 58;
          } else {
            const sandDust = smoothstep(0.36, 0.76, -gy) * shadow * 0.64;
            if (sandDust > 0.01) {
              rBase = rBase * (1 - sandDust) + 218 * sandDust;
              gBase = gBase * (1 - sandDust) + 204 * sandDust;
              bBase = bBase * (1 - sandDust) + 166 * sandDust;
            }
            const coralline = smoothstep(0.54, 0.75, fbm(nx * 8.5 + 3.1, ny * 8.5 + 1.4, 3)) * 0.80;
            if (coralline > 0.01) {
              rBase = rBase * (1 - coralline) + 186 * coralline;
              gBase = gBase * (1 - coralline) + 72 * coralline;
              bBase = bBase * (1 - coralline) + 134 * coralline;
            }
            const ochre = smoothstep(0.62, 0.80, fbm(nx * 11.0 + 7.2, ny * 11.0 + 9.1, 3)) * 0.65;
            if (ochre > 0.01) {
              rBase = rBase * (1 - ochre) + 190 * ochre;
              gBase = gBase * (1 - ochre) + 114 * ochre;
              bBase = bBase * (1 - ochre) + 52 * ochre;
            }
          }

          let rCol = rBase * diff + 8 * (1 - diff);
          let gCol = gBase * diff + 40 * (1 - diff);
          let bCol = bBase * diff + 68 * (1 - diff);

          const edge = smoothstep(0.0, 0.011, rf.field);
          R = R * (1 - edge) + rCol * edge;
          G = G * (1 - edge) + gCol * edge;
          B = B * (1 - edge) + bCol * edge;

          causticStrength = Math.max(0, -gy) * ndl * shadow * edge * 0.92;
        }

        // 3. SWEEPING DIAGONAL SUN-DRENCHED IVORY CORAL SAND VALLEY!
        const sandY = 0.775 + (nx - 0.5) * 0.025 + Math.sin(nx * 5.4 + 0.5) * 0.016 + (fbm(nx * 4.5 + seed, 8.2, 3) - 0.5) * 0.030;
        if (ny >= sandY) {
          const depthSand = (ny - sandY) / Math.max(0.01, 1.0 - sandY);
          const edgeSand = smoothstep(sandY, sandY + 0.009, ny);
          const perspY = Math.pow(depthSand, 0.68);
          const warp = fbm(nx * 6.0 + seed, perspY * 7.5, 3) * 3.2;
          const rip = Math.sin(perspY * 36.0 + nx * 7.5 + warp);
          const ripSlope = Math.cos(perspY * 36.0 + nx * 7.5 + warp);
          const grain = (hash2(x, y) - 0.5) * 16.0;
          const glint = hash2(x * 3 + 5, y * 7 + 13) > 0.990 ? 40.0 : 0.0;

          const centerPool = 0.88 + 0.22 * Math.max(0, 1.0 - Math.abs(nx - 0.56) * 1.45);
          const sLight = clamp((0.87 + ripSlope * 0.13 + rip * 0.05 - depthSand * 0.13) * centerPool, 0.54, 1.15);
          let sR = 228 * sLight + grain + glint;
          let sG = 216 * sLight + grain * 0.92 + glint;
          let sB = 182 * sLight + grain * 0.78 + glint * 0.85;

          const trough = Math.max(0, -ripSlope) * 0.24;
          sR = sR * (1 - trough) + 74 * trough;
          sG = sG * (1 - trough) + 148 * trough;
          sB = sB * (1 - trough) + 172 * trough;

          const dShL = Math.hypot((nx - 0.22) * 1.45, (ny - 0.805) * 5.6);
          const dShR = Math.hypot((nx - 0.84) * 1.65, (ny - 0.815) * 5.8);
          const dShC = Math.hypot((nx - 0.57) * 2.2, (ny - 0.805) * 6.5);
          const castSh = Math.max(
            smoothstep(0.42, 0.12, dShL) * 0.54,
            smoothstep(0.40, 0.12, dShR) * 0.48,
            smoothstep(0.28, 0.08, dShC) * 0.36
          );
          sR *= (1 - castSh);
          sG *= (1 - castSh * 0.82);
          sB *= (1 - castSh * 0.62);

          const haze = (1 - depthSand) * 0.24;
          sR = sR * (1 - haze) + 16 * haze;
          sG = sG * (1 - haze) + 94 * haze;
          sB = sB * (1 - haze) + 134 * haze;

          R = R * (1 - edgeSand) + sR * edgeSand;
          G = G * (1 - edgeSand) + sG * edgeSand;
          B = B * (1 - edgeSand) + sB * edgeSand;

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

    // Rich ASYMMETRIC coral reef garden aquascaping (rule-of-thirds composition, zero mirror pairs!)
    const u = Math.min(rw, rh);
    const cr = rng(isTropicalReef ? 0xC08A1999 : 0xC08A2026);

    // Lacy Gorgonian Sea Fans framing dominant left coral pinnacle & lower right shelf
    drawGorgonianFan(bctx, rw * 0.13, rh * 0.45, u * 0.092, -Math.PI * 0.58, u * 0.008, 5, "rgba(182, 58, 50, 0.84)", "rgba(252, 156, 108, 0.76)", cr);
    drawGorgonianFan(bctx, rw * 0.91, rh * 0.58, u * 0.078, -Math.PI * 0.36, u * 0.007, 5, "rgba(148, 48, 128, 0.80)", "rgba(234, 138, 214, 0.72)", cr);

    // Dominant asymmetric Acropora / Staghorn coral garden crowning the left-center pinnacle + smaller right colony
    const drawCoralHoldfast = (hx, hy, hr, col) => {
      bctx.save();
      const sh = bctx.createRadialGradient(hx, hy + hr * 0.15, hr * 0.1, hx, hy + hr * 0.15, hr * 1.55);
      sh.addColorStop(0, "rgba(2, 10, 22, 0.72)"); sh.addColorStop(1, "rgba(2, 10, 22, 0)");
      bctx.fillStyle = sh;
      bctx.beginPath(); bctx.ellipse(hx, hy + hr * 0.18, hr * 1.45, hr * 0.62, 0, 0, Math.PI * 2); bctx.fill();
      const hg = bctx.createRadialGradient(hx - hr * 0.2, hy - hr * 0.15, hr * 0.05, hx, hy, hr);
      hg.addColorStop(0, `rgb(${Math.min(255, col[0] + 24)},${Math.min(255, col[1] + 24)},${Math.min(255, col[2] + 24)})`);
      hg.addColorStop(0.65, `rgb(${Math.round(col[0] * 0.58)},${Math.round(col[1] * 0.58)},${Math.round(col[2] * 0.58)})`);
      hg.addColorStop(1, "rgba(18, 28, 34, 0.85)");
      bctx.fillStyle = hg;
      bctx.beginPath(); bctx.ellipse(hx, hy + hr * 0.04, hr * 1.05, hr * 0.44, 0, 0, Math.PI * 2); bctx.fill();
      bctx.restore();
    };
    drawCoralHoldfast(rw * 0.25, rh * 0.40, u * 0.028, [188, 52, 112]);
    drawStaghornColony(bctx, rw * 0.25, rh * 0.40, u * 0.082, -Math.PI * 0.54, u * 0.011, 4, [188, 52, 112], [255, 202, 232], cr);
    drawCoralHoldfast(rw * 0.32, rh * 0.46, u * 0.024, [212, 92, 58]);
    drawStaghornColony(bctx, rw * 0.32, rh * 0.46, u * 0.062, -Math.PI * 0.42, u * 0.009, 4, [212, 92, 58], [255, 212, 178], cr);
    drawCoralHoldfast(rw * 0.83, rh * 0.54, u * 0.026, [42, 156, 148]);
    drawStaghornColony(bctx, rw * 0.83, rh * 0.54, u * 0.068, -Math.PI * 0.46, u * 0.010, 4, [42, 156, 148], [176, 250, 238], cr);
    if (isTropicalReef) {
      drawCoralHoldfast(rw * 0.62, rh * 0.53, u * 0.022, [132, 74, 202]);
      drawStaghornColony(bctx, rw * 0.62, rh * 0.53, u * 0.054, -Math.PI * 0.52, u * 0.008, 3, [132, 74, 202], [228, 192, 255], cr);
    }

    // 3 staggered varied-size Montipora plate coral tiers (asymmetric heights & colors!)
    drawPlateCoral(bctx, rw * 0.17, rh * 0.59, u * 0.094, u * 0.031, "#dd925c", "#984d2c", "#3a1d14", "#fae0c6", 2.1);
    drawPlateCoral(bctx, rw * 0.35, rh * 0.55, u * 0.066, u * 0.022, "#d8708c", "#8e3454", "#361224", "#ffcce0", 4.7);
    drawPlateCoral(bctx, rw * 0.81, rh * 0.64, u * 0.084, u * 0.028, "#46b89e", "#226e5e", "#10322c", "#c8f8ea", 6.4);

    // Clustered glowing Zoanthid soft-coral polyp carpets hugging rock pockets
    drawZoanthidColony(bctx, rw * 0.44, rh * 0.63, u * 0.048, u * 0.024, [255, 224, 96], [240, 108, 34], cr);
    drawZoanthidColony(bctx, rw * 0.72, rh * 0.74, u * 0.042, u * 0.020, [176, 255, 118], [46, 178, 96], cr);

    // Iconic Giant Tridacna Clam nestled on the sunlit left-center limestone ledge!
    drawTridacnaClam(bctx, rw * 0.40, rh * 0.72, u * 0.066);

    // Natural scattered ivory coral rubble, shells & textured crimson reef starfish resting on bright sand!
    for (let i = 0; i < 74; i++) {
      const px = cr() * rw;
      const py = rh * 0.81 + cr() * (rh * 0.17);
      const prx = u * (0.0032 + cr() * 0.0090);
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
    drawReefStarfish(bctx, rw * 0.69, rh * 0.90, u * 0.044);

    // Foreground coral shelf overhangs (`fgCanvas`) so mid-distance fish weave behind the reef tiers!
    drawPlateCoral(fctx, rw * 0.17, rh * 0.59, u * 0.094, u * 0.031, "#dd925c", "#984d2c", "#3a1d14", "#fae0c6", 2.1);
    drawPlateCoral(fctx, rw * 0.81, rh * 0.64, u * 0.084, u * 0.028, "#46b89e", "#226e5e", "#10322c", "#c8f8ea", 6.4);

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

    // Dorsal & Anal fins (translucent delicate rayed membranes + gossamer-thin Moorish Idol filament)
    if (species === "moorish") {
      const sg = ctx.createLinearGradient(L * 0.06, -H * 0.44, -L * 1.44, -H * 0.68 + tw * 1.7);
      sg.addColorStop(0.0, "rgba(250, 252, 255, 0.94)");
      sg.addColorStop(0.60, "rgba(242, 248, 255, 0.76)");
      sg.addColorStop(1.0, "rgba(232, 246, 255, 0.20)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(L * 0.08, -H * 0.44);
      ctx.bezierCurveTo(L * 0.02, -H * 0.98, -L * 0.50, -H * 1.14 + tw * 0.55, -L * 1.42, -H * 0.74 + tw * 1.75);
      ctx.bezierCurveTo(-L * 0.54, -H * 1.07 + tw * 0.48, -L * 0.06, -H * 0.88, -L * 0.09, -H * 0.38);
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

    // 4. Asymmetric swaying sea-grass / kelp stands & staggered luminous Sea Anemones (zero bilateral mirroring!)
    const kelpStands = [
      { x: 0.04, h: 0.29, y: 0.85 }, { x: 0.08, h: 0.24, y: 0.84 }, { x: 0.115, h: 0.18, y: 0.83 },
      { x: 0.92, h: 0.22, y: 0.85 }, { x: 0.955, h: 0.17, y: 0.86 }
    ];
    for (let k = 0; k < kelpStands.length; k++) {
      const ks = kelpStands[k];
      const kx = ks.x * w, kh = h * ks.h, baseY = h * ks.y;
      ctx.fillStyle = "rgba(8, 28, 32, 0.36)";
      ctx.beginPath(); ctx.ellipse(kx, baseY + u * 0.004, u * 0.026, u * 0.007, 0, 0, Math.PI * 2); ctx.fill();
      for (let b = -2; b <= 2; b++) {
        const bx = kx + b * u * 0.008;
        const bh = kh * (1.0 - Math.abs(b) * 0.16);
        const sw1 = Math.sin(t * 1.35 + k * 1.4 + b * 0.6) * u * 0.020;
        const sw2 = Math.sin(t * 1.35 + k * 1.4 + b * 0.6 + 1.3) * u * 0.042;
        drawTaperedKelpBlade(ctx, bx, baseY, bh, u * (b === 0 ? 0.013 : 0.009), sw1, sw2, b === 0 ? 0.82 : 0.64);
      }
    }
    drawSwayingAnemone(ctx, w * 0.145, h * 0.725, u * 0.058, t, 0.4, "rgb(156, 36, 104)", "rgb(255, 146, 224)");
    drawSwayingAnemone(ctx, w * 0.882, h * 0.692, u * 0.048, t, 2.1, "rgb(28, 126, 102)", "rgb(126, 255, 218)");

    // 5. Depth-sorted tropical fish with 3D patrol turning (foreshortening on turns!) & foreground coral occlusion!
    const activeCount = Math.max(8, Math.min(AQUARIUM_FISH.length, Math.round(AQUARIUM_FISH.length * dMul)));
    const activeFish = AQUARIUM_FISH.slice(0, activeCount).sort((a, b) => a.z - b.z);
    let drewFgReef = false;

    for (let i = 0; i < activeFish.length; i++) {
      const f = activeFish[i];
      if (!drewFgReef && f.z >= 0.68) {
        ctx.drawImage(cache.fgCanvas, 0, 0, w, h);
        drewFgReef = true;
      }

      // Hero foreground fish patrol inside the tank and execute realistic 3D foreshortened turns!
      let fx, fy, headingScale, pitch, tailRate;
      if (f.z >= 0.70 && f.species !== "chromis") {
        const omega = f.speed * 4.4;
        const theta = t * omega + f.phase * Math.PI * 2.0;
        const nx = 0.50 + Math.sin(theta) * 0.41;
        const dxDt = Math.cos(theta) * 0.41 * omega;
        fx = nx * w;
        const yWave = Math.sin(theta * 1.65 + f.phase * 5.0) * f.yAmp + Math.cos(t * 0.55 + f.phase * 9.0) * (f.yAmp * 0.35);
        fy = (f.yBase + yWave) * h;
        const dyDt = Math.cos(theta * 1.65 + f.phase * 5.0) * f.yAmp * omega * 1.65;
        // 3D yaw cosine foreshortening when turning near left/right glass!
        const dirSign = dxDt >= 0 ? 1 : -1;
        const turnFactor = Math.min(1.0, Math.abs(Math.cos(theta)) * 2.6 + 0.24);
        headingScale = dirSign * turnFactor;
        pitch = clamp((dyDt / Math.max(0.08, Math.abs(dxDt) + 0.08)) * 0.22 * dirSign, -0.24, 0.24);
        tailRate = 5.5 + turnFactor * 6.5;
      } else {
        const prog = ((t * f.speed + f.phase) % 1.36) - 0.18;
        fx = (f.dir > 0 ? prog : 1 - prog) * w;
        const yWave = Math.sin(t * (0.72 + f.speed * 4.5) + f.phase * 12.0) * f.yAmp
          + Math.cos(t * 0.42 + f.phase * 7.0) * (f.yAmp * 0.35);
        fy = (f.yBase + yWave) * h;
        const dyDt = Math.cos(t * (0.72 + f.speed * 4.5) + f.phase * 12.0) * f.yAmp * (0.72 + f.speed * 4.5);
        headingScale = f.dir;
        pitch = clamp(dyDt * 0.68, -0.22, 0.22);
        tailRate = 5.0 + f.speed * 26.0;
      }

      const scaleZ = 0.56 + f.z * 0.56;
      const fishLen = u * f.size * scaleZ;
      const tailWag = Math.sin(t * tailRate + f.phase * 15.0);
      const finWag = Math.sin(t * (6.6 + f.speed * 22.0) + f.phase * 11.0 + 1.1);
      const causticPulse = 0.5 + 0.5 * Math.sin(fx * 0.018 + t * 2.4 + fy * 0.01);

      if (fy > h * 0.44) {
        const heightAboveSand = Math.max(0.05, 0.88 - fy / h);
        const sAlpha = clamp(0.28 * (1 - heightAboveSand * 1.8) * f.z, 0, 0.26);
        if (sAlpha > 0.02) {
          ctx.fillStyle = `rgba(4, 16, 30, ${sAlpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(fx + u * 0.014, h * 0.87 + (1 - f.z) * h * 0.03, fishLen * 0.42 * Math.abs(headingScale), fishLen * 0.085, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(headingScale, 1);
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
      // Warm glowing nichrome heating coil radiating subtle orange bloom inside toaster slots
      const glow = ctx.createLinearGradient(bx + bw * 0.22, sy - bh * 0.04, bx + bw * 0.22, sy + bh * 0.06);
      glow.addColorStop(0, "rgba(255, 138, 36, 0)");
      glow.addColorStop(0.55, "rgba(255, 132, 32, 0.85)");
      glow.addColorStop(1, "rgba(255, 72, 14, 0.35)");
      ctx.fillStyle = glow;
      ctx.fillRect(bx + bw * 0.21, sy - bh * 0.025, bw * 0.58, bh * 0.075);
      ctx.fillStyle = "rgba(255, 224, 128, 0.85)";
      ctx.fillRect(bx + bw * 0.25, sy + bh * 0.022, bw * 0.50, Math.max(1.2, bh * 0.018));
    }

    // Crisp horizontal brushed-chrome studio horizon highlight across curved belly
    const sheen = ctx.createLinearGradient(bx, by + bh * 0.38, bx + bw, by + bh * 0.58);
    sheen.addColorStop(0.0, "rgba(255, 255, 255, 0.0)");
    sheen.addColorStop(0.28, "rgba(255, 255, 255, 0.52)");
    sheen.addColorStop(0.54, "rgba(180, 212, 248, 0.18)");
    sheen.addColorStop(1.0, "rgba(255, 255, 255, 0.0)");
    ctx.fillStyle = sheen;
    ctx.fillRect(bx + bw * 0.05, by + bh * 0.42, bw * 0.90, bh * 0.14);

    ctx.fillStyle = "#1c2028";
    ctx.beginPath(); ctx.roundRect(bx + bw * 0.06, by + bh * 0.82, bw * 0.88, bh * 0.16, sz * 0.06); ctx.fill();
    // Classic After Dark red-brown slide lever knob on front-left corner
    ctx.fillStyle = "#9e2a1c";
    ctx.beginPath(); ctx.roundRect(bx - bw * 0.09, by + bh * 0.44, bw * 0.17, bh * 0.13, sz * 0.05); ctx.fill();
    ctx.fillStyle = "rgba(255, 210, 185, 0.55)";
    ctx.fillRect(bx - bw * 0.07, by + bh * 0.46, bw * 0.11, Math.max(1, bh * 0.025));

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
    if (darkness > 0.85) {
      g.addColorStop(0, "#3b2310"); g.addColorStop(0.55, "#221208"); g.addColorStop(1, "#0f0704");
    } else if (darkness > 0.68) {
      g.addColorStop(0, "#ba7228"); g.addColorStop(0.65, "#824516"); g.addColorStop(1, "#52280c");
    } else if (darkness > 0.48) {
      g.addColorStop(0, "#e2a64c"); g.addColorStop(0.65, "#b66c28"); g.addColorStop(1, "#7c4218");
    } else {
      g.addColorStop(0, "#fae08e"); g.addColorStop(0.65, "#dba04a"); g.addColorStop(1, "#9a5c22");
    }
    ctx.fillStyle = g;
    ctx.save(); ctx.scale(0.86, 0.88); ctx.fill(); ctx.restore();

    // Fine toasted bread crumb pores for crisp texture at 4K
    ctx.fillStyle = "rgba(74, 38, 12, 0.24)";
    for (let k = 0; k < 7; k++) {
      const px = ((k * 37 % 11) / 11 - 0.5) * w * 0.55;
      const py = ((k * 53 % 11) / 11 - 0.5) * h * 0.52;
      ctx.beginPath(); ctx.arc(px, py, Math.max(0.8, w * 0.025), 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = "rgba(255, 224, 92, 0.48)";
    ctx.beginPath(); ctx.ellipse(w * 0.02, h * 0.02, w * 0.25, h * 0.19, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff4a8";
    ctx.save(); ctx.rotate(0.18); ctx.fillRect(-w * 0.12, -h * 0.10, w * 0.24, h * 0.20); ctx.restore();
  }

  function drawHiDefToasters(ctx, w, h, elapsed, palKey, density) {
    const t = elapsed * 1.1;
    const u = Math.min(w, h);
    const dMul = density === "low" ? 0.65 : density === "high" ? 1.25 : 1.0;

    // Authentic After Dark pitch-black studio void so mirror chrome & pure white angel wings pop cleanly
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#000000"); sky.addColorStop(0.7, "#010206"); sky.addColorStop(1, "#040812");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

    const count = Math.max(6, Math.min(TOASTER_CAST.length, Math.round(TOASTER_CAST.length * dMul * 0.82)));
    for (let i = 0; i < count; i++) {
      const item = TOASTER_CAST[i];
      const prog = ((t * item.speed + item.x0) % 1.32) - 0.16;
      const px = (1 - prog) * w;
      const py = (((item.y0 + prog * 0.68) % 1.26) - 0.13) * h;
      const sz = u * (0.068 + item.z * 0.068);
      const bob = Math.sin(t * item.flapFreq + item.flapPhase) * sz * 0.08;

      ctx.save();
      ctx.translate(px, py + bob);
      if (item.isToast) {
        const td = window.__starfieldSaverOpts?.toastDarkness;
        const darkVal = td === "light" ? 0.25 : td === "medium" ? 0.52 : td === "dark" ? 0.74 : td === "burnt" ? 0.94 : item.toastDarkness;
        ctx.rotate(Math.sin(t * 1.8 + item.flapPhase) * 0.14 - 0.18);
        drawHiDefToast(ctx, sz, darkVal);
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

    // Multi-Act Sierra Island Story State Machine (4 comedic acts + warm dusk/starry-twilight wash)
    const actIdx = Math.floor(t / 12.0) & 3;
    const actFrac = (t / 12.0) % 1;
    const duskAmt = Math.max(0, Math.sin(t * 0.14 - 0.5)) * 0.42;
    if (duskAmt > 0.02) {
      const dg = ctx.createLinearGradient(0, 0, 0, horizon * 1.15);
      dg.addColorStop(0, `rgba(18, 22, 66, ${duskAmt.toFixed(3)})`);
      dg.addColorStop(0.55, `rgba(188, 78, 42, ${(duskAmt * 0.72).toFixed(3)})`);
      dg.addColorStop(1, `rgba(16, 20, 48, ${(duskAmt * 0.45).toFixed(3)})`);
      ctx.fillStyle = dg;
      ctx.fillRect(0, 0, w, horizon * 1.15);
      if (duskAmt > 0.18) {
        ctx.fillStyle = `rgba(255, 250, 230, ${((duskAmt - 0.18) * 2.5).toFixed(3)})`;
        for (let st = 0; st < 18; st++) {
          const stx = w * hash2(st, 91), sty = horizon * (0.06 + hash2(st, 37) * 0.48);
          ctx.beginPath(); ctx.arc(stx, sty, Math.max(1.2, u * 0.0018), 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // Act 1 prop: Distant cargo steamer chugging across horizon + beach SOS rock sign + soaring orange flare!
    if (actIdx === 1) {
      const shipX = w * (0.06 + actFrac * 0.88), shipY = horizon - u * 0.006;
      const sw = u * 0.095, sh = u * 0.024;
      ctx.fillStyle = "#8e221c"; ctx.fillRect(shipX - sw * 0.5, shipY - sh * 0.55, sw, sh * 0.55);
      ctx.fillStyle = "#eaeef0"; ctx.fillRect(shipX - sw * 0.24, shipY - sh * 1.18, sw * 0.48, sh * 0.65);
      ctx.fillStyle = "#242830"; ctx.fillRect(shipX - sw * 0.06, shipY - sh * 1.65, sw * 0.14, sh * 0.50);
      for (let p = 0; p < 4; p++) {
        const pp = (t * 0.8 + p * 0.25) % 1;
        ctx.fillStyle = `rgba(56, 60, 72, ${((1 - pp) * 0.45).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(shipX - pp * u * 0.08, shipY - sh * 1.8 - pp * u * 0.05, u * (0.006 + pp * 0.015), 0, Math.PI * 2); ctx.fill();
      }
      // Foreground beach stones spelling "S O S"
      ctx.save();
      ctx.font = `bold ${Math.max(8, Math.round(u * 0.022))}px monospace`;
      ctx.fillStyle = "rgba(62, 54, 46, 0.86)";
      ctx.textAlign = "center";
      ctx.fillText("S O S", ix - irx * 0.06, iy + iry * 0.56);
      ctx.restore();
      // Rising red-orange rescue signal flare arc mid-act
      if (actFrac > 0.22 && actFrac < 0.76) {
        const fp = (actFrac - 0.22) / 0.54;
        const flx = ix + irx * 0.05 + fp * u * 0.12;
        const fly = iy - fp * u * 0.38 + fp * fp * u * 0.20;
        const fg2 = ctx.createRadialGradient(flx, fly, 0.5, flx, fly, u * 0.048);
        fg2.addColorStop(0, "rgba(255, 245, 210, 0.95)");
        fg2.addColorStop(0.35, "rgba(255, 92, 34, 0.65)");
        fg2.addColorStop(1, "rgba(255, 50, 12, 0)");
        ctx.fillStyle = fg2;
        ctx.beginPath(); ctx.arc(flx, fly, u * 0.048, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Act 2 prop: Corked message-in-a-bottle + turreted sandcastle + scuttling red crab!
    if (actIdx === 2) {
      const bProg = Math.min(1, actFrac * 1.25);
      const bx = ix - irx * (1.38 - bProg * 0.45);
      const by = iy + iry * 0.55 + Math.sin(t * 3.8) * u * 0.008;
      ctx.save(); ctx.translate(bx, by); ctx.rotate(-0.35 + Math.sin(t * 2.6) * 0.14);
      ctx.fillStyle = "rgba(108, 220, 184, 0.78)";
      ctx.fillRect(-u * 0.016, -u * 0.007, u * 0.026, u * 0.014);
      ctx.fillRect(u * 0.010, -u * 0.0035, u * 0.010, u * 0.007);
      ctx.fillStyle = "#eee0b2"; ctx.fillRect(-u * 0.011, -u * 0.0035, u * 0.016, u * 0.007);
      ctx.fillStyle = "#8a562a"; ctx.fillRect(u * 0.019, -u * 0.004, u * 0.005, u * 0.008);
      ctx.restore();
      // Sandcastle on sunlit sand
      const scx = ix + irx * 0.04, scy = iy + iry * 0.30;
      const castleH = Math.min(1, actFrac * 2.2) * u * 0.036;
      ctx.fillStyle = "#d8b46e";
      ctx.fillRect(scx - u * 0.028, scy - castleH * 0.65, u * 0.056, castleH * 0.65);
      ctx.fillStyle = "#c8a25a";
      ctx.fillRect(scx - u * 0.032, scy - castleH, u * 0.015, castleH);
      ctx.fillRect(scx + u * 0.017, scy - castleH, u * 0.015, castleH);
      ctx.fillRect(scx - u * 0.009, scy - castleH * 1.18, u * 0.018, castleH * 1.18);
      ctx.fillStyle = "#7c5e32";
      ctx.beginPath(); ctx.arc(scx, scy, u * 0.0065, Math.PI, 0); ctx.fill();
      // Scuttling red crab
      const crabX = ix - irx * 0.12 + Math.sin(t * 2.4) * irx * 0.38;
      const crabY = iy + iry * 0.56 + Math.cos(t * 9.0) * u * 0.002;
      ctx.fillStyle = "#d93424";
      ctx.beginPath(); ctx.ellipse(crabX, crabY, u * 0.011, u * 0.0065, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#b82418"; ctx.lineWidth = Math.max(1.2, u * 0.0026);
      ctx.beginPath();
      ctx.moveTo(crabX - u * 0.009, crabY - u * 0.002); ctx.lineTo(crabX - u * 0.016, crabY - u * 0.010);
      ctx.moveTo(crabX + u * 0.009, crabY - u * 0.002); ctx.lineTo(crabX + u * 0.016, crabY - u * 0.010);
      ctx.stroke();
    }

    // Act 3 prop: Rope hammock between palm & shelter + falling coconut drop!
    if (actIdx === 3) {
      const hmX0 = pbx - u * 0.018, hmY0 = pby - u * 0.092;
      const hmX1 = hx - u * 0.044, hmY1 = hy - u * 0.046;
      const sag = u * 0.036 + Math.sin(t * 1.8) * u * 0.005;
      ctx.strokeStyle = "#d8c494"; ctx.lineWidth = Math.max(2, u * 0.005);
      ctx.beginPath();
      ctx.moveTo(hmX0, hmY0);
      ctx.quadraticCurveTo((hmX0 + hmX1) * 0.5, (hmY0 + hmY1) * 0.5 + sag, hmX1, hmY1);
      ctx.stroke();
      // Falling coconut drop between actFrac 0.62 and 0.84
      if (actFrac > 0.62 && actFrac < 0.88) {
        const cf = Math.min(1, (actFrac - 0.62) / 0.18);
        const dropY = (pty + u * 0.020) + cf * cf * (pby - pty - u * 0.024);
        const dropX = ptx + u * 0.012;
        ctx.fillStyle = "#5c3416";
        ctx.beginPath(); ctx.arc(dropX, dropY, u * 0.0095, 0, Math.PI * 2); ctx.fill();
        if (cf >= 0.98) {
          const puff = (actFrac - 0.80) / 0.08;
          ctx.fillStyle = `rgba(242, 224, 178, ${Math.max(0, (1 - puff) * 0.55).toFixed(3)})`;
          ctx.beginPath(); ctx.ellipse(dropX, pby, u * (0.012 + puff * 0.026), u * 0.007, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // Articulated shaded Johnny Castaway (positioned & posed by active island act!)
    const jx = actIdx === 0 ? (ix - irx * 0.58)
      : actIdx === 1 ? (ix + Math.sin(t * 2.2) * irx * 0.18)
      : actIdx === 2 ? (ix - irx * 0.52)
      : (fx - u * 0.048);
    const jumpOff = actIdx === 1 ? Math.abs(Math.sin(t * 7.5)) * u * 0.024 : 0;
    const jy = iy + iry * 0.06 - jumpOff;
    const jh = u * 0.072;
    ctx.fillStyle = "rgba(38, 28, 12, 0.32)";
    ctx.beginPath(); ctx.ellipse(jx, jy + jumpOff + jh * 0.14, jh * 0.26, jh * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    const step = (actIdx === 1 ? Math.sin(t * 7.5) : Math.sin(t * 2.2) * 0.35) * jh * 0.12;
    ctx.strokeStyle = "#d4986a"; ctx.lineWidth = Math.max(2, jh * 0.095); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(jx - jh * 0.06, jy - jh * 0.22); ctx.lineTo(jx - jh * 0.08 + step, jy + jh * 0.10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(jx + jh * 0.06, jy - jh * 0.22); ctx.lineTo(jx + jh * 0.08 - step, jy + jh * 0.10); ctx.stroke();
    ctx.fillStyle = "#eceae0"; ctx.fillRect(jx - jh * 0.14, jy - jh * 0.34, jh * 0.28, jh * 0.16);
    ctx.fillStyle = "#c83c34"; ctx.beginPath(); ctx.roundRect(jx - jh * 0.15, jy - jh * 0.66, jh * 0.30, jh * 0.36, jh * 0.06); ctx.fill();
    const wave = Math.sin(t * (actIdx === 1 ? 11.0 : 4.5)) * (actIdx === 1 ? 0.95 : 0.35);
    ctx.strokeStyle = "#e0a272";
    ctx.beginPath(); ctx.moveTo(jx - jh * 0.14, jy - jh * 0.58); ctx.lineTo(jx - jh * 0.34, jy - jh * (actIdx === 1 ? 1.05 + wave * 0.22 : 0.72 + wave * 0.15)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(jx + jh * 0.14, jy - jh * 0.58); ctx.lineTo(jx + jh * 0.34, jy - jh * (actIdx === 1 ? 1.02 - wave * 0.22 : 0.70 - wave * 0.15)); ctx.stroke();
    ctx.fillStyle = "#e8ac7a"; ctx.beginPath(); ctx.arc(jx, jy - jh * 0.80, jh * 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#e0b444"; ctx.beginPath(); ctx.arc(jx, jy - jh * 0.84, jh * 0.15, Math.PI, 0); ctx.fill();
    ctx.fillStyle = "#a86a2a"; ctx.beginPath(); ctx.arc(jx, jy - jh * 0.74, jh * 0.12, 0, Math.PI); ctx.fill();

    // Act 0 prop: Bamboo fishing rod + line + bobbing float + reeling in leaping fish or soggy boot!
    if (actIdx === 0) {
      const reeling = actFrac > 0.56;
      const reelP = reeling ? Math.min(1, (actFrac - 0.56) / 0.30) : 0;
      const bend = reeling ? Math.sin(reelP * Math.PI) * jh * 0.28 : 0;
      const tipX = jx - jh * (1.42 - reelP * 0.36), tipY = jy - jh * 1.38 + bend + Math.sin(t * 3.2) * jh * 0.08;
      ctx.strokeStyle = "#a87e36"; ctx.lineWidth = Math.max(1.5, jh * 0.036);
      ctx.beginPath(); ctx.moveTo(jx - jh * 0.30, jy - jh * 0.68); ctx.quadraticCurveTo(jx - jh * 0.92, jy - jh * 1.32, tipX, tipY); ctx.stroke();
      const waterY = iy + iry * 0.58;
      const bobX = tipX - jh * (0.22 - reelP * 0.14);
      const bobY = waterY - reelP * jh * 0.72 + Math.sin(t * (reeling ? 9.5 : 4.8)) * u * 0.008;
      ctx.strokeStyle = "rgba(235, 245, 255, 0.72)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(bobX, bobY); ctx.stroke();
      if (!reeling) {
        ctx.fillStyle = "#ec302a"; ctx.beginPath(); ctx.arc(bobX, bobY, u * 0.007, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fafaf8"; ctx.beginPath(); ctx.arc(bobX, bobY + u * 0.003, u * 0.005, 0, Math.PI); ctx.fill();
      } else {
        // Splash ring at water break
        if (reelP < 0.45) {
          ctx.strokeStyle = `rgba(236, 250, 255, ${((1 - reelP / 0.45) * 0.7).toFixed(3)})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.ellipse(bobX, waterY, u * (0.012 + reelP * 0.06), u * 0.007, 0, 0, Math.PI * 2); ctx.stroke();
        }
        const caughtBoot = (Math.floor(t / 48.0) & 1) === 1;
        if (caughtBoot) {
          // Dripping soggy old brown leather boot!
          ctx.fillStyle = "#5c3c22";
          ctx.fillRect(bobX - u * 0.007, bobY, u * 0.013, u * 0.018);
          ctx.fillRect(bobX - u * 0.007, bobY + u * 0.013, u * 0.022, u * 0.008);
          ctx.fillStyle = "#3a2414";
          ctx.fillRect(bobX - u * 0.007, bobY + u * 0.020, u * 0.022, u * 0.003);
        } else {
          // Shimmering silver island fish wiggling on the hook!
          ctx.save(); ctx.translate(bobX, bobY + u * 0.012); ctx.rotate(Math.sin(t * 18.0) * 0.28);
          ctx.fillStyle = "#88d4ee";
          ctx.beginPath(); ctx.ellipse(0, 0, u * 0.008, u * 0.016, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#3e88aa";
          ctx.beginPath(); ctx.moveTo(0, u * 0.014); ctx.lineTo(-u * 0.009, u * 0.025); ctx.lineTo(u * 0.009, u * 0.025); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
    } else if (actIdx === 3) {
      // Act 3 prop: Roasting stick over campfire!
      ctx.strokeStyle = "#784e26"; ctx.lineWidth = Math.max(1.4, jh * 0.032);
      ctx.beginPath(); ctx.moveTo(jx + jh * 0.30, jy - jh * 0.62); ctx.lineTo(fx, fy - u * 0.020); ctx.stroke();
      ctx.fillStyle = "#f2e8ce"; ctx.beginPath(); ctx.ellipse(fx, fy - u * 0.022, u * 0.006, u * 0.0045, 0, 0, Math.PI * 2); ctx.fill();
    }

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
  // 18. HI-DEF AFTER DARK DAREDEVIL DAN (stadium spotlights, school buses, blazing fire ring & stunt jumper)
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

  // =========================================================================
  // 21. HI-DEF OS X BEACH (cached photorealistic sunlit surf & golden shoreline with Ken Burns drift)
  // =========================================================================
  const osxBeachCache = { key: "", canvas: null };
  function buildOsxBeachBackdrop(w, h) {
    const rw = Math.min(720, Math.max(440, Math.round(w * 0.62)));
    const rh = Math.max(248, Math.round((rw * h) / Math.max(1, w)));
    const key = `${rw}x${rh}`;
    if (osxBeachCache.key === key && osxBeachCache.canvas) return osxBeachCache.canvas;
    const c = createLayerCanvas(rw, rh);
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(rw, rh);
    const d = img.data;
    const horizon = Math.round(rh * 0.44);

    for (let y = 0; y < rh; y++) {
      const ny = y / rh;
      for (let x = 0; x < rw; x++) {
        const nx = x / rw;
        let R, G, B;
        if (y < horizon) {
          const sy = y / horizon;
          const hm = Math.pow(sy, 1.5);
          R = 26 + hm * 176; G = 112 + hm * 124; B = 204 + hm * 48;
          const sunD = Math.hypot((nx - 0.78) * (rw / rh), (sy - 0.30) * 0.44);
          const sg = Math.exp(-sunD * 3.6);
          R += sg * 76; G += sg * 60; B += sg * 24;
          const clEnv = smoothstep(0.08, 0.28, sy) * smoothstep(0.90, 0.48, sy);
          const cl = smoothstep(0.49, 0.76, fbm(nx * 4.2 + 1.2, sy * 3.0 + 0.6, 5)) * clEnv;
          if (cl > 0.01) {
            const top = clamp(fbm(nx * 4.25 + 1.2, sy * 3.0 + 0.46, 4) - 0.45 + 0.62, 0.2, 1.0);
            R = R * (1 - cl * 0.88) + (176 + top * 78) * cl * 0.88;
            G = G * (1 - cl * 0.88) + (194 + top * 60) * cl * 0.88;
            B = B * (1 - cl * 0.88) + (214 + top * 40) * cl * 0.88;
          }
        } else {
          const wy = (y - horizon) / Math.max(1, rh - horizon);
          // Diagonal tropical shoreline curve (open turquoise sea on upper-left -> sweeping golden sand bottom-right!)
          const shore = 0.56 - (nx - 0.5) * 0.28 + Math.sin(nx * 5.2 + 0.4) * 0.045 + (fbm(nx * 6.0, 2.2, 3) - 0.5) * 0.05;
          if (wy < shore) {
            const depthF = wy / Math.max(0.05, shore);
            const persp = 1.0 / (0.10 + wy * 0.90);
            const swell = (fbm(nx * persp * 2.2, persp * 4.2, 3) - 0.5) * 0.85;
            // Deep cerulean horizon -> luminous turquoise shallows!
            R = 10 + depthF * 38 + swell * 20;
            G = 86 + depthF * 116 + swell * 32;
            B = 156 + depthF * 58 + swell * 28;
            // Rolling turquoise-white breaking wave crests parallel to shore
            const distToShore = shore - wy;
            const waveBand = Math.sin(distToShore * 44.0 + fbm(nx * 9.0, wy * 16.0, 3) * 3.8);
            const foam = smoothstep(0.55, 0.92, waveBand) * smoothstep(0.32, 0.02, distToShore);
            if (foam > 0.01) {
              const fa = foam * 0.85;
              R = R * (1 - fa) + 244 * fa; G = G * (1 - fa) + 252 * fa; B = B * (1 - fa) + 255 * fa;
            }
          } else {
            const sDist = wy - shore;
            const wet = smoothstep(0.18, 0.0, sDist);
            const grain = (hash2(x, y) - 0.5) * 14.0;
            const dune = fbm(nx * 14.0, wy * 22.0, 3) * 18.0;
            // Warm wet reflective sand near water -> sunlit golden ivory beach sand!
            R = (232 - wet * 68) + dune + grain;
            G = (204 - wet * 56) + dune * 0.85 + grain * 0.9;
            B = (152 - wet * 24) + dune * 0.60 + grain * 0.7;
            // Sky reflection sheen on wet shoreline sand
            R += wet * 16; G += wet * 32; B += wet * 48;
            // Lacy white seafoam swash line right at shore edge
            const swash = smoothstep(0.045, 0.0, sDist) * (0.45 + 0.55 * smoothstep(0.36, 0.72, fbm(nx * 26.0, wy * 34.0, 3)));
            if (swash > 0.01) {
              R = R * (1 - swash) + 248 * swash; G = G * (1 - swash) + 252 * swash; B = B * (1 - swash) + 255 * swash;
            }
          }
        }
        const idx = (y * rw + x) * 4;
        d[idx] = clamp(Math.round(R), 0, 255);
        d[idx + 1] = clamp(Math.round(G), 0, 255);
        d[idx + 2] = clamp(Math.round(B), 0, 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    osxBeachCache.key = key; osxBeachCache.canvas = c;
    return c;
  }

  function drawHiDefOsxBeach(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.55, u = Math.min(w, h);
    const plate = getScenicPlate("osx_beach");
    const bg = plate || buildOsxBeachBackdrop(w, h);
    // Authentic Mac OS X Ken Burns slow pan & gentle zoom over 16:9 scenic plate
    const zoom = 1.07 + Math.sin(t * 0.25) * 0.04;
    const panX = Math.sin(t * 0.18) * w * 0.03;
    const panY = Math.cos(t * 0.16) * h * 0.018;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.translate(w * 0.5 + panX, h * 0.5 + panY);
    ctx.scale(zoom, zoom);
    if (plate) drawCoverPlate(ctx, plate, -w * 0.5, -h * 0.5, w, h);
    else ctx.drawImage(bg, -w * 0.5, -h * 0.5, w, h);

    // Animated sparkling golden-hour sun glints aligned to the ocean reflection path
    ctx.globalCompositeOperation = "screen";
    const gr = rng(0xBEAC4202);
    for (let i = 0; i < 95; i++) {
      const f = Math.pow(gr(), 1.45);
      const gx = w * (0.18 + (gr() - 0.5) * 0.42);
      const gy = -h * 0.02 + f * h * 0.25;
      const tw = Math.max(0, Math.sin(t * (3.2 + (i % 4)) + i * 1.9));
      if (tw < 0.35) continue;
      ctx.fillStyle = `rgba(255, 244, 198, ${(tw * tw * 0.62).toFixed(3)})`;
      ctx.beginPath(); ctx.ellipse(gx, gy, u * (0.005 + f * 0.016), Math.max(0.7, f * 1.4), 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
    // Distant gliding seabirds silhouettes across warm golden sky
    ctx.strokeStyle = "rgba(44, 48, 62, 0.56)";
    ctx.lineWidth = Math.max(1.1, u * 0.0022);
    for (let b = 0; b < 3; b++) {
      const bx = (((t * 0.024 + b * 0.31) % 1.24) - 0.62) * w;
      const by = -h * (0.16 + b * 0.065) + Math.sin(t * 1.6 + b * 2.1) * h * 0.015;
      const flap = Math.sin(t * 5.2 + b * 1.8) * u * 0.009;
      ctx.beginPath();
      ctx.moveTo(bx - u * 0.015, by - flap);
      ctx.quadraticCurveTo(bx - u * 0.006, by - u * 0.006, bx, by);
      ctx.quadraticCurveTo(bx + u * 0.006, by - u * 0.006, bx + u * 0.015, by - flap);
      ctx.stroke();
    }
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 22. HI-DEF OS X FOREST (cached misty sunlit autumn redwood forest with volumetric sunbeams)
  // =========================================================================
  const osxForestCache = { key: "", canvas: null };
  function buildOsxForestBackdrop(w, h) {
    const rw = Math.min(720, Math.max(440, Math.round(w * 0.62)));
    const rh = Math.max(248, Math.round((rw * h) / Math.max(1, w)));
    const key = `${rw}x${rh}`;
    if (osxForestCache.key === key && osxForestCache.canvas) return osxForestCache.canvas;
    const c = createLayerCanvas(rw, rh);
    const ctx = c.getContext("2d");
    const u = Math.min(rw, rh);

    // Warm misty golden morning forest atmosphere
    const bg = ctx.createLinearGradient(0, 0, rw * 0.4, rh);
    bg.addColorStop(0.0, "#243422"); bg.addColorStop(0.35, "#465830");
    bg.addColorStop(0.68, "#2a321e"); bg.addColorStop(1.0, "#12180e");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, rw, rh);

    // Glowing morning mist pool shining through upper-left forest clearing
    const sunG = ctx.createRadialGradient(rw * 0.28, rh * 0.18, 2, rw * 0.28, rh * 0.24, u * 0.72);
    sunG.addColorStop(0.0, "rgba(255, 240, 178, 0.88)");
    sunG.addColorStop(0.35, "rgba(232, 186, 102, 0.36)");
    sunG.addColorStop(1.0, "rgba(62, 82, 42, 0)");
    ctx.fillStyle = sunG; ctx.fillRect(0, 0, rw, rh);

    // 3 atmospheric depth layers of towering redwood/birch trunks & autumn foliage
    const fr = rng(0xF08E5701);
    const layers = [
      { count: 14, col: "#2a3422", hi: "#5e6a42", minW: 0.014, maxW: 0.026, mist: 0.45 },
      { count: 10, col: "#1e2018", hi: "#684828", minW: 0.026, maxW: 0.048, mist: 0.25 },
      { count: 6,  col: "#14120e", hi: "#58341c", minW: 0.052, maxW: 0.088, mist: 0.0 }
    ];
    for (let li = 0; li < layers.length; li++) {
      const L = layers[li];
      for (let i = 0; i < L.count; i++) {
        const tx = (i / (L.count - 0.5)) * rw + (fr() - 0.5) * rw * 0.12;
        const tw = u * (L.minW + fr() * (L.maxW - L.minW));
        const lean = (fr() - 0.5) * u * 0.05;
        const tg = ctx.createLinearGradient(tx - tw * 0.5, 0, tx + tw * 0.5, 0);
        tg.addColorStop(0.0, L.hi); tg.addColorStop(0.32, L.col); tg.addColorStop(1.0, "#0b0c09");
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(tx - tw * 0.56, rh); ctx.lineTo(tx - tw * 0.42 + lean, 0);
        ctx.lineTo(tx + tw * 0.42 + lean, 0); ctx.lineTo(tx + tw * 0.58, rh);
        ctx.closePath(); ctx.fill();

        // Painterly autumn maple/oak canopy boughs (layered organic leaf clusters, zero bokeh dots!)
        if (li <= 1) {
          const boughCols = ["#c85a1a", "#e49c28", "#962e16", "#3f6a28", "#b8741e", "#e0b844"];
          const branchCount = li === 0 ? 3 : 4;
          for (let b = 0; b < branchCount; b++) {
            const side = b % 2 === 0 ? 1 : -1;
            const by = rh * (0.04 + fr() * 0.36);
            const bLen = u * (0.14 + fr() * 0.16);
            ctx.strokeStyle = L.col;
            ctx.lineWidth = Math.max(1.5, tw * 0.18);
            ctx.beginPath(); ctx.moveTo(tx, by + bLen * 0.14); ctx.quadraticCurveTo(tx + side * bLen * 0.5, by, tx + side * bLen, by - bLen * 0.12); ctx.stroke();
            for (let k = 0; k < 22; k++) {
              const lx = tx + side * (fr() * bLen * 1.15) + (fr() - 0.5) * u * 0.08;
              const ly = by + (fr() - 0.5) * u * 0.14;
              const lr = u * (0.011 + fr() * 0.018);
              ctx.fillStyle = boughCols[(i + b + k) % boughCols.length];
              ctx.globalAlpha = li === 0 ? 0.62 : 0.84;
              ctx.beginPath();
              ctx.ellipse(lx, ly, lr * 1.4, lr * 0.72, (fr() - 0.5) * 2.2, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalAlpha = 1.0;
          }
        }
        // Subtle vertical redwood bark grooves on foreground trunks
        if (li === 2) {
          ctx.strokeStyle = "rgba(116, 78, 42, 0.28)";
          ctx.lineWidth = 1.1;
          for (let g = -2; g <= 2; g++) {
            ctx.beginPath();
            ctx.moveTo(tx + g * tw * 0.16, rh);
            ctx.lineTo(tx + g * tw * 0.12 + lean, 0);
            ctx.stroke();
          }
        }
      }
      // Subtle atmospheric golden woodland mist between tree layers
      if (L.mist > 0) {
        const mg = ctx.createLinearGradient(0, rh * 0.35, 0, rh);
        mg.addColorStop(0, `rgba(210, 206, 152, ${(L.mist * 0.24).toFixed(3)})`);
        mg.addColorStop(1, `rgba(48, 62, 36, ${(L.mist * 0.16).toFixed(3)})`);
        ctx.fillStyle = mg; ctx.fillRect(0, 0, rw, rh);
      }
    }

    // Lush mossy fern-covered forest floor with fallen sunlit amber leaves
    const floorG = ctx.createLinearGradient(0, rh * 0.78, 0, rh);
    floorG.addColorStop(0, "rgba(28, 42, 18, 0)"); floorG.addColorStop(0.45, "rgba(22, 34, 16, 0.88)"); floorG.addColorStop(1, "#0c1208");
    ctx.fillStyle = floorG; ctx.fillRect(0, rh * 0.78, rw, rh * 0.22);
    osxForestCache.key = key; osxForestCache.canvas = c;
    return c;
  }

  function drawHiDefOsxForest(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.65, u = Math.min(w, h);
    const plate = getScenicPlate("osx_forest");
    const bg = plate || buildOsxForestBackdrop(w, h);
    const zoom = 1.06 + Math.sin(t * 0.22) * 0.04;
    const panX = Math.cos(t * 0.16) * w * 0.025;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.translate(w * 0.5 + panX, h * 0.5);
    ctx.scale(zoom, zoom);
    if (plate) drawCoverPlate(ctx, plate, -w * 0.5, -h * 0.5, w, h);
    else ctx.drawImage(bg, -w * 0.5, -h * 0.5, w, h);
    ctx.restore();

    // Diagonal golden volumetric morning sunbeams slicing through the forest mist!
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 6; i++) {
      const bx = w * (0.12 + i * 0.14) + Math.sin(t * 0.4 + i) * w * 0.02;
      const bw = w * (0.09 + (i % 2) * 0.05);
      const inten = 0.09 + 0.04 * Math.sin(t * 0.8 + i * 1.6);
      ctx.save();
      ctx.translate(bx, 0); ctx.transform(1, 0, 0.36, 1, 0, 0);
      const g = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
      g.addColorStop(0, "rgba(255, 232, 152, 0)");
      g.addColorStop(0.5, `rgba(255, 236, 168, ${inten.toFixed(3)})`);
      g.addColorStop(1, "rgba(255, 232, 152, 0)");
      ctx.fillStyle = g; ctx.fillRect(-bw * 0.5, 0, bw, h * 1.05);
      ctx.restore();
    }
    ctx.restore();

    // Drifting sunlit golden forest pollen motes & tumbling autumn leaves
    const lr = rng(0xA070341F);
    for (let i = 0; i < 36; i++) {
      const fx = (((lr() + t * 0.025 + Math.sin(t * 0.9 + i) * 0.02) % 1.1) + 1.1) % 1.1 - 0.05;
      const fy = ((lr() + t * (0.04 + (i % 4) * 0.015)) % 1.1) - 0.05;
      ctx.fillStyle = i % 3 === 0 ? "rgba(255, 236, 162, 0.52)" : "rgba(232, 124, 42, 0.72)";
      ctx.beginPath(); ctx.ellipse(fx * w, fy * h, i % 3 === 0 ? 1.8 : 4.2, i % 3 === 0 ? 1.8 : 2.0, t + i, 0, Math.PI * 2); ctx.fill();
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 23. HI-DEF OS X COSMOS (cached photorealistic Hubble spiral galaxy & emission dust lanes)
  // =========================================================================
  const osxCosmosCache = { key: "", canvas: null };
  function buildOsxCosmosBackdrop(w, h) {
    const rw = Math.min(640, Math.max(400, Math.round(w * 0.56)));
    const rh = Math.max(225, Math.round((rw * h) / Math.max(1, w)));
    const key = `${rw}x${rh}`;
    if (osxCosmosCache.key === key && osxCosmosCache.canvas) return osxCosmosCache.canvas;
    const c = createLayerCanvas(rw, rh);
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(rw, rh);
    const d = img.data;
    const aspect = rw / rh;

    for (let y = 0; y < rh; y++) {
      const ny = (y / rh - 0.5) * 2.0;
      for (let x = 0; x < rw; x++) {
        const nx = (x / rw - 0.5) * 2.0 * aspect;
        // Tilted galactic disk coordinates
        const rx = nx * 0.88 + ny * 0.48;
        const ry = (-nx * 0.48 + ny * 0.88) * 1.95;
        const dist = Math.hypot(rx, ry);
        const ang = Math.atan2(ry, rx);

        // Logarithmic 2-arm spiral density wave + dark interstellar dust lanes + warm core
        const spiralPhase = ang * 2.0 - dist * 5.2;
        const arm = Math.pow(0.5 + 0.5 * Math.cos(spiralPhase), 2.4);
        const clumpy = fbm(rx * 4.2 + 2.1, ry * 4.2 + 1.4, 5);
        const dust = smoothstep(0.45, 0.72, ridgedFbm(rx * 5.5 - 1.2, ry * 5.5 + 0.8, 4));
        const disk = Math.exp(-dist * 1.45);
        const core = Math.exp(-dist * dist * 7.5);
        const h2Knot = smoothstep(0.62, 0.82, fbm(rx * 9.0 + 4.4, ry * 9.0, 3)) * arm * disk;

        const armGlow = arm * disk * (0.45 + clumpy * 0.85) * (1.0 - dust * 0.52);
        let R = 3 + core * 250 + armGlow * 86 + h2Knot * 210;
        let G = 5 + core * 214 + armGlow * 124 + h2Knot * 62;
        let B = 14 + core * 158 + armGlow * 238 + h2Knot * 148;

        const idx = (y * rw + x) * 4;
        d[idx] = clamp(Math.round(R), 0, 255);
        d[idx + 1] = clamp(Math.round(G), 0, 255);
        d[idx + 2] = clamp(Math.round(B), 0, 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const r = rng(0xC0530510);
    const cols = ["#ffffff", "#c8e0ff", "#ffe8c6", "#9ec8ff", "#ffd4b0"];
    for (let i = 0; i < 320; i++) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.globalAlpha = 0.28 + r() * 0.72;
      const sx = r() * rw, sy = r() * rh, sr = 0.4 + Math.pow(r(), 3.2) * 1.7;
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    osxCosmosCache.key = key; osxCosmosCache.canvas = c;
    return c;
  }

  function drawHiDefOsxCosmos(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.45, u = Math.min(w, h);
    const plate = getScenicPlate("osx_cosmos");
    const bg = plate || buildOsxCosmosBackdrop(w, h);
    const zoom = 1.08 + Math.sin(t * 0.25) * 0.05;
    const panX = Math.sin(t * 0.14) * w * 0.025;
    const panY = Math.cos(t * 0.12) * h * 0.018;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.translate(w * 0.5 + panX, h * 0.5 + panY);
    if (!plate) ctx.rotate(t * 0.04);
    ctx.scale(zoom, zoom);
    if (plate) drawCoverPlate(ctx, plate, -w * 0.5, -h * 0.5, w, h);
    else ctx.drawImage(bg, -w * 0.5, -h * 0.5, w, h);
    ctx.restore();

    // Live foreground parallax twinkling stars + occasional subtle meteor streak
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    const sr = rng(0xC0530599);
    for (let i = 0; i < 36; i++) {
      const sx = (((sr() + t * 0.004 * (1 + (i % 3))) % 1) + 1) % 1 * w;
      const sy = sr() * h;
      const tw = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * (2.6 + (i % 5) * 0.7) + i * 2.1), 2);
      const rad = Math.max(0.8, u * (0.0014 + (i % 3) * 0.0008));
      ctx.fillStyle = `rgba(235, 246, 255, ${(tw * 0.85).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(sx, sy, rad, 0, Math.PI * 2); ctx.fill();
    }
    const meteorCycle = (t * 0.18) % 1;
    if (meteorCycle < 0.14) {
      const mf = meteorCycle / 0.14;
      const mx = w * (0.18 + mf * 0.38), my = h * (0.14 + mf * 0.22);
      const mg = ctx.createLinearGradient(mx, my, mx - u * 0.12, my - u * 0.07);
      mg.addColorStop(0, `rgba(255, 252, 240, ${(Math.sin(mf * Math.PI) * 0.9).toFixed(3)})`);
      mg.addColorStop(1, "rgba(140, 210, 255, 0)");
      ctx.strokeStyle = mg; ctx.lineWidth = Math.max(1.2, u * 0.0028);
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx - u * 0.12, my - u * 0.07); ctx.stroke();
    }
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 24. HI-DEF OS X ABSTRACT (silky luminous Mac OS X Aqua glass light waves)
  // =========================================================================
  function drawHiDefOsxAbstract(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.65;
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0.0, "#0b3a76"); bg.addColorStop(0.45, "#1974c2"); bg.addColorStop(1.0, "#082854");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 6; i++) {
      const yBase = h * (0.18 + i * 0.14);
      const amp = h * (0.11 + (i % 3) * 0.04);
      const g = ctx.createLinearGradient(0, yBase - amp, 0, yBase + amp * 1.4);
      g.addColorStop(0.0, `hsla(${192 + i * 10}, 92%, 78%, 0.24)`);
      g.addColorStop(0.45, `hsla(${204 + i * 8}, 86%, 64%, 0.14)`);
      g.addColorStop(1.0, "rgba(40, 140, 220, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let s = 0; s <= 24; s++) {
        const f = s / 24;
        const y = yBase + Math.sin(f * 4.5 + t * (0.65 + i * 0.12) + i * 1.3) * amp
          + Math.cos(f * 2.4 - t * 0.4 + i) * amp * 0.45;
        ctx.lineTo(f * w, y);
      }
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 25. HI-DEF PLUS! 95 DANGER (moonlit rainforest canopy, glowing mist, fireflies & blinking predator eyes)
  // =========================================================================
  function drawHiDefPlusDanger(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.9, u = Math.min(w, h);
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.35, u * 0.04, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    bg.addColorStop(0.0, "#102824"); bg.addColorStop(0.55, "#071416"); bg.addColorStop(1.0, "#020608");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Moonlit emerald-blue jungle mist shafts
    ctx.save(); ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 4; i++) {
      const bx = w * (0.22 + i * 0.18), bw = w * 0.16;
      ctx.save(); ctx.translate(bx, 0); ctx.transform(1, 0, -0.22, 1, 0, 0);
      const g = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
      g.addColorStop(0, "rgba(64, 178, 152, 0)"); g.addColorStop(0.5, "rgba(82, 206, 174, 0.09)"); g.addColorStop(1, "rgba(64, 178, 152, 0)");
      ctx.fillStyle = g; ctx.fillRect(-bw * 0.5, 0, bw, h);
      ctx.restore();
    }
    ctx.restore();

    // Layered dark jungle fronds & hanging lianas framing the deep shadow
    const drawFrond = (ox, oy, ang, len, col) => {
      const ex = ox + Math.cos(ang) * len, ey = oy + Math.sin(ang) * len;
      ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, u * 0.006);
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.quadraticCurveTo((ox + ex) * 0.5, (oy + ey) * 0.5 - len * 0.16, ex, ey); ctx.stroke();
      ctx.fillStyle = col;
      for (let k = 2; k <= 11; k++) {
        const f = k / 12, px = ox + (ex - ox) * f, py = oy + (ey - oy) * f - Math.sin(f * Math.PI) * len * 0.08;
        const lw = len * 0.16 * Math.sin(f * Math.PI);
        ctx.beginPath(); ctx.ellipse(px, py, lw, Math.max(2.5, lw * 0.24), ang + 1.15, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(px, py, lw, Math.max(2.5, lw * 0.24), ang - 1.15, 0, Math.PI * 2); ctx.fill();
      }
    };
    drawFrond(0, h * 0.15, 0.45, u * 0.48, "#0a1c16");
    drawFrond(w, h * 0.22, Math.PI - 0.52, u * 0.52, "#0a1c16");
    drawFrond(0, h * 0.92, -0.58, u * 0.54, "#05100c");
    drawFrond(w, h * 0.95, Math.PI + 0.62, u * 0.56, "#05100c");

    // 4 pairs of luminous feline/reptile predator eyes blinking organically out of the undergrowth!
    const eyes = [
      { x: 0.30, y: 0.38, sc: 1.0, col: "#ffbe26", ph: 0.3 },
      { x: 0.66, y: 0.58, sc: 1.15, col: "#ff9a18", ph: 2.1 },
      { x: 0.48, y: 0.72, sc: 0.85, col: "#9cf838", ph: 4.4 },
      { x: 0.76, y: 0.34, sc: 0.78, col: "#ff5c24", ph: 5.5 }
    ];
    for (const e of eyes) {
      const blinkWave = (t * 0.55 + e.ph) % 4.5;
      const open = blinkWave < 0.18 ? Math.abs(blinkWave - 0.09) / 0.09 : 1.0;
      const ex = e.x * w, ey = e.y * h, sep = u * 0.036 * e.sc, rx = u * 0.015 * e.sc, ry = u * 0.009 * e.sc * open;
      for (const side of [-1, 1]) {
        const px = ex + side * sep * 0.5;
        const g = ctx.createRadialGradient(px, ey, 1, px, ey, rx * 2.8);
        g.addColorStop(0, "rgba(255, 190, 56, 0.38)"); g.addColorStop(1, "rgba(255, 150, 20, 0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, ey, rx * 2.8, 0, Math.PI * 2); ctx.fill();
        if (ry > 0.6) {
          ctx.fillStyle = e.col;
          ctx.beginPath(); ctx.ellipse(px, ey, rx, ry, side * 0.16, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#080604";
          ctx.beginPath(); ctx.ellipse(px, ey, rx * 0.20, ry * 0.92, 0, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // Drifting golden bioluminescent fireflies
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 22; i++) {
      const fx = (0.08 + ((i * 0.193 + Math.sin(t * 0.6 + i) * 0.04) % 0.84)) * w;
      const fy = (0.12 + ((i * 0.271 + Math.cos(t * 0.7 + i * 1.4) * 0.05) % 0.76)) * h;
      const pulse = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.8 + i * 1.7), 2);
      const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, u * 0.018);
      fg.addColorStop(0, `rgba(218, 255, 118, ${(pulse * 0.95).toFixed(3)})`); fg.addColorStop(1, "rgba(120, 255, 64, 0)");
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(fx, fy, u * 0.018, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 26. HI-DEF PLUS! 95 JUNGLE (sunlit misty rainforest cliff waterfall, lagoon & iridescent Morpho butterflies)
  // =========================================================================
  function drawHiDefPlusJungle(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.95, u = Math.min(w, h);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, "#12422d"); bg.addColorStop(0.45, "#1a5638"); bg.addColorStop(0.78, "#0e3322"); bg.addColorStop(1.0, "#082018");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Mossy limestone canyon cliff walls framing a cascading misty jungle waterfall & emerald lagoon!
    const wfX = w * 0.62, poolY = h * 0.78;
    const cliffL = ctx.createLinearGradient(0, h * 0.10, wfX, h * 0.80);
    cliffL.addColorStop(0.0, "#1a3c28"); cliffL.addColorStop(0.5, "#1c2c22"); cliffL.addColorStop(1.0, "#0c1814");
    ctx.fillStyle = cliffL;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.14); ctx.quadraticCurveTo(w * 0.28, h * 0.18, wfX - w * 0.048, h * 0.16);
    ctx.lineTo(wfX - w * 0.068, poolY + h * 0.04); ctx.lineTo(0, poolY + h * 0.04); ctx.closePath(); ctx.fill();

    const cliffR = ctx.createLinearGradient(wfX, h * 0.10, w, h * 0.80);
    cliffR.addColorStop(0.0, "#163826"); cliffR.addColorStop(0.5, "#192920"); cliffR.addColorStop(1.0, "#0a1612");
    ctx.fillStyle = cliffR;
    ctx.beginPath();
    ctx.moveTo(wfX + w * 0.046, h * 0.15); ctx.quadraticCurveTo(w * 0.82, h * 0.12, w, h * 0.18);
    ctx.lineTo(w, poolY + h * 0.04); ctx.lineTo(wfX + w * 0.066, poolY + h * 0.04); ctx.closePath(); ctx.fill();

    // Organic sculpted cascading waterfall ribbons (tapered crest -> widening foamy fall!)
    const wfTopW = w * 0.088, wfBotW = w * 0.132;
    const wfG = ctx.createLinearGradient(0, h * 0.14, 0, poolY);
    wfG.addColorStop(0.0, "rgba(220, 250, 248, 0.78)");
    wfG.addColorStop(0.35, "rgba(176, 238, 236, 0.62)");
    wfG.addColorStop(0.85, "rgba(196, 248, 246, 0.72)");
    wfG.addColorStop(1.0, "rgba(232, 255, 255, 0.86)");
    ctx.fillStyle = wfG;
    ctx.beginPath();
    ctx.moveTo(wfX - wfTopW * 0.5, h * 0.16);
    ctx.bezierCurveTo(wfX - wfTopW * 0.58, h * 0.44, wfX - wfBotW * 0.54, h * 0.62, wfX - wfBotW * 0.5, poolY);
    ctx.lineTo(wfX + wfBotW * 0.5, poolY);
    ctx.bezierCurveTo(wfX + wfBotW * 0.54, h * 0.62, wfX + wfTopW * 0.58, h * 0.44, wfX + wfTopW * 0.5, h * 0.16);
    ctx.closePath(); ctx.fill();

    // Animated glistening falling water streaks
    for (let s = 0; s < 22; s++) {
      const f = ((t * 1.15 + s * 0.137) % 1);
      const sy = h * 0.16 + f * (poolY - h * 0.16);
      const spread = wfTopW * 0.42 + f * (wfBotW - wfTopW) * 0.45;
      const sx = wfX + Math.sin(s * 2.7) * spread;
      ctx.fillStyle = `rgba(244, 255, 255, ${(0.24 + (1 - f) * 0.42).toFixed(3)})`;
      ctx.fillRect(sx, sy, Math.max(1.5, u * 0.004), u * (0.04 + (s % 3) * 0.018));
    }

    // Glowing turquoise emerald plunge lagoon + billowing waterfall spray mist cloud!
    const poolG = ctx.createLinearGradient(0, poolY - u * 0.02, 0, h);
    poolG.addColorStop(0.0, "#1c7a74"); poolG.addColorStop(0.45, "#0e4d4c"); poolG.addColorStop(1.0, "#052224");
    ctx.fillStyle = poolG; ctx.fillRect(0, poolY, w, h - poolY);
    for (let m = 0; m < 7; m++) {
      const mx = wfX + (m - 3) * wfBotW * 0.24 + Math.sin(t * 1.8 + m) * u * 0.015;
      const my = poolY + Math.cos(t * 1.4 + m) * u * 0.012;
      const mr = u * (0.075 + (m % 3) * 0.024);
      const mg = ctx.createRadialGradient(mx, my, mr * 0.1, mx, my, mr);
      mg.addColorStop(0, "rgba(226, 255, 252, 0.46)"); mg.addColorStop(1, "rgba(180, 240, 236, 0)");
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    }

    // Golden tropical sunbeams cutting diagonally through canopy
    ctx.save(); ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 5; i++) {
      const bx = w * (0.10 + i * 0.18), bw = w * 0.15;
      ctx.save(); ctx.translate(bx, 0); ctx.transform(1, 0, 0.26, 1, 0, 0);
      const g = ctx.createLinearGradient(-bw * 0.5, 0, bw * 0.5, 0);
      g.addColorStop(0, "rgba(255, 244, 168, 0)"); g.addColorStop(0.5, "rgba(255, 244, 168, 0.14)"); g.addColorStop(1, "rgba(255, 244, 168, 0)");
      ctx.fillStyle = g; ctx.fillRect(-bw * 0.5, 0, bw, h);
      ctx.restore();
    }
    ctx.restore();

    // Rich layered jungle tropical fern & banana fronds framing the borders
    const drawLeafCluster = (ox, oy, ang, len, col) => {
      ctx.save(); ctx.translate(ox, oy); ctx.rotate(ang);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.bezierCurveTo(len * 0.3, -len * 0.34, len * 0.8, -len * 0.26, len, 0);
      ctx.bezierCurveTo(len * 0.8, len * 0.26, len * 0.3, len * 0.34, 0, 0);
      ctx.fill();
      ctx.strokeStyle = "rgba(164, 236, 132, 0.28)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * 0.94, 0); ctx.stroke();
      ctx.restore();
    };
    drawLeafCluster(-20, 28, 0.28, u * 0.48, "#16522e");
    drawLeafCluster(-12, 118, 0.58, u * 0.42, "#1f6a3a");
    drawLeafCluster(w + 20, 44, Math.PI - 0.34, u * 0.48, "#144a2a");
    drawLeafCluster(w * 0.08, h + 10, -1.08, u * 0.48, "#0d3a20");
    drawLeafCluster(w * 0.22, h + 14, -1.35, u * 0.38, "#154e2c");
    drawLeafCluster(w * 0.90, h + 10, -2.02, u * 0.48, "#0d3a20");

    // 6 graceful larger fluttering iridescent Blue Morpho & golden Monarch butterflies!
    const bflies = [
      { morpho: true,  x0: 0.24, y0: 0.44, sz: 0.072, sp: 0.052, ph: 0.2 },
      { morpho: false, x0: 0.68, y0: 0.34, sz: 0.062, sp: 0.044, ph: 1.7 },
      { morpho: true,  x0: 0.46, y0: 0.62, sz: 0.078, sp: 0.058, ph: 3.1 },
      { morpho: false, x0: 0.32, y0: 0.24, sz: 0.054, sp: 0.038, ph: 4.5 },
      { morpho: true,  x0: 0.80, y0: 0.54, sz: 0.064, sp: 0.048, ph: 5.8 },
      { morpho: false, x0: 0.14, y0: 0.68, sz: 0.052, sp: 0.042, ph: 2.4 }
    ];
    for (const bf of bflies) {
      const bx = (((bf.x0 + t * bf.sp) % 1.24) - 0.12) * w;
      const by = (bf.y0 + Math.sin(t * 2.2 + bf.ph) * 0.08) * h;
      const sz = u * bf.sz;
      const flap = 0.28 + 0.72 * Math.abs(Math.sin(t * 8.5 + bf.ph));
      ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(t * 2.2 + bf.ph) * 0.25);
      for (const side of [-1, 1]) {
        ctx.save(); ctx.scale(side * flap, 1);
        const wg = ctx.createRadialGradient(sz * 0.35, -sz * 0.15, sz * 0.05, sz * 0.4, 0, sz * 0.95);
        if (bf.morpho) {
          wg.addColorStop(0.0, "#8cf8ff"); wg.addColorStop(0.55, "#1876f2"); wg.addColorStop(0.86, "#10182e"); wg.addColorStop(1.0, "#090c14");
        } else {
          wg.addColorStop(0.0, "#ffe448"); wg.addColorStop(0.55, "#f06818"); wg.addColorStop(0.86, "#18100c"); wg.addColorStop(1.0, "#0c0806");
        }
        ctx.fillStyle = wg;
        ctx.beginPath(); ctx.ellipse(sz * 0.42, -sz * 0.24, sz * 0.48, sz * 0.35, -0.35, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(sz * 0.32, sz * 0.24, sz * 0.36, sz * 0.29, 0.35, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#161418"; ctx.beginPath(); ctx.ellipse(0, 0, sz * 0.07, sz * 0.34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 27. HI-DEF PLUS! 95 DA VINCI (textured aged parchment, Vitruvian geometry & inked gears)
  // =========================================================================
  const davinciCache = { key: "", canvas: null };
  function buildDaVinciParchment(w, h) {
    const rw = Math.min(600, Math.max(380, Math.round(w * 0.54)));
    const rh = Math.max(210, Math.round((rw * h) / Math.max(1, w)));
    const key = `${rw}x${rh}`;
    if (davinciCache.key === key && davinciCache.canvas) return davinciCache.canvas;
    const c = createLayerCanvas(rw, rh);
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(rw, rh);
    const d = img.data;
    for (let y = 0; y < rh; y++) {
      const ny = y / rh;
      for (let x = 0; x < rw; x++) {
        const nx = x / rw;
        const stain = fbm(nx * 5.2 + 1.1, ny * 5.2 + 2.3, 4);
        const fiber = (hash2(x, y) - 0.5) * 12;
        const vig = 1.0 - Math.pow(Math.hypot(nx - 0.5, ny - 0.5) * 1.15, 2.2) * 0.48;
        const R = (212 + stain * 36 + fiber) * vig;
        const G = (180 + stain * 32 + fiber * 0.9) * vig;
        const B = (128 + stain * 24 + fiber * 0.7) * vig;
        const idx = (y * rw + x) * 4;
        d[idx] = clamp(Math.round(R), 0, 255);
        d[idx + 1] = clamp(Math.round(G), 0, 255);
        d[idx + 2] = clamp(Math.round(B), 0, 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    davinciCache.key = key; davinciCache.canvas = c;
    return c;
  }

  function drawHiDefDaVinci(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.7, u = Math.min(w, h);
    const plate = getScenicPlate("plus95_davinci");
    ctx.imageSmoothingEnabled = true;
    if (plate) {
      drawCoverPlate(ctx, plate, 0, 0, w, h);
      // Animated sepia-ink ornithopter wing flapping gracefully inside the folio's Vitruvian circle
      const cx = w * 0.398, cy = h * 0.50, rad = u * 0.31;
      const flap = Math.sin(t * 1.8) * 0.22;
      for (const side of [-1, 1]) {
        ctx.save(); ctx.translate(cx, cy - rad * 0.02); ctx.scale(side, 1); ctx.rotate(flap);
        ctx.strokeStyle = "rgba(56, 30, 12, 0.84)"; ctx.lineWidth = Math.max(1.8, u * 0.0032);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(rad * 0.46, -rad * 0.32, rad * 0.90, -rad * 0.06); ctx.stroke();
        ctx.lineWidth = Math.max(1.0, u * 0.0018);
        for (let rib = 1; rib <= 5; rib++) {
          const f = rib / 5;
          ctx.beginPath(); ctx.moveTo(rad * 0.46 * f, -rad * 0.15 * f); ctx.lineTo(rad * (0.26 + f * 0.60), rad * (0.30 - f * 0.12)); ctx.stroke();
        }
        ctx.restore();
      }
      // Subtle floating candlelit parchment dust motes
      ctx.save(); ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 18; i++) {
        const dx = (((i * 0.173 + t * 0.012 + Math.sin(t * 0.7 + i) * 0.02) % 1) + 1) % 1 * w;
        const dy = (((i * 0.291 - t * 0.008) % 1) + 1) % 1 * h;
        const alpha = 0.14 + 0.14 * Math.sin(t * 1.9 + i * 2.3);
        ctx.fillStyle = `rgba(255, 224, 152, ${alpha.toFixed(3)})`;
        ctx.beginPath(); ctx.arc(dx, dy, Math.max(1.1, u * 0.0024), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      applyPaletteOverlay(ctx, w, h, palKey);
      return true;
    }
    ctx.drawImage(buildDaVinciParchment(w, h), 0, 0, w, h);

    // Subtle ruled Renaissance manuscript guidelines & mirror-script ink margin blocks
    ctx.strokeStyle = "rgba(92, 58, 28, 0.16)"; ctx.lineWidth = 1;
    for (let i = 1; i < 16; i++) {
      ctx.beginPath(); ctx.moveTo(w * 0.06, (i / 16) * h); ctx.lineTo(w * 0.94, (i / 16) * h); ctx.stroke();
    }

    // Centerpiece inked Vitruvian circle & square proportions + ornithopter wing study
    const cx = w * 0.50, cy = h * 0.50, rad = u * 0.34;
    ctx.strokeStyle = "rgba(68, 38, 16, 0.78)"; ctx.lineWidth = Math.max(1.5, u * 0.0028);
    ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeRect(cx - rad * 0.82, cy - rad * 0.70, rad * 1.64, rad * 1.64);

    // Animated ornithopter bat-wing mechanical blueprint flapping gracefully inside the geometry
    const flap = Math.sin(t * 1.8) * 0.24;
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(cx, cy - rad * 0.04); ctx.scale(side, 1); ctx.rotate(flap);
      ctx.strokeStyle = "rgba(56, 30, 12, 0.85)"; ctx.lineWidth = Math.max(1.8, u * 0.0034);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(rad * 0.48, -rad * 0.34, rad * 0.96, -rad * 0.06); ctx.stroke();
      ctx.lineWidth = Math.max(1.0, u * 0.0020);
      for (let rib = 1; rib <= 5; rib++) {
        const f = rib / 5;
        ctx.beginPath(); ctx.moveTo(rad * 0.48 * f, -rad * 0.16 * f); ctx.lineTo(rad * (0.28 + f * 0.64), rad * (0.34 - f * 0.14)); ctx.stroke();
      }
      ctx.restore();
    }

    // Interlocking inked wooden-tooth Renaissance clockwork gears turning cleanly on left & right margins
    const drawInkedGear = (gx, gy, gr, teeth, ang) => {
      ctx.save(); ctx.translate(gx, gy); ctx.rotate(ang);
      ctx.strokeStyle = "rgba(72, 40, 18, 0.72)"; ctx.lineWidth = Math.max(1.4, u * 0.0024);
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i / (teeth * 2)) * Math.PI * 2;
        const r2 = i % 2 === 0 ? gr : gr * 0.84;
        if (i === 0) ctx.moveTo(Math.cos(a) * r2, Math.sin(a) * r2); else ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      }
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, gr * 0.64, 0, Math.PI * 2); ctx.stroke();
      for (let s = 0; s < 4; s++) {
        const a = (s / 4) * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * gr * 0.64, Math.sin(a) * gr * 0.64); ctx.stroke();
      }
      ctx.restore();
    };
    drawInkedGear(w * 0.17, h * 0.30, u * 0.11, 14, t * 0.55);
    drawInkedGear(w * 0.23, h * 0.48, u * 0.075, 10, -t * 0.77 + 0.3);
    drawInkedGear(w * 0.83, h * 0.68, u * 0.12, 16, -t * 0.48);
    drawInkedGear(w * 0.78, h * 0.48, u * 0.08, 11, t * 0.70);
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 28. HI-DEF PLUS! 95 SCIENCE (deep holographic blueprint, glowing atomic orbitals, DNA helix & oscilloscope)
  // =========================================================================
  function drawHiDefPlusScience(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 1.0, u = Math.min(w, h);
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, u * 0.06, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    bg.addColorStop(0.0, "#0b2240"); bg.addColorStop(0.6, "#061326"); bg.addColorStop(1.0, "#020812");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Subtle scientific blueprint coordinate grid
    const gStep = Math.max(24, Math.round(u * 0.055));
    ctx.strokeStyle = "rgba(64, 168, 224, 0.10)"; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += gStep) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += gStep) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    // Rotating luminous DNA double helix on left flank
    const dx = w * 0.16;
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 24; i++) {
      const f = i / 23, y = h * (0.14 + f * 0.72);
      const ph = f * 7.5 + t * 1.8;
      const x1 = dx + Math.sin(ph) * u * 0.065, x2 = dx - Math.sin(ph) * u * 0.065;
      ctx.strokeStyle = "rgba(96, 212, 255, 0.34)"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y); ctx.stroke();
      ctx.fillStyle = "#52e4ff"; ctx.beginPath(); ctx.arc(x1, y, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff82d2"; ctx.beginPath(); ctx.arc(x2, y, 3.2, 0, Math.PI * 2); ctx.fill();
    }

    // Centerpiece glowing 3D Atomic model with orbiting energetic electrons
    const cx = w * 0.52, cy = h * 0.48, rx = u * 0.28, ry = u * 0.10;
    const nucG = ctx.createRadialGradient(cx, cy, 2, cx, cy, u * 0.09);
    nucG.addColorStop(0, "rgba(255, 246, 178, 0.98)"); nucG.addColorStop(0.35, "rgba(255, 168, 42, 0.55)"); nucG.addColorStop(1, "rgba(255, 120, 20, 0)");
    ctx.fillStyle = nucG; ctx.beginPath(); ctx.arc(cx, cy, u * 0.09, 0, Math.PI * 2); ctx.fill();

    for (let o = 0; o < 3; o++) {
      const tilt = (o / 3) * Math.PI + t * 0.18;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt);
      ctx.strokeStyle = "rgba(86, 216, 255, 0.42)"; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      const ea = t * (2.6 + o * 0.5) + o * 2.1;
      const ex = Math.cos(ea) * rx, ey = Math.sin(ea) * ry;
      const eg = ctx.createRadialGradient(ex, ey, 0, ex, ey, u * 0.032);
      eg.addColorStop(0, "rgba(220, 255, 255, 1)"); eg.addColorStop(0.4, "rgba(64, 240, 212, 0.6)"); eg.addColorStop(1, "rgba(64, 240, 212, 0)");
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(ex, ey, u * 0.032, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Live glowing phosphor oscilloscope waveform along lower-right panel
    ctx.strokeStyle = "rgba(72, 255, 152, 0.85)"; ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let s = 0; s <= 64; s++) {
      const f = s / 64, ox = w * (0.68 + f * 0.26);
      const oy = h * 0.78 + Math.sin(f * 16.0 - t * 6.0) * Math.sin(f * Math.PI) * u * 0.055;
      if (s === 0) ctx.moveTo(ox, oy); else ctx.lineTo(ox, oy);
    }
    ctx.stroke();
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 29. HI-DEF PLUS! 95 60s (authentic Fillmore psychedelic liquid-oil wheel lightshow shader)
  // =========================================================================
  const sixtiesCache = { w: 0, h: 0, canvas: null, ctx: null, img: null };
  function drawHiDefPlus60s(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.72;
    const bw = 160, bh = 90;
    if (sixtiesCache.w !== bw || sixtiesCache.h !== bh) {
      sixtiesCache.w = bw; sixtiesCache.h = bh;
      sixtiesCache.canvas = createLayerCanvas(bw, bh);
      sixtiesCache.ctx = sixtiesCache.canvas.getContext("2d");
      sixtiesCache.img = sixtiesCache.ctx.createImageData(bw, bh);
    }
    const d = sixtiesCache.img.data;
    const aspect = bw / bh;
    for (let y = 0; y < bh; y++) {
      const ny = (y / bh - 0.5) * 2.0;
      for (let x = 0; x < bw; x++) {
        const nx = (x / bw - 0.5) * 2.0 * aspect;
        // Domain-warped organic oil-on-glass projection swirls (crispy glowing psychedelic liquid bands!)
        const qx = fbm(nx * 1.45 + t * 0.28, ny * 1.45 - t * 0.22, 3) * 2.4;
        const qy = fbm(nx * 1.45 - t * 0.24 + 5.2, ny * 1.45 + t * 0.26 + 1.3, 3) * 2.4;
        const v = fbm(nx * 1.3 + qx + Math.sin(t * 0.35) * 0.6, ny * 1.3 + qy + Math.cos(t * 0.3) * 0.6, 3);
        const phase = v * 9.5 + Math.hypot(nx * 0.65, ny * 0.65) * 2.8 - t * 0.9;
        // Vibrant 1960s liquid oil palette (magenta, blazing tangerine, acid gold, electric turquoise, deep indigo)
        const s1 = 0.5 + 0.5 * Math.sin(phase);
        const s2 = 0.5 + 0.5 * Math.sin(phase + 2.094);
        const s3 = 0.5 + 0.5 * Math.sin(phase + 4.188);
        // Glossy oil-meniscus highlight contour between immiscible dye pools
        const ring = Math.pow(Math.max(0, 1.0 - Math.abs(Math.sin(phase * 1.5)) * 4.2), 2.0);
        const R = 36 + s1 * 218 + ring * 45;
        const G = 14 + s2 * 188 + ring * 38;
        const B = 52 + s3 * 202 + ring * 26;
        const idx = (y * bw + x) * 4;
        d[idx] = clamp(Math.round(R), 0, 255);
        d[idx + 1] = clamp(Math.round(G), 0, 255);
        d[idx + 2] = clamp(Math.round(B), 0, 255);
        d[idx + 3] = 255;
      }
    }
    sixtiesCache.ctx.putImageData(sixtiesCache.img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sixtiesCache.canvas, 0, 0, w, h);
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 30. HI-DEF WIN98 FLYING FLAG (large 3D waving glossy multi-color Windows flag ribbon)
  // =========================================================================
  function drawHiDefWin98Flag(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 1.35, u = Math.min(w, h);
    const bg = ctx.createRadialGradient(w * 0.52, h * 0.48, u * 0.05, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bg.addColorStop(0, "#0b1a36"); bg.addColorStop(0.55, "#040a18"); bg.addColorStop(1, "#000208");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // 4-pane 3D undulating cloth flag with realistic highlight crests & shadowed folds!
    const panes = [
      { r: 0, c: 0, col: [236, 62, 42] },
      { r: 0, c: 1, col: [72, 198, 76] },
      { r: 1, c: 0, col: [48, 146, 248] },
      { r: 1, c: 1, col: [252, 204, 38] }
    ];
    const fw = u * 0.56, fh = u * 0.44;
    const ox = w * 0.52 - fw * 0.46, oy = h * 0.50 - fh * 0.50;
    const cols = 18;

    // Luminous trailing colored glass pixel panes streaming behind flag
    for (let i = 0; i < 16; i++) {
      const f = i / 15;
      const tx = ox - u * (0.04 + f * 0.34);
      const ty = oy + fh * (0.12 + ((i * 37) % 76) * 0.01) + Math.sin(t * 2.8 - f * 4.5) * u * 0.035;
      const sz = u * (0.036 - f * 0.022);
      const pc = panes[i % 4].col;
      ctx.fillStyle = `rgba(${pc[0]},${pc[1]},${pc[2]},${((1 - f) * 0.72).toFixed(3)})`;
      ctx.fillRect(tx, ty, sz, sz);
    }

    for (const p of panes) {
      const gap = u * 0.022;
      const pw = (fw - gap) * 0.5, ph = (fh - gap) * 0.5;
      const bx0 = ox + p.c * (pw + gap), by0 = oy + p.r * (ph + gap);
      for (let s = 0; s < cols; s++) {
        const f0 = s / cols, f1 = (s + 1) / cols;
        const x0 = bx0 + f0 * pw, x1 = bx0 + f1 * pw;
        const gx0 = (x0 - ox) / fw, gx1 = (x1 - ox) / fw;
        const w0 = Math.sin(gx0 * 5.2 - t * 3.4) * u * 0.042;
        const w1 = Math.sin(gx1 * 5.2 - t * 3.4) * u * 0.042;
        const slope = Math.cos(((gx0 + gx1) * 0.5) * 5.2 - t * 3.4);
        const shade = clamp(0.76 + slope * 0.34, 0.36, 1.24);
        const spec = Math.pow(Math.max(0, slope), 5) * 78;
        ctx.fillStyle = `rgb(${clamp(Math.round(p.col[0] * shade + spec), 0, 255)},${clamp(Math.round(p.col[1] * shade + spec), 0, 255)},${clamp(Math.round(p.col[2] * shade + spec), 0, 255)})`;
        ctx.beginPath();
        ctx.moveTo(x0, by0 + w0); ctx.lineTo(x1 + 0.8, by0 + w1);
        ctx.lineTo(x1 + 0.8, by0 + ph + w1); ctx.lineTo(x0, by0 + ph + w0);
        ctx.closePath(); ctx.fill();
      }
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 31. HI-DEF WIN98 LEAVES (detailed veined maple & oak autumn leaves tumbling in 3D)
  // =========================================================================
  function drawHiDefWin98Leaves(ctx, w, h, elapsed, palKey, density) {
    const t = elapsed * 0.85, u = Math.min(w, h);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0.0, "#1c120d"); bg.addColorStop(0.55, "#341e12"); bg.addColorStop(1.0, "#160c08");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    const sun = ctx.createRadialGradient(w * 0.72, h * 0.25, 2, w * 0.72, h * 0.25, u * 0.55);
    sun.addColorStop(0, "rgba(255, 194, 92, 0.26)"); sun.addColorStop(1, "rgba(255, 140, 40, 0)");
    ctx.fillStyle = sun; ctx.fillRect(0, 0, w, h);

    const palettes = [["#f25624", "#981a0c"], ["#ffb828", "#b8580c"], ["#e03428", "#6e1010"], ["#f28a24", "#9c3e0c"]];
    const count = density === "low" ? 16 : density === "high" ? 36 : 26;
    const r = rng(0x981EAF01);
    for (let i = 0; i < count; i++) {
      const x0 = r(), y0 = r(), spd = 0.055 + r() * 0.075, ph = r() * Math.PI * 2;
      const sz = u * (0.028 + r() * 0.036);
      const px = (((x0 + Math.sin(t * 0.9 + ph) * 0.08 + t * 0.022) % 1.16) + 1.16) % 1.16 * w - w * 0.08;
      const py = ((y0 + t * spd) % 1.18) * h - h * 0.09;
      const rot = t * (0.8 + (i % 3) * 0.35) + ph;
      const flip = 0.32 + 0.68 * Math.abs(Math.cos(t * 1.4 + ph));
      const [c0, c1] = palettes[i % palettes.length];

      ctx.save();
      ctx.translate(px, py); ctx.rotate(rot); ctx.scale(1, flip);
      const g = ctx.createLinearGradient(-sz, -sz, sz, sz);
      g.addColorStop(0, c0); g.addColorStop(1, c1);
      ctx.fillStyle = g;
      // Organic 5-lobe maple leaf silhouette
      ctx.beginPath();
      ctx.moveTo(0, sz * 0.65);
      ctx.lineTo(-sz * 0.25, sz * 0.22); ctx.lineTo(-sz * 0.78, sz * 0.34); ctx.lineTo(-sz * 0.44, -sz * 0.04);
      ctx.lineTo(-sz * 0.88, -sz * 0.36); ctx.lineTo(-sz * 0.28, -sz * 0.34); ctx.lineTo(0, -sz * 0.92);
      ctx.lineTo(sz * 0.28, -sz * 0.34); ctx.lineTo(sz * 0.88, -sz * 0.36); ctx.lineTo(sz * 0.44, -sz * 0.04);
      ctx.lineTo(sz * 0.78, sz * 0.34); ctx.lineTo(sz * 0.25, sz * 0.22);
      ctx.closePath(); ctx.fill();
      // Crisp leaf veins & stem
      ctx.strokeStyle = "rgba(255, 224, 152, 0.35)"; ctx.lineWidth = Math.max(0.8, sz * 0.04);
      ctx.beginPath();
      ctx.moveTo(0, sz * 0.95); ctx.lineTo(0, -sz * 0.78);
      ctx.moveTo(0, 0); ctx.lineTo(-sz * 0.66, -sz * 0.26);
      ctx.moveTo(0, 0); ctx.lineTo(sz * 0.66, -sz * 0.26);
      ctx.stroke();
      ctx.restore();
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 32. HI-DEF WIN98 SCI-FI (orbital Earth horizon with glowing Rayleigh atmosphere + metallic ring station)
  // =========================================================================
  function drawHiDefWin98SciFi(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.75, u = Math.min(w, h);
    ctx.fillStyle = "#02040b"; ctx.fillRect(0, 0, w, h);

    const sr = rng(0x5C1F1998);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = `rgba(218, 234, 255, ${(0.25 + sr() * 0.72).toFixed(2)})`;
      ctx.fillRect(sr() * w, sr() * h * 0.75, 1.3, 1.3);
    }

    // Photorealistic curved Earth horizon along lower edge with intense blue Rayleigh limb glow!
    const ex = w * 0.50, ey = h * 2.15, er = h * 1.48;
    const atmo = ctx.createRadialGradient(ex, ey, er * 0.97, ex, ey, er * 1.07);
    atmo.addColorStop(0.0, "rgba(120, 212, 255, 0.92)");
    atmo.addColorStop(0.38, "rgba(42, 132, 255, 0.42)");
    atmo.addColorStop(1.0, "rgba(12, 48, 128, 0)");
    ctx.fillStyle = atmo; ctx.beginPath(); ctx.arc(ex, ey, er * 1.07, 0, Math.PI * 2); ctx.fill();

    const earthG = ctx.createRadialGradient(ex - er * 0.12, ey - er * 0.95, er * 0.04, ex, ey, er);
    earthG.addColorStop(0.0, "#3894e6"); earthG.addColorStop(0.55, "#104084"); earthG.addColorStop(1.0, "#04122c");
    ctx.fillStyle = earthG; ctx.beginPath(); ctx.arc(ex, ey, er, 0, Math.PI * 2); ctx.fill();

    // Rotating 3D brushed-titanium centrifuge orbital space station with lit solar wings!
    const sx = w * 0.50 + Math.sin(t * 0.35) * w * 0.04, sy = h * 0.38 + Math.cos(t * 0.42) * h * 0.03;
    const sr2 = u * 0.22;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(-0.22);
    // Metallic outer ring & spokes
    ctx.save(); ctx.scale(1, 0.34);
    ctx.strokeStyle = "#bccce0"; ctx.lineWidth = u * 0.022;
    ctx.beginPath(); ctx.arc(0, 0, sr2, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = "#485872"; ctx.lineWidth = u * 0.008;
    for (let k = 0; k < 4; k++) {
      const a = t * 0.65 + (k / 4) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * sr2, Math.sin(a) * sr2); ctx.stroke();
    }
    // Glowing illuminated cabin portholes around the spinning torus
    for (let p = 0; p < 16; p++) {
      const a = t * 0.65 + (p / 16) * Math.PI * 2;
      ctx.fillStyle = p % 3 === 0 ? "#82f4ff" : "#ffe69c";
      ctx.beginPath(); ctx.arc(Math.cos(a) * sr2, Math.sin(a) * sr2, u * 0.0045, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // Central docking hub + golden photovoltaic solar arrays
    const hubG = ctx.createLinearGradient(-u * 0.03, 0, u * 0.03, 0);
    hubG.addColorStop(0, "#e6f0fc"); hubG.addColorStop(0.5, "#7c92ac"); hubG.addColorStop(1, "#263244");
    ctx.fillStyle = hubG;
    ctx.beginPath(); ctx.roundRect(-u * 0.026, -u * 0.12, u * 0.052, u * 0.24, u * 0.012); ctx.fill();
    ctx.fillStyle = "#18468c"; ctx.strokeStyle = "#62a8f0"; ctx.lineWidth = 1.2;
    ctx.fillRect(-sr2 * 1.45, -u * 0.03, sr2 * 0.45, u * 0.06); ctx.strokeRect(-sr2 * 1.45, -u * 0.03, sr2 * 0.45, u * 0.06);
    ctx.fillRect(sr2 * 1.00, -u * 0.03, sr2 * 0.45, u * 0.06); ctx.strokeRect(sr2 * 1.00, -u * 0.03, sr2 * 0.45, u * 0.06);
    // Pulsing red docking beacon on top spire
    const bk = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 5.0));
    ctx.fillStyle = `rgba(255, 76, 56, ${bk.toFixed(3)})`;
    ctx.beginPath(); ctx.arc(0, -u * 0.13, u * 0.008, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 33. HI-DEF AFTER DARK BAD DOG (sunlit cedar-fenced backyard, red doghouse, dug holes & bounding terrier)
  // =========================================================================
  function drawHiDefBadDog(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 1.1, u = Math.min(w, h), fenceY = h * 0.34;
    // Bright summer sky with puffy drifting cumulus clouds
    const sky = ctx.createLinearGradient(0, 0, 0, fenceY);
    sky.addColorStop(0, "#2c82dc"); sky.addColorStop(1, "#b8e4ff");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, fenceY);
    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    for (let c = 0; c < 3; c++) {
      const cx = (((c * 0.36 + t * 0.015) % 1.24) - 0.12) * w, cy = h * (0.10 + (c % 2) * 0.05);
      ctx.beginPath();
      ctx.arc(cx, cy, u * 0.044, 0, Math.PI * 2);
      ctx.arc(cx + u * 0.036, cy - u * 0.012, u * 0.038, 0, Math.PI * 2);
      ctx.arc(cx - u * 0.036, cy + u * 0.004, u * 0.032, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm sunlit cedar privacy fence planks with cross-rail shadow
    const plankW = Math.max(16, u * 0.058);
    for (let x = 0; x < w + plankW; x += plankW) {
      const shade = 0.86 + ((Math.round(x) * 17) % 15) * 0.016;
      ctx.fillStyle = `rgb(${Math.round(182 * shade)},${Math.round(128 * shade)},${Math.round(74 * shade)})`;
      ctx.fillRect(x, fenceY - u * 0.16, plankW - 1.5, u * 0.20);
      ctx.fillStyle = "#5c3b1e"; ctx.fillRect(x + plankW - 1.5, fenceY - u * 0.16, 1.5, u * 0.20);
    }

    // Lush sunlit emerald backyard grass with subtle lawn stripes & wild clover tufts
    const lawn = ctx.createLinearGradient(0, fenceY, 0, h);
    lawn.addColorStop(0, "#5cb442"); lawn.addColorStop(0.45, "#42942e"); lawn.addColorStop(1, "#26641a");
    ctx.fillStyle = lawn; ctx.fillRect(0, fenceY, w, h - fenceY);
    ctx.fillStyle = "rgba(255, 255, 200, 0.06)";
    for (let s = 0; s < 6; s += 2) ctx.fillRect(0, fenceY + (s / 6) * (h - fenceY), w, (h - fenceY) / 6);

    // Classic sunlit red wooden backyard doghouse on the upper-right lawn!
    const dhx = w * 0.78, dhy = fenceY + u * 0.09, dhs = u * 0.17;
    ctx.fillStyle = "rgba(18, 44, 12, 0.36)";
    ctx.beginPath(); ctx.ellipse(dhx + dhs * 0.08, dhy + dhs * 0.44, dhs * 0.72, dhs * 0.18, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c83226"; ctx.fillRect(dhx - dhs * 0.48, dhy - dhs * 0.16, dhs * 0.96, dhs * 0.62);
    ctx.fillStyle = "#982018"; ctx.fillRect(dhx + dhs * 0.16, dhy - dhs * 0.16, dhs * 0.32, dhs * 0.62);
    // Peaked shingled roof
    ctx.fillStyle = "#5e361c";
    ctx.beginPath(); ctx.moveTo(dhx - dhs * 0.62, dhy - dhs * 0.12); ctx.lineTo(dhx, dhy - dhs * 0.56); ctx.lineTo(dhx + dhs * 0.62, dhy - dhs * 0.12); ctx.closePath(); ctx.fill();
    // Dark arched doorway + white bone nameplate
    ctx.fillStyle = "#180d0a";
    ctx.beginPath(); ctx.arc(dhx - dhs * 0.10, dhy + dhs * 0.18, dhs * 0.20, Math.PI, 0); ctx.lineTo(dhx + dhs * 0.10, dhy + dhs * 0.46); ctx.lineTo(dhx - dhs * 0.30, dhy + dhs * 0.46); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fff4d8"; ctx.fillRect(dhx - dhs * 0.22, dhy - dhs * 0.26, dhs * 0.28, dhs * 0.08);

    // Scattered dug dirt holes with rich topsoil mounds & poking white dog bone!
    const holes = [[0.22, 0.56], [0.64, 0.72], [0.42, 0.82]];
    for (let hi = 0; hi < holes.length; hi++) {
      const [hx, hy] = holes[hi];
      ctx.fillStyle = "#5a3a1e";
      ctx.beginPath(); ctx.ellipse(w * hx, h * hy + u * 0.020, u * 0.072, u * 0.032, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#221308";
      ctx.beginPath(); ctx.ellipse(w * hx, h * hy, u * 0.052, u * 0.024, 0, 0, Math.PI * 2); ctx.fill();
      if (hi === 0) {
        ctx.strokeStyle = "#f8f4e8"; ctx.lineWidth = u * 0.012; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(w * hx + u * 0.03, h * hy + u * 0.01); ctx.lineTo(w * hx + u * 0.08, h * hy - u * 0.015); ctx.stroke();
      }
    }

    // Expressive large shaded white-and-black Terrier bounding happily across the lawn!
    const cycle = (t * 0.32) % 1;
    const dx = w * (0.18 + Math.sin(cycle * Math.PI * 2) * 0.28 + 0.30);
    const dir = Math.cos(cycle * Math.PI * 2) >= 0 ? 1 : -1;
    const dy = h * (0.62 + Math.sin(cycle * Math.PI * 4) * 0.09);
    const hop = Math.abs(Math.sin(t * 7.5)) * u * 0.024;
    const sz = u * 0.118;

    // Playful muddy pawprints trailing across the sunlit grass behind the terrier
    ctx.fillStyle = "rgba(62, 38, 16, 0.32)";
    for (let p = 1; p <= 7; p++) {
      const pCycle = ((cycle - p * 0.028) % 1 + 1) % 1;
      const px = w * (0.18 + Math.sin(pCycle * Math.PI * 2) * 0.28 + 0.30);
      const py = h * (0.62 + Math.sin(pCycle * Math.PI * 4) * 0.09) + sz * 0.44 + (p % 2 ? 3 : -3);
      ctx.beginPath(); ctx.ellipse(px, py, u * 0.009, u * 0.0055, 0, 0, Math.PI * 2); ctx.fill();
    }

    ctx.fillStyle = "rgba(18, 42, 12, 0.36)";
    ctx.beginPath(); ctx.ellipse(dx, dy + sz * 0.48, sz * 0.70, sz * 0.18, 0, 0, Math.PI * 2); ctx.fill();

    // Flying dirt clods kicked up behind paws!
    for (let c = 0; c < 6; c++) {
      const age = (t * 3.8 + c * 0.21) % 1;
      ctx.fillStyle = `rgba(92, 56, 26, ${(1 - age).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(dx - dir * (sz * 0.45 + age * sz * 0.65), dy + sz * 0.36 - Math.sin(age * Math.PI) * sz * 0.42, u * 0.008 * (1 - age * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save(); ctx.translate(dx, dy - hop); ctx.scale(dir, 1);
    const wag = Math.sin(t * 16.0) * 0.35;
    ctx.strokeStyle = "#f2eee6"; ctx.lineWidth = sz * 0.14; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-sz * 0.52, -sz * 0.06); ctx.lineTo(-sz * 0.74, -sz * 0.40 + wag * sz * 0.3); ctx.stroke();
    const legA = Math.sin(t * 14.0) * sz * 0.20;
    ctx.strokeStyle = "#e6e0d4"; ctx.lineWidth = sz * 0.16;
    ctx.beginPath(); ctx.moveTo(-sz * 0.34, sz * 0.12); ctx.lineTo(-sz * 0.38 - legA, sz * 0.48); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sz * 0.32, sz * 0.12); ctx.lineTo(sz * 0.36 + legA, sz * 0.48); ctx.stroke();
    const bg2 = ctx.createLinearGradient(0, -sz * 0.32, 0, sz * 0.28);
    bg2.addColorStop(0, "#ffffff"); bg2.addColorStop(1, "#ccc4b4");
    ctx.fillStyle = bg2; ctx.beginPath(); ctx.ellipse(0, 0, sz * 0.58, sz * 0.31, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#22242a"; ctx.beginPath(); ctx.ellipse(-sz * 0.08, -sz * 0.06, sz * 0.23, sz * 0.19, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#dc2c28"; ctx.lineWidth = sz * 0.10;
    ctx.beginPath(); ctx.moveTo(sz * 0.32, -sz * 0.22); ctx.lineTo(sz * 0.42, sz * 0.12); ctx.stroke();
    ctx.fillStyle = bg2; ctx.beginPath(); ctx.arc(sz * 0.52, -sz * 0.22, sz * 0.27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#202228"; ctx.beginPath(); ctx.ellipse(sz * 0.40, -sz * 0.24, sz * 0.10, sz * 0.21, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#16181e"; ctx.beginPath(); ctx.arc(sz * 0.79, -sz * 0.22, sz * 0.078, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#12141a"; ctx.beginPath(); ctx.arc(sz * 0.58, -sz * 0.28, sz * 0.046, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 34. HI-DEF AFTER DARK MOWING MAN (stadium-striped textured lawn, daisies, grass clippings & bold mower)
  // =========================================================================
  function drawHiDefMowingMan(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 1.1, u = Math.min(w, h);
    const rows = 7, rowH = h / rows;
    const progress = (2.62 + t * 0.22) % rows;
    const activeRow = Math.floor(progress);
    const rowFrac = progress - activeRow;
    const goingRight = activeRow % 2 === 0;
    const mx = (goingRight ? rowFrac : 1 - rowFrac) * w;
    const my = activeRow * rowH + rowH * 0.54;

    for (let r = 0; r < rows; r++) {
      const y0 = r * rowH;
      const mowed = r < activeRow;
      ctx.fillStyle = mowed ? (r % 2 === 0 ? "#66ba48" : "#50a238") : "#23621e";
      ctx.fillRect(0, y0, w, rowH + 1);
      if (r === activeRow) {
        ctx.fillStyle = r % 2 === 0 ? "#66ba48" : "#50a238";
        if (goingRight) ctx.fillRect(0, y0, mx, rowH + 1);
        else ctx.fillRect(mx, y0, w - mx, rowH + 1);
      }
      // Subtle mowed stripe sheen & cut border edge
      if (mowed || r === activeRow) {
        ctx.fillStyle = "rgba(255, 255, 210, 0.08)";
        ctx.fillRect(0, y0, w, 2);
      }
    }

    // Lush tufts & sunlit white-and-gold daisies dotting ONLY the unmowed tall grass!
    const dr = rng(0x30F14619);
    for (let i = 0; i < 85; i++) {
      const fx = dr() * w, fy = dr() * h;
      const rIdx = Math.floor(fy / rowH);
      const isCut = rIdx < activeRow || (rIdx === activeRow && (goingRight ? fx < mx : fx > mx));
      if (isCut) continue;
      if (i % 3 === 0) {
        ctx.strokeStyle = "#184c14"; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(fx, fy + 4); ctx.lineTo(fx - 3, fy - 4); ctx.moveTo(fx, fy + 4); ctx.lineTo(fx + 3, fy - 5); ctx.stroke();
      } else {
        ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(fx, fy, u * 0.0085, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffd632"; ctx.beginPath(); ctx.arc(fx, fy, u * 0.0042, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Spraying emerald grass clippings behind active mower deck!
    const dir = goingRight ? 1 : -1;
    for (let c = 0; c < 18; c++) {
      const age = ((t * 4.8 + c * 0.14) % 1);
      const cx = mx - dir * (u * 0.03 + age * u * 0.11);
      const cy = my - Math.sin(age * Math.PI) * u * 0.055 + (c % 5 - 2) * 4;
      ctx.fillStyle = `rgba(116, 224, 72, ${(1 - age).toFixed(2)})`;
      ctx.fillRect(cx, cy, 4.5, 2.5);
    }

    // Bold shaded red rotary mower & striding straw-hatted gardener!
    const ms = u * 0.16;
    const stride = Math.sin(t * 11.0) * ms * 0.14;
    ctx.save(); ctx.translate(mx, my); ctx.scale(dir, 1);
    ctx.fillStyle = "rgba(12, 34, 10, 0.36)";
    ctx.beginPath(); ctx.ellipse(-ms * 0.15, ms * 0.24, ms * 0.72, ms * 0.18, 0, 0, Math.PI * 2); ctx.fill();
    const deckG = ctx.createLinearGradient(0, -ms * 0.16, 0, ms * 0.18);
    deckG.addColorStop(0, "#ff4d3c"); deckG.addColorStop(1, "#941410");
    ctx.fillStyle = deckG; ctx.beginPath(); ctx.roundRect(-ms * 0.22, -ms * 0.14, ms * 0.56, ms * 0.30, 8); ctx.fill();
    ctx.fillStyle = "#323842"; ctx.fillRect(-ms * 0.04, -ms * 0.24, ms * 0.22, ms * 0.12); // engine block
    ctx.fillStyle = "#181a20";
    ctx.beginPath(); ctx.arc(-ms * 0.12, ms * 0.18, ms * 0.10, 0, Math.PI * 2); ctx.arc(ms * 0.24, ms * 0.18, ms * 0.10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#e0e8f4"; ctx.lineWidth = Math.max(2, ms * 0.04);
    ctx.beginPath(); ctx.moveTo(-ms * 0.16, -ms * 0.08); ctx.lineTo(-ms * 0.56, -ms * 0.42); ctx.stroke();
    // Striding legs & blue overalls + bright red shirt + straw sunhat
    ctx.strokeStyle = "#1e3e86"; ctx.lineWidth = ms * 0.11; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(-ms * 0.64, -ms * 0.08); ctx.lineTo(-ms * 0.68 - stride, ms * 0.22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-ms * 0.58, -ms * 0.08); ctx.lineTo(-ms * 0.54 + stride, ms * 0.22); ctx.stroke();
    ctx.fillStyle = "#2c64c4"; ctx.beginPath(); ctx.roundRect(-ms * 0.76, -ms * 0.48, ms * 0.28, ms * 0.42, 6); ctx.fill();
    ctx.strokeStyle = "#e8ac7a"; ctx.lineWidth = ms * 0.08;
    ctx.beginPath(); ctx.moveTo(-ms * 0.60, -ms * 0.38); ctx.lineTo(-ms * 0.52, -ms * 0.40); ctx.stroke();
    ctx.fillStyle = "#e8ac7a"; ctx.beginPath(); ctx.arc(-ms * 0.62, -ms * 0.62, ms * 0.14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ecc45c"; ctx.beginPath(); ctx.ellipse(-ms * 0.62, -ms * 0.72, ms * 0.26, ms * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#d8ac42"; ctx.beginPath(); ctx.arc(-ms * 0.62, -ms * 0.74, ms * 0.14, Math.PI, 0); ctx.fill();
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 35. HI-DEF DEMOSCENE ELEVATED 4K (photorealistic 2D-normal FBM alpine peaks & golden valley fog)
  // =========================================================================
  const elevatedCache = { key: "", canvas: null };
  function buildElevated4KBackdrop(w, h) {
    const rw = Math.min(720, Math.max(440, Math.round(w * 0.62)));
    const rh = Math.max(248, Math.round((rw * h) / Math.max(1, w)));
    const key = `${rw}x${rh}`;
    if (elevatedCache.key === key && elevatedCache.canvas) return elevatedCache.canvas;
    const c = createLayerCanvas(rw, rh);
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(rw, rh);
    const d = img.data;

    // 4-layer procedural 2D normal-mapped alpine range matching Rgba/TBC's iconic 2009 4K intro!
    const layers = [
      { freq: 2.6, baseY: 0.34, amp: 0.24, snow: 0.46, haze: 0.58, seed: 1.4 },
      { freq: 3.4, baseY: 0.44, amp: 0.22, snow: 0.52, haze: 0.36, seed: 4.9 },
      { freq: 4.4, baseY: 0.55, amp: 0.20, snow: 0.60, haze: 0.18, seed: 8.2 },
      { freq: 5.8, baseY: 0.70, amp: 0.16, snow: 0.68, haze: 0.04, seed: 12.6 }
    ];
    const heights = layers.map(L => {
      const arr = new Float32Array(rw);
      for (let x = 0; x < rw; x++) {
        const nx = x / rw;
        arr[x] = L.baseY + (1.0 - ridgedFbm(nx * L.freq + L.seed, L.seed * 0.3, 5)) * L.amp;
      }
      return arr;
    });

    for (let y = 0; y < rh; y++) {
      const ny = y / rh;
      for (let x = 0; x < rw; x++) {
        const nx = x / rw;
        // Golden sunlit alpine sky with crisp low sun & atmospheric scattering
        const sunD = Math.hypot((nx - 0.56) * (rw / rh), ny - 0.28);
        const sg = Math.exp(-sunD * 3.0);
        const sunCore = Math.exp(-sunD * sunD * 88.0);
        let R = 48 + ny * 116 + sg * 145 + sunCore * 110;
        let G = 86 + ny * 102 + sg * 124 + sunCore * 96;
        let B = 158 + ny * 48 + sg * 68 + sunCore * 60;

        for (let li = 0; li < layers.length; li++) {
          const L = layers[li];
          const hY = heights[li][x];
          if (ny >= hY) {
            const depthBelow = ny - hY;
            // True 2D rocky mountain face normal (eliminates vertical column stripes completely!)
            const u0 = nx * (L.freq * 2.8) + L.seed;
            const v0 = ny * (L.freq * 3.2) + L.seed * 0.7;
            const eps = 0.032;
            const fC = ridgedFbm(u0, v0, 4);
            const fR = ridgedFbm(u0 + eps, v0, 3);
            const fD = ridgedFbm(u0, v0 + eps, 3);
            const ridgeSlope = (heights[li][Math.min(rw - 1, x + 1)] - heights[li][Math.max(0, x - 1)]) * rw * 0.38;
            const faceDx = (fR - fC) * 14.0 + ridgeSlope * Math.exp(-depthBelow * 14.0);
            const faceDy = (fD - fC) * 14.0 - 0.45;
            const nLen = Math.hypot(faceDx, faceDy, 1.0);
            const lDot = clamp((faceDx * 0.64 - faceDy * 0.48 + 0.60) / nLen, 0.08, 1.0);

            const snowBand = smoothstep(L.snow + 0.09, L.snow - 0.06, ny + (fC - 0.5) * 0.14 - Math.max(0, -faceDy) * 0.04);
            // Rich sunlit alpine granite rock + gleaming snowpack on upper ridges & gentler benches
            let mR = (54 + fC * 42) * (1 - snowBand) + 236 * snowBand;
            let mG = (60 + fC * 44) * (1 - snowBand) + 242 * snowBand;
            let mB = (78 + fC * 50) * (1 - snowBand) + 252 * snowBand;
            // Warm directional sunlight + cool azure sky bounce in shadows!
            mR = mR * (0.28 + lDot * 0.88) + (1 - lDot) * 18;
            mG = mG * (0.32 + lDot * 0.82) + (1 - lDot) * 32;
            mB = mB * (0.42 + lDot * 0.74) + (1 - lDot) * 58;

            // Luminous golden-blue alpine valley fog pooling into valleys
            const valleyFog = clamp(L.haze + smoothstep(0.05, 0.24, depthBelow) * 0.42, 0, 0.82);
            R = mR * (1 - valleyFog) + (182 + sg * 68) * valleyFog;
            G = mG * (1 - valleyFog) + (192 + sg * 50) * valleyFog;
            B = mB * (1 - valleyFog) + (218 + sg * 24) * valleyFog;
          }
        }
        const idx = (y * rw + x) * 4;
        d[idx] = clamp(Math.round(R), 0, 255);
        d[idx + 1] = clamp(Math.round(G), 0, 255);
        d[idx + 2] = clamp(Math.round(B), 0, 255);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    elevatedCache.key = key; elevatedCache.canvas = c;
    return c;
  }

  function drawHiDefElevated(ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.5;
    const bg = buildElevated4KBackdrop(w, h);
    const zoom = 1.07 + Math.sin(t * 0.3) * 0.04;
    const panX = Math.sin(t * 0.22) * w * 0.03;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.translate(w * 0.5 + panX, h * 0.5);
    ctx.scale(zoom, zoom);
    ctx.drawImage(bg, -w * 0.5, -h * 0.5, w, h);
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  // =========================================================================
  // 36. HI-DEF VOLUMETRIC FIRE (real-time turbulent curl-advected FBM hearth flames + rising embers)
  // =========================================================================
  const fireCache = { w: 0, h: 0, canvas: null, ctx: null, img: null };
  function drawHiDefFire(ctx, w, h, elapsed, palKey, density) {
    const t = elapsed * 1.65, u = Math.min(w, h);
    const dMul = density === "low" ? 0.72 : density === "high" ? 1.25 : 1.0;
    const fw = 180, fh = 100;
    if (fireCache.w !== fw || fireCache.h !== fh) {
      fireCache.w = fw; fireCache.h = fh;
      fireCache.canvas = createLayerCanvas(fw, fh);
      fireCache.ctx = fireCache.canvas.getContext("2d");
      fireCache.img = fireCache.ctx.createImageData(fw, fh);
    }
    const d = fireCache.img.data;
    for (let y = 0; y < fh; y++) {
      const ny = y / fh; // 0 = top, 1 = fiery coal bed
      const baseHeat = Math.pow(ny, 1.32);
      for (let x = 0; x < fw; x++) {
        const nx = x / fw;
        const edgeArch = 0.78 + 0.26 * Math.sin(nx * Math.PI);
        // Domain-warped rising buoyant flame turbulence (zero jagged geometric triangles!)
        const swirl = (fbm(nx * 5.2, ny * 3.4 + t * 1.45, 3) - 0.5) * 0.62;
        const turb = fbm(nx * 7.8 + swirl, ny * 4.8 + t * 2.15, 4);
        const wisp = ridgedFbm(nx * 10.5 - swirl * 0.8, ny * 6.2 + t * 2.65, 3);
        const heat = clamp((baseHeat * edgeArch * 1.28 + (turb - 0.34) * (0.68 + ny * 0.25) + (wisp - 0.45) * 0.28) * (0.9 + dMul * 0.1) - (1 - ny) * 0.36, 0, 1.15);

        // Physically plausible blackbody fire ramp: dark ember smoke -> deep crimson -> blazing orange -> incandescent gold -> white-hot core
        let R = 0, G = 0, B = 0;
        if (heat > 0.04) {
          R = clamp(heat * 360, 0, 255);
          G = clamp((heat - 0.24) * 340, 0, 255);
          B = clamp((heat - 0.62) * 440, 0, 255);
        }
        const idx = (y * fw + x) * 4;
        d[idx] = Math.round(R);
        d[idx + 1] = Math.round(G);
        d[idx + 2] = Math.round(B);
        d[idx + 3] = 255;
      }
    }
    fireCache.ctx.putImageData(fireCache.img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(fireCache.canvas, 0, 0, w, h);

    // Glowing floating hearth embers & sparks drifting into dark smoke
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const sparks = Math.round(58 * dMul);
    for (let s = 0; s < sparks; s++) {
      const life = (t * (0.24 + (s % 5) * 0.06) + s * 0.073) % 1;
      const sx = ((s * 0.193 + Math.sin(t * 2.4 + s * 1.4 + life * 6.0) * 0.045) % 1) * w;
      const sy = h * (0.96 - life * 0.92);
      const rad = Math.max(1.2, (1 - life) * u * 0.005);
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rad * 3.4);
      g.addColorStop(0, `rgba(255, 246, 184, ${((1 - life) * 0.95).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(255, 118, 24, ${((1 - life) * 0.56).toFixed(3)})`);
      g.addColorStop(1, "rgba(255, 60, 10, 0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(sx, sy, rad * 3.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  function drawCustomPhotoSlideshow(ctx, w, h, elapsed, palKey, photos) {
    const count = photos.length;
    if (!count) return false;
    const holdSec = 7.0;
    const fadeSec = 1.4;
    const total = elapsed * 1.0;
    const idxA = Math.floor(total / holdSec) % count;
    const idxB = (idxA + 1) % count;
    const localT = total % holdSec;
    const fade = (count > 1 && localT > holdSec - fadeSec)
      ? Math.max(0, Math.min(1, (localT - (holdSec - fadeSec)) / fadeSec))
      : 0;

    const drawSlide = (img, slideIdx, progress, alpha) => {
      if (!img || !img.naturalWidth || !img.naturalHeight || alpha <= 0.001) return;
      const dirX = (slideIdx % 2 === 0 ? 1 : -1);
      const dirY = (slideIdx % 3 === 0 ? -1 : 1);
      const zoom = 1.04 + progress * 0.10;
      const panX = (progress - 0.5) * w * 0.055 * dirX;
      const panY = (progress - 0.5) * h * 0.036 * dirY;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = true;
      ctx.translate(w * 0.5 + panX, h * 0.5 + panY);
      ctx.scale(zoom, zoom);
      drawCoverPlate(ctx, img, -w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    };

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    drawSlide(photos[idxA], idxA, localT / holdSec, 1.0 - fade);
    if (fade > 0.001) {
      drawSlide(photos[idxB], idxB, (localT - (holdSec - fadeSec)) / holdSec, fade);
    }
    applyPaletteOverlay(ctx, w, h, palKey);
    return true;
  }

  function draw(mode, ctx, w, h, elapsed, palKey, density) {
    if ((mode === "osx_beach" || mode === "osx_forest" || mode === "osx_cosmos" || mode === "osx_abstract") &&
        Array.isArray(window.__starfieldCustomPhotos) && window.__starfieldCustomPhotos.length > 0) {
      return drawCustomPhotoSlideshow(ctx, w, h, elapsed, palKey, window.__starfieldCustomPhotos);
    }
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
    if (mode === "ad_daredevil") return drawHiDefDaredevil(ctx, w, h, elapsed, palKey);
    if (mode === "osx_beach") return drawHiDefOsxBeach(ctx, w, h, elapsed, palKey);
    if (mode === "osx_forest") return drawHiDefOsxForest(ctx, w, h, elapsed, palKey);
    if (mode === "osx_cosmos") return drawHiDefOsxCosmos(ctx, w, h, elapsed, palKey);
    if (mode === "osx_abstract") return drawHiDefOsxAbstract(ctx, w, h, elapsed, palKey);
    if (mode === "plus95_danger") return drawHiDefPlusDanger(ctx, w, h, elapsed, palKey);
    if (mode === "plus95_jungle") return drawHiDefPlusJungle(ctx, w, h, elapsed, palKey);
    if (mode === "plus95_davinci") return drawHiDefDaVinci(ctx, w, h, elapsed, palKey);
    if (mode === "plus95_science") return drawHiDefPlusScience(ctx, w, h, elapsed, palKey);
    if (mode === "plus95_60s") return drawHiDefPlus60s(ctx, w, h, elapsed, palKey);
    if (mode === "win98_flag") return drawHiDefWin98Flag(ctx, w, h, elapsed, palKey);
    if (mode === "win98_leaves") return drawHiDefWin98Leaves(ctx, w, h, elapsed, palKey, density);
    if (mode === "win98_scifi") return drawHiDefWin98SciFi(ctx, w, h, elapsed, palKey);
    if (mode === "ad_baddog") return drawHiDefBadDog(ctx, w, h, elapsed, palKey);
    if (mode === "ad_mowingman") return drawHiDefMowingMan(ctx, w, h, elapsed, palKey);
    if (mode === "demo_elevated") return drawHiDefElevated(ctx, w, h, elapsed, palKey);
    if (mode === "fire") return drawHiDefFire(ctx, w, h, elapsed, palKey, density);
    return false;
  }

  window.StarfieldHiDefShowcase = { draw };
})();

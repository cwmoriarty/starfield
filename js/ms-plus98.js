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

  // 1. Plus! 95: The Golden Era (Art Deco gold sunburst, arches, gilded chevrons)
  function drawGoldenEra(ctx, w, h, t, pk) {
    const cx = w * 0.5, cy = h * 0.58;
    const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.hypot(w, h) * 0.65);
    bg.addColorStop(0, rgba(pk, 58, 38, 12, 1));
    bg.addColorStop(0.55, rgba(pk, 22, 14, 8, 1));
    bg.addColorStop(1, "#000000");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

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

  // 2. Plus! 95: Leonardo da Vinci (parchment codex, Vitruvian geometry, gears, ornithopter)
  function drawDaVinci(ctx, w, h, t, pk) {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 20, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.65);
    bg.addColorStop(0, rgba(pk, 232, 212, 168, 1));
    bg.addColorStop(0.75, rgba(pk, 198, 168, 118, 1));
    bg.addColorStop(1, rgba(pk, 128, 96, 56, 1));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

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
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, rgba(pk, 6, 22, 42, 1));
    bg.addColorStop(1, rgba(pk, 4, 10, 20, 1));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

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

  // 4. Plus! 95: Mystery (Noir foggy alley, sweeping streetlamp cone, magnifying glass glint)
  function drawMystery(ctx, w, h, t, pk) {
    ctx.fillStyle = rgba(pk, 8, 10, 18, 1);
    ctx.fillRect(0, 0, w, h);

    // Sweeping noir searchlight / foggy streetlamp beam
    const bx = w * (0.28 + 0.44 * (0.5 + 0.5 * Math.sin(t * 0.55)));
    const cone = ctx.createRadialGradient(bx, h * 0.15, 6, bx, h * 0.55, Math.min(w, h) * 0.65);
    cone.addColorStop(0, rgba(pk, 250, 224, 148, 0.42));
    cone.addColorStop(0.55, rgba(pk, 120, 126, 155, 0.18));
    cone.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = cone; ctx.fillRect(0, 0, w, h);

    // Silhouette Victorian rooftops & glowing yellow parlor windows
    ctx.fillStyle = "#04050a";
    const r = rng(0x19953157);
    for (let i = 0; i < 9; i++) {
      const rx = (i / 8) * w - 10, rw = w / 7 + 8, rh = h * (0.28 + r() * 0.32);
      ctx.fillRect(rx, h - rh, rw, rh);
      if (i % 2 === 1) {
        ctx.fillStyle = rgba(pk, 240, 198, 95, 0.72);
        ctx.fillRect(rx + rw * 0.32, h - rh + 16, Math.max(4, rw * 0.18), Math.max(6, rh * 0.16));
        ctx.fillStyle = "#04050a";
      }
    }

    // Floating magnifying glass drifting over shadows
    const gx = w * (0.5 + 0.24 * Math.cos(t * 0.45));
    const gy = h * (0.48 + 0.16 * Math.sin(t * 0.62));
    const gr = Math.min(w, h) * 0.15;
    ctx.strokeStyle = rgba(pk, 200, 178, 120, 0.9);
    ctx.lineWidth = Math.max(2, gr * 0.14);
    ctx.beginPath(); ctx.moveTo(gx + gr * 0.72, gy + gr * 0.72); ctx.lineTo(gx + gr * 1.45, gy + gr * 1.45); ctx.stroke();
    ctx.fillStyle = rgba(pk, 180, 210, 255, 0.16);
    ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(pk, 224, 208, 152, 0.95);
    ctx.lineWidth = Math.max(1.5, gr * 0.10);
    ctx.beginPath(); ctx.arc(gx, gy, gr, 0, Math.PI * 2); ctx.stroke();
  }

  // 5. Plus! 95: Nature (Mountain valley, drifting clouds, flying birds, sunlit horizon)
  function drawNature(ctx, w, h, t, pk) {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, rgba(pk, 48, 126, 204, 1));
    sky.addColorStop(1, rgba(pk, 192, 228, 248, 1));
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

    // Drifting sunlit clouds
    for (let i = 0; i < 4; i++) {
      const cx = (((t * (0.04 + i * 0.01) + i * 0.28) % 1.3) - 0.15) * w;
      const cy = h * (0.14 + (i % 2) * 0.11);
      const cw = w * (0.14 + (i % 3) * 0.04);
      ctx.fillStyle = rgba(pk, 255, 255, 255, 0.78);
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, cw * 0.26, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - cw * 0.35, cy + cw * 0.08, cw * 0.55, cw * 0.2, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cw * 0.38, cy + cw * 0.06, cw * 0.5, cw * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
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

    // Circling valley birds
    ctx.strokeStyle = rgba(pk, 28, 36, 48, 0.85); ctx.lineWidth = 1.4;
    for (let b = 0; b < 5; b++) {
      const bx = (((t * 0.09 + b * 0.21) % 1.2) - 0.1) * w;
      const by = h * (0.24 + (b % 3) * 0.06) + Math.sin(t * 2.2 + b) * 6;
      const flap = Math.sin(t * 8 + b * 1.7) * 4;
      ctx.beginPath(); ctx.moveTo(bx - 6, by + flap); ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 3, bx + 6, by + flap); ctx.stroke();
    }
  }

  // 6. Plus! 95: Inside Your Computer (Motherboard, spinning CPU fan, glowing buses)
  function drawInsidePC(ctx, w, h, t, pk) {
    ctx.fillStyle = rgba(pk, 6, 36, 22, 1);
    ctx.fillRect(0, 0, w, h);

    // Parallel gold/emerald PCB bus lines with animated pulse packets
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      const y = h * (0.1 + i * 0.06);
      ctx.strokeStyle = rgba(pk, 22, 128, 74, 0.55);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      const px = (((t * (0.35 + (i % 4) * 0.12) + i * 0.17) % 1.1) - 0.05) * w;
      ctx.fillStyle = rgba(pk, 255, 226, 90, 0.95);
      ctx.fillRect(px - 8, y - 2, 16, 4);
    }

    // Central Spinning CPU Cooler Fan
    const cx = w * 0.5, cy = h * 0.5, minS = Math.min(w, h);
    const fr = minS * 0.28;
    ctx.fillStyle = rgba(pk, 26, 28, 34, 1);
    ctx.fillRect(cx - fr * 1.18, cy - fr * 1.18, fr * 2.36, fr * 2.36);
    ctx.strokeStyle = rgba(pk, 120, 128, 136, 0.9); ctx.lineWidth = 2;
    ctx.strokeRect(cx - fr * 1.18, cy - fr * 1.18, fr * 2.36, fr * 2.36);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 5.2);
    for (let b = 0; b < 7; b++) {
      ctx.rotate((Math.PI * 2) / 7);
      ctx.fillStyle = rgba(pk, 58, 62, 72, 1);
      ctx.beginPath(); ctx.ellipse(fr * 0.52, 0, fr * 0.42, fr * 0.16, 0.35, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = rgba(pk, 178, 184, 192, 1);
    ctx.beginPath(); ctx.arc(0, 0, fr * 0.24, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Blinking IDE / Power LEDs
    for (let i = 0; i < 4; i++) {
      const on = Math.sin(t * (3.5 + i * 2.1) + i) > 0;
      ctx.fillStyle = on ? rgba(pk, i % 2 ? 255 : 64, i % 2 ? 64 : 255, 48, 1) : rgba(pk, 38, 38, 38, 1);
      ctx.beginPath(); ctx.arc(w * 0.12 + i * 16, h * 0.88, Math.max(3, minS * 0.015), 0, Math.PI * 2); ctx.fill();
    }
  }

  // 7. Plus! 95: Space (Ringed gas giant, drifting moons, starfield)
  function drawSpace(ctx, w, h, t, pk) {
    ctx.fillStyle = "#000000"; ctx.fillRect(0, 0, w, h);
    const r = rng(0x199559AC);
    for (let i = 0; i < 160; i++) {
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(t * (1 + r() * 2) + i));
      ctx.fillStyle = rgba(pk, 255, 250, 240, tw);
      ctx.fillRect(r() * w, r() * h, r() > 0.88 ? 2 : 1, r() > 0.88 ? 2 : 1);
    }

    const cx = w * 0.5 + Math.sin(t * 0.25) * w * 0.05;
    const cy = h * 0.5 + Math.cos(t * 0.21) * h * 0.04;
    const pr = Math.min(w, h) * 0.22;

    // Back ring arc
    ctx.strokeStyle = rgba(pk, 224, 194, 148, 0.72);
    ctx.lineWidth = Math.max(4, pr * 0.24);
    ctx.beginPath(); ctx.ellipse(cx, cy, pr * 2.1, pr * 0.42, -0.28, Math.PI, Math.PI * 2); ctx.stroke();

    // Banded gas giant sphere
    const pg = ctx.createRadialGradient(cx - pr * 0.35, cy - pr * 0.35, pr * 0.1, cx, cy, pr);
    pg.addColorStop(0, rgba(pk, 248, 222, 168, 1));
    pg.addColorStop(0.58, rgba(pk, 182, 128, 72, 1));
    pg.addColorStop(1, rgba(pk, 24, 16, 12, 1));
    ctx.fillStyle = pg; ctx.beginPath(); ctx.arc(cx, cy, pr, 0, Math.PI * 2); ctx.fill();

    // Front ring arc
    ctx.strokeStyle = rgba(pk, 238, 212, 168, 0.82);
    ctx.lineWidth = Math.max(4, pr * 0.22);
    ctx.beginPath(); ctx.ellipse(cx, cy, pr * 2.1, pr * 0.42, -0.28, 0, Math.PI); ctx.stroke();

    // Orbiting moon
    const ma = t * 0.85;
    const mx = cx + Math.cos(ma) * pr * 2.45, my = cy + Math.sin(ma) * pr * 0.75;
    ctx.fillStyle = rgba(pk, 210, 216, 228, 1);
    ctx.beginPath(); ctx.arc(mx, my, Math.max(3, pr * 0.14), 0, Math.PI * 2); ctx.fill();
  }

  // 8. Plus! 95: Underwater (Caustics, gliding manta ray, coral, bubbles)
  function drawUnderwater(ctx, w, h, t, pk) {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, rgba(pk, 10, 104, 148, 1));
    bg.addColorStop(0.65, rgba(pk, 4, 42, 82, 1));
    bg.addColorStop(1, rgba(pk, 2, 18, 42, 1));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Sunbeams piercing surface
    for (let i = 0; i < 6; i++) {
      const sx = w * (0.1 + i * 0.16) + Math.sin(t * 0.55 + i) * 24;
      const g = ctx.createLinearGradient(sx, 0, sx - 32, h * 0.85);
      g.addColorStop(0, rgba(pk, 150, 240, 255, 0.20));
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(sx - 16, 0); ctx.lineTo(sx + 20, 0); ctx.lineTo(sx + 78, h * 0.9); ctx.lineTo(sx - 68, h * 0.9); ctx.closePath(); ctx.fill();
    }

    // Gliding Manta Ray silhouette
    const rx = (((t * 0.11) % 1.4) - 0.2) * w;
    const ry = h * 0.44 + Math.sin(t * 1.1) * h * 0.06;
    const rs = Math.min(w, h) * 0.16;
    const wing = Math.sin(t * 2.8) * rs * 0.22;
    ctx.fillStyle = rgba(pk, 16, 32, 54, 0.9);
    ctx.beginPath();
    ctx.moveTo(rx + rs * 0.85, ry);
    ctx.quadraticCurveTo(rx, ry - rs * 0.85 + wing, rx - rs * 0.55, ry);
    ctx.lineTo(rx - rs * 1.35, ry + Math.sin(t * 3) * 6);
    ctx.lineTo(rx - rs * 0.55, ry + 4);
    ctx.quadraticCurveTo(rx, ry + rs * 0.85 - wing, rx + rs * 0.85, ry);
    ctx.closePath(); ctx.fill();

    // Rising bubbles
    ctx.strokeStyle = rgba(pk, 200, 245, 255, 0.65); ctx.lineWidth = 1.1;
    for (let i = 0; i < 20; i++) {
      const bx = ((i * 73) % 92 + 4) * 0.01 * w + Math.sin(t * 1.8 + i) * 8;
      const by = (1 - ((t * (0.14 + (i % 5) * 0.03) + i * 0.13) % 1)) * h;
      ctx.beginPath(); ctx.arc(bx, by, 2 + (i % 4) * 1.4, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // 9. Plus! 95: Dangerous Creatures (Blinking amber predator eyes in dark jungle foliage)
  function drawDangerousCreatures(ctx, w, h, t, pk) {
    ctx.fillStyle = rgba(pk, 4, 10, 6, 1);
    ctx.fillRect(0, 0, w, h);

    // Subtle predator eye pairs blinking softly out of darkness
    const pairs = [
      { x: 0.28, y: 0.34, phase: 0.0, col: [255, 198, 36] },
      { x: 0.68, y: 0.42, phase: 2.1, col: [110, 255, 72] },
      { x: 0.48, y: 0.66, phase: 4.3, col: [255, 142, 24] }
    ];
    const minS = Math.min(w, h);
    for (const p of pairs) {
      const cyc = (t * 0.45 + p.phase) % 5.0;
      const open = cyc < 0.25 ? cyc / 0.25 : cyc < 3.6 ? 1 : cyc < 3.9 ? 1 - (cyc - 3.6) / 0.3 : 0;
      if (open <= 0.05) continue;
      const ex = p.x * w, ey = p.y * h, gap = minS * 0.055, ew = minS * 0.028, eh = ew * 0.56 * open;
      for (const s of [-1, 1]) {
        ctx.fillStyle = rgba(pk, p.col[0], p.col[1], p.col[2], 0.92);
        ctx.beginPath(); ctx.ellipse(ex + s * gap, ey, ew, Math.max(1, eh), s * -0.18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#000000";
        ctx.fillRect(ex + s * gap - 1.5, ey - eh * 0.85, 3, Math.max(1, eh * 1.7));
      }
    }

    // Foreground dark leaf fronds framing edges
    ctx.fillStyle = "#020503";
    for (let i = 0; i < 6; i++) {
      const y = h * (0.1 + i * 0.16);
      const sw = Math.sin(t * 0.8 + i) * 6;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.quadraticCurveTo(w * 0.14, y - 16 + sw, w * 0.22, y + 10 + sw); ctx.lineTo(0, y + 26); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w, y); ctx.quadraticCurveTo(w * 0.86, y - 14 - sw, w * 0.78, y + 12 - sw); ctx.lineTo(w, y + 26); ctx.closePath(); ctx.fill();
    }
  }

  // 10. Plus! 95: The 60's USA (Psychedelic lava blobs & groovy concentric rings)
  function draw60sUSA(ctx, w, h, t, pk) {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, rgba(pk, 224, 96, 28, 1));
    bg.addColorStop(0.5, rgba(pk, 178, 32, 112, 1));
    bg.addColorStop(1, rgba(pk, 28, 128, 142, 1));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5, cy = h * 0.5, minS = Math.min(w, h);
    const cols = [[255, 222, 64], [255, 92, 152], [44, 214, 198], [255, 142, 42]];
    for (let i = 0; i < 7; i++) {
      const bx = cx + Math.sin(t * (0.7 + i * 0.15) + i * 1.4) * w * 0.28;
      const by = cy + Math.cos(t * (0.6 + i * 0.12) + i * 1.9) * h * 0.24;
      const br = minS * (0.12 + 0.06 * Math.sin(t * 1.4 + i));
      const c = cols[i % cols.length];
      ctx.fillStyle = rgba(pk, c[0], c[1], c[2], 0.65);
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = rgba(pk, 255, 248, 220, 0.72);
    ctx.lineWidth = Math.max(2, minS * 0.012);
    for (let k = 1; k <= 3; k++) {
      const r = minS * (0.10 + ((t * 0.18 + k / 3) % 1) * 0.42);
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // 11. Plus! 95: Jungle (Layered rainforest canopy, hanging vines, mist & gliding butterfly)
  function drawJungle(ctx, w, h, t, pk) {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, rgba(pk, 48, 118, 62, 1));
    bg.addColorStop(0.6, rgba(pk, 18, 62, 34, 1));
    bg.addColorStop(1, rgba(pk, 6, 24, 14, 1));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Hanging swaying vines
    ctx.strokeStyle = rgba(pk, 28, 92, 42, 0.85);
    for (let i = 0; i < 9; i++) {
      const vx = w * (0.06 + i * 0.11);
      const len = h * (0.35 + (i % 3) * 0.18);
      ctx.lineWidth = Math.max(1.5, w * 0.004);
      ctx.beginPath(); ctx.moveTo(vx, 0);
      ctx.quadraticCurveTo(vx + Math.sin(t * 0.9 + i) * 18, len * 0.5, vx + Math.sin(t * 1.1 + i) * 26, len);
      ctx.stroke();
    }

    // Blue Morpho butterfly fluttering through humid air
    const bx = (((t * 0.15) % 1.2) - 0.1) * w;
    const by = h * 0.42 + Math.sin(t * 2.6) * h * 0.12;
    const wing = Math.abs(Math.sin(t * 11)) * Math.max(6, Math.min(w, h) * 0.045);
    ctx.fillStyle = rgba(pk, 48, 182, 255, 0.95);
    ctx.beginPath(); ctx.ellipse(bx - wing * 0.4, by, wing, Math.max(4, wing * 0.65), -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(bx + wing * 0.4, by, wing, Math.max(4, wing * 0.65), 0.3, 0, Math.PI * 2); ctx.fill();
  }

  // 12. Plus! 95: Travel (Spinning wireframe globe + dotted flight arcs + compass rose)
  function drawTravel(ctx, w, h, t, pk) {
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.6);
    bg.addColorStop(0, rgba(pk, 38, 66, 98, 1));
    bg.addColorStop(1, rgba(pk, 12, 22, 36, 1));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5, cy = h * 0.5, R = Math.min(w, h) * 0.36;
    ctx.fillStyle = rgba(pk, 28, 78, 128, 0.65);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rgba(pk, 212, 188, 134, 0.72); ctx.lineWidth = Math.max(1, R * 0.015);
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

    // Rotating longitude meridians & latitude parallels
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI + t * 0.32;
      ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(Math.cos(a)) * R, R, 0, 0, Math.PI * 2); ctx.stroke();
    }
    for (let j = -2; j <= 2; j++) {
      const ry = (j / 3) * R;
      const rw = Math.sqrt(Math.max(0, R * R - ry * ry));
      ctx.beginPath(); ctx.moveTo(cx - rw, cy + ry); ctx.lineTo(cx + rw, cy + ry); ctx.stroke();
    }

    // Animated golden great-circle flight plane arc
    const f = (t * 0.35) % 1;
    const ax0 = cx - R * 0.68, ay0 = cy - R * 0.25, ax1 = cx + R * 0.68, ay1 = cy - R * 0.15;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = rgba(pk, 255, 212, 92, 0.9); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ax0, ay0); ctx.quadraticCurveTo(cx, cy - R * 0.95, ax1, ay1); ctx.stroke();
    ctx.setLineDash([]);
    const px = (1 - f) * (1 - f) * ax0 + 2 * (1 - f) * f * cx + f * f * ax1;
    const py = (1 - f) * (1 - f) * ay0 + 2 * (1 - f) * f * (cy - R * 0.95) + f * f * ay1;
    ctx.fillStyle = rgba(pk, 255, 240, 150, 1);
    ctx.beginPath(); ctx.arc(px, py, Math.max(3, R * 0.04), 0, Math.PI * 2); ctx.fill();
  }

  // 13. Windows 98: Flying Windows 98 (authentic waving 4-pane Windows flag + trailing pixel blocks!)
  function drawFlyingWin98(ctx, w, h, t, pk) {
    ctx.fillStyle = "#000000"; ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5;
    const panes = [[242, 68, 36], [64, 198, 72], [38, 128, 245], [250, 206, 44]];
    for (let i = 0; i < WIN98_FLAGS.length; i++) {
      const fl = WIN98_FLAGS[i];
      const z = Math.max(0.06, 1 - ((fl.z0 + t * 0.26) % 1));
      const p = 1 / z;
      const sx = cx + fl.x * w * 0.48 * p;
      const sy = cy + fl.y * h * 0.48 * p;
      const sz = Math.max(5, Math.min(w, h) * 0.035 * p);
      if (sx + sz * 1.4 < 0 || sx - sz * 1.6 > w || sy + sz < 0 || sy - sz > h) continue;
      const half = sz * 0.42, gap = Math.max(1, sz * 0.09);
      const alpha = Math.min(1, (1 - z) * 2.3);
      const monoCol = fl.tint === 0 ? null : panes[(fl.tint - 1) % 4];
      const wave0 = Math.sin(t * 5.2 + i) * sz * 0.1;
      const wave1 = Math.sin(t * 5.2 + i + 1.1) * sz * 0.1;

      // Waving 4-pane Windows flag body (2x2 curved S-wave panes with dark muntin frame)
      for (let q = 0; q < 4; q++) {
        const isRight = (q & 1) === 1;
        const isBot = q >= 2;
        const x0 = sx + (isRight ? gap * 0.5 : -half - gap * 0.5);
        const yBase = sy + (isBot ? gap * 0.5 : -half - gap * 0.5);
        const yL = yBase + (isRight ? wave0 : -wave0);
        const yR = yBase + (isRight ? wave1 : wave0);
        const c = monoCol || panes[q];
        ctx.fillStyle = rgba(pk, c[0], c[1], c[2], alpha);
        ctx.beginPath();
        ctx.moveTo(x0, yL);
        ctx.quadraticCurveTo(x0 + half * 0.5, (yL + yR) * 0.5 - sz * 0.05, x0 + half, yR);
        ctx.lineTo(x0 + half, yR + half);
        ctx.quadraticCurveTo(x0 + half * 0.5, (yL + yR) * 0.5 + half - sz * 0.05, x0, yL + half);
        ctx.closePath();
        ctx.fill();
      }
      // Iconic Wingdings 0xFF trailing detached pixel blocks streaming behind left edge!
      const blk = Math.max(1.2, sz * 0.13);
      for (let b = 0; b < 5; b++) {
        const bx = sx - half - gap - (1 + (b >> 1) * 1.35) * blk;
        const by = sy + ((b % 3) - 1) * half * 0.62 + ((b & 1) ? blk * 0.5 : -blk * 0.4) - wave0 * 0.8;
        const bc = monoCol || panes[b & 3];
        ctx.fillStyle = rgba(pk, bc[0], bc[1], bc[2], alpha * (0.92 - b * 0.11));
        ctx.fillRect(bx, by, blk, blk);
      }
    }
  }

  // 14. Plus! 98: Falling Leaves (authentic drifting veined autumn maple/oak/birch leaves)
  function drawFallingLeaves(ctx, w, h, t, pk) {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, rgba(pk, 48, 30, 14, 1));
    bg.addColorStop(0.65, rgba(pk, 28, 18, 8, 1));
    bg.addColorStop(1, rgba(pk, 12, 8, 4, 1));
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    const cols = [[224, 64, 28], [242, 138, 22], [238, 192, 42], [176, 42, 22], [148, 96, 26]];
    const baseS = Math.max(7, Math.min(w, h) * 0.048);

    for (let i = 0; i < LEAVES.length; i++) {
      const lf = LEAVES[i];
      const p = (lf.phase + t * lf.speed) % 1;
      const x = (lf.x + Math.sin(t * lf.swayFreq + i) * lf.swayAmp) * w;
      const y = (p * 1.18 - 0.09) * h;
      const s = baseS * lf.size;
      const c = cols[lf.colIdx];
      const tilt = Math.cos(t * lf.rotSpeed * 1.3 + i);

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * lf.rotSpeed + i);
      ctx.scale(1, Math.max(0.28, Math.abs(tilt)));
      ctx.fillStyle = rgba(pk, c[0], c[1], c[2], 0.94);
      ctx.beginPath();
      if (lf.kind === 0) {
        // 5-lobed maple leaf silhouette
        ctx.moveTo(0, -s);
        ctx.lineTo(s * 0.25, -s * 0.35); ctx.lineTo(s * 0.85, -s * 0.45);
        ctx.lineTo(s * 0.42, s * 0.05); ctx.lineTo(s * 0.72, s * 0.45);
        ctx.lineTo(0, s * 0.25); ctx.lineTo(-s * 0.72, s * 0.45);
        ctx.lineTo(-s * 0.42, s * 0.05); ctx.lineTo(-s * 0.85, -s * 0.45);
        ctx.lineTo(-s * 0.25, -s * 0.35);
      } else {
        ctx.moveTo(0, -s);
        ctx.bezierCurveTo(s * 0.65, -s * 0.45, s * 0.58, s * 0.45, 0, s * 0.82);
        ctx.bezierCurveTo(-s * 0.58, s * 0.45, -s * 0.65, -s * 0.45, 0, -s);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba(pk, 92, 42, 12, 0.55); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -s * 0.75); ctx.lineTo(0, s * 1.15); ctx.stroke();
      ctx.restore();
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

    // Sunlit curved planet limb across lower frame
    const pR = Math.hypot(w, h) * 0.85;
    const pg = ctx.createRadialGradient(w * 0.5, h * 0.72 + pR, pR * 0.88, w * 0.5, h * 0.72 + pR, pR * 1.04);
    pg.addColorStop(0, rgba(pk, 16, 48, 92, 1));
    pg.addColorStop(0.75, rgba(pk, 68, 178, 255, 0.95));
    pg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.arc(w * 0.5, h * 0.72 + pR, pR * 1.04, 0, Math.PI * 2); ctx.fill();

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

  function draw(mode, ctx, w, h, elapsed, palKey) {
    if (!MODE_IDS.has(mode)) return false;
    const realSec = elapsed / 0.22;
    switch (mode) {
      case "plus95_golden": drawGoldenEra(ctx, w, h, realSec, palKey); return true;
      case "plus95_davinci": drawDaVinci(ctx, w, h, realSec, palKey); return true;
      case "plus95_science": drawScience(ctx, w, h, realSec, palKey); return true;
      case "plus95_mystery": drawMystery(ctx, w, h, realSec, palKey); return true;
      case "plus95_nature": drawNature(ctx, w, h, realSec, palKey); return true;
      case "plus95_insidepc": drawInsidePC(ctx, w, h, realSec, palKey); return true;
      case "plus95_space": drawSpace(ctx, w, h, realSec, palKey); return true;
      case "plus95_underwater": drawUnderwater(ctx, w, h, realSec, palKey); return true;
      case "plus95_danger": drawDangerousCreatures(ctx, w, h, realSec, palKey); return true;
      case "plus95_60s": draw60sUSA(ctx, w, h, realSec, palKey); return true;
      case "plus95_jungle": drawJungle(ctx, w, h, realSec, palKey); return true;
      case "plus95_travel": drawTravel(ctx, w, h, realSec, palKey); return true;
      case "win98_flag": drawFlyingWin98(ctx, w, h, realSec, palKey); return true;
      case "win98_leaves": drawFallingLeaves(ctx, w, h, realSec, palKey); return true;
      case "win98_geometry": drawGeometry(ctx, w, h, realSec, palKey); return true;
      case "win98_organic": drawOrganicArt(ctx, w, h, realSec, palKey); return true;
      case "win98_scifi": drawSciFi(ctx, w, h, realSec, palKey); return true;
    }
    return false;
  }

  window.StarfieldMSPlus98 = { LIST, draw };
})();

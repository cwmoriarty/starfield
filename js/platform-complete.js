/* Starfield — Complete Official Platform Screensaver Pack (26 Missing Official Savers)
 * Covers missing shipping screensavers across Windows 3.1/95, Microsoft Plus! 95,
 * Windows 98 / Plus! 98, Mac OS X 10.4-10.5, After Dark 2.0-3.0, SGI IRIX, XScreenSaver, and NeXTSTEP.
 * The 7 new OpenGL savers render directly via js/gl-win95.js (WebGL OpenGL 1.1 pipeline).
 */
(function () {
  "use strict";

  const LIST = [
    // Windows 3.1 / 95
    { id: "win95_flyingwindows", label: "Flying Windows" },
    // Microsoft Plus! 95
    { id: "plus95_sports", label: "Plus! 95: Sports" },
    // Windows 98 & Plus! 98
    { id: "win98_channels", label: "Win98: Channel Screen Saver" },
    { id: "plus98_architecture", label: "Plus! 98: Architecture" },
    { id: "plus98_baseball", label: "Plus! 98: Baseball" },
    { id: "plus98_cityscape", label: "Plus! 98: Cityscape" },
    { id: "plus98_jazz", label: "Plus! 98: Jazz" },
    { id: "plus98_rocknroll", label: "Plus! 98: Rock 'n' Roll" },
    { id: "plus98_worldtraveler", label: "Plus! 98: World Traveler" },
    // Mac OS X 10.4-10.5
    { id: "osx_mosaic", label: "OS X: Mosaic (10.4)" },
    { id: "osx_shiftingtiles", label: "OS X: Shifting Tiles (10.5)" },
    { id: "osx_message", label: "OS X: Floating Message (10.5)" },
    { id: "osx_reflections", label: "OS X: Reflections (10.5)" },
    // After Dark 2.0 / 3.0
    { id: "ad_globe", label: "Globe" },
    { id: "ad_worms", label: "Can of Worms" },
    { id: "ad_satori", label: "Satori" },
    { id: "ad_nocturnes", label: "Nocturnes" },
    { id: "ad_hallofmirrors", label: "Hall of Mirrors" },
    { id: "ad_ray", label: "Ray (Chrome Spheres)" },
    // SGI / XScreenSaver / NeXT OpenGL (rendered by js/gl-win95.js)
    { id: "sgi_electropaint", label: "ElectroPaint (SGI)" },
    { id: "x11_sproingies", label: "Sproingies" },
    { id: "x11_glplanet", label: "GLPlanet" },
    { id: "x11_rubik", label: "Rubik's Cube" },
    { id: "x11_moebius", label: "Moebius" },
    { id: "x11_superquadrics", label: "Superquadrics" },
    { id: "next_polyhedra", label: "Polyhedra" }
  ];

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function tri(v) {
    const m = ((v % 2) + 2) % 2;
    return m <= 1 ? m : 2 - m;
  }

  const FLY_WIN_SEED = (() => {
    const r = rng(0x55F17914);
    const arr = [];
    for (let i = 0; i < 64; i++) {
      const x = (r() * 2 - 1) * 0.85, y = (r() * 2 - 1) * 0.85;
      if (Math.hypot(x, y) < 0.12) continue;
      arr.push({ x, y, z0: r(), ci: i % 6 });
    }
    arr.sort((a, b) => a.z0 - b.z0);
    return arr;
  })();

  // Authentic 16x14 Wingdings 0xFF Windows 3.1/95 Flag bitmap silhouette (wavy 4-pane window + streaming left pixel tail)
  const WIN_FLAG_BITMAP = [
    "..........#####.",
    "......##########",
    "....####.###.###",
    "..#.####.###.###",
    "....####.###.###",
    "..#..###.###.###",
    "#....###########",
    "..#.####.###.###",
    "....####.###.###",
    "#.#.####.###.###",
    "....###..###.###",
    "..#......#######",
    ".........#####..",
    "................"
  ];
  const VGA_15_COLS = [
    "#800000", "#008000", "#808000", "#000080", "#800080", "#008080", "#c0c0c0",
    "#808080", "#ff0000", "#00ff00", "#ffff00", "#0000ff", "#ff00ff", "#00ffff", "#ffffff"
  ];

  // 1. Official Windows 3.1 / 95 Flying Windows (ssflywin.scr)
  function drawFlyingWindows(ctx, w, h, elapsed, isHD, density) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5, cy = h * 0.5, sx = w * 0.52, sy = h * 0.52;
    const prog = (elapsed * 0.42) % 1;
    const count = density === "low" ? 26 : density === "high" ? 56 : 40;

    const drawLogo = (px, py, sz, colorIdx, alpha) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(px, py);
      if (!isHD) {
        // Exact 1992-1995 Wingdings 0xFF bitmap glyph in authentic 15-color VGA EGA palette
        const cell = Math.max(1, sz / 14);
        const ox = -cell * 8, oy = -cell * 7;
        ctx.fillStyle = VGA_15_COLS[colorIdx % VGA_15_COLS.length];
        for (let r = 0; r < 14; r++) {
          const row = WIN_FLAG_BITMAP[r];
          for (let c = 0; c < 16; c++) {
            if (row[c] === "#") {
              ctx.fillRect(Math.round(ox + c * cell), Math.round(oy + r * cell), Math.ceil(cell), Math.ceil(cell));
            }
          }
        }
      } else {
        // Hi-Def curved waving 4-color Windows 95 logo with streaming pixel trail & metallic frame
        const s = sz * 0.46;
        const drawWavyPane = (x0, y0, pw, ph, c0, c1, arch) => {
          const g = ctx.createLinearGradient(x0, y0, x0 + pw, y0 + ph);
          g.addColorStop(0, c0); g.addColorStop(1, c1);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(x0, y0 + arch);
          ctx.quadraticCurveTo(x0 + pw * 0.5, y0 - arch, x0 + pw, y0 + arch * 0.4);
          ctx.lineTo(x0 + pw, y0 + ph + arch * 0.4);
          ctx.quadraticCurveTo(x0 + pw * 0.5, y0 + ph - arch, x0, y0 + ph + arch);
          ctx.closePath();
          ctx.fill();
        };
        // Dark crisp window sash outline
        ctx.fillStyle = "#12151c";
        ctx.fillRect(-s * 0.65, -s * 0.96, s * 1.72, s * 1.88);
        drawWavyPane(-s * 0.56, -s * 0.86, s * 0.74, s * 0.78, "#f54430", "#9e1610", s * 0.08);
        drawWavyPane(s * 0.24, -s * 0.94, s * 0.74, s * 0.78, "#3ad24a", "#166c22", -s * 0.07);
        drawWavyPane(-s * 0.56, s * 0.04, s * 0.74, s * 0.78, "#2884f8", "#0e3e96", s * 0.08);
        drawWavyPane(s * 0.24, -s * 0.04, s * 0.74, s * 0.78, "#ffd028", "#a87008", -s * 0.07);
        // Classic streaming left tail squares
        const trail = [
          [-0.95, -0.62, 0.22, "#f54430"], [-0.95, -0.22, 0.22, "#f54430"],
          [-0.95, 0.18, 0.22, "#2884f8"], [-0.95, 0.56, 0.22, "#2884f8"],
          [-1.26, -0.44, 0.18, "#ff7854"], [-1.26, 0.36, 0.18, "#5aa4ff"],
          [-1.54, -0.04, 0.14, "#d0d8e4"]
        ];
        for (const [tx, ty, ts, tc] of trail) {
          ctx.fillStyle = tc;
          ctx.fillRect(tx * s, ty * s, ts * s, ts * s);
        }
      }
      ctx.restore();
    };

    const items = [];
    for (let i = 0; i < Math.min(count, FLY_WIN_SEED.length); i++) {
      const st = FLY_WIN_SEED[i];
      const z = Math.max(0.05, 1 - ((st.z0 + prog) % 1));
      items.push({ st, z, idx: i });
    }
    items.sort((a, b) => b.z - a.z);
    for (const { st, z, idx } of items) {
      const p = 1 / z;
      const px = cx + st.x * sx * p, py = cy + st.y * sy * p;
      const sz = Math.max(5, (w * 0.025) * p);
      if (px + sz < 0 || px - sz > w || py + sz < 0 || py - sz > h) continue;
      drawLogo(px, py, sz, idx, z > 0.88 ? 0.45 : 1.0);
    }
  }

  // 2. Official Microsoft Plus! 95: Sports
  function drawPlus95Sports(ctx, w, h, elapsed) {
    const t = elapsed * 1.4, u = Math.min(w, h);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#0b1a34"); bg.addColorStop(0.45, "#122a4e"); bg.addColorStop(0.55, "#1f6e2c"); bg.addColorStop(1, "#104218");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Stadium floodlight beams & mowed outfield yard lines
    ctx.save(); ctx.globalCompositeOperation = "screen";
    for (const lx of [w * 0.14, w * 0.86]) {
      const g = ctx.createRadialGradient(lx, h * 0.10, 2, lx, h * 0.30, u * 0.62);
      g.addColorStop(0, "rgba(255,250,218,0.65)"); g.addColorStop(1, "rgba(255,240,180,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,0.28)"; ctx.lineWidth = Math.max(1.5, u * 0.004);
    for (let y = 0; y < 6; y++) {
      const yy = h * (0.56 + y * 0.09);
      ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(w, yy); ctx.stroke();
    }

    // Animated bouncing shaded basketball, baseball & football
    const balls = [
      { x0: 0.22, sp: 0.32, r: 0.075, c0: "#ff8c24", c1: "#963408", kind: 0, ph: 0.1 },
      { x0: 0.56, sp: 0.42, r: 0.056, c0: "#ffffff", c1: "#b8b4a8", kind: 1, ph: 1.7 },
      { x0: 0.78, sp: 0.28, r: 0.068, c0: "#a8521e", c1: "#4a1e08", kind: 2, ph: 3.2 }
    ];
    for (const b of balls) {
      const bx = (0.12 + tri(b.x0 + t * b.sp) * 0.76) * w;
      const bounce = Math.abs(Math.sin(t * 2.6 + b.ph));
      const by = h * (0.86 - bounce * 0.48);
      const rad = u * b.r;
      ctx.fillStyle = "rgba(0,0,0,0.32)";
      ctx.beginPath(); ctx.ellipse(bx, h * 0.90, rad * (0.9 - bounce * 0.35), rad * 0.22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(bx, by); ctx.rotate(t * (b.kind === 1 ? 4.2 : 2.1) + b.ph);
      const g = ctx.createRadialGradient(-rad * 0.3, -rad * 0.3, rad * 0.08, 0, 0, rad);
      g.addColorStop(0, b.c0); g.addColorStop(1, b.c1);
      ctx.fillStyle = g;
      ctx.beginPath();
      if (b.kind === 2) ctx.ellipse(0, 0, rad * 1.25, rad * 0.74, 0, 0, Math.PI * 2);
      else ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = b.kind === 1 ? "#cc2222" : b.kind === 2 ? "#f4f4ec" : "#24140a";
      ctx.lineWidth = Math.max(1.5, rad * 0.08);
      ctx.beginPath();
      if (b.kind === 0) { ctx.moveTo(-rad, 0); ctx.lineTo(rad, 0); ctx.moveTo(0, -rad); ctx.lineTo(0, rad); }
      else if (b.kind === 1) { ctx.arc(-rad * 0.65, 0, rad * 0.6, -0.9, 0.9); ctx.moveTo(rad * 0.65, -rad * 0.45); ctx.arc(rad * 0.65, 0, rad * 0.6, Math.PI - 0.9, Math.PI + 0.9); }
      else { ctx.moveTo(-rad * 0.55, 0); ctx.lineTo(rad * 0.55, 0); for (let l = -2; l <= 2; l++) { ctx.moveTo(l * rad * 0.2, -rad * 0.18); ctx.lineTo(l * rad * 0.2, rad * 0.18); } }
      ctx.stroke();
      ctx.restore();
    }
  }

  // 3. Official Windows 98: Channel Screen Saver
  function drawWin98Channels(ctx, w, h, elapsed) {
    const t = elapsed * 0.9, u = Math.min(w, h);
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#041432"); bg.addColorStop(0.55, "#0b2e66"); bg.addColorStop(1, "#030c22");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    const channels = [
      ["ACTIVE CHANNEL", "#1e66cc"], ["NEWSWIRE 98", "#c83228"], ["SPORTS DESK", "#248c3c"],
      ["FINANCE LIVE", "#b88418"], ["WEATHER MAP", "#188ca4"], ["ENTERTAINMENT", "#8c32a4"]
    ];
    for (let i = 0; i < channels.length; i++) {
      const col = i % 3, row = Math.floor(i / 3);
      const cw = w * 0.26, ch = h * 0.28;
      const cx = w * (0.18 + col * 0.32) + Math.sin(t * 0.8 + i) * w * 0.025;
      const cy = h * (0.30 + row * 0.40) + Math.cos(t * 0.7 + i * 1.4) * h * 0.025;
      const active = Math.floor(t * 0.55) % channels.length === i;
      ctx.fillStyle = "rgba(0,0,0,0.45)";
      ctx.fillRect(cx - cw * 0.5 + 6, cy - ch * 0.5 + 6, cw, ch);
      ctx.fillStyle = channels[i][1];
      ctx.fillRect(cx - cw * 0.5, cy - ch * 0.5, cw, ch);
      ctx.strokeStyle = active ? "#fff278" : "rgba(255,255,255,0.45)";
      ctx.lineWidth = active ? 3 : 1.5;
      ctx.strokeRect(cx - cw * 0.5, cy - ch * 0.5, cw, ch);
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(cx - cw * 0.5, cy - ch * 0.5, cw, ch * 0.32);
      ctx.fillStyle = "#ffffff";
      ctx.font = `bold ${Math.max(10, Math.round(u * 0.030))}px sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(channels[i][0], cx, cy + ch * 0.06);
    }
  }

  // 4. Official Microsoft Plus! 98: Architecture
  function drawPlus98Architecture(ctx, w, h, elapsed) {
    const t = elapsed * 0.75, u = Math.min(w, h);
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#0b2854"); bg.addColorStop(1, "#071b3c");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    const step = Math.max(20, u * 0.055);
    ctx.strokeStyle = "rgba(136, 198, 255, 0.15)"; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    // Classical neoclassical temple pediment & fluted Doric columns drafted in luminous chalk-white & gold!
    const cx = w * 0.5, baseY = h * 0.80, topY = h * 0.34, tw = u * 0.76;
    ctx.strokeStyle = "rgba(232, 246, 255, 0.84)"; ctx.lineWidth = Math.max(1.4, u * 0.003);
    ctx.strokeRect(cx - tw * 0.54, baseY, tw * 1.08, u * 0.045);
    ctx.strokeRect(cx - tw * 0.48, topY - u * 0.05, tw * 0.96, u * 0.05);
    ctx.beginPath(); ctx.moveTo(cx - tw * 0.54, topY - u * 0.05); ctx.lineTo(cx, topY - u * 0.22); ctx.lineTo(cx + tw * 0.54, topY - u * 0.05); ctx.closePath(); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const colX = cx - tw * 0.40 + (i / 5) * tw * 0.80;
      const cw = u * 0.046;
      ctx.strokeRect(colX - cw * 0.5, topY, cw, baseY - topY);
      ctx.beginPath(); ctx.moveTo(colX, topY); ctx.lineTo(colX, baseY); ctx.stroke();
    }
    // Animated golden drafting compass arc & dimension callout sweeping across elevation
    ctx.strokeStyle = "rgba(255, 214, 96, 0.76)"; ctx.lineWidth = Math.max(1.4, u * 0.0028);
    ctx.setLineDash([7, 5]);
    ctx.beginPath(); ctx.arc(cx, baseY, u * 0.46, Math.PI, Math.PI + ((t * 0.45) % 1) * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, topY + (baseY - topY) * 0.5, u * (0.20 + 0.04 * Math.sin(t)), 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }

  // 5. Official Microsoft Plus! 98: Baseball
  function drawPlus98Baseball(ctx, w, h, elapsed) {
    const t = elapsed * 1.25, u = Math.min(w, h);
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.58);
    sky.addColorStop(0, "#122b5e"); sky.addColorStop(1, "#38689e");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h * 0.58);
    // Green Monster vintage ballpark wall + scoreboard
    ctx.fillStyle = "#164d2c"; ctx.fillRect(0, h * 0.42, w, h * 0.22);
    const turf = ctx.createLinearGradient(0, h * 0.62, 0, h);
    turf.addColorStop(0, "#389234"); turf.addColorStop(1, "#1e601e");
    ctx.fillStyle = turf; ctx.fillRect(0, h * 0.62, w, h * 0.38);
    // Infield clay diamond
    ctx.fillStyle = "#b87a44";
    ctx.beginPath(); ctx.moveTo(w * 0.5, h * 0.66); ctx.lineTo(w * 0.74, h * 0.84); ctx.lineTo(w * 0.5, h * 0.98); ctx.lineTo(w * 0.26, h * 0.84); ctx.closePath(); ctx.fill();
    // Scoreboard
    const sw = w * 0.44, sh = h * 0.17, sx = w * 0.28, sy = h * 0.44;
    ctx.fillStyle = "#0e2618"; ctx.fillRect(sx, sy, sw, sh);
    ctx.strokeStyle = "#e8e4c8"; ctx.lineWidth = 2; ctx.strokeRect(sx, sy, sw, sh);
    ctx.fillStyle = "#ffe668"; ctx.font = `bold ${Math.max(10, Math.round(u * 0.036))}px monospace`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("BALLPARK 98   HOME 4  VIS 3", sx + sw * 0.5, sy + sh * 0.5);

    // Soaring pitched baseballs arcing across stadium floodlights
    for (let i = 0; i < 3; i++) {
      const f = (t * 0.36 + i * 0.33) % 1;
      const bx = w * (0.08 + f * 0.84);
      const by = h * (0.76 - Math.sin(f * Math.PI) * 0.54);
      const rad = u * (0.022 + Math.sin(f * Math.PI) * 0.032);
      ctx.save(); ctx.translate(bx, by); ctx.rotate(t * 7.5 + i);
      const g = ctx.createRadialGradient(-rad * 0.3, -rad * 0.3, 1, 0, 0, rad);
      g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#b8b4aa");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#cc2424"; ctx.lineWidth = Math.max(1.2, rad * 0.1);
      ctx.beginPath(); ctx.arc(-rad * 0.62, 0, rad * 0.58, -0.85, 0.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(rad * 0.62, 0, rad * 0.58, Math.PI - 0.85, Math.PI + 0.85); ctx.stroke();
      ctx.restore();
    }
  }

  // 6. Official Microsoft Plus! 98: Cityscape
  function drawPlus98Cityscape(ctx, w, h, elapsed) {
    const t = elapsed * 0.9, u = Math.min(w, h);
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#0b0c28"); sky.addColorStop(0.52, "#2c1e52"); sky.addColorStop(0.84, "#8a3c48"); sky.addColorStop(1, "#120c18");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

    // Sweeping Art Deco rooftop searchlights
    ctx.save(); ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 4; i++) {
      const ox = w * (0.18 + i * 0.22), ang = -Math.PI * 0.5 + Math.sin(t * (0.7 + i * 0.2) + i * 1.4) * 0.45;
      const g = ctx.createLinearGradient(ox, h * 0.8, ox + Math.cos(ang) * h, h * 0.8 + Math.sin(ang) * h);
      g.addColorStop(0, "rgba(255,228,150,0.34)"); g.addColorStop(1, "rgba(255,228,150,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(ox, h * 0.85);
      ctx.lineTo(ox + Math.cos(ang - 0.06) * h * 1.1, h * 0.85 + Math.sin(ang - 0.06) * h * 1.1);
      ctx.lineTo(ox + Math.cos(ang + 0.06) * h * 1.1, h * 0.85 + Math.sin(ang + 0.06) * h * 1.1);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();

    // Stepped Art Deco skyscraper spires with illuminated golden windows
    const r = rng(0x98C17701);
    const bCount = 15, bw = w / bCount;
    for (let i = 0; i < bCount; i++) {
      const bh = h * (0.28 + r() * 0.46), x0 = i * bw, y0 = h - bh;
      ctx.fillStyle = i % 2 ? "#161428" : "#1d1a34";
      ctx.fillRect(x0 + 1, y0, bw - 2, bh);
      // Art Deco setback crown & spire
      ctx.fillRect(x0 + bw * 0.2, y0 - bh * 0.10, bw * 0.6, bh * 0.10);
      ctx.fillRect(x0 + bw * 0.46, y0 - bh * 0.18, bw * 0.08, bh * 0.08);
      for (let wy = y0 + 8; wy < h - 14; wy += 12) {
        for (let wx = x0 + 6; wx < x0 + bw - 8; wx += 9) {
          if (r() > 0.42) {
            ctx.fillStyle = r() > 0.2 ? "rgba(255, 224, 130, 0.78)" : "rgba(128, 222, 255, 0.72)";
            ctx.fillRect(wx, wy, 5, 7);
          }
        }
      }
    }
    // Glowing avenue traffic streaks along bottom
    for (let c = 0; c < 18; c++) {
      const cx = ((t * (0.22 + (c % 4) * 0.08) + c * 0.13) % 1.1 - 0.05) * w;
      ctx.fillStyle = c % 2 ? "rgba(255, 64, 48, 0.85)" : "rgba(255, 240, 178, 0.85)";
      ctx.fillRect(cx, h * (0.93 + (c % 2) * 0.03), u * 0.045, 3);
    }
  }

  // 7. Official Microsoft Plus! 98: Jazz
  function drawPlus98Jazz(ctx, w, h, elapsed) {
    const t = elapsed * 0.95, u = Math.min(w, h);
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.35, u * 0.04, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    bg.addColorStop(0, "#3b1846"); bg.addColorStop(0.55, "#1a0a28"); bg.addColorStop(1, "#080310");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Smoky blue & gold velvet club spotlights
    ctx.save(); ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < 3; i++) {
      const sx = w * (0.24 + i * 0.26) + Math.sin(t * 0.8 + i * 2) * w * 0.08;
      const g = ctx.createRadialGradient(sx, h * 0.52, u * 0.02, sx, h * 0.52, u * 0.42);
      g.addColorStop(0, i === 1 ? "rgba(255, 198, 72, 0.34)" : "rgba(76, 146, 255, 0.28)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();

    // Stylized gleaming golden brass saxophone centerpiece
    ctx.save(); ctx.translate(w * 0.48, h * 0.54); ctx.rotate(Math.sin(t * 1.4) * 0.08);
    const sg = ctx.createLinearGradient(-u * 0.2, -u * 0.3, u * 0.2, u * 0.3);
    sg.addColorStop(0, "#fff2a8"); sg.addColorStop(0.45, "#e8a828"); sg.addColorStop(1, "#7a4408");
    ctx.strokeStyle = sg; ctx.lineWidth = u * 0.042; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-u * 0.14, -u * 0.32); ctx.quadraticCurveTo(-u * 0.04, -u * 0.26, -u * 0.02, -u * 0.12);
    ctx.lineTo(u * 0.06, u * 0.22); ctx.quadraticCurveTo(u * 0.12, u * 0.34, u * 0.22, u * 0.22);
    ctx.lineTo(u * 0.26, u * 0.06); ctx.stroke();
    ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(u * 0.28, u * 0.04, u * 0.085, u * 0.045, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Floating musical eighth & beamed notes drifting upward
    for (let n = 0; n < 16; n++) {
      const life = (t * 0.22 + n * 0.091) % 1;
      const nx = w * (0.12 + ((n * 0.173) % 0.76)) + Math.sin(t * 2.2 + n) * u * 0.03;
      const ny = h * (0.94 - life * 0.88);
      const nr = u * 0.018;
      ctx.save(); ctx.globalAlpha = Math.sin(life * Math.PI) * 0.88;
      ctx.fillStyle = n % 2 ? "#ffd864" : "#82d4ff";
      ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(1.5, nr * 0.22);
      ctx.beginPath(); ctx.ellipse(nx, ny, nr, nr * 0.72, -0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(nx + nr * 0.8, ny); ctx.lineTo(nx + nr * 0.8, ny - nr * 3.0);
      ctx.quadraticCurveTo(nx + nr * 2.2, ny - nr * 2.4, nx + nr * 1.8, ny - nr * 1.4); ctx.stroke();
      ctx.restore();
    }
  }

  // 8. Official Microsoft Plus! 98: Rock 'n' Roll
  function drawPlus98RockNRoll(ctx, w, h, elapsed) {
    const t = elapsed * 1.3, u = Math.min(w, h);
    ctx.fillStyle = "#10061a"; ctx.fillRect(0, 0, w, h);

    // Glowing neon diner checkerboard floor + pulsing audio equalizer wave
    ctx.strokeStyle = "rgba(255, 56, 178, 0.28)"; ctx.lineWidth = 1.5;
    for (let i = 0; i <= 10; i++) {
      const y = h * (0.64 + (i / 10) * 0.36);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // 3 spinning glossy 45rpm vinyl records with iridescent groove sheen & bright labels
    const discs = [[0.24, 0.44, 0.16, "#ff3852"], [0.52, 0.48, 0.22, "#ffbe24"], [0.78, 0.40, 0.15, "#28c8ff"]];
    for (let i = 0; i < discs.length; i++) {
      const [rx, ry, rr, lcol] = discs[i];
      const cx = w * rx, cy = h * ry + Math.sin(t * 1.6 + i) * u * 0.025, rad = u * rr;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * (2.6 - i * 0.4));
      ctx.fillStyle = "#121218"; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 1;
      for (let g = 0.45; g < 0.94; g += 0.10) { ctx.beginPath(); ctx.arc(0, 0, rad * g, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, rad * 0.96, -0.3, 0.22); ctx.closePath(); ctx.fill();
      ctx.fillStyle = lcol; ctx.beginPath(); ctx.arc(0, 0, rad * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#10061a"; ctx.beginPath(); ctx.arc(0, 0, rad * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Electric neon guitar waveform across lower foreground
    ctx.strokeStyle = "#48f4ff"; ctx.lineWidth = Math.max(2, u * 0.006);
    ctx.beginPath();
    for (let x = 0; x <= 64; x++) {
      const f = x / 64;
      const py = h * 0.84 + Math.sin(f * 20 - t * 8.0) * Math.sin(f * Math.PI) * u * 0.07;
      if (x === 0) ctx.moveTo(f * w, py); else ctx.lineTo(f * w, py);
    }
    ctx.stroke();
  }

  // 9. Official Microsoft Plus! 98: World Traveler
  function drawPlus98WorldTraveler(ctx, w, h, elapsed) {
    const t = elapsed * 0.75, u = Math.min(w, h);
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, u * 0.1, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    bg.addColorStop(0, "#e6d2a4"); bg.addColorStop(0.7, "#c6a870"); bg.addColorStop(1, "#826438");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Vintage cartographic latitude/longitude graticule lines
    ctx.strokeStyle = "rgba(92, 62, 28, 0.24)"; ctx.lineWidth = 1;
    for (let i = 1; i < 12; i++) { ctx.beginPath(); ctx.moveTo((i / 12) * w, 0); ctx.lineTo((i / 12) * w, h); ctx.stroke(); }
    for (let j = 1; j < 8; j++) { ctx.beginPath(); ctx.moveTo(0, (j / 8) * h); ctx.lineTo(w, (j / 8) * h); ctx.stroke(); }

    // Ornate spinning brass compass rose centerpiece
    const cx = w * 0.5, cy = h * 0.5, cr = u * 0.28;
    ctx.save(); ctx.translate(cx, cy);
    ctx.strokeStyle = "#4c3214"; ctx.lineWidth = Math.max(2, u * 0.005);
    ctx.beginPath(); ctx.arc(0, 0, cr, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, cr * 0.86, 0, Math.PI * 2); ctx.stroke();
    ctx.rotate(Math.sin(t * 0.8) * 0.35);
    for (let p = 0; p < 8; p++) {
      ctx.save(); ctx.rotate((p / 8) * Math.PI * 2);
      const len = p % 2 === 0 ? cr * 0.94 : cr * 0.62;
      ctx.fillStyle = p === 0 ? "#b8281c" : "#3c2410";
      ctx.beginPath(); ctx.moveTo(0, -len); ctx.lineTo(cr * 0.12, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#e6c478";
      ctx.beginPath(); ctx.moveTo(0, -len); ctx.lineTo(-cr * 0.12, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Animated red dashed airliner route & passport stamps
    ctx.strokeStyle = "#b8261c"; ctx.lineWidth = Math.max(2, u * 0.005); ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(w * 0.12, h * 0.72); ctx.quadraticCurveTo(w * 0.48, h * 0.16, w * 0.88, h * 0.66); ctx.stroke();
    ctx.setLineDash([]);
    const pf = (t * 0.25) % 1;
    const inv = 1 - pf;
    const px = inv * inv * w * 0.12 + 2 * inv * pf * w * 0.48 + pf * pf * w * 0.88;
    const py = inv * inv * h * 0.72 + 2 * inv * pf * h * 0.16 + pf * pf * h * 0.66;
    ctx.fillStyle = "#8a1812"; ctx.beginPath(); ctx.arc(px, py, u * 0.016, 0, Math.PI * 2); ctx.fill();
  }

  // 10. Official Mac OS X 10.4 Tiger / 10.5 Leopard: Mosaic
  function drawOsxMosaic(ctx, w, h, elapsed) {
    const t = elapsed * 0.55;
    const cols = 14, rows = 8;
    const zoom = 1.0 + 0.55 * (0.5 - 0.5 * Math.cos(t * 0.9));
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5); ctx.scale(zoom, zoom); ctx.translate(-w * 0.5, -h * 0.5);
    const tw = w / cols, th = h / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wave = Math.sin(c * 0.45 + t) * Math.cos(r * 0.55 - t * 0.7);
        const hue = (198 + wave * 68 + (c + r) * 8 + t * 18) % 360;
        const lit = 32 + (0.5 + 0.5 * Math.sin(c * 0.8 - r * 0.6 + t * 1.4)) * 34;
        ctx.fillStyle = `hsl(${hue}, 68%, ${lit}%)`;
        ctx.fillRect(c * tw + 1, r * th + 1, tw - 2, th - 2);
        // Subtle glossy Aqua top tile highlight
        ctx.fillStyle = "rgba(255,255,255,0.14)";
        ctx.fillRect(c * tw + 1, r * th + 1, tw - 2, (th - 2) * 0.36);
      }
    }
    ctx.restore();
  }

  // 11. Official Mac OS X 10.5 Leopard: Shifting Tiles
  function drawOsxShiftingTiles(ctx, w, h, elapsed) {
    const t = elapsed * 0.65;
    ctx.fillStyle = "#08090c"; ctx.fillRect(0, 0, w, h);
    const cols = 6, rows = 4, cw = w / cols, ch = h / rows;
    const phase = Math.floor(t * 0.6), frac = (t * 0.6) % 1;
    const ease = frac * frac * (3 - 2 * frac);
    const shiftRow = phase % rows, shiftCol = (phase + 2) % cols;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let ox = 0, oy = 0;
        if (r === shiftRow) ox = ease * cw * (phase % 2 ? 1 : -1);
        else if (c === shiftCol) oy = ease * ch * (phase % 2 ? -1 : 1);
        const x = ((c * cw + ox + w) % w), y = ((r * ch + oy + h) % h);
        const hue = (r * 52 + c * 34 + 190) % 360;
        const g = ctx.createLinearGradient(x, y, x + cw, y + ch);
        g.addColorStop(0, `hsl(${hue}, 62%, 52%)`); g.addColorStop(1, `hsl(${(hue + 28) % 360}, 66%, 26%)`);
        ctx.fillStyle = g;
        ctx.fillRect(x + 3, y + 3, cw - 6, ch - 6);
        ctx.strokeStyle = "rgba(255,255,255,0.22)"; ctx.lineWidth = 1;
        ctx.strokeRect(x + 3, y + 3, cw - 6, ch - 6);
      }
    }
  }

  // 12. Official Mac OS X 10.5 Leopard: Floating Message
  function drawOsxMessage(ctx, w, h, elapsed, customText) {
    const t = elapsed * 0.7, u = Math.min(w, h);
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    bg.addColorStop(0, "#18202c"); bg.addColorStop(1, "#040608");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    const mx = w * (0.24 + tri(t * 0.14) * 0.52);
    const my = h * (0.26 + tri(t * 0.11 + 0.35) * 0.48);
    const msg = (customText && customText.trim()) || "Mac OS X Leopard";

    ctx.save(); ctx.translate(mx, my);
    // Subtle silver Apple-style metallic badge & crisp Helvetica Neue typography
    const tg = ctx.createLinearGradient(0, -u * 0.06, 0, u * 0.06);
    tg.addColorStop(0, "#ffffff"); tg.addColorStop(0.5, "#cfd8e4"); tg.addColorStop(1, "#7c8b9e");
    ctx.fillStyle = tg;
    ctx.font = `600 ${Math.max(14, Math.round(u * 0.072))}px -apple-system, 'Helvetica Neue', sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(120, 190, 255, 0.35)"; ctx.shadowBlur = 18;
    ctx.fillText(msg, 0, 0);
    ctx.restore();
  }

  // 13. Official Mac OS X 10.5 Leopard: Reflections (glossy mirrored panels over dark glass floor)
  function drawOsxReflections(ctx, w, h, elapsed) {
    const t = elapsed * 0.65, u = Math.min(w, h);
    const floorY = h * 0.68;
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#05070c"); bg.addColorStop(0.68, "#101622"); bg.addColorStop(1, "#020306");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    const tiles = [
      { hue: 204, x0: 0.18, w: 0.24, h: 0.32 },
      { hue: 28,  x0: 0.50, w: 0.28, h: 0.38 },
      { hue: 152, x0: 0.82, w: 0.24, h: 0.32 }
    ];
    for (let i = 0; i < tiles.length; i++) {
      const tl = tiles[i];
      const cx = (((tl.x0 + t * 0.08) % 1.32) - 0.16) * w;
      const pw = w * tl.w, ph = h * tl.h;
      const yTop = floorY - ph - u * 0.02;

      const drawCard = (yy, flip, alpha) => {
        ctx.save(); ctx.globalAlpha = alpha;
        const g = ctx.createLinearGradient(cx - pw * 0.5, yy, cx + pw * 0.5, yy + ph);
        g.addColorStop(0, `hsl(${(tl.hue + t * 14) % 360}, 74%, 58%)`);
        g.addColorStop(1, `hsl(${(tl.hue + 48 + t * 14) % 360}, 72%, 28%)`);
        ctx.fillStyle = g;
        ctx.fillRect(cx - pw * 0.5, yy, pw, ph);
        ctx.strokeStyle = "rgba(255,255,255,0.42)"; ctx.lineWidth = 1.5;
        ctx.strokeRect(cx - pw * 0.5, yy, pw, ph);
        ctx.restore();
      };
      drawCard(yTop, false, 0.96);
      // Mirror reflection below glossy floor line fading out smoothly
      ctx.save();
      ctx.beginPath(); ctx.rect(0, floorY, w, h - floorY); ctx.clip();
      drawCard(floorY + u * 0.015, true, 0.32);
      const fade = ctx.createLinearGradient(0, floorY, 0, h);
      fade.addColorStop(0, "rgba(6,8,14,0.18)"); fade.addColorStop(0.7, "rgba(2,3,6,0.92)"); fade.addColorStop(1, "rgba(2,3,6,1)");
      ctx.fillStyle = fade; ctx.fillRect(0, floorY, w, h - floorY);
      ctx.restore();
    }
  }

  // 14. Official After Dark 2.0: Globe
  function drawAdGlobe(ctx, w, h, elapsed) {
    const t = elapsed * 0.9, u = Math.min(w, h);
    ctx.fillStyle = "#02040a"; ctx.fillRect(0, 0, w, h);
    const rad = u * 0.24;
    const gx = rad + tri(t * 0.22) * Math.max(1, w - rad * 2);
    const gy = rad + tri(t * 0.17 + 0.31) * Math.max(1, h - rad * 2);

    ctx.save(); ctx.translate(gx, gy);
    ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.clip();
    const og = ctx.createRadialGradient(-rad * 0.32, -rad * 0.32, rad * 0.08, 0, 0, rad);
    og.addColorStop(0, "#38a6ff"); og.addColorStop(0.55, "#1252b8"); og.addColorStop(1, "#061942");
    ctx.fillStyle = og; ctx.fillRect(-rad, -rad, rad * 2, rad * 2);

    // Spinning emerald-and-ochre continents + graticule meridians
    const spin = t * 1.1;
    ctx.fillStyle = "#3ca84c";
    for (let c = 0; c < 6; c++) {
      const lon = ((c * 1.05 + spin) % (Math.PI * 2)) - Math.PI;
      if (Math.abs(lon) > Math.PI * 0.58) continue;
      const sx = Math.sin(lon) * rad * 0.85;
      const sy = Math.sin(c * 2.1) * rad * 0.48;
      const sw = Math.cos(lon) * rad * (0.28 + (c % 3) * 0.11);
      ctx.beginPath(); ctx.ellipse(sx, sy, Math.max(2, sw), rad * 0.24, c * 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = "rgba(180, 232, 255, 0.26)"; ctx.lineWidth = 1;
    for (let l = -2; l <= 2; l++) {
      ctx.beginPath(); ctx.moveTo(-rad, l * rad * 0.36); ctx.lineTo(rad, l * rad * 0.36); ctx.stroke();
    }
    // Crisp shadow limb
    const sh = ctx.createRadialGradient(-rad * 0.35, -rad * 0.35, rad * 0.4, 0, 0, rad * 1.1);
    sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,4,16,0.68)");
    ctx.fillStyle = sh; ctx.fillRect(-rad, -rad, rad * 2, rad * 2);
    ctx.restore();
  }

  // 15. Official After Dark 2.0: Can of Worms
  function drawAdWorms(ctx, w, h, elapsed, density) {
    const t = elapsed * 1.35, u = Math.min(w, h);
    ctx.fillStyle = "#000000"; ctx.fillRect(0, 0, w, h);
    const count = density === "low" ? 6 : density === "high" ? 14 : 10;
    const segs = 22;
    for (let i = 0; i < count; i++) {
      const hue = (i * 38 + 12) % 360;
      const rad = u * (0.016 + (i % 3) * 0.005);
      for (let s = segs - 1; s >= 0; s--) {
        const ts = t - s * 0.065;
        const wx = w * (0.5 + 0.42 * Math.sin(ts * (0.72 + (i % 4) * 0.14) + i * 1.7) * Math.cos(ts * 0.33 + i));
        const wy = h * (0.5 + 0.42 * Math.cos(ts * (0.64 + (i % 3) * 0.18) + i * 2.3));
        const r = rad * (1 - (s / segs) * 0.42);
        const g = ctx.createRadialGradient(wx - r * 0.3, wy - r * 0.3, 1, wx, wy, r);
        g.addColorStop(0, `hsl(${hue}, 96%, 72%)`); g.addColorStop(1, `hsl(${hue}, 82%, 30%)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(wx, wy, r, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  // 16. Official After Dark 2.0: Satori
  function drawAdSatori(ctx, w, h, elapsed) {
    const t = elapsed * 1.15, u = Math.min(w, h), cx = w * 0.5, cy = h * 0.5;
    ctx.fillStyle = "#04020a"; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    const petals = 12;
    for (let ring = 0; ring < 6; ring++) {
      const rad = u * (0.09 + ring * 0.072);
      const hue = (t * 45 + ring * 52) % 360;
      ctx.strokeStyle = `hsla(${hue}, 95%, 62%, 0.72)`;
      ctx.lineWidth = Math.max(1.5, u * 0.004);
      ctx.beginPath();
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * Math.PI * 2;
        const r = rad * (1.0 + 0.28 * Math.sin(a * petals + t * (ring % 2 ? 2.4 : -2.0) + ring));
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
  }

  // 17. Official After Dark 2.0: Nocturnes
  function drawAdNocturnes(ctx, w, h, elapsed) {
    const t = elapsed * 0.9, u = Math.min(w, h);
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#040818"); sky.addColorStop(0.6, "#0d1b38"); sky.addColorStop(1, "#040910");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    // Silver crescent moon
    const mx = w * 0.78, my = h * 0.20, mr = u * 0.075;
    ctx.fillStyle = "#f4f6dc"; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#071024"; ctx.beginPath(); ctx.arc(mx + mr * 0.36, my - mr * 0.14, mr * 0.88, 0, Math.PI * 2); ctx.fill();
    // Silhouetted pine forest skyline
    ctx.fillStyle = "#040a0e";
    for (let i = 0; i < 12; i++) {
      const tx = (i / 11) * w, th = h * (0.34 + ((i * 29) % 24) * 0.01);
      ctx.beginPath(); ctx.moveTo(tx, h - th); ctx.lineTo(tx - w * 0.07, h); ctx.lineTo(tx + w * 0.07, h); ctx.closePath(); ctx.fill();
    }
    // Blinking golden owl eyes in the pine shadows + fireflies
    const owls = [[0.22, 0.68, 0.2], [0.54, 0.74, 1.9], [0.80, 0.64, 3.6]];
    for (const [ox, oy, ph] of owls) {
      const bw = (t * 0.55 + ph) % 4.0;
      const open = bw < 0.2 ? Math.abs(bw - 0.1) / 0.1 : 1.0;
      const er = u * 0.013;
      for (const s of [-1, 1]) {
        ctx.fillStyle = "#ffe042";
        ctx.beginPath(); ctx.ellipse(w * ox + s * er * 1.4, h * oy, er, Math.max(0.5, er * open), 0, 0, Math.PI * 2); ctx.fill();
        if (open > 0.3) {
          ctx.fillStyle = "#060606";
          ctx.beginPath(); ctx.arc(w * ox + s * er * 1.4, h * oy, er * 0.45, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }

  // 18. Official After Dark 3.0: Hall of Mirrors
  function drawAdHallOfMirrors(ctx, w, h, elapsed) {
    const t = elapsed * 1.15;
    ctx.fillStyle = "#05070e"; ctx.fillRect(0, 0, w, h);
    const frames = 22;
    for (let i = 0; i < frames; i++) {
      const f = ((i + (t * 2.2) % 1) / frames);
      const scale = Math.pow(f, 1.65);
      const fw = w * scale, fh = h * scale;
      const cx = w * 0.5 + Math.sin(t * 0.9 + f * 3.8) * w * 0.12 * (1 - scale);
      const cy = h * 0.5 + Math.cos(t * 0.7 + f * 3.2) * h * 0.10 * (1 - scale);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(t * 0.65) * 0.24 * (1 - scale));
      const hue = (i * 18 + t * 55) % 360;
      ctx.strokeStyle = `hsla(${hue}, 82%, ${40 + scale * 32}%, ${Math.min(1, f * 1.5)})`;
      ctx.lineWidth = Math.max(1.2, scale * 6.5);
      ctx.strokeRect(-fw * 0.5, -fh * 0.5, fw, fh);
      ctx.restore();
    }
  }

  // 19. Official After Dark 3.0: Ray (Raytraced Chrome Spheres Over Checkerboard)
  function drawAdRay(ctx, w, h, elapsed) {
    const t = elapsed * 1.05, u = Math.min(w, h), horizon = h * 0.44;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#10285e"); sky.addColorStop(1, "#7cc4f8");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, horizon);

    // Perspective receding checkerboard floor
    const rows = 24;
    for (let r = 0; r < rows; r++) {
      const y0 = horizon + Math.pow(r / rows, 1.8) * (h - horizon);
      const y1 = horizon + Math.pow((r + 1) / rows, 1.8) * (h - horizon);
      const z = 1.0 / Math.max(0.05, (r + 0.5) / rows);
      const tileW = w * 0.16 / (z * 0.24);
      const zShift = Math.floor(z * 0.6 + t * 1.8);
      for (let c = -12; c <= 12; c++) {
        const x0 = w * 0.5 + c * tileW;
        ctx.fillStyle = ((c + zShift + 40) & 1) ? "#d82624" : "#f4f0dc";
        ctx.fillRect(x0, y0, tileW + 1, y1 - y0 + 1);
      }
    }

    // 3 bouncing mirror-chrome spheres reflecting horizon sky + red/ivory checks
    const spheres = [[0.28, 0.13, 0.2], [0.54, 0.16, 1.8], [0.76, 0.11, 3.4]];
    for (const [sx, sr, ph] of spheres) {
      const cx = w * sx + Math.sin(t * 0.9 + ph) * w * 0.05;
      const bounce = Math.abs(Math.sin(t * 2.2 + ph));
      const rad = u * sr;
      const cy = h * (0.76 - bounce * 0.34);
      ctx.fillStyle = "rgba(0,0,0,0.34)";
      ctx.beginPath(); ctx.ellipse(cx, h * 0.88, rad * (0.95 - bounce * 0.32), rad * 0.22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.clip();
      const cg = ctx.createLinearGradient(cx, cy - rad, cx, cy + rad);
      cg.addColorStop(0, "#5098f0"); cg.addColorStop(0.46, "#eef8ff"); cg.addColorStop(0.50, "#c82620"); cg.addColorStop(0.76, "#f2eed8"); cg.addColorStop(1, "#381214");
      ctx.fillStyle = cg; ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      const sp = ctx.createRadialGradient(cx - rad * 0.34, cy - rad * 0.34, 1, cx - rad * 0.34, cy - rad * 0.34, rad * 0.55);
      sp.addColorStop(0, "rgba(255,255,255,0.96)"); sp.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sp; ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
      ctx.restore();
    }
  }

  function draw(mode, ctx, w, h, elapsed, palKey, customText, isHD, density) {
    if (mode === "win95_flyingwindows") { drawFlyingWindows(ctx, w, h, elapsed, isHD, density); return true; }
    if (mode === "plus95_sports") { drawPlus95Sports(ctx, w, h, elapsed); return true; }
    if (mode === "win98_channels") { drawWin98Channels(ctx, w, h, elapsed); return true; }
    if (mode === "plus98_architecture") { drawPlus98Architecture(ctx, w, h, elapsed); return true; }
    if (mode === "plus98_baseball") { drawPlus98Baseball(ctx, w, h, elapsed); return true; }
    if (mode === "plus98_cityscape") { drawPlus98Cityscape(ctx, w, h, elapsed); return true; }
    if (mode === "plus98_jazz") { drawPlus98Jazz(ctx, w, h, elapsed); return true; }
    if (mode === "plus98_rocknroll") { drawPlus98RockNRoll(ctx, w, h, elapsed); return true; }
    if (mode === "plus98_worldtraveler") { drawPlus98WorldTraveler(ctx, w, h, elapsed); return true; }
    if (mode === "osx_mosaic") { drawOsxMosaic(ctx, w, h, elapsed); return true; }
    if (mode === "osx_shiftingtiles") { drawOsxShiftingTiles(ctx, w, h, elapsed); return true; }
    if (mode === "osx_message") { drawOsxMessage(ctx, w, h, elapsed, customText); return true; }
    if (mode === "osx_reflections") { drawOsxReflections(ctx, w, h, elapsed); return true; }
    if (mode === "ad_globe") { drawAdGlobe(ctx, w, h, elapsed); return true; }
    if (mode === "ad_worms") { drawAdWorms(ctx, w, h, elapsed, density); return true; }
    if (mode === "ad_satori") { drawAdSatori(ctx, w, h, elapsed); return true; }
    if (mode === "ad_nocturnes") { drawAdNocturnes(ctx, w, h, elapsed); return true; }
    if (mode === "ad_hallofmirrors") { drawAdHallOfMirrors(ctx, w, h, elapsed); return true; }
    if (mode === "ad_ray") { drawAdRay(ctx, w, h, elapsed); return true; }
    return false;
  }

  window.StarfieldPlatformComplete = { LIST, draw };
})();

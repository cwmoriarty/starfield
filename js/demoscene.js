/* Starfield — 6 Choreographed Open-Source / Classic Demoscene Productions
 * Multi-scene looping real-time tributes (zero external video files, full 60–120 FPS):
 *   demo_secondreality  — Future Crew "Second Reality" (1993, MIT open-source)
 *   demo_stateoftheart  — Spaceballs "State of the Art" (1992, Amiga classic)
 *   demo_elevated       — Rgba & TBC "Elevated" (2009, 4K procedural landscape)
 *   demo_fr08           — Farbrausch "fr-08: .the .product" (2000, 64K cathedral)
 *   demo_coppermaster   — Classic Amiga Copper / Twister / Shadebob demo
 *   demo_rotozoom       — PC/Amiga Rotozoomer + XOR + Shadebobs + Sine Scroller
 */
(function () {
  "use strict";

  const LIST = [
    { id: "demo_secondreality", label: "Second Reality (1993)" },
    { id: "demo_stateoftheart", label: "State of the Art (1992)" },
    { id: "demo_elevated", label: "Elevated 4K (2009)" },
    { id: "demo_fr08", label: ".the .product (2000)" },
    { id: "demo_coppermaster", label: "Copper Master (Amiga)" },
    { id: "demo_rotozoom", label: "Rotozoom & Scroller" },
  ];

  let offC = null, offCtx = null, offImg = null, offW = 0, offH = 0;
  function getOff(w, h) {
    if (!offC) {
      offC = document.createElement("canvas");
      offCtx = offC.getContext("2d");
    }
    if (offW !== w || offH !== h) {
      offC.width = offW = w;
      offC.height = offH = h;
      offImg = offCtx.createImageData(w, h);
    }
    return { c: offC, ctx: offCtx, img: offImg };
  }

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function drawSceneFade(ctx, w, h, sceneT, sceneLen) {
    if (sceneT < 0.65) {
      ctx.fillStyle = `rgba(0,0,0,${1 - sceneT / 0.65})`;
      ctx.fillRect(0, 0, w, h);
    } else if (sceneT > sceneLen - 0.65) {
      ctx.fillStyle = `rgba(0,0,0,${(sceneT - (sceneLen - 0.65)) / 0.65})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  function drawCaption(ctx, w, h, text, sub) {
    const fs = Math.max(9, Math.round(Math.min(w, h) * 0.048));
    ctx.save();
    ctx.font = `bold ${fs}px monospace`;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillText(text, w * 0.5 + 1, h * 0.91 + 1);
    ctx.fillStyle = "#e8f0ff";
    ctx.fillText(text, w * 0.5, h * 0.91);
    if (sub) {
      ctx.font = `${Math.max(8, Math.round(fs * 0.68))}px monospace`;
      ctx.fillStyle = "#99bbff";
      ctx.fillText(sub, w * 0.5, h * 0.96);
    }
    ctx.restore();
  }

  // ---- 1. Second Reality (1993, Future Crew — MIT open-source) ----
  function drawSecondReality(ctx, w, h, t) {
    const sceneLen = 7.5;
    const total = sceneLen * 4;
    const lt = t % total;
    const act = Math.floor(lt / sceneLen);
    const st = lt - act * sceneLen;
    const u = Math.min(w, h);

    if (act === 0) {
      // Opening Title Fly-In over receding purple stars
      ctx.fillStyle = "#04010d";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) {
        const z = 1 - ((st * 0.45 + hash(i * 3.1)) % 1);
        const sx = w * 0.5 + (hash(i * 7.7) - 0.5) * w * 1.4 / Math.max(0.08, z);
        const sy = h * 0.5 + (hash(i * 11.3) - 0.5) * h * 1.4 / Math.max(0.08, z);
        const b = Math.min(255, Math.floor((1 - z) * 280));
        ctx.fillStyle = `rgb(${b},${Math.floor(b * 0.72)},255)`;
        ctx.fillRect(sx, sy, Math.max(1.5, (1 - z) * 3.2), Math.max(1.5, (1 - z) * 3.2));
      }
      const zoom = Math.min(1, st / 2.2);
      const fs = Math.max(12, Math.round(u * 0.14 * (0.4 + zoom * 0.6)));
      ctx.save();
      ctx.translate(w * 0.5, h * 0.46);
      ctx.font = `900 ${fs}px sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const g = ctx.createLinearGradient(0, -fs * 0.6, 0, fs * 0.6);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.5, "#66aaff"); g.addColorStop(1, "#aa33ff");
      ctx.fillStyle = g;
      ctx.fillText("SECOND REALITY", 0, 0);
      ctx.font = `bold ${Math.max(8, Math.round(fs * 0.36))}px monospace`;
      ctx.fillStyle = "#ffdd88";
      ctx.fillText("FUTURE CREW · 1993", 0, fs * 0.9);
      ctx.restore();
    } else if (act === 1) {
      // Iconic Purple 3D Star/Vector Lattice Tunnel (FC "PAM"/Tunnel part)
      ctx.fillStyle = "#080018";
      ctx.fillRect(0, 0, w, h);
      const cx = w * 0.5 + Math.sin(st * 1.1) * w * 0.12;
      const cy = h * 0.5 + Math.cos(st * 0.8) * h * 0.1;
      for (let ring = 0; ring < 18; ring++) {
        const p = ((ring / 18) + st * 0.55) % 1;
        const r = p * p * u * 0.92;
        const rot = st * 0.4 + p * 2.2;
        ctx.strokeStyle = `hsl(${265 + p * 65},95%,${28 + p * 52}%)`;
        ctx.lineWidth = Math.max(1, p * u * 0.012);
        ctx.beginPath();
        for (let k = 0; k < 12; k++) {
          const a = rot + (k / 12) * Math.PI * 2;
          const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath(); ctx.stroke();
      }
      drawCaption(ctx, w, h, "PART II · VECTOR TUNNEL", "ASSEMBLY '93 · 1ST PLACE");
    } else if (act === 2) {
      // Iconic Bouncing Plasma Lens / Water Ripples
      const ow = 120, oh = 75;
      const { c, ctx: oc, img } = getOff(ow, oh);
      const d = img.data;
      const lx = ow * (0.5 + 0.3 * Math.sin(st * 1.2));
      const ly = oh * (0.5 + 0.25 * Math.cos(st * 1.5));
      for (let y = 0; y < oh; y++) {
        for (let x = 0; x < ow; x++) {
          const dx = x - lx, dy = y - ly;
          const dist = Math.hypot(dx, dy);
          let u2 = x, v2 = y;
          if (dist < 22) {
            const f = Math.sin((dist / 22) * Math.PI * 0.5) * 0.65;
            u2 = lx + dx * f; v2 = ly + dy * f;
          }
          const v = Math.sin(u2 * 0.12 + st * 2.2) + Math.sin(v2 * 0.14 - st * 1.8) + Math.sin((u2 + v2) * 0.09 + st * 1.3);
          const p = (y * ow + x) * 4;
          d[p] = Math.floor(128 + 127 * Math.sin(v + 0.4));
          d[p+1] = Math.floor(80 + 100 * Math.sin(v + 2.1));
          d[p+2] = Math.floor(148 + 107 * Math.sin(v + 4.1));
          d[p+3] = 255;
        }
      }
      oc.putImageData(img, 0, 0);
      ctx.drawImage(c, 0, 0, w, h);
      drawCaption(ctx, w, h, "PART III · LENS & PLASMA", "MIT OPEN-SOURCE ARCHIVE");
    } else {
      // Finale: Spinning 3D Ship Grid + Glowing Horizon Sun
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#0b0220"); g.addColorStop(0.55, "#420b4c"); g.addColorStop(1, "#000010");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#dd55ff"; ctx.lineWidth = Math.max(1, u / 260);
      const hz = h * 0.54;
      for (let i = -9; i <= 9; i++) {
        ctx.beginPath(); ctx.moveTo(w * 0.5 + i * w * 0.04, hz); ctx.lineTo(w * 0.5 + i * w * 0.24, h); ctx.stroke();
      }
      for (let r = 0; r < 10; r++) {
        const p = ((r / 10) + st * 0.8) % 1;
        const y = hz + p * p * (h - hz);
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }
      drawCaption(ctx, w, h, "FINALE · SECOND REALITY", "GREETINGS TO ALL SCENERS");
    }
    drawSceneFade(ctx, w, h, st, sceneLen);
  }

  // ---- 2. State of the Art (1992, Spaceballs Amiga style silhouette dancers) ----
  function drawDancer(ctx, cx, cy, sc, phase, col) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sc, sc);
    ctx.fillStyle = col;
    ctx.strokeStyle = col;
    ctx.lineCap = "round";
    const bob = Math.abs(Math.sin(phase * 2)) * 8;
    const armL = Math.sin(phase) * 0.9 - 0.6;
    const armR = Math.cos(phase * 1.1) * 0.9 + 0.6;
    const hip = Math.sin(phase) * 6;
    // Head
    ctx.beginPath(); ctx.arc(hip * 0.3, -52 - bob, 11, 0, Math.PI * 2); ctx.fill();
    // Torso
    ctx.beginPath();
    ctx.moveTo(-12 + hip * 0.3, -38 - bob);
    ctx.lineTo(12 + hip * 0.3, -38 - bob);
    ctx.lineTo(10 - hip * 0.2, -4 - bob);
    ctx.lineTo(-10 - hip * 0.2, -4 - bob);
    ctx.closePath(); ctx.fill();
    // Arms
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-11 + hip * 0.3, -34 - bob);
    ctx.lineTo(-11 - Math.cos(armL) * 28, -34 - bob + Math.sin(armL) * 28);
    ctx.moveTo(11 + hip * 0.3, -34 - bob);
    ctx.lineTo(11 + Math.cos(armR) * 28, -34 - bob + Math.sin(armR) * 28);
    ctx.stroke();
    // Legs
    const kick = Math.sin(phase) * 18;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-6 - hip * 0.2, -4 - bob); ctx.lineTo(-14 - kick, 34);
    ctx.moveTo(6 - hip * 0.2, -4 - bob); ctx.lineTo(14 + kick, 34);
    ctx.stroke();
    ctx.restore();
  }

  function drawStateOfTheArt(ctx, w, h, t) {
    const beat = Math.pow(Math.max(0, Math.sin(t * 5.2)), 4);
    // Pulsing geometric background
    const bgHue = (Math.floor(t / 4) * 55 + 290) % 360;
    ctx.fillStyle = `hsl(${bgHue},78%,${16 + beat * 24}%)`;
    ctx.fillRect(0, 0, w, h);
    // Diagonal strobe wipes
    ctx.fillStyle = `hsla(${(bgHue + 160) % 360},90%,60%,${0.28 + beat * 0.2})`;
    for (let i = 0; i < 6; i++) {
      const x = ((i * w * 0.24 + t * 140) % (w * 1.4)) - w * 0.2;
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w * 0.1, 0); ctx.lineTo(x - w * 0.08, h); ctx.lineTo(x - w * 0.18, h); ctx.closePath(); ctx.fill();
    }
    // Checkered dance floor
    const hz = h * 0.66;
    ctx.fillStyle = "#11041a"; ctx.fillRect(0, hz, w, h - hz);
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const p0 = r / rows, p1 = (r + 1) / rows;
      const y0 = hz + p0 * p0 * (h - hz), y1 = hz + p1 * p1 * (h - hz);
      for (let c = -6; c < 6; c++) {
        if ((r + c + Math.floor(t * 3)) & 1) continue;
        const x0l = w * 0.5 + (c * w * 0.09) * (1 + p0 * 1.6);
        const x0r = w * 0.5 + ((c + 1) * w * 0.09) * (1 + p0 * 1.6);
        const x1r = w * 0.5 + ((c + 1) * w * 0.09) * (1 + p1 * 1.6);
        const x1l = w * 0.5 + (c * w * 0.09) * (1 + p1 * 1.6);
        ctx.fillStyle = `rgba(255,255,255,${0.25 + beat * 0.25})`;
        ctx.beginPath(); ctx.moveTo(x0l, y0); ctx.lineTo(x0r, y0); ctx.lineTo(x1r, y1); ctx.lineTo(x1l, y1); ctx.closePath(); ctx.fill();
      }
    }
    // 3 Vector Silhouette Dancers
    const sc = Math.min(w, h) / 215;
    drawDancer(ctx, w * 0.26, hz + sc * 6, sc * 0.85, t * 5.2 + 0.6, "#080010");
    drawDancer(ctx, w * 0.74, hz + sc * 6, sc * 0.85, t * 5.2 + 1.8, "#080010");
    drawDancer(ctx, w * 0.5, hz + sc * 12, sc * 1.15, t * 5.2, "#000000");
    drawCaption(ctx, w, h, "STATE OF THE ART", "AMIGA VECTOR DEMO · 1992");
  }

  // ---- 3. Elevated 4K (2009, procedural alpine valley flyover) ----
  function drawElevated(ctx, w, h, t) {
    // Crisp golden-hour alpine sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, "#1d3557");
    sky.addColorStop(0.45, "#5c7ca3");
    sky.addColorStop(0.82, "#e0a97c");
    sky.addColorStop(1, "#ffebd0");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sun glow
    const sunX = w * 0.52, sunY = h * 0.34, sr = Math.min(w, h) * 0.36;
    const sg = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, sr);
    sg.addColorStop(0, "rgba(255,252,235,0.95)");
    sg.addColorStop(0.25, "rgba(255,220,160,0.45)");
    sg.addColorStop(1, "rgba(255,200,140,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(sunX - sr, sunY - sr, sr * 2, sr * 2);

    // Layered procedural snow-capped mountain ridges moving toward camera
    const layers = 9;
    for (let l = 0; l < layers; l++) {
      const depth = l / (layers - 1);
      const baseH = h * (0.38 + depth * 0.48);
      const amp = h * (0.14 + depth * 0.08);
      const zOff = t * (0.4 + depth * 1.4) + l * 4.7;
      const xDrift = Math.sin(t * 0.25) * 40 * depth;
      ctx.beginPath();
      ctx.moveTo(0, h);
      const steps = 42;
      for (let i = 0; i <= steps; i++) {
        const fx = i / steps;
        const n =
          Math.sin(fx * 5.2 + zOff * 0.35 + xDrift * 0.02) * 0.5 +
          Math.sin(fx * 11.7 - zOff * 0.22 + l) * 0.28 +
          Math.cos(fx * 23.3 + l * 2.1) * 0.14;
        const ridge = baseH - Math.abs(n) * amp;
        ctx.lineTo(fx * w, ridge);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      // Atmospheric haze blending distant ridges warm & bright, near ridges slate & snow
      const r = Math.round(215 - depth * 175);
      const g = Math.round(198 - depth * 145);
      const b = Math.round(192 - depth * 115);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fill();
      // Rim highlight for snow-capped crest
      ctx.strokeStyle = `rgba(255,244,225,${0.55 - depth * 0.25})`;
      ctx.lineWidth = Math.max(1, (1 - depth) * 2.2);
      ctx.stroke();
    }
    drawCaption(ctx, w, h, "ELEVATED · 4K PROCEDURAL", "RAYMARCHED VALLEY TRIBUTE");
  }

  // ---- 4. .the .product (fr-08, 2000 64K cathedral corridor) ----
  function drawFR08(ctx, w, h, t) {
    ctx.fillStyle = "#08060a";
    ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5 + Math.sin(t * 0.55) * w * 0.06;
    const cy = h * 0.48 + Math.cos(t * 0.42) * h * 0.04;
    const u = Math.min(w, h);

    // Warm golden backlight
    const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, u * 0.65);
    bg.addColorStop(0, "rgba(255,214,138,0.85)");
    bg.addColorStop(0.35, "rgba(180,96,42,0.35)");
    bg.addColorStop(1, "rgba(8,6,10,0)");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Receding vaulted gothic arches
    for (let i = 0; i < 12; i++) {
      const p = ((i / 12) + t * 0.28) % 1;
      const s = 0.08 + p * p * 1.45;
      const aw = u * 0.62 * s, ah = u * 0.72 * s;
      const alpha = Math.min(1, p * 1.8) * (1 - p * 0.22);
      ctx.strokeStyle = `rgba(${Math.round(90 + p * 140)},${Math.round(68 + p * 100)},${Math.round(52 + p * 60)},${alpha})`;
      ctx.lineWidth = Math.max(2, s * u * 0.045);
      ctx.beginPath();
      ctx.moveTo(cx - aw * 0.5, cy + ah * 0.5);
      ctx.lineTo(cx - aw * 0.5, cy - ah * 0.12);
      ctx.quadraticCurveTo(cx - aw * 0.45, cy - ah * 0.5, cx, cy - ah * 0.62);
      ctx.quadraticCurveTo(cx + aw * 0.45, cy - ah * 0.5, cx + aw * 0.5, cy - ah * 0.12);
      ctx.lineTo(cx + aw * 0.5, cy + ah * 0.5);
      ctx.stroke();
    }

    // Floating metallic spheres inside corridor
    for (let s = 0; s < 5; s++) {
      const ph = t * 0.9 + s * 1.25;
      const sx = cx + Math.sin(ph) * u * 0.26;
      const sy = cy + Math.cos(ph * 1.3) * u * 0.12;
      const sr = u * (0.045 + 0.025 * Math.sin(ph * 1.7));
      const sg = ctx.createRadialGradient(sx - sr * 0.35, sy - sr * 0.35, sr * 0.08, sx, sy, sr);
      sg.addColorStop(0, "#fff8e0"); sg.addColorStop(0.45, "#a67c52"); sg.addColorStop(1, "#1e120a");
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    }
    drawCaption(ctx, w, h, ".THE .PRODUCT (FR-08)", "64K PROCEDURAL INTRO TRIBUTE");
  }

  // ---- 5. Copper Master (Amiga OCS/AGA demo showcase) ----
  function drawCopperMaster(ctx, w, h, t) {
    const sceneLen = 7;
    const act = Math.floor((t % (sceneLen * 2)) / sceneLen);
    const st = t % sceneLen;
    ctx.fillStyle = "#04020e"; ctx.fillRect(0, 0, w, h);
    const u = Math.min(w, h);
    if (act === 0) {
      // Sine-rippling Copper Bars + bouncing chrome orb
      const bars = 14, bh = Math.max(5, Math.round(h / 20));
      for (let i = 0; i < bars; i++) {
        const y = h * (0.5 + 0.38 * Math.sin(t * 2.1 + i * 0.42)) - bh * 0.5;
        ctx.fillStyle = `hsl(${(i * 24 + t * 65) % 360},95%,55%)`;
        ctx.fillRect(0, y, w, bh);
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.fillRect(0, y + bh * 0.25, w, bh * 0.2);
      }
      const ox = w * (0.5 + 0.3 * Math.cos(t * 1.4));
      const oy = h * (0.5 + 0.28 * Math.sin(t * 2.6));
      const or = u * 0.14;
      const g = ctx.createRadialGradient(ox - or * 0.35, oy - or * 0.35, or * 0.1, ox, oy, or);
      g.addColorStop(0, "#ffffff"); g.addColorStop(0.5, "#66ddff"); g.addColorStop(1, "#112266");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, or, 0, Math.PI * 2); ctx.fill();
    } else {
      // Double sine-twisted Amiga column
      const cols = ["#ff3377","#33eeff","#ffee33","#66ff77"];
      const slice = Math.max(2, Math.round(h / 90));
      for (let y = 0; y < h; y += slice) {
        for (let k = 0; k < 2; k++) {
          const cx = w * (k === 0 ? 0.3 : 0.7);
          const a = t * 2.5 + (y / h) * 4.2 + k * 1.4;
          const rad = u * 0.15;
          for (let s = 0; s < 4; s++) {
            const x1 = cx + Math.sin(a + s * Math.PI * 0.5) * rad;
            const x2 = cx + Math.sin(a + (s + 1) * Math.PI * 0.5) * rad;
            if (x2 > x1) { ctx.fillStyle = cols[s]; ctx.fillRect(x1, y, x2 - x1, slice + 1); }
          }
        }
      }
    }
    drawCaption(ctx, w, h, "COPPER MASTER", "AMIGA OCS/AGA DEMO TRIBUTE");
    drawSceneFade(ctx, w, h, st, sceneLen);
  }

  // ---- 6. Rotozoom & Sine Scroller ----
  function drawRotozoom(ctx, w, h, t) {
    const ow = 112, oh = 70;
    const { c, ctx: oc, img } = getOff(ow, oh);
    const d = img.data;
    const ang = t * 0.65;
    const zoom = 1.6 + Math.sin(t * 0.85) * 0.85;
    const ca = Math.cos(ang) * zoom, sa = Math.sin(ang) * zoom;
    for (let y = 0; y < oh; y++) {
      const dy = y - oh * 0.5;
      for (let x = 0; x < ow; x++) {
        const dx = x - ow * 0.5;
        const u = Math.floor(dx * ca - dy * sa + t * 22);
        const v = Math.floor(dx * sa + dy * ca + t * 14);
        const xor = (u ^ v) & 63;
        const p = (y * ow + x) * 4;
        d[p] = (xor * 4) & 255;
        d[p+1] = ((xor * 2 + 80) * (1 + ((u >> 4) & 1) * 0.35)) & 255;
        d[p+2] = 255 - ((xor * 3) & 255);
        d[p+3] = 255;
      }
    }
    oc.putImageData(img, 0, 0);
    ctx.drawImage(c, 0, 0, w, h);

    // Additive shadebob ribbon
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 16; i++) {
      const bx = w * 0.5 + Math.sin(t * 1.6 + i * 0.28) * w * 0.36;
      const by = h * 0.5 + Math.cos(t * 2.1 + i * 0.28) * h * 0.28;
      const r = Math.min(w, h) * 0.1;
      const g = ctx.createRadialGradient(bx, by, 1, bx, by, r);
      g.addColorStop(0, "rgba(255,220,160,0.45)");
      g.addColorStop(1, "rgba(255,80,180,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Bouncing sine scroller
    const msg = "   ROTOZOOM + SHADEBOBS + SINE SCROLLER  ·  GREETINGS TO ALL OPEN-SOURCE DEMOSCENERS!   ";
    const fs = Math.max(11, Math.round(Math.min(w, h) * 0.095));
    ctx.font = `bold ${fs}px monospace`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const cw = fs * 0.68;
    const vis = Math.ceil(w / cw) + 2;
    const scroll = t * 6;
    const sIdx = Math.floor(scroll), frac = scroll - sIdx;
    for (let i = 0; i < vis; i++) {
      const ch = msg[(sIdx + i) % msg.length];
      const x = (i - frac) * cw;
      const y = h * 0.8 + Math.sin(t * 4.5 + i * 0.42) * h * 0.07;
      ctx.fillStyle = "#000"; ctx.fillText(ch, x + 2, y + 2);
      ctx.fillStyle = `hsl(${(i * 18 + t * 90) % 360},100%,72%)`;
      ctx.fillText(ch, x, y);
    }
  }

  function draw(mode, ctx, w, h, elapsed) {
    const t = elapsed / 0.22; // real seconds at Normal speed
    switch (mode) {
      case "demo_secondreality": drawSecondReality(ctx, w, h, t); return true;
      case "demo_stateoftheart": drawStateOfTheArt(ctx, w, h, t); return true;
      case "demo_elevated": drawElevated(ctx, w, h, t); return true;
      case "demo_fr08": drawFR08(ctx, w, h, t); return true;
      case "demo_coppermaster": drawCopperMaster(ctx, w, h, t); return true;
      case "demo_rotozoom": drawRotozoom(ctx, w, h, t); return true;
    }
    return false;
  }

  window.StarfieldDemoscene = { LIST, draw };
})();

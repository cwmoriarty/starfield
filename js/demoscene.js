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

  const IS_LE = new Uint8Array(new Uint32Array([0x11223344]).buffer)[0] === 0x44;
  function packRGBA(r, g, b, a = 255) {
    return IS_LE
      ? (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0
      : (((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255)) >>> 0;
  }

  const SIN1024 = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) SIN1024[i] = Math.sin((i / 1024) * Math.PI * 2);

  // Smooth copper/iridescent 256-entry LUT for Rotozoom & Plasma (zero wrap seams)
  const ROTO_PAL32 = new Uint32Array(256);
  const PLASMA_PAL32 = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    const a = (i / 256) * Math.PI * 2;
    ROTO_PAL32[i] = packRGBA(
      Math.round(128 + 115 * Math.sin(a * 2 + 0.3)),
      Math.round(128 + 108 * Math.sin(a + 2.2)),
      Math.round(138 + 110 * Math.cos(a * 2 - 0.5))
    );
    PLASMA_PAL32[i] = packRGBA(
      Math.round(128 + 127 * Math.sin(a + 0.4)),
      Math.round(92 + 100 * Math.sin(a + 2.1)),
      Math.round(148 + 107 * Math.sin(a + 4.1))
    );
  }
  const HSL_72 = Array.from({ length: 72 }, (_, i) => `hsl(${i * 5},95%,65%)`);

  // Cached offscreen radial sprites (eliminates 5-16 per-frame createRadialGradient stalls in Chrome Skia)
  let bobSprite = null, orbSprite = null;
  function getBobSprite() {
    if (bobSprite) return bobSprite;
    bobSprite = document.createElement("canvas");
    bobSprite.width = 96; bobSprite.height = 96;
    const gx = bobSprite.getContext("2d");
    const g = gx.createRadialGradient(48, 48, 1, 48, 48, 48);
    g.addColorStop(0, "rgba(255,225,170,0.48)");
    g.addColorStop(0.55, "rgba(255,95,185,0.18)");
    g.addColorStop(1, "rgba(255,80,180,0)");
    gx.fillStyle = g;
    gx.fillRect(0, 0, 96, 96);
    return bobSprite;
  }
  function getOrbSprite() {
    if (orbSprite) return orbSprite;
    orbSprite = document.createElement("canvas");
    orbSprite.width = 96; orbSprite.height = 96;
    const gx = orbSprite.getContext("2d");
    const g = gx.createRadialGradient(32, 32, 4, 48, 48, 46);
    g.addColorStop(0, "#fff8e0"); g.addColorStop(0.45, "#a67c52"); g.addColorStop(1, "#1e120a");
    gx.fillStyle = g;
    gx.beginPath(); gx.arc(48, 48, 46, 0, Math.PI * 2); gx.fill();
    return orbSprite;
  }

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

  let isHDMode = true;

  function drawCaption(ctx, w, h, text, sub, showT) {
    // Only show lower-third title card briefly (first 2.4s of an act/demo), never permanently burned over the demo!
    if (showT !== undefined && showT > 2.4) return;
    const alpha = showT !== undefined && showT > 1.75 ? Math.max(0, 1 - (showT - 1.75) / 0.65) : 1;
    const fs = Math.max(8, Math.round(Math.min(w, h) * 0.046));
    ctx.save();
    ctx.globalAlpha = alpha;
    if (!isHDMode && window.StarfieldVintageHW) {
      const sc = Math.max(1, Math.round(fs / 9));
      window.StarfieldVintageHW.drawBitmapText(ctx, text, w * 0.5 + 1, h * 0.87 + 1, sc, "#000000", "center");
      window.StarfieldVintageHW.drawBitmapText(ctx, text, w * 0.5, h * 0.87, sc, "#e8f0ff", "center");
      if (sub) {
        window.StarfieldVintageHW.drawBitmapText(ctx, sub, w * 0.5, h * 0.93, 1, "#99bbff", "center");
      }
      ctx.restore();
      return;
    }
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

  // ---- 1. Second Reality (1993, Future Crew — 4-act VGA Mode 13h 256-color flat-polygon tribute) ----
  function drawFighter(ctx, x, y, sc, bank) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(bank);
    ctx.scale(sc, sc);
    // Flat-shaded 3D polyhedral Future Crew U2A recon fighter (zero soft alpha gradients!)
    ctx.fillStyle = "#2b3b5c";
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(-38, 12); ctx.lineTo(-10, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#6e8fc2";
    ctx.beginPath(); ctx.moveTo(0, -16); ctx.lineTo(38, 12); ctx.lineTo(10, 6); ctx.closePath(); ctx.fill();
    // Vertical twin stabilizers
    ctx.fillStyle = "#4c6896";
    ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(-17, 10); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#90b2e4";
    ctx.beginPath(); ctx.moveTo(12, -2); ctx.lineTo(17, 10); ctx.lineTo(8, 7); ctx.closePath(); ctx.fill();
    // Faceted fuselage & dark cockpit canopy
    ctx.fillStyle = "#b8d0f8";
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(-7, 7); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e4f0ff";
    ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(7, 7); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#111b30";
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(-3, -3); ctx.lineTo(3, -3); ctx.closePath(); ctx.fill();
    // Stepped pixel thruster cores
    ctx.fillStyle = "#ff5500";
    ctx.fillRect(-9, 6, 6, 5); ctx.fillRect(3, 6, 6, 5);
    ctx.fillStyle = "#ffff66";
    ctx.fillRect(-8, 7, 4, 3); ctx.fillRect(4, 7, 4, 3);
    ctx.restore();
  }

  function drawSecondReality(ctx, w, h, t) {
    const sceneLen = 7.5;
    const total = sceneLen * 4;
    const lt = t % total;
    const act = Math.floor(lt / sceneLen);
    const st = lt - act * sceneLen;
    const u = Math.min(w, h);
    const px = Math.max(1, Math.round(u / 200));

    if (act === 0) {
      // Act I: Stepped VGA Mode 13h DAC horizon raster bars + 3D polyhedral recon fighters + pixel title
      ctx.fillStyle = "#040110";
      ctx.fillRect(0, 0, w, h);
      const vgaHorizon = ["#0b0322","#16073a","#260d58","#3d187c","#5d2ba8","#8c52d8","#c496ff","#ffffff","#8c52d8","#4d1e88","#220a48","#0d0324"];
      const bandH = Math.max(px * 2, Math.round(h * 0.018));
      const hy0 = Math.round(h * 0.5 - (vgaHorizon.length * bandH) * 0.5);
      for (let b = 0; b < vgaHorizon.length; b++) {
        ctx.fillStyle = vgaHorizon[b];
        ctx.fillRect(0, hy0 + b * bandH, w, bandH);
      }
      for (let i = 0; i < 120; i++) {
        const z = 1 - ((st * 0.45 + hash(i * 3.1)) % 1);
        const sx = Math.round(w * 0.5 + (hash(i * 7.7) - 0.5) * w * 1.4 / Math.max(0.08, z));
        const sy = Math.round(h * 0.48 + (hash(i * 11.3) - 0.5) * h * 1.4 / Math.max(0.08, z));
        const sz = (z < 0.35 ? 2 : 1) * px;
        ctx.fillStyle = z < 0.35 ? "#ffffff" : z < 0.68 ? "#99bbff" : "#445599";
        ctx.fillRect(sx, sy, sz, sz);
      }

      const fp = Math.min(1.4, 0.28 + st * 0.3);
      const fSc = (u / 300) * (0.55 + fp * 1.1);
      drawFighter(ctx, w * (0.36 - fp * 0.14), h * (0.31 + fp * 0.15), fSc, -0.22 + Math.sin(st * 1.8) * 0.12);
      drawFighter(ctx, w * (0.66 + fp * 0.13), h * (0.28 + fp * 0.13), fSc * 0.85, 0.24 - Math.cos(st * 1.6) * 0.1);

      // Crisp 8x8 ROM pixel title (zero CSS smooth gradient text!)
      const hw = window.StarfieldVintageHW;
      if (hw) {
        const sc = Math.max(2, Math.min(Math.floor((w * 0.88) / (14 * 8)), Math.round(u / 68)));
        const ty = Math.round(h * 0.48 - sc * 4);
        hw.drawBitmapText(ctx, "SECOND REALITY", w * 0.5 + sc, ty + sc, sc, "#120428", "center");
        hw.drawBitmapText(ctx, "SECOND REALITY", w * 0.5, ty, sc, "#eef6ff", "center");
      }
      drawCaption(ctx, w, h, "FUTURE CREW - 1993", "ASSEMBLY '93 - 1ST PLACE PC DEMO", st);
    } else if (act === 1) {
      // Act II: Iconic Purple 3D Star-Dot Spline Tunnel (FC "PAM"/Dot Tunnel)
      ctx.fillStyle = "#060014";
      ctx.fillRect(0, 0, w, h);
      const rings = 26, dots = 20;
      for (let ring = 0; ring < rings; ring++) {
        const p = ((ring / rings) + st * 0.48) % 1;
        const depth = 1 - p;
        const cx = w * 0.5 + Math.sin(st * 1.6 + depth * 4.2) * w * 0.18 * depth;
        const cy = h * 0.5 + Math.cos(st * 1.25 + depth * 3.6) * h * 0.15 * depth;
        const r = p * p * u * 0.92;
        const rot = st * 0.55 + p * 2.6;
        const sz = Math.max(1.5, p * u * 0.016);
        ctx.fillStyle = p > 0.72 ? "#f2d8ff" : p > 0.4 ? "#b855ff" : "#521899";
        for (let k = 0; k < dots; k++) {
          const a = rot + (k / dots) * Math.PI * 2;
          ctx.fillRect(cx + Math.cos(a) * r - sz * 0.5, cy + Math.sin(a) * r - sz * 0.5, sz, sz);
        }
      }
      drawCaption(ctx, w, h, "PART II - 3D DOT TUNNEL", "ASSEMBLY '93 - 1ST PLACE", st);
    } else if (act === 2) {
      // Act III: Crystal Refracting Sphere Lens over Multi-Harmonic Sine Plasma
      const ow = isHDMode ? 240 : 136, oh = isHDMode ? 148 : 84;
      const { c, ctx: oc, img, buf32 } = getOff(ow, oh);
      const lx = ow * (0.5 + 0.28 * Math.sin(st * 1.35));
      const ly = oh * (0.5 + 0.24 * Math.cos(st * 1.65));
      const p1 = (st * 358) | 0, p2 = (st * 293) | 0, p3 = (st * 212) | 0;
      const rad = 24, rad2 = rad * rad;
      for (let y = 0; y < oh; y++) {
        const dy = y - ly, dy2 = dy * dy;
        const row = y * ow;
        for (let x = 0; x < ow; x++) {
          const dx = x - lx;
          const d2 = dx * dx + dy2;
          let u2 = x, v2 = y;
          if (d2 < rad2) {
            const z = Math.sqrt(rad2 - d2) / rad;
            const refract = 0.42 + (1 - z) * 0.58;
            u2 = lx + dx * refract; v2 = ly + dy * refract;
          }
          const v =
            SIN1024[(((u2 * 19.5 + p1) | 0) & 1023)] +
            SIN1024[(((v2 * 22.8 - p2) | 0) & 1023)] +
            SIN1024[((((u2 + v2) * 14.6 + p3) | 0) & 1023)];
          buf32[row + x] = PLASMA_PAL32[((v * 42 + 128) | 0) & 255];
        }
      }
      oc.putImageData(img, 0, 0);
      const prevS = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = isHDMode;
      ctx.drawImage(c, 0, 0, w, h);
      ctx.imageSmoothingEnabled = prevS;
      drawCaption(ctx, w, h, "PART III - CRYSTAL LENS & PLASMA", "MIT OPEN-SOURCE ARCHIVE", st);
    } else {
      // Act IV: Stepped VGA Sunset Copper Raster Horizon + Banking U2A Polyhedron Craft
      const hz = Math.round(h * 0.56);
      const skyCols = ["#080118","#16042c","#2b0844","#4c1258","#7c2262","#b83c58","#e66844","#ff9c44","#ffcc66"];
      const sbh = Math.ceil(hz / skyCols.length);
      for (let i = 0; i < skyCols.length; i++) {
        ctx.fillStyle = skyCols[i];
        ctx.fillRect(0, i * sbh, w, sbh);
      }
      const watCols = ["#77265c","#55184c","#380e3c","#22082a","#12041c","#06010e"];
      const wbh = Math.ceil((h - hz) / watCols.length);
      for (let i = 0; i < watCols.length; i++) {
        ctx.fillStyle = watCols[i];
        ctx.fillRect(0, hz + i * wbh, w, wbh);
      }
      const sr = Math.round(u * 0.13);
      ctx.fillStyle = "#ffee88";
      for (let dy = -sr; dy < 0; dy += px) {
        const span = Math.round(Math.sqrt(Math.max(0, sr * sr - dy * dy)));
        ctx.fillRect(Math.round(w * 0.5) - span, hz + dy, span * 2, px);
      }
      for (let r = 1; r < 18; r++) {
        const p = r / 18;
        const y = Math.round(hz + p * p * (h - hz));
        const rw = Math.round(sr * (1.1 - p * 0.45) * (0.8 + 0.2 * Math.sin(st * 7 + r * 1.7)));
        ctx.fillStyle = r < 7 ? "#ffdd77" : (r < 13 ? "#ff9955" : "#aa4455");
        ctx.fillRect(Math.round(w * 0.5 - rw + Math.sin(st * 5 + r) * 8), y, rw * 2, Math.max(px, Math.round(p * 3 * px)));
      }
      drawFighter(ctx, w * (0.5 + Math.sin(st * 1.1) * 0.22), h * (0.31 + Math.cos(st * 1.5) * 0.06), u / 210, Math.cos(st * 1.1) * 0.32);
      drawCaption(ctx, w, h, "FINALE - SECOND REALITY", "GREETINGS TO ALL SCENERS", st);
    }
    if (t > 1.2 || act > 0) drawSceneFade(ctx, w, h, st, sceneLen);
  }

  // ---- 2. State of the Art (1992, Spaceballs Amiga rotoscoped flat-polygon dancer silhouettes) ----
  function fillTaperedLimb(ctx, x0, y0, r0, x1, y1, r1) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    ctx.beginPath();
    ctx.moveTo(x0 + nx * r0, y0 + ny * r0);
    ctx.lineTo(x1 + nx * r1, y1 + ny * r1);
    ctx.lineTo(x1 - nx * r1, y1 - ny * r1);
    ctx.lineTo(x0 - nx * r0, y0 - ny * r0);
    ctx.closePath();
    ctx.fill();
  }

  function drawDancer(ctx, cx, cy, sc, phase, col) {
    ctx.save();
    ctx.translate(Math.round(cx), Math.round(cy));
    ctx.scale(sc, sc);
    ctx.fillStyle = col;
    const bob = Math.abs(Math.sin(phase * 2)) * 6;
    const sway = Math.sin(phase) * 5;
    const hipSway = -Math.sin(phase) * 4.5;

    // Rotoscoped female dancer polygon silhouette (sculpted head+ponytail, neck, chest, waist, hips, tapered limbs — zero stickman lines!)
    const hx = sway * 0.55, hy = -57 - bob;
    ctx.beginPath();
    ctx.moveTo(hx, hy - 8.5);
    ctx.lineTo(hx + 6.5, hy - 4);
    ctx.lineTo(hx + 6, hy + 4);
    ctx.lineTo(hx + 2.5, hy + 8);
    ctx.lineTo(hx - 2.5, hy + 8);
    ctx.lineTo(hx - 6.5, hy + 3);
    ctx.lineTo(hx - 6, hy - 5);
    ctx.closePath();
    ctx.fill();
    // Flowing ponytail polygon
    const hairSwing = Math.cos(phase * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(hx - 4, hy - 4);
    ctx.lineTo(hx - 14 - hairSwing * 0.5, hy + 3 + Math.abs(hairSwing) * 0.3);
    ctx.lineTo(hx - 11 - hairSwing * 0.3, hy + 10);
    ctx.lineTo(hx - 3, hy + 2);
    ctx.closePath();
    ctx.fill();

    // Neck + sculpted hourglass torso & hip pelvis polygon
    ctx.beginPath();
    ctx.moveTo(hx - 2.6, hy + 7);
    ctx.lineTo(hx + 2.6, hy + 7);
    ctx.lineTo(12 + sway * 0.45, -42 - bob);   // right shoulder
    ctx.lineTo(8.5 + sway * 0.25, -28 - bob);  // ribcage
    ctx.lineTo(6.2, -19 - bob);                // narrow waist
    ctx.lineTo(10.8 + hipSway, -7 - bob);      // flared right hip
    ctx.lineTo(2 + hipSway, -3 - bob);
    ctx.lineTo(-2 + hipSway, -3 - bob);
    ctx.lineTo(-10.8 + hipSway, -7 - bob);     // flared left hip
    ctx.lineTo(-6.2, -19 - bob);               // narrow waist
    ctx.lineTo(-8.5 + sway * 0.25, -28 - bob); // ribcage
    ctx.lineTo(-12 + sway * 0.45, -42 - bob);  // left shoulder
    ctx.closePath();
    ctx.fill();

    // Tapered polygonal arms + hands
    const shL = Math.sin(phase) * 0.9 - 2.35;
    const elL = shL + Math.cos(phase * 1.3) * 0.7 - 0.35;
    const shR = Math.cos(phase * 1.1) * 0.9 - 0.78;
    const elR = shR + Math.sin(phase * 1.3) * 0.7 + 0.35;
    const sxL = -10.5 + sway * 0.45, syL = -40 - bob;
    const exL = sxL + Math.cos(shL) * 16, eyL = syL + Math.sin(shL) * 16;
    const hxL = exL + Math.cos(elL) * 15, hyL = eyL + Math.sin(elL) * 15;
    fillTaperedLimb(ctx, sxL, syL, 3.8, exL, eyL, 2.7);
    fillTaperedLimb(ctx, exL, eyL, 2.6, hxL, hyL, 1.7);

    const sxR = 10.5 + sway * 0.45, syR = -40 - bob;
    const exR = sxR + Math.cos(shR) * 16, eyR = syR + Math.sin(shR) * 16;
    const hxR = exR + Math.cos(elR) * 15, hyR = eyR + Math.sin(elR) * 15;
    fillTaperedLimb(ctx, sxR, syR, 3.8, exR, eyR, 2.7);
    fillTaperedLimb(ctx, exR, eyR, 2.6, hxR, hyR, 1.7);

    // Tapered polygonal thighs, calves & dance boots
    const thighL = Math.sin(phase) * 0.52 + 1.74;
    const kneeL = thighL - Math.max(0, Math.sin(phase) * 0.65);
    const thighR = -Math.sin(phase) * 0.52 + 1.40;
    const kneeR = thighR - Math.max(0, -Math.sin(phase) * 0.65);
    const hipL = -6.2 + hipSway, hipY = -9 - bob;
    const kxL = hipL + Math.cos(thighL) * 21, kyL = hipY + Math.sin(thighL) * 21;
    const fxL = kxL + Math.cos(kneeL) * 21, fyL = kyL + Math.sin(kneeL) * 21;
    fillTaperedLimb(ctx, hipL, hipY, 5.4, kxL, kyL, 3.4);
    fillTaperedLimb(ctx, kxL, kyL, 3.3, fxL, fyL, 2.1);
    fillTaperedLimb(ctx, fxL, fyL, 2.4, fxL - 4.5, fyL + 3.5, 1.6);

    const hipR = 6.2 + hipSway;
    const kxR = hipR + Math.cos(thighR) * 21, kyR = hipY + Math.sin(thighR) * 21;
    const fxR = kxR + Math.cos(kneeR) * 21, fyR = kyR + Math.sin(kneeR) * 21;
    fillTaperedLimb(ctx, hipR, hipY, 5.4, kxR, kyR, 3.4);
    fillTaperedLimb(ctx, kxR, kyR, 3.3, fxR, fyR, 2.1);
    fillTaperedLimb(ctx, fxR, fyR, 2.4, fxR + 4.5, fyR + 3.5, 1.6);
    ctx.restore();
  }

  const SOTA_THEMES = [
    ["#ff1e8a", "#ffbe2e"], // Neon Magenta & Acid Gold
    ["#00c8ff", "#7b2eff"], // Electric Cyan & Ultraviolet
    ["#ff4d2e", "#ffe63b"], // Blitter Coral & Sunburst Yellow
    ["#2effa8", "#0088ff"], // Emerald Mint & Cobalt
  ];

  function drawStateOfTheArt(ctx, w, h, t) {
    const beat = Math.pow(Math.max(0, Math.sin(t * 5.2)), 4);
    const pair = SOTA_THEMES[Math.floor(t / 3.8) % SOTA_THEMES.length];
    const hz = h * 0.67;

    // High-contrast electric Amiga radial blitter fan backdrop (silhouettes always pop razor-sharp!)
    ctx.fillStyle = pair[0];
    ctx.fillRect(0, 0, w, hz);
    const cx = w * 0.5, cy = hz * 0.72, maxR = Math.hypot(w, h);
    const blades = 10;
    ctx.fillStyle = pair[1];
    for (let i = 0; i < blades; i += 2) {
      const a0 = t * 0.65 + (i / blades) * Math.PI * 2;
      const a1 = a0 + (Math.PI * 2) / blades;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a0) * maxR, cy + Math.sin(a0) * maxR);
      ctx.lineTo(cx + Math.cos(a1) * maxR, cy + Math.sin(a1) * maxR);
      ctx.closePath();
      ctx.fill();
    }
    // Pulsing white beat ring & ProTracker audio scope line
    ctx.strokeStyle = `rgba(255,255,255,${0.45 + beat * 0.5})`;
    ctx.lineWidth = Math.max(2, Math.min(w, h) * 0.012);
    ctx.beginPath(); ctx.arc(cx, cy, Math.min(w, h) * (0.22 + beat * 0.14), 0, Math.PI * 2); ctx.stroke();

    // High-contrast checkered perspective dance floor
    ctx.fillStyle = "#140624"; ctx.fillRect(0, hz, w, h - hz);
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
        ctx.fillStyle = pair[1];
        ctx.globalAlpha = 0.55 + beat * 0.3;
        ctx.beginPath(); ctx.moveTo(x0l, y0); ctx.lineTo(x0r, y0); ctx.lineTo(x1r, y1); ctx.lineTo(x1l, y1); ctx.closePath(); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // 3 Jet-Black Articulated Amiga Vector Silhouette Dancers with crisp rim contrast
    const sc = Math.min(w, h) / 215;
    drawDancer(ctx, w * 0.25, hz + sc * 5, sc * 0.86, t * 5.2 + 0.7, "#070010");
    drawDancer(ctx, w * 0.75, hz + sc * 5, sc * 0.86, t * 5.2 + 2.0, "#070010");
    drawDancer(ctx, w * 0.5, hz + sc * 12, sc * 1.16, t * 5.2, "#000000");
    drawCaption(ctx, w, h, "STATE OF THE ART", "SPACEBALLS - AMIGA 1992", t % 15.2);
  }

  // ---- 3. Elevated 4K (2009, Rgba & TBC ridged multifractal alpine valley & mist flyover) ----
  function ridgeNoise(x, z, seed) {
    const r1 = 1 - Math.abs(Math.sin(x * 3.8 + z * 0.32 + seed));
    const r2 = 1 - Math.abs(Math.sin(x * 8.9 - z * 0.19 + seed * 1.7));
    const r3 = 1 - Math.abs(Math.cos(x * 19.4 + z * 0.11 + seed * 2.9));
    return r1 * r1 * 0.58 + r2 * r2 * 0.28 + r3 * 0.14;
  }

  const ELEVATED_YS = new Float32Array(65);

  function drawElevated(ctx, w, h, t) {
    // Rich Rayleigh atmospheric sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    sky.addColorStop(0, "#102544");
    sky.addColorStop(0.38, "#3e6594");
    sky.addColorStop(0.76, "#d99b6c");
    sky.addColorStop(1, "#fff1d6");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sun disc + volumetric crepuscular rays
    const sunX = w * 0.54, sunY = h * 0.28, sr = Math.min(w, h) * 0.42;
    const sg = ctx.createRadialGradient(sunX, sunY, 2, sunX, sunY, sr);
    sg.addColorStop(0, "rgba(255,253,240,0.98)");
    sg.addColorStop(0.2, "rgba(255,222,158,0.55)");
    sg.addColorStop(1, "rgba(255,195,130,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h * 0.75);

    const layers = 8;
    const steps = 64;
    const ys = ELEVATED_YS;
    for (let l = 0; l < layers; l++) {
      const depth = l / (layers - 1); // 0 = far horizon, 1 = foreground
      const baseH = h * (0.37 + depth * 0.46);
      const amp = h * (0.17 + depth * 0.1);
      const zOff = t * (0.25 + depth * 1.15) + l * 5.3;
      const pan = Math.sin(t * 0.18) * 0.35 * (0.3 + depth);

      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let i = 0; i <= steps; i++) {
        const fx = i / steps;
        const hVal = ridgeNoise(fx + pan, zOff, l * 3.1);
        const y = baseH - hVal * amp;
        ys[i] = y;
        ctx.lineTo(fx * w, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();

      // Base shadow rock + atmospheric perspective haze
      const shR = Math.round(186 - depth * 158);
      const shG = Math.round(172 - depth * 134);
      const shB = Math.round(184 - depth * 124);
      ctx.fillStyle = `rgb(${shR},${shG},${shB})`;
      ctx.fill();

      // Sunlit snow & granite couloir facets along sun-facing (rightward-rising) ridge runs
      const litAlpha = 0.26 + depth * 0.52;
      ctx.fillStyle = `rgba(${Math.round(255 - depth * 20)},${Math.round(244 - depth * 26)},${Math.round(226 - depth * 24)},${litAlpha})`;
      ctx.beginPath();
      let i = 0;
      while (i < steps) {
        if (ys[i + 1] - ys[i] >= 0.9) { i++; continue; }
        const start = i;
        let peakY = ys[i];
        while (i < steps && ys[i + 1] - ys[i] < 0.9) {
          i++;
          if (ys[i] < peakY) peakY = ys[i];
        }
        const xStart = (start / steps) * w;
        const xPeak = (i / steps) * w;
        const gullyX = xPeak - (xPeak - xStart) * 0.28;
        const gullyY = Math.min(h, Math.max(ys[start], peakY + amp * 0.42));
        ctx.moveTo(xStart, ys[start]);
        for (let k = start + 1; k <= i; k++) ctx.lineTo((k / steps) * w, ys[k]);
        ctx.lineTo(gullyX, gullyY);
        ctx.closePath();
      }
      ctx.fill();

      // Drifting valley cloud sea / mist cushion between ridges
      if (l < layers - 1) {
        const mistY = baseH - amp * 0.22;
        const mg = ctx.createLinearGradient(0, mistY, 0, mistY + h * 0.14);
        mg.addColorStop(0, "rgba(255,240,224,0)");
        mg.addColorStop(0.5, `rgba(245,232,222,${0.26 - depth * 0.15})`);
        mg.addColorStop(1, "rgba(245,232,222,0)");
        ctx.fillStyle = mg;
        ctx.fillRect(0, mistY, w, h * 0.14);
      }
    }

    // Foreground glacial alpine lake reflection strip at valley floor
    const lakeY = h * 0.84;
    const lg = ctx.createLinearGradient(0, lakeY, 0, h);
    lg.addColorStop(0, "#3a5a7c");
    lg.addColorStop(0.45, "#1d334f");
    lg.addColorStop(1, "#0b1626");
    ctx.fillStyle = lg;
    ctx.fillRect(0, lakeY, w, h - lakeY);
    for (let r = 0; r < 14; r++) {
      const p = r / 14;
      const ry = lakeY + p * (h - lakeY);
      const rw = w * (0.16 - p * 0.08) * (0.85 + 0.15 * Math.sin(t * 4 + r * 1.9));
      ctx.fillStyle = `rgba(255,224,175,${0.38 - p * 0.26})`;
      ctx.fillRect(sunX - rw, ry, rw * 2, 1.5);
    }
    drawCaption(ctx, w, h, "ELEVATED - 4K PROCEDURAL", "RGBA & TBC - BREAKPOINT 2009", t % 18.0);
  }

  // ---- 4. .the .product (fr-08, 2000 64K cathedral corridor) ----
  function drawFR08(ctx, w, h, t) {
    ctx.fillStyle = "#08060a";
    ctx.fillRect(0, 0, w, h);
    const cx = w * 0.5 + Math.sin(t * 0.55) * w * 0.05;
    const cy = h * 0.46 + Math.cos(t * 0.42) * h * 0.035;
    const u = Math.min(w, h);

    // Warm golden backlight
    const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, u * 0.7);
    bg.addColorStop(0, "rgba(255,214,138,0.88)");
    bg.addColorStop(0.35, "rgba(180,96,42,0.34)");
    bg.addColorStop(1, "rgba(8,6,10,0)");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

    // Grounded stone cathedral corridor floor + perspective seams
    const floorGrad = ctx.createLinearGradient(0, cy + u * 0.08, 0, h);
    floorGrad.addColorStop(0, "rgba(95,62,36,0.35)");
    floorGrad.addColorStop(1, "#120c08");
    ctx.fillStyle = floorGrad;
    ctx.beginPath();
    ctx.moveTo(cx - u * 0.06, cy + u * 0.06);
    ctx.lineTo(cx + u * 0.06, cy + u * 0.06);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Receding vaulted gothic arches extending all the way down into floor plane
    for (let i = 0; i < 12; i++) {
      const p = ((i / 12) + t * 0.28) % 1;
      const s = 0.08 + p * p * 1.65;
      const aw = u * 0.68 * s, ah = u * 0.68 * s;
      const footY = Math.max(cy + u * 0.06, cy + ah * 0.52);
      const alpha = Math.min(1, p * 1.8) * (1 - p * 0.18);
      ctx.strokeStyle = `rgba(${Math.round(90 + p * 145)},${Math.round(68 + p * 102)},${Math.round(52 + p * 60)},${alpha})`;
      ctx.lineWidth = Math.max(2, s * u * 0.044);
      ctx.beginPath();
      ctx.moveTo(cx - aw * 0.5, footY);
      ctx.lineTo(cx - aw * 0.5, cy - ah * 0.12);
      ctx.quadraticCurveTo(cx - aw * 0.45, cy - ah * 0.5, cx, cy - ah * 0.62);
      ctx.quadraticCurveTo(cx + aw * 0.45, cy - ah * 0.5, cx + aw * 0.5, cy - ah * 0.12);
      ctx.lineTo(cx + aw * 0.5, footY);
      ctx.stroke();
    }

    // Floating metallic spheres + glossy cathedral floor reflections
    const spr = getOrbSprite();
    const floorLine = cy + u * 0.22;
    for (let s = 0; s < 5; s++) {
      const ph = t * 0.9 + s * 1.25;
      const sx = cx + Math.sin(ph) * u * 0.26;
      const sy = cy + Math.cos(ph * 1.3) * u * 0.11;
      const sr = u * (0.045 + 0.025 * Math.sin(ph * 1.7));
      // Floor reflection
      ctx.save();
      ctx.globalAlpha = 0.22;
      ctx.drawImage(spr, sx - sr * 0.9, floorLine + (floorLine - sy) * 0.42, sr * 1.8, sr * 1.1);
      ctx.restore();
      ctx.drawImage(spr, sx - sr, sy - sr, sr * 2, sr * 2);
    }
    drawCaption(ctx, w, h, ".THE .PRODUCT (FR-08)", "FARBRAUSCH - 64K INTRO", t % 18.0);
  }

  // ---- 5. Copper Master (Amiga OCS/AGA demo showcase) ----
  function drawCopperMaster(ctx, w, h, t) {
    const sceneLen = 7;
    const act = Math.floor((t % (sceneLen * 2)) / sceneLen);
    const st = t % sceneLen;
    ctx.fillStyle = "#04020e"; ctx.fillRect(0, 0, w, h);
    const u = Math.min(w, h);
    if (act === 0) {
      // Authentic Amiga Copper Scanline Bars (5-step hardware copper register ramp per bar, zero CSS radial gradients!)
      const bars = 14, bh = Math.max(5, Math.round(h / 18));
      const sh = Math.max(1, Math.round(bh / 5));
      const pal = [
        ["#330011","#880033","#ee2266","#ff99bb","#ee2266"],
        ["#001133","#004499","#2288ff","#aaeeff","#2288ff"],
        ["#221100","#884400","#ee9911","#ffee88","#ee9911"],
        ["#002211","#007733","#22dd66","#aaffcc","#22dd66"],
      ];
      for (let i = 0; i < bars; i++) {
        const y = Math.round(h * (0.5 + 0.38 * Math.sin(t * 2.1 + i * 0.42)) - bh * 0.5);
        const ramp = pal[i & 3];
        for (let s = 0; s < 5; s++) {
          ctx.fillStyle = ramp[s];
          ctx.fillRect(0, y + s * sh, w, sh);
        }
      }
      // Faceted Amiga red/white checkered orb (zero CSS radial gradient!)
      const ox = Math.round(w * (0.5 + 0.3 * Math.cos(t * 1.4)));
      const oy = Math.round(h * (0.5 + 0.28 * Math.sin(t * 2.6)));
      const or = Math.round(u * 0.14);
      for (let la = 0; la < 6; la++) {
        const p0 = -Math.PI * 0.5 + (la / 6) * Math.PI, p1 = -Math.PI * 0.5 + ((la + 1) / 6) * Math.PI;
        const cp0 = Math.cos(p0) * or, sp0 = Math.sin(p0) * or, cp1 = Math.cos(p1) * or, sp1 = Math.sin(p1) * or;
        for (let lo = 0; lo < 12; lo++) {
          const l0 = (lo / 12) * Math.PI * 2 + t * 3, l1 = ((lo + 1) / 12) * Math.PI * 2 + t * 3;
          if (Math.sin((l0 + l1) * 0.5) < 0) continue;
          ctx.fillStyle = ((la + lo) & 1) ? "#ffffff" : "#ee1133";
          ctx.beginPath();
          ctx.moveTo(ox + cp0 * Math.cos(l0), oy + sp0);
          ctx.lineTo(ox + cp0 * Math.cos(l1), oy + sp0);
          ctx.lineTo(ox + cp1 * Math.cos(l1), oy + sp1);
          ctx.lineTo(ox + cp1 * Math.cos(l0), oy + sp1);
          ctx.closePath(); ctx.fill();
        }
      }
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
    drawCaption(ctx, w, h, "COPPER MASTER", "AMIGA OCS/AGA DEMO", st);
    if (t > 1.2 || act > 0) drawSceneFade(ctx, w, h, st, sceneLen);
  }

  // ---- 6. Rotozoom & Sine Scroller (Uint32Array palette LUT + cached shadebob sprite -> 120fps) ----
  function drawRotozoom(ctx, w, h, t) {
    const ow = 160, oh = 100;
    const { c, ctx: oc, img, buf32 } = getOff(ow, oh);
    const ang = t * 0.65;
    const zoom = 1.45 + Math.sin(t * 0.85) * 0.72;
    const ca = Math.cos(ang) * zoom, sa = Math.sin(ang) * zoom;
    const ox = t * 26, oy = t * 18;
    const hW = ow * 0.5, hH = oh * 0.5;
    for (let y = 0; y < oh; y++) {
      const dy = y - hH;
      const uRow = -dy * sa + ox;
      const vRow = dy * ca + oy;
      const row = y * ow;
      for (let x = 0; x < ow; x++) {
        const dx = x - hW;
        const u = ((dx * ca + uRow) | 0);
        const v = ((dx * sa + vRow) | 0);
        const xor = (u ^ v) & 63;
        const ring = SIN1024[((((u & 63) - 32) * ((u & 63) - 32) + ((v & 63) - 32) * ((v & 63) - 32)) >> 2) & 1023];
        buf32[row + x] = ROTO_PAL32[((xor * 4 + (ring * 32 | 0)) & 255)];
      }
    }
    oc.putImageData(img, 0, 0);
    const prevRoto = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = isHDMode;
    ctx.drawImage(c, 0, 0, w, h);
    ctx.imageSmoothingEnabled = prevRoto;

    // Additive shadebob ribbon using 1 cached offscreen glow sprite (replaces 16 createRadialGradient calls)
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const spr = getBobSprite();
    const r = Math.min(w, h) * 0.105;
    for (let i = 0; i < 16; i++) {
      const bx = w * 0.5 + Math.sin(t * 1.6 + i * 0.28) * w * 0.36;
      const by = h * 0.5 + Math.cos(t * 2.1 + i * 0.28) * h * 0.28;
      ctx.drawImage(spr, bx - r, by - r, r * 2, r * 2);
    }
    ctx.restore();

    // Bouncing sine scroller with precomputed HSL strings & authentic 8x8 bitmap ROM font in Original mode
    const msg = "   ROTOZOOM + SHADEBOBS + SINE SCROLLER  *  GREETINGS TO ALL OPEN-SOURCE DEMOSCENERS!   ";
    const fs = Math.max(11, Math.round(Math.min(w, h) * 0.095));
    const useRom = !isHDMode && Boolean(window.StarfieldVintageHW);
    const romScale = Math.max(1, Math.round(fs / 8));
    if (!useRom) {
      ctx.font = `bold ${fs}px monospace`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
    }
    const cw = useRom ? romScale * 8 : fs * 0.68;
    const vis = Math.ceil(w / cw) + 2;
    const scroll = t * 6;
    const sIdx = Math.floor(scroll), frac = scroll - sIdx;
    const tShift = ((t * 18) | 0);
    for (let i = 0; i < vis; i++) {
      const ch = msg[(sIdx + i) % msg.length];
      if (ch === " ") continue;
      const x = (i - frac) * cw;
      const y = h * 0.8 + Math.sin(t * 4.5 + i * 0.42) * h * 0.07;
      const col = HSL_72[(i * 4 + tShift) % 72];
      if (useRom) {
        window.StarfieldVintageHW.drawBitmapText(ctx, ch, x + romScale, y - romScale * 4 + romScale, romScale, "#000000", "center");
        window.StarfieldVintageHW.drawBitmapText(ctx, ch, x, y - romScale * 4, romScale, col, "center");
      } else {
        ctx.fillStyle = "#000"; ctx.fillText(ch, x + 2, y + 2);
        ctx.fillStyle = col; ctx.fillText(ch, x, y);
      }
    }
  }

  function draw(mode, ctx, w, h, elapsed, isHD) {
    isHDMode = Boolean(isHD);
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

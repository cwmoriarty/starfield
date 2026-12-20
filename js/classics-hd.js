/* Starfield — High-fidelity ImageData & authentic shader-style overrides for iconic 1991–1998 classics */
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

  function blit(dstCtx, w, h, smooth = true) {
    dstCtx.save();
    dstCtx.imageSmoothingEnabled = smooth;
    dstCtx.drawImage(offCanvas, 0, 0, w, h);
    dstCtx.restore();
  }

  function palRampRGB(palKey, v) {
    const t = Math.max(0, Math.min(1, v));
    if (palKey === "amber") return [Math.round(255 * Math.pow(t, 0.72)), Math.round(190 * Math.pow(t, 1.15)), Math.round(80 * Math.pow(t, 2.2))];
    if (palKey === "phosphor") return [Math.round(160 * Math.pow(t, 2.0)), Math.round(255 * Math.pow(t, 0.75)), Math.round(150 * Math.pow(t, 1.9))];
    if (palKey === "mono") { const g = Math.round(255 * t); return [g, g, g]; }
    // Classic smooth VGA spectrum
    if (t < 0.25) { const f = t * 4; return [Math.round(12 + 24 * f), Math.round(10 + 110 * f), Math.round(70 + 170 * f)]; }
    if (t < 0.50) { const f = (t - 0.25) * 4; return [Math.round(36 + 14 * f), Math.round(120 + 125 * f), Math.round(240 - 60 * f)]; }
    if (t < 0.75) { const f = (t - 0.50) * 4; return [Math.round(50 + 205 * f), Math.round(245 - 65 * f), Math.round(180 - 150 * f)]; }
    const f = (t - 0.75) * 4; return [255, Math.round(180 + 75 * f), Math.round(30 + 225 * f)];
  }

  // Precomputed 256-entry VGA DAC palettes (zero Math.pow inside pixel loops!)
  const PAL_LUT = {};
  const FIRE_LUT = {};
  for (const pk of ["ega", "amber", "phosphor", "mono"]) {
    const p = new Uint8Array(256 * 3);
    const f = new Uint8Array(256 * 3);
    for (let i = 0; i < 256; i++) {
      const [r, g, b] = palRampRGB(pk, i / 255);
      p[i*3] = r; p[i*3+1] = g; p[i*3+2] = b;
      const [fr, fg, fb] = fireRampRGB(pk, i);
      f[i*3] = fr; f[i*3+1] = fg; f[i*3+2] = fb;
    }
    PAL_LUT[pk] = p;
    FIRE_LUT[pk] = f;
  }

  function fireRampRGB(palKey, h) {
    const v = Math.max(0, Math.min(1, h / 255));
    if (palKey !== "ega") return palRampRGB(palKey, v);
    if (v < 0.25) return [Math.round(v * 4 * 140), 0, 0];
    if (v < 0.55) { const f = (v - 0.25) / 0.30; return [140 + Math.round(f * 115), Math.round(f * 120), 0]; }
    if (v < 0.85) { const f = (v - 0.55) / 0.30; return [255, 120 + Math.round(f * 128), Math.round(f * 45)]; }
    const f = (v - 0.85) / 0.15; return [255, 248 + Math.round(f * 7), 45 + Math.round(f * 210)];
  }

  // Persistent real Doom/demoscene propagating heat buffer for Fire
  const FW = 160, FH = 96;
  const fireBuf = new Float32Array(FW * FH);

  // Persistent Game of Life grid with phosphor decay trails
  const LW = 64, LH = 36;
  let lifeAge = new Uint8Array(LW * LH);
  let lifeLastTick = -1;
  (function seedLife() {
    let s = 0x199211FE;
    for (let i = 0; i < LW * LH; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      lifeAge[i] = (s / 4294967296) < 0.28 ? 255 : 0;
    }
  })();

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }

  function tri(v) { const m = ((v % 2) + 2) % 2; return m <= 1 ? m : 2 - m; }

  function draw(mode, ctx, w, h, elapsed, palKey) {
    const t = elapsed * 0.42;

    if (mode === "fire") {
      // Seed bottom row with flickering hot embers
      for (let x = 0; x < FW; x++) {
        fireBuf[(FH - 1) * FW + x] = Math.random() < 0.90 ? 220 + Math.random() * 35 : 80 + Math.random() * 80;
        fireBuf[(FH - 2) * FW + x] = Math.random() < 0.72 ? 200 + Math.random() * 55 : fireBuf[(FH - 1) * FW + x] * 0.85;
      }
      // Propagate upward with turbulence & cooling
      for (let y = 0; y < FH - 2; y++) {
        for (let x = 0; x < FW; x++) {
          const xL = (x - 1 + FW) % FW, xR = (x + 1) % FW;
          const v = (
            fireBuf[(y + 1) * FW + xL] +
            fireBuf[(y + 1) * FW + x] +
            fireBuf[(y + 1) * FW + xR] +
            fireBuf[(y + 2) * FW + x]
          ) * 0.25;
          const cool = 1.6 + Math.random() * 3.8;
          const drift = Math.random() < 0.32 ? (Math.random() < 0.5 ? -1 : 1) : 0;
          const dst = (x + drift + FW) % FW;
          fireBuf[y * FW + dst] = Math.max(0, v - cool);
        }
      }
      const img = ensureBuf(FW, FH);
      const d = img.data;
      const lut = FIRE_LUT[palKey] || FIRE_LUT.ega;
      for (let i = 0; i < FW * FH; i++) {
        const li = Math.min(255, Math.max(0, fireBuf[i] | 0)) * 3;
        d[i*4] = lut[li]; d[i*4+1] = lut[li+1]; d[i*4+2] = lut[li+2]; d[i*4+3] = 255;
      }
      offCtx.putImageData(img, 0, 0);
      blit(ctx, w, h, true);
      return true;
    }

    if (mode === "plasma") {
      const W = 160, H = 90;
      const img = ensureBuf(W, H), d = img.data;
      const lut = PAL_LUT[palKey] || PAL_LUT.ega;
      const tm = t * 3.4;
      for (let y = 0; y < H; y++) {
        const ny = (y / H - 0.5) * 6.0;
        for (let x = 0; x < W; x++) {
          const nx = (x / W - 0.5) * 10.0;
          const v1 = Math.sin(nx * 0.85 + tm);
          const v2 = Math.sin((nx * Math.sin(tm * 0.3) + ny * Math.cos(tm * 0.25)) * 1.15);
          const cx = nx + 2.4 * Math.sin(tm * 0.35), cy = ny + 1.8 * Math.cos(tm * 0.4);
          const v3 = Math.sin(Math.sqrt(cx*cx + cy*cy + 1.0) * 1.8 - tm * 1.2);
          const v4 = Math.sin((nx + ny) * 0.6 - tm * 0.8);
          const li = Math.min(255, Math.max(0, ((0.5 + 0.5 * Math.sin((v1 + v2 + v3 + v4) * 0.9)) * 255) | 0)) * 3;
          const p = (y * W + x) * 4;
          d[p] = lut[li]; d[p+1] = lut[li+1]; d[p+2] = lut[li+2]; d[p+3] = 255;
        }
      }
      offCtx.putImageData(img, 0, 0);
      blit(ctx, w, h, true);
      return true;
    }

    if (mode === "metaballs") {
      const W = 160, H = 90;
      const img = ensureBuf(W, H), d = img.data;
      const lut = PAL_LUT[palKey] || PAL_LUT.ega;
      const bs = Array.from({ length: 6 }, (_, i) => ({
        x: 0.5 + 0.34 * Math.cos(t * (1.1 + i * 0.23) + i * 1.4),
        y: 0.5 + 0.34 * Math.sin(t * (0.95 + i * 0.21) + i * 2.1),
        r: 0.015 + (i % 2) * 0.009
      }));
      for (let y = 0; y < H; y++) {
        const ny = y / H;
        for (let x = 0; x < W; x++) {
          const nx = x / W;
          let sum = 0;
          for (let i = 0; i < 6; i++) {
            const b = bs[i];
            const dx = (nx - b.x) * 1.77, dy = ny - b.y;
            sum += b.r / Math.max(0.0025, dx*dx + dy*dy);
          }
          const p = (y * W + x) * 4;
          if (sum > 0.85) {
            const edge = Math.min(1, (sum - 0.85) * 0.62);
            const spec = sum > 2.2 ? Math.min(1, (sum - 2.2) * 0.55) : 0;
            const li = Math.min(255, ((Math.min(1, 0.25 + edge * 0.62 + spec * 0.35)) * 255) | 0) * 3;
            const add = (spec * 80) | 0;
            d[p] = Math.min(255, lut[li] + add);
            d[p+1] = Math.min(255, lut[li+1] + add);
            d[p+2] = Math.min(255, lut[li+2] + add);
          } else {
            d[p] = 0; d[p+1] = 0; d[p+2] = 0;
          }
          d[p+3] = 255;
        }
      }
      offCtx.putImageData(img, 0, 0);
      blit(ctx, w, h, true);
      return true;
    }

    if (mode === "mandelbrot" || mode === "julia") {
      const W = 192, H = 108;
      const img = ensureBuf(W, H), d = img.data;
      const lut = PAL_LUT[palKey] || PAL_LUT.ega;
      const isJulia = mode === "julia";
      const jcr = 0.7885 * Math.cos(t * 0.72), jci = 0.7885 * Math.sin(t * 0.72);
      const zoom = (t * 0.9) % 7.5;
      const scale = 2.8 / Math.pow(2.0, zoom);
      const maxIt = isJulia ? 36 : 48;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let zx, zy, cr, ci;
        if (isJulia) {
          zx = (x / W - 0.5) * 3.4; zy = (y / H - 0.5) * 1.92; cr = jcr; ci = jci;
        } else {
          zx = 0; zy = 0;
          cr = -0.743643887037 + (x / W - 0.5) * scale * 1.77;
          ci = 0.131825904205 + (y / H - 0.5) * scale;
        }
        let it = 0;
        while (zx*zx + zy*zy < 16 && it < maxIt) {
          const tmp = zx*zx - zy*zy + cr; zy = 2*zx*zy + ci; zx = tmp; it++;
        }
        const p = (y * W + x) * 4;
        if (it >= maxIt) { d[p]=d[p+1]=d[p+2]=0; }
        else {
          const smooth = it + 1 - Math.log(Math.log(Math.sqrt(zx*zx+zy*zy))) / Math.log(2);
          const v = ((smooth * 0.065 + t * 0.08) % 1 + 1) % 1;
          const li = Math.min(255, Math.max(0, (v * 255) | 0)) * 3;
          d[p]=lut[li]; d[p+1]=lut[li+1]; d[p+2]=lut[li+2];
        }
        d[p+3] = 255;
      }
      offCtx.putImageData(img, 0, 0);
      blit(ctx, w, h, true);
      return true;
    }

    if (mode === "tunnel3d") {
      const W = 160, H = 90;
      const img = ensureBuf(W, H), d = img.data;
      const lut = PAL_LUT[palKey] || PAL_LUT.ega;
      const shiftX = Math.sin(t * 0.9) * 0.14, shiftY = Math.cos(t * 0.7) * 0.12;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const dx = (x / W - 0.5 - shiftX) * 1.77;
        const dy = y / H - 0.5 - shiftY;
        const dist = Math.max(0.03, Math.hypot(dx, dy));
        const depth = 0.65 / dist + t * 3.8;
        const ang = (Math.atan2(dy, dx) / Math.PI + 1) * 4 + t * 0.6 + Math.sin(depth * 0.4) * 0.4;
        const u = Math.floor(depth * 3.5), v = Math.floor(ang * 2.0);
        const checker = ((u + v) & 1) === 0;
        const fog = Math.min(1, dist * 2.9);
        const li = Math.min(255, Math.max(0, ((checker ? 0.855 : 0.098) * fog * 255) | 0)) * 3;
        const p = (y * W + x) * 4;
        d[p]=lut[li]; d[p+1]=lut[li+1]; d[p+2]=lut[li+2]; d[p+3]=255;
      }
      offCtx.putImageData(img, 0, 0);
      blit(ctx, w, h, true);
      return true;
    }

    if (mode === "tvstatic") {
      const W = 320, H = 180;
      const img = ensureBuf(W, H), d = img.data;
      const lut = PAL_LUT[palKey] || PAL_LUT.ega;
      const barY = ((t * 0.85) % 1) * H;
      for (let y = 0; y < H; y++) {
        const distBar = Math.abs(y - barY);
        const hum = distBar < 14 ? 0.38 + (distBar / 14) * 0.62 : 1.0;
        for (let x = 0; x < W; x++) {
          const n = Math.random();
          const lum = (n * n * 0.45 + n * 0.55) * hum;
          const li = Math.min(255, Math.max(0, (lum * 255) | 0)) * 3;
          const p = (y * W + x) * 4;
          d[p]=lut[li]; d[p+1]=lut[li+1]; d[p+2]=lut[li+2]; d[p+3]=255;
        }
      }
      offCtx.putImageData(img, 0, 0);
      blit(ctx, w, h, false);
      return true;
    }

    if (mode === "life") {
      const stepIdx = Math.floor(t * 14);
      if (stepIdx !== lifeLastTick) {
        lifeLastTick = stepIdx;
        const next = new Uint8Array(LW * LH);
        let aliveCount = 0;
        for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
          let n = 0;
          for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) {
            if (lifeAge[((y + dy + LH) % LH) * LW + ((x + dx + LW) % LW)] === 255) n++;
          }
          const idx = y * LW + x;
          const alive = lifeAge[idx] === 255;
          if (n === 3 || (alive && n === 2)) { next[idx] = 255; aliveCount++; }
          else if (lifeAge[idx] > 18) next[idx] = Math.max(0, lifeAge[idx] - 24);
        }
        if (aliveCount < 45) {
          for (let i = 0; i < 240; i++) next[Math.floor(Math.random() * LW * LH)] = 255;
        }
        lifeAge = next;
      }
      const cw = w / LW, ch = h / LH;
      for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) {
        const a = lifeAge[y * LW + x];
        if (a <= 0) continue;
        const [r, g, b] = palRampRGB(palKey, a === 255 ? 0.98 : (a / 255) * 0.55);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.fillRect(x * cw + 1, y * ch + 1, Math.max(1, cw - 2), Math.max(1, ch - 2));
      }
      return true;
    }

    if (mode === "bounceball") {
      // Authentic 1984/1991 Amiga Boing! perspective room + cast shadow + tilted checkered sphere
      const wallCol = palKey === "ega" ? "#b832d8" : `rgb(${palRampRGB(palKey, 0.55).join(",")})`;
      ctx.fillStyle = palKey === "ega" ? "#1e1a24" : "#050505";
      ctx.fillRect(0, 0, w, h);

      // Perspective wireframe back wall + floor grid
      const insetX = w * 0.14, insetY = h * 0.12;
      ctx.strokeStyle = wallCol;
      ctx.lineWidth = Math.max(1.2, Math.min(w, h) * 0.0025);
      ctx.beginPath();
      const nx = 10, ny = 7;
      for (let i = 0; i <= nx; i++) {
        const u = i / nx;
        const bx = insetX + u * (w - insetX * 2);
        const fx = u * w;
        ctx.moveTo(bx, insetY); ctx.lineTo(bx, h - insetY);
        ctx.lineTo(fx, h);
      }
      for (let j = 0; j <= ny; j++) {
        const v = j / ny;
        const by = insetY + v * (h - insetY * 2);
        ctx.moveTo(insetX, by); ctx.lineTo(w - insetX, by);
      }
      for (let k = 1; k <= 4; k++) {
        const f = k / 4, yy = (h - insetY) + f * insetY;
        const lx = insetX * (1 - f), rx = w - insetX * (1 - f);
        ctx.moveTo(lx, yy); ctx.lineTo(rx, yy);
      }
      ctx.stroke();

      // Ball trajectory & cast wall shadow
      const R = Math.min(w, h) * 0.185;
      const bx = w * 0.22 + tri(t * 0.52) * (w * 0.56);
      const bounce = Math.abs(Math.sin(t * 2.5));
      const by = (h - insetY * 0.9 - R) - bounce * (h * 0.44);

      ctx.fillStyle = "rgba(0,0,0,0.42)";
      ctx.beginPath();
      ctx.ellipse(bx + R * 0.36, by + R * 0.14, R * 0.96, R * 0.98, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tilted spinning red/white checkered sphere
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(-0.28);
      const rot = t * 4.2;
      const lats = 8, lons = 16;
      for (let la = 0; la < lats; la++) {
        const p0 = -Math.PI/2 + la / lats * Math.PI;
        const p1 = -Math.PI/2 + (la + 1) / lats * Math.PI;
        for (let lo = 0; lo < lons; lo++) {
          const l0 = lo / lons * Math.PI * 2 + rot;
          const l1 = (lo + 1) / lons * Math.PI * 2 + rot;
          const pm = (p0 + p1) * 0.5, lm = (l0 + l1) * 0.5;
          const zm = Math.cos(pm) * Math.sin(lm);
          if (zm < -0.1) continue;
          const xm = Math.cos(pm) * Math.cos(lm), ym = Math.sin(pm);
          const diff = Math.max(0.28, xm * -0.35 + ym * -0.5 + zm * 0.85);
          const isRed = ((la + lo) & 1) === 0;
          if (palKey === "ega") {
            ctx.fillStyle = isRed
              ? `rgb(${Math.round(240*diff)},${Math.round(32*diff)},${Math.round(24*diff)})`
              : `rgb(${Math.round(248*diff)},${Math.round(248*diff)},${Math.round(252*diff)})`;
          } else {
            const [r, g, b] = palRampRGB(palKey, isRed ? diff * 0.98 : diff * 0.42);
            ctx.fillStyle = `rgb(${r},${g},${b})`;
          }
          ctx.beginPath();
          ctx.moveTo(Math.cos(p0)*Math.cos(l0)*R, Math.sin(p0)*R);
          ctx.lineTo(Math.cos(p0)*Math.cos(l1)*R, Math.sin(p0)*R);
          ctx.lineTo(Math.cos(p1)*Math.cos(l1)*R, Math.sin(p1)*R);
          ctx.lineTo(Math.cos(p1)*Math.cos(l0)*R, Math.sin(p1)*R);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
      return true;
    }

    if (mode === "fishtank") {
      // Rich underwater aquarium with caustic light shafts, coral/gravel bed, detailed striped fish, rim-lit bubbles
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      if (palKey === "ega") {
        bgGrad.addColorStop(0, "#0a3f66"); bgGrad.addColorStop(0.55, "#06223c"); bgGrad.addColorStop(1, "#02111f");
      } else {
        const [r1,g1,b1] = palRampRGB(palKey, 0.28);
        bgGrad.addColorStop(0, `rgb(${r1},${g1},${b1})`); bgGrad.addColorStop(1, "#000");
      }
      ctx.fillStyle = bgGrad; ctx.fillRect(0, 0, w, h);

      // Animated caustic light shafts from top surface
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const sx = w * (0.08 + i * 0.17) + Math.sin(t * 0.9 + i * 1.3) * w * 0.05;
        const grad = ctx.createLinearGradient(sx, 0, sx - w * 0.06, h * 0.85);
        grad.addColorStop(0, palKey === "ega" ? "rgba(150,235,255,0.16)" : "rgba(255,255,255,0.08)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(sx - 24, 0); ctx.lineTo(sx + 28, 0);
        ctx.lineTo(sx + 90, h * 0.9); ctx.lineTo(sx - 90, h * 0.9);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();

      // Gravel bed + rocks
      const r = rng(0xF1541991);
      ctx.fillStyle = palKey === "ega" ? "#5a492e" : `rgb(${palRampRGB(palKey, 0.22).join(",")})`;
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 24) ctx.lineTo(x, h * 0.88 + Math.sin(x * 0.015) * 10);
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();

      // Swaying translucent kelp
      for (let i = 0; i < 11; i++) {
        const kx = (0.05 + i / 11 * 0.90) * w, kh = h * (0.20 + r() * 0.30);
        ctx.strokeStyle = palKey === "ega" ? "rgba(38,162,72,0.78)" : `rgba(${palRampRGB(palKey, 0.55).join(",")},0.7)`;
        ctx.lineWidth = 6 + r() * 4; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(kx, h * 0.91);
        for (let s = 1; s <= 10; s++) {
          const f = s / 10;
          ctx.lineTo(kx + Math.sin(t * 2.1 + i * 1.1 + f * 3.8) * 20 * f, h * 0.91 - kh * f);
        }
        ctx.stroke();
      }

      // Detailed striped fish silhouettes with fins & eyes
      const fishCols = [
        ["#ff7f11", "#ffffff"], ["#ffd633", "#222222"], ["#33c4ff", "#0a4c8a"],
        ["#ff4f79", "#ffe28a"], ["#55ee77", "#145530"], ["#c66bff", "#ffffff"]
      ];
      for (let i = 0; i < 9; i++) {
        const dir = i % 2 === 0 ? 1 : -1;
        const spd = 0.08 + r() * 0.09;
        const rx = ((t * spd * 3.2 + r() * 10) % 1.32) - 0.16;
        const fx = (dir > 0 ? rx : 1 - rx) * w;
        const fy = (0.14 + r() * 0.62) * h + Math.sin(t * 2.2 + i * 1.9) * 14;
        const s = 18 + r() * 24;
        const wag = Math.sin(t * 9.0 + i * 2.3) * 0.22;
        const [bodyCol, stripeCol] = palKey === "ega" ? fishCols[i % fishCols.length] : [`rgb(${palRampRGB(palKey, 0.85).join(",")})`, "#111"];

        ctx.save();
        ctx.translate(fx, fy);
        ctx.scale(dir, 1);
        // Tail fin
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.moveTo(-s * 0.78, 0);
        ctx.quadraticCurveTo(-s * 1.35, -s * (0.58 + wag), -s * 1.55, -s * (0.48 + wag));
        ctx.quadraticCurveTo(-s * 1.25, wag * s, -s * 1.55, s * (0.48 - wag));
        ctx.quadraticCurveTo(-s * 1.35, s * (0.58 - wag), -s * 0.78, 0);
        ctx.fill();
        // Dorsal & ventral fins
        ctx.beginPath();
        ctx.moveTo(-s * 0.35, -s * 0.40); ctx.quadraticCurveTo(0, -s * 0.92, s * 0.38, -s * 0.42); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-s * 0.25, s * 0.38); ctx.quadraticCurveTo(0, s * 0.72, s * 0.22, s * 0.40); ctx.fill();
        // Body
        ctx.beginPath();
        ctx.ellipse(0, 0, s, s * 0.50, 0, 0, Math.PI * 2);
        ctx.fill();
        // Accent stripes
        ctx.save(); ctx.clip();
        ctx.fillStyle = stripeCol;
        ctx.fillRect(-s * 0.32, -s, s * 0.17, s * 2);
        ctx.fillRect(s * 0.14, -s, s * 0.15, s * 2);
        ctx.restore();
        // Gloss highlight & eye
        ctx.fillStyle = "rgba(255,255,255,0.22)";
        ctx.beginPath(); ctx.ellipse(s * 0.05, -s * 0.22, s * 0.55, s * 0.14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(s * 0.52, -s * 0.10, s * 0.13, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#000"; ctx.beginPath(); ctx.arc(s * 0.55, -s * 0.10, s * 0.07, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Glossy rim-lit bubbles
      for (let i = 0; i < 24; i++) {
        const bx = (r() * 0.92 + 0.04) * w + Math.sin(t * 2.5 + i) * 10;
        const by = (1 - ((t * (0.28 + r() * 0.22) + r()) % 1)) * h * 0.88;
        const br = 3 + r() * 8;
        ctx.strokeStyle = "rgba(210,245,255,0.65)"; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.55)";
        ctx.beginPath(); ctx.arc(bx - br * 0.32, by - br * 0.32, br * 0.26, 0, Math.PI * 2); ctx.fill();
      }
      return true;
    }

    if (mode === "bezier") {
      // Authentic Windows 98 smooth closed-loop Bézier ribbon with tight echoing lines
      const echoes = 18;
      for (let g = 0; g < 2; g++) {
        const hueBase = (t * 24 + g * 180) % 360;
        for (let i = echoes - 1; i >= 0; i--) {
          const st = t * 0.55 - i * 0.022 + g * 3.1;
          const pt = (k) => [
            tri(Math.sin(st * (1.05 + k * 0.29) + k * 1.1) * 0.45 + st * (0.18 + k * 0.05)) * (w - 30) + 15,
            tri(Math.cos(st * (0.92 + k * 0.33) + k * 1.8) * 0.45 + st * (0.21 - k * 0.04)) * (h - 30) + 15
          ];
          const [x0,y0] = pt(0.2), [x1,y1] = pt(1.1), [x2,y2] = pt(2.0), [x3,y3] = pt(2.9);
          const fade = 1 - i / echoes;
          ctx.strokeStyle = palKey === "ega"
            ? `hsla(${(hueBase + i * 2) % 360}, 92%, 62%, ${0.15 + fade * 0.85})`
            : `rgba(${palRampRGB(palKey, 0.3 + fade * 0.7).join(",")}, ${0.18 + fade * 0.82})`;
          ctx.lineWidth = i === 0 ? 1.8 : 1.1;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.bezierCurveTo(x1, y1, x2, y2, x3, y3);
          ctx.bezierCurveTo(w - x1, h - y1, w - x2, h - y2, x0, y0);
          ctx.stroke();
        }
      }
      return true;
    }

    if (mode === "radar") {
      // Authentic phosphor radar sweep wedge with tick ring + bright persistence blips
      const cx = w * 0.5, cy = h * 0.5, R = Math.min(w, h) * 0.44;
      const baseRGB = palKey === "ega" ? [60, 255, 110] : palRampRGB(palKey, 0.9);
      const col = (a) => `rgba(${baseRGB[0]},${baseRGB[1]},${baseRGB[2]},${a})`;

      ctx.strokeStyle = col(0.28); ctx.lineWidth = 1.4;
      for (let k = 1; k <= 4; k++) { ctx.beginPath(); ctx.arc(cx, cy, R * k * 0.25, 0, Math.PI * 2); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
      for (let deg = 0; deg < 360; deg += 10) {
        const a = deg * Math.PI / 180;
        const inner = deg % 30 === 0 ? R * 0.94 : R * 0.97;
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a)*inner, cy + Math.sin(a)*inner); ctx.lineTo(cx + Math.cos(a)*R, cy + Math.sin(a)*R); ctx.stroke();
      }
      const sweep = (t * 2.1) % (Math.PI * 2);
      for (let s = 0; s < 42; s++) {
        const a0 = sweep - s * 0.025, a1 = a0 - 0.028;
        ctx.fillStyle = col((1 - s / 42) * (1 - s / 42) * 0.32);
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a1, a0); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = col(0.95); ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep)*R, cy + Math.sin(sweep)*R); ctx.stroke();

      const r = rng(0x2AD41996);
      for (let i = 0; i < 11; i++) {
        const ba = r() * Math.PI * 2, br = R * (0.16 + r() * 0.78);
        let diff = sweep - ba; while (diff < 0) diff += Math.PI * 2;
        const alpha = Math.max(0.05, Math.pow(1 - diff / (Math.PI * 2), 2.2));
        const bx = cx + Math.cos(ba) * br, by = cy + Math.sin(ba) * br;
        ctx.fillStyle = col(alpha * 0.38); ctx.beginPath(); ctx.arc(bx, by, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = col(alpha); ctx.beginPath(); ctx.arc(bx, by, 3.8, 0, Math.PI * 2); ctx.fill();
      }
      return true;
    }

    if (mode === "cityskyline") {
      // Rich atmospheric twilight city skyline with glowing moon, bridges, lit offices & blinking beacons
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      if (palKey === "ega") { sky.addColorStop(0, "#05071c"); sky.addColorStop(0.62, "#131b3d"); sky.addColorStop(1, "#2a1e42"); }
      else { const [r1,g1,b1] = palRampRGB(palKey, 0.16); sky.addColorStop(0, "#000"); sky.addColorStop(1, `rgb(${r1},${g1},${b1})`); }
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

      const sr = rng(0xC1711995);
      for (let i = 0; i < 110; i++) {
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * (1.2 + sr() * 2.5) + i));
        ctx.fillStyle = `rgba(255,255,245,${tw * 0.85})`;
        ctx.fillRect(sr() * w, sr() * h * 0.56, sr() > 0.8 ? 2.2 : 1.4, sr() > 0.8 ? 2.2 : 1.4);
      }
      const mx = w * 0.78, my = h * 0.19, mr = Math.min(w, h) * 0.068;
      const mg = ctx.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 2.8);
      mg.addColorStop(0, "rgba(255,248,210,0.42)"); mg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, mr * 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = palKey === "ega" ? "#fff6d6" : `rgb(${palRampRGB(palKey, 0.95).join(",")})`;
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();

      for (let ly = 0; ly < 3; ly++) {
        const cnt = 12 + ly * 4;
        const speed = ly === 0 ? 0.18 : (ly === 1 ? 0.42 : 0.85);
        const sc = (t * speed) % 1;
        const bw = w / (cnt - 2);
        const r = rng(0x9900 + ly * 131);
        for (let i = 0; i < cnt; i++) {
          const bh = h * ((ly === 0 ? 0.24 : ly === 1 ? 0.18 : 0.13) + r() * (0.34 - ly * 0.04));
          const x = (i - sc) * bw, y = h - bh;
          ctx.fillStyle = palKey === "ega" ? (ly === 0 ? "#0e1226" : ly === 1 ? "#090c1a" : "#04050a") : "#050505";
          ctx.fillRect(x, y, bw + 1.5, bh);
          if (ly >= 1) {
            const winCol = palKey === "ega" ? "rgba(255,222,125,0.82)" : `rgba(${palRampRGB(palKey, 0.85).join(",")},0.78)`;
            ctx.fillStyle = winCol;
            for (let wy = y + 10; wy < h - 18; wy += 12) for (let wx = x + 7; wx < x + bw - 10; wx += 10) {
              if (((Math.floor(wx * 3 + wy * 7 + i * 13)) % 5) > 1) ctx.fillRect(wx, wy, 5, 6);
            }
          }
          // Rooftop antenna + blinking aviation beacon
          if (ly === 2 && i % 4 === 0) {
            ctx.strokeStyle = "#444"; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.moveTo(x + bw * 0.5, y); ctx.lineTo(x + bw * 0.5, y - 22); ctx.stroke();
            if (Math.sin(t * 4.5 + i) > 0.2) {
              ctx.fillStyle = palKey === "ega" ? "#ff3322" : `rgb(${palRampRGB(palKey, 1).join(",")})`;
              ctx.beginPath(); ctx.arc(x + bw * 0.5, y - 22, 3, 0, Math.PI * 2); ctx.fill();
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

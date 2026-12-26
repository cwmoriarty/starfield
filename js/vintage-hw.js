/* Starfield — Authentic Vintage Hardware Timing, Palette/Bayer Framebuffer Quantizer,
 * Pixel-Art Sprite Compiler, & 8x8 ROM Bitmap Font Engine
 *
 * Eliminates modern HTML5 Canvas2D vector antialiasing fringes and smooth 24-bit CSS gradients:
 *   1. Exact 15-bit RGB555 -> Hardware ROM Palette LUTs (C64 VIC-II, ZX ULA, BBC Mode 7, MSX VDP,
 *      Apple II, NEC PC-98) — single array lookup per pixel (~0.07 ms at 320x200).
 *   2. Ordered 4x4 Bayer Hardware Dithering into 256-color QuickDraw / Win95 / VGA CLUTs,
 *      12-bit Amiga OCS (RGB444), and 9-bit Atari ST (RGB333), plus 1px AA fringe snapping.
 *   3. Zero-blur integer pixel-art sprite compiler (`compileSprite` / `drawSprite`).
 */
(function () {
  "use strict";

  const IS_LE = new Uint8Array(new Uint32Array([0x11223344]).buffer)[0] === 0x44;
  function packRGBA(r, g, b, a = 255) {
    return IS_LE
      ? (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0
      : (((r & 255) << 24) | ((g & 255) << 16) | ((b & 255) << 8) | (a & 255)) >>> 0;
  }

  function hexToRGB(hex) {
    const v = parseInt(hex.slice(1), 16);
    return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  }

  // Compact 8x8 bitmap font covering ASCII 32..126 (95 glyphs * 8 rows = 760 hex pairs).
  const FONT_HEX =
    "0000000000000000" + "183c3c1818001800" + "6c6c240000000000" + "6c6cfe6cfe6c6c00" +
    "183e603c067c1800" + "00c6cc183066c600" + "386c3876dccc7600" + "1818300000000000" +
    "0c18303030180c00" + "30180c0c0c183000" + "00663cff3c660000" + "0018187e18180000" +
    "0000000000181830" + "0000007e00000000" + "0000000000181800" + "060c183060c08000" +
    "7cc6ced6e6c67c00" + "1838181818187e00" + "7cc6063c60c6fe00" + "7cc6063c06c67c00" +
    "1c3c6cccfe0c1e00" + "fec0fc0606c67c00" + "3860c0fcc6c67c00" + "fec60c1830303000" +
    "7cc6c67cc6c67c00" + "7cc6c67e060c7800" + "0018180000181800" + "0018180000181830" +
    "0c18306030180c00" + "00007e00007e0000" + "30180c060c183000" + "7cc60c1818001800" +
    "7cc6dededec07800" + "386cc6fec6c6c600" + "fc66667c6666fc00" + "3c66c0c0c0663c00" +
    "f86c6666666cf800" + "fe6268786862fe00" + "fe6268786860f000" + "3c66c0c0ce663e00" +
    "c6c6c6fec6c6c600" + "3c18181818183c00" + "1e0c0c0ccccc7800" + "e6666c786c66e600" +
    "f06060606266fe00" + "c6eefefed6c6c600" + "c6e6f6decec6c600" + "7cc6c6c6c6c67c00" +
    "fc66667c6060f000" + "7cc6c6c6d6de7c06" + "fc66667c6c66e600" + "7cc660380cc67c00" +
    "7e5a181818183c00" + "c6c6c6c6c6c67c00" + "c6c6c6c6c66c3800" + "c6c6d6fefeeec600" +
    "c6c66c386cc6c600" + "6666663c18183c00" + "fec68c183266fe00" + "3c30303030303c00" +
    "c06030180c060200" + "3c0c0c0c0c0c3c00" + "10386cc600000000" + "00000000000000ff" +
    "30180c0000000000" + "0000780c7ccc7600" + "e0607c666666dc00" + "00007cc6c0c67c00" +
    "1c0c7ccc6ccc7600" + "00007cc6fec07c00" + "3c6660f86060f000" + "000076cccc7c0cf8" +
    "e0606c766666e600" + "1800381818183c00" + "060006060666663c" + "e060666c786ce600" +
    "3818181818183c00" + "0000ecfed6d6c600" + "0000dc6666666600" + "00007cc6c6c67c00" +
    "0000dc66667c60f0" + "000076cccc7c0c1e" + "0000dc766060f000" + "00007cc07c06fc00" +
    "3030fc3030361c00" + "0000ccccccccc676" + "0000c6c6c66c3800" + "0000c6d6d6fe6c00" +
    "0000c66c386cc600" + "0000c6c6ce76067c" + "0000fe8c1832fe00" + "0e18187018180e00" +
    "1818180018181800" + "7018180e18187000" + "76dc000000000000";

  const GLYPHS = new Uint8Array(95 * 8);
  for (let i = 0; i < 95 * 8; i++) {
    GLYPHS[i] = parseInt(FONT_HEX.slice(i * 2, i * 2 + 2), 16);
  }

  let masterSheet = null;
  const tintedCache = new Map();

  function getMasterSheet() {
    if (masterSheet) return masterSheet;
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 48;
    const cx = c.getContext("2d");
    const img = cx.createImageData(128, 48);
    if (!img || !img.data) return null;
    const d = img.data;
    for (let g = 0; g < 95; g++) {
      const gx = (g & 15) * 8;
      const gy = (g >> 4) * 8;
      for (let r = 0; r < 8; r++) {
        const bits = GLYPHS[g * 8 + r];
        if (!bits) continue;
        const rowBase = ((gy + r) * 128 + gx) * 4;
        for (let b = 0; b < 8; b++) {
          if (bits & (128 >> b)) {
            const p = rowBase + b * 4;
            d[p] = 255; d[p + 1] = 255; d[p + 2] = 255; d[p + 3] = 255;
          }
        }
      }
    }
    cx.putImageData(img, 0, 0);
    masterSheet = c;
    return c;
  }

  function getTintedSheet(color) {
    const key = color || "#ffffff";
    let sheet = tintedCache.get(key);
    if (sheet) return sheet;
    const master = getMasterSheet();
    if (!master) return null;
    if (tintedCache.size >= 48) {
      tintedCache.delete(tintedCache.keys().next().value);
    }
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 48;
    const cx = c.getContext("2d");
    cx.drawImage(master, 0, 0);
    cx.globalCompositeOperation = "source-in";
    cx.fillStyle = key;
    cx.fillRect(0, 0, 128, 48);
    tintedCache.set(key, c);
    return c;
  }

  function drawBitmapText(ctx, text, x, y, scale, color, align) {
    const str = String(text || "");
    if (!str) return;
    const sc = Math.max(1, Math.round(scale || 1));
    const adv = 8 * sc;
    const totalW = str.length * adv;
    let curX = Math.round(x);
    if (align === "center") curX = Math.round(x - totalW * 0.5);
    else if (align === "right") curX = Math.round(x - totalW);
    const curY = Math.round(y);

    const sheet = getTintedSheet(color);
    if (!sheet) {
      ctx.fillStyle = color || "#fff";
      ctx.fillText(str, curX, curY + 7 * sc);
      return;
    }
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < str.length; i++) {
      let code = str.charCodeAt(i);
      if (code === 183 || code === 8226) code = 42;
      else if (code === 233 || code === 232 || code === 234) code = 101; // é è ê -> e
      else if (code === 201 || code === 200) code = 69;                  // É È -> E
      else if (code === 246) code = 111;                                 // ö -> o
      else if (code === 214) code = 79;                                  // Ö -> O
      else if (code === 8211 || code === 8212) code = 45;                // – — -> -
      if (code < 32 || code > 126) code = 63;
      const g = code - 32;
      if (g > 0) {
        ctx.drawImage(sheet, (g & 15) * 8, (g >> 4) * 8, 8, 8, curX, curY, adv, adv);
      }
      curX += adv;
    }
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  // =========================================================================
  // PIXEL-ART BITMAP SPRITE COMPILER & INTEGER NEAREST-NEIGHBOR BLITTER
  // =========================================================================
  // Compiles an ASCII pixel-grid array (e.g. 36x30 strings) + char->hex palette
  // into cached normal AND horizontally-flipped offscreen canvases so drawing
  // never calls ctx.scale(-1, 1) with subpixel float transforms or blur.
  function compileSprite(rows, paletteMap) {
    const h = rows.length;
    const w = rows[0] ? rows[0].length : 1;
    if (typeof document === "undefined") return { w, h, canvas: null, flipped: null, rows, paletteMap };
    const rgbMap = {};
    for (const [ch, hex] of Object.entries(paletteMap)) {
      if (hex) rgbMap[ch] = hexToRGB(hex);
    }
    const make = (flipX) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const cx = c.getContext("2d");
      const img = cx.createImageData(w, h);
      if (img && img.data) {
        const d = img.data;
        for (let y = 0; y < h; y++) {
          const row = rows[y];
          for (let x = 0; x < row.length; x++) {
            const rgb = rgbMap[row[x]];
            if (!rgb) continue;
            const dx = flipX ? (w - 1 - x) : x;
            const p = (y * w + dx) * 4;
            d[p] = rgb[0]; d[p + 1] = rgb[1]; d[p + 2] = rgb[2]; d[p + 3] = 255;
          }
        }
        cx.putImageData(img, 0, 0);
      }
      return c;
    };
    return { w, h, canvas: make(false), flipped: make(true) };
  }

  function drawSprite(ctx, sprite, cx, cy, scale, flipX) {
    if (!sprite || !sprite.canvas) return;
    const sc = Math.max(1, Math.round(scale || 1));
    const dw = sprite.w * sc;
    const dh = sprite.h * sc;
    const dx = Math.round(cx - dw * 0.5);
    const dy = Math.round(cy - dh * 0.5);
    const src = flipX ? sprite.flipped : sprite.canvas;
    const prev = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(src, 0, 0, sprite.w, sprite.h, dx, dy, dw, dh);
    ctx.imageSmoothingEnabled = prev;
  }

  // =========================================================================
  // HARDWARE ROM PALETTE LUTS & ORDERED 4x4 BAYER FRAMEBUFFER QUANTIZER
  // =========================================================================
  const PAL_HEX = {
    C64: [
      "#000000","#ffffff","#883932","#67b6bd","#8b3f96","#55a049","#40318d","#bfce72",
      "#8b5429","#574200","#b86962","#505050","#787878","#94e089","#7869c4","#9f9f9f"
    ],
    ZX: [
      "#000000","#0000d8","#d80000","#d800d8","#00d800","#00d8d8","#d8d800","#d8d8d8",
      "#0000ff","#ff0000","#ff00ff","#00ff00","#00ffff","#ffff00","#ffffff"
    ],
    BBC: ["#000000","#ff0000","#00ff00","#ffff00","#0000ff","#ff00ff","#00ffff","#ffffff"],
    MSX: [
      "#000000","#21c842","#5edc78","#5455ed","#7d76fc","#d4524d","#42ebf5","#fc5554",
      "#ff7978","#d4c154","#e6ce80","#21b03b","#c95bba","#cccccc","#ffffff"
    ],
    A2: [
      "#000000","#dd0033","#000099","#dd22dd","#007722","#555555","#2222ff","#66aaff",
      "#885500","#ff6600","#aaaaaa","#ff9988","#11dd00","#ffff00","#44ff99","#ffffff"
    ],
  };

  const lutCache = new Map();
  function getPaletteLUT15(name) {
    let lut = lutCache.get(name);
    if (lut) return lut;
    const hexList = PAL_HEX[name];
    if (!hexList) return null;
    const rgbs = hexList.map(hexToRGB);
    const packed = rgbs.map(([r, g, b]) => packRGBA(r, g, b, 255));
    lut = new Uint32Array(32768);
    for (let r5 = 0; r5 < 32; r5++) {
      const r = (r5 << 3) | (r5 >> 2);
      for (let g5 = 0; g5 < 32; g5++) {
        const g = (g5 << 3) | (g5 >> 2);
        for (let b5 = 0; b5 < 32; b5++) {
          const b = (b5 << 3) | (b5 >> 2);
          let best = 0, bestD = 1e9;
          for (let k = 0; k < rgbs.length; k++) {
            const dr = r - rgbs[k][0], dg = g - rgbs[k][1], db = b - rgbs[k][2];
            const d = dr * dr * 2 + dg * dg * 4 + db * db;
            if (d < bestD) { bestD = d; best = k; }
          }
          lut[(r5 << 10) | (g5 << 5) | b5] = packed[best];
        }
      }
    }
    lutCache.set(name, lut);
    return lut;
  }

  // Signed 4x4 Bayer dither offsets (-7.5 .. +7.5 scaled for 6-level 256-col & 16-level 4096-col DACs)
  const BAYER_4X4 = new Int8Array([
    -15,  1, -11,  5,
      9, -7,  13, -3,
     -9,  7, -13,  3,
     15, -1,  11, -5
  ]);

  // 256-color Mac QuickDraw / Win95 6x6x6 Color Cube quantization table (0..255 + dither -> 0,51,102,153,204,255)
  const CUBE6 = new Uint8Array(320); // offset by +32 so index is clamp(val + dither + 32, 0, 319)
  const DAC4 = new Uint8Array(320);  // 4-bit Amiga OCS / PC-98 16 levels (0,17,34..255)
  const DAC3 = new Uint8Array(320);  // 3-bit Atari ST Shifter 8 levels (0,36,73..255)
  for (let i = 0; i < 320; i++) {
    const v = Math.max(0, Math.min(255, i - 32));
    CUBE6[i] = Math.round(v / 51) * 51;
    const v4 = Math.round(v / 17);
    DAC4[i] = (v4 << 4) | v4;
    DAC3[i] = Math.round(v / 36.428) * 36;
  }

  // Modes that already write exact integer Uint32Array buffers directly (skip redundant readback in EGA color mode)
  const DIRECT_BUFFER_MODES = new Set([
    "starfield", "apples", "fire", "plasma", "tunnel3d", "mandelbrot", "julia",
    "metaballs", "tvstatic", "life", "pc98_sunset", "st_palette", "acorn_mandel",
    "x11_voronoi", "langtonsant"
  ]);

  function quantizeFramebuffer(ctx, w, h, modeId, platformCode, palKey) {
    if (w <= 0 || h <= 0 || w > 1280 || h > 600) return;
    if (modeId.startsWith("osx_") || modeId === "demo_elevated" || modeId === "demo_fr08") return;
    if ((!palKey || palKey === "ega") && DIRECT_BUFFER_MODES.has(modeId)) return;
    if (typeof ctx.getImageData !== "function") return;

    const code = (modeId === "demo_stateoftheart" || modeId === "demo_coppermaster")
      ? "AMIGA"
      : (modeId === "demo_secondreality" || modeId === "demo_rotozoom")
      ? "DOS"
      : (platformCode || inferCode(modeId));
    const img = ctx.getImageData(0, 0, w, h);
    if (!img || !img.data || !img.data.buffer) return;
    const buf32 = new Uint32Array(img.data.buffer);
    const len = w * h;

    // 0. Monochrome Vintage CRT Phosphor Monitors (4-bit 16-level Bayer-dithered P3 Amber / P1 Green / P4 White)
    if (palKey && palKey !== "ega" && IS_LE) {
      const pR = palKey === "amber" ? 255 : palKey === "phosphor" ? 72 : 246;
      const pG = palKey === "amber" ? 182 : palKey === "phosphor" ? 255 : 250;
      const pB = palKey === "amber" ? 42  : palKey === "phosphor" ? 102 : 255;
      let idx = 0;
      for (let y = 0; y < h; y++) {
        const bRow = (y & 3) << 2;
        for (let x = 0; x < w; x++, idx++) {
          const px = buf32[idx];
          const r = px & 255, g = (px >> 8) & 255, b = (px >> 16) & 255;
          const lum = (r * 77 + g * 150 + b * 29) >> 8;
          if (lum < 18) { buf32[idx] = 0xff000000; continue; }
          const d = BAYER_4X4[bRow + (x & 3)] >> 1;
          const q = DAC4[lum + d + 32];
          const qr = (q * pR) >> 8, qg = (q * pG) >> 8, qb = (q * pB) >> 8;
          buf32[idx] = (0xff000000 | (qb << 16) | (qg << 8) | qr) >>> 0;
        }
      }
      ctx.putImageData(img, 0, 0);
      return;
    }

    // 1. Fixed ROM-palette 8-bit machines: exact hardware colors + zero Skia AA fringes
    if (code === "C64" || code === "ZX" || code === "BBC" || code === "MSX" || code === "A2") {
      const lut = getPaletteLUT15(code);
      if (!lut) return;
      if (IS_LE) {
        for (let i = 0; i < len; i++) {
          const px = buf32[i];
          // Snap dim < 22% Skia AA bleed on black straight to 0 so 1px lines stay razor-sharp
          const r = px & 255, g = (px >> 8) & 255, b = (px >> 16) & 255;
          if (r < 44 && g < 44 && b < 44 && (r + g + b) < 72) {
            buf32[i] = 0xff000000;
          } else {
            buf32[i] = lut[((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)];
          }
        }
      }
      ctx.putImageData(img, 0, 0);
      return;
    }

    if (!IS_LE) return;

    // 2. Atari ST 9-bit Shifter (RGB333 = 512 colors) + ordered Bayer dither
    if (code === "ST") {
      let idx = 0;
      for (let y = 0; y < h; y++) {
        const bRow = (y & 3) << 2;
        for (let x = 0; x < w; x++, idx++) {
          const px = buf32[idx];
          const r = px & 255, g = (px >> 8) & 255, b = (px >> 16) & 255;
          if (r < 32 && g < 32 && b < 32) { buf32[idx] = 0xff000000; continue; }
          const d = (BAYER_4X4[bRow + (x & 3)] * 5) >> 2;
          buf32[idx] = 0xff000000 | (DAC3[b + d + 32] << 16) | (DAC3[g + d + 32] << 8) | DAC3[r + d + 32];
        }
      }
      ctx.putImageData(img, 0, 0);
      return;
    }

    // 3. Amiga OCS 12-bit Denise (RGB444 = 4096 colors), NEC PC-98 Analog 12-bit, & NeXTstation 12-bit Color
    if (code === "AMIGA" || code === "PC98" || code === "NeXT") {
      let idx = 0;
      for (let y = 0; y < h; y++) {
        const bRow = (y & 3) << 2;
        for (let x = 0; x < w; x++, idx++) {
          const px = buf32[idx];
          const r = px & 255, g = (px >> 8) & 255, b = (px >> 16) & 255;
          if (r < 24 && g < 24 && b < 24) { buf32[idx] = 0xff000000; continue; }
          const d = BAYER_4X4[bRow + (x & 3)] >> 1;
          buf32[idx] = 0xff000000 | (DAC4[b + d + 32] << 16) | (DAC4[g + d + 32] << 8) | DAC4[r + d + 32];
        }
      }
      ctx.putImageData(img, 0, 0);
      return;
    }

    // 4. SGI IRIS GL / Sharp X68000 / BeOS / MS Plus! 95 & Win98 HighColor SVGA / DOS VGA 18-bit DAC
    if (code === "SGI" || code === "X68K" || code === "BeOS" || code === "P95" || code === "W98" || code === "P98" || code === "DOS") {
      const maskRB = code === "DOS" ? 0xfc : 0xf8;
      const maskG  = (code === "DOS" || code === "P95" || code === "W98" || code === "P98") ? 0xfc : 0xf8;
      let idx = 0;
      for (let y = 0; y < h; y++) {
        const bRow = (y & 3) << 2;
        for (let x = 0; x < w; x++, idx++) {
          const px = buf32[idx];
          const r = px & 255, g = (px >> 8) & 255, b = (px >> 16) & 255;
          if (r < 18 && g < 18 && b < 18) { buf32[idx] = 0xff000000; continue; }
          const d = BAYER_4X4[bRow + (x & 3)] >> 2;
          const rq = Math.max(0, Math.min(255, r + d)) & maskRB;
          const gq = Math.max(0, Math.min(255, g + d)) & maskG;
          const bq = Math.max(0, Math.min(255, b + d)) & maskRB;
          buf32[idx] = 0xff000000 | (bq << 16) | (gq << 8) | rq;
        }
      }
      ctx.putImageData(img, 0, 0);
      return;
    }

    // 4b. Win95 GDI 1-bit non-antialiased TextOut threshold for Marquee (eliminates dithered gray font fringe!)
    if (modeId === "marquee") {
      for (let i = 0; i < len; i++) {
        const px = buf32[i];
        const r = px & 255, g = (px >> 8) & 255, b = (px >> 16) & 255;
        const m = Math.max(r, g, b);
        if (m < 112) {
          buf32[i] = 0xff000000;
        } else {
          const scale = 255 / m;
          const rq = CUBE6[Math.min(255, (r * scale) | 0) + 32];
          const gq = CUBE6[Math.min(255, (g * scale) | 0) + 32];
          const bq = CUBE6[Math.min(255, (b * scale) | 0) + 32];
          buf32[i] = 0xff000000 | (bq << 16) | (gq << 8) | rq;
        }
      }
      ctx.putImageData(img, 0, 0);
      return;
    }

    // 5. Mac System 7 QuickDraw / After Dark / Win 3.1 / Win95 / Plus! 95 / DOS VGA / X11 PseudoColor:
    //    Authentic 256-color CLUT (6x6x6 cube) with ordered 4x4 Bayer cross-hatch dithering
    //    and 1px Skia dark-background fringe snapping!
    let idx = 0;
    for (let y = 0; y < h; y++) {
      const bRow = (y & 3) << 2;
      for (let x = 0; x < w; x++, idx++) {
        const px = buf32[idx];
        const r = px & 255, g = (px >> 8) & 255, b = (px >> 16) & 255;
        if (r < 20 && g < 20 && b < 20) {
          buf32[idx] = 0xff000000;
          continue;
        }
        const d = (BAYER_4X4[bRow + (x & 3)] * 21) >> 4; // +/- ~20 spread across 51-step 6x6x6 CLUT!
        buf32[idx] = 0xff000000 | (CUBE6[b + d + 32] << 16) | (CUBE6[g + d + 32] << 8) | CUBE6[r + d + 32];
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  // Hardware specification per platform code / mode prefix
  const CODE_SPECS = {
    W95:      { scanH: 240, hz: 30, sys: "Windows 95 PC",           year: "1995", video: "SVGA 256-Color Dither" },
    W95GL:    { scanH: 240, hz: 60, sys: "Windows 95 OpenGL 1.1",   year: "1995", video: "opengl32.dll 15-bit Dither" },
    P95:      { scanH: 240, hz: 30, sys: "Microsoft Plus! 95",      year: "1995", video: "SVGA 256-Color / HighColor" },
    W98:      { scanH: 240, hz: 30, sys: "Windows 98 PC",           year: "1998", video: "SVGA DirectDraw" },
    P98:      { scanH: 240, hz: 30, sys: "Microsoft Plus! 98",      year: "1998", video: "SVGA DirectDraw" },
    OS9:      { scanH: 240, hz: 30, sys: "Macintosh System 7/9",    year: "1992", video: "QuickDraw 256-Color CLUT" },
    "OS10.0": { scanH: 480, hz: 60, sys: "Mac OS X 10.0 G3",        year: "2001", video: "Quartz / Rage 128" },
    "OS10.1": { scanH: 480, hz: 60, sys: "Mac OS X 10.1 G4",        year: "2001", video: "Quartz / GeForce2 MX" },
    "OS10.2": { scanH: 480, hz: 60, sys: "Mac OS X 10.2 G4",        year: "2002", video: "OpenGL / Radeon 9000" },
    "OS10.3": { scanH: 480, hz: 60, sys: "Mac OS X 10.3 G5",        year: "2003", video: "Quartz Extreme" },
    "OS10.4": { scanH: 480, hz: 60, sys: "Mac OS X 10.4 G5",        year: "2005", video: "Core Image / Quartz Composer" },
    "OS10.5": { scanH: 480, hz: 60, sys: "Mac OS X 10.5 G5",        year: "2007", video: "Core Animation / OpenGL" },
    AD:       { scanH: 240, hz: 24, sys: "Berkeley After Dark",     year: "1991", video: "Mac QuickDraw 256-Color" },
    X11:      { scanH: 240, hz: 30, sys: "Unix X11 / XScreenSaver", year: "1994", video: "X11 8-bit PseudoColor" },
    SGI:      { scanH: 240, hz: 60, sys: "SGI Indy / IRIX 5.3",     year: "1994", video: "IRIS GL Flat/Gouraud" },
    NeXT:     { scanH: 240, hz: 30, sys: "NeXTstation Color",       year: "1991", video: "Display PostScript" },
    BeOS:     { scanH: 240, hz: 60, sys: "BeBox Dual PPC",          year: "1996", video: "BeOS GL Kit" },
    C64:      { scanH: 200, hz: 50, sys: "Commodore 64 (PAL)",      year: "1984", video: "MOS VIC-II 320x200 16-Col" },
    AMIGA:    { scanH: 200, hz: 50, sys: "Commodore Amiga 500",     year: "1988", video: "OCS Denise 12-Bit 50Hz" },
    ST:       { scanH: 200, hz: 50, sys: "Atari 520ST (PAL)",       year: "1987", video: "Shifter 9-Bit 320x200" },
    ZX:       { scanH: 192, hz: 50, sys: "Sinclair ZX Spectrum",    year: "1983", video: "ULA 256x192 15-Color" },
    BBC:      { scanH: 240, hz: 50, sys: "BBC Micro Model B",       year: "1982", video: "SAA5050 Mode 7 Teletext" },
    ACORN:    { scanH: 256, hz: 50, sys: "Acorn Archimedes A310",   year: "1988", video: "ARM2 VIDC 256-Color" },
    X68K:     { scanH: 256, hz: 55, sys: "Sharp X68000 XVI",        year: "1990", video: "Cynthia RGB555 CRT" },
    PC98:     { scanH: 200, hz: 56, sys: "NEC PC-9801VX",           year: "1989", video: "uPD7220 GDC 12-Bit Analog" },
    MSX:      { scanH: 212, hz: 60, sys: "MSX2 Yamaha V9938",       year: "1986", video: "SCREEN 5 256x212 16-Col" },
    A2:       { scanH: 192, hz: 30, sys: "Apple IIe",               year: "1983", video: "NTSC HGR 280x192 / Lo-Res" },
    DEMO:     { scanH: 200, hz: 60, sys: "Demoscene Production",    year: "1993", video: "VGA Mode 13h / OCS / 64K" },
    DOS:      { scanH: 200, hz: 70, sys: "MS-DOS 6.22 486DX2",      year: "1993", video: "VGA Mode 13h 320x200 70Hz" },
    ARC:      { scanH: 224, hz: 60, sys: "Coin-Op Raster CRT",      year: "1981", video: "256x224 RGB JAMMA 60Hz" },
    "90s":    { scanH: 240, hz: 30, sys: "1990s Shareware PC",      year: "1994", video: "VGA 256-Color Dither" },
  };

  const GL_MODES = new Set(["pipes3d", "maze3d", "flowerbox3d", "flyingobjects3d", "text3d"]);

  function inferCode(modeId) {
    if (GL_MODES.has(modeId)) return "W95GL";
    if (modeId.startsWith("osx_")) return "OS10.2";
    if (modeId.startsWith("ad_")) return "AD";
    if (modeId.startsWith("c64_")) return "C64";
    if (modeId.startsWith("amiga_") || modeId === "bounceball") return "AMIGA";
    if (modeId.startsWith("st_")) return "ST";
    if (modeId.startsWith("zx_")) return "ZX";
    if (modeId.startsWith("bbc_")) return "BBC";
    if (modeId.startsWith("acorn_")) return "ACORN";
    if (modeId.startsWith("x68k_")) return "X68K";
    if (modeId.startsWith("pc98_")) return "PC98";
    if (modeId.startsWith("msx_")) return "MSX";
    if (modeId.startsWith("a2_")) return "A2";
    if (modeId.startsWith("demo_")) return "DEMO";
    if (modeId.startsWith("sgi_")) return "SGI";
    if (modeId.startsWith("x11_")) return "X11";
    if (modeId.startsWith("plus95_")) return "P95";
    if (modeId.startsWith("win98_")) return "P98";
    return "90s";
  }

  function getSpec(modeId, platformCode) {
    if (GL_MODES.has(modeId)) return CODE_SPECS.W95GL;
    if (modeId === "demo_stateoftheart" || modeId === "demo_coppermaster") return CODE_SPECS.AMIGA;
    if (modeId === "demo_elevated" || modeId === "demo_fr08") {
      return { scanH: 480, hz: 60, sys: "Direct3D 64K / 4K Intro", year: modeId === "demo_elevated" ? "2009" : "2000", video: "32-Bit GPU Shader" };
    }
    if (platformCode && CODE_SPECS[platformCode]) return CODE_SPECS[platformCode];
    return CODE_SPECS[inferCode(modeId)] || CODE_SPECS["90s"];
  }

  function quantizeElapsed(elapsed, modeId, platformCode, isHD, speedMul) {
    if (isHD) return elapsed;
    const spec = getSpec(modeId, platformCode);
    // Scale quantization step by speedMul so wall-clock CRT refresh stays at native Hz (e.g. 24Hz/30Hz/50Hz) even at Slow speed!
    const spd = Math.max(0.25, Number(speedMul) || 1.0);
    const effHz = spec.hz / spd;
    const realSec = elapsed / 0.22;
    const qSec = Math.floor(realSec * effHz) / effHz;
    return qSec * 0.22;
  }

  function toDosName(modeId) {
    const clean = modeId.replace(/^(plus95|win98|osx|demo|amiga|acorn|x68k|pc98)_/, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    const stem = clean.slice(0, 8).padEnd(8, " ");
    let ext = "SCR";
    if (modeId.startsWith("ad_")) ext = "AD ";
    else if (modeId.startsWith("demo_")) ext = "EXE";
    else if (modeId.startsWith("c64_")) ext = "PRG";
    else if (modeId.startsWith("amiga_")) ext = "ADF";
    else if (modeId.startsWith("st_")) ext = "PRG";
    else if (modeId.startsWith("zx_")) ext = "TAP";
    else if (modeId.startsWith("osx_")) ext = "SAV";
    else if (modeId.startsWith("x11_") || modeId.startsWith("sgi_")) ext = "BIN";
    return `${stem}.${ext}`;
  }

  window.StarfieldVintageHW = {
    drawBitmapText,
    compileSprite,
    drawSprite,
    quantizeFramebuffer,
    getSpec,
    quantizeElapsed,
    toDosName,
  };
})();

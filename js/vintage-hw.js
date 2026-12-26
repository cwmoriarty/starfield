/* Starfield — Authentic Vintage Hardware Timing, Resolution & 8x8 ROM Bitmap Font Engine
 * Drives hardware-accurate scanline heights, PAL/NTSC/VGA/WM_TIMER refresh quantization,
 * platform metadata (for MAME / DOS / After Dark / Motif / Amiga selectors),
 * and zero-allocation 1-bit crisp 8x8 bitmap ROM typography (IBM VGA / C64 / Sinclair / Topaz style).
 */
(function () {
  "use strict";

  // Compact 8x8 bitmap font covering ASCII 32..126 (95 glyphs * 8 rows = 760 hex pairs).
  // Crisp 1-bit pixel art matching 1980s/1990s VGA/home-computer ROM character generators.
  const FONT_HEX =
    "0000000000000000" + // 32 ' '
    "183c3c1818001800" + // 33 '!'
    "6c6c240000000000" + // 34 '"'
    "6c6cfe6cfe6c6c00" + // 35 '#'
    "183e603c067c1800" + // 36 '$'
    "00c6cc183066c600" + // 37 '%'
    "386c3876dccc7600" + // 38 '&'
    "1818300000000000" + // 39 '''
    "0c18303030180c00" + // 40 '('
    "30180c0c0c183000" + // 41 ')'
    "00663cff3c660000" + // 42 '*'
    "0018187e18180000" + // 43 '+'
    "0000000000181830" + // 44 ','
    "0000007e00000000" + // 45 '-'
    "0000000000181800" + // 46 '.'
    "060c183060c08000" + // 47 '/'
    "7cc6ced6e6c67c00" + // 48 '0'
    "1838181818187e00" + // 49 '1'
    "7cc6063c60c6fe00" + // 50 '2'
    "7cc6063c06c67c00" + // 51 '3'
    "1c3c6cccfe0c1e00" + // 52 '4'
    "fec0fc0606c67c00" + // 53 '5'
    "3860c0fcc6c67c00" + // 54 '6'
    "fec60c1830303000" + // 55 '7'
    "7cc6c67cc6c67c00" + // 56 '8'
    "7cc6c67e060c7800" + // 57 '9'
    "0018180000181800" + // 58 ':'
    "0018180000181830" + // 59 ';'
    "0c18306030180c00" + // 60 '<'
    "00007e00007e0000" + // 61 '='
    "30180c060c183000" + // 62 '>'
    "7cc60c1818001800" + // 63 '?'
    "7cc6dededec07800" + // 64 '@'
    "386cc6fec6c6c600" + // 65 'A'
    "fc66667c6666fc00" + // 66 'B'
    "3c66c0c0c0663c00" + // 67 'C'
    "f86c6666666cf800" + // 68 'D'
    "fe6268786862fe00" + // 69 'E'
    "fe6268786860f000" + // 70 'F'
    "3c66c0c0ce663e00" + // 71 'G'
    "c6c6c6fec6c6c600" + // 72 'H'
    "3c18181818183c00" + // 73 'I'
    "1e0c0c0ccccc7800" + // 74 'J'
    "e6666c786c66e600" + // 75 'K'
    "f06060606266fe00" + // 76 'L'
    "c6eefefed6c6c600" + // 77 'M'
    "c6e6f6decec6c600" + // 78 'N'
    "7cc6c6c6c6c67c00" + // 79 'O'
    "fc66667c6060f000" + // 80 'P'
    "7cc6c6c6d6de7c06" + // 81 'Q'
    "fc66667c6c66e600" + // 82 'R'
    "7cc660380cc67c00" + // 83 'S'
    "7e5a181818183c00" + // 84 'T'
    "c6c6c6c6c6c67c00" + // 85 'U'
    "c6c6c6c6c66c3800" + // 86 'V'
    "c6c6d6fefeeec600" + // 87 'W'
    "c6c66c386cc6c600" + // 88 'X'
    "6666663c18183c00" + // 89 'Y'
    "fec68c183266fe00" + // 90 'Z'
    "3c30303030303c00" + // 91 '['
    "c06030180c060200" + // 92 '\'
    "3c0c0c0c0c0c3c00" + // 93 ']'
    "10386cc600000000" + // 94 '^'
    "00000000000000ff" + // 95 '_'
    "30180c0000000000" + // 96 '`'
    "0000780c7ccc7600" + // 97 'a'
    "e0607c666666dc00" + // 98 'b'
    "00007cc6c0c67c00" + // 99 'c'
    "1c0c7ccc6ccc7600" + // 100 'd'
    "00007cc6fec07c00" + // 101 'e'
    "3c6660f86060f000" + // 102 'f'
    "000076cccc7c0cf8" + // 103 'g'
    "e0606c766666e600" + // 104 'h'
    "1800381818183c00" + // 105 'i'
    "060006060666663c" + // 106 'j'
    "e060666c786ce600" + // 107 'k'
    "3818181818183c00" + // 108 'l'
    "0000ecfed6d6c600" + // 109 'm'
    "0000dc6666666600" + // 110 'n'
    "00007cc6c6c67c00" + // 111 'o'
    "0000dc66667c60f0" + // 112 'p'
    "000076cccc7c0c1e" + // 113 'q'
    "0000dc766060f000" + // 114 'r'
    "00007cc07c06fc00" + // 115 's'
    "3030fc3030361c00" + // 116 't'
    "0000ccccccccc676" + // 117 'u'
    "0000c6c6c66c3800" + // 118 'v'
    "0000c6d6d6fe6c00" + // 119 'w'
    "0000c66c386cc600" + // 120 'x'
    "0000c6c6ce76067c" + // 121 'y'
    "0000fe8c1832fe00" + // 122 'z'
    "0e18187018180e00" + // 123 '{'
    "1818180018181800" + // 124 '|'
    "7018180e18187000" + // 125 '}'
    "76dc000000000000";  // 126 '~'

  const GLYPHS = new Uint8Array(95 * 8);
  for (let i = 0; i < 95 * 8; i++) {
    GLYPHS[i] = parseInt(FONT_HEX.slice(i * 2, i * 2 + 2), 16);
  }

  // White master 128x48 glyph sheet (16 cols x 6 rows of 8x8 glyphs) + small LRU tinted atlas cache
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
      const first = tintedCache.keys().next().value;
      tintedCache.delete(first);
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

  // Draw crisp 1-bit pixel ROM text with zero font-smoothing blur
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
      if (code === 183 || code === 8226) code = 42; // '·' -> '*'
      if (code < 32 || code > 126) code = 63;
      const g = code - 32;
      if (g > 0) {
        const sx = (g & 15) * 8;
        const sy = (g >> 4) * 8;
        ctx.drawImage(sheet, sx, sy, 8, 8, curX, curY, adv, adv);
      }
      curX += adv;
    }
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  // Hardware specification per platform code / mode prefix:
  //   scanH  — Authentic native vertical pixel resolution in Original mode
  //   hz     — Authentic hardware timer / VBlank refresh rate in Original mode
  //   sys    — Full vintage hardware description for MAME / DOS / Motif inspector panels
  //   year   — Era year
  //   video  — Original display hardware mode
  const CODE_SPECS = {
    W95:    { scanH: 240, hz: 30, sys: "Windows 95 PC",         year: "1995", video: "SVGA 640x480 / GDI" },
    W95GL:  { scanH: 240, hz: 60, sys: "Windows 95 OpenGL 1.1", year: "1995", video: "opengl32.dll 15-bit Dither" },
    P95:    { scanH: 240, hz: 30, sys: "Microsoft Plus! 95",    year: "1995", video: "SVGA High Color" },
    W98:    { scanH: 240, hz: 30, sys: "Windows 98 PC",         year: "1998", video: "SVGA DirectDraw" },
    P98:    { scanH: 240, hz: 30, sys: "Microsoft Plus! 98",    year: "1998", video: "SVGA True Color" },
    OS9:    { scanH: 240, hz: 30, sys: "Macintosh System 7/9",  year: "1992", video: "QuickDraw 256-Color" },
    "OS10.0": { scanH: 480, hz: 60, sys: "Mac OS X 10.0 G3",    year: "2001", video: "Quartz / Rage 128" },
    "OS10.1": { scanH: 480, hz: 60, sys: "Mac OS X 10.1 G4",    year: "2001", video: "Quartz / GeForce2 MX" },
    "OS10.2": { scanH: 480, hz: 60, sys: "Mac OS X 10.2 G4",    year: "2002", video: "OpenGL / Radeon 9000" },
    "OS10.3": { scanH: 480, hz: 60, sys: "Mac OS X 10.3 G5",    year: "2003", video: "Quartz Extreme" },
    "OS10.4": { scanH: 480, hz: 60, sys: "Mac OS X 10.4 G5",    year: "2005", video: "Core Image / Quartz Composer" },
    "OS10.5": { scanH: 480, hz: 60, sys: "Mac OS X 10.5 G5",    year: "2007", video: "Core Animation / OpenGL" },
    AD:     { scanH: 240, hz: 24, sys: "Berkeley After Dark",   year: "1991", video: "Mac System 7 / Win 3.1" },
    X11:    { scanH: 240, hz: 30, sys: "Unix X11 / XScreenSaver", year: "1994", video: "X11 8-bit PseudoColor" },
    SGI:    { scanH: 240, hz: 60, sys: "SGI Indy / IRIX 5.3",   year: "1994", video: "IRIS GL 24-bit" },
    NeXT:   { scanH: 240, hz: 30, sys: "NeXTstation Color",     year: "1991", video: "Display PostScript" },
    BeOS:   { scanH: 240, hz: 60, sys: "BeBox Dual Hobbit/PPC", year: "1996", video: "BeOS GL Kit" },
    C64:    { scanH: 200, hz: 50, sys: "Commodore 64 (PAL)",    year: "1984", video: "MOS VIC-II 320x200 16-Col" },
    AMIGA:  { scanH: 200, hz: 50, sys: "Commodore Amiga 500",   year: "1988", video: "OCS Denise/Copper 50Hz" },
    ST:     { scanH: 200, hz: 50, sys: "Atari 520ST (PAL)",     year: "1987", video: "Shifter 320x200 16-Col" },
    ZX:     { scanH: 192, hz: 50, sys: "Sinclair ZX Spectrum",  year: "1983", video: "ULA 256x192 8x8 Attr" },
    BBC:    { scanH: 240, hz: 50, sys: "BBC Micro Model B",     year: "1982", video: "SAA5050 Mode 7 Teletext" },
    ACORN:  { scanH: 256, hz: 50, sys: "Acorn Archimedes A310", year: "1988", video: "ARM2 VIDC 256-Color" },
    X68K:   { scanH: 256, hz: 55, sys: "Sharp X68000 XVI",      year: "1990", video: "Cynthia 65536-Color CRT" },
    PC98:   { scanH: 200, hz: 56, sys: "NEC PC-9801VX",         year: "1989", video: "uPD7220 GDC 16-Col Analog" },
    MSX:    { scanH: 212, hz: 60, sys: "MSX2 Yamaha V9938",     year: "1986", video: "SCREEN 5/8 256x212 VDP" },
    A2:     { scanH: 192, hz: 30, sys: "Apple IIe",             year: "1983", video: "NTSC HGR 280x192 / Lo-Res" },
    DEMO:   { scanH: 200, hz: 60, sys: "Demoscene Production",  year: "1993", video: "VGA Mode 13h / OCS / 64K" },
    DOS:    { scanH: 200, hz: 70, sys: "MS-DOS 6.22 486DX2",    year: "1993", video: "VGA Mode 13h 320x200 70Hz" },
    ARC:    { scanH: 224, hz: 60, sys: "Coin-Op Raster CRT",    year: "1981", video: "256x224 RGB JAMMA 60Hz" },
    "90s":  { scanH: 240, hz: 30, sys: "1990s Shareware PC",    year: "1994", video: "VGA / SVGA 320x240" },
  };

  const GL_MODES = new Set(["pipes3d", "maze3d", "flowerbox3d", "flyingobjects3d", "text3d"]);

  function getSpec(modeId, platformCode) {
    if (GL_MODES.has(modeId)) return CODE_SPECS.W95GL;
    if (platformCode && CODE_SPECS[platformCode]) return CODE_SPECS[platformCode];
    if (modeId.startsWith("osx_")) return CODE_SPECS["OS10.2"];
    if (modeId.startsWith("ad_")) return CODE_SPECS.AD;
    if (modeId.startsWith("c64_")) return CODE_SPECS.C64;
    if (modeId.startsWith("amiga_")) return CODE_SPECS.AMIGA;
    if (modeId.startsWith("st_")) return CODE_SPECS.ST;
    if (modeId.startsWith("zx_")) return CODE_SPECS.ZX;
    if (modeId.startsWith("bbc_")) return CODE_SPECS.BBC;
    if (modeId.startsWith("acorn_")) return CODE_SPECS.ACORN;
    if (modeId.startsWith("x68k_")) return CODE_SPECS.X68K;
    if (modeId.startsWith("pc98_")) return CODE_SPECS.PC98;
    if (modeId.startsWith("msx_")) return CODE_SPECS.MSX;
    if (modeId.startsWith("a2_")) return CODE_SPECS.A2;
    if (modeId.startsWith("demo_")) return CODE_SPECS.DEMO;
    if (modeId.startsWith("sgi_")) return CODE_SPECS.SGI;
    if (modeId.startsWith("x11_")) return CODE_SPECS.X11;
    if (modeId.startsWith("plus95_")) return CODE_SPECS.P95;
    if (modeId.startsWith("win98_")) return CODE_SPECS.P98;
    return CODE_SPECS["90s"];
  }

  // Quantize elapsed animation clock to authentic hardware VBlank / WM_TIMER ticks in Original mode
  function quantizeElapsed(elapsed, modeId, platformCode, isHD) {
    if (isHD) return elapsed;
    const spec = getSpec(modeId, platformCode);
    const realSec = elapsed / 0.22;
    const qSec = Math.floor(realSec * spec.hz) / spec.hz;
    return qSec * 0.22;
  }

  // Generate an authentic DOS 8.3 filename for the MS-DOS Commander selector view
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
    getSpec,
    quantizeElapsed,
    toDosName,
  };
})();

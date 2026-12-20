/* Starfield Web App — Full-screen 59-mode CRT & Win95 OpenGL 3D screensaver */
(function () {
  "use strict";

  const STORAGE_KEY = "starfield_web_prefs_v1";

  const CORE_MODES = [
    { id: "starfield", label: "Starfield", pack: "core" },
    { id: "warp", label: "Warp Drive", pack: "core" },
    { id: "apples", label: "Flying Apples", pack: "core" },
    { id: "mystify", label: "Mystify", pack: "core" }
  ];

  const EXTRA_MODES = (window.StarfieldRetroModes?.LIST || []).map((m) => ({
    id: m.id,
    label: m.label,
    pack: m.pack === "Win95 3D" ? "win95" : "classics"
  }));

  const ALL_MODES = CORE_MODES.concat(EXTRA_MODES);
  const MODE_BY_ID = Object.fromEntries(ALL_MODES.map((m) => [m.id, m]));

  const PACKS = [
    { id: "all", label: `All (${ALL_MODES.length})` },
    { id: "core", label: `Core (${CORE_MODES.length})` },
    { id: "win95", label: `Win95 3D (${EXTRA_MODES.filter((m) => m.pack === "win95").length})` },
    { id: "classics", label: `90s Pack (${EXTRA_MODES.filter((m) => m.pack === "classics").length})` }
  ];

  const SPEEDS = [
    { id: "0.5", label: "0.5×", value: 0.5 },
    { id: "1.0", label: "1.0×", value: 1.0 },
    { id: "1.5", label: "1.5×", value: 1.5 },
    { id: "2.0", label: "2.0×", value: 2.0 }
  ];

  const DENSITIES = [
    { id: "low", label: "Low", stars: 180, apples: 28, polys: 1 },
    { id: "normal", label: "Normal", stars: 360, apples: 48, polys: 2 },
    { id: "high", label: "High", stars: 540, apples: 72, polys: 3 }
  ];

  const CLOCK_FORMATS = [
    { id: "off", label: "Off" },
    { id: "12h", label: "12-Hour" },
    { id: "24h", label: "24-Hour" }
  ];

  const AUTO_CYCLES = [
    { id: "0", label: "Off", sec: 0 },
    { id: "60", label: "1 min", sec: 60 },
    { id: "300", label: "5 min", sec: 300 },
    { id: "900", label: "15 min", sec: 900 }
  ];

  const PALETTES = {
    ega: {
      name: "EGA Classic",
      starHorizon: "#2e2e2e", starFar: "#555555", starMid: "#aaaaaa", starNear: "#ffffff",
      appleQuads: ["#ff5555", "#55ff55", "#5555ff", "#ffff55"],
      mystify: [
        { lead: "#55ffff", mid: "#00aaaa", tail: "#004d61" },
        { lead: "#ff55ff", mid: "#aa00aa", tail: "#5c005c" },
        { lead: "#ffff55", mid: "#aaaa00", tail: "#5c5c00" }
      ],
      titleBg: "#0000aa", titleFg: "#ffffff", outer: "#55ffff", inner: "#0000aa",
      primary: "#55ffff", secondary: "#aaaaaa", accent: "#ffff55",
      focusBg: "#0000aa", focusFg: "#ffffff", wordmark: "#5555ff", shadow: "#0000aa"
    },
    amber: {
      name: "Amber CRT",
      starHorizon: "#381f00", starFar: "#754200", starMid: "#c77a0a", starNear: "#ffbd2e",
      appleQuads: ["#ffc233", "#e08f0f", "#b26605", "#f5a81e"],
      mystify: [
        { lead: "#ffd159", mid: "#c77a0a", tail: "#5c3400" },
        { lead: "#ffaa24", mid: "#9e5805", tail: "#4a2800" },
        { lead: "#ffe085", mid: "#b86b08", tail: "#543000" }
      ],
      titleBg: "#663a00", titleFg: "#ffe6a3", outer: "#ffbd2e", inner: "#754200",
      primary: "#ffbd2e", secondary: "#b8781f", accent: "#ffe6a3",
      focusBg: "#f09e14", focusFg: "#000000", wordmark: "#ffbd2e", shadow: "#6b3800"
    },
    phosphor: {
      name: "Green CRT",
      starHorizon: "#082e0d", starFar: "#0f611a", starMid: "#24b838", starNear: "#66ff73",
      appleQuads: ["#73ff80", "#38dc4c", "#1aa32e", "#57f066"],
      mystify: [
        { lead: "#66ff73", mid: "#1eb330", tail: "#0b4d14" },
        { lead: "#99ff9e", mid: "#2ec73e", tail: "#105c19" },
        { lead: "#3de052", mid: "#158f24", tail: "#083d0f" }
      ],
      titleBg: "#0f4714", titleFg: "#d9ffdc", outer: "#66ff73", inner: "#0f611a",
      primary: "#66ff73", secondary: "#2ea03f", accent: "#d9ffdc",
      focusBg: "#3ddc4c", focusFg: "#000000", wordmark: "#52f561", shadow: "#0f5c14"
    },
    mono: {
      name: "Mono White",
      starHorizon: "#2e2e2e", starFar: "#555555", starMid: "#aaaaaa", starNear: "#ffffff",
      appleQuads: ["#ffffff", "#cccccc", "#999999", "#e6e6e6"],
      mystify: [
        { lead: "#ffffff", mid: "#999999", tail: "#424242" },
        { lead: "#d1d1d1", mid: "#757575", tail: "#333333" },
        { lead: "#ebebeb", mid: "#8a8a8a", tail: "#3d3d3d" }
      ],
      titleBg: "#2e2e2e", titleFg: "#ffffff", outer: "#e0e0e0", inner: "#575757",
      primary: "#e6e6e6", secondary: "#8f8f8f", accent: "#ffffff",
      focusBg: "#ffffff", focusFg: "#000000", wordmark: "#ffffff", shadow: "#525252"
    }
  };

  const APPLE_MASK = [
    "..........###...",
    ".........####...",
    ".........###....",
    "........##......",
    "...####...####..",
    "..############..",
    ".##############.",
    ".############...",
    "############....",
    "############....",
    "############....",
    "############....",
    ".############...",
    ".##############.",
    "..#############.",
    "..############..",
    "...###########..",
    "....####..###..."
  ];

  const appleSprites = {};
  for (const [key, pal] of Object.entries(PALETTES)) {
    const off = document.createElement("canvas");
    off.width = 16;
    off.height = 18;
    const octx = off.getContext("2d");
    for (let r = 0; r < APPLE_MASK.length; r++) {
      const line = APPLE_MASK[r];
      for (let c = 0; c < line.length; c++) {
        if (line[c] === "#") {
          octx.fillStyle = pal.appleQuads[(r < 9 ? 0 : 2) + (c < 8 ? 0 : 1)];
          octx.fillRect(c, r, 1, 1);
        }
      }
    }
    appleSprites[key] = off;
  }

  function makeStars(count, seed, spread) {
    let s = seed >>> 0;
    const next = () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
    const list = [];
    while (list.length < count) {
      const x = (next() * 2 - 1) * spread;
      const y = (next() * 2 - 1) * spread;
      if (Math.hypot(x, y) < 0.09) continue;
      list.push({ x, y, z0: next() });
    }
    list.sort((a, b) => a.z0 - b.z0);
    return list;
  }

  const stars = makeStars(540, 0x57a4f1e1, 0.92);
  const apples = makeStars(72, 0xA991E001, 0.72);
  const mystifyPolys = [
    [{ x0: 0.14, y0: 0.22, vx: 0.31, vy: 0.23 }, { x0: 0.78, y0: 0.18, vx: -0.25, vy: 0.34 }, { x0: 0.62, y0: 0.81, vx: -0.29, vy: -0.27 }, { x0: 0.21, y0: 0.74, vx: 0.36, vy: -0.21 }],
    [{ x0: 0.85, y0: 0.30, vx: -0.27, vy: 0.29 }, { x0: 0.42, y0: 0.12, vx: 0.33, vy: 0.24 }, { x0: 0.16, y0: 0.64, vx: 0.26, vy: -0.32 }, { x0: 0.72, y0: 0.88, vx: -0.35, vy: -0.22 }],
    [{ x0: 0.32, y0: 0.48, vx: 0.28, vy: -0.31 }, { x0: 0.68, y0: 0.26, vx: -0.32, vy: 0.22 }, { x0: 0.82, y0: 0.72, vx: -0.24, vy: -0.28 }, { x0: 0.28, y0: 0.84, vx: 0.31, vy: 0.26 }]
  ];

  const tri = (v) => {
    const m = ((v % 2) + 2) % 2;
    return m <= 1 ? m : 2 - m;
  };
  const horizonAlpha = (z) => (z > 0.96 ? 0.25 : z > 0.92 ? 0.5 : z > 0.88 ? 0.75 : 1.0);

  // DOM refs
  const stage = document.getElementById("stage");
  const glCanvas = document.getElementById("gl-canvas");
  const canvas = document.getElementById("crt-canvas");
  const scanlinesEl = document.getElementById("scanlines-overlay");
  const ctx = canvas.getContext("2d");
  const glEngine = window.StarfieldWin95GL ? new window.StarfieldWin95GL(glCanvas) : null;
  const WIN95_GL_IDS = new Set(["pipes3d", "maze3d", "flowerbox3d", "flyingobjects3d", "text3d"]);
  const clockEl = document.getElementById("clock-overlay");
  const introEl = document.getElementById("intro-overlay");
  const hudEl = document.getElementById("hud");
  const setupBtn = document.getElementById("btn-setup");
  const pauseBtn = document.getElementById("btn-pause");
  const fsBtn = document.getElementById("btn-fullscreen");
  const dialog = document.getElementById("setup-dialog");
  const optPack = document.getElementById("opt-pack");
  const optEffect = document.getElementById("opt-effect");
  const optPalette = document.getElementById("opt-palette");
  const optSpeed = document.getElementById("opt-speed");
  const optDensity = document.getElementById("opt-density");
  const optScanlines = document.getElementById("opt-scanlines");
  const optClock = document.getElementById("opt-clock");
  const optAutoCycle = document.getElementById("opt-autocycle");
  const optMotion = document.getElementById("opt-motion");
  const btnDone = document.getElementById("btn-done");
  const btnCancel = document.getElementById("btn-cancel");
  const btnReset = document.getElementById("btn-reset");

  const DEFAULTS = {
    pack: "all",
    mode: "starfield",
    palette: "ega",
    speed: "1.0",
    density: "normal",
    scanlines: false,
    clockFormat: "off",
    autoCycle: "0",
    paused: false
  };

  function loadSettings() {
    let s = { ...DEFAULTS };
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (saved && typeof saved === "object") s = { ...s, ...saved, paused: false };
    } catch {}
    // URL hash overrides (e.g. #mode=pipes3d&palette=amber&scanlines=1)
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    if (hash.has("mode") && MODE_BY_ID[hash.get("mode")]) s.mode = hash.get("mode");
    if (hash.has("palette") && PALETTES[hash.get("palette")]) s.palette = hash.get("palette");
    if (hash.has("scanlines")) s.scanlines = hash.get("scanlines") === "1";
    if (hash.has("speed") && SPEEDS.some((x) => x.id === hash.get("speed"))) s.speed = hash.get("speed");
    if (hash.has("clock") && CLOCK_FORMATS.some((x) => x.id === hash.get("clock"))) s.clockFormat = hash.get("clock");
    if (!MODE_BY_ID[s.mode]) s.mode = "starfield";
    if (!PALETTES[s.palette]) s.palette = "ega";
    if (!PACKS.some((p) => p.id === s.pack)) s.pack = "all";
    return s;
  }

  function saveSettings() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        pack: settings.pack,
        mode: settings.mode,
        palette: settings.palette,
        speed: settings.speed,
        density: settings.density,
        scanlines: settings.scanlines,
        clockFormat: settings.clockFormat,
        autoCycle: settings.autoCycle
      }));
    } catch {}
    const h = new URLSearchParams();
    h.set("mode", settings.mode);
    if (settings.palette !== "ega") h.set("palette", settings.palette);
    if (settings.scanlines) h.set("scanlines", "1");
    if (settings.speed !== "1.0") h.set("speed", settings.speed);
    if (settings.clockFormat !== "off") h.set("clock", settings.clockFormat);
    window.history.replaceState(null, "", `#${h.toString()}`);
  }

  const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let settings = loadSettings();
  let savedBeforeSetup = null;
  let elapsed = 0.42;
  let activeSpeed = 1.0;
  let lastTs = 0;
  let rafId = 0;
  let skippedByVisibility = false;
  let reduceMotion = reduceMotionQuery.matches;
  let cssW = window.innerWidth;
  let cssH = window.innerHeight;
  let wakeLock = null;
  let autoCycleTimer = 0;
  let hudTimer = 0;
  let idleTimer = 0;

  function packModes(packId) {
    return packId === "all" ? ALL_MODES : ALL_MODES.filter((m) => m.pack === packId);
  }

  function stepMode(delta) {
    const pool = packModes(settings.pack);
    const idx = pool.findIndex((m) => m.id === settings.mode);
    const next = idx < 0 ? pool[0] : pool[(idx + delta + pool.length) % pool.length];
    settings.mode = next.id;
    saveSettings();
    syncUI();
    showHud(next.label);
  }

  function stepSpeed(delta) {
    const idx = SPEEDS.findIndex((s) => s.id === settings.speed);
    const nextIdx = Math.max(0, Math.min(SPEEDS.length - 1, idx + delta));
    settings.speed = SPEEDS[nextIdx].id;
    saveSettings();
    syncUI();
    showHud(`Speed ${SPEEDS[nextIdx].label}`);
  }

  function togglePause() {
    settings.paused = !settings.paused;
    syncUI();
    updateWakeLock();
    if (settings.paused) {
      stopLoop();
      showHud("Paused");
    } else {
      startLoop();
      showHud("Resumed");
    }
  }

  function populateSelect(el, items) {
    el.innerHTML = "";
    items.forEach((it) => {
      const o = document.createElement("option");
      o.value = it.id;
      o.textContent = it.label;
      el.appendChild(o);
    });
  }

  function populateEffects() {
    optEffect.innerHTML = "";
    const pool = packModes(settings.pack);
    if (settings.pack === "all") {
      const sections = [
        ["core", "Core (4)"],
        ["win95", "Win95 OpenGL 3D (5)"],
        ["classics", "1991–1998 Classics (50)"]
      ];
      sections.forEach(([pk, title]) => {
        const g = document.createElement("optgroup");
        g.label = title;
        pool.filter((m) => m.pack === pk).forEach((m) => {
          const o = document.createElement("option");
          o.value = m.id;
          o.textContent = m.label;
          g.appendChild(o);
        });
        optEffect.appendChild(g);
      });
    } else {
      populateSelect(optEffect, pool);
    }
    optEffect.value = settings.mode;
  }

  function applyPaletteVars() {
    const p = PALETTES[settings.palette];
    const r = document.documentElement.style;
    r.setProperty("--pal-title-bg", p.titleBg);
    r.setProperty("--pal-title-fg", p.titleFg);
    r.setProperty("--pal-outer", p.outer);
    r.setProperty("--pal-inner", p.inner);
    r.setProperty("--pal-primary", p.primary);
    r.setProperty("--pal-secondary", p.secondary);
    r.setProperty("--pal-accent", p.accent);
    r.setProperty("--pal-focus-bg", p.focusBg);
    r.setProperty("--pal-focus-fg", p.focusFg);
    r.setProperty("--pal-wordmark", p.wordmark);
    r.setProperty("--pal-shadow", p.shadow);
  }

  function formatClock(date) {
    if (settings.clockFormat === "off") return "";
    const h24 = date.getHours();
    const min = String(date.getMinutes()).padStart(2, "0");
    if (settings.clockFormat === "24h") return `${String(h24).padStart(2, "0")}:${min}`;
    const h12 = h24 % 12 || 12;
    return `${h12}:${min} ${h24 < 12 ? "AM" : "PM"}`;
  }

  function updateClock() {
    if (settings.clockFormat === "off") {
      clockEl.hidden = true;
      return;
    }
    const now = new Date();
    clockEl.textContent = formatClock(now);
    clockEl.hidden = false;

    // OLED-safe anchor corner rotation every 3 min + sub-pixel shift every min
    const epochMin = Math.floor(now.getTime() / 60000);
    const slot = Math.floor(epochMin / 3) % 4;
    const shift = ((epochMin % 3) - 1) * 8;
    clockEl.style.top = ""; clockEl.style.bottom = "";
    clockEl.style.left = ""; clockEl.style.right = "";
    if (slot === 0) { clockEl.style.bottom = `${22 - shift}px`; clockEl.style.right = `${28 - shift}px`; }
    else if (slot === 1) { clockEl.style.bottom = `${22 - shift}px`; clockEl.style.left = `${28 + shift}px`; }
    else if (slot === 2) { clockEl.style.top = `${66 + shift}px`; clockEl.style.right = `${28 - shift}px`; }
    else { clockEl.style.top = `${22 + shift}px`; clockEl.style.left = `${28 + shift}px`; }
  }

  function syncUI() {
    applyPaletteVars();
    optPack.value = settings.pack;
    populateEffects();
    optPalette.value = settings.palette;
    optSpeed.value = settings.speed;
    optDensity.value = settings.density;
    optClock.value = settings.clockFormat;
    optAutoCycle.value = settings.autoCycle;

    optScanlines.setAttribute("aria-pressed", String(settings.scanlines));
    optScanlines.querySelector(".setup-value").textContent = settings.scanlines ? "On" : "Off";

    // Dynamic-label toggle button omits aria-pressed per WCAG / motion guidance
    pauseBtn.textContent = settings.paused ? "Play" : "Pause";
    optMotion.querySelector(".setup-value").textContent = settings.paused ? "Paused" : "Running";

    fsBtn.textContent = document.fullscreenElement ? "Exit" : "Fullscreen";
    updateClock();
    restartAutoCycle();
    renderFrame();
  }

  function showHud(text) {
    hudEl.textContent = text;
    hudEl.hidden = false;
    window.clearTimeout(hudTimer);
    hudTimer = window.setTimeout(() => { hudEl.hidden = true; }, 1600);
  }

  function dismissIntro() {
    introEl.classList.add("is-hidden");
  }

  function wakeUI() {
    stage.classList.remove("is-idle");
    window.clearTimeout(idleTimer);
    if (!dialog.open && !settings.paused) {
      idleTimer = window.setTimeout(() => {
        if (!dialog.open && !settings.paused) stage.classList.add("is-idle");
      }, 2800);
    }
  }

  function restartAutoCycle() {
    window.clearInterval(autoCycleTimer);
    const sec = Number(settings.autoCycle);
    if (sec > 0 && !settings.paused && !dialog.open) {
      autoCycleTimer = window.setInterval(() => stepMode(1), sec * 1000);
    }
  }

  async function updateWakeLock() {
    if (!("wakeLock" in navigator)) return;
    if (!settings.paused && !document.hidden) {
      if (!wakeLock) {
        try { wakeLock = await navigator.wakeLock.request("screen"); } catch {}
      }
    } else if (wakeLock) {
      try { await wakeLock.release(); } catch {}
      wakeLock = null;
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function openSetup() {
    dismissIntro();
    savedBeforeSetup = { ...settings };
    stage.classList.remove("is-idle");
    window.clearTimeout(idleTimer);
    if (!dialog.open) dialog.showModal();
    restartAutoCycle();
  }

  function acceptSetup() {
    savedBeforeSetup = null;
    saveSettings();
    if (dialog.open) dialog.close();
    restartAutoCycle();
    wakeUI();
  }

  function cancelSetup() {
    if (savedBeforeSetup) {
      settings = { ...savedBeforeSetup };
      savedBeforeSetup = null;
      syncUI();
      if (settings.paused) stopLoop(); else startLoop();
    }
    if (dialog.open) dialog.close();
    restartAutoCycle();
    wakeUI();
  }

  // Fallback light-dismiss for Safari (no native <dialog closedby="any"> yet)
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      const inside = r.top <= event.clientY && event.clientY <= r.top + r.height &&
                     r.left <= event.clientX && event.clientX <= r.left + r.width;
      if (!inside) acceptSetup();
    });
  }

  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    cancelSetup();
  });

  dialog.addEventListener("close", () => {
    savedBeforeSetup = null;
    restartAutoCycle();
    wakeUI();
  });

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cssW = window.innerWidth;
    cssH = window.innerHeight;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (glEngine && glEngine.isSupported()) {
      glEngine.resize(cssW, cssH, dpr);
    }
    renderFrame();
  }

  function renderFrame() {
    if (scanlinesEl) scanlinesEl.hidden = !settings.scanlines;

    const useGL = glEngine && glEngine.isSupported() && WIN95_GL_IDS.has(settings.mode);
    glCanvas.hidden = !useGL;
    canvas.hidden = useGL;

    if (useGL) {
      glEngine.render(settings.mode, elapsed, settings.palette, settings.clockFormat === "off" ? "Starfield" : formatClock(new Date()));
      return;
    }

    const pal = PALETTES[settings.palette];
    const dens = DENSITIES.find((d) => d.id === settings.density) || DENSITIES[1];
    const w = cssW, h = cssH;
    const cx = w * 0.5, cy = h * 0.5;
    const sx = w * 0.52, sy = h * 0.52;
    const progress = ((elapsed % 1) + 1) % 1;

    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);

    if (settings.mode === "starfield") {
      const tiers = [
        { c: pal.starHorizon, a: [] },
        { c: pal.starFar, a: [] },
        { c: pal.starMid, a: [] },
        { c: pal.starNear, a: [] }
      ];
      for (let i = 0; i < dens.stars; i++) {
        const st = stars[i];
        const z = Math.max(0.01, 1 - ((st.z0 + progress) % 1));
        const p = 1 / z;
        const px = Math.floor(cx + st.x * sx * p);
        const py = Math.floor(cy + st.y * sy * p);
        if (px < -6 || px > w + 6 || py < -6 || py > h + 6) continue;
        if (z > 0.88) tiers[0].a.push(px, py, 1);
        else if (z > 0.68) tiers[1].a.push(px, py, 2);
        else if (z > 0.36) tiers[2].a.push(px, py, 3);
        else tiers[3].a.push(px, py, z < 0.16 ? 5 : 4);
      }
      for (const t of tiers) {
        ctx.fillStyle = t.c;
        for (let j = 0; j < t.a.length; j += 3) ctx.fillRect(t.a[j], t.a[j + 1], t.a[j + 2], t.a[j + 2]);
      }
    } else if (settings.mode === "warp") {
      const trailDepth = 0.02 + activeSpeed * 0.02;
      const tiers = [
        { c: pal.starHorizon, lw: 1.5, a: [] },
        { c: pal.starFar, lw: 2, a: [] },
        { c: pal.starMid, lw: 2.8, a: [] },
        { c: pal.starNear, lw: 3.8, a: [] }
      ];
      for (let i = 0; i < dens.stars; i++) {
        const st = stars[i];
        const rawZ = 1 - ((st.z0 + progress) % 1);
        const z = Math.max(0.008, rawZ);
        const tz = Math.min(1, rawZ + trailDepth);
        const hx = Math.floor(cx + st.x * sx / z), hy = Math.floor(cy + st.y * sy / z);
        const tx = Math.floor(cx + st.x * sx / tz), ty = Math.floor(cy + st.y * sy / tz);
        if (Math.max(hx, tx) < -8 || Math.min(hx, tx) > w + 8 || Math.max(hy, ty) < -8 || Math.min(hy, ty) > h + 8) continue;
        tiers[z > 0.88 ? 0 : z > 0.68 ? 1 : z > 0.36 ? 2 : 3].a.push(tx, ty, hx, hy);
      }
      ctx.lineCap = "butt";
      for (const t of tiers) {
        ctx.strokeStyle = t.c;
        ctx.lineWidth = t.lw;
        ctx.beginPath();
        for (let j = 0; j < t.a.length; j += 4) { ctx.moveTo(t.a[j], t.a[j + 1]); ctx.lineTo(t.a[j + 2], t.a[j + 3]); }
        ctx.stroke();
      }
    } else if (settings.mode === "apples") {
      const sprite = appleSprites[settings.palette];
      ctx.imageSmoothingEnabled = false;
      const projList = [];
      for (let i = 0; i < dens.apples; i++) {
        const st = apples[i];
        projList.push({ st, z: Math.max(0.04, 1 - ((st.z0 + progress) % 1)) });
      }
      projList.sort((a, b) => b.z - a.z);
      for (const it of projList) {
        const p = 1 / it.z;
        const px = cx + it.st.x * sx * p, py = cy + it.st.y * sy * p;
        const aw = Math.max(8, Math.round((w * 0.019) * p)), ah = Math.round(aw * 1.125);
        if (px + aw < 0 || px - aw > w || py + ah < 0 || py - ah > h) continue;
        ctx.globalAlpha = horizonAlpha(it.z);
        ctx.drawImage(sprite, Math.round(px - aw * 0.5), Math.round(py - ah * 0.5), aw, ah);
      }
      ctx.globalAlpha = 1;
    } else if (settings.mode === "mystify") {
      const tNow = elapsed * 3.1;
      const step = 0.11;
      ctx.lineJoin = "miter";
      for (let pIdx = 0; pIdx < dens.polys; pIdx++) {
        const verts = mystifyPolys[pIdx];
        const colors = pal.mystify[pIdx % pal.mystify.length];
        const strokeGroup = (indices, color, lw) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = lw;
          ctx.beginPath();
          for (const e of indices) {
            const t = tNow - e * step;
            for (let v = 0; v < verts.length; v++) {
              const pt = verts[v];
              const vx = tri(pt.x0 + pt.vx * t) * w, vy = tri(pt.y0 + pt.vy * t) * h;
              v === 0 ? ctx.moveTo(vx, vy) : ctx.lineTo(vx, vy);
            }
            ctx.closePath();
          }
          ctx.stroke();
        };
        strokeGroup([6, 5, 4], colors.tail, 1.4);
        strokeGroup([3, 2, 1], colors.mid, 1.9);
        strokeGroup([0], colors.lead, 2.5);
      }
    } else if (window.StarfieldClassicsHD && window.StarfieldClassicsHD.draw(settings.mode, ctx, w, h, elapsed, settings.palette)) {
      // Rendered by high-fidelity ImageData / shader-style module
    } else if (window.StarfieldRetroModes) {
      window.StarfieldRetroModes.draw(settings.mode, ctx, w, h, elapsed, settings.palette, formatClock(new Date()));
    }
  }

  function tick(ts) {
    rafId = 0;
    if (settings.paused || document.hidden || skippedByVisibility) return;
    const target = Number(settings.speed) || 1.0;
    const desired = reduceMotion ? Math.min(target, 0.35) : target;
    if (lastTs) {
      const dt = Math.min((ts - lastTs) / 1000, 0.1);
      activeSpeed += (desired - activeSpeed) * Math.min(1, dt * 7.5);
      elapsed += dt * activeSpeed * 0.22;
    } else {
      activeSpeed = desired;
    }
    lastTs = ts;
    renderFrame();
    rafId = window.requestAnimationFrame(tick);
  }

  function startLoop() {
    if (!rafId && !settings.paused && !document.hidden && !skippedByVisibility) {
      lastTs = 0;
      rafId = window.requestAnimationFrame(tick);
    }
  }

  function stopLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  // Controls wiring
  populateSelect(optPack, PACKS);
  populateSelect(optPalette, Object.entries(PALETTES).map(([id, p]) => ({ id, label: p.name })));
  populateSelect(optSpeed, SPEEDS);
  populateSelect(optDensity, DENSITIES);
  populateSelect(optClock, CLOCK_FORMATS);
  populateSelect(optAutoCycle, AUTO_CYCLES);

  optPack.addEventListener("change", () => {
    settings.pack = optPack.value;
    const pool = packModes(settings.pack);
    if (settings.pack !== "all" && !pool.some((m) => m.id === settings.mode)) {
      settings.mode = pool[0].id;
    }
    saveSettings();
    syncUI();
  });
  optEffect.addEventListener("change", () => { settings.mode = optEffect.value; saveSettings(); syncUI(); });
  optPalette.addEventListener("change", () => { settings.palette = optPalette.value; saveSettings(); syncUI(); });
  optSpeed.addEventListener("change", () => { settings.speed = optSpeed.value; saveSettings(); syncUI(); });
  optDensity.addEventListener("change", () => { settings.density = optDensity.value; saveSettings(); syncUI(); });
  optClock.addEventListener("change", () => { settings.clockFormat = optClock.value; saveSettings(); syncUI(); });
  optAutoCycle.addEventListener("change", () => { settings.autoCycle = optAutoCycle.value; saveSettings(); syncUI(); });
  optScanlines.addEventListener("click", () => { settings.scanlines = !settings.scanlines; saveSettings(); syncUI(); });
  optMotion.addEventListener("click", togglePause);

  btnDone.addEventListener("click", acceptSetup);
  btnCancel.addEventListener("click", cancelSetup);
  btnReset.addEventListener("click", () => {
    settings = { ...DEFAULTS };
    saveSettings();
    syncUI();
    startLoop();
  });

  setupBtn.addEventListener("click", openSetup);
  pauseBtn.addEventListener("click", togglePause);
  fsBtn.addEventListener("click", toggleFullscreen);

  // Canvas click/double-click/swipe
  let touchStartX = 0, touchStartY = 0;
  [canvas, glCanvas].forEach((el) => {
    el.addEventListener("click", () => {
      if (!dialog.open) openSetup();
    });
    el.addEventListener("dblclick", () => {
      if (!dialog.open) toggleFullscreen();
    });
    el.addEventListener("touchstart", (e) => {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    el.addEventListener("touchend", (e) => {
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      if (Math.hypot(dx, dy) > 48 && !dialog.open) {
        dismissIntro();
        if (Math.abs(dx) > Math.abs(dy)) stepMode(dx < 0 ? 1 : -1);
        else stepSpeed(dy < 0 ? 1 : -1);
      }
    }, { passive: true });
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "SELECT") return;
    if (dialog.open) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") return;
    }
    if (e.code === "Space") { e.preventDefault(); dismissIntro(); togglePause(); }
    else if (e.key === "ArrowLeft" && !dialog.open) { dismissIntro(); stepMode(-1); }
    else if (e.key === "ArrowRight" && !dialog.open) { dismissIntro(); stepMode(1); }
    else if (e.key === "ArrowUp" && !dialog.open) { dismissIntro(); stepSpeed(1); }
    else if (e.key === "ArrowDown" && !dialog.open) { dismissIntro(); stepSpeed(-1); }
    else if ((e.key === "s" || e.key === "S") && !dialog.open) { openSetup(); }
    else if (e.key === "f" || e.key === "F") { toggleFullscreen(); }
    else if (e.key === "c" || e.key === "C") {
      const idx = CLOCK_FORMATS.findIndex((x) => x.id === settings.clockFormat);
      settings.clockFormat = CLOCK_FORMATS[(idx + 1) % CLOCK_FORMATS.length].id;
      saveSettings(); syncUI();
      showHud(`Clock ${CLOCK_FORMATS.find((x) => x.id === settings.clockFormat).label}`);
    }
    wakeUI();
  });

  window.addEventListener("pointermove", wakeUI, { passive: true });
  window.addEventListener("resize", resizeCanvas, { passive: true });
  window.addEventListener("hashchange", () => {
    settings = loadSettings();
    syncUI();
  });
  document.addEventListener("fullscreenchange", syncUI);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopLoop();
    else startLoop();
    updateWakeLock();
  });
  stage.addEventListener("contentvisibilityautostatechange", (event) => {
    skippedByVisibility = Boolean(event.skipped);
    if (skippedByVisibility) stopLoop();
    else startLoop();
  });
  reduceMotionQuery.addEventListener("change", (event) => {
    reduceMotion = event.matches;
  });

  // Auto-hide intro after 3.2s
  window.setTimeout(dismissIntro, 3200);
  window.setInterval(updateClock, 15000);

  syncUI();
  resizeCanvas();
  wakeUI();
  updateWakeLock();
  startLoop();
})();

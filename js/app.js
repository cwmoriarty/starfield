/* Starfield — Period-correct Windows 95 Display Properties (desk.cpl) controller
 * Only authentic 1995 behavior:
 *   - Miniature live preview inside the beige CRT monitor mockup
 *   - Screen Saver dropdown (147 savers & demos), Settings... dialog, Preview button, Wait minutes
 *   - Full-screen Preview hides cursor immediately; ANY mouse move, click, or keypress exits Preview
 *   - Idle Wait timer automatically launches Preview just like Windows 95
 */
(function () {
  "use strict";

  const STORAGE_KEY = "starfield_win95_prefs_v1";

  const CORE_MODES = [
    { id: "starfield", label: "Starfield Simulation" },
    { id: "mystify", label: "Mystify Your Mind" },
    { id: "warp", label: "Warp Drive" },
    { id: "apples", label: "Flying Apples" }
  ];

  const EXTRA_MODES = (window.StarfieldRetroModes?.LIST || []).map((m) => ({
    id: m.id,
    label: m.label
  }));

  const MS_PLUS98_MODES = (window.StarfieldMSPlus98?.LIST || []).map((m) => ({
    id: m.id,
    label: m.label
  }));

  const MACOS_PPC_MODES = (window.StarfieldMacOSPPC?.LIST || []).map((m) => ({
    id: m.id,
    label: m.label
  }));

  const THIRD_PARTY_MODES = (window.StarfieldThirdParty?.LIST || []).map((m) => ({
    id: m.id,
    label: m.label
  }));

  const DEMOSCENE_MODES = (window.StarfieldDemoscene?.LIST || []).map((m) => ({
    id: m.id,
    label: m.label
  }));

  const PLATFORM_COMPLETE_MODES = (window.StarfieldPlatformComplete?.LIST || []).map((m) => ({
    id: m.id,
    label: m.label
  }));

  const ALL_MODES = CORE_MODES.concat(EXTRA_MODES, MS_PLUS98_MODES, MACOS_PPC_MODES, THIRD_PARTY_MODES, DEMOSCENE_MODES, PLATFORM_COMPLETE_MODES);
  const MODE_IDS = new Set(ALL_MODES.map((m) => m.id));

  const PALETTES = {
    ega: {
      name: "EGA / VGA Color",
      starHorizon: "#2e2e2e", starFar: "#555555", starMid: "#aaaaaa", starNear: "#ffffff",
      appleQuads: ["#ff5555", "#55ff55", "#5555ff", "#ffff55"],
      mystify: [
        { lead: "#55ffff", mid: "#00aaaa", tail: "#004d61" },
        { lead: "#ff55ff", mid: "#aa00aa", tail: "#5c005c" },
        { lead: "#ffff55", mid: "#aaaa00", tail: "#5c5c00" }
      ]
    },
    amber: {
      name: "Amber Monochrome",
      starHorizon: "#381f00", starFar: "#754200", starMid: "#c77a0a", starNear: "#ffbd2e",
      appleQuads: ["#ffc233", "#e08f0f", "#b26605", "#f5a81e"],
      mystify: [
        { lead: "#ffd159", mid: "#c77a0a", tail: "#5c3400" },
        { lead: "#ffaa24", mid: "#9e5805", tail: "#4a2800" },
        { lead: "#ffe085", mid: "#b86b08", tail: "#543000" }
      ]
    },
    phosphor: {
      name: "Green Phosphor",
      starHorizon: "#082e0d", starFar: "#0f611a", starMid: "#24b838", starNear: "#66ff73",
      appleQuads: ["#73ff80", "#38dc4c", "#1aa32e", "#57f066"],
      mystify: [
        { lead: "#66ff73", mid: "#1eb330", tail: "#0b4d14" },
        { lead: "#99ff9e", mid: "#2ec73e", tail: "#105c19" },
        { lead: "#3de052", mid: "#158f24", tail: "#083d0f" }
      ]
    },
    mono: {
      name: "White Monochrome",
      starHorizon: "#2e2e2e", starFar: "#555555", starMid: "#aaaaaa", starNear: "#ffffff",
      appleQuads: ["#ffffff", "#cccccc", "#999999", "#e6e6e6"],
      mystify: [
        { lead: "#ffffff", mid: "#999999", tail: "#424242" },
        { lead: "#d1d1d1", mid: "#757575", tail: "#333333" },
        { lead: "#ebebeb", mid: "#8a8a8a", tail: "#3d3d3d" }
      ]
    }
  };

  const SPEED_MAP = { 1: 0.5, 2: 1.0, 3: 1.5, 4: 2.0 };
  const DENSITY_STARS = { low: 180, normal: 360, high: 540 };
  const DENSITY_APPLES = { low: 28, normal: 48, high: 72 };
  const DENSITY_POLYS = { low: 1, normal: 2, high: 3 };

  const APPLE_MASK = [
    ".........###....",
    "........####....",
    "........###.....",
    ".......##.......",
    "..#####..#####..",
    ".##############.",
    "##############..",
    "#############...",
    "############....",
    "############....",
    "#############...",
    "##############..",
    ".##############.",
    ".##############.",
    "..############..",
    "...##########...",
    "....###..###...."
  ];

  const EGA_APPLE_STRIPES = ["#61bb46", "#fdb827", "#f5821f", "#e03a3e", "#963d97", "#009ddc"];
  const appleSprites = {};
  for (const [key, pal] of Object.entries(PALETTES)) {
    const off = document.createElement("canvas");
    off.width = 16; off.height = 17;
    const octx = off.getContext("2d");
    for (let r = 0; r < APPLE_MASK.length; r++) {
      for (let c = 0; c < APPLE_MASK[r].length; c++) {
        if (APPLE_MASK[r][c] === "#") {
          if (key === "ega") {
            octx.fillStyle = r < 4 ? "#61bb46" : EGA_APPLE_STRIPES[Math.min(5, Math.floor((r - 4) / 2.2))];
          } else {
            octx.fillStyle = pal.appleQuads[r < 4 ? 0 : Math.floor((r - 4) / 3.3) % pal.appleQuads.length];
          }
          octx.fillRect(c, r, 1, 1);
        }
      }
    }
    appleSprites[key] = off;
  }

  function makeStars(count, seed, spread) {
    let s = seed >>> 0;
    const next = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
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
  const tri = (v) => { const m = ((v % 2) + 2) % 2; return m <= 1 ? m : 2 - m; };
  const horizonAlpha = (z) => (z > 0.96 ? 0.25 : z > 0.92 ? 0.5 : z > 0.88 ? 0.75 : 1.0);
  const WIN95_GL_IDS = new Set([
    "pipes3d", "maze3d", "flowerbox3d", "flyingobjects3d", "text3d",
    "sgi_gears", "sgi_atlantis", "beos_teapot", "sgi_hypercube", "sgi_electropaint",
    "x11_sproingies", "x11_glplanet", "x11_rubik", "x11_moebius", "x11_superquadrics",
    "next_swirl", "next_polyhedra", "osx_flurry"
  ]);

  // DOM Elements
  const displayWin = document.getElementById("display-dialog");
  const taskDisplay = document.getElementById("task-display");
  const iconDisplay = document.getElementById("icon-display");
  const trayClock = document.getElementById("tray-clock");
  const btnTrayAudio = document.getElementById("btn-tray-audio");

  const miniScreen = document.getElementById("mini-screen");
  const miniGLCanvas = document.getElementById("mini-gl-canvas");
  const mini2DCanvas = document.getElementById("mini-2d-canvas");
  const mini2DCtx = mini2DCanvas.getContext("2d");
  const miniAACanvas = document.getElementById("mini-aa-canvas");

  const previewStage = document.getElementById("preview-stage");
  const fullGLCanvas = document.getElementById("full-gl-canvas");
  const full2DCanvas = document.getElementById("full-2d-canvas");
  const full2DCtx = full2DCanvas.getContext("2d");
  const fullAACanvas = document.getElementById("full-aa-canvas");

  const optEffect = document.getElementById("opt-effect");
  const optWait = document.getElementById("opt-wait");
  const optPass = document.getElementById("opt-pass");
  const optStandby = document.getElementById("opt-standby");
  const optShutoff = document.getElementById("opt-shutoff");
  const btnWaitUp = document.getElementById("btn-wait-up");
  const btnWaitDown = document.getElementById("btn-wait-down");
  const btnSettings = document.getElementById("btn-settings");
  const btnPreview = document.getElementById("btn-preview");
  const btnOK = document.getElementById("btn-ok");
  const btnCancel = document.getElementById("btn-cancel");
  const btnApply = document.getElementById("btn-apply");
  const btnHelp = document.getElementById("btn-help");
  const btnCloseWin = document.getElementById("btn-close-win");
  const btnStart = document.getElementById("btn-start");

  const settingsDialog = document.getElementById("settings-dialog");
  const optRender = document.getElementById("opt-render");
  const optAspect = document.getElementById("opt-aspect");
  const optAA = document.getElementById("opt-aa");
  const optPalette = document.getElementById("opt-palette");
  const optDensity = document.getElementById("opt-density");
  const optSpeed = document.getElementById("opt-speed");
  const optSubWait = document.getElementById("opt-sub-wait");
  const optText = document.getElementById("opt-text");
  const optUseTime = document.getElementById("opt-usetime");
  const optAudio = document.getElementById("opt-audio");
  const optAudioVol = document.getElementById("opt-audio-vol");
  const rowAudioVol = document.getElementById("row-audio-vol");
  const optFeatured = document.getElementById("opt-featured");
  const optFavoritesOnly = document.getElementById("opt-favorites-only");
  const optFavoritesCount = document.getElementById("opt-favorites-count");
  const btnFav = document.getElementById("btn-fav");
  const optPhotosInput = document.getElementById("opt-photos-input");
  const btnPhotosAdd = document.getElementById("btn-photos-add");
  const btnPhotosClear = document.getElementById("btn-photos-clear");
  const optPhotosCount = document.getElementById("opt-photos-count");
  const saverOptsGroup = document.getElementById("saver-opts-group");
  const saverOptsLegend = document.getElementById("saver-opts-legend");
  const saverOptRows = Array.from(document.querySelectorAll("[data-saver-opt]"));
  const optMazeTheme = document.getElementById("opt-maze-theme");
  const optMazeOverlay = document.getElementById("opt-maze-overlay");
  const optPipeJoint = document.getElementById("opt-pipe-joint");
  const optPipeSurface = document.getElementById("opt-pipe-surface");
  const optToastDark = document.getElementById("opt-toast-dark");
  const optTextSpin = document.getElementById("opt-text-spin");
  const optTextSurface = document.getElementById("opt-text-surface");
  const optFlurryPreset = document.getElementById("opt-flurry-preset");
  const aboutSaverCount = document.getElementById("about-saver-count");
  const optFeaturedCount = document.getElementById("opt-featured-count");
  const btnSettingsOK = document.getElementById("btn-settings-ok");
  const btnSettingsCancel = document.getElementById("btn-settings-cancel");
  const btnSettingsClose = document.getElementById("btn-settings-close");

  const aboutDialog = document.getElementById("about-dialog");
  const btnAboutOK = document.getElementById("btn-about-ok");
  const btnAboutClose = document.getElementById("btn-about-close");

  const saverListbox = document.getElementById("saver-listbox");
  const uiTrigger = document.getElementById("ui-trigger");
  const uiTriggerLabel = document.getElementById("ui-trigger-label");
  const uiMenu = document.getElementById("ui-menu");
  const uiMenuGroup = document.getElementById("ui-menu-group");
  const uiTabs = Array.from(document.querySelectorAll("[data-ui-target]"));
  const clockSpans = Array.from(document.querySelectorAll("[data-clock]"));
  const metaTitleEls = Array.from(document.querySelectorAll("[data-meta-title]"));
  const metaSysEls = Array.from(document.querySelectorAll("[data-meta-sys]"));
  const metaVideoEls = Array.from(document.querySelectorAll("[data-meta-video]"));
  const metaRenderEls = Array.from(document.querySelectorAll("[data-meta-render]"));
  const metaDosEls = Array.from(document.querySelectorAll("[data-meta-dos]"));
  const metaWaitEls = Array.from(document.querySelectorAll("[data-meta-wait]"));

  const UI_THEMES = ["win95", "afterdark", "mame", "dos", "motif", "amiga"];
  const UI_THEME_SET = new Set(UI_THEMES);
  const UI_TITLES = {
    win95: "Display Properties - Starfield",
    afterdark: "After Dark 3.0 - Starfield",
    mame: "M.A.M.E. Vintage Savers - Starfield",
    dos: "QBASIC.EXE - SAVERS.BAS - Starfield",
    motif: "XScreenSaver 3.24 - Starfield",
    amiga: "Garshneblanker 3.6 - Starfield"
  };

  // WebGL engines (mini monitor + full-screen preview)
  const miniGL = window.StarfieldWin95GL ? new window.StarfieldWin95GL(miniGLCanvas) : null;
  const fullGL = window.StarfieldWin95GL ? new window.StarfieldWin95GL(fullGLCanvas) : null;
  const miniAA = window.StarfieldAA ? new window.StarfieldAA.AAProcessor(miniAACanvas) : null;
  const fullAA = window.StarfieldAA ? new window.StarfieldAA.AAProcessor(fullAACanvas) : null;
  const AA_IDS = new Set((window.StarfieldAA?.MODES || []).map((m) => m.id));
  if (AA_IDS.size === 0) AA_IDS.add("none");

  const FEATURED_IDS = new Set([
    "pipes3d", "maze3d", "flowerbox3d", "flyingobjects3d", "text3d",
    "fishtank", "ad_toasters", "sierra_castaway", "osx_flurry",
    "sgi_gears", "sgi_atlantis", "beos_teapot", "sgi_hypercube", "sgi_electropaint",
    "x11_sproingies", "x11_glplanet", "x11_rubik", "x11_moebius", "x11_superquadrics",
    "next_swirl", "next_polyhedra",
    "starfield", "warp", "mystify", "fireworks", "cityskyline", "raindropsglass",
    "plus95_space", "plus95_nature", "osx_beach", "osx_forest", "demo_elevated"
  ]);

  const DEFAULTS = {
    uiTheme: "win95",
    mode: "pipes3d",
    renderMode: "hd",
    aspectMode: "fill",
    aaMode: "none",
    palette: "ega",
    density: "normal",
    speedStep: 2,
    useTime: false,
    ambientAudio: false,
    audioVolume: 70,
    featuredOnly: false,
    favoritesOnly: false,
    favorites: [],
    customText: "",
    mazeTheme: "auto",
    mazeOverlay: false,
    pipeJoint: "mixed",
    pipeSurface: "auto",
    toastDarkness: "medium",
    textSpin: "auto",
    textSurface: "chrome",
    flurryPreset: "classic",
    waitMin: 15,
    passProtect: false,
    energyStandby: true,
    energyShutoff: false
  };

  if (aboutSaverCount) aboutSaverCount.textContent = String(MODE_IDS.size);
  if (optFeaturedCount) optFeaturedCount.textContent = String(FEATURED_IDS.size);

  function loadSettings() {
    let s = { ...DEFAULTS };
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (raw && typeof raw === "object") s = { ...s, ...raw };
    } catch {}
    const rawHash = window.location.hash.replace(/^#/, "");
    const h = new URLSearchParams(rawHash);
    if (rawHash.length > 0 && (h.has("mode") || h.has("ui") || h.has("render") || h.has("aa") || h.has("palette"))) {
      if (h.has("mode")) {
        // Canonical share URL: omitted visual hash params represent defaults
        s.uiTheme = DEFAULTS.uiTheme;
        s.renderMode = DEFAULTS.renderMode;
        s.aspectMode = DEFAULTS.aspectMode;
        s.aaMode = DEFAULTS.aaMode;
        s.palette = DEFAULTS.palette;
        s.density = DEFAULTS.density;
        s.speedStep = DEFAULTS.speedStep;
        s.customText = DEFAULTS.customText;
      }
    }
    if (h.has("ui") && UI_THEME_SET.has(h.get("ui"))) s.uiTheme = h.get("ui");
    if (h.has("mode")) {
      const hm = h.get("mode");
      if (hm === "maze3d_hd") { s.mode = "maze3d"; s.renderMode = "hd"; }
      else if (MODE_IDS.has(hm)) s.mode = hm;
    }
    if (h.has("render") && (h.get("render") === "original" || h.get("render") === "hd")) {
      s.renderMode = h.get("render");
    }
    if (h.has("aspect") && (h.get("aspect") === "fill" || h.get("aspect") === "4:3")) {
      s.aspectMode = h.get("aspect");
    }
    if (h.has("aa") && AA_IDS.has(h.get("aa"))) s.aaMode = h.get("aa");
    if (h.has("palette") && PALETTES[h.get("palette")]) s.palette = h.get("palette");
    if (h.has("density") && DENSITY_STARS[h.get("density")]) s.density = h.get("density");
    if (h.has("speed")) {
      const sp = Number(h.get("speed"));
      if (sp >= 1 && sp <= 4) s.speedStep = sp;
    }
    if (h.has("text")) s.customText = String(h.get("text")).slice(0, 24);
    if (s.mode === "maze3d_hd") { s.mode = "maze3d"; s.renderMode = "hd"; }
    if (!UI_THEME_SET.has(s.uiTheme)) s.uiTheme = "win95";
    if (!MODE_IDS.has(s.mode)) s.mode = "pipes3d";
    if (s.renderMode !== "original" && s.renderMode !== "hd") s.renderMode = "hd";
    if (s.aspectMode !== "fill" && s.aspectMode !== "4:3") s.aspectMode = "fill";
    if (!AA_IDS.has(s.aaMode)) s.aaMode = "none";
    if (!PALETTES[s.palette]) s.palette = "ega";
    if (!DENSITY_STARS[s.density]) s.density = "normal";
    s.speedStep = SPEED_MAP[Number(s.speedStep)] ? Number(s.speedStep) : 2;
    s.waitMin = Math.max(1, Math.min(99, parseInt(s.waitMin, 10) || 15));
    s.ambientAudio = false; // Always start muted until user explicitly enables sound
    s.audioVolume = Math.max(10, Math.min(100, parseInt(s.audioVolume, 10) || 70));
    s.featuredOnly = Boolean(s.featuredOnly);
    s.favoritesOnly = Boolean(s.favoritesOnly);
    s.favorites = Array.isArray(s.favorites) ? s.favorites.filter((id) => MODE_IDS.has(id)) : [];
    s.customText = typeof s.customText === "string" ? s.customText.slice(0, 24) : "";
    if (!["auto", "brick", "marble", "psych", "stone"].includes(s.mazeTheme)) s.mazeTheme = "auto";
    s.mazeOverlay = Boolean(s.mazeOverlay);
    if (!["mixed", "ball", "elbow"].includes(s.pipeJoint)) s.pipeJoint = "mixed";
    if (!["auto", "solid", "candy"].includes(s.pipeSurface)) s.pipeSurface = "auto";
    if (!["light", "medium", "dark", "burnt"].includes(s.toastDarkness)) s.toastDarkness = "medium";
    if (!["auto", "seesaw", "spin", "wobble", "tumble"].includes(s.textSpin)) s.textSpin = "auto";
    if (!["chrome", "solid"].includes(s.textSurface)) s.textSurface = "chrome";
    if (!["classic", "fire", "water", "psychedelic", "rgb"].includes(s.flurryPreset)) s.flurryPreset = "classic";
    delete s.scanlines;
    return s;
  }

  function saveSettings(s) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch {}
    const h = new URLSearchParams();
    h.set("mode", s.mode);
    if (s.uiTheme && s.uiTheme !== "win95") h.set("ui", s.uiTheme);
    if (s.renderMode === "original") h.set("render", "original");
    if (s.aspectMode === "4:3") h.set("aspect", "4:3");
    if (s.aaMode && s.aaMode !== "none") h.set("aa", s.aaMode);
    if (s.palette !== "ega") h.set("palette", s.palette);
    if (s.density && s.density !== "normal") h.set("density", s.density);
    if (s.speedStep && s.speedStep !== 2) h.set("speed", String(s.speedStep));
    if (s.customText && s.customText.trim()) h.set("text", s.customText.trim());
    try { window.history.replaceState(null, "", `#${h.toString()}`); } catch {}
  }

  let applied = loadSettings();
  let draft = { ...applied };
  let subBackup = null;
  let inPreview = false;
  let previewEnteredAt = 0;
  let previewMouseInit = false;
  let previewMouseX = 0;
  let previewMouseY = 0;
  let lastIdleResetAt = 0;
  let elapsed = 0.42;
  let lastTs = 0;
  let rafId = 0;
  let idleTimer = 0;
  let windowMinimized = false;
  let miniW = 212;
  let miniH = 152;
  let fullW = window.innerWidth;
  let fullH = window.innerHeight;
  let lastFullGL = null;
  let lastMiniGL = null;
  const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const MODE_META = {
    // Windows 95 (W95)
    starfield: ["W95", "Starfield Simulation"],
    mystify: ["W95", "Mystify Your Mind"],
    pipes3d: ["W95", "3D Pipes"],
    maze3d: ["W95", "3D Maze"],
    flowerbox3d: ["W95", "3D FlowerBox"],
    flyingobjects3d: ["W95", "3D Flying Objects"],
    text3d: ["W95", "3D Text"],
    marquee: ["W95", "Marquee"],
    bezier: ["W95", "Bezier"],
    win95_flyingwindows: ["W95", "Flying Windows"],
    // Microsoft Plus! for Windows 95 (P95)
    plus95_golden: ["P95", "The Golden Era"],
    plus95_davinci: ["P95", "Leonardo da Vinci"],
    plus95_science: ["P95", "Science"],
    plus95_mystery: ["P95", "Mystery"],
    plus95_nature: ["P95", "Nature"],
    plus95_insidepc: ["P95", "Inside Your Computer"],
    plus95_space: ["P95", "Space"],
    plus95_underwater: ["P95", "Underwater"],
    plus95_danger: ["P95", "Dangerous Creatures"],
    plus95_60s: ["P95", "The 60's USA"],
    plus95_jungle: ["P95", "Jungle"],
    plus95_travel: ["P95", "Travel"],
    plus95_sports: ["P95", "Sports"],
    // Windows 98 & Plus! 98 (W98 / P98)
    win98_flag: ["W98", "Flying Windows 98"],
    win98_channels: ["W98", "Channel Screen Saver"],
    win98_leaves: ["P98", "Falling Leaves"],
    win98_geometry: ["P98", "Geometry"],
    win98_organic: ["P98", "Organic Art"],
    win98_scifi: ["P98", "Science Fiction"],
    plus98_architecture: ["P98", "Architecture"],
    plus98_baseball: ["P98", "Baseball"],
    plus98_cityscape: ["P98", "Cityscape"],
    plus98_jazz: ["P98", "Jazz"],
    plus98_rocknroll: ["P98", "Rock 'n' Roll"],
    plus98_worldtraveler: ["P98", "World Traveler"],
    // Classic Mac OS (OS9)
    apples: ["OS9", "Flying Apples"],
    fishtank: ["OS9", "Fish Tank"],
    cityskyline: ["OS9", "City Skyline"],
    moire: ["OS9", "Moire"],
    kaleidoscope: ["OS9", "Kaleidoscope"],
    raindropsglass: ["OS9", "Window Rain"],
    // Mac OS X PowerPC G3 / G4 / G5 (OS10.0–10.5)
    osx_computername: ["OS10.0", "Computer Name"],
    osx_abstract: ["OS10.0", "Abstract"],
    osx_cosmos: ["OS10.0", "Cosmos"],
    osx_beach: ["OS10.0", "Beach"],
    osx_forest: ["OS10.0", "Forest"],
    osx_floatingapple: ["OS10.1", "Aqua Apple"],
    osx_flurry: ["OS10.2", "Flurry"],
    osx_naturepatterns: ["OS10.3", "Nature Patterns"],
    osx_spectrum: ["OS10.4", "Spectrum"],
    osx_rss: ["OS10.4", "RSS Visualizer"],
    osx_itunes: ["OS10.4", "iTunes Artwork"],
    osx_arabesque: ["OS10.5", "Arabesque"],
    osx_shell: ["OS10.5", "Shell"],
    osx_wordoftheday: ["OS10.5", "Word of the Day"],
    osx_papershadow: ["OS10.5", "Paper Shadow"],
    osx_mosaic: ["OS10.4", "Mosaic"],
    osx_shiftingtiles: ["OS10.5", "Shifting Tiles"],
    osx_message: ["OS10.5", "Floating Message"],
    osx_reflections: ["OS10.5", "Reflections"],
    // DOS / Amiga / Arcade / 1991–1998 Classics
    warp: ["DOS", "Warp Drive"],
    fire: ["DOS", "Fire"],
    plasma: ["DOS", "Plasma"],
    tunnel3d: ["DOS", "3D Tunnel"],
    mandelbrot: ["DOS", "Mandelbrot"],
    julia: ["DOS", "Julia"],
    hopalong: ["DOS", "Hopalong"],
    metaballs: ["DOS", "Metaballs"],
    starburst: ["DOS", "Starburst"],
    gridflight: ["DOS", "Grid Flight"],
    bounceball: ["AMIGA", "Bounce Ball"],
    rasterbars: ["AMIGA", "Raster Bars"],
    checkerboard: ["AMIGA", "Checkerboard"],
    pong: ["ARC", "Pong"],
    breakout: ["ARC", "Breakout"],
    snake: ["ARC", "Snake"],
    life: ["90s", "Game of Life"],
    langtonsant: ["90s", "Langton's Ant"],
    fireworks: ["90s", "Fireworks"],
    lissajous: ["90s", "Lissajous"],
    rain: ["90s", "Rain"],
    snowfall: ["90s", "Snowfall"],
    lightning: ["90s", "Lightning"],
    spirograph: ["90s", "Spirograph"],
    radar: ["90s", "Radar"],
    bouncingclock: ["90s", "Bouncing Clock"],
    ribbons: ["90s", "Ribbons"],
    spiral: ["90s", "Spiral"],
    swirl: ["90s", "Swirl"],
    waves: ["90s", "Waves"],
    sierpinski: ["90s", "Sierpinski"],
    dragoncurve: ["90s", "Dragon Curve"],
    fractaltree: ["90s", "Fractal Tree"],
    kochsnowflake: ["90s", "Koch Snowflake"],
    lorenz: ["90s", "Lorenz"],
    rossler: ["90s", "Rossler"],
    harmonograph: ["90s", "Harmonograph"],
    pendulumwave: ["90s", "Pendulum Wave"],
    orbits: ["90s", "Orbits"],
    helix: ["90s", "Helix"],
    cubefield: ["90s", "Cube Field"],
    circuit: ["90s", "Circuit"],
    sonar: ["90s", "Sonar"],
    tvstatic: ["90s", "TV Static"],
    // After Dark, Sierra & 3rd-Party (AD / W31)
    ad_toasters: ["AD", "Flying Toasters"],
    sierra_castaway: ["W31", "Johnny Castaway"],
    ad_daredevil: ["AD", "Daredevil Dan"],
    ad_hardrain: ["AD", "Hard Rain"],
    ad_starrynight: ["AD", "Starry Night"],
    ad_mowingman: ["AD", "Mowing Man"],
    ad_spotlight: ["AD", "Spotlight"],
    ad_stringart: ["AD", "String Art"],
    ad_lunatic: ["AD", "Lunatic Fringe"],
    ad_baddog: ["AD", "Bad Dog"],
    ad_aquarium: ["AD", "Tropical Reef"],
    ad_globe: ["AD", "Globe"],
    ad_worms: ["AD", "Can of Worms"],
    ad_satori: ["AD", "Satori"],
    ad_nocturnes: ["AD", "Nocturnes"],
    ad_hallofmirrors: ["AD", "Hall of Mirrors"],
    ad_ray: ["AD", "Ray (Chrome Spheres)"],
    // Unix / XScreenSaver / SGI / NeXT / BeOS
    x11_boids: ["X11", "Flocking Boids"],
    x11_substrate: ["X11", "Substrate"],
    x11_truchet: ["X11", "Truchet Tiles"],
    x11_penrose: ["X11", "Penrose Aperiodic"],
    x11_pyro: ["X11", "Pyro"],
    x11_rorschach: ["X11", "Rorschach"],
    x11_coral: ["X11", "Coral Growth"],
    x11_glmatrix: ["X11", "GLMatrix"],
    x11_voronoi: ["X11", "Voronoi Cells"],
    x11_sproingies: ["X11", "Sproingies"],
    x11_glplanet: ["X11", "GLPlanet"],
    x11_rubik: ["X11", "Rubik's Cube"],
    x11_moebius: ["X11", "Moebius"],
    x11_superquadrics: ["X11", "Superquadrics"],
    sgi_gears: ["SGI", "Gears (glxgears)"],
    sgi_atlantis: ["SGI", "Atlantis"],
    sgi_hypercube: ["SGI", "4D Hypercube"],
    sgi_electropaint: ["SGI", "ElectroPaint"],
    next_swirl: ["NeXT", "BackSpace Cube"],
    next_polyhedra: ["NeXT", "Polyhedra"],
    beos_teapot: ["BeOS", "Utah Teapot 3D"],
    // Commodore 64 / Amiga / Atari ST
    c64_10print: ["C64", "10 PRINT Maze"],
    c64_basic: ["C64", "READY Cursor"],
    c64_rasters: ["C64", "VIC-II Rasters"],
    c64_dycp: ["C64", "DYCP Scroller"],
    c64_sprites: ["C64", "Sprite Mux"],
    amiga_guru: ["AMIGA", "Guru Meditation"],
    amiga_vectorballs: ["AMIGA", "Vector Balls"],
    amiga_glenz: ["AMIGA", "Glenz Vectors"],
    amiga_twister: ["AMIGA", "Twister Bar"],
    amiga_bobs: ["AMIGA", "Unlimited Bobs"],
    st_tunnel: ["ST", "Star Tunnel"],
    st_palette: ["ST", "Palette Cycle"],
    st_cubes: ["ST", "Wire Cubes"],
    st_wave: ["ST", "Blitter Wave"],
    // ZX Spectrum / BBC Micro / Acorn / X68000 / PC-98 / MSX / Apple II
    zx_tapeloader: ["ZX", "Tape Loader"],
    zx_attrclash: ["ZX", "Attribute Clash"],
    zx_elite: ["ZX", "Wireframe Ship"],
    bbc_teletext: ["BBC", "Mode 7 Teletext"],
    acorn_solid: ["ACORN", "Archimedes Solid"],
    acorn_mandel: ["ACORN", "RISC Plasma"],
    x68k_cybergrid: ["X68K", "Neon Grid"],
    x68k_starlanes: ["X68K", "Star Lanes"],
    pc98_sunset: ["PC98", "Dither Sunset"],
    pc98_kanji: ["PC98", "Terminal Rain"],
    msx_sprites: ["MSX", "VDP Waves"],
    msx_city: ["MSX", "Night Flight"],
    a2_hgr: ["A2", "HGR Spirograph"],
    a2_lores: ["A2", "Lo-Res Quilt"],
    // Demoscene Productions (DEMO)
    demo_secondreality: ["DEMO", "Second Reality (1993)"],
    demo_stateoftheart: ["DEMO", "State of the Art (1992)"],
    demo_elevated: ["DEMO", "Elevated 4K (2009)"],
    demo_fr08: ["DEMO", ".the .product (2000)"],
    demo_coppermaster: ["DEMO", "Copper Master (Amiga)"],
    demo_rotozoom: ["DEMO", "Rotozoom & Scroller"]
  };

  const PLATFORM_FOLDERS = [
    {
      label: "Windows 95 (W95)",
      ids: ["pipes3d", "maze3d", "flowerbox3d", "flyingobjects3d", "text3d", "starfield", "win95_flyingwindows", "mystify", "marquee", "bezier"]
    },
    {
      label: "Microsoft Plus! 95 (P95)",
      ids: ["plus95_golden", "plus95_davinci", "plus95_science", "plus95_mystery", "plus95_nature", "plus95_insidepc", "plus95_space", "plus95_underwater", "plus95_danger", "plus95_60s", "plus95_jungle", "plus95_travel", "plus95_sports"]
    },
    {
      label: "Windows 98 & Plus! 98 (W98 / P98)",
      ids: ["win98_flag", "win98_channels", "win98_leaves", "win98_geometry", "win98_organic", "win98_scifi", "plus98_architecture", "plus98_baseball", "plus98_cityscape", "plus98_jazz", "plus98_rocknroll", "plus98_worldtraveler"]
    },
    {
      label: "Classic Mac OS (OS9)",
      ids: ["apples", "fishtank", "cityskyline", "moire", "kaleidoscope", "raindropsglass"]
    },
    {
      label: "Mac OS X PowerPC (OS10.0-10.5)",
      ids: ["osx_computername", "osx_abstract", "osx_cosmos", "osx_beach", "osx_forest", "osx_floatingapple", "osx_flurry", "osx_naturepatterns", "osx_spectrum", "osx_rss", "osx_itunes", "osx_mosaic", "osx_arabesque", "osx_shell", "osx_wordoftheday", "osx_papershadow", "osx_shiftingtiles", "osx_message", "osx_reflections"]
    },
    {
      label: "After Dark & Sierra (AD / W31)",
      ids: ["ad_toasters", "sierra_castaway", "ad_daredevil", "ad_hardrain", "ad_starrynight", "ad_mowingman", "ad_spotlight", "ad_stringart", "ad_lunatic", "ad_baddog", "ad_aquarium", "ad_globe", "ad_worms", "ad_satori", "ad_nocturnes", "ad_hallofmirrors", "ad_ray"]
    },
    {
      label: "Unix / SGI / NeXT / BeOS",
      ids: ["sgi_gears", "sgi_atlantis", "sgi_electropaint", "sgi_hypercube", "x11_sproingies", "x11_glplanet", "x11_rubik", "x11_moebius", "x11_superquadrics", "x11_glmatrix", "x11_boids", "x11_substrate", "x11_truchet", "x11_penrose", "x11_pyro", "x11_rorschach", "x11_coral", "x11_voronoi", "next_swirl", "next_polyhedra", "beos_teapot"]
    },
    {
      label: "C64 / Amiga / Atari ST",
      ids: ["c64_10print", "c64_basic", "c64_rasters", "c64_dycp", "c64_sprites", "amiga_guru", "amiga_vectorballs", "amiga_glenz", "amiga_twister", "amiga_bobs", "bounceball", "rasterbars", "checkerboard", "st_tunnel", "st_palette", "st_cubes", "st_wave"]
    },
    {
      label: "ZX / BBC / Acorn / X68K / PC98 / MSX / A2",
      ids: ["zx_tapeloader", "zx_attrclash", "zx_elite", "bbc_teletext", "acorn_solid", "acorn_mandel", "x68k_cybergrid", "x68k_starlanes", "pc98_sunset", "pc98_kanji", "msx_sprites", "msx_city", "a2_hgr", "a2_lores"]
    },
    {
      label: "Demoscene Productions (DEMO)",
      ids: ["demo_secondreality", "demo_stateoftheart", "demo_elevated", "demo_fr08", "demo_coppermaster", "demo_rotozoom"]
    },
    {
      label: "MS-DOS VGA Classics (DOS)",
      ids: ["warp", "fire", "plasma", "tunnel3d", "mandelbrot", "julia", "hopalong", "metaballs", "starburst", "gridflight"]
    },
    {
      label: "Arcade & 1990s PC Classics",
      ids: ["pong", "breakout", "snake", "life", "langtonsant", "fireworks", "lissajous", "rain", "snowfall", "lightning", "spirograph", "radar", "bouncingclock", "ribbons", "spiral", "swirl", "waves", "sierpinski", "dragoncurve", "fractaltree", "kochsnowflake", "lorenz", "rossler", "harmonograph", "pendulumwave", "orbits", "helix", "cubefield", "circuit", "sonar", "tvstatic"]
    }
  ];

  // Populate dropdown AND shared vintage scrollable listbox organized in collapsible platform folders
  const addedModeIds = new Set();
  const ORDERED_MODE_IDS = [];
  const listboxRows = new Map();
  const modeFolderMap = new Map();
  const folderHeaders = new Map();
  const folderRowsMap = new Map();
  const collapsedFolders = new Set();
  const modeById = new Map(ALL_MODES.map((m) => [m.id, m]));

  function setFolderCollapsed(fIdx, collapsed) {
    const hdr = folderHeaders.get(fIdx);
    const rows = folderRowsMap.get(fIdx) || [];
    if (collapsed) collapsedFolders.add(fIdx);
    else collapsedFolders.delete(fIdx);
    if (hdr) hdr.setAttribute("aria-expanded", collapsed ? "false" : "true");
    for (let i = 0; i < rows.length; i++) {
      rows[i].classList.toggle("is-folder-hidden", collapsed);
    }
  }

  function appendListboxRow(id, code, title, fIdx) {
    if (!saverListbox) return;
    const hw = window.StarfieldVintageHW;
    const spec = hw ? hw.getSpec(id, code) : { year: "1995" };
    const dosName = hw ? hw.toDosName(id) : id.slice(0, 8).toUpperCase();
    const row = document.createElement("div");
    row.className = "saver-option";
    row.id = `saver-row-${id}`;
    row.setAttribute("role", "option");
    row.setAttribute("aria-selected", "false");
    row.dataset.mode = id;
    row.dataset.folderIdx = String(fIdx);

    const sDos = document.createElement("span");
    sDos.className = "row-dos";
    sDos.textContent = dosName;
    const sTitle = document.createElement("span");
    sTitle.className = "row-title";
    sTitle.textContent = title;
    const sCode = document.createElement("span");
    sCode.className = "row-code";
    sCode.textContent = code;
    const sYear = document.createElement("span");
    sYear.className = "row-year";
    sYear.textContent = spec.year;

    row.append(sDos, sTitle, sCode, sYear);
    saverListbox.appendChild(row);
    listboxRows.set(id, row);
    modeFolderMap.set(id, fIdx);
    if (!folderRowsMap.has(fIdx)) folderRowsMap.set(fIdx, []);
    folderRowsMap.get(fIdx).push(row);
  }

  PLATFORM_FOLDERS.forEach((folder, fIdx) => {
    const grp = document.createElement("optgroup");
    grp.label = folder.label;
    let hdr = null;
    let countInFolder = 0;
    folder.ids.forEach((id) => {
      if (!modeById.has(id) || addedModeIds.has(id)) return;
      if (!hdr && saverListbox) {
        hdr = document.createElement("div");
        hdr.className = "saver-group-hdr";
        hdr.dataset.folderIdx = String(fIdx);
        hdr.setAttribute("role", "presentation");
        hdr.setAttribute("aria-expanded", "true");
        const titleSpan = document.createElement("span");
        titleSpan.textContent = folder.label;
        const countSpan = document.createElement("span");
        countSpan.className = "hdr-count";
        hdr.append(titleSpan, countSpan);
        saverListbox.appendChild(hdr);
        folderHeaders.set(fIdx, hdr);
      }
      const meta = MODE_META[id];
      const code = meta ? meta[0] : "90s";
      const title = meta ? meta[1] : modeById.get(id).label;
      const o = document.createElement("option");
      o.value = id;
      o.textContent = meta ? `${code}: ${title}` : title;
      grp.appendChild(o);
      addedModeIds.add(id);
      ORDERED_MODE_IDS.push(id);
      countInFolder++;
      appendListboxRow(id, code, title, fIdx);
    });
    if (hdr) {
      const cEl = hdr.querySelector(".hdr-count");
      if (cEl) cEl.textContent = `(${countInFolder})`;
    }
    if (grp.children.length > 0) optEffect.appendChild(grp);
  });
  ALL_MODES.forEach((m) => {
    if (addedModeIds.has(m.id)) return;
    const o = document.createElement("option");
    o.value = m.id;
    o.textContent = m.label;
    optEffect.appendChild(o);
    ORDERED_MODE_IDS.push(m.id);
    appendListboxRow(m.id, "90s", m.label, -1);
  });
  if (optAA) {
    const aaList = window.StarfieldAA?.MODES || [{ id: "none", label: "Off (Nearest)" }];
    for (const m of aaList) {
      const o = document.createElement("option");
      o.value = m.id;
      o.textContent = m.label;
      optAA.appendChild(o);
    }
  }
  Object.entries(PALETTES).forEach(([k, v]) => {
    const o = document.createElement("option");
    o.value = k;
    o.textContent = v.name;
    optPalette.appendChild(o);
  });

  function formatClock() {
    const now = new Date();
    let h = now.getHours();
    const m = String(now.getMinutes()).padStart(2, "0");
    const ampm = h < 12 ? "AM" : "PM";
    h = h % 12 || 12;
    return `${h}:${m} ${ampm}`;
  }

  function formatClockSeconds() {
    const now = new Date();
    let h = now.getHours();
    const m = String(now.getMinutes()).padStart(2, "0");
    const sec = String(now.getSeconds()).padStart(2, "0");
    h = h % 12 || 12;
    return `${h}:${m}:${sec}`;
  }

  function updateTrayClock() {
    const txt = formatClock();
    trayClock.textContent = txt;
    for (const el of clockSpans) el.textContent = txt;
  }

  function moveNodePreserveState(targetParent, node) {
    if (!targetParent || !node || node.parentElement === targetParent) return;
    if ("moveBefore" in Element.prototype) {
      targetParent.moveBefore(node, null);
    } else {
      targetParent.insertBefore(node, null);
    }
  }

  let activeSelectedRow = null;
  function syncListboxSelection(scrollIntoView) {
    if (!saverListbox) return;
    const fIdx = modeFolderMap.get(draft.mode);
    if (fIdx !== undefined && collapsedFolders.has(fIdx)) {
      setFolderCollapsed(fIdx, false);
    }
    const nextRow = listboxRows.get(draft.mode);
    if (activeSelectedRow && activeSelectedRow !== nextRow) {
      activeSelectedRow.setAttribute("aria-selected", "false");
    }
    if (nextRow) {
      nextRow.setAttribute("aria-selected", "true");
      saverListbox.setAttribute("aria-activedescendant", nextRow.id);
      activeSelectedRow = nextRow;
      if (scrollIntoView && draft.uiTheme !== "win95") {
        if (draft.mode === ORDERED_MODE_IDS[0]) {
          saverListbox.scrollTop = 0;
        } else {
          nextRow.scrollIntoView({ block: "nearest" });
        }
      }
    }
  }

  function updateMetadataReadouts() {
    const meta = MODE_META[draft.mode];
    const code = meta ? meta[0] : "90s";
    const title = meta ? meta[1] : (modeById.get(draft.mode)?.label || draft.mode);
    const hw = window.StarfieldVintageHW;
    const spec = hw ? hw.getSpec(draft.mode, code) : { sys: "Vintage PC", year: "1995", video: "VGA" };
    const dosName = hw ? hw.toDosName(draft.mode) : draft.mode.toUpperCase();
    const aaLabel = window.StarfieldAA?.MODE_MAP?.[draft.aaMode]?.label || "Nearest";
    const renderTxt = `${draft.renderMode === "hd" ? "High Def" : "Original"} / ${aaLabel}`;

    for (const el of metaTitleEls) el.textContent = title;
    for (const el of metaSysEls) el.textContent = `${spec.sys} (${spec.year})`;
    for (const el of metaVideoEls) el.textContent = spec.video;
    for (const el of metaRenderEls) el.textContent = renderTxt;
    for (const el of metaDosEls) el.textContent = dosName;
    for (const el of metaWaitEls) el.textContent = String(draft.waitMin);
  }

  function applyUITheme(theme, persist = false) {
    const nextTheme = UI_THEME_SET.has(theme) ? theme : "win95";
    draft.uiTheme = nextTheme;
    applied.uiTheme = nextTheme;
    document.body.dataset.ui = nextTheme;
    document.title = UI_TITLES[nextTheme] || UI_TITLES.win95;

    if (nextTheme === "win95" && windowMinimized) {
      windowMinimized = false;
      displayWin.hidden = false;
      taskDisplay.classList.add("is-active");
    }

    for (const t of UI_THEMES) {
      const shell = document.getElementById(`shell-${t}`);
      if (shell) shell.hidden = t !== nextTheme;
    }
    for (const btn of uiTabs) {
      const active = btn.dataset.uiTarget === nextTheme;
      btn.setAttribute("aria-checked", active ? "true" : "false");
      if (active) {
        if (uiTriggerLabel) uiTriggerLabel.textContent = btn.dataset.uiShort || btn.textContent.trim();
        if (uiMenu && uiMenu.matches(":popover-open")) {
          btn.scrollIntoView({ block: "nearest" });
        }
      }
    }

    const previewSlot = document.getElementById(`slot-${nextTheme}`);
    moveNodePreserveState(previewSlot, miniScreen);

    if (nextTheme !== "win95") {
      const listSlot = document.getElementById(`list-slot-${nextTheme}`);
      moveNodePreserveState(listSlot, saverListbox);
    }

    syncListboxSelection(true);
    updateMetadataReadouts();
    resizeCanvases();
    if (persist) saveSettings(applied);
  }

  function stepUITheme(delta) {
    const idx = UI_THEMES.indexOf(draft.uiTheme);
    const next = UI_THEMES[((idx < 0 ? 0 : idx) + delta + UI_THEMES.length) % UI_THEMES.length];
    applyUITheme(next, true);
  }

  function selectMode(modeId, scrollList = true) {
    if (!MODE_IDS.has(modeId)) return;
    draft.mode = modeId;
    if (draft.uiTheme !== "win95") {
      applied.mode = modeId;
      saveSettings(applied);
    }
    syncControls(scrollList);
    resizeCanvases();
    if (!inPreview) resetIdleTimer();
  }

  function activeOrderedIds() {
    if (draft.favoritesOnly && draft.favorites.length > 0) {
      const favSet = new Set(draft.favorites);
      const favs = ORDERED_MODE_IDS.filter((id) => favSet.has(id));
      if (favs.length) return favs;
    }
    if (!draft.featuredOnly) return ORDERED_MODE_IDS;
    const filtered = ORDERED_MODE_IDS.filter((id) => FEATURED_IDS.has(id));
    return filtered.length ? filtered : ORDERED_MODE_IDS;
  }

  function toggleFavoriteMode(modeId = draft.mode) {
    const set = new Set(draft.favorites);
    if (set.has(modeId)) set.delete(modeId);
    else set.add(modeId);
    draft.favorites = Array.from(set);
    applied.favorites = [...draft.favorites];
    if (draft.favorites.length === 0 && draft.favoritesOnly) {
      draft.favoritesOnly = false;
      applied.favoritesOnly = false;
    }
    saveSettings(applied);
    syncControls();
  }

  let customPhotoUrls = [];
  window.__starfieldCustomPhotos = [];

  const PHOTO_DB_NAME = "starfield_photos_v1";
  const PHOTO_STORE = "photos";

  function openPhotoDB() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") { reject(new Error("no idb")); return; }
      const req = indexedDB.open(PHOTO_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(PHOTO_STORE)) db.createObjectStore(PHOTO_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("idb open failed"));
    });
  }

  async function savePhotoBlobsToDB(blobs) {
    try {
      const db = await openPhotoDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(PHOTO_STORE, "readwrite");
        const store = tx.objectStore(PHOTO_STORE);
        store.clear();
        blobs.forEach((blob, idx) => store.put(blob, `p_${idx}`));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    } catch {}
  }

  async function clearPhotoDB() {
    try {
      const db = await openPhotoDB();
      await new Promise((resolve) => {
        const tx = db.transaction(PHOTO_STORE, "readwrite");
        tx.objectStore(PHOTO_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
      db.close();
    } catch {}
  }

  let photoLoadGen = 0;

  function decodeBlobsToImages(blobs, gen = photoLoadGen) {
    if (gen !== photoLoadGen) return Promise.resolve([]);
    for (const u of customPhotoUrls) { try { URL.revokeObjectURL(u); } catch {} }
    customPhotoUrls = [];
    if (!blobs || !blobs.length) {
      window.__starfieldCustomPhotos = [];
      syncCustomPhotosUI();
      return Promise.resolve([]);
    }
    return new Promise((resolve) => {
      const loaded = [];
      let pending = blobs.length;
      const finish = () => {
        if (gen !== photoLoadGen) { resolve([]); return; }
        window.__starfieldCustomPhotos = loaded;
        syncCustomPhotosUI();
        resolve(loaded);
      };
      for (const blob of blobs) {
        const url = URL.createObjectURL(blob);
        customPhotoUrls.push(url);
        const img = new Image();
        img.onload = () => {
          if (gen === photoLoadGen) loaded.push(img);
          pending--;
          if (pending <= 0) finish();
        };
        img.onerror = () => {
          pending--;
          if (pending <= 0) finish();
        };
        img.src = url;
      }
    });
  }

  async function compressPhotoForStorage(file) {
    let url = "";
    try {
      url = URL.createObjectURL(file);
      const img = await new Promise((res, rej) => {
        const el = new Image();
        el.onload = () => res(el);
        el.onerror = rej;
        el.src = url;
      });
      const maxDim = 1920;
      const scale = Math.min(1, maxDim / Math.max(1, img.naturalWidth, img.naturalHeight));
      const tw = Math.max(1, Math.round(img.naturalWidth * scale));
      const th = Math.max(1, Math.round(img.naturalHeight * scale));
      const c = document.createElement("canvas");
      c.width = tw;
      c.height = th;
      c.getContext("2d").drawImage(img, 0, 0, tw, th);
      const blob = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.86));
      return blob || file;
    } catch {
      return file;
    } finally {
      if (url) { try { URL.revokeObjectURL(url); } catch {} }
    }
  }

  function syncCustomPhotosUI() {
    const count = window.__starfieldCustomPhotos.length;
    if (optPhotosCount) optPhotosCount.textContent = count > 0 ? `${count} photo${count === 1 ? "" : "s"}` : "Built-in";
    if (btnPhotosClear) btnPhotosClear.hidden = count === 0;
  }

  async function loadCustomPhotoFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f && f.type && f.type.startsWith("image/")).slice(0, 24);
    if (!files.length) return;
    const gen = ++photoLoadGen;
    const blobs = await Promise.all(files.map(compressPhotoForStorage));
    if (gen !== photoLoadGen) return;
    await decodeBlobsToImages(blobs, gen);
    if (gen !== photoLoadGen) return;
    await savePhotoBlobsToDB(blobs);
  }

  function clearCustomPhotos() {
    photoLoadGen++;
    for (const u of customPhotoUrls) { try { URL.revokeObjectURL(u); } catch {} }
    customPhotoUrls = [];
    window.__starfieldCustomPhotos = [];
    if (optPhotosInput) optPhotosInput.value = "";
    syncCustomPhotosUI();
    clearPhotoDB();
  }

  (async function hydrateCustomPhotosFromDB() {
    const gen = photoLoadGen;
    try {
      const db = await openPhotoDB();
      const blobs = await new Promise((resolve) => {
        const tx = db.transaction(PHOTO_STORE, "readonly");
        const req = tx.objectStore(PHOTO_STORE).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      });
      db.close();
      if (gen !== photoLoadGen) return;
      if (blobs.length > 0) await decodeBlobsToImages(blobs, gen);
    } catch {}
  })();

  function applyFeaturedFilter() {
    const useFav = Boolean(draft.favoritesOnly && draft.favorites.length > 0);
    const favSet = useFav ? new Set(draft.favorites) : null;
    const onlyFeat = !useFav && Boolean(draft.featuredOnly);
    const isHidden = (id) => (useFav ? !favSet.has(id) : (onlyFeat && !FEATURED_IDS.has(id)));
    if (optEffect) {
      for (const grp of optEffect.querySelectorAll("optgroup")) {
        let vis = 0;
        for (const opt of grp.querySelectorAll("option")) {
          const hide = isHidden(opt.value);
          opt.hidden = hide;
          if (!hide) vis++;
        }
        grp.hidden = vis === 0;
      }
    }
    for (const [fIdx, rows] of folderRowsMap.entries()) {
      let vis = 0;
      for (const row of rows) {
        const hide = isHidden(row.dataset.mode);
        row.hidden = hide;
        if (!hide) vis++;
      }
      const hdr = folderHeaders.get(fIdx);
      if (hdr) hdr.hidden = vis === 0;
    }
    if (isHidden(draft.mode)) {
      const pool = activeOrderedIds();
      draft.mode = pool[0] || "pipes3d";
    }
  }

  function syncAudio() {
    const on = Boolean(draft.ambientAudio);
    if (btnTrayAudio) {
      btnTrayAudio.setAttribute("aria-pressed", on ? "true" : "false");
      btnTrayAudio.classList.toggle("is-active", on);
      btnTrayAudio.title = on ? "Mute ambient sound" : "Enable ambient sound";
    }
    if (rowAudioVol) rowAudioVol.hidden = !on;
    if (optAudioVol) optAudioVol.value = String(draft.audioVolume);
    window.StarfieldAudio?.update(on, draft.mode, !document.hidden, draft.audioVolume / 100);
  }

  function stepSaver(delta) {
    const pool = activeOrderedIds();
    if (pool.length === 0) return;
    const cur = pool.indexOf(draft.mode);
    const nextIdx = (((cur < 0 ? 0 : cur) + delta) % pool.length + pool.length) % pool.length;
    selectMode(pool[nextIdx], true);
  }

  function isDirty() {
    return (
      draft.mode !== applied.mode ||
      draft.renderMode !== applied.renderMode ||
      draft.aspectMode !== applied.aspectMode ||
      draft.aaMode !== applied.aaMode ||
      draft.palette !== applied.palette ||
      draft.density !== applied.density ||
      draft.speedStep !== applied.speedStep ||
      draft.useTime !== applied.useTime ||
      draft.ambientAudio !== applied.ambientAudio ||
      draft.audioVolume !== applied.audioVolume ||
      draft.featuredOnly !== applied.featuredOnly ||
      draft.favoritesOnly !== applied.favoritesOnly ||
      draft.customText !== applied.customText ||
      draft.mazeTheme !== applied.mazeTheme ||
      draft.mazeOverlay !== applied.mazeOverlay ||
      draft.pipeJoint !== applied.pipeJoint ||
      draft.pipeSurface !== applied.pipeSurface ||
      draft.toastDarkness !== applied.toastDarkness ||
      draft.textSpin !== applied.textSpin ||
      draft.textSurface !== applied.textSurface ||
      draft.flurryPreset !== applied.flurryPreset ||
      draft.waitMin !== applied.waitMin ||
      draft.passProtect !== applied.passProtect ||
      draft.energyStandby !== applied.energyStandby ||
      draft.energyShutoff !== applied.energyShutoff
    );
  }

  function isShaderAA(aaMode) {
    return Boolean(window.StarfieldAA && window.StarfieldAA.isShaderMode(aaMode));
  }

  function syncSaverOptsUI() {
    window.__starfieldSaverOpts = {
      mazeTheme: draft.mazeTheme,
      mazeOverlay: draft.mazeOverlay,
      pipeJoint: draft.pipeJoint,
      pipeSurface: draft.pipeSurface,
      toastDarkness: draft.toastDarkness,
      textSpin: draft.textSpin,
      textSurface: draft.textSurface,
      flurryPreset: draft.flurryPreset
    };
    if (!saverOptsGroup) return;
    let visibleCount = 0;
    for (const row of saverOptRows) {
      const targets = (row.dataset.saverOpt || "").split(",");
      const match = targets.includes(draft.mode);
      row.hidden = !match;
      if (match) visibleCount++;
    }
    saverOptsGroup.hidden = visibleCount === 0;
    if (saverOptsLegend && visibleCount > 0) {
      saverOptsLegend.textContent = MODE_META[draft.mode]?.[1] || "Saver";
    }
    syncCustomPhotosUI();
  }

  function syncControls(scrollList = false) {
    optEffect.value = draft.mode;
    if (document.activeElement !== optWait) optWait.value = draft.waitMin;
    if (optPass) optPass.checked = Boolean(draft.passProtect);
    if (optStandby) optStandby.checked = Boolean(draft.energyStandby);
    if (optShutoff) optShutoff.checked = Boolean(draft.energyShutoff);
    if (optRender) optRender.value = draft.renderMode;
    if (optAspect) optAspect.value = draft.aspectMode;
    if (optAA) optAA.value = draft.aaMode;
    optPalette.value = draft.palette;
    optDensity.value = draft.density;
    optSpeed.value = draft.speedStep;
    if (optSubWait && document.activeElement !== optSubWait) {
      optSubWait.value = String(draft.waitMin);
    }
    if (optText && document.activeElement !== optText) {
      optText.value = draft.customText || "";
    }
    optUseTime.checked = draft.useTime;
    if (optAudio) optAudio.checked = Boolean(draft.ambientAudio);
    if (optFeatured) optFeatured.checked = Boolean(draft.featuredOnly);
    if (optFavoritesOnly) {
      optFavoritesOnly.checked = Boolean(draft.favoritesOnly);
      optFavoritesOnly.disabled = draft.favorites.length === 0;
    }
    if (optFavoritesCount) optFavoritesCount.textContent = String(draft.favorites.length);
    if (btnFav) {
      const isFav = draft.favorites.includes(draft.mode);
      btnFav.textContent = isFav ? "\u2605" : "\u2606";
      btnFav.classList.toggle("is-fav", isFav);
      btnFav.setAttribute("aria-pressed", isFav ? "true" : "false");
      btnFav.title = isFav ? "Remove favorite (F)" : "Favorite (F)";
    }
    if (optMazeTheme) optMazeTheme.value = draft.mazeTheme;
    if (optMazeOverlay) optMazeOverlay.checked = Boolean(draft.mazeOverlay);
    if (optPipeJoint) optPipeJoint.value = draft.pipeJoint;
    if (optPipeSurface) optPipeSurface.value = draft.pipeSurface;
    if (optToastDark) optToastDark.value = draft.toastDarkness;
    if (optTextSpin) optTextSpin.value = draft.textSpin;
    if (optTextSurface) optTextSurface.value = draft.textSurface;
    if (optFlurryPreset) optFlurryPreset.value = draft.flurryPreset;
    if (previewStage) previewStage.classList.toggle("is-4x3", draft.aspectMode === "4:3");
    syncSaverOptsUI();
    applyFeaturedFilter();
    optEffect.value = draft.mode;
    syncAudio();
    if (!isShaderAA(draft.aaMode)) {
      if (miniAACanvas) miniAACanvas.hidden = true;
      if (fullAACanvas) fullAACanvas.hidden = true;
    }
    btnApply.disabled = !isDirty();
    syncListboxSelection(scrollList);
    updateMetadataReadouts();
  }

  const PIXEL_SCALER_AA = new Set(["scale2x", "hq2x", "xbr"]);

  function compute2DTarget(w, h, mode, renderMode, aaMode) {
    const rawDpr = window.devicePixelRatio || 1;
    const isBilinear = aaMode === "bilinear";
    const isShader = isShaderAA(aaMode);
    const aspect = w / Math.max(1, h);

    if (renderMode === "hd") {
      if (aaMode === "ssaa") {
        // Genuine 2x supersampled render buffer (up to 3200px wide) so SSAA 2x exceeds standard Retina DPR
        const scale = Math.min(Math.max(rawDpr * 1.5, 2), 2.5, 3200 / Math.max(1, w));
        return { bw: Math.round(w * scale), bh: Math.round(h * scale), lw: w, lh: h, dpr: scale, pixelated: false };
      }
      if (PIXEL_SCALER_AA.has(aaMode)) {
        // Pixel-edge scalers (Scale2x/HQ2x/xBR) run on a crisp 640p HD grid (distinctly sharper than 480p Original)
        const baseH = 640;
        const pixelH = h < baseH ? Math.max(120, Math.round(h)) : baseH;
        const pixelW = Math.max(160, Math.round(pixelH * aspect));
        return { bw: pixelW, bh: pixelH, lw: pixelW, lh: pixelH, dpr: 1, pixelated: false };
      }
      if (isShader) {
        const dpr = Math.min(rawDpr, 2, 1920 / Math.max(1, w));
        return { bw: Math.round(w * dpr), bh: Math.round(h * dpr), lw: w, lh: h, dpr, pixelated: false };
      }
      const dpr = Math.min(rawDpr, 2);
      return { bw: Math.round(w * dpr), bh: Math.round(h * dpr), lw: w, lh: h, dpr, pixelated: false };
    }

    // Global Original (Vintage Hardware): authentic platform scanline height (192p/200p/212p/240p/256p/480p).
    // When 4:3 CRT mode is active on 200p VGA Mode 13h / DOS savers, emit exact 320x200 stretched to 4:3 (1.2x tall non-square pixels!).
    const code = MODE_META[mode]?.[0];
    const baseH = window.StarfieldVintageHW
      ? window.StarfieldVintageHW.getSpec(mode, code).scanH
      : (mode.startsWith("osx_") ? 480 : 240);
    const pixelH = h < baseH ? Math.max(120, Math.round(h)) : baseH;
    const isMode13hPAR = draft.aspectMode === "4:3" && baseH === 200 && h >= 200;
    const pixelW = isMode13hPAR ? 320 : Math.max(160, Math.round(pixelH * aspect));
    const pixelated = !isBilinear && !isShader && aaMode !== "ssaa";
    return { bw: pixelW, bh: pixelH, lw: pixelW, lh: pixelH, dpr: 1, pixelated };
  }

  function resize2DTarget(canvas, ctx, w, h, mode, renderMode, aaMode) {
    if (w <= 0 || h <= 0) return { lw: w, lh: h };
    const spec = compute2DTarget(w, h, mode, renderMode, aaMode);
    canvas.width = spec.bw;
    canvas.height = spec.bh;
    canvas.classList.toggle("pixelated", spec.pixelated);
    ctx.setTransform(spec.dpr, 0, 0, spec.dpr, 0, 0);
    ctx.imageSmoothingEnabled = !spec.pixelated;
    return { lw: spec.lw, lh: spec.lh };
  }

  function resizeGLTarget(glEngine, canvas, w, h, mode, renderMode, aaMode) {
    if (!glEngine || !glEngine.isSupported() || w <= 0 || h <= 0) return;
    const rawDpr = window.devicePixelRatio || 1;
    const isBilinear = aaMode === "bilinear";
    const isShader = isShaderAA(aaMode);

    if (renderMode === "original") {
      const pixelH = h < 320 ? Math.max(120, Math.round(h)) : 240;
      const pixelW = Math.max(160, Math.round(pixelH * (w / Math.max(1, h))));
      if (aaMode === "ssaa") {
        const ss = Math.min(2, 1920 / Math.max(1, pixelW));
        canvas.classList.remove("pixelated");
        glEngine.resize(pixelW, pixelH, ss);
      } else {
        canvas.classList.toggle("pixelated", !isBilinear && !isShader);
        glEngine.resize(pixelW, pixelH, 1);
      }
    } else {
      canvas.classList.remove("pixelated");
      if (aaMode === "ssaa") {
        const scale = Math.min(Math.max(rawDpr * 1.5, 2), 2.5, 3200 / Math.max(1, w));
        glEngine.resize(w, h, scale);
      } else if (PIXEL_SCALER_AA.has(aaMode)) {
        const pixelH = h < 640 ? Math.max(120, Math.round(h)) : 640;
        const pixelW = Math.max(160, Math.round(pixelH * (w / Math.max(1, h))));
        glEngine.resize(pixelW, pixelH, 1);
      } else if (isShader) {
        const dpr = Math.min(rawDpr, mode === "maze3d" ? 2 : 1.5, 1920 / Math.max(1, w));
        glEngine.resize(w, h, dpr);
      } else {
        const maxDpr = mode === "maze3d" ? 2 : 1.5;
        glEngine.resize(w, h, Math.min(rawDpr, maxDpr));
      }
    }
  }

  let miniDrawW = 212, miniDrawH = 152, fullDrawW = window.innerWidth, fullDrawH = window.innerHeight;
  let lastMiniKey = "", lastFullKey = "";
  let lastMiniFrameSig = "", lastFullFrameSig = "";

  function computeFullStageSize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    if (draft.aspectMode === "4:3") {
      return {
        w: Math.max(160, Math.min(vw, Math.round(vh * 4 / 3))),
        h: Math.max(120, Math.min(vh, Math.round(vw * 3 / 4)))
      };
    }
    return { w: vw, h: vh };
  }

  function resizeCanvases() {
    lastMiniFrameSig = "";
    lastFullFrameSig = "";
    const key = `${draft.mode}|${draft.renderMode}|${draft.aspectMode}|${draft.aaMode}`;
    const mr = miniScreen.getBoundingClientRect();
    if (mr.width > 0 && mr.height > 0) {
      miniW = mr.width;
      miniH = mr.height;
      const ms = resize2DTarget(mini2DCanvas, mini2DCtx, miniW, miniH, draft.mode, draft.renderMode, draft.aaMode);
      miniDrawW = ms.lw; miniDrawH = ms.lh;
      resizeGLTarget(miniGL, miniGLCanvas, miniW, miniH, draft.mode, draft.renderMode, draft.aaMode);
      lastMiniKey = key;
    }
    if (previewStage) previewStage.classList.toggle("is-4x3", draft.aspectMode === "4:3");
    const stage = computeFullStageSize();
    fullW = stage.w;
    fullH = stage.h;
    const fs = resize2DTarget(full2DCanvas, full2DCtx, fullW, fullH, draft.mode, draft.renderMode, draft.aaMode);
    fullDrawW = fs.lw; fullDrawH = fs.lh;
    resizeGLTarget(fullGL, fullGLCanvas, fullW, fullH, draft.mode, draft.renderMode, draft.aaMode);
    lastFullKey = key;
  }

  // Preallocated scratch buckets (zero per-frame allocations)
  const starBuckets = [[], [], [], []];
  const warpBuckets = [[], [], [], []];
  const vintageCpuCanvas = document.createElement("canvas");
  const vintageCpuCtx = vintageCpuCanvas.getContext("2d", { willReadFrequently: true });

  function draw2D(dstCtx, w, h, s, drawElapsed, customLabel) {
    const pal = PALETTES[s.palette];
    const isHD = s.renderMode === "hd";
    const useCpuQuant = Boolean(
      !isHD &&
      !s.mode.startsWith("osx_") &&
      window.StarfieldVintageHW &&
      vintageCpuCtx &&
      w <= 1280 &&
      h <= 600
    );
    let ctx = dstCtx;
    if (useCpuQuant) {
      if (vintageCpuCanvas.width !== w || vintageCpuCanvas.height !== h) {
        vintageCpuCanvas.width = w;
        vintageCpuCanvas.height = h;
      }
      vintageCpuCtx.imageSmoothingEnabled = false;
      ctx = vintageCpuCtx;
    }
    const el = drawElapsed;
    const progress = ((el % 1) + 1) % 1;
    const cx = w * 0.5, cy = h * 0.5;
    const sx = w * 0.52, sy = h * 0.52;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);

    if (isHD && window.StarfieldHiDefShowcase && window.StarfieldHiDefShowcase.draw(s.mode, ctx, w, h, el, s.palette, s.density)) {
      // Drawn by commercial-grade Hi-Def showcase renderer
    } else if (s.mode === "starfield") {
      // Authentic Win95 ssstars.scr: crisp white square pixels (1x1 -> 4x4) on pure #000
      const count = DENSITY_STARS[s.density] || 360;
      starBuckets[0].length = 0; starBuckets[1].length = 0; starBuckets[2].length = 0; starBuckets[3].length = 0;
      const mini = w < 320;
      for (let i = 0; i < count; i++) {
        const st = stars[i];
        const z = Math.max(0.01, 1 - ((st.z0 + progress) % 1));
        const px = Math.floor(cx + st.x * sx / z), py = Math.floor(cy + st.y * sy / z);
        if (px < -4 || px > w + 4 || py < -4 || py > h + 4) continue;
        const b = z > 0.72 ? 0 : z > 0.44 ? 1 : z > 0.22 ? 2 : 3;
        starBuckets[b].push(px, py);
      }
      const sizes = mini ? [1, 1, 2, 2] : [1, 2, 3, 4];
      const cols = s.palette === "ega" || s.palette === "mono"
        ? ["#c0c0c0", "#ffffff", "#ffffff", "#ffffff"]
        : [pal.starMid, pal.starNear, pal.starNear, pal.starNear];
      for (let b = 0; b < 4; b++) {
        const arr = starBuckets[b];
        const sz = sizes[b];
        ctx.fillStyle = cols[b];
        for (let j = 0; j < arr.length; j += 2) ctx.fillRect(arr[j], arr[j + 1], sz, sz);
      }
    } else if (s.mode === "warp") {
      const count = DENSITY_STARS[s.density] || 360;
      const trailDepth = 0.02 + (SPEED_MAP[s.speedStep] || 1) * 0.02;
      warpBuckets[0].length = 0; warpBuckets[1].length = 0; warpBuckets[2].length = 0; warpBuckets[3].length = 0;
      for (let i = 0; i < count; i++) {
        const st = stars[i];
        const rawZ = 1 - ((st.z0 + progress) % 1);
        const z = Math.max(0.008, rawZ), tz = Math.min(1, rawZ + trailDepth);
        const hx = Math.floor(cx + st.x * sx / z), hy = Math.floor(cy + st.y * sy / z);
        const tx = Math.floor(cx + st.x * sx / tz), ty = Math.floor(cy + st.y * sy / tz);
        if (Math.max(hx, tx) < -8 || Math.min(hx, tx) > w + 8 || Math.max(hy, ty) < -8 || Math.min(hy, ty) > h + 8) continue;
        warpBuckets[z > 0.88 ? 0 : z > 0.68 ? 1 : z > 0.36 ? 2 : 3].push(tx, ty, hx, hy);
      }
      const cols = [pal.starHorizon, pal.starFar, pal.starMid, pal.starNear];
      const lws = [1.2, 1.6, 2.2, 3.0];
      ctx.lineCap = "butt";
      for (let b = 0; b < 4; b++) {
        const arr = warpBuckets[b];
        ctx.strokeStyle = cols[b];
        ctx.lineWidth = w < 320 ? Math.max(1, lws[b] * 0.6) : lws[b];
        ctx.beginPath();
        for (let j = 0; j < arr.length; j += 4) { ctx.moveTo(arr[j], arr[j + 1]); ctx.lineTo(arr[j + 2], arr[j + 3]); }
        ctx.stroke();
      }
    } else if (s.mode === "apples") {
      // Zero-sort, zero-allocation painter's order: apples[] is pre-sorted by z0!
      const sprite = appleSprites[s.palette];
      const count = Math.min(apples.length, DENSITY_APPLES[s.density] || 48);
      ctx.imageSmoothingEnabled = false;
      let split = count;
      for (let i = 0; i < count; i++) {
        if (apples[i].z0 + progress >= 1) { split = i; break; }
      }
      const drawOne = (idx) => {
        const st = apples[idx];
        const z = Math.max(0.05, 1 - ((st.z0 + progress) % 1));
        const p = 1 / z;
        const px = cx + st.x * sx * p, py = cy + st.y * sy * p;
        const aw = Math.max(5, Math.round((w * 0.022) * p)), ah = Math.round(aw * 1.0625);
        if (px + aw < 0 || px - aw > w || py + ah < 0 || py - ah > h) return;
        ctx.globalAlpha = horizonAlpha(z);
        ctx.drawImage(sprite, Math.round(px - aw * 0.5), Math.round(py - ah * 0.5), aw, ah);
      };
      for (let i = split; i < count; i++) drawOne(i);
      for (let i = 0; i < split; i++) drawOne(i);
      ctx.globalAlpha = 1;
    } else if (s.mode === "mystify") {
      const polys = DENSITY_POLYS[s.density] || 2;
      const tNow = el * 2.85;
      const step = 0.062;
      const echoes = w < 320 ? 9 : 12;
      ctx.lineWidth = 1;
      ctx.lineJoin = "miter";
      for (let pIdx = 0; pIdx < polys; pIdx++) {
        const verts = mystifyPolys[pIdx];
        if (s.palette === "ega") {
          const hue = Math.round((el * 42 + pIdx * 145) % 360);
          ctx.strokeStyle = `hsl(${hue}, 92%, 60%)`;
        } else {
          ctx.strokeStyle = pal.mystify[pIdx % pal.mystify.length].lead;
        }
        ctx.beginPath();
        for (let e = echoes - 1; e >= 0; e--) {
          const tt = tNow - e * step;
          for (let v = 0; v < verts.length; v++) {
            const pt = verts[v];
            const vx = Math.round(tri(pt.x0 + pt.vx * tt) * w) + 0.5;
            const vy = Math.round(tri(pt.y0 + pt.vy * tt) * h) + 0.5;
            v === 0 ? ctx.moveTo(vx, vy) : ctx.lineTo(vx, vy);
          }
          ctx.closePath();
        }
        ctx.stroke();
      }
    } else if (window.StarfieldClassicsHD && window.StarfieldClassicsHD.draw(s.mode, ctx, w, h, el, s.palette, isHD || s.aaMode === "bilinear", s.density)) {
      // Drawn by high-fidelity module
    } else if (window.StarfieldMSPlus98 && window.StarfieldMSPlus98.draw(s.mode, ctx, w, h, el, s.palette, s.density, isHD)) {
      // Drawn by Microsoft Plus! 95 / Plus! 98 / Windows 98 module
    } else if (window.StarfieldMacOSPPC && window.StarfieldMacOSPPC.draw(s.mode, ctx, w, h, el, s.palette, customLabel)) {
      // Drawn by Mac OS X 10.0-10.5 PowerPC module
    } else if (window.StarfieldThirdParty && window.StarfieldThirdParty.draw(s.mode, ctx, w, h, el, s.palette, s.useTime ? formatClockSeconds() : customLabel, isHD, s.density)) {
      if (!useCpuQuant) applyPhosphorTint(ctx, w, h, s.palette);
    } else if (window.StarfieldDemoscene && window.StarfieldDemoscene.draw(s.mode, ctx, w, h, el, isHD, s.density)) {
      if (!useCpuQuant) applyPhosphorTint(ctx, w, h, s.palette);
    } else if (window.StarfieldPlatformComplete && window.StarfieldPlatformComplete.draw(s.mode, ctx, w, h, el, s.palette, customLabel, isHD, s.density)) {
      if (!useCpuQuant) applyPhosphorTint(ctx, w, h, s.palette);
    } else if (window.StarfieldRetroModes) {
      const clockStr = s.mode === "bouncingclock" ? formatClockSeconds() : customLabel;
      window.StarfieldRetroModes.draw(s.mode, ctx, w, h, el, s.palette, clockStr, isHD, s.density);
    }

    if (useCpuQuant) {
      window.StarfieldVintageHW.quantizeFramebuffer(ctx, w, h, s.mode, MODE_META[s.mode]?.[0], s.palette);
      const prev = dstCtx.imageSmoothingEnabled;
      dstCtx.imageSmoothingEnabled = s.aaMode === "ssaa";
      dstCtx.drawImage(vintageCpuCanvas, 0, 0, w, h);
      dstCtx.imageSmoothingEnabled = prev;
    }
  }

  // GPU-composited monochrome CRT phosphor filter (0.02 ms, zero CPU getImageData readback)
  function applyPhosphorTint(ctx, w, h, palKey) {
    if (!palKey || palKey === "ega") return;
    ctx.save();
    ctx.globalCompositeOperation = "saturation";
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    if (palKey === "amber") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "#ffb432";
      ctx.fillRect(0, 0, w, h);
    } else if (palKey === "phosphor") {
      ctx.globalCompositeOperation = "multiply";
      ctx.fillStyle = "#52ff6e";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  let lastRenderErrorMode = "";
  function renderActiveTarget() {
    try {
      renderActiveTargetInner();
    } catch (err) {
      if (lastRenderErrorMode !== draft.mode) {
        lastRenderErrorMode = draft.mode;
        console.error("[Starfield] Render error in mode", draft.mode, err);
      }
      try {
        const ctx = inPreview ? full2DCtx : mini2DCtx;
        const w = inPreview ? fullDrawW : miniDrawW;
        const h = inPreview ? fullDrawH : miniDrawH;
        if (ctx && w > 0 && h > 0) {
          ctx.fillStyle = "#000000";
          ctx.fillRect(0, 0, w, h);
        }
      } catch {}
    }
  }

  function renderActiveTargetInner() {
    const s = draft;
    const isHD = s.renderMode === "hd";
    const wantAA = isShaderAA(s.aaMode);
    const key = `${s.mode}|${s.renderMode}|${s.aspectMode}|${s.aaMode}`;
    const saverOptSig = `${s.mazeTheme}|${s.mazeOverlay}|${s.pipeJoint}|${s.pipeSurface}|${s.toastDarkness}|${s.textSpin}|${s.textSurface}|${s.flurryPreset}`;
    const trimmedCustom = s.customText && s.customText.trim() ? s.customText.trim() : "";
    const customLabel = s.useTime ? formatClockSeconds() : trimmedCustom;
    const glTextLabel = customLabel || "OpenGL";
    const wantGL = WIN95_GL_IDS.has(s.mode);
    const rawDpr = window.devicePixelRatio || 1;
    const spdMul = SPEED_MAP[s.speedStep] || 1.0;
    const effElapsed = window.StarfieldVintageHW
      ? window.StarfieldVintageHW.quantizeElapsed(elapsed, s.mode, MODE_META[s.mode]?.[0], isHD, spdMul)
      : elapsed;
    const clockSalt = s.mode === "bouncingclock" ? formatClockSeconds() : customLabel;

    if (inPreview) {
      const useGL = wantGL && fullGL && fullGL.isSupported();
      if (lastFullGL !== useGL) {
        lastFullGL = useGL;
        fullGLCanvas.hidden = !useGL;
        full2DCanvas.hidden = useGL;
        lastFullFrameSig = "";
      }
      if (lastFullKey !== key) {
        lastFullKey = key;
        const stage = computeFullStageSize();
        fullW = stage.w; fullH = stage.h;
        const fs = resize2DTarget(full2DCanvas, full2DCtx, fullW, fullH, s.mode, s.renderMode, s.aaMode);
        fullDrawW = fs.lw; fullDrawH = fs.lh;
        resizeGLTarget(fullGL, fullGLCanvas, fullW, fullH, s.mode, s.renderMode, s.aaMode);
        lastFullFrameSig = "";
      }
      // Dirty-tick VBlank skip: when hardware Hz quantization holds effElapsed constant between ticks, skip duplicate draw+quantize+texSubImage2D!
      const frameSig = `${key}|${saverOptSig}|${s.palette}|${s.density}|${s.speedStep}|${clockSalt}|${effElapsed}|${fullW}x${fullH}`;
      if (frameSig === lastFullFrameSig && s.mode !== "tvstatic") return;
      lastFullFrameSig = frameSig;

      if (useGL) {
        fullGL.render(s.mode, effElapsed, s.palette, glTextLabel, isHD, s.density, window.__starfieldSaverOpts);
      } else {
        draw2D(full2DCtx, fullDrawW, fullDrawH, s, effElapsed, customLabel);
      }
      if (wantAA && fullAA) {
        const src = useGL ? fullGLCanvas : full2DCanvas;
        const aaDpr = Math.min(rawDpr, 1.5, 2560 / Math.max(1, fullW));
        const ok = fullAA.render(src, s.aaMode, fullW, fullH, aaDpr);
        fullAACanvas.hidden = !ok;
      } else if (fullAACanvas && !fullAACanvas.hidden) {
        fullAACanvas.hidden = true;
      }
    } else if (!(s.uiTheme === "win95" && windowMinimized)) {
      const useGL = wantGL && miniGL && miniGL.isSupported();
      if (lastMiniGL !== useGL) {
        lastMiniGL = useGL;
        miniGLCanvas.hidden = !useGL;
        mini2DCanvas.hidden = useGL;
        lastMiniFrameSig = "";
      }
      if (lastMiniKey !== key) {
        lastMiniKey = key;
        const ms = resize2DTarget(mini2DCanvas, mini2DCtx, miniW, miniH, s.mode, s.renderMode, s.aaMode);
        miniDrawW = ms.lw; miniDrawH = ms.lh;
        resizeGLTarget(miniGL, miniGLCanvas, miniW, miniH, s.mode, s.renderMode, s.aaMode);
        lastMiniFrameSig = "";
      }
      const frameSig = `${key}|${saverOptSig}|${s.palette}|${s.density}|${s.speedStep}|${clockSalt}|${effElapsed}|${miniW}x${miniH}`;
      if (frameSig === lastMiniFrameSig && s.mode !== "tvstatic") return;
      lastMiniFrameSig = frameSig;

      if (useGL) {
        miniGL.render(s.mode, effElapsed, s.palette, glTextLabel, isHD, s.density, window.__starfieldSaverOpts);
      } else if (miniDrawW > 0 && miniDrawH > 0) {
        draw2D(mini2DCtx, miniDrawW, miniDrawH, s, effElapsed, customLabel);
      }
      if (wantAA && miniAA && miniW > 0 && miniH > 0) {
        const src = useGL ? miniGLCanvas : mini2DCanvas;
        const ok = miniAA.render(src, s.aaMode, miniW, miniH, Math.min(rawDpr, 2));
        miniAACanvas.hidden = !ok;
      } else if (miniAACanvas && !miniAACanvas.hidden) {
        miniAACanvas.hidden = true;
      }
    }
  }

  function tick(ts) {
    rafId = 0;
    if (document.hidden) return;
    if (lastTs) {
      const dt = Math.min((ts - lastTs) / 1000, 0.1);
      const base = SPEED_MAP[draft.speedStep] || 1.0;
      const spd = reduceMotionQuery.matches ? Math.min(base, 0.35) : base;
      elapsed += dt * spd * 0.22;
    }
    lastTs = ts;
    renderActiveTarget();
    rafId = window.requestAnimationFrame(tick);
  }

  function startLoop() {
    if (!rafId && !document.hidden) {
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

  function resetIdleTimer(throttled = false) {
    if (inPreview) return;
    const now = performance.now();
    if (throttled && idleTimer && now - lastIdleResetAt < 1000) return;
    lastIdleResetAt = now;
    window.clearTimeout(idleTimer);
    const mins = Math.max(1, Math.min(99, Number(draft.waitMin) || 15));
    idleTimer = window.setTimeout(() => {
      if (!inPreview && !settingsDialog.open && !aboutDialog.open) enterPreview();
    }, mins * 60 * 1000);
  }

  let wakeLockSentinel = null;
  async function acquireWakeLock() {
    if (!("wakeLock" in navigator) || document.hidden || wakeLockSentinel) return;
    try {
      const sentinel = await navigator.wakeLock.request("screen");
      if (!inPreview || document.hidden) {
        sentinel.release().catch(() => {});
        return;
      }
      wakeLockSentinel = sentinel;
      sentinel.addEventListener("release", () => {
        if (wakeLockSentinel === sentinel) wakeLockSentinel = null;
      }, { once: true });
    } catch {}
  }
  function releaseWakeLock() {
    if (!wakeLockSentinel) return;
    const s = wakeLockSentinel;
    wakeLockSentinel = null;
    s.release().catch(() => {});
  }

  function enterPreview() {
    if (inPreview) return;
    if (uiMenu && uiMenu.matches(":popover-open")) uiMenu.hidePopover?.();
    inPreview = true;
    previewEnteredAt = performance.now();
    previewMouseInit = false;
    window.clearTimeout(idleTimer);
    idleTimer = 0;
    previewStage.hidden = false;
    resizeCanvases();
    acquireWakeLock();
    document.documentElement.requestFullscreen?.().catch(() => {});
  }

  function exitPreview() {
    if (!inPreview) return;
    inPreview = false;
    previewStage.hidden = true;
    releaseWakeLock();
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    resizeCanvases();
    resetIdleTimer(false);
  }

  // Authentic Win95 SCRNSAVE.LIB exit threshold: >= 5px physical cursor delta exits Preview
  // Uses screenX/screenY and resets baseline on fullscreen transitions so synthetic mousemove events never kick out
  window.addEventListener("mousemove", (e) => {
    const mx = typeof e.screenX === "number" ? e.screenX : e.clientX;
    const my = typeof e.screenY === "number" ? e.screenY : e.clientY;
    if (inPreview) {
      if (performance.now() - previewEnteredAt <= 450 || !previewMouseInit) {
        previewMouseX = mx;
        previewMouseY = my;
        previewMouseInit = true;
        return;
      }
      if (Math.hypot(mx - previewMouseX, my - previewMouseY) >= 5) {
        exitPreview();
      }
    } else {
      resetIdleTimer(true);
    }
  }, { passive: true });
  window.addEventListener("mousedown", () => {
    if (inPreview && performance.now() - previewEnteredAt > 350) exitPreview();
    else resetIdleTimer(false);
  }, { passive: true });
  function openSettingsDialog() {
    if (settingsDialog.open) return;
    subBackup = { ...draft };
    syncControls();
    settingsDialog.showModal();
  }

  const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock", "NumLock", "ScrollLock"]);

  function focusUIMenuItem(stepOrPos) {
    const items = uiTabs.filter((item) => !item.disabled);
    if (!items.length) return;
    const current = items.indexOf(document.activeElement);
    const checked = Math.max(0, items.findIndex((b) => b.getAttribute("aria-checked") === "true"));
    let next = checked;
    if (stepOrPos === "first") next = 0;
    else if (stepOrPos === "last") next = items.length - 1;
    else if (typeof stepOrPos === "number") {
      const base = current >= 0 ? current : checked;
      next = (base + stepOrPos + items.length) % items.length;
    }
    items[next].focus({ preventScroll: true });
    items[next].scrollIntoView({ block: "nearest" });
  }

  window.addEventListener("keydown", (e) => {
    const uiMenuOpen = Boolean(uiMenu && uiMenu.matches(":popover-open"));
    const modalOpen = settingsDialog.open || aboutDialog.open;
    const active = document.activeElement;
    const inTextField = active === optWait || active === optSubWait || active === optText;

    if (uiMenuOpen) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        uiTrigger?.focus();
        uiMenu.hidePopover?.();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        focusUIMenuItem(e.key === "ArrowUp" ? -1 : 1);
      } else if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        e.stopPropagation();
        focusUIMenuItem(e.key === "Home" ? "first" : "last");
      } else if (e.key === "Tab") {
        uiMenu.hidePopover?.();
      }
      return;
    }

    if (active === uiTrigger && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      enterUIMenuFromKeyboard = true;
      uiTrigger.click();
      return;
    }

    // Global Up / Down / PageUp / PageDown scrolling through all 176 screensavers (works in all 6 UIs AND in full-screen Preview!)
    if (!modalOpen && !inTextField && !e.altKey && !e.ctrlKey && !e.metaKey) {
      if (e.key === "ArrowUp") {
        e.preventDefault();
        stepSaver(-1);
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        stepSaver(1);
        return;
      }
      if (e.key === "PageUp") {
        e.preventDefault();
        stepSaver(-10);
        return;
      }
      if (e.key === "PageDown") {
        e.preventDefault();
        stepSaver(10);
        return;
      }
      if (!inPreview && e.key === "Home") {
        e.preventDefault();
        selectMode(ORDERED_MODE_IDS[0], true);
        return;
      }
      if (!inPreview && e.key === "End") {
        e.preventDefault();
        selectMode(ORDERED_MODE_IDS[ORDERED_MODE_IDS.length - 1], true);
        return;
      }
      const inFormCtrl = active && (active.tagName === "SELECT" || active.tagName === "INPUT");
      if (!inPreview && (e.key === "[" || (!inFormCtrl && e.key === "ArrowLeft"))) {
        e.preventDefault();
        stepUITheme(-1);
        return;
      }
      if (!inPreview && (e.key === "]" || (!inFormCtrl && e.key === "ArrowRight"))) {
        e.preventDefault();
        stepUITheme(1);
        return;
      }
      // MS-DOS / QBasic Function Keys (F1=Help, F2=Options, F3/F5=Run, F4=Orig/HD, F6=Next UI)
      if (!inPreview && e.key === "F1") { e.preventDefault(); aboutDialog.showModal(); return; }
      if (!inPreview && e.key === "F2") { e.preventDefault(); openSettingsDialog(); return; }
      if (!inPreview && (e.key === "F3" || e.key === "F5")) { e.preventDefault(); enterPreview(); return; }
      if (!inPreview && e.key === "F4") {
        e.preventDefault();
        draft.renderMode = draft.renderMode === "hd" ? "original" : "hd";
        if (draft.uiTheme !== "win95") {
          applied.renderMode = draft.renderMode;
          saveSettings(applied);
        }
        syncControls();
        resizeCanvases();
        return;
      }
      if (!inPreview && e.key === "F6") { e.preventDefault(); stepUITheme(1); return; }
      // Authentic Win95 ssmaze.scr 'M' hotkey: toggles top-down Maze Overlay Mini-Map live (even inside fullscreen Preview!)
      if ((e.key === "m" || e.key === "M") && draft.mode === "maze3d") {
        e.preventDefault();
        draft.mazeOverlay = !draft.mazeOverlay;
        applied.mazeOverlay = draft.mazeOverlay;
        saveSettings(applied);
        lastMiniFrameSig = "";
        lastFullFrameSig = "";
        syncControls();
        return;
      }
      // Live '4' hotkey: toggles True 4:3 CRT pillarbox framing vs Fill widescreen (even inside fullscreen Preview!)
      if (e.key === "4") {
        e.preventDefault();
        draft.aspectMode = draft.aspectMode === "4:3" ? "fill" : "4:3";
        applied.aspectMode = draft.aspectMode;
        saveSettings(applied);
        syncControls();
        resizeCanvases();
        return;
      }
      // Live 'F' hotkey: toggles Favorite star on the active screensaver
      if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        toggleFavoriteMode(draft.mode);
        return;
      }
      if (!inPreview && e.key === "Enter" && (!active || active === document.body || active === saverListbox)) {
        e.preventDefault();
        enterPreview();
        return;
      }
    }

    if (inPreview && performance.now() - previewEnteredAt > 350 && !MODIFIER_KEYS.has(e.key)) {
      e.preventDefault();
      exitPreview();
    } else if (!inPreview) {
      resetIdleTimer(false);
    }
  });

  // Mobile touch support in Fullscreen Preview: vertical swipe steps through savers; tap exits Preview
  let previewTouchX = 0, previewTouchY = 0;
  window.addEventListener("touchstart", (e) => {
    if (inPreview) {
      const t0 = e.changedTouches?.[0];
      if (t0) { previewTouchX = t0.clientX; previewTouchY = t0.clientY; }
    } else {
      resetIdleTimer(false);
    }
  }, { passive: true });
  window.addEventListener("touchend", (e) => {
    if (!inPreview || performance.now() - previewEnteredAt <= 350) return;
    const t0 = e.changedTouches?.[0];
    if (t0) {
      const dx = t0.clientX - previewTouchX, dy = t0.clientY - previewTouchY;
      if (Math.abs(dy) >= 36 && Math.abs(dy) > Math.abs(dx)) {
        stepSaver(dy < 0 ? 1 : -1);
        return;
      }
    }
    exitPreview();
  }, { passive: true });

  // Control wiring
  optEffect.addEventListener("change", () => {
    selectMode(optEffect.value, true);
  });

  if (saverListbox) {
    saverListbox.addEventListener("click", (e) => {
      const hdr = e.target.closest(".saver-group-hdr");
      if (hdr && hdr.dataset.folderIdx !== undefined) {
        const fIdx = Number(hdr.dataset.folderIdx);
        setFolderCollapsed(fIdx, !collapsedFolders.has(fIdx));
        return;
      }
      const row = e.target.closest(".saver-option");
      if (row && row.dataset.mode) selectMode(row.dataset.mode, false);
    });
    saverListbox.addEventListener("dblclick", (e) => {
      const row = e.target.closest(".saver-option");
      if (row && row.dataset.mode) {
        selectMode(row.dataset.mode, false);
        enterPreview();
      }
    });
  }

  // Taskbar Tray UI Selector: Invoker fallback, keyboard roving focus, wheel scrolling & popover sync
  let enterUIMenuFromKeyboard = false;
  let pointerOnUITrigger = false;

  if (uiTrigger && !("commandForElement" in HTMLButtonElement.prototype)) {
    uiTrigger.setAttribute("popovertarget", "ui-menu");
  }

  if (uiMenuGroup) {
    uiMenuGroup.addEventListener("focusin", (e) => {
      if (e.target && e.target.classList?.contains("ui-menu-item")) {
        e.target.scrollIntoView({ block: "nearest" });
      }
    });
    uiMenuGroup.addEventListener("pointermove", (e) => {
      const item = e.target.closest(".ui-menu-item");
      if (item && document.activeElement !== item) {
        item.focus({ preventScroll: true });
      }
    });
  }

  if (uiTrigger && uiMenu) {
    uiTrigger.addEventListener("pointerdown", () => { pointerOnUITrigger = true; });
    uiTrigger.addEventListener("click", () => {
      if (!pointerOnUITrigger) enterUIMenuFromKeyboard = true;
      pointerOnUITrigger = false;
    });

    uiMenu.addEventListener("toggle", (e) => {
      const open = e.newState === "open";
      uiTrigger.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) {
        if (!CSS.supports("position-area", "block-start")) {
          const r = uiTrigger.getBoundingClientRect();
          uiMenu.style.right = `${Math.max(4, window.innerWidth - r.right)}px`;
          uiMenu.style.bottom = `${Math.max(30, window.innerHeight - r.top + 4)}px`;
        }
        const checked = uiTabs.find((b) => b.getAttribute("aria-checked") === "true") || uiTabs[0];
        if (checked) {
          requestAnimationFrame(() => {
            checked.scrollIntoView({ block: "nearest" });
            if (enterUIMenuFromKeyboard) {
              enterUIMenuFromKeyboard = false;
              checked.focus({ preventScroll: true });
            }
          });
        }
      } else {
        enterUIMenuFromKeyboard = false;
      }
    });

    // Direct mouse-wheel / trackpad scrolling over the taskbar tray selector button
    let wheelAccum = 0;
    let lastWheelAt = 0;
    uiTrigger.addEventListener("wheel", (e) => {
      e.preventDefault();
      const now = performance.now();
      if (now - lastWheelAt > 260 || (e.deltaY * wheelAccum < 0)) wheelAccum = 0;
      lastWheelAt = now;
      wheelAccum += e.deltaY;
      if (Math.abs(wheelAccum) >= 24 || e.deltaMode === 1) {
        const step = wheelAccum > 0 ? 1 : -1;
        wheelAccum = 0;
        stepUITheme(step);
      }
    }, { passive: false });
  }

  document.addEventListener("focusin", (e) => {
    if (uiMenu && uiMenu.matches(":popover-open") && !uiMenu.contains(e.target) && e.target !== uiTrigger) {
      uiMenu.hidePopover?.();
    }
  });

  for (const btn of uiTabs) {
    let viaPointer = false;
    btn.addEventListener("pointerdown", () => { viaPointer = true; });
    btn.addEventListener("click", () => {
      const nextTheme = btn.dataset.uiTarget;
      const fromKeyboard = !viaPointer;
      viaPointer = false;
      if (uiMenu && uiMenu.matches(":popover-open")) {
        uiMenu.hidePopover?.();
      }
      applyUITheme(nextTheme, true);
      if (fromKeyboard) {
        // Focus primary saver selector in the newly chosen UI so Up/Down immediately scrolls savers!
        requestAnimationFrame(() => {
          if (draft.uiTheme === "win95") optEffect?.focus();
          else saverListbox?.focus();
        });
      }
    });
  }

  document.addEventListener("click", (e) => {
    const actBtn = e.target.closest("[data-action]");
    if (!actBtn) return;
    const act = actBtn.dataset.action;
    if (act === "preview") { e.stopPropagation(); enterPreview(); }
    else if (act === "settings") { openSettingsDialog(); }
    else if (act === "about") { if (!aboutDialog.open) aboutDialog.showModal(); }
    else if (act === "prev-ui") { stepUITheme(-1); }
    else if (act === "next-ui") { stepUITheme(1); }
    else if (act === "toggle-render") {
      draft.renderMode = draft.renderMode === "hd" ? "original" : "hd";
      if (draft.uiTheme !== "win95") {
        applied.renderMode = draft.renderMode;
        saveSettings(applied);
      }
      syncControls();
      resizeCanvases();
    }
  });

  const clampWait = (v) => Math.max(1, Math.min(99, parseInt(v, 10) || 15));
  const wireWaitInput = (inp) => {
    if (!inp) return;
    inp.addEventListener("input", () => {
      const parsed = parseInt(inp.value, 10);
      if (parsed >= 1 && parsed <= 99) {
        draft.waitMin = parsed;
        syncControls();
        resetIdleTimer();
      }
    });
    inp.addEventListener("change", () => {
      draft.waitMin = clampWait(inp.value);
      inp.value = String(draft.waitMin);
      syncControls();
      resetIdleTimer();
    });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        draft.waitMin = Math.max(1, Math.min(99, clampWait(draft.waitMin) + (e.key === "ArrowUp" ? 1 : -1)));
        inp.value = String(draft.waitMin);
        syncControls();
        resetIdleTimer();
      }
    });
  };
  wireWaitInput(optWait);
  wireWaitInput(optSubWait);

  if (optPass) optPass.addEventListener("change", () => { draft.passProtect = optPass.checked; syncControls(); });
  if (optStandby) optStandby.addEventListener("change", () => { draft.energyStandby = optStandby.checked; syncControls(); });
  if (optShutoff) optShutoff.addEventListener("change", () => { draft.energyShutoff = optShutoff.checked; syncControls(); });

  if (btnWaitUp) {
    btnWaitUp.addEventListener("click", () => {
      draft.waitMin = Math.min(99, clampWait(draft.waitMin) + 1);
      optWait.value = String(draft.waitMin);
      syncControls();
      resetIdleTimer();
    });
  }
  if (btnWaitDown) {
    btnWaitDown.addEventListener("click", () => {
      draft.waitMin = Math.max(1, clampWait(draft.waitMin) - 1);
      optWait.value = String(draft.waitMin);
      syncControls();
      resetIdleTimer();
    });
  }

  const applySubDraftLive = () => {
    const prevRender = draft.renderMode;
    const prevAspect = draft.aspectMode;
    const prevAA = draft.aaMode;
    if (optRender) draft.renderMode = optRender.value === "hd" ? "hd" : "original";
    if (optAspect) draft.aspectMode = optAspect.value === "4:3" ? "4:3" : "fill";
    if (optAA && AA_IDS.has(optAA.value)) draft.aaMode = optAA.value;
    draft.palette = optPalette.value;
    draft.density = optDensity.value;
    draft.speedStep = Number(optSpeed.value) || 2;
    if (optSubWait) {
      const parsed = parseInt(optSubWait.value, 10);
      if (parsed >= 1 && parsed <= 99) draft.waitMin = parsed;
    }
    if (optText) draft.customText = optText.value.slice(0, 24);
    draft.useTime = optUseTime.checked;
    if (optAudio) draft.ambientAudio = optAudio.checked;
    if (optAudioVol) draft.audioVolume = Math.max(10, Math.min(100, parseInt(optAudioVol.value, 10) || 70));
    if (optFeatured) draft.featuredOnly = optFeatured.checked;
    if (optFavoritesOnly) draft.favoritesOnly = optFavoritesOnly.checked && draft.favorites.length > 0;
    if (optMazeTheme) draft.mazeTheme = optMazeTheme.value;
    if (optMazeOverlay) draft.mazeOverlay = optMazeOverlay.checked;
    if (optPipeJoint) draft.pipeJoint = optPipeJoint.value;
    if (optPipeSurface) draft.pipeSurface = optPipeSurface.value;
    if (optToastDark) draft.toastDarkness = optToastDark.value;
    if (optTextSpin) draft.textSpin = optTextSpin.value;
    if (optTextSurface) draft.textSurface = optTextSurface.value;
    if (optFlurryPreset) draft.flurryPreset = optFlurryPreset.value;
    lastMiniFrameSig = "";
    lastFullFrameSig = "";
    syncControls();
    if (draft.renderMode !== prevRender || draft.aspectMode !== prevAspect || draft.aaMode !== prevAA) resizeCanvases();
  };
  if (optRender) optRender.addEventListener("change", applySubDraftLive);
  if (optAspect) optAspect.addEventListener("change", applySubDraftLive);
  if (optAA) optAA.addEventListener("change", applySubDraftLive);
  optPalette.addEventListener("change", applySubDraftLive);
  optDensity.addEventListener("change", applySubDraftLive);
  optSpeed.addEventListener("input", applySubDraftLive);
  if (optText) optText.addEventListener("input", applySubDraftLive);
  optUseTime.addEventListener("change", applySubDraftLive);
  if (optAudio) optAudio.addEventListener("change", applySubDraftLive);
  if (optAudioVol) optAudioVol.addEventListener("input", applySubDraftLive);
  if (optFeatured) optFeatured.addEventListener("change", applySubDraftLive);
  if (optFavoritesOnly) optFavoritesOnly.addEventListener("change", applySubDraftLive);
  if (btnFav) btnFav.addEventListener("click", () => toggleFavoriteMode(draft.mode));
  if (btnPhotosAdd && optPhotosInput) btnPhotosAdd.addEventListener("click", () => optPhotosInput.click());
  if (optPhotosInput) optPhotosInput.addEventListener("change", () => loadCustomPhotoFiles(optPhotosInput.files));
  if (btnPhotosClear) btnPhotosClear.addEventListener("click", clearCustomPhotos);
  window.addEventListener("dragover", (e) => {
    if (e.dataTransfer?.types?.includes("Files")) e.preventDefault();
  });
  window.addEventListener("drop", (e) => {
    const files = e.dataTransfer?.files;
    if (!files || !files.length) return;
    const hasImg = Array.from(files).some((f) => f.type?.startsWith("image/"));
    if (!hasImg) return;
    e.preventDefault();
    loadCustomPhotoFiles(files);
    if (!["osx_beach", "osx_forest", "osx_cosmos", "osx_abstract"].includes(draft.mode)) {
      selectMode("osx_beach", true);
    }
  });
  if (optMazeTheme) optMazeTheme.addEventListener("change", applySubDraftLive);
  if (optMazeOverlay) optMazeOverlay.addEventListener("change", applySubDraftLive);
  if (optPipeJoint) optPipeJoint.addEventListener("change", applySubDraftLive);
  if (optPipeSurface) optPipeSurface.addEventListener("change", applySubDraftLive);
  if (optToastDark) optToastDark.addEventListener("change", applySubDraftLive);
  if (optTextSpin) optTextSpin.addEventListener("change", applySubDraftLive);
  if (optTextSurface) optTextSurface.addEventListener("change", applySubDraftLive);
  if (optFlurryPreset) optFlurryPreset.addEventListener("change", applySubDraftLive);
  if (btnTrayAudio) {
    btnTrayAudio.addEventListener("click", () => {
      draft.ambientAudio = !draft.ambientAudio;
      if (optAudio) optAudio.checked = draft.ambientAudio;
      syncAudio();
      updateMetadataReadouts();
    });
  }

  btnSettingsOK.addEventListener("click", () => {
    if (optSubWait) draft.waitMin = clampWait(optSubWait.value);
    applySubDraftLive();
    subBackup = null;
    if (draft.uiTheme !== "win95") {
      applied = { ...draft };
      saveSettings(applied);
      syncControls();
    }
    settingsDialog.close();
  });
  const cancelSettings = () => {
    if (subBackup) {
      draft = { ...subBackup };
      subBackup = null;
      lastMiniFrameSig = "";
      lastFullFrameSig = "";
      syncControls();
      resizeCanvases();
    }
    settingsDialog.close();
  };
  btnSettingsCancel.addEventListener("click", cancelSettings);
  btnSettingsClose.addEventListener("click", cancelSettings);
  settingsDialog.addEventListener("cancel", (e) => { e.preventDefault(); cancelSettings(); });

  function minimizeWindow() {
    windowMinimized = true;
    displayWin.hidden = true;
    taskDisplay.classList.remove("is-active");
  }

  const cancelWin95Dialog = () => {
    draft = { ...applied };
    lastMiniFrameSig = "";
    lastFullFrameSig = "";
    syncControls();
    resizeCanvases();
    minimizeWindow();
  };

  btnApply.addEventListener("click", () => {
    applied = { ...draft };
    saveSettings(applied);
    syncControls();
    resetIdleTimer();
  });
  btnOK.addEventListener("click", () => {
    applied = { ...draft };
    saveSettings(applied);
    syncControls();
    minimizeWindow();
    resetIdleTimer();
  });
  btnCancel.addEventListener("click", cancelWin95Dialog);

  btnHelp.addEventListener("click", () => aboutDialog.showModal());
  btnAboutOK.addEventListener("click", () => aboutDialog.close());
  btnAboutClose.addEventListener("click", () => aboutDialog.close());

  function restoreWindow() {
    windowMinimized = false;
    displayWin.hidden = false;
    taskDisplay.classList.add("is-active");
    resizeCanvases();
  }
  btnCloseWin.addEventListener("click", cancelWin95Dialog);
  taskDisplay.addEventListener("click", () => {
    if (windowMinimized) restoreWindow();
    else minimizeWindow();
  });
  iconDisplay.addEventListener("click", restoreWindow);

  window.addEventListener("resize", resizeCanvases, { passive: true });
  window.addEventListener("hashchange", () => {
    const next = loadSettings();
    draft = { ...next };
    applied = { ...next };
    applyUITheme(draft.uiTheme, false);
    syncControls(true);
    resizeCanvases();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopLoop();
      releaseWakeLock();
      syncAudio();
    } else {
      startLoop();
      if (inPreview) acquireWakeLock();
      syncAudio();
    }
  });
  for (const glCanvas of [miniGLCanvas, fullGLCanvas]) {
    if (!glCanvas) continue;
    glCanvas.addEventListener("webglcontextrestored", () => {
      lastMiniFrameSig = "";
      lastFullFrameSig = "";
      lastMiniGL = null;
      lastFullGL = null;
      resizeCanvases();
    });
  }
  document.addEventListener("fullscreenchange", () => {
    if (!inPreview) return;
    previewMouseInit = false;
    if (document.fullscreenElement) {
      previewEnteredAt = performance.now();
    } else if (performance.now() - previewEnteredAt > 600) {
      exitPreview();
    }
  });

  updateTrayClock();
  window.setInterval(updateTrayClock, 15000);
  applyUITheme(draft.uiTheme, false);
  syncControls(true);
  resizeCanvases();
  resetIdleTimer();
  startLoop();

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "127.0.0.1" || location.hostname === "localhost")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    }, { once: true });
  }
})();

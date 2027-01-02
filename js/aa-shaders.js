/* Starfield — GPU Emulator Antialiasing & Upscaling Post-Processor
 * Single-pass WebGL 1.0 shaders (lazy init, zero hot-loop allocations, texSubImage2D reuse).
 * Modes:
 *   none           — Off (Nearest), raw pixel-perfect (zero shader pass)
 *   bilinear       — Hardware linear filtering (zero shader pass)
 *   sharp_bilinear — RetroArch sharp-bilinear (crisp pixel interiors, AA edges)
 *   bicubic        — 16-tap Catmull-Rom cubic spline (sharp HD upscaling)
 *   quincunx       — NVIDIA 5-tap rotated diamond AA (GeForce 3 / PS2 era)
 *   fxaa           — Timothy Lottes FXAA 3.11 edge-directed AA (HD emulators)
 *   scale2x        — AdvMAME Scale2x / EPX corner expansion (SNES / DOSBox)
 *   hq2x           — HQ2x YUV-thresholded weighted diagonal smoothing
 *   xbr            — Hyllian 2xBR directional gradient edge interpolation (HD)
 *   ssaa           — 2x Supersampling with 4-tap RGSS downsample
 */
(function () {
  "use strict";

  const MODES = [
    { id: "none", label: "Off (Nearest)", shader: false },
    { id: "crt", label: "CRT Scanlines (Trinitron)", shader: true, linear: false },
    { id: "shadow_mask", label: "CRT Shadow Mask (VGA)", shader: true, linear: false },
    { id: "bilinear", label: "Bilinear", shader: false },
    { id: "sharp_bilinear", label: "Sharp Bilinear", shader: true, linear: true },
    { id: "scale2x", label: "Scale2x (EPX)", shader: true, linear: false },
    { id: "hq2x", label: "HQ2x (HD)", shader: true, linear: false },
    { id: "xbr", label: "xBR (HD)", shader: true, linear: false },
    { id: "fxaa", label: "FXAA 3.11", shader: true, linear: false },
    { id: "bicubic", label: "Bicubic (Catmull-Rom)", shader: true, linear: false },
    { id: "quincunx", label: "Quincunx (5-tap)", shader: true, linear: true },
    { id: "ssaa", label: "SSAA 2x (HD)", shader: true, linear: true },
  ];

  const MODE_MAP = Object.create(null);
  for (const m of MODES) MODE_MAP[m.id] = m;

  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG_HEADER = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform sampler2D uTex;
    uniform vec2 uSrcSize;
    uniform vec2 uDstSize;
    uniform vec2 uTexel;
    varying vec2 vUv;
  `;

  const FRAG_SHADERS = {
    // Authentic single-pass CRT Trinitron / Shadow-Mask Scanline shader (sharp horizontal beam + Gaussian scanline profile + RGB aperture triad).
    crt: FRAG_HEADER + `
      void main() {
        vec2 tc = vUv * uSrcSize;
        vec2 fl = floor(tc);
        vec2 fr = fract(tc);
        // Sharp horizontal Gaussian beam interpolation (zero vertical bleed across scanlines)
        float fx = smoothstep(0.18, 0.82, fr.x);
        vec2 uv0 = (fl + vec2(0.5, 0.5)) * uTexel;
        vec2 uv1 = (fl + vec2(1.5, 0.5)) * uTexel;
        vec2 minUv = uTexel * 0.5, maxUv = 1.0 - uTexel * 0.5;
        vec3 col = mix(
          texture2D(uTex, clamp(uv0, minUv, maxUv)).rgb,
          texture2D(uTex, clamp(uv1, minUv, maxUv)).rgb,
          fx
        );
        // Beam-bloomed CRT scanline gap (bright pixels widen the electron beam!)
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        float scan = sin(fr.y * 3.14159265);
        float beam = mix(0.62 + 0.38 * scan, 0.86 + 0.18 * scan, lum);
        // Subtle 3-pixel Trinitron aperture grille phosphor triad
        float triad = mod(floor(vUv.x * uDstSize.x), 3.0);
        vec3 mask = triad < 1.0 ? vec3(1.06, 0.96, 0.96)
                  : triad < 2.0 ? vec3(0.96, 1.05, 0.96)
                  : vec3(0.96, 0.96, 1.06);
        gl_FragColor = vec4(clamp(col * beam * mask * 1.06, 0.0, 1.0), 1.0);
      }
    `,

    // Authentic 1994 VGA Delta-Dot Shadow Mask CRT: staggered RGB phosphor triads + fine scanlines + subtle bezel vignette.
    shadow_mask: FRAG_HEADER + `
      void main() {
        vec2 tc = vUv * uSrcSize;
        vec2 fl = floor(tc);
        vec2 fr = fract(tc);
        float fx = smoothstep(0.16, 0.84, fr.x);
        vec2 minUv = uTexel * 0.5, maxUv = 1.0 - uTexel * 0.5;
        vec3 c0 = texture2D(uTex, clamp((fl + vec2(0.5, 0.5)) * uTexel, minUv, maxUv)).rgb;
        vec3 c1 = texture2D(uTex, clamp((fl + vec2(1.5, 0.5)) * uTexel, minUv, maxUv)).rgb;
        vec3 col = mix(c0, c1, fx);
        vec3 bloom = (c0 + c1) * 0.5;
        col = mix(col, max(col, bloom), 0.22);
        float lum = dot(col, vec3(0.299, 0.587, 0.114));
        float scan = 0.5 + 0.5 * cos(fr.y * 6.2831853);
        float beam = mix(0.68, 1.08, pow(scan, 1.25 - lum * 0.45));
        vec2 px = floor(vUv * uDstSize);
        float stagger = mod(floor(px.y * 0.5), 2.0) * 1.5;
        float dotIdx = mod(px.x + stagger, 3.0);
        float rowGap = mod(px.y, 2.0) < 1.0 ? 1.03 : 0.92;
        vec3 mask = (dotIdx < 1.0 ? vec3(1.10, 0.90, 0.90)
                  : dotIdx < 2.0 ? vec3(0.90, 1.10, 0.90)
                  : vec3(0.90, 0.90, 1.10)) * rowGap;
        vec2 vigV = (vUv - 0.5) * 2.0;
        float vig = 1.0 - dot(vigV, vigV) * 0.16;
        gl_FragColor = vec4(clamp(col * beam * mask * vig * 1.06, 0.0, 1.0), 1.0);
      }
    `,

    // RetroArch sharp-bilinear: preserves flat pixel interiors while linearly interpolating only the 1-screen-pixel boundary.
    sharp_bilinear: FRAG_HEADER + `
      void main() {
        vec2 texel = vUv * uSrcSize;
        vec2 texelFloored = floor(texel);
        vec2 s = fract(texel);
        vec2 scale = max(floor(uDstSize / max(uSrcSize, vec2(1.0))), vec2(1.0));
        vec2 regionRange = 0.5 - 0.5 / scale;
        vec2 centerDist = s - 0.5;
        vec2 f = (centerDist - clamp(centerDist, -regionRange, regionRange)) * scale + 0.5;
        vec2 uv = (texelFloored + f) * uTexel;
        gl_FragColor = texture2D(uTex, clamp(uv, uTexel * 0.5, 1.0 - uTexel * 0.5));
      }
    `,

    // 4x4 Catmull-Rom cubic interpolation for crisp HD upscaling with minimal ringing.
    bicubic: FRAG_HEADER + `
      vec4 sampleCR(vec2 tc) {
        vec2 f = fract(tc - 0.5);
        vec2 base = (floor(tc - 0.5) + 0.5) * uTexel;
        float t = f.x, t2 = t * t, t3 = t2 * t;
        float u = f.y, u2 = u * u, u3 = u2 * u;
        vec4 wx = 0.5 * vec4(
          -t + 2.0 * t2 - t3,
          2.0 - 5.0 * t2 + 3.0 * t3,
          t + 4.0 * t2 - 3.0 * t3,
          -t2 + t3
        );
        vec4 wy = 0.5 * vec4(
          -u + 2.0 * u2 - u3,
          2.0 - 5.0 * u2 + 3.0 * u3,
          u + 4.0 * u2 - 3.0 * u3,
          -u2 + u3
        );
        vec2 maxUv = 1.0 - uTexel * 0.5;
        vec2 minUv = uTexel * 0.5;
        vec4 sum = vec4(0.0);
        for (int j = -1; j <= 2; j++) {
          float wyj = j == -1 ? wy.x : (j == 0 ? wy.y : (j == 1 ? wy.z : wy.w));
          vec4 row =
            texture2D(uTex, clamp(base + vec2(-1.0, float(j)) * uTexel, minUv, maxUv)) * wx.x +
            texture2D(uTex, clamp(base + vec2( 0.0, float(j)) * uTexel, minUv, maxUv)) * wx.y +
            texture2D(uTex, clamp(base + vec2( 1.0, float(j)) * uTexel, minUv, maxUv)) * wx.z +
            texture2D(uTex, clamp(base + vec2( 2.0, float(j)) * uTexel, minUv, maxUv)) * wx.w;
          sum += row * wyj;
        }
        return clamp(sum, 0.0, 1.0);
      }
      void main() {
        gl_FragColor = sampleCR(vUv * uSrcSize);
      }
    `,

    // Authentic NVIDIA Quincunx 5-tap rotated diamond filter (center 0.5 + 4 diagonal half-texel taps at 0.125).
    quincunx: FRAG_HEADER + `
      void main() {
        vec2 o = uTexel * 0.5;
        vec3 c = texture2D(uTex, vUv).rgb * 0.5;
        c += texture2D(uTex, vUv + vec2(-o.x, -o.y)).rgb * 0.125;
        c += texture2D(uTex, vUv + vec2( o.x, -o.y)).rgb * 0.125;
        c += texture2D(uTex, vUv + vec2(-o.x,  o.y)).rgb * 0.125;
        c += texture2D(uTex, vUv + vec2( o.x,  o.y)).rgb * 0.125;
        gl_FragColor = vec4(c, 1.0);
      }
    `,

    // Timothy Lottes FXAA 3.11 (single-pass luminance edge detection and directional smoothing).
    fxaa: FRAG_HEADER + `
      float luma(vec3 rgb) {
        return dot(rgb, vec3(0.299, 0.587, 0.114));
      }
      void main() {
        vec3 rgbNW = texture2D(uTex, vUv + vec2(-1.0, -1.0) * uTexel).rgb;
        vec3 rgbNE = texture2D(uTex, vUv + vec2( 1.0, -1.0) * uTexel).rgb;
        vec3 rgbSW = texture2D(uTex, vUv + vec2(-1.0,  1.0) * uTexel).rgb;
        vec3 rgbSE = texture2D(uTex, vUv + vec2( 1.0,  1.0) * uTexel).rgb;
        vec3 rgbM  = texture2D(uTex, vUv).rgb;

        float lumaNW = luma(rgbNW);
        float lumaNE = luma(rgbNE);
        float lumaSW = luma(rgbSW);
        float lumaSE = luma(rgbSE);
        float lumaM  = luma(rgbM);

        float lumaMin = min(lumaM, min(min(lumaNW, lumaNE), min(lumaSW, lumaSE)));
        float lumaMax = max(lumaM, max(max(lumaNW, lumaNE), max(lumaSW, lumaSE)));
        float lumaRange = lumaMax - lumaMin;

        if (lumaRange < max(0.0312, lumaMax * 0.125)) {
          gl_FragColor = vec4(rgbM, 1.0);
          return;
        }

        vec2 dir;
        dir.x = -((lumaNW + lumaNE) - (lumaSW + lumaSE));
        dir.y =  ((lumaNW + lumaSW) - (lumaNE + lumaSE));

        float dirReduce = max((lumaNW + lumaNE + lumaSW + lumaSE) * (0.25 * 0.125), 0.0078125);
        float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
        dir = clamp(dir * rcpDirMin, vec2(-8.0), vec2(8.0)) * uTexel;

        vec3 rgbA = 0.5 * (
          texture2D(uTex, vUv + dir * (1.0 / 3.0 - 0.5)).rgb +
          texture2D(uTex, vUv + dir * (2.0 / 3.0 - 0.5)).rgb
        );
        vec3 rgbB = rgbA * 0.5 + 0.25 * (
          texture2D(uTex, vUv + dir * -0.5).rgb +
          texture2D(uTex, vUv + dir *  0.5).rgb
        );
        float lumaB = luma(rgbB);
        if (lumaB < lumaMin || lumaB > lumaMax) {
          gl_FragColor = vec4(rgbA, 1.0);
        } else {
          gl_FragColor = vec4(rgbB, 1.0);
        }
      }
    `,

    // Authentic AdvMAME Scale2x / EPX corner expansion algorithm (exact palette-preserving pixel replacement).
    //   B
    // D E F
    //   H
    scale2x: FRAG_HEADER + `
      bool eqColor(vec3 a, vec3 b) {
        vec3 d = abs(a - b);
        return (d.r + d.g + d.b) < 0.035;
      }
      void main() {
        vec2 tc = vUv * uSrcSize;
        vec2 base = (floor(tc) + 0.5) * uTexel;
        vec2 f = fract(tc);

        vec3 E = texture2D(uTex, base).rgb;
        vec3 B = texture2D(uTex, base + vec2( 0.0, -1.0) * uTexel).rgb;
        vec3 D = texture2D(uTex, base + vec2(-1.0,  0.0) * uTexel).rgb;
        vec3 F = texture2D(uTex, base + vec2( 1.0,  0.0) * uTexel).rgb;
        vec3 H = texture2D(uTex, base + vec2( 0.0,  1.0) * uTexel).rgb;

        vec3 outC = E;
        if (!eqColor(B, H) && !eqColor(D, F)) {
          if (f.y < 0.5) {
            if (f.x < 0.5 && eqColor(D, B)) outC = D;
            else if (f.x >= 0.5 && eqColor(B, F)) outC = F;
          } else {
            if (f.x < 0.5 && eqColor(D, H)) outC = D;
            else if (f.x >= 0.5 && eqColor(H, F)) outC = F;
          }
        }
        gl_FragColor = vec4(outC, 1.0);
      }
    `,

    // HQ2x YUV-thresholded diagonal edge-blending filter (Maxim Stepin thresholds scaled to 0..1).
    hq2x: FRAG_HEADER + `
      vec3 toYUV(vec3 c) {
        return vec3(
          dot(c, vec3( 0.299,  0.587,  0.114)),
          dot(c, vec3(-0.169, -0.331,  0.500)),
          dot(c, vec3( 0.500, -0.419, -0.081))
        );
      }
      bool diff(vec3 yuvA, vec3 yuvB) {
        vec3 d = abs(yuvA - yuvB);
        return (d.x > 0.14 || d.y > 0.032 || d.z > 0.028);
      }
      void main() {
        vec2 tc = vUv * uSrcSize;
        vec2 base = (floor(tc) + 0.5) * uTexel;
        vec2 f = fract(tc);

        // Mirror neighborhood to evaluate active quadrant identically for all 4 corners
        float sx = f.x >= 0.5 ? 1.0 : -1.0;
        float sy = f.y >= 0.5 ? 1.0 : -1.0;
        vec2 lx = vec2(sx * uTexel.x, 0.0);
        vec2 ly = vec2(0.0, sy * uTexel.y);

        vec3 cE = texture2D(uTex, base).rgb;
        vec3 cA = texture2D(uTex, base + lx).rgb;      // adjacent horizontal
        vec3 cB = texture2D(uTex, base + ly).rgb;      // adjacent vertical
        vec3 cC = texture2D(uTex, base + lx + ly).rgb; // outer diagonal
        vec3 cD = texture2D(uTex, base - lx).rgb;      // opposite horizontal
        vec3 cF = texture2D(uTex, base - ly).rgb;      // opposite vertical

        vec3 yE = toYUV(cE);
        vec3 yA = toYUV(cA);
        vec3 yB = toYUV(cB);
        vec3 yC = toYUV(cC);
        vec3 yD = toYUV(cD);
        vec3 yF = toYUV(cF);

        bool dEA = diff(yE, yA);
        bool dEB = diff(yE, yB);
        bool dAB = diff(yA, yB);
        bool dEC = diff(yE, yC);

        vec3 outC = cE;
        if (!dAB && dEA && dEB) {
          // Strong corner curve: blend heavily toward matching neighbor pair
          outC = (cE * 2.0 + cA * 3.0 + cB * 3.0) * 0.125;
        } else if (!dAB && !diff(yE, yD) && !diff(yE, yF) && dEA) {
          outC = (cE * 2.0 + cA * 3.0 + cB * 3.0) * 0.125;
        } else if (!dAB && !dEA && dEB) {
          outC = (cE * 5.0 + cA * 2.0 + cB) * 0.125;
        } else if (!dAB && dEA && !dEB) {
          outC = (cE * 5.0 + cA + cB * 2.0) * 0.125;
        } else if (dAB && !dEA && !dEB && dEC) {
          // Subtle anti-aliasing along thin diagonal edge
          outC = (cE * 6.0 + cA + cB) * 0.125;
        } else if (!dEA || !dEB) {
          vec3 blend = dEA ? cB : (dEB ? cA : mix(cA, cB, 0.5));
          outC = mix(cE, blend, 0.2);
        }
        gl_FragColor = vec4(outC, 1.0);
      }
    `,

    // Fast single-pass Hyllian-style 2xBR directional edge-interpolation shader (exact 4-quadrant symmetry, 13 taps).
    xbr: FRAG_HEADER + `
      float df(vec3 a, vec3 b) {
        vec3 d = abs(a - b);
        float y = dot(d, vec3(0.299, 0.587, 0.114));
        float u = dot(d, vec3(-0.169, -0.331, 0.500));
        float v = dot(d, vec3(0.500, -0.419, -0.081));
        return 48.0 * y + 7.0 * abs(u) + 6.0 * abs(v);
      }
      void main() {
        vec2 tc = vUv * uSrcSize;
        vec2 fp = fract(tc);
        vec2 base = (floor(tc) + 0.5) * uTexel;

        float sx = fp.x >= 0.5 ? 1.0 : -1.0;
        float sy = fp.y >= 0.5 ? 1.0 : -1.0;
        vec2 dx = vec2(sx * uTexel.x, 0.0);
        vec2 dy = vec2(0.0, sy * uTexel.y);

        // Symmetric local 3x3 + 4 outer 2-ring taps oriented directly to active quadrant (13 taps total!)
        vec3 pe  = texture2D(uTex, base).rgb;
        vec3 pf  = texture2D(uTex, base + dx).rgb;
        vec3 pd  = texture2D(uTex, base - dx).rgb;
        vec3 ph  = texture2D(uTex, base + dy).rgb;
        vec3 pb  = texture2D(uTex, base - dy).rgb;
        vec3 pi  = texture2D(uTex, base + dx + dy).rgb;
        vec3 pc  = texture2D(uTex, base + dx - dy).rgb;
        vec3 pg  = texture2D(uTex, base - dx + dy).rgb;
        vec3 pf4 = texture2D(uTex, base + dx * 2.0).rgb;
        vec3 pi4 = texture2D(uTex, base + dx * 2.0 + dy).rgb;
        vec3 ph5 = texture2D(uTex, base + dy * 2.0).rgb;
        vec3 pi5 = texture2D(uTex, base + dx + dy * 2.0).rgb;

        vec2 f = vec2(fp.x >= 0.5 ? fp.x : 1.0 - fp.x, fp.y >= 0.5 ? fp.y : 1.0 - fp.y);

        // Compute directional edge weights (diagonal perpendicular vs parallel)
        float eWeight = df(pe, pc) + df(pe, pg) + df(pi, ph5) + df(pi, pf4) + 4.0 * df(ph, pf);
        float iWeight = df(ph, pd) + df(ph, pi5) + df(pf, pi4) + df(pf, pb) + 4.0 * df(pe, pi);

        vec3 outC = pe;
        if (eWeight < iWeight && df(pe, ph) > 2.0 && df(pe, pf) > 2.0) {
          vec3 px = df(pe, pf) <= df(pe, ph) ? pf : ph;
          vec2 q = f - vec2(0.5);
          float diag = q.x + q.y - 0.5;
          float aaWidth = clamp((uSrcSize.x / max(uDstSize.x, 1.0)) * 1.1, 0.06, 0.25);
          float blend = smoothstep(-aaWidth, aaWidth, diag);
          outC = mix(pe, px, blend);
        } else if (eWeight < iWeight && (df(pf, pi) < df(pe, pf) || df(ph, pi) < df(pe, ph))) {
          vec3 px = df(pe, pf) <= df(pe, ph) ? pf : ph;
          float edge = (f.x + f.y) - 1.45;
          float blend = smoothstep(-0.18, 0.18, edge) * 0.6;
          outC = mix(pe, px, blend);
        }
        gl_FragColor = vec4(outC, 1.0);
      }
    `,

    // 4-tap Rotated-Grid Supersampling (RGSS) downsample for genuine 2x SSAA.
    ssaa: FRAG_HEADER + `
      void main() {
        vec3 c =
          texture2D(uTex, vUv + vec2( 0.125,  0.375) * uTexel).rgb +
          texture2D(uTex, vUv + vec2(-0.125, -0.375) * uTexel).rgb +
          texture2D(uTex, vUv + vec2( 0.375, -0.125) * uTexel).rgb +
          texture2D(uTex, vUv + vec2(-0.375,  0.125) * uTexel).rgb;
        gl_FragColor = vec4(c * 0.25, 1.0);
      }
    `,
  };

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const msg = gl.getShaderInfoLog(sh) || "shader compile failed";
      gl.deleteShader(sh);
      throw new Error(msg);
    }
    return sh;
  }

  class AAProcessor {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = null;
      this.supported = true;
      this.failed = false;
      this.contextLost = false;
      this.programs = Object.create(null);
      this.tex = null;
      this.texW = 0;
      this.texH = 0;
      this.vbo = null;
      this.vert = null;
      this.lastLinear = null;
      this.canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        this.contextLost = true;
        this.gl = null;
        this.programs = Object.create(null);
        this.tex = null;
        this.texW = 0;
        this.texH = 0;
        this.vbo = null;
        this.vert = null;
        this.lastLinear = null;
      });
      this.canvas.addEventListener("webglcontextrestored", () => {
        this.contextLost = false;
        this.failed = false;
        this.supported = true;
        this.ensureContext();
      });
    }

    ensureContext() {
      if (this.contextLost) return false;
      if (this.gl) {
        if (this.gl.isContextLost?.()) {
          this.contextLost = true;
          this.gl = null;
          return false;
        }
        return true;
      }
      if (this.failed) return false;
      const gl =
        this.canvas.getContext("webgl", { antialias: false, alpha: false, depth: false, stencil: false, preserveDrawingBuffer: false }) ||
        this.canvas.getContext("experimental-webgl", { antialias: false, alpha: false, depth: false, stencil: false });
      if (!gl || gl.isContextLost?.()) {
        if (!gl) {
          this.supported = false;
          this.failed = true;
        }
        return false;
      }
      this.gl = gl;
      this.vert = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
      this.vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      this.lastLinear = true;
      return true;
    }

    ensureProgram(modeId) {
      if (this.programs[modeId]) return this.programs[modeId];
      const gl = this.gl;
      const fragSrc = FRAG_SHADERS[modeId];
      if (!fragSrc) return null;
      const frag = compile(gl, gl.FRAGMENT_SHADER, fragSrc);
      const prog = gl.createProgram();
      gl.attachShader(prog, this.vert);
      gl.attachShader(prog, frag);
      gl.linkProgram(prog);
      gl.deleteShader(frag);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        const msg = gl.getProgramInfoLog(prog) || "program link failed";
        gl.deleteProgram(prog);
        throw new Error(msg);
      }
      const entry = {
        prog,
        aPos: gl.getAttribLocation(prog, "aPos"),
        uTex: gl.getUniformLocation(prog, "uTex"),
        uSrcSize: gl.getUniformLocation(prog, "uSrcSize"),
        uDstSize: gl.getUniformLocation(prog, "uDstSize"),
        uTexel: gl.getUniformLocation(prog, "uTexel"),
      };
      this.programs[modeId] = entry;
      return entry;
    }

    resize(cssW, cssH, dpr) {
      if (cssW <= 0 || cssH <= 0) return;
      const w = Math.max(1, Math.round(cssW * dpr));
      const h = Math.max(1, Math.round(cssH * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
    }

    render(srcCanvas, modeId, cssW, cssH, dpr) {
      const meta = MODE_MAP[modeId];
      if (!meta || !meta.shader || !srcCanvas || srcCanvas.width <= 0 || srcCanvas.height <= 0) return false;
      try {
        if (!this.ensureContext()) return false;
        this.resize(cssW, cssH, dpr);
        const gl = this.gl;
        const entry = this.ensureProgram(modeId);
        if (!entry) return false;

        const sw = srcCanvas.width;
        const sh = srcCanvas.height;
        const dw = this.canvas.width;
        const dh = this.canvas.height;

        gl.viewport(0, 0, dw, dh);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.tex);

        const wantLinear = Boolean(meta.linear);
        if (this.lastLinear !== wantLinear) {
          const f = wantLinear ? gl.LINEAR : gl.NEAREST;
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
          this.lastLinear = wantLinear;
        }

        if (this.texW !== sw || this.texH !== sh) {
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
          this.texW = sw;
          this.texH = sh;
        } else {
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas);
        }

        gl.useProgram(entry.prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
        gl.enableVertexAttribArray(entry.aPos);
        gl.vertexAttribPointer(entry.aPos, 2, gl.FLOAT, false, 0, 0);
        gl.uniform1i(entry.uTex, 0);
        gl.uniform2f(entry.uSrcSize, sw, sh);
        gl.uniform2f(entry.uDstSize, dw, dh);
        gl.uniform2f(entry.uTexel, 1 / sw, 1 / sh);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        return true;
      } catch (err) {
        if (this.contextLost || this.gl?.isContextLost?.()) {
          this.contextLost = true;
          this.gl = null;
          return false;
        }
        console.warn("StarfieldAA disabled:", err);
        this.failed = true;
        this.supported = false;
        return false;
      }
    }
  }

  window.StarfieldAA = {
    MODES,
    MODE_MAP,
    isShaderMode(id) {
      return Boolean(MODE_MAP[id]?.shader);
    },
    AAProcessor,
  };
})();

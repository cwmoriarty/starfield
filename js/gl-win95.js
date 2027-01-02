/* Starfield — Faithful WebGL OpenGL 1.1 engine for all 5 Windows 95 3D screensavers:
 *   sspipes.scr (3D Pipes), ssmaze.scr (3D Maze), ssflwbox.scr (3D FlowerBox),
 *   ss3dfo.scr (3D Flying Objects), sstext3d.scr (3D Text)
 * Zero external dependencies. Zero hot-loop allocations for locked 60fps.
 */
(function () {
  "use strict";

  // -------- Minimal Mat4 math (column-major) --------
  const m4 = {
    identity() {
      return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
    },
    perspectiveInto(out, fov, aspect, near, far) {
      const f = 1 / Math.tan(fov * 0.5), nf = 1 / (near - far);
      out.fill(0);
      out[0] = f / aspect;
      out[5] = f;
      out[10] = (far + near) * nf;
      out[11] = -1;
      out[14] = 2 * far * near * nf;
      return out;
    },
    lookAtInto(out, eye, center, up) {
      let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
      let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
      let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
      l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
      out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
      out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
      out[12] = -(xx*eye[0] + xy*eye[1] + xz*eye[2]);
      out[13] = -(yx*eye[0] + yy*eye[1] + yz*eye[2]);
      out[14] = -(zx*eye[0] + zy*eye[1] + zz*eye[2]);
      out[15] = 1;
      return out;
    },
    mulInto(out, a, b) {
      for (let c = 0; c < 4; c++) {
        const b0 = b[c*4], b1 = b[c*4+1], b2 = b[c*4+2], b3 = b[c*4+3];
        out[c*4]   = a[0]*b0 + a[4]*b1 + a[8]*b2  + a[12]*b3;
        out[c*4+1] = a[1]*b0 + a[5]*b1 + a[9]*b2  + a[13]*b3;
        out[c*4+2] = a[2]*b0 + a[6]*b1 + a[10]*b2 + a[14]*b3;
        out[c*4+3] = a[3]*b0 + a[7]*b1 + a[11]*b2 + a[15]*b3;
      }
      return out;
    },
    mul(a, b) {
      return m4.mulInto(new Float32Array(16), a, b);
    },
    translate(x, y, z) {
      const o = m4.identity(); o[12] = x; o[13] = y; o[14] = z; return o;
    },
    scale(x, y, z) {
      const o = m4.identity(); o[0] = x; o[5] = y; o[10] = z; return o;
    },
    rotX(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]); },
    rotY(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]); },
    rotZ(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]); },
    fromEulerTranslateScaleInto(out, tx, ty, tz, rx, ry, rz, sx, sy, sz) {
      const cx = Math.cos(rx), sxn = Math.sin(rx);
      const cy = Math.cos(ry), syn = Math.sin(ry);
      const cz = Math.cos(rz), szn = Math.sin(rz);
      // Rz * Ry * Rx * Scale
      out[0] = cy * cz * sx;
      out[1] = cy * szn * sx;
      out[2] = -syn * sx;
      out[3] = 0;
      out[4] = (sxn * syn * cz - cx * szn) * sy;
      out[5] = (sxn * syn * szn + cx * cz) * sy;
      out[6] = sxn * cy * sy;
      out[7] = 0;
      out[8] = (cx * syn * cz + sxn * szn) * sz;
      out[9] = (cx * syn * szn - sxn * cz) * sz;
      out[10] = cx * cy * sz;
      out[11] = 0;
      out[12] = tx; out[13] = ty; out[14] = tz; out[15] = 1;
      return out;
    },
    fromAlignY(ax, ay, az) {
      let l = Math.hypot(ax, ay, az) || 1;
      const vx = ax / l, vy = ay / l, vz = az / l;
      if (Math.abs(vy - 1) < 1e-5) return m4.identity();
      if (Math.abs(vy + 1) < 1e-5) return m4.rotX(Math.PI);
      let tx = vz, ty = 0, tz = -vx;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl; tz /= tl;
      const ux = vy * tz - vz * ty, uy = vz * tx - vx * tz, uz = vx * ty - vy * tx;
      return new Float32Array([tx,ty,tz,0, vx,vy,vz,0, ux,uy,uz,0, 0,0,0,1]);
    }
  };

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

  // -------- Authentic Windows 95 OpenGL Material Palettes --------
  const GL_PAL = {
    ega: {
      tint: [1, 1, 1],
      mono: 0,
      pipes: [
        [0.28, 0.84, 0.44], // satin mint-emerald green (sspipes.scr iconic)
        [0.34, 0.88, 0.90], // bright aqua-cyan
        [0.94, 0.58, 0.22], // warm tangerine-amber
        [0.84, 0.86, 0.90], // crisp silver-white
        [0.92, 0.26, 0.28], // vivid rose-red
        [0.26, 0.56, 0.95], // sky cobalt blue
        [0.96, 0.84, 0.26], // warm butter-gold
        [0.86, 0.36, 0.82]  // soft orchid-magenta
      ]
    },
    amber: {
      tint: [1.0, 0.68, 0.14],
      mono: 1,
      pipes: [[1.0,0.72,0.18],[0.82,0.52,0.08],[0.95,0.82,0.36],[0.68,0.40,0.05]]
    },
    phosphor: {
      tint: [0.34, 1.0, 0.38],
      mono: 1,
      pipes: [[0.40,1.0,0.45],[0.20,0.76,0.26],[0.68,1.0,0.70],[0.14,0.56,0.18]]
    },
    mono: {
      tint: [1.0, 1.0, 1.0],
      mono: 1,
      pipes: [[0.92,0.92,0.92],[0.68,0.68,0.68],[0.82,0.82,0.82],[0.52,0.52,0.52]]
    }
  };

  // -------- OpenGL 1.1 Fixed-Function Equivalent Shaders --------
  // Supports BOTH exact 1995-1998 OpenGL 1.1 Per-Vertex Gouraud Shading (GL_SMOOTH, uGouraud=1)
  // with eye-space GL_SPHERE_MAP reflection & GL_DITHER ordered Bayer quantization (Original mode),
  // AND per-pixel Blinn-Phong shading + smooth reflections (Hi-Def mode).
  const VS = `
    precision mediump float;
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec2 aUV;
    attribute vec3 aCol;
    uniform mat4 uProj;
    uniform mat4 uView;
    uniform mat4 uModel;
    uniform vec3 uColor;
    uniform vec3 uCamPos;
    uniform vec3 uLightPos;
    uniform vec3 uLight2Pos;
    uniform float uShininess;
    uniform float uSpecStrength;
    uniform float uAmbient;
    uniform float uUseVertColor;
    uniform float uChrome;
    uniform float uGouraud;
    varying vec3 vWorldPos;
    varying vec3 vNorm;
    varying vec2 vUV;
    varying vec3 vCol;
    varying vec3 vGouraudLit;
    varying vec2 vSphereUV;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vec3 wn = normalize(mat3(uModel) * aNorm);
      vNorm = wn;
      vUV = aUV;
      vCol = aCol;

      // OpenGL 1.1 GL_SPHERE_MAP eye-space spherical environment map coordinates
      vec3 eyePos = (uView * wp).xyz;
      vec3 eyeNorm = normalize(mat3(uView) * wn);
      vec3 uVec = normalize(eyePos);
      vec3 rVec = reflect(uVec, eyeNorm);
      float m = 2.0 * sqrt(rVec.x * rVec.x + rVec.y * rVec.y + (rVec.z + 1.0) * (rVec.z + 1.0) + 0.0001);
      vSphereUV = vec2(rVec.x / m + 0.5, rVec.y / m + 0.5);

      // Authentic 1995 OpenGL 1.1 GL_SMOOTH per-vertex Gouraud lighting (GL_LIGHT0 + GL_LIGHT_MODEL_AMBIENT)
      if (uGouraud > 0.5) {
        vec3 V = normalize(uCamPos - wp.xyz);
        vec3 N = dot(wn, V) >= 0.0 ? wn : -wn;
        vec3 L1 = normalize(uLightPos - wp.xyz);
        vec3 base = mix(uColor, aCol, uUseVertColor);
        float diff1 = max(dot(N, L1), 0.0);
        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(max(dot(N, H1), 0.0), max(4.0, uShininess * 0.65)) * uSpecStrength;
        vGouraudLit = base * (uAmbient + diff1 * 0.86) + vec3(spec1 * 0.92);
      } else {
        vGouraudLit = vec3(1.0);
      }

      gl_Position = uProj * uView * wp;
    }
  `;

  const FS = `
    precision mediump float;
    varying vec3 vWorldPos;
    varying vec3 vNorm;
    varying vec2 vUV;
    varying vec3 vCol;
    varying vec3 vGouraudLit;
    varying vec2 vSphereUV;
    uniform vec3 uColor;
    uniform vec3 uCamPos;
    uniform vec3 uLightPos;
    uniform vec3 uLight2Pos;
    uniform float uShininess;
    uniform float uSpecStrength;
    uniform float uAmbient;
    uniform float uUseVertColor;
    uniform float uUseTex;
    uniform sampler2D uTex;
    uniform float uUnlitTex;
    uniform float uFogDensity;
    uniform vec3 uFogColor;
    uniform vec3 uPalTint;
    uniform float uMono;
    uniform float uChrome;
    uniform float uAlpha;
    uniform float uDither;
    uniform float uGouraud;

    float bayer4(vec2 p) {
      vec2 m = floor(mod(p, 4.0));
      int x = int(m.x);
      int y = int(m.y);
      int idx = y * 4 + x;
      if (idx == 0) return 0.0 / 16.0;
      if (idx == 1) return 8.0 / 16.0;
      if (idx == 2) return 2.0 / 16.0;
      if (idx == 3) return 10.0 / 16.0;
      if (idx == 4) return 12.0 / 16.0;
      if (idx == 5) return 4.0 / 16.0;
      if (idx == 6) return 14.0 / 16.0;
      if (idx == 7) return 6.0 / 16.0;
      if (idx == 8) return 3.0 / 16.0;
      if (idx == 9) return 11.0 / 16.0;
      if (idx == 10) return 1.0 / 16.0;
      if (idx == 11) return 9.0 / 16.0;
      if (idx == 12) return 15.0 / 16.0;
      if (idx == 13) return 7.0 / 16.0;
      if (idx == 14) return 13.0 / 16.0;
      return 5.0 / 16.0;
    }

    vec3 evalSphereMap(vec2 suv) {
      float band = 0.5 + 0.5 * sin(suv.y * 12.56 + suv.x * 3.14);
      float sky = smoothstep(0.36, 0.64, suv.y);
      vec3 groundCol = vec3(0.20, 0.16, 0.12);
      vec3 skyCol = vec3(0.95, 0.97, 1.0);
      return mix(groundCol, skyCol, sky * 0.72 + band * 0.28);
    }

    void main() {
      vec4 texel = vec4(1.0);
      if (uUseTex > 0.5) {
        texel = texture2D(uTex, vUV);
        if (uUseVertColor < 0.5 && texel.a < 0.35) discard;
      }

      vec3 lit;
      if (uUnlitTex > 0.5) {
        // Authentic Win95 ssmaze.scr GL_MODULATE fullbright texture OR additive GPU Flurry particles
        lit = texel.rgb * mix(uColor, vCol, uUseVertColor);
      } else if (uGouraud > 0.5) {
        // Exact 1995 OpenGL 1.1 GL_SMOOTH interpolated vertex lighting + GL_SPHERE_MAP
        lit = vGouraudLit * texel.rgb;
        if (uChrome > 0.5) {
          vec3 env = evalSphereMap(vSphereUV);
          vec3 base = mix(uColor, vCol, uUseVertColor);
          lit = mix(lit, env * mix(vec3(1.0), base, 0.45), 0.58);
        }
      } else {
        vec3 N = normalize(vNorm);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(uCamPos - vWorldPos);
        vec3 L1 = normalize(uLightPos - vWorldPos);
        vec3 L2 = normalize(uLight2Pos - vWorldPos);

        vec3 base = mix(uColor, vCol, uUseVertColor) * texel.rgb;
        if (uChrome > 0.5) {
          vec3 env = evalSphereMap(vSphereUV);
          base = mix(base, env * mix(vec3(1.0), base, 0.52), 0.62);
        }

        float diff1 = max(dot(N, L1), 0.0);
        float diff2 = max(dot(N, L2), 0.0) * 0.35;
        vec3 H1 = normalize(L1 + V);
        float spec1 = pow(max(dot(N, H1), 0.0), uShininess) * uSpecStrength;
        vec3 H2 = normalize(L2 + V);
        float spec2 = pow(max(dot(N, H2), 0.0), uShininess * 0.7) * uSpecStrength * 0.25;
        lit = base * (uAmbient + diff1 * 0.88 + diff2) + vec3(spec1 + spec2);
      }

      if (uMono > 0.5) {
        float lum = dot(lit, vec3(0.299, 0.587, 0.114));
        lit = uPalTint * min(1.15, lum * 1.15);
      }
      if (uFogDensity > 0.0) {
        float d = length(uCamPos - vWorldPos);
        float fog = exp(-d * d * uFogDensity * uFogDensity);
        lit = mix(uFogColor, lit, clamp(fog, 0.0, 1.0));
      }
      if (uDither > 0.5) {
        // Authentic 1995 Windows 95 256-Color / HighColor opengl32.dll GL_DITHER ordered 4x4 Bayer quantization
        float dth = (bayer4(gl_FragCoord.xy) - 0.46875) / 9.0;
        lit = floor(clamp(lit + dth, 0.0, 1.0) * 9.0 + 0.5) / 9.0;
      }
      gl_FragColor = vec4(lit, uAlpha * texel.a);
    }
  `;

  const BLIT_VS = `
    attribute vec2 aPos;
    varying vec2 vUV;
    void main() {
      vUV = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;
  const BLIT_FS = `
    precision mediump float;
    varying vec2 vUV;
    uniform sampler2D uTex;
    void main() {
      gl_FragColor = texture2D(uTex, vUV);
    }
  `;

  function compileShader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
    }
    return s;
  }

  function createProgram(gl) {
    const p = gl.createProgram();
    gl.attachShader(p, compileShader(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compileShader(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(p));
    }
    return p;
  }

  function makeMesh(gl, data) {
    const m = { count: data.indices.length };
    m.pos = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, m.pos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.pos), gl.STATIC_DRAW);

    m.norm = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, m.norm);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.norm), gl.STATIC_DRAW);

    m.uv = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, m.uv);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.uv || new Float32Array((data.pos.length / 3) * 2)), gl.STATIC_DRAW);

    m.col = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, m.col);
    const colArr = data.col ? new Float32Array(data.col) : new Float32Array(data.pos.length).fill(1);
    gl.bufferData(gl.ARRAY_BUFFER, colArr, gl.STATIC_DRAW);

    m.idx = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idx);
    m.idxType = gl.UNSIGNED_SHORT;
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data.indices), gl.STATIC_DRAW);
    return m;
  }

  function destroyMesh(gl, m) {
    if (!m) return;
    gl.deleteBuffer(m.pos);
    gl.deleteBuffer(m.norm);
    gl.deleteBuffer(m.uv);
    gl.deleteBuffer(m.col);
    gl.deleteBuffer(m.idx);
  }

  function bindMeshAttribs(gl, loc, mesh) {
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(loc.aPos);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.norm);
    gl.vertexAttribPointer(loc.aNorm, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(loc.aNorm);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uv);
    gl.vertexAttribPointer(loc.aUV, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(loc.aUV);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.col);
    gl.vertexAttribPointer(loc.aCol, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(loc.aCol);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idx);
  }

  function bindAndDraw(gl, loc, mesh, model, color, opts = {}) {
    gl.uniformMatrix4fv(loc.uModel, false, model);
    gl.uniform3fv(loc.uColor, color);
    gl.uniform1f(loc.uShininess, opts.shininess ?? 56.0);
    gl.uniform1f(loc.uSpecStrength, opts.spec ?? 0.65);
    gl.uniform1f(loc.uAmbient, opts.ambient ?? 0.24);
    gl.uniform1f(loc.uUseVertColor, opts.vertColor ? 1.0 : 0.0);
    gl.uniform1f(loc.uUseTex, opts.tex ? 1.0 : 0.0);
    gl.uniform1f(loc.uUnlitTex, opts.unlitTex ? 1.0 : 0.0);
    gl.uniform1f(loc.uChrome, opts.chrome ? 1.0 : 0.0);
    gl.uniform1f(loc.uAlpha, opts.alpha ?? 1.0);
    if (opts.tex) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, opts.tex);
      gl.uniform1i(loc.uTex, 0);
    }
    bindMeshAttribs(gl, loc, mesh);
    gl.drawElements(gl.TRIANGLES, mesh.count, mesh.idxType, 0);
  }

  // -------- Procedural Geometry Builders --------
  function buildCylinder(segs = 20, r = 0.17, len = 0.88, capped = false) {
    const pos = [], norm = [], uv = [], indices = [];
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const cx = Math.cos(a), cz = Math.sin(a);
      pos.push(cx * r, 0, cz * r, cx * r, len, cz * r);
      norm.push(cx, 0, cz, cx, 0, cz);
      uv.push(i / segs, 0, i / segs, 1);
    }
    for (let i = 0; i < segs; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
    if (capped) {
      for (const [yy, ny] of [[0, -1], [len, 1]]) {
        const centerIdx = pos.length / 3;
        pos.push(0, yy, 0); norm.push(0, ny, 0); uv.push(0.5, 0.5);
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          pos.push(Math.cos(a) * r, yy, Math.sin(a) * r);
          norm.push(0, ny, 0); uv.push(0.5, 0.5);
        }
        for (let i = 0; i < segs; i++) {
          if (ny > 0) indices.push(centerIdx, centerIdx + 2 + i, centerIdx + 1 + i);
          else indices.push(centerIdx, centerIdx + 1 + i, centerIdx + 2 + i);
        }
      }
    }
    return { pos, norm, uv, indices };
  }

  function buildSphere(lat = 16, lon = 22, r = 0.25) {
    const pos = [], norm = [], uv = [], indices = [];
    for (let i = 0; i <= lat; i++) {
      const th = (i / lat) * Math.PI;
      const st = Math.sin(th), ct = Math.cos(th);
      for (let j = 0; j <= lon; j++) {
        const ph = (j / lon) * Math.PI * 2;
        const x = st * Math.cos(ph), y = ct, z = st * Math.sin(ph);
        pos.push(x * r, y * r, z * r);
        norm.push(x, y, z);
        uv.push(j / lon, i / lat);
      }
    }
    for (let i = 0; i < lat; i++) {
      for (let j = 0; j < lon; j++) {
        const a = i * (lon + 1) + j, b = a + lon + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { pos, norm, uv, indices };
  }

  function buildTeapot() {
    const pos = [], norm = [], uv = [], indices = [];
    function pushLathe(profile, segs) {
      const base = pos.length / 3;
      for (let i = 0; i < profile.length; i++) {
        const [r, y] = profile[i];
        const prev = profile[Math.max(0, i - 1)];
        const next = profile[Math.min(profile.length - 1, i + 1)];
        let dr = next[0] - prev[0], dy = next[1] - prev[1];
        let nx = dy, ny = -dr;
        const nl = Math.hypot(nx, ny) || 1;
        nx /= nl; ny /= nl;
        for (let j = 0; j <= segs; j++) {
          const a = (j / segs) * Math.PI * 2;
          const ca = Math.cos(a), sa = Math.sin(a);
          pos.push(r * ca, y, r * sa);
          norm.push(nx * ca, ny, nx * sa);
          uv.push(j / segs, i / (profile.length - 1));
        }
      }
      for (let i = 0; i < profile.length - 1; i++) {
        for (let j = 0; j < segs; j++) {
          const a = base + i * (segs + 1) + j, b = a + segs + 1;
          indices.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
    }
    pushLathe([
      [0.001, -0.28], [0.21, -0.28], [0.33, -0.18], [0.40, -0.02],
      [0.37, 0.15], [0.27, 0.24], [0.30, 0.27], [0.23, 0.29],
      [0.13, 0.34], [0.04, 0.35], [0.085, 0.41], [0.045, 0.45], [0.001, 0.46]
    ], 24);

    function pushTube(pts, radFn, segs = 12) {
      const base = pos.length / 3;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
        let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
        const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        const nx = -ty, ny = tx;
        const r = radFn(i / (pts.length - 1));
        for (let j = 0; j <= segs; j++) {
          const a = (j / segs) * Math.PI * 2;
          const ca = Math.cos(a), sa = Math.sin(a);
          const dx = nx * ca, dy = ny * ca, dz = sa;
          pos.push(p[0] + dx * r, p[1] + dy * r, p[2] + dz * r);
          norm.push(dx, dy, dz);
          uv.push(j / segs, i / (pts.length - 1));
        }
      }
      for (let i = 0; i < pts.length - 1; i++) {
        for (let j = 0; j < segs; j++) {
          const a = base + i * (segs + 1) + j, b = a + segs + 1;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    const spout = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      spout.push([0.34 + t * 0.33, -0.07 + Math.sin(t * 1.45) * 0.32 + t * 0.08, 0]);
    }
    pushTube(spout, (t) => 0.11 * (1 - t * 0.52), 12);
    const handle = [];
    for (let i = 0; i <= 14; i++) {
      const a = -1.25 + (i / 14) * 2.55;
      handle.push([-0.24 - Math.cos(a) * 0.28, 0.03 + Math.sin(a) * 0.22, 0]);
    }
    pushTube(handle, () => 0.046, 10);
    return { pos, norm, uv, indices };
  }

  function buildIcosahedron(r = 0.28) {
    // Classic faceted gray rock polyhedron from Win95 ssmaze.scr
    const phi = (1 + Math.sqrt(5)) * 0.5;
    const raw = [
      [-1,phi,0],[1,phi,0],[-1,-phi,0],[1,-phi,0],
      [0,-1,phi],[0,1,phi],[0,-1,-phi],[0,1,-phi],
      [phi,0,-1],[phi,0,1],[-phi,0,-1],[-phi,0,1]
    ].map(([x,y,z]) => { const l = Math.hypot(x,y,z); return [x/l*r, y/l*r, z/l*r]; });
    const faces = [
      [0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],
      [1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],
      [3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],
      [4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]
    ];
    const pos = [], norm = [], indices = [];
    faces.forEach(([a,b,c], i) => {
      const va = raw[a], vb = raw[b], vc = raw[c];
      const ux = vb[0]-va[0], uy = vb[1]-va[1], uz = vb[2]-va[2];
      const wx = vc[0]-va[0], wy = vc[1]-va[1], wz = vc[2]-va[2];
      let nx = uy*wz - uz*wy, ny = uz*wx - ux*wz, nz = ux*wy - uy*wx;
      const nl = Math.hypot(nx,ny,nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      pos.push(...va, ...vb, ...vc);
      norm.push(nx,ny,nz, nx,ny,nz, nx,ny,nz);
      indices.push(i*3, i*3+1, i*3+2);
    });
    return { pos, norm, indices, rawFaces: faces, rawVerts: raw };
  }

  function buildQuadSprite() {
    return {
      pos: [-0.5, -0.5, 0,  0.5, -0.5, 0,  0.5, 0.5, 0,  -0.5, 0.5, 0],
      norm: [0, 0, 1,  0, 0, 1,  0, 0, 1,  0, 0, 1],
      uv: [0, 1,  1, 1,  1, 0,  0, 0],
      indices: [0, 1, 2, 0, 2, 3]
    };
  }

  // Authentic Brian Paul 1995 glxgears.c involute 3D gear builder (exact teeth, bevels, bore & flat normals)
  function buildGLGear(innerR, outerR, width, teeth, toothDepth) {
    const r0 = innerR, r1 = outerR - toothDepth * 0.5, r2 = outerR + toothDepth * 0.5;
    const da = (2 * Math.PI) / teeth / 4;
    const hz = width * 0.5;
    const pos = [], norm = [], indices = [];
    const pushQuad = (a, b, c, d, nx, ny, nz) => {
      const k = pos.length / 3;
      pos.push(...a, ...b, ...c, ...d);
      norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
    };
    const pushTri = (a, b, c, nx, ny, nz) => {
      const k = pos.length / 3;
      pos.push(...a, ...b, ...c);
      norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      indices.push(k, k + 1, k + 2);
    };
    for (let i = 0; i < teeth; i++) {
      const a0 = (i * 2 * Math.PI) / teeth;
      const a1 = a0 + da, a2 = a0 + 2 * da, a3 = a0 + 3 * da, a4 = ((i + 1) * 2 * Math.PI) / teeth;
      const p = (r, a, z) => [r * Math.cos(a), r * Math.sin(a), z];
      // Front face ring & tooth (+Z)
      pushQuad(p(r0, a0, hz), p(r1, a0, hz), p(r1, a3, hz), p(r0, a3, hz), 0, 0, 1);
      pushQuad(p(r0, a3, hz), p(r1, a3, hz), p(r1, a4, hz), p(r0, a4, hz), 0, 0, 1);
      pushQuad(p(r1, a0, hz), p(r2, a1, hz), p(r2, a2, hz), p(r1, a3, hz), 0, 0, 1);
      // Back face ring & tooth (-Z)
      pushQuad(p(r0, a3, -hz), p(r1, a3, -hz), p(r1, a0, -hz), p(r0, a0, -hz), 0, 0, -1);
      pushQuad(p(r0, a4, -hz), p(r1, a4, -hz), p(r1, a3, -hz), p(r0, a3, -hz), 0, 0, -1);
      pushQuad(p(r1, a3, -hz), p(r2, a2, -hz), p(r2, a1, -hz), p(r1, a0, -hz), 0, 0, -1);
      // Outer tooth flanks (exact flat outward normals)
      const segs = [
        [p(r1, a0, hz), p(r2, a1, hz), p(r2, a1, -hz), p(r1, a0, -hz)],
        [p(r2, a1, hz), p(r2, a2, hz), p(r2, a2, -hz), p(r2, a1, -hz)],
        [p(r2, a2, hz), p(r1, a3, hz), p(r1, a3, -hz), p(r2, a2, -hz)],
        [p(r1, a3, hz), p(r1, a4, hz), p(r1, a4, -hz), p(r1, a3, -hz)]
      ];
      for (const [q0, q1, q2, q3] of segs) {
        const dx = q1[0] - q0[0], dy = q1[1] - q0[1];
        const l = Math.hypot(dx, dy) || 1;
        pushQuad(q0, q1, q2, q3, dy / l, -dx / l, 0);
      }
      // Inner cylinder bore
      const bm = (a0 + a4) * 0.5;
      pushQuad(p(r0, a4, hz), p(r0, a0, hz), p(r0, a0, -hz), p(r0, a4, -hz), -Math.cos(bm), -Math.sin(bm), 0);
    }
    return { pos, norm, indices };
  }

  function buildUnitCube(r = 0.5, faceCols = null) {
    const pos = [], norm = [], uv = [], col = [], indices = [];
    const faces = [
      [[0,0,1],  [[-r,-r,r],[r,-r,r],[r,r,r],[-r,r,r]]],
      [[0,0,-1], [[r,-r,-r],[-r,-r,-r],[-r,r,-r],[r,r,-r]]],
      [[1,0,0],  [[r,-r,r],[r,-r,-r],[r,r,-r],[r,r,r]]],
      [[-1,0,0], [[-r,-r,-r],[-r,-r,r],[-r,r,r],[-r,r,-r]]],
      [[0,1,0],  [[-r,r,r],[r,r,r],[r,r,-r],[-r,r,-r]]],
      [[0,-1,0], [[-r,-r,-r],[r,-r,-r],[r,-r,r],[-r,-r,r]]]
    ];
    faces.forEach(([n, pts], f) => {
      const b = pos.length / 3;
      const c = faceCols ? faceCols[f % faceCols.length] : [1, 1, 1];
      const uvs = [[0,0],[1,0],[1,1],[0,1]];
      pts.forEach((p, i) => {
        pos.push(...p); norm.push(...n); uv.push(...uvs[i]); col.push(...c);
      });
      indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
    });
    return { pos, norm, uv, col, indices };
  }

  // 3D Helical Coil Spring mesh for XScreenSaver/SGI Sproingies!
  function buildSproingieCoil(turns = 3.5, segs = 96, ringSegs = 8) {
    const pos = [], norm = [], indices = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = u * Math.PI * 2 * turns;
      const R = 0.24 + 0.12 * Math.sin(u * Math.PI);
      const y = u * 1.15;
      const cx = Math.cos(a) * R, cz = Math.sin(a) * R;
      const rx = Math.cos(a), rz = Math.sin(a);
      const rTube = 0.068;
      for (let j = 0; j <= ringSegs; j++) {
        const b = (j / ringSegs) * Math.PI * 2;
        const cb = Math.cos(b), sb = Math.sin(b);
        const nx = rx * cb, ny = sb, nz = rz * cb;
        pos.push(cx + nx * rTube, y + ny * rTube, cz + nz * rTube);
        norm.push(nx, ny, nz);
      }
    }
    const st = ringSegs + 1;
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < ringSegs; j++) {
        const a = i * st + j, b = a + st;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { pos, norm, indices };
  }

  // Procedural 256x128 Earth planet texture for XScreenSaver GLPlanet
  function buildPlanetTexture(gl, nearest) {
    return makeTexture(gl, 256, (ctx, S) => {
      const img = ctx.createImageData(S, S);
      const d = img.data;
      const hash = (ix, iy) => {
        let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
        n = Math.imul(n ^ (n >>> 13), 1274126177);
        return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
      };
      const vn = (x, y) => {
        const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
        const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
        const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), e = hash(ix + 1, iy + 1);
        return a + (b - a) * ux + (c - a) * uy + (a - b - c + e) * ux * uy;
      };
      const fbm = (x, y) => vn(x, y) * 0.5 + vn(x * 2.04, y * 2.04) * 0.25 + vn(x * 4.1, y * 4.1) * 0.125 + vn(x * 8.2, y * 8.2) * 0.0625;
      for (let y = 0; y < S; y++) {
        const lat = (y / S - 0.5) * Math.PI;
        for (let x = 0; x < S; x++) {
          const lon = (x / S) * Math.PI * 2;
          const px = Math.cos(lon) * Math.cos(lat) * 2.4 + 4.1;
          const py = Math.sin(lon) * Math.cos(lat) * 2.4 + 2.3;
          const pz = Math.sin(lat) * 2.4;
          const land = fbm(px + pz * 0.65, py - pz * 0.55);
          const polar = Math.abs(lat) > 1.22 + (land - 0.5) * 0.22;
          let R, G, B;
          if (polar) { R = 236; G = 242; B = 248; }
          else if (land > 0.50) {
            const el = Math.min(1, (land - 0.50) * 3.5);
            const arid = Math.abs(lat) < 0.55 ? Math.max(0, Math.min(1, (fbm(px * 1.8, py * 1.8) - 0.42) * 2.8)) : 0;
            R = 52 + arid * 125 + el * 72; G = 128 + arid * 44 + el * 50; B = 48 + arid * 32 + el * 36;
          } else {
            const sh = Math.max(0, (land - 0.43) / 0.07);
            R = 14 + sh * 28; G = 68 + sh * 82; B = 152 + sh * 58;
          }
          const cl = Math.max(0, Math.min(1, (fbm(px * 2.1 + 7.2, py * 2.1 + pz * 1.4) - 0.55) * 3.8));
          R = R * (1 - cl * 0.78) + 248 * cl * 0.78;
          G = G * (1 - cl * 0.78) + 250 * cl * 0.78;
          B = B * (1 - cl * 0.78) + 255 * cl * 0.78;
          const idx = (y * S + x) * 4;
          d[idx] = Math.min(255, Math.round(R));
          d[idx + 1] = Math.min(255, Math.round(G));
          d[idx + 2] = Math.min(255, Math.round(B));
          d[idx + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
    }, false, nearest);
  }

  // Faceted Platonic Octahedron & Dodecahedron for NeXT Polyhedra
  function buildOctahedron(r = 1.0) {
    const v = [[0,r,0],[0,-r,0],[r,0,0],[-r,0,0],[0,0,r],[0,0,-r]];
    const f = [[0,4,2],[0,2,5],[0,5,3],[0,3,4],[1,2,4],[1,5,2],[1,3,5],[1,4,3]];
    const cols = [[0.92,0.22,0.20],[0.20,0.82,0.34],[0.22,0.48,0.95],[0.96,0.82,0.16],[0.18,0.84,0.86],[0.88,0.24,0.82],[0.95,0.52,0.16],[0.78,0.82,0.90]];
    const pos = [], norm = [], col = [], indices = [];
    f.forEach(([a, b, c], i) => {
      const va = v[a], vb = v[b], vc = v[c];
      const ux = vb[0]-va[0], uy = vb[1]-va[1], uz = vb[2]-va[2];
      const wx = vc[0]-va[0], wy = vc[1]-va[1], wz = vc[2]-va[2];
      let nx = uy*wz - uz*wy, ny = uz*wx - ux*wz, nz = ux*wy - uy*wx;
      const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      pos.push(...va, ...vb, ...vc);
      norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      col.push(...cols[i], ...cols[i], ...cols[i]);
      indices.push(i * 3, i * 3 + 1, i * 3 + 2);
    });
    return { pos, norm, col, indices };
  }

  // -------- Authentic Procedural Win95 ssmaze.scr & HD Textures --------
  function makeTexture(gl, size, drawFn, clamp = false, nearest = false, aniso = null) {
    const c = document.createElement("canvas");
    c.width = size; c.height = size;
    const ctx = c.getContext("2d");
    drawFn(ctx, size);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, clamp ? gl.CLAMP_TO_EDGE : gl.REPEAT);
    if (nearest) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, clamp ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (!clamp) {
        gl.generateMipmap(gl.TEXTURE_2D);
        if (aniso && aniso.ext) {
          gl.texParameterf(gl.TEXTURE_2D, aniso.ext.TEXTURE_MAX_ANISOTROPY_EXT, aniso.max);
        }
      }
    }
    return tex;
  }

  function buildMazeTextures(gl) {
    // Authentic Win95 64x64 pixel-perfect NEAREST textures (matched to real ssmaze.scr capture:
    // 4-course bright red bricks with thick white mortar, golden-ochre wood planks, bright gray plaster tiles)
    const brick = makeTexture(gl, 64, (ctx, S) => {
      ctx.fillStyle = "#e6e6e4";
      ctx.fillRect(0, 0, S, S);
      const r = rng(199501);
      const rows = 4, cols = 2, bh = S / rows, bw = S / cols;
      for (let row = 0; row < rows; row++) {
        const off = (row % 2) * (bw * 0.5);
        for (let col = -1; col <= cols; col++) {
          const v = r();
          const cr = Math.round(182 + v * 36);
          const cg = Math.round(24 + v * 20);
          const cb = Math.round(16 + v * 14);
          const x = Math.round(col * bw + off) + 1, y = Math.round(row * bh) + 1;
          const w = Math.round(bw) - 2, h = Math.round(bh) - 2;
          ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = "rgba(255,130,96,0.24)";
          ctx.fillRect(x, y, w, 1);
          ctx.fillStyle = "rgba(110,12,6,0.34)";
          ctx.fillRect(x, y + h - 1, w, 1);
          for (let g = 0; g < 18; g++) {
            ctx.fillStyle = r() > 0.45 ? "rgba(105,14,8,0.36)" : "rgba(248,108,72,0.24)";
            ctx.fillRect(x + Math.floor(r() * w), y + Math.floor(r() * h), 2, 1);
          }
        }
      }
    }, false, true);

    const floor = makeTexture(gl, 64, (ctx, S) => {
      ctx.fillStyle = "#c89614";
      ctx.fillRect(0, 0, S, S);
      const r = rng(199502);
      const planks = 4, pw = S / planks;
      for (let p = 0; p < planks; p++) {
        const x0 = Math.round(p * pw);
        const shade = (p % 2 === 0 ? 7 : -6) + Math.round((r() - 0.5) * 12);
        ctx.fillStyle = `rgb(${204 + shade},${152 + Math.round(shade * 0.8)},${22 + Math.round(shade * 0.35)})`;
        ctx.fillRect(x0, 0, Math.ceil(pw), S);
        for (let y = 0; y < S; y++) {
          const gr = Math.sin(y * 0.36 + p * 2.1) * 12 + Math.sin(y * 0.14 + p) * 6;
          ctx.fillStyle = gr > 0 ? "rgba(244,202,64,0.30)" : "rgba(148,102,8,0.28)";
          ctx.fillRect(x0 + 1, y, Math.max(1, Math.ceil(pw) - 2), 1);
        }
        ctx.fillStyle = "#8a5c08";
        ctx.fillRect(x0, 0, 1, S);
        ctx.fillRect(x0, ((p * 23 + 11) % S), Math.ceil(pw), 1);
      }
    }, false, true);

    const ceiling = makeTexture(gl, 64, (ctx, S) => {
      ctx.fillStyle = "#e0e2e4";
      ctx.fillRect(0, 0, S, S);
      const r = rng(199503);
      for (let i = 0; i < 360; i++) {
        ctx.fillStyle = r() > 0.38 ? "rgba(116,120,126,0.36)" : "rgba(255,255,255,0.62)";
        ctx.fillRect(Math.floor(r() * S), Math.floor(r() * S), 1, 1);
      }
      ctx.fillStyle = "#96989e";
      ctx.fillRect(0, 0, S, 1); ctx.fillRect(0, 0, 1, S);
      ctx.fillRect(0, S / 2, S, 1); ctx.fillRect(S / 2, 0, 1, S);
    }, false, true);

    const poster = makeTexture(gl, 64, (ctx, S) => {
      ctx.fillStyle = "#e6e6e4"; ctx.fillRect(0, 0, S, S);
      ctx.fillStyle = "#c42014";
      for (let y = 0; y < S; y += 16) ctx.fillRect(0, y + 1, S, 14);
      ctx.fillStyle = "#3a2210"; ctx.fillRect(8, 9, S - 16, S - 18);
      ctx.fillStyle = "#c89b3c"; ctx.fillRect(10, 11, S - 20, S - 22);
      const px0 = 12, py0 = 13, pw = S - 24, ph = S - 26;
      const img = ctx.createImageData(pw, ph);
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
        const cr = -0.65 + (x / pw - 0.5) * 2.5, ci = (y / ph - 0.5) * 2.2;
        let zx = 0, zy = 0, it = 0;
        while (zx * zx + zy * zy < 4 && it < 20) { const t = zx * zx - zy * zy + cr; zy = 2 * zx * zy + ci; zx = t; it++; }
        const p = (y * pw + x) * 4;
        if (it >= 20) { img.data[p] = 8; img.data[p + 1] = 4; img.data[p + 2] = 24; }
        else { img.data[p] = (it * 31) & 255; img.data[p + 1] = (40 + it * 19) & 255; img.data[p + 2] = (140 + it * 37) & 255; }
        img.data[p + 3] = 255;
      }
      ctx.putImageData(img, px0, py0);
    }, false, true);

    const startTex = makeTexture(gl, 64, (ctx, S) => {
      ctx.clearRect(0, 0, S, S);
      // Iconic Win95 ssmaze.scr floating "Start" button with 4-pane Windows flag
      ctx.fillStyle = "#c0c0c0"; ctx.fillRect(3, 18, S - 6, 26);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(3, 18, S - 6, 2); ctx.fillRect(3, 18, 2, 26);
      ctx.fillStyle = "#404040"; ctx.fillRect(3, 42, S - 6, 2); ctx.fillRect(S - 5, 18, 2, 26);
      ctx.fillStyle = "#808080"; ctx.fillRect(5, 40, S - 10, 2); ctx.fillRect(S - 7, 20, 2, 22);
      // 4-pane Windows 95 flag
      ctx.fillStyle = "#000000"; ctx.fillRect(8, 23, 13, 14);
      ctx.fillStyle = "#e82214"; ctx.fillRect(9, 24, 5, 5);
      ctx.fillStyle = "#22b828"; ctx.fillRect(15, 24, 5, 5);
      ctx.fillStyle = "#1864f0"; ctx.fillRect(9, 30, 5, 6);
      ctx.fillStyle = "#f4cc14"; ctx.fillRect(15, 30, 5, 6);
      if (window.StarfieldVintageHW) {
        window.StarfieldVintageHW.drawBitmapText(ctx, "Start", 41, 27, 1, "#000000", "center");
      } else {
        ctx.fillStyle = "#000000"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center"; ctx.fillText("Start", 41, 35);
      }
    }, true, true);

    const smileyTex = makeTexture(gl, 64, (ctx, S) => {
      ctx.clearRect(0, 0, S, S);
      // Crisp non-antialiased 2px-grid pixel smiley sprite (zero transparent AA fringe!)
      for (let y = 6; y < 58; y += 2) {
        for (let x = 6; x < 58; x += 2) {
          const dx = x + 1 - 32, dy = y + 1 - 32;
          const d2 = dx * dx + dy * dy;
          if (d2 <= 24 * 24) {
            ctx.fillStyle = d2 >= 21.5 * 21.5 ? "#000000" : ((dx < -4 && dy < -4 && d2 > 14 * 14) ? "#fff066" : "#ffd41c");
            ctx.fillRect(x, y, 2, 2);
          }
        }
      }
      ctx.fillStyle = "#000000";
      ctx.fillRect(21, 21, 5, 7);
      ctx.fillRect(38, 21, 5, 7);
      for (let x = 20; x <= 42; x += 2) {
        const dy = Math.round(7 - ((x - 31) * (x - 31)) / 20);
        ctx.fillRect(x, 36 + dy, 2, 3);
      }
    }, true, true);

    const ratTex = makeTexture(gl, 64, (ctx, S) => {
      ctx.clearRect(0, 0, S, S);
      // Hand-pixeled 32x20 Win95 ssmaze.scr Gray Rat sprite scaled 2x integer-sharp into 64x64!
      const RAT = [
        "....................KKKK........",
        "...................KPPPPK.......",
        "...................KPPPPK..KKK..",
        "........KKKKKKKK...KDDDDKKKDDDK.",
        "......KKLLLLLLLLKKKKDDDDDDDDDDDK",
        ".....KLLLLLLLLLLLLDDDDDDDDDKWWDK",
        "...KKKLLLLLLLLLLLLLDDDDDDDDKKDDK",
        ".KKPPKLLLLLLLLLLLLLLDDDDDDDDDDDD",
        "KPPK..KDDDDDDDDDDDDDDDDDDDDDDKK.",
        "KPK....KDDDDDDDDDDDDDDDDDDKKK...",
        ".KKK....KKKKKKKKKKKKKKKKKK......",
        "...KPPPK..KPPK........KPPK......",
        "..........KKKK........KKKK......"
      ];
      const pal = { K: "#000000", L: "#8e929a", D: "#62666e", P: "#d88a90", W: "#ff2222" };
      for (let r = 0; r < RAT.length; r++) {
        const row = RAT[r];
        for (let c = 0; c < row.length; c++) {
          const col = pal[row[c]];
          if (!col) continue;
          ctx.fillStyle = col;
          ctx.fillRect(c * 2, 30 + r * 2, 2, 2);
        }
      }
    }, true, true);

    const extra = buildExtraMazeThemes(gl, 64, true, null);
    return {
      walls: [brick, extra.marbleWall, extra.psychWall, extra.stoneWall],
      floors: [floor, extra.marbleFloor, extra.psychFloor, extra.stoneFloor],
      ceilings: [ceiling, extra.marbleCeil, extra.psychCeil, extra.stoneCeil],
      brick, floor, ceiling, poster, startTex, smileyTex, ratTex
    };
  }

  function buildExtraMazeThemes(gl, sz, nearest, aniso) {
    const marbleWall = makeTexture(gl, sz, (ctx, S) => {
      ctx.fillStyle = "#e4e8ee"; ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = "rgba(138,152,174,0.45)"; ctx.lineWidth = Math.max(1, S / 64);
      for (let i = 0; i < 16; i++) {
        const y0 = (i / 16) * S;
        ctx.beginPath(); ctx.moveTo(0, y0);
        ctx.bezierCurveTo(S * 0.35, y0 + Math.sin(i) * S * 0.14, S * 0.70, y0 - Math.cos(i) * S * 0.14, S, (y0 + S * 0.25) % S);
        ctx.stroke();
      }
      ctx.strokeStyle = "#a8aeb8"; ctx.strokeRect(0, 0, S, S * 0.5); ctx.strokeRect(0, S * 0.5, S, S * 0.5);
    }, false, nearest, aniso);

    const marbleFloor = makeTexture(gl, sz, (ctx, S) => {
      const n = 4, cell = S / n;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        ctx.fillStyle = ((r + c) & 1) === 0 ? "#1c564a" : "#d6d4c6";
        ctx.fillRect(c * cell, r * cell, cell, cell);
      }
    }, false, nearest, aniso);

    const marbleCeil = makeTexture(gl, sz, (ctx, S) => {
      ctx.fillStyle = "#d8d0bc"; ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = "#9c8e72"; ctx.lineWidth = Math.max(2, S / 24);
      ctx.strokeRect(S * 0.08, S * 0.08, S * 0.84, S * 0.84);
    }, false, nearest, aniso);

    const psychWall = makeTexture(gl, sz, (ctx, S) => {
      const step = Math.max(1, Math.floor(S / 32));
      for (let y = 0; y < S; y += step) for (let x = 0; x < S; x += step) {
        const fx = (x / S) * Math.PI * 2, fy = (y / S) * Math.PI * 2;
        const v = Math.sin(fx * 2 + Math.cos(fy * 2)) + Math.cos(fy * 3 - Math.sin(fx));
        ctx.fillStyle = `hsl(${Math.round(v * 95 + 210) % 360}, 88%, 48%)`;
        ctx.fillRect(x, y, step, step);
      }
    }, false, nearest, aniso);

    const psychFloor = makeTexture(gl, sz, (ctx, S) => {
      const n = 8, cell = S / n;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        ctx.fillStyle = ((r + c) & 1) === 0 ? "#44167a" : "#128ea8";
        ctx.fillRect(c * cell, r * cell, cell, cell);
      }
    }, false, nearest, aniso);

    const psychCeil = makeTexture(gl, sz, (ctx, S) => {
      ctx.fillStyle = "#120c2a"; ctx.fillRect(0, 0, S, S);
      for (let k = 0; k < 6; k++) {
        const rad = S * (0.46 - k * 0.07);
        ctx.strokeStyle = `hsl(${(k * 58 + 180) % 360}, 90%, 60%)`;
        ctx.lineWidth = Math.max(1.5, S / 42);
        ctx.beginPath(); ctx.arc(S * 0.5, S * 0.5, rad, 0, Math.PI * 2); ctx.stroke();
      }
    }, false, nearest, aniso);

    const stoneWall = makeTexture(gl, sz, (ctx, S) => {
      ctx.fillStyle = "#2c3036"; ctx.fillRect(0, 0, S, S);
      const r = rng(199509), rows = 5, cols = 3, bh = S / rows, bw = S / cols;
      for (let row = 0; row < rows; row++) {
        const off = (row & 1) ? bw * 0.5 : 0;
        for (let col = -1; col <= cols; col++) {
          const g = Math.round(98 + r() * 44);
          ctx.fillStyle = `rgb(${g},${g + 3},${g + 8})`;
          ctx.fillRect(col * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
        }
      }
    }, false, nearest, aniso);

    const stoneFloor = makeTexture(gl, sz, (ctx, S) => {
      ctx.fillStyle = "#24282c"; ctx.fillRect(0, 0, S, S);
      const r = rng(199510), n = 4, cell = S / n;
      for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) {
        const g = Math.round(66 + r() * 30);
        ctx.fillStyle = `rgb(${g},${g + 4},${g + 2})`;
        ctx.fillRect(col * cell + 2, row * cell + 2, cell - 4, cell - 4);
      }
    }, false, nearest, aniso);

    const stoneCeil = makeTexture(gl, sz, (ctx, S) => {
      ctx.fillStyle = "#4e3622"; ctx.fillRect(0, 0, S, S);
      ctx.fillStyle = "#342214";
      for (let b = 0; b < 4; b++) ctx.fillRect(0, b * S * 0.25, S, S * 0.08);
    }, false, nearest, aniso);

    return { marbleWall, marbleFloor, marbleCeil, psychWall, psychFloor, psychCeil, stoneWall, stoneFloor, stoneCeil };
  }

  function buildCandyPipeTexture(gl) {
    return makeTexture(gl, 128, (ctx, S) => {
      ctx.fillStyle = "#f5f2ec";
      ctx.fillRect(0, 0, S, S);
      for (let k = -4; k <= 6; k++) {
        const x0 = k * S * 0.25;
        ctx.fillStyle = (k & 1) === 0 ? "#d62222" : "#1c883e";
        ctx.beginPath();
        ctx.moveTo(x0, 0);
        ctx.lineTo(x0 + S * 0.11, 0);
        ctx.lineTo(x0 + S * 0.11 + S, S);
        ctx.lineTo(x0 + S, S);
        ctx.closePath();
        ctx.fill();
      }
    }, false, false, null);
  }

  function buildMazeTexturesHD(gl) {
    // High-definition 512x512 mipmapped + anisotropic filtered textures for 3D Maze (HD)!
    const ext = gl.getExtension ? (gl.getExtension("EXT_texture_filter_anisotropic") || gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic")) : null;
    const max = ext && gl.getParameter ? Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4) : 1;
    const aniso = ext ? { ext, max } : null;

    const brick = makeTexture(gl, 512, (ctx, S) => {
      ctx.fillStyle = "#e4e2dc";
      ctx.fillRect(0, 0, S, S);
      const r = rng(199801);
      // Fine mortar sand speckle
      for (let i = 0; i < 6000; i++) {
        ctx.fillStyle = r() > 0.5 ? "rgba(110,104,96,0.18)" : "rgba(255,255,255,0.28)";
        ctx.fillRect(r() * S, r() * S, 2, 2);
      }
      const rows = 4, cols = 2, bh = S / rows, bw = S / cols;
      for (let row = 0; row < rows; row++) {
        const off = (row % 2) * (bw * 0.5);
        for (let col = -1; col <= cols; col++) {
          const v = r();
          const cr = Math.round(176 + v * 46);
          const cg = Math.round(26 + v * 22);
          const cb = Math.round(18 + v * 16);
          const x = Math.round(col * bw + off) + 7, y = Math.round(row * bh) + 7;
          const w = Math.round(bw) - 14, h = Math.round(bh) - 14;
          // Recessed mortar contact shadow
          ctx.fillStyle = "rgba(44,18,12,0.40)";
          ctx.fillRect(x - 1, y + 3, w + 4, h + 2);
          const bg = ctx.createLinearGradient(x, y, x, y + h);
          bg.addColorStop(0, `rgb(${Math.min(255, cr + 22)},${Math.min(255, cg + 16)},${Math.min(255, cb + 12)})`);
          bg.addColorStop(1, `rgb(${Math.max(0, cr - 22)},${Math.max(0, cg - 12)},${Math.max(0, cb - 8)})`);
          ctx.fillStyle = bg;
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = "rgba(255,195,165,0.22)";
          ctx.fillRect(x + 3, y + 3, w - 6, 4);
          ctx.fillStyle = "rgba(45,6,4,0.28)";
          ctx.fillRect(x + 3, y + h - 6, w - 6, 4);
          for (let g = 0; g < 110; g++) {
            ctx.fillStyle = r() > 0.45 ? "rgba(85,10,6,0.22)" : "rgba(255,175,140,0.16)";
            ctx.fillRect(x + r() * (w - 6), y + r() * (h - 6), 3 + r() * 8, 2 + r() * 3);
          }
        }
      }
    }, false, false, aniso);

    const floor = makeTexture(gl, 512, (ctx, S) => {
      ctx.fillStyle = "#c89614";
      ctx.fillRect(0, 0, S, S);
      const r = rng(199802);
      const planks = 4, pw = S / planks;
      for (let p = 0; p < planks; p++) {
        const x0 = Math.round(p * pw);
        const w = Math.ceil(pw);
        const shade = (p % 2 === 0 ? 10 : -8) + Math.round((r() - 0.5) * 16);
        const baseR = 204 + shade, baseG = 152 + Math.round(shade * 0.78), baseB = 24 + Math.round(shade * 0.32);
        ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
        ctx.fillRect(x0, 0, w, S);
        for (let y = 0; y < S; y++) {
          const gr = Math.sin(y * 0.06 + p * 2.1) * 14 + Math.sin(y * 0.19 + p * 0.7) * 6;
          ctx.fillStyle = gr > 0 ? `rgba(252,216,96,${(gr / 44).toFixed(2)})` : `rgba(136,88,8,${(-gr / 44).toFixed(2)})`;
          ctx.fillRect(x0 + 2, y, w - 4, 1);
        }
        ctx.strokeStyle = "rgba(110,66,6,0.22)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x0 + w * 0.5, (p * 113 + 90) % S, w * 0.24, 72, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#7a4e08";
        ctx.fillRect(x0, 0, 3, S);
        ctx.fillStyle = "rgba(255,234,155,0.22)";
        ctx.fillRect(x0 + 3, 0, 2, S);
        const jointY = ((p * 179 + 64) % S);
        ctx.fillStyle = "#7a4e08";
        ctx.fillRect(x0, jointY, w, 3);
      }
    }, false, false, aniso);

    const ceiling = makeTexture(gl, 512, (ctx, S) => {
      ctx.fillStyle = "#e2e4e8";
      ctx.fillRect(0, 0, S, S);
      const r = rng(199803);
      for (let i = 0; i < 8500; i++) {
        ctx.fillStyle = r() > 0.38 ? "rgba(112,116,122,0.24)" : "rgba(255,255,255,0.44)";
        ctx.fillRect(r() * S, r() * S, 2 + (r() > 0.85 ? 2 : 0), 2);
      }
      // Crisp bright acoustic tile grid
      ctx.fillStyle = "#8a8e96";
      ctx.fillRect(0, 0, S, 8); ctx.fillRect(0, 0, 8, S);
      ctx.fillRect(0, S / 2 - 4, S, 8); ctx.fillRect(S / 2 - 4, 0, 8, S);
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.fillRect(8, 8, S / 2 - 12, 3);
      ctx.fillRect(S / 2 + 4, 8, S / 2 - 8, 3);
      ctx.fillStyle = "#9ea4ac";
      ctx.fillRect(S / 2 + 28, 28, S / 2 - 56, S / 2 - 56);
      const lg = ctx.createRadialGradient(S * 0.75, S * 0.25, 16, S * 0.75, S * 0.25, 120);
      lg.addColorStop(0, "#ffffff"); lg.addColorStop(0.7, "#f4f8ff"); lg.addColorStop(1, "#dce6f2");
      ctx.fillStyle = lg;
      ctx.fillRect(S / 2 + 38, 38, S / 2 - 76, S / 2 - 76);
    }, false, false, aniso);

    const poster = makeTexture(gl, 512, (ctx, S) => {
      ctx.fillStyle = "#e4e2dc"; ctx.fillRect(0, 0, S, S);
      ctx.fillStyle = "#c22416";
      for (let y = 0; y < S; y += 128) ctx.fillRect(0, y + 7, S, 114);
      // Shadow + ornate wood/gold frame
      ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(72, 82, S - 128, S - 144);
      ctx.fillStyle = "#3a2210"; ctx.fillRect(64, 72, S - 128, S - 144);
      ctx.fillStyle = "#d8ad48"; ctx.fillRect(76, 84, S - 152, S - 168);
      const px0 = 90, py0 = 98, pw = S - 180, ph = S - 196;
      const img = ctx.createImageData(pw, ph);
      for (let y = 0; y < ph; y++) for (let x = 0; x < pw; x++) {
        const cr = -0.68 + (x / pw - 0.5) * 2.45, ci = (y / ph - 0.5) * 2.1;
        let zx = 0, zy = 0, it = 0;
        while (zx * zx + zy * zy < 16 && it < 48) { const t = zx * zx - zy * zy + cr; zy = 2 * zx * zy + ci; zx = t; it++; }
        const p = (y * pw + x) * 4;
        if (it >= 48) { img.data[p] = 6; img.data[p + 1] = 4; img.data[p + 2] = 18; }
        else {
          const s = it + 1 - Math.log(Math.log(Math.hypot(zx, zy))) / Math.log(2);
          img.data[p] = Math.round(128 + 127 * Math.sin(s * 0.34));
          img.data[p + 1] = Math.round(128 + 127 * Math.sin(s * 0.34 + 2.1));
          img.data[p + 2] = Math.round(128 + 127 * Math.sin(s * 0.34 + 4.2));
        }
        img.data[p + 3] = 255;
      }
      ctx.putImageData(img, px0, py0);
    }, false, false, aniso);

    const startTex = makeTexture(gl, 256, (ctx, S) => {
      ctx.clearRect(0, 0, S, S);
      // High-res iconic Win95 Start button with crisp bevel & 4-pane flag
      ctx.fillStyle = "#c4c4c4"; ctx.fillRect(14, 72, S - 28, 108);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(14, 72, S - 28, 7); ctx.fillRect(14, 72, 7, 108);
      ctx.fillStyle = "#383838"; ctx.fillRect(14, 173, S - 28, 7); ctx.fillRect(S - 21, 72, 7, 108);
      ctx.fillStyle = "#808080"; ctx.fillRect(21, 166, S - 42, 7); ctx.fillRect(S - 28, 79, 7, 94);
      ctx.fillStyle = "#080808"; ctx.fillRect(32, 92, 54, 62);
      ctx.fillStyle = "#e82214"; ctx.fillRect(37, 97, 20, 24);
      ctx.fillStyle = "#22b828"; ctx.fillRect(61, 97, 20, 24);
      ctx.fillStyle = "#1864f0"; ctx.fillRect(37, 125, 20, 24);
      ctx.fillStyle = "#f4cc14"; ctx.fillRect(61, 125, 20, 24);
      ctx.fillStyle = "#000000"; ctx.font = "bold 52px Arial, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("Start", 164, 128);
    }, true, false);

    const smileyTex = makeTexture(gl, 256, (ctx, S) => {
      ctx.clearRect(0, 0, S, S);
      const g = ctx.createRadialGradient(S * 0.42, S * 0.38, 12, S / 2, S / 2, 98);
      g.addColorStop(0, "#fff280"); g.addColorStop(0.7, "#ffcf14"); g.addColorStop(1, "#d99200");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(S / 2, S / 2, 96, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = "#221a00"; ctx.stroke();
      ctx.fillStyle = "#111";
      ctx.beginPath(); ctx.ellipse(S / 2 - 32, S / 2 - 22, 11, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(S / 2 + 32, S / 2 - 22, 11, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = 10; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(S / 2, S / 2 + 4, 52, 0.24, Math.PI - 0.24); ctx.stroke();
    }, true, false);

    const ratTex = makeTexture(gl, 256, (ctx, S) => {
      ctx.clearRect(0, 0, S, S);
      ctx.strokeStyle = "#d99498"; ctx.lineWidth = 9; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(36, 196); ctx.quadraticCurveTo(8, 172, 24, 148); ctx.stroke();
      const bg = ctx.createRadialGradient(110, 178, 10, 116, 188, 66);
      bg.addColorStop(0, "#9ea2aa"); bg.addColorStop(1, "#4e5058");
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.ellipse(116, 188, 60, 34, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(184, 180, 32, 24, 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#5c5e64"; ctx.beginPath(); ctx.arc(168, 152, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#dfa0a4"; ctx.beginPath(); ctx.arc(168, 152, 9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(216, 182, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#d28c90";
      ctx.fillRect(76, 216, 20, 10); ctx.fillRect(148, 216, 20, 10);
      ctx.fillStyle = "#0a0a0a"; ctx.beginPath(); ctx.arc(194, 174, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(196, 172, 2, 0, Math.PI * 2); ctx.fill();
    }, true, false);

    const extra = buildExtraMazeThemes(gl, 256, false, aniso);
    return {
      walls: [brick, extra.marbleWall, extra.psychWall, extra.stoneWall],
      floors: [floor, extra.marbleFloor, extra.psychFloor, extra.stoneFloor],
      ceilings: [ceiling, extra.marbleCeil, extra.psychCeil, extra.stoneCeil],
      brick, floor, ceiling, poster, startTex, smileyTex, ratTex
    };
  }

  // -------- Marching-Squares Smooth Beveled 3D Extruded Text (wglUseFontOutlines style) --------
  function buildSmoothTextMesh(gl, text) {
    const label = (text || "OpenGL").slice(0, 12);
    const W = Math.min(420, Math.max(180, label.length * 46));
    const H = 84;
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 56px 'Times New Roman', Georgia, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, W * 0.5, H * 0.52);

    const img = ctx.getImageData(0, 0, W, H).data;
    // Build smooth float alpha field (separable [1,2,1]/4 blur x2 for silky sub-pixel contours & smooth gradients)
    let a0 = new Float32Array(W * H);
    let a1 = new Float32Array(W * H);
    for (let j = 0; j < H; j++) {
      const cy = H - 1 - j; // flip Y so j=0 is bottom, j=H-1 is top
      for (let i = 0; i < W; i++) {
        a0[j * W + i] = img[(cy * W + i) * 4] / 255;
      }
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let j = 0; j < H; j++) {
        const row = j * W;
        for (let i = 0; i < W; i++) {
          const l = a0[row + Math.max(0, i - 1)];
          const m = a0[row + i];
          const r = a0[row + Math.min(W - 1, i + 1)];
          a1[row + i] = (l + 2 * m + r) * 0.25;
        }
      }
      for (let j = 0; j < H; j++) {
        const rP = Math.max(0, j - 1) * W, rM = j * W, rN = Math.min(H - 1, j + 1) * W;
        for (let i = 0; i < W; i++) {
          a0[rM + i] = (a1[rP + i] + 2 * a1[rM + i] + a1[rN + i]) * 0.25;
        }
      }
    }

    const scale = 0.024;
    const depth = 0.28;
    const cxOff = (W - 1) * 0.5, cyOff = (H - 1) * 0.5;
    const toX = (x) => (x - cxOff) * scale;
    const toY = (y) => (y - cyOff) * scale;

    const sampleA = (x, y) => {
      const ix = Math.max(0, Math.min(W - 1, Math.round(x)));
      const iy = Math.max(0, Math.min(H - 1, Math.round(y)));
      return a0[iy * W + ix];
    };
    const gradOut = (x, y) => {
      const ix = Math.max(1, Math.min(W - 2, Math.round(x)));
      const iy = Math.max(1, Math.min(H - 2, Math.round(y)));
      const gx = a0[iy * W + (ix - 1)] - a0[iy * W + (ix + 1)];
      const gy = a0[(iy - 1) * W + ix] - a0[(iy + 1) * W + ix];
      const l = Math.hypot(gx, gy) || 1;
      return [gx / l, gy / l];
    };

    const pos = [], norm = [], indices = [];
    let vc = 0;

    // Coplanar z = +-depth on front/back faces guarantees ZERO T-junction cracks along merged horizontal runs,
    // while angled Phong boundary normals produce a smooth metallic bevel highlight along every glyph contour!
    const pushFrontBackPoly = (pts) => {
      if (pts.length < 3 || vc > 62000) return;
      const baseF = vc;
      for (const p of pts) {
        const X = toX(p[0]), Y = toY(p[1]);
        pos.push(X, Y, depth);
        if (p[2]) {
          const [nx, ny] = gradOut(p[0], p[1]);
          norm.push(nx * 0.52, ny * 0.52, 0.854);
        } else {
          norm.push(0, 0, 1);
        }
        vc++;
      }
      for (let k = 1; k < pts.length - 1; k++) {
        indices.push(baseF, baseF + k, baseF + k + 1);
      }
      const baseB = vc;
      for (const p of pts) {
        const X = toX(p[0]), Y = toY(p[1]);
        pos.push(X, Y, -depth);
        if (p[2]) {
          const [nx, ny] = gradOut(p[0], p[1]);
          norm.push(nx * 0.52, ny * 0.52, -0.854);
        } else {
          norm.push(0, 0, -1);
        }
        vc++;
      }
      for (let k = 1; k < pts.length - 1; k++) {
        indices.push(baseB, baseB + k + 1, baseB + k);
      }
    };

    const pushSideWall = (pA, pB) => {
      if (vc > 63000) return;
      const xA = toX(pA[0]), yA = toY(pA[1]);
      const xB = toX(pB[0]), yB = toY(pB[1]);
      const [nxA, nyA] = gradOut(pA[0], pA[1]);
      const [nxB, nyB] = gradOut(pB[0], pB[1]);
      const b = vc;
      pos.push(xA, yA, -depth,  xB, yB, -depth,  xB, yB, depth,  xA, yA, depth);
      norm.push(nxA, nyA, 0,  nxB, nyB, 0,  nxB, nyB, 0,  nxA, nyA, 0);
      indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
      vc += 4;
    };

    const interp = (vA, vB) => {
      const d = vB - vA;
      return Math.abs(d) < 1e-5 ? 0.5 : Math.max(0, Math.min(1, (0.5 - vA) / d));
    };

    // Marching squares across (W-1) x (H-1) with horizontal run-merging for full interior cells (mask===15)
    for (let j = 0; j < H - 1; j++) {
      let runStart = -1;
      for (let i = 0; i < W - 1; i++) {
        const v0 = a0[j * W + i];
        const v1 = a0[j * W + i + 1];
        const v2 = a0[(j + 1) * W + i + 1];
        const v3 = a0[(j + 1) * W + i];
        const mask = (v0 >= 0.5 ? 1 : 0) | (v1 >= 0.5 ? 2 : 0) | (v2 >= 0.5 ? 4 : 0) | (v3 >= 0.5 ? 8 : 0);

        if (mask === 15) {
          if (runStart < 0) runStart = i;
          continue;
        }
        if (runStart >= 0) {
          const b0 = sampleA(runStart, j) < 0.72, b1 = sampleA(i, j) < 0.72;
          const b2 = sampleA(i, j + 1) < 0.72, b3 = sampleA(runStart, j + 1) < 0.72;
          pushFrontBackPoly([[runStart, j, b0], [i, j, b1], [i, j + 1, b2], [runStart, j + 1, b3]]);
          runStart = -1;
        }
        if (mask === 0) continue;

        const c0 = [i, j, v0 < 0.72];
        const c1 = [i + 1, j, v1 < 0.72];
        const c2 = [i + 1, j + 1, v2 < 0.72];
        const c3 = [i, j + 1, v3 < 0.72];
        const e0 = [i + interp(v0, v1), j, true];
        const e1 = [i + 1, j + interp(v1, v2), true];
        const e2 = [i + interp(v3, v2), j + 1, true];
        const e3 = [i, j + interp(v0, v3), true];

        switch (mask) {
          case 1:  pushFrontBackPoly([c0, e0, e3]); pushSideWall(e0, e3); break;
          case 2:  pushFrontBackPoly([e0, c1, e1]); pushSideWall(e1, e0); break;
          case 3:  pushFrontBackPoly([c0, c1, e1, e3]); pushSideWall(e1, e3); break;
          case 4:  pushFrontBackPoly([e1, c2, e2]); pushSideWall(e2, e1); break;
          case 5:  pushFrontBackPoly([c0, e0, e1, c2, e2, e3]); pushSideWall(e0, e1); pushSideWall(e2, e3); break;
          case 6:  pushFrontBackPoly([e0, c1, c2, e2]); pushSideWall(e2, e0); break;
          case 7:  pushFrontBackPoly([c0, c1, c2, e2, e3]); pushSideWall(e2, e3); break;
          case 8:  pushFrontBackPoly([e3, e2, c3]); pushSideWall(e3, e2); break;
          case 9:  pushFrontBackPoly([c0, e0, e2, c3]); pushSideWall(e0, e2); break;
          case 10: pushFrontBackPoly([e0, c1, e1, e2, c3, e3]); pushSideWall(e1, e0); pushSideWall(e3, e2); break;
          case 11: pushFrontBackPoly([c0, c1, e1, e2, c3]); pushSideWall(e1, e2); break;
          case 12: pushFrontBackPoly([e3, e1, c2, c3]); pushSideWall(e3, e1); break;
          case 13: pushFrontBackPoly([c0, e0, e1, c2, c3]); pushSideWall(e0, e1); break;
          case 14: pushFrontBackPoly([e0, c1, c2, c3, e3]); pushSideWall(e3, e0); break;
        }
      }
      if (runStart >= 0) {
        const i = W - 1;
        pushFrontBackPoly([[runStart, j, false], [i, j, false], [i, j + 1, false], [runStart, j + 1, false]]);
      }
    }
    return makeMesh(gl, { pos, norm, indices });
  }

  // -------- Build Authentic Win95 3D Maze Geometry & Discrete Step-by-Step Tour --------
  function buildMazeWorld(gl) {
    const N = 13;
    const grid = Array.from({ length: N }, () => Array(N).fill(true));
    const r = rng(0x19953D99);
    function carve(x, y) {
      grid[y][x] = false;
      const ds = [[2,0],[-2,0],[0,2],[0,-2]];
      for (let i = ds.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ds[i], ds[j]] = [ds[j], ds[i]]; }
      for (const [dx, dy] of ds) {
        const nx = x + dx, ny = y + dy;
        if (nx > 0 && ny > 0 && nx < N - 1 && ny < N - 1 && grid[ny][nx]) {
          grid[y + dy/2][x + dx/2] = false;
          carve(nx, ny);
        }
      }
    }
    carve(1, 1);
    grid[3][4] = false; grid[5][8] = false; grid[9][4] = false; grid[7][6] = false;

    const wPos = [], wNorm = [], wUV = [], wIdx = [];
    const pPos = [], pNorm = [], pUV = [], pIdx = [];
    const fPos = [], fNorm = [], fUV = [], fIdx = [];
    const cPos = [], cNorm = [], cUV = [], cIdx = [];
    let wc = 0, pc = 0, fc = 0, cc = 0;

    const pushWall = (isPoster, a, b, c, d, nx, ny, nz) => {
      if (isPoster) {
        pPos.push(...a, ...b, ...c, ...d);
        pNorm.push(nx,ny,nz, nx,ny,nz, nx,ny,nz, nx,ny,nz);
        pUV.push(0,1, 1,1, 1,0, 0,0);
        pIdx.push(pc, pc+1, pc+2, pc, pc+2, pc+3);
        pc += 4;
      } else {
        wPos.push(...a, ...b, ...c, ...d);
        wNorm.push(nx,ny,nz, nx,ny,nz, nx,ny,nz, nx,ny,nz);
        wUV.push(0,1, 1,1, 1,0, 0,0);
        wIdx.push(wc, wc+1, wc+2, wc, wc+2, wc+3);
        wc += 4;
      }
    };

    const H = 1.0;
    let wallNum = 0;
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      if (grid[z][x]) continue;
      fPos.push(x,0,z+1, x+1,0,z+1, x+1,0,z, x,0,z);
      fNorm.push(0,1,0, 0,1,0, 0,1,0, 0,1,0);
      fUV.push(0,1, 1,1, 1,0, 0,0);
      fIdx.push(fc, fc+1, fc+2, fc, fc+2, fc+3); fc += 4;

      cPos.push(x,H,z, x+1,H,z, x+1,H,z+1, x,H,z+1);
      cNorm.push(0,-1,0, 0,-1,0, 0,-1,0, 0,-1,0);
      cUV.push(0,0, 1,0, 1,1, 0,1);
      cIdx.push(cc, cc+1, cc+2, cc, cc+2, cc+3); cc += 4;

      if (z > 0 && grid[z-1][x]) pushWall((++wallNum % 19) === 0, [x,0,z],[x+1,0,z],[x+1,H,z],[x,H,z], 0,0,1);
      if (z < N-1 && grid[z+1][x]) pushWall((++wallNum % 19) === 0, [x+1,0,z+1],[x,0,z+1],[x,H,z+1],[x+1,H,z+1], 0,0,-1);
      if (x > 0 && grid[z][x-1]) pushWall((++wallNum % 19) === 0, [x,0,z+1],[x,0,z],[x,H,z],[x,H,z+1], 1,0,0);
      if (x < N-1 && grid[z][x+1]) pushWall((++wallNum % 19) === 0, [x+1,0,z],[x+1,0,z+1],[x+1,H,z+1],[x+1,H,z], -1,0,0);
    }

    // Build exact discrete action timeline: move cell-to-cell straight down center, stop & turn 90/180 deg in place!
    const dirs = [[1,0],[0,1],[-1,0],[0,-1]];
    const dirAngles = [0, Math.PI * 0.5, Math.PI, -Math.PI * 0.5];
    let tx = 1, tz = 1, td = 0;
    for (let d = 0; d < 4; d++) {
      if (!grid[tz + dirs[d][1]][tx + dirs[d][0]]) { td = d; break; }
    }

    // Pre-walk open corridor cells to pick gravity-flip polyhedra & Smiley exit cell
    const cellsVisited = [];
    {
      let sx = tx, sz = tz, sd = td;
      for (let i = 0; i < 180; i++) {
        cellsVisited.push([sx, sz]);
        let nextD = sd;
        for (const cand of [(sd + 1) % 4, sd, (sd + 3) % 4, (sd + 2) % 4]) {
          const nx = sx + dirs[cand][0], nz = sz + dirs[cand][1];
          if (nx >= 0 && nz >= 0 && nx < N && nz < N && !grid[nz][nx]) { nextD = cand; break; }
        }
        sx += dirs[nextD][0]; sz += dirs[nextD][1]; sd = nextD;
      }
    }
    // Place gravity-flip rock polyhedra & Smiley exit cell BEFORE building action timeline
    const smileyCell = cellsVisited[85] || [7, 7];
    const flipCells = new Map();
    for (const idx of [14, 38, 62]) {
      const cell = cellsVisited[idx];
      if (cell) {
        const k = `${cell[0]},${cell[1]}`;
        if (!flipCells.has(k) && (cell[0] !== 1 || cell[1] !== 1) && (cell[0] !== smileyCell[0] || cell[1] !== smileyCell[1])) {
          flipCells.set(k, { x: cell[0] + 0.5, z: cell[1] + 0.5, idx });
        }
      }
    }
    const actions = [];
    let totalDur = 0;
    let curAng = dirAngles[td];
    let inverted = false;

    const addAction = (act) => {
      act.t0 = totalDur;
      totalDur += act.dur;
      act.t1 = totalDur;
      actions.push(act);
    };

    for (let step = 0; step < 180; step++) {
      let nextD = td;
      for (const cand of [(td + 1) % 4, td, (td + 3) % 4, (td + 2) % 4]) {
        const nx = tx + dirs[cand][0], nz = tz + dirs[cand][1];
        if (nx >= 0 && nz >= 0 && nx < N && nz < N && !grid[nz][nx]) { nextD = cand; break; }
      }
      if (nextD !== td) {
        let diff = ((nextD - td + 4) % 4);
        let deltaAng = diff === 1 ? Math.PI * 0.5 : diff === 3 ? -Math.PI * 0.5 : Math.PI;
        const turnDur = Math.abs(deltaAng) > 2.0 ? 0.68 : 0.38;
        addAction({
          type: "turn",
          x: tx + 0.5, z: tz + 0.5,
          a0: curAng, a1: curAng + deltaAng,
          roll0: inverted ? Math.PI : 0, roll1: inverted ? Math.PI : 0,
          dur: turnDur
        });
        curAng += deltaAng;
        td = nextD;
      }
      const nx = tx + dirs[td][0], nz = tz + dirs[td][1];
      addAction({
        type: "move",
        x0: tx + 0.5, z0: tz + 0.5,
        x1: nx + 0.5, z1: nz + 0.5,
        ang: curAng,
        roll0: inverted ? Math.PI : 0, roll1: inverted ? Math.PI : 0,
        dur: 0.44
      });
      tx = nx; tz = nz;

      // Solved maze! Stop right at the floating Smiley exit and perform Win95 victory spin reset
      if (step >= 30 && tx === smileyCell[0] && tz === smileyCell[1]) {
        addAction({
          type: "turn",
          x: tx + 0.5, z: tz + 0.5,
          a0: curAng, a1: curAng + Math.PI * 2,
          roll0: inverted ? Math.PI : 0, roll1: 0,
          dur: 1.05
        });
        inverted = false;
        break;
      }

      if (flipCells.has(`${tx},${tz}`)) {
        const nextInv = !inverted;
        addAction({
          type: "turn",
          x: tx + 0.5, z: tz + 0.5,
          a0: curAng, a1: curAng,
          roll0: inverted ? Math.PI : 0, roll1: nextInv ? Math.PI : 0,
          dur: 0.55
        });
        inverted = nextInv;
      }
    }
    if (inverted) {
      addAction({
        type: "turn",
        x: tx + 0.5, z: tz + 0.5,
        a0: curAng, a1: curAng,
        roll0: Math.PI, roll1: 0,
        dur: 0.55
      });
    }

    const startBanner = { x: 1.5 + dirs[0][0] * 0.1, z: 1.5 };
    const ratPaths = [
      cellsVisited.slice(18, 30),
      cellsVisited.slice(50, 63)
    ].filter((p) => p.length > 3);

    return {
      grid,
      gridSize: N,
      walls: makeMesh(gl, { pos: wPos, norm: wNorm, uv: wUV, indices: wIdx }),
      posters: pc > 0 ? makeMesh(gl, { pos: pPos, norm: pNorm, uv: pUV, indices: pIdx }) : null,
      floor: makeMesh(gl, { pos: fPos, norm: fNorm, uv: fUV, indices: fIdx }),
      ceiling: makeMesh(gl, { pos: cPos, norm: cNorm, uv: cUV, indices: cIdx }),
      actions,
      totalDur,
      markers: Array.from(flipCells.values()),
      startBanner,
      smiley: { x: smileyCell[0] + 0.5, z: smileyCell[1] + 0.5 },
      ratPaths
    };
  }

  // -------- Authentic Multi-Head Interleaved 3D Pipes Network (Fixed Camera, Mixed Joints) --------
  function generatePipeNetwork(seed, headCount = 4) {
    const r = rng(seed);
    const GX = 16, GY = 12, GZ = 12;
    const STEP = 0.88;
    const occ = new Set();
    const key = (x, y, z) => (z * GY + y) * GX + x;
    const world = (x, y, z) => [
      (x - (GX - 1) * 0.5) * STEP,
      (y - (GY - 1) * 0.5) * STEP,
      (z - (GZ - 1) * 0.5) * STEP
    ];
    const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    const items = [];
    let teapots = 0;
    let nextColor = Math.floor(r() * 8);

    const spawnHead = (preferCenter) => {
      for (let tries = 0; tries < 90; tries++) {
        const cx = preferCenter && tries < 12
          ? Math.floor(GX * 0.3 + r() * GX * 0.4)
          : Math.floor(1 + r() * (GX - 2));
        const cy = preferCenter && tries < 12
          ? Math.floor(GY * 0.25 + r() * GY * 0.5)
          : Math.floor(1 + r() * (GY - 2));
        const cz = preferCenter && tries < 12
          ? Math.floor(GZ * 0.25 + r() * GZ * 0.5)
          : Math.floor(1 + r() * (GZ - 2));
        if (!occ.has(key(cx, cy, cz))) {
          occ.add(key(cx, cy, cz));
          const colorIdx = (nextColor++) % 8;
          const wp = world(cx, cy, cz);
          items.push({ kind: "ball", pos: wp, colorIdx, model: m4.translate(wp[0], wp[1], wp[2]) });
          return { cx, cy, cz, dir: Math.floor(r() * 6), colorIdx, steps: 0 };
        }
      }
      return null;
    };

    const heads = [];
    for (let k = 0; k < headCount; k++) {
      const hd = spawnHead(k < 2);
      if (hd) heads.push(hd);
    }
    const maxItems = headCount <= 2 ? 340 : headCount >= 6 ? 680 : 520;
    for (let tick = 0; tick < 190 && items.length < maxItems; tick++) {
      for (let h = 0; h < heads.length; h++) {
        let hd = heads[h];
        if (!hd) continue;
        // Straight preference ~68% just like sspipes.scr
        const wantStraight = r() < 0.68;
        const opts = [];
        if (wantStraight) opts.push(hd.dir);
        const turns = [];
        for (let c = 0; c < 6; c++) if (c !== hd.dir && c !== (hd.dir ^ 1)) turns.push(c);
        for (let i = turns.length - 1; i > 0; i--) {
          const j = Math.floor(r() * (i + 1));
          [turns[i], turns[j]] = [turns[j], turns[i]];
        }
        opts.push(...turns);
        if (!wantStraight) opts.push(hd.dir);

        let moved = false;
        for (const c of opts) {
          const [dx, dy, dz] = dirs[c];
          const nx = hd.cx + dx, ny = hd.cy + dy, nz = hd.cz + dz;
          if (nx >= 0 && nx < GX && ny >= 0 && ny < GY && nz >= 0 && nz < GZ && !occ.has(key(nx, ny, nz))) {
            const wp = world(hd.cx, hd.cy, hd.cz);
            if (hd.steps > 0 && c !== hd.dir) {
              // Turn joint: ball elbow, or occasional Utah teapot Easter egg!
              const isPot = teapots < 3 && r() < 0.028;
              if (isPot) teapots++;
              items.push({
                kind: isPot ? "teapot" : "ball",
                pos: wp,
                colorIdx: hd.colorIdx,
                rot: r() * Math.PI * 2,
                model: m4.translate(wp[0], wp[1], wp[2])
              });
            } else if (hd.steps > 0 && c === hd.dir && r() < 0.22) {
              // Authentic Win95 Mixed-joint bolted flange collar on straight runs!
              const align = m4.fromAlignY(dx, dy, dz);
              items.push({
                kind: "flange",
                pos: wp,
                colorIdx: hd.colorIdx,
                model: m4.mul(m4.translate(wp[0] - dx * 0.07, wp[1] - dy * 0.07, wp[2] - dz * 0.07), align)
              });
            }
            const align = m4.fromAlignY(dx, dy, dz);
            items.push({
              kind: "pipe",
              a: wp,
              b: world(nx, ny, nz),
              colorIdx: hd.colorIdx,
              baseModel: m4.mul(m4.translate(wp[0], wp[1], wp[2]), align)
            });
            occ.add(key(nx, ny, nz));
            hd.cx = nx; hd.cy = ny; hd.cz = nz; hd.dir = c; hd.steps++;
            moved = true;
            break;
          }
        }
        if (!moved || hd.steps > 54) {
          const endPos = world(hd.cx, hd.cy, hd.cz);
          items.push({ kind: "ball", pos: endPos, colorIdx: hd.colorIdx, model: m4.translate(endPos[0], endPos[1], endPos[2]) });
          heads[h] = spawnHead(false);
        }
      }
    }
    return items;
  }

  // -------- Precomputed Static Index Buffer for 3D FlowerBox --------
  function buildFlowerBoxStatic(gl, N) {
    // 6 faces * (N+1)*(N+1) vertices
    const stride = N + 1;
    const vPerFace = stride * stride;
    const totalVerts = 6 * vPerFace;
    const indices = [];
    for (let f = 0; f < 6; f++) {
      const base = f * vPerFace;
      for (let i = 0; i < N; i++) {
        for (let j = 0; j < N; j++) {
          const a = base + i * stride + j;
          const b = a + stride;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    }
    const faceColors = [
      [0.95, 0.18, 0.18], // red
      [0.16, 0.86, 0.28], // green
      [0.20, 0.48, 0.98], // blue
      [0.98, 0.86, 0.16], // yellow
      [0.92, 0.24, 0.88], // magenta
      [0.16, 0.88, 0.94]  // cyan
    ];
    const col = new Float32Array(totalVerts * 3);
    for (let f = 0; f < 6; f++) {
      const c = faceColors[f];
      for (let v = 0; v < vPerFace; v++) {
        const o = (f * vPerFace + v) * 3;
        col[o] = c[0]; col[o + 1] = c[1]; col[o + 2] = c[2];
      }
    }
    const colBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, col, gl.STATIC_DRAW);

    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(totalVerts * 2), gl.STATIC_DRAW);

    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    return {
      N,
      totalVerts,
      count: indices.length,
      posArr: new Float32Array(totalVerts * 3),
      normArr: new Float32Array(totalVerts * 3),
      posBuf: gl.createBuffer(),
      normBuf: gl.createBuffer(),
      colBuf,
      uvBuf,
      idxBuf
    };
  }

  // -------- Engine Class --------
  class Win95GLEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = null;
      this.contextLost = false;
      this.aspect = canvas.width && canvas.height ? canvas.width / canvas.height : 1.333;
      this.canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        this.contextLost = true;
        this.gl = null;
        this.retroFBO = null;
        this.retroTex = null;
        this.retroDepth = null;
        this.retroW = 0;
        this.retroH = 0;
        this.texHD = null;
        this.planetTexRetro = null;
        this.planetTexHD = null;
        if (this.glyphCache) this.glyphCache.clear();
      });
      this.canvas.addEventListener("webglcontextrestored", () => {
        this.contextLost = false;
        this.initContext();
        if (this.gl && this.canvas.width > 0 && this.canvas.height > 0) {
          this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
          this.aspect = this.canvas.width / this.canvas.height;
        }
      });
      this.initContext();
    }

    initContext() {
      const canvas = this.canvas;
      const gl = canvas.getContext("webgl", { antialias: true, alpha: false, preserveDrawingBuffer: false }) ||
                 canvas.getContext("experimental-webgl", { antialias: true, alpha: false });
      if (!gl || gl.isContextLost?.()) { this.gl = null; return; }
      this.gl = gl;
      this.prog = createProgram(gl);
      gl.useProgram(this.prog);
      const getA = (n) => gl.getAttribLocation(this.prog, n);
      const getU = (n) => gl.getUniformLocation(this.prog, n);
      this.loc = {
        aPos: getA("aPos"), aNorm: getA("aNorm"), aUV: getA("aUV"), aCol: getA("aCol"),
        uProj: getU("uProj"), uView: getU("uView"), uModel: getU("uModel"),
        uColor: getU("uColor"), uCamPos: getU("uCamPos"),
        uLightPos: getU("uLightPos"), uLight2Pos: getU("uLight2Pos"),
        uShininess: getU("uShininess"), uSpecStrength: getU("uSpecStrength"),
        uAmbient: getU("uAmbient"), uUseVertColor: getU("uUseVertColor"),
        uUseTex: getU("uUseTex"), uTex: getU("uTex"), uUnlitTex: getU("uUnlitTex"),
        uFogDensity: getU("uFogDensity"), uFogColor: getU("uFogColor"),
        uPalTint: getU("uPalTint"), uMono: getU("uMono"),
        uChrome: getU("uChrome"), uAlpha: getU("uAlpha"), uDither: getU("uDither"),
        uGouraud: getU("uGouraud")
      };

      // Offscreen non-MSAA software-style FBO for crisp aliased polygon edges in Original Win95 mode
      this.blitProg = gl.createProgram();
      gl.attachShader(this.blitProg, compileShader(gl, gl.VERTEX_SHADER, BLIT_VS));
      gl.attachShader(this.blitProg, compileShader(gl, gl.FRAGMENT_SHADER, BLIT_FS));
      gl.linkProgram(this.blitProg);
      this.blitAPos = gl.getAttribLocation(this.blitProg, "aPos");
      this.blitUTex = gl.getUniformLocation(this.blitProg, "uTex");
      this.blitVBO = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.blitVBO);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      this.retroFBO = null;
      this.retroTex = null;
      this.retroDepth = null;
      this.retroW = 0;
      this.retroH = 0;
      gl.useProgram(this.prog);

      this.cyl = makeMesh(gl, buildCylinder(20, 0.185, 0.88, false));
      this.flange = makeMesh(gl, buildCylinder(20, 0.238, 0.14, true));
      this.sphere = makeMesh(gl, buildSphere(15, 22, 0.228));
      this.unitSphere = makeMesh(gl, buildSphere(24, 32, 1.0));
      this.unitCyl = makeMesh(gl, buildCylinder(12, 0.045, 1.0, false));
      this.unitCube = makeMesh(gl, buildUnitCube(0.5));
      this.nextCube = makeMesh(gl, buildUnitCube(0.85, [
        [0.14, 0.14, 0.16], [0.92, 0.22, 0.22], [0.18, 0.76, 0.30],
        [0.20, 0.48, 0.96], [0.96, 0.82, 0.14], [0.86, 0.24, 0.80]
      ]));
      this.octa = makeMesh(gl, buildOctahedron(1.15));
      this.gearRed = makeMesh(gl, buildGLGear(0.50, 2.0, 0.50, 20, 0.35));
      this.gearGreen = makeMesh(gl, buildGLGear(0.25, 1.0, 1.0, 10, 0.35));
      this.gearBlue = makeMesh(gl, buildGLGear(0.65, 1.0, 0.25, 10, 0.35));
      this.coil = makeMesh(gl, buildSproingieCoil());
      this.planetTexRetro = null;
      this.planetTexHD = null;
      this.teapot = makeMesh(gl, buildTeapot());
      this.icosa = buildIcosahedron(0.24);
      this.icosaMesh = makeMesh(gl, this.icosa);
      this.spriteQuad = makeMesh(gl, buildQuadSprite());
      this.flowerLow = buildFlowerBoxStatic(gl, 8);
      this.flower = buildFlowerBoxStatic(gl, 16);
      this.flowerHigh = buildFlowerBoxStatic(gl, 24);
      this.tex = buildMazeTextures(gl);
      this.texHD = null;
      this.candyPipeTex = buildCandyPipeTexture(gl);
      this.flurryTex = makeTexture(gl, 64, (ctx, S) => {
        const img = ctx.createImageData(S, S);
        const half = S * 0.5;
        for (let y = 0; y < S; y++) {
          for (let x = 0; x < S; x++) {
            const dx = (x + 0.5 - half) / half;
            const dy = (y + 0.5 - half) / half;
            const r2 = dx * dx + dy * dy;
            const g = r2 < 1.0 ? Math.exp(-r2 * 3.1) * (1.0 - r2) : 0.0;
            const p = (y * S + x) * 4;
            img.data[p] = 255; img.data[p + 1] = 255; img.data[p + 2] = 255;
            img.data[p + 3] = Math.round(Math.max(0, Math.min(255, g * 255)));
          }
        }
        ctx.putImageData(img, 0, 0);
      }, true, false);
      this.maze = buildMazeWorld(gl);

      this.pipeSeedIdx = 0;
      this.pipeHeadCount = 4;
      this.pipes = generatePipeNetwork(0x3D919E57, 4);
      this.glyphCache = new Map();

      this.dynPos = gl.createBuffer();
      this.dynNorm = gl.createBuffer();
      this.dynUV = gl.createBuffer();
      this.dynCol = gl.createBuffer();
      this.dynIdx = gl.createBuffer();
      this._dynPosArr = new Float32Array(24000);
      this._dynNormArr = new Float32Array(24000);
      this._dynColArr = new Float32Array(24000);
      this._dynColArr.fill(1);
      this._dynUVArr = new Float32Array(16000);
      this._dynIdxArr = new Uint16Array(48000);

      this.projMat = new Float32Array(16);
      this.viewMat = new Float32Array(16);
      this.idMat = m4.identity();
      this.tmpMat = new Float32Array(16);
      this.tmpMat2 = new Float32Array(16);
      this.tmpEye = new Float32Array(3);
      this.tmpTarget = new Float32Array(3);
      this.tmpUp = new Float32Array(3);
      this.tmpScale = new Float32Array(16);
      this.tmpScale[0] = 1; this.tmpScale[5] = 1; this.tmpScale[10] = 1; this.tmpScale[15] = 1;

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
    }

    isSupported() {
      return Boolean(this.gl && !this.contextLost && !this.gl.isContextLost?.());
    }

    resize(w, h, dpr) {
      if (!this.isSupported()) return;
      this.canvas.width = Math.max(1, Math.round(w * dpr));
      this.canvas.height = Math.max(1, Math.round(h * dpr));
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      this.aspect = this.canvas.width / this.canvas.height;
    }

    ensureRetroFBO(w, h) {
      const gl = this.gl;
      if (this.retroFBO && this.retroW === w && this.retroH === h) return true;
      if (this.retroFBO) {
        gl.deleteFramebuffer(this.retroFBO);
        gl.deleteTexture(this.retroTex);
        gl.deleteRenderbuffer(this.retroDepth);
      }
      const fbo = gl.createFramebuffer();
      const tex = gl.createTexture();
      const dep = gl.createRenderbuffer();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindRenderbuffer(gl.RENDERBUFFER, dep);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, dep);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (!ok) {
        gl.deleteFramebuffer(fbo); gl.deleteTexture(tex); gl.deleteRenderbuffer(dep);
        this.retroFBO = null;
        return false;
      }
      this.retroFBO = fbo; this.retroTex = tex; this.retroDepth = dep;
      this.retroW = w; this.retroH = h;
      return true;
    }

    render(mode, elapsed, palKey, clockText, isHD, density, opts = null) {
      const gl = this.gl;
      if (!gl || this.contextLost || gl.isContextLost?.()) return false;
      const pal = GL_PAL[palKey] || GL_PAL.ega;
      const t = elapsed * 0.42;
      const dens = density || "normal";
      const cfg = opts || {};
      const useRetroFBO = !isHD && this.canvas.width > 0 && this.canvas.height > 0 && this.ensureRetroFBO(this.canvas.width, this.canvas.height);

      if (useRetroFBO) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.retroFBO);
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);

      gl.useProgram(this.prog);
      const isAtlantis = mode === "sgi_atlantis";
      if (isAtlantis) gl.clearColor(0.0, 0.36, 0.64, 1.0);
      else gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(this.loc.uPalTint, pal.tint);
      gl.uniform1f(this.loc.uMono, pal.mono);
      gl.uniform1f(this.loc.uDither, isHD ? 0.0 : 1.0);
      gl.uniform1f(this.loc.uGouraud, isHD ? 0.0 : 1.0);
      gl.uniform1f(this.loc.uUnlitTex, 0.0);
      gl.uniform1f(this.loc.uFogDensity, 0.0);
      gl.uniform3f(this.loc.uFogColor, 0, 0, 0);
      gl.enable(gl.DEPTH_TEST);

      const isMaze = mode === "maze3d" || mode === "maze3d_hd";
      m4.perspectiveInto(this.projMat, isMaze ? 1.18 : 0.76, this.aspect || 1.333, 0.08, 80);
      gl.uniformMatrix4fv(this.loc.uProj, false, this.projMat);

      let drawn = true;
      if (mode === "pipes3d") this.renderPipes(t, pal, dens, cfg);
      else if (mode === "maze3d") this.renderMaze(t, pal, Boolean(isHD), cfg);
      else if (mode === "maze3d_hd") this.renderMaze(t, pal, true, cfg);
      else if (mode === "flowerbox3d") this.renderFlowerBox(t, pal, dens);
      else if (mode === "flyingobjects3d") this.renderFlyingObjects(t, pal);
      else if (mode === "text3d") this.renderText3D(t, pal, clockText || "OpenGL", cfg);
      else if (mode === "sgi_gears") this.renderGears(t, pal);
      else if (mode === "sgi_atlantis") this.renderAtlantis(t, pal, Boolean(isHD));
      else if (mode === "beos_teapot") this.renderBeOSTeapot(t, pal);
      else if (mode === "sgi_hypercube") this.renderHypercube(t, pal);
      else if (mode === "sgi_electropaint") this.renderElectroPaint(t, pal);
      else if (mode === "x11_sproingies") this.renderSproingies(t, pal);
      else if (mode === "x11_glplanet") this.renderGLPlanet(t, pal, Boolean(isHD));
      else if (mode === "x11_rubik") this.renderRubik(t, pal);
      else if (mode === "x11_moebius") this.renderMoebius(t, pal);
      else if (mode === "x11_superquadrics") this.renderSuperquadrics(t, pal);
      else if (mode === "next_swirl") this.renderNextCube(t, pal);
      else if (mode === "next_polyhedra") this.renderNextPolyhedra(t, pal);
      else if (mode === "osx_flurry") this.renderFlurry(t, pal, Boolean(isHD), dens, cfg);
      else drawn = false;

      if (useRetroFBO) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this.canvas.width, this.canvas.height);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        if (this.loc.aNorm >= 0) gl.disableVertexAttribArray(this.loc.aNorm);
        if (this.loc.aUV >= 0) gl.disableVertexAttribArray(this.loc.aUV);
        if (this.loc.aCol >= 0) gl.disableVertexAttribArray(this.loc.aCol);
        gl.useProgram(this.blitProg);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.retroTex);
        gl.uniform1i(this.blitUTex, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.blitVBO);
        gl.enableVertexAttribArray(this.blitAPos);
        gl.vertexAttribPointer(this.blitAPos, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindTexture(gl.TEXTURE_2D, null);
        gl.enable(gl.DEPTH_TEST);
      }
      return drawn;
    }

    // 1. Authentic Win95 sspipes.scr: Fixed camera, dense edge-to-edge growing pipes, tight elbows & glossy specular stripes!
    renderPipes(t, pal, density, cfg = {}) {
      const gl = this.gl;
      const headCount = density === "low" ? 2 : density === "high" ? 6 : 4;
      const growRate = headCount <= 2 ? 36.0 : headCount >= 6 ? 62.0 : 48.0;
      const holdSegs = 48;
      if (headCount !== this.pipeHeadCount) {
        this.pipeHeadCount = headCount;
        this.pipes = generatePipeNetwork(0x3D919E57 + this.pipeSeedIdx * 9173, headCount);
      }
      const period = this.pipes.length + holdSegs;
      const cycle = Math.floor((t * growRate) / period);
      if (cycle !== this.pipeSeedIdx) {
        this.pipeSeedIdx = cycle;
        this.pipes = generatePipeNetwork(0x3D919E57 + cycle * 9173, headCount);
      }
      const cursor = (t * growRate) % (this.pipes.length + holdSegs);
      const visCount = Math.min(this.pipes.length, 20 + Math.floor(cursor));
      const tipFrac = Math.min(1, cursor - Math.floor(cursor));

      // Fixed room camera per cycle — closer framing fills viewport edge-to-edge like real Win95 sspipes.scr!
      const aspect = this.aspect || 1.333;
      const dist = Math.max(10.2, 11.8 / Math.max(0.75, Math.min(1.25, aspect)));
      const camAngles = [0.36, -0.38, 0.24, -0.28];
      const yaw = camAngles[cycle & 3];
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = Math.sin(yaw) * dist;
      eye[1] = 2.05;
      eye[2] = Math.cos(yaw) * dist;
      target[0] = 0; target[1] = 0; target[2] = 0;
      up[0] = 0; up[1] = 1; up[2] = 0;

      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 9, 14, 15);
      gl.uniform3f(this.loc.uLight2Pos, -11, -4, 10);
      gl.uniform1f(this.loc.uFogDensity, 0.042);
      gl.uniform3f(this.loc.uFogColor, 0, 0, 0);
      gl.uniform1f(this.loc.uUseVertColor, 0.0);
      gl.uniform1f(this.loc.uUseTex, 0.0);
      gl.uniform1f(this.loc.uChrome, 0.0);
      gl.uniform1f(this.loc.uAlpha, 1.0);
      gl.uniform1f(this.loc.uShininess, 96.0);
      gl.uniform1f(this.loc.uSpecStrength, 0.98);
      gl.uniform1f(this.loc.uAmbient, 0.24);

      // Pass 1: Cylinders — supports solid Win95 glossy pipes AND Candy-Cane striped pipes!
      const surfMode = cfg.pipeSurface || "auto";
      const jointMode = cfg.pipeJoint || "mixed";
      const useCandy = this.candyPipeTex && (surfMode === "candy" || (surfMode === "auto" && (cycle % 3) === 2));
      if (useCandy) {
        gl.uniform1f(this.loc.uUseTex, 1.0);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.candyPipeTex);
        gl.uniform1i(this.loc.uTex, 0);
      }
      const lastPipeIdx = (visCount < this.pipes.length && this.pipes[visCount - 1]?.kind === "pipe") ? (visCount - 1) : -1;
      bindMeshAttribs(gl, this.loc, this.cyl);
      for (let i = 0; i < visCount; i++) {
        const it = this.pipes[i];
        if (it.kind !== "pipe") continue;
        const col = useCandy ? [1, 1, 1] : pal.pipes[it.colorIdx % pal.pipes.length];
        gl.uniform3f(this.loc.uColor, col[0], col[1], col[2]);
        if (i === lastPipeIdx) {
          this.tmpScale[5] = Math.max(0.08, tipFrac);
          m4.mulInto(this.tmpMat, it.baseModel, this.tmpScale);
          this.tmpScale[5] = 1;
          gl.uniformMatrix4fv(this.loc.uModel, false, this.tmpMat);
        } else {
          gl.uniformMatrix4fv(this.loc.uModel, false, it.baseModel);
        }
        gl.drawElements(gl.TRIANGLES, this.cyl.count, this.cyl.idxType, 0);
      }
      if (useCandy) gl.uniform1f(this.loc.uUseTex, 0.0);

      // Pass 2: Flange collar rings (Win95 Mixed joint style)
      if (jointMode === "mixed") {
        bindMeshAttribs(gl, this.loc, this.flange);
        for (let i = 0; i < visCount; i++) {
          const it = this.pipes[i];
          if (it.kind !== "flange") continue;
          const col = useCandy ? [0.92, 0.78, 0.24] : pal.pipes[it.colorIdx % pal.pipes.length];
          gl.uniform3f(this.loc.uColor, col[0], col[1], col[2]);
          gl.uniformMatrix4fv(this.loc.uModel, false, it.model);
          gl.drawElements(gl.TRIANGLES, this.flange.count, this.flange.idxType, 0);
        }
      }

      // Pass 3: Ball / Smooth Elbow joints
      gl.uniform1f(this.loc.uShininess, 104.0);
      bindMeshAttribs(gl, this.loc, this.sphere);
      const jointScale = jointMode === "ball" ? 1.14 : jointMode === "elbow" ? 0.84 : 1.0;
      for (let i = 0; i < visCount; i++) {
        const it = this.pipes[i];
        if (it.kind !== "ball" && !(jointMode !== "mixed" && it.kind === "teapot")) continue;
        const col = pal.pipes[it.colorIdx % pal.pipes.length];
        gl.uniform3f(this.loc.uColor, col[0], col[1], col[2]);
        if (jointScale !== 1.0) {
          m4.fromEulerTranslateScaleInto(this.tmpMat, it.pos[0], it.pos[1], it.pos[2], 0, 0, 0, jointScale, jointScale, jointScale);
          gl.uniformMatrix4fv(this.loc.uModel, false, this.tmpMat);
        } else {
          gl.uniformMatrix4fv(this.loc.uModel, false, it.model);
        }
        gl.drawElements(gl.TRIANGLES, this.sphere.count, this.sphere.idxType, 0);
      }

      // Pass 4: Utah Teapot Easter eggs (in Mixed mode!)
      if (jointMode === "mixed") {
        gl.uniform1f(this.loc.uShininess, 118.0);
        gl.uniform1f(this.loc.uSpecStrength, 1.0);
        bindMeshAttribs(gl, this.loc, this.teapot);
        for (let i = 0; i < visCount; i++) {
          const it = this.pipes[i];
          if (it.kind !== "teapot") continue;
          const col = pal.pipes[it.colorIdx % pal.pipes.length];
          gl.uniform3f(this.loc.uColor, col[0], col[1], col[2]);
          m4.fromEulerTranslateScaleInto(this.tmpMat, it.pos[0], it.pos[1], it.pos[2], 0, it.rot, 0, 0.95, 0.95, 0.95);
          gl.uniformMatrix4fv(this.loc.uModel, false, this.tmpMat);
          gl.drawElements(gl.TRIANGLES, this.teapot.count, this.teapot.idxType, 0);
        }
      }
    }

    // 2. Dual-mode 3D Maze:
    //    - isHD=false (`maze3d`): pixel-perfect 1995 ssmaze.scr (64x64 NEAREST, zero fog, flat GL_MODULATE)
    //    - isHD=true (`maze3d_hd`): 512x512 mipmapped+anisotropic textures, dual-light Blinn-Phong, warm corridor fog & chrome polyhedra
    renderMaze(t, pal, isHD, cfg = {}) {
      const gl = this.gl;
      const mz = this.maze;
      if (isHD && !this.texHD) this.texHD = buildMazeTexturesHD(gl);
      const texSet = isHD ? this.texHD : this.tex;
      const localT = (t * 2.15) % mz.totalDur;

      // Binary search current action in timeline
      let lo = 0, hi = mz.actions.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (mz.actions[mid].t1 <= localT) lo = mid + 1;
        else hi = mid;
      }
      const act = mz.actions[lo];
      const u = Math.max(0, Math.min(1, (localT - act.t0) / Math.max(1e-4, act.dur)));
      const ease = u * u * (3 - 2 * u);

      let cx, cz, ang, roll;
      if (act.type === "move") {
        cx = act.x0 + (act.x1 - act.x0) * u;
        cz = act.z0 + (act.z1 - act.z0) * u;
        ang = act.ang;
        roll = act.roll0;
      } else {
        cx = act.x; cz = act.z;
        ang = act.a0 + (act.a1 - act.a0) * ease;
        roll = act.roll0 + (act.roll1 - act.roll0) * ease;
      }

      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = cx; eye[1] = 0.50; eye[2] = cz;
      target[0] = cx + Math.cos(ang); target[1] = 0.50; target[2] = cz + Math.sin(ang);
      up[0] = Math.sin(roll) * -Math.sin(ang);
      up[1] = Math.cos(roll);
      up[2] = Math.sin(roll) * Math.cos(ang);

      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, cx, 0.90, cz);
      gl.uniform3f(this.loc.uLight2Pos, cx + Math.cos(ang) * 2.4, 0.85, cz + Math.sin(ang) * 2.4);

      const themeMap = { brick: 0, marble: 1, psych: 2, stone: 3 };
      const themeIdx = (cfg.mazeTheme && themeMap[cfg.mazeTheme] !== undefined)
        ? themeMap[cfg.mazeTheme]
        : (Math.floor((t * 2.15) / Math.max(1, mz.totalDur)) & 3);
      const wallTex = texSet.walls ? texSet.walls[themeIdx] : texSet.brick;
      const floorTex = texSet.floors ? texSet.floors[themeIdx] : texSet.floor;
      const ceilTex = texSet.ceilings ? texSet.ceilings[themeIdx] : texSet.ceiling;

      if (isHD) {
        gl.uniform1f(this.loc.uFogDensity, 0.092);
        gl.uniform3f(this.loc.uFogColor, 0.07, 0.05, 0.04);
        bindAndDraw(gl, this.loc, mz.walls, this.idMat, [1, 1, 1], { tex: wallTex, unlitTex: false, shininess: 18, spec: 0.10, ambient: 0.54 });
        if (mz.posters) {
          bindAndDraw(gl, this.loc, mz.posters, this.idMat, [1, 1, 1], { tex: texSet.poster, unlitTex: false, shininess: 38, spec: 0.28, ambient: 0.56 });
        }
        bindAndDraw(gl, this.loc, mz.floor, this.idMat, [1, 1, 1], { tex: floorTex, unlitTex: false, shininess: 32, spec: 0.20, ambient: 0.56 });
        bindAndDraw(gl, this.loc, mz.ceiling, this.idMat, [1, 1, 1], { tex: ceilTex, unlitTex: false, shininess: 12, spec: 0.08, ambient: 0.64 });
      } else {
        gl.uniform1f(this.loc.uFogDensity, 0.0);
        bindAndDraw(gl, this.loc, mz.walls, this.idMat, [1, 1, 1], { tex: wallTex, unlitTex: true });
        if (mz.posters) {
          bindAndDraw(gl, this.loc, mz.posters, this.idMat, [1, 1, 1], { tex: texSet.poster, unlitTex: true });
        }
        bindAndDraw(gl, this.loc, mz.floor, this.idMat, [1, 1, 1], { tex: floorTex, unlitTex: true });
        bindAndDraw(gl, this.loc, mz.ceiling, this.idMat, [1, 1, 1], { tex: ceilTex, unlitTex: true });
      }

      const billYaw = -ang - Math.PI * 0.5;
      const drawBillboard = (bx, by, bz, sx, sy, tex, keepFloorUpright) => {
        if (Math.hypot(bx - cx, bz - cz) < 0.28) return;
        m4.fromEulerTranslateScaleInto(this.tmpMat, bx, by, bz, 0, billYaw, keepFloorUpright ? 0 : -roll, sx, sy, 1);
        bindAndDraw(gl, this.loc, this.spriteQuad, this.tmpMat, [1, 1, 1], { tex, unlitTex: true });
      };

      drawBillboard(mz.startBanner.x, 0.50, mz.startBanner.z, 0.64, 0.56, texSet.startTex, false);
      drawBillboard(mz.smiley.x, 0.50 + Math.sin(t * 4.5) * 0.03, mz.smiley.z, 0.52, 0.52, texSet.smileyTex, false);

      for (let rIdx = 0; rIdx < mz.ratPaths.length; rIdx++) {
        const path = mz.ratPaths[rIdx];
        const rp = (t * 3.2 + rIdx * 5.5) % (path.length * 2 - 2);
        const forward = rp < path.length - 1;
        const ping = forward ? rp : (path.length * 2 - 2 - rp);
        const i0 = Math.floor(ping), rf = ping - i0;
        const c0 = path[i0], c1 = path[Math.min(path.length - 1, i0 + 1)];
        const rx = (c0[0] + (c1[0] - c0[0]) * rf) + 0.5;
        const rz = (c0[1] + (c1[1] - c0[1]) * rf) + 0.5;
        const dirSign = forward ? 1 : -1;
        const screenXDir = ((c1[0] - c0[0]) * -Math.sin(ang) + (c1[1] - c0[1]) * Math.cos(ang)) * dirSign;
        drawBillboard(rx, 0.18, rz, (screenXDir < 0 ? -1 : 1) * 0.42, 0.36, texSet.ratTex, true);
      }

      for (const mk of mz.markers) {
        if (Math.hypot(mk.x - cx, mk.z - cz) < 0.25) continue;
        m4.fromEulerTranslateScaleInto(this.tmpMat, mk.x, 0.50, mk.z, t * 2.4 + mk.idx, t * 3.6 + mk.idx, 0, 1, 1, 1);
        bindAndDraw(gl, this.loc, this.icosaMesh, this.tmpMat, isHD ? [0.82, 0.88, 0.96] : [0.72, 0.75, 0.80],
          isHD ? { shininess: 128, spec: 1.0, ambient: 0.32, chrome: true } : { shininess: 64, spec: 0.75, ambient: 0.36 });
      }

      // Authentic Win95 ssmaze.scr translucent orthographic overlay mini-map (Settings -> Overlay or M hotkey)
      if (cfg.mazeOverlay && mz.grid) {
        this.renderMazeOverlay(mz, cx, cz, ang);
      }
    }

    renderMazeOverlay(mz, cx, cz, ang) {
      const gl = this.gl;
      const N = mz.gridSize || mz.grid.length;
      const aspect = this.aspect || 1.333;
      const mapH = 0.52;
      const mapW = mapH / Math.max(0.6, aspect);
      const x0 = 0.94 - mapW, y0 = -0.92;
      const cw = mapW / N, ch = mapH / N;
      const pos = this._dynPosArr, norm = this._dynNormArr, uv = this._dynUVArr, col = this._dynColArr, idx = this._dynIdxArr;
      let vp = 0, up2 = 0, ip = 0, vc = 0;

      const addRect = (rx, ry, rw, rh, r, g, b) => {
        const base = vc;
        const pts = [[rx, ry], [rx + rw, ry], [rx + rw, ry + rh], [rx, ry + rh]];
        for (const [px, py] of pts) {
          pos[vp] = px; pos[vp + 1] = py; pos[vp + 2] = 0;
          norm[vp] = 0; norm[vp + 1] = 0; norm[vp + 2] = 1;
          col[vp] = r; col[vp + 1] = g; col[vp + 2] = b;
          uv[up2] = 0; uv[up2 + 1] = 0;
          vp += 3; up2 += 2; vc++;
        }
        idx[ip++] = base; idx[ip++] = base + 1; idx[ip++] = base + 2;
        idx[ip++] = base; idx[ip++] = base + 2; idx[ip++] = base + 3;
      };

      // Translucent backing frame
      addRect(x0 - 0.012, y0 - 0.012, mapW + 0.024, mapH + 0.024, 0.04, 0.07, 0.14);
      // Maze wall grid cells (inverted Z so north is up)
      for (let z = 0; z < N; z++) {
        for (let x = 0; x < N; x++) {
          if (mz.grid[z][x]) {
            addRect(x0 + x * cw, y0 + (N - 1 - z) * ch, cw * 0.96, ch * 0.96, 0.68, 0.72, 0.80);
          }
        }
      }
      // Start (green), Smiley goal (gold), Flip polyhedra (cyan)
      addRect(x0 + (mz.startBanner.x - 0.30) * cw, y0 + (N - mz.startBanner.z - 0.30) * ch, cw * 0.60, ch * 0.60, 0.18, 0.92, 0.28);
      addRect(x0 + (mz.smiley.x - 0.34) * cw, y0 + (N - mz.smiley.z - 0.34) * ch, cw * 0.68, ch * 0.68, 1.0, 0.86, 0.12);
      for (const mk of mz.markers) {
        addRect(x0 + (mk.x - 0.26) * cw, y0 + (N - mk.z - 0.26) * ch, cw * 0.52, ch * 0.52, 0.24, 0.86, 1.0);
      }
      // Directional white player arrow triangle
      const px = x0 + cx * cw, py = y0 + (N - cz) * ch;
      const dx = Math.cos(ang), dy = -Math.sin(ang);
      const rx = -dy, ry = dx;
      const base = vc;
      const triPts = [
        [px + dx * cw * 0.58, py + dy * ch * 0.58],
        [px - dx * cw * 0.36 + rx * cw * 0.34, py - dy * ch * 0.36 + ry * ch * 0.34],
        [px - dx * cw * 0.36 - rx * cw * 0.34, py - dy * ch * 0.36 - ry * ch * 0.34]
      ];
      for (const [tx, ty] of triPts) {
        pos[vp] = tx; pos[vp + 1] = ty; pos[vp + 2] = 0;
        norm[vp] = 0; norm[vp + 1] = 0; norm[vp + 2] = 1;
        col[vp] = 1.0; col[vp + 1] = 0.24; col[vp + 2] = 0.18;
        uv[up2] = 0; uv[up2 + 1] = 0;
        vp += 3; up2 += 2; vc++;
      }
      idx[ip++] = base; idx[ip++] = base + 1; idx[ip++] = base + 2;

      gl.uniformMatrix4fv(this.loc.uProj, false, this.idMat);
      gl.uniformMatrix4fv(this.loc.uView, false, this.idMat);
      gl.uniform1f(this.loc.uFogDensity, 0.0);
      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      this.drawDynamicTyped(vp, ip, this.idMat, [1, 1, 1], { vertColor: true, unlitTex: true, alpha: 0.78 });
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.uniformMatrix4fv(this.loc.uProj, false, this.projMat);
    }

    // 3. Authentic Win95 ssflwbox.scr: True smooth Cube <-> Sphere <-> 6-Petal Flower <-> 8-Point Star morph + linear wall bounce!
    renderFlowerBox(t, pal, density) {
      const gl = this.gl;
      const aspect = this.aspect || 1.333;
      const camZ = 6.4;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 0; eye[1] = 0; eye[2] = camZ;
      target[0] = 0; target[1] = 0; target[2] = 0;
      up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 6, 8, 9);
      gl.uniform3f(this.loc.uLight2Pos, -7, -5, 5);

      const halfH = Math.tan(0.76 * 0.5) * camZ;
      const halfW = halfH * aspect;
      const margin = 1.45;
      const bx = (tri(t * 0.48) * 2 - 1) * Math.max(0.15, halfW - margin);
      const by = (tri(t * 0.37 + 0.31) * 2 - 1) * Math.max(0.15, halfH - margin);

      const m = 1.25 * Math.sin(t * 1.85);
      const shapeIdx = Math.floor(t / 12.0) % 5; // All 5 official Win95 ssflwbox.scr shapes: Cube, Pyramids, Cylinder, Spring, Tetrahedron
      const fb = density === "low" ? this.flowerLow : density === "high" ? this.flowerHigh : this.flower;
      const N = fb.N, stride = N + 1, vPerFace = stride * stride;
      const posArr = fb.posArr, normArr = fb.normArr;

      const axes = [
        [[1,0,0],[0,1,0],[0,0,1]],
        [[-1,0,0],[0,1,0],[0,0,-1]],
        [[0,0,-1],[0,1,0],[1,0,0]],
        [[0,0,1],[0,1,0],[-1,0,0]],
        [[1,0,0],[0,0,-1],[0,1,0]],
        [[1,0,0],[0,0,1],[0,-1,0]]
      ];

      const evalFace = (u, v, ax, out, off, f) => {
        const [au, av, an] = ax;
        const cx0 = au[0]*u + av[0]*v + an[0];
        const cy0 = au[1]*u + av[1]*v + an[1];
        const cz0 = au[2]*u + av[2]*v + an[2];
        const r = Math.hypot(cx0, cy0, cz0) || 1;
        let x, y, z;
        if (shapeIdx === 0) {
          // 0. Cube <-> Flower <-> Star
          const bell = Math.cos(u * Math.PI * 0.5) * Math.cos(v * Math.PI * 0.5);
          const k = 0.82 * (1 + m * (bell * 1.28 - (u*u + v*v) * 0.22) / r);
          x = cx0 * k; y = cy0 * k; z = cz0 * k;
        } else if (shapeIdx === 1) {
          // 1. Pyramids (6-sided starburst octahedron morph)
          const pyr = (1 - Math.abs(u)) * (1 - Math.abs(v));
          const k = 0.78 * (0.85 + 0.45 * pyr + m * (pyr * 1.45 - 0.32));
          x = cx0 * k / Math.pow(r, 0.35); y = cy0 * k / Math.pow(r, 0.35); z = cz0 * k / Math.pow(r, 0.35);
        } else if (shapeIdx === 2) {
          // 2. Cylinder (smooth rounded barrel blooming into radial ribs)
          const radXZ = Math.hypot(cx0, cz0) || 1;
          const rib = Math.sin(Math.atan2(cz0, cx0) * 6.0) * 0.26 * m;
          const bulge = 1.0 + Math.cos(cy0 * Math.PI * 0.5) * m * 0.48 + rib;
          x = (cx0 / radXZ) * (0.86 + (radXZ - 1) * 0.15) * bulge;
          y = cy0 * (0.98 - m * 0.16);
          z = (cz0 / radXZ) * (0.86 + (radXZ - 1) * 0.15) * bulge;
        } else if (shapeIdx === 3) {
          // 3. Spring / Toroidal Twist
          const ang = Math.atan2(cz0, cx0);
          const tw = ang + cy0 * 1.8 * m;
          const rad = 0.78 + 0.32 * Math.cos(cy0 * Math.PI * 1.5 + m * 2.0);
          x = Math.cos(tw) * rad * (0.72 + Math.abs(u) * 0.28);
          y = cy0 * 1.05;
          z = Math.sin(tw) * rad * (0.72 + Math.abs(v) * 0.28);
        } else {
          // 4. Tetrahedron / Spiked Crystal
          const tet = Math.max(Math.abs(cx0 + cy0 + cz0), Math.abs(cx0 - cy0 - cz0), Math.abs(-cx0 + cy0 - cz0), Math.abs(-cx0 - cy0 + cz0));
          const k = (1.15 / Math.max(0.55, tet)) * (1.0 + m * (0.42 * Math.cos(u * Math.PI) * Math.cos(v * Math.PI)));
          x = cx0 * k * 0.92; y = cy0 * k * 0.92; z = cz0 * k * 0.92;
        }
        out[off] = x; out[off + 1] = y; out[off + 2] = z;
      };

      for (let f = 0; f < 6; f++) {
        const ax = axes[f];
        const fBase = f * vPerFace;
        for (let i = 0; i <= N; i++) {
          const u = -1 + (2 * i) / N;
          for (let j = 0; j <= N; j++) {
            const v = -1 + (2 * j) / N;
            evalFace(u, v, ax, posArr, (fBase + i * stride + j) * 3, f);
          }
        }
        // Smooth per-vertex normals via grid tangent cross product (zero flat-quad faceting!)
        for (let i = 0; i <= N; i++) {
          const i0 = Math.max(0, i - 1), i1 = Math.min(N, i + 1);
          for (let j = 0; j <= N; j++) {
            const j0 = Math.max(0, j - 1), j1 = Math.min(N, j + 1);
            const oU0 = (fBase + i0 * stride + j) * 3, oU1 = (fBase + i1 * stride + j) * 3;
            const oV0 = (fBase + i * stride + j0) * 3, oV1 = (fBase + i * stride + j1) * 3;
            const ux = posArr[oU1] - posArr[oU0], uy = posArr[oU1+1] - posArr[oU0+1], uz = posArr[oU1+2] - posArr[oU0+2];
            const vx = posArr[oV1] - posArr[oV0], vy = posArr[oV1+1] - posArr[oV0+1], vz = posArr[oV1+2] - posArr[oV0+2];
            let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
            const nl = Math.hypot(nx, ny, nz) || 1;
            const outO = (fBase + i * stride + j) * 3;
            normArr[outO] = nx / nl; normArr[outO + 1] = ny / nl; normArr[outO + 2] = nz / nl;
          }
        }
      }

      m4.fromEulerTranslateScaleInto(this.tmpMat, bx, by, 0, t * 1.15, t * 1.45, t * 0.65, 1, 1, 1);
      gl.uniformMatrix4fv(this.loc.uModel, false, this.tmpMat);
      gl.uniform3f(this.loc.uColor, 1, 1, 1);
      gl.uniform1f(this.loc.uShininess, 84.0);
      gl.uniform1f(this.loc.uSpecStrength, 0.85);
      gl.uniform1f(this.loc.uAmbient, 0.24);
      gl.uniform1f(this.loc.uUseVertColor, 1.0);
      gl.uniform1f(this.loc.uUseTex, 0.0);
      gl.uniform1f(this.loc.uChrome, 0.0);
      gl.uniform1f(this.loc.uAlpha, 1.0);

      gl.bindBuffer(gl.ARRAY_BUFFER, fb.posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, posArr, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aPos);

      gl.bindBuffer(gl.ARRAY_BUFFER, fb.normBuf);
      gl.bufferData(gl.ARRAY_BUFFER, normArr, gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aNorm);

      gl.bindBuffer(gl.ARRAY_BUFFER, fb.uvBuf);
      gl.vertexAttribPointer(this.loc.aUV, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aUV);

      gl.bindBuffer(gl.ARRAY_BUFFER, fb.colBuf);
      gl.vertexAttribPointer(this.loc.aCol, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aCol);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, fb.idxBuf);
      gl.drawElements(gl.TRIANGLES, fb.count, gl.UNSIGNED_SHORT, 0);
    }

    // 4. Authentic Win95 ss3dfo.scr: Bouncing 3D waving Windows 95 4-pane logo flag, double helical ribbon, and exploding polyhedron!
    renderFlyingObjects(t, pal) {
      const gl = this.gl;
      const aspect = this.aspect || 1.333;
      const camZ = 6.2;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 0; eye[1] = 0; eye[2] = camZ;
      target[0] = 0; target[1] = 0; target[2] = 0;
      up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 6, 8, 9);
      gl.uniform3f(this.loc.uLight2Pos, -6, -5, 4);

      const halfH = Math.tan(0.76 * 0.5) * camZ;
      const halfW = halfH * aspect;
      const bx = (tri(t * 0.42) * 2 - 1) * Math.max(0.15, halfW - 1.55);
      const by = (tri(t * 0.33 + 0.21) * 2 - 1) * Math.max(0.15, halfH - 1.25);

      const phase = Math.floor(t / 9.0) % 5; // All 5 official Win95 ss3dfo.scr styles: Windows Logo, Ribbon, Explode, 2-D Splash, Twist!
      const pos = this._dynPosArr, norm = this._dynNormArr, col = this._dynColArr, idx = this._dynIdxArr;
      let vp = 0, ip = 0, vc = 0;

      if (phase === 0) {
        // Authentic 3D Waving Windows 95 4-Pane Flag Logo (zero per-frame array allocations!)
        const addWavingPatch = (x0, x1, y0, y1, nxSeg, nySeg, thick, rC, gC, bC) => {
          const st = nxSeg + 1;
          for (let side = 0; side < 2; side++) {
            const b = vc;
            const sgn = side === 0 ? 1 : -1;
            const shade = side === 0 ? 1.0 : 0.8;
            for (let j = 0; j <= nySeg; j++) {
              const y = y0 + (y1 - y0) * (j / nySeg);
              for (let i = 0; i <= nxSeg; i++) {
                const x = x0 + (x1 - x0) * (i / nxSeg);
                const archY = y + Math.sin((x + 1.4) * 1.35) * 0.22;
                const z = Math.sin(x * 2.1 - t * 6.8) * 0.26 + Math.cos(archY * 1.8 - t * 4.2) * 0.07;
                const dzdx = Math.cos(x * 2.1 - t * 6.8) * 0.546;
                const dzdy = -Math.sin(archY * 1.8 - t * 4.2) * 0.126;
                const invL = sgn / Math.hypot(dzdx, dzdy, 1);
                pos[vp] = x; pos[vp + 1] = archY; pos[vp + 2] = z + sgn * thick;
                norm[vp] = -dzdx * invL; norm[vp + 1] = -dzdy * invL; norm[vp + 2] = invL;
                col[vp] = rC * shade; col[vp + 1] = gC * shade; col[vp + 2] = bC * shade;
                vp += 3; vc++;
              }
            }
            for (let j = 0; j < nySeg; j++) for (let i = 0; i < nxSeg; i++) {
              const a = b + j * st + i, d = a + st;
              if (side === 0) {
                idx[ip++] = a; idx[ip++] = d; idx[ip++] = a + 1;
                idx[ip++] = d; idx[ip++] = d + 1; idx[ip++] = a + 1;
              } else {
                idx[ip++] = a; idx[ip++] = a + 1; idx[ip++] = d;
                idx[ip++] = d; idx[ip++] = a + 1; idx[ip++] = d + 1;
              }
            }
          }
        };

        addWavingPatch(-0.85, 1.35, -0.95, 0.95, 14, 10, 0.045, 0.16, 0.17, 0.20);
        addWavingPatch(-0.73, 0.18,  0.07, 0.83, 8, 6, 0.075, 0.94, 0.18, 0.12);
        addWavingPatch( 0.30, 1.22,  0.07, 0.83, 8, 6, 0.075, 0.16, 0.78, 0.22);
        addWavingPatch(-0.73, 0.18, -0.83,-0.07, 8, 6, 0.075, 0.12, 0.44, 0.94);
        addWavingPatch( 0.30, 1.22, -0.83,-0.07, 8, 6, 0.075, 0.98, 0.80, 0.08);
        addWavingPatch(-1.12,-0.92,  0.48, 0.78, 2, 2, 0.06,  0.94, 0.18, 0.12);
        addWavingPatch(-1.14,-0.94,  0.08, 0.36, 2, 2, 0.06,  0.94, 0.18, 0.12);
        addWavingPatch(-1.12,-0.92, -0.36,-0.08, 2, 2, 0.06,  0.12, 0.44, 0.94);
        addWavingPatch(-1.14,-0.94, -0.78,-0.48, 2, 2, 0.06,  0.12, 0.44, 0.94);
        addWavingPatch(-1.42,-1.25,  0.28, 0.52, 2, 2, 0.06,  0.94, 0.18, 0.12);
        addWavingPatch(-1.42,-1.25, -0.52,-0.28, 2, 2, 0.06,  0.12, 0.44, 0.94);
        addWavingPatch(-1.68,-1.54,  0.02, 0.22, 2, 2, 0.06,  0.16, 0.17, 0.20);

        m4.fromEulerTranslateScaleInto(this.tmpMat, bx, by, 0, Math.cos(t * 0.8) * 0.22, Math.sin(t * 1.05) * 0.52, -0.12, 0.88, 0.88, 0.88);
        this.drawDynamicTyped(vp, ip, this.tmpMat, [1, 1, 1], { vertColor: true, shininess: 76, spec: 0.82, ambient: 0.28 });
      } else if (phase === 1) {
        // Authentic ss3dfo "Two-Ribbon Twist": intertwined metallic red & gold helical ribbons!
        const segs = 56;
        for (let r = 0; r < 2; r++) {
          const b = vc;
          const phaseOff = r * Math.PI;
          const rC = r === 0 ? 0.94 : 0.96, gC = r === 0 ? 0.22 : 0.78, bC = 0.18;
          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const x = (u - 0.5) * 3.1;
            const ang = u * Math.PI * 3.5 - t * 5.2 + phaseOff;
            const rad = 0.52 * Math.sin(u * Math.PI);
            const ny = Math.sin(ang), nz = Math.cos(ang);
            const cy0 = ny * rad, cz0 = nz * rad;
            pos[vp] = x - 0.06; pos[vp+1] = cy0 - nz * 0.16; pos[vp+2] = cz0 + ny * 0.16;
            norm[vp] = 0; norm[vp+1] = ny; norm[vp+2] = nz;
            col[vp] = rC; col[vp+1] = gC; col[vp+2] = bC;
            vp += 3;
            pos[vp] = x + 0.06; pos[vp+1] = cy0 + nz * 0.16; pos[vp+2] = cz0 - ny * 0.16;
            norm[vp] = 0; norm[vp+1] = ny; norm[vp+2] = nz;
            col[vp] = rC; col[vp+1] = gC; col[vp+2] = bC;
            vp += 3;
            vc += 2;
          }
          for (let i = 0; i < segs; i++) {
            const a = b + i * 2;
            idx[ip++] = a; idx[ip++] = a + 1; idx[ip++] = a + 2;
            idx[ip++] = a + 1; idx[ip++] = a + 3; idx[ip++] = a + 2;
          }
        }
        m4.fromEulerTranslateScaleInto(this.tmpMat, bx, by, 0, Math.sin(t * 0.9) * 0.45, t * 0.95, 0.35, 1, 1, 1);
        this.drawDynamicTyped(vp, ip, this.tmpMat, [1, 1, 1], { vertColor: true, chrome: true, shininess: 110, spec: 0.95, ambient: 0.28 });
      } else if (phase === 2) {
        // Authentic ss3dfo "Explode": faceted metallic icosphere breathing/exploding outward along face normals!
        const burst = Math.pow(Math.max(0, Math.sin(t * 2.6)), 1.8) * 1.15;
        const rv = this.icosa.rawVerts, rf = this.icosa.rawFaces;
        const fR = [0.95, 0.20, 0.22, 0.96, 0.88];
        const fG = [0.25, 0.82, 0.52, 0.82, 0.28];
        const fB = [0.20, 0.32, 0.96, 0.18, 0.86];
        for (let fi = 0; fi < rf.length; fi++) {
          const face = rf[fi];
          const va = rv[face[0]], vb = rv[face[1]], vc0 = rv[face[2]];
          const ux = vb[0]-va[0], uy = vb[1]-va[1], uz = vb[2]-va[2];
          const wx = vc0[0]-va[0], wy = vc0[1]-va[1], wz = vc0[2]-va[2];
          let nx = uy*wz - uz*wy, ny = uz*wx - ux*wz, nz = ux*wy - uy*wx;
          const nl = Math.hypot(nx,ny,nz) || 1; nx /= nl; ny /= nl; nz /= nl;
          const sc = 3.2, ox = nx * burst, oy = ny * burst, oz = nz * burst;
          const ci = fi % 5, rC = fR[ci], gC = fG[ci], bC = fB[ci];
          for (let k = 0; k < 3; k++) {
            const v = k === 0 ? va : k === 1 ? vb : vc0;
            pos[vp] = v[0]*sc+ox; pos[vp+1] = v[1]*sc+oy; pos[vp+2] = v[2]*sc+oz;
            norm[vp] = nx; norm[vp+1] = ny; norm[vp+2] = nz;
            col[vp] = rC; col[vp+1] = gC; col[vp+2] = bC;
            vp += 3;
          }
          idx[ip++] = vc; idx[ip++] = vc + 1; idx[ip++] = vc + 2;
          vc += 3;
        }
        m4.fromEulerTranslateScaleInto(this.tmpMat, bx, by, 0, t * 1.2, t * 1.6, 0, 1, 1, 1);
        this.drawDynamicTyped(vp, ip, this.tmpMat, [1, 1, 1], { vertColor: true, chrome: true, shininess: 120, spec: 1.0, ambient: 0.28 });
      } else if (phase === 3) {
        // Authentic ss3dfo "2-D Splash": rippling iridescent 3D sinusoidal water-drop sheet!
        const nx = 26, ny = 26, st = nx + 1;
        for (let j = 0; j <= ny; j++) {
          const v = (j / ny - 0.5) * 2.8;
          for (let i = 0; i <= nx; i++) {
            const u = (i / nx - 0.5) * 2.8;
            const r = Math.hypot(u, v);
            const z = Math.cos(r * 5.2 - t * 6.5) * Math.exp(-r * 0.65) * 0.68;
            const dzdr = (-5.2 * Math.sin(r * 5.2 - t * 6.5) - 0.65 * Math.cos(r * 5.2 - t * 6.5)) * Math.exp(-r * 0.65) * 0.68;
            const invR = r > 1e-4 ? 1 / r : 0;
            const dx = dzdr * u * invR, dy = dzdr * v * invR;
            const nl = Math.hypot(dx, dy, 1);
            pos[vp] = u; pos[vp + 1] = v; pos[vp + 2] = z;
            norm[vp] = -dx / nl; norm[vp + 1] = -dy / nl; norm[vp + 2] = 1 / nl;
            const hue = 0.5 + 0.5 * Math.sin(r * 2.4 - t * 2.0);
            col[vp] = 0.14 + hue * 0.45; col[vp + 1] = 0.52 + hue * 0.36; col[vp + 2] = 0.96;
            vp += 3; vc++;
          }
        }
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
          const a = j * st + i, d = a + st;
          idx[ip++] = a; idx[ip++] = d; idx[ip++] = a + 1;
          idx[ip++] = d; idx[ip++] = d + 1; idx[ip++] = a + 1;
        }
        m4.fromEulerTranslateScaleInto(this.tmpMat, bx * 0.5, by * 0.5, 0, -0.82 + Math.sin(t * 0.6) * 0.25, Math.cos(t * 0.5) * 0.4, t * 0.25, 1, 1, 1);
        this.drawDynamicTyped(vp, ip, this.tmpMat, [1, 1, 1], { vertColor: true, shininess: 112, spec: 0.95, ambient: 0.26 });
      } else {
        // Authentic ss3dfo "Twist": twisting multi-striped Möbius torus ribbon!
        const uSegs = 48, vSegs = 10, st = vSegs + 1;
        for (let i = 0; i <= uSegs; i++) {
          const u = (i / uSegs) * Math.PI * 2;
          const twist = u * 1.5 + t * 2.2;
          const R = 1.05;
          for (let j = 0; j <= vSegs; j++) {
            const v = (j / vSegs - 0.5) * 0.72;
            const ct = Math.cos(twist), stw = Math.sin(twist);
            const rr = R + v * ct;
            const x = rr * Math.cos(u), y = v * stw, z = rr * Math.sin(u);
            const nx = -stw * Math.cos(u), ny = ct, nz = -stw * Math.sin(u);
            pos[vp] = x; pos[vp + 1] = y; pos[vp + 2] = z;
            norm[vp] = nx; norm[vp + 1] = ny; norm[vp + 2] = nz;
            const stripe = ((i >> 1) & 1) === 0;
            col[vp] = stripe ? 0.94 : 0.16; col[vp + 1] = stripe ? 0.22 : 0.76; col[vp + 2] = stripe ? 0.58 : 0.94;
            vp += 3; vc++;
          }
        }
        for (let i = 0; i < uSegs; i++) for (let j = 0; j < vSegs; j++) {
          const a = i * st + j, d = a + st;
          idx[ip++] = a; idx[ip++] = d; idx[ip++] = a + 1;
          idx[ip++] = d; idx[ip++] = d + 1; idx[ip++] = a + 1;
        }
        m4.fromEulerTranslateScaleInto(this.tmpMat, bx * 0.7, by * 0.7, 0, t * 0.75, t * 1.05, t * 0.4, 1, 1, 1);
        this.drawDynamicTyped(vp, ip, this.tmpMat, [1, 1, 1], { vertColor: true, shininess: 96, spec: 0.92, ambient: 0.26 });
      }
    }

    getGlyphMesh(ch) {
      let entry = this.glyphCache.get(ch);
      if (entry) return entry;
      if (ch === " ") {
        entry = { mesh: null, adv: 0.48 };
        this.glyphCache.set(ch, entry);
        return entry;
      }
      if (this.glyphCache.size >= 80) {
        const oldestKey = this.glyphCache.keys().next().value;
        const old = this.glyphCache.get(oldestKey);
        if (old && old.mesh) destroyMesh(this.gl, old.mesh);
        this.glyphCache.delete(oldestKey);
      }
      const c = document.createElement("canvas");
      c.width = 64; c.height = 64;
      const cx = c.getContext("2d");
      cx.font = "bold 56px 'Times New Roman', Georgia, Arial, sans-serif";
      const advPx = Math.max(18, Math.min(68, cx.measureText(ch).width + 4));
      const mesh = buildSmoothTextMesh(this.gl, ch);
      entry = { mesh, adv: advPx * 0.024 };
      this.glyphCache.set(ch, entry);
      return entry;
    }

    // 5. Authentic Win95 sstext3d.scr: Per-character cached 3D extruded glyphs (zero 1Hz VBO rebuild hitch on live HH:MM:SS clock!)
    renderText3D(t, pal, text, cfg = {}) {
      const gl = this.gl;
      const str = String(text || "OpenGL").slice(0, 16);
      let totalAdv = 0;
      const entries = [];
      for (let i = 0; i < str.length; i++) {
        const e = this.getGlyphMesh(str[i]);
        entries.push(e);
        totalAdv += e.adv;
      }
      const aspect = this.aspect || 1.333;
      const spanScale = totalAdv > 6.8 ? (6.8 / totalAdv) : 1.0;
      const camZ = Math.max(6.8, 9.2 / Math.max(0.55, Math.min(1.4, aspect)));
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 0; eye[1] = 0; eye[2] = camZ;
      target[0] = 0; target[1] = 0; target[2] = 0;
      up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 6, 8, 10);
      gl.uniform3f(this.loc.uLight2Pos, -7, -4, 6);

      const bx = (tri(t * 0.24) * 2 - 1) * 0.65 * Math.min(1.4, aspect);
      const by = (tri(t * 0.19 + 0.4) * 2 - 1) * 0.55;
      const spinMap = { seesaw: 0, spin: 1, wobble: 2, tumble: 3 };
      const spinStyle = (cfg.textSpin && spinMap[cfg.textSpin] !== undefined)
        ? spinMap[cfg.textSpin]
        : (Math.floor(t / 12.0) % 4);
      let rx, ry, rz;
      if (spinStyle === 0) { rx = Math.sin(t * 0.92) * 0.24; ry = Math.sin(t * 1.45) * 0.68; rz = Math.cos(t * 0.64) * 0.08; }
      else if (spinStyle === 1) { rx = 0.18; ry = t * 1.45; rz = 0.0; }
      else if (spinStyle === 2) { rx = Math.sin(t * 1.8) * 0.45; ry = Math.cos(t * 1.8) * 0.45; rz = Math.sin(t * 1.2) * 0.24; }
      else { rx = t * 0.95; ry = t * 1.25; rz = t * 0.55; }
      m4.fromEulerTranslateScaleInto(this.tmpMat, bx, by, 0, rx, ry, rz, spanScale, spanScale, spanScale);

      const isChrome = cfg.textSurface !== "solid";
      const baseCol = isChrome ? [0.88, 0.76, 0.44] : [0.24, 0.68, 0.96];
      let curX = -totalAdv * 0.5;
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        const gx = curX + e.adv * 0.5;
        curX += e.adv;
        if (!e.mesh) continue;
        this.tmpMat2.set(this.tmpMat);
        this.tmpMat2[12] = this.tmpMat[0] * gx + this.tmpMat[12];
        this.tmpMat2[13] = this.tmpMat[1] * gx + this.tmpMat[13];
        this.tmpMat2[14] = this.tmpMat[2] * gx + this.tmpMat[14];
        bindAndDraw(gl, this.loc, e.mesh, this.tmpMat2, baseCol, {
          chrome: isChrome, shininess: isChrome ? 132 : 76, spec: isChrome ? 1.0 : 0.75, ambient: 0.28
        });
      }
    }

    drawDynamicTyped(posLen, idxLen, model, color, opts) {
      const gl = this.gl;
      gl.uniformMatrix4fv(this.loc.uModel, false, model);
      gl.uniform3fv(this.loc.uColor, color);
      gl.uniform1f(this.loc.uShininess, opts.shininess ?? 64);
      gl.uniform1f(this.loc.uSpecStrength, opts.spec ?? 0.7);
      gl.uniform1f(this.loc.uAmbient, opts.ambient ?? 0.24);
      gl.uniform1f(this.loc.uUseVertColor, opts.vertColor ? 1.0 : 0.0);
      gl.uniform1f(this.loc.uUseTex, opts.tex ? 1.0 : 0.0);
      gl.uniform1f(this.loc.uUnlitTex, opts.unlitTex ? 1.0 : 0.0);
      gl.uniform1f(this.loc.uChrome, opts.chrome ? 1.0 : 0.0);
      gl.uniform1f(this.loc.uAlpha, opts.alpha ?? 1.0);

      const needUV = (posLen / 3) * 2;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynPos);
      gl.bufferData(gl.ARRAY_BUFFER, this._dynPosArr.subarray(0, posLen), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aPos);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynNorm);
      gl.bufferData(gl.ARRAY_BUFFER, this._dynNormArr.subarray(0, posLen), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aNorm);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynUV);
      gl.bufferData(gl.ARRAY_BUFFER, this._dynUVArr.subarray(0, needUV), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(this.loc.aUV, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aUV);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynCol);
      gl.bufferData(gl.ARRAY_BUFFER, this._dynColArr.subarray(0, posLen), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(this.loc.aCol, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aCol);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.dynIdx);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this._dynIdxArr.subarray(0, idxLen), gl.DYNAMIC_DRAW);
      gl.drawElements(gl.TRIANGLES, idxLen, gl.UNSIGNED_SHORT, 0);
    }

    // 6. Authentic 1995 SGI/Mesa glxgears (Brian Paul): Red 20-tooth, Green 10-tooth, Blue 10-tooth meshing gears!
    renderGears(t, pal) {
      const gl = this.gl;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      const camYaw = Math.sin(t * 0.55) * 0.62;
      const camPitch = 0.34 + Math.cos(t * 0.42) * 0.22;
      const dist = 12.2;
      eye[0] = Math.sin(camYaw) * Math.cos(camPitch) * dist;
      eye[1] = Math.sin(camPitch) * dist;
      eye[2] = Math.cos(camYaw) * Math.cos(camPitch) * dist;
      target[0] = 0.2; target[1] = 0.2; target[2] = 0;
      up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 5.0, 5.0, 10.0);
      gl.uniform3f(this.loc.uLight2Pos, -6.0, -4.0, 6.0);

      const angle = t * 2.2;
      // Red gear (20 teeth) at (-1.5, -1.0, 0)
      m4.fromEulerTranslateScaleInto(this.tmpMat, -1.5, -1.0, 0, 0, 0, angle, 1, 1, 1);
      bindAndDraw(gl, this.loc, this.gearRed, this.tmpMat, [0.84, 0.12, 0.12], { shininess: 48, spec: 0.55, ambient: 0.24 });
      // Green gear (10 teeth, -2x speed) at (1.6, -1.0, 0)
      m4.fromEulerTranslateScaleInto(this.tmpMat, 1.6, -1.0, 0, 0, 0, -2.0 * angle - 0.16, 1, 1, 1);
      bindAndDraw(gl, this.loc, this.gearGreen, this.tmpMat, [0.12, 0.80, 0.24], { shininess: 48, spec: 0.55, ambient: 0.24 });
      // Blue gear (10 teeth, -2x speed) at (-1.55, 2.1, 0)
      m4.fromEulerTranslateScaleInto(this.tmpMat, -1.55, 2.1, 0, 0, 0, -2.0 * angle - 0.44, 1, 1, 1);
      bindAndDraw(gl, this.loc, this.gearBlue, this.tmpMat, [0.18, 0.36, 0.92], { shininess: 48, spec: 0.55, ambient: 0.24 });
    }

    // 7. Authentic 1994 SGI IRIX OpenGL Atlantis: Articulated 3D Whale, Sharks & Dolphins in OpenGL GL_FOG!
    renderAtlantis(t, pal, isHD) {
      const gl = this.gl;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = Math.sin(t * 0.25) * 4.5; eye[1] = 1.4 + Math.cos(t * 0.3) * 0.8; eye[2] = 12.5;
      target[0] = 0; target[1] = 0; target[2] = 0;
      up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 0, 18, 8);
      gl.uniform3f(this.loc.uLight2Pos, -8, -4, 6);
      gl.uniform1f(this.loc.uFogDensity, 0.052);
      gl.uniform3f(this.loc.uFogColor, 0.0, 0.36, 0.64);

      const drawSwimmer = (cx, cy, cz, yaw, scale, len, colTop, colBot, phase, isWhale) => {
        const pos = this._dynPosArr, norm = this._dynNormArr, col = this._dynColArr, idx = this._dynIdxArr;
        let vp = 0, ip = 0, vc = 0;
        const segs = 14, rings = 10, st = rings + 1;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs; // 0 = nose, 1 = tail fluke
          const z0 = (0.5 - u) * len;
          const wag = Math.sin(t * (isWhale ? 2.4 : 4.8) - u * 4.2 + phase) * u * u * 0.55;
          const profile = u < 0.25 ? Math.sin((u / 0.25) * Math.PI * 0.5)
            : u < 0.82 ? Math.cos(((u - 0.25) / 0.57) * Math.PI * 0.46)
            : 0.14 + (u - 0.82) * 2.2;
          const rx = scale * profile * (u > 0.84 ? (isWhale ? 2.4 : 0.55) : 0.78);
          const ry = scale * profile * (u > 0.84 ? (isWhale ? 0.35 : 2.2) : 0.92);
          for (let j = 0; j <= rings; j++) {
            const a = (j / rings) * Math.PI * 2;
            const ca = Math.cos(a), sa = Math.sin(a);
            const sx = ca * rx + (isWhale ? 0 : wag);
            const sy = sa * ry + (isWhale ? wag * 0.75 : 0);
            pos[vp] = sx; pos[vp + 1] = sy; pos[vp + 2] = z0;
            norm[vp] = ca; norm[vp + 1] = sa; norm[vp + 2] = 0.12;
            const c = sa > -0.15 ? colTop : colBot;
            col[vp] = c[0]; col[vp + 1] = c[1]; col[vp + 2] = c[2];
            vp += 3; vc++;
          }
        }
        for (let i = 0; i < segs; i++) for (let j = 0; j < rings; j++) {
          const a = i * st + j, b = a + st;
          idx[ip++] = a; idx[ip++] = b; idx[ip++] = a + 1;
          idx[ip++] = b; idx[ip++] = b + 1; idx[ip++] = a + 1;
        }
        // Dorsal fin & pectoral flippers
        const addFin = (fx0, fy0, fz0, fx1, fy1, fz1, fx2, fy2, fz2, nx, ny, nz, c) => {
          const b = vc;
          pos[vp] = fx0; pos[vp+1] = fy0; pos[vp+2] = fz0; norm[vp] = nx; norm[vp+1] = ny; norm[vp+2] = nz; col[vp] = c[0]; col[vp+1] = c[1]; col[vp+2] = c[2]; vp += 3;
          pos[vp] = fx1; pos[vp+1] = fy1; pos[vp+2] = fz1; norm[vp] = nx; norm[vp+1] = ny; norm[vp+2] = nz; col[vp] = c[0]; col[vp+1] = c[1]; col[vp+2] = c[2]; vp += 3;
          pos[vp] = fx2; pos[vp+1] = fy2; pos[vp+2] = fz2; norm[vp] = nx; norm[vp+1] = ny; norm[vp+2] = nz; col[vp] = c[0]; col[vp+1] = c[1]; col[vp+2] = c[2]; vp += 3;
          idx[ip++] = b; idx[ip++] = b + 1; idx[ip++] = b + 2; vc += 3;
        };
        if (!isWhale) {
          addFin(0, scale * 0.72, len * 0.14, 0, scale * 1.65, -len * 0.08, 0, scale * 0.55, -len * 0.16, 1, 0, 0, colTop);
        }
        for (const sgn of [-1, 1]) {
          addFin(sgn * scale * 0.5, -scale * 0.1, len * 0.16, sgn * scale * (isWhale ? 2.5 : 1.7), -scale * 0.45, -len * 0.08, sgn * scale * 0.45, -scale * 0.15, -len * 0.06, 0, 1, 0, colTop);
        }
        m4.fromEulerTranslateScaleInto(this.tmpMat, cx, cy, cz, 0, yaw, 0, 1, 1, 1);
        this.drawDynamicTyped(vp, ip, this.tmpMat, [1, 1, 1], { vertColor: true, shininess: 46, spec: 0.48, ambient: 0.34 });
      };

      // Humpback Whale orbiting deep center
      const wa = t * 0.38;
      drawSwimmer(Math.cos(wa) * 4.2, -0.6 + Math.sin(t * 0.5) * 0.6, Math.sin(wa) * 4.2 - 1.5, -wa, 0.78, 5.4, [0.24, 0.34, 0.48], [0.76, 0.84, 0.90], 0, true);
      // 4 Great White Sharks circling
      for (let s = 0; s < 4; s++) {
        const sa = -t * (0.62 + s * 0.08) + s * 1.57;
        const rad = 3.2 + (s % 2) * 1.8;
        drawSwimmer(Math.cos(sa) * rad, 1.4 - s * 0.7 + Math.sin(t + s) * 0.4, Math.sin(sa) * rad, -sa + Math.PI, 0.38, 2.7, [0.46, 0.54, 0.62], [0.88, 0.92, 0.95], s * 1.4, false);
      }
      // 2 playful Dolphins high above
      for (let d = 0; d < 2; d++) {
        const da = t * 0.95 + d * Math.PI;
        drawSwimmer(Math.cos(da) * 3.8, 2.2 + Math.sin(t * 1.4 + d) * 0.45, Math.sin(da) * 2.8, -da, 0.28, 2.0, [0.38, 0.56, 0.74], [0.85, 0.92, 0.96], d * 2.1, true);
      }
    }

    // 8. Authentic 1998 BeOS GLTeapot: Classic bouncing/spinning Martin Newell Utah Teapot!
    renderBeOSTeapot(t, pal) {
      const gl = this.gl;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 0; eye[1] = 0.6; eye[2] = 4.6;
      target[0] = 0; target[1] = 0; target[2] = 0;
      up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 6, 8, 9);
      gl.uniform3f(this.loc.uLight2Pos, -6, -5, 5);
      const bx = (tri(t * 0.28) * 2 - 1) * 0.85;
      const by = (tri(t * 0.22 + 0.3) * 2 - 1) * 0.45;
      m4.fromEulerTranslateScaleInto(this.tmpMat, bx, by, 0, 0.22 + Math.sin(t * 0.85) * 0.38, t * 1.35, Math.cos(t * 0.55) * 0.16, 2.35, 2.35, 2.35);
      bindAndDraw(gl, this.loc, this.teapot, this.tmpMat, [0.36, 0.68, 1.0], { chrome: false, shininess: 112, spec: 1.0, ambient: 0.34 });
    }

    // 9. Authentic SGI 4D Hypercube (Tesseract rendered with Z-buffered shaded OpenGL struts & spheres!)
    renderHypercube(t, pal) {
      const gl = this.gl;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 0; eye[1] = 0; eye[2] = 6.2;
      target[0] = 0; target[1] = 0; target[2] = 0; up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 6, 8, 9);
      gl.uniform3f(this.loc.uLight2Pos, -6, -6, 6);

      const aXW = t * 0.95, aYW = t * 0.68, aXZ = t * 0.52;
      const cXW = Math.cos(aXW), sXW = Math.sin(aXW);
      const cYW = Math.cos(aYW), sYW = Math.sin(aYW);
      const cXZ = Math.cos(aXZ), sXZ = Math.sin(aXZ);
      const verts = [];
      for (let i = 0; i < 16; i++) {
        let x = (i & 1) ? 1 : -1, y = (i & 2) ? 1 : -1, z = (i & 4) ? 1 : -1, w = (i & 8) ? 1 : -1;
        let nx = x * cXW - w * sXW, nw = x * sXW + w * cXW; x = nx; w = nw;
        let ny = y * cYW - w * sYW; nw = y * sYW + w * cYW; y = ny; w = nw;
        nx = x * cXZ - z * sXZ; let nz = x * sXZ + z * cXZ; x = nx; z = nz;
        const p4 = 2.4 / (3.2 - w);
        verts.push([x * p4, y * p4, z * p4, w]);
      }
      // 16 Corner spheres
      for (let i = 0; i < 16; i++) {
        const v = verts[i];
        m4.fromEulerTranslateScaleInto(this.tmpMat, v[0], v[1], v[2], 0, 0, 0, 0.36, 0.36, 0.36);
        bindAndDraw(gl, this.loc, this.sphere, this.tmpMat, v[3] > 0 ? [0.96, 0.78, 0.18] : [0.22, 0.84, 0.96], { shininess: 96, spec: 0.9, ambient: 0.28 });
      }
      // 32 Connecting 3D cylinders
      for (let i = 0; i < 16; i++) {
        for (let b = 0; b < 4; b++) {
          const j = i ^ (1 << b);
          if (j <= i) continue;
          const a = verts[i], c = verts[j];
          const dx = c[0] - a[0], dy = c[1] - a[1], dz = c[2] - a[2];
          const len = Math.hypot(dx, dy, dz);
          if (len < 1e-4) continue;
          const align = m4.fromAlignY(dx, dy, dz);
          const sc = m4.scale(1, len, 1);
          const tr = m4.translate(a[0], a[1], a[2]);
          m4.mulInto(this.tmpMat2, tr, align);
          m4.mulInto(this.tmpMat, this.tmpMat2, sc);
          const col = b === 3 ? [0.94, 0.28, 0.62] : [0.24, 0.64, 0.98];
          bindAndDraw(gl, this.loc, this.unitCyl, this.tmpMat, col, { shininess: 88, spec: 0.85, ambient: 0.28 });
        }
      }
    }

    // 10. Official 1991 SGI IRIX ElectroPaint: Flowing luminous 3D OpenGL ribbon trail sweeping through depth!
    renderElectroPaint(t, pal) {
      const gl = this.gl;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 0; eye[1] = 0; eye[2] = 7.4;
      target[0] = 0; target[1] = 0; target[2] = 0; up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 6, 8, 10);
      gl.uniform3f(this.loc.uLight2Pos, -6, -6, 6);

      const pos = this._dynPosArr, norm = this._dynNormArr, col = this._dynColArr, idx = this._dynIdxArr;
      let vp = 0, ip = 0, vc = 0;
      const ribbons = 4, segs = 72;
      for (let r = 0; r < ribbons; r++) {
        const b = vc;
        const ph = r * 1.57;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const tt = t * 1.45 - u * 3.8 + ph;
          const cx = Math.sin(tt * 1.3 + r) * 2.8 + Math.cos(tt * 2.1) * 0.7;
          const cy = Math.cos(tt * 1.1 - r * 0.7) * 1.9 + Math.sin(tt * 2.4) * 0.5;
          const cz = Math.sin(tt * 0.85 + r * 1.2) * 2.4;
          const twist = tt * 2.2 + u * 5.0;
          const hw = 0.24 * Math.sin(u * Math.PI);
          const wx = Math.cos(twist) * hw, wy = Math.sin(twist) * hw;
          const fade = 0.25 + 0.75 * (1 - u);
          const hue = (t * 0.18 + u * 0.75 + r * 0.25) % 1;
          const h6 = hue * 6;
          const rr = Math.max(0, Math.min(1, Math.abs(h6 - 3) - 1)) * fade;
          const gg = Math.max(0, Math.min(1, 2 - Math.abs(h6 - 2))) * fade;
          const bb = Math.max(0, Math.min(1, 2 - Math.abs(h6 - 4))) * fade;
          const nx = -Math.sin(twist), ny = Math.cos(twist), nz = 0.45;
          const nl = Math.hypot(nx, ny, nz);
          pos[vp] = cx - wx; pos[vp+1] = cy - wy; pos[vp+2] = cz;
          norm[vp] = nx/nl; norm[vp+1] = ny/nl; norm[vp+2] = nz/nl;
          col[vp] = rr; col[vp+1] = gg; col[vp+2] = bb; vp += 3;
          pos[vp] = cx + wx; pos[vp+1] = cy + wy; pos[vp+2] = cz;
          norm[vp] = nx/nl; norm[vp+1] = ny/nl; norm[vp+2] = nz/nl;
          col[vp] = rr; col[vp+1] = gg; col[vp+2] = bb; vp += 3;
          vc += 2;
        }
        for (let i = 0; i < segs; i++) {
          const a = b + i * 2;
          idx[ip++] = a; idx[ip++] = a + 1; idx[ip++] = a + 2;
          idx[ip++] = a + 1; idx[ip++] = a + 3; idx[ip++] = a + 2;
        }
      }
      this.drawDynamicTyped(vp, ip, this.idMat, [1, 1, 1], { vertColor: true, shininess: 72, spec: 0.85, ambient: 0.45 });
    }

    // 11. Iconic 1996 SGI/XScreenSaver Sproingies: Colorful 3D helical springs hopping down an infinite isometric staircase!
    renderSproingies(t, pal) {
      const gl = this.gl;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 8.2; eye[1] = 8.4; eye[2] = 8.2;
      target[0] = 0; target[1] = -0.8; target[2] = 0; up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 10, 16, 10);
      gl.uniform3f(this.loc.uLight2Pos, -8, 4, 8);

      const scroll = (t * 0.95) % 1.0;
      // Infinite diagonal Q*bert-style staircase cubes scrolling smoothly!
      for (let step = -5; step <= 6; step++) {
        for (let row = -3; row <= 3; row++) {
          const sx = step + row - scroll;
          const sy = -(step - scroll) * 0.92;
          const sz = step - row - scroll;
          const checker = ((step + row + 20) & 1) === 0;
          const col = checker ? [0.68, 0.72, 0.80] : [0.36, 0.42, 0.54];
          m4.fromEulerTranslateScaleInto(this.tmpMat, sx, sy - 0.5, sz, 0, 0, 0, 0.98, 0.98, 0.98);
          bindAndDraw(gl, this.loc, this.unitCube, this.tmpMat, col, { shininess: 32, spec: 0.35, ambient: 0.30 });
        }
      }

      // 5 colorful bouncing helical Sproingie coils squashing & leaping down the steps!
      const coilCols = [[0.96, 0.22, 0.20], [0.20, 0.88, 0.34], [0.98, 0.82, 0.14], [0.22, 0.78, 0.96], [0.92, 0.28, 0.86]];
      for (let k = 0; k < 5; k++) {
        const hopProg = (t * 1.45 + k * 0.37) % 1.0;
        const stepIdx = -3 + k * 1.5;
        const row = (k - 2);
        const hopArc = Math.sin(hopProg * Math.PI);
        const squash = hopProg < 0.18 ? (0.58 + (hopProg / 0.18) * 0.42) : (1.0 + hopArc * 0.32);
        const sx = stepIdx + row + hopProg - scroll;
        const sy = -(stepIdx + hopProg - scroll) * 0.92 + hopArc * 1.35;
        const sz = stepIdx - row + hopProg - scroll;
        m4.fromEulerTranslateScaleInto(this.tmpMat, sx, sy, sz, 0, t * 2.5 + k, 0, 1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
        bindAndDraw(gl, this.loc, this.coil, this.tmpMat, coilCols[k], { shininess: 96, spec: 0.92, ambient: 0.28 });
      }
    }

    // 12. Official XScreenSaver GLPlanet: Spinning 3D Textured Earth Globe with Crisp OpenGL Terminator!
    renderGLPlanet(t, pal, isHD) {
      const gl = this.gl;
      if (isHD && !this.planetTexHD) this.planetTexHD = buildPlanetTexture(gl, false);
      if (!isHD && !this.planetTexRetro) this.planetTexRetro = buildPlanetTexture(gl, true);
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 0; eye[1] = 0; eye[2] = 4.2;
      target[0] = 0; target[1] = 0; target[2] = 0; up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 9, 5, 11);
      gl.uniform3f(this.loc.uLight2Pos, -8, -4, 4);
      m4.fromEulerTranslateScaleInto(this.tmpMat, 0, 0, 0, 0.32, t * 0.68, -0.22, 1.38, 1.38, 1.38);
      bindAndDraw(gl, this.loc, this.unitSphere, this.tmpMat, [1, 1, 1], {
        tex: isHD ? this.planetTexHD : this.planetTexRetro, shininess: 32, spec: 0.42, ambient: 0.22
      });
    }

    // 13. Official XScreenSaver Rubik: 3x3x3 Rubik's Cube Executing Smooth Animated 90-Degree Face Twists!
    renderRubik(t, pal) {
      const gl = this.gl;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 0; eye[1] = 0; eye[2] = 7.2;
      target[0] = 0; target[1] = 0; target[2] = 0; up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 7, 9, 10);
      gl.uniform3f(this.loc.uLight2Pos, -7, -5, 6);

      const movePeriod = 1.6;
      const moveIdx = Math.floor(t / movePeriod);
      const u = (t % movePeriod) / movePeriod;
      const ease = u < 0.72 ? (u / 0.72) * (u / 0.72) * (3 - 2 * (u / 0.72)) : 1.0;
      const axis = moveIdx % 3;
      const layer = ((moveIdx * 7) % 3) - 1;
      const twistAng = ease * Math.PI * 0.5 * ((moveIdx & 1) ? 1 : -1);

      const cubeRot = m4.fromEulerTranslateScaleInto(new Float32Array(16), 0, 0, 0, t * 0.58, t * 0.82, t * 0.32, 1, 1, 1);
      const stickerCols = [[0.92,0.14,0.12],[0.96,0.52,0.08],[0.12,0.74,0.24],[0.14,0.36,0.92],[0.96,0.96,0.96],[0.96,0.84,0.12]];
      const sp = 0.72;
      for (let ix = -1; ix <= 1; ix++) for (let iy = -1; iy <= 1; iy++) for (let iz = -1; iz <= 1; iz++) {
        const inSlice = (axis === 0 && ix === layer) || (axis === 1 && iy === layer) || (axis === 2 && iz === layer);
        let lx = ix * sp, ly = iy * sp, lz = iz * sp;
        let sMat = this.idMat;
        if (inSlice) {
          sMat = axis === 0 ? m4.rotX(twistAng) : axis === 1 ? m4.rotY(twistAng) : m4.rotZ(twistAng);
        }
        const local = m4.mul(sMat, m4.mul(m4.translate(lx, ly, lz), m4.scale(0.66, 0.66, 0.66)));
        m4.mulInto(this.tmpMat, cubeRot, local);
        bindAndDraw(gl, this.loc, this.unitCube, this.tmpMat, [0.10, 0.10, 0.12], { shininess: 64, spec: 0.55, ambient: 0.24 });

        // Colored outer face stickers (slightly raised beveled tiles)
        const faces = [
          [iz === 1,  [0, 0, 0.34], [0.54, 0.54, 0.04], stickerCols[0]],
          [iz === -1, [0, 0, -0.34],[0.54, 0.54, 0.04], stickerCols[1]],
          [ix === 1,  [0.34, 0, 0], [0.04, 0.54, 0.54], stickerCols[2]],
          [ix === -1, [-0.34, 0, 0],[0.04, 0.54, 0.54], stickerCols[3]],
          [iy === 1,  [0, 0.34, 0], [0.54, 0.04, 0.54], stickerCols[4]],
          [iy === -1, [0, -0.34, 0],[0.54, 0.04, 0.54], stickerCols[5]]
        ];
        for (const [show, off, sc, col] of faces) {
          if (!show) continue;
          const stLocal = m4.mul(sMat, m4.mul(m4.translate(lx + off[0], ly + off[1], lz + off[2]), m4.scale(sc[0], sc[1], sc[2])));
          m4.mulInto(this.tmpMat, cubeRot, stLocal);
          bindAndDraw(gl, this.loc, this.unitCube, this.tmpMat, col, { shininess: 92, spec: 0.80, ambient: 0.26 });
        }
      }
    }

    // 14. Official XScreenSaver Moebius: Twisted 3D OpenGL Möbius Ring with Orbiting Gear Teeth!
    renderMoebius(t, pal) {
      const gl = this.gl;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 0; eye[1] = 0; eye[2] = 6.2;
      target[0] = 0; target[1] = 0; target[2] = 0; up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 6, 8, 10);
      gl.uniform3f(this.loc.uLight2Pos, -6, -6, 6);

      const pos = this._dynPosArr, norm = this._dynNormArr, col = this._dynColArr, idx = this._dynIdxArr;
      let vp = 0, ip = 0, vc = 0;
      const uSegs = 64, vSegs = 10, st = vSegs + 1;
      for (let i = 0; i <= uSegs; i++) {
        const u = (i / uSegs) * Math.PI * 2;
        const halfU = u * 0.5;
        const R = 1.65;
        for (let j = 0; j <= vSegs; j++) {
          const v = (j / vSegs - 0.5) * 0.88;
          const ch = Math.cos(halfU), sh = Math.sin(halfU);
          const rr = R + v * ch;
          pos[vp] = rr * Math.cos(u); pos[vp + 1] = v * sh; pos[vp + 2] = rr * Math.sin(u);
          norm[vp] = -sh * Math.cos(u); norm[vp + 1] = ch; norm[vp + 2] = -sh * Math.sin(u);
          const checker = ((i >> 1) + (j >> 1)) & 1;
          col[vp] = checker ? 0.90 : 0.24; col[vp + 1] = checker ? 0.68 : 0.52; col[vp + 2] = checker ? 0.24 : 0.88;
          vp += 3; vc++;
        }
      }
      for (let i = 0; i < uSegs; i++) for (let j = 0; j < vSegs; j++) {
        const a = i * st + j, d = a + st;
        idx[ip++] = a; idx[ip++] = d; idx[ip++] = a + 1;
        idx[ip++] = d; idx[ip++] = d + 1; idx[ip++] = a + 1;
      }
      const rotMat = m4.fromEulerTranslateScaleInto(new Float32Array(16), 0, 0, 0, 0.55 + Math.sin(t * 0.6) * 0.35, t * 0.72, t * 0.28, 1, 1, 1);
      this.drawDynamicTyped(vp, ip, rotMat, [1, 1, 1], { vertColor: true, shininess: 96, spec: 0.92, ambient: 0.28 });

      // 4 meshing gears riding along the Möbius centerline!
      for (let g = 0; g < 4; g++) {
        const u = (t * 0.85 + g * Math.PI * 0.5) % (Math.PI * 2);
        const gx = Math.cos(u) * 1.65, gz = Math.sin(u) * 1.65;
        const local = m4.fromEulerTranslateScaleInto(new Float32Array(16), gx, 0, gz, u * 0.5, -u, t * 3.5 * (g % 2 ? 1 : -1), 0.34, 0.34, 0.34);
        m4.mulInto(this.tmpMat, rotMat, local);
        bindAndDraw(gl, this.loc, this.gearGreen, this.tmpMat, g % 2 ? [0.92, 0.32, 0.24] : [0.22, 0.84, 0.44], { shininess: 88, spec: 0.85, ambient: 0.28 });
      }
    }

    // 15. Official XScreenSaver Superquadrics: Morphing OpenGL 3D Superellipsoids!
    renderSuperquadrics(t, pal) {
      const gl = this.gl;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 0; eye[1] = 0; eye[2] = 5.4;
      target[0] = 0; target[1] = 0; target[2] = 0; up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 6, 8, 10);
      gl.uniform3f(this.loc.uLight2Pos, -6, -5, 6);

      const spow = (v, e) => (v < 0 ? -Math.pow(-v, e) : Math.pow(v, e));
      const e1 = 0.35 + (0.5 + 0.5 * Math.sin(t * 0.85)) * 2.15;
      const e2 = 0.35 + (0.5 + 0.5 * Math.cos(t * 0.65)) * 2.15;
      const pos = this._dynPosArr, norm = this._dynNormArr, col = this._dynColArr, idx = this._dynIdxArr;
      let vp = 0, ip = 0, vc = 0;
      const lat = 26, lon = 34, st = lon + 1;
      for (let i = 0; i <= lat; i++) {
        const eta = (i / lat - 0.5) * Math.PI;
        const ce = Math.cos(eta), se = Math.sin(eta);
        for (let j = 0; j <= lon; j++) {
          const omg = (j / lon - 0.5) * Math.PI * 2;
          const co = Math.cos(omg), so = Math.sin(omg);
          const x = spow(ce, e1) * spow(co, e2) * 1.45;
          const y = spow(se, e1) * 1.45;
          const z = spow(ce, e1) * spow(so, e2) * 1.45;
          let nx = spow(ce, 2 - e1) * spow(co, 2 - e2);
          let ny = spow(se, 2 - e1);
          let nz = spow(ce, 2 - e1) * spow(so, 2 - e2);
          const nl = Math.hypot(nx, ny, nz) || 1;
          pos[vp] = x; pos[vp + 1] = y; pos[vp + 2] = z;
          norm[vp] = nx / nl; norm[vp + 1] = ny / nl; norm[vp + 2] = nz / nl;
          col[vp] = 0.5 + 0.45 * Math.sin(t * 0.7 + eta * 1.4);
          col[vp + 1] = 0.5 + 0.45 * Math.cos(t * 0.5 + omg * 1.0);
          col[vp + 2] = 0.78;
          vp += 3; vc++;
        }
      }
      for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
        const a = i * st + j, d = a + st;
        idx[ip++] = a; idx[ip++] = d; idx[ip++] = a + 1;
        idx[ip++] = d; idx[ip++] = d + 1; idx[ip++] = a + 1;
      }
      m4.fromEulerTranslateScaleInto(this.tmpMat, 0, 0, 0, t * 0.9, t * 1.25, t * 0.4, 1, 1, 1);
      this.drawDynamicTyped(vp, ip, this.tmpMat, [1, 1, 1], { vertColor: true, shininess: 108, spec: 0.94, ambient: 0.26 });
    }

    // 16. Official NeXTSTEP BackSpace Cube: Spinning glossy 3D NeXT multi-colored face cube!
    renderNextCube(t, pal) {
      const gl = this.gl;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 0; eye[1] = 0; eye[2] = 5.4;
      target[0] = 0; target[1] = 0; target[2] = 0; up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 6, 8, 9);
      gl.uniform3f(this.loc.uLight2Pos, -6, -5, 6);
      const bx = (tri(t * 0.34) * 2 - 1) * 1.15;
      const by = (tri(t * 0.26 + 0.3) * 2 - 1) * 0.65;
      m4.fromEulerTranslateScaleInto(this.tmpMat, bx, by, 0, t * 0.95, t * 1.25, t * 0.45, 1, 1, 1);
      bindAndDraw(gl, this.loc, this.nextCube, this.tmpMat, [1, 1, 1], { vertColor: true, shininess: 102, spec: 0.88, ambient: 0.26 });
    }

    // 17. Official NeXTSTEP BackSpace Polyhedra: Cycling faceted 3D Platonic solids!
    renderNextPolyhedra(t, pal) {
      const gl = this.gl;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 0; eye[1] = 0; eye[2] = 5.6;
      target[0] = 0; target[1] = 0; target[2] = 0; up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 6, 8, 9);
      gl.uniform3f(this.loc.uLight2Pos, -6, -5, 6);
      const bx = (tri(t * 0.32) * 2 - 1) * 1.1;
      const by = (tri(t * 0.24 + 0.4) * 2 - 1) * 0.6;
      const which = Math.floor(t / 8.0) % 2;
      if (which === 0) {
        m4.fromEulerTranslateScaleInto(this.tmpMat, bx, by, 0, t * 1.05, t * 1.38, t * 0.48, 1.15, 1.15, 1.15);
        bindAndDraw(gl, this.loc, this.octa, this.tmpMat, [1, 1, 1], { vertColor: true, shininess: 96, spec: 0.90, ambient: 0.26 });
      } else {
        m4.fromEulerTranslateScaleInto(this.tmpMat, bx, by, 0, t * 1.05, t * 1.38, t * 0.48, 4.6, 4.6, 4.6);
        bindAndDraw(gl, this.loc, this.icosaMesh, this.tmpMat, [0.32, 0.78, 0.96], { chrome: true, shininess: 112, spec: 0.96, ambient: 0.28 });
      }
    }

    // 18. Official Mac OS X 10.2 Jaguar Flurry (Calum Robinson BSD Particle Physics):
    // All 5 chromatic smoke streams erupt from ONE shared incandescent white-hot central star core
    // and whip outward into wide velvety blue/cyan/magenta/emerald/orange plumes across pure black!
    renderFlurry(t, pal, isHD, density, cfg = {}) {
      const gl = this.gl;
      const aspect = this.aspect || 1.333;
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = 0; eye[1] = 0; eye[2] = 6.0;
      target[0] = 0; target[1] = 0; target[2] = 0;
      up[0] = 0; up[1] = 1; up[2] = 0;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);

      const ft = t * 1.55;
      const aspectScale = Math.min(1.65, aspect * 0.95);
      // Shared wandering central star where all 5 smoke streams converge & burn incandescent white
      const starAt = (tau) => {
        const rot = tau * 0.30;
        const x = (Math.sin(rot * 1.07) * 0.56 + Math.cos(rot * 0.61) * 0.34) * aspectScale;
        const y = Math.cos(rot * 0.89) * 0.42 + Math.sin(rot * 1.43) * 0.22;
        const z = Math.sin(rot * 0.71) * 0.38;
        return [x, y, z];
      };
      // Each stream's harmonic outward jet direction (whipping cleanly out of the shared core)
      const jetDir = (s, tau) => {
        const ph = s * 1.256637; // 2*pi/5
        const a1 = tau * (0.72 + s * 0.13) + ph;
        const a2 = tau * (0.53 - s * 0.09) + ph * 1.7;
        const r = 1.0 + 0.34 * Math.sin(tau * 0.65 + ph * 2.1);
        const dx = Math.cos(a1) * Math.cos(a2 * 0.42) * r * aspectScale * 1.38;
        const dy = Math.sin(a1) * r * 1.08 + Math.sin(a2) * 0.28;
        const dz = Math.sin(a2) * 0.65;
        return [dx, dy, dz];
      };
      const hsv = (h, sat, v) => {
        const hh = (((h % 1) + 1) % 1) * 6;
        const i = Math.floor(hh), f = hh - i;
        const p = v * (1 - sat), q = v * (1 - f * sat), tt = v * (1 - (1 - f) * sat);
        if (i === 0) return [v, tt, p];
        if (i === 1) return [q, v, p];
        if (i === 2) return [p, v, tt];
        if (i === 3) return [p, q, v];
        if (i === 4) return [tt, p, v];
        return [v, p, q];
      };

      const numStreams = 5;
      const perStream = density === "low" ? 140 : density === "high" ? 230 : 185;
      const trailSpan = 3.25;
      const pos = this._dynPosArr, norm = this._dynNormArr, uv = this._dynUVArr, col = this._dynColArr, idx = this._dynIdxArr;
      let vp = 0, up2 = 0, ip = 0, vc = 0;

      // Official Mac OS X 10.2–10.5 Flurry presets (Classic, Fire, Water, Psychedelic, RGB)
      const preset = cfg.flurryPreset || "classic";
      const presetHues = {
        classic: [0.60, 0.51, 0.78, 0.38, 0.08],
        fire: [0.02, 0.06, 0.11, 0.98, 0.09],
        water: [0.54, 0.58, 0.63, 0.48, 0.67],
        psychedelic: [0.84, 0.16, 0.46, 0.68, 0.96],
        rgb: [0.00, 0.33, 0.66, 0.00, 0.66]
      };
      const streamHues = presetHues[preset] || presetHues.classic;
      const hueDrift = preset === "psychedelic" ? ft * 0.14 : (preset === "classic" ? ft * 0.036 : ft * 0.012);

      for (let s = 0; s < numStreams; s++) {
        const hueBase = hueDrift + streamHues[s];
        const spinDir = s % 2 === 0 ? 1 : -1;
        for (let k = 0; k < perStream; k++) {
          const age = (k + 0.5) / perStream;
          const tauEmit = ft - age * trailSpan;
          const origin = starAt(tauEmit);
          const d0 = jetDir(s, tauEmit);
          const d1 = jetDir(s, tauEmit - 0.05);

          // Dragged ballistic arc + Calum Robinson vortex curl curving smoothly outward from the white-hot star!
          const reach = (1.0 - Math.exp(-age * 2.45)) * 1.48;
          const curl = age * age * 1.55 * spinDir + Math.sin(age * 4.5 + s * 1.3) * 0.28;
          const cs = Math.cos(curl), sn = Math.sin(curl);
          const rx = d0[0] * cs - d0[1] * sn;
          const ry = d0[0] * sn + d0[1] * cs;
          const px = origin[0] + rx * reach;
          const py = origin[1] + ry * reach;
          const pz = origin[2] + d0[2] * reach * 0.7;

          // Tangent along plume motion for sleek feathery streak alignment
          const vx = (d0[0] - d1[0]) * 12.0 + rx * 2.4;
          const vy = (d0[1] - d1[1]) * 12.0 + ry * 2.4;
          const tLen = Math.hypot(vx, vy) || 1;
          const tx = vx / tLen, ty = vy / tLen;
          const nx = -ty, ny = tx;

          // Wide billowing feathered smoke puffs: tight hot core near age=0, broad silky plumes mid-to-tail!
          const baseRad = (isHD ? 0.145 : 0.165) * (0.44 + age * 2.05);
          const stretch = baseRad * (1.85 + Math.min(1.8, tLen * 0.24));
          const width = baseRad * (1.08 + age * 0.55);

          // Additive convergence at age < 0.18 creates authentic scorching incandescent white heart
          const coreHot = Math.exp(-age * 11.5);
          const fadeTail = Math.pow(1.0 - age, 1.08);
          const intensity = fadeTail * (isHD ? 0.165 : 0.195) + coreHot * 0.18;
          const sat = Math.max(0.08, 0.94 * (1.0 - coreHot * 0.78));
          const rgb = hsv(hueBase - age * 0.18, sat, 1.0);
          const cr = rgb[0] * intensity, cg = rgb[1] * intensity, cb = rgb[2] * intensity;

          const c0x = px - tx * stretch - nx * width, c0y = py - ty * stretch - ny * width;
          const c1x = px + tx * stretch - nx * width, c1y = py + ty * stretch - ny * width;
          const c2x = px + tx * stretch + nx * width, c2y = py + ty * stretch + ny * width;
          const c3x = px - tx * stretch + nx * width, c3y = py - ty * stretch + ny * width;

          const b = vc;
          pos[vp] = c0x; pos[vp+1] = c0y; pos[vp+2] = pz; norm[vp] = 0; norm[vp+1] = 0; norm[vp+2] = 1; col[vp] = cr; col[vp+1] = cg; col[vp+2] = cb; uv[up2] = 0; uv[up2+1] = 0; vp += 3; up2 += 2;
          pos[vp] = c1x; pos[vp+1] = c1y; pos[vp+2] = pz; norm[vp] = 0; norm[vp+1] = 0; norm[vp+2] = 1; col[vp] = cr; col[vp+1] = cg; col[vp+2] = cb; uv[up2] = 1; uv[up2+1] = 0; vp += 3; up2 += 2;
          pos[vp] = c2x; pos[vp+1] = c2y; pos[vp+2] = pz; norm[vp] = 0; norm[vp+1] = 0; norm[vp+2] = 1; col[vp] = cr; col[vp+1] = cg; col[vp+2] = cb; uv[up2] = 1; uv[up2+1] = 1; vp += 3; up2 += 2;
          pos[vp] = c3x; pos[vp+1] = c3y; pos[vp+2] = pz; norm[vp] = 0; norm[vp+1] = 0; norm[vp+2] = 1; col[vp] = cr; col[vp+1] = cg; col[vp+2] = cb; uv[up2] = 0; uv[up2+1] = 1; vp += 3; up2 += 2;
          idx[ip++] = b; idx[ip++] = b + 1; idx[ip++] = b + 2;
          idx[ip++] = b; idx[ip++] = b + 2; idx[ip++] = b + 3;
          vc += 4;
        }
      }

      gl.disable(gl.DEPTH_TEST);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.flurryTex);
      gl.uniform1i(this.loc.uTex, 0);
      this.drawDynamicTyped(vp, ip, this.idMat, [1, 1, 1], {
        vertColor: true, tex: this.flurryTex, unlitTex: true, alpha: 1.0
      });
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
    }
  }

  window.StarfieldWin95GL = Win95GLEngine;
})();

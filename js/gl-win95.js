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
        [0.88, 0.15, 0.14], // bright red
        [0.15, 0.78, 0.22], // vivid green
        [0.18, 0.45, 0.92], // royal blue
        [0.95, 0.80, 0.14], // yellow-brass
        [0.16, 0.80, 0.82], // cyan-teal
        [0.82, 0.22, 0.78], // magenta
        [0.78, 0.80, 0.84], // silver steel
        [0.92, 0.48, 0.14]  // copper-orange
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
  const VS = `
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec2 aUV;
    attribute vec3 aCol;
    uniform mat4 uProj;
    uniform mat4 uView;
    uniform mat4 uModel;
    varying vec3 vWorldPos;
    varying vec3 vNorm;
    varying vec2 vUV;
    varying vec3 vCol;
    void main() {
      vec4 wp = uModel * vec4(aPos, 1.0);
      vWorldPos = wp.xyz;
      vNorm = normalize(mat3(uModel) * aNorm);
      vUV = aUV;
      vCol = aCol;
      gl_Position = uProj * uView * wp;
    }
  `;

  const FS = `
    precision mediump float;
    varying vec3 vWorldPos;
    varying vec3 vNorm;
    varying vec2 vUV;
    varying vec3 vCol;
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

    void main() {
      vec4 texel = vec4(1.0);
      if (uUseTex > 0.5) {
        texel = texture2D(uTex, vUV);
        if (texel.a < 0.35) discard;
      }

      vec3 lit;
      if (uUnlitTex > 0.5) {
        // Authentic Win95 ssmaze.scr GL_MODULATE fullbright texture look
        lit = texel.rgb * uColor;
      } else {
        vec3 N = normalize(vNorm);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(uCamPos - vWorldPos);
        vec3 L1 = normalize(uLightPos - vWorldPos);
        vec3 L2 = normalize(uLight2Pos - vWorldPos);

        vec3 base = mix(uColor, vCol, uUseVertColor) * texel.rgb;
        if (uChrome > 0.5) {
          vec3 R = reflect(-V, N);
          float band = 0.5 + 0.5 * sin(R.y * 5.0 + R.x * 1.6);
          float horizon = smoothstep(-0.18, 0.28, R.y);
          vec3 env = mix(vec3(0.16, 0.13, 0.10), vec3(0.96, 0.98, 1.0), horizon * 0.72 + band * 0.28);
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
      const a = -0.95 + (i / 14) * 2.15;
      handle.push([-0.32 - Math.cos(a) * 0.26, 0.04 + Math.sin(a) * 0.22, 0]);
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
    // Authentic Win95 64x64 pixel-perfect NEAREST textures (zero blur, crisp chunky texels)
    const brick = makeTexture(gl, 64, (ctx, S) => {
      ctx.fillStyle = "#c0bbb0";
      ctx.fillRect(0, 0, S, S);
      const r = rng(199501);
      const rows = 8, cols = 4, bh = S / rows, bw = S / cols;
      for (let row = 0; row < rows; row++) {
        const off = (row % 2) * (bw * 0.5);
        for (let col = -1; col <= cols; col++) {
          const v = r();
          const cr = Math.round(166 + v * 48);
          const cg = Math.round(42 + v * 28);
          const cb = Math.round(26 + v * 18);
          const x = Math.round(col * bw + off) + 1, y = Math.round(row * bh) + 1;
          const w = Math.round(bw) - 2, h = Math.round(bh) - 2;
          ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = "rgba(255,180,140,0.22)";
          ctx.fillRect(x, y, w, 1);
          for (let g = 0; g < 6; g++) {
            ctx.fillStyle = r() > 0.45 ? "rgba(70,12,6,0.32)" : "rgba(240,145,105,0.22)";
            ctx.fillRect(x + Math.floor(r() * w), y + Math.floor(r() * h), 1, 1);
          }
        }
      }
    }, false, true);

    const floor = makeTexture(gl, 64, (ctx, S) => {
      ctx.fillStyle = "#a26d35";
      ctx.fillRect(0, 0, S, S);
      const r = rng(199502);
      const planks = 6, pw = S / planks;
      for (let p = 0; p < planks; p++) {
        const x0 = Math.round(p * pw);
        const shade = (p % 2 === 0 ? 6 : -6) + Math.round((r() - 0.5) * 14);
        ctx.fillStyle = `rgb(${168 + shade},${112 + Math.round(shade * 0.7)},${52 + Math.round(shade * 0.4)})`;
        ctx.fillRect(x0, 0, Math.ceil(pw), S);
        for (let y = 0; y < S; y++) {
          const gr = Math.sin(y * 0.45 + p * 2.1) * 12;
          ctx.fillStyle = gr > 0 ? "rgba(220,165,92,0.25)" : "rgba(105,58,18,0.28)";
          ctx.fillRect(x0 + 1, y, Math.max(1, Math.ceil(pw) - 2), 1);
        }
        ctx.fillStyle = "#5a3412";
        ctx.fillRect(x0, 0, 1, S);
        ctx.fillRect(x0, ((p * 23 + 11) % S), Math.ceil(pw), 1);
      }
    }, false, true);

    const ceiling = makeTexture(gl, 64, (ctx, S) => {
      ctx.fillStyle = "#b4b6ba";
      ctx.fillRect(0, 0, S, S);
      const r = rng(199503);
      for (let i = 0; i < 380; i++) {
        ctx.fillStyle = r() > 0.35 ? "rgba(68,70,74,0.48)" : "rgba(248,248,252,0.52)";
        ctx.fillRect(Math.floor(r() * S), Math.floor(r() * S), 1, 1);
      }
      ctx.fillStyle = "#787a80";
      ctx.fillRect(0, 0, S, 1); ctx.fillRect(0, 0, 1, S);
      ctx.fillRect(0, S / 2, S, 1); ctx.fillRect(S / 2, 0, 1, S);
    }, false, true);

    const poster = makeTexture(gl, 64, (ctx, S) => {
      ctx.fillStyle = "#c0bbb0"; ctx.fillRect(0, 0, S, S);
      ctx.fillStyle = "#b63822";
      for (let y = 0; y < S; y += 8) ctx.fillRect(0, y + 1, S, 6);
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
      ctx.fillStyle = "#000000"; ctx.fillRect(4, 16, S - 8, 28);
      ctx.fillStyle = "#18246c"; ctx.fillRect(5, 17, S - 10, 26);
      ctx.fillStyle = "#ffcc22";
      ctx.fillRect(6, 18, S - 12, 2); ctx.fillRect(6, 40, S - 12, 2);
      ctx.fillRect(6, 18, 2, 24);     ctx.fillRect(S - 8, 18, 2, 24);
      if (window.StarfieldVintageHW) {
        window.StarfieldVintageHW.drawBitmapText(ctx, "START", S / 2, 26, 1, "#ffffff", "center");
      } else {
        ctx.fillStyle = "#ffffff"; ctx.font = "bold 12px monospace"; ctx.textAlign = "center"; ctx.fillText("START", S / 2, 34);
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

    return { brick, floor, ceiling, poster, startTex, smileyTex, ratTex };
  }

  function buildMazeTexturesHD(gl) {
    // High-definition 512x512 mipmapped + anisotropic filtered textures for 3D Maze (HD)!
    const ext = gl.getExtension ? (gl.getExtension("EXT_texture_filter_anisotropic") || gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic")) : null;
    const max = ext && gl.getParameter ? Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 4) : 1;
    const aniso = ext ? { ext, max } : null;

    const brick = makeTexture(gl, 512, (ctx, S) => {
      ctx.fillStyle = "#b8b0a3";
      ctx.fillRect(0, 0, S, S);
      const r = rng(199801);
      // Fine mortar sand speckle
      for (let i = 0; i < 6000; i++) {
        ctx.fillStyle = r() > 0.5 ? "rgba(65,58,48,0.22)" : "rgba(245,240,232,0.24)";
        ctx.fillRect(r() * S, r() * S, 2, 2);
      }
      const rows = 8, cols = 4, bh = S / rows, bw = S / cols;
      for (let row = 0; row < rows; row++) {
        const off = (row % 2) * (bw * 0.5);
        for (let col = -1; col <= cols; col++) {
          const v = r();
          const cr = Math.round(142 + v * 68);
          const cg = Math.round(38 + v * 34);
          const cb = Math.round(24 + v * 22);
          const x = Math.round(col * bw + off) + 5, y = Math.round(row * bh) + 5;
          const w = Math.round(bw) - 10, h = Math.round(bh) - 10;
          // Recessed mortar contact shadow
          ctx.fillStyle = "rgba(38,22,16,0.45)";
          ctx.fillRect(x - 1, y + 2, w + 3, h + 1);
          const bg = ctx.createLinearGradient(x, y, x, y + h);
          bg.addColorStop(0, `rgb(${Math.min(255, cr + 20)},${Math.min(255, cg + 16)},${Math.min(255, cb + 14)})`);
          bg.addColorStop(1, `rgb(${Math.max(0, cr - 22)},${Math.max(0, cg - 14)},${Math.max(0, cb - 10)})`);
          ctx.fillStyle = bg;
          ctx.fillRect(x, y, w, h);
          ctx.fillStyle = "rgba(255,210,180,0.20)";
          ctx.fillRect(x + 2, y + 2, w - 4, 3);
          ctx.fillStyle = "rgba(25,8,4,0.28)";
          ctx.fillRect(x + 2, y + h - 5, w - 4, 3);
          for (let g = 0; g < 65; g++) {
            ctx.fillStyle = r() > 0.45 ? "rgba(60,10,5,0.20)" : "rgba(255,190,150,0.14)";
            ctx.fillRect(x + r() * (w - 4), y + r() * (h - 4), 2 + r() * 5, 1 + r() * 2);
          }
        }
      }
    }, false, false, aniso);

    const floor = makeTexture(gl, 512, (ctx, S) => {
      ctx.fillStyle = "#8a5a28";
      ctx.fillRect(0, 0, S, S);
      const r = rng(199802);
      const planks = 6, pw = S / planks;
      for (let p = 0; p < planks; p++) {
        const x0 = Math.round(p * pw);
        const w = Math.ceil(pw);
        const shade = (p % 2 === 0 ? 10 : -8) + Math.round((r() - 0.5) * 18);
        const baseR = 166 + shade, baseG = 112 + Math.round(shade * 0.7), baseB = 56 + Math.round(shade * 0.4);
        ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
        ctx.fillRect(x0, 0, w, S);
        for (let y = 0; y < S; y++) {
          const gr = Math.sin(y * 0.065 + p * 2.1) * 12 + Math.sin(y * 0.21 + p * 0.7) * 6;
          ctx.fillStyle = gr > 0 ? `rgba(232,178,108,${(gr / 48).toFixed(2)})` : `rgba(88,48,14,${(-gr / 44).toFixed(2)})`;
          ctx.fillRect(x0 + 2, y, w - 4, 1);
        }
        // Subtle cathedral oak grain ring & bevel seam
        ctx.strokeStyle = "rgba(74,38,10,0.22)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(x0 + w * 0.5, (p * 113 + 90) % S, w * 0.22, 68, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#4c2c10";
        ctx.fillRect(x0, 0, 2, S);
        ctx.fillStyle = "rgba(255,220,175,0.16)";
        ctx.fillRect(x0 + 2, 0, 2, S);
        const jointY = ((p * 179 + 64) % S);
        ctx.fillStyle = "#4c2c10";
        ctx.fillRect(x0, jointY, w, 2);
      }
    }, false, false, aniso);

    const ceiling = makeTexture(gl, 512, (ctx, S) => {
      ctx.fillStyle = "#b8bcc2";
      ctx.fillRect(0, 0, S, S);
      const r = rng(199803);
      for (let i = 0; i < 8500; i++) {
        ctx.fillStyle = r() > 0.38 ? "rgba(70,74,80,0.28)" : "rgba(250,252,255,0.34)";
        ctx.fillRect(r() * S, r() * S, 2 + (r() > 0.85 ? 2 : 0), 2);
      }
      // Suspended T-bar grid
      ctx.fillStyle = "#6c7078";
      ctx.fillRect(0, 0, S, 8); ctx.fillRect(0, 0, 8, S);
      ctx.fillRect(0, S / 2 - 4, S, 8); ctx.fillRect(S / 2 - 4, 0, 8, S);
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.fillRect(8, 8, S / 2 - 12, 3);
      ctx.fillRect(S / 2 + 4, 8, S / 2 - 8, 3);
      // Recessed warm fluorescent panel in quadrant
      ctx.fillStyle = "#828890";
      ctx.fillRect(S / 2 + 28, 28, S / 2 - 56, S / 2 - 56);
      const lg = ctx.createRadialGradient(S * 0.75, S * 0.25, 16, S * 0.75, S * 0.25, 120);
      lg.addColorStop(0, "#ffffff"); lg.addColorStop(0.7, "#eef4ff"); lg.addColorStop(1, "#c8d6e6");
      ctx.fillStyle = lg;
      ctx.fillRect(S / 2 + 38, 38, S / 2 - 76, S / 2 - 76);
    }, false, false, aniso);

    const poster = makeTexture(gl, 512, (ctx, S) => {
      ctx.fillStyle = "#b8b0a3"; ctx.fillRect(0, 0, S, S);
      ctx.fillStyle = "#a83420";
      for (let y = 0; y < S; y += 64) ctx.fillRect(0, y + 5, S, 54);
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
      const bg = ctx.createLinearGradient(0, 68, 0, 172);
      bg.addColorStop(0, "#243b94"); bg.addColorStop(1, "#0f1c4c");
      ctx.fillStyle = bg; ctx.fillRect(20, 68, S - 40, 104);
      ctx.strokeStyle = "#ffd848"; ctx.lineWidth = 8; ctx.strokeRect(24, 72, S - 48, 96);
      ctx.fillStyle = "#ffffff"; ctx.font = "bold 52px Arial, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("START", S / 2, 122);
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

    return { brick, floor, ceiling, poster, startTex, smileyTex, ratTex };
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
  function generatePipeNetwork(seed, headCount = 3) {
    const r = rng(seed);
    const GX = 15, GY = 11, GZ = 11;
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
    const maxItems = headCount <= 1 ? 260 : headCount >= 5 ? 540 : 420;
    for (let tick = 0; tick < 160 && items.length < maxItems; tick++) {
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
      const gl = canvas.getContext("webgl", { antialias: true, alpha: false, preserveDrawingBuffer: false }) ||
                 canvas.getContext("experimental-webgl", { antialias: true, alpha: false });
      if (!gl) { this.gl = null; return; }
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
        uChrome: getU("uChrome"), uAlpha: getU("uAlpha"), uDither: getU("uDither")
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

      this.cyl = makeMesh(gl, buildCylinder(20, 0.17, 0.88, false));
      this.flange = makeMesh(gl, buildCylinder(20, 0.25, 0.14, true));
      this.sphere = makeMesh(gl, buildSphere(15, 22, 0.255));
      this.teapot = makeMesh(gl, buildTeapot());
      this.icosa = buildIcosahedron(0.24);
      this.icosaMesh = makeMesh(gl, this.icosa);
      this.spriteQuad = makeMesh(gl, buildQuadSprite());
      this.flowerLow = buildFlowerBoxStatic(gl, 8);
      this.flower = buildFlowerBoxStatic(gl, 16);
      this.flowerHigh = buildFlowerBoxStatic(gl, 24);
      this.tex = buildMazeTextures(gl);
      this.texHD = null;
      this.maze = buildMazeWorld(gl);

      this.pipeSeedIdx = 0;
      this.pipeHeadCount = 3;
      this.pipes = generatePipeNetwork(0x3D919E57, 3);
      this.glyphCache = new Map();

      this.dynPos = gl.createBuffer();
      this.dynNorm = gl.createBuffer();
      this.dynUV = gl.createBuffer();
      this.dynCol = gl.createBuffer();
      this.dynIdx = gl.createBuffer();
      this._dynPosArr = new Float32Array(3600);
      this._dynNormArr = new Float32Array(3600);
      this._dynColArr = new Float32Array(3600);
      this._dynColArr.fill(1);
      this._dynUVArr = new Float32Array(2400);
      this._dynIdxArr = new Uint16Array(7200);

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
      return Boolean(this.gl);
    }

    resize(w, h, dpr) {
      if (!this.gl) return;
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

    render(mode, elapsed, palKey, clockText, isHD, density) {
      const gl = this.gl;
      if (!gl) return false;
      const pal = GL_PAL[palKey] || GL_PAL.ega;
      const t = elapsed * 0.42;
      const dens = density || "normal";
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
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(this.loc.uPalTint, pal.tint);
      gl.uniform1f(this.loc.uMono, pal.mono);
      gl.uniform1f(this.loc.uDither, isHD ? 0.0 : 1.0);
      gl.uniform1f(this.loc.uUnlitTex, 0.0);
      gl.uniform1f(this.loc.uFogDensity, 0.0);
      gl.uniform3f(this.loc.uFogColor, 0, 0, 0);
      gl.enable(gl.DEPTH_TEST);

      const isMaze = mode === "maze3d" || mode === "maze3d_hd";
      m4.perspectiveInto(this.projMat, isMaze ? 1.12 : 0.76, this.aspect || 1.333, 0.08, 80);
      gl.uniformMatrix4fv(this.loc.uProj, false, this.projMat);

      let drawn = true;
      if (mode === "pipes3d") this.renderPipes(t, pal, dens);
      else if (mode === "maze3d") this.renderMaze(t, pal, Boolean(isHD));
      else if (mode === "maze3d_hd") this.renderMaze(t, pal, true);
      else if (mode === "flowerbox3d") this.renderFlowerBox(t, pal, dens);
      else if (mode === "flyingobjects3d") this.renderFlyingObjects(t, pal);
      else if (mode === "text3d") this.renderText3D(t, pal, clockText || "OpenGL");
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

    // 1. Authentic Win95 sspipes.scr: Fixed camera, 3 simultaneous growing pipes, mixed ball/flange/teapot joints!
    renderPipes(t, pal, density) {
      const gl = this.gl;
      const headCount = density === "low" ? 1 : density === "high" ? 5 : 3;
      const growRate = headCount === 1 ? 30.0 : headCount === 5 ? 54.0 : 42.0;
      const holdSegs = 46;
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
      const visCount = Math.min(this.pipes.length, 12 + Math.floor(cursor));
      const tipFrac = Math.min(1, cursor - Math.floor(cursor));

      // Fixed room camera per cycle — ZERO centroid chasing so pipes stay 100% stationary in 3D space!
      const aspect = this.aspect || 1.333;
      const dist = Math.max(12.2, 14.2 / Math.max(0.75, Math.min(1.25, aspect)));
      const camAngles = [0.36, -0.38, 0.24, -0.28];
      const yaw = camAngles[cycle & 3];
      const eye = this.tmpEye, target = this.tmpTarget, up = this.tmpUp;
      eye[0] = Math.sin(yaw) * dist;
      eye[1] = 2.15;
      eye[2] = Math.cos(yaw) * dist;
      target[0] = 0; target[1] = 0; target[2] = 0;
      up[0] = 0; up[1] = 1; up[2] = 0;

      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAtInto(this.viewMat, eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3f(this.loc.uLightPos, 10, 15, 14);
      gl.uniform3f(this.loc.uLight2Pos, -12, -5, 9);
      gl.uniform1f(this.loc.uUseVertColor, 0.0);
      gl.uniform1f(this.loc.uUseTex, 0.0);
      gl.uniform1f(this.loc.uChrome, 0.0);
      gl.uniform1f(this.loc.uAlpha, 1.0);
      gl.uniform1f(this.loc.uShininess, 88.0);
      gl.uniform1f(this.loc.uSpecStrength, 0.92);
      gl.uniform1f(this.loc.uAmbient, 0.26);

      // Pass 1: Cylinders — only scale tipFrac when the newest visible item itself is a pipe (never shrinks finished pipes when joints appear!)
      const lastPipeIdx = (visCount < this.pipes.length && this.pipes[visCount - 1]?.kind === "pipe") ? (visCount - 1) : -1;
      bindMeshAttribs(gl, this.loc, this.cyl);
      for (let i = 0; i < visCount; i++) {
        const it = this.pipes[i];
        if (it.kind !== "pipe") continue;
        const col = pal.pipes[it.colorIdx % pal.pipes.length];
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

      // Pass 2: Flange collar rings (Win95 Mixed joint style)
      bindMeshAttribs(gl, this.loc, this.flange);
      for (let i = 0; i < visCount; i++) {
        const it = this.pipes[i];
        if (it.kind !== "flange") continue;
        const col = pal.pipes[it.colorIdx % pal.pipes.length];
        gl.uniform3f(this.loc.uColor, col[0], col[1], col[2]);
        gl.uniformMatrix4fv(this.loc.uModel, false, it.model);
        gl.drawElements(gl.TRIANGLES, this.flange.count, this.flange.idxType, 0);
      }

      // Pass 3: Ball elbow joints
      gl.uniform1f(this.loc.uShininess, 104.0);
      bindMeshAttribs(gl, this.loc, this.sphere);
      for (let i = 0; i < visCount; i++) {
        const it = this.pipes[i];
        if (it.kind !== "ball") continue;
        const col = pal.pipes[it.colorIdx % pal.pipes.length];
        gl.uniform3f(this.loc.uColor, col[0], col[1], col[2]);
        gl.uniformMatrix4fv(this.loc.uModel, false, it.model);
        gl.drawElements(gl.TRIANGLES, this.sphere.count, this.sphere.idxType, 0);
      }

      // Pass 4: Utah Teapot Easter eggs (in pipe's own glossy material color!)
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

    // 2. Dual-mode 3D Maze:
    //    - isHD=false (`maze3d`): pixel-perfect 1995 ssmaze.scr (64x64 NEAREST, zero fog, flat GL_MODULATE)
    //    - isHD=true (`maze3d_hd`): 512x512 mipmapped+anisotropic textures, dual-light Blinn-Phong, warm corridor fog & chrome polyhedra
    renderMaze(t, pal, isHD) {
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

      if (isHD) {
        gl.uniform1f(this.loc.uFogDensity, 0.14);
        gl.uniform3f(this.loc.uFogColor, 0.06, 0.05, 0.05);
        bindAndDraw(gl, this.loc, mz.walls, this.idMat, [1, 1, 1], { tex: texSet.brick, unlitTex: false, shininess: 18, spec: 0.10, ambient: 0.44 });
        if (mz.posters) {
          bindAndDraw(gl, this.loc, mz.posters, this.idMat, [1, 1, 1], { tex: texSet.poster, unlitTex: false, shininess: 38, spec: 0.28, ambient: 0.48 });
        }
        bindAndDraw(gl, this.loc, mz.floor, this.idMat, [0.98, 0.96, 0.94], { tex: texSet.floor, unlitTex: false, shininess: 36, spec: 0.24, ambient: 0.44 });
        bindAndDraw(gl, this.loc, mz.ceiling, this.idMat, [0.96, 0.98, 1.0], { tex: texSet.ceiling, unlitTex: false, shininess: 12, spec: 0.08, ambient: 0.56 });
      } else {
        gl.uniform1f(this.loc.uFogDensity, 0.0);
        bindAndDraw(gl, this.loc, mz.walls, this.idMat, [1, 1, 1], { tex: texSet.brick, unlitTex: true });
        if (mz.posters) {
          bindAndDraw(gl, this.loc, mz.posters, this.idMat, [1, 1, 1], { tex: texSet.poster, unlitTex: true });
        }
        bindAndDraw(gl, this.loc, mz.floor, this.idMat, [0.96, 0.96, 0.96], { tex: texSet.floor, unlitTex: true });
        bindAndDraw(gl, this.loc, mz.ceiling, this.idMat, [0.94, 0.94, 0.96], { tex: texSet.ceiling, unlitTex: true });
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

      const evalFace = (u, v, ax, out, off) => {
        const [au, av, an] = ax;
        const cx0 = au[0]*u + av[0]*v + an[0];
        const cy0 = au[1]*u + av[1]*v + an[1];
        const cz0 = au[2]*u + av[2]*v + an[2];
        const r = Math.hypot(cx0, cy0, cz0) || 1;
        // At m = 0 -> disp = 0 -> 100% exact flat Cube!
        // At m > 0 -> cosine bell pushes face centers out into round petals while corners pull slightly in!
        // At m < 0 -> face centers pull deep inward while 8 cube corners jut out as sharp spikes!
        const bell = Math.cos(u * Math.PI * 0.5) * Math.cos(v * Math.PI * 0.5);
        const disp = m * (bell * 1.28 - (u*u + v*v) * 0.22);
        const k = 0.82 * (1 + disp / r);
        out[off]     = cx0 * k;
        out[off + 1] = cy0 * k;
        out[off + 2] = cz0 * k;
      };

      for (let f = 0; f < 6; f++) {
        const ax = axes[f];
        const fBase = f * vPerFace;
        for (let i = 0; i <= N; i++) {
          const u = -1 + (2 * i) / N;
          for (let j = 0; j <= N; j++) {
            const v = -1 + (2 * j) / N;
            evalFace(u, v, ax, posArr, (fBase + i * stride + j) * 3);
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

      const phase = Math.floor(t / 10.0) % 3;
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
      } else {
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
    renderText3D(t, pal, text) {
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
      const ry = Math.sin(t * 1.45) * 0.62;
      const rx = Math.sin(t * 0.92) * 0.24;
      const rz = Math.cos(t * 0.64) * 0.08;
      m4.fromEulerTranslateScaleInto(this.tmpMat, bx, by, 0, rx, ry, rz, spanScale, spanScale, spanScale);

      let curX = -totalAdv * 0.5;
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        const gx = curX + e.adv * 0.5;
        curX += e.adv;
        if (!e.mesh) continue;
        // Fast inline local X offset multiplication: tmpMat2 = tmpMat * Translate(gx, 0, 0)
        this.tmpMat2.set(this.tmpMat);
        this.tmpMat2[12] = this.tmpMat[0] * gx + this.tmpMat[12];
        this.tmpMat2[13] = this.tmpMat[1] * gx + this.tmpMat[13];
        this.tmpMat2[14] = this.tmpMat[2] * gx + this.tmpMat[14];
        bindAndDraw(gl, this.loc, e.mesh, this.tmpMat2, [0.88, 0.76, 0.44], { chrome: true, shininess: 132, spec: 1.0, ambient: 0.28 });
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
  }

  window.StarfieldWin95GL = Win95GLEngine;
})();

/* Starfield — True WebGL Blinn-Phong engine for all 5 Windows 95 OpenGL screensavers:
 *   sspipes.scr (3D Pipes), ssmaze.scr (3D Maze), ssflwbox.scr (3D FlowerBox),
 *   ss3dfo.scr (3D Flying Objects), sstext3d.scr (3D Text)
 * Zero external dependencies. Runs natively at 60fps+ with hardware Z-buffer.
 */
(function () {
  "use strict";

  // -------- Minimal Mat4 / Vec3 math --------
  const m4 = {
    identity() {
      return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
    },
    perspective(fov, aspect, near, far) {
      const f = 1 / Math.tan(fov * 0.5), nf = 1 / (near - far);
      return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, 2 * far * near * nf, 0
      ]);
    },
    lookAt(eye, center, up) {
      let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
      let l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
      let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
      l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
      return new Float32Array([
        xx, yx, zx, 0,
        xy, yy, zy, 0,
        xz, yz, zz, 0,
        -(xx*eye[0]+xy*eye[1]+xz*eye[2]),
        -(yx*eye[0]+yy*eye[1]+yz*eye[2]),
        -(zx*eye[0]+zy*eye[1]+zz*eye[2]),
        1
      ]);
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
    fromAlignY(ax, ay, az) {
      // Align local +Y axis to unit vector (ax, ay, az)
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

  // -------- Palette tints --------
  const GL_PAL = {
    ega: {
      tint: [1, 1, 1],
      mono: 0,
      pipes: [
        [0.82, 0.16, 0.16], // crimson
        [0.14, 0.72, 0.24], // emerald
        [0.16, 0.42, 0.88], // cobalt
        [0.92, 0.74, 0.14], // brass gold
        [0.72, 0.74, 0.78], // brushed steel
        [0.78, 0.22, 0.74], // magenta
        [0.14, 0.76, 0.78], // teal
        [0.86, 0.44, 0.16]  // copper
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

  // -------- Shaders --------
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
    uniform float uFogDensity;
    uniform vec3 uFogColor;
    uniform vec3 uPalTint;
    uniform float uMono;
    uniform float uChrome;
    uniform float uAlpha;
    void main() {
      vec3 N = normalize(vNorm);
      if (!gl_FrontFacing) N = -N;
      vec3 V = normalize(uCamPos - vWorldPos);
      vec3 L1 = normalize(uLightPos - vWorldPos);
      vec3 L2 = normalize(uLight2Pos - vWorldPos);

      vec3 base = mix(uColor, vCol, uUseVertColor);
      if (uUseTex > 0.5) {
        base *= texture2D(uTex, vUV).rgb;
      }

      if (uChrome > 0.5) {
        // Classic Win95 chrome/metallic environment reflection band
        vec3 R = reflect(-V, N);
        float band = 0.5 + 0.5 * sin(R.y * 5.2 + R.x * 1.4);
        float horizon = smoothstep(-0.15, 0.25, R.y);
        vec3 env = mix(vec3(0.18, 0.14, 0.10), vec3(0.95, 0.96, 1.0), horizon * 0.72 + band * 0.28);
        base = mix(base, env * mix(vec3(1.0), base, 0.45), 0.72);
      }

      float diff1 = max(dot(N, L1), 0.0);
      float diff2 = max(dot(N, L2), 0.0) * 0.42;
      vec3 H1 = normalize(L1 + V);
      float spec1 = pow(max(dot(N, H1), 0.0), uShininess) * uSpecStrength;
      vec3 H2 = normalize(L2 + V);
      float spec2 = pow(max(dot(N, H2), 0.0), uShininess * 0.7) * uSpecStrength * 0.35;
      float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.18;

      vec3 lit = base * (uAmbient + diff1 * 0.88 + diff2) + vec3(spec1 + spec2 + rim);
      if (uMono > 0.5) {
        float lum = dot(lit, vec3(0.299, 0.587, 0.114));
        lit = uPalTint * min(1.15, lum * 1.15);
      }

      if (uFogDensity > 0.0) {
        float d = length(uCamPos - vWorldPos);
        float fog = exp(-d * d * uFogDensity * uFogDensity);
        lit = mix(uFogColor, lit, clamp(fog, 0.0, 1.0));
      }
      gl_FragColor = vec4(lit, uAlpha);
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
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.uv || new Array((data.pos.length / 3) * 2).fill(0)), gl.STATIC_DRAW);

    m.col = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, m.col);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data.col || new Array(data.pos.length).fill(1)), gl.STATIC_DRAW);

    m.idx = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.idx);
    m.idxType = data.pos.length / 3 > 65535 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    if (m.idxType === gl.UNSIGNED_INT) {
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(data.indices), gl.STATIC_DRAW);
    } else {
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(data.indices), gl.STATIC_DRAW);
    }
    return m;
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
    gl.uniform1f(loc.uAmbient, opts.ambient ?? 0.22);
    gl.uniform1f(loc.uUseVertColor, opts.vertColor ? 1.0 : 0.0);
    gl.uniform1f(loc.uUseTex, opts.tex ? 1.0 : 0.0);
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
  function buildCylinder(segs = 20, r = 0.21, len = 1.0) {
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
    return { pos, norm, uv, indices };
  }

  function buildSphere(lat = 16, lon = 20, r = 0.28) {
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
    // Recognizable smooth lathe Utah teapot body + lid + spout + curved handle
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
    // Pot body + flared lid + knob
    pushLathe([
      [0.001, -0.30], [0.22, -0.30], [0.34, -0.20], [0.42, -0.02],
      [0.39, 0.16], [0.28, 0.25], [0.31, 0.28], [0.24, 0.30],
      [0.14, 0.35], [0.04, 0.36], [0.09, 0.42], [0.05, 0.46], [0.001, 0.47]
    ], 24);

    function pushTube(pts, radFn, segs = 12) {
      const base = pos.length / 3;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
        let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
        const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        // Normal in XY plane, binormal along Z
        const nx = -ty, ny = tx, nz = 0;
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
    // Spout
    const spout = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      spout.push([0.36 + t * 0.34, -0.08 + Math.sin(t * 1.45) * 0.34 + t * 0.08, 0]);
    }
    pushTube(spout, (t) => 0.115 * (1 - t * 0.52), 12);
    // Handle
    const handle = [];
    for (let i = 0; i <= 14; i++) {
      const a = -0.95 + (i / 14) * 2.15;
      handle.push([-0.34 - Math.cos(a) * 0.28, 0.04 + Math.sin(a) * 0.23, 0]);
    }
    pushTube(handle, () => 0.048, 10);

    return { pos, norm, uv, indices };
  }

  function buildTorus(R = 1.05, r = 0.36, segU = 42, segV = 22) {
    const pos = [], norm = [], uv = [], indices = [];
    for (let i = 0; i <= segU; i++) {
      const u = (i / segU) * Math.PI * 2;
      const cu = Math.cos(u), su = Math.sin(u);
      for (let j = 0; j <= segV; j++) {
        const v = (j / segV) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        pos.push((R + r * cv) * cu, (R + r * cv) * su, r * sv);
        norm.push(cv * cu, cv * su, sv);
        uv.push(i / segU, j / segV);
      }
    }
    for (let i = 0; i < segU; i++) {
      for (let j = 0; j < segV; j++) {
        const a = i * (segV + 1) + j, b = a + segV + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { pos, norm, uv, indices };
  }

  function buildTorusKnot(segs = 140, radSegs = 14) {
    const pos = [], norm = [], uv = [], indices = [];
    const p = 2, q = 3;
    const pt = (u) => {
      const r = 0.9 + 0.36 * Math.cos(q * u);
      return [r * Math.cos(p * u), r * Math.sin(p * u), 0.38 * Math.sin(q * u)];
    };
    const rTube = 0.22;
    for (let i = 0; i <= segs; i++) {
      const u = (i / segs) * Math.PI * 2;
      const c = pt(u), n = pt(u + 0.01);
      let tx = n[0]-c[0], ty = n[1]-c[1], tz = n[2]-c[2];
      let tl = Math.hypot(tx,ty,tz)||1; tx/=tl; ty/=tl; tz/=tl;
      let bx = -ty, by = tx, bz = 0;
      let bl = Math.hypot(bx,by,bz)||1; bx/=bl; by/=bl; bz/=bl;
      const nx = ty*bz-tz*by, ny = tz*bx-tx*bz, nz = tx*by-ty*bx;
      for (let j = 0; j <= radSegs; j++) {
        const v = (j / radSegs) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        const dx = nx*cv+bx*sv, dy = ny*cv+by*sv, dz = nz*cv+bz*sv;
        pos.push(c[0]+dx*rTube, c[1]+dy*rTube, c[2]+dz*rTube);
        norm.push(dx, dy, dz);
        uv.push(i / segs * 6, j / radSegs);
      }
    }
    for (let i = 0; i < segs; i++) {
      for (let j = 0; j < radSegs; j++) {
        const a = i*(radSegs+1)+j, b = a+radSegs+1;
        indices.push(a, b, a+1, b, b+1, a+1);
      }
    }
    return { pos, norm, uv, indices };
  }

  function buildOctahedron(r = 0.36) {
    const verts = [[0,r,0],[0,-r,0],[r,0,0],[-r,0,0],[0,0,r],[0,0,-r]];
    const tris = [[0,4,2],[0,3,4],[0,5,3],[0,2,5],[1,2,4],[1,4,3],[1,3,5],[1,5,2]];
    const pos = [], norm = [], indices = [];
    tris.forEach(([a,b,c], i) => {
      const va=verts[a], vb=verts[b], vc=verts[c];
      const ux=vb[0]-va[0], uy=vb[1]-va[1], uz=vb[2]-va[2];
      const wx=vc[0]-va[0], wy=vc[1]-va[1], wz=vc[2]-va[2];
      let nx=uy*wz-uz*wy, ny=uz*wx-ux*wz, nz=ux*wy-uy*wx;
      const nl=Math.hypot(nx,ny,nz)||1; nx/=nl; ny/=nl; nz/=nl;
      pos.push(...va, ...vb, ...vc);
      norm.push(nx,ny,nz, nx,ny,nz, nx,ny,nz);
      indices.push(i*3, i*3+1, i*3+2);
    });
    return { pos, norm, indices };
  }

  // -------- Procedural Textures for 3D Maze --------
  function makeTexture(gl, size, drawFn) {
    const c = document.createElement("canvas");
    c.width = size; c.height = size;
    const ctx = c.getContext("2d");
    drawFn(ctx, size);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  function buildMazeTextures(gl) {
    const brick = makeTexture(gl, 256, (ctx, S) => {
      ctx.fillStyle = "#524c48"; ctx.fillRect(0, 0, S, S);
      const r = rng(199501);
      const rows = 8, cols = 4, bh = S / rows, bw = S / cols;
      for (let row = 0; row < rows; row++) {
        const off = (row % 2) * (bw * 0.5);
        for (let col = -1; col <= cols; col++) {
          const v = r();
          const cr = Math.round(138 + v * 52);
          const cg = Math.round(52 + v * 28);
          const cb = Math.round(36 + v * 20);
          const x = col * bw + off + 3, y = row * bh + 3;
          ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
          ctx.fillRect(x, y, bw - 6, bh - 6);
          // Subtle top highlight + bottom shadow for mortar depth
          ctx.fillStyle = "rgba(255,210,180,0.14)";
          ctx.fillRect(x, y, bw - 6, 3);
          ctx.fillStyle = "rgba(0,0,0,0.28)";
          ctx.fillRect(x, y + bh - 9, bw - 6, 3);
          // Brick grit
          for (let g = 0; g < 18; g++) {
            ctx.fillStyle = r() > 0.5 ? "rgba(0,0,0,0.16)" : "rgba(255,255,255,0.08)";
            ctx.fillRect(x + r() * (bw - 8), y + r() * (bh - 8), 2 + r() * 3, 2);
          }
        }
      }
    });

    const floor = makeTexture(gl, 256, (ctx, S) => {
      ctx.fillStyle = "#3c3f44"; ctx.fillRect(0, 0, S, S);
      const r = rng(199502);
      const n = 4, ts = S / n;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const alt = (x + y) % 2 === 0;
        const base = alt ? 104 : 76;
        ctx.fillStyle = `rgb(${base},${base+2},${base+6})`;
        ctx.fillRect(x * ts + 2, y * ts + 2, ts - 4, ts - 4);
        for (let g = 0; g < 60; g++) {
          const d = Math.round((r() - 0.5) * 28);
          ctx.fillStyle = `rgba(${128+d},${128+d},${132+d},0.22)`;
          ctx.fillRect(x * ts + r() * ts, y * ts + r() * ts, 3, 3);
        }
      }
    });

    const ceiling = makeTexture(gl, 256, (ctx, S) => {
      ctx.fillStyle = "#7a7c80"; ctx.fillRect(0, 0, S, S);
      const r = rng(199503);
      ctx.strokeStyle = "#484a4e"; ctx.lineWidth = 4;
      for (let i = 0; i <= 2; i++) {
        ctx.beginPath(); ctx.moveTo(i * S/2, 0); ctx.lineTo(i * S/2, S); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * S/2); ctx.lineTo(S, i * S/2); ctx.stroke();
      }
      for (let g = 0; g < 900; g++) {
        ctx.fillStyle = r() > 0.5 ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.08)";
        ctx.fillRect(r() * S, r() * S, 2, 2);
      }
    });

    const flagTex = makeTexture(gl, 256, (ctx, S) => {
      // Classic vibrant 4-pane Win95 inspired wavy flag colors
      const colors = [["#ee3322","#44bb33"],["#2277ee","#ffcc11"]];
      for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
        ctx.fillStyle = colors[r][c];
        ctx.fillRect(c * S/2 + 6, r * S/2 + 6, S/2 - 12, S/2 - 12);
      }
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.lineWidth = 10;
      ctx.strokeRect(3, 3, S - 6, S - 6);
    });

    return { brick, floor, ceiling, flagTex };
  }

  // -------- High-Res Smooth Extruded 3D Text Builder --------
  function buildSmoothTextMesh(gl, text) {
    const label = (text || "Starfield").slice(0, 12);
    const cw = 180, ch = 44;
    const c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = "#fff";
    ctx.font = "900 32px 'Arial Black', Impact, -apple-system, Helvetica, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, cw / 2, ch / 2 + 1);

    const img = ctx.getImageData(0, 0, cw, ch).data;
    const on = (x, y) => {
      if (x < 0 || y < 0 || x >= cw || y >= ch) return false;
      return img[(y * cw + x) * 4] > 110;
    };

    const pos = [], norm = [], indices = [];
    const scale = 0.044;
    const depth = 0.34;
    let vc = 0;
    const addQuad = (a, b, cc, d, nx, ny, nz) => {
      pos.push(...a, ...b, ...cc, ...d);
      norm.push(nx,ny,nz, nx,ny,nz, nx,ny,nz, nx,ny,nz);
      indices.push(vc, vc+1, vc+2, vc, vc+2, vc+3);
      vc += 4;
    };

    // Merge contiguous horizontal runs on front & back faces for super fast crisp geometry!
    for (let y = 0; y < ch; y++) {
      const yTop = (ch * 0.5 - y) * scale;
      const yBot = (ch * 0.5 - (y + 1)) * scale;
      let runStart = -1;
      for (let x = 0; x <= cw; x++) {
        const solid = x < cw && on(x, y);
        if (solid && runStart < 0) runStart = x;
        if (!solid && runStart >= 0) {
          const x0 = (runStart - cw * 0.5) * scale;
          const x1 = (x - cw * 0.5) * scale;
          addQuad([x0,yBot,depth], [x1,yBot,depth], [x1,yTop,depth], [x0,yTop,depth], 0, 0, 1);
          addQuad([x1,yBot,-depth], [x0,yBot,-depth], [x0,yTop,-depth], [x1,yTop,-depth], 0, 0, -1);
          // Left/right extruded caps of run
          addQuad([x0,yBot,-depth], [x0,yBot,depth], [x0,yTop,depth], [x0,yTop,-depth], -1, 0, 0);
          addQuad([x1,yBot,depth], [x1,yBot,-depth], [x1,yTop,-depth], [x1,yTop,depth], 1, 0, 0);
          runStart = -1;
        }
        // Top/bottom exposed boundary runs
        if (solid) {
          const x0 = (x - cw * 0.5) * scale;
          const x1 = (x + 1 - cw * 0.5) * scale;
          if (!on(x, y - 1)) addQuad([x0,yTop,depth], [x1,yTop,depth], [x1,yTop,-depth], [x0,yTop,-depth], 0, 1, 0);
          if (!on(x, y + 1)) addQuad([x0,yBot,-depth], [x1,yBot,-depth], [x1,yBot,depth], [x0,yBot,depth], 0, -1, 0);
        }
      }
    }
    return makeMesh(gl, { pos, norm, indices });
  }

  // -------- Build Textured 3D Maze Geometry --------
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
    const fPos = [], fNorm = [], fUV = [], fIdx = [];
    const cPos = [], cNorm = [], cUV = [], cIdx = [];
    let wc = 0, fc = 0, cc = 0;

    const pushWall = (a, b, c, d, nx, ny, nz) => {
      wPos.push(...a, ...b, ...c, ...d);
      wNorm.push(nx,ny,nz, nx,ny,nz, nx,ny,nz, nx,ny,nz);
      wUV.push(0,1, 1,1, 1,0, 0,0);
      wIdx.push(wc, wc+1, wc+2, wc, wc+2, wc+3);
      wc += 4;
    };

    const H = 1.15;
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) {
      if (grid[z][x]) continue;
      // Floor
      fPos.push(x,0,z+1, x+1,0,z+1, x+1,0,z, x,0,z);
      fNorm.push(0,1,0, 0,1,0, 0,1,0, 0,1,0);
      fUV.push(0,1, 1,1, 1,0, 0,0);
      fIdx.push(fc, fc+1, fc+2, fc, fc+2, fc+3); fc += 4;
      // Ceiling
      cPos.push(x,H,z, x+1,H,z, x+1,H,z+1, x,H,z+1);
      cNorm.push(0,-1,0, 0,-1,0, 0,-1,0, 0,-1,0);
      cUV.push(0,0, 1,0, 1,1, 0,1);
      cIdx.push(cc, cc+1, cc+2, cc, cc+2, cc+3); cc += 4;
      // Walls where neighbor is solid
      if (z > 0 && grid[z-1][x]) pushWall([x,0,z],[x+1,0,z],[x+1,H,z],[x,H,z], 0,0,1);
      if (z < N-1 && grid[z+1][x]) pushWall([x+1,0,z+1],[x,0,z+1],[x,H,z+1],[x+1,H,z+1], 0,0,-1);
      if (x > 0 && grid[z][x-1]) pushWall([x,0,z+1],[x,0,z],[x,H,z],[x,H,z+1], 1,0,0);
      if (x < N-1 && grid[z][x+1]) pushWall([x+1,0,z],[x+1,0,z+1],[x+1,H,z+1],[x+1,H,z], -1,0,0);
    }

    // Wall-following autonomous tour
    const dirs = [[1,0],[0,1],[-1,0],[0,-1]];
    let tx = 1, ty = 1, td = 0;
    const tour = [];
    for (let i = 0; i < 320; i++) {
      tour.push({ x: tx + 0.5, z: ty + 0.5, dx: dirs[td][0], dz: dirs[td][1] });
      for (const cand of [(td + 1) % 4, td, (td + 3) % 4, (td + 2) % 4]) {
        const nx = tx + dirs[cand][0], nz = ty + dirs[cand][1];
        if (nx >= 0 && nz >= 0 && nx < N && nz < N && !grid[nz][nx]) { td = cand; break; }
      }
      tx += dirs[td][0]; ty += dirs[td][1];
    }

    // Place spinning floating gravity-flip polyhedra visibly down the corridors
    const markers = [3, 7, 13, 21, 32, 46, 62, 82].map((i) => tour[i]).filter(Boolean).map((p, i) => ({ x: p.x, z: p.z, idx: i }));

    return {
      walls: makeMesh(gl, { pos: wPos, norm: wNorm, uv: wUV, indices: wIdx }),
      floor: makeMesh(gl, { pos: fPos, norm: fNorm, uv: fUV, indices: fIdx }),
      ceiling: makeMesh(gl, { pos: cPos, norm: cNorm, uv: cUV, indices: cIdx }),
      tour,
      markers
    };
  }

  // -------- Precomputed 3D Pipes Full-Room Network --------
  function generatePipeNetwork(seed) {
    const r = rng(seed);
    const GX = 13, GY = 9, GZ = 11;
    const occ = new Set();
    const key = (x, y, z) => (z * GY + y) * GX + x;
    const world = (x, y, z) => [(x - (GX - 1) * 0.5) * 0.85, (y - (GY - 1) * 0.5) * 0.85, (z - (GZ - 1) * 0.5) * 0.85];
    const dirs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    const items = [];
    let teapots = 0;

    for (let run = 0; run < 9; run++) {
      // Start the first run near the center of the room so the viewport fills immediately
      let cx = run === 0 ? Math.floor(GX * 0.5) : Math.floor(r() * GX);
      let cy = run === 0 ? Math.floor(GY * 0.5) : Math.floor(r() * GY);
      let cz = run === 0 ? Math.floor(GZ * 0.5) : Math.floor(r() * GZ);
      let tries = 0;
      while (occ.has(key(cx, cy, cz)) && tries++ < 60) {
        cx = Math.floor(r() * GX); cy = Math.floor(r() * GY); cz = Math.floor(r() * GZ);
      }
      if (occ.has(key(cx, cy, cz))) continue;
      occ.add(key(cx, cy, cz));
      let dir = Math.floor(r() * 6);
      const colorIdx = run % 8;
      if (run === 0) items.push({ kind: "ball", pos: world(cx, cy, cz), colorIdx, model: m4.translate(...world(cx, cy, cz)) });
      else items.push({ kind: "ball", pos: world(cx, cy, cz), colorIdx, model: m4.translate(...world(cx, cy, cz)) });

      for (let step = 0; step < 36; step++) {
        const wantStraight = r() < 0.64;
        const opts = [];
        if (wantStraight) opts.push(dir);
        for (let c = 0; c < 6; c++) if (c !== dir && c !== (dir ^ 1)) opts.push(c);
        if (!wantStraight) opts.push(dir);
        for (let i = opts.length - 1; i > 1; i--) {
          const j = 1 + Math.floor(r() * i);
          [opts[i], opts[j]] = [opts[j], opts[i]];
        }
        let moved = false;
        for (const c of opts) {
          const [dx, dy, dz] = dirs[c];
          const nx = cx + dx, ny = cy + dy, nz = cz + dz;
          if (nx >= 0 && nx < GX && ny >= 0 && ny < GY && nz >= 0 && nz < GZ && !occ.has(key(nx, ny, nz))) {
            if (step > 0 && c !== dir) {
              const isPot = teapots < 3 && r() < 0.10;
              if (isPot) teapots++;
              const wp = world(cx, cy, cz);
              const rot = r() * Math.PI * 2;
              items.push({
                kind: isPot ? "teapot" : "ball",
                pos: wp,
                colorIdx,
                rot,
                model: m4.translate(wp[0], wp[1], wp[2])
              });
            }
            const a = world(cx, cy, cz), b = world(nx, ny, nz);
            const align = m4.fromAlignY(dirs[c][0], dirs[c][1], dirs[c][2]);
            items.push({
              kind: "pipe",
              a, b, dir: dirs[c], colorIdx,
              baseModel: m4.mul(m4.translate(a[0], a[1], a[2]), align)
            });
            occ.add(key(nx, ny, nz));
            cx = nx; cy = ny; cz = nz; dir = c;
            moved = true;
            break;
          }
        }
        if (!moved) break;
      }
      const endPos = world(cx, cy, cz);
      items.push({ kind: "ball", pos: endPos, colorIdx, model: m4.translate(endPos[0], endPos[1], endPos[2]) });
    }
    return items;
  }

  // -------- Controller Class --------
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
        uUseTex: getU("uUseTex"), uTex: getU("uTex"),
        uFogDensity: getU("uFogDensity"), uFogColor: getU("uFogColor"),
        uPalTint: getU("uPalTint"), uMono: getU("uMono"),
        uChrome: getU("uChrome"), uAlpha: getU("uAlpha")
      };

      this.cyl = makeMesh(gl, buildCylinder(20, 0.175, 0.85));
      this.sphere = makeMesh(gl, buildSphere(14, 20, 0.25));
      this.teapot = makeMesh(gl, buildTeapot());
      this.torus = makeMesh(gl, buildTorus(1.15, 0.38, 42, 22));
      this.knot = makeMesh(gl, buildTorusKnot(128, 14));
      this.octa = makeMesh(gl, buildOctahedron(0.32));
      this.tex = buildMazeTextures(gl);
      this.maze = buildMazeWorld(gl);

      this.pipeSeedIdx = 0;
      this.pipes = generatePipeNetwork(0x3D919E57);
      this.textCacheKey = "";
      this.textMesh = null;

      // Dynamic buffers & preallocated typed scratch arrays (zero GC churn per frame)
      this.dynPos = gl.createBuffer();
      this.dynNorm = gl.createBuffer();
      this.dynUV = gl.createBuffer();
      this.dynCol = gl.createBuffer();
      this.dynIdx = gl.createBuffer();
      this.tmpMat = new Float32Array(16);
      this.tmpMat2 = new Float32Array(16);
      this.tmpCenter = new Float32Array(3);
      this.tmpCam = new Float32Array(3);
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

    render(mode, elapsed, palKey, clockText) {
      const gl = this.gl;
      if (!gl) return false;
      const pal = GL_PAL[palKey] || GL_PAL.ega;
      const t = elapsed * 0.42;

      gl.useProgram(this.prog);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3fv(this.loc.uPalTint, pal.tint);
      gl.uniform1f(this.loc.uMono, pal.mono);
      gl.uniform1f(this.loc.uFogDensity, 0.0);
      gl.uniform3fv(this.loc.uFogColor, [0, 0, 0]);
      gl.enable(gl.DEPTH_TEST);

      const proj = m4.perspective(mode === "maze3d" ? 1.05 : 0.78, this.aspect || 1.6, 0.1, 80);
      gl.uniformMatrix4fv(this.loc.uProj, false, proj);

      if (mode === "pipes3d") this.renderPipes(t, pal);
      else if (mode === "maze3d") this.renderMaze(t, pal);
      else if (mode === "flowerbox3d") this.renderFlowerBox(t, pal);
      else if (mode === "flyingobjects3d") this.renderFlyingObjects(t, pal);
      else if (mode === "text3d") this.renderText3D(t, pal, clockText || "Starfield");
      else return false;
      return true;
    }

    renderPipes(t, pal) {
      const gl = this.gl;
      const total = this.pipes.length;
      const prefill = Math.min(total, 115);
      const span = Math.max(20, total - prefill);
      const growRate = 28.0; // brisk authentic Win95 pipe build rate
      const period = span + 32;
      const cycle = Math.floor((t * growRate) / period);
      if (cycle !== this.pipeSeedIdx) {
        this.pipeSeedIdx = cycle;
        this.pipes = generatePipeNetwork(0x3D919E57 + cycle * 9173);
      }
      const cursor = (t * growRate) % period;
      const visCount = Math.min(this.pipes.length, prefill + Math.max(1, Math.floor(cursor)));
      const tipFrac = Math.min(1, cursor - Math.floor(cursor));

      // Center on visible pipe centroid so visual mass stays centered in frame
      let sumX = 0, sumY = 0, sumZ = 0, nPts = 0;
      for (let i = 0; i < visCount; i++) {
        const it = this.pipes[i];
        if (it.kind === "pipe") {
          sumX += it.a[0] + it.b[0]; sumY += it.a[1] + it.b[1]; sumZ += it.a[2] + it.b[2];
          nPts += 2;
        } else {
          sumX += it.pos[0]; sumY += it.pos[1]; sumZ += it.pos[2];
          nPts += 1;
        }
      }

      // Authentic Win95 sspipes.scr: fixed slightly angled camera looking straight into the room
      const aspect = this.aspect || 1.6;
      const dist = Math.max(11.6, 13.0 / Math.max(0.7, Math.min(1.15, aspect)));
      const camYaw = 0.44;
      const c = this.tmpCenter;
      if (nPts > 0) {
        c[0] = sumX / nPts;
        c[1] = sumY / nPts;
        c[2] = sumZ / nPts;
      } else {
        c[0] = 0; c[1] = 0; c[2] = 0;
      }
      const cam = this.tmpCam;
      cam[0] = c[0] + Math.sin(camYaw) * dist;
      cam[1] = c[1] + 2.6;
      cam[2] = c[2] + Math.cos(camYaw) * dist;

      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAt(cam, c, [0, 1, 0]));
      gl.uniform3fv(this.loc.uCamPos, cam);
      gl.uniform3f(this.loc.uLightPos, 9, 13, 12);
      gl.uniform3f(this.loc.uLight2Pos, -10, -3, 8);
      gl.uniform1f(this.loc.uFogDensity, 0.020);
      gl.uniform1f(this.loc.uUseVertColor, 0.0);
      gl.uniform1f(this.loc.uUseTex, 0.0);
      gl.uniform1f(this.loc.uAlpha, 1.0);

      // Pass 1: Pipes (single attribute bind for ALL cylinder segments!)
      gl.uniform1f(this.loc.uChrome, 0.0);
      gl.uniform1f(this.loc.uShininess, 96.0);
      gl.uniform1f(this.loc.uSpecStrength, 0.94);
      gl.uniform1f(this.loc.uAmbient, 0.28);
      bindMeshAttribs(gl, this.loc, this.cyl);
      for (let i = 0; i < visCount; i++) {
        const it = this.pipes[i];
        if (it.kind !== "pipe") continue;
        const col = pal.pipes[it.colorIdx % pal.pipes.length];
        gl.uniform3f(this.loc.uColor, col[0], col[1], col[2]);
        if (i === visCount - 1) {
          this.tmpScale[5] = Math.max(0.08, tipFrac);
          m4.mulInto(this.tmpMat, it.baseModel, this.tmpScale);
          gl.uniformMatrix4fv(this.loc.uModel, false, this.tmpMat);
        } else {
          gl.uniformMatrix4fv(this.loc.uModel, false, it.baseModel);
        }
        gl.drawElements(gl.TRIANGLES, this.cyl.count, this.cyl.idxType, 0);
      }

      // Pass 2: Spherical elbow joints (single attribute bind!)
      gl.uniform1f(this.loc.uShininess, 108.0);
      bindMeshAttribs(gl, this.loc, this.sphere);
      for (let i = 0; i < visCount; i++) {
        const it = this.pipes[i];
        if (it.kind !== "ball") continue;
        const col = pal.pipes[it.colorIdx % pal.pipes.length];
        gl.uniform3f(this.loc.uColor, col[0], col[1], col[2]);
        gl.uniformMatrix4fv(this.loc.uModel, false, it.model);
        gl.drawElements(gl.TRIANGLES, this.sphere.count, this.sphere.idxType, 0);
      }

      // Pass 3: Classic chrome Utah teapot Easter eggs (single attribute bind!)
      gl.uniform1f(this.loc.uChrome, 1.0);
      gl.uniform1f(this.loc.uShininess, 128.0);
      gl.uniform1f(this.loc.uSpecStrength, 1.0);
      bindMeshAttribs(gl, this.loc, this.teapot);
      for (let i = 0; i < visCount; i++) {
        const it = this.pipes[i];
        if (it.kind !== "teapot") continue;
        const col = pal.pipes[it.colorIdx % pal.pipes.length];
        gl.uniform3f(this.loc.uColor, col[0], col[1], col[2]);
        const ry = m4.rotY(it.rot + t * 0.4);
        this.tmpScale[0] = 0.95; this.tmpScale[5] = 0.95; this.tmpScale[10] = 0.95;
        m4.mulInto(this.tmpMat2, ry, this.tmpScale);
        m4.mulInto(this.tmpMat, it.model, this.tmpMat2);
        this.tmpScale[0] = 1; this.tmpScale[5] = 1; this.tmpScale[10] = 1;
        gl.uniformMatrix4fv(this.loc.uModel, false, this.tmpMat);
        gl.drawElements(gl.TRIANGLES, this.teapot.count, this.teapot.idxType, 0);
      }
    }

    renderMaze(t, pal) {
      const gl = this.gl;
      const tour = this.maze.tour;
      const sp = (t * 2.15) % tour.length;
      const i0 = Math.floor(sp), fr = sp - i0;
      const p0 = tour[i0], p1 = tour[(i0 + 1) % tour.length];
      const cx = p0.x + (p1.x - p0.x) * fr;
      const cz = p0.z + (p1.z - p0.z) * fr;

      let a0 = Math.atan2(p0.dz, p0.dx), a1 = Math.atan2(p1.dz, p1.dx);
      let da = a1 - a0;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      const ang = a0 + da * fr;

      // Subtle classic Win95 gravity flip every ~32 seconds
      const rollPhase = Math.sin(t * 0.22);
      const roll = rollPhase > 0.78 ? Math.PI * Math.min(1, (rollPhase - 0.78) * 6.5) : 0;
      const bob = Math.sin(t * 14.0) * 0.014;
      const eye = [cx, 0.56 + bob, cz];
      const target = [cx + Math.cos(ang), 0.56 + bob, cz + Math.sin(ang)];
      const up = [Math.sin(roll) * -Math.sin(ang), Math.cos(roll), Math.sin(roll) * Math.cos(ang)];

      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAt(eye, target, up));
      gl.uniform3fv(this.loc.uCamPos, eye);
      gl.uniform3fv(this.loc.uLightPos, [cx + Math.cos(ang) * 0.4, 0.92, cz + Math.sin(ang) * 0.4]);
      gl.uniform3fv(this.loc.uLight2Pos, [cx, 0.2, cz]);
      gl.uniform1f(this.loc.uFogDensity, 0.21);
      gl.uniform3fv(this.loc.uFogColor, pal.mono ? [0, 0, 0] : [0.06, 0.05, 0.06]);

      const id = m4.identity();
      bindAndDraw(gl, this.loc, this.maze.walls, id, [1, 1, 1], { tex: this.tex.brick, shininess: 14, spec: 0.08, ambient: 0.52 });
      bindAndDraw(gl, this.loc, this.maze.floor, id, [1, 1, 1], { tex: this.tex.floor, shininess: 18, spec: 0.14, ambient: 0.48 });
      bindAndDraw(gl, this.loc, this.maze.ceiling, id, [1, 1, 1], { tex: this.tex.ceiling, shininess: 8, spec: 0.04, ambient: 0.44 });

      // Rotating floating polyhedra (Win95 gravity-flip markers)
      for (const mk of this.maze.markers) {
        const M = m4.mul(m4.translate(mk.x, 0.52 + Math.sin(t * 4 + mk.idx) * 0.06, mk.z), m4.mul(m4.rotY(t * 3.8 + mk.idx), m4.rotX(t * 2.1)));
        bindAndDraw(gl, this.loc, this.octa, M, [0.85, 0.9, 1.0], { shininess: 120, spec: 1.0, ambient: 0.35, chrome: true });
      }
    }

    renderFlowerBox(t, pal) {
      const gl = this.gl;
      const aspect = this.aspect || 1.6;
      const bx = Math.sin(t * 0.62) * (1.85 * aspect * 0.65);
      const by = Math.cos(t * 0.49) * 1.15;
      const camZ = Math.max(6.2, 8.2 / Math.max(0.55, Math.min(1.4, aspect)));
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAt([0, 0, camZ], [0, 0, 0], [0, 1, 0]));
      gl.uniform3fv(this.loc.uCamPos, [0, 0, camZ]);
      gl.uniform3fv(this.loc.uLightPos, [6, 8, 9]);
      gl.uniform3fv(this.loc.uLight2Pos, [-7, -5, 5]);

      const N = 14;
      const morph = 0.5 + 0.5 * Math.sin(t * 1.9);
      const style = Math.sin(t * 0.72);
      const axes = [
        [[1,0,0],[0,1,0],[0,0,1],[0.95,0.22,0.22]],
        [[-1,0,0],[0,1,0],[0,0,-1],[0.20,0.88,0.34]],
        [[0,0,-1],[0,1,0],[1,0,0],[0.24,0.52,1.0]],
        [[0,0,1],[0,1,0],[-1,0,0],[0.98,0.88,0.20]],
        [[1,0,0],[0,0,-1],[0,1,0],[0.96,0.32,0.92]],
        [[1,0,0],[0,0,1],[0,-1,0],[0.22,0.92,0.96]]
      ];
      const pos = [], norm = [], col = [], idx = [];
      const evalPt = (u, v, ax) => {
        const [au, av, an] = ax;
        const bx0 = au[0]*u + av[0]*v + an[0];
        const by0 = au[1]*u + av[1]*v + an[1];
        const bz0 = au[2]*u + av[2]*v + an[2];
        const r = Math.hypot(bx0, by0, bz0) || 1;
        const petal = 0.72 + morph * (0.68 * Math.cos(u * Math.PI) * Math.cos(v * Math.PI) - 0.14);
        const swell = (1 / r) * (style > 0 ? 1.15 : 0.76) * (0.65 + petal * 0.58);
        return [bx0 * swell, by0 * swell, bz0 * swell];
      };
      let vc = 0;
      for (const ax of axes) {
        const c = ax[3];
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
          const u0 = -1 + 2 * i / N, u1 = -1 + 2 * (i + 1) / N;
          const v0 = -1 + 2 * j / N, v1 = -1 + 2 * (j + 1) / N;
          const p0 = evalPt(u0,v0,ax), p1 = evalPt(u1,v0,ax), p2 = evalPt(u1,v1,ax), p3 = evalPt(u0,v1,ax);
          const ux=p1[0]-p0[0], uy=p1[1]-p0[1], uz=p1[2]-p0[2];
          const wx=p3[0]-p0[0], wy=p3[1]-p0[1], wz=p3[2]-p0[2];
          let nx=uy*wz-uz*wy, ny=uz*wx-ux*wz, nz=ux*wy-uy*wx;
          const nl=Math.hypot(nx,ny,nz)||1; nx/=nl; ny/=nl; nz/=nl;
          pos.push(...p0, ...p1, ...p2, ...p3);
          norm.push(nx,ny,nz, nx,ny,nz, nx,ny,nz, nx,ny,nz);
          col.push(...c, ...c, ...c, ...c);
          idx.push(vc, vc+1, vc+2, vc, vc+2, vc+3);
          vc += 4;
        }
      }
      this.drawDynamic(pos, norm, col, null, idx,
        m4.mul(m4.translate(bx, by, 0), m4.mul(m4.rotY(t * 1.4), m4.rotX(t * 1.1))),
        [1,1,1], { vertColor: true, shininess: 96, spec: 0.9, ambient: 0.22 });
    }

    renderFlyingObjects(t, pal) {
      const gl = this.gl;
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAt([0, 0, 5.2], [0, 0, 0], [0, 1, 0]));
      gl.uniform3fv(this.loc.uCamPos, [0, 0, 5.2]);
      gl.uniform3fv(this.loc.uLightPos, [6, 8, 8]);
      gl.uniform3fv(this.loc.uLight2Pos, [-6, -5, 4]);

      const phase = Math.floor(t / 7.5) % 3;
      if (phase === 0) {
        // Textured rippling Windows 95 style waving flag
        const cols = 26, rows = 18;
        const pos = [], norm = [], uv = [], idx = [];
        const pt = (i, j) => {
          const u = i / cols, v = j / rows;
          const x = (u - 0.5) * 3.4, y = (0.5 - v) * 2.4;
          const z = Math.sin(u * 5.2 - t * 6.5) * (0.28 + u * 0.22) + Math.cos(v * 3.1 - t * 3.2) * 0.08;
          return [x, y, z];
        };
        for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
          const p = pt(i, j), px = pt(i + 1, j), py = pt(i, j + 1);
          const ux=px[0]-p[0], uy=px[1]-p[1], uz=px[2]-p[2];
          const wx=py[0]-p[0], wy=py[1]-p[1], wz=py[2]-p[2];
          let nx=uy*wz-uz*wy, ny=uz*wx-ux*wz, nz=ux*wy-uy*wx;
          const nl=Math.hypot(nx,ny,nz)||1;
          pos.push(...p); norm.push(nx/nl, ny/nl, nz/nl); uv.push(i/cols, j/rows);
        }
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          const a = j*(cols+1)+i, b = a+cols+1;
          idx.push(a, b, a+1, b, b+1, a+1);
        }
        const M = m4.mul(m4.rotY(Math.sin(t * 0.9) * 0.55), m4.rotX(Math.cos(t * 0.7) * 0.25));
        this.drawDynamic(pos, norm, null, uv, idx, M, [1,1,1], { tex: this.tex.flagTex, shininess: 68, spec: 0.7, ambient: 0.28 });
      } else if (phase === 1) {
        // Metallic chrome torus knot
        const M = m4.mul(m4.rotY(t * 1.1), m4.mul(m4.rotX(t * 0.8), m4.scale(1.15, 1.15, 1.15)));
        bindAndDraw(gl, this.loc, this.knot, M, [0.82, 0.88, 1.0], { chrome: true, shininess: 140, spec: 1.0, ambient: 0.28 });
      } else {
        // Polished gold torus + orbiting chrome Utah teapot
        const M1 = m4.mul(m4.translate(-0.75, 0, 0), m4.mul(m4.rotY(t * 1.3), m4.rotX(t * 0.9)));
        const M2 = m4.mul(m4.translate(1.25, Math.sin(t * 2.2) * 0.35, 0.2), m4.mul(m4.rotY(-t * 1.1), m4.scale(1.4, 1.4, 1.4)));
        bindAndDraw(gl, this.loc, this.torus, M1, [0.95, 0.76, 0.22], { chrome: true, shininess: 128, spec: 1.0, ambient: 0.25 });
        bindAndDraw(gl, this.loc, this.teapot, M2, [0.85, 0.90, 0.98], { chrome: true, shininess: 140, spec: 1.0, ambient: 0.25 });
      }
    }

    renderText3D(t, pal, text) {
      const gl = this.gl;
      if (text !== this.textCacheKey || !this.textMesh) {
        this.textCacheKey = text;
        this.textMesh = buildSmoothTextMesh(gl, text);
      }
      const aspect = this.aspect || 1.6;
      const camZ = Math.max(7.2, 9.8 / Math.max(0.5, Math.min(1.4, aspect)));
      gl.uniformMatrix4fv(this.loc.uView, false, m4.lookAt([0, 0, camZ], [0, 0, 0], [0, 1, 0]));
      gl.uniform3fv(this.loc.uCamPos, [0, 0, camZ]);
      gl.uniform3fv(this.loc.uLightPos, [6, 7, 10]);
      gl.uniform3fv(this.loc.uLight2Pos, [-7, -4, 5]);
      // Classic Win95 "See-Saw" readable swing with chrome metallic sheen
      const M = m4.mul(m4.rotY(Math.sin(t * 1.15) * 0.56), m4.mul(m4.rotX(Math.sin(t * 0.75) * 0.24), m4.rotZ(Math.cos(t * 0.5) * 0.05)));
      bindAndDraw(gl, this.loc, this.textMesh, M, [0.92, 0.78, 0.42], { chrome: true, shininess: 140, spec: 1.0, ambient: 0.30 });
    }

    drawDynamic(pos, norm, col, uv, idx, model, color, opts) {
      const gl = this.gl;
      gl.uniformMatrix4fv(this.loc.uModel, false, model);
      gl.uniform3fv(this.loc.uColor, color);
      gl.uniform1f(this.loc.uShininess, opts.shininess ?? 64);
      gl.uniform1f(this.loc.uSpecStrength, opts.spec ?? 0.7);
      gl.uniform1f(this.loc.uAmbient, opts.ambient ?? 0.24);
      gl.uniform1f(this.loc.uUseVertColor, opts.vertColor ? 1.0 : 0.0);
      gl.uniform1f(this.loc.uUseTex, opts.tex ? 1.0 : 0.0);
      gl.uniform1f(this.loc.uChrome, opts.chrome ? 1.0 : 0.0);
      gl.uniform1f(this.loc.uAlpha, opts.alpha ?? 1.0);
      if (opts.tex) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, opts.tex);
        gl.uniform1i(this.loc.uTex, 0);
      }

      const vCount = pos.length / 3;
      const needPos = pos.length;
      const needUV = vCount * 2;
      if (!this._dynPosArr || this._dynPosArr.length < needPos) {
        this._dynPosArr = new Float32Array(needPos);
        this._dynNormArr = new Float32Array(needPos);
        this._dynColArr = new Float32Array(needPos);
        this._dynColArr.fill(1);
        this._dynUVArr = new Float32Array(needUV);
      }
      if (!this._dynIdxArr || this._dynIdxArr.length < idx.length) {
        this._dynIdxArr = new Uint16Array(idx.length);
      }
      this._dynPosArr.set(pos);
      this._dynNormArr.set(norm);
      if (uv) this._dynUVArr.set(uv);
      if (col) this._dynColArr.set(col);
      this._dynIdxArr.set(idx);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynPos);
      gl.bufferData(gl.ARRAY_BUFFER, this._dynPosArr.subarray(0, needPos), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aPos);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynNorm);
      gl.bufferData(gl.ARRAY_BUFFER, this._dynNormArr.subarray(0, needPos), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aNorm);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynUV);
      gl.bufferData(gl.ARRAY_BUFFER, this._dynUVArr.subarray(0, needUV), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(this.loc.aUV, 2, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aUV);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.dynCol);
      gl.bufferData(gl.ARRAY_BUFFER, this._dynColArr.subarray(0, needPos), gl.DYNAMIC_DRAW);
      gl.vertexAttribPointer(this.loc.aCol, 3, gl.FLOAT, false, 0, 0);
      gl.enableVertexAttribArray(this.loc.aCol);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.dynIdx);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this._dynIdxArr.subarray(0, idx.length), gl.DYNAMIC_DRAW);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    }
  }

  window.StarfieldWin95GL = Win95GLEngine;
})();

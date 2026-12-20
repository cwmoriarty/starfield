/* StarfieldTV — 5 Win95 OpenGL 3D + 50 Classic 1991–1998 screensaver renderers */
(function () {
  "use strict";

  const LIST = [
    // Win95 OpenGL 3D (5)
    { id: "pipes3d", label: "3D Pipes", pack: "Win95 3D" },
    { id: "maze3d", label: "3D Maze", pack: "Win95 3D" },
    { id: "flowerbox3d", label: "3D FlowerBox", pack: "Win95 3D" },
    { id: "flyingobjects3d", label: "3D Flying Objects", pack: "Win95 3D" },
    { id: "text3d", label: "3D Text", pack: "Win95 3D" },
    // 1991–1998 Classics (50)
    { id: "bezier", label: "Bézier", pack: "90s Classics" },
    { id: "marquee", label: "Marquee", pack: "90s Classics" },
    { id: "fishtank", label: "Fish Tank", pack: "90s Classics" },
    { id: "moire", label: "Moiré", pack: "90s Classics" },
    { id: "kaleidoscope", label: "Kaleidoscope", pack: "90s Classics" },
    { id: "life", label: "Game of Life", pack: "90s Classics" },
    { id: "plasma", label: "Plasma", pack: "90s Classics" },
    { id: "fireworks", label: "Fireworks", pack: "90s Classics" },
    { id: "tunnel3d", label: "3D Tunnel", pack: "90s Classics" },
    { id: "lissajous", label: "Lissajous", pack: "90s Classics" },
    { id: "fire", label: "Fire", pack: "90s Classics" },
    { id: "rain", label: "Rain", pack: "90s Classics" },
    { id: "snowfall", label: "Snowfall", pack: "90s Classics" },
    { id: "lightning", label: "Lightning", pack: "90s Classics" },
    { id: "spirograph", label: "Spirograph", pack: "90s Classics" },
    { id: "radar", label: "Radar", pack: "90s Classics" },
    { id: "bouncingclock", label: "Bouncing Clock", pack: "90s Classics" },
    { id: "rasterbars", label: "Raster Bars", pack: "90s Classics" },
    { id: "ribbons", label: "Ribbons", pack: "90s Classics" },
    { id: "spiral", label: "Spiral", pack: "90s Classics" },
    { id: "swirl", label: "Swirl", pack: "90s Classics" },
    { id: "waves", label: "Waves", pack: "90s Classics" },
    { id: "checkerboard", label: "Checkerboard", pack: "90s Classics" },
    { id: "gridflight", label: "Grid Flight", pack: "90s Classics" },
    { id: "starburst", label: "Starburst", pack: "90s Classics" },
    { id: "metaballs", label: "Metaballs", pack: "90s Classics" },
    { id: "julia", label: "Julia", pack: "90s Classics" },
    { id: "mandelbrot", label: "Mandelbrot", pack: "90s Classics" },
    { id: "sierpinski", label: "Sierpinski", pack: "90s Classics" },
    { id: "dragoncurve", label: "Dragon Curve", pack: "90s Classics" },
    { id: "fractaltree", label: "Fractal Tree", pack: "90s Classics" },
    { id: "kochsnowflake", label: "Koch Snowflake", pack: "90s Classics" },
    { id: "hopalong", label: "Hopalong", pack: "90s Classics" },
    { id: "lorenz", label: "Lorenz", pack: "90s Classics" },
    { id: "rossler", label: "Rössler", pack: "90s Classics" },
    { id: "harmonograph", label: "Harmonograph", pack: "90s Classics" },
    { id: "pendulumwave", label: "Pendulum Wave", pack: "90s Classics" },
    { id: "orbits", label: "Orbits", pack: "90s Classics" },
    { id: "helix", label: "Helix", pack: "90s Classics" },
    { id: "cubefield", label: "Cube Field", pack: "90s Classics" },
    { id: "cityskyline", label: "City Skyline", pack: "90s Classics" },
    { id: "raindropsglass", label: "Window Rain", pack: "90s Classics" },
    { id: "bounceball", label: "Bounce Ball", pack: "90s Classics" },
    { id: "breakout", label: "Breakout", pack: "90s Classics" },
    { id: "pong", label: "Pong", pack: "90s Classics" },
    { id: "snake", label: "Snake", pack: "90s Classics" },
    { id: "langtonsant", label: "Langton's Ant", pack: "90s Classics" },
    { id: "circuit", label: "Circuit", pack: "90s Classics" },
    { id: "sonar", label: "Sonar", pack: "90s Classics" },
    { id: "tvstatic", label: "TV Static", pack: "90s Classics" }
  ];

  const ACCENTS = {
    ega: [[64,234,245],[245,82,76],[76,240,102],[250,230,71],[242,92,242],[107,158,255]],
    amber: [[255,199,56],[224,138,15],[255,224,117],[189,107,10],[245,168,36],[148,82,5]],
    phosphor: [[102,255,115],[46,199,66],[179,255,184],[26,148,46],[71,230,92],[20,107,31]],
    mono: [[255,255,255],[209,209,209],[173,173,173],[235,235,235],[138,138,138],[194,194,194]]
  };

  function shaded(palKey, idx, intensity, alpha) {
    const arr = ACCENTS[palKey] || ACCENTS.ega;
    const b = arr[((idx % arr.length) + arr.length) % arr.length];
    const k = Math.max(0.14, Math.min(1.15, intensity));
    const r = Math.min(255, Math.max(0, Math.round(b[0] * k)));
    const g = Math.min(255, Math.max(0, Math.round(b[1] * k)));
    const bl = Math.min(255, Math.max(0, Math.round(b[2] * k)));
    return alpha === undefined ? `rgb(${r},${g},${bl})` : `rgba(${r},${g},${bl},${alpha})`;
  }

  function mix(a, b, f) {
    return `rgb(${Math.round(a[0]+(b[0]-a[0])*f)},${Math.round(a[1]+(b[1]-a[1])*f)},${Math.round(a[2]+(b[2]-a[2])*f)})`;
  }

  function ramp(palKey, t) {
    const v = Math.max(0, Math.min(1, t));
    if (palKey === "ega") {
      if (v < 0.25) return mix([5,5,64],[0,115,230], v*4);
      if (v < 0.5) return mix([0,115,230],[38,235,190], (v-0.25)*4);
      if (v < 0.75) return mix([38,235,190],[255,184,38], (v-0.5)*4);
      return mix([255,184,38],[255,254,242], (v-0.75)*4);
    }
    if (palKey === "amber") return mix([36,15,0],[255,224,122], v*v*0.35 + v*0.65);
    if (palKey === "phosphor") return mix([3,26,5],[199,255,204], v*v*0.35 + v*0.65);
    const g = Math.round((0.06 + v * 0.94) * 255);
    return `rgb(${g},${g},${g})`;
  }

  function tri(v) {
    const m = ((v % 2) + 2) % 2;
    return m <= 1 ? m : 2 - m;
  }

  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  // 3D helpers
  const v3 = (x,y,z) => ({x,y,z});
  const vSub = (a,b) => ({x:a.x-b.x,y:a.y-b.y,z:a.z-b.z});
  const vAdd = (a,b) => ({x:a.x+b.x,y:a.y+b.y,z:a.z+b.z});
  const vMul = (a,s) => ({x:a.x*s,y:a.y*s,z:a.z*s});
  const vDot = (a,b) => a.x*b.x+a.y*b.y+a.z*b.z;
  const vCross = (a,b) => ({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x});
  const vNorm = (a) => { const l = Math.hypot(a.x,a.y,a.z)||1; return {x:a.x/l,y:a.y/l,z:a.z/l}; };
  const vRot = (v,rx,ry,rz) => {
    const cx=Math.cos(rx),sx=Math.sin(rx),y1=v.y*cx-v.z*sx,z1=v.y*sx+v.z*cx;
    const cy=Math.cos(ry),sy=Math.sin(ry),x2=v.x*cy+z1*sy,z2=-v.x*sy+z1*cy;
    const cz=Math.cos(rz),sz=Math.sin(rz);
    return {x:x2*cz-y1*sz,y:x2*sz+y1*cz,z:z2};
  };
  const KEY_L = vNorm(v3(-0.45,-0.62,-0.64));
  const proj = (v,cx,cy,f,camZ) => { const z=v.z+camZ; return z>0.2?{x:cx+v.x*f/z,y:cy+v.y*f/z,z}:null; };

  const FONT = {
    A:[0x0E,0x11,0x11,0x1F,0x11,0x11,0x11],B:[0x1E,0x11,0x11,0x1E,0x11,0x11,0x1E],C:[0x0E,0x11,0x10,0x10,0x10,0x11,0x0E],
    D:[0x1E,0x11,0x11,0x11,0x11,0x11,0x1E],E:[0x1F,0x10,0x10,0x1E,0x10,0x10,0x1F],F:[0x1F,0x10,0x10,0x1E,0x10,0x10,0x10],
    G:[0x0E,0x11,0x10,0x17,0x11,0x11,0x0E],H:[0x11,0x11,0x11,0x1F,0x11,0x11,0x11],I:[0x0E,0x04,0x04,0x04,0x04,0x04,0x0E],
    J:[0x07,0x02,0x02,0x02,0x12,0x12,0x0C],K:[0x11,0x12,0x14,0x18,0x14,0x12,0x11],L:[0x10,0x10,0x10,0x10,0x10,0x10,0x1F],
    M:[0x11,0x1B,0x15,0x11,0x11,0x11,0x11],N:[0x11,0x19,0x15,0x13,0x11,0x11,0x11],O:[0x0E,0x11,0x11,0x11,0x11,0x11,0x0E],
    P:[0x1E,0x11,0x11,0x1E,0x10,0x10,0x10],Q:[0x0E,0x11,0x11,0x11,0x15,0x12,0x0D],R:[0x1E,0x11,0x11,0x1E,0x14,0x12,0x11],
    S:[0x0F,0x10,0x10,0x0E,0x01,0x01,0x1E],T:[0x1F,0x04,0x04,0x04,0x04,0x04,0x04],U:[0x11,0x11,0x11,0x11,0x11,0x11,0x0E],
    V:[0x11,0x11,0x11,0x11,0x11,0x0A,0x04],W:[0x11,0x11,0x11,0x15,0x15,0x1B,0x11],X:[0x11,0x11,0x0A,0x04,0x0A,0x11,0x11],
    Y:[0x11,0x11,0x0A,0x04,0x04,0x04,0x04],Z:[0x1F,0x01,0x02,0x04,0x08,0x10,0x1F],
    "0":[0x0E,0x11,0x13,0x15,0x19,0x11,0x0E],"1":[0x04,0x0C,0x04,0x04,0x04,0x04,0x0E],"2":[0x0E,0x11,0x01,0x06,0x08,0x10,0x1F],
    "3":[0x1E,0x01,0x01,0x0E,0x01,0x01,0x1E],"4":[0x02,0x06,0x0A,0x12,0x1F,0x02,0x02],"5":[0x1F,0x10,0x1E,0x01,0x01,0x11,0x0E],
    "6":[0x0E,0x10,0x10,0x1E,0x11,0x11,0x0E],"7":[0x1F,0x01,0x02,0x04,0x08,0x08,0x08],"8":[0x0E,0x11,0x11,0x0E,0x11,0x11,0x0E],
    "9":[0x0E,0x11,0x11,0x0F,0x01,0x01,0x0E],":":[0,4,4,0,4,4,0],".":[0,0,0,0,0,12,12],"-":[0,0,0,31,0,0,0]," ":[0,0,0,0,0,0,0]
  };

  // Precomputed 3D Pipes
  const PIPES = (() => {
    const r = rng(0x3D919E57);
    const gx=9,gy=7,gz=9,occ=new Set();
    const key=(x,y,z)=>(z*gy+y)*gx+x;
    const world=(x,y,z)=>v3((x-4)*0.9,(y-3)*0.9,(z-4)*0.9);
    const dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    const out=[]; let pots=0;
    for (let run=0; run<8; run++) {
      let cx=Math.floor(r()*gx), cy=Math.floor(r()*gy), cz=Math.floor(r()*gz), t=0;
      while (occ.has(key(cx,cy,cz)) && t++<40) { cx=Math.floor(r()*gx); cy=Math.floor(r()*gy); cz=Math.floor(r()*gz); }
      if (occ.has(key(cx,cy,cz))) continue;
      occ.add(key(cx,cy,cz)); let dir=Math.floor(r()*6);
      for (let step=0; step<32; step++) {
        const opts=[]; const want=r()<0.62;
        if (want) opts.push(dir);
        for (let c=0;c<6;c++) if (c!==dir && c!==(dir^1)) opts.push(c);
        if (!want) opts.push(dir);
        for (let i=opts.length-1;i>1;i--) { const j=1+Math.floor(r()*i); [opts[i],opts[j]]=[opts[j],opts[i]]; }
        let moved=false;
        for (const c of opts) {
          const [dx,dy,dz]=dirs[c]; const nx=cx+dx,ny=cy+dy,nz=cz+dz;
          if (nx>=0&&nx<gx&&ny>=0&&ny<gy&&nz>=0&&nz<gz&&!occ.has(key(nx,ny,nz))) {
            const elbow=step>0&&c!==dir; const teapot=elbow&&pots<4&&r()<0.14; if (teapot) pots++;
            out.push({a:world(cx,cy,cz),b:world(nx,ny,nz),c:run%6,elbow,teapot});
            occ.add(key(nx,ny,nz)); cx=nx;cy=ny;cz=nz;dir=c;moved=true;break;
          }
        }
        if (!moved) break;
      }
    }
    return out;
  })();

  // Precomputed 3D Maze & tour
  const MAZE_N = 11;
  const MAZE = (() => {
    const g = Array.from({length:MAZE_N}, ()=>Array(MAZE_N).fill(true));
    const r = rng(0x19953D4A);
    function carve(x,y) {
      g[y][x]=false;
      const ds=[[2,0],[-2,0],[0,2],[0,-2]];
      for (let i=ds.length-1;i>0;i--) { const j=Math.floor(r()*(i+1)); [ds[i],ds[j]]=[ds[j],ds[i]]; }
      for (const [dx,dy] of ds) {
        const nx=x+dx, ny=y+dy;
        if (nx>0&&ny>0&&nx<MAZE_N-1&&ny<MAZE_N-1&&g[ny][nx]) { g[y+dy/2][x+dx/2]=false; carve(nx,ny); }
      }
    }
    carve(1,1); g[3][4]=false; g[7][6]=false; g[5][2]=false; return g;
  })();
  const TOUR = (() => {
    const ds=[[1,0],[0,1],[-1,0],[0,-1]]; let x=1,y=1,d=0,p=[];
    for (let i=0;i<240;i++) {
      p.push({x:x+0.5,y:y+0.5,dx:ds[d][0],dy:ds[d][1]});
      for (const c of [(d+1)%4,d,(d+3)%4,(d+2)%4]) {
        const nx=x+ds[c][0], ny=y+ds[c][1];
        if (nx>=0&&ny>=0&&nx<MAZE_N&&ny<MAZE_N&&!MAZE[ny][nx]) { d=c; break; }
      }
      x+=ds[d][0]; y+=ds[d][1];
    }
    return p;
  })();
  const LIFE_SEED = (() => { const r=rng(0x199211FE); return Array.from({length:40*24}, ()=>r()<0.34); })();

  function fillPoly(ctx, pts, color, stroke) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i=1;i<pts.length;i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }

  function draw(mode, ctx, w, h, elapsed, palKey, clockText) {
    const t = elapsed * 0.42; // match native Swift clock rate nicely
    const cx = w * 0.5, cy = h * 0.5;
    const minS = Math.min(w, h);

    if (mode === "pipes3d") {
      const f = minS * 0.92, yaw = t * 2.1, pitch = 0.28 + Math.sin(t*0.9)*0.18;
      const cur = (t * 32) % (PIPES.length + 14);
      const vis = Math.min(PIPES.length, Math.max(1, Math.floor(cur)));
      ctx.globalAlpha = cur > PIPES.length+4 ? Math.max(0, 1-(cur-PIPES.length-4)/10) : 1;
      const list = [];
      for (let i=0;i<vis;i++) {
        const s = PIPES[i];
        const pa = proj(vRot(s.a,pitch,yaw,0),cx,cy,f,8.4);
        const pb = proj(vRot(s.b,pitch,yaw,0),cx,cy,f,8.4);
        if (!pa||!pb) continue;
        const z=(pa.z+pb.z)*0.5;
        list.push({pa,pb,z,r:Math.max(3,f*0.16/z),s});
      }
      list.sort((a,b)=>b.z-a.z);
      ctx.lineCap = "round";
      for (const it of list) {
        const sh = Math.max(0.28, Math.min(1, 1.45 - it.z*0.085));
        const mid=shaded(palKey,it.s.c,sh*0.88), hi=shaded(palKey,it.s.c,sh*1.2);
        ctx.strokeStyle=mid; ctx.lineWidth=it.r*1.75; ctx.beginPath(); ctx.moveTo(it.pa.x,it.pa.y); ctx.lineTo(it.pb.x,it.pb.y); ctx.stroke();
        const dx=it.pb.x-it.pa.x, dy=it.pb.y-it.pa.y, l=Math.hypot(dx,dy)||1;
        const nx=-dy/l*it.r*0.34, ny=dx/l*it.r*0.34;
        ctx.strokeStyle=hi; ctx.lineWidth=Math.max(1.2,it.r*0.42); ctx.beginPath(); ctx.moveTo(it.pa.x+nx,it.pa.y+ny); ctx.lineTo(it.pb.x+nx,it.pb.y+ny); ctx.stroke();
        if (it.s.teapot) {
          const r=it.r*1.65, c=it.pa;
          ctx.fillStyle=mid; ctx.beginPath(); ctx.ellipse(c.x,c.y,r,r*0.78,0,0,Math.PI*2); ctx.fill();
          ctx.strokeStyle=hi; ctx.lineWidth=Math.max(2,r*0.34); ctx.beginPath(); ctx.moveTo(c.x+r*0.85,c.y); ctx.lineTo(c.x+r*1.55,c.y-r*0.45); ctx.stroke();
          ctx.strokeStyle=mid; ctx.lineWidth=Math.max(1.5,r*0.24); ctx.beginPath(); ctx.ellipse(c.x-r*1.1,c.y,r*0.36,r*0.48,0,0,Math.PI*2); ctx.stroke();
          ctx.fillStyle=hi; ctx.beginPath(); ctx.ellipse(c.x,c.y-r*0.86,r*0.24,r*0.2,0,0,Math.PI*2); ctx.fill();
        } else if (it.s.elbow) {
          const r=it.r*1.32;
          ctx.fillStyle=mid; ctx.beginPath(); ctx.arc(it.pa.x,it.pa.y,r,0,Math.PI*2); ctx.fill();
          ctx.fillStyle=hi; ctx.beginPath(); ctx.arc(it.pa.x-r*0.14,it.pa.y-r*0.14,r*0.28,0,Math.PI*2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1; return true;
    }

    if (mode === "maze3d") {
      const hh = h*0.5;
      ctx.fillStyle=shaded(palKey,5,0.16); ctx.fillRect(0,0,w,hh);
      ctx.fillStyle=shaded(palKey,0,0.14); ctx.fillRect(0,hh,w,hh);
      const sp=(t*14)%TOUR.length, i0=Math.floor(sp), fr=sp-i0, p0=TOUR[i0], p1=TOUR[(i0+1)%TOUR.length];
      const camX=p0.x+(p1.x-p0.x)*fr, camY=p0.y+(p1.y-p0.y)*fr;
      let da=Math.atan2(p1.dy,p1.dx)-Math.atan2(p0.dy,p0.dx);
      while(da>Math.PI)da-=2*Math.PI; while(da<-Math.PI)da+=2*Math.PI;
      const a=Math.atan2(p0.dy,p0.dx)+da*fr, dx=Math.cos(a), dy=Math.sin(a), px=-dy*0.66, py=dx*0.66;
      const cols=128, cw=w/cols;
      for (let col=0;col<cols;col++) {
        const cxn=2*col/cols-1, rx=dx+px*cxn, ry=dy+py*cxn;
        let mx=Math.floor(camX), my=Math.floor(camY);
        const ddx=Math.abs(rx)<1e-9?1e30:Math.abs(1/rx), ddy=Math.abs(ry)<1e-9?1e30:Math.abs(1/ry);
        let sx=rx<0?-1:1, sy=ry<0?-1:1;
        let sdx=rx<0?(camX-mx)*ddx:(mx+1-camX)*ddx, sdy=ry<0?(camY-my)*ddy:(my+1-camY)*ddy;
        let hit=false, side=0, st=0;
        while(!hit&&st++<24){ if(sdx<sdy){sdx+=ddx;mx+=sx;side=0;}else{sdy+=ddy;my+=sy;side=1;} if(mx<0||my<0||mx>=MAZE_N||my>=MAZE_N||MAZE[my][mx])hit=true; }
        const dist=Math.max(0.08,side===0?sdx-ddx:sdy-ddy), lh=Math.min(h*1.4,h/dist), y0=hh-lh*0.5;
        const sh=Math.max(0.14,Math.min(1,1.15-dist*0.14))*(side===1?0.72:1);
        ctx.fillStyle=palKey==="ega"?`rgb(${Math.round(194*sh)},${Math.round(72*sh)},${Math.round(46*sh)})`:shaded(palKey,side===1?1:0,sh);
        ctx.fillRect(col*cw,y0,cw+0.8,lh);
        const wx=(side===0?camY+dist*ry:camX+dist*rx); const tx=wx-Math.floor(wx); const isEdge=tx<0.022||tx>0.978;
        if (dist<6.0) { ctx.fillStyle="rgba(0,0,0,0.45)"; for(let r=0;r<=3;r++){ const ry=y0+lh*r*0.25; if(r>0) ctx.fillRect(col*cw,ry,cw+0.6,Math.max(1,lh*0.024)); const b=(tx+(r%2?0.25:0))%0.5; if(b<0.022||isEdge) ctx.fillRect(col*cw,ry,cw+0.5,lh*0.25); } }
      }
      const pr=minS*0.065*(0.7+0.3*Math.sin(t*5)), ox=cx+Math.sin(t*4)*w*0.04, oy=h*0.46+Math.cos(t*9)*h*0.03;
      const pts=[]; for(let k=0;k<6;k++){const an=t*14+k*Math.PI/3; pts.push({x:ox+Math.cos(an)*pr,y:oy+Math.sin(an)*pr*0.85});}
      fillPoly(ctx,pts,shaded(palKey,3,0.9,0.75),shaded(palKey,0,1));
      return true;
    }

    if (mode === "flowerbox3d") {
      const pad=minS*0.22, bx=pad+tri(t*1.4)*Math.max(1,w-pad*2), by=pad+tri(t*1.05+0.37)*Math.max(1,h-pad*2);
      const f=minS*0.72, rx=t*6.5, ry=t*8.2, rz=t*3.1, morph=0.5+0.5*Math.sin(t*4.4), sm=Math.sin(t*2.2), n=7;
      const mp=(u,v)=>{ const b=v3(u,v,1), r=Math.max(0.01,Math.hypot(b.x,b.y,b.z)), sp=1+morph*(0.65*Math.cos(u*Math.PI)*Math.cos(v*Math.PI)-0.15); return vMul(b, sm>0?(1/r)*(0.78+sp*0.42):(0.72+(1/r)*0.35+(sp-1)*0.55)); };
      const axes=[[v3(1,0,0),v3(0,1,0),v3(0,0,1)],[v3(-1,0,0),v3(0,1,0),v3(0,0,-1)],[v3(0,0,-1),v3(0,1,0),v3(1,0,0)],[v3(0,0,1),v3(0,1,0),v3(-1,0,0)],[v3(1,0,0),v3(0,0,-1),v3(0,1,0)],[v3(1,0,0),v3(0,0,1),v3(0,-1,0)]];
      const faces=[];
      axes.forEach(([au,av,an],ci)=>{
        for(let i=0;i<n;i++) for(let j=0;j<n;j++) {
          const u0=-1+2*i/n, u1=-1+2*(i+1)/n, v0=-1+2*j/n, v1=-1+2*(j+1)/n;
          const fn=(u,v)=>{ const m=mp(u,v); return vRot(vAdd(vAdd(vMul(au,m.x),vMul(av,m.y)),vMul(an,m.z)),rx,ry,rz); };
          const p0=fn(u0,v0),p1=fn(u1,v0),p2=fn(u1,v1),p3=fn(u0,v1), nm=vNorm(vCross(vSub(p1,p0),vSub(p3,p0)));
          if(nm.z>0.15)continue;
          const s0=proj(p0,bx,by,f,5.2),s1=proj(p1,bx,by,f,5.2),s2=proj(p2,bx,by,f,5.2),s3=proj(p3,bx,by,f,5.2);
          if(!s0||!s1||!s2||!s3)continue;
          faces.push({pts:[s0,s1,s2,s3],z:(s0.z+s1.z+s2.z+s3.z)*0.25,c:shaded(palKey,ci,Math.max(0.22,Math.abs(vDot(nm,KEY_L)))*1.1)});
        }
      });
      faces.sort((a,b)=>b.z-a.z); faces.forEach(fc=>fillPoly(ctx,fc.pts,fc.c));
      return true;
    }

    if (mode === "flyingobjects3d") {
      const f=minS*0.78, faces=[];
      const o1=v3(Math.sin(t*3.1)*2.1,Math.cos(t*2.4)*1.1,Math.sin(t*2)*1.2);
      for(let r=0;r<5;r++)for(let c=0;c<7;c++){
        const pt=(i,j)=>{const u=(i/7-0.5)*2.2,v=(j/5-0.5)*1.5;return vAdd(vRot(v3(u,v,Math.sin(u*2.6+t*18)*0.28),0.3+Math.sin(t*3)*0.3,t*4.5,0.2),o1);};
        const p0=pt(c,r),p1=pt(c+1,r),p2=pt(c+1,r+1),p3=pt(c,r+1),l=Math.max(0.28,Math.abs(vDot(vNorm(vCross(vSub(p1,p0),vSub(p3,p0))),KEY_L)));
        const s0=proj(p0,cx,cy,f,6.5),s1=proj(p1,cx,cy,f,6.5),s2=proj(p2,cx,cy,f,6.5),s3=proj(p3,cx,cy,f,6.5);
        if(s0&&s1&&s2&&s3) faces.push({pts:[s0,s1,s2,s3],z:(s0.z+s1.z+s2.z+s3.z)*0.25,c:shaded(palKey,(r<2?0:2)+(c<3?0:1),l*1.15)});
      }
      const o2=v3(Math.cos(t*2.6+1.8)*2.4,Math.sin(t*3.3+0.9)*1.3,Math.cos(t*1.8)*1.5);
      for(let i=0;i<16;i++)for(let j=0;j<8;j++){
        const pt=(u,v)=>vAdd(vRot(v3((0.78+0.26*Math.cos(v))*Math.cos(u),(0.78+0.26*Math.cos(v))*Math.sin(u),0.26*Math.sin(v)),t*7.2,t*5.1,t*2.2),o2);
        const u0=i/16*Math.PI*2,u1=(i+1)/16*Math.PI*2,v0=j/8*Math.PI*2,v1=(j+1)/8*Math.PI*2;
        const p0=pt(u0,v0),p1=pt(u1,v0),p2=pt(u1,v1),p3=pt(u0,v1),l=Math.max(0.24,Math.abs(vDot(vNorm(vCross(vSub(p1,p0),vSub(p3,p0))),KEY_L)));
        const s0=proj(p0,cx,cy,f,6.5),s1=proj(p1,cx,cy,f,6.5),s2=proj(p2,cx,cy,f,6.5),s3=proj(p3,cx,cy,f,6.5);
        if(s0&&s1&&s2&&s3) faces.push({pts:[s0,s1,s2,s3],z:(s0.z+s1.z+s2.z+s3.z)*0.25,c:shaded(palKey,(i+j)%2===0?4:3,l*1.1)});
      }
      faces.sort((a,b)=>b.z-a.z); faces.forEach(fc=>fillPoly(ctx,fc.pts,fc.c));
      return true;
    }

    if (mode === "text3d") {
      const label=(clockText||"STARFIELD").toUpperCase(), f=minS*1.08, ry=Math.sin(t*5.2)*0.56, rx=Math.sin(t*3.8)*0.26, rz=Math.cos(t*2.9)*0.08;
      const tot=Math.max(1,label.length)*6-1, unit=6.2/Math.max(tot,18), dh=unit*1.15, h2=unit*0.48, faces=[];
      const quads=[[0,1,2,3,0],[5,4,7,6,0],[4,0,3,7,1],[1,5,6,2,1],[4,5,1,0,2],[3,2,6,7,2]];
      for(let ci=0;ci<label.length;ci++){
        const rows=FONT[label[ci]]; if(!rows)continue;
        for(let ri=0;ri<7;ri++)for(let b=0;b<5;b++){
          if(((rows[ri]>>(4-b))&1)!==1)continue;
          const gx=(ci*6+b-tot*0.5)*unit, gy=(ri-3)*unit;
          const box=[v3(gx-h2,gy-h2,-dh),v3(gx+h2,gy-h2,-dh),v3(gx+h2,gy+h2,-dh),v3(gx-h2,gy+h2,-dh),v3(gx-h2,gy-h2,dh),v3(gx+h2,gy-h2,dh),v3(gx+h2,gy+h2,dh),v3(gx-h2,gy+h2,dh)].map(v=>vRot(v,rx,ry,rz));
          for(const [a,bb,c,d,k] of quads){
            const nm=vNorm(vCross(vSub(box[bb],box[a]),vSub(box[d],box[a]))); if(nm.z>0.12)continue;
            const s0=proj(box[a],cx,cy,f,7.4),s1=proj(box[bb],cx,cy,f,7.4),s2=proj(box[c],cx,cy,f,7.4),s3=proj(box[d],cx,cy,f,7.4);
            if(s0&&s1&&s2&&s3) faces.push({pts:[s0,s1,s2,s3],z:(s0.z+s1.z+s2.z+s3.z)*0.25,c:shaded(palKey,k===0?ci%6:3,Math.max(0.24,Math.abs(vDot(nm,KEY_L)))*(k===0?1.15:0.72))});
          }
        }
      }
      faces.sort((a,b)=>b.z-a.z); faces.forEach(fc=>fillPoly(ctx,fc.pts,fc.c));
      return true;
    }

    // 50 1991–1998 Classics
    switch (mode) {
      case "bezier": {
        for(let g=0;g<2;g++) for(let i=0;i<20;i++) {
          const st=t*1.8-i*0.045+g*1.9;
          const pt=k=>({x:tri(Math.sin(st*(1.1+k*0.37)+k)*0.5+st*(0.28+k*0.09))*(w-40)+20, y:tri(Math.cos(st*(0.9+k*0.43)+k*1.7)*0.5+st*(0.31-k*0.07))*(h-40)+20});
          const a=pt(0.2),b=pt(0.9),c=pt(1.7),d=pt(2.4);
          ctx.strokeStyle=shaded(palKey,g*2,0.4+(1-i/20)*0.7,0.25+0.75*(1-i/20)); ctx.lineWidth=i<2?2.6:1.4;
          ctx.beginPath(); ctx.moveTo(a.x,a.y); ctx.bezierCurveTo(b.x,b.y,c.x,c.y,d.x,d.y); ctx.stroke();
        }
        return true;
      }
      case "marquee": {
        const msg=`  ${(clockText||"STARFIELD.EXE").toUpperCase()}  ·  1995 CRT  ·  `, u=Math.max(8,minS*0.022), gw=u*6, tot=msg.length*gw;
        const sx=w-((t*140*u*0.06)%(tot+w)), by=h*0.5-u*3.5+Math.sin(t*6)*h*0.08;
        ctx.fillStyle=shaded(palKey,0,1);
        for(let i=0;i<msg.length;i++){ const x0=sx+i*gw; if(x0+gw<0||x0>w)continue; const rs=FONT[msg[i]]; if(!rs)continue; for(let r=0;r<7;r++)for(let b=0;b<5;b++) if((rs[r]>>(4-b))&1) ctx.fillRect(x0+b*u,by+r*u,u*0.84,u*0.84); }
        return true;
      }
      case "fishtank": {
        ctx.fillStyle=shaded(palKey,5,0.1); ctx.fillRect(0,0,w,h); ctx.fillStyle=shaded(palKey,3,0.24); ctx.fillRect(0,h*0.9,w,h*0.1);
        const r=rng(0xF1541991);
        for(let i=0;i<10;i++){ const kx=(0.06+i/10*0.88+r()*0.04)*w, kh=h*(0.18+r()*0.26); ctx.strokeStyle=shaded(palKey,2,0.65); ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(kx,h*0.92); for(let s=1;s<=8;s++){const f=s/8; ctx.lineTo(kx+Math.sin(t*7+i*1.1+f*3.2)*18*f,h*0.92-kh*f);} ctx.stroke(); }
        for(let i=0;i<24;i++){ const bx=(r()*0.92+0.04)*w+Math.sin(t*9+i)*8, by=(1-((t*(1.2+r()*0.8)+r())%1))*h*0.9; ctx.strokeStyle=shaded(palKey,0,0.7,0.6); ctx.lineWidth=1.4; ctx.beginPath(); ctx.arc(bx,by,3+r()*6,0,Math.PI*2); ctx.stroke(); }
        for(let i=0;i<9;i++){ const d=i%2===0?1:-1, sp=0.85+r()*0.9, rx=((t*sp+r()*10)%1.3)-0.15, fx=(d>0?rx:1-rx)*w, fy=(0.14+r()*0.64)*h+Math.sin(t*8+i*2.1)*14, s=14+r()*20, wg=Math.sin(t*24+i*3)*s*0.18; ctx.fillStyle=shaded(palKey,i%6,0.95); ctx.beginPath(); ctx.ellipse(fx,fy,s,s*0.52,0,0,Math.PI*2); ctx.fill(); fillPoly(ctx,[{x:fx-d*s*0.85,y:fy},{x:fx-d*s*1.55,y:fy-s*0.52+wg},{x:fx-d*s*1.55,y:fy+s*0.52+wg}],shaded(palKey,i%6,0.72)); ctx.fillStyle="#000"; ctx.beginPath(); ctx.arc(fx+d*s*0.45,fy-s*0.18,2.5,0,Math.PI*2); ctx.fill(); }
        return true;
      }
      case "moire": {
        const mr=Math.hypot(w,h)*0.68, rings=26, sp=mr/rings, ph=((t*16)%1)*sp;
        const cs=[[w*(0.5+0.28*Math.cos(t*3.2)),h*(0.5+0.24*Math.sin(t*4.1))],[w*(0.5+0.28*Math.cos(t*2.7+2.4)),h*(0.5+0.24*Math.sin(t*3.5+1.5))],[w*(0.5+0.2*Math.sin(t*4.6)),h*(0.5+0.22*Math.cos(t*2.9))]];
        cs.forEach(([x,y],i)=>{ ctx.strokeStyle=shaded(palKey,i*2,0.78); ctx.lineWidth=1.6; for(let k=0;k<rings;k++){ ctx.beginPath(); ctx.arc(x,y,k*sp+ph,0,Math.PI*2); ctx.stroke(); } });
        return true;
      }
      case "kaleidoscope": {
        const rad=minS*0.44;
        for(let k=0;k<7;k++){ const r1=rad*(0.18+0.72*(0.5+0.5*Math.sin(t*3.1+k*1.3))), r2=rad*(0.15+0.65*(0.5+0.5*Math.cos(t*2.7+k*2.1))), a1=t*(2.4+k*0.4)+k, a2=-t*(1.8+k*0.3)+k*0.7; ctx.strokeStyle=shaded(palKey,k%6,0.9); ctx.lineWidth=2.2; ctx.beginPath(); for(let f=0;f<8;f++){ const b=f*Math.PI/4; for(const m of [-1,1]){ ctx.moveTo(cx+Math.cos(b+a1*m)*r1,cy+Math.sin(b+a1*m)*r1); ctx.lineTo(cx+Math.cos(b+a2*m)*r2,cy+Math.sin(b+a2*m)*r2); } } ctx.stroke(); }
        return true;
      }
      case "life": {
        const cols=40, rows=24, gen=Math.floor(t*22)%90; let g=LIFE_SEED.slice(), nx=new Array(cols*rows);
        for(let k=0;k<gen;k++){ for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){ let n=0; for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(dx||dy)if(g[((y+dy+rows)%rows)*cols+((x+dx+cols)%cols)])n++; nx[y*cols+x]=n===3||(g[y*cols+x]&&n===2); } [g,nx]=[nx,g]; }
        const cw=w/cols, ch=h/rows; ctx.fillStyle=shaded(palKey,0,1);
        for(let y=0;y<rows;y++)for(let x=0;x<cols;x++) if(g[y*cols+x]) ctx.fillRect(x*cw+1,y*ch+1,Math.max(1,cw-2),Math.max(1,ch-2));
        return true;
      }
      case "plasma": {
        const cols=44, rows=26, cw=w/cols+0.6, ch=h/rows+0.6, tm=t*14;
        for(let y=0;y<rows;y++){ const ny=y/rows*6; for(let x=0;x<cols;x++){ const nx=x/cols*8; const v=Math.sin(nx+tm*0.6)+Math.sin(ny*1.1-tm*0.5)+Math.sin((nx+ny)*0.65+tm*0.45)+Math.sin(Math.hypot(nx-4,ny-3)*1.4-tm*0.7); ctx.fillStyle=ramp(palKey,(v+4)*0.125); ctx.fillRect(x*w/cols,y*h/rows,cw,ch); } }
        return true;
      }
      case "fireworks": {
        for(let b=0;b<5;b++){ const per=2.6+(b%3)*0.7, raw=t*8+b*1.37, loc=raw%per, cyc=Math.floor(raw/per), r=rng(cyc*7919+b*131+1994), tx=(0.14+r()*0.72)*w, ty=(0.18+r()*0.42)*h, ci=Math.floor(r()*6); if(loc<0.65){ const ry=h*(1-loc/0.65)+ty*(loc/0.65); ctx.strokeStyle=shaded(palKey,3,1); ctx.lineWidth=2.5; ctx.beginPath(); ctx.moveTo(tx,ry+18); ctx.lineTo(tx,ry); ctx.stroke(); } else { const age=loc-0.65, fade=Math.max(0,1-age/(per-0.65)); ctx.strokeStyle=shaded(palKey,ci,0.4+fade*0.75,fade); ctx.lineWidth=2; ctx.beginPath(); for(let s=0;s<30;s++){ const a=s/30*Math.PI*2+r()*0.25, sp=(60+r()*140)*(minS/600), pa=Math.max(0,age-0.09); ctx.moveTo(tx+Math.cos(a)*sp*pa,ty+Math.sin(a)*sp*pa+68*pa*pa); ctx.lineTo(tx+Math.cos(a)*sp*age,ty+Math.sin(a)*sp*age+68*age*age); } ctx.stroke(); } }
        return true;
      }
      case "tunnel3d": {
        const rings=20, segs=16, mr=Math.hypot(w,h)*0.62, tr=(t*8)%1;
        for(let i=rings;i>=1;i--){ const z=i-tr; if(z<=0.25)continue; const r=mr/(z*0.52), nz=z+1, rn=mr/(nz*0.52), ox=cx+Math.sin(t*4.5+z*0.28)*w*0.08, oy=cy+Math.cos(t*3.7+z*0.24)*h*0.08, ox2=cx+Math.sin(t*4.5+nz*0.28)*w*0.08, oy2=cy+Math.cos(t*3.7+nz*0.24)*h*0.08, sh=Math.max(0.16,1-z/rings); for(let s=0;s<segs;s++){ const a0=s/segs*Math.PI*2+t*2, a1=(s+1)/segs*Math.PI*2+t*2, br=((s+i+Math.floor(t*8))&1)===0; fillPoly(ctx,[{x:ox+Math.cos(a0)*r,y:oy+Math.sin(a0)*r},{x:ox+Math.cos(a1)*r,y:oy+Math.sin(a1)*r},{x:ox2+Math.cos(a1)*rn,y:oy2+Math.sin(a1)*rn},{x:ox2+Math.cos(a0)*rn,y:oy2+Math.sin(a0)*rn}],shaded(palKey,br?0:4,sh*(br?0.95:0.35))); } }
        return true;
      }
      case "lissajous": {
        for(let c=0;c<2;c++){ ctx.beginPath(); for(let i=0;i<=220;i++){ const u=i/220*Math.PI*2; const x=cx+Math.sin((3+c)*u+t*(4+c*1.1)+c*0.9)*w*0.38, y=cy+Math.sin((4+c)*u)*h*0.38; i?ctx.lineTo(x,y):ctx.moveTo(x,y); } ctx.strokeStyle=shaded(palKey,c*2,0.45); ctx.lineWidth=5; ctx.stroke(); ctx.strokeStyle=shaded(palKey,c*2,1); ctx.lineWidth=2; ctx.stroke(); }
        return true;
      }
      case "fire": {
        const cols=50, rows=26, cw=w/cols+0.6, ch=h/rows+0.6;
        for(let y=0;y<rows;y++){ const ny=(rows-1-y)/rows; for(let x=0;x<cols;x++){ const nx=x/cols; const wv=Math.sin(nx*18+t*22+ny*6)*0.16+Math.sin(nx*31-t*34+ny*11)*0.1+Math.cos(nx*9+t*14-ny*4)*0.12; const ht=Math.max(0,Math.min(1,1-ny*1.12+wv*(0.4+ny))); if(ht<=0.08)continue; ctx.fillStyle=palKey==="ega"?(ht>0.8?"#fff":ht>0.58?"#ffe640":ht>0.34?"#ff6b0d":"#940f05"):ramp(palKey,ht); ctx.fillRect(x*w/cols,y*h/rows,cw,ch); } }
        return true;
      }
      case "rain": {
        const r=rng(0x2A111994); ctx.strokeStyle=shaded(palKey,0,0.9,0.68); ctx.lineWidth=1.4; ctx.beginPath();
        for(let i=0;i<75;i++){ const x0=r()*w, p=(t*(2.2+r()*1.8)*3+r()*5)%1, y=p*(h+60)-30, x=x0-p*28, l=14+r()*20; ctx.moveTo(x,y); ctx.lineTo(x-3,y+l); } ctx.stroke();
        return true;
      }
      case "snowfall": {
        const r=rng(0x51001993); ctx.fillStyle=shaded(palKey,0,1);
        for(let i=0;i<120;i++){ const d=0.35+r()*0.65, bx=r()*w, p=(t*d*2.4+r()*8)%1, px=((bx+Math.sin(t*7*d+i)*22*d)%w+w)%w; ctx.beginPath(); ctx.arc(px,p*h,d*3.8,0,Math.PI*2); ctx.fill(); }
        return true;
      }
      case "lightning": {
        const cyc=Math.floor(t*9), fl=(t*9)%1; if(fl>=0.72)return true; const fade=1-fl/0.72;
        ctx.fillStyle=shaded(palKey,0,1,fade*0.14); ctx.fillRect(0,0,w,h);
        for(let b=0;b<2;b++){ const r=rng(cyc*3571+b*991+42); let x=(0.2+r()*0.6)*w; ctx.beginPath(); ctx.moveTo(x,0); for(let s=1;s<=14;s++){ x+=(r()-0.5)*w*0.09; ctx.lineTo(x,h*s/14); } ctx.strokeStyle=shaded(palKey,0,1,fade*0.45); ctx.lineWidth=8; ctx.stroke(); ctx.strokeStyle=`rgba(255,255,255,${fade})`; ctx.lineWidth=2.4; ctx.stroke(); }
        return true;
      }
      case "spirograph": {
        const sc=minS*0.24; for(let l=0;l<2;l++){ const r=0.28+l*0.09+0.08*Math.sin(t*1.4+l), dd=0.45+0.22*Math.cos(t*1.9+l*1.5); ctx.beginPath(); for(let i=0;i<=300;i++){ const u=i/300*Math.PI*12+t*2; const x=cx+((1-r)*Math.cos(u)+dd*Math.cos((1-r)/r*u))*sc, y=cy+((1-r)*Math.sin(u)-dd*Math.sin((1-r)/r*u))*sc; i?ctx.lineTo(x,y):ctx.moveTo(x,y); } ctx.strokeStyle=shaded(palKey,l*2,0.92); ctx.lineWidth=1.8; ctx.stroke(); }
        return true;
      }
      case "radar": {
        const R=minS*0.42; ctx.strokeStyle=shaded(palKey,0,0.8,0.32); ctx.lineWidth=1.4;
        for(let k=1;k<=4;k++){ ctx.beginPath(); ctx.arc(cx,cy,R*k*0.25,0,Math.PI*2); ctx.stroke(); }
        const sw=(t*9)%(Math.PI*2); for(let s=0;s<18;s++){ const a=sw-s*0.045; ctx.strokeStyle=shaded(palKey,0,1,(1-s/18)*0.55); ctx.lineWidth=s?4:2.5; ctx.beginPath(); ctx.moveTo(cx,cy); ctx.lineTo(cx+Math.cos(a)*R,cy+Math.sin(a)*R); ctx.stroke(); }
        const r=rng(0x2AD41996); for(let i=0;i<9;i++){ const ba=r()*Math.PI*2, br=R*(0.18+r()*0.78); let df=sw-ba; if(df<0)df+=Math.PI*2; ctx.fillStyle=shaded(palKey,3,1,Math.max(0.08,1-df/(Math.PI*2))); ctx.beginPath(); ctx.arc(cx+Math.cos(ba)*br,cy+Math.sin(ba)*br,5,0,Math.PI*2); ctx.fill(); }
        return true;
      }
      case "bouncingclock": {
        const lbl=(clockText||"STARFIELD").toUpperCase(), u=Math.max(6,minS*0.018), bw=(lbl.length*6-1)*u, bh=7*u;
        const x0=tri(t*2.2)*Math.max(1,w-bw-24)+12, y0=tri(t*1.65+0.3)*Math.max(1,h-bh-24)+12;
        ctx.fillStyle=shaded(palKey,Math.floor(t*3.85)%6,1);
        for(let i=0;i<lbl.length;i++){ const rs=FONT[lbl[i]]; if(!rs)continue; for(let r=0;r<7;r++)for(let b=0;b<5;b++) if((rs[r]>>(4-b))&1) ctx.fillRect(x0+(i*6+b)*u,y0+r*u,u*0.85,u*0.85); }
        return true;
      }
      case "rasterbars": {
        const bh=Math.max(18,h*0.068), bars=Array.from({length:9},(_,i)=>({y:cy+Math.sin(t*9+i*0.55)*h*0.34,i})).sort((a,b)=>a.y-b.y);
        bars.forEach(b=>{ for(let s=0;s<7;s++){ const f=1-Math.abs(s/6-0.5)*2; ctx.fillStyle=shaded(palKey,b.i%6,0.25+f*0.9); ctx.fillRect(0,b.y-bh*0.5+s*bh/7,w,bh/7+0.6); } });
        return true;
      }
      case "ribbons": {
        for(let s=0;s<8;s++){ ctx.beginPath(); for(let i=0;i<=48;i++){ const u=i/48, x=u*w, y=cy+Math.sin(u*6+t*8+s*0.36)*h*0.26+Math.cos(u*3-t*5+s*0.5)*h*0.12; i?ctx.lineTo(x,y):ctx.moveTo(x,y); } ctx.strokeStyle=shaded(palKey,s%6,0.92); ctx.lineWidth=3; ctx.stroke(); }
        return true;
      }
      case "spiral": {
        const mr=minS*0.46; for(let i=0;i<260;i++){ const f=i/260, r=mr*Math.sqrt(f), a=i*2.3999632+t*7.5; ctx.fillStyle=shaded(palKey,i%6,0.35+(1-f)*0.7); ctx.beginPath(); ctx.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r,1.5+(1-f)*2.5,0,Math.PI*2); ctx.fill(); }
        return true;
      }
      case "swirl": {
        const ox=cx+Math.sin(t*2.8)*w*0.08, oy=cy+Math.cos(t*2.3)*h*0.08, mr=Math.hypot(w,h)*0.52;
        for(let a=0;a<6;a++){ ctx.beginPath(); for(let s=0;s<=60;s++){ const f=s/60, an=a/6*Math.PI*2+f*5.2-t*9, r=mr*f; s?ctx.lineTo(ox+Math.cos(an)*r,oy+Math.sin(an)*r):ctx.moveTo(ox+Math.cos(an)*r,oy+Math.sin(an)*r); } ctx.strokeStyle=shaded(palKey,a%6,0.9); ctx.lineWidth=2.6; ctx.stroke(); }
        return true;
      }
      case "waves": {
        for(let r=0;r<16;r++){ const f=r/16, by=h*(0.2+f*0.72); ctx.beginPath(); for(let i=0;i<=48;i++){ const u=i/48, wv=(Math.sin(u*12+t*12+f*4)*28+Math.cos(u*22-t*9+f*7)*12)*Math.sin(u*Math.PI)*(0.5+f*0.7); i?ctx.lineTo(u*w,by-wv):ctx.moveTo(u*w,by-wv); } ctx.strokeStyle=ramp(palKey,0.25+f*0.75); ctx.lineWidth=2; ctx.stroke(); }
        return true;
      }
      case "checkerboard": {
        const hor=h*0.44; ctx.fillStyle=shaded(palKey,5,0.14); ctx.fillRect(0,0,w,hor);
        for(let s=0;s<24;s++){ const f0=s/24,f1=(s+1)/24,y0=hor+(h-hor)*f0*f0,y1=hor+(h-hor)*f1*f1,ri=Math.floor(1/Math.max(0.05,f0)+t*18),sh=0.18+f1*0.82; for(let c=-12;c<=12;c++){ const lt=((ri+c)&1)===0; fillPoly(ctx,[{x:cx+c*f0*w*0.18,y:y0},{x:cx+(c+1)*f0*w*0.18,y:y0},{x:cx+(c+1)*f1*w*0.18,y:y1},{x:cx+c*f1*w*0.18,y:y1}],shaded(palKey,lt?0:4,sh*(lt?1:0.3))); } }
        return true;
      }
      case "gridflight": {
        const hor=h*0.38, sr=minS*0.16; ctx.fillStyle=shaded(palKey,3,1,0.65); ctx.beginPath(); ctx.arc(cx,hor+sr*0.28,sr,0,Math.PI*2); ctx.fill(); ctx.fillStyle="#000"; ctx.fillRect(0,hor,w,h-hor);
        ctx.strokeStyle=shaded(palKey,0,0.9,0.85); ctx.lineWidth=1.5; ctx.beginPath(); const sc=(t*14)%1;
        for(let r=0;r<14;r++){ const f=(r+sc)/14, yb=hor+(h-hor)*f*f; for(let c=0;c<=18;c++){ const nx=(c/18-0.5)*2.4, x=cx+nx*f*w*0.85, rg=Math.abs(nx)>0.35?Math.abs(Math.sin(nx*5+Math.floor(t*14)*0.4+r*0.6)*24*f):0; c?ctx.lineTo(x,yb-rg):ctx.moveTo(x,yb-rg); } }
        for(let c=0;c<=18;c++){ const nx=(c/18-0.5)*2.4; ctx.moveTo(cx+nx*w*0.06,hor); ctx.lineTo(cx+nx*w*0.88,h); } ctx.stroke();
        return true;
      }
      case "starburst": {
        const mr=Math.hypot(w,h)*0.56; for(let i=0;i<40;i++){ const a=i/40*Math.PI*2+t*2.2, p=(t*8+i*0.13)%1, r0=mr*p*p, r1=mr*Math.pow(Math.min(1,p+0.18),2); ctx.strokeStyle=shaded(palKey,i%6,0.4+p*0.7); ctx.lineWidth=1.5+p*3.5; ctx.beginPath(); ctx.moveTo(cx+Math.cos(a)*r0,cy+Math.sin(a)*r0); ctx.lineTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1); ctx.stroke(); }
        return true;
      }
      case "metaballs": {
        const cols=42,rows=24,cw=w/cols+0.6,ch=h/rows+0.6;
        const bs=Array.from({length:5},(_,i)=>({x:0.5+0.34*Math.cos(t*(3+i*0.7)+i*1.4),y:0.5+0.34*Math.sin(t*(2.6+i*0.6)+i*2.1),r:0.018+(i%2)*0.009}));
        for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){ let s=0; for(const b of bs){const dx=(x/cols-b.x)*1.4,dy=y/rows-b.y; s+=b.r/Math.max(0.004,dx*dx+dy*dy);} if(s>0.78){ctx.fillStyle=ramp(palKey,0.25+Math.min(1,(s-0.78)*0.9)*0.75); ctx.fillRect(x*w/cols,y*h/rows,cw,ch);} }
        return true;
      }
      case "julia": {
        const cols=48,rows=28,cr=0.7885*Math.cos(t*2.5),ci=0.7885*Math.sin(t*2.5),cw=w/cols+0.6,ch=h/rows+0.6;
        for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){ let zx=(x/cols-0.5)*3.4,zy=(y/rows-0.5)*2.4,it=0; while(zx*zx+zy*zy<4&&it<18){const tm=zx*zx-zy*zy+cr;zy=2*zx*zy+ci;zx=tm;it++;} if(it<18){ctx.fillStyle=ramp(palKey,it/18);ctx.fillRect(x*w/cols,y*h/rows,cw,ch);} }
        return true;
      }
      case "mandelbrot": {
        const cols=48,rows=28,sc=2.6/Math.pow(2.2,(t*2.8)%5.5),cw=w/cols+0.6,ch=h/rows+0.6;
        for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){ const cr=-0.743643887+(x/cols-0.5)*sc*1.25,ci=0.131825904+(y/rows-0.5)*sc*0.72; let zx=0,zy=0,it=0; while(zx*zx+zy*zy<4&&it<22){const tm=zx*zx-zy*zy+cr;zy=2*zx*zy+ci;zx=tm;it++;} if(it<22){ctx.fillStyle=ramp(palKey,it/22);ctx.fillRect(x*w/cols,y*h/rows,cw,ch);} }
        return true;
      }
      case "sierpinski": {
        const R=minS*0.44, rot=Math.sin(t*2.2)*0.25, p=[0,1,2].map(i=>({x:cx+Math.cos(-Math.PI/2+i*Math.PI*2/3+rot)*R,y:cy+Math.sin(-Math.PI/2+i*Math.PI*2/3+rot)*R}));
        let ts=[[p[0],p[1],p[2]]]; for(let d=0;d<5;d++){ const nx=[]; for(const [a,b,c] of ts){ const ab={x:(a.x+b.x)*0.5,y:(a.y+b.y)*0.5},bc={x:(b.x+c.x)*0.5,y:(b.y+c.y)*0.5},ca={x:(c.x+a.x)*0.5,y:(c.y+a.y)*0.5}; nx.push([a,ab,ca],[ab,b,bc],[ca,bc,c]); } ts=nx; }
        ctx.strokeStyle=shaded(palKey,0,1); ctx.lineWidth=1; ctx.beginPath(); for(const [a,b,c] of ts){ ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y); ctx.lineTo(c.x,c.y); ctx.closePath(); } ctx.stroke();
        return true;
      }
      case "dragoncurve": {
        const ord=4+(Math.floor(t*5)%7); let ts=[]; for(let i=0;i<ord;i++) ts=ts.concat([true],ts.slice().reverse().map(v=>!v));
        const len=minS*0.58/Math.pow(1.42,ord); let x=w*0.34, y=h*0.54, d=0; const dx=[len,0,-len,0], dy=[0,len,0,-len];
        ctx.beginPath(); ctx.moveTo(x,y); for(const rt of ts){ x+=dx[d]; y+=dy[d]; ctx.lineTo(x,y); d=(d+(rt?1:3))&3; } ctx.strokeStyle=shaded(palKey,0,1); ctx.lineWidth=1.6; ctx.stroke();
        return true;
      }
      case "fractaltree": {
        const sw=Math.sin(t*5)*0.14;
        function br(x,y,l,a,d){ const nx=x+Math.cos(a)*l, ny=y+Math.sin(a)*l; ctx.strokeStyle=shaded(palKey,d<=2?3:d%6,0.9); ctx.lineWidth=Math.max(1,d*0.9); ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(nx,ny); ctx.stroke(); if(d>0){ br(nx,ny,l*0.72,a-0.44+sw,d-1); br(nx,ny,l*0.72,a+0.44+sw,d-1); } }
        br(cx,h*0.92,minS*0.24,-Math.PI/2,8); return true;
      }
      case "kochsnowflake": {
        const R=minS*0.38, rot=t*2.4; let pts=[0,1,2].map(i=>({x:cx+Math.cos(rot-Math.PI/2+i*Math.PI*2/3)*R,y:cy+Math.sin(rot-Math.PI/2+i*Math.PI*2/3)*R}));
        for(let it=0;it<3;it++){ const nx=[]; for(let i=0;i<pts.length;i++){ const a=pts[i],b=pts[(i+1)%pts.length],p1={x:a.x+(b.x-a.x)/3,y:a.y+(b.y-a.y)/3},p3={x:a.x+(b.x-a.x)*2/3,y:a.y+(b.y-a.y)*2/3},dx=p3.x-p1.x,dy=p3.y-p1.y; nx.push(a,p1,{x:p1.x+dx*0.5+dy*0.866,y:p1.y+dy*0.5-dx*0.866},p3); } pts=nx; }
        ctx.strokeStyle=shaded(palKey,0,1); ctx.lineWidth=2; ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)); ctx.closePath(); ctx.stroke();
        return true;
      }
      case "hopalong": {
        const sc=minS*0.032, a=0.8+0.6*Math.sin(t*1.4), c=0.25+0.5*Math.cos(t*1.1); let x=0,y=0; ctx.fillStyle=shaded(palKey,0,1);
        for(let i=0;i<900;i++){ const nx=y-(x<0?-1:1)*Math.sqrt(Math.abs(0.99*x-c)), ny=a-x; x=nx; y=ny; ctx.fillRect(cx+x*sc,cy+y*sc,2.5,2.5); }
        return true;
      }
      case "lorenz": {
        const sc=minS*0.015, rot=t*4; let x=0.1,y=0,z=0; ctx.beginPath();
        for(let i=0;i<700;i++){ const dx=10*(y-x),dy=x*(28-z)-y,dz=x*y-8/3*z; x+=dx*0.008;y+=dy*0.008;z+=dz*0.008; const rx=x*Math.cos(rot)+(z-25)*Math.sin(rot); i?ctx.lineTo(cx+rx*sc,cy+y*sc):ctx.moveTo(cx+rx*sc,cy+y*sc); }
        ctx.strokeStyle=shaded(palKey,0,1); ctx.lineWidth=1.5; ctx.stroke(); return true;
      }
      case "rossler": {
        const sc=minS*0.025, rot=t*3.8; let x=0.1,y=0,z=0; ctx.beginPath();
        for(let i=0;i<700;i++){ const dx=-y-z,dy=x+0.2*y,dz=0.2+z*(x-5.7); x+=dx*0.035;y+=dy*0.035;z+=dz*0.035; const rx=x*Math.cos(rot)-y*Math.sin(rot),ry=x*Math.sin(rot)+y*Math.cos(rot)-z*0.45; i?ctx.lineTo(cx+rx*sc,h*0.54+ry*sc*0.72):ctx.moveTo(cx+rx*sc,h*0.54+ry*sc*0.72); }
        ctx.strokeStyle=shaded(palKey,3,1); ctx.lineWidth=1.5; ctx.stroke(); return true;
      }
      case "harmonograph": {
        const amp=minS*0.36, p1=t*4.5, p2=t*3.1; ctx.beginPath();
        for(let i=0;i<=520;i++){ const u=i*0.045, d=Math.exp(-u*0.045), x=cx+(Math.sin(u*2.01+p1)+Math.sin(u*3+p2))*0.5*d*amp, y=cy+(Math.sin(u*3.02+p2*0.7)+Math.cos(u*2-p1*0.4))*0.5*d*amp; i?ctx.lineTo(x,y):ctx.moveTo(x,y); }
        ctx.strokeStyle=shaded(palKey,0,0.9); ctx.lineWidth=1.4; ctx.stroke(); return true;
      }
      case "pendulumwave": {
        for(let i=0;i<15;i++){ const f=i/14, l=h*(0.24+f*0.56), a=Math.sin(t*(10+i*0.65))*0.42, bx=cx+Math.sin(a)*l, by=h*0.12+Math.cos(a)*l; ctx.strokeStyle=shaded(palKey,5,0.55); ctx.lineWidth=1.2; ctx.beginPath(); ctx.moveTo(cx,h*0.12); ctx.lineTo(bx,by); ctx.stroke(); ctx.fillStyle=shaded(palKey,i%6,1); ctx.beginPath(); ctx.arc(bx,by,8,0,Math.PI*2); ctx.fill(); }
        return true;
      }
      case "orbits": {
        const mr=minS*0.42; ctx.fillStyle=shaded(palKey,3,1); ctx.beginPath(); ctx.arc(cx,cy,mr*0.11,0,Math.PI*2); ctx.fill();
        for(let i=1;i<=6;i++){ const r=mr*(i/6)*0.94+mr*0.06; ctx.strokeStyle=shaded(palKey,5,0.5); ctx.lineWidth=1.2; ctx.beginPath(); ctx.ellipse(cx,cy,r,r*0.62,0,0,Math.PI*2); ctx.stroke(); const a=t*(16/(i+1.2))+i*1.3; ctx.fillStyle=shaded(palKey,i%6,1); ctx.beginPath(); ctx.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r*0.62,5+(i%3)*3,0,Math.PI*2); ctx.fill(); }
        return true;
      }
      case "helix": {
        const amp=minS*0.22; for(let i=0;i<24;i++){ const f=i/23, x=w*(0.1+f*0.8), a=f*Math.PI*4+t*12, y1=cy+Math.sin(a)*amp, y2=cy+Math.sin(a+Math.PI)*amp, z=Math.cos(a); ctx.strokeStyle=shaded(palKey,5,0.45+0.5*Math.abs(z)); ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(x,y1); ctx.lineTo(x,y2); ctx.stroke(); ctx.fillStyle=shaded(palKey,0,0.5+0.5*Math.max(0,z)); ctx.beginPath(); ctx.arc(x,y1,6+z*3,0,Math.PI*2); ctx.fill(); ctx.fillStyle=shaded(palKey,4,0.5+0.5*Math.max(0,-z)); ctx.beginPath(); ctx.arc(x,y2,6-z*3,0,Math.PI*2); ctx.fill(); }
        return true;
      }
      case "cubefield": {
        const f=minS*0.85, c=[v3(-0.45,-0.45,-0.45),v3(0.45,-0.45,-0.45),v3(0.45,0.45,-0.45),v3(-0.45,0.45,-0.45),v3(-0.45,-0.45,0.45),v3(0.45,-0.45,0.45),v3(0.45,0.45,0.45),v3(-0.45,0.45,0.45)];
        const es=[[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]], r=rng(0xC0BE1996);
        for(let i=0;i<16;i++){ const bx=(r()-0.5)*8, by=(r()-0.5)*4.5, z=1+(1-((t*2.2+r())%1))*10; const ps=c.map(v=>{const rr=vRot(v,t*6+i,t*8+i*0.7,0),s=f/Math.max(0.3,rr.z+z); return {x:cx+(rr.x+bx)*s,y:cy+(rr.y+by)*s};}); ctx.strokeStyle=shaded(palKey,i%6,Math.max(0.2,1-z/11)); ctx.lineWidth=1.5; ctx.beginPath(); for(const [a,b] of es){ ctx.moveTo(ps[a].x,ps[a].y); ctx.lineTo(ps[b].x,ps[b].y); } ctx.stroke(); }
        return true;
      }
      case "cityskyline": {
        const sr=rng(0xC1711995); ctx.fillStyle=shaded(palKey,0,0.65); for(let i=0;i<60;i++) ctx.fillRect(sr()*w,sr()*h*0.52,2,2);
        ctx.fillStyle=shaded(palKey,3,1); ctx.beginPath(); ctx.arc(w*0.78,h*0.18,minS*0.06,0,Math.PI*2); ctx.fill();
        for(let ly=0;ly<2;ly++){ const cnt=16, sc=(t*(ly?10:4))%1, bw=w/(cnt-2), r=rng(0x9900+ly*77), hs=Array.from({length:cnt},()=>h*((ly?0.16:0.25)+r()*0.34)); for(let i=0;i<cnt;i++){ const x=(i-sc)*bw, y=h-hs[i]; ctx.fillStyle=ly?"#0f0f0f":shaded(palKey,5,0.22); ctx.fillRect(x,y,bw+1,hs[i]); if(ly){ ctx.fillStyle=shaded(palKey,3,0.9,0.75); for(let wy=y+12,wr=0;wy<h-18;wy+=16)for(let wx=x+10;wx<x+bw-14;wx+=14,wr++) if((wr+i+Math.floor(t*2))%5) ctx.fillRect(wx,wy,6,8); } } }
        return true;
      }
      case "raindropsglass": {
        const r=rng(0xD2091997); for(let i=0;i<30;i++){ const x=r()*w, y=((t*(0.25+r()*0.55)*3+r()*5)%1)*h, rad=4+r()*7; ctx.strokeStyle=shaded(palKey,0,0.9,0.28); ctx.lineWidth=rad*0.6; ctx.beginPath(); ctx.moveTo(x,Math.max(0,y-rad*5.5)); ctx.lineTo(x,y); ctx.stroke(); ctx.fillStyle=shaded(palKey,i%6,0.68); ctx.beginPath(); ctx.ellipse(x,y,rad,rad*1.2,0,0,Math.PI*2); ctx.fill(); }
        return true;
      }
      case "bounceball": {
        const R=minS*0.16, bx=R+tri(t*2.6)*Math.max(1,w-R*2), by=h-R-12-Math.abs(Math.sin(t*8))*h*0.58, rot=t*14, g=8;
        for(let la=0;la<g;la++)for(let lo=0;lo<g*2;lo++){ const p0=-Math.PI/2+la/g*Math.PI,p1=-Math.PI/2+(la+1)/g*Math.PI,l0=lo/g*Math.PI+rot,l1=(lo+1)/g*Math.PI+rot,zm=Math.cos((p0+p1)*0.5)*Math.sin((l0+l1)*0.5); if(zm<-0.15)continue; const ck=((la+lo)&1)===0, sh=Math.max(0.28,zm*0.95); fillPoly(ctx,[{x:bx+Math.cos(p0)*Math.cos(l0)*R,y:by+Math.sin(p0)*R},{x:bx+Math.cos(p0)*Math.cos(l1)*R,y:by+Math.sin(p0)*R},{x:bx+Math.cos(p1)*Math.cos(l1)*R,y:by+Math.sin(p1)*R},{x:bx+Math.cos(p1)*Math.cos(l0)*R,y:by+Math.sin(p1)*R}],shaded(palKey,ck?1:5,sh)); }
        return true;
      }
      case "breakout": {
        const bw=w/10, bh=h*0.055, bx=tri(t*4.4)*(w-20)+10, by=h*0.34+tri(t*5.8+0.3)*h*0.5;
        for(let r=0;r<5;r++)for(let c=0;c<10;c++) if((r*3+c+Math.floor(t*2))%7){ ctx.fillStyle=shaded(palKey,r%6,0.92); ctx.fillRect(c*bw+4,h*0.1+r*bh+4,bw-8,bh-8); }
        const pw=w*0.16; ctx.fillStyle=shaded(palKey,0,1); ctx.fillRect(Math.max(0,Math.min(w-pw,bx-pw*0.5)),h*0.9,pw,14); ctx.fillStyle=shaded(palKey,3,1); ctx.beginPath(); ctx.arc(bx,by,9,0,Math.PI*2); ctx.fill();
        return true;
      }
      case "pong": {
        const bx=tri(t*5.2)*(w-84)+42, by=tri(t*3.7+0.25)*(h-32)+16, ph=h*0.18;
        ctx.fillStyle=shaded(palKey,5,0.65); for(let y=12;y<h-12;y+=32) ctx.fillRect(cx-3,y,6,18);
        ctx.fillStyle=shaded(palKey,0,1); ctx.fillRect(24,Math.max(12,Math.min(h-ph-12,by-ph*0.5)),14,ph); ctx.fillRect(w-38,Math.max(12,Math.min(h-ph-12,by-ph*0.5)),14,ph);
        ctx.fillStyle=shaded(palKey,3,1); ctx.fillRect(bx-8,by-8,16,16); return true;
      }
      case "snake": {
        const cols=28,rows=16,cw=w/cols,ch=h/rows,st=Math.floor(t*48);
        for(let i=0;i<22;i++){ const k=st-i, gx=((k+Math.floor(k/cols)%2*(cols-1-2*(k%cols)))%cols+cols)%cols, gy=(Math.floor(k/cols)%rows+rows)%rows; ctx.fillStyle=shaded(palKey,i?2:3,0.35+(1-i/22)*0.68); ctx.fillRect(gx*cw+2,gy*ch+2,cw-4,ch-4); }
        return true;
      }
      case "langtonsant": {
        const cols=38,rows=24,g=new Uint8Array(cols*rows),dx=[0,1,0,-1],dy=[-1,0,1,0]; let x=19,y=12,d=0;
        for(let i=0;i<40+(Math.floor(t*140)%620);i++){ const idx=y*cols+x,on=g[idx]; d=(d+(on?3:1))&3; g[idx]=on?0:1; x=(x+dx[d]+cols)%cols; y=(y+dy[d]+rows)%rows; }
        const cw=w/cols,ch=h/rows; ctx.fillStyle=shaded(palKey,0,1);
        for(let r=0;r<rows;r++)for(let c=0;c<cols;c++) if(g[r*cols+c]) ctx.fillRect(c*cw+1,r*ch+1,cw-2,ch-2);
        ctx.fillStyle=shaded(palKey,3,1); ctx.fillRect(x*cw,y*ch,cw,ch); return true;
      }
      case "circuit": {
        const pr=(t*4)%1, r=rng(0x1998FCB1); ctx.strokeStyle=shaded(palKey,0,0.9,0.75); ctx.lineWidth=2; ctx.fillStyle=shaded(palKey,3,1);
        for(let i=0;i<26;i++){ let x=(0.05+r()*0.9)*w, y=(0.05+r()*0.9)*h; ctx.beginPath(); ctx.moveTo(x,y); ctx.fillRect(x-4,y-4,8,8); const sg=3+Math.floor(r()*4), vis=Math.max(1,Math.floor(sg*Math.min(1,pr*1.4))); for(let s=0;s<vis;s++){ const l=(30+r()*110)*(minS/720); if((s+i)%2===0) x+=(r()<0.5?-1:1)*l; else y+=(r()<0.5?-1:1)*l; ctx.lineTo(x,y); } ctx.stroke(); ctx.fillRect(x-4,y-4,8,8); }
        return true;
      }
      case "sonar": {
        const mr=Math.hypot(w,h)*0.54; for(let i=0;i<5;i++){ const f=(t*4.5+i/5)%1; ctx.strokeStyle=shaded(palKey,0,1,(1-f)*(1-f)); ctx.lineWidth=1.5+(1-f)*4.5; ctx.beginPath(); ctx.arc(cx,cy,mr*f,0,Math.PI*2); ctx.stroke(); }
        ctx.fillStyle=shaded(palKey,3,1); ctx.beginPath(); ctx.arc(cx,cy,6,0,Math.PI*2); ctx.fill(); return true;
      }
      case "tvstatic": {
        const cell=12,cols=Math.ceil(w/cell),rows=Math.ceil(h/cell),r=rng(Math.floor(t*240)*2654435761);
        for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){ const v=r(); if(v>0.78){ctx.fillStyle=shaded(palKey,0,1,0.85);ctx.fillRect(x*cell,y*cell,cell,cell);} else if(v>0.48){ctx.fillStyle=shaded(palKey,5,0.6,0.55);ctx.fillRect(x*cell,y*cell,cell,cell);} }
        ctx.fillStyle="rgba(0,0,0,0.45)"; ctx.fillRect(0,((t*3.5)%1)*h,w,h*0.08); return true;
      }
    }
    return false;
  }

  window.StarfieldRetroModes = { LIST, draw };
})();

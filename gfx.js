// The picture: a live sky, painted layers, and a few thousand additive lights. Characters and props are drawn
// on a 2D overlay canvas on top (see main.js), in the same view units.
const GFX = (() => {
  const T3 = THREE;
  const glc = document.getElementById('gl'), ovc = document.getElementById('ov');
  const O = ovc.getContext('2d');
  const V = { w: 1600, h: 900, px: 1, dpr: 1, ls: 1, cssW: 1600, cssH: 900 };   // view size in units, device px per unit, layer scale
  const cam = { x: 0, y: 396, z: 1 };                                             // world camera: x, altitude, zoom
  const Q = { maxDpr: COARSE ? 2 : 1.5, emit: 1 };
  let renderer, ortho, scene;
  const rgb = (h) => { const c = hex(h); return [c[0] / 255, c[1] / 255, c[2] / 255]; };

  const quadGeo = new T3.BufferGeometry();
  quadGeo.setAttribute('position', new T3.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3));
  quadGeo.setAttribute('uv', new T3.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  quadGeo.setIndex([0, 2, 1, 0, 3, 2]);

  // ---- sky ----
  const skyU = {
    c0: { value: new T3.Vector3() }, c1: { value: new T3.Vector3() }, c2: { value: new T3.Vector3() }, c3: { value: new T3.Vector3() }, c4: { value: new T3.Vector3() },
    blobP: { value: [new T3.Vector4(), new T3.Vector4(), new T3.Vector4(), new T3.Vector4()] },
    blobC: { value: [new T3.Vector4(), new T3.Vector4(), new T3.Vector4(), new T3.Vector4()] },
    flash: { value: 0 },
  };
  const skyMat = new T3.ShaderMaterial({
    uniforms: skyU, depthTest: false, depthWrite: false, side: T3.DoubleSide,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform vec3 c0,c1,c2,c3,c4; uniform vec4 blobP[4]; uniform vec4 blobC[4]; uniform float flash; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
      void main(){
        float t = vUv.y; vec3 col;
        if (t < 0.30) col = mix(c0, c1, t / 0.30);
        else if (t < 0.58) col = mix(c1, c2, (t - 0.30) / 0.28);
        else if (t < 0.80) col = mix(c2, c3, (t - 0.58) / 0.22);
        else col = mix(c3, c4, (t - 0.80) / 0.20);
        for (int i = 0; i < 4; i++) { vec2 d = (vUv - blobP[i].xy) / blobP[i].zw; col += blobC[i].rgb * blobC[i].a * exp(-dot(d, d) * 2.6); }
        col += vec3(1.0, 0.97, 0.9) * flash;
        col += (hash(gl_FragCoord.xy) - 0.5) / 255.0 * 2.0;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  let skyMesh;

  // ---- far stars ----
  const NS = 900;
  const starU = { uView: { value: new T3.Vector2(1600, 900) }, uPx: { value: 1 }, uTime: { value: 0 }, uAlpha: { value: 1 }, uShift: { value: new T3.Vector2() }, uFade: { value: 1 } };
  let starPts;
  function buildStars() {
    const r = RNG(5);
    const p = new Float32Array(NS * 3), s = new Float32Array(NS), t = new Float32Array(NS * 3), ph = new Float32Array(NS);
    const tints = [[1, 1, 1], [1, 0.91, 0.79], [0.81, 0.88, 1], [1, 0.84, 0.92]];
    for (let i = 0; i < NS; i++) {
      p[i * 3] = r(); p[i * 3 + 1] = r(); p[i * 3 + 2] = 0;
      const k = r(); s[i] = k < 0.86 ? 1.6 + r() * 1.6 : k < 0.965 ? 3.2 + r() * 2 : 9 + r() * 7;
      const c = tints[Math.floor(r() * 4)]; t[i * 3] = c[0]; t[i * 3 + 1] = c[1]; t[i * 3 + 2] = c[2];
      ph[i] = r();
    }
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.BufferAttribute(p, 3));
    g.setAttribute('aS', new T3.BufferAttribute(s, 1));
    g.setAttribute('aT', new T3.BufferAttribute(t, 3));
    g.setAttribute('aPh', new T3.BufferAttribute(ph, 1));
    const m = new T3.ShaderMaterial({
      uniforms: starU, transparent: true, depthTest: false, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneFactor,
      vertexShader: `attribute float aS; attribute vec3 aT; attribute float aPh; uniform vec2 uView, uShift; uniform float uPx, uTime, uAlpha, uFade; varying vec4 vC; varying float vBig;
        void main(){ vec2 p = fract(position.xy + uShift); gl_Position = projectionMatrix * vec4(p * uView, 0.0, 1.0);
          float tw = 0.62 + 0.38 * sin(uTime * (0.8 + aPh * 2.4) + aPh * 40.0);
          vC = vec4(aT, uAlpha * tw * mix(1.0, pow(1.0 - p.y, 1.3), uFade)); vBig = step(8.0, aS); gl_PointSize = aS * uPx; }`,
      fragmentShader: `varying vec4 vC; varying float vBig;
        void main(){ vec2 uv = gl_PointCoord * 2.0 - 1.0; float d = length(uv);
          float a = exp(-d * d * 5.0);
          float fx = exp(-abs(uv.y) * 20.0) * pow(max(0.0, 1.0 - abs(uv.x)), 1.5), fy = exp(-abs(uv.x) * 20.0) * pow(max(0.0, 1.0 - abs(uv.y)), 1.5);
          a = mix(a, max(fx, fy) + exp(-d * d * 40.0), vBig);
          gl_FragColor = vec4(vC.rgb * vC.a * a, 0.0); }`,
    });
    starPts = new T3.Points(g, m); starPts.frustumCulled = false; starPts.renderOrder = 2; scene.add(starPts);
  }

  // ---- painted layers and sprites ----
  const texs = {}, pools = {};
  function addTexture(name, canvas, mip) {
    const old = texs[name];
    const tex = new T3.CanvasTexture(canvas);
    tex.flipY = false; tex.premultiplyAlpha = true; tex.generateMipmaps = !!mip; tex.minFilter = mip ? T3.LinearMipmapLinearFilter : T3.LinearFilter; tex.magFilter = T3.LinearFilter;
    texs[name] = { tex, w: canvas.width, h: canvas.height };
    // hand it to the graphics card now, so the first time it is shown costs nothing
    try { if (renderer && renderer.initTexture) renderer.initTexture(tex); } catch (e) {}
    // a layer painted again keeps its place: the quads that showed the old picture show the new one
    if (old) { try { old.tex.dispose(); } catch (e) {} for (const m of pools[name].list) m.material.uniforms.map.value = tex; }
    else pools[name] = { list: [], n: 0 };
  }
  const has = (name) => !!texs[name];
  function quad(name, x, y, w, h, alpha = 1, order = 10, rot = 0) {
    const t = texs[name]; if (!t || alpha <= 0.004) return;
    const p = pools[name];
    let m = p.list[p.n];
    if (!m) {
      const mat = new T3.ShaderMaterial({
        uniforms: { map: { value: t.tex }, alpha: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, side: T3.DoubleSide,
        blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform sampler2D map; uniform float alpha; varying vec2 vUv; void main(){ gl_FragColor = texture2D(map, vUv) * alpha; }',
      });
      m = new T3.Mesh(quadGeo, mat); m.frustumCulled = false; scene.add(m); p.list.push(m);
    }
    p.n++;
    m.visible = true; m.renderOrder = order;
    m.position.set(x, y, 0); m.scale.set(w, h, 1); m.rotation.z = rot;
    m.material.uniforms.alpha.value = alpha;
  }
  // a full painted frame (1600x900 design), fitted to cover the view; dy shifts it down in view units, s scales about (fx, fy)
  function frame(name, dy = 0, alpha = 1, order = 10, o = {}) {
    const s = V.ls * (o.s ?? 1);
    const fx = o.fx ?? 800, fy = o.fy ?? 900;
    const ax = o.ax ?? V.w / 2, ay = o.ay ?? V.h;                 // where the focus point lands in the view
    quad(name, ax - fx * s + (o.dx ?? 0), ay - fy * s + dy, 1600 * s, 900 * s, alpha, order);
    return { x: ax - fx * s + (o.dx ?? 0), y: ay - fy * s + dy, s };
  }

  // ---- lights ----
  const MAXP = 11000, MAXSIM = 8000;
  const aPos = new Float32Array(MAXP * 3), aSize = new Float32Array(MAXP), aCol = new Float32Array(MAXP * 4), aShape = new Float32Array(MAXP * 2);
  const P = {
    n: 0, x: new Float32Array(MAXSIM), y: new Float32Array(MAXSIM), vx: new Float32Array(MAXSIM), vy: new Float32Array(MAXSIM),
    life: new Float32Array(MAXSIM), max: new Float32Array(MAXSIM), size: new Float32Array(MAXSIM), r: new Float32Array(MAXSIM), g: new Float32Array(MAXSIM), b: new Float32Array(MAXSIM),
    a: new Float32Array(MAXSIM), grav: new Float32Array(MAXSIM), drag: new Float32Array(MAXSIM), shape: new Float32Array(MAXSIM), space: new Float32Array(MAXSIM), pw: new Float32Array(MAXSIM), tail: new Float32Array(MAXSIM),
  };
  let count = 0, ptsGeo, ptsMat;
  const ptsU = { uCam: { value: new T3.Vector3(0, 0, 1) }, uView: { value: new T3.Vector2(1600, 900) }, uPx: { value: 1 } };
  function buildPoints() {
    ptsGeo = new T3.BufferGeometry();
    for (const [n, arr, k] of [['position', aPos, 3], ['aSize', aSize, 1], ['aCol', aCol, 4], ['aShape', aShape, 2]]) {
      const at = new T3.BufferAttribute(arr, k); at.setUsage(T3.DynamicDrawUsage); ptsGeo.setAttribute(n, at);
    }
    ptsMat = new T3.ShaderMaterial({
      uniforms: ptsU, transparent: true, depthTest: false, depthWrite: false, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneFactor,
      vertexShader: `attribute float aSize; attribute vec4 aCol; attribute vec2 aShape; uniform vec3 uCam; uniform vec2 uView; uniform float uPx; varying vec4 vCol; varying float vShape;
        void main(){ float sp = aShape.y;
          vec2 v = sp > 0.5 ? position.xy : vec2(uView.x * 0.5 + (position.x - uCam.x) * uCam.z, uView.y * 0.5 - (position.y - uCam.y) * uCam.z);
          gl_Position = projectionMatrix * vec4(v, 0.0, 1.0);
          gl_PointSize = max(1.0, aSize * uPx * (sp > 0.5 ? 1.0 : uCam.z)); vCol = aCol; vShape = aShape.x; }`,
      fragmentShader: `varying vec4 vCol; varying float vShape;
        void main(){ vec2 uv = gl_PointCoord * 2.0 - 1.0; float d = length(uv); float a;
          if (vShape < 0.5) a = exp(-d * d * 7.0) * 0.95 + pow(max(0.0, 1.0 - d), 2.2) * 0.22;
          else if (vShape < 1.5) { float fx = exp(-abs(uv.y) * 22.0) * pow(max(0.0, 1.0 - abs(uv.x)), 1.5), fy = exp(-abs(uv.x) * 22.0) * pow(max(0.0, 1.0 - abs(uv.y)), 1.5); a = max(fx, fy) + exp(-d * d * 34.0) * 0.8; }
          else if (vShape < 2.5) a = smoothstep(0.10, 0.0, abs(d - 0.84)) * 0.9;
          else a = pow(max(0.0, 1.0 - d), 1.7) * 0.5;
          gl_FragColor = vec4(vCol.rgb * vCol.a * a, 0.0); }`,
    });
    const pts = new T3.Points(ptsGeo, ptsMat); pts.frustumCulled = false; pts.renderOrder = 50; scene.add(pts);
  }
  // a particle that lives on its own. c = [r,g,b]; o: grav, drag, shape, space(1 = view units), pw (fade curve)
  function emit(x, y, vx, vy, life, size, c, a = 1, o) {
    if (P.n >= MAXSIM) return;
    const i = P.n++;
    P.x[i] = x; P.y[i] = y; P.vx[i] = vx; P.vy[i] = vy; P.life[i] = life; P.max[i] = life; P.size[i] = size;
    P.r[i] = c[0]; P.g[i] = c[1]; P.b[i] = c[2]; P.a[i] = a;
    P.grav[i] = o ? (o.grav || 0) : 0; P.drag[i] = o ? (o.drag || 0) : 0; P.shape[i] = o ? (o.shape || 0) : 0; P.space[i] = o ? (o.space || 0) : 0; P.pw[i] = o ? (o.pw || 1) : 1; P.tail[i] = o ? (o.tail || 0) : 0;
  }
  function step(dt) {
    for (let i = 0; i < P.n; i++) {
      P.life[i] -= dt;
      if (P.life[i] <= 0) {
        const j = --P.n;
        if (i !== j) for (const k in P) if (k !== 'n') P[k][i] = P[k][j];
        i--; continue;
      }
      const sgn = P.space[i] > 0.5 ? 1 : -1;                // gravity pulls altitude down, view-y up
      P.vy[i] += P.grav[i] * sgn * dt;
      if (P.drag[i]) { const f = Math.exp(-P.drag[i] * dt); P.vx[i] *= f; P.vy[i] *= f; }
      P.x[i] += P.vx[i] * dt; P.y[i] += P.vy[i] * dt;
    }
  }
  function clearParticles() { P.n = 0; }
  // streaks behind the fast ones: what makes a burst look like a firework. Drawn on the overlay, under the characters.
  function tails() {
    O.save(); O.globalCompositeOperation = 'lighter'; O.lineCap = 'round';
    for (let i = 0; i < P.n; i++) {
      const tl = P.tail[i]; if (!tl) continue;
      const t = P.life[i] / P.max[i], a = P.a[i] * Math.pow(t, P.pw[i]) * 0.75; if (a < 0.02) continue;
      const sp = P.space[i] > 0.5, x = sp ? P.x[i] : wx(P.x[i]), y = sp ? P.y[i] : wy(P.y[i]);
      if (x < -80 || x > V.w + 80 || y < -80 || y > V.h + 80) continue;
      const k = sp ? 1 : cam.z, dx = -P.vx[i] * tl * k, dy = (sp ? -P.vy[i] : P.vy[i]) * tl * k;
      const g = O.createLinearGradient(x, y, x + dx, y + dy), c = `${Math.round(P.r[i] * 255)},${Math.round(P.g[i] * 255)},${Math.round(P.b[i] * 255)}`;
      g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`);
      O.strokeStyle = g; O.lineWidth = Math.max(1, P.size[i] * 0.2 * k * (0.5 + 0.5 * t));
      O.beginPath(); O.moveTo(x, y); O.lineTo(x + dx, y + dy); O.stroke();
    }
    O.restore();
  }
  // a light drawn for this frame only
  function sprite(x, y, size, c, a = 1, shape = 0, space = 0) {
    if (count >= MAXP || a <= 0.003) return;
    const i = count++;
    aPos[i * 3] = x; aPos[i * 3 + 1] = y; aSize[i] = size;
    aCol[i * 4] = c[0]; aCol[i * 4 + 1] = c[1]; aCol[i * 4 + 2] = c[2]; aCol[i * 4 + 3] = a;
    aShape[i * 2] = shape; aShape[i * 2 + 1] = space;
  }
  function burst(x, y, n, speed, c, o = {}) {
    n = Math.round(n * Q.emit);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, z = Math.random() * 2 - 1, rr = Math.sqrt(1 - z * z * 0.86), sp = speed * rr * (0.8 + Math.random() * 0.3);
      const cc = o.cols ? o.cols[Math.floor(Math.random() * o.cols.length)] : c;
      emit(x, y, Math.cos(a) * sp, Math.sin(a) * sp, (o.life || 1.2) * (0.6 + Math.random() * 0.7), (o.size || 9) * (0.6 + Math.random() * 0.8), cc, o.a || 1,
        { grav: o.grav ?? 220, drag: o.drag ?? 1.6, space: o.space || 0, pw: 1.6, shape: Math.random() < (o.flares ?? 0.12) ? 1 : 0, tail: o.tail || 0 });
    }
  }

  // ---- frame ----
  function begin() {
    count = 0;
    for (const k in pools) { const p = pools[k]; for (let i = 0; i < p.list.length; i++) p.list[i].visible = false; p.n = 0; }
    const k = ovc.width / V.w;
    O.setTransform(1, 0, 0, 1, 0, 0); O.clearRect(0, 0, ovc.width, ovc.height); O.setTransform(k, 0, 0, k, 0, 0);
    O.globalAlpha = 1; O.globalCompositeOperation = 'source-over';
  }
  function end(time) {
    // live particles go in after this frame's sprites
    for (let i = 0; i < P.n && count < MAXP; i++) {
      const j = count++, t = P.life[i] / P.max[i];
      aPos[j * 3] = P.x[i]; aPos[j * 3 + 1] = P.y[i]; aSize[j] = P.size[i] * (0.45 + 0.55 * t);
      aCol[j * 4] = P.r[i]; aCol[j * 4 + 1] = P.g[i]; aCol[j * 4 + 2] = P.b[i]; aCol[j * 4 + 3] = P.a[i] * Math.pow(t, P.pw[i]);
      aShape[j * 2] = P.shape[i]; aShape[j * 2 + 1] = P.space[i];
    }
    ptsGeo.setDrawRange(0, count);
    for (const n of ['position', 'aSize', 'aCol', 'aShape']) { const at = ptsGeo.attributes[n]; at.needsUpdate = true; if (at.updateRange) { at.updateRange.offset = 0; at.updateRange.count = count * at.itemSize; } }
    ptsU.uCam.value.set(cam.x, cam.y, cam.z);
    starU.uTime.value = time;
    renderer.render(scene, ortho);
  }
  function setSky(cols, blobs) {
    for (let i = 0; i < 5; i++) skyU['c' + i].value.set(cols[i][0], cols[i][1], cols[i][2]);
    for (let i = 0; i < 4; i++) {
      const b = blobs && blobs[i];
      if (b) { skyU.blobP.value[i].set(b[0], b[1], b[2], b[3]); skyU.blobC.value[i].set(b[4][0], b[4][1], b[4][2], b[5]); }
      else skyU.blobC.value[i].set(0, 0, 0, 0);
    }
  }
  function setStars(alpha, shiftX, shiftY, fade) { starU.uAlpha.value = alpha; starU.uShift.value.set(shiftX, shiftY); starU.uFade.value = fade; }

  function resize() {
    const w = Math.max(200, window.innerWidth), h = Math.max(200, window.innerHeight);
    const aspect = w / h;
    V.w = clamp(900 * aspect, 800, 1600); V.h = V.w / aspect; V.cssW = w; V.cssH = h;
    V.dpr = Math.min(window.devicePixelRatio || 1, Q.maxDpr);
    if (w * h * V.dpr * V.dpr > 3.4e6) V.dpr = Math.max(1, Math.sqrt(3.4e6 / (w * h)));
    V.px = w / V.w * V.dpr; V.ls = Math.max(V.w / 1600, V.h / 900);
    renderer.setPixelRatio(V.dpr); renderer.setSize(w, h, false);
    ovc.width = Math.round(w * V.dpr); ovc.height = Math.round(h * V.dpr);
    ortho.right = V.w; ortho.bottom = V.h; ortho.updateProjectionMatrix();
    skyMesh.scale.set(V.w, V.h, 1);
    starU.uView.value.set(V.w, V.h); starU.uPx.value = V.px / 1.25;
    ptsU.uView.value.set(V.w, V.h); ptsU.uPx.value = V.px;
  }
  function init() {
    renderer = new T3.WebGLRenderer({ canvas: glc, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    renderer.setClearColor(0x0b0836, 1);
    scene = new T3.Scene();
    ortho = new T3.OrthographicCamera(0, 1600, 0, 900, -10, 10);
    skyMesh = new T3.Mesh(quadGeo, skyMat); skyMesh.frustumCulled = false; skyMesh.renderOrder = 0; scene.add(skyMesh);
    buildStars(); buildPoints(); resize();
    window.addEventListener('resize', resize);
  }
  const wx = (x) => V.w / 2 + (x - cam.x) * cam.z;
  const wy = (alt) => V.h / 2 - (alt - cam.y) * cam.z;
  const toWorld = (vx, vy) => [cam.x + (vx - V.w / 2) / cam.z, cam.y - (vy - V.h / 2) / cam.z];

  return { init, resize, V, cam, Q, O, rgb, addTexture, has, quad, frame, emit, step, sprite, burst, tails, begin, end, setSky, setStars, clearParticles, wx, wy, toWorld, skyU, get particles() { return P.n; } };
})();

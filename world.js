// Draws the world from the flight's state: sky, painted layers, lights, the sparks and the things they swing on.
const WORLD = (() => {
  const { V, cam, O, rgb } = GFX;
  const S = SIM.S, A = SIM.A;
  const C = {};
  for (const k in CITY) C[k] = rgb(CITY[k]);
  const WHITE = [1, 1, 1], WARM = rgb('#fff1c2'), GOLD = rgb('#ffc94d'), AMBER = rgb('#ffa93a'), AQUA = rgb('#8ff0ff'), PEARL = rgb('#fff3e0'), PINK = rgb('#ff8fc0'), ROSE = rgb('#ff6f9c');
  const FW = [rgb('#ffbe2e'), rgb('#ff9a2a'), rgb('#ffd257'), rgb('#ff7a45')];
  const info = {};                      // facts about painted layers (city positions on the map, and so on)
  let time = 0, blinkT = 2, blink = 0, decoT = 0, trainX = 0, target = null;
  // the colour this flight's spark was born with
  const hero = { i: 1, hex: SPARKS[1], c3: rgb(SPARKS[1]) };
  function setHero(i) { const n = SPARKS.length; hero.i = ((i | 0) % n + n) % n; hero.hex = SPARKS[hero.i]; hero.c3 = rgb(hero.hex); S.col = hero.i; }
  const vis = { hintRing: 0 };

  // ---- sky: colours by altitude ----
  const sk = (cols) => cols.map(rgb);
  const SKY = [
    [0, sk(['#150c4a', '#35189a', '#7d2ba6', '#e2528a', '#ffb070']), [[0.26, 0.96, 0.6, 0.26, rgb('#ffb86b'), 0.4], [0.8, 0.95, 0.45, 0.2, rgb('#ff6f9c'), 0.26]]],
    [1500, sk(['#130b48', '#2c1994', '#5a2bb0', '#b84a9c', '#f58f7c']), [[0.3, 1.0, 0.6, 0.24, rgb('#ffb86b'), 0.25]]],
    [3400, sk(['#0b0a3c', '#2440c0', '#8fe6ff', '#58c9ee', '#2a3fb0']), [[0.75, 0.36, 0.5, 0.2, rgb('#7a5cff'), 0.3], [0.2, 0.37, 0.4, 0.14, rgb('#3fe0d0'), 0.2]]],
    [7500, sk(['#0b0a3c', '#2440c0', '#8fe6ff', '#58c9ee', '#2a3fb0']), [[0.75, 0.36, 0.5, 0.2, rgb('#7a5cff'), 0.3], [0.2, 0.37, 0.4, 0.14, rgb('#3fe0d0'), 0.2]]],
    [8700, sk(['#0c0a42', '#1d1c90', '#4038c8', '#8a76ee', '#e6c2f6']), [[0.5, 0.66, 0.7, 0.14, rgb('#ffd9f0'), 0.35], [0.8, 0.2, 0.4, 0.3, rgb('#7a5cff'), 0.25]]],
    [11900, sk(['#0c0a42', '#1d1c90', '#4038c8', '#8a76ee', '#e6c2f6']), [[0.5, 0.66, 0.7, 0.14, rgb('#ffd9f0'), 0.35], [0.8, 0.2, 0.4, 0.3, rgb('#7a5cff'), 0.25]]],
    [13100, sk(['#0a0838', '#12126c', '#17197e', '#221f96', '#2a22a0']), [[0.7, 0.3, 0.48, 0.48, rgb('#7b3fe0'), 0.4], [0.4, 0.14, 0.35, 0.26, rgb('#ff5fa8'), 0.2], [0.92, 0.84, 0.32, 0.33, rgb('#2fd0e0'), 0.2], [0.16, 0.33, 0.26, 0.29, rgb('#3f6fff'), 0.22]]],
    [17400, sk(['#0c0940', '#17157a', '#1f1c8e', '#2a24a6', '#3229b4']), [[0.7, 0.26, 0.5, 0.5, rgb('#7b3fe0'), 0.42], [0.35, 0.2, 0.35, 0.26, rgb('#ff5fa8'), 0.22], [0.9, 0.8, 0.32, 0.33, rgb('#2fd0e0'), 0.2]]],
    [19700, sk(['#241a86', '#3b2cb4', '#5a45d8', '#8a74f0', '#b9a6ff']), [[0.5, 0.0, 0.8, 0.6, rgb('#fff1c2'), 0.5]]],
  ];
  const SKY_END = [sk(['#0a0836', '#161478', '#1a1786', '#3c2cc0', '#7a5cf0']), [[0.72, 0.33, 0.48, 0.42, rgb('#7b3fe0'), 0.38], [0.35, 0.58, 0.39, 0.29, rgb('#ff5fa8'), 0.16], [0.12, 0.7, 0.32, 0.27, rgb('#2fd0e0'), 0.2], [0.94, 0.71, 0.26, 0.22, rgb('#2fd0e0'), 0.16]]];
  function skyAt(alt) {
    let i = 0; while (i < SKY.length - 2 && alt > SKY[i + 1][0]) i++;
    const a = SKY[i], b = SKY[i + 1], t = smooth(ramp(alt, a[0], b[0]));
    const cols = a[1].map((c, k) => [lerp(c[0], b[1][k][0], t), lerp(c[1], b[1][k][1], t), lerp(c[2], b[1][k][2], t)]);
    const blobs = [];
    for (const bl of a[2]) blobs.push([bl[0], bl[1], bl[2], bl[3], bl[4], bl[5] * (1 - t)]);
    for (const bl of b[2]) if (blobs.length < 4) blobs.push([bl[0], bl[1], bl[2], bl[3], bl[4], bl[5] * t]);
    return [cols, blobs];
  }

  // ---- the moon: a dot that becomes a place ----
  const MOON = [[0, 0.92, 0.115, 38], [3300, 0.9, 0.13, 58], [8300, 0.87, 0.15, 80], [12600, 0.85, 0.19, 118], [15500, 0.8, 0.23, 190], [17400, 0.74, 0.26, 280], [19000, 0.6, 0.2, 620], [19700, 0.5, 0.05, 1100]];
  function moonAt(alt) {
    let i = 0; while (i < MOON.length - 2 && alt > MOON[i + 1][0]) i++;
    const a = MOON[i], b = MOON[i + 1], t = smooth(ramp(alt, a[0], b[0]));
    const tall = V.w < 1000 ? 0.13 * (1 - smooth(ramp(alt, 15500, 19000))) : 0;          // on a phone, keep it clear of the words
    return [lerp(a[1], b[1], t) * V.w, (lerp(a[2], b[2], t) + tall) * V.h, lerp(a[3], b[3], t) * (V.w < 1000 ? 0.8 : 1)];
  }

  // ---- little constellations of what the company does: easter eggs in the high sky ----
  // each: name, points (x,y in a 100 box, y down), lines (index pairs)
  const SIGNS = [
    { n: 'the Train', p: [[5, 60], [28, 60], [28, 40], [50, 40], [50, 60], [95, 60], [95, 30], [70, 30], [70, 60], [20, 74], [80, 74]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]], at: [-560, 13250] },
    { n: 'the Heartbeat', p: [[0, 55], [26, 55], [36, 30], [48, 82], [60, 18], [70, 55], [100, 55]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6]], at: [-300, 13900] },
    { n: 'the Lock', p: [[22, 48], [78, 48], [78, 95], [22, 95], [32, 48], [32, 26], [50, 8], [68, 26], [68, 48], [50, 70]], l: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 8]], at: [-520, 14700] },
    { n: 'the Paper Plane', p: [[2, 44], [98, 6], [60, 94], [46, 58], [2, 44], [46, 58], [98, 6]], l: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 1]], at: [-260, 15350] },
    { n: 'the Tick', p: [[6, 56], [36, 88], [96, 12]], l: [[0, 1], [1, 2]], at: [-580, 15950] },
    { n: 'the Turbine', p: [[50, 44], [50, 2], [88, 66], [12, 66], [50, 98]], l: [[0, 1], [0, 2], [0, 3], [0, 4]], at: [-320, 16500] },
    { n: 'the Shield', p: [[50, 4], [92, 20], [86, 62], [50, 96], [14, 62], [8, 20]], l: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0]], at: [-500, 17050] },
    { n: 'the Neural Net', p: [[8, 20], [8, 50], [8, 80], [50, 32], [50, 68], [92, 50]], l: [[0, 3], [0, 4], [1, 3], [1, 4], [2, 3], [2, 4], [3, 5], [4, 5]], at: [-240, 17750] },
  ];

  let signDim = 0;
  function heroView() { return [GFX.wx(S.hero.x), GFX.wy(S.hero.y)]; }

  // ---- one spark: lights now, body later (bodies are drawn on the overlay, after everything) ----
  const bodies = [];
  function sparkAt(x, y, vx, vy, s, col, c3, gaze, tint, a = 1, space = 0) {
    GFX.sprite(x, y, s * 13, c3, 0.5 * a, 3, space);
    GFX.sprite(x, y, s * 5.4, c3, 0.9 * a, 0, space);
    GFX.sprite(x, y, s * 6.5, WHITE, 0.6 * a, 1, space);
    bodies.push([x, y, vx, vy, s, col, gaze, tint, a, space]);
  }
  function blinkStep(dt) { blinkT -= dt; if (blinkT < 0) { blink = 1; if (blinkT < -0.12) { blink = 0; blinkT = 1.6 + Math.random() * 3.4; } } }
  function drawBodies() {
    for (const [x, y, vx, vy, s, col, gaze, tint, a, space] of bodies) {
      const px = space ? x : GFX.wx(x), py = space ? y : GFX.wy(y);
      if (px < -60 || px > V.w + 60 || py < -60 || py > V.h + 60) continue;
      const sp = Math.hypot(vx, vy), st = 1 + Math.min(sp / 2600, 0.32);
      const rot = Math.atan2(-vy, vx);
      O.globalAlpha = a;
      sparkBody(O, px, py, s * (space ? 1 : cam.z), gaze, col, true, tint, blink, st, 1 / st, rot);
    }
    O.globalAlpha = 1;
    bodies.length = 0;
  }

  function trailFrom(x0, y0, x1, y1, c3, size, life, dt) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.min(14, Math.max(1, Math.round(d / 7 * GFX.Q.emit)));
    for (let i = 0; i < n; i++) {
      const t = (i + Math.random()) / n;
      GFX.emit(lerp(x0, x1, t) + (Math.random() - 0.5) * 3, lerp(y0, y1, t) + (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18 - 14, life * (0.7 + Math.random() * 0.6), size * (0.7 + Math.random() * 0.5), c3, 0.85, { pw: 1.5 });
    }
    if (Math.random() < dt * 22) GFX.emit(x1 + (Math.random() - 0.5) * 16, y1 + (Math.random() - 0.5) * 16, (Math.random() - 0.5) * 50, (Math.random() - 0.5) * 50 - 30, 0.9 + Math.random() * 0.8, 5 + Math.random() * 5, WHITE, 0.9, { shape: Math.random() < 0.4 ? 1 : 0, grav: 40, pw: 1.2 });
  }

  // ---- anchors ----
  function drawAnchor(a) {
    const vy = GFX.wy(a.y); if (vy < -160 || vy > V.h + 160) return;
    const vx = GFX.wx(a.x);
    const pulse = 0.8 + 0.2 * Math.sin(time * 2.4 + a.ph);
    const hot = a.glowT, isT = a === target && !S.hero.anchor && S.mode === 'play';
    const lit = a.lit ? 1 : 0;
    let c = GOLD, size = 44;
    switch (a.type) {
      case 'ember': c = GOLD; break;
      case 'chime': c = AQUA; size = 26; break;
      case 'buoy': c = AQUA; size = 46; break;
      case 'turbine': c = PEARL; size = 40; break;
      case 'lantern': c = GOLD; size = 50; break;
      case 'heart': c = ROSE; size = 52; break;
      case 'sat': c = WARM; size = 54; break;
      case 'star': c = rgb('#dfe6ff'); size = 44; break;
      case 'plane': c = WARM; size = 50; break;
    }
    let beat = 1;
    if (a.type === 'heart') { const p = (time * 1.15) % 1; beat = 1 + 0.6 * Math.exp(-Math.pow((p - 0.1) / 0.05, 2)) + 0.4 * Math.exp(-Math.pow((p - 0.32) / 0.05, 2)); }
    GFX.sprite(a.x, a.y, size * 2.6 * beat, c, 0.3 * pulse + 0.3 * hot, 3);
    GFX.sprite(a.x, a.y, size * (0.9 + 0.5 * hot) * beat, c, 0.75 * pulse + 0.25 * hot);
    if (a.type !== 'chime' || lit) GFX.sprite(a.x, a.y, size * (lit ? 1.5 : 0.95) + 30 * hot, WHITE, lit ? 0.95 : 0.5 * pulse, 1);
    if (lit && a.type !== 'chime') GFX.sprite(a.x, a.y, size * 0.5, WHITE, 0.9);
    if (isT) GFX.sprite(a.x, a.y, 92 + 10 * Math.sin(time * 6), WHITE, 0.5 + vis.hintRing * 0.4, 2);
    // props
    const z = cam.z;
    if (a.type === 'sat') drawSatellite(O, vx, vy, -0.38 + 0.25 * Math.sin(time * 0.3 + a.ph), z);
    else if (a.type === 'lantern' || a.type === 'heart') {
      drawLantern(O, vx, vy, 1.15 * z, 0.08 * Math.sin(time * 1.3 + a.ph));
      if (a.type === 'heart') { O.strokeStyle = 'rgba(255,255,255,0.9)'; O.lineWidth = 1.6; O.lineJoin = 'round'; O.beginPath(); const y0 = vy + 30; O.moveTo(vx - 22, y0); O.lineTo(vx - 9, y0); O.lineTo(vx - 5, y0 - 8); O.lineTo(vx, y0 + 9); O.lineTo(vx + 5, y0 - 12); O.lineTo(vx + 9, y0); O.lineTo(vx + 22, y0); O.stroke(); }
    }
    else if (a.type === 'turbine') drawTurbine(O, vx, vy, time * 1.6 + a.ph, 1.2 * z);
    else if (a.type === 'plane') {
      drawPlane(O, vx, vy, 1.5 * z, a.dir);
      const bl = (time * 1.4) % 1 < 0.12 ? 1 : 0.15;
      GFX.sprite(a.x - a.dir * 180, a.y + 90, 40, rgb('#ff5a5a'), bl);
    }
  }

  // ---- the river of light ----
  function drawRiver(dt) {
    const lo = cam.y - V.h / 2 / cam.z - 80, hi = cam.y + V.h / 2 / cam.z + 80;
    if (hi < A.s2 - 200 || lo > A.s3 + 200) return;
    const a0 = Math.max(lo, A.s2 - 120), a1 = Math.min(hi, A.s3 + 160);
    const fade = (a) => smooth(ramp(a, A.s2 - 120, A.s2 + 200)) * (1 - smooth(ramp(a, A.s3 - 200, A.s3 + 160)));
    const colAt = (a) => { const t = ramp(a, A.s2, A.s3); return [lerp(GOLD[0], AQUA[0], t), lerp(GOLD[1], AQUA[1], t), lerp(GOLD[2], AQUA[2], t)]; };
    for (let a = Math.ceil(a0 / 70) * 70; a < a1; a += 70) {
      const f = fade(a); if (f <= 0) continue;
      const X = SIM.riverX(a), c = colAt(a);
      GFX.sprite(X, a, 330 + SIM.mouth(a) * 1.6, c, 0.11 * f, 3);
      for (let k = 0; k < 3; k++) { const ph = a * 0.011 - time * 2.2 + k * 2.1; GFX.sprite(X + Math.sin(ph) * (46 + k * 22), a, 16, WHITE, 0.28 * f * (0.6 + 0.4 * Math.sin(ph * 1.7))); }
    }
    // the ribbon itself: wide soft light, and threads of brighter water running up it
    const pts = []; for (let a = a0; a <= a1 + 1; a += 36) pts.push([GFX.wx(SIM.riverX(a)), GFX.wy(a), a]);
    if (pts.length > 1) {
      const z = cam.z;
      const grad = (alpha, wh) => { const gr = O.createLinearGradient(0, pts[0][1], 0, pts[pts.length - 1][1]); for (let i = 0; i <= 6; i++) { const a = lerp(a0, a1, i / 6), c = colAt(a); gr.addColorStop(i / 6, `rgba(${Math.round(lerp(c[0], 1, wh) * 255)},${Math.round(lerp(c[1], 1, wh) * 255)},${Math.round(lerp(c[2], 1, wh) * 255)},${(alpha * fade(a)).toFixed(3)})`); } return gr; };
      const path = (off, ph) => { O.beginPath(); pts.forEach((p, i) => { const x = p[0] + (off ? Math.sin(p[2] * 0.006 + time * 1.3 + ph) * off * z : 0) ; i ? O.lineTo(x, p[1]) : O.moveTo(x, p[1]); }); };
      O.save(); O.globalCompositeOperation = 'lighter'; O.lineCap = 'round'; O.lineJoin = 'round';
      path(0);
      for (let k = 0; k < 9; k++) { O.lineWidth = (270 - k * 30) * z; O.strokeStyle = grad(0.024 + k * 0.004, k * 0.05); O.stroke(); }
      O.lineWidth = 9 * z; O.strokeStyle = grad(0.3, 0.6); O.stroke();
      for (let k = 0; k < 5; k++) { path(60, k * 1.3); O.setLineDash([22 + k * 6, 130 + k * 31]); O.lineDashOffset = -time * (330 + k * 70); O.lineWidth = 2.2 * z; O.strokeStyle = grad(0.42, 0.75); O.stroke(); }
      O.restore();
    }
    const n = Math.round(360 * dt * GFX.Q.emit * (V.h / 900));
    for (let i = 0; i < n; i++) {
      const a = lerp(a0, a1, Math.random()), f = fade(a); if (Math.random() > f) continue;
      const X = SIM.riverX(a) + (Math.random() + Math.random() + Math.random() - 1.5) * (150 + SIM.mouth(a) * 0.9);
      const dX = (SIM.riverX(a + 12) - SIM.riverX(a - 12)) / 24, tl = Math.hypot(dX, 1), sp = 240 + Math.random() * 260;
      GFX.emit(X, a, dX / tl * sp, sp / tl, 0.7 + Math.random() * 0.8, 6 + Math.random() * 9, Math.random() < 0.25 ? WHITE : colAt(a), 0.75, { pw: 1.3, shape: Math.random() < 0.08 ? 1 : 0 });
    }
  }

  // ---- everything, once a frame ----
  function draw(t, dt, mode) {
    time = t;
    const h = S.hero, alt = cam.y;
    target = (mode === 'play' && !h.anchor) ? SIM.findAnchor() : null;

    const [cols, blobs] = skyAt(alt);
    GFX.setSky(cols, blobs);
    GFX.setStars(lerp(0.5, 1, smooth(ramp(alt, 0, 9000))), cam.x * 0.00002, -alt * 0.000012, 1 - smooth(ramp(alt, 1500, 9000)));

    // moon
    const [mx, my, mr] = moonAt(alt), ms = mr * 512 / 470;
    GFX.quad('moon', mx - ms, my - ms, ms * 2, ms * 2, 1, 6);
    if (mr < 200) GFX.sprite(mx, my, Math.min(mr * 7, 500), PEARL, 0.4, 3, 1);
    info.moon = [mx, my, mr];

    // Coimbra
    if (alt < 2600) {
      const z = 1 + (cam.z - 1) * 0.5;
      const f = GFX.frame('hill', (alt - 396) * 0.42, 1, 10, { dx: -cam.x * 0.22, s: z * 1.1, fx: 800 + (V.w < 1000 ? -330 : 0) });
      info.hill = f;
      // easter egg: a small train with lit windows along the far bank
      trainX = (trainX + dt * 34) % 2400;
      const ty = f.y + 838 * f.s; if (ty < V.h + 20) drawTrain(O, f.x + (1900 - trainX) * f.s, ty, f.s * 1.5);
      decoT -= dt;
      if (decoT < 0 && mode !== 'boot') {
        decoT = 0.7 + Math.random() * 1.3;
        const c = [rgb('#ff8fc0'), rgb('#6ff0e0'), rgb('#b796ff'), rgb('#ffd166'), rgb('#5aa2ff')][Math.floor(Math.random() * 5)];
        GFX.burst(cam.x + (Math.random() - 0.5) * 1700, alt + (Math.random() - 0.3) * 520, 54, 190, c, { size: 7, life: 1.4, grav: 90, drag: 1.5, flares: 0.2, a: 0.85, tail: 0.12 });
      }
    }
    // the country
    if (alt > 1600 && alt < 9000 && GFX.has('map')) {
      // the country comes up out of the dusk slowly, and is already there before the river needs it
      const up = 1 - smooth(ramp(alt, 1700, 3400)), out = smooth(ramp(alt, 7500, 8600));
      const s = lerp(1.22, 1.12, ramp(alt, 3500, 7600));
      const f = GFX.frame('map', up * 430 + (alt - 3500) * 0.03 * (alt > 3500 ? 1 : 0) + out * 800, smooth(ramp(alt, 1700, 2900)), 10, { s, dx: -cam.x * 0.1, fx: info.mapData.cities.coimbra[0] + 14 });
      info.map = f;
      // easter egg: something small and bright runs the line from Lisboa to Porto
      const rl = info.mapData.rail, k = (time * 0.035) % 1, p = rl[Math.floor(k * (rl.length - 1))], ma = smooth(ramp(alt, 1700, 2900));
      for (let i = 2; i >= 0; i--) { const q = rl[Math.floor(((k - i * 0.011 + 1) % 1) * (rl.length - 1))]; GFX.sprite(f.x + q[0] * f.s, f.y + q[1] * f.s, 14 - i * 3, i ? GOLD : WARM, (1 - i * 0.25) * ma, 0, 1); }
      GFX.sprite(f.x + p[0] * f.s, f.y + p[1] * f.s, 30, GOLD, 0.35 * ma, 3, 1);
    }
    // the weather, from above
    if (alt > 7300 && alt < 13400 && GFX.has('clouds')) {
      const up = 1 - smooth(ramp(alt, 7500, 8600)), out = smooth(ramp(alt, 12000, 13300));
      GFX.frame('clouds', up * 700 + 40 + (alt - 8600) * 0.045 * (alt > 8600 ? 1 : 0) + out * 900, 1, 10, { dx: -cam.x * 0.12, s: 1.07 });
      for (const is of S.islands) {
        const iy = GFX.wy(is.y); if (iy < -400 || iy > V.h + 400) continue;
        const w = 620 * 1.25 * cam.z, hh = 330 * 1.25 * cam.z;
        GFX.quad('island' + is.v, GFX.wx(is.x) - w / 2, iy - hh * 0.3, w, hh, 1, 20);
      }
    }
    if (alt > 7300 && alt < 8700 && mode === 'play') {                     // punching through the cloud deck
      const n = Math.round(60 * dt * smooth(ramp(alt, 7300, 7700)) * (1 - smooth(ramp(alt, 8300, 8700))));
      for (let i = 0; i < n; i++) GFX.emit(cam.x + (Math.random() - 0.5) * V.w * 1.2, alt + V.h * 0.6, (Math.random() - 0.5) * 60, -120 - Math.random() * 220, 2.2, 150 + Math.random() * 100, PEARL, 0.16, { shape: 3, pw: 0.8 });
    }
    // the Earth
    if (alt > 11800 && GFX.has('earth')) {
      const up = 1 - smooth(ramp(alt, 12000, 13200));
      const f = GFX.frame('earth', up * 760 + 110 + (alt - 13200) * 0.075 * (alt > 13200 ? 1 : 0), 1, 10, { dx: -cam.x * 0.08, s: 1.06, fx: V.w < 1000 ? 560 : 800 });
      info.earth = f;
    }
    // easter eggs in the high sky
    if (alt > 12300) {
      // while the story is speaking, the ones behind its words step back
      const cap = document.getElementById('cap'), speaking = cap && cap.classList.contains('on') && !cap.classList.contains('low');
      signDim += ((speaking ? 1 : 0) - signDim) * Math.min(1, dt * 4);
      for (const sg of SIGNS) {
        let cx = V.w / 2 + (sg.at[0] * (V.w / 1600) - cam.x * 0.35); const cy = V.h / 2 - (sg.at[1] - alt) * 0.55, sz = 2;
        if (cy < -240 || cy > V.h + 240) continue;
        cx = clamp(cx, 62 * sz, V.w - 62 * sz);                          // a narrow screen keeps them whole
        const [hx, hy] = heroView(), near = 1 - smooth(ramp(Math.hypot(hx - cx, hy - cy), 220, 600));
        const back = 1 - signDim * 0.8 * (1 - smooth(ramp(cy, V.h * 0.3, V.h * 0.46))), al = (0.5 + 0.5 * near) * back;
        // each one lights up the first time you come close
        if (near > 0.5 && !(sg.litT <= S.t)) { sg.litT = S.t; GFX.emit(cx, cy, 0, 0, 0.7, 300, WHITE, 0.5, { shape: 2, pw: 0.6, space: 1 }); for (const p of sg.p) GFX.burst(cx + (p[0] - 50) * sz, cy + (p[1] - 50) * sz, 5, 70, WARM, { size: 5, life: 0.7, grav: 0, drag: 1.6, space: 1, flares: 0.5 }); }
        O.lineCap = 'round'; O.beginPath();
        for (const [i, j] of sg.l) { O.moveTo(cx + (sg.p[i][0] - 50) * sz, cy + (sg.p[i][1] - 50) * sz); O.lineTo(cx + (sg.p[j][0] - 50) * sz, cy + (sg.p[j][1] - 50) * sz); }
        O.strokeStyle = `rgba(160,180,255,${al * 0.16})`; O.lineWidth = 6; O.stroke();
        O.strokeStyle = `rgba(214,222,255,${al * 0.85})`; O.lineWidth = 1.7; O.stroke();
        for (const p of sg.p) GFX.sprite(cx + (p[0] - 50) * sz, cy + (p[1] - 50) * sz, 20 + 12 * near, WHITE, (0.7 + 0.3 * near) * back, 1, 1);
        O.globalAlpha = (0.62 + 0.38 * near) * back * back; O.font = `italic 400 ${V.w < 1000 ? 34 : 22}px ${F_SERIF}`; O.fillStyle = '#eef0ff'; O.textAlign = 'center'; O.fillText(sg.n, cx, cy + 50 * sz + (V.w < 1000 ? 38 : 27)); O.globalAlpha = 1;
      }
    }

    drawRiver(dt);
    for (const a of S.anchors) if (!a.dead) drawAnchor(a);

    if (mode === 'play' || mode === 'intro' || mode === 'approach') {
      // tether, orbit, and where letting go would send you
      if (h.anchor) {
        const a = h.anchor, ax = GFX.wx(a.x), ay = GFX.wy(a.y), hx = GFX.wx(h.x), hy = GFX.wy(h.y);
        O.strokeStyle = 'rgba(255,246,218,0.75)'; O.lineWidth = 1.6; O.beginPath(); O.moveTo(ax, ay); O.lineTo(hx, hy); O.stroke();
        O.save(); O.setLineDash([2, 9]); O.lineCap = 'round'; O.strokeStyle = 'rgba(255,255,255,0.3)'; O.lineWidth = 2; O.beginPath(); O.arc(ax, ay, h.rad * cam.z, 0, TAU); O.stroke(); O.restore();
        const [tx, ty] = SIM.tangent(); const sp = SIM.launchSpeed() * (ty < -0.2 ? 0.62 : 1), e = SIM.env(h.y);
        let px = h.x, py = h.y, vx = tx * sp, vy = ty * sp;
        const good = ty > 0.75;
        for (let i = 0; i < 11; i++) {
          for (let k = 0; k < 6; k++) { vy -= e.g / 120; vx -= vx * e.k / 120; vy -= vy * e.k / 120; px += vx / 120; py += vy / 120; }
          O.fillStyle = good ? `rgba(255,236,170,${0.95 - i * 0.07})` : `rgba(255,255,255,${0.5 - i * 0.04})`;
          O.beginPath(); O.arc(GFX.wx(px), GFX.wy(py), (good ? 3.4 : 2.4) * (1 - i * 0.04), 0, TAU); O.fill();
        }
      }
      // friends first, then you
      for (const c of S.comps) {
        if (c.state === 'away') continue;
        if (c.px != null) trailFrom(c.px, c.py, c.x, c.y, C[c.key], 9, 0.75, dt);
        c.px = c.x; c.py = c.y;
        const g = Math.atan2(-(h.y + 40 - c.y), h.x - c.x);
        sparkAt(c.x, c.y, c.vx, c.vy, 13.5, CITY[c.key], C[c.key], g, 1);
      }
      if (h.px != null && mode !== 'intro0') trailFrom(h.px, h.py, h.x, h.y, hero.c3, 13, 1.15, dt);
      h.px = h.x; h.py = h.y;
      let gaze = Math.atan2(-h.gy, h.gx);
      if (h.anchor) gaze = Math.atan2(-(h.anchor.y - h.y), h.anchor.x - h.x) * 0.35 + Math.atan2(-h.gy, h.gx) * 0.65;
      sparkAt(h.x, h.y, h.vx, h.vy, 20, hero.hex, hero.c3, gaze, 0.45);
    }
  }

  return { draw, drawBodies, blinkStep, sparkAt, hero, setHero, info, C, moonAt, skyAt, SKY_END, SIGNS, WHITE, WARM, GOLD, AQUA, PEARL, FW, trailFrom, get target() { return target; }, vis };
})();

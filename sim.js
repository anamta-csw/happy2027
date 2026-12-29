// The flight itself: one spark, lights to catch, friends that follow. No drawing in here.
// World units are design pixels: x is left/right of the launch line, y is altitude above the river.
const SIM = (() => {
  const A = { s2: 3300, s3: 8300, s4: 12600, s5: 17400, land: 19700 };
  const JOIN = { porto: 3800, viseu: 5250, lisboa: 6700, southampton: 9200, munich: 11000, pittsburgh: 14300 };
  const S = {
    t: 0, mode: 'title', hero: null, cam: { x: 0, y: 396, vx: 0, vy: 0, lead: 0, up: 0 }, camXk: 0.45, viewH: 900, col: 1,
    anchors: [], comps: [], path: [], catches: [], events: [], best: 0, riding: 0, rescues: 0,
    input: { down: false, tx: null, steer: 0 }, fired: {}, plane: null, stats: { catches: 0, loops: 0 }, help: 0, stallT: 0, stallRef: 406,
  };
  let rnd, recT = 0, hist = [], histT = 0;
  const ev = (type, d) => S.events.push(Object.assign({ type }, d));

  // the river of light: where its middle is at each altitude
  function riverX(a) {
    const t = (a - A.s2) / (A.s3 - A.s2);
    return 430 * Math.sin(t * TAU * 1.5) * smooth(ramp(t, 0, 0.1)) * (1 - 0.7 * smooth(ramp(t, 0.9, 1)));
  }

  // the river is wide where it leaves the ground, so nobody misses it
  const mouth = (a) => 520 * (1 - smooth(ramp(a, A.s2 - 80, A.s2 + 520)));

  function build() {
    rnd = RNG(2027);
    const an = [];
    const add = (x, y, type, o) => {
      const a = Object.assign({ id: an.length, x, y, type, lit: 0, glowT: 0, r: 105, ph: rnd() * TAU, cool: 0 }, o);
      a.note = Math.floor(y / A.land * 9) + (a.id * 5) % 6;
      an.push(a); return a;
    };
    // 1. over Coimbra: embers of the other fireworks
    add(330, 640, 'ember'); add(455, 850, 'ember'); add(250, 1010, 'ember'); add(560, 1090, 'ember'); add(-90, 1150, 'ember');
    let row = 0;
    for (let y = 1290; y < A.s2 - 120; y += 215, row++) {
      const off = row % 2 ? 190 : 0;
      for (const bx of [-380, 0, 380]) {
        const x = bx + off - 95 + (rnd() - 0.5) * 150;
        if (Math.abs(x) < 590) add(x, y + (rnd() - 0.5) * 90, 'ember');
      }
    }
    add(60, A.s2 - 60, 'ember');
    // 2. the river: chimes you ring by passing, buoys and two turbines to swing on beside it
    for (let y = A.s2 + 150; y < A.s3 - 80; y += 235) add(riverX(y), y, 'chime', { r: 0 });
    row = 0;
    for (let y = A.s2 + 420; y < A.s3 - 200; y += 430, row++) {
      const side = row % 2 ? 1 : -1, x = clamp(riverX(y) + side * (300 + rnd() * 60), -600, 600);
      add(x, y, (row === 3 || row === 8) ? 'turbine' : 'buoy', { r: (row === 3 || row === 8) ? 92 : 105 });
    }
    // 3. the cloud city: lanterns over each piece of town, and loose ones between
    S.islands = [];
    row = 0;
    for (let y = A.s3 + 430; y < A.s4 - 300; y += 820, row++) {
      const side = row % 2 ? 1 : -1, ix = side * (330 + rnd() * 50);
      S.islands.push({ x: ix, y, v: row % 2 });
      add(ix - 130, y + 150, 'lantern'); add(ix + 40, y + 205, 'lantern'); add(ix + 165, y + 130, 'lantern');
    }
    row = 0;
    for (let y = A.s3 + 120; y < A.s4 - 60; y += 232, row++) {
      for (const bx of row % 2 ? [-420, 60] : [-80, 400]) {
        const x = bx + (rnd() - 0.5) * 170, yy = y + (rnd() - 0.5) * 80;
        if (!an.some(q => q.y > A.s3 && Math.hypot(q.x - x, q.y - yy) < 170)) add(x, yy, (row === 6 && bx < 0) ? 'heart' : 'lantern');
      }
    }
    // 4. above the weather: satellites and stars, with wider swings
    row = 0;
    for (let y = A.s4 + 140; y < A.s5 - 60; y += 250, row++) {
      const xs = row % 2 ? [-430, -30, 380] : [-230, 190, 540];
      xs.forEach((bx, i) => {
        const x = bx + (rnd() - 0.5) * 150, sat = (row + i) % 3 === 1;
        if (Math.abs(x) < 600 && (sat || rnd() < 0.8)) add(x, y + (rnd() - 0.5) * 90, sat ? 'sat' : 'star', { r: sat ? 132 : 108 });
      });
    }
    // 5. the last stretch: a few stars, and the moon pulling
    row = 0;
    for (let y = A.s5 + 120; y < A.land - 200; y += 300, row++) for (const bx of row % 2 ? [-300, 240] : [-60, 420]) add(bx + (rnd() - 0.5) * 160, y + (rnd() - 0.5) * 80, 'star', { r: 108 });
    // no light is left without a higher one in reach: where the next is too far, another is hung halfway
    const solid = () => an.filter(q => q.type !== 'chime');
    for (let pass = 0; pass < 3; pass++) {
      for (const a of solid()) {
        if (a.y > A.s5 - 100 || (a.y > A.s2 - 300 && a.y < A.s3 - 100)) continue;       // the moon pulls there; the river carries there
        let best = 1e9, to = null;
        for (const b of solid()) { if (b.y < a.y + 60) continue; const d = Math.hypot(b.x - a.x, b.y - a.y); if (d < best) { best = d; to = b; } }
        if (!to || best <= 350) continue;
        const type = a.y < A.s2 ? 'ember' : a.y < A.s4 - 40 ? 'lantern' : 'star';
        add(clamp(a.x + (to.x - a.x) * 0.5, -590, 590), a.y + Math.max((to.y - a.y) * 0.5, 150), type, { r: type === 'star' ? 108 : 105 });
      }
    }
    S.anchors = an;
  }

  function reset() {
    build();
    S.t = 0; S.mode = 'title'; S.hover = false; S.best = 0; S.riding = 0; S.rescues = 0; S.fired = {}; S.plane = null;
    S.help = 0; S.stallT = 0; S.stallRef = 406;
    S.hero = { x: 185, y: 406, vx: 0, vy: 0, anchor: null, ang: 0, rad: 0, dir: 1, speed: 0, holdT: 0, relT: -9, hopT: -9, wasDown: false, last: null, gx: 0.6, gy: 0.8, turns: 0 };
    S.cam.x = 0; S.cam.y = 396; S.cam.vx = 0; S.cam.vy = 0; S.cam.lead = 0; S.cam.up = 0;
    S.comps = COMPANIONS.map((key, i) => ({ key, slot: i, state: 'away', x: 0, y: 0, vx: 0, vy: 0, t: 0, joinI: -1 }));
    S.path = []; S.catches = []; S.events = []; S.stats = { catches: 0, loops: 0 };
    S.input.down = false; S.input.tx = null; S.input.steer = 0;
    hist = []; histT = 0; recT = 0;
  }

  function env(y) {
    if (y < A.s4) return { g: 360, k: 1.2, launch: 900 };
    if (y < A.s5) return { g: 230, k: 0.95, launch: 960 };
    return { g: -190, k: 0.8, launch: 900 };
  }

  function findAnchor(reach = 320, above = null) {
    const h = S.hero; let best = null, bs = 1e9;
    const sp = Math.hypot(h.vx, h.vy) || 1;
    for (const a of S.anchors) {
      if (a.type === 'chime' || a.dead) continue;
      if (above != null && a.y < above) continue;
      const dy = a.y - h.y; if (dy > reach || dy < -reach) continue;
      const dx = a.x - h.x, d = Math.hypot(dx, dy);
      if (d > reach || d < 8) continue;
      if (a === h.last && S.t - h.relT < 0.5) continue;
      let sc = d - (dy > 0 ? 95 : 0) - ((dx * h.vx + dy * h.vy) / (d * sp)) * 60;
      if (sc < bs) { bs = sc; best = a; }
    }
    return best;
  }
  function attach(a) {
    const h = S.hero;
    h.anchor = a;
    const dx = h.x - a.x, dy = h.y - a.y;
    h.rad = Math.hypot(dx, dy); h.ang = Math.atan2(dy, dx);
    const vt = h.vx * -Math.sin(h.ang) + h.vy * Math.cos(h.ang);
    h.dir = Math.abs(vt) > 120 ? Math.sign(vt) : (Math.cos(h.ang) >= 0 ? 1 : -1);
    h.holdT = 0; h.turns = 0; h.radT = a.r; h.omega = 3.3;
    const first = !a.lit;
    if (first) { a.lit = 1; S.catches.push({ i: S.path.length / 2, n: a.note, x: a.x, y: a.y }); S.stats.catches++; }
    a.glowT = 1;
    ev('catch', { a, first });
  }
  function tangent() {
    const h = S.hero;
    let tx = -Math.sin(h.ang) * h.dir, ty = Math.cos(h.ang) * h.dir;
    // a forgiving hand: if you let go roughly upward, you go a little more upward.
    // When the climb has stalled it forgives more and more, until almost any letting go sends you up.
    const d = Math.atan2(tx, ty);                       // angle away from straight up
    // ...and what it sends you toward is the next light above, so a wide gap is no trap
    let aim = 0;
    if (S.help > 0 && h.anchor) {
      const a = h.anchor; let best = 1e9, to = null;
      for (const b of S.anchors) { if (b.type === 'chime' || b.dead || b.y < a.y + 60) continue; const q = Math.hypot(b.x - a.x, b.y - a.y); if (q < best) { best = q; to = b; } }
      if (to && best < 700) aim = clamp(Math.atan2(to.x - a.x, to.y - a.y + 60), -1, 1) * S.help;
      // beside the river, the way on is the river itself
      if (a.y > A.s2 - 100 && a.y < A.s3 - 150) aim = clamp(Math.atan2(riverX(a.y + 330) - a.x, 330), -1.1, 1.1) * S.help;
    }
    let off = d - aim; if (off > Math.PI) off -= TAU; else if (off < -Math.PI) off += TAU;
    h.off = off;                                        // how far the swing is from pointing where you want to go
    if (Math.abs(off) < lerp(1.25, 3.2, S.help)) { const n = aim + off * lerp(0.52, 0.1, S.help); tx = Math.sin(n); ty = Math.cos(n); }
    return [tx, ty];
  }
  function launchSpeed() {
    const h = S.hero, e = env(h.y);
    return lerp(640, e.launch, 1 - Math.exp(-h.holdT * 2.4)) * (1 + 0.2 * S.help);
  }
  function release() {
    const h = S.hero, a = h.anchor; if (!a) return;
    const [tx, ty] = tangent();
    let sp = launchSpeed(); if (ty < -0.2) sp *= 0.62;
    h.vx = tx * sp + (a.vx || 0) * 0.5; h.vy = ty * sp + (a.vy || 0) * 0.5;
    h.anchor = null; h.last = a; h.relT = S.t;
    if (h.turns >= 1) S.stats.loops += Math.floor(h.turns);
    ev('release', { a, up: ty });
  }

  function stepHero(dt) {
    const h = S.hero, inp = S.input, e = env(h.y);
    if (S.hover) {                                      // waiting, just after the burst: nothing pulls yet
      if (!inp.down) { h.vx = 0; h.vy = Math.cos(S.t * 2) * 12; h.y += h.vy * dt; h.wasDown = false; return; }
      S.hover = false;
    }
    if (inp.down && !h.wasDown) {
      const a = findAnchor();
      if (a) attach(a);
      else if (S.t - h.hopT > 0.38) { h.vy = Math.min(Math.max(h.vy, 0) + 430, 560); h.hopT = S.t; ev('hop'); }
    } else if (inp.down && !h.anchor && S.t - h.hopT > 0.16) {
      // still holding after a light let go: the next one you catch this way is always a higher one, so holding on climbs too
      const a = findAnchor(250, h.last && S.t - h.relT < 2.5 ? h.last.y + 30 : null); if (a) attach(a);
    } else if (!inp.down && h.wasDown && h.anchor) release();
    h.wasDown = inp.down;

    S.riding = 0;
    if (h.anchor) {
      const a = h.anchor;
      h.holdT += dt;
      h.rad += (h.radT - h.rad) * Math.min(1, 5 * dt);
      h.omega += (5.4 - h.omega) * Math.min(1, 1.3 * dt);
      const da = h.dir * h.omega * dt;
      h.ang += da; h.turns += Math.abs(da) / TAU;
      h.x = a.x + Math.cos(h.ang) * h.rad; h.y = a.y + Math.sin(h.ang) * h.rad;
      const sp = h.omega * h.rad;
      h.vx = -Math.sin(h.ang) * h.dir * sp; h.vy = Math.cos(h.ang) * h.dir * sp;
      if (a.dead) release();
      // held on for a long time: the light lets go for you, at the top of the swing
      else if (h.turns > lerp(4.2, 1.1, S.help) && (tangent(), Math.abs(h.off) < 0.3)) { release(); ev('letgo'); }
    } else {
      let ax = 0, g = e.g, k = e.k;
      if (inp.tx != null) ax = clamp((inp.tx - h.x) * 3.2, -560, 560);
      else if (inp.steer) ax = inp.steer * 560;
      else {                                            // a gentle lean toward the next light, or toward the river
        const inRiver = h.y > A.s2 - 100 && h.y < A.s3 - 150;
        const m = (S.riding > 0.3 || (inRiver && S.help > 0.3)) ? null : findAnchor(430);
        if (m && m.y > h.y - 40) ax = clamp((m.x - h.x) * 1.5, -260, 260);
        else if (h.y > A.s2 - 500 && h.y < A.s3) ax = clamp((riverX(h.y + 200) - h.x) * 1.6, -320, 320);
      }
      if (h.y > A.s2 - 80 && h.y < A.s3 + 120) {
        const X = riverX(h.y), dx = h.x - X, wide = mouth(h.y), w = 1 - smooth(ramp(Math.abs(dx), 150 + wide, 270 + wide));
        if (w > 0) {
          const dX = (riverX(h.y + 12) - riverX(h.y - 12)) / 24, tl = Math.hypot(dX, 1), sp = 440;
          h.vx += ((dX / tl * sp - h.vx) * 2.8 - dx * 2.0) * w * dt;
          h.vy += (1 / tl * sp - h.vy) * 2.8 * w * dt;
          g *= 1 - w; k *= 1 - 0.85 * w; S.riding = w;
        }
      }
      h.vx += ax * dt; h.vy -= g * dt;
      h.vx -= h.vx * k * dt; h.vy -= h.vy * k * dt;
      if (Math.abs(h.x) > 640) h.vx -= (h.x - Math.sign(h.x) * 640) * 9 * dt;
      h.x += h.vx * dt; h.y += h.vy * dt;
      // the net: you cannot fall out of this
      const floor = Math.max(S.best - 600, 330, S.cam.y - S.viewH * 0.5 - 40);
      if (h.y < floor && h.vy < 80) { h.vy = 1020; h.vx = -h.x * 0.5; S.rescues++; S.help = Math.min(1, S.help + 0.34); h.last = null; ev('rescue', { n: S.rescues }); }
    }
    if (h.y > S.best) S.best = h.y;
    // the helping hand: it grows while you are stuck, and fades again as you climb
    S.stallT += dt;
    if (S.best > S.stallRef + 260) { S.help = Math.max(0, S.help - 0.1); S.stallRef = S.best; S.stallT = 0; }
    else if (S.stallT > 5 && !S.riding) { S.help = Math.min(1, S.help + 0.3); S.stallT = 2.5; }
    // chimes ring when you pass
    for (const a of S.anchors) {
      if (a.type !== 'chime' || a.lit) continue;
      if (Math.abs(a.y - h.y) < 90 && Math.hypot(a.x - h.x, a.y - h.y) < 95) { a.lit = 1; a.glowT = 1; S.catches.push({ i: S.path.length / 2, n: a.note, x: a.x, y: a.y, k: 1 }); S.stats.catches++; ev('chime', { a }); }
    }
    // where it is looking: up, mostly; at its light when it has one
    let gx = h.vx * 0.0012, gy = 0.9 + Math.max(0, h.vy) * 0.0006;
    const gl = Math.hypot(gx, gy) || 1; gx /= gl; gy /= gl;
    h.gx += (gx - h.gx) * Math.min(1, 5 * dt); h.gy += (gy - h.gy) * Math.min(1, 5 * dt);
  }

  function past(sec) {
    if (!hist.length) return [S.hero.x, S.hero.y];
    const i = Math.max(0, hist.length - 1 - Math.round(sec * 60));
    return hist[i];
  }
  function stepCompanions(dt) {
    const h = S.hero;
    histT += dt;
    while (histT >= 1 / 60) { histT -= 1 / 60; hist.push([h.x, h.y]); if (hist.length > 400) hist.shift(); }
    let n = 0;
    for (const c of S.comps) {
      if (c.state === 'away') continue;
      c.t += dt;
      const lag = 0.26 + 0.17 * n; n++;
      const p = past(lag);
      const tx = p[0] + Math.cos(S.t * 0.9 + c.slot * 2.1) * 30 + (c.slot % 2 ? 22 : -22), ty = p[1] + Math.sin(S.t * 1.15 + c.slot * 1.7) * 24 - 10;
      const k = c.state === 'rising' ? (c.key === 'pittsburgh' ? 0.5 + c.t * 0.14 : 2.6 + c.t * 2.4) : 8;
      const ox = c.x, oy = c.y;
      c.x += (tx - c.x) * Math.min(1, k * dt); c.y += (ty - c.y) * Math.min(1, k * dt);
      c.vx = (c.x - ox) / dt; c.vy = (c.y - oy) / dt;
      if (c.state === 'rising' && Math.hypot(tx - c.x, ty - c.y) < 85) { c.state = 'with'; ev('arrived', { key: c.key }); }
    }
  }
  function join(key, x, y) {
    const c = S.comps.find(q => q.key === key); if (!c || c.state !== 'away') return;
    c.state = 'rising'; c.x = x; c.y = y; c.t = 0; c.joinI = S.path.length / 2;
    ev('join', { key, x, y });
  }
  const together = () => S.comps.filter(c => c.state !== 'away').length;

  function stepWorld(dt) {
    for (const a of S.anchors) {
      if (a.glowT > 0) a.glowT = Math.max(0, a.glowT - dt * 1.6);
      if (a.vx) { a.x += a.vx * dt; a.y += a.vy * dt; a.life -= dt; if (a.life <= 0) a.dead = true; }
    }
  }
  // a spring with no bounce: the picture eases into moving and eases out of it, and never jerks
  function ease(cur, vel, to, om, dt) {
    const x = om * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), ch = cur - to, tmp = (vel + om * ch) * dt;
    return [to + (ch + tmp) * e, (vel - om * tmp) * e];
  }
  function stepCamera(dt) {
    const h = S.hero, a = h.anchor, c = S.cam;
    // while you swing, the picture rests on the light you are holding; when you let go it follows you up
    const fx = a ? lerp(a.x, h.x, 0.22) : h.x, fy = a ? lerp(a.y, h.y, 0.22) : h.y;
    c.lead += ((a ? 0 : clamp(h.vy * 0.1, -70, 90)) - c.lead) * Math.min(1, 3 * dt);
    c.up += ((S.best > 470 ? 120 : 0) - c.up) * Math.min(1, 1.4 * dt);
    [c.y, c.vy] = ease(c.y, c.vy, fy + c.up + c.lead, 5.2, dt);
    [c.x, c.vx] = ease(c.x, c.vx, fx * S.camXk, 4.6, dt);
  }
  function record(dt) {
    recT += dt;
    while (recT >= 0.05) { recT -= 0.05; S.path.push(Math.round(S.hero.x), Math.round(S.hero.y)); }
  }
  function once(key) { if (S.fired[key]) return false; S.fired[key] = 1; return true; }
  function triggers() {
    const y = S.hero.y;
    if (y > A.s2 - 250 && once('s2')) ev('stage', { n: 2 });
    if (y > A.s3 - 100 && once('s3')) ev('stage', { n: 3 });
    if (y > A.s4 - 100 && once('s4')) ev('stage', { n: 4 });
    if (y > A.s5 && once('s5')) ev('stage', { n: 5 });
    for (const k in JOIN) if (y > JOIN[k] && once('j' + k)) ev('call', { key: k });
    if (y > 10550 && once('plane')) {
      const dir = S.hero.x > 0 ? -1 : 1;
      S.plane = { id: S.anchors.length, x: S.cam.x - dir * 1150, y: y + 170, vx: dir * 300, vy: 78, type: 'plane', lit: 0, glowT: 0, r: 96, ph: 0, life: 9.5, dir, note: 6 };
      S.anchors.push(S.plane); ev('plane');
    }
    if (y > A.land && once('land')) { S.mode = 'approach'; if (S.hero.anchor) release(); ev('land'); }
  }

  function step(dt) {
    S.t += dt;
    if (S.mode === 'play') { stepHero(dt); stepWorld(dt); stepCompanions(dt); stepCamera(dt); record(dt); triggers(); }
    else if (S.mode === 'approach') {
      const h = S.hero; h.vy += (900 - h.vy) * Math.min(1, 1.5 * dt); h.vx -= h.vx * 2 * dt; h.x += h.vx * dt; h.y += h.vy * dt;
      stepCompanions(dt); stepCamera(dt);
    }
  }

  // a simple pilot, for testing and for the title screen
  function bot() {
    const h = S.hero, inp = S.input;
    if (S.mode !== 'play') { inp.down = false; return; }
    if (h.anchor) { const [, ty] = tangent(); inp.down = !(ty > 0.9 && h.holdT > 0.4); inp.tx = null; return; }
    inp.tx = S.riding > 0.2 ? riverX(h.y + 220) : null;
    const a = findAnchor();
    if (S.riding > 0.5) { inp.down = false; return; }
    if (a && h.vy < 240 && S.t - h.relT > 0.25) inp.down = true;
    else if (!a && h.vy < -120) inp.down = Math.floor(S.t * 5) % 2 === 0;
    else inp.down = false;
  }

  return { S, A, JOIN, reset, step, bot, riverX, mouth, tangent, launchSpeed, env, join, together, past, findAnchor };
})();

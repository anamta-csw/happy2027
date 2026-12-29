// The story: what happens when, what it says, and the ending. Flight rules live in sim.js, drawing in world.js.
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const { V, cam, O } = GFX;
  const S = SIM.S, A = SIM.A;
  const { WHITE, WARM, GOLD, AQUA, PEARL, C } = WORLD;
  const STARGOLD = GFX.rgb('#ffe9b0');
  const QS = new URLSearchParams(location.search);
  const TEST = { bot: QS.has('bot'), fast: Math.max(1, +(QS.get('fast') || 1)), col: QS.has('col') ? +QS.get('col') : null };
  const STORE = 'lookup.star.v1', PENDING = 'lookup.pending.v1';
  // where this page is living: inside a Claude artifact, or on its own on an ordinary website (or opened from a folder)
  const FRAMED = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
  const HOSTED = !!window.claude || FRAMED || QS.has('hosted'), WEB = !HOSTED && /^https?:$/.test(location.protocol);
  const HERE = WEB ? location.origin + location.pathname : '';
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } };

  let M = 'boot', mt = 0, time = 0;
  let good = 0, idleT = 0, netT = 0, netAt = [0, 0], tuneSaid = false, letSaid = false, signSaid = false, turbSaid = false, lastDown = 0;
  let myStar = null, pending = null;
  const E = { star: null, other: null, sky: null, skyT: 0, turn: 0, p: 0, label: 0, labelCv: null, labelKey: '', played: 0, fwT: 0, view: false, turnAsk: false };

  // ---------- one sky for a whole team: the stars other people sent you stay on this device, and travel on as one line ----------
  const SKYKEY = 'lookup.sky.v1';
  let sky = [], skyName = '', skyNews = 0;
  const many = (n) => (n === 1 ? 'one constellation' : n + ' constellations');
  const skyPack = () => JSON.stringify({ n: skyName, s: sky.map(s => (s.lite ? STAR.encodeSky([s], '') : STAR.encode(s))) });
  const skySave = () => { store.set(SKYKEY, sky.length || skyName ? skyPack() : null); snap(); };
  function skyLoad(text) {
    try {
      const d = JSON.parse(text || 'null'); if (!d || !Array.isArray(d.s)) return;
      skyName = STAR.clean(d.n || '', 28);
      for (const c of d.s) for (const r of STAR.readAll(c).stars) if (sky.length < STAR.SKYMAX - 1 && !sky.some(q => STAR.idOf(q) === STAR.idOf(r))) sky.push(STAR.build(r));
    } catch (e) {}
  }
  function skyAdd(list, name) {
    const mine = myStar ? STAR.idOf(myStar) : -1; let added = 0, full = false;
    for (const s of list) {
      const id = STAR.idOf(s); if (id === mine) continue;
      const at = sky.findIndex(q => STAR.idOf(q) === id);
      if (at >= 0) { if (sky[at].lite && !s.lite) sky[at] = STAR.build(s); continue; }       // the whole star is better than its small copy
      if (sky.length >= STAR.SKYMAX - 1) { full = true; break; }
      sky.push(STAR.build(s)); added++;
    }
    if (name && !skyName) skyName = STAR.clean(name, 28);
    skySave();
    return { added, full };
  }
  const skyList = () => (myStar ? [myStar] : []).concat(sky);
  function skyLay() {
    const old = E.sky, list = skyList(), wide = V.w > V.h;
    E.sky = STAR.skyBuild(list, myStar ? 0 : -1, wide); E.sky.wide = wide;
    if (old) E.sky.forEach((q, i) => { if (old[i]) q.p = old[i].p; });
    E.skyOrder = E.sky.slice().sort((a, b) => a.spot[2] - b.spot[2] || (a.me ? 1 : 0) - (b.me ? 1 : 0));
    E.labelKey = '';
  }
  function openSky() {
    const list = skyList(); if (!list.length) return;
    if (myStar && sky.length === 1) return meetTwo(sky[0]);          // two stars still meet the way two always did
    if (list.length === 1) return myStar ? showCard(false) : viewOnly(sky[0]);
    E.star = list[0]; E.other = null; E.view = !myStar; E.turn = 1; E.p = 0; E.played = 0; E.label = 0; E.said = false; E.fwT = 1e9;
    E.sky = null; skyLay(); E.skyT = 0;
    $('title').classList.add('off'); closeSheets(); hush(); $('card').classList.remove('on');
    AUDIO.start(); AUDIO.scene('sky'); AUDIO.layers(6);
    pending = null; store.set(PENDING, null); skyNews = 0;
    go('sky');
  }

  // ---------- words on screen ----------
  const cap = $('cap'), l1 = cap.children[0], l2 = cap.children[1], hintEl = $('hint'), hintTx = hintEl.querySelector('span');
  let capT = 0, capTok = 0;
  function say(a, b = '', hold = 5, low = false, wishes = false) {
    const tok = ++capTok, was = cap.classList.contains('on');
    cap.classList.remove('on');
    setTimeout(() => {
      if (tok !== capTok) return;
      l1.textContent = a; l2.textContent = b; cap.classList.toggle('low', low); cap.classList.toggle('wish', wishes);
      void cap.offsetWidth; cap.classList.add('on'); capT = hold;
    }, was ? 420 : 30);
  }
  function sayMore(b, hold = 4.5) { l2.textContent = b; if (cap.classList.contains('on')) capT = Math.max(capT, hold); }
  function hush() { capTok++; cap.classList.remove('on'); capT = 0; }
  let hintNow = '';
  function hint(t) { t = t || ''; if (t === hintNow) return; hintNow = t; if (t) { hintTx.textContent = t; hintEl.classList.add('on'); } else hintEl.classList.remove('on'); }
  const white = $('white');
  const HOLD = COARSE ? 'Touch and hold' : 'Hold the mouse or the space bar';

  // ---------- painted layers: two now, the rest while you read the title ----------
  const todo = [
    ['map', () => { const r = PAINT.map(); WORLD.info.mapData = r; return r.canvas; }],
    ['clouds', () => PAINT.clouds()],
    ['island0', () => PAINT.island(3).canvas], ['island1', () => PAINT.island(8).canvas],
    ['earth', () => { const r = PAINT.earth(); WORLD.info.earthData = r; return r.canvas; }],
    ['ground', () => PAINT.ground()], ['home', () => PAINT.home(), true],
  ];
  let painted = false, waiting = false;
  function paintNext() {
    const job = todo.shift();
    if (!job) { painted = true; if (waiting) { waiting = false; $('begin').textContent = 'Begin'; if (M === 'title' && !document.querySelector('.sheet.on')) begin(); } return; }
    try { GFX.addTexture(job[0], job[1](), job[2]); } catch (e) { console.error('layer', job[0], e); }
    setTimeout(paintNext, waiting ? 0 : 40);
  }

  // ---------- input: one button ----------
  function press(d) {
    if (d && (M === 'intro') && mt > 1.3) startPlay();
    if (d && M === 'surface' && E.turnAsk) turnAround();
    S.input.down = d; if (d) { lastDown = time; idleT = 0; }
  }
  const glc = $('gl');
  glc.addEventListener('pointerdown', (e) => { e.preventDefault(); try { glc.setPointerCapture(e.pointerId); } catch (x) {} press(true); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) glc.addEventListener(n, () => press(false));
  glc.addEventListener('contextmenu', (e) => e.preventDefault());
  const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'BUTTON'); };
  window.addEventListener('keydown', (e) => {
    if (typing()) return;
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp') { e.preventDefault(); if (!e.repeat) press(true); }
    else if (e.code === 'ArrowLeft') S.input.steer = -1; else if (e.code === 'ArrowRight') S.input.steer = 1;
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowUp') press(false);
    else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') S.input.steer = 0;
  });
  window.addEventListener('blur', () => { press(false); S.input.steer = 0; });

  // ---------- modes ----------
  function go(m) {
    M = m; mt = 0; document.body.classList.toggle('fly', !(m === 'title' || m === 'card' || m === 'meet' || m === 'view' || m === 'sky' || m === 'boot'));
    if (m !== 'play' && m !== 'approach') document.body.classList.remove('crew');
    if (m !== 'card' && m !== 'view' && m !== 'sky') hnyOff();
  }

  // ---------- who is flying with you: a small roster, lit one by one ----------
  const crew = $('crew'), pings = [];
  function fillCrew() {
    const one = (key, name) => { const s = document.createElement('span'); s.dataset.key = key; const b = document.createElement('b'); b.textContent = name; s.append(document.createElement('i'), b); crew.append(s); };
    one('you', 'You'); for (const k of COMPANIONS) one(k, OFFICES.find(o => o.key === k).name);
    const n = document.createElement('em'); n.id = 'crewN'; crew.append(n);
  }
  function crewReset() {
    for (const s of crew.querySelectorAll('span')) { const k = s.dataset.key; s.style.setProperty('--c', k === 'you' ? WORLD.hero.hex : CITY[k]); s.classList.toggle('in', k === 'you'); s.classList.remove('new'); }
    $('crewN').textContent = '1 of 7';
  }
  function crewJoin(key) {
    const s = crew.querySelector('[data-key="' + key + '"]'); if (!s) return;
    for (const q of crew.querySelectorAll('span.new')) q.classList.remove('new');
    s.classList.add('in', 'new'); clearTimeout(crewJoin.t); crewJoin.t = setTimeout(() => s.classList.remove('new'), 7000);
    $('crewN').textContent = (SIM.together() + 1) + ' of 7';
    document.body.classList.add('crew');
  }
  function showTitle() {
    SIM.reset(); GFX.clearParticles(); hush(); hint('');
    $('title').classList.remove('off'); $('card').classList.remove('on'); $('name').classList.remove('on');
    titleWords();
    white.style.opacity = 0; E.star = null; E.other = null; E.sky = null;
    go('title');
  }
  let lastCol = -1;
  // the title knows when somebody has sent you a star
  const SUB = $('sub').textContent;
  function titleWords() {
    $('haveStar').hidden = !myStar;
    const b = $('openStar'), seeSky = !pending && sky.length > 0 && (skyNews > 0 || !myStar);
    b.textContent = pending ? 'See ' + pending.name + '\u2019s star' : seeSky ? 'See the sky' : 'I was sent a star'; b.classList.toggle('sent', !!pending || seeSky);
    $('sub').textContent = pending ? pending.name + ' sent you a star. ' + (myStar ? 'Let it meet yours.' : 'See it, then fly your own and let the two meet.')
      : seeSky ? (skyName ? skyName + ': a' : 'A') + ' sky of ' + many(sky.length) + (skyNews ? ' was sent to you. ' : ' is waiting for you. ') + (myStar ? 'Your star joins it.' : 'See it, then fly your own and add it.') : SUB;
  }
  // a star can arrive in the address of the page itself
  function fromLink() {
    try {
      const h = decodeURIComponent(location.hash || ''); if (!/L[US]27\./.test(h)) return false;
      const r = STAR.readAll(h);
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      const mine = myStar ? STAR.idOf(myStar) : -1, got = r.stars.filter(s => STAR.idOf(s) !== mine);
      if (!got.length) return false;
      // one star is a greeting from one person; a sky brings everybody who is in it
      if (!r.sky && got.length === 1) { pending = got[0]; store.set(PENDING, STAR.encode(got[0])); return true; }
      skyAdd(got, r.name); skyNews = got.length; return true;
    } catch (e) { return false; }
  }
  window.addEventListener('hashchange', () => { if (!fromLink()) return; if (M === 'title') titleWords(); else if (M === 'card') setCard('card'); });
  function begin() {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    AUDIO.start();
    // every picture is painted before the flight starts, so nothing has to stop and think on the way up
    if (!painted) { waiting = true; $('begin').textContent = 'One moment…'; return; }
    SIM.reset(); GFX.clearParticles(); good = 0; tuneSaid = false; letSaid = false; signSaid = false; turbSaid = false; idleT = 0;
    let col = TEST.col; if (col == null) do { col = Math.floor(Math.random() * SPARKS.length); } while (col === lastCol);
    lastCol = col; WORLD.setHero(col); crewReset(); pings.length = 0;
    $('title').classList.add('off'); $('card').classList.remove('on'); hush(); hint('');
    E.star = null; E.other = null; E.label = 0; white.style.opacity = 0;
    AUDIO.scene('flight'); AUDIO.layers(0);
    AUDIO.sfx('rocket');
    go('rocket');
  }
  function startPlay() {
    if (M === 'play') return;
    S.mode = 'play'; S.hover = true; S.hero.y = 406; S.hero.px = null;
    go('play');
  }

  // ---------- what the flight says ----------
  function spawn(key) {
    let x = null, y = 0, fromMap = false;
    const md = WORLD.info.mapData, mf = WORLD.info.map;
    if (md && mf && md.cities[key] && cam.y > 2600 && cam.y < 8600) {
      const c = md.cities[key], vx = mf.x + c[0] * mf.s, vy = mf.y + c[1] * mf.s;
      if (vy < V.h + 260 && vy > V.h * 0.3) { [x, y] = GFX.toWorld(clamp(vx, -60, V.w + 60), Math.min(vy, V.h + 40)); fromMap = true; }
    }
    if (x == null) {
      const side = { porto: -1, viseu: 1, lisboa: -1, southampton: 1, munich: 1, pittsburgh: -1 }[key], far = key === 'pittsburgh';
      x = cam.x + side * (V.w * 0.5 + (far ? 520 : 70)); y = cam.y - V.h * 0.5 - (far ? 420 : 50);
    }
    SIM.join(key, x, y);
    const c = S.comps.find(q => q.key === key); c.labelT = 1e3; c.px = null;
    GFX.burst(x, y, 110, 330, C[key], { cols: [C[key], C[key], WHITE], size: 9, life: 1.3, grav: 40, drag: 1.7, flares: 0.3, tail: 0.12 });
    pings.push({ key, t: 0, x, y, onMap: fromMap });
    crewJoin(key);
  }
  const CALL = {
    porto: () => say('Porto looked up, and saw you.', 'It is coming with you.', 6),
    viseu: () => say('Viseu is coming too.', 'Three sparks now.', 5),
    lisboa: () => say('And Lisboa.', 'Four sparks now.', 5),
    southampton: () => say('Southampton came up through the clouds.', 'Five sparks now.', 5),
    munich: () => say('Munich, right on time.', 'Six sparks now.', 4.5),
    pittsburgh: () => say('Pittsburgh has the furthest to come.', 'Everyone waits for it.', 6.5),
  };
  function on(e) {
    const h = S.hero;
    switch (e.type) {
      case 'catch': {
        const a = e.a;
        AUDIO.note(a.note, e.first ? 1 : 0.45);
        GFX.emit(a.x, a.y, 0, 0, 0.4, 170, WHITE, 0.6, { shape: 2, pw: 0.6 });
        if (e.first) GFX.burst(a.x, a.y, 26, 210, a.type === 'buoy' ? AQUA : GOLD, { size: 7, life: 0.9, grav: 60, drag: 2, flares: 0.3 });
        if (a.type === 'heart' && e.first) say('A steady one.', 'Somebody is looking after it.', 4);
        if (a.type === 'turbine' && e.first) { AUDIO.sfx('whirr'); if (!turbSaid && capT <= 0.3) { turbSaid = true; say('Somebody keeps these turning.', 'Borrow a turn.', 4); } }
        if (!tuneSaid && S.stats.catches >= 5) { tuneSaid = true; say('Every light you catch stays lit.', 'Each one is a note. This is your tune.', 5.5); }
        break;
      }
      case 'release': AUDIO.sfx('whoosh', e.up); if (e.up > 0.5) good++; break;
      case 'hop': AUDIO.sfx('hop'); GFX.burst(h.x, h.y - 6, 9, 130, WORLD.hero.c3, { size: 5, life: 0.5, grav: 200, drag: 2, flares: 0 }); break;
      case 'rescue':
        AUDIO.sfx('net'); netT = 1; netAt = [h.x, h.y];
        if (e.n === 1) say('A safety net.', 'Of course there is one.', 4.2);
        break;
      case 'chime': AUDIO.note(e.a.note + 5, 0.7, 1); GFX.burst(e.a.x, e.a.y, 12, 160, AQUA, { size: 5, life: 0.7, grav: 0, drag: 1.5, flares: 0.4 }); break;
      case 'stage':
        AUDIO.stage(e.n);
        if (e.n === 2) say('The Mondego had the same idea.', 'Its reflection has let go of the river. Get in.', 5.5);
        if (e.n === 3) say('Above the clouds, it is all lanterns.', 'Somebody let each one go with a wish. Borrow a few.', 6);
        if (e.n === 4) say('Some of the lights up here run on code written down there.', 'One spark still to come.', 6.5);
        if (e.n === 5) say('The moon has started to pull.', 'Let go. It has you.', 5.5);
        break;
      case 'call': spawn(e.key); CALL[e.key](); break;
      case 'join': AUDIO.sfx('join', COMPANIONS.indexOf(e.key)); break;
      case 'arrived': {
        const c = S.comps.find(q => q.key === e.key); c.labelT = 3.2;
        GFX.burst(c.x, c.y, 80, 330, C[e.key], { size: 9, life: 1.3, grav: 30, drag: 1.7, flares: 0.3, tail: 0.1 });
        GFX.emit(c.x, c.y, 0, 0, 0.55, 210, C[e.key], 0.7, { shape: 2, pw: 0.6 });
        AUDIO.layers(SIM.together()); AUDIO.sfx('arrive', COMPANIONS.indexOf(e.key));
        if (e.key === 'pittsburgh') say('Seven sparks.', 'Nobody told them the moon was too far.', 6);
        break;
      }
      case 'plane': say('The night flight left a light on.', 'Catch the wing, if you like.', 4.5); break;
      case 'letgo': if (!letSaid) { letSaid = true; say('The light let go for you.', 'You can let go yourself, when the dots point up.', 4.5); } break;
      case 'land': hint(''); hush(); AUDIO.scene('arrive'); go('approach'); break;
    }
  }

  // ---------- the ending ----------
  // the last picture is drawn for 1600 x 900; on a tall screen the ground gets a bigger share so the words fit on it
  const gFrac = () => (V.h / V.w > 1.2 ? 0.36 : 2 / 9);
  const D = (x, y) => { const g = gFrac(), a = (1 - g) * V.h / 700, b = g * V.h / 200; return [x * V.w / 1600, y < 700 ? y * a : 700 * a + (y - 700) * b]; };
  const es = () => clamp(Math.sqrt((V.w / 1600) * ((1 - gFrac()) * V.h / 700)), 0.6, 1.15);
  function landed() {
    E.star = STAR.build(STAR.fromFlight(S));
    E.other = null; E.sky = null; E.view = false; E.turn = 0; E.p = 0; E.label = 0; E.played = 0; E.turnAsk = false; E.said = false;
    GFX.clearParticles(); S.mode = 'done';
    go('surface');
  }
  function turnAround() {
    if (M !== 'surface') return;
    hint(''); hush(); AUDIO.sfx('turn'); AUDIO.scene('sky');
    go('turning');
  }
  function fillChips() {
    const box = $('chips'); box.textContent = '';
    for (const o of OFFICES.concat([{ key: 'else', name: 'Somewhere else' }])) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.key = o.key; b.setAttribute('aria-pressed', 'false');
      const i = document.createElement('i'); i.style.background = CITY[o.key] || CITY.you; b.append(i, o.name);
      b.addEventListener('click', () => { for (const q of box.children) q.setAttribute('aria-pressed', q === b ? 'true' : 'false'); $('nameErr').textContent = ''; });
      box.append(b);
    }
  }
  function askName() {
    if (myStar && myStar.name) { $('nm').value = myStar.name; for (const q of $('chips').children) q.setAttribute('aria-pressed', q.dataset.key === myStar.city ? 'true' : 'false'); $('amb').value = myStar.amb || ''; }
    $('name').classList.add('on'); go('naming');
    if (!COARSE) setTimeout(() => $('nm').focus(), 500);
  }
  $('name').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const name = STAR.clean($('nm').value, 22), amb = STAR.clean($('amb').value, 64);
    const chip = [...$('chips').children].find(q => q.getAttribute('aria-pressed') === 'true');
    if (!name) { $('nameErr').textContent = 'A constellation needs a name. Yours will do nicely.'; $('nm').focus(); return; }
    if (!chip) { $('nameErr').textContent = 'Tell it where you look up from.'; return; }
    document.activeElement && document.activeElement.blur();
    E.star.name = name; E.star.city = chip.dataset.key; E.star.amb = amb;
    myStar = E.star; store.set(STORE, STAR.encode(myStar)); snap();
    $('name').classList.remove('on');
    showCard(true);
  });
  // ---------- "Happy 2027": all seven write it across the sky in sparks, then it settles in gold above the Earth ----------
  const hnyEl = $('hny'), hnyTx = hnyEl.querySelector('.tx');
  const HNY = { on: false, t: 0, pts: [], landAt: 0, landed: false, sz: 8, x0: 0, w: 1, rect: null, q: null };
  (() => {
    const g = hnyEl.querySelector('.gl');
    for (let i = 0; i < 9; i++) { const s = document.createElement('i'); s.style.cssText = `left:${(3 + i * 11.6 + Math.random() * 7).toFixed(1)}%;top:${(16 + Math.random() * 66).toFixed(1)}%;font-size:${(0.5 + Math.random() * 0.65).toFixed(2)}em;animation-delay:${(-Math.random() * 3).toFixed(2)}s;animation-duration:${(2.3 + Math.random() * 1.9).toFixed(2)}s`; g.appendChild(s); }
  })();
  function hnyFit() {
    hnyEl.style.fontSize = '';
    const room = innerWidth * (innerWidth > innerHeight ? 0.45 : 0.6), w = hnyEl.offsetWidth;
    if (w > room) hnyEl.style.fontSize = Math.max(17, parseFloat(getComputedStyle(hnyEl).fontSize) * room / w) + 'px';
    HNY.rect = null;
  }
  function hnyWords(a, b) {
    hnyTx.textContent = '';
    for (const w of [a, b]) { const s = document.createElement('span'); s.textContent = w; hnyTx.appendChild(s); hnyTx.appendChild(document.createTextNode(' ')); }
    hnyFit();
  }
  function hnyOff() { HNY.on = false; HNY.pts = []; hnyEl.classList.remove('on'); }
  window.addEventListener('resize', () => { if (hnyEl.classList.contains('on')) hnyFit(); });
  function hnyStart(st, team) {
    hnyEl.classList.remove('on');
    const wide = V.w > V.h, lines = wide ? ['Happy 2027'] : ['Happy', '2027'], k = es();
    // the room under the way you came, where the name is written afterwards
    const a = D(wide ? 96 : 96, 462), b = D(wide ? 1104 : 1504, 696), bw = b[0] - a[0], bh = b[1] - a[1];
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
    const font = (f) => { x.font = `800 ${f}px ${F_HEAD}`; if ('letterSpacing' in x) x.letterSpacing = (-0.02 * f) + 'px'; };
    font(100);
    const w100 = Math.max(...lines.map(l => x.measureText(l).width));
    const f = Math.min(100 * bw / w100, bh / (lines.length * 0.93 + 0.08)), lh = f * 0.93;
    c.width = Math.ceil(bw); c.height = Math.ceil(bh);
    font(f); x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff';
    const top = (bh - (lines.length - 1) * lh - f * 0.9) / 2;
    lines.forEach((l, i) => x.fillText(l, bw / 2, top + f * 0.71 + i * lh));
    const px = x.getImageData(0, 0, c.width, c.height).data;
    let area = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 128) area++;
    const step = Math.max(2, Math.sqrt(area / (wide ? 1300 : 900)));
    // the letters themselves, in gold, for the glitter to dance on
    {
      const sc = Math.min(2, V.px || 1), pad = 48, gc = document.createElement('canvas'); gc.width = Math.ceil((bw + pad * 2) * sc); gc.height = Math.ceil((bh + pad * 2) * sc);
      const g = gc.getContext('2d'); g.scale(sc, sc); g.translate(pad, pad);
      g.font = `800 ${f}px ${F_HEAD}`; if ('letterSpacing' in g) g.letterSpacing = (-0.02 * f) + 'px'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      lines.forEach((l, i) => {
        const y = top + f * 0.71 + i * lh, gr = g.createLinearGradient(0, y - f * 0.74, 0, y + f * 0.16);
        gr.addColorStop(0, '#fff6cc'); gr.addColorStop(0.45, '#ffd866'); gr.addColorStop(1, '#ff9a2a');
        g.fillStyle = gr; g.shadowColor = 'rgba(255,150,40,0.8)'; g.shadowBlur = 34 * sc; g.fillText(l, bw / 2, y);
        g.shadowColor = 'rgba(255,230,160,0.9)'; g.shadowBlur = 6 * sc; g.fillText(l, bw / 2, y);
      });
      GFX.addTexture('hny', gc);
      HNY.q = [a[0] - pad, a[1] - pad, bw + pad * 2, bh + pad * 2];
    }
    const from = team ? team.slice(0, 14).map(q => [...D(q.spot[0], q.spot[1] - 6), q.c3]) : [[...D(STAR.SPOT[0], STAR.SPOT[1] - 8), GFX.rgb(st.hex || STAR.hexOf(st))]];
    if (!team) for (const key of COMPANIONS) { const r = STAR.RIDGE[key]; from.push([...D(r[0], r[1] - 6), C[key]]); }
    const pts = [];
    for (let coat = 1; coat < 2; coat++) {
      const st2 = step, jit = 1;
      for (let yy = st2 / 2; yy < c.height; yy += st2) for (let xx = st2 / 2; xx < c.width; xx += st2) {
        const jx = xx + (Math.random() - 0.5) * st2 * jit, jy = yy + (Math.random() - 0.5) * st2 * jit;
        const ix = clamp(Math.round(jx), 0, c.width - 1), iy = clamp(Math.round(jy), 0, c.height - 1);
        if (px[(iy * c.width + ix) * 4 + 3] < 128) continue;
        const s = from[Math.floor(Math.random() * from.length)], r = Math.random(), u = jx / c.width;
        pts.push({ tx: a[0] + jx, ty: a[1] + jy, sx: s[0], sy: s[1], c: r < 0.4 ? STARGOLD : r < 0.72 ? WHITE : s[2],
          d: 0.15 + u * 0.75 + Math.random() * 0.3, bend: (Math.random() - 0.5) * 260 * k, ph: Math.random() * TAU, sp: 2.5 + Math.random() * 5, fl: coat && Math.random() < 0.16,
          d2: u * 0.3 + Math.random() * 0.35, r2: Math.random(), r3: Math.random(), lx: 0, ly: 0 });
      }
    }
    HNY.pts = pts; HNY.t = 0; HNY.on = true; HNY.landed = false; HNY.landAt = 4.7; HNY.sz = step; HNY.x0 = a[0]; HNY.w = bw;
    for (const s of from) GFX.burst(s[0], s[1], 16, 240 * k, s[2], { size: 7, life: 0.8, grav: 80, drag: 1.6, space: 1, flares: 0.3, a: 0.9 });
    AUDIO.sfx('glitter');
  }
  function hnyDraw(dt) {
    const u2v = V.w / V.cssW;
    if (hnyEl.classList.contains('on') && Math.random() < dt * 10) {              // the gold words keep throwing a few sparks
      const r = HNY.rect || (HNY.rect = hnyEl.getBoundingClientRect());
      GFX.emit((r.left + Math.random() * r.width) * u2v, (r.top + (0.15 + Math.random() * 0.7) * r.height) * u2v, (Math.random() - 0.5) * 30, 14 + Math.random() * 40, 0.8 + Math.random() * 0.7, 5 + Math.random() * 4, Math.random() < 0.6 ? GOLD : WHITE, 0.9, { grav: 70, drag: 1, space: 1, shape: Math.random() < 0.35 ? 1 : 0 });
    }
    if (!HNY.on) return;
    HNY.t += dt;
    const t = HNY.t, k = es();
    if (!HNY.landed && t >= HNY.landAt) {
      HNY.landed = true;
      const r = HNY.rect = hnyEl.getBoundingClientRect();
      for (const p of HNY.pts) { p.lx = (r.left + p.r2 * r.width) * u2v; p.ly = (r.top + (0.22 + 0.56 * p.r3) * r.height) * u2v; }
      setTimeout(() => { if (HNY.on) { hnyEl.classList.add('on'); AUDIO.sfx('settle'); } }, 560);
    }
    const band = HNY.x0 + ((t * 0.55) % 1.5 - 0.25) * HNY.w, bw = 70 * k;
    if (HNY.q) GFX.quad('hny', HNY.q[0], HNY.q[1], HNY.q[2], HNY.q[3], smooth(ramp(t, 0.8, 2)) * (HNY.landed ? 1 - smooth(ramp(t - HNY.landAt, 0.05, 0.5)) : 1), 30);
    let live = 0;
    for (const p of HNY.pts) {
      const u = (t - p.d) / 0.95; if (u <= 0) { live++; continue; }
      let x, y, a = 1, s = HNY.sz * 2.1;
      if (u < 1) { const e = 1 - Math.pow(1 - u, 3), arc = Math.sin(u * Math.PI); x = lerp(p.sx, p.tx, e) + p.bend * arc; y = lerp(p.sy, p.ty, e) - Math.abs(p.bend) * 0.3 * arc; s *= 1.5 - 0.5 * e; }
      else { x = p.tx + Math.sin(time * 1.3 + p.ph) * 0.9; y = p.ty + Math.cos(time * 1.1 + p.ph) * 0.9; }
      if (HNY.landed) {
        const v = clamp((t - HNY.landAt - p.d2) / 0.9, 0, 1); if (v >= 1) continue;
        const e = v * v * (3 - 2 * v), arc = Math.sin(v * Math.PI);
        x = lerp(x, p.lx, e) + p.bend * 0.5 * arc; y = lerp(y, p.ly, e) - 60 * k * arc; a = 1 - smooth(ramp(v, 0.7, 1)); s *= 1 - 0.45 * e;
      }
      live++;
      const sh = Math.exp(-Math.pow((x - band) / bw, 2)), fly = u < 1 || HNY.landed ? 1 : 0;
      const tw = Math.pow(0.5 + 0.5 * Math.sin(time * p.sp + p.ph), 3);
      GFX.sprite(x, y, s * (0.55 + 0.5 * tw + sh * 0.4 + fly * 0.3), p.c, a * Math.min(1, 0.06 + 0.94 * tw + sh * 0.6 + fly * 0.5), 0, 1);
      if (p.fl) { const f = Math.pow(Math.max(0, Math.sin(time * p.sp * 0.6 + p.ph)), 8); if (f > 0.02) GFX.sprite(x, y, s * 5 * (0.6 + f), WHITE, a * f, 1, 1); }
    }
    // it sheds, the way a sparkler does
    if (!HNY.landed && t > 1.2) for (let i = 0; i < 2; i++) { const p = HNY.pts[Math.floor(Math.random() * HNY.pts.length)]; if (p && t > p.d + 0.95) GFX.emit(p.tx, p.ty, (Math.random() - 0.5) * 40, 10 + Math.random() * 50, 0.7 + Math.random() * 0.6, 5 + Math.random() * 3, p.c, 0.85, { grav: 120, drag: 1, space: 1, shape: Math.random() < 0.25 ? 1 : 0 }); }
    if (!live) { HNY.on = false; HNY.pts = []; }
  }

  const WISH = 'May it be warm, bright and beautiful. And may the unreasonable thing work.';
  function showCard(fresh) {
    E.star = myStar; E.other = null; E.sky = null; E.view = false; E.turn = 1; E.p = 1; E.played = 1e9; E.label = 0; E.wait = 5.1; E.said = false; E.fwT = 0.2;
    $('title').classList.add('off'); white.style.opacity = 0;
    hush(); hnyWords('Happy 2027,', myStar.name + '.'); hnyStart(myStar);
    setCard('card'); go('card');
    if (fresh) AUDIO.sfx('named');
  }
  function setCard(kind) {
    // a sky of two or of twenty has the same four things to do: keep the picture, add a star, send it on, go back
    const team = kind === 'meet' || kind === 'sky', lone = team && !myStar;
    const show = { bSave: true, bCode: kind === 'card' || team, bMeet: kind === 'card' || team, bAgain: kind === 'card' || kind === 'view' || lone, bBack: team && !lone };
    for (const k in show) $(k).hidden = !show[k];
    $('bMeet').textContent = team ? 'Add a star' : pending ? 'Meet ' + pending.name : sky.length ? 'Our sky \u00b7 ' + (sky.length + 1) : 'Meet another star';
    $('bCode').textContent = team ? 'Send this sky' : 'Send my star';
    $('bAgain').textContent = kind === 'view' ? (myStar ? 'Back to my star' : 'Fly my own') : lone ? 'Fly my own' : 'Fly again';
    $('bAgain').classList.toggle('main', kind === 'view' || lone); $('bSave').classList.toggle('main', !(kind === 'view' || lone));
    $('card').classList.add('on');
  }
  // a star that meets yours joins your sky: with one other it is a meeting of two, with more it is everybody's sky
  function meet(other) { skyAdd([other]); pending = null; store.set(PENDING, null); openSky(); }
  function meetTwo(other) {
    E.sky = null;
    E.star = myStar; E.other = STAR.beside(other); E.view = false; E.turn = 1; E.p = 0; E.played = 0; E.label = 0; E.said = false; E.fwT = 1e9;
    $('title').classList.add('off'); closeSheets(); hush(); $('card').classList.remove('on');
    AUDIO.start(); AUDIO.scene('sky'); AUDIO.layers(6);
    pending = null; store.set(PENDING, null);
    go('meet');
  }
  function viewOnly(other) {
    E.star = other; E.other = null; E.sky = null; E.view = true; E.turn = 1; E.p = 0; E.played = 0; E.label = 0; E.said = false; E.fwT = 1e9;
    $('title').classList.add('off'); closeSheets(); hush(); $('card').classList.remove('on');
    AUDIO.start(); AUDIO.scene('sky'); AUDIO.layers(6);
    pending = other; store.set(PENDING, STAR.encode(other));
    go('view');
  }

  // ---------- sheets and buttons ----------
  function openSheet(id) { $(id).classList.add('on'); }
  function closeSheets() { for (const s of document.querySelectorAll('.sheet')) s.classList.remove('on'); }
  for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', closeSheets);
  for (const s of document.querySelectorAll('.sheet')) s.addEventListener('pointerdown', (e) => { if (e.target === s) closeSheets(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheets(); });

  $('begin').addEventListener('click', begin);
  $('haveStar').addEventListener('click', () => { AUDIO.start(); AUDIO.scene('sky'); AUDIO.layers(6); showCard(false); });
  $('openStar').addEventListener('click', () => {
    if (pending) { const p = STAR.build(pending); return myStar ? meet(p) : viewOnly(p); }
    if (sky.length && (skyNews || !myStar)) return openSky();
    $('meetNote').textContent = ''; $('meetBox').value = ''; openSheet('meet');
  });
  $('bAgain').addEventListener('click', () => { if (M === 'view' && myStar) showCard(false); else begin(); });
  $('bBack').addEventListener('click', () => showCard(false));
  const starLink = () => HERE + '#' + STAR.encode(myStar);
  const team = () => M === 'meet' || M === 'sky';
  const skyCode = () => STAR.encodeSky(skyList(), skyName), skyLink = () => HERE + '#' + skyCode();
  const CODEHELP = $('codeHelp').innerHTML;
  function fillCode() {
    const t = team(), n = skyList().length, v = t ? (WEB ? skyLink() : skyCode()) : (WEB ? starLink() : STAR.encode(myStar));
    $('codeTitle').textContent = t ? 'This sky, to send' : 'Your star, to send';
    $('skyNameRow').hidden = !t;
    $('codeBox').value = v; $('codeNote').textContent = '';
    if (t) $('codeHelp').textContent = (WEB ? 'This link carries all ' + n + ' constellations. Send it to the next person in the team. When they open it they see this sky, their own star joins it, and they can pass it on.'
      : 'All ' + n + ' constellations, folded into one line. Send it to the next person in the team. When they choose Add a star and paste it, their sky has everybody in it, and they can pass it on.')
      + (v.length > 2000 ? ' It is ' + v.length + ' characters long: if a chat cuts it short, send it as a text file.' : '');
    else if (WEB) $('codeHelp').textContent = 'This link carries your whole flight, your tune and your words. Send it to a colleague. They will see your star, and once they have flown their own, the two make one firework.';
    else $('codeHelp').innerHTML = CODEHELP;
    $('codeCopy').textContent = WEB ? 'Copy the link' : 'Copy it'; $('codeShare').hidden = !(WEB && navigator.share);
  }
  $('bCode').addEventListener('click', () => { $('skyName').value = skyName; fillCode(); openSheet('code'); });
  // a sky can carry a name: the team's, for instance
  $('skyName').addEventListener('input', () => {
    skyName = STAR.clean($('skyName').value, 28); skySave(); E.labelKey = ''; fillCode();
    if (M === 'sky' && E.said) hnyWords('Happy 2027,', skyName ? skyName + '.' : 'all ' + E.sky.length + ' of you.');
  });
  $('codeShare').addEventListener('click', () => { try { navigator.share(team() ? { title: 'Look Up', text: 'A sky of ' + many(skyList().length) + ' for 2027. Add yours.', url: skyLink() } : { title: 'Look Up', text: myStar.name + ' sent you a star for 2027.', url: starLink() }).catch(() => {}); } catch (e) {} });
  $('codeBox').addEventListener('focus', () => $('codeBox').select());
  $('codeCopy').addEventListener('click', () => {
    const box = $('codeBox'), done = (ok) => { $('codeNote').textContent = ok ? (team() ? 'Copied. Send it to the next person, and ask them to pass it on.' : 'Copied. Send it to someone you would like to make a firework with.') : 'Select the line above and copy it.'; };
    box.focus(); box.select();
    try { navigator.clipboard.writeText(box.value).then(() => done(true), () => done(false)); } catch (e) { done(false); }
  });
  $('bMeet').addEventListener('click', () => {
    if (!team()) { if (pending) return meet(STAR.build(pending)); if (sky.length) return openSky(); }
    $('meetNote').textContent = ''; $('meetBox').value = ''; openSheet('meet');
  });
  $('meetGo').addEventListener('click', () => {
    const r = STAR.readAll($('meetBox').value), mine = myStar ? STAR.idOf(myStar) : -1, got = r.stars.filter(s => STAR.idOf(s) !== mine);
    if (!r.stars.length) { $('meetNote').textContent = 'That does not look like a whole star. Copy the full line and try again.'; return; }
    if (!got.length) { $('meetNote').textContent = 'That one is yours. It needs somebody else\'s.'; return; }
    const res = skyAdd(got, r.name);
    if (res.full && !res.added) { $('meetNote').textContent = 'This sky is full: it holds ' + STAR.SKYMAX + ' constellations.'; return; }
    openSky();
  });
  let picBlob = null, picFile = null, picName = 'look-up-2027.jpg';
  $('bSave').addEventListener('click', async () => {
    const btn = $('bSave'), was = btn.textContent; btn.textContent = 'Painting…'; btn.disabled = true;
    await new Promise(r => setTimeout(r, 40));
    try {
      const site = WEB ? (location.host + location.pathname).replace(/\/(index\.html)?$/, '') : '', slug = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const cv = E.sky ? STAR.paint(E.star, null, { sky: STAR.skyBuild(skyList(), myStar ? 0 : -1, true), title: skyName, site }) : STAR.paint(E.star, E.other, { view: E.view, site });
      picBlob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.93));
      picName = 'look-up-2027-' + (E.sky ? slug(skyName) || 'our-sky' : slug(E.star.name) || 'star') + '.jpg';
      const img = $('picImg'); if (img.src) URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(picBlob);
      picFile = null; try { picFile = new File([picBlob], picName, { type: 'image/jpeg' }); } catch (e) {}
      const canSend = !HOSTED && picFile && navigator.canShare && navigator.canShare({ files: [picFile] });
      $('picShare').hidden = !canSend;
      $('picNote').textContent = (HOSTED && !DL) ? byHand() : ''; $('picSave').hidden = HOSTED && !DL; openSheet('pic');
    } catch (e) { console.error(e); }
    btn.textContent = was; btn.disabled = false;
  });
  // saving goes through the page's host when it offers that; otherwise the picture itself can be pressed or right-clicked
  let DL = null;
  try { if (window.claude && claude.use) claude.use('downloads').then((d) => { DL = d; $('picSave').hidden = !d; }, () => {}); } catch (e) {}
  const byHand = () => (COARSE ? 'Press and hold the picture, then choose Save or Share.' : 'Right-click the picture and choose Save image, or Copy image to paste it in a chat.');
  $('picSave').hidden = true;
  $('picSave').addEventListener('click', () => {
    const note = $('picNote');
    if (!HOSTED && picBlob) {                             // on an ordinary website the browser can simply download it
      const a = document.createElement('a'), u = URL.createObjectURL(picBlob);
      a.href = u; a.download = picName; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 8000);
      note.textContent = 'Saved with your downloads.'; return;
    }
    if (!DL || !picBlob) { note.textContent = byHand(); return; }
    DL.save({ filename: picName, data: picBlob }).then(() => { note.textContent = 'Saved.'; }, (e) => { note.textContent = e && e.code === 'declined' ? 'Not saved. ' + byHand() : byHand(); });
  });
  $('picShare').addEventListener('click', () => {
    if (!picFile) return;
    try { navigator.share({ files: [picFile], title: 'Look Up', text: E.sky ? 'Our sky for 2027.' + (E.sky.length < STAR.SKYMAX ? ' There is room for yours.' : '') : E.other ? 'A firework neither of us could make alone.' : 'My constellation for 2027.' }).catch(() => {}); } catch (e) {}
  });
  const snd = $('snd');
  snd.addEventListener('click', () => { const on = snd.getAttribute('aria-pressed') !== 'true'; snd.setAttribute('aria-pressed', on); snd.textContent = on ? 'Sound on' : 'Sound off'; AUDIO.mute(!on); snd.blur(); });

  // ---------- one frame of the flight ----------
  function rocketFrame(dt) {
    const k = clamp(mt / 1.2, 0, 1), y = lerp(24, 406, 1 - Math.pow(1 - k, 2.1)), x = 185 + Math.sin(mt * 11) * 2.5;
    const py = lerp(24, 406, 1 - Math.pow(1 - clamp((mt - dt) / 1.2, 0, 1), 2.1));
    WORLD.trailFrom(x, py, x, y, GOLD, 11, 0.7, dt);
    GFX.sprite(x, y, 70, WARM, 1); GFX.sprite(x, y, 110, WHITE, 0.9, 1);
    if (k >= 1) {
      GFX.burst(185, 406, 330, 700, GOLD, { cols: WORLD.FW, life: 2.5, size: 15, grav: 170, drag: 1.45, flares: 0.22, tail: 0.16 });
      GFX.burst(185, 406, 200, 380, GOLD, { cols: [GOLD, WARM], life: 1.9, size: 11, grav: 150, drag: 1.7, flares: 0.3, tail: 0.12 });
      GFX.burst(185, 406, 120, 200, WHITE, { cols: [WORLD.hero.c3, WHITE], life: 1.4, size: 8, grav: 120, drag: 1.8, flares: 0.5 });
      GFX.skyU.flash.value = 0.32; AUDIO.sfx('boom');
      S.hero.px = null; go('intro');
      setTimeout(() => M === 'intro' && say('You are supposed to be a firework.', '', 9), 600);
      setTimeout(() => (M === 'intro' || M === 'play') && !S.stats.catches && sayMore('You would rather reach the moon.', 6), 3300);
    }
  }
  function flightHints(dt) {
    const h = S.hero;
    idleT += dt; if (S.input.down) idleT = 0;
    if (!S.stats.catches) hint(mt > 0.6 ? HOLD + ' to catch a light' : '');
    else if (good < 3 && h.anchor) hint(h.holdT > 0.5 ? 'Let go when the dots point up' : '');
    else if (good < 3 && !h.anchor && !S.riding && h.y < 3000) hint('Hold to catch the next one');
    else if (idleT > 7 && !S.riding) hint('Hold to catch a light. Let go to fly.');
    else hint('');
    // the high sky has constellations of its own; point them out once, when nothing else is being said
    if (!signSaid && S.best > 13400 && S.best < 17100 && capT <= 0) { signSaid = true; say('Somebody has been naming the constellations.', 'After the day job, by the look of it.', 5.5); }
  }
  function extras(dt) {
    // the net, when it catches you
    if (netT > 0) {
      netT -= dt * 1.1;
      const cx = GFX.wx(netAt[0]), cy = GFX.wy(netAt[1]) + 26, sag = Math.sin(clamp(1 - netT, 0, 1) * Math.PI * 2.5) * 26 * netT, a = clamp(netT * 1.6, 0, 1);
      O.save(); O.strokeStyle = `rgba(255,236,170,${0.8 * a})`; O.lineWidth = 1.5; O.lineCap = 'round';
      const yAt = (u) => cy + (1 - u * u) * (22 + sag);
      for (let i = -7; i < 7; i++) { const u0 = i / 7, u1 = (i + 1) / 7; O.beginPath(); O.moveTo(cx + u0 * 190, yAt(u0)); O.lineTo(cx + (u0 + u1) / 2 * 190, yAt((u0 + u1) / 2) + 15); O.lineTo(cx + u1 * 190, yAt(u1)); O.stroke(); }
      O.beginPath(); for (let i = -14; i <= 14; i++) { const u = i / 14; i === -14 ? O.moveTo(cx + u * 190, yAt(u)) : O.lineTo(cx + u * 190, yAt(u)); } O.stroke();
      O.restore();
    }
    // where a friend sets off from: rings on its city, so you see who is coming and from where
    for (let i = pings.length - 1; i >= 0; i--) {
      const p = pings[i]; p.t += dt; if (p.t > 2.8) { pings.splice(i, 1); continue; }
      let x = GFX.wx(p.x), y = GFX.wy(p.y);
      const md = WORLD.info.mapData, mf = WORLD.info.map;
      if (p.onMap && md && mf && cam.y < 8600) { const c = md.cities[p.key]; x = mf.x + c[0] * mf.s; y = mf.y + c[1] * mf.s; }
      O.save(); O.globalCompositeOperation = 'lighter'; O.lineWidth = 2.4;
      for (let k = 0; k < 3; k++) { const u = p.t / 1.7 - k * 0.3; if (u <= 0 || u >= 1) continue; O.strokeStyle = rgba(CITY[p.key], (1 - u) * 0.9); O.beginPath(); O.arc(x, y, 8 + u * (V.w < 1000 ? 130 : 96), 0, TAU); O.stroke(); }
      O.restore();
    }
    // a name that travels with each friend, from the moment it sets off until it has settled in beside you
    const big = V.w < 1000, placed = [];
    for (const c of S.comps) {
      if (c.state === 'away' || !(c.labelT > 0)) continue;
      c.labelT -= dt;
      const name = OFFICES.find(o => o.key === c.key).name.toUpperCase();
      const sx = GFX.wx(c.x), sy = GFX.wy(c.y), mx = big ? 96 : 84, my = big ? 150 : 64;
      const x = clamp(sx, mx, V.w - mx); let y = clamp(sy - (big ? 44 : 34), my, V.h - (big ? 110 : 76));
      for (let pass = 0; pass < 6; pass++) { const hit = placed.find(q => Math.abs(q[0] - x) < (big ? 170 : 120) && Math.abs(q[1] - y) < (big ? 50 : 32)); if (!hit) break; y = hit[1] - (big ? 52 : 34); }
      placed.push([x, y]);
      const off = Math.hypot(x - sx, y - sy) > (big ? 130 : 96);
      O.save(); O.globalAlpha = clamp(c.labelT, 0, 1) * clamp(c.t * 3, 0, 1);
      const fs = big ? 26 : 16;
      O.font = `800 ${fs}px ${F_HEAD}`; if ('letterSpacing' in O) O.letterSpacing = '3px'; O.textAlign = 'center';
      const tw = O.measureText(name).width + fs * 1.5, th = fs * 1.75;
      O.fillStyle = 'rgba(16,10,74,0.72)'; O.beginPath(); O.roundRect(x - tw / 2, y - fs * 1.18, tw, th, th / 2); O.fill();
      O.strokeStyle = rgba(CITY[c.key], 0.9); O.lineWidth = 1.6; O.stroke();
      O.fillStyle = mix(CITY[c.key], '#ffffff', 0.45);
      O.fillText(name, x + 1.5, y);
      if (off) {                                         // still out of sight: point to where it is coming from
        const a = Math.atan2(sy - y, sx - x), ax = x + Math.cos(a) * (tw / 2 + 16), ay = y - fs * 0.3 + Math.sin(a) * (th / 2 + 16);
        O.translate(ax, ay); O.rotate(a); O.fillStyle = CITY[c.key]; O.beginPath(); O.moveTo(10, 0); O.lineTo(-5, -7); O.lineTo(-5, 7); O.closePath(); O.fill();
      }
      O.restore();
    }
  }

  // ---------- one frame of the ending ----------
  function drawEnd(dt) {
    const st = E.star, ot = E.other, k = es();
    const [mine, theirs] = ot ? STAR.pairCols(st, ot) : [st.hex || STAR.hexOf(st), null];
    const tn = smooth(E.turn);
    GFX.setSky(WORLD.SKY_END[0], WORLD.SKY_END[1]);
    GFX.setStars(1, 0.37 + (1 - tn) * 0.55, 0.11, 0);
    const gs = gFrac() * V.h / 200; GFX.quad('ground', 0, V.h - 900 * gs, V.w, 900 * gs, 1, 10);
    // home, once you have turned
    const [ex, ey] = D(286, 236), er = 84 * k, eq = er * 160 / 110, ox = (1 - tn) * (V.w + 300);
    if (tn > 0.01) { GFX.quad('home', ex + ox - eq, ey - eq, eq * 2, eq * 2, 1, 6); GFX.sprite(ex + ox, ey, er * 5.2, WORLD.AQUA, 0.22, 3, 1); }

    const line = (pts, n, col, w, a, paint, C = O) => {
      if (n < 2) return;
      C.globalCompositeOperation = paint ? 'source-over' : 'lighter'; C.strokeStyle = rgba(col, a); C.lineWidth = w * k; C.lineCap = 'round'; C.lineJoin = 'round'; C.beginPath();
      for (let i = 0; i < n; i++) { const p = D(pts[i][0], pts[i][1]); i ? C.lineTo(p[0], p[1]) : C.moveTo(p[0], p[1]); }
      C.stroke(); C.globalCompositeOperation = 'source-over';
    };
    // a whole sky: everybody's way, each in a lane and a colour of its own
    if (E.sky) {
      const n = E.sky.length, lw = n <= 3 ? 2.3 : n <= 8 ? 2.1 : n <= 20 ? 1.8 : 1.5, ga = Math.pow(1 / Math.max(1, n / 2.5), 0.75), few = n <= 3;
      // in a crowd the lines are painted, not added, so that where they cross each keeps its colour
      const lines = (C) => {
        for (let i = n - 1; i >= 0; i--) { const q = E.sky[i], m = Math.floor(q.pts.length * q.p); line(q.pts, m, q.col, 24, 0.09 * ga, false, C); line(q.pts, m, q.col, 10, 0.3 * ga, false, C); }
        for (let i = n - 1; i >= 0; i--) { const q = E.sky[i], m = Math.floor(q.pts.length * q.p); line(q.pts, m, mix(q.col, '#ffffff', q.me ? 0.3 : 0.1), q.me ? lw + 0.9 : lw, few ? 0.92 : 1, !few, C); }
      };
      // once every line of a big sky is drawn it is kept as one picture, so that sixty lines cost no more than one
      if (n > 3 && E.sky.every(q => q.p >= 1)) {
        const cv = O.canvas, key = cv.width + 'x' + cv.height + ':' + V.w;
        if (!E.skyCv || E.skyCv.sky !== E.sky || E.skyCv.key !== key) {
          const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height;
          const C = c.getContext('2d'); C.setTransform(O.getTransform()); lines(C); E.skyCv = { c, key, sky: E.sky };
        }
        O.save(); O.setTransform(1, 0, 0, 1, 0, 0); O.drawImage(E.skyCv.c, 0, 0); O.restore();
      } else { E.skyCv = null; lines(O); }
      for (let i = n - 1; i >= 0; i--) {
        const q = E.sky[i], m = Math.floor(q.pts.length * q.p); if (m < 2) continue;
        const every = Math.max(16, Math.round(q.pts.length / 8));
        for (let j = 10 + (i * 5) % every; j < Math.min(m, q.pts.length - 6); j += every) { const p = D(q.pts[j][0], q.pts[j][1]), tw = 0.8 + 0.2 * Math.sin(time * 2 + j + i); GFX.sprite(p[0], p[1], 32 * k, q.c3, 0.5 * tw, 0, 1); GFX.sprite(p[0], p[1], 28 * k, WHITE, 0.9 * tw, 1, 1); }
        if (q.p < 1) { const h = D(q.pts[m - 1][0], q.pts[m - 1][1]); GFX.sprite(h[0], h[1], 52 * k, WHITE, 1, 1, 1); GFX.sprite(h[0], h[1], 40 * k, q.c3, 0.9, 0, 1); if (Math.random() < 0.4) GFX.emit(h[0], h[1], (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.7, 6, q.c3, 0.9, { space: 1, shape: Math.random() < 0.3 ? 1 : 0 }); }
      }
    }
    // the way you came
    else if (E.p > 0) {
      const drawWay = (s, col, glowCol, p, wide, c3) => {
        const n = Math.max(0, Math.floor(s.way.length * p));
        line(s.way, n, glowCol, 26, 0.1); line(s.way, n, glowCol, 11, 0.32); line(s.way, n, col, wide, 0.9);
        for (const q of s.stars) {
          if (q.t > p) continue;
          const [x, y] = D(q.x, q.y), born = clamp((p - q.t) * 30, 0, 1), tw = 0.85 + 0.15 * Math.sin(time * 2 + q.t * 50);
          GFX.sprite(x, y, (q.big ? 58 : 38) * k * (2 - born), c3, 0.55 * tw, 0, 1);
          GFX.sprite(x, y, (q.big ? 54 : 34) * k * (2 - born), WHITE, 0.95 * tw, 1, 1);
        }
        if (p < 1 && n > 1) { const h = D(s.way[n - 1][0], s.way[n - 1][1]); GFX.sprite(h[0], h[1], 60 * k, WHITE, 1, 1, 1); GFX.sprite(h[0], h[1], 46 * k, c3, 0.9, 0, 1); if (Math.random() < 0.6) GFX.emit(h[0], h[1], (Math.random() - 0.5) * 60, (Math.random() - 0.5) * 60, 0.8, 7, c3, 0.9, { space: 1, shape: Math.random() < 0.3 ? 1 : 0 }); }
      };
      if (!ot) for (const key of COMPANIONS) {
        const c = st.comps[key]; if (!c) continue;
        const n = Math.floor(c.pts.length * clamp((E.p - c.from) / (1 - c.from), 0, 1));
        line(c.pts, n, CITY[key], 7, 0.12); line(c.pts, n, CITY[key], 1.6, 0.8);
        for (let i = 9; i < n; i += 23) { const p = D(c.pts[i][0], c.pts[i][1]); GFX.sprite(p[0], p[1], 16 * k, C[key], 0.9, 0, 1); }
      }
      if (ot) drawWay(ot, mix(theirs, '#ffffff', 0.06), theirs, E.p, 2.2, GFX.rgb(theirs));
      drawWay(st, mix(mine, '#ffffff', 0.08), mine, E.p, 2.3, GFX.rgb(mine));
    }

    // easter egg: a small lander that got here first, its light still answering
    {
      const lx = 344, [px, py] = D(lx, PAINT.hzY(lx) + 9), ls = 1.05 * k;
      drawLander(O, px, py, ls);
      GFX.sprite(px + 5 * ls, py - 48.5 * ls, 30 * ls, C.viseu, 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(time * 2.2), 6), 0, 1);
      const al = M === 'surface' ? smooth(ramp(mt, 2.8, 3.8)) : M === 'turning' ? 1 - smooth(ramp(mt, 0, 0.6)) : 0;
      if (al > 0.01) { O.globalAlpha = al * 0.92; O.font = `italic 400 ${V.w < 1000 ? 30 : 20}px ${F_SERIF}`; O.fillStyle = '#eef0ff'; O.textAlign = 'left'; O.fillText('somebody\u2019s code got here first', Math.max(22, px - 42 * ls), py - 66 * ls); O.globalAlpha = 1; }
    }

    // everyone on the ridge
    const lookAt = D(900, 250);
    const gz = (x, y, i) => { const up = Math.atan2(lookAt[1] - y, lookAt[0] - x); const idle = Math.PI / 2 - 0.9 + Math.sin(time * 0.7 + i) * 0.5; return lerp(idle, up, tn); };
    const hop = (i) => { const u = clamp(E.turn * 3 - i * 0.22, 0, 1); return -Math.sin(u * Math.PI) * 16 * k; };
    const sit = (x, y, s, col, c3, tint, i) => {
      const [px, py] = D(x, y); const yy = py + hop(i) + Math.sin(time * 1.6 + i * 1.3) * 1.6;
      O.fillStyle = rgba(col, 0.4); O.beginPath(); O.ellipse(px, py + s * k * 1.05, s * k * 1.9, s * k * 0.36, 0, 0, TAU); O.fill();
      WORLD.sparkAt(px, yy, 0, 0, s * k, col, c3, gz(px, yy, i), tint, 1, 1);
    };
    if (E.sky) {
      const n = E.sky.length, sz = n <= 12 ? 13 : n <= 30 ? 10.5 : 8.5;
      for (const q of E.skyOrder) if (q.p >= 1) sit(q.spot[0], q.spot[1], q.me ? sz * 1.25 : sz, q.col, q.c3, 0.5, q.k % 7);
    } else {
      if (ot) sit(STAR.SPOT2[0], STAR.SPOT2[1], 17, theirs, GFX.rgb(theirs), 0.5, 1);
      else COMPANIONS.forEach((key, i) => { const sp = STAR.RIDGE[key]; sit(sp[0], sp[1], 11, CITY[key], C[key], 1, i + 1); });
      sit(STAR.SPOT[0], STAR.SPOT[1], 19, mine, GFX.rgb(mine), 0.45, 0);
    }

    // the name it carries
    if (E.label > 0.01) {
      const key = [V.w | 0, V.h | 0, st.name, st.city, st.amb, ot ? ot.name + ot.city + ot.amb : '', E.view, E.sky ? E.sky.length + skyName : ''].join('|');
      if (key !== E.labelKey) { E.labelKey = key; E.labelCv = STAR.label(st, ot, V, GFX.O.canvas.width / V.w, D, k, E.sky, skyName); }
      O.globalAlpha = smooth(E.label); O.drawImage(E.labelCv, 0, 0, V.w, V.h); O.globalAlpha = 1;
    }
    // fireworks for it
    E.fwT -= dt;
    if (E.fwT <= 0) {
      if (E.sky) { if (E.said) { STAR.skyBurst(E.sky, D(1040, 318), k); E.fwT = 5.6; AUDIO.sfx('boom', 0.6); } }
      else if (ot) { STAR.jointBurst(st, ot, D(700, 350), k); E.fwT = 5.2; AUDIO.sfx('boom', 0.6); }
      else if (M === 'card' || (M === 'view' && E.said)) {
        const c3 = GFX.rgb(mine), c4 = GFX.rgb(CITY[st.city] || CITY.you), at = D(180 + Math.random() * 1240, 120 + Math.random() * 330);
        GFX.burst(at[0], at[1], 100, 270 * k, c3, { cols: [c3, c3, c4, WARM], size: 9, life: 1.6, grav: 60, drag: 1.5, space: 1, flares: 0.25, a: 0.9, tail: 0.13 });
        AUDIO.sfx('pop'); E.fwT = 1.6 + Math.random() * 3.2;
      }
    }
    hnyDraw(dt);
  }
  function playStars(s, p, from, voice) {
    // ring each caught light as the line reaches it
    let n = 0;
    for (const q of s.stars) { if (q.t <= p) { n++; if (q.t > from) AUDIO.note(q.n, 0.8, voice); } }
    return n;
  }

  // ---------- the loop ----------
  let last = performance.now(), acc = 0, slow = 0, fpsT = 0, lastP = 0;
  function update(dt) {
    mt += dt;
    if (capT > 0 && capT < 1e8) { capT -= dt; if (capT <= 0) cap.classList.remove('on'); }
    const fl = GFX.skyU.flash; if (fl.value > 0.001) fl.value *= Math.exp(-dt * 4.5); else fl.value = 0;

    if (M === 'rocket' || M === 'title' || M === 'boot') { cam.x = S.cam.x = 0; cam.y = S.cam.y = 396; }
    if (M === 'intro') { S.hero.y = 406 + Math.sin(mt * 2) * 6; S.hero.vy = 0; if (mt > 5.4) startPlay(); }
    if (M === 'play' || M === 'approach') {
      S.viewH = V.h / cam.z; S.camXk = V.w < 1000 ? 0.85 : 0.45;
      const span = dt * TEST.fast, n = clamp(Math.round(span * 120), 1, 40 * TEST.fast);
      for (let i = 0; i < n; i++) {
        if (TEST.bot) SIM.bot();
        SIM.step(span / n);
        if (S.events.length) { const ev = S.events.splice(0); for (const e of ev) on(e); }
      }
      cam.x = S.cam.x; cam.y = S.cam.y;
      if (M === 'play') flightHints(dt);
    }
    if (M === 'approach') {
      white.style.opacity = smooth(ramp(mt, 0.5, 2.1));
      if (mt > 2.6 && GFX.has('ground') && GFX.has('home')) landed();
    }
    if (M === 'surface') {
      white.style.opacity = 1 - smooth(ramp(mt, 0.2, 2.2));
      if (mt > 1.6 && mt - dt <= 1.6) say('You made it.', 'All seven of you.', 4.5, true);
      if (mt > 6.6 && !E.turnAsk) { E.turnAsk = true; say('Now turn around.', '', 1e9, true); hint(COARSE ? 'Tap anywhere' : 'Click, or press space'); }
      if (mt > 17 || (TEST.bot && mt > 7)) turnAround();
    }
    if (M === 'turning') {
      E.turn = clamp(mt / 2.2, 0, 1);
      if (mt > 2.9) { go('drawing'); lastP = 0; say('This is the way you came.', '', 1e9, true); }
    }
    if (M === 'drawing') {
      const dur = clamp(6 + E.star.stars.length * 0.06, 7, 11);
      E.p = clamp(mt / dur, 0, 1);
      playStars(E.star, E.p, lastP, 0); lastP = E.p;
      if (E.p > 0.55 && E.p - dt / dur <= 0.55) sayMore('Every light you caught is still lit.', 1e9);
      if (mt > dur + 1.6) { hush(); askName(); }
    }
    if (M === 'card') {
      if (!E.said && mt > 1.5) { E.said = true; say(WISH, TOAST, 1e9, true, true); }
      E.wait -= dt; if (E.wait <= 0) E.label = Math.min(1, E.label + dt * 0.7);
    }
    if (M === 'sky') {
      if (E.sky.wide !== (V.w > V.h)) skyLay();                       // the screen was turned: everybody finds their place again
      E.skyT += dt;
      const n = E.sky.length, dur = 4.4, stag = Math.min(0.5, 3.6 / n), ks = es();
      let all = true;
      E.sky.forEach((q, i) => {
        const was = q.p; q.p = clamp((E.skyT - 0.6 - i * stag) / dur, 0, 1); if (q.p < 1) all = false;
        if (was === 0 && q.p > 0) AUDIO.note((i * 2) % 14, 0.55, 1);
        if (was < 1 && q.p >= 1) { const at = D(q.spot[0], q.spot[1]); GFX.burst(at[0], at[1], 16, 170 * ks, q.c3, { size: 6, life: 0.8, grav: 60, drag: 1.6, space: 1, flares: 0.3, a: 0.9 }); AUDIO.note(7 + (i * 2) % 9, 0.5, 0); }
      });
      if (all && !E.said) {
        E.said = true; E.wait = 5.1; E.fwT = 0.9;
        hnyWords('Happy 2027,', skyName ? skyName + '.' : 'all ' + n + ' of you.'); hnyStart(E.star, E.sky);
        if (myStar) say(n + ' constellations, one sky.', 'Everybody flew their own way, and everybody got there. ' + (n < STAR.SKYMAX ? 'Add a star, or send this sky on.' : 'This sky is full: send it on.'), 1e9, true);
        else say('A sky of ' + n + ' constellations.', 'Fly your own, then add it to theirs.', 1e9, true);
        setCard('sky');
      }
      if (E.said && E.label === 0) { E.wait -= dt; if (E.wait <= 0) E.label = 0.001; }
      if (E.label > 0) E.label = Math.min(1, E.label + dt * 0.7);
    }
    if (M === 'meet' || M === 'view') {
      const dur = 7.5;
      const p = clamp((mt - 0.6) / dur, 0, 1);
      if (p > lastP || p === 0) { playStars(E.star, p, E.p, 0); if (E.other) playStars(E.other, Math.max(0, p - 0.02), Math.max(0, E.p - 0.02), 2); }
      E.p = p; lastP = p;
      if (p >= 1 && !E.said) {
        E.said = true;
        if (E.other) { E.label = 0.001; E.fwT = 0.5; say(E.star.name + ' and ' + E.other.name + '.', 'A firework neither of you could make alone.', 1e9, true); setCard('meet'); }
        else {
          // a star that was sent to you brings its greeting with it
          E.wait = 5.1; E.fwT = 0.8; hnyWords('Happy 2027,', 'from ' + E.star.name + '.'); hnyStart(E.star);
          say('This is ' + E.star.name + '\'s star.', 'Fly your own, then let the two of them meet.', 1e9, true); setCard('view');
        }
      }
      if (E.said && !E.other && E.label === 0) { E.wait -= dt; if (E.wait <= 0) E.label = 0.001; }
      if (E.label > 0) E.label = Math.min(1, E.label + dt * 0.7);
    }
    GFX.step(dt);
    AUDIO.tick(dt, M, S);

    // keep it smooth on slower machines
    fpsT += dt; if (dt > 0.03) slow += dt;
    if (fpsT > 4) {
      if (slow > 1.6 && GFX.Q.emit > 0.45) { GFX.Q.emit = Math.max(0.45, GFX.Q.emit - 0.25); if (GFX.Q.maxDpr > 1) { GFX.Q.maxDpr = 1; GFX.resize(); E.labelKey = ''; } }
      fpsT = 0; slow = 0;
    }
  }
  const inWorld = () => M === 'boot' || M === 'title' || M === 'rocket' || M === 'intro' || M === 'play' || M === 'approach';
  function render(dt) {
    GFX.begin(); WORLD.blinkStep(dt);
    if (inWorld()) {
      WORLD.draw(time, dt, M === 'play' ? 'play' : M === 'intro' ? 'intro' : M === 'approach' ? 'approach' : M);
      if (M === 'rocket') rocketFrame(dt);
      extras(dt);
    } else drawEnd(dt);
    GFX.tails();
    WORLD.drawBodies();
    GFX.end(time);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now; time += dt;
    try { update(dt); render(dt); } catch (e) { if (!frame.err) { frame.err = 1; console.error(e); window.__err = String(e && e.stack || e); } }
  }
  document.addEventListener('visibilitychange', () => { last = performance.now(); press(false); AUDIO.hidden(document.hidden); });

  // ---------- start ----------
  // what survives a page update: your star, a star you were sent, and a flight that has landed but is not named yet
  const pressed = () => { const c = [...$('chips').children].find(q => q.getAttribute('aria-pressed') === 'true'); return c ? c.dataset.key : ''; };
  const snapState = () => ({
    v: 1, star: myStar ? STAR.encode(myStar) : null, pending: pending ? STAR.encode(pending) : null, sky: sky.length || skyName ? skyPack() : null,
    draft: M === 'naming' && E.star ? STAR.encode(Object.assign({}, E.star, { name: '?', amb: '' })) : null,
    nm: STAR.clean($('nm').value, 22), amb: STAR.clean($('amb').value, 64), city: pressed(),
  });
  function resume(d) {
    if (!d || !d.draft || M !== 'title') return;
    const s = STAR.decode(d.draft); if (!s) return;
    s.name = ''; E.star = STAR.build(s); E.other = null; E.view = false; E.turn = 1; E.p = 1; E.played = 1e9; E.label = 0; E.fwT = 1e9;
    $('title').classList.add('off'); askName();
    $('nm').value = typeof d.nm === 'string' ? STAR.clean(d.nm, 22) : ''; $('amb').value = typeof d.amb === 'string' ? STAR.clean(d.amb, 64) : '';
    for (const q of $('chips').children) q.setAttribute('aria-pressed', q.dataset.key === d.city ? 'true' : 'false');
  }
  function snap() { try { const h = window.claude && claude.hot; if (h && h.snapshot) h.snapshot(snapState); } catch (e) {} }
  function boot(d) {
    if (boot.done) return; boot.done = true;
    const mine = (d && d.star) || store.get(STORE), pend = (d && d.pending) || store.get(PENDING);
    myStar = mine ? STAR.decode(mine) : null; if (myStar) STAR.build(myStar);
    pending = pend ? STAR.decode(pend) : null;
    skyLoad((d && d.sky) || store.get(SKYKEY));
    fromLink();
    try {
      GFX.init();
      GFX.addTexture('hill', PAINT.hill());
      GFX.addTexture('moon', PAINT.moon(), true);
    } catch (e) {
      console.error(e);
      const f = document.createElement('div'); f.id = 'fail'; f.textContent = 'This needs a browser that can draw with WebGL. Try it on another device or browser, it is worth it.';
      document.body.append(f); return;
    }
    fillChips(); fillCrew(); crewReset(); showTitle(); snap(); resume(d);
    Promise.race([Promise.all([document.fonts.load('700 19px "Bricolage Grotesque"'), document.fonts.load('italic 40px "Instrument Serif"')]), new Promise(r => setTimeout(r, 2500))]).then(() => setTimeout(paintNext, 120), () => setTimeout(paintNext, 120));
    last = performance.now(); requestAnimationFrame(frame);
  }
  window.LOOK = {
    S, E, TEST, get M() { return M; }, go, begin, startPlay, landed, turnAround, meet, viewOnly, showCard,
    get star() { return myStar; }, get sky() { return sky; }, get skyName() { return skyName; }, openSky, skyCode,
    skyAdd(text) { const r = STAR.readAll(text); return skyAdd(r.stars, r.name); },
    skip(alt) { const h = S.hero; h.anchor = null; h.x = SIM.riverX(alt); h.y = alt; h.vx = 0; h.vy = 300; S.best = alt; S.cam.y = alt + 100; S.hover = false; },
    name(n, c, a) { $('nm').value = n; for (const q of $('chips').children) q.setAttribute('aria-pressed', q.dataset.key === c ? 'true' : 'false'); $('amb').value = a; $('name').requestSubmit(); },
  };
  const hot = window.claude && claude.hot;
  boot(hot && hot.data);
  if (hot && hot.ready) { try { hot.ready((d) => { resume(d); if (d && d.star && !myStar) { const s = STAR.decode(d.star); if (s) { myStar = STAR.build(s); store.set(STORE, d.star); $('haveStar').hidden = false; } } }); } catch (e) {} }
})();

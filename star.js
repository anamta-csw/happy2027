// Your star: the flight folded into a constellation, a line of text you can send, and a picture you can keep.
const STAR = (() => {
  const SPOT = [1246, 686], SPOT2 = [1096, 709];
  const RIDGE = { porto: [1150, 700], viseu: [1096, 709], lisboa: [1326, 694], southampton: [1386, 702], munich: [1036, 720], pittsburgh: [1448, 712] };
  const CITIES = ['coimbra', 'porto', 'viseu', 'lisboa', 'southampton', 'munich', 'pittsburgh', 'else'];
  const cityName = (k) => { const o = OFFICES.find(q => q.key === k); return o ? o.name : 'Somewhere else'; };
  const colOf = (k) => CITY[k] || CITY.you;
  // every star has a colour of its own; when two of the same colour meet, the second one borrows another
  const hexOf = (s) => SPARKS[((s.col | 0) % SPARKS.length + SPARKS.length) % SPARKS.length];
  const key = (s) => s.name + '|' + s.city + '|' + s.amb + '|' + s.pts.length + '|' + s.pts.slice(0, 40).map(p => Math.round(p[0]) + ',' + Math.round(p[1])).join(';');
  function pairCols(a, b) {
    const n = SPARKS.length, first = key(a) <= key(b);
    let ia = ((a.col | 0) % n + n) % n, ib = ((b.col | 0) % n + n) % n;
    const lo = Math.min(ia, ib), hi = Math.max(ia, ib);
    const near = ia === ib || SPARK_NEAR.indexOf(lo + '-' + hi) >= 0;
    if (near) { if (first) ib = SPARK_OPP[ia]; else ia = SPARK_OPP[ib]; }
    return [SPARKS[ia], SPARKS[ib]];
  }

  // the sweep every constellation follows, from home to where you stand; your flight bends it
  const BASE = curve([[372, 270], [520, 348], [700, 372], [860, 236], [1010, 150], [1130, 118], [1330, 226], [1392, 460], [1290, 650], [1246, 686]], 40);
  const BLEN = [0];
  for (let i = 1; i < BASE.length; i++) BLEN.push(BLEN[i - 1] + Math.hypot(BASE[i][0] - BASE[i - 1][0], BASE[i][1] - BASE[i - 1][1]));
  function baseAt(u) {
    const d = clamp(u, 0, 1) * BLEN[BLEN.length - 1];
    let lo = 0, hi = BLEN.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (BLEN[m] <= d) lo = m; else hi = m; }
    const f = (d - BLEN[lo]) / Math.max(1e-6, BLEN[hi] - BLEN[lo]);
    const a = BASE[Math.max(0, lo - 2)], b = BASE[Math.min(BASE.length - 1, hi + 2)];
    let tx = b[0] - a[0], ty = b[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    return [lerp(BASE[lo][0], BASE[hi][0], f), lerp(BASE[lo][1], BASE[hi][1], f), tx, ty];
  }

  function clean(s, max) {
    s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f\u2066-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
    return Array.from(s).slice(0, max).join('').trim();
  }

  // ---- from the flight ----
  function simplify(pts, eps) {
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [a, b] = stack.pop(); if (b - a < 2) continue;
      const ax = pts[a][0], ay = pts[a][1], dx = pts[b][0] - ax, dy = pts[b][1] - ay, dl = dx * dx + dy * dy;
      let best = -1, bd = eps * eps;
      for (let i = a + 1; i < b; i++) {
        let t = dl ? ((pts[i][0] - ax) * dx + (pts[i][1] - ay) * dy) / dl : 0; t = clamp(t, 0, 1);
        const ex = pts[i][0] - ax - dx * t, ey = pts[i][1] - ay - dy * t, d = ex * ex + ey * ey;
        if (d > bd) { bd = d; best = i; }
      }
      if (best > 0) { keep[best] = 1; stack.push([a, best], [best, b]); }
    }
    const out = []; for (let i = 0; i < pts.length; i++) if (keep[i]) out.push(i);
    return out;
  }
  function fromFlight(S) {
    let P = S.path, n = P.length >> 1;
    if (n < 12) { P = []; for (let i = 0; i < 60; i++) P.push(Math.sin(i * 0.4) * 200, 400 + i * 320); n = 60; }
    const win = 24, sx = new Float64Array(n + 1), sy = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) { sx[i + 1] = sx[i] + P[i * 2]; sy[i + 1] = sy[i] + P[i * 2 + 1]; }
    const xs = new Float64Array(n), ys = new Float64Array(n), us = new Float64Array(n);
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - win), b = Math.min(n, i + win + 1); xs[i] = (sx[b] - sx[a]) / (b - a); ys[i] = (sy[b] - sy[a]) / (b - a); }
    const y0 = ys[0], y1 = Math.max(ys[n - 1], y0 + 1);
    let mx = 0;
    for (let i = 0; i < n; i++) { mx = Math.max(mx, clamp((ys[i] - y0) / (y1 - y0), 0, 1)); us[i] = 0.7 * mx + 0.3 * i / (n - 1); }
    const K = 0.2, LAT = 44 / 640;
    const map = (i, wx, wy) => {
      const u = us[i], b = baseAt(u), w = smooth(ramp(u, 0, 0.04)) * smooth(ramp(1 - u, 0, 0.05));
      const side = xs[i] * LAT + (wx - xs[i]) * K, along = (wy - ys[i]) * K;
      // right of the direction of travel is (-ty, tx) on a y-down picture
      return [b[0] + (-b[3] * side + b[2] * along) * w, b[1] + (b[2] * side + b[3] * along) * w];
    };
    const full = []; for (let i = 0; i < n; i++) full.push(map(i, P[i * 2], P[i * 2 + 1]));
    // keep the 150 points that matter most
    let lo = 0.3, hi = 30, idx = null;
    for (let k = 0; k < 12; k++) { const e = (lo + hi) / 2, r = simplify(full, e); if (r.length > 150) lo = e; else { hi = e; idx = r; } }
    if (!idx) idx = simplify(full, hi);
    if (idx.length > 150) { const s = []; for (let i = 0; i < 150; i++) s.push(idx[Math.round(i * (idx.length - 1) / 149)]); idx = s; }
    const pts = idx.map(i => [clamp(full[i][0], 0, 1600), clamp(full[i][1], 0, 900)]);
    const tOf = (i) => { let k = 0; while (k < idx.length - 2 && idx[k + 1] <= i) k++; const f = clamp((i - idx[k]) / Math.max(1, idx[k + 1] - idx[k]), 0, 1); return (k + f) / (idx.length - 1); };
    // every light you caught, where it hung beside your line
    let cs = S.catches.filter(c => c.i < n).map(c => { const i = Math.min(n - 1, Math.max(0, Math.round(c.i))); const p = map(i, c.x, c.y), q = full[i]; return { t: tOf(i), n: clamp((c.n | 0) + (c.k ? 5 : 0), 0, 31), c: c.k ? 1 : 0, dx: clamp(p[0] - q[0], -60, 60), dy: clamp(p[1] - q[1], -60, 60) }; });
    if (cs.length > 48) { const s = []; for (let i = 0; i < 48; i++) s.push(cs[Math.round(i * (cs.length - 1) / 47)]); cs = s; }
    const jn = COMPANIONS.map(k => { const c = S.comps.find(q => q.key === k); return c && c.joinI >= 0 ? clamp(tOf(Math.min(n - 1, Math.round(c.joinI))), 0.02, 0.8) : 0.5; });
    return { v: 2, col: S.col | 0, name: '', city: 'coimbra', amb: '', pts, st: cs, jn };
  }

  // ---- everything the drawing needs, worked out once ----
  function build(s) {
    s.way = curve(s.pts, 4); s.way0 = s.way;
    const n = s.way.length;
    s.stars = s.st.map((q, i) => {
      const p = s.way[Math.min(n - 1, Math.round(q.t * (n - 1)))];
      return { x: p[0] + q.dx, y: p[1] + q.dy, t: q.t, n: q.n, big: !q.c && ((i * 7 + q.n * 3) % 5 < 2) };
    });
    // the line with its curls combed out, for friends to fly beside
    const sm = [], w = 14;
    for (let i = 0; i < n; i++) { let ax = 0, ay = 0, c = 0; for (let k = Math.max(0, i - w); k <= Math.min(n - 1, i + w); k++) { ax += s.way[k][0]; ay += s.way[k][1]; c++; } sm.push([ax / c, ay / c]); }
    s.comps = {};
    COMPANIONS.forEach((key, ci) => {
      const from = s.jn[ci], off = [16, -18, 30, -34, 44, -52][ci], ph = [0.9, 1.7, 2.6, 3.3, 4.4, 5.2][ci], end = RIDGE[key], pts = [];
      for (let i = Math.floor(n * from); i < n; i++) {
        const t = i / (n - 1), a = sm[Math.max(0, i - 3)], b = sm[Math.min(n - 1, i + 3)];
        let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        const join = smooth(clamp((t - from) / 0.1, 0, 1)), land = smooth(clamp((1 - t) / 0.16, 0, 1));
        const o2 = off * (0.55 + 0.45 * Math.sin(t * 9 + ph)) * join;
        pts.push([lerp(end[0], sm[i][0] + nx * o2, land), lerp(end[1] - 6, sm[i][1] + ny * o2, land)]);
      }
      s.comps[key] = { pts, from };
    });
    s.hex = hexOf(s); s.c3 = GFX.rgb(s.hex);
    return s;
  }
  // a second star in the same sky: the same sweep from home, turned a little so it lands beside yours
  function beside(s) {
    const o = [372, 270], sc = 0.875, an = 5.8 * Math.PI / 180, ca = Math.cos(an) * sc, sa = Math.sin(an) * sc;
    const f = (p) => [o[0] + (p[0] - o[0]) * ca - (p[1] - o[1]) * sa, o[1] + (p[0] - o[0]) * sa + (p[1] - o[1]) * ca];
    const b = Object.assign({}, s);
    b.way = s.way.map(f); b.stars = s.stars.map(q => { const p = f([q.x, q.y]); return Object.assign({}, q, { x: p[0], y: p[1] }); });
    return b;
  }

  // ---- one line of text ----
  const b64 = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = (str) => { const s = atob(str.replace(/-/g, '+').replace(/_/g, '/')); const o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); return o; };
  function encode(s) {
    const out = [], te = new TextEncoder();
    let cur = 0, nb = 0;
    const put = (v, bits) => { v = Math.round(v); for (let i = bits - 1; i >= 0; i--) { cur = (cur << 1) | ((v >> i) & 1); if (++nb === 8) { out.push(cur); cur = 0; nb = 0; } } };
    const nm = te.encode(clean(s.name, 22)), am = te.encode(clean(s.amb, 64));
    put(2, 8); put(Math.max(0, CITIES.indexOf(s.city)), 4); put(((s.col | 0) % SPARKS.length + SPARKS.length) % SPARKS.length, 4); put(s.pts.length, 8); put(s.st.length, 8);
    for (let i = 0; i < 6; i++) put(clamp(s.jn[i], 0, 1) * 255, 8);
    put(nm.length, 8); for (const b of nm) put(b, 8);
    put(am.length, 8); for (const b of am) put(b, 8);
    for (const p of s.pts) { put(clamp(p[0], 0, 1600) / 1600 * 1023, 10); put(clamp(p[1], 0, 900) / 900 * 1023, 10); }
    for (const q of s.st) { put(clamp(q.t, 0, 1) * 1023, 10); put(q.n & 31, 5); put(q.c ? 1 : 0, 1); put(clamp(q.dx, -63, 63) * 2 + 127, 8); put(clamp(q.dy, -63, 63) * 2 + 127, 8); }
    if (nb) { out.push(cur << (8 - nb)); cur = 0; nb = 0; }
    let sum = 0x5a; for (const b of out) sum = (sum * 31 + b) & 255;
    out.push(sum);
    return 'LU27.' + b64(out);
  }
  function decode(str) {
    try {
      const m = /LU27\.([A-Za-z0-9_\-\s]+)/.exec(String(str || '')); if (!m) return null;
      const by = unb64(m[1].replace(/\s+/g, '')); if (by.length < 16) return null;
      let sum = 0x5a; for (let i = 0; i < by.length - 1; i++) sum = (sum * 31 + by[i]) & 255;
      if (sum !== by[by.length - 1]) return null;
      let pos = 0; const end = (by.length - 1) * 8;
      const get = (bits) => { let v = 0; for (let i = 0; i < bits; i++) { if (pos >= end) throw new Error('short'); v = (v << 1) | ((by[pos >> 3] >> (7 - (pos & 7))) & 1); pos++; } return v; };
      const ver = get(8); if (ver !== 1 && ver !== 2) return null;
      // the first stars carried no colour: theirs comes from the star itself, so it is always the same one
      let col = -1, city;
      if (ver === 1) city = CITIES[get(8)] || 'else'; else { city = CITIES[get(4)] || 'else'; col = get(4) % SPARKS.length; }
      if (col < 0) { let h = 7; for (let i = 0; i < by.length - 1; i += 3) h = (h * 33 + by[i]) >>> 0; col = h % SPARKS.length; }
      const np = get(8), ns = get(8);
      if (np < 2 || np > 150 || ns > 48) return null;
      const jn = []; for (let i = 0; i < 6; i++) jn.push(clamp(get(8) / 255, 0.02, 0.8));
      const td = new TextDecoder('utf-8'), rd = () => { const n = get(8), b = new Uint8Array(n); for (let i = 0; i < n; i++) b[i] = get(8); return td.decode(b); };
      const name = clean(rd(), 22), amb = clean(rd(), 64);
      if (!name) return null;
      const pts = []; for (let i = 0; i < np; i++) pts.push([get(10) / 1023 * 1600, get(10) / 1023 * 900]);
      const st = []; for (let i = 0; i < ns; i++) st.push({ t: get(10) / 1023, n: get(5), c: get(1), dx: (get(8) - 127) / 2, dy: (get(8) - 127) / 2 });
      return { v: 2, col, name, city, amb, pts, st, jn };
    } catch (e) { return null; }
  }

  // ---- one sky for many: every star anybody adds, folded small so a whole team fits in one line ----
  const LITE = 40, SKYMAX = 60;
  // who a star is, however it travelled: worked out from the whole star once, then carried along with its small copy
  function idOf(s) {
    if (s.id == null) { const c = decode(encode(s)) || s; let h = 2166136261; for (const ch of key(c)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } s.id = (h >>> 0) & 0xffffff; }
    return s.id;
  }
  function litePts(s) {
    const P = s.pts; if (P.length <= LITE) return P;
    let lo = 0.3, hi = 80, idx = null;
    for (let k = 0; k < 12; k++) { const e = (lo + hi) / 2, r = simplify(P, e); if (r.length > LITE) lo = e; else { hi = e; idx = r; } }
    if (!idx) idx = simplify(P, hi);
    if (idx.length > LITE) { const t = []; for (let i = 0; i < LITE; i++) t.push(idx[Math.round(i * (idx.length - 1) / (LITE - 1))]); idx = t; }
    return idx.map(i => P[i]);
  }
  function encodeSky(stars, name) {
    const out = [], te = new TextEncoder();
    let cur = 0, nb = 0;
    const put = (v, bits) => { v = Math.round(v); for (let i = bits - 1; i >= 0; i--) { cur = (cur << 1) | ((v >>> i) & 1); if (++nb === 8) { out.push(cur); cur = 0; nb = 0; } } };
    const list = stars.slice(0, SKYMAX), sn = te.encode(clean(name, 28));
    put(1, 8); put(list.length, 8); put(sn.length, 8); for (const b of sn) put(b, 8);
    for (const s of list) {
      const nm = te.encode(clean(s.name, 22)), P = litePts(s);
      put(idOf(s), 24); put(Math.max(0, CITIES.indexOf(s.city)), 4); put(((s.col | 0) % SPARKS.length + SPARKS.length) % SPARKS.length, 4);
      put(nm.length, 8); for (const b of nm) put(b, 8);
      put(P.length, 8); for (const p of P) { put(clamp(p[0], 0, 1600) / 1600 * 511, 9); put(clamp(p[1], 0, 900) / 900 * 511, 9); }
    }
    if (nb) { out.push(cur << (8 - nb)); cur = 0; nb = 0; }
    let sum = 0x37; for (const b of out) sum = (sum * 31 + b) & 255;
    out.push(sum);
    return 'LS27.' + b64(out);
  }
  function decodeSky(str) {
    try {
      const m = /LS27\.([A-Za-z0-9_\-\s]+)/.exec(String(str || '')); if (!m) return null;
      const by = unb64(m[1].replace(/\s+/g, '')); if (by.length < 6) return null;
      let sum = 0x37; for (let i = 0; i < by.length - 1; i++) sum = (sum * 31 + by[i]) & 255;
      if (sum !== by[by.length - 1]) return null;
      let pos = 0; const end = (by.length - 1) * 8;
      const get = (bits) => { let v = 0; for (let i = 0; i < bits; i++) { if (pos >= end) throw new Error('short'); v = v * 2 + ((by[pos >> 3] >> (7 - (pos & 7))) & 1); pos++; } return v; };
      if (get(8) !== 1) return null;
      const n = get(8), td = new TextDecoder('utf-8'), rd = () => { const k = get(8), b = new Uint8Array(k); for (let i = 0; i < k; i++) b[i] = get(8); return td.decode(b); };
      const name = clean(rd(), 28), stars = [];
      for (let i = 0; i < n; i++) {
        const id = get(24), city = CITIES[get(4)] || 'else', col = get(4) % SPARKS.length, nm = clean(rd(), 22), np = get(8);
        if (np < 2 || np > 150) return null;
        const pts = []; for (let j = 0; j < np; j++) pts.push([get(9) / 511 * 1600, get(9) / 511 * 900]);
        if (nm && stars.length < SKYMAX) stars.push({ v: 2, id, lite: true, col, name: nm, city, amb: '', pts, st: [], jn: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5] });
      }
      return { name, stars };
    } catch (e) { return null; }
  }
  // everything in a pasted text or an address that is a star or a sky, however many there are
  function readAll(text) {
    const t = String(text || ''), re = /L[US]27\./g, at = [], out = { stars: [], name: '', found: 0 };
    let m; while ((m = re.exec(t))) at.push(m.index);
    at.forEach((a, i) => {
      const chunk = t.slice(a, i + 1 < at.length ? at[i + 1] : t.length), tight = chunk.split(/\s/)[0];
      out.found++;
      if (chunk[1] === 'U') { const s = decode(chunk) || decode(tight); if (s) out.stars.push(s); }
      else { const k = decodeSky(chunk) || decodeSky(tight); if (k) { out.stars.push(...k.stars); out.sky = true; if (k.name && !out.name) out.name = k.name; } }
    });
    return out;
  }
  // a colour for everyone in the sky: your own if nobody has it yet, otherwise the next one that is free
  const MORE = ['#ff9d4a', '#6ff0a8', '#4fe0e6', '#5aa2ff', '#b796ff', '#ff7fb0', '#c8f08a', '#ffb3a0', '#9fb4ff', '#7ff0d0'];
  function skyCols(list) {
    const used = new Set(), order = list.map((s, i) => i).sort((a, b) => idOf(list[a]) - idOf(list[b])), out = [];
    let extra = 0;
    for (const i of order) {
      let c = hexOf(list[i]);
      while (used.has(c)) { c = extra < MORE.length ? MORE[extra] : hsl((extra * 137.5 + 20) % 360, 0.92, 0.68 + 0.07 * (extra % 3)); extra++; }
      used.add(c); out[i] = c;
    }
    return out;
  }
  // where everybody stands when they get there: the first in front, the rest around them in rows
  function skySpots(n, wide) {
    // a few people stand comfortably apart; a crowd closes up and then starts another row
    const per = wide ? 20 : 10, dx = clamp(570 / Math.min(n, per), 570 / per, wide ? 50 : 62), gap = wide ? 21 : 15, out = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / per), c = i % per, side = c % 2 ? (c + 1) / 2 : -c / 2;
      const x = clamp(1246 + side * dx + (r % 2 ? dx / 2 : 0), 950, 1545);
      out.push([x, PAINT.hzY(x) - 34 + r * gap, r]);
    }
    return out;
  }
  // list: stars that have been through build(). me: which one is yours, or -1. Everybody follows the same sweep from home,
  // each in a lane of their own, and each lands on their own spot.
  function skyBuild(list, me, wide) {
    const n = list.length, cols = skyCols(list), spots = skySpots(n, wide), order = [];
    if (me >= 0) order.push(me); for (let i = 0; i < n; i++) if (i !== me) order.push(i);
    const gap = n > 1 ? Math.min(20, 124 / (n - 1)) : 0, M = 240, half = n <= 3 ? 0 : n <= 6 ? 4 : n <= 14 ? 7 : 10;
    return order.map((si, k) => {
      const s = list[si], spot = spots[k], lane = (k % 2 ? (k + 1) / 2 : -k / 2) * gap, pts = [];
      // in a crowd every flight is combed a little, so that each one can still be followed; yours keeps every curl
      let w = s.way;
      if (half && si !== me) {
        const len = [0]; for (let i = 1; i < w.length; i++) len.push(len[i - 1] + Math.hypot(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]));
        const even = []; let j = 0;
        for (let i = 0; i < M; i++) { const d = len[len.length - 1] * i / (M - 1); while (j < len.length - 2 && len[j + 1] < d) j++; const f = clamp((d - len[j]) / Math.max(1e-6, len[j + 1] - len[j]), 0, 1); even.push([lerp(w[j][0], w[j + 1][0], f), lerp(w[j][1], w[j + 1][1], f)]); }
        w = even.map((p, i) => { const h = Math.min(half, i, M - 1 - i); let ax = 0, ay = 0; for (let q = i - h; q <= i + h; q++) { ax += even[q][0]; ay += even[q][1]; } return [ax / (2 * h + 1), ay / (2 * h + 1)]; });
      }
      const m = w.length;
      for (let i = 0; i < m; i++) {
        const t = i / (m - 1), a = w[Math.max(0, i - 3)], b = w[Math.min(m - 1, i + 3)], join = smooth(clamp(t / 0.1, 0, 1)), land = smooth(clamp((1 - t) / 0.2, 0, 1));
        let nx = -(b[1] - a[1]), ny = b[0] - a[0]; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
        if (w === s.way) { const q = baseAt(t); nx = -q[3]; ny = q[2]; }                   // a line with curls in it leans on the sweep instead
        pts.push([lerp(spot[0], w[i][0] + nx * lane * join, land), lerp(spot[1] - 8, w[i][1] + ny * lane * join, land)]);
      }
      return { s, name: s.name, col: cols[si], c3: GFX.rgb(cols[si]), pts, spot, me: si === me, k, p: 0 };
    });
  }
  // a firework with a petal for everyone in the sky
  function skyRays(sky, f) {
    const n = sky.length, per = clamp(Math.floor(260 / n), 4, 16), wide = Math.min(TAU / n, 1.1) * 0.86;
    sky.forEach((q, i) => {
      const th = -Math.PI / 2 + i * TAU / n;
      for (let j = 0; j < per; j++) { const u = j / (per - 1), lobe = Math.sin(Math.PI * u); f(th + (u - 0.5) * wide, 0.42 + 0.58 * lobe, q.col, q.c3); }
    });
  }
  function skyBurst(sky, at, k) {
    skyRays(sky, (ang, v, col, c3) => {
      for (let m = 0; m < 2; m++) {
        const sp = v * 300 * k * (1 - m * 0.12 - Math.random() * 0.05);
        GFX.emit(at[0], at[1], Math.cos(ang) * sp, Math.sin(ang) * sp, 2.4 * (0.85 + Math.random() * 0.3), 9 * k, m ? [1, 1, 1] : c3, 0.95, { grav: 26, drag: 1.25, space: 1, pw: 1.5, shape: Math.random() < 0.14 ? 1 : 0, tail: m ? 0 : 0.14 });
      }
    });
    for (let j = 0; j < 36; j++) { const a = Math.random() * TAU, sp = (30 + Math.random() * 50) * k; GFX.emit(at[0], at[1], Math.cos(a) * sp, Math.sin(a) * sp, 1.3, 6 * k, [1, 0.95, 0.76], 0.9, { grav: 26, drag: 1.25, space: 1, pw: 1.5 }); }
    GFX.skyU.flash.value = 0.1;
  }
  function skyFire(L, sky, cx, cy, R) {
    skyRays(sky, (ang, v, col) => {
      const pts = [], len = R * v;
      for (let j = 0; j <= 14; j++) { const s = lerp(0.3, 1, j / 14), e = 1 - Math.pow(1 - s, 2); pts.push([cx + Math.cos(ang) * len * e, cy + Math.sin(ang) * len * e + 14 * Math.pow(s, 4)]); }
      trail(L, pts, col, 0.2, 1.7, 0, 0.8, '#ffffff');
      const h = pts[pts.length - 1]; glow(L, h[0], h[1], 11, col, 0.7); dot(L, h[0], h[1], 1.5, '#ffffff', 1);
    });
    glow(L, cx, cy, R * 0.5, '#fff1c2', 0.16);
  }

  // ---- the firework two stars make: its petals come from both flights, so every pair gets its own ----
  function jointSpec(a, b) {
    const pair = [a, b].sort((p, q) => (key(p) <= key(q) ? -1 : 1)), pc = pairCols(pair[0], pair[1]);
    let h = 2166136261; for (const ch of encode(pair[0]) + encode(pair[1])) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    const r = RNG(h >>> 0), n = 5 + Math.floor(r() * 5), rot = r() * TAU;
    const prof = (s) => { const o = []; for (let j = 0; j < 24; j++) { const w0 = s.way0 || s.way, p = w0[Math.floor(j / 23 * (w0.length - 1))], q = baseAt(j / 23); o.push(clamp(Math.hypot(p[0] - q[0], p[1] - q[1]) / 60, 0, 1)); } return o; };
    return { n, rot, pa: prof(pair[0]), pb: prof(pair[1]), ca: pc[0], cb: pc[1], curl: (r() - 0.5) * 0.9, wide: 0.5 + r() * 0.35 };
  }
  // calls f(angle, speed 0..1, colour, layer) for every ray of the firework
  function jointRays(sp, f) {
    for (let i = 0; i < sp.n; i++) {
      const th = sp.rot + i * TAU / sp.n;
      for (let j = 0; j < 24; j++) {
        const u = j / 23, lobe = Math.sin(Math.PI * u);
        f(th + (u - 0.5) * sp.wide * TAU / sp.n * 1.7 + sp.curl * sp.pa[j] * 0.25, 0.42 + 0.58 * lobe * (0.75 + 0.25 * sp.pa[j]), sp.ca, 0);
        f(th + Math.PI / sp.n + (u - 0.5) * sp.wide * TAU / sp.n * 1.2 - sp.curl * sp.pb[j] * 0.25, 0.3 + 0.42 * lobe * (0.75 + 0.25 * sp.pb[j]), sp.cb, 1);
      }
      for (let j = 0; j < 8; j++) f(th + j / 8 * TAU / sp.n, 0.2, '#fff1c2', 2);
    }
  }
  function jointBurst(a, b, at, k) {
    const sp = jointSpec(a, b), cache = {};
    jointRays(sp, (ang, v, col, layer) => {
      const c3 = cache[col] || (cache[col] = GFX.rgb(col));
      for (let m = 0; m < 2; m++) {
        const s = v * 290 * k * (1 - m * 0.12 - Math.random() * 0.05);
        GFX.emit(at[0], at[1], Math.cos(ang) * s, Math.sin(ang) * s, (layer === 2 ? 1.4 : 2.5) * (0.85 + Math.random() * 0.3), (layer === 2 ? 6 : 9) * k, m ? [1, 1, 1] : c3, 0.95, { grav: 26, drag: 1.25, space: 1, pw: 1.5, shape: Math.random() < 0.14 ? 1 : 0, tail: m ? 0 : 0.14 });
      }
    });
    GFX.skyU.flash.value = 0.1;
  }
  function jointPaint(L, a, b, cx, cy, R) {
    const sp = jointSpec(a, b);
    jointRays(sp, (ang, v, col, layer) => {
      const pts = [], len = R * v;
      for (let j = 0; j <= 14; j++) { const s = lerp(0.3, 1, j / 14), e = 1 - Math.pow(1 - s, 2); pts.push([cx + Math.cos(ang) * len * e, cy + Math.sin(ang) * len * e + 14 * Math.pow(s, 4)]); }
      trail(L, pts, col, 0.2, layer === 2 ? 1 : 1.7, 0, 0.8, '#ffffff');
      const h = pts[pts.length - 1]; glow(L, h[0], h[1], layer === 2 ? 6 : 12, col, 0.7); dot(L, h[0], h[1], 1.5, '#ffffff', 1);
    });
    glow(L, cx, cy, R * 0.5, sp.ca, 0.14); glow(L, cx, cy, R * 0.4, sp.cb, 0.14);
  }

  // ---- the words on it ----
  function fit(T, str, x, y, size, max, opt) {
    T.save(); T.font = `${opt.style || ''} ${opt.weight || 700} ${size}px ${opt.font || F_HEAD}`;
    if ('letterSpacing' in T) T.letterSpacing = (opt.track || 0) + 'px';
    const w = T.measureText(str).width; T.restore();
    const k = w > max ? max / w : 1;
    text(T, str, x, y, size * k, Object.assign({}, opt, { track: (opt.track || 0) * k }));
    return size * k;
  }
  function wrap(T, str, size, max, opt) {
    T.save(); T.font = `${opt.style || ''} ${opt.weight || 700} ${size}px ${opt.font || F_HEAD}`;
    const words = str.split(' '), lines = []; let cur = '';
    for (const w of words) { const t = cur ? cur + ' ' + w : w; if (T.measureText(t).width > max && cur) { lines.push(cur); cur = w; } else cur = t; }
    if (cur) lines.push(cur); T.restore();
    return lines.slice(0, 3);
  }
  // draws the label for one star or two. P maps design points to the canvas, k scales sizes, maxW is the room it has.
  function words(T, st, ot, P, k0, maxW, small = 1) {
    // small: how much bigger the small print is drawn (a phone needs it bigger); the name itself grows less
    const k = k0 * small, kn = k0 * Math.min(small, 1.3);
    const head = { weight: 700, track: 6 * k, align: 'center', col: '#c9ceff', shadowBlur: 10 };
    const serif = { font: F_SERIF, style: 'italic', weight: 400, align: 'center' };
    if (!ot) {
      let [x, y] = P(700, 470);
      fit(T, 'THE CONSTELLATION', x, y, 15 * k, maxW, head);
      [x, y] = P(700, 560);
      fit(T, st.name, x, y, 104 * kn, maxW, Object.assign({ col: '#fff6dc', shadowCol: 'rgba(255,200,120,0.45)', shadowBlur: 26 }, serif));
      [x, y] = P(700, 600);
      fit(T, cityName(st.city).toUpperCase() + '  ·  2027', x, y, 16 * k, maxW, { weight: 700, track: 5 * k, align: 'center', col: '#ffe38f', shadowBlur: 10 });
      if (st.amb) {
        [x, y] = P(700, 652);
        const ls = wrap(T, '“' + st.amb + '”', 33 * k, maxW, serif);
        ls.forEach((l, i) => fit(T, l, x, y + i * 38 * k, 33 * k, maxW, Object.assign({ col: '#ffffff', shadowBlur: 14 }, serif)));
      }
    } else {
      let [x, y] = P(700, 520);
      fit(T, 'TWO CONSTELLATIONS, ONE FIREWORK', x, y, 14 * k, maxW, head);
      [x, y] = P(700, 590);
      fit(T, st.name + ' & ' + ot.name, x, y, 78 * kn, maxW, Object.assign({ col: '#fff6dc', shadowCol: 'rgba(255,200,120,0.45)', shadowBlur: 26 }, serif));
      const cs = st.city === ot.city ? cityName(st.city).toUpperCase() : cityName(st.city).toUpperCase() + '  ·  ' + cityName(ot.city).toUpperCase();
      [x, y] = P(700, 622);
      fit(T, cs + '  ·  2027', x, y, 15 * k, maxW, { weight: 700, track: 5 * k, align: 'center', col: '#ffe38f', shadowBlur: 10 });
      const q = [st.amb, ot.amb].filter(Boolean).map(a => '“' + a + '”');
      [x, y] = P(700, 656);
      q.forEach((l, i) => fit(T, l, x, y + i * 28 * k, 24 * k, maxW, Object.assign({ col: '#ffffff', shadowBlur: 12, shadowCol: 'rgba(20,6,70,0.85)' }, serif)));
    }
  }
  // the label of a sky: what it is called, and everybody in it, each name in the colour of its line
  function skyWords(T, sky, title, P, k0, maxW, small = 1) {
    const k = k0 * small, n = sky.length;
    let [x, y] = P(700, 502);
    maxW = Math.min(maxW, 2 * (x - 18 * k0));                 // on a narrow screen the words stay clear of its edge
    fit(T, ((title ? title : 'One sky') + '  ·  ' + n + ' constellations  ·  2027').toUpperCase(), x, y, 15 * k, maxW, { weight: 700, track: 5 * k, align: 'center', col: '#c9ceff', shadowBlur: 10 });
    const y0 = P(700, 520)[1], room = P(700, 696)[1] - y0;
    T.save(); T.textBaseline = 'alphabetic'; T.textAlign = 'left';
    const lay = (sz, W = maxW) => {
      T.font = `italic 400 ${sz}px ${F_SERIF}`;
      const sep = T.measureText('  ·  ').width, L = [{ it: [], w: 0 }];
      for (const q of sky) { const nw = T.measureText(q.name).width; let cur = L[L.length - 1]; if (cur.it.length && cur.w + sep + nw > W) { cur = { it: [], w: 0 }; L.push(cur); } cur.w += (cur.it.length ? sep : 0) + nw; cur.it.push([q, nw]); }
      return { L, sep };
    };
    let sz = 52 * k0 * Math.min(small, 1.3), lo;
    const least = 17 * k;
    for (;;) { lo = lay(sz); if (lo.L.length * sz * 1.2 <= room || sz <= least) break; sz = Math.max(least, sz * 0.93); }
    // the same number of lines, as even as they will go, so that nobody is left alone on the last one
    if (lo.L.length > 1 && lo.L.length * sz * 1.2 <= room) for (let W = maxW * 0.96; W > maxW * 0.3; W -= maxW * 0.04) { const t = lay(sz, W); if (t.L.length !== lo.L.length) break; lo = t; }
    // more people than there is room to write: the last line says how many more
    let shown = lo.L, more = 0; const fitL = Math.max(1, Math.floor(room / (sz * 1.2)));
    if (shown.length > fitL) { shown = shown.slice(0, fitL); more = n - shown.reduce((a, l) => a + l.it.length, 0); }
    const lh = sz * 1.2, top = y0 + (room - shown.length * lh) / 2 + sz * 0.86;
    T.shadowColor = 'rgba(20,6,70,0.7)'; T.shadowBlur = 12; T.shadowOffsetY = 1;
    shown.forEach((l, i) => {
      const tail = more && i === shown.length - 1 ? '  ·  and ' + more + ' more' : '';
      let px = x - (l.w + T.measureText(tail).width) / 2;
      l.it.forEach(([q, nw], j) => {
        if (j) { T.fillStyle = 'rgba(255,255,255,0.45)'; T.fillText('  ·  ', px, top + i * lh); px += lo.sep; }
        T.fillStyle = mix(q.col, '#ffffff', 0.12); T.fillText(q.name, px, top + i * lh); px += nw;
      });
      if (tail) { T.fillStyle = 'rgba(255,255,255,0.75)'; T.fillText(tail, px, top + i * lh); }
    });
    T.restore();
  }
  // the live label: a canvas the size of the screen, drawn once
  function label(st, ot, V, scale, D, k, sky, title) {
    const c = document.createElement('canvas'); c.width = Math.round(V.w * scale); c.height = Math.round(V.h * scale);
    const T = c.getContext('2d'); T.scale(scale, scale);
    // on a tall screen the names sit a little higher, clear of the ridge
    if (sky) skyWords(T, sky, title, D, k, Math.min(V.w * 0.88, 820 * k), V.w < 1000 ? 1.8 : 1);
    else words(T, st, ot, D, k, Math.min(V.w * 0.86, 760 * k), V.w < 1000 ? 1.8 : 1);
    return c;
  }

  // ---- the picture to keep: 2000 x 1125 ----
  function paint(st, ot, o = {}) {
    const keep = PS; PS = 1.25;
    try {
      const [bc, B] = mk(), [lc, L] = mk(), [tc, T] = mk(); L.globalCompositeOperation = 'lighter';
      skyGrad(B, [[0, '#0a0836'], [0.5, '#1a1786'], [0.82, '#3c2cc0'], [1, '#7a5cf0']], 0, 730);
      softBlob(B, 1150, 300, 760, 380, '#7b3fe0', 0.38); softBlob(B, 560, 520, 620, 260, '#ff5fa8', 0.16);
      softBlob(B, 200, 620, 520, 240, '#2fd0e0', 0.2); softBlob(B, 1500, 640, 420, 200, '#2fd0e0', 0.16);
      starsPaint(L, 900, 47, 0, 720, 0.95, false);
      const P = earth(B, L, { cx: 286, cy: 236, R: 84, lon0: -30, lat0: 28 }, { day: true });
      for (const [k, lon, lat] of [['coimbra', -8.43, 40.21], ['southampton', -1.4, 50.91], ['munich', 11.58, 48.14], ['pittsburgh', -80, 40.44]]) { const p = P(lon, lat); dot(T, p[0], p[1], 1.7, '#fff6d8', 1); glow(L, p[0], p[1], 7, CITY[k], 0.9); }

      const stroke = (pts, col, a, w) => { L.lineCap = 'round'; L.lineJoin = 'round'; L.strokeStyle = rgba(col, a); L.lineWidth = w; L.beginPath(); pts.forEach((p, i) => i ? L.lineTo(p[0], p[1]) : L.moveTo(p[0], p[1])); L.stroke(); };
      const way = (s, col, glowCol, starCol) => {
        stroke(s.way, col, 0.9, 2.2); stroke(s.way, glowCol, 0.34, 11); stroke(s.way, glowCol, 0.12, 26);
        for (const q of s.stars) { glow(L, q.x, q.y, q.big ? 26 : 16, starCol, 0.85); flare(L, q.x, q.y, q.big ? 22 : 13, '#ffffff', 0.95); flare(L, q.x, q.y, q.big ? 10 : 6, '#ffffff', 0.7, Math.PI / 4, 0.1); dot(L, q.x, q.y, q.big ? 3.4 : 2.4, '#ffffff', 1); }
        glitter(L, s.way, mix(starCol, '#ffffff', 0.5), 150, 12, RNG(6 + s.way.length), 1.1);
      };
      const sky = o.sky;
      if (sky) {
        const n = sky.length, lw = n <= 3 ? 2.2 : n <= 8 ? 2 : n <= 20 ? 1.7 : 1.4, ga = Math.pow(1 / Math.max(1, n / 2.5), 0.75);
        skyFire(L, sky, 1040, 330, 150);
        for (let i = n - 1; i >= 0; i--) { const q = sky[i]; stroke(q.pts, q.col, 0.3 * ga, 10); stroke(q.pts, q.col, 0.1 * ga, 24); }
        // the lines themselves are painted, not added, so that where they cross each keeps its colour
        T.save(); T.lineCap = 'round'; T.lineJoin = 'round';
        for (let i = n - 1; i >= 0; i--) { const q = sky[i]; T.strokeStyle = mix(q.col, '#ffffff', q.me ? 0.3 : 0.1); T.lineWidth = q.me ? lw + 0.9 : lw; T.beginPath(); q.pts.forEach((p, j) => (j ? T.lineTo(p[0], p[1]) : T.moveTo(p[0], p[1]))); T.stroke(); }
        T.restore();
        for (let i = n - 1; i >= 0; i--) {
          const q = sky[i], every = Math.max(16, Math.round(q.pts.length / 8));
          for (let j = 10 + (i * 5) % every; j < q.pts.length - 6; j += every) { const p = q.pts[j]; glow(L, p[0], p[1], 13, q.col, 0.8); flare(L, p[0], p[1], 10, '#ffffff', 0.9); dot(L, p[0], p[1], 2, '#ffffff', 1); }
        }
      }
      else if (!ot) for (const key of COMPANIONS) {
        const c = st.comps[key]; if (!c || c.pts.length < 2) continue;
        stroke(c.pts, CITY[key], 0.8, 1.5); stroke(c.pts, CITY[key], 0.12, 7);
        for (let i = 9; i < c.pts.length; i += 23) { dot(L, c.pts[i][0], c.pts[i][1], 2.1, mix(CITY[key], '#ffffff', 0.5), 1); glow(L, c.pts[i][0], c.pts[i][1], 9, CITY[key], 0.7); }
      }
      const [mine, theirs] = ot ? pairCols(st, ot) : [hexOf(st), null];
      if (ot) { jointPaint(L, st, ot, 700, 345, 150); way(ot, mix(theirs, '#ffffff', 0.06), theirs, theirs); }
      if (!sky) way(st, mix(mine, '#ffffff', 0.08), mine, mine);

      // the moon under you
      const g = PAINT.ground(); B.drawImage(g, 0, 0, W, H);
      const look = (x, y) => Math.atan2(250 - y, 900 - x);
      const sit = (x, y, s, col, tint) => { softBlob(B, x, y + s * 1.05, s * 2.7, s * 0.52, col, 0.55); sparkLight(L, x, y, s, col, tint < 1 ? 1 : 0.9); sparkBody(T, x, y, s, look(x, y), col, true, tint); };
      if (sky) {
        const n = sky.length, sz = n <= 12 ? 13 : n <= 30 ? 10.5 : 8.5;
        for (const q of sky.slice().sort((a, b) => a.spot[2] - b.spot[2] || (a.me ? 1 : 0) - (b.me ? 1 : 0))) sit(q.spot[0], q.spot[1], q.me ? sz * 1.25 : sz, q.col, 0.5);
        skyWords(T, sky, o.title, (x, y) => [x, y], 1, 820);
      } else {
        if (ot) sit(SPOT2[0], SPOT2[1], 17, theirs, 0.5);
        else for (const key of COMPANIONS) sit(RIDGE[key][0], RIDGE[key][1], 11, CITY[key], 1);
        sit(SPOT[0], SPOT[1], 19, mine, 0.5);
        words(T, st, ot, (x, y) => [x, y], 1, 760);
      }
      // the greeting, in gold above the Earth, with the light catching it
      {
        const gx = 84, gy = 124, gs = 72;
        T.save(); T.font = `800 ${gs}px ${F_HEAD}`; if ('letterSpacing' in T) T.letterSpacing = '-1.6px'; T.textBaseline = 'alphabetic';
        const gw = T.measureText('Happy 2027.').width, gg = T.createLinearGradient(0, gy - gs * 0.74, 0, gy + gs * 0.1);
        gg.addColorStop(0, '#fff7d4'); gg.addColorStop(0.5, '#ffdc7a'); gg.addColorStop(1, '#ffae3b');
        T.shadowColor = 'rgba(255,160,50,0.7)'; T.shadowBlur = 26; T.fillStyle = gg; T.fillText('Happy 2027.', gx, gy);
        T.shadowColor = 'rgba(20,6,70,0.5)'; T.shadowBlur = 5; T.shadowOffsetY = 2; T.fillText('Happy 2027.', gx, gy); T.restore();
        const r = RNG(2027);
        for (let i = 0; i < 70; i++) { const x = gx - 16 + r() * (gw + 32), y = gy - gs * 0.95 + r() * gs * 1.25; dot(L, x, y, 0.6 + r() * 1.3, '#ffe9b0', 0.3 + 0.6 * r()); }
        for (let i = 0; i < 8; i++) {
          const x = gx + gw * (i + 0.15 + r() * 0.7) / 8, y = gy - gs * 0.72 + r() * gs * 0.7, s = 9 + r() * 15;
          glow(L, x, y, s * 1.4, '#ffd166', 0.6); flare(T, x, y, s, '#ffffff', 0.96); flare(T, x, y, s * 0.42, '#ffffff', 0.8, Math.PI / 4, 0.12); dot(T, x, y, 1.6, '#ffffff', 1);
        }
      }
      // a small lander that got here first
      { const lx = 344, ly = PAINT.hzY(lx) + 9; drawLander(T, lx, ly, 1.05); glow(L, lx + 5.25, ly - 51, 13, '#6ff0a8', 0.9); }
      text(T, TOAST, 86, 842, 31, { font: F_SERIF, style: 'italic', weight: 400, col: '#2b1b63', shadow: false });
      text(T, sky ? 'Everybody flew their own way, and everybody got there.' + (sky.length < SKYMAX ? ' There is room for yours.' : '') : ot ? 'A firework neither of us could make alone.' : o.view ? 'Every flight draws a different one.' : 'This is the way I came. Yours will look different.', 87, 874, 19, { weight: 600, col: '#5b3fb0', shadow: false });
      text(T, 'LOOK UP', 1516, o.site ? 850 : 866, 14, { weight: 800, track: 5, align: 'right', col: '#7a63c8', shadow: false });
      if (o.site) text(T, clean(o.site, 60), 1512, 872, 14, { weight: 600, align: 'right', col: '#7a63c8', shadow: false });

      const out = bake(bc, lc);
      const x = out.getContext('2d'), s = out.width / W;
      const vg = x.createRadialGradient(out.width / 2, out.height * 0.46, out.height * 0.45, out.width / 2, out.height * 0.5, out.width * 0.72);
      vg.addColorStop(0, 'rgba(10,4,50,0)'); vg.addColorStop(1, 'rgba(10,4,50,0.3)');
      x.fillStyle = vg; x.fillRect(0, 0, out.width, out.height);
      x.drawImage(tc, 0, 0);
      return out;
    } finally { PS = keep; }
  }

  return { SPOT, SPOT2, RIDGE, CITIES, cityName, clean, fromFlight, build, beside, encode, decode, jointBurst, label, paint, baseAt, hexOf, pairCols,
    SKYMAX, idOf, encodeSky, decodeSky, readAll, skyBuild, skyBurst };
})();

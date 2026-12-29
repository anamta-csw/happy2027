// Painted scenery. Each PAINT.* function returns a finished canvas (bloomed, transparent where the live sky shows).

function houseAt(B, L, r, x, y, w, h, f, pal) {
  const body = pal.bodies[Math.floor(r() * pal.bodies.length)];
  const roof = pal.roofs[Math.floor(r() * pal.roofs.length)];
  const shade = lerp(pal.haze ?? 0.42, 0.05, f);
  B.fillStyle = mix(body, pal.hazeCol, shade);
  B.fillRect(x, y - h, w, h);
  B.fillStyle = pal.side;
  B.fillRect(x + w * 0.62, y - h, w * 0.38, h);
  const rh = h * (0.28 + r() * 0.16) * (pal.peak ?? 1);
  B.fillStyle = mix(roof, pal.hazeCol, shade * 0.8);
  B.beginPath();
  if (pal.peak) { B.moveTo(x - 1.5, y - h); B.lineTo(x + w * 0.5, y - h - rh); B.lineTo(x + w + 1.5, y - h); }
  else { B.moveTo(x - 1.5, y - h); B.lineTo(x + w * 0.22, y - h - rh); B.lineTo(x + w * 0.78, y - h - rh); B.lineTo(x + w + 1.5, y - h); }
  B.fill();
  const cols = Math.max(1, Math.floor(w / 7)), rows = Math.max(1, Math.floor(h / 8));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const wx = x + 2.6 + i * ((w - 5) / cols), wy = y - h + 3 + j * ((h - 4) / rows);
    if (r() < (pal.lit ?? 0.62)) {
      const c = pal.wins[Math.floor(r() * pal.wins.length)];
      B.fillStyle = c; B.fillRect(wx, wy, 2.6, 3.6);
      if (r() < 0.5) glow(L, wx + 1.3, wy + 1.8, 7, c, 0.5);
    } else { B.fillStyle = pal.dark; B.fillRect(wx, wy, 2.6, 3.6); }
  }
}
const PAL_COIMBRA = {
  bodies: ['#e9d6f4', '#f4dbe6', '#d3bff0', '#f8e2dc', '#c6b1ea', '#efd0ea'], roofs: ['#b4506a', '#c9644f', '#9c4378', '#d27a55', '#a94a5c'],
  wins: ['#ffe08a', '#fff0b8', '#ffcf6e'], hazeCol: '#6a3aa0', side: 'rgba(70,30,120,0.22)', dark: 'rgba(60,30,110,0.5)',
};

function coimbraHill(B, L, o = {}) {
  const cx = o.cx ?? 330, base = o.base ?? 846, hh = o.hh ?? 150;
  const r = RNG(o.seed ?? 11);
  const top = (x) => base - 10
    - hh * Math.exp(-Math.pow((x - cx) / 300, 2))
    - 46 * Math.exp(-Math.pow((x - (cx + 560)) / 300, 2))
    - 30 * Math.exp(-Math.pow((x - (cx + 1100)) / 260, 2))
    - 22 * Math.exp(-Math.pow((x - (cx - 380)) / 180, 2));
  B.fillStyle = 'rgba(120,52,150,0.55)';
  B.beginPath(); B.moveTo(0, base);
  for (let x = 0; x <= W; x += 20) B.lineTo(x, base - 70 - 26 * Math.sin(x / 210 + 1) - 16 * Math.sin(x / 90));
  B.lineTo(W, base); B.fill();
  const hg = B.createLinearGradient(0, base - hh, 0, base);
  hg.addColorStop(0, '#5a2c8e'); hg.addColorStop(1, '#3b1d72');
  B.fillStyle = hg;
  B.beginPath(); B.moveTo(0, base + 2);
  for (let x = 0; x <= W; x += 8) B.lineTo(x, top(x));
  B.lineTo(W, base + 2); B.fill();

  // the university on the crown: long palace, dome, and the tower
  const ty = top(cx) + 4;
  B.fillStyle = '#f1e3f6';
  B.fillRect(cx - 86, ty - 26, 150, 26);
  B.fillStyle = 'rgba(70,30,120,0.2)'; B.fillRect(cx + 10, ty - 26, 54, 26);
  B.fillStyle = '#b4506a';
  B.beginPath(); B.moveTo(cx - 89, ty - 26); B.lineTo(cx - 78, ty - 34); B.lineTo(cx + 56, ty - 34); B.lineTo(cx + 67, ty - 26); B.fill();
  for (let i = 0; i < 13; i++) {
    const wx = cx - 80 + i * 11;
    B.fillStyle = r() < 0.75 ? '#ffe08a' : 'rgba(60,30,110,0.5)';
    B.beginPath(); B.arc(wx + 1.8, ty - 15, 1.8, Math.PI, 0); B.rect(wx, ty - 15, 3.6, 6); B.fill();
  }
  B.fillStyle = '#e6d3f0';
  B.fillRect(cx + 92, ty - 12, 34, 16);
  B.beginPath(); B.arc(cx + 109, ty - 12, 11, Math.PI, 0); B.fill();
  B.fillRect(cx + 107.6, ty - 29, 2.8, 8);
  const tx = cx - 30, tw = 15, th = 82;
  B.fillStyle = '#f7ecfa'; B.fillRect(tx, ty - 26 - th, tw, th + 4);
  B.fillStyle = 'rgba(70,30,120,0.22)'; B.fillRect(tx + tw * 0.6, ty - 26 - th, tw * 0.4, th + 4);
  B.fillStyle = '#f7ecfa'; B.fillRect(tx - 2.5, ty - 26 - th - 3, tw + 5, 4);
  B.fillRect(tx + 1, ty - 26 - th - 17, tw - 2, 15);
  B.fillStyle = 'rgba(60,30,110,0.6)';
  B.beginPath(); B.arc(tx + tw / 2, ty - 26 - th - 9, 2.6, Math.PI, 0); B.rect(tx + tw / 2 - 2.6, ty - 26 - th - 9, 5.2, 6); B.fill();
  B.fillStyle = '#f7ecfa'; B.fillRect(tx - 1.5, ty - 26 - th - 19, tw + 3, 3);
  B.beginPath(); B.moveTo(tx + 2, ty - 26 - th - 19); B.lineTo(tx + tw / 2, ty - 26 - th - 31); B.lineTo(tx + tw - 2, ty - 26 - th - 19); B.fill();
  B.fillRect(tx + tw / 2 - 0.8, ty - 26 - th - 38, 1.6, 8);
  B.fillStyle = '#ffe9a8'; B.beginPath(); B.arc(tx + tw / 2, ty - 26 - th + 14, 4.4, 0, 7); B.fill();
  glow(L, tx + tw / 2, ty - 26 - th + 14, 26, '#ffe08a', 0.7);
  glow(L, tx + tw / 2, ty - 26 - th - 9, 16, '#ffd27a', 0.5);
  for (let j = 0; j < 4; j++) { B.fillStyle = '#ffe08a'; B.fillRect(tx + tw / 2 - 1.3, ty - 26 - th + 30 + j * 13, 2.6, 4.5); }

  const rows = 10;
  for (let k = 0; k < rows; k++) {
    const f = k / (rows - 1);
    let x = -12 + r() * 12;
    while (x < W + 12) {
      const sc = lerp(0.82, 1.25, f);
      const w = (14 + r() * 15) * sc, h = (11 + r() * 12) * sc;
      const yTop = top(x + w / 2);
      const y = lerp(yTop + 9, base, Math.pow(f, 1.1)) + (r() - 0.5) * 4;
      const nearCrown = Math.abs(x + w / 2 - cx) < 100 && k < 2;
      const away = clamp((Math.abs(x + w / 2 - cx) - 430) / 500, 0, 1);
      if (!nearCrown && y - yTop > 4 && r() > away * 0.75) houseAt(B, L, r, x, y, w, h, f * (1 - away * 0.7), PAL_COIMBRA);
      x += w * (0.8 + r() * 0.42);
    }
  }
}

function river(B, L, base, o = {}) {
  const g = B.createLinearGradient(0, base, 0, H);
  g.addColorStop(0, '#7a3aa6'); g.addColorStop(0.35, '#4a2390'); g.addColorStop(1, '#241158');
  B.fillStyle = g; B.fillRect(0, base, W, H - base);
  const r = RNG(o.seed ?? 3);
  B.fillStyle = '#2c1560';
  B.fillRect(0, base - 3, W, 6);
  for (let x = 0; x < W; x += 9 + r() * 14) { const s = 4 + r() * 5; B.beginPath(); B.arc(x, base - 3 - s * 0.5, s, 0, 7); B.fill(); }
  for (let x = 14; x < W; x += 46) {
    glow(L, x, base - 8, 12, '#ffd98a', 0.9); dot(L, x, base - 8, 1.4, '#fff3cc', 1);
    for (let j = 0; j < 5; j++) { L.fillStyle = rgba('#ffd98a', 0.32 - j * 0.055); L.fillRect(x - 1.5 - j * 0.5, base + 5 + j * 7, 3 + j, 2.2); }
  }
  for (let i = 0; i < 420; i++) {
    const y = base + 4 + Math.pow(r(), 1.3) * (H - base - 6);
    const cxr = o.cx ?? W / 2, spread = o.spread ?? 420;
    const x = cxr + (r() + r() + r() - 1.5) * spread * 1.4;
    const w = 6 + r() * 26 * (0.6 + (y - base) / (H - base));
    const col = [o.col || '#ffd27a', '#ffb3d1', '#fff1c2'][Math.floor(r() * 3)];
    L.fillStyle = rgba(col, 0.10 + r() * 0.26);
    L.fillRect(x, y, w, 1.5 + r() * 1.3);
  }
}

// a static firework, for pictures
function burstPaint(L, cx, cy, R, seed, cols, o = {}) {
  const r = RNG(seed);
  const N = o.n ?? 240;
  for (let i = 0; i < N; i++) {
    const th = r() * TAU, z = r() * 2 - 1;
    const rr = Math.sqrt(1 - z * z * 0.86);
    const len = R * rr * (0.84 + r() * 0.2);
    const G = (o.g ?? 90) * (0.55 + r() * 0.9);
    const pts = [];
    const s0 = (o.s0 ?? 0.42) + r() * 0.2;
    for (let j = 0; j <= 20; j++) {
      const s = lerp(s0, 1, j / 20), e = 1 - Math.pow(1 - s, 2.0);
      pts.push([cx + Math.cos(th) * len * e, cy + Math.sin(th) * len * e + G * Math.pow(s, 4)]);
    }
    const col = cols[Math.floor(r() * cols.length)];
    const w = lerp(0.7, 2.3, (z + 1) / 2) * (o.w ?? 1);
    trail(L, pts, col, 0.2, w, 0.0, 0.6 + 0.4 * r(), '#ffe7a6');
    const h = pts[pts.length - 1];
    glow(L, h[0], h[1], w * 9, col, 0.6);
    dot(L, h[0], h[1], w * 1.05, '#ffe7a6', 1);
    if (r() < 0.22) flare(L, h[0], h[1], w * 8, '#ffffff', 0.75);
  }
  glow(L, cx, cy, R * 0.55, cols[0], 0.16);
}

function moon(B, L, cx, cy, R, o = {}) {
  const r = RNG(o.seed ?? 21);
  // halo
  glow(L, cx, cy, R * (o.halo ?? 3.2), '#ffeec2', o.haloA ?? 0.32, 0.3);
  B.save();
  B.beginPath(); B.arc(cx, cy, R, 0, 7); B.clip();
  const g = B.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R * 1.15);
  g.addColorStop(0, '#fffef8'); g.addColorStop(0.6, '#fff4d8'); g.addColorStop(1, '#f6d9c6');
  B.fillStyle = g; B.fillRect(cx - R, cy - R, R * 2, R * 2);
  if (R > 20) {
    // maria: soft lilac seas
    const seas = [[-0.3, -0.25, 0.42], [0.18, -0.38, 0.3], [0.32, 0.05, 0.36], [-0.12, 0.3, 0.3], [-0.5, 0.2, 0.22], [0.02, -0.05, 0.2]];
    for (const [sx, sy, sr] of seas) softBlob(B, cx + sx * R, cy + sy * R, sr * R, sr * R * (0.7 + r() * 0.4), '#c3aee0', o.seas ?? 0.5);
    // craters
    const n = Math.floor(R / 3.2);
    for (let i = 0; i < n; i++) {
      const a = r() * 7, d = Math.sqrt(r()) * R * 0.92, cr = R * (0.012 + Math.pow(r(), 3) * 0.085);
      const px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d;
      B.fillStyle = 'rgba(170,140,205,0.3)'; B.beginPath(); B.arc(px, py, cr, 0, 7); B.fill();
      B.strokeStyle = 'rgba(255,253,240,0.6)'; B.lineWidth = Math.max(0.6, cr * 0.16);
      B.beginPath(); B.arc(px, py, cr, Math.PI * 0.9, Math.PI * 1.9); B.stroke();
    }
    // terminator shade, lower right
    const sh = B.createRadialGradient(cx - R * 0.5, cy - R * 0.5, R * 0.6, cx - R * 0.2, cy - R * 0.2, R * 1.5);
    sh.addColorStop(0, 'rgba(120,80,170,0)'); sh.addColorStop(1, `rgba(120,80,170,${o.shade ?? 0.5})`);
    B.fillStyle = sh; B.fillRect(cx - R, cy - R, R * 2, R * 2);
  }
  B.restore();
  // lit rim on the light layer so it blooms
  dot(L, cx, cy, R, '#fff3d2', o.lit ?? 0.28);
}

// The Earth, orthographic. Night look with lit coasts (big) or day look (small, from the moon).
function earth(B, L, E, o = {}) {
  const rad = Math.PI / 180;
  const P = (lon, lat) => {
    const l = (lon - E.lon0) * rad, p = lat * rad, p0 = E.lat0 * rad;
    const x = Math.cos(p) * Math.sin(l);
    const y = Math.cos(p0) * Math.sin(p) - Math.sin(p0) * Math.cos(p) * Math.cos(l);
    const z = Math.sin(p0) * Math.sin(p) + Math.cos(p0) * Math.cos(p) * Math.cos(l);
    return [E.cx + E.R * x, E.cy - E.R * y, z, x, y];
  };
  const day = !!o.day;
  // air: a ring of light around the limb
  const ag = L.createRadialGradient(E.cx, E.cy, E.R * 0.9, E.cx, E.cy, E.R * (day ? 1.28 : 1.09));
  ag.addColorStop(0, rgba('#6fd8ff', 0)); ag.addColorStop(0.5, rgba('#8fe8ff', day ? 0.55 : 0.5)); ag.addColorStop(0.62, rgba('#6fb8ff', day ? 0.3 : 0.22)); ag.addColorStop(1, rgba('#6fb8ff', 0));
  L.fillStyle = ag; L.beginPath(); L.arc(E.cx, E.cy, E.R * 1.3, 0, 7); L.fill();

  B.save();
  B.beginPath(); B.arc(E.cx, E.cy, E.R, 0, 7); B.clip();
  const og = B.createRadialGradient(E.cx - E.R * 0.25, E.cy - E.R * 0.35, E.R * 0.1, E.cx, E.cy, E.R);
  if (day) { og.addColorStop(0, '#5fb4ff'); og.addColorStop(0.6, '#2f6ff0'); og.addColorStop(1, '#1b3fc0'); }
  else { og.addColorStop(0, '#1a2390'); og.addColorStop(0.7, '#1b2a9c'); og.addColorStop(0.93, '#2a52d0'); og.addColorStop(1, '#5aa8f0'); }
  B.fillStyle = og; B.fillRect(E.cx - E.R, E.cy - E.R, E.R * 2, E.R * 2);
  for (const poly of GEO.land) {
    let any = false; const pts = [];
    for (const c of poly) {
      const p = P(c[0], c[1]);
      if (p[2] > 0) { any = true; pts.push([p[0], p[1]]); }
      else { const n = Math.hypot(p[3], p[4]) || 1; pts.push([E.cx + E.R * p[3] / n, E.cy - E.R * p[4] / n]); }
    }
    if (!any) continue;
    B.beginPath(); pts.forEach((p, i) => i ? B.lineTo(p[0], p[1]) : B.moveTo(p[0], p[1])); B.closePath();
    B.fillStyle = day ? '#6fe0b0' : '#30309f'; B.fill();
    if (!day) { B.strokeStyle = rgba('#9fe9ff', 0.4); B.lineWidth = 1.3; B.stroke(); }
  }
  if (day) {
    const r = RNG(o.seed ?? 5);
    for (let i = 0; i < 26; i++) {
      const a = r() * 7, d = Math.sqrt(r()) * E.R * 0.95;
      softBlob(B, E.cx + Math.cos(a) * d, E.cy + Math.sin(a) * d, E.R * (0.16 + r() * 0.3), E.R * (0.04 + r() * 0.06), '#ffffff', 0.55);
    }
    // night creeping in from the lower right
    const sh = B.createRadialGradient(E.cx - E.R * 0.45, E.cy - E.R * 0.45, E.R * 0.7, E.cx - E.R * 0.2, E.cy - E.R * 0.2, E.R * 1.45);
    sh.addColorStop(0, 'rgba(14,10,70,0)'); sh.addColorStop(1, 'rgba(14,10,70,0.78)');
    B.fillStyle = sh; B.fillRect(E.cx - E.R, E.cy - E.R, E.R * 2, E.R * 2);
  } else {
    // limb brightening
    const lg = B.createRadialGradient(E.cx, E.cy, E.R * 0.86, E.cx, E.cy, E.R);
    lg.addColorStop(0, 'rgba(120,220,255,0)'); lg.addColorStop(1, 'rgba(150,230,255,0.55)');
    B.fillStyle = lg; B.fillRect(E.cx - E.R, E.cy - E.R, E.R * 2, E.R * 2);
  }
  B.restore();
  if (!day) { L.strokeStyle = rgba('#c9f6ff', 0.8); L.lineWidth = 2.2; L.beginPath(); L.arc(E.cx, E.cy, E.R, 0, 7); L.stroke(); }
  return P;
}

const WORLD_CITIES = [
  // lat, lon, weight
  [51.5, -0.1, 9], [48.86, 2.35, 9], [40.42, -3.7, 7], [41.39, 2.17, 6], [41.9, 12.5, 6], [45.46, 9.19, 6], [52.52, 13.4, 6], [53.55, 10, 4], [48.14, 11.58, 5],
  [48.21, 16.37, 4], [52.37, 4.9, 5], [50.85, 4.35, 4], [53.35, -6.26, 4], [55.95, -3.19, 3], [53.48, -2.24, 5], [52.48, -1.9, 4], [38.72, -9.14, 5], [41.15, -8.61, 4],
  [33.57, -7.59, 5], [36.75, 3.06, 4], [36.8, 10.18, 3], [59.33, 18.07, 3], [59.91, 10.75, 3], [55.68, 12.57, 3], [52.23, 21.01, 4], [50.08, 14.44, 3], [47.5, 19.04, 3],
  [37.98, 23.73, 4], [41.01, 28.98, 7], [64.15, -21.94, 1.5], [50.11, 8.68, 4], [45.76, 4.84, 3], [43.3, 5.37, 3], [43.6, 1.44, 2.5], [44.84, -0.58, 2.5], [47.22, -1.55, 2],
  [50.94, 6.96, 4], [51.23, 6.78, 3], [46.2, 6.14, 2], [47.37, 8.54, 3], [40.85, 14.27, 4], [37.39, -5.98, 3], [39.47, -0.38, 3], [43.26, -2.93, 2.5], [42.24, -8.72, 2],
  [50.91, -1.4, 2.5], [51.45, -2.59, 2.5], [51.48, -3.18, 2], [54.6, -5.93, 2], [55.86, -4.25, 3], [40.21, -8.43, 2], [40.66, -7.91, 1.5], [37.02, -7.93, 1.5],
  [40.71, -74, 10], [42.36, -71.06, 6], [39.95, -75.17, 6], [38.9, -77.04, 6], [43.65, -79.38, 7], [45.5, -73.57, 6], [41.88, -87.63, 8], [42.33, -83.05, 5], [40.44, -80, 4],
  [33.75, -84.39, 6], [25.76, -80.19, 6], [44.65, -63.57, 2], [47.56, -52.71, 1.5], [46.81, -71.21, 2.5], [45.42, -75.7, 3], [41.5, -81.69, 4], [35.23, -80.84, 4],
  [36.16, -86.78, 3], [38.63, -90.2, 4], [44.98, -93.27, 4], [29.76, -95.37, 6], [32.78, -96.8, 6], [29.95, -90.07, 3], [39.1, -84.51, 3], [39.96, -83, 3], [39.77, -86.16, 3],
  [43.04, -87.91, 3], [42.89, -78.88, 2.5], [39.29, -76.61, 4], [36.85, -76.29, 3], [35.78, -78.64, 3], [30.33, -81.66, 3], [28.54, -81.38, 4], [27.95, -82.46, 4],
  [23.11, -82.37, 4], [18.47, -66.11, 3], [18.49, -69.93, 3], [19.43, -99.13, 8], [10.48, -66.9, 4], [4.71, -74.07, 5], [14.69, -17.44, 3], [6.52, 3.38, 7], [5.6, -0.19, 4],
  [28.12, -15.43, 1.5], [32.65, -16.91, 1.2], [37.74, -25.67, 1], [-3.73, -38.52, 4], [-8.05, -34.88, 4], [-12.97, -38.5, 4], [-1.46, -48.5, 3],
  [30.04, 31.24, 8], [32.89, 13.19, 3], [60.17, 24.94, 3], [59.44, 24.75, 1.5], [56.95, 24.1, 2], [54.69, 25.28, 2], [50.45, 30.52, 5], [44.43, 26.1, 4], [42.7, 23.32, 3], [44.79, 20.45, 3],
  [45.81, 15.98, 2], [55.75, 37.62, 9], [59.93, 30.34, 5],
];
function worldLights(L, P, seed = 9, scale = 1) {
  const r = RNG(seed);
  const g = () => (r() + r() + r() + r() - 2);
  for (const [lat, lon, w] of WORLD_CITIES) {
    const n = Math.round(w * 9 * scale);
    for (let i = 0; i < n; i++) {
      const sp = 0.5 + w * 0.22;
      const p = P(lon + g() * sp * 1.5, lat + g() * sp);
      if (p[2] < 0.08) continue;
      const c = ['#ffd27a', '#ffb86b', '#fff0c0', '#ffe08a'][Math.floor(r() * 4)];
      dot(L, p[0], p[1], (0.7 + r() * 1.0) * Math.sqrt(p[2]), c, 0.4 + r() * 0.5);
    }
    const p = P(lon, lat);
    if (p[2] > 0.08) glow(L, p[0], p[1], 6 + w * 2.4, '#ffc978', 0.4);
  }
}

// ---------- clouds ----------
function cloudRow(B, L, y, seed, rMin, rMax, colTop, colBot, o = {}) {
  const r = RNG(seed);
  let x = -80;
  const bumps = [];
  while (x < W + 80) { const rad = rMin + r() * (rMax - rMin); bumps.push([x, y - rad * 0.3 + (r() - 0.5) * rad * 0.5, rad]); x += rad * (0.85 + r() * 0.55); }
  const g = B.createLinearGradient(0, y - rMax, 0, y + rMax * 2.4);
  g.addColorStop(0, colTop); g.addColorStop(1, colBot);
  B.fillStyle = g;
  B.beginPath();
  for (const [bx, by, br] of bumps) { B.moveTo(bx + br, by); B.arc(bx, by, br, 0, 7); }
  B.rect(-10, y, W + 20, H - y + 10);
  B.fill();
  for (const [bx, by, br] of bumps) softBlob(B, bx - br * 0.22, by - br * 0.42, br * 0.72, br * 0.46, '#ffffff', o.hi ?? 0.5);
  if (o.glow) for (const [bx, by, br] of bumps) glow(L, bx, by - br * 0.5, br * 1.2, '#fff3e0', o.glow, 0.5);
  return bumps;
}

const PAINT = {
  // Coimbra on its hill, over the Mondego. Sky stays transparent.
  hill() {
    const [bc, B] = mk(), [lc, L] = mk(); L.globalCompositeOperation = 'lighter';
    const base = 846;
    softBlob(B, 420, base - 10, 900, 200, '#ffb86b', 0.3);
    coimbraHill(B, L, { cx: 330, base });
    river(B, L, base, { cx: 860, spread: 380 });
    return bake(bc, lc);
  },

  // The whole country from over the Atlantic: north to the left, the coast towards you.
  map() {
    const [bc, B] = mk(), [lc, L] = mk(), [tc, T] = mk(); L.globalCompositeOperation = 'lighter';
    const rad = Math.PI / 180, RE = 6371;
    const cam = { lon: -13.6, lat: 40.0, h: 260 };
    const pitch = 22.2 * rad, f = (W / 2) / Math.tan(35 * rad);
    const dH = Math.sqrt(2 * RE * cam.h);
    function proj(lon, lat) {
      let fwd = (lon - cam.lon) * 111.32 * Math.cos(lat * rad), lft = (lat - cam.lat) * 110.57;
      let d = Math.hypot(fwd, lft);
      if (d > dH) { fwd *= dH / d; lft *= dH / d; d = dH; }
      const z = -cam.h - d * d / (2 * RE);
      const yc = fwd * Math.sin(pitch) + z * Math.cos(pitch), zc = fwd * Math.cos(pitch) - z * Math.sin(pitch);
      return [W / 2 - f * lft / zc, H / 2 - f * yc / zc, zc];
    }
    const hz = [];
    for (let a = -62; a <= 62; a += 2) {
      const fwd = dH * Math.cos(a * rad), lft = dH * Math.sin(a * rad), z = -2 * cam.h;
      const yc = fwd * Math.sin(pitch) + z * Math.cos(pitch), zc = fwd * Math.cos(pitch) - z * Math.sin(pitch);
      hz.push([W / 2 - f * lft / zc, H / 2 - f * yc / zc]);
    }
    B.save();
    B.beginPath(); B.moveTo(-10, H + 10);
    for (let i = hz.length - 1; i >= 0; i--) B.lineTo(hz[i][0], hz[i][1]);
    B.lineTo(W + 10, H + 10); B.closePath(); B.clip();
    const sg = B.createLinearGradient(0, 320, 0, H);
    sg.addColorStop(0, '#3a6fe0'); sg.addColorStop(0.12, '#2640b8'); sg.addColorStop(0.5, '#1a1f8a'); sg.addColorStop(1, '#130f5c');
    B.fillStyle = sg; B.fillRect(0, 0, W, H);
    const rw = RNG(15);
    for (let i = 0; i < 260; i++) {
      const y = 700 + Math.pow(rw(), 0.8) * 200, x = rw() * W, w = 10 + rw() * 60 * (y - 640) / 260;
      B.fillStyle = `rgba(150,170,255,${0.03 + rw() * 0.06})`; B.fillRect(x, y, w, 1.6);
    }
    const land = (polys, fill, edge, edgeA) => {
      for (const poly of polys) {
        B.beginPath();
        poly.forEach((c, i) => { const p = proj(c[0], c[1]); i ? B.lineTo(p[0], p[1]) : B.moveTo(p[0], p[1]); });
        B.closePath(); B.fillStyle = fill; B.fill();
        if (edge) { B.strokeStyle = rgba(edge, edgeA); B.lineWidth = 1.2; B.stroke(); }
      }
    };
    land(GEO.fr, '#2a2f9a', '#7fd8ff', 0.25); land(GEO.ma, '#2a2f9a', '#7fd8ff', 0.25); land(GEO.es, '#2b2a98', '#7fd8ff', 0.3);
    const lg = B.createLinearGradient(0, 560, 0, 760);
    lg.addColorStop(0, '#4338b8'); lg.addColorStop(1, '#3a2fae');
    land(GEO.pt, lg, '#aef0ff', 0.75);
    B.restore();
    for (const poly of GEO.pt) {
      L.strokeStyle = rgba('#7fe4ff', 0.35); L.lineWidth = 2.2; L.beginPath();
      poly.forEach((c, i) => { const p = proj(c[0], c[1]); i ? L.lineTo(p[0], p[1]) : L.moveTo(p[0], p[1]); });
      L.closePath(); L.stroke();
    }
    L.strokeStyle = rgba('#bff6ff', 0.75); L.lineWidth = 2.4; L.beginPath();
    hz.forEach((p, i) => i ? L.lineTo(p[0], p[1]) : L.moveTo(p[0], p[1])); L.stroke();
    L.strokeStyle = rgba('#58c9ee', 0.35); L.lineWidth = 12; L.stroke();
    const towns = [
      [38.72, -9.14, 10], [41.15, -8.61, 8], [41.55, -8.42, 4], [40.21, -8.43, 4.5], [40.64, -8.65, 3], [40.66, -7.91, 3.5], [39.74, -8.81, 3], [38.52, -8.89, 3.5], [37.02, -7.93, 3], [38.57, -7.91, 2],
      [41.44, -8.29, 3], [41.69, -8.83, 2.4], [41.30, -7.74, 2], [39.82, -7.49, 2], [40.54, -7.27, 1.6], [39.24, -8.69, 2], [40.15, -8.86, 2], [40.28, -7.50, 1.6], [38.02, -7.86, 1.4], [37.14, -8.54, 2],
      [41.81, -6.76, 1.2], [41.74, -7.47, 1.2], [39.60, -8.41, 1.4], [39.40, -9.14, 1.6], [39.09, -9.26, 1.6], [38.80, -9.38, 3], [38.70, -9.42, 2.4], [38.66, -9.16, 3], [41.18, -8.69, 2.4], [41.38, -8.76, 2],
      [37.10, -8.67, 1.4], [37.09, -8.25, 1.6], [39.29, -7.43, 1], [38.88, -7.16, 1], [37.96, -8.87, 1.2], [39.36, -9.38, 1.2], [39.60, -9.07, 1.2], [40.86, -8.63, 1.6], [41.49, -7.18, 0.9], [41.10, -7.81, 1],
      [38.95, -8.99, 2], [38.66, -9.07, 2], [40.57, -8.45, 1.2], [39.92, -8.63, 1], [39.46, -8.20, 1],
      [42.24, -8.72, 3, 1], [43.37, -8.40, 2.5, 1], [42.88, -8.54, 1.6, 1], [40.97, -5.66, 2, 1], [40.42, -3.70, 9, 1], [37.39, -5.98, 5, 1], [38.88, -6.97, 1.8, 1], [41.65, -4.72, 2.5, 1], [37.26, -6.95, 1.6, 1],
      [36.53, -6.29, 2, 1], [37.89, -4.78, 2.4, 1], [42.60, -5.57, 1.4, 1], [43.26, -2.93, 3, 1], [41.65, -0.89, 3, 1], [39.47, -0.38, 4, 1], [36.72, -4.42, 3, 1], [37.18, -3.60, 2, 1], [39.47, -6.37, 1.2, 1],
      [42.34, -7.86, 1.2, 1], [43.36, -5.85, 2, 1], [35.77, -5.80, 2.5, 1], [34.02, -6.84, 3, 1], [44.84, -0.58, 3, 1], [43.60, 1.44, 3, 1], [41.39, 2.17, 6, 1],
    ];
    const rt = RNG(77);
    const gauss = () => (rt() + rt() + rt() + rt() - 2) * 1.2;
    for (const [lat, lon, wgt, far] of towns) {
      const n = Math.round(wgt * (far ? 9 : 16));
      for (let i = 0; i < n; i++) {
        const sp = 0.035 + wgt * 0.012;
        const p = proj(lon + gauss() * sp * 1.3, lat + gauss() * sp);
        const c = ['#ffd27a', '#ffb86b', '#fff0c0', '#ffe08a'][Math.floor(rt() * 4)];
        dot(L, p[0], p[1], (0.7 + rt() * 0.9) * (far ? 0.75 : 1) * clamp(520 / p[2], 0.5, 1.3), c, (far ? 0.45 : 0.85) * (0.5 + rt() * 0.5));
      }
      const p = proj(lon, lat);
      glow(L, p[0], p[1], (6 + wgt * 2.2) * (far ? 0.8 : 1), '#ffc978', far ? 0.25 : 0.5);
    }
    for (const poly of GEO.pt) for (const c of poly) if (c[0] < -8.55 && rt() < 0.8) { const p = proj(c[0] + 0.03, c[1]); dot(L, p[0], p[1], 0.8 + rt() * 0.6, '#ffe08a', 0.6); }
    // easter egg: the Linha do Norte, a thread of light from Lisboa to Porto
    const rail = [[38.72, -9.12], [39.24, -8.69], [39.60, -8.41], [39.92, -8.63], [40.21, -8.43], [40.64, -8.65], [40.86, -8.63], [41.15, -8.61]].map(c => proj(c[1], c[0]));
    const railPts = curve(rail.map(p => [p[0], p[1]]), 12);
    L.strokeStyle = rgba('#ffe9b0', 0.28); L.lineWidth = 1.2; L.setLineDash([2, 5]); L.beginPath();
    railPts.forEach((p, i) => i ? L.lineTo(p[0], p[1]) : L.moveTo(p[0], p[1])); L.stroke(); L.setLineDash([]);
    // a few turbines out at sea: red lights that the game makes blink
    const cities = {};
    const labs = { porto: [-18, 34, 'right'], viseu: [0, -22, 'center'], lisboa: [26, 34, 'left'], coimbra: [34, -4, 'left'] };
    for (const o of OFFICES.slice(0, 4)) {
      const p = proj(o.lon, o.lat);
      cities[o.key] = [p[0], p[1]];
      glow(L, p[0], p[1], 34, CITY[o.key], 0.75); dot(L, p[0], p[1], 3.2, '#ffffff', 1);
      const lb = labs[o.key];
      text(T, o.name.toUpperCase(), p[0] + lb[0], p[1] + lb[1], 19, { weight: 700, track: 3.4, align: lb[2], shadowBlur: 10 });
    }
    // the Mondego, bright, from Coimbra to the sea
    const pc = proj(-8.43, 40.21), pf = proj(-8.87, 40.15);
    L.strokeStyle = rgba('#ffe9b0', 0.9); L.lineWidth = 2.6; L.lineCap = 'round'; L.beginPath();
    L.moveTo(pc[0], pc[1]); L.quadraticCurveTo((pc[0] + pf[0]) / 2 + 5, (pc[1] + pf[1]) / 2 - 4, pf[0], pf[1]); L.stroke();
    L.strokeStyle = rgba('#ffd166', 0.3); L.lineWidth = 9; L.stroke();
    const out = bake(bc, lc, { top: tc });
    return { canvas: out, cities, mouth: [pf[0], pf[1]], rail: railPts, horizonY: 330 };
  },

  // The top of the weather: a sea of moonlit cloud, with far lanterns drifting over it.
  clouds() {
    const [bc, B] = mk(), [lc, L] = mk(); L.globalCompositeOperation = 'lighter';
    softBlob(B, 800, 560, 1100, 120, '#ffd9f0', 0.35);
    cloudRow(B, L, 560, 1, 22, 46, '#a99cf2', '#8d86e8', { hi: 0.2 });
    cloudRow(B, L, 610, 2, 34, 70, '#c9bbf8', '#a79aee', { hi: 0.3 });
    const r = RNG(31);
    for (let i = 0; i < 26; i++) { const x = 40 + r() * 1520, y = 470 + r() * 150, s = 0.5 + r() * 0.7; glow(L, x, y, 15 * s, '#ffc978', 0.6); dot(B, x, y, 2.2 * s, '#fff0c8', 0.95); }
    cloudRow(B, L, 680, 3, 50, 100, '#e9dcfb', '#c1b0f3', { hi: 0.4 });
    cloudRow(B, L, 770, 4, 70, 140, '#fff3f2', '#d9c2f5', { hi: 0.55, glow: 0.05 });
    cloudRow(B, L, 880, 8, 90, 170, '#fffaf4', '#e6cff6', { hi: 0.6, glow: 0.06 });
    return bake(bc, lc, { wide: 30, wideA: 0.5 });
  },

  // A bank of cloud, close up: the lanterns hang in the air above these.
  island(seed) {
    const w = 620, h = 330;
    const [bc, B] = mk(w, h), [lc, L] = mk(w, h); L.globalCompositeOperation = 'lighter';
    const r = RNG(seed);
    const baseY = 190;
    const lanterns = [];
    // back puffs
    const puff = (x, y, rad, a, col) => { const g = B.createRadialGradient(x - rad * 0.25, y - rad * 0.35, rad * 0.1, x, y, rad); g.addColorStop(0, '#ffffff'); g.addColorStop(0.72, col); g.addColorStop(1, mix(col, '#c4b0f4', 0.34)); B.globalAlpha = a; B.fillStyle = g; B.beginPath(); B.arc(x, y, rad, 0, 7); B.fill(); B.globalAlpha = 1; };
    for (let i = 0; i < 9; i++) puff(90 + i * 55 + (r() - 0.5) * 30, baseY + 26 + (r() - 0.5) * 22, 46 + r() * 34, 0.96, '#efe3fb');
    // a taller heap in the middle, so it reads as one cloud and not a shelf
    for (let i = 0; i < 6; i++) puff(175 + i * 54 + (r() - 0.5) * 30, baseY - 6 - Math.sin((i + 0.5) / 6 * Math.PI) * 34 + (r() - 0.5) * 12, 40 + r() * 26, 0.97, '#f6ecfd');
    for (let i = 0; i < 10; i++) puff(70 + i * 54 + (r() - 0.5) * 26, baseY + 44 + (r() - 0.5) * 16, 40 + r() * 30, 1, '#fff6f4');
    for (let i = 0; i < 6; i++) puff(150 + i * 62 + (r() - 0.5) * 30, baseY + 84 + (r() - 0.5) * 14, 34 + r() * 22, 1, '#f1e2fa');
    softBlob(B, w / 2, baseY + 120, 250, 40, '#c7b2f2', 0.5);
    return { canvas: bake(bc, lc, { w, wide: 18, wideA: 0.5 }), lanterns, w, h };
  },

  // The Earth from far above, with the seven offices lit. Returns where each one is.
  earth() {
    const [bc, B] = mk(), [lc, L] = mk(), [tc, T] = mk(); L.globalCompositeOperation = 'lighter';
    const E = { cx: 420, cy: 1230, R: 760, lon0: -38, lat0: -5 };
    const P = earth(B, L, E);
    worldLights(L, P, 9, 1);
    const pos = {};
    for (const o of OFFICES) { const p = P(o.lon, o.lat); pos[o.key] = [p[0], p[1]]; glow(L, p[0], p[1], 20, CITY[o.key], 0.9); dot(L, p[0], p[1], 2.4, '#ffffff', 1); }
    const lab = (s, x, y, al = 'left', size = 16) => text(T, s, x, y, size, { weight: 700, track: 3, align: al, shadowBlur: 12, shadowCol: 'rgba(8,6,60,0.9)' });
    lab('PITTSBURGH', pos.pittsburgh[0] + 22, pos.pittsburgh[1] + 30);
    lab('SOUTHAMPTON', pos.southampton[0] - 20, pos.southampton[1] - 14, 'right');
    lab('MUNICH', pos.munich[0] + 22, pos.munich[1] + 26);
    lab('PORTO · VISEU · COIMBRA · LISBOA', pos.coimbra[0] - 22, pos.coimbra[1] + 44, 'center', 14);
    return { canvas: bake(bc, lc, { top: tc }), pos };
  },

  moon() {
    const s = 1024, [bc, B] = mk(s, s, 1), [lc, L] = mk(s, s, 1); L.globalCompositeOperation = 'lighter';
    moon(B, L, 512, 512, 470, { halo: 1.08, haloA: 0.0, lit: 0.1, seas: 0.4, shade: 0.24, seed: 4 });
    return bake(bc, lc, { w: s, wide: 14, wideA: 0.4, midA: 0.3 });
  },

  // Under your feet at the end: bright, pearly ground with a gentle horizon.
  ground() {
    const [bc, B] = mk(), [lc, L] = mk(); L.globalCompositeOperation = 'lighter';
    const hzY = PAINT.hzY;
    B.save();
    B.beginPath(); B.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) B.lineTo(x, hzY(x));
    B.lineTo(W, H); B.closePath(); B.clip();
    const mg = B.createLinearGradient(0, 700, 0, H);
    mg.addColorStop(0, '#fffdf4'); mg.addColorStop(0.3, '#f6ecf4'); mg.addColorStop(1, '#cdbbea');
    B.fillStyle = mg; B.fillRect(0, 0, W, H);
    const rg = RNG(18);
    for (let k = 0; k < 3; k++) {
      const y0 = 742 + k * 44;
      B.beginPath(); B.moveTo(0, H);
      for (let x = 0; x <= W; x += 12) B.lineTo(x, y0 + 12 * Math.sin(x / (170 + k * 60) + k * 2.1) + 7 * Math.sin(x / 61 + k) + (hzY(x) - 716) * 0.8);
      B.lineTo(W, H); B.closePath();
      const g2 = B.createLinearGradient(0, y0 - 16, 0, y0 + 90);
      g2.addColorStop(0, ['#fffaf2', '#f7eef6', '#ecdff4'][k]); g2.addColorStop(1, ['#e6d6f2', '#dccaf0', '#cdbbea'][k]);
      B.fillStyle = g2; B.fill();
    }
    for (let i = 0; i < 46; i++) {
      const x = rg() * W, y = 740 + Math.pow(rg(), 0.8) * 160, s = (6 + rg() * 30) * (0.5 + (y - 720) / 200);
      B.fillStyle = 'rgba(170,146,214,0.34)'; B.beginPath(); B.ellipse(x, y, s, s * 0.26, 0, 0, 7); B.fill();
      B.strokeStyle = 'rgba(255,255,255,0.85)'; B.lineWidth = 1.4; B.beginPath(); B.ellipse(x, y + s * 0.05, s, s * 0.26, 0, 0.1, Math.PI - 0.1); B.stroke();
      B.strokeStyle = 'rgba(140,112,196,0.4)'; B.lineWidth = 1.2; B.beginPath(); B.ellipse(x, y - s * 0.03, s, s * 0.26, 0, Math.PI + 0.2, TAU - 0.2); B.stroke();
    }
    B.restore();
    L.strokeStyle = rgba('#fff6e0', 0.55); L.lineWidth = 5; L.beginPath();
    for (let x = 0; x <= W; x += 16) x ? L.lineTo(x, hzY(x) + 2) : L.moveTo(x, hzY(x) + 2);
    L.stroke();
    L.strokeStyle = rgba('#cdb8ff', 0.22); L.lineWidth = 30; L.stroke();
    return bake(bc, lc);
  },
  hzY: (x) => 5916 - Math.sqrt(5200 * 5200 - (x - 800) * (x - 800)),

  // Home, from the moon.
  home() {
    const s = 320, [bc, B] = mk(s, s, 1.5), [lc, L] = mk(s, s, 1.5); L.globalCompositeOperation = 'lighter';
    const E = { cx: 160, cy: 160, R: 110, lon0: -30, lat0: 28 };
    const P = earth(B, L, E, { day: true });
    const T = B;
    for (const [k, lon, lat] of [['coimbra', -8.43, 40.21], ['southampton', -1.4, 50.91], ['munich', 11.58, 48.14], ['pittsburgh', -80, 40.44]]) {
      const p = P(lon, lat); dot(T, p[0], p[1], 2, '#fff6d8', 1); glow(L, p[0], p[1], 9, CITY[k], 0.9);
    }
    return bake(bc, lc, { w: s, wide: 12, mid: 4 });
  },
};

// ---------- small things drawn live on the overlay, in view units ----------
function drawSatellite(T, x, y, rot, s = 1) {
  T.save(); T.translate(x, y); T.rotate(rot); T.scale(s, s);
  T.fillStyle = '#5a7df0'; T.strokeStyle = '#bcd0ff'; T.lineWidth = 1;
  for (const k of [-1, 1]) {
    const px = k < 0 ? -42 : 12;
    T.fillRect(px, -7, 30, 14); T.strokeRect(px, -7, 30, 14);
    for (let i = 1; i < 4; i++) { T.beginPath(); T.moveTo(px + i * 7.5, -7); T.lineTo(px + i * 7.5, 7); T.stroke(); }
  }
  T.fillStyle = '#f4f0ff'; T.fillRect(-11, -10, 22, 20);
  T.fillStyle = '#d9cff5'; T.fillRect(3, -10, 8, 20);
  T.fillStyle = '#f4f0ff'; T.beginPath(); T.arc(0, -15, 6, Math.PI, 0); T.fill(); T.fillRect(-0.8, -24, 1.6, 9);
  T.fillStyle = '#fff3c4'; T.beginPath(); T.arc(0, -1, 3.2, 0, 7); T.fill();
  T.restore();
}
// a paper lantern, the kind let go into the sky with a wish: wide at the top, a small flame underneath
function drawLantern(T, x, y, s = 1, sway = 0) {
  T.save(); T.translate(x, y); T.rotate(sway); T.scale(s, s);
  const g = T.createLinearGradient(0, -15, 0, 11);
  g.addColorStop(0, '#fff8e4'); g.addColorStop(0.55, '#ffd98a'); g.addColorStop(1, '#ff9d4a');
  T.fillStyle = g;
  T.beginPath(); T.moveTo(-10, -9); T.quadraticCurveTo(-10, -16, 0, -16); T.quadraticCurveTo(10, -16, 10, -9); T.lineTo(6.5, 10); T.lineTo(-6.5, 10); T.closePath(); T.fill();
  T.strokeStyle = 'rgba(255,255,255,0.55)'; T.lineWidth = 0.9; T.beginPath(); T.moveTo(-3.4, -15.4); T.lineTo(-2.3, 10); T.moveTo(3.4, -15.4); T.lineTo(2.3, 10); T.stroke();
  T.fillStyle = '#c9632a'; T.fillRect(-6.8, 9.2, 13.6, 2.2);
  T.fillStyle = '#ffffff'; T.beginPath(); T.ellipse(0, 12.6, 2, 3, 0, 0, 7); T.fill();
  T.restore();
}
// a small lander that reached the moon before you did; (0,0) is the ground between its feet, the light is at (5,-48.5)
function drawLander(T, x, y, s = 1) {
  T.save(); T.translate(x, y); T.scale(s, s);
  T.fillStyle = 'rgba(120,96,190,0.3)'; T.beginPath(); T.ellipse(0, 2.5, 31, 4.5, 0, 0, 7); T.fill();
  T.strokeStyle = '#7a63c8'; T.lineWidth = 2.2; T.lineCap = 'round';
  T.beginPath(); T.moveTo(-11, -16); T.lineTo(-22, 0); T.moveTo(11, -16); T.lineTo(22, 0); T.moveTo(-4, -16); T.lineTo(-7, -3); T.moveTo(4, -16); T.lineTo(7, -3); T.stroke();
  T.lineWidth = 2.8; T.beginPath(); T.moveTo(-27, 0.6); T.lineTo(-17, 0.6); T.moveTo(17, 0.6); T.lineTo(27, 0.6); T.stroke();
  // the body, wrapped in gold foil
  const g = T.createLinearGradient(0, -34, 0, -14); g.addColorStop(0, '#fff0b8'); g.addColorStop(1, '#f3b23f');
  T.fillStyle = g; T.beginPath(); T.moveTo(-15, -15); T.lineTo(-17, -27); T.lineTo(-10, -34); T.lineTo(10, -34); T.lineTo(17, -27); T.lineTo(15, -15); T.closePath(); T.fill();
  T.strokeStyle = 'rgba(185,116,29,0.55)'; T.lineWidth = 1; T.beginPath(); T.moveTo(-17, -27); T.lineTo(17, -27); T.moveTo(-6, -34); T.lineTo(-7, -15); T.moveTo(6, -34); T.lineTo(7, -15); T.stroke();
  T.fillStyle = '#2b1b63'; T.beginPath(); T.arc(0, -21.5, 3.5, 0, 7); T.fill(); T.fillStyle = '#8fd3ff'; T.beginPath(); T.arc(-0.9, -22.4, 1.3, 0, 7); T.fill();
  // a panel for the sun
  T.fillStyle = '#5a7df0'; T.strokeStyle = '#bcd0ff'; T.lineWidth = 0.9;
  T.save(); T.translate(18, -30); T.rotate(-0.3); T.fillRect(0, -6, 24, 11); T.strokeRect(0, -6, 24, 11); for (let i = 1; i < 4; i++) { T.beginPath(); T.moveTo(i * 6, -6); T.lineTo(i * 6, 5); T.stroke(); } T.restore();
  // a dish turned toward home, and a mast with a light on it
  T.strokeStyle = '#f4f0ff'; T.lineWidth = 1.6; T.beginPath(); T.moveTo(-9, -34); T.lineTo(-13, -41); T.stroke();
  T.save(); T.translate(-14.5, -43); T.rotate(-0.75); T.fillStyle = '#f4f0ff'; T.beginPath(); T.ellipse(0, 0, 7.5, 3.3, 0, 0, 7); T.fill(); T.fillStyle = '#d2c6f2'; T.beginPath(); T.ellipse(0, -0.9, 5.4, 1.8, 0, 0, 7); T.fill(); T.restore();
  T.lineWidth = 1.4; T.beginPath(); T.moveTo(5, -34); T.lineTo(5, -47); T.stroke();
  T.fillStyle = '#6ff0a8'; T.beginPath(); T.arc(5, -48.5, 2.3, 0, 7); T.fill();
  T.restore();
}
function drawPlane(T, x, y, s = 1, dir = 1) {
  // seen from the side and a little below; the wing light is at (0,0)
  T.save(); T.translate(x, y); T.scale(s * dir, s);
  T.fillStyle = '#f6f1ff';
  T.beginPath(); T.moveTo(-120, -34); T.quadraticCurveTo(-60, -46, 40, -42); T.quadraticCurveTo(84, -40, 96, -32); T.quadraticCurveTo(60, -24, -30, -24); T.quadraticCurveTo(-100, -24, -120, -34); T.fill();
  T.beginPath(); T.moveTo(-118, -34); T.lineTo(-146, -62); T.lineTo(-128, -62); T.lineTo(-92, -36); T.fill();      // tail
  T.fillStyle = '#d9cdf7';
  T.beginPath(); T.moveTo(-26, -30); T.lineTo(2, 2); T.lineTo(18, 2); T.lineTo(24, -30); T.fill();                   // near wing
  T.fillStyle = '#b7a6ee'; for (let i = 0; i < 9; i++) T.fillRect(-60 + i * 13, -37, 5, 3.4);                        // windows
  T.fillStyle = '#ffe08a'; for (let i = 0; i < 9; i++) if (i % 3 !== 1) T.fillRect(-60 + i * 13, -37, 5, 3.4);
  T.restore();
}
function drawTurbine(T, x, y, ang, s = 1) {
  T.save(); T.translate(x, y); T.scale(s, s);
  T.strokeStyle = 'rgba(255,255,255,0.85)'; T.lineCap = 'round';
  T.lineWidth = 3; T.beginPath(); T.moveTo(0, 0); T.lineTo(0, 74); T.stroke();
  T.fillStyle = '#ffffff';
  for (let k = 0; k < 3; k++) {
    T.save(); T.rotate(ang + k * TAU / 3);
    T.beginPath(); T.moveTo(0, -3); T.quadraticCurveTo(26, -7, 52, 0); T.quadraticCurveTo(26, 4, 0, 3); T.fill();
    T.restore();
  }
  T.beginPath(); T.arc(0, 0, 4.5, 0, 7); T.fill();
  T.restore();
}
function drawTrain(T, x, y, s = 1) {
  // a little yellow-and-black Metrobus-ish thing with lit windows; four cars
  T.save(); T.translate(x, y); T.scale(s, s);
  for (let c = 0; c < 4; c++) {
    const cx = -c * 31;
    T.fillStyle = '#2c1560'; T.beginPath(); T.roundRect(cx - 28, -9, 28, 9, 2.5); T.fill();
    T.fillStyle = '#ffe08a'; for (let i = 0; i < 4; i++) T.fillRect(cx - 25 + i * 6.2, -7, 4, 3.4);
  }
  T.restore();
}

// Drawing kit: small helpers for painting the scenery and the keepsake picture on 2D canvases.
// Painted scenery uses two canvases: B (opaque paint) and L (light, added on top). bake() blooms L over B.
const W = 1600, H = 900;                               // the design frame every painted layer is drawn for
const COARSE = (typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches) || Math.min(screen.width, screen.height) < 700;
let PS = COARSE ? 1 : 1.25;                            // paint scale: texture pixels per design pixel

function mk(w = W, h = H, s = PS) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  const x = c.getContext('2d');
  x.scale(s, s);
  return [c, x];
}
function RNG(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const ramp = (v, a, b) => clamp((v - a) / (b - a), 0, 1);
const TAU = Math.PI * 2;
function hex(h) {
  h = h.replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function rgba(h, a) { const c = hex(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }
function mix(h1, h2, t) {
  const a = hex(h1), b = hex(h2);
  return '#' + a.map((v, i) => Math.round(lerp(v, b[i], clamp(t, 0, 1))).toString(16).padStart(2, '0')).join('');
}
function hsl(h, s, l) {                                 // h 0..360, s/l 0..1 -> '#rrggbb'
  const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
}

// ---- light primitives (draw on L with 'lighter') ----
function glow(x, cx, cy, r, col, a = 1, hard = 0.22) {
  const g = x.createRadialGradient(cx, cy, 0, cx, cy, r);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(hard, rgba(col, a * 0.42));
  g.addColorStop(0.6, rgba(col, a * 0.08));
  g.addColorStop(1, rgba(col, 0));
  x.fillStyle = g;
  x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
}
function dot(x, cx, cy, r, col, a = 1) {
  x.fillStyle = rgba(col, a);
  x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
}
function flare(x, cx, cy, r, col, a = 1, rot = 0, thin = 0.07) {
  x.save(); x.translate(cx, cy); x.rotate(rot);
  x.fillStyle = rgba(col, a);
  for (let k = 0; k < 2; k++) {
    x.rotate(Math.PI / 2 * k);
    x.beginPath();
    x.moveTo(-r, 0); x.quadraticCurveTo(0, -r * thin, r, 0); x.quadraticCurveTo(0, r * thin, -r, 0);
    x.fill();
  }
  x.restore();
}
function trail(x, pts, col, w0, w1, a0, a1, headCol) {
  x.lineCap = 'round'; x.lineJoin = 'round';
  const n = pts.length;
  for (let i = 1; i < n; i++) {
    const t = i / (n - 1);
    x.strokeStyle = rgba(headCol ? mix(col, headCol, t * t * t * t) : col, lerp(a0, a1, t * t));
    x.lineWidth = lerp(w0, w1, t);
    x.beginPath(); x.moveTo(pts[i - 1][0], pts[i - 1][1]); x.lineTo(pts[i][0], pts[i][1]); x.stroke();
  }
}
// Catmull-Rom through control points
function curve(cp, per = 24) {
  const out = [];
  const P = (i) => cp[clamp(i, 0, cp.length - 1)];
  for (let i = 0; i < cp.length - 1; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }
  out.push(cp[cp.length - 1]);
  return out;
}
function glitter(x, pts, col, n, spread, rnd, size = 1.6) {
  for (let i = 0; i < n; i++) {
    const t = Math.pow(rnd(), 0.6);
    const p = pts[Math.floor(t * (pts.length - 1))];
    const r = spread * (0.2 + rnd()) * (1.2 - t * 0.6);
    const a = rnd() * 7;
    const px = p[0] + Math.cos(a) * r, py = p[1] + Math.sin(a) * r + rnd() * spread * 0.6;
    const s = size * (0.4 + rnd());
    dot(x, px, py, s, col, 0.25 + 0.6 * t * rnd());
    if (rnd() < 0.12) flare(x, px, py, s * 5, '#ffffff', 0.7 * t, 0);
  }
}
function softBlob(x, cx, cy, rx, ry, col, a) {
  x.save(); x.translate(cx, cy); x.scale(1, ry / rx);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(0.5, rgba(col, a * 0.45)); g.addColorStop(1, rgba(col, 0));
  x.fillStyle = g; x.beginPath(); x.arc(0, 0, rx, 0, 7); x.fill();
  x.restore();
}
function skyGrad(x, stops, y0 = 0, y1 = H) {
  const g = x.createLinearGradient(0, y0, 0, y1);
  for (const [t, c] of stops) g.addColorStop(t, c);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
}
function starsPaint(L, n, seed, y0, y1, amax = 0.9, fade = true) {
  const r = RNG(seed);
  for (let i = 0; i < n; i++) {
    const px = r() * W, py = lerp(y0, y1, Math.pow(r(), fade ? 1.5 : 1));
    const k = r();
    const s = k < 0.86 ? 0.5 + r() * 0.7 : 1.1 + r() * 0.9;
    const fa = fade ? 1 - (py - y0) / (y1 - y0) : 1;
    const tint = ['#ffffff', '#ffe9c9', '#cfe0ff', '#ffd6ea'][Math.floor(r() * 4)];
    dot(L, px, py, s, tint, amax * (0.35 + 0.65 * r()) * fa);
    if (k > 0.965) { glow(L, px, py, 9, tint, 0.35 * fa); flare(L, px, py, 7 + r() * 6, '#ffffff', 0.55 * fa); }
  }
}

// ---- the spark, as painted in a picture (the game draws its own, see main.js) ----
function sparkLight(L, x, y, s, col, a = 1) {
  glow(L, x, y, s * 9, col, 0.42 * a);
  glow(L, x, y, s * 3.6, col, 0.75 * a);
  flare(L, x, y, s * 3.4, '#ffffff', 0.6 * a, 0, 0.06);
  flare(L, x, y, s * 2.1, '#ffffff', 0.4 * a, Math.PI / 4, 0.09);
}
function sparkBody(T, x, y, s, ang, col, eyes = true, tint = 0, blink = 0, sx = 1, sy = 1, rot = 0) {
  T.save(); T.translate(x, y);
  if (rot || sx !== 1 || sy !== 1) { T.rotate(rot); T.scale(sx, sy); T.rotate(-rot); }
  const g = T.createRadialGradient(-s * 0.25, -s * 0.3, s * 0.1, 0, 0, s * 1.08);
  g.addColorStop(0, mix('#ffffff', col, tint * 0.35));
  g.addColorStop(0.62, mix('#fffdf0', col, tint * 0.75));
  g.addColorStop(0.9, mix('#ffffff', col, 0.45 + tint * 0.5));
  g.addColorStop(1, rgba(mix('#ffffff', col, 0.7), 0));
  T.fillStyle = g;
  T.beginPath(); T.arc(0, 0, s * 1.08, 0, 7); T.fill();
  if (eyes) {
    const ox = Math.cos(ang) * s * 0.26, oy = Math.sin(ang) * s * 0.26;
    const px = -Math.sin(ang), py = Math.cos(ang);
    const sep = s * 0.36, open = 1 - blink;
    for (const k of [-1, 1]) {
      const ex = ox + px * sep * k, ey = oy + py * sep * k;
      T.fillStyle = '#2b1b63';
      T.beginPath(); T.ellipse(ex, ey, s * 0.135, Math.max(s * 0.02, s * 0.2 * open), 0, 0, 7); T.fill();
      if (open > 0.5) { T.fillStyle = '#ffffff'; T.beginPath(); T.arc(ex + s * 0.045 + Math.cos(ang) * s * 0.03, ey - s * 0.075, s * 0.05, 0, 7); T.fill(); }
    }
  }
  T.restore();
}

// ---- bloom ----
const HAS_FILTER = (() => { try { const x = document.createElement('canvas').getContext('2d'); x.filter = 'blur(2px)'; return x.filter === 'blur(2px)'; } catch (e) { return false; } })();
function blurred(src, px) {
  // a blurred copy of a canvas; falls back to shrink-and-stretch where canvas filters are missing
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const x = c.getContext('2d');
  if (HAS_FILTER) { x.filter = `blur(${px}px)`; x.drawImage(src, 0, 0); x.filter = 'none'; return c; }
  const k = Math.max(2, Math.round(px / 2.2));
  const s = document.createElement('canvas'); s.width = Math.max(2, Math.round(src.width / k)); s.height = Math.max(2, Math.round(src.height / k));
  const sx = s.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(src, 0, 0, s.width, s.height);
  x.imageSmoothingQuality = 'high'; x.drawImage(s, 0, 0, c.width, c.height);
  return c;
}
// bloom a light canvas over a paint canvas; keeps transparency, so the result can sit over the live sky
function bake(bgC, ltC, o = {}) {
  const out = document.createElement('canvas'); out.width = bgC.width; out.height = bgC.height;
  const x = out.getContext('2d');
  const s = bgC.width / (o.w || W);
  x.drawImage(bgC, 0, 0);
  x.globalCompositeOperation = 'screen';
  x.globalAlpha = o.wideA ?? 0.6; x.drawImage(blurred(ltC, (o.wide || 26) * s), 0, 0);
  x.globalAlpha = o.midA ?? 0.7; x.drawImage(blurred(ltC, (o.mid || 7) * s), 0, 0);
  x.globalAlpha = 1; x.drawImage(ltC, 0, 0);
  x.globalCompositeOperation = 'source-over';
  if (o.top) x.drawImage(o.top, 0, 0);
  return out;
}

// ---- type ----
const F_HEAD = '"Bricolage Grotesque", system-ui, sans-serif';
const F_SERIF = '"Instrument Serif", Georgia, serif';
function text(T, str, x, y, size, opt = {}) {
  T.save();
  T.font = `${opt.style || ''} ${opt.weight || 700} ${size}px ${opt.font || F_HEAD}`;
  T.textAlign = opt.align || 'left';
  T.textBaseline = 'alphabetic';
  if ('letterSpacing' in T) T.letterSpacing = (opt.track || 0) + 'px';
  if (opt.shadow !== false) { T.shadowColor = opt.shadowCol || 'rgba(20,6,70,0.55)'; T.shadowBlur = opt.shadowBlur ?? 18; T.shadowOffsetY = 2; }
  T.fillStyle = opt.col || '#ffffff';
  T.globalAlpha = opt.a ?? 1;
  T.fillText(str, x, y, opt.max);
  T.restore();
}

// The toast on every card and every picture, in the words Anamta chose.
const TOAST = 'Here\u2019s to a year of aiming higher, growing further, and getting there together.';

// The seven offices. Coimbra is the launchpad; the other six each send one spark.
const CITY = {
  coimbra: '#ffd166', porto: '#5aa2ff', lisboa: '#ff7fb0', viseu: '#6ff0a8',
  southampton: '#4fe0e6', munich: '#b796ff', pittsburgh: '#ff9d4a', you: '#fff1c2',
};
// The colours a spark can be born with. Every flight gets one at random. None of them is the colour of an office,
// so you can always tell yourself from the six who join you.
const SPARKS = ['#ff7a7a', '#ffd166', '#eef06a', '#a4f27a', '#8fd3ff', '#f08cff', '#fff4dc'];   // coral, gold, lemon, lime, ice, orchid, pearl
const SPARK_OPP = [3, 4, 5, 0, 1, 2, 5];                                                        // for each, one that looks nothing like it
const SPARK_NEAR = ['1-2', '2-3', '1-6', '2-6'];                                                // pairs too alike to tell apart in a thin line
const OFFICES = [
  { key: 'coimbra', name: 'Coimbra', lat: 40.21, lon: -8.43 },
  { key: 'porto', name: 'Porto', lat: 41.15, lon: -8.61 },
  { key: 'viseu', name: 'Viseu', lat: 40.66, lon: -7.91 },
  { key: 'lisboa', name: 'Lisboa', lat: 38.72, lon: -9.14 },
  { key: 'southampton', name: 'Southampton', lat: 50.91, lon: -1.40 },
  { key: 'munich', name: 'Munich', lat: 48.14, lon: 11.58 },
  { key: 'pittsburgh', name: 'Pittsburgh', lat: 40.44, lon: -80.0 },
];
const COMPANIONS = ['porto', 'viseu', 'lisboa', 'southampton', 'munich', 'pittsburgh'];   // in the order they join

// Sound: every light you catch is a note; every friend who joins adds a part to the music.
const AUDIO = (() => {
  let ctx = null, master, bus, wet, muted = false, started = false;
  let scene = 'off', layerN = 0, nextT = 0, stepI = 0, soft, bedG, airBuf = null, bedEnd = 0, stageN = 1;
  const PENT = [0, 2, 4, 7, 9];
  const D3 = 146.83;
  const nf = (n) => D3 * Math.pow(2, (PENT[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
  const st = (semi, oct = 0) => D3 * Math.pow(2, semi / 12 + oct);
  // D, A, Bm, G: roots and chord tones in semitones above D
  const CH = [{ r: 0, t: [0, 4, 7] }, { r: -5, t: [-5, -1, 2] }, { r: -3, t: [-3, 0, 4] }, { r: -7, t: [-7, -3, 0] }];
  const LEAD = [[9, 7, 4, 7], [7, 4, 2, 4], [9, 7, 4, 2], [7, 9, 12, 9]];

  function start() {
    if (started) { if (ctx && ctx.state === 'suspended' && !muted) ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      ctx = new AC(); started = true;
      master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 3.5; comp.attack.value = 0.005; comp.release.value = 0.25;
      master.connect(comp); comp.connect(ctx.destination);
      bus = ctx.createGain(); bus.connect(master);
      // a room, made of noise
      const len = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6) * (i < 400 ? i / 400 : 1); }
      const conv = ctx.createConvolver(); conv.buffer = ir;
      wet = ctx.createGain(); wet.gain.value = 0.34; wet.connect(conv); conv.connect(master);
      // the background's own way out, rounded off so that it sits under everything else. Nothing sounds all the time.
      soft = ctx.createGain(); bedG = ctx.createGain();
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1000; lp.Q.value = 0.3; soft.connect(lp); lp.connect(bedG); bedG.connect(bus); bedG.connect(wet);
      softNoise();
    } catch (e) { ctx = null; }
  }
  const now = () => ctx.currentTime;
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  function tone(type, f, t, a, peak, d, o = {}) {
    const osc = ctx.createOscillator(), g = ctx.createGain(); osc.type = type; osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + (o.glide || d));
    env(g, t, a, peak, d); osc.connect(g); g.connect(o.dry === false ? wet : bus); if (o.wet) { const w = ctx.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(wet); }
    osc.start(t); osc.stop(t + a + d + 0.05);
    return osc;
  }
  let noiseBuf = null;
  function noise(t, dur, peak, type, f0, f1, q = 1, a = 0.01) {
    if (!noiseBuf) { noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g, t, a, peak, dur);
    s.connect(f); f.connect(g); g.connect(bus); const w = ctx.createGain(); w.gain.value = 0.3; g.connect(w); w.connect(wet);
    s.start(t, Math.random()); s.stop(t + dur + a + 0.05);
  }
  // voices: 0 your light (a soft pluck), 1 the river's bells, 2 somebody else's star (warmer, lower)
  function note(n, vel = 1, voice = 0, when = 0) {
    if (!ctx) return;
    const t = now() + when, f = nf(n) * (voice === 2 ? 0.5 : 1);
    if (voice === 1) { tone('sine', f, t, 0.004, 0.16 * vel, 1.6, { wet: 0.7 }); tone('sine', f * 2.76, t, 0.004, 0.03 * vel, 0.5, { wet: 0.5 }); return; }
    if (voice === 2) { tone('sine', f, t, 0.01, 0.2 * vel, 1.5, { wet: 0.6 }); tone('triangle', f * 2, t, 0.01, 0.05 * vel, 0.8, { wet: 0.5 }); return; }
    tone('triangle', f, t, 0.006, 0.2 * vel, 1.3, { wet: 0.55 }); tone('sine', f * 2, t, 0.006, 0.07 * vel, 0.7, { wet: 0.5 }); tone('sine', f * 3, t, 0.004, 0.02 * vel, 0.25);
  }
  function crackle(t, n, span, vol) { for (let i = 0; i < n; i++) noise(t + Math.random() * span, 0.03 + Math.random() * 0.05, vol * (0.3 + Math.random() * 0.7), 'highpass', 2500 + Math.random() * 3000, 0, 0.7, 0.002); }
  function sfx(name, arg) {
    if (!ctx) return;
    const t = now();
    switch (name) {
      case 'rocket': noise(t, 1.15, 0.09, 'bandpass', 700, 3200, 2.5, 0.25); tone('sine', 500, t, 0.3, 0.05, 0.85, { to: 1900, glide: 1.15, wet: 0.3 }); break;
      case 'boom': { const v = arg || 1; noise(t, 1.5, 0.5 * v, 'lowpass', 900, 120, 0.7, 0.004); tone('sine', 95, t, 0.004, 0.6 * v, 0.6, { to: 38, glide: 0.5 }); crackle(t + 0.15, Math.round(22 * v), 1.6, 0.07 * v); break; }
      case 'pop': noise(t, 0.5, 0.1, 'lowpass', 1100, 200, 0.7, 0.004); crackle(t + 0.1, 8, 0.9, 0.03); break;
      case 'whoosh': noise(t, 0.3, 0.035 + 0.035 * Math.max(0, arg || 0), 'bandpass', 500, 1900, 1.2, 0.05); break;
      case 'hop': tone('sine', 520, t, 0.005, 0.08, 0.1, { to: 840, glide: 0.09 }); break;
      case 'net': tone('sine', 170, t, 0.01, 0.2, 0.5, { to: 560, glide: 0.33, wet: 0.4 }); tone('triangle', 85, t, 0.005, 0.18, 0.3); break;
      case 'whirr': noise(t, 0.6, 0.03, 'bandpass', 300, 900, 4, 0.1); break;
      case 'join': { const b = [0, 2, 4, 5, 7, 9][arg || 0]; for (let i = 0; i < 4; i++) note(b + i * 2, 0.6, 1, i * 0.11); break; }
      case 'arrive': { const b = [5, 6, 7, 8, 9, 10][arg || 0]; note(b, 0.9, 1); note(b + 3, 0.7, 1, 0.07); note(b + 5, 0.6, 1, 0.14); break; }
      case 'turn': noise(t, 1.8, 0.1, 'lowpass', 180, 5200, 0.8, 0.9); for (const s of [0, 7, 12, 16]) tone('sine', st(s, 1), t, 1.2, 0.05, 1.6, { wet: 0.8 }); break;
      case 'glitter': crackle(t + 0.1, 34, 1.7, 0.02); for (let i = 0; i < 6; i++) note(9 + i * 2, 0.32, 1, 0.25 + i * 0.13); break;
      case 'settle': crackle(t, 10, 0.5, 0.016); note(14, 0.4, 1); note(18, 0.35, 1, 0.09); break;
      case 'named': for (let i = 0; i < 7; i++) note(8 + i, 0.6, 1, i * 0.07); sfx('boom', 0.5); break;
    }
  }

  // ---- the music under the flight ----
  const E8 = 0.3;                                                    // an eighth note, at 100 beats a minute
  // ---- the background: somebody humming, then a low flute. They take turns, with quiet in between ----
  // 7 seconds of softened noise, looped with its ends blended so there is no click: the breath in each voice
  function softNoise() {
    if (airBuf) return airBuf;
    const r = ctx.sampleRate, n = r * 7, x = r, raw = new Float32Array(n + x); airBuf = ctx.createBuffer(2, n, r);
    for (let c = 0; c < 2; c++) {
      let a = 0, b = 0; for (let i = 0; i < n + x; i++) { const w = Math.random() * 2 - 1; a = 0.97 * a + 0.03 * w; b = 0.8 * b + 0.2 * w; raw[i] = a * 2.2 + b * 0.5; }
      const d = airBuf.getChannelData(c); for (let i = 0; i < n; i++) { const k = i / x; d[i] = i < x ? raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k) : raw[i]; }
    }
    return airBuf;
  }
  // one breath of melody: the pitch slides from note to note and the sound never has a hard start
  function phrase(notes, t, hum) {
    const peak = hum ? 0.058 * 0.62 : 0.05 * 0.7, g = ctx.createGain(), o = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain(), v = ctx.createOscillator(), vg = ctx.createGain();
    o.type = hum ? 'triangle' : 'sine'; o2.type = 'sine'; g2.gain.value = 0.13; g.gain.setValueAtTime(0, t);
    v.frequency.value = hum ? 4.7 : 4.2; vg.gain.value = hum ? 7 : 5; v.connect(vg); vg.connect(o.detune); vg.connect(o2.detune);
    const air = ctx.createBufferSource(), a = ctx.createBiquadFilter(), ag = ctx.createGain();
    air.buffer = softNoise(); air.loop = true; a.type = 'bandpass'; a.frequency.value = hum ? 700 : 1500; a.Q.value = 0.8; ag.gain.value = hum ? 0.05 : 0.16; air.connect(a); a.connect(ag); ag.connect(g);
    let at = t; notes.forEach(([q, n], i) => {
      const f = st(q, 1), d = n * E8, last = i === notes.length - 1;
      for (const [x, m] of [[o, 1], [o2, 2]]) i ? x.frequency.setTargetAtTime(f * m, at, 0.035) : x.frequency.setValueAtTime(f * m, at);
      g.gain.setTargetAtTime(peak, at + (i ? 0.05 : 0), i ? 0.09 : 0.16); g.gain.setTargetAtTime(last ? 0 : peak * 0.45, at + d * (last ? 0.6 : 0.82), last ? 0.35 : 0.07);
      at += d;
    });
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(soft);
    for (const x of [o, o2, v, air]) { x.start(t); x.stop(at + 1.6); }
    return at;
  }
  // the step each breath starts on, in a loop of 64: [semitones above D, length in steps]. The first is hummed, the second is the flute.
  const TURNS = { 0: [[4, 6], [2, 4], [0, 8]], 32: [[-3, 6], [0, 4], [2, 9]] };
  function schedule(t, s) {
    const bar = Math.floor(s / 8), i = s % 8, ch = CH[Math.floor(bar / 2) % 4], sky = scene === 'sky';
    if (TURNS[s % 64] && t >= bedEnd) bedEnd = phrase(TURNS[s % 64], t, s % 64 === 0);
    const L = sky ? 3 : scene === 'flight' ? layerN : -1;
    if (L < 0) return;
    if (!sky && L >= 1 && (i === 0 || i === 4 || (i === 7 && L >= 4))) tone('sine', st(ch.r, -1), t, 0.01, i === 7 ? 0.1 : 0.2, 0.5);
    if (L >= 2 && (!sky || i % 2 === 0)) { const k = [0, 1, 2, 1, 0, 2, 1, 2][i]; tone('triangle', st(ch.t[k], 1), t, 0.006, sky ? 0.04 : 0.055, 0.45, { wet: 0.5 }); }
    if (!sky && L >= 4 && i % 2 === 1) { const k = [2, 0, 1, 2][(i - 1) / 2]; tone('sine', st(ch.t[k], 2), t, 0.006, 0.035, 0.35, { wet: 0.7 }); }
    if (!sky && L >= 5) {
      if (i % 4 === 0) tone('sine', 110, t, 0.004, 0.22, 0.2, { to: 46, glide: 0.16 });
      if (i % 2 === 1) noise(t, 0.035, 0.016, 'highpass', 7000, 0, 0.7, 0.002);
      if (i === 4) noise(t, 0.12, 0.022, 'bandpass', 1800, 0, 1.2, 0.002);
    }
    if (!sky && L >= 6 && (i === 0 || i === 3 || i === 4 || i === 7)) {
      const m = LEAD[Math.floor(bar / 2) % 4][[0, 3, 4, 7].indexOf(i)];
      tone('sine', st(m, 2), t, 0.006, 0.07, 0.9, { wet: 0.8 }); tone('sine', st(m, 3), t, 0.006, 0.014, 0.4, { wet: 0.8 });
    }
  }
  function tick() {
    if (!ctx || ctx.state !== 'running') return;
    const t = now();
    if (scene === 'off') return;
    if (nextT < t) { nextT = t + 0.06; }
    while (nextT < t + 0.22) { schedule(nextT, stepI); stepI++; nextT += E8; }
  }
  function setScene(s) {
    scene = s; if (!ctx) return;
    const t = now();
    bedG.gain.setTargetAtTime(s === 'off' ? 0 : 1, t, s === 'off' ? 0.25 : 0.05);
    if (s === 'arrive') { for (const [semi, o] of [[0, 0], [7, 0], [14, 0], [16, 1], [21, 1]]) tone('sine', st(semi, o), t, 1.6, 0.07, 3.4, { wet: 0.9 }); noise(t, 2.6, 0.07, 'lowpass', 300, 4200, 0.8, 1.4); }
    if (s === 'flight') { stepI = 0; nextT = 0; }
  }
  function layers(n) { layerN = n; }
  function stage(n) { stageN = n; }
  function mute(m) { muted = m; if (!ctx) return; master.gain.setTargetAtTime(m ? 0 : 0.9, now(), 0.05); if (!m && ctx.state === 'suspended') ctx.resume(); }
  function hidden(h) { if (!ctx) return; try { if (h) ctx.suspend(); else if (!muted) ctx.resume(); } catch (e) {} }

  return { start, note, sfx, tick, scene: setScene, layers, stage, mute, hidden, get on() { return !!ctx; } };
})();

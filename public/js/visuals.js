// DMIX "See the blend": music visuals driven by the live mix.
// Bass / mids / highs come from the master analyser; beats come from the
// leading deck's beat grid, so every style moves in time with the BPM.
{
const X = window.DMIX;
if (X && document.getElementById('vis')) {
const { decks, $ } = X;
const cv = $('vis'), stage = $('vis-stage'), G0 = cv.getContext('2d');
let g = G0;
const MODES = ['genre', 'contour', 'tunnel', 'moire', 'swirl', 'club', 'watercolor', 'ink', 'oil', 'graffiti', 'pixel', 'glitch', 'glass', 'spectrum', 'radial', 'waves', 'water', 'smoke', 'vinyl', 'dna', 'skyline', 'kaleido'];
const PRO_MODES = ['oil', 'glass', 'vinyl', 'dna', 'skyline', 'kaleido'];
const NAMES = { vinyl: 'Vinyl', dna: 'Blend DNA', skyline: 'Skyline', kaleido: 'Kaleido', oil: 'Oil paint', glass: 'Stained glass', club: 'Techno Club', contour: 'Contour', tunnel: 'Tunnel', moire: 'Moiré', swirl: 'Swirl', watercolor: 'Watercolor', ink: 'Ink', graffiti: 'Graffiti', pixel: 'Pixel', glitch: 'Glitch', genre: 'Genre Match' };
const PREVIEW_MS = 20000, previewUsed = {};
const isPro = () => !!(X.Plan && X.Plan.pro);
let mode = 'genre'; try { mode = MODES.includes(localStorage.getItem('dmix-vis')) ? localStorage.getItem('dmix-vis') : 'genre'; } catch (e) {}
let visible = false, W = 0, H = 0, DPR = 1, t = 0, last = performance.now();
const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.02 }).observe(stage);

/* ---------- audio + beat ---------- */
let fbuf = null, tbuf = null;
const A = { low: 0, mid: 0, high: 0, level: 0, f: null, hz: 1, on: false };
function readAudio() {
  const an = X.analyser, ctx = X.ctx;
  if (!an || !ctx) { A.on = false; A.low *= 0.9; A.mid *= 0.9; A.high *= 0.9; A.level *= 0.9; return; }
  if (!fbuf) { fbuf = new Uint8Array(an.frequencyBinCount); tbuf = new Float32Array(an.fftSize); }
  an.getByteFrequencyData(fbuf); an.getFloatTimeDomainData(tbuf);
  const hz = ctx.sampleRate / an.fftSize; let l = 0, ln = 0, m = 0, mn = 0, h = 0, hn = 0;
  for (let i = 1; i < fbuf.length; i++) { const f = i * hz, v = fbuf[i] / 255; if (f < 250) { l += v; ln++; } else if (f < 4000) { m += v; mn++; } else if (f < 16000) { h += v; hn++; } }
  const ease = (o, n) => o + (n - o) * 0.35;
  A.low = ease(A.low, ln ? l / ln : 0); A.mid = ease(A.mid, mn ? m / mn * 1.6 : 0); A.high = ease(A.high, hn ? h / hn * 2.4 : 0);
  A.level = (A.low + A.mid + A.high) / 3; A.f = fbuf; A.hz = hz; A.on = decks.some((d) => d.playing);
}
/* each deck on its own: level, bands and spectrum (for the two-song visuals) */
const DK = [{ lvl: 0, low: 0, mid: 0, high: 0, w: 0.5, f: null, t: null, hz: 86 }, { lvl: 0, low: 0, mid: 0, high: 0, w: 0.5, f: null, t: null, hz: 86 }];
function readDecks() {
  const ctx = X.ctx, x = X.xf();
  decks.forEach((d, i) => {
    const k = DK[i]; k.w = i === 0 ? 1 - x : x;
    if (!ctx || !d.an || !d.playing) { k.lvl *= 0.9; k.low *= 0.9; k.mid *= 0.9; k.high *= 0.9; if (k.f) k.f = k.f.map((v) => v * 0.9); return; }
    if (!k.f || k.f.length !== d.an.frequencyBinCount) { k.f = new Uint8Array(d.an.frequencyBinCount); k.t = new Float32Array(d.an.fftSize); }
    d.an.getByteFrequencyData(k.f); d.an.getFloatTimeDomainData(k.t);
    let s = 0; for (let j = 0; j < k.t.length; j++) s += k.t[j] * k.t[j];
    k.lvl = k.lvl + (Math.min(1, Math.sqrt(s / k.t.length) * 3.2) - k.lvl) * 0.4;
    k.hz = ctx.sampleRate / d.an.fftSize;
    let l = 0, ln = 0, m = 0, mn = 0, h = 0, hn = 0;
    for (let j = 1; j < k.f.length; j++) { const f = j * k.hz, v = k.f[j] / 255; if (f < 250) { l += v; ln++; } else if (f < 4000) { m += v; mn++; } else { h += v; hn++; } }
    k.low = ln ? l / ln : 0; k.mid = mn ? m / mn * 1.6 : 0; k.high = hn ? h / hn * 2.4 : 0;
  });
}
const binAt = (k, f) => { if (!k.f) return 0; const i = Math.max(1, Math.min(k.f.length - 2, f / k.hz)), a = Math.floor(i); return (k.f[a] * (1 - (i - a)) + k.f[a + 1] * (i - a)) / 255; };
const B = { pulse: 0, bar: 0, phase: 0, beat: -1, bpm: 120, lastIdx: null, drop: 0, quiet: 0, lastDrop: 0 };
/* the drop: bass comes back after a quiet stretch -> flash, shockwave and a DROP title */
function triggerDrop() {
  B.drop = 1; B.lastDrop = performance.now(); window.dispatchEvent(new CustomEvent('dmix-drop'));
  const el = $('vis-drop'); if (el && !reduce) { el.classList.remove('go'); void el.offsetWidth; el.classList.add('go'); }
}
function lead() {
  const x = X.xf(), cand = decks.filter((d) => d.playing && d.bpm);
  if (!cand.length) return null;
  return cand.sort((a, b) => (b.k === 'a' ? 1 - x : x) - (a.k === 'a' ? 1 - x : x))[0];
}
function readBeat() {
  const d = lead();
  B.pulse *= 0.9; B.bar *= 0.93;
  if (!d) { B.phase = 0; B.beat = -1; return; }
  const bl = 60 / d.bpm, p = X.pos(d) / bl, idx = Math.floor(p);
  B.phase = p - idx; B.bpm = d.bpm * X.eff(d); B.beat = idx % 4;
  if (idx !== B.lastIdx) {
    if (B.lastIdx !== null) { if (A.low < 0.16) B.quiet++; else { if (B.quiet >= 3 && A.low > 0.3 && performance.now() - B.lastDrop > 6000) triggerDrop(); if (A.low > 0.22) B.quiet = 0; } }
    B.lastIdx = idx; B.pulse = 1; if (idx % 4 === 0) { B.bar = 1; if (cycle && ++barCount % 4 === 0) setPal(nextPal(), true); } MODE[mode].beat && MODE[mode].beat(idx % 4 === 0); }
}
const spd = () => B.bpm / 120; // motion speeds scale with the tempo

/* ---------- colour palettes ---------- */
const PALS = {
  dmix:    { name: 'DMIX',    low: [128, 0, 32],  mid: [214, 103, 127], high: [245, 230, 234], bg: [7, 4, 10] },
  neon:    { name: 'Neon',    low: [255, 0, 170], mid: [0, 229, 255],   high: [214, 255, 64],  bg: [4, 2, 12] },
  ocean:   { name: 'Ocean',   low: [0, 70, 160],  mid: [0, 175, 205],   high: [170, 255, 235], bg: [1, 7, 16] },
  sunset:  { name: 'Sunset',  low: [190, 25, 70], mid: [255, 120, 40],  high: [255, 214, 100], bg: [12, 4, 8] },
  aurora:  { name: 'Aurora',  low: [20, 190, 120], mid: [80, 120, 255], high: [210, 110, 255], bg: [2, 8, 12] },
  fire:    { name: 'Fire',    low: [170, 20, 0],  mid: [255, 110, 0],   high: [255, 235, 140], bg: [10, 3, 2] },
  candy:   { name: 'Candy',   low: [255, 90, 150], mid: [120, 200, 255], high: [255, 240, 140], bg: [14, 6, 18] },
  rainbow: { name: 'Rainbow', low: [255, 40, 60], mid: [60, 220, 120],  high: [90, 120, 255],  bg: [6, 6, 10], hue: true },
  velvet:  { name: 'Velvet',  low: [140, 18, 50], mid: [201, 166, 107], high: [248, 238, 222], bg: [12, 5, 8], pro: true },
  gold:    { name: 'Gold',    low: [130, 78, 12], mid: [222, 176, 84],  high: [255, 244, 210], bg: [10, 7, 3], pro: true },
};
const nextPal = () => { let i = PAL_KEYS.indexOf(palKey); do { i = (i + 1) % PAL_KEYS.length; } while (PALS[PAL_KEYS[i]].pro && !isPro()); return PAL_KEYS[i]; };
const PAL_KEYS = Object.keys(PALS);
let palKey = 'dmix', cycle = false, barCount = 0;
try { const sp = localStorage.getItem('dmix-vis-pal'); if (sp === 'cycle') cycle = true; else if (PALS[sp] && (!PALS[sp].pro || isPro())) palKey = sp; } catch (e) {}
const P = () => PALS[palKey];
function hsl(h, s, l) { const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; }

/* ---------- helpers ---------- */
const BAND = (f) => {
  const p = P();
  if (p.hue) return hsl((Math.log(Math.max(30, f) / 30) / Math.log(16000 / 30)) * 300 + t * 20 % 360, 0.9, 0.6);
  return f < 250 ? p.low : f < 4000 ? p.mid : p.high;
};
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
function logBins(n) {
  const out = new Float32Array(n); if (!A.f) return out;
  for (let i = 0; i < n; i++) {
    const f0 = 30 * Math.pow(16000 / 30, i / n), f1 = 30 * Math.pow(16000 / 30, (i + 1) / n);
    let s = 0, c = 0; for (let j = Math.floor(f0 / A.hz); j <= Math.ceil(f1 / A.hz) && j < A.f.length; j++) { s += A.f[j]; c++; }
    out[i] = c ? s / c / 255 : 0;
  }
  return out;
}
function fade(a) { g.globalCompositeOperation = 'source-over'; g.fillStyle = rgba(P().bg, a); g.fillRect(0, 0, W, H); }
function sprite(c) {
  const s = document.createElement('canvas'); s.width = s.height = 64; const x = s.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, rgba(c, 1)); gr.addColorStop(0.35, rgba(c, 0.45)); gr.addColorStop(1, rgba(c, 0));
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return s;
}
const mixc = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const deckCol = (i) => { const pl = P(); return pl.hue ? hsl((t * 40 + i * 180) % 360, 0.9, 0.62) : i === 0 ? pl.low.map((v, k) => Math.min(255, v + [70, 50, 60][k])) : pl.mid; };
const bandIdx = (f) => (f < 250 ? 0 : f < 4000 ? 1 : 2);
let SPR = [], SPRD = []; const SPRC = {};
function spriteSet(k) { if (!SPRC[k] || PALS[k].hue) { const pk = palKey; palKey = k; const p = P(); SPRC[k] = [[sprite(p.low), sprite(p.mid), sprite(p.high)], [sprite(deckCol(0)), sprite(deckCol(1))]]; palKey = pk; } return SPRC[k]; }
function makeSprites() { [SPR, SPRD] = spriteSet(palKey); }
makeSprites();

/* ---------- art helpers ---------- */
const PAPER = [242, 234, 220], R1 = Math.random, gauss = () => (R1() + R1() + R1() - 1.5) / 1.5;
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
const inkCol = (c) => (lum(c) > 190 ? mixc(c, P().low, 0.55) : c);           // light colours vanish on paper
const brighten = (c) => (lum(c) < 90 ? mixc(c, [255, 255, 255], 0.3) : c);   // dark colours vanish on a wall
function paperFade(a) { g.globalCompositeOperation = 'source-over'; g.fillStyle = rgba(PAPER, a); g.fillRect(0, 0, W, H); }
function deformPoly(pts, depth, amt) {
  let p = pts;
  for (let d = 0; d < depth; d++) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); o.push(a, [(a[0] + b[0]) / 2 + gauss() * len * amt, (a[1] + b[1]) / 2 + gauss() * len * amt]); } p = o; }
  return p;
}
function polyPath(p, cx, cy, s) { g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(cx + x * s, cy + y * s) : g.moveTo(cx + x * s, cy + y * s))); g.closePath(); }
/* Genre Match: genre -> art medium + colours */
const GL = X.GENRES || {};
const GENRE_ART = { house: ['glass', 'candy'], techno: ['club', 'dmix'], disco: ['glass', 'candy'], afro: ['oil', 'sunset'], trance: ['tunnel', 'aurora'], hiphop: ['graffiti', 'fire'],
  chill: ['contour', 'dmix'], dnb: ['glitch', 'neon'], reggaeton: ['graffiti', 'sunset'], lofi: ['ink', 'dmix'], trap: ['graffiti', 'neon'], dubstep: ['glitch', 'fire'],
  funk: ['oil', 'sunset'], ambient: ['contour', 'dmix'], garage: ['pixel', 'candy'] };
const FREE_ALT = { glass: 'watercolor', oil: 'graffiti' };
function genreOf(d) {
  if (!d.buffer) return null;
  if (d.genreFor === d.buffer && d.genre) return d.genre;
  d.genreFor = d.buffer;
  if (d.track && GENRE_ART[d.track.style]) d.genre = d.track.style;
  else { try { d.genre = X.know ? X.know.quickGenre(d.buffer, d.bpm) : 'house'; } catch (e) { d.genre = 'house'; } }
  return d.genre;
}
function artFor(i) {
  const gn = genreOf(decks[i]); if (!gn) return null;
  let [m, pal] = GENRE_ART[gn] || ['watercolor', 'dmix'];
  if (PRO_MODES.includes(m) && !isPro()) m = FREE_ALT[m] || 'watercolor';
  return { g: gn, m, pal };
}
function drawWith(m, pal, dt, ctx) {
  const pk = palKey, s1 = SPR, s2 = SPRD, g0 = g;
  palKey = pal; [SPR, SPRD] = spriteSet(pal); if (ctx) g = ctx;
  try { MODE[m].draw(dt); } finally { g = g0; palKey = pk; SPR = s1; SPRD = s2; }
}

/* ---------- loop visuals: shared colours that change every 4 bars ---------- */
const LOOP_COLS = [[[0, 0, 0], [232, 232, 232]], [[122, 22, 40], [246, 232, 210]], [[6, 10, 30], [255, 92, 170]], [[0, 0, 0], [190, 255, 60]], [[255, 120, 40], [20, 8, 6]], [[238, 236, 230], [14, 14, 18]], [[10, 30, 60], [110, 230, 255]], [[40, 0, 60], [255, 200, 70]]];
let CUS = null; // a visual the user described in words
const LOOPS = ['contour', 'tunnel', 'moire', 'swirl'];
const loopList = () => (CUS && CUS.cols ? CUS.cols : LOOP_COLS);
const LC = {
  i: 0, from: 0, k: 1, bars: 0, idle: 0,
  next() { if (CUS && CUS.still) return; const n = loopList().length; this.from = this.i % n; this.i = (this.i + 1) % n; this.k = 0; },
  reset() { this.i = 0; this.from = 0; this.k = 1; this.bars = 0; },
  beat(strong) { if (strong && ++this.bars % 4 === 0) this.next(); },
  cols(dt) {
    if (!A.on && (this.idle += dt) > 8) { this.idle = 0; this.next(); }
    this.k = Math.min(1, this.k + dt / (reduce ? 0.01 : 0.8));
    const L = loopList(), a = L[this.from % L.length], b = L[this.i % L.length], m = (x, y) => x.map((v, j) => Math.round(v + (y[j] - v) * this.k));
    return [m(a[0], b[0]), m(a[1], b[1])];
  },
};
const loopSpd = () => (reduce ? 0.25 : (0.6 + spd() * 0.25) * (CUS ? CUS.speed : 1));
const thick = () => (CUS ? CUS.thick : 1), dens = () => (CUS ? CUS.dens : 1);
function fillBg(c) { g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = rgba(c, 1); g.fillRect(0, 0, W, H); }
function lineStyle(c, w) { g.strokeStyle = rgba(c, 1); g.lineWidth = w * thick(); g.lineCap = 'round'; g.lineJoin = 'round'; }

/* ---------- styles ---------- */
const MODE = {
  spectrum: {
    peaks: new Float32Array(72),
    draw() {
      fade(0.55);
      if (B.pulse > 0.05) { g.fillStyle = rgba(P().hue ? [255, 255, 255] : P().mid, 0.06 * B.pulse); g.fillRect(0, 0, W, H); }
      const n = 72, v = logBins(n), bw = W / n, base = H * 0.72;
      for (let i = 0; i < n; i++) {
        const f = 30 * Math.pow(16000 / 30, i / n), h = v[i] * H * 0.62 * (1 + B.pulse * 0.12), x = i * bw;
        const gr = g.createLinearGradient(0, base - h, 0, base); gr.addColorStop(0, rgba(BAND(f), 0.95)); gr.addColorStop(1, rgba(P().hue ? BAND(f) : P().low, 0.85));
        g.fillStyle = gr; g.fillRect(x + bw * 0.15, base - h, bw * 0.7, h);
        g.fillStyle = rgba(BAND(f), 0.22); g.fillRect(x + bw * 0.15, base + 4, bw * 0.7, h * 0.35);
        this.peaks[i] = Math.max(this.peaks[i] - H * 0.006, h);
        g.fillStyle = rgba(P().high, 0.95); g.fillRect(x + bw * 0.15, base - this.peaks[i] - 4 * DPR, bw * 0.7, 2 * DPR);
      }
      g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(0, base, W, DPR);
    },
  },
  radial: {
    rot: 0,
    draw(dt) {
      fade(0.25);
      const n = 96, v = logBins(n), cx = W / 2, cy = H / 2, R = Math.min(W, H) * (0.16 + B.pulse * 0.025 + A.low * 0.05);
      this.rot += dt * 0.25 * spd() * (reduce ? 0 : 1);
      g.save(); g.translate(cx, cy); g.rotate(this.rot + B.phase * 0.05);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, f = 30 * Math.pow(16000 / 30, (i % (n / 2)) / (n / 2)), len = v[i % (n / 2)] * Math.min(W, H) * 0.32;
        g.strokeStyle = rgba(BAND(f), 0.9); g.lineWidth = Math.max(2, (Math.PI * 2 * R / n) * 0.6); g.lineCap = 'round';
        g.beginPath(); g.moveTo(Math.cos(a) * R, Math.sin(a) * R); g.lineTo(Math.cos(a) * (R + len), Math.sin(a) * (R + len)); g.stroke();
      }
      g.restore();
      const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.95); gr.addColorStop(0, rgba(P().high, 0.25 + B.pulse * 0.5)); gr.addColorStop(1, rgba(P().low, 0.6));
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 0.92, 0, 7); g.fill();
      if (B.bar > 0.02) { g.strokeStyle = rgba(P().high, 0.6 * B.bar); g.lineWidth = 2 * DPR; g.beginPath(); g.arc(cx, cy, R + (1 - B.bar) * Math.min(W, H) * 0.45, 0, 7); g.stroke(); }
    },
  },
  waves: {
    hist: [[], []],
    draw() {
      fade(0.45);
      const pl = P(), rows = [
        { d: decks[0], c: pl.hue ? hsl((t * 40) % 360, 0.9, 0.6) : pl.low.map((v, k) => Math.min(255, v + [70, 50, 60][k])), y: 0.27 },
        { d: decks[1], c: pl.hue ? hsl((t * 40 + 180) % 360, 0.9, 0.65) : pl.mid, y: 0.73 },
      ];
      const N = 260, step = W / (N - 1);
      rows.forEach(({ d, c, y }, r) => {
        const h = this.hist[r]; let pk = 0;
        if (d.td && d.playing) for (let i = 0; i < d.td.length; i++) pk = Math.max(pk, Math.abs(d.td[i]));
        h.push(Math.min(1, pk * 1.6)); if (h.length > N) h.shift();
        const n = h.length, mid = H * y, amp = H * 0.2 * (1 + B.pulse * 0.15), X0 = (j) => W - (n - 1 - j) * step;
        const gr = g.createLinearGradient(0, mid - amp, 0, mid + amp); gr.addColorStop(0, rgba(c, 0.05)); gr.addColorStop(0.5, rgba(c, 0.75)); gr.addColorStop(1, rgba(c, 0.05));
        g.fillStyle = gr; g.beginPath();
        for (let j = 0; j < n; j++) { const yy = mid - h[j] * amp; j ? g.lineTo(X0(j), yy) : g.moveTo(X0(j), yy); }
        for (let j = n - 1; j >= 0; j--) g.lineTo(X0(j), mid + h[j] * amp);
        g.closePath(); g.fill();
        g.strokeStyle = rgba(c, 0.95); g.lineWidth = 1.5 * DPR; g.beginPath();
        for (let j = 0; j < n; j++) { const yy = mid - h[j] * amp; j ? g.lineTo(X0(j), yy) : g.moveTo(X0(j), yy); } g.stroke();
      });
      if (tbuf && A.on) {
        let mx = 1e-4, i0 = 0; for (let i = 0; i < tbuf.length; i++) mx = Math.max(mx, Math.abs(tbuf[i]));
        for (let i = 1; i < tbuf.length / 2; i++) if (tbuf[i - 1] < 0 && tbuf[i] >= 0) { i0 = i; break; }
        const n = Math.min(1024, tbuf.length - i0), k = H * 0.11 * Math.min(8, 1 / mx);
        g.strokeStyle = rgba(pl.high, 0.85); g.lineWidth = 2 * DPR; g.beginPath();
        for (let i = 0; i < n; i++) { const x = i / (n - 1) * W, yy = H * 0.5 + tbuf[i0 + i] * k; i ? g.lineTo(x, yy) : g.moveTo(x, yy); }
        g.stroke();
      }
    },
  },
  water: {
    gw: 0, gh: 0, cur: null, prev: null, off: null, img: null,
    init() {
      this.gw = 192; this.gh = Math.max(60, Math.round(192 * H / W));
      this.cur = new Float32Array(this.gw * this.gh); this.prev = new Float32Array(this.gw * this.gh);
      this.off = document.createElement('canvas'); this.off.width = this.gw; this.off.height = this.gh;
      this.img = this.off.getContext('2d').createImageData(this.gw, this.gh);
    },
    drop(x, y, r, s) {
      const { gw, gh } = this;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        const xx = x + i, yy = y + j; if (xx < 1 || yy < 1 || xx >= gw - 1 || yy >= gh - 1) continue;
        const d = Math.hypot(i, j); if (d <= r) this.cur[yy * gw + xx] += s * (1 - d / r);
      }
    },
    beat(strong) { this.drop(Math.floor(this.gw * (0.2 + Math.random() * 0.6)), Math.floor(this.gh * (0.25 + Math.random() * 0.5)), strong ? 7 : 4, (strong ? 9 : 5) * (0.6 + A.low)); },
    draw() {
      if (!this.cur || this.off.height !== Math.max(60, Math.round(192 * H / W))) this.init();
      const { gw, gh } = this;
      if (A.on && Math.random() < A.high * 0.6) this.drop(1 + Math.floor(Math.random() * (gw - 2)), 1 + Math.floor(Math.random() * (gh - 2)), 1, 2.5 * A.high);
      for (let step = 0; step < 2; step++) {
        const c = this.cur, p = this.prev;
        for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) {
          const i = y * gw + x; p[i] = ((c[i - 1] + c[i + 1] + c[i - gw] + c[i + gw]) / 2 - p[i]) * 0.986;
        }
        this.prev = c; this.cur = p;
      }
      const c = this.cur, d = this.img.data, glow = 0.6 + A.mid * 0.8, pl = P(), L = pl.hue ? hsl((t * 25) % 360, 0.8, 0.35) : pl.low, M = pl.hue ? hsl((t * 25 + 120) % 360, 0.9, 0.55) : pl.mid, Hh = pl.high;
      for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) {
        const i = y * gw + x, sl = (c[i - 1] - c[i + 1]) + (c[i - gw] - c[i + gw]), lt = Math.max(-1, Math.min(1, sl * 0.6)), o = i * 4;
        const base = 0.35 + y / gh * 0.25;
        const l1 = Math.max(0, lt), l2 = l1 ** 1.5;
        d[o] = Math.min(255, (L[0] * 0.55 * base + M[0] * 0.55 * l1 + Hh[0] * 0.6 * l2) * glow);
        d[o + 1] = Math.min(255, (L[1] * 0.55 * base + M[1] * 0.55 * l1 + Hh[1] * 0.6 * l2) * glow);
        d[o + 2] = Math.min(255, (L[2] * 0.55 * base + M[2] * 0.55 * l1 + Hh[2] * 0.6 * l2) * glow); d[o + 3] = 255;
      }
      this.off.getContext('2d').putImageData(this.img, 0, 0);
      g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true; g.drawImage(this.off, 1, 1, gw - 2, gh - 2, 0, 0, W, H);
      if (B.pulse > 0.05) { g.fillStyle = rgba(P().high, 0.08 * B.pulse); g.fillRect(0, 0, W, H); }
    },
  },
  smoke: {
    ps: [],
    emit(n, burst) {
      for (let i = 0; i < n && this.ps.length < 900; i++) {
        const band = Math.random() < A.low / (A.low + A.mid + A.high + 1e-6) ? 0 : Math.random() < 0.7 ? 1 : 2;
        this.ps.push({ x: W * (0.5 + (Math.random() - 0.5) * (burst ? 0.5 : 0.25)), y: H * (0.95 + Math.random() * 0.05), vx: (Math.random() - 0.5) * DPR, vy: -(1 + Math.random() * 2 + (burst ? 3 : 0)) * DPR, life: 0, max: 2.5 + Math.random() * 3, s: (10 + Math.random() * 20) * DPR, b: band });
      }
    },
    beat(strong) { this.emit(strong ? 70 : 30, true); },
    draw(dt) {
      fade(0.12);
      if (A.on) this.emit(Math.round(2 + A.mid * 9 + A.low * 3), false);
      g.globalCompositeOperation = 'lighter';
      const sp = 0.6 + spd() * 0.6, tt = t * 0.4;
      this.ps = this.ps.filter((p) => {
        const ang = Math.sin(p.x * 0.0035 / DPR + tt) * Math.cos(p.y * 0.003 / DPR - tt * 0.8) * Math.PI;
        p.vx += Math.cos(ang) * 0.12 * DPR * sp; p.vy += Math.sin(ang) * 0.06 * DPR * sp - 0.02 * DPR;
        p.vx *= 0.985; p.vy *= 0.985; p.x += p.vx * sp; p.y += p.vy * sp; p.life += dt;
        const k = p.life / p.max; if (k >= 1 || p.y < -50) return false;
        const size = p.s * (1 + k * 3) * (1 + B.pulse * 0.25), alpha = Math.sin(Math.PI * k) * (0.06 + A.level * 0.1);
        g.globalAlpha = alpha; g.drawImage(SPR[p.b], p.x - size / 2, p.y - size / 2, size, size); return true;
      });
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    },
  },
  /* ===== Loops: hypnotic line patterns. Colours change every 4 bars. ===== */
  // Contour: thick lines that flow like a moving fingerprint. Bass swells the waves, soft bulges drift across
  // and push the lines apart, highs add a fine shiver, and each beat kicks them.
  contour: {
    kick: 0, seeds: null,
    beat(strong) { this.kick = strong ? 1 : 0.6; LC.beat(strong); },
    draw(dt) {
      const [bg, fg] = LC.cols(dt); fillBg(bg);
      if (!this.seeds) this.seeds = [...Array(4)].map(() => ({ a: R1() * 6.3, b: R1() * 6.3, sa: 0.07 + R1() * 0.08, sb: 0.05 + R1() * 0.07 }));
      const gap = 17 * DPR * dens(), n = Math.ceil(H / gap) + 6, step = 7 * DPR, tt = t * loopSpd();
      const amp = gap * (0.9 + A.low * 2.6 + this.kick * 0.9), fine = A.high * gap * 0.22, sc = 1 / (W + H);
      const blobs = this.seeds.map((q, i) => ({ x: W * (0.5 + 0.42 * Math.sin(tt * q.sa * 6 + q.a)), y: H * (0.5 + 0.42 * Math.cos(tt * q.sb * 6 + q.b)),
        r2: Math.pow(Math.min(W, H) * (0.16 + 0.05 * i + A.mid * 0.08), 2), k: (i % 2 ? -1 : 1) * gap * (2.2 + A.mid * 3) }));
      lineStyle(fg, gap * (0.46 + A.level * 0.08));
      for (let j = -3; j < n; j++) {
        const y0 = j * gap; g.beginPath();
        for (let x = -step, k = 0; x <= W + step; x += step, k++) {
          const u = x * sc * 9, v = y0 * sc * 9;
          let dy = amp * (Math.sin(u * 1.7 + tt * 0.9 + Math.sin(v * 2.3 - tt * 0.5) * 2.2) * 0.55 + Math.sin(v * 3.1 + u * 0.8 - tt * 0.7) * 0.45);
          for (const b of blobs) { const dx = x - b.x, dyb = y0 - b.y; dy += b.k * Math.exp(-(dx * dx + dyb * dyb) / b.r2) * Math.sin(dx * 0.012 / DPR + tt); }
          if (fine) dy += fine * Math.sin(x * 0.11 / DPR + tt * 9 + j);
          k ? g.lineTo(x, y0 + dy) : g.moveTo(x, y0 + dy);
        }
        g.stroke();
      }
      this.kick *= Math.pow(0.04, dt);
    },
  },
  // Tunnel: wobbly rings flow out from the centre towards you; the kick pushes the next ring out.
  tunnel: {
    z: 0, kick: 0,
    beat(strong) { this.kick = strong ? 1 : 0.6; LC.beat(strong); },
    draw(dt) {
      const [bg, fg] = LC.cols(dt); fillBg(bg);
      this.z += dt * loopSpd() * (0.35 + A.low * 0.6 + this.kick * 0.8);
      const cx = W / 2 + Math.sin(t * 0.31) * W * 0.06, cy = H / 2 + Math.cos(t * 0.23) * H * 0.06, maxR = Math.hypot(W, H) * 0.6, N = Math.round(22 / dens()), seg = 90;
      for (let i = N; i >= 0; i--) {
        const f = (i + (this.z % 1)) / N, r = Math.pow(f, 1.8) * maxR; if (r < 2) continue;
        lineStyle(fg, Math.max(1, r * 0.06 + 2 * DPR)); g.beginPath();
        for (let k = 0; k <= seg; k++) {
          const a = k / seg * 6.2832, w = 1 + 0.08 * Math.sin(a * 3 + t * 0.8 + i * 0.5) * (1 + A.mid * 2) + 0.03 * Math.sin(a * 11 - t * 3) * A.high * 3;
          const x = cx + Math.cos(a) * r * w, y = cy + Math.sin(a) * r * w * 0.92;
          k ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      }
      this.kick *= Math.pow(0.05, dt);
    },
  },
  // Moiré: two sets of rings drift over each other and make shimmering patterns that breathe with the bass.
  moire: {
    beat(strong) { LC.beat(strong); },
    draw(dt) {
      const [bg, fg] = LC.cols(dt); fillBg(bg);
      const tt = t * loopSpd(), gap = (13 + A.low * 6) * DPR * dens(), maxR = Math.hypot(W, H) * 0.75;
      const ctr = [[W * (0.5 + 0.22 * Math.sin(tt * 0.21)), H * (0.5 + 0.2 * Math.cos(tt * 0.17))], [W * (0.5 + 0.22 * Math.sin(tt * 0.19 + 2.4)), H * (0.5 + 0.2 * Math.cos(tt * 0.23 + 1.1))]];
      lineStyle(fg, gap * (0.42 + B.pulse * 0.12));
      ctr.forEach(([x, y], c) => {
        const off = ((tt * (c ? -9 : 9) * DPR) % gap + gap) % gap;
        g.globalAlpha = c ? 0.9 : 1;
        for (let r = off; r < maxR; r += gap) { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.stroke(); }
      });
      g.globalAlpha = 1;
    },
  },
  // Swirl: bands twist into a slow spiral; the mids tighten it, the beat gives it a turn.
  swirl: {
    rot: 0, kick: 0,
    beat(strong) { this.kick = strong ? 1 : 0.5; LC.beat(strong); },
    draw(dt) {
      const [bg, fg] = LC.cols(dt); fillBg(bg);
      this.rot += dt * loopSpd() * (0.25 + this.kick * 1.2); this.kick *= Math.pow(0.05, dt);
      const cx = W / 2, cy = H / 2, maxR = Math.hypot(W, H) * 0.6, arms = Math.max(3, Math.round(9 / dens())), twist = 3.2 + A.mid * 3 + Math.sin(t * 0.2) * 0.8;
      g.fillStyle = rgba(fg, 1);
      for (let k = 0; k < arms; k++) {
        const a0 = k / arms * 6.2832 + this.rot, wdt = 6.2832 / arms * Math.min(0.85, (0.46 + A.level * 0.1) * thick());
        g.beginPath();
        for (let r = 0; r <= maxR; r += 8 * DPR) { const a = a0 + twist * r / maxR + Math.sin(r * 0.01 / DPR - t) * 0.15 * (1 + A.low); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
        for (let r = maxR; r >= 0; r -= 8 * DPR) { const a = a0 + wdt + twist * r / maxR + Math.sin(r * 0.01 / DPR - t) * 0.15 * (1 + A.low); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
        g.closePath(); g.fill();
      }
    },
  },
  /* ===== Live art: the music painted in different media ===== */
  // Techno Club: a dark warehouse night. An LED wall plays the spectrum, laser fans sweep with the tempo,
  // haze glows with the bass, a strobe hits every fourth beat, and the crowd moves on the kick.
  club: {
    crowd: null, strobe: 0, beatN: 0, fan: 0,
    beat(strong) { this.beatN++; if (this.beatN % 4 === 0 || strong) this.strobe = reduce ? 0 : 1; this.fan = 1; },
    draw(dt) {
      const pl = P(), v = logBins(48);
      g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(4,3,5,0.6)'; g.fillRect(0, 0, W, H);
      // LED wall
      const cols = 48, rows = 14, cw = W / cols, wallH = H * 0.5, ch = wallH / rows;
      for (let i = 0; i < cols; i++) {
        const lit = Math.round(Math.min(1, v[i] * 1.25) * rows);
        for (let r = 0; r < rows; r++) {
          const on = r < lit, c = r > rows * 0.66 ? pl.high : r > rows * 0.33 ? pl.mid : pl.low;
          g.fillStyle = on ? rgba(c, 0.55 + B.pulse * 0.3) : 'rgba(255,255,255,0.035)';
          g.beginPath(); g.arc(i * cw + cw / 2, wallH - r * ch - ch / 2 + H * 0.04, Math.min(cw, ch) * 0.28, 0, 7); g.fill();
        }
      }
      // haze
      g.globalCompositeOperation = 'lighter';
      const hz = g.createRadialGradient(W / 2, H * 0.62, 0, W / 2, H * 0.62, W * 0.6); hz.addColorStop(0, rgba(pl.low, 0.1 + A.low * 0.22)); hz.addColorStop(1, rgba(pl.low, 0));
      g.fillStyle = hz; g.fillRect(0, 0, W, H);
      // lasers: three emitters, fans that sweep with the beat
      const sw = t * spd() * 0.55, em = [[W * 0.5, H * 0.02], [W * 0.08, H * 0.05], [W * 0.92, H * 0.05]], n = 7, amt = 0.25 + A.mid * 0.6 + this.fan * 0.3;
      em.forEach(([ex, ey], e) => {
        for (let i = 0; i < n; i++) {
          const a = Math.PI / 2 + (i - (n - 1) / 2) * (0.12 + 0.05 * Math.sin(sw * 0.7 + e)) + Math.sin(sw + e * 2.1) * 0.55, len = H * 1.25;
          const x2 = ex + Math.cos(a) * len, y2 = ey + Math.sin(a) * len, col = (i + e) % 3 === 0 ? [255, 250, 240] : pl.hue ? hsl((t * 40 + i * 30) % 360, 1, 0.55) : pl.low.map((q, j) => Math.min(255, q + [110, 10, 20][j]));
          const lg = g.createLinearGradient(ex, ey, x2, y2); lg.addColorStop(0, rgba(col, 0.75 * amt)); lg.addColorStop(1, rgba(col, 0));
          g.strokeStyle = lg; g.lineWidth = (1.2 + A.high * 2.5) * DPR; g.beginPath(); g.moveTo(ex, ey); g.lineTo(x2, y2); g.stroke();
        }
      });
      this.fan *= 0.9;
      g.globalCompositeOperation = 'source-over';
      // crowd
      if (!this.crowd || this.crowd.w !== W) { const c = []; for (let x = -20; x < W + 40 * DPR; x += (26 + R1() * 18) * DPR) c.push({ x, s: 0.75 + R1() * 0.5, ph: R1() * 6.3, up: R1() }); this.crowd = c; this.crowd.w = W; }
      const base = H * 1.02;
      g.fillStyle = '#050405';
      this.crowd.forEach((p) => {
        const bob = Math.abs(Math.sin(t * spd() * Math.PI + p.ph)) * 10 * DPR * (0.4 + A.low) + B.pulse * 6 * DPR, s = p.s * DPR, y = base - 120 * s - bob;
        g.beginPath(); g.arc(p.x, y, 14 * s, 0, 7); g.fill(); g.fillRect(p.x - 22 * s, y + 10 * s, 44 * s, 140 * s);
        if (p.up < 0.25 + A.level * 0.6) { const arm = (60 + 20 * Math.sin(t * 3 + p.ph)) * s; g.save(); g.lineWidth = 9 * s; g.lineCap = 'round'; g.strokeStyle = '#050405'; g.beginPath(); g.moveTo(p.x - 16 * s, y + 16 * s); g.lineTo(p.x - 26 * s, y - arm); g.moveTo(p.x + 16 * s, y + 16 * s); g.lineTo(p.x + 24 * s, y - arm * 0.9); g.stroke(); g.restore(); }
      });
      // strobe on every fourth beat (gentle, and off with reduced motion)
      if (this.strobe > 0.02) { g.fillStyle = `rgba(255,255,255,${(0.32 * this.strobe).toFixed(3)})`; g.fillRect(0, 0, W, H); this.strobe *= 0.55; }
    },
  },
  // Watercolor: soft washes bloom on every beat, bass makes big washes, highs flick paint.
  watercolor: {
    paper: true, blobs: [],
    beat(strong) { this.spawn(strong ? 1 : 0.6); },
    spawn(k) {
      if (this.blobs.length > 16) this.blobs.shift();
      const pl = P(), r = R1(), tot = A.low + A.mid + A.high + 1e-6, b = r < A.low / tot ? 0 : r < 0.75 ? 1 : 2;
      const col = pl.hue ? hsl(R1() * 360, 0.75, 0.5) : inkCol([pl.low, pl.mid, pl.high][b]);
      const R = Math.min(W, H) * (0.07 + (b ? A.mid : A.low) * 0.12 + k * 0.05), n = 10;
      const base = deformPoly([...Array(n)].map((_, i) => [Math.cos(i / n * 6.283), Math.sin(i / n * 6.283)]), 3, 0.32);
      this.blobs.push({ x: W * (0.08 + R1() * 0.84), y: H * (0.1 + R1() * 0.8), R, col, base, n: 0, max: 22 });
    },
    draw() {
      paperFade(0.008);
      if (A.on && R1() < 0.015 + A.mid * 0.04) this.spawn(0.3);
      for (const b of this.blobs) for (let k = 0; k < 2 && b.n < b.max; k++, b.n++) { g.fillStyle = rgba(b.col, 0.05); polyPath(deformPoly(b.base, 2, 0.28), b.x, b.y, b.R * (0.75 + 0.35 * b.n / b.max)); g.fill(); }
      if (A.on && R1() < A.high * 0.45) {
        const pl = P(), c = inkCol(pl.hue ? hsl(R1() * 360, 0.8, 0.5) : pl.mid), x = W * R1(), y = H * R1();
        for (let i = 0; i < 16; i++) { g.fillStyle = rgba(c, 0.55 * R1()); g.beginPath(); g.arc(x + gauss() * 40 * DPR, y + gauss() * 40 * DPR, R1() * 3 * DPR, 0, 7); g.fill(); }
      }
    },
  },
  // Ink: drops of ink hit wet paper on the beat and drift with the groove.
  ink: {
    paper: true, ps: [],
    beat(strong) { this.drop(strong ? 170 : 70); },
    drop(n) {
      const pl = P(), x = W * (0.15 + R1() * 0.7), y = H * (0.15 + R1() * 0.7), accent = R1() < 0.35;
      const col = accent ? inkCol(pl.hue ? hsl(R1() * 360, 0.8, 0.45) : pl.low) : [24, 18, 22];
      for (let i = 0; i < n && this.ps.length < 1500; i++) { const a = R1() * 6.283, sp = (0.4 + R1() * 2.4) * DPR * (1 + A.low * 2); this.ps.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 1.5 + R1() * 2.5, r: (1 + R1() * 3) * DPR, col }); }
    },
    draw(dt) {
      paperFade(0.012);
      if (A.on && R1() < A.mid * 0.07) this.drop(30);
      const tt = t * 0.5;
      this.ps = this.ps.filter((p) => {
        const ang = Math.sin(p.x * 0.004 / DPR + tt) * Math.cos(p.y * 0.004 / DPR - tt) * 3.14;
        p.vx = p.vx * 0.96 + Math.cos(ang) * 0.08 * DPR; p.vy = p.vy * 0.96 + Math.sin(ang) * 0.08 * DPR; p.x += p.vx; p.y += p.vy; p.life += dt;
        const k = p.life / p.max; if (k >= 1) return false;
        g.fillStyle = rgba(p.col, 0.12 * (1 - k)); g.beginPath(); g.arc(p.x, p.y, p.r * (1 + k * 2), 0, 7); g.fill(); return true;
      });
      if (A.on && A.high > 0.25 && R1() < 0.5) { g.strokeStyle = 'rgba(24,18,22,0.25)'; g.lineWidth = 0.7 * DPR; g.beginPath(); let x = W * R1(), y = H * R1(); g.moveTo(x, y); for (let i = 0; i < 8; i++) { x += gauss() * 30 * DPR; y += gauss() * 30 * DPR; g.lineTo(x, y); } g.stroke(); }
    },
  },
  // Oil paint (Pro): thick brush strokes follow the flow of the music; every kick paints a swirl.
  oil: {
    swirl: null,
    beat(strong) { this.swirl = { x: W * (0.2 + R1() * 0.6), y: H * (0.2 + R1() * 0.6), k: strong ? 1 : 0.6 }; },
    draw() {
      const pl = P(), v = logBins(32), tt = t * 0.25 * spd(); fade(0.022);
      const n = Math.round(3 + A.level * 30);
      for (let i = 0; i < n; i++) this.stroke(W * R1(), H * R1(), tt, v, null);
      const s = this.swirl; if (s && s.k > 0.05) { for (let i = 0; i < 26 * s.k; i++) { const a = R1() * 6.283, r = (0.03 + R1() * 0.2) * Math.min(W, H); this.stroke(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, tt, v, s); } s.k *= 0.85; }
    },
    stroke(x, y, tt, v, sw) {
      const fy = Math.max(0, Math.min(0.999, y / H)), idx = Math.floor((1 - fy) * 32), val = v[idx], f = 30 * Math.pow(16000 / 30, idx / 32);
      if (!sw && val < 0.1 && R1() > 0.15) return;
      const ang = sw ? Math.atan2(y - sw.y, x - sw.x) + Math.PI / 2 : (Math.sin(x * 0.003 / DPR + tt) + Math.cos(y * 0.003 / DPR - tt * 0.7)) * Math.PI;
      const len = (18 + val * 80) * DPR, w = (5 + val * 16) * DPR, c = mixc(BAND(f), R1() < 0.5 ? [0, 0, 0] : [255, 255, 255], R1() * 0.25);
      const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len, cx = x + Math.cos(ang + 0.5) * len * 0.6, cy = y + Math.sin(ang + 0.5) * len * 0.6;
      g.lineCap = 'round'; g.strokeStyle = rgba(c, 0.85); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(cx, cy, x2, y2); g.stroke();
      g.strokeStyle = rgba(mixc(c, [255, 255, 255], 0.45), 0.45); g.lineWidth = w * 0.25; g.beginPath(); g.moveTo(x - DPR, y - DPR); g.quadraticCurveTo(cx - DPR, cy - DPR, x2 - DPR, y2 - DPR); g.stroke();
    },
  },
  // Graffiti: spray paint bursts on a brick wall with drips; the melody writes a tag.
  graffiti: {
    wall: null, drips: [], queue: [], tag: { x: 0, y: 0, a: 0 },
    beat(strong) { this.queue.push([W * (0.1 + R1() * 0.8), H * (0.15 + R1() * 0.6), strong]); },
    makeWall() {
      const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
      x.fillStyle = '#1f1a19'; x.fillRect(0, 0, W, H);
      const bh = 26 * DPR, bw = 64 * DPR;
      for (let r = 0; r * bh < H; r++) for (let k = -1; k * bw < W; k++) { const sh = 34 + R1() * 14; x.fillStyle = `rgb(${sh + 16 | 0},${sh + 5 | 0},${sh | 0})`; x.fillRect(k * bw + (r % 2) * bw / 2 + 2 * DPR, r * bh + 2 * DPR, bw - 4 * DPR, bh - 4 * DPR); }
      this.wall = c;
    },
    spray(x, y, strong) {
      const pl = P(), r = R1(), b = r < 0.45 ? 0 : r < 0.8 ? 1 : 2, col = brighten(pl.hue ? hsl(R1() * 360, 0.9, 0.6) : [pl.low, pl.mid, pl.high][b]), R = (45 + A.low * 120 + (strong ? 50 : 0)) * DPR;
      const core = g.createRadialGradient(x, y, 0, x, y, R * 0.6); core.addColorStop(0, rgba(col, 0.9)); core.addColorStop(0.55, rgba(col, 0.55)); core.addColorStop(1, rgba(col, 0));
      g.fillStyle = core; g.beginPath(); g.arc(x, y, R * 0.6, 0, 7); g.fill();
      g.fillStyle = rgba(col, 0.55); for (let i = 0; i < 700; i++) { const a = R1() * 6.283, d = Math.abs(gauss()) * R; g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.6 * DPR, 1.6 * DPR); }
      for (let i = 0, n = 1 + (R1() * 4 | 0); i < n; i++) this.drips.push({ x: x + gauss() * R * 0.4, y: y + R * 0.2, len: 0, max: (40 + R1() * 170) * DPR, w: (2 + R1() * 3) * DPR, col });
    },
    draw() {
      if (!this.wall || this.wall.width !== W || this.wall.height !== H) { this.makeWall(); g.drawImage(this.wall, 0, 0); }
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 0.012; g.drawImage(this.wall, 0, 0); g.globalAlpha = 1;
      if (A.on && R1() < 0.01 + A.level * 0.05) this.queue.push([W * (0.1 + R1() * 0.8), H * (0.15 + R1() * 0.6), false]);
      this.queue.splice(0).forEach(([x, y, s]) => this.spray(x, y, s));
      g.lineCap = 'round';
      this.drips = this.drips.filter((d) => { g.strokeStyle = rgba(d.col, 0.85); g.lineWidth = d.w; g.beginPath(); g.moveTo(d.x, d.y + d.len); d.len += (0.6 + R1()) * 1.4 * DPR; g.lineTo(d.x, d.y + d.len); g.stroke(); return d.len < d.max; });
      const T = this.tag;
      if (A.on && A.mid > 0.2) {
        T.a += 0.05 * spd(); const x = W * (0.5 + 0.36 * Math.sin(T.a * 1.3)), y = H * (0.5 + 0.3 * Math.sin(T.a * 2.1 + 1)), pl = P();
        g.strokeStyle = rgba(brighten(pl.hue ? hsl((t * 60) % 360, 0.9, 0.6) : pl.mid), 0.85); g.lineWidth = (5 + A.mid * 12) * DPR;
        g.beginPath(); g.moveTo(T.x || x, T.y || y); g.lineTo(x, y); g.stroke(); T.x = x; T.y = y;
      } else T.x = 0;
      if (A.on && R1() < A.high * 0.4) { const pl = P(), c = brighten(pl.high), x = W * R1(), y = H * R1(); g.fillStyle = rgba(c, 0.8); for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(x + gauss() * 25 * DPR, y + gauss() * 25 * DPR, R1() * 3 * DPR, 0, 7); g.fill(); } }
    },
  },
  // Pixel: an 8-bit arcade equaliser, bass in the middle, with stars and scanlines.
  pixel: {
    off: null, x: null, peaks: null, stars: null,
    draw() {
      const cols = 80, rows = Math.max(24, Math.round(cols * H / W)), pl = P();
      if (!this.off || this.off.height !== rows) { this.off = document.createElement('canvas'); this.off.width = cols; this.off.height = rows; this.x = this.off.getContext('2d'); this.peaks = new Float32Array(cols); this.stars = [...Array(40)].map(() => ({ x: R1() * cols, y: R1() * rows * 0.6, s: R1() })); }
      const x = this.x, half = cols / 2, v = logBins(half), top = rows * 0.82;
      x.fillStyle = rgba(B.pulse > 0.85 ? mixc(pl.bg, pl.low, 0.5) : pl.bg, 1); x.fillRect(0, 0, cols, rows);
      for (const s of this.stars) { s.x -= (0.05 + s.s * 0.2) * spd(); if (s.x < 0) s.x += cols; x.fillStyle = `rgba(255,255,255,${(0.25 + 0.75 * s.s * (0.4 + A.high)).toFixed(2)})`; x.fillRect(s.x | 0, s.y | 0, 1, 1); }
      for (let i = 0; i < cols; i++) {
        const j = Math.min(half - 1, Math.abs(i - half + 0.5) | 0), val = v[j], h = Math.round(val * top * (1 + B.pulse * 0.08));
        const cl = pl.hue ? [hsl(i / cols * 300, 0.9, 0.45), hsl(i / cols * 300 + 30, 0.9, 0.6), hsl(i / cols * 300 + 60, 0.9, 0.8)] : [pl.low, pl.mid, pl.high];
        const t1 = Math.min(h, Math.round(top / 3)), t2 = Math.min(h, Math.round(top * 2 / 3));
        x.fillStyle = rgba(cl[0], 1); x.fillRect(i, rows - t1, 1, t1);
        if (h > t1) { x.fillStyle = rgba(cl[1], 1); x.fillRect(i, rows - t2, 1, t2 - t1); }
        if (h > t2) { x.fillStyle = rgba(cl[2], 1); x.fillRect(i, rows - h, 1, h - t2); }
        this.peaks[i] = Math.max(this.peaks[i] - 0.3, h); x.fillStyle = '#fff'; x.fillRect(i, rows - 2 - Math.round(this.peaks[i]), 1, 1);
      }
      g.imageSmoothingEnabled = false; g.drawImage(this.off, 0, 0, W, H); g.imageSmoothingEnabled = true;
      const cw = W / cols; g.fillStyle = 'rgba(0,0,0,0.28)'; for (let i = 1; i < cols; i++) g.fillRect(i * cw - DPR * 0.5, 0, DPR, H);
      g.fillStyle = 'rgba(0,0,0,0.2)'; for (let y = 0; y < H; y += 3 * DPR) g.fillRect(0, y, W, DPR);
    },
  },
  // Glitch: a live spectrogram waterfall that tears, splits and corrupts on the beat.
  glitch: {
    spec: null, sx: null, img: null,
    draw() {
      const SW = 160, SH = 64, pl = P();
      if (!this.spec) { this.spec = document.createElement('canvas'); this.spec.width = SW; this.spec.height = SH; this.sx = this.spec.getContext('2d'); this.sx.fillStyle = '#000'; this.sx.fillRect(0, 0, SW, SH); this.img = this.sx.createImageData(1, SH); }
      const sx = this.sx, v = logBins(SH), d = this.img.data;
      sx.drawImage(this.spec, -1, 0);   // the music scrolls from right to left: time across, pitch up
      for (let i = 0; i < SH; i++) { const c = BAND(30 * Math.pow(16000 / 30, i / SH)), k = Math.min(1, Math.pow(v[i] * 1.5, 1.4)), o = (SH - 1 - i) * 4; d[o] = c[0] * k; d[o + 1] = c[1] * k; d[o + 2] = c[2] * k; d[o + 3] = 255; }
      sx.putImageData(this.img, SW - 1, 0);
      g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false; g.drawImage(this.spec, 0, 0, W, H);
      const sh = (2 + B.pulse * 14 + A.high * 8) * DPR;
      g.globalCompositeOperation = 'difference'; g.globalAlpha = 0.55; g.drawImage(this.spec, sh, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = true;
      const amt = B.pulse * B.pulse;
      if (amt > 0.15) { const c = g.canvas; for (let k = 0; k < 4 + amt * 10; k++) { const y = R1() * H, h = (4 + R1() * 40) * DPR, dx = gauss() * amt * 80 * DPR; g.drawImage(c, 0, y, W, h, dx, y, W, h); } }
      if (A.high > 0.3 && R1() < 0.5) { g.fillStyle = rgba(R1() < 0.5 ? pl.high : pl.mid, 0.6); g.fillRect(W * R1(), H * R1(), (10 + R1() * 120) * DPR, (2 + R1() * 10) * DPR); }
      g.fillStyle = 'rgba(0,0,0,0.18)'; for (let y = 0; y < H; y += 4 * DPR) g.fillRect(0, y, W, DPR);
    },
  },
  // Stained glass (Pro): a mosaic window; bass lights the centre panes, highs the outer ones.
  glass: {
    map: null, lead: null, seeds: null, off: null, img: null, cw: 0, ch: 0,
    init() {
      const cw = 420, ch = Math.max(140, Math.round(420 * H / W)), n = 110, cx = cw / 2, cy = ch * 0.55;
      const seeds = [...Array(n)].map(() => ({ x: R1() * cw, y: R1() * ch, j: 0.75 + R1() * 0.5, v: 0 }));
      seeds.forEach((s) => { s.d = Math.hypot((s.x - cx) / cw, (s.y - cy) / ch); }); seeds.sort((a, b) => a.d - b.d); seeds.forEach((s, i) => { s.f = 30 * Math.pow(16000 / 30, i / n); });
      const map = new Int16Array(cw * ch), lead = new Uint8Array(cw * ch);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { let best = 0, bd = 1e9; for (let i = 0; i < n; i++) { const dx = seeds[i].x - x, dy = seeds[i].y - y, dd = dx * dx + dy * dy; if (dd < bd) { bd = dd; best = i; } } map[y * cw + x] = best; }
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const i = y * cw + x, m = map[i]; if ((x < cw - 1 && map[i + 1] !== m) || (y < ch - 1 && map[i + cw] !== m) || x === 0 || y === 0 || x === cw - 1 || y === ch - 1) lead[i] = 1; }
      this.off = document.createElement('canvas'); this.off.width = cw; this.off.height = ch;
      Object.assign(this, { map, lead, seeds, cw, ch, img: this.off.getContext('2d').createImageData(cw, ch) });
    },
    draw() {
      if (!this.map || this.ch !== Math.max(140, Math.round(420 * H / W))) this.init();
      const cols = this.seeds.map((s) => {
        let val = 0; if (A.f) { const j = Math.max(1, Math.round(s.f / A.hz)); val = (A.f[j] + (A.f[j + 1] || 0)) / 510; }
        s.v = s.v * 0.55 + val * 0.45; const k = (0.28 + 1.25 * s.v + B.pulse * 0.1) * s.j, c = BAND(s.f);
        return [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
      });
      const d = this.img.data, map = this.map, lead = this.lead;
      for (let i = 0; i < map.length; i++) { const o = i * 4; if (lead[i]) { d[o] = 16; d[o + 1] = 11; d[o + 2] = 10; } else { const c = cols[map[i]]; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; } d[o + 3] = 255; }
      this.off.getContext('2d').putImageData(this.img, 0, 0);
      g.globalCompositeOperation = 'source-over'; g.drawImage(this.off, 0, 0, W, H);
      if (B.bar > 0.05) { const gr = g.createRadialGradient(W / 2, -H * 0.2, 0, W / 2, -H * 0.2, H * 1.2); gr.addColorStop(0, `rgba(255,245,225,${0.25 * B.bar})`); gr.addColorStop(1, 'rgba(255,245,225,0)'); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
    },
  },
  // Genre Match: each song gets the art medium and colours of its genre;
  // the crossfader blends the two artworks, so mixing two genres mixes two art styles.
  genre: {
    cv: [null, null], cx: [null, null], slot: [null, null], single: null, cur: [], info: '',
    beat(strong) { this.cur.forEach((m) => MODE[m].beat && MODE[m].beat(strong)); },
    prep(i, m) {
      if (!this.cv[i] || this.cv[i].width !== W || this.cv[i].height !== H) { this.cv[i] = document.createElement('canvas'); this.cv[i].width = W; this.cv[i].height = H; this.cx[i] = this.cv[i].getContext('2d'); this.slot[i] = null; }
      if (this.slot[i] !== m) { this.slot[i] = m; this.cx[i].fillStyle = rgba(MODE[m].paper ? PAPER : P().bg, 1); this.cx[i].fillRect(0, 0, W, H); }
    },
    draw(dt) {
      const arts = [0, 1].map((i) => artFor(i)), on = [0, 1].filter((i) => decks[i].playing);
      const label = (i) => (arts[i] ? `${String.fromCharCode(65 + i)}: ${GL[arts[i].g] || arts[i].g} → ${NAMES[arts[i].m]}` : '');
      if (on.length === 2 && arts[0].m !== arts[1].m) {
        this.cur = [arts[0].m, arts[1].m]; this.single = null;
        [0, 1].forEach((i) => { this.prep(i, arts[i].m); drawWith(arts[i].m, arts[i].pal, dt, this.cx[i]); });
        // the two artworks meet at the crossfader: A on the left, B sweeps in from the right with a soft seam
        const w = Math.max(0, Math.min(1, DK[1].w)), split = W * (1 - w), fw = W * 0.14;
        if (!this.mk || this.mk.width !== W || this.mk.height !== H) { this.mk = document.createElement('canvas'); this.mk.width = W; this.mk.height = H; this.mkx = this.mk.getContext('2d'); }
        const m = this.mkx; m.globalCompositeOperation = 'copy'; m.drawImage(this.cv[1], 0, 0); m.globalCompositeOperation = 'destination-in';
        const gr = m.createLinearGradient(split - fw, 0, split + fw, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); m.fillStyle = gr; m.fillRect(0, 0, W, H); m.globalCompositeOperation = 'source-over';
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(this.cv[0], 0, 0); g.drawImage(this.mk, 0, 0);
        if (w > 0.03 && w < 0.97) { const sg = g.createLinearGradient(split - 30 * DPR, 0, split + 30 * DPR, 0); sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(0.5, `rgba(255,248,235,${0.12 + B.pulse * 0.3})`); sg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sg; g.fillRect(split - 30 * DPR, 0, 60 * DPR, H); }
        this.info = `Genre Match · ${label(0)} × ${label(1)}`;
        return;
      }
      const i = on.length ? (on.length === 2 ? (DK[0].w >= DK[1].w ? 0 : 1) : on[0]) : decks[0].buffer ? 0 : decks[1].buffer ? 1 : -1;
      const a = i >= 0 ? arts[i] : { m: 'watercolor', pal: 'dmix', g: null };
      if (this.single !== a.m) { this.single = a.m; g.fillStyle = rgba(MODE[a.m].paper ? PAPER : P().bg, 1); g.fillRect(0, 0, W, H); }
      this.cur = [a.m]; drawWith(a.m, a.pal, dt, null);
      this.info = i >= 0 ? `Genre Match · ${label(i)}` : 'Genre Match · play a song and its genre picks the art';
    },
  },
  /* ===== Signature visuals (D·MIX Pro) ===== */
  // Vinyl: the two songs as two records. Grooves light up with each song's own sound,
  // the louder side of the crossfader grows, and the music flows from one record to the other.
  vinyl: {
    rot: [0, 0], flow: [],
    draw(dt) {
      fade(0.42);
      const pl = P(), x = X.xf(), R0 = Math.min(W * 0.19, H * 0.38), cy = H * 0.52;
      const C = [W * 0.28, W * 0.72], both = decks[0].playing && decks[1].playing, mixAmt = 1 - Math.abs(x - 0.5) * 2;
      // music flowing between the records (towards the side you are blending into)
      if (A.on) {
        const n = both ? Math.round(1 + mixAmt * 6 + A.level * 4) : Math.round(A.level * 3);
        for (let i = 0; i < n && this.flow.length < 500; i++) {
          const r = Math.random(), b = r < A.low / (A.low + A.mid + A.high + 1e-6) ? 0 : r < 0.75 ? 1 : 2;
          this.flow.push({ u: 0, side: Math.random() < 0.5 ? -1 : 1, off: Math.random(), sp: 0.25 + Math.random() * 0.35, b, s: (4 + Math.random() * 8) * DPR });
        }
      }
      decks.forEach((d, i) => {
        const k = DK[i], w = k.w, cx = C[i], col = deckCol(i), R = R0 * (0.8 + 0.2 * w) * (1 + B.pulse * 0.025 * w);
        this.rot[i] += dt * (d.playing ? 0.555 * Math.PI * 2 * X.eff(d) : 0) * (reduce ? 0.3 : 1);
        const glow = g.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.45);
        glow.addColorStop(0, rgba(col, 0.12 + 0.4 * k.lvl * w)); glow.addColorStop(1, rgba(col, 0));
        g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, R * 1.45, 0, 7); g.fill();
        g.fillStyle = '#0a0808'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
        const rings = 24, r0 = R * 0.36, r1 = R * 0.96, lw = (r1 - r0) / rings;
        for (let j = 0; j < rings; j++) {
          const f = 30 * Math.pow(16000 / 30, 1 - j / rings), v = binAt(k, f);
          g.strokeStyle = rgba(BAND(f), 0.07 + v * 0.9 * (0.35 + 0.65 * w)); g.lineWidth = lw * 0.55;
          g.beginPath(); g.arc(cx, cy, r0 + (j + 0.5) * lw, 0, 7); g.stroke();
        }
        g.save(); g.translate(cx, cy); g.rotate(this.rot[i]);
        for (const s of [0, Math.PI]) {
          const sh = g.createRadialGradient(0, 0, r0, 0, 0, R); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.6, 'rgba(255,255,255,0.07)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = sh; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, s - 0.25, s + 0.25); g.closePath(); g.fill();
        }
        const lab = g.createRadialGradient(0, 0, 0, 0, 0, r0 * 0.92); lab.addColorStop(0, rgba(mixc(col, [255, 255, 255], 0.25), 1)); lab.addColorStop(1, rgba(col, 1));
        g.fillStyle = lab; g.beginPath(); g.arc(0, 0, r0 * 0.92, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(r0 * 0.6, 0, 2.2 * DPR, 0, 7); g.fill();
        g.restore();
        g.fillStyle = '#0a0808'; g.beginPath(); g.arc(cx, cy, 3 * DPR, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.92)'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `700 ${Math.round(r0 * 0.42)}px Inter, system-ui, sans-serif`; g.fillText(d.k.toUpperCase(), cx, cy - r0 * 0.3);
        g.font = `600 ${Math.round(r0 * 0.2)}px Inter, system-ui, sans-serif`; g.fillText(d.bpm ? (d.bpm * X.eff(d)).toFixed(0) + ' BPM' : '', cx, cy + r0 * 0.36);
        const prog = d.buffer ? Math.min(1, X.pos(d) / d.buffer.duration) : 0;
        g.strokeStyle = rgba(pl.high, 0.75); g.lineWidth = 2.5 * DPR; g.beginPath(); g.arc(cx, cy, R * 1.07, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); g.stroke();
        // tone arm: the needle moves inwards as the song plays
        const px = cx + R * 1.02, py = cy - R * 1.0, nr = R * (0.94 - 0.52 * prog), na = -0.2 * Math.PI, nx = cx + Math.cos(na) * nr, ny = cy + Math.sin(na) * nr;
        g.strokeStyle = 'rgba(201,166,107,0.95)'; g.lineWidth = 3.5 * DPR; g.lineCap = 'round'; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
        g.fillStyle = 'rgba(201,166,107,1)'; g.beginPath(); g.arc(px, py, 7 * DPR, 0, 7); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(nx - 3 * DPR, ny - 3 * DPR, 6 * DPR, 6 * DPR);
      });
      const dir = x >= 0.5 ? 1 : -1, a = dir > 0 ? 0 : 1, bI = 1 - a;
      g.globalCompositeOperation = 'lighter';
      this.flow = this.flow.filter((p) => {
        p.u += dt * p.sp * spd(); if (p.u >= 1) return false;
        const sx = C[a] + R0 * 0.3 * dir, ex = C[bI] - R0 * 0.3 * dir, xx = sx + (ex - sx) * p.u;
        const yy = cy + p.side * Math.sin(Math.PI * p.u) * H * (0.12 + p.off * 0.16) + Math.sin(p.u * 12 + t * 4 + p.off * 6) * 6 * DPR;
        const sz = p.s * (1 + B.pulse * 0.4) * Math.sin(Math.PI * p.u);
        g.globalAlpha = 0.75 * Math.sin(Math.PI * p.u); g.drawImage(SPR[p.b], xx - sz / 2, yy - sz / 2, sz, sz); return true;
      });
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    },
  },
  // Blend DNA: one strand per song, twisting at the BPM. Each strand's height is that song's loudness,
  // and every rung lights up with the frequency it stands for. Mid-blend, both strands are equal.
  dna: {
    rot: 0, amp: [0, 0],
    draw(dt) {
      fade(0.34);
      const N = Math.max(48, Math.round(W / (16 * DPR))), cy = H * 0.5, v = logBins(N);
      this.rot += dt * spd() * 1.5 * (reduce ? 0.2 : 1);
      for (let i = 0; i < 2; i++) { const k = DK[i], tg = H * 0.3 * (0.14 + 0.86 * Math.min(1, k.lvl * 1.4)) * (0.3 + 0.7 * k.w) * (1 + B.pulse * 0.12); this.amp[i] += (tg - this.amp[i]) * 0.15; }
      const cA = deckCol(0), cB = deckCol(1), pts = [];
      for (let j = 0; j < N; j++) {
        const ph = j * 0.24 + this.rot, s = Math.sin(ph), c = Math.cos(ph);
        pts.push({ x: (j + 0.5) / N * W, yA: cy + s * this.amp[0], yB: cy - s * this.amp[1], zA: c, v: v[j], f: 30 * Math.pow(16000 / 30, j / N) });
      }
      for (let j = 0; j < N; j += 2) {
        const p = pts[j], gr = g.createLinearGradient(p.x, p.yA, p.x, p.yB);
        gr.addColorStop(0, rgba(cA, 0.2 + p.v * 0.6)); gr.addColorStop(0.5, rgba(BAND(p.f), 0.25 + p.v * 0.75)); gr.addColorStop(1, rgba(cB, 0.2 + p.v * 0.6));
        g.strokeStyle = gr; g.lineWidth = (1.5 + p.v * 4) * DPR; g.beginPath(); g.moveTo(p.x, p.yA); g.lineTo(p.x, p.yB); g.stroke();
      }
      g.globalCompositeOperation = 'lighter';
      [[0, 'yA', 1], [1, 'yB', -1]].forEach(([i, key, sg]) => {
        g.strokeStyle = rgba(i ? cB : cA, 0.45); g.lineWidth = 2 * DPR; g.beginPath();
        pts.forEach((p, j) => (j ? g.lineTo(p.x, p[key]) : g.moveTo(p.x, p[key]))); g.stroke();
        pts.forEach((p) => { const z = (p.zA * sg + 1) / 2, sz = (8 + z * 18) * DPR * (1 + B.pulse * 0.35) * (0.6 + DK[i].w * 0.6); g.globalAlpha = 0.25 + z * 0.75; g.drawImage(SPRD[i], p.x - sz / 2, p[key] - sz / 2, sz, sz); });
      });
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.font = `700 ${Math.round(13 * DPR)}px Inter, system-ui, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillStyle = rgba(cA, 0.95); g.fillText('A', 10 * DPR, pts[0].yA); g.fillStyle = rgba(cB, 0.95); g.fillText('B', 10 * DPR, pts[0].yB);
    },
  },
  // Skyline: the D·MIX logo comes alive. A peaked histogram city, bass in the centre, highs at the edges,
  // under a retro sun that pulses with the kick and a reflection that ripples on the water.
  skyline: {
    stars: null, peaks: null,
    draw() {
      const pl = P(), hz = H * 0.64, n = 45, c = (n - 1) / 2;
      if (!this.stars) this.stars = [...Array(140)].map(() => ({ x: Math.random(), y: Math.random() * 0.5, p: Math.random() * 6.3 }));
      if (!this.peaks) this.peaks = new Float32Array(n);
      g.save(); g.translate(0, B.bar * 3 * DPR);
      const lowC = pl.hue ? hsl((t * 20) % 360, 0.7, 0.35) : pl.low, midC = pl.hue ? hsl((t * 20 + 60) % 360, 0.9, 0.6) : pl.mid;
      const sky = g.createLinearGradient(0, 0, 0, hz); sky.addColorStop(0, rgba(pl.bg, 1)); sky.addColorStop(1, rgba(mixc(pl.bg, lowC, 0.6), 1));
      g.fillStyle = sky; g.fillRect(0, -10 * DPR, W, hz + 10 * DPR);
      for (const s of this.stars) { g.fillStyle = `rgba(255,255,255,${(0.1 + 0.7 * Math.max(0, Math.sin(t * 3 + s.p)) * (0.25 + A.high)).toFixed(3)})`; g.fillRect(s.x * W, s.y * H, 1.6 * DPR, 1.6 * DPR); }
      const sr = Math.min(W, H) * 0.2 * (1 + B.pulse * 0.05 + A.low * 0.08), sx = W / 2, sy = hz - sr * 0.35;
      const sun = g.createLinearGradient(0, sy - sr, 0, sy + sr); sun.addColorStop(0, rgba(pl.high, 0.95)); sun.addColorStop(1, rgba(midC, 0.95));
      g.fillStyle = sun; g.beginPath(); g.arc(sx, sy, sr, 0, 7); g.fill();
      g.fillStyle = rgba(mixc(pl.bg, lowC, 0.45), 1);
      for (let k = 0; k < 6; k++) { const yy = sy + sr * 0.05 + k * sr * 0.17, hh = (1.5 + k * 1.6) * DPR; g.fillRect(sx - sr, yy - ((t * 18 * spd()) % (sr * 0.17)), sr * 2, hh); }
      const bw = W / n;
      for (let i = 0; i < n; i++) {
        const dist = Math.abs(i - c) / c, f = 30 * Math.pow(16000 / 30, dist);
        let vb = 0; if (A.f) { const j = Math.max(1, Math.round(f / A.hz)); vb = (A.f[j] + (A.f[j + 1] || 0)) / 510; }
        const env = 0.18 + 0.82 * Math.exp(-(((i - c) / (n / 4.4)) ** 2));
        const h = hz * 0.82 * env * (0.2 + 0.8 * vb) * (1 + B.pulse * 0.05), x = i * bw + bw * 0.14, w = bw * 0.72;
        this.peaks[i] = Math.max(this.peaks[i] - H * 0.004, h);
        const gr = g.createLinearGradient(0, hz - h, 0, hz); gr.addColorStop(0, rgba(BAND(f), 0.98)); gr.addColorStop(1, rgba(mixc(lowC, [0, 0, 0], 0.4), 0.98));
        g.fillStyle = gr; g.fillRect(x, hz - h, w, h);
        g.fillStyle = rgba(pl.high, 0.9); g.fillRect(x, hz - this.peaks[i] - 3 * DPR, w, 2 * DPR);
        const step = 5 * DPR;
        for (let y = 0; y < h * 0.55; y += step) { const dx = Math.sin(y * 0.08 / DPR + t * 4) * 2.5 * DPR * (y / (h * 0.55)); g.fillStyle = rgba(BAND(f), 0.3 * (1 - y / (h * 0.55))); g.fillRect(x + dx, hz + y + 2 * DPR, w, step * 0.6); }
      }
      const wat = g.createLinearGradient(0, hz, 0, H); wat.addColorStop(0, rgba(pl.bg, 0.1)); wat.addColorStop(1, rgba(pl.bg, 0.85));
      g.fillStyle = wat; g.fillRect(0, hz, W, H - hz + 10 * DPR);
      g.fillStyle = rgba(pl.high, 0.35 + B.pulse * 0.3); g.fillRect(0, hz, W, 1.5 * DPR);
      g.restore();
    },
  },
  // Kaleido: the spectrum folded into a mirrored kaleidoscope that turns with the tempo.
  kaleido: {
    rot: 0,
    draw(dt) {
      fade(0.2);
      const cx = W / 2, cy = H / 2, S = Math.hypot(W, H) / 2, n = 10, wedge = Math.PI * 2 / n, M = 28, v = logBins(M), pl = P();
      this.rot += dt * 0.16 * spd() * (reduce ? 0.2 : 1);
      g.globalCompositeOperation = 'lighter';
      for (let s = 0; s < n; s++) {
        g.save(); g.translate(cx, cy); g.rotate(this.rot + s * wedge); if (s % 2) g.scale(1, -1);
        g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, S, -0.01, wedge + 0.01); g.closePath(); g.clip();
        let px = 0, py = 0;
        for (let i = 0; i < M; i++) {
          const f = 30 * Math.pow(16000 / 30, i / M), val = v[i], r = (0.05 + (i / M) * 0.95) * S * 0.78 * (1 + B.pulse * 0.06);
          const a = wedge * (0.5 + 0.42 * Math.sin(t * spd() * 0.9 + i * 0.7)), x = Math.cos(a) * r, y = Math.sin(a) * r, sz = (4 * DPR + val * S * 0.045) * (1 + B.pulse * 0.3);
          g.globalAlpha = 0.12 + val * 0.6; g.drawImage(SPR[bandIdx(f)], x - sz / 2, y - sz / 2, sz, sz);
          if (i) { g.strokeStyle = rgba(BAND(f), 0.12 + val * 0.4); g.lineWidth = DPR; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); }
          px = x; py = y;
        }
        g.restore();
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      const R = Math.min(W, H) * (0.05 + A.low * 0.05 + B.pulse * 0.02), jw = g.createRadialGradient(cx, cy, 0, cx, cy, R);
      jw.addColorStop(0, rgba(pl.high, 0.95)); jw.addColorStop(1, rgba(pl.low, 0)); g.fillStyle = jw; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
    },
  },
};

/* ---------- HUD + loop ---------- */
function hud() {
  const x = X.xf(), dots = $('vis-beat').children;
  for (let i = 0; i < 4; i++) { dots[i].classList.toggle('on', B.beat === i && B.pulse > 0.25); dots[i].classList.toggle('one', i === 0); }
  $('vis-xf').style.left = (x * 100).toFixed(1) + '%';
  const deckTxt = (d) => (d.buffer ? `<b>${X.esc(d.name)}</b>${d.bpm ? (d.bpm * X.eff(d)).toFixed(0) + ' BPM' : ''}${d.playing ? '' : ' · paused'}` : '');
  const a = deckTxt(decks[0]), b = deckTxt(decks[1]);
  if ($('vis-a').innerHTML !== a) $('vis-a').innerHTML = a;
  if ($('vis-b').innerHTML !== b) $('vis-b').innerHTML = b;
  const L = lead(), txt = mode === 'genre' ? MODE.genre.info : L ? `Following Deck ${L.k.toUpperCase()} · ${B.bpm.toFixed(0)} BPM · blend ${Math.round((1 - x) * 100)}% A / ${Math.round(x * 100)}% B` : 'Play a song to start the visuals';
  if ($('vis-now').textContent !== txt) $('vis-now').textContent = txt;
}
/* drop shockwave + the free-plan watermark */
function overlay() {
  if (B.drop > 0.02) {
    const pl = P(), r = (1 - B.drop) * Math.hypot(W, H) * 0.6;
    g.fillStyle = rgba(pl.high, 0.18 * B.drop * B.drop); g.fillRect(0, 0, W, H);
    g.strokeStyle = rgba(pl.high, 0.8 * B.drop); g.lineWidth = 6 * DPR * B.drop; g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.stroke();
    B.drop *= 0.95;
  }
  if (isPro()) return;
  const s = DPR, x0 = W - 128 * s, y0 = H - 66 * s, hs = [5, 9, 14, 20, 14, 9, 5];
  g.globalAlpha = 0.55; g.fillStyle = '#fff';
  hs.forEach((h, i) => g.fillRect(x0 + i * 4 * s, y0 - h * s, 2.6 * s, h * s));
  g.font = `600 ${Math.round(11 * s)}px Inter, system-ui, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillText('Made with D·MIX', x0 + 32 * s, y0 - 3 * s); g.globalAlpha = 1;
}
/* Pro styles: a 20-second preview, then a soft lock with a free-trial offer */
let previewEnd = 0;
function gate() {
  const chip = $('vis-chip'), lock = $('vis-lock'); if (!chip) return;
  const need = PRO_MODES.includes(mode) && !isPro();
  const left = need ? Math.ceil((previewEnd - performance.now()) / 1000) : 0;
  const showChip = need && left > 0, locked = need && left <= 0;
  if (chip.hidden === showChip) chip.hidden = !showChip;
  if (showChip) { const txt = `✦ Pro preview · ${left}s`; if (chip.textContent !== txt) chip.textContent = txt; }
  if (lock.hidden === locked) { lock.hidden = !locked; stage.classList.toggle('locked', locked); }
}
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 1.5);
  const w = Math.round(stage.clientWidth * DPR), h = Math.round(stage.clientHeight * DPR);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; W = w; H = h; g.fillStyle = '#07040a'; g.fillRect(0, 0, W, H); if (MODE.water.cur) MODE.water.init(); }
}
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
  if (visible || document.fullscreenElement === stage) {
    resize(); if (W && H) { readAudio(); readDecks(); readBeat(); MODE[mode].draw(dt); overlay(); hud(); gate();
      // dark deck labels where the art is light paper (A sits on the left, B on the right)
      const pp = mode === 'genre' ? MODE.genre.cur.map((m) => !!MODE[m].paper) : [!!MODE[mode].paper], two = pp.length === 2, w = DK[1].w;
      stage.classList.toggle('paper-a', two ? w < 0.85 && pp[0] : pp[0]); stage.classList.toggle('paper-b', two ? (w > 0.15 ? pp[1] : pp[0]) : pp[0]); }
  }
  requestAnimationFrame(loop);
}
function setPal(k, auto) {
  if (PALS[k] && PALS[k].pro && !isPro()) { if (!auto && X.upsell) X.upsell('palettes'); return; }
  if (k === 'cycle') { cycle = true; } else { palKey = k; if (!auto) cycle = false; }
  try { localStorage.setItem('dmix-vis-pal', cycle ? 'cycle' : palKey); } catch (e) {}
  makeSprites();
  document.querySelectorAll('#vis-pals button').forEach((b) => b.setAttribute('aria-pressed', String(cycle ? b.dataset.pal === 'cycle' : b.dataset.pal === palKey)));
  stage.style.background = rgba(P().bg, 1);
  const pl = P(), lg = pl.hue ? { low: hsl(0, 0.9, 0.6), mid: hsl(120, 0.9, 0.55), high: hsl(240, 0.9, 0.65) } : pl;
  document.querySelectorAll('#vis-legend [data-band]').forEach((i) => { i.style.background = rgba(lg[i.dataset.band], 1); });
}
$('vis-pals').innerHTML = PAL_KEYS.map((k) => { const p = PALS[k], sw = p.hue ? 'linear-gradient(90deg,#ff2846,#ffd23c,#3cdc78,#3cc8ff,#5a78ff,#c85aff)' : `linear-gradient(90deg,${rgba(p.low, 1)},${rgba(p.mid, 1)},${rgba(p.high, 1)})`; return `<button type="button" data-pal="${k}" aria-pressed="false"><i style="background:${sw}"></i>${p.name}${p.pro ? ' <b class="pro-tag">PRO</b>' : ''}</button>`; }).join('')
  + '<button type="button" data-pal="cycle" aria-pressed="false"><i class="cyc"></i>Cycle</button>';
document.querySelectorAll('#vis-pals button').forEach((b) => b.addEventListener('click', () => setPal(b.dataset.pal)));
setPal(cycle ? 'cycle' : palKey);
function setMode(m, keep) {
  if (!keep && CUS) { CUS = null; LC.reset(); renderMine(); }
  if (PRO_MODES.includes(m) && !isPro()) {
    previewEnd = previewUsed[m] ? 0 : performance.now() + PREVIEW_MS; previewUsed[m] = true;
    $('vl-h').textContent = `Keep watching ${NAMES[m]} with Pro`;
    if (!previewEnd) X.status(`${NAMES[m]} is a Pro style. Your preview has been used.`);
  }
  mode = m; try { localStorage.setItem('dmix-vis', m); } catch (e) {}
  document.querySelectorAll('#vis-modes button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.vis === m)));
  if (W) { g.globalCompositeOperation = 'source-over'; g.fillStyle = rgba(MODE[m].paper ? PAPER : P().bg, 1); g.fillRect(0, 0, W, H); }
  if (MODE.genre) MODE.genre.single = null;
}
document.querySelectorAll('#vis-modes button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.vis)));
function fullscreen() {
  try {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => X.status('Full screen is not available here.'));
  } catch (e) { X.status('Full screen is not available here.'); }
}
$('vis-fs').addEventListener('click', fullscreen);
document.addEventListener('fullscreenchange', () => { $('vis-fs').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; });
document.addEventListener('keydown', (e) => {
  const tg = e.target && e.target.tagName; if (e.metaKey || e.ctrlKey || e.altKey || ['INPUT', 'SELECT', 'TEXTAREA'].includes(tg)) return;
  const sv = document.getElementById('studio-view'); if (sv && sv.hidden) return;
  if (e.key === 'v' || e.key === 'V') { setMode(MODES[(MODES.indexOf(mode) + 1) % MODES.length]); }
  if (e.key === 'c' || e.key === 'C') { setPal(nextPal()); }
  if ((e.key === 'f' || e.key === 'F') && (visible || document.fullscreenElement)) fullscreen();
});

/* ---------- make your own: describe a visual in words ---------- */
const COLW = { black: [0, 0, 0], white: [240, 240, 240], grey: [130, 130, 130], gray: [130, 130, 130], silver: [190, 192, 200], red: [220, 30, 40], burgundy: [122, 22, 40], wine: [110, 18, 40],
  pink: [255, 105, 180], magenta: [255, 0, 170], purple: [130, 40, 200], violet: [150, 80, 240], lilac: [200, 160, 240], blue: [40, 90, 230], navy: [10, 25, 70], cyan: [0, 220, 255],
  turquoise: [40, 220, 200], teal: [0, 140, 140], green: [40, 200, 90], lime: [190, 255, 60], mint: [150, 255, 200], yellow: [255, 225, 40], gold: [230, 180, 70], orange: [255, 130, 30],
  cream: [246, 232, 210], beige: [225, 205, 170], brown: [110, 60, 30], peach: [255, 180, 140] };
const THEMES = { sunset: [[[60, 10, 60], [255, 130, 50]], [[255, 120, 60], [60, 10, 60]], [[120, 20, 80], [255, 210, 120]]], ocean: [[[5, 25, 60], [90, 210, 255]], [[0, 90, 140], [210, 250, 255]]],
  neon: [[[5, 0, 20], [255, 0, 170]], [[5, 0, 20], [0, 229, 255]], [[5, 0, 20], [200, 255, 60]]], fire: [[[30, 0, 0], [255, 110, 0]], [[255, 90, 0], [40, 0, 0]], [[120, 0, 0], [255, 220, 90]]],
  ice: [[[230, 245, 255], [30, 90, 160]], [[10, 40, 80], [210, 240, 255]]], forest: [[[10, 35, 20], [140, 220, 120]], [[40, 80, 30], [230, 240, 200]]], vaporwave: [[[40, 10, 70], [255, 120, 220]], [[20, 220, 230], [70, 10, 90]]],
  luxury: [[[10, 10, 10], [230, 180, 70]], [[90, 15, 35], [240, 210, 150]]], night: [[[0, 0, 10], [120, 140, 255]], [[10, 10, 40], [230, 230, 255]]], candy: [[[255, 190, 220], [120, 40, 160]], [[150, 220, 255], [255, 80, 160]]] };
const PAT = [[/\b(contour|line|lines|wave|waves|wavy|stripe|stripes|fingerprint|zebra|flow|flowing|ripple)/, 'contour'], [/\b(tunnel|ring|rings|circle|circles|portal|vortex tunnel|hypno)/, 'tunnel'],
  [/\b(moir\w*|interference|grid|mesh|net|optical)/, 'moire'], [/\b(spiral|swirl|twist|vortex|whirl|galaxy)/, 'swirl'], [/\b(laser|club|rave|warehouse|crowd|strobe)/, 'club'], [/\b(watercolou?r|paint|wash)/, 'watercolor'],
  [/\b(ink|drop)/, 'ink'], [/\b(graffiti|spray|street)/, 'graffiti'], [/\b(pixel|8.?bit|retro game)/, 'pixel'], [/\b(glitch|broken|vhs)/, 'glitch'], [/\b(smoke|fog|mist|cloud)/, 'smoke'],
  [/\b(water|ocean wave|liquid|pool)/, 'water'], [/\b(bars|equali[sz]er|spectrum)/, 'spectrum'], [/\b(vinyl|record)/, 'vinyl'], [/\b(city|skyline|buildings)/, 'skyline'], [/\b(kaleido|mandala|mirror)/, 'kaleido']];
const THEME_PAL = { sunset: 'sunset', ocean: 'ocean', neon: 'neon', fire: 'fire', ice: 'ocean', forest: 'aurora', vaporwave: 'candy', luxury: 'gold', night: 'ocean', candy: 'candy' };
function understand(q) {
  const t0 = q.toLowerCase(), words = t0.match(/[a-z]+/g) || [], said = [];
  let mode = null; for (const [re, m] of PAT) if (re.test(t0)) { mode = m; break; }
  if (!mode) mode = 'contour';
  const cols = []; words.forEach((w) => { if (COLW[w] && !cols.some((c) => c.w === w)) cols.push({ w, c: COLW[w] }); });
  const theme = Object.keys(THEMES).find((k) => words.includes(k) || (k === 'ice' && words.includes('icy')));
  const still = /\b(static|one colou?r|single colou?r|no (colou?r )?change|keep the colou?rs?|don.?t change)/.test(t0);
  let pairs;
  if (/(black and white|monochrome|\bb ?& ?w\b)/.test(t0)) { pairs = [[[0, 0, 0], [235, 235, 235]], [[235, 235, 235], [0, 0, 0]]]; said.push('black and white'); }
  else if (cols.length >= 2) {
    const onBg = t0.match(/on (an? )?([a-z]+)( background)?/); let fg = cols[0].c, bg = cols[1].c;
    if (onBg && COLW[onBg[2]]) { bg = COLW[onBg[2]]; const f = cols.find((c) => c.w !== onBg[2]); if (f) fg = f.c; }
    pairs = [[bg, fg], [fg, bg]]; said.push(`${cols.find((c) => c.c === fg).w} on ${cols.find((c) => c.c === bg).w}`);
    if (cols.length > 2) cols.slice(2).forEach((c) => pairs.push([bg, c.c]));
  } else if (cols.length === 1) {
    const light = /\b(light|bright|white background|pastel)/.test(t0), bg = light ? [240, 238, 232] : [0, 0, 0];
    pairs = [[bg, cols[0].c], [cols[0].c, bg]]; said.push(`${cols[0].w} on ${light ? 'white' : 'black'}`);
  } else if (theme) { pairs = THEMES[theme]; said.push(theme + ' colours'); }
  const speed = /\b(slow|calm|chill|relax|soft|gentle|lazy|dreamy)/.test(t0) ? 0.55 : /\b(fast|hard|intense|crazy|wild|energetic|hyper|rave)/.test(t0) ? 1.6 : 1;
  const th = /\b(thin|fine|delicate|hairline)/.test(t0) ? 0.55 : /\b(thick|bold|fat|heavy|chunky)/.test(t0) ? 1.5 : 1;
  const de = /\b(dense|many|tight|busy|lots)/.test(t0) ? 0.7 : /\b(sparse|few|wide|minimal|simple)/.test(t0) ? 1.45 : 1;
  if (speed !== 1) said.push(speed < 1 ? 'slow' : 'fast'); if (th !== 1) said.push(th < 1 ? 'thin' : 'thick'); if (de !== 1) said.push(de < 1 ? 'dense' : 'spacious');
  const pal = theme ? THEME_PAL[theme] : null;
  return { mode, cols: pairs || null, still: still || (pairs && pairs.length < 2), speed, thick: th, dens: de, pal, said, guessed: !PAT.some(([re]) => re.test(t0)) };
}
let mine = []; try { mine = JSON.parse(localStorage.getItem('dmix-myvis') || '[]'); } catch (e) {}
const saveMine = () => { try { localStorage.setItem('dmix-myvis', JSON.stringify(mine.slice(0, 12))); } catch (e) {} };
function describe(sp) {
  const loop = LOOPS.includes(sp.mode);
  return [NAMES[sp.mode] || sp.mode[0].toUpperCase() + sp.mode.slice(1), ...sp.said, loop ? (sp.still ? 'colours stay' : 'colours change every 4 bars') : ''].filter(Boolean).join(' · ');
}
function applyMine(v) {
  const sp = v.spec;
  if (PRO_MODES.includes(sp.mode) && !isPro()) { setMode(sp.mode); return; }
  CUS = { cols: sp.cols, still: sp.still, speed: sp.speed, thick: sp.thick, dens: sp.dens, id: v.id }; LC.reset();
  if (sp.pal) setPal(sp.pal, true);
  setMode(sp.mode, true); renderMine();
  $('vm-out').textContent = 'Now showing: ' + describe(sp) + (sp.guessed ? '. I did not catch a pattern word, so I picked Contour.' : '');
}
function renderMine() {
  const el = $('vm-mine'); if (!el) return;
  el.innerHTML = mine.length ? '<span class="vg-l">Mine</span>' + mine.map((v) => `<span class="vm-item"><button class="btn sm" type="button" data-mine="${v.id}" aria-pressed="${!!(CUS && CUS.id === v.id)}" title="${X.esc(v.q)}">${X.esc(v.q.length > 26 ? v.q.slice(0, 25) + '…' : v.q)}</button><button class="vm-x" type="button" data-mine-del="${v.id}" aria-label="Delete ${X.esc(v.q)}">×</button></span>`).join('') : '';
}
$('vis-make').addEventListener('submit', (e) => {
  e.preventDefault(); const q = $('vm-q').value.trim().slice(0, 120); if (!q) { $('vm-q').focus(); return; }
  const v = { id: 'v' + Date.now().toString(36), q, spec: understand(q) };
  mine = [v, ...mine.filter((m) => m.q.toLowerCase() !== q.toLowerCase())].slice(0, 12); saveMine();
  applyMine(v); $('vm-q').value = '';
});
$('vm-mine').addEventListener('click', (e) => {
  const d = e.target.closest('[data-mine-del]'), b = e.target.closest('[data-mine]');
  if (d) { mine = mine.filter((m) => m.id !== d.dataset.mineDel); saveMine(); if (CUS && CUS.id === d.dataset.mineDel) { CUS = null; LC.reset(); } renderMine(); return; }
  if (b) { const v = mine.find((m) => m.id === b.dataset.mine); if (v) applyMine(v); }
});
document.querySelectorAll('#vm-ideas button').forEach((b) => b.addEventListener('click', () => { $('vm-q').value = b.textContent; $('vis-make').requestSubmit(); }));
renderMine();
$('vl-trial').addEventListener('click', () => { if (X.startPro) X.startPro('trial'); });
$('vl-plans').addEventListener('click', () => X.upsell && X.upsell('visuals'));
$('vl-back').addEventListener('click', () => setMode('spectrum'));
window.addEventListener('dmix-plan', () => { makeSprites(); if (P().pro && !isPro()) setPal('dmix', true); gate(); });
setMode(mode);
requestAnimationFrame(loop);
X.visuals = { setMode, setPal, understand, get mode() { return mode; }, get palette() { return cycle ? 'cycle' : palKey; } };
}
}

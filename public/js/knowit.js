// D·MIX "Know it": what is inside a song.
// Upload a file (or use a song on a deck) and D·MIX works out its tempo, key, genre, energy,
// the map of the song (intro, build, drop…), the drum pattern, which instruments play where,
// and, on request, writes out the lyrics with a speech model that runs in the browser.
// Everything is estimated from the sound itself, so results are labelled as estimates.
{
const X = window.DMIX;
if (X) {
const { $, esc, decks } = X;
const sleep = () => new Promise((r) => setTimeout(r, 0));
const KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const CAMELOT_MAJ = ['8B', '3B', '10B', '5B', '12B', '7B', '2B', '9B', '4B', '11B', '6B', '1B'];
const CAMELOT_MIN = ['5A', '12A', '7A', '2A', '9A', '4A', '11A', '6A', '1A', '8A', '3A', '10A'];
const MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]; // Krumhansl key profiles
const MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const GL = X.GENRES || {};
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
const norm = (a) => { const m = Math.max(...a, 1e-9); return a.map((v) => v / m); };
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pct = (v) => Math.round(v * 100) + '%';

/* ---------- maths ---------- */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr; re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
}
const corr = (a, b) => { const ma = mean(a), mb = mean(b); let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += (a[i] - ma) * (b[i] - mb); x += (a[i] - ma) ** 2; y += (b[i] - mb) ** 2; } return s / (Math.sqrt(x * y) || 1); };

async function toMono(buf, sr) {
  const len = Math.ceil(buf.duration * sr), o = new OfflineAudioContext(1, len, sr), s = o.createBufferSource();
  s.buffer = buf; s.connect(o.destination); s.start(); return (await o.startRendering()).getChannelData(0);
}

/* ---------- quick genre guess (used live by Genre Match) ---------- */
function quickGenre(buf, bpm) {
  const f = X.lab && X.lab.extract ? X.lab.extract(buf, bpm) : null, b = bpm || 120;
  if (X.lab && X.lab.run && X.lab.run._model) { try { return X.lab.predict(f); } catch (e) {} }
  if (!f) return 'house';
  if (f.kicks < 0.25) return 'ambient';
  if (b >= 160) return 'dnb';
  if (b < 88) return 'lofi';
  if (b < 100) return f.kicks >= 0.9 ? 'reggaeton' : 'hiphop';
  if (b < 112) return f.kicks < 0.9 ? 'funk' : 'afro';
  if (b < 122) return f.hats > 1.6 ? 'disco' : 'house';
  if (b < 131) return f.kicks < 0.75 ? 'garage' : f.centroid < 1800 ? 'techno' : 'house';
  if (b < 136) return f.kicks < 0.75 ? 'garage' : 'trance';
  if (b <= 150) return f.kicks < 0.6 ? (f.hats > 3 ? 'trap' : 'dubstep') : f.centroid > 2200 ? 'trance' : 'techno';
  return 'dnb';
}

/* ---------- full analysis ---------- */
async function analyse(buf, name, bpmHint, onProgress) {
  const sr = 22050, x = await toMono(buf, sr), N = 2048, hop = 1024, hz = sr / N, half = N / 2, fps = sr / hop;
  const win = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)));
  const re = new Float64Array(N), im = new Float64Array(N);
  const F = Math.max(1, Math.floor((x.length - N) / hop));
  const rms = new Float32Array(F), fK = new Float32Array(F), fS = new Float32Array(F), fH = new Float32Array(F), fM = new Float32Array(F);
  const pitch = new Float32Array(F), pE = new Float32Array(F), eBass = new Float32Array(F), eMid = new Float32Array(F), eVox = new Float32Array(F), eHigh = new Float32Array(F), flat = new Float32Array(F), tonal = new Float32Array(F), cent = new Float32Array(F);
  const chroma = new Float64Array(12); let prev = new Float64Array(half), mags = new Float64Array(half);
  for (let fr = 0; fr < F; fr++) {
    const s = fr * hop; let e = 0;
    for (let i = 0; i < N; i++) { const v = x[s + i] || 0; re[i] = v * win[i]; im[i] = 0; e += v * v; }
    rms[fr] = Math.sqrt(e / N); fft(re, im);
    let tot = 0, logS = 0, wsum = 0, mS = 0, mL = 0, k1 = 0, s1 = 0, h1 = 0, m1 = 0, b = 0, m = 0, vx = 0, hi = 0;
    const ch = new Float64Array(12);
    for (let k = 1; k < half; k++) {
      const mg = Math.hypot(re[k], im[k]), p = mg * mg, f = k * hz, up = Math.max(0, mg - prev[k]); mags[k] = mg; tot += p; wsum += f * p;
      if (f < 150) k1 += up; else if (f < 400) s1 += up * 0.5; if (f > 1500 && f < 5000) s1 += up; if (f > 6000) h1 += up; if (f > 300 && f < 3000) m1 += up;
      if (f >= 45 && f < 250) b += p; else if (f < 2000) m += p; else hi += p;
      if (f >= 300 && f < 3400) vx += p;
      if (f >= 250 && f < 4000) { mS += Math.log(p + 1e-12); mL++; }
      if (f >= 65 && f < 2100) { const pc = ((Math.round(12 * Math.log2(f / 261.63)) % 12) + 12) % 12; ch[pc] += mg; }
    }
    { // strongest note between 150 and 1000 Hz, refined between bins (voices glide and wobble, synths hold still)
      const a0 = Math.ceil(150 / hz), a1 = Math.floor(1000 / hz); let pk = 0, pv = 0;
      for (let k = a0; k <= a1; k++) if (mags[k] > pv) { pv = mags[k]; pk = k; }
      if (pk > a0 && pk < a1) { const a = mags[pk - 1], b = mags[pk], c = mags[pk + 1], dd = 0.5 * (a - c) / ((a - 2 * b + c) || 1); pitch[fr] = 12 * Math.log2((pk + dd) * hz / 440) + 69; }
      pE[fr] = pv;
    }
    [prev, mags] = [mags, prev];
    const tt = tot || 1e-12;
    fK[fr] = k1; fS[fr] = s1; fH[fr] = h1; fM[fr] = m1; eBass[fr] = b / tt; eMid[fr] = m / tt; eVox[fr] = vx / tt; eHigh[fr] = hi / tt; cent[fr] = wsum / tt;
    const am = mL ? Math.exp(mS / mL) : 0, arith = m / Math.max(1, mL); flat[fr] = arith > 0 ? Math.min(1, am / (arith + 1e-12)) : 1;
    const cmax = Math.max(...ch), csum = ch.reduce((a, v) => a + v, 0) || 1; tonal[fr] = cmax / csum; // peaky chroma = clear notes
    if (rms[fr] > 0.01) for (let i = 0; i < 12; i++) chroma[i] += ch[i] * tonal[fr];
    if (fr % 200 === 0) { onProgress && onProgress(0.1 + 0.6 * fr / F); await sleep(); }
  }
  const dur = x.length / sr, loud = mean([...rms]);
  // tempo + beat grid
  let bpm = bpmHint; if (!bpm) { try { bpm = await X.detectBPM(buf); } catch (e) {} } bpm = bpm || 120;
  const beatF = 60 / bpm * fps;
  let best = 0, phase = 0; for (let ph = 0; ph < beatF; ph += beatF / 24) { let s = 0; for (let t = ph; t < F; t += beatF) s += fK[Math.round(t)] || 0; if (s > best) { best = s; phase = ph; } }
  // downbeat: which of the 4 beats carries the strongest bass hits
  let db = 0, dbBest = -1; for (let o = 0; o < 4; o++) { let s = 0; for (let t = phase + o * beatF; t < F; t += 4 * beatF) s += (fK[Math.round(t)] || 0) * (eBass[Math.round(t)] || 0); if (s > dbBest) { dbBest = s; db = o; } }
  const bar0 = phase + db * beatF, barF = 4 * beatF, bars = Math.max(1, Math.floor((F - bar0) / barF));
  const at = (arr, f0, f1) => { let s = 0, n = 0; for (let i = Math.max(0, Math.floor(f0)); i < Math.min(F, Math.ceil(f1)); i++) { s += arr[i]; n++; } return n ? s / n : 0; };
  const pTh = mean([...pE]) * 0.6;
  const glideAt = (f) => { const d = Math.abs(pitch[f] - pitch[f - 1]); return pitch[f] && pitch[f - 1] && pE[f] > pTh && pE[f - 1] > pTh && d > 0.12 && d < 0.9 ? 1 : 0; };
  const barE = [], barK = [], barS = [], barH = [], barB = [], barV = [], barP = [], barL = [], bandLo = [], bandMi = [], bandHi = [];
  const kTh = mean([...fK]) * 1.4, hTh = mean([...fH]) * 1.2, sTh = mean([...fS]) * 1.3;
  for (let b = 0; b < bars; b++) {
    const f0 = bar0 + b * barF, f1 = f0 + barF; barE.push(at(rms, f0, f1));
    let kh = 0, hh = 0, sh = 0; for (let q = 0; q < 16; q++) { const fr = Math.round(f0 + q * beatF / 4); if ((fK[fr] || 0) > kTh) kh++; if ((fH[fr] || 0) > hTh) hh++; if ((fS[fr] || 0) > sTh) sh++; }
    barK.push(kh / 4); barH.push(hh / 4); barS.push(sh / 4);
    let gl = 0, gn = 0; for (let f = Math.max(1, Math.floor(f0)); f < Math.min(F, Math.ceil(f1)); f++) { gl += glideAt(f); gn++; }
    bandLo.push(at(eBass, f0, f1) * at(rms, f0, f1)); bandMi.push(at(eMid, f0, f1) * at(rms, f0, f1)); bandHi.push(at(eHigh, f0, f1) * at(rms, f0, f1));
    barB.push(at(eBass, f0, f1)); barV.push((gn ? gl / gn : 0) * Math.min(1, at(eVox, f0, f1) * 3));
    barP.push(at(eMid, f0, f1) * (1 - Math.min(1, at(fM, f0, f1) / (mean([...fM]) * 2 + 1e-9)))); barL.push(at(tonal, f0, f1) * at(fM, f0, f1));
  }
  onProgress && onProgress(0.8); await sleep();
  // drum pattern: average hit strength on each 16th step of a bar
  const grid = (arr) => { const g = new Array(16).fill(0); let n = 0; for (let b = 0; b < bars; b++) { n++; for (let q = 0; q < 16; q++) g[q] += arr[Math.round(bar0 + b * barF + q * beatF / 4)] || 0; } const mx = Math.max(...g) || 1; return g.map((v) => v / mx); };
  const drums = { kick: grid(fK), snare: grid(fS), hats: grid(fH) };
  // swing: are the off-beat hi-hats late?
  let sw = []; for (let t = phase; t + beatF < F; t += beatF) { let bi = 0, bv = -1; for (let o = beatF * 0.4; o < beatF * 0.75; o++) { const v = fH[Math.round(t + o)] || 0; if (v > bv) { bv = v; bi = o; } } if (bv > hTh) sw.push(bi / beatF); }
  const swing = sw.length > 8 ? Math.max(0, (mean(sw) - 0.5) / 0.25) : 0;
  // key
  const cs = [...chroma], keyScores = [];
  for (let r = 0; r < 12; r++) { const rot = cs.slice(r).concat(cs.slice(0, r)); keyScores.push({ r, minor: false, s: corr(rot, MAJ) }, { r, minor: true, s: corr(rot, MIN) }); }
  keyScores.sort((a, b) => b.s - a.s);
  const k0 = keyScores[0], keyConf = Math.max(0, Math.min(1, (k0.s - keyScores[1].s) * 6 + k0.s * 0.6));
  const key = { name: `${KEYS[k0.r]} ${k0.minor ? 'minor' : 'major'}`, camelot: (k0.minor ? CAMELOT_MIN : CAMELOT_MAJ)[k0.r], conf: keyConf, minor: k0.minor };
  // sections
  const mx = Math.max(...barE) || 1, sm = barE.map((v, i) => mean(barE.slice(Math.max(0, i - 1), i + 2)) / mx);
  const lvl = sm.map((v, i) => (v > 0.72 && barK[i] > 0.5 ? 2 : v > 0.42 ? 1 : 0));
  let segs = []; lvl.forEach((l, i) => { const s = segs[segs.length - 1]; if (s && s.l === l) s.n++; else segs.push({ l, start: i, n: 1 }); });
  for (let pass = 0; pass < 3; pass++) { const out = []; segs.forEach((s) => { const p = out[out.length - 1]; if (p && (s.n < 4 || p.l === s.l)) { p.n += s.n; } else out.push({ ...s }); }); segs = out; }
  segs.forEach((s, i) => {
    const nx = segs[i + 1], pv = segs[i - 1];
    s.name = i === 0 && s.l < 2 ? 'Intro' : i === segs.length - 1 && s.l < 2 && segs.length > 1 ? 'Outro' : s.l === 2 ? (pv && pv.l < 2 ? 'Drop' : 'Peak') : s.l === 1 && nx && nx.l === 2 ? 'Build-up' : s.l === 0 ? 'Break' : 'Groove';
    const t0 = (bar0 + s.start * barF) / fps; s.t0 = i === 0 ? 0 : t0; s.t1 = i === segs.length - 1 ? dur : (bar0 + (s.start + s.n) * barF) / fps; s.bars = s.n;
  });
  // instruments: share of bars where each is clearly there
  const frac = (arr, th) => arr.filter((v) => v > th).length / arr.length;
  const lane = (arr, th) => arr.map((v) => (v > th ? Math.min(1, v / (th * 2)) : 0));
  const vMean = mean(barV), pMean = mean(barP), lMean = mean(barL);
  const inst = [
    { k: 'kick', name: 'Kick drum', what: 'the deep thump on the beat', score: frac(barK, 0.5), lane: lane(barK, 0.5) },
    { k: 'bass', name: 'Bass', what: 'the low notes under everything', score: frac(barB, 0.12), lane: lane(barB, 0.12) },
    { k: 'snare', name: 'Snare or clap', what: 'the crack on beats 2 and 4', score: frac(barS, 0.3) * (drums.snare[4] + drums.snare[12] > drums.snare[0] + drums.snare[8] ? 1 : 0.6), lane: lane(barS, 0.3) },
    { k: 'hats', name: 'Hi-hats and cymbals', what: 'the fast ticking on top', score: frac(barH, 0.6), lane: lane(barH, 0.6) },
    { k: 'vocals', name: 'Vocals', what: 'a singing or rapping voice (it slides between notes)', score: frac(barV, 0.12), lane: lane(barV, 0.12) },
    { k: 'pads', name: 'Pads, strings or chords', what: 'long held chords that fill the space', score: Math.min(1, frac(barP, pMean * 0.9) * Math.min(1, pMean * 3)), lane: lane(barP, pMean * 0.9) },
    { k: 'lead', name: 'Melody (synth, keys or guitar)', what: 'a tune you could hum', score: Math.min(1, frac(barL, lMean * 0.9) * Math.min(1, mean([...tonal]) * 4)), lane: lane(barL, lMean * 0.9) },
  ].map((i) => ({ ...i, verdict: i.score > 0.55 ? 'Strong' : i.score > 0.2 ? 'Some' : 'Little or none' }));
  // energy, loudness, mood, genre
  const db20 = 20 * Math.log10(loud + 1e-9), onsetRate = mean([...fM]) > 0 ? frac(barK, 0.5) : 0;
  const energy = Math.max(0, Math.min(10, Math.round((Math.min(1, loud * 6) * 5 + onsetRate * 3 + Math.min(1, bpm / 170) * 2) * 10) / 10));
  const bright = mean([...cent]);
  const mood = `${energy > 7 ? 'High-energy' : energy > 4.5 ? 'Steady' : 'Calm'}, ${key.minor ? (bright < 1800 ? 'dark' : 'moody') : bright > 2200 ? 'bright' : 'warm'}${swing > 0.25 ? ', swung' : ''}`;
  let genre = quickGenre(buf, bpm), genreSource = 'sound rules', genreTop = null;
  if (X.lab && X.lab.run && X.lab.predictProbs) { try { const pr = X.lab.predictProbs(X.lab.extract(buf, bpm)); genre = pr[0].style; genreSource = 'ML Lab model'; genreTop = pr.slice(0, 3); } catch (e) {} }
  onProgress && onProgress(1);
  return { name, dur, bpm, beats: Math.round(dur * bpm / 60), bars, swing, key, energy, loudness: db20, mood, genre, genreTop, genreSource,
    sections: segs.map(({ name, t0, t1, bars, l }) => ({ name, t0, t1, bars, level: l })), drums, bands: { low: norm(bandLo), mid: norm(bandMi), high: norm(bandHi) }, instruments: inst, barE: sm, barStart: bar0 / fps, barLen: barF / fps };
}

/* ---------- lyrics (speech model in the browser) ---------- */
let asr = null;
async function lyrics(buf, onStatus) {
  if (!asr) {
    onStatus('Loading the speech model (about 80 MB, only the first time)…');
    const T = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.1.2');
    T.env.allowLocalModels = false;
    asr = await T.pipeline('automatic-speech-recognition', 'Xenova/whisper-base', {
      progress_callback: (p) => { if (p.status === 'progress' && p.total) onStatus(`Downloading the speech model… ${Math.round(p.loaded / p.total * 100)}%`); },
    });
  }
  onStatus('Listening for words… (about as long as the song on a laptop)');
  // focus on the voice: the centre of the stereo mix, voice frequencies only
  const sr = 16000, o = new OfflineAudioContext(1, Math.ceil(buf.duration * sr), sr), s = o.createBufferSource(), hp = o.createBiquadFilter(), lp = o.createBiquadFilter();
  s.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 160; lp.type = 'lowpass'; lp.frequency.value = 5200; s.connect(hp); hp.connect(lp); lp.connect(o.destination); s.start();
  const audio = (await o.startRendering()).getChannelData(0);
  const out = await asr(audio, { chunk_length_s: 30, stride_length_s: 5, return_timestamps: true });
  const junk = /^\s*[\[(♪]|^\s*(music|instrumental|applause)\s*[\])]?\s*$/i;
  return (out.chunks || [{ timestamp: [0, buf.duration], text: out.text || '' }]).map((c) => ({ t: c.timestamp[0] || 0, text: (c.text || '').trim() })).filter((c) => c.text && !junk.test(c.text));
}

/* ---------- UI ---------- */
let cur = null, curBuf = null, curFile = null, curDeck = null, curTrack = null, busy = false;
const say = (m) => { $('k-status').textContent = m; };
const prog = (p) => { $('k-prog').hidden = p == null; if (p != null) $('k-prog').firstElementChild.style.width = (p * 100).toFixed(1) + '%'; };
async function run(buf, name, bpm, deck) {
  if (busy) return; busy = true; lpStop(); spStopAll(); cur = null; curBuf = buf; curDeck = deck; $('k-out').innerHTML = '';
  say(`Listening to “${name}”…`); prog(0.05);
  try {
    cur = await analyse(buf, name, bpm, prog);
    const demo = curTrack && curTrack.demoId ? X.DEMOS.find((x) => x.id === curTrack.demoId) : null;
    if (demo && Math.abs(buf.duration - X.songPlan(demo).slice(-1)[0].t1) < 0.5) {   // a D·MIX song: we know its score
      cur.p = demo; cur.comp = compose(demo); cur.genre = demo.style; cur.genreSource = 'the song\u2019s score'; cur.genreTop = null; cur.bpm = demo.bpm;
      cur.sections = cur.comp.plan.map((x) => ({ name: x.name, t0: x.t0, t1: x.t1, bars: x.bars, level: 0 }));
    }
    if (deck) { deck.genre = cur.genre; deck.genreFor = deck.buffer; }
    render(); say(cur.comp ? 'Done. This is a D·MIX song, so the breakdown is exact.' : 'Done. Everything below is estimated from the sound.');
    await lpPrepare(); spRender();
  } catch (e) { console.error(e); say('Sorry, this song could not be analysed.'); }
  prog(null); busy = false;
}
const SEC_COL = { Intro: '#6f6560', 'Build-up': '#c9a66b', Drop: '#b23a55', Peak: '#8a1a35', Groove: '#7a6a8a', Break: '#3f6f8a', Outro: '#6f6560' };
function render() {
  const r = cur, g = r.genreTop ? r.genreTop.map((p) => `${GL[p.style] || p.style} ${pct(p.p)}`).join(' · ') : (GL[r.genre] || r.genre);
  $('k-out').innerHTML = `
  <div class="k-head"><h3>${esc(r.name)}</h3><span class="small">${fmt(r.dur)} · ${r.bars} bars · ${r.beats} beats</span></div>
  <div class="k-stats">
    <div><b>${r.bpm.toFixed(0)}</b><span>BPM</span></div>
    <div><b>${esc(r.key.name)}</b><span>Key · Camelot ${r.key.camelot}${r.key.conf < 0.35 ? ' (unsure)' : ''}</span></div>
    <div><b>${esc(GL[r.genre] || r.genre)}</b><span>Genre (${esc(r.genreSource)})</span></div>
    <div><b>${r.energy}/10</b><span>Energy</span></div>
    <div><b>${r.loudness.toFixed(0)} dB</b><span>Loudness</span></div>
    <div><b>${esc(r.mood)}</b><span>Mood</span></div>
  </div>
  ${r.genreTop ? `<p class="small">Genre chances: ${esc(g)}</p>` : `<p class="small">Want a more exact genre? <button class="linkbtn" id="k-ml" type="button">Ask the ML Lab</button></p>`}
  <h4 class="k-h">Map of the song</h4>
  <canvas id="k-map" class="k-map" aria-label="Song map with sections"></canvas>
  <div class="k-secs">${r.sections.map((s, j) => `<span style="--c:${SEC_COL[s.name]}"><i></i><b>${s.name}</b> ${fmt(s.t0)}–${fmt(s.t1)} · ${s.bars} bars${curTrack && (s.name === 'Drop' || s.name === 'Peak') ? ` <button class="chip k-keep" data-sec="${j}" type="button">♥ Keep it</button>` : ''}</span>`).join('')}</div>
  <h4 class="k-h">The beat</h4>
  <p class="small">${r.bpm.toFixed(0)} BPM in 4/4 · groove ${r.swing > 0.25 ? `swung (${pct(Math.min(1, r.swing))})` : 'straight'} · first downbeat at ${r.barStart.toFixed(2)} s · one bar = ${r.barLen.toFixed(2)} s</p>
  <div class="k-grid">${['kick', 'snare', 'hats'].map((k) => `<div class="k-row"><span>${{ kick: 'Kick', snare: 'Snare / clap', hats: 'Hi-hats' }[k]}</span>${r.drums[k].map((v, i) => `<i class="${i % 4 === 0 ? 'b' : ''}" style="--v:${v.toFixed(2)}"></i>`).join('')}</div>`).join('')}<div class="k-row k-count"><span></span>${[...Array(16)].map((_, i) => `<em>${i % 4 === 0 ? i / 4 + 1 : ''}</em>`).join('')}</div></div>
  ${r.comp ? `<h4 class="k-h">How it is composed</h4><p class="small">${esc(r.comp.story)}</p>
  <div class="k-inst">${r.comp.inst.map((i) => `<div class="k-i"><div class="k-it"><b>${i.name}</b><span class="k-v k-m">${i.band}</span></div><span class="small">${esc(i.what)}</span>${i.grid ? `<div class="k-mini">${i.grid.map((v, j) => `<i class="${j % 4 === 0 ? 'b' : ''}${v ? ' on' : ''}"></i>`).join('')}</div>` : ''}</div>`).join('')}</div>`
  : `<h4 class="k-h">Instruments <span class="small">(estimated)</span></h4><div class="k-inst">${r.instruments.map((i) => `<div class="k-i"><div class="k-it"><b>${i.name}</b><span class="k-v k-${i.verdict === 'Strong' ? 's' : i.verdict === 'Some' ? 'm' : 'n'}">${i.verdict}</span></div><span class="small">${i.what} · in ${pct(i.score)} of the song</span><div class="k-lane">${i.lane.map((v) => `<i style="--v:${v.toFixed(2)}"></i>`).join('')}</div></div>`).join('')}</div>`}
  <h4 class="k-h">Listen inside</h4><div id="k-listen" class="k-listen"><p class="small">Preparing…</p></div>
  <h4 class="k-h">Sampler</h4><div id="k-sampler"></div>
  <h4 class="k-h">Lyrics</h4>
  <div id="k-lyr"><p class="small">${r.instruments[4].score < 0.15 ? 'This song sounds mostly instrumental, but you can still try.' : 'D·MIX can write out the words it hears.'} A speech model runs on your own computer; the first time it downloads about 80 MB.</p><button class="btn" id="k-lyr-go" type="button">Write out the lyrics</button></div>
  <div class="row k-act">${curFile ? '<button class="btn sm" id="k-to-a" type="button">Load to deck A</button><button class="btn sm" id="k-to-b" type="button">Load to deck B</button>' : ''}<button class="btn sm" id="k-txt" type="button">Download report</button><button class="btn sm" id="k-json" type="button">Download data (JSON)</button></div>`;
  drawMap();
  $('k-out').querySelectorAll('.k-keep').forEach((b) => b.addEventListener('click', () => {
    const s = r.sections[+b.dataset.sec], bars = s.bars >= 16 ? 16 : s.bars >= 8 ? 8 : 4;
    const m = X.momentFrom(curTrack, curBuf, s.t0, bars, r.bpm, 'drop'); b.textContent = '♥ Kept'; b.disabled = true;
    X.toast(`<span>♥ Saved “${esc(m.title)}”. Loop or cut it in Library → Your moments.</span>`);
  }));
  $('k-lyr-go').addEventListener('click', doLyrics);
  $('k-txt').addEventListener('click', () => X.download(`dmix-know-${slug(r.name)}.txt`, report()));
  $('k-json').addEventListener('click', () => X.download(`dmix-know-${slug(r.name)}.json`, JSON.stringify({ ...r, lyrics: r.lyrics || null }, null, 2)));
  if ($('k-ml')) $('k-ml').addEventListener('click', async () => { say('Training the ML Lab on all genres (one time, about half a minute)…'); await X.lab.runExperiment(); run(curBuf, r.name, r.bpm, curDeck); });
  if (curFile) [['k-to-a', 0], ['k-to-b', 1]].forEach(([id, i]) => $(id).addEventListener('click', () => loadToDeck(i)));
}
const slug = (s) => String(s).toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'song';
function drawMap() {
  const c = $('k-map'), r = cur, w = c.clientWidth * (window.devicePixelRatio || 1), h = 120 * (window.devicePixelRatio || 1); c.width = w; c.height = h;
  const g = c.getContext('2d'), n = r.barE.length, bw = w / n, css = getComputedStyle(document.documentElement);
  g.clearRect(0, 0, w, h);
  r.sections.forEach((s) => { const x0 = s.t0 / r.dur * w, x1 = s.t1 / r.dur * w; g.fillStyle = SEC_COL[s.name] + '33'; g.fillRect(x0, 0, x1 - x0, h); });
  r.barE.forEach((v, i) => { const t = r.barStart + i * r.barLen, x = t / r.dur * w, sec = r.sections.find((s) => t >= s.t0 && t < s.t1) || r.sections[0], bh = Math.max(2, v * h * 0.8); g.fillStyle = SEC_COL[sec.name]; g.fillRect(x, (h - bh) / 2, Math.max(1, bw * 0.75), bh); });
  g.fillStyle = css.getPropertyValue('--quiet') || '#999'; g.font = `${11 * (window.devicePixelRatio || 1)}px Inter, sans-serif`;
  for (let i = 0; i < n; i += 8) { const x = (r.barStart + i * r.barLen) / r.dur * w; g.fillRect(x, h - 6, 1, 6); g.fillText(String(i + 1), x + 2, h - 2); }
}
function report() {
  const r = cur, L = [`D·MIX · Know it: ${r.name}`, '', `Length ${fmt(r.dur)} · ${r.bars} bars · ${r.beats} beats`, `Tempo ${r.bpm.toFixed(1)} BPM (4/4, ${r.swing > 0.25 ? 'swung' : 'straight'})`,
    `Key ${r.key.name} (Camelot ${r.key.camelot})`, `Genre ${GL[r.genre] || r.genre} (${r.genreSource})`, `Energy ${r.energy}/10 · loudness ${r.loudness.toFixed(1)} dB · mood: ${r.mood}`, '', 'Map of the song:'];
  r.sections.forEach((s) => L.push(`  ${fmt(s.t0)}-${fmt(s.t1)}  ${s.name} (${s.bars} bars)`));
  L.push('', 'Drum pattern (one bar, 16 steps, X = strong hit):');
  ['kick', 'snare', 'hats'].forEach((k) => L.push(`  ${k.padEnd(6)} ${r.drums[k].map((v) => (v > 0.6 ? 'X' : v > 0.3 ? 'x' : '.')).join('')}`));
  L.push('', 'Instruments (estimated):'); r.instruments.forEach((i) => L.push(`  ${i.name}: ${i.verdict} (${pct(i.score)} of the song)`));
  if (r.lyrics) { L.push('', 'Lyrics (written out by a speech model, check before sharing):'); r.lyrics.forEach((l) => L.push(`  [${fmt(l.t)}] ${l.text}`)); }
  L.push('', 'All values are estimated from the sound by D·MIX.'); return L.join('\n');
}
async function doLyrics() {
  const box = $('k-lyr'), btn = $('k-lyr-go'); btn.disabled = true;
  const st = (m) => { btn.textContent = m; };
  try {
    const lines = await lyrics(curBuf, st);
    cur.lyrics = lines;
    box.innerHTML = lines.length ? `<div class="k-lyrics">${lines.map((l) => `<p><time>${fmt(l.t)}</time>${esc(l.text)}</p>`).join('')}</div><p class="small">Written out by a speech model from the sound, so some words may be wrong. For your own use; lyrics belong to the songwriters.</p>`
      : '<p class="small">No words were found. This song is probably instrumental.</p>';
  } catch (e) {
    console.error(e); btn.disabled = false; btn.textContent = 'Try again';
    box.insertAdjacentHTML('afterbegin', `<p class="small k-err">${X.HAS_SERVER ? 'The speech model could not be loaded. Check your internet connection (it is downloaded once), then try again.' : 'Lyrics need the D·MIX app on your computer (localhost). This online preview cannot load the speech model.'}</p>`);
  }
}
async function loadToDeck(i) {
  const d = decks[i]; curTrack.style = cur.genre;
  await X.loadTrack(d, curTrack);
  d.genre = cur.genre; d.genreFor = d.buffer; X.toast(`<span>${esc(curTrack.title)} is on deck ${d.k.toUpperCase()}</span>`);
}
async function fromFile(f) {
  if (!f) return; X.ensureCtx(); say(`Opening ${f.name}…`);
  const added = await X.addSongs([f], { noLoad: true });   // the song is also added to your songs
  if (!added.length) { say('That file could not be opened. Try an MP3, WAV, M4A or OGG file.'); return; }
  curFile = f; curTrack = added[0]; run(X.bufferOf(curTrack.id), curTrack.title, curTrack.bpm, null);
}
if ($('know')) {
  $('k-file').addEventListener('change', (e) => { fromFile(e.target.files[0]); e.target.value = ''; });
  const drop = $('k-drop');
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => fromFile(e.dataTransfer.files[0]));
  [['k-deck-a', 0], ['k-deck-b', 1]].forEach(([id, i]) => $(id).addEventListener('click', () => {
    const d = decks[i]; if (!d.buffer) { say(`Deck ${d.k.toUpperCase()} is empty. Load a song first, or drop a file above.`); return; }
    curFile = null; curTrack = d.track; run(d.buffer, d.name, d.bpm, d);
  }));
  window.addEventListener('resize', () => { if (cur && $('k-map')) drawMap(); });
  // any D·MIX song can be broken down exactly; songs with a voice are marked
  $('k-demo').innerHTML = '<option value="">Break down a D·MIX song…</option>' + X.DEMOS.map((p) => `<option value="${p.id}">${esc(p.name)} · ${esc(GL[p.style] || p.style)}${p.vox ? ' · vocals' : ''}</option>`).join('');
  $('k-demo').addEventListener('change', async (e) => {
    const p = X.DEMOS.find((x) => x.id === e.target.value); e.target.value = ''; if (!p) return;
    X.ensureCtx(); say(`Generating ${p.name}…`); curFile = null; curTrack = X.demoTrack(p);
    run(await X.genDemo(p), p.name, p.bpm, null);
  });
}

/* ---------- How a D·MIX song is composed (exact, from its score) ---------- */
const NOTE = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const beatName = (x) => { const b = Math.floor(x) + 1, f = Math.round((x % 1) * 4); return b + ['', 'e', '&', 'a'][f]; };
const grid16 = (xs) => { const g = new Array(16).fill(0); xs.forEach((x) => { const i = Math.round(x * 4); if (i >= 0 && i < 16) g[i] = 1; }); return g; };
function compose(p) {
  const st = X.STYLES[p.style] || X.STYLES.house, plan = X.songPlan(p), chords = p.root.map((r) => NOTE[r % 12] + 'm'), prog = chords.join(' – ');
  const lane = (part) => plan.flatMap((s) => Array(s.bars).fill(s.parts[part] ? 1 : 0));
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const kick = !st.kick.length ? null : same(st.kick, [0, 1, 2, 3]) ? 'on every beat: four-on-the-floor, the steady pulse of house, techno and disco.'
    : st.kick.length === 1 ? 'only on beat 1, which leaves lots of space: a heavy half-time weight.' : `on ${st.kick.map(beatName).join(', ')}: a broken, syncopated pattern that makes the groove bounce.`;
  const snare = !st.snare.length ? null : same(st.snare, [1, 3]) ? 'on beats 2 and 4: the backbeat you clap along to.' : same(st.snare, [2]) ? 'only on beat 3: the half-time feel of trap and dubstep.'
    : st.snare.includes(0.75) ? 'in the dembow rhythm (3 + 3 + 2) that defines reggaeton.' : `on ${st.snare.map(beatName).join(', ')}.`;
  const hatsN = st.hats.length, roll = st.hats.some((x) => (x * 8) % 2 === 1);
  const hats = !hatsN ? null : (roll ? 'fast rolls at the end of every bar, a trap trademark.' : hatsN <= 4 && st.hats.every((x) => x % 1 === 0.5) ? 'between the kicks on every off-beat: the "tss" that makes the beat bounce.'
    : hatsN >= 12 ? '16th notes: a constant shimmer that adds speed.' : `${hatsN} hits per bar keep time on top.`) + (st.swing ? ' Played with swing, so it feels laid-back.' : '');
  const bassKind = st.wobble ? 'a wobble bass: a filter opens and closes in eighth notes, so it "talks"' : st.bassWave === 'sine' ? 'a deep sub-bass (808 style) you feel more than you hear'
    : st.bassWave === 'triangle' ? 'a soft, round bass' : 'a warm synth bass';
  const bass = `${bassKind}, ${st.bass.length} note${st.bass.length > 1 ? 's' : ''} per bar${st.octaveBass ? ', jumping between octaves (a disco and funk move)' : ''}. It plays the root of each chord: ${p.root.map((r) => NOTE[r % 12]).join(' – ')}.`;
  const L = st.lead, leadKind = !L ? null : L.chord ? 'short chord stabs that answer the beat' : L.wave === 'square' ? 'a bright, retro square-wave lead' : L.wave === 'triangle' ? 'a soft triangle-wave lead' : 'a pure, flute-like sine lead';
  const melody = L ? `${leadKind}: ${L.steps.length} note${L.steps.length > 1 ? 's' : ''} per bar from the ${NOTE[p.root[0] % 12]} minor scale${L.chord ? '' : ', with a small change at the end of every fourth bar'}.` : null;
  const inst = [
    kick && { k: 'kick', name: 'Kick drum', band: 'Low', what: kick, grid: grid16(st.kick), lane: lane('kick') },
    snare && { k: 'snare', name: 'Snare / clap', band: 'Mid', what: snare, grid: grid16(st.snare), lane: lane('snare') },
    hats && { k: 'hats', name: 'Hi-hats', band: 'High', what: hats, grid: grid16(st.hats), lane: lane('hats') },
    { k: 'bass', name: 'Bass', band: 'Low', what: bass, grid: grid16(st.bass), lane: lane('bass') },
    { k: 'chords', name: 'Chords (pad)', band: 'Mid', what: `soft minor chords of three notes, each held for a whole bar: ${prog}. They set the mood; minor chords sound darker and more emotional.`, grid: null, lane: lane('chords') },
    melody && { k: 'melody', name: 'Melody', band: 'Mid–High', what: melody, grid: grid16(L.steps), lane: lane('melody') },
    p.vox && { k: 'vocals', name: 'Vocals (synth voice)', band: 'Mid', what: `a sung-style voice made from vowel sounds (${[...new Set(p.vox.vowels)].map((v) => ({ a: 'ah', o: 'oh', e: 'eh', i: 'ee', u: 'oo' })[v]).join(', ')}) with vibrato, sliding into each note: ${p.vox.steps.length} note${p.vox.steps.length > 1 ? 's' : ''} per bar in the drops and the break.`, grid: grid16(p.vox.steps), lane: lane('vocals') },
  ].filter(Boolean);
  return { tempo: p.bpm, key: `${NOTE[p.root[0] % 12]} minor`, prog, inst, plan, bars: plan.reduce((a, s) => a + s.bars, 0),
    story: `${GL[p.style] || p.style} at ${p.bpm} BPM in ${NOTE[p.root[0] % 12]} minor. The song builds up in layers: it starts with only hi-hats and chords, adds the kick and bass, then everything plays in the drops. The break takes the drums out so the melody can breathe, and the outro strips back to the beat for the next song.` };
}


/* ---------- Separate any song into instruments (estimated) ----------
   Harmonic/percussive separation: in a spectrogram, drums are short vertical lines (all pitches at one moment)
   and tones are long horizontal lines (one pitch over time). Median filters across time and across pitch pull
   the two apart. Then pitch ranges split drums into kick / snare / hi-hats, tones into bass / chords, and the
   centre of the stereo picture (where singers are mixed) gives the voice. */
const median = (a, n) => { a.sort((x, y) => x - y); return a[n >> 1]; };
async function separate(buf, onProgress) {
  const sr = 22050, maxS = 240, len = Math.min(Math.ceil(buf.duration * sr), maxS * sr);
  const o = new OfflineAudioContext(2, len, sr), s0 = o.createBufferSource(); s0.buffer = buf; s0.connect(o.destination); s0.start();
  const r = await o.startRendering(), L = r.getChannelData(0), R = buf.numberOfChannels > 1 ? r.getChannelData(1) : L;
  const N = 2048, hop = N / 2, B = N / 2 + 1, F = Math.max(1, Math.floor((len - N) / hop) + 1), hz = sr / N;
  const win = new Float32Array(N).map((_, i) => Math.sqrt(0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)));   // sqrt-Hann: perfect rebuild at 50 % overlap
  const Mr = new Float32Array(F * B), Mi = new Float32Array(F * B), mag = new Float32Array(F * B), cen = new Float32Array(F * B);
  const re = new Float64Array(N), im = new Float64Array(N), sre = new Float64Array(N), sim = new Float64Array(N);
  for (let f = 0; f < F; f++) {
    const o0 = f * hop;
    for (let i = 0; i < N; i++) { const l = L[o0 + i] || 0, rr = R[o0 + i] || 0; re[i] = (l + rr) * 0.5 * win[i]; im[i] = 0; sre[i] = (l - rr) * 0.5 * win[i]; sim[i] = 0; }
    fft(re, im); fft(sre, sim);
    for (let k = 0; k < B; k++) { const j = f * B + k, m = Math.hypot(re[k], im[k]), sd = Math.hypot(sre[k], sim[k]); Mr[j] = re[k]; Mi[j] = im[k]; mag[j] = m; cen[j] = m / (m + sd + 1e-9); }
    if (f % 300 === 0) { onProgress && onProgress(0.25 * f / F); await sleep(); }
  }
  const W = 17, h = W >> 1, tmp = new Float32Array(W), Hm = new Float32Array(F * B), Pm = new Float32Array(F * B);
  for (let f = 0; f < F; f++) {
    for (let k = 0; k < B; k++) {
      let n = 0; for (let d = -h; d <= h; d++) { const ff = f + d; if (ff >= 0 && ff < F) tmp[n++] = mag[ff * B + k]; } Hm[f * B + k] = median(tmp.subarray(0, n), n);
      n = 0; for (let d = -h; d <= h; d++) { const kk = k + d; if (kk >= 0 && kk < B) tmp[n++] = mag[f * B + kk]; } Pm[f * B + k] = median(tmp.subarray(0, n), n);
    }
    if (f % 150 === 0) { onProgress && onProgress(0.25 + 0.5 * f / F); await sleep(); }
  }
  // masks per instrument: (percussive or harmonic share) x (pitch range) [x centre of the stereo picture]
  const band = (k, lo, hi) => { const f = k * hz; return f >= lo && f < hi ? 1 : 0; };
  const PARTS = {
    kick: (pc, hc, k) => pc * band(k, 0, 150), snare: (pc, hc, k) => pc * band(k, 150, 5000), hats: (pc, hc, k) => pc * band(k, 5000, 20000),
    bass: (pc, hc, k) => hc * band(k, 0, 250), vocals: (pc, hc, k, c) => hc * band(k, 250, 5000) * c * c, chords: (pc, hc, k, c) => hc * (band(k, 250, 20000) - band(k, 250, 5000) * c * c),
  };
  const out = {}, names = Object.keys(PARTS), ac = X.ctx;
  for (let pi = 0; pi < names.length; pi++) {
    const fn = PARTS[names[pi]], y = new Float32Array(len);
    for (let f = 0; f < F; f++) {
      for (let k = 0; k < B; k++) {
        const j = f * B + k, hh = Hm[j] * Hm[j], pp = Pm[j] * Pm[j], t = hh + pp + 1e-12, g = fn(pp / t, hh / t, k, cen[j]);
        re[k] = Mr[j] * g; im[k] = Mi[j] * g; if (k > 0 && k < N / 2) { re[N - k] = re[k]; im[N - k] = -im[k]; }
      }
      for (let i = 0; i < N; i++) im[i] = -im[i]; fft(re, im);   // inverse FFT via conjugation
      const o0 = f * hop; for (let i = 0; i < N; i++) if (o0 + i < len) y[o0 + i] += re[i] / N * win[i];
    }
    const b = ac.createBuffer(1, len, sr); b.getChannelData(0).set(y); out[names[pi]] = b;
    onProgress && onProgress(0.75 + 0.25 * (pi + 1) / names.length); await sleep();
  }
  return out;
}
const EST = [
  { k: 'kick', name: 'Kick drum', tag: 'drums · low' }, { k: 'snare', name: 'Snare / claps', tag: 'drums · mid' }, { k: 'hats', name: 'Hi-hats / cymbals', tag: 'drums · high' },
  { k: 'bass', name: 'Bass', tag: 'tones · low' }, { k: 'vocals', name: 'Voice / lead', tag: 'tones · centre' }, { k: 'chords', name: 'Chords / pads / other', tag: 'tones · sides' },
];
function laneOf(b, r) { const d = b.getChannelData(0), sr = b.sampleRate, out = []; for (let i = 0; i < r.barE.length; i++) { const a = Math.floor((r.barStart + i * r.barLen) * sr), z = Math.min(d.length, Math.floor(a + r.barLen * sr)); let s = 0; for (let j = a; j < z; j += 4) s += d[j] * d[j]; out.push(Math.sqrt(s / Math.max(1, (z - a) / 4))); } return norm(out); }

/* ---------- Listen inside: play instruments or frequency bands on their own ---------- */
const LP = { srcs: [], nodes: {}, playing: false, start: 0, offset: 0, dur: 0, raf: 0, mode: 'inst', on: {}, solo: null, stems: null };
const lpPos = () => (LP.playing ? LP.offset + X.ctx.currentTime - LP.start : LP.offset);
const lpGain = (k) => (LP.solo ? (LP.solo === k ? 1 : 0) : LP.on[k] === false ? 0 : 1);
function lpApply() {
  Object.entries(LP.nodes).forEach(([k, g]) => g.gain.setTargetAtTime(lpGain(k), X.ctx.currentTime, 0.02));
  document.querySelectorAll('#k-listen [data-row]').forEach((r) => { const k = r.dataset.row; r.classList.toggle('off', lpGain(k) === 0); r.querySelector('[data-solo]').classList.toggle('on', LP.solo === k); r.querySelector('[data-on]').setAttribute('aria-pressed', String(LP.on[k] !== false)); });
}
function lpStop() {
  if (LP.playing) LP.offset = lpPos();
  LP.srcs.forEach((s) => { try { s.stop(); } catch (e) {} }); LP.srcs = []; LP.nodes = {}; LP.playing = false; cancelAnimationFrame(LP.raf); lpUi();
}
function lpPlay() {
  X.ensureCtx(); const ctx = X.ctx; decks.forEach((d) => { if (d.playing) X.pause(d); });
  if (LP.offset >= LP.dur - 0.05) LP.offset = 0;
  const t = ctx.currentTime + 0.05, start = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.start(t, LP.offset); LP.srcs.push(s); return s; };
  if (LP.mode === 'inst') Object.entries(LP.stems).forEach(([k, buf]) => { const g = ctx.createGain(); g.gain.value = lpGain(k); start(buf).connect(g); g.connect(ctx.destination); LP.nodes[k] = g; });
  else {
    const s = start(curBuf), mk = (type, f) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = 0.7; return b; };
    const lo = mk('lowpass', 250), mh = mk('highpass', 250), ml = mk('lowpass', 4000), hi = mk('highpass', 4000);
    const gl = ctx.createGain(), gm = ctx.createGain(), gh = ctx.createGain();
    s.connect(lo); lo.connect(gl); s.connect(mh); mh.connect(ml); ml.connect(gm); s.connect(hi); hi.connect(gh);
    [gl, gm, gh].forEach((g) => g.connect(ctx.destination)); LP.nodes = { low: gl, mid: gm, high: gh }; Object.keys(LP.nodes).forEach((k) => { LP.nodes[k].gain.value = lpGain(k); });
  }
  LP.start = t; LP.playing = true; lpUi();
  const tick = () => { const p = lpPos(); if (p >= LP.dur) { lpStop(); LP.offset = 0; lpUi(); return; } lpHead(p); LP.raf = requestAnimationFrame(tick); }; tick();
}
function lpHead(p) { const h = $('k-ph'); if (h) h.style.left = `calc(var(--lab) + (100% - var(--lab)) * ${Math.min(1, p / LP.dur)})`; const tm = $('k-lp-time'); if (tm) tm.textContent = `${fmt(p)} / ${fmt(LP.dur)}`; }
function lpUi() { const b = $('k-lp-play'); if (b) b.textContent = LP.playing ? '❚❚ Pause' : '▶ Play'; lpHead(lpPos()); }
function lpRows() {
  const r = cur, c = r.comp, n = c ? c.bars : r.barE.length;
  const sec = c ? c.plan.map((s) => `<span style="flex:${s.bars};--c:${SEC_COL[s.name]}">${s.name}</span>`).join('')
    : r.sections.map((s) => `<span style="flex:${Math.max(1, s.bars)};--c:${SEC_COL[s.name]}">${s.name}</span>`).join('');
  const rows = LP.mode === 'inst' && c ? c.inst.map((i) => ({ k: i.k, name: i.name, tag: i.band, lane: i.lane }))
    : LP.mode === 'inst' && LP.stems ? EST.map((e) => ({ ...e, lane: laneOf(LP.stems[e.k], r) }))
    : [{ k: 'low', name: 'Lows', tag: 'below 250 Hz', lane: r.bands.low }, { k: 'mid', name: 'Mids', tag: '250 Hz – 4 kHz', lane: r.bands.mid }, { k: 'high', name: 'Highs', tag: 'above 4 kHz', lane: r.bands.high }];
  return `<div class="k-tl" style="--n:${n}"><div class="k-secrow"><span class="k-lab"></span><div>${sec}</div></div>
    ${rows.map((x) => `<div class="k-row2" data-row="${x.k}"><span class="k-lab"><button class="k-sw" data-on="${x.k}" type="button" aria-pressed="true" aria-label="Hear ${x.name}"></button><b title="${x.tag}">${x.name}</b><button class="chip" data-solo="${x.k}" type="button">Solo</button></span><div class="k-cells">${x.lane.map((v) => `<i style="--v:${Math.min(1, v).toFixed(2)}"></i>`).join('')}</div></div>`).join('')}
    <div class="k-ph" id="k-ph"></div></div>`;
}
function lpRender() {
  const box = $('k-listen'); if (!box) return; const c = cur.comp;
  box.innerHTML = `<div class="row k-lp-top"><div class="seg" role="tablist"><button type="button" data-mode="inst" aria-pressed="${LP.mode === 'inst'}">Instruments${c ? '' : ' (estimated)'}</button><button type="button" data-mode="band" aria-pressed="${LP.mode === 'band'}">Lows · Mids · Highs</button></div>
    <button class="btn sm main" id="k-lp-play" type="button">▶ Play</button><span class="small" id="k-lp-time"></span></div>
    ${LP.mode === 'inst' && !LP.stems ? '<p class="small">D·MIX can split this song into drums, bass, voice and chords. It takes a few seconds and is an estimate: parts that share the same sound can leak into each other.</p><button class="btn" id="k-sep" type="button">Separate the instruments</button>' : ''}
    <p class="small">${LP.mode === 'inst' && !LP.stems ? '' : LP.mode === 'inst' ? 'Each instrument is its own track. Switch them on and off, or Solo one. Tap the timeline to jump.' : 'Hear the song split by pitch: Lows (kick, bass), Mids (snare, chords, voice), Highs (hi-hats, cymbals). Tap the timeline to jump.'}</p>
    ${LP.mode === 'inst' && !LP.stems ? '' : lpRows()}`;
  lpUi(); lpApply();
}
async function sepNow() {
  const b = $('k-sep'); if (b) { b.disabled = true; b.textContent = 'Separating… 0%'; }
  X.ensureCtx();
  try { LP.stems = await separate(curBuf, (p) => { const bb = $('k-sep'); if (bb) bb.textContent = `Separating… ${Math.round(p * 100)}%`; }); LP.dur = Math.min(LP.dur, LP.stems.kick.duration); }
  catch (e) { console.error(e); say('Sorry, this song could not be separated.'); }
  lpRender(); spRender();
}
async function lpPrepare() {
  LP.dur = curBuf.duration; LP.offset = 0; LP.on = {}; LP.solo = null; LP.mode = cur.comp ? 'inst' : 'band'; LP.stems = null;
  if (cur.comp) {
    say('Separating the instruments…'); const p = cur.p, stems = {};
    let have = X.stemsOf(p.id);
    if (!have) { await X.genDemo({ ...p, nocache: true }); have = X.stemsOf(p.id); }
    cur.comp.inst.forEach((i) => { stems[i.k] = have[i.k]; });
    LP.stems = stems; say('Done. Exact breakdown from the song’s score.');
  }
  lpRender();
}
if ($('know')) {
  $('know').addEventListener('click', (e) => {
    const t = e.target; if (!$('k-listen') || !$('k-listen').contains(t)) return;
    const m = t.closest('#k-listen [data-mode]'), on = t.closest('[data-on]'), so = t.closest('[data-solo]'), cell = t.closest('.k-cells');
    if (m) { const was = LP.playing; lpStop(); LP.mode = m.dataset.mode; LP.on = {}; LP.solo = null; lpRender(); if (was) lpPlay(); return; }
    if (t.closest('#k-sep')) { sepNow(); return; }
    if (t.closest('#k-lp-play')) { if (LP.mode === 'inst' && !LP.stems) { sepNow(); return; } LP.playing ? lpStop() : lpPlay(); return; }
    if (on) { const k = on.dataset.on; LP.on[k] = LP.on[k] === false; lpApply(); return; }
    if (so) { const k = so.dataset.solo; LP.solo = LP.solo === k ? null : k; lpApply(); return; }
    if (cell) { const r = cell.getBoundingClientRect(), was = LP.playing; lpStop(); LP.offset = Math.max(0, Math.min(LP.dur - 0.1, (e.clientX - r.left) / r.width * LP.dur)); if (was) lpPlay(); else lpUi(); }
  });
}


/* ---------- Sampler: pads for every part of the song and every instrument ---------- */
const SP = { pads: [], live: {}, loop: true };
const PAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'q', 'w', 'e', 'r', 't', 'y'];
function spStopAll() { Object.keys(SP.live).forEach(spStop); }
function spStop(i) { const s = SP.live[i]; if (!s) return; try { s.stop(); } catch (e) {} delete SP.live[i]; const el = document.querySelector(`#k-sampler [data-pad="${i}"]`); if (el) el.classList.remove('on'); }
function spHit(i) {
  const pad = SP.pads[i]; if (!pad) return; X.ensureCtx(); const ctx = X.ctx;
  if (SP.live[i]) { spStop(i); return; }
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = pad.buf; g.gain.value = 0.9; s.connect(g); g.connect(ctx.destination);
  // start on the next beat of a playing deck, so loops land in time with your mix
  const lead = decks.find((d) => d.playing && d.bpm), now = ctx.currentTime + 0.02;
  let at = now; if (lead) { const bl = 60 / (lead.bpm * X.eff(lead)), p = X.pos(lead); at = now + ((bl - (p % bl)) % bl); }
  if (SP.loop) { s.loop = true; s.loopStart = pad.t; s.loopEnd = pad.t + pad.len; s.start(at, pad.t); }
  else { s.start(at, pad.t, pad.len); s.onended = () => { if (SP.live[i] === s) spStop(i); }; }
  SP.live[i] = s; const el = document.querySelector(`#k-sampler [data-pad="${i}"]`); if (el) { el.classList.add('on'); el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
}
function spRender() {
  const box = $('k-sampler'); if (!box || !cur) return; const r = cur, pads = [];
  const barLen = r.comp ? 240 / r.comp.tempo : r.barLen;
  if (r.comp) {
    r.comp.plan.forEach((s) => pads.push({ label: s.name, sub: `1 bar from ${fmt(s.t0)}`, buf: curBuf, t: s.t0, len: barLen, col: SEC_COL[s.name] }));
    const drop = r.comp.plan.find((s) => s.name === 'Drop');
    r.comp.inst.forEach((i) => pads.push({ label: i.name, sub: 'from the drop', buf: LP.stems[i.k], t: drop.t0, len: barLen, col: '#8a1a35' }));
  } else {
    r.sections.slice(0, 8).forEach((s) => pads.push({ label: s.name, sub: `1 bar from ${fmt(s.t0)}`, buf: curBuf, t: Math.max(r.barStart, s.t0), len: barLen, col: SEC_COL[s.name] || '#6f6560' }));
    const big = [...r.sections].sort((a, b) => b.level - a.level || b.bars - a.bars)[0], big0 = () => big;
    if (LP.stems && !r.comp && big0()) EST.forEach((e) => pads.push({ label: e.name, sub: 'separated, 1 bar', buf: LP.stems[e.k], t: big0().t0, len: barLen, col: '#8a1a35' }));
    for (let k = 1; pads.length < 12 && big && big.t0 + (k + 1) * barLen <= big.t1; k++) pads.push({ label: `${big.name} bar ${k + 1}`, sub: fmt(big.t0 + k * barLen), buf: curBuf, t: big.t0 + k * barLen, len: barLen, col: SEC_COL[big.name] || '#6f6560' });
  }
  SP.pads = pads.slice(0, PAD_KEYS.length);
  box.innerHTML = `<div class="row k-sp-top"><label class="k-sp-loop"><input type="checkbox" id="k-sp-loop" ${SP.loop ? 'checked' : ''}> Loop pads</label><button class="btn sm" id="k-sp-stop" type="button">Stop all</button><span class="small">Tap a pad or press its key. Pads start on the beat and play over your mix.</span></div>
    <div class="k-pads">${SP.pads.map((p, i) => `<button class="k-pad" data-pad="${i}" type="button" style="--c:${p.col}"><kbd>${PAD_KEYS[i].toUpperCase()}</kbd><b>${esc(p.label)}</b><span>${esc(p.sub)}</span></button>`).join('')}</div>`;
}
if ($('know')) {
  $('know').addEventListener('click', (e) => {
    const pad = e.target.closest('#k-sampler [data-pad]'); if (pad) { spHit(+pad.dataset.pad); return; }
    if (e.target.closest('#k-sp-stop')) spStopAll();
  });
  $('know').addEventListener('change', (e) => { if (e.target.id === 'k-sp-loop') SP.loop = e.target.checked; });
  // pad keys win while Know it is open
  window.addEventListener('keydown', (e) => {
    if ($('know').hidden || !SP.pads.length || e.metaKey || e.ctrlKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    const i = PAD_KEYS.indexOf(e.key.toLowerCase()); if (i < 0 || i >= SP.pads.length) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) spHit(i);
  }, true);
}

X.know = { separate, quickGenre, analyse, lyrics, get result() { return cur; } };
}
}

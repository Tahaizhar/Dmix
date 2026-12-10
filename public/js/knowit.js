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
  const barE = [], barK = [], barS = [], barH = [], barB = [], barV = [], barP = [], barL = [];
  const kTh = mean([...fK]) * 1.4, hTh = mean([...fH]) * 1.2, sTh = mean([...fS]) * 1.3;
  for (let b = 0; b < bars; b++) {
    const f0 = bar0 + b * barF, f1 = f0 + barF; barE.push(at(rms, f0, f1));
    let kh = 0, hh = 0, sh = 0; for (let q = 0; q < 16; q++) { const fr = Math.round(f0 + q * beatF / 4); if ((fK[fr] || 0) > kTh) kh++; if ((fH[fr] || 0) > hTh) hh++; if ((fS[fr] || 0) > sTh) sh++; }
    barK.push(kh / 4); barH.push(hh / 4); barS.push(sh / 4);
    let gl = 0, gn = 0; for (let f = Math.max(1, Math.floor(f0)); f < Math.min(F, Math.ceil(f1)); f++) { gl += glideAt(f); gn++; }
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
    sections: segs.map(({ name, t0, t1, bars, l }) => ({ name, t0, t1, bars, level: l })), drums, instruments: inst, barE: sm, barStart: bar0 / fps, barLen: barF / fps };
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
  if (busy) return; busy = true; cur = null; curBuf = buf; curDeck = deck; $('k-out').innerHTML = '';
  say(`Listening to “${name}”…`); prog(0.05);
  try {
    cur = await analyse(buf, name, bpm, prog);
    if (deck) { deck.genre = cur.genre; deck.genreFor = deck.buffer; }
    render(); say('Done. Everything below is estimated from the sound.');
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
  <h4 class="k-h">Instruments</h4>
  <div class="k-inst">${r.instruments.map((i) => `<div class="k-i"><div class="k-it"><b>${i.name}</b><span class="k-v k-${i.verdict === 'Strong' ? 's' : i.verdict === 'Some' ? 'm' : 'n'}">${i.verdict}</span></div><span class="small">${i.what} · in ${pct(i.score)} of the song</span><div class="k-lane">${i.lane.map((v) => `<i style="--v:${v.toFixed(2)}"></i>`).join('')}</div></div>`).join('')}</div>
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
  g.fillStyle = css.getPropertyValue('--quiet') || '#999'; g.font = `${11 * (window.devicePixelRatio || 1)}px DM Sans, sans-serif`;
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
}
X.know = { quickGenre, analyse, lyrics, get result() { return cur; } };
}
}

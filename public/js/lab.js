// DMIX ML Lab
// Dataset -> audio features -> k-nearest-neighbours style classifier, tested with
// leave-one-out cross-validation -> metrics, confusion matrix, PCA feature map,
// permutation feature importance, BPM-detector accuracy, recommender, CSV/JSON export.
{
const X = window.DMIX;
if (X) {
const { DEMOS, STYLES, genDemo, detectBPM, decks, loadTrack, demoTrack, Data, toast, esc, $, download, other } = X;

const FEATS = [
  ['bpm', 'Tempo'], ['kicks', 'Kicks per beat'], ['hats', 'Hi-hats per beat'], ['melody', 'Melodic movement'],
  ['centroid', 'Brightness'], ['rolloff', 'Roll-off'], ['flatness', 'Noisiness'],
  ['midDb', 'Mid level (dB)'], ['highDb', 'Treble level (dB)'], ['rms', 'Loudness'],
  ['dyn', 'Dynamics'], ['zcr', 'Zero-crossings'], ['onsets', 'Onsets per second'],
];
const STYLE_LIST = Object.keys(STYLES);
const COLORS = ['#800020', '#d4677f', '#e0a458', '#4f9d9a', '#7a8fb3', '#9b6fb0', '#8a8a8a', '#c9b79c'];
const colorOf = (s) => COLORS[STYLE_LIST.indexOf(s) % COLORS.length];
const pct = (v) => (v * 100).toFixed(0) + '%';
const sleep = () => new Promise((r) => setTimeout(r, 0));
const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
const std = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((v) => (v - m) ** 2))); };
function rng(seed) { let t = seed >>> 0; return () => { t += 0x6d2b79f5; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }

/* ---------- audio features ---------- */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2, tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}
function mono(buf, maxSec = 12) {
  const sr = buf.sampleRate, n = Math.min(buf.length, Math.floor(sr * maxSec)), st = Math.floor((buf.length - n) / 2), out = new Float32Array(n);
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) out[i] += d[st + i] / buf.numberOfChannels; }
  return out;
}
function extract(buf, bpm) {
  const sr = buf.sampleRate, x = mono(buf), N = sr > 30000 ? 2048 : 1024, hop = N / 2, half = N / 2, hz = sr / N;
  const win = new Float32Array(N).map((_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)));
  const re = new Float64Array(N), im = new Float64Array(N), mags = new Float64Array(half);
  let prev = null; const cents = [], rolls = [], flats = [], rmsA = [], flux = [], fLow = [], fMid = [], fHigh = []; let lowE = 0, midE = 0, highE = 0;
  for (let s = 0; s + N <= x.length; s += hop) {
    let e = 0; for (let i = 0; i < N; i++) { const v = x[s + i]; re[i] = v * win[i]; im[i] = 0; e += v * v; }
    rmsA.push(Math.sqrt(e / N)); fft(re, im);
    let tot = 0, wsum = 0, logSum = 0, fl = 0, flL = 0, flM = 0, flH = 0;
    for (let k = 1; k < half; k++) {
      const m = Math.hypot(re[k], im[k]), p = m * m, f = k * hz; mags[k] = m; tot += p; wsum += f * p; logSum += Math.log(p + 1e-12);
      if (f < 250) lowE += p; else if (f < 4000) midE += p; else highE += p;
      if (prev) { const up = Math.max(0, m - prev[k]); fl += up; if (f < 200) flL += up; else if (f > 5000) flH += up; else if (f > 300 && f < 3000) flM += up; }
    }
    if (tot > 1e-9) {
      cents.push(wsum / tot); flats.push(Math.exp(logSum / (half - 1)) / (tot / (half - 1)));
      let c = 0, k = 1; for (; k < half && c < 0.85 * tot; k++) c += mags[k] * mags[k]; rolls.push(k * hz);
    }
    flux.push(fl); fLow.push(flL); fMid.push(flM); fHigh.push(flH); prev = Float64Array.from(mags);
  }
  let zc = 0; for (let i = 1; i < x.length; i++) if ((x[i - 1] >= 0) !== (x[i] >= 0)) zc++;
  const secs = x.length / sr, th = mean(flux) + 0.5 * std(flux), minGap = Math.ceil(0.1 * sr / hop);
  const peaks = (a, gap, k = 0.5) => { const t = mean(a) + k * std(a); let n = 0, last = -gap; for (let i = 1; i < a.length - 1; i++) if (a[i] > t && a[i] >= a[i - 1] && a[i] >= a[i + 1] && i - last >= gap) { n++; last = i; } return n; };
  const onsets = peaks(flux, minGap), beatsPerSec = (bpm || 120) / 60;
  const kicks = peaks(fLow, Math.ceil(0.15 * sr / hop), 0.8) / secs / beatsPerSec;   // low-band hits per beat
  const hats = peaks(fHigh, Math.ceil(0.05 * sr / hop), 0.3) / secs / beatsPerSec;  // high-band hits per beat
  const tot = lowE + midE + highE || 1, r = mean(rmsA), dB = (x) => 10 * Math.log10(x / tot + 1e-9);
  return { bpm: bpm || 120, kicks, hats, melody: mean(fMid) / (mean(flux) + 1e-9), centroid: mean(cents), rolloff: mean(rolls), flatness: mean(flats),
    low: lowE / tot, mid: midE / tot, high: highE / tot, midDb: dB(midE), highDb: dB(highE), rms: r, dyn: std(rmsA) / (r + 1e-9), zcr: zc / secs, onsets: onsets / secs };
}
const vec = (f) => FEATS.map(([k]) => f[k]);

/* ---------- model: standardise + k-nearest neighbours ---------- */
function fitScaler(rows) {
  const d = rows[0].length, mu = [], sd = [];
  for (let j = 0; j < d; j++) { const col = rows.map((r) => r[j]); mu.push(mean(col)); sd.push(std(col) || 1); }
  return (r) => r.map((v, j) => (v - mu[j]) / sd[j]);
}
const dist = (a, b) => Math.sqrt(a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0));
function knn(trainZ, trainY, q, k) {
  const nn = trainZ.map((z, i) => ({ d: dist(z, q), y: trainY[i] })).sort((a, b) => a.d - b.d).slice(0, k);
  const votes = {}; let tot = 0; nn.forEach(({ d, y }) => { const w = 1 / (d + 1e-6); votes[y] = (votes[y] || 0) + w; tot += w; });
  const probs = Object.entries(votes).map(([s, v]) => ({ style: s, p: v / tot })).sort((a, b) => b.p - a.p);
  return { label: probs[0].style, probs };
}
function loocv(rows, labels, k) {
  return rows.map((r, i) => {
    const tr = rows.filter((_, j) => j !== i), ty = labels.filter((_, j) => j !== i), sc = fitScaler(tr);
    return knn(tr.map(sc), ty, sc(r), k);
  });
}
function metrics(labels, preds) {
  const cls = STYLE_LIST.filter((s) => labels.includes(s)), idx = Object.fromEntries(cls.map((c, i) => [c, i]));
  const cm = cls.map(() => cls.map(() => 0)); labels.forEach((t, i) => { if (idx[preds[i]] != null) cm[idx[t]][idx[preds[i]]]++; });
  const acc = labels.filter((t, i) => t === preds[i]).length / labels.length;
  const per = cls.map((c, i) => {
    const tp = cm[i][i], fp = cls.reduce((s, _, r) => s + (r !== i ? cm[r][i] : 0), 0), fn = cm[i].reduce((s, v, cI) => s + (cI !== i ? v : 0), 0);
    const p = tp + fp ? tp / (tp + fp) : 0, r = tp + fn ? tp / (tp + fn) : 0;
    return { style: c, precision: p, recall: r, f1: p + r ? 2 * p * r / (p + r) : 0 };
  });
  return { acc, macroF1: mean(per.map((x) => x.f1)), per, cm, classes: cls };
}
function pca2(rows) {
  const Z = rows.map(fitScaler(rows)), d = Z[0].length, n = Z.length;
  const C = [...Array(d)].map((_, i) => [...Array(d)].map((_, j) => Z.reduce((s, z) => s + z[i] * z[j], 0) / (n - 1)));
  const total = C.reduce((s, r, i) => s + r[i], 0), comps = [], vals = [];
  for (let c = 0; c < 2; c++) {
    let v = [...Array(d)].map((_, i) => 1 / Math.sqrt(d) + i * 1e-3), lam = 0;
    for (let it = 0; it < 200; it++) {
      const w = C.map((r) => r.reduce((s, x, j) => s + x * v[j], 0)), nrm = Math.hypot(...w) || 1;
      lam = nrm; v = w.map((x) => x / nrm);
    }
    comps.push(v); vals.push(lam);
    for (let i = 0; i < d; i++) for (let j = 0; j < d; j++) C[i][j] -= lam * v[i] * v[j];
  }
  return { points: Z.map((z) => comps.map((v) => z.reduce((s, x, j) => s + x * v[j], 0))), explained: vals.map((l) => l / total) };
}

/* ---------- experiment ---------- */
let run = null, busy = false, session = [];
const bar = (p) => { $('lab-bar').style.width = (p * 100).toFixed(1) + '%'; };
const say = (m) => { $('lab-status').textContent = m; };
async function buildDataset(perStyle, noise) {
  const songs = [], R = rng(Date.now() & 0xffff), F = [1, 0.93, 1.07, 0.96, 1.04], SH = [0, 2, -3, 5, -2];
  const total = STYLE_LIST.length * perStyle; let done = 0;
  for (const style of STYLE_LIST) {
    const bases = DEMOS.filter((d) => d.style === style);
    for (let v = 0; v < perStyle; v++) {
      const base = bases[v % bases.length], bpm = Math.round(base.bpm * F[v % F.length]);
      say(`Building dataset: ${style} song ${v + 1} of ${perStyle} (${bpm} BPM)…`);
      const buf = await genDemo({ id: `ds-${style}-${v}`, name: `${base.name} v${v + 1}`, bpm, style, root: base.root.map((r) => r + SH[v % SH.length]), sr: 22050, nocache: true });
      if (noise > 0 && v > 0) for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c), g = 0.75 + R() * 0.5, a = noise * (0.5 + R()); for (let i = 0; i < d.length; i++) d[i] = d[i] * g + (R() * 2 - 1) * a; }
      const det = await detectBPM(buf).catch(() => null);
      songs.push({ name: `${base.name} v${v + 1}`, style, baseId: base.id, isBase: v === 0 && base.bpm === bpm, bpmTrue: bpm, bpmDet: det, f: extract(buf, det) });
      bar(0.8 * ++done / total); await sleep();
    }
  }
  return songs;
}
async function runExperiment() {
  if (busy) return; busy = true; $('lab-run').disabled = true; $('lab-csv').disabled = $('lab-json').disabled = true;
  const perStyle = +$('lab-n').value, k = +$('lab-k').value, noise = +$('lab-noise').value, t0 = performance.now();
  try {
    bar(0); const songs = await buildDataset(perStyle, noise);
    say('Training and testing the classifier (leave-one-out)…'); await sleep();
    const rows = songs.map((s) => vec(s.f)), labels = songs.map((s) => s.style);
    const preds = loocv(rows, labels, k); songs.forEach((s, i) => { s.pred = preds[i].label; s.conf = preds[i].probs[0].p; });
    const m = metrics(labels, preds.map((p) => p.label)); bar(0.85);
    const kSweep = [1, 3, 5, 7].filter((kk) => kk < rows.length).map((kk) => ({ k: kk, acc: metrics(labels, loocv(rows, labels, kk).map((p) => p.label)).acc }));
    say('Measuring which features matter…'); await sleep();
    const R = rng(42), importance = FEATS.map(([key, label], j) => {
      const drops = [0, 1, 2].map(() => {
        const col = rows.map((r) => r[j]); for (let i = col.length - 1; i > 0; i--) { const q = Math.floor(R() * (i + 1)); [col[i], col[q]] = [col[q], col[i]]; }
        const pr = rows.map((r, i) => r.map((v, jj) => (jj === j ? col[i] : v)));
        return m.acc - metrics(labels, loocv(pr, labels, k).map((p) => p.label)).acc;
      });
      return { feature: key, label, drop: mean(drops) };
    }).sort((a, b) => b.drop - a.drop);
    bar(0.95);
    const bpmRows = songs.map((s) => {
      const d = s.bpmDet, err = d ? Math.abs(d - s.bpmTrue) : null, rel = d ? err / s.bpmTrue : 1;
      const octave = d ? [1, 2, 0.5, 3, 1 / 3].some((f) => Math.abs(d * f - s.bpmTrue) / s.bpmTrue <= 0.04) : false;
      s.bpmErr = err; s.bpmOk = rel <= 0.04; s.bpmOctaveOk = octave; return s;
    });
    const errs = bpmRows.filter((s) => s.bpmErr != null).map((s) => s.bpmErr);
    const bpm = { acc1: mean(bpmRows.map((s) => (s.bpmOk ? 1 : 0))), acc2: mean(bpmRows.map((s) => (s.bpmOctaveOk ? 1 : 0))), mae: errs.length ? mean(errs) : null, missed: bpmRows.filter((s) => s.bpmDet == null).length };
    const p = pca2(rows), scale = fitScaler(rows);
    run = {
      createdAt: new Date().toISOString(), config: { songsPerStyle: perStyle, k, noise, styles: STYLE_LIST, features: FEATS.map(([kk]) => kk), validation: 'leave-one-out cross-validation', model: 'k-nearest neighbours (distance-weighted, z-score features)' },
      metrics: { accuracy: m.acc, macroF1: m.macroF1, chance: 1 / m.classes.length, perClass: m.per, bpm }, confusion: { labels: m.classes, matrix: m.cm },
      kSweep, importance, pca: { explained: p.explained }, seconds: (performance.now() - t0) / 1000,
      songs: songs.map((s, i) => ({ name: s.name, style: s.style, predicted: s.pred, confidence: s.conf, correct: s.pred === s.style, bpmTrue: s.bpmTrue, bpmDetected: s.bpmDet, bpmError: s.bpmErr, features: s.f, pca: p.points[i] })),
      _model: { rows, labels, scale, songs },
    };
    render(run); bar(1);
    say(`Done in ${run.seconds.toFixed(0)} s: ${songs.length} songs, ${m.classes.length} styles, k = ${k}.`);
    $('lab-csv').disabled = $('lab-json').disabled = false;
    try {
      const { _model, ...results } = run;
      await Data.saveExperiment({ kind: 'ml-lab', summary: { accuracy: m.acc, macroF1: m.macroF1, bpmAcc: bpm.acc1, bpmMae: bpm.mae, songs: songs.length, k, noise }, results: { ...results, songs: results.songs.map(({ pca, ...s }) => s) } });
      loadHistory(); X.refreshStats();
    } catch (e) { say($('lab-status').textContent + ' (Could not save it to the database.)'); }
    toast(`<b>${pct(m.acc)}</b><span>Style accuracy · ML experiment done</span>`, true);
  } catch (e) {
    say('The experiment stopped: ' + (e && e.message ? e.message : 'error'));
  } finally { busy = false; $('lab-run').disabled = false; }
}

/* ---------- rendering ---------- */
const hbar = (label, v, txt, max = 1) => `<div class="hb"><span>${esc(label)}</span><div><i style="width:${Math.max(0, Math.min(100, v / max * 100)).toFixed(1)}%"></i></div><b>${esc(txt)}</b></div>`;
function render(r) {
  const M = r.metrics;
  $('kpi-acc').textContent = pct(M.accuracy); $('kpi-acc-s').textContent = `chance would be ${pct(M.chance)}`;
  $('kpi-f1').textContent = M.macroF1.toFixed(2); $('kpi-f1-s').textContent = 'average over styles, 1.00 = perfect';
  $('kpi-bpm').textContent = pct(M.bpm.acc1); $('kpi-bpm-s').textContent = `${pct(M.bpm.acc2)} allowing half/double tempo`;
  $('kpi-mae').textContent = M.bpm.mae == null ? '–' : M.bpm.mae.toFixed(1); $('kpi-mae-s').textContent = 'BPM off on average' + (M.bpm.missed ? ` · ${M.bpm.missed} not detected` : '');
  const { labels: L, matrix: cm } = r.confusion, mx = Math.max(1, ...cm.flat());
  $('lab-cm').innerHTML = `<table class="cm"><thead><tr><th></th>${L.map((l) => `<th>${esc(l)}</th>`).join('')}</tr></thead><tbody>${cm.map((row, i) => `<tr><th>${esc(L[i])}</th>${row.map((v, j) => `<td class="${i === j ? 'diag' : ''}${v / mx > 0.55 ? ' dark' : ''}" style="--a:${(v / mx).toFixed(2)}">${v || ''}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const pts = r.songs.map((s) => s.pca), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), W = 520, H = 300, pad = 22;
  const sx = (v) => pad + (v - x0) / (x1 - x0 || 1) * (W - 2 * pad), sy = (v) => H - pad - (v - y0) / (y1 - y0 || 1) * (H - 2 * pad);
  $('lab-pca').innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="pca" role="img" aria-label="Songs placed by their features, coloured by style"><line x1="${pad}" y1="${H - pad}" x2="${W - pad}" y2="${H - pad}" class="ax"/><line x1="${pad}" y1="${pad}" x2="${pad}" y2="${H - pad}" class="ax"/>
    <text x="${W - pad}" y="${H - 6}" text-anchor="end" class="axl">PC1 · ${pct(r.pca.explained[0])} of variation</text><text x="${pad + 4}" y="${pad - 6}" class="axl">PC2 · ${pct(r.pca.explained[1])}</text>
    ${r.songs.map((s, i) => `<circle cx="${sx(pts[i][0]).toFixed(1)}" cy="${sy(pts[i][1]).toFixed(1)}" r="6.5" fill="${s.correct ? colorOf(s.style) : 'none'}" stroke="${colorOf(s.style)}" stroke-width="2.5"><title>${esc(s.name)} · ${esc(s.style)}${s.correct ? '' : ' · predicted ' + esc(s.predicted)}</title></circle>`).join('')}</svg>
    <div class="legend">${L.map((l) => `<span><i style="background:${colorOf(l)}"></i>${esc(l)}</span>`).join('')}<span><i class="hollow"></i>misclassified</span></div>`;
  $('lab-k-chart').innerHTML = r.kSweep.map((x) => hbar(`k = ${x.k}${x.k === r.config.k ? ' (used)' : ''}`, x.acc, pct(x.acc))).join('');
  const maxDrop = Math.max(0.01, ...r.importance.map((x) => x.drop));
  $('lab-imp').innerHTML = r.importance.map((x) => hbar(x.label, x.drop, (x.drop >= 0 ? '−' : '+') + Math.abs(x.drop * 100).toFixed(0) + ' pts', maxDrop)).join('');
}
async function loadHistory() {
  let list = []; try { list = await Data.listExperiments(); } catch (e) {}
  $('lab-hist').innerHTML = list.length ? list.slice(0, 12).map((x) => `<div class="item"><b>${esc(new Date(x.createdAt).toLocaleString())}</b>
    <span>Style accuracy <b class="hl">${pct(x.summary.accuracy || 0)}</b> · F1 ${(x.summary.macroF1 || 0).toFixed(2)}</span>
    <span>BPM accuracy ${pct(x.summary.bpmAcc || 0)} · ${x.summary.songs} songs · k = ${x.summary.k} · noise ${x.summary.noise}</span></div>`).join('') : '<p class="empty">No experiments saved yet.</p>';
}

/* ---------- try it on a deck ---------- */
async function analyseDeck(i) {
  const d = decks[i];
  if (!d.buffer) { $('lab-pred').innerHTML = `<p class="empty">Load a song on Deck ${d.k.toUpperCase()} first.</p>`; return; }
  if (!run) { $('lab-pred').innerHTML = '<p class="empty">Running the experiment first: it trains the model…</p>'; await runExperiment(); if (!run) return; }
  const { rows, labels, scale, songs } = run._model, f = extract(d.buffer, d.bpm), q = scale(vec(f));
  const out = knn(rows.map(scale), labels, q, run.config.k);
  session = session.filter((s) => s.id !== (d.track && d.track.id)); if (d.track) session.push({ id: d.track.id, track: d.track, z: q, bpm: d.bpm, style: out.label });
  const cands = [
    ...DEMOS.map((p) => { const s = songs.find((x) => x.baseId === p.id && x.isBase) || songs.find((x) => x.baseId === p.id); return s && { id: 'demo-' + p.id, track: demoTrack(p), z: scale(vec(s.f)), bpm: p.bpm }; }).filter(Boolean),
    ...session,
  ].filter((c) => !(d.track && c.id === d.track.id));
  const myBpm = (d.bpm || 120) * d.rate, cos = (a, b) => { let s = 0, na = 0, nb = 0; for (let j = 1; j < a.length; j++) { s += a[j] * b[j]; na += a[j] * a[j]; nb += b[j] * b[j]; } return s / (Math.sqrt(na * nb) || 1); };
  const recs = cands.map((c) => { const sim = (cos(q, c.z) + 1) / 2, compat = Math.max(0, 1 - Math.abs(c.bpm / myBpm - 1) / 0.12); return { ...c, sim, compat, score: 0.6 * sim + 0.4 * compat }; })
    .sort((a, b) => b.score - a.score).filter((c, idx, arr) => arr.findIndex((x) => x.id === c.id) === idx).slice(0, 3);
  const tgt = other(d);
  $('lab-pred').innerHTML = `<div class="pred"><h4>Deck ${d.k.toUpperCase()}: ${esc(d.name)}</h4>
    <p class="small">${(d.bpm || 0).toFixed(0)} BPM · ${f.kicks.toFixed(2)} kicks and ${f.hats.toFixed(2)} hi-hats per beat · brightness ${Math.round(f.centroid)} Hz · bass share ${pct(f.low)}</p>
    ${out.probs.slice(0, 3).map((p, j) => hbar(j === 0 ? `${p.style} (prediction)` : p.style, p.p, pct(p.p))).join('')}</div>
    <div class="pred"><h4>Play next on Deck ${tgt.k.toUpperCase()}</h4>${recs.map((c, j) => `<div class="rec"><div><b>${esc(c.track.title)}</b><span>${c.bpm.toFixed(0)} BPM · sound match ${pct(c.sim)} · tempo match ${pct(c.compat)}</span></div><button class="btn sm" data-rec="${j}">Load to ${tgt.k.toUpperCase()}</button></div>`).join('') || '<p class="empty">No suggestions yet.</p>'}</div>`;
  $('lab-pred').querySelectorAll('[data-rec]').forEach((b) => b.addEventListener('click', () => loadTrack(tgt, recs[+b.dataset.rec].track)));
}

/* ---------- export ---------- */
function toCSV(r) {
  const head = ['song', 'style', 'predicted', 'correct', 'confidence', 'bpm_true', 'bpm_detected', 'bpm_error', ...FEATS.map(([k]) => k)];
  const q = (v) => { const s = v == null ? '' : typeof v === 'number' ? (Number.isInteger(v) ? String(v) : v.toFixed(5)) : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [head.join(','), ...r.songs.map((s) => [s.name, s.style, s.predicted, s.correct, s.confidence, s.bpmTrue, s.bpmDetected, s.bpmError, ...FEATS.map(([k]) => s.features[k])].map(q).join(','))].join('\n');
}
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
$('lab-run').addEventListener('click', runExperiment);
$('lab-csv').addEventListener('click', () => { if (run) download(`dmix-ml-results-${stamp()}.csv`, toCSV(run)); });
$('lab-json').addEventListener('click', () => { if (run) { const { _model, ...r } = run; download(`dmix-ml-results-${stamp()}.json`, JSON.stringify(r, null, 2)); } });
$('lab-a').addEventListener('click', () => analyseDeck(0));
$('lab-b').addEventListener('click', () => analyseDeck(1));
window.addEventListener('dmix-ready', loadHistory);
function predictProbs(f) { const { rows, labels, scale } = run._model; return knn(rows.map(scale), labels, scale(vec(f)), run.config.k).probs; }
window.DMIX.lab = { extract, knn, loocv, metrics, pca2, runExperiment, predictProbs, predict: (f) => predictProbs(f)[0].style, get run() { return run; } };
}
}

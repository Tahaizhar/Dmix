// DMIX Studio: two decks, BPM detection + sync, 3-band EQ, crossfader,
// free music browser, recording and an editable remix library.
{
const DEMOS = [
  { id: 'groove', name: 'Burgundy Groove', bpm: 124, style: 'house', root: [45, 45, 48, 43] },
  { id: 'night', name: 'Night Shift', bpm: 128, style: 'techno', root: [40, 40, 43, 38] },
  { id: 'mirror', name: 'Mirror Ball', bpm: 118, style: 'disco', root: [45, 50, 43, 48] },
  { id: 'lagos', name: 'Lagos Lights', bpm: 110, style: 'afro', root: [43, 43, 48, 46] },
  { id: 'sunrise', name: 'Sunrise Run', bpm: 138, style: 'trance', root: [45, 41, 48, 43] },
  { id: 'brick', name: 'Brick Lane Bounce', bpm: 90, style: 'hiphop', root: [41, 41, 44, 39] },
  { id: 'velvet', name: 'Velvet Slow', bpm: 100, style: 'chill', root: [50, 48, 46, 45] },
  { id: 'sprint', name: 'Sprint Pulse', bpm: 140, style: 'techno', root: [42, 42, 45, 40] },
  { id: 'jungle', name: 'Jungle Pressure', bpm: 172, style: 'dnb', root: [38, 38, 41, 36] },
  { id: 'calor', name: 'Calor Nocturno', bpm: 95, style: 'reggaeton', root: [45, 45, 43, 48] },
  { id: 'rain', name: 'Rain on Glass', bpm: 80, style: 'lofi', root: [50, 48, 45, 47] },
  { id: 'trapdoor', name: 'Trap Door', bpm: 140, style: 'trap', root: [37, 37, 40, 35] },
  { id: 'wobble', name: 'Wobble Theory', bpm: 140, style: 'dubstep', root: [36, 36, 39, 34] },
  { id: 'strut', name: 'Midnight Strut', bpm: 108, style: 'funk', root: [40, 45, 43, 38] },
  { id: 'drift', name: 'Cloud Drift', bpm: 70, style: 'ambient', root: [48, 45, 50, 43] },
  { id: 'twostep', name: 'Two Step Tuesday', bpm: 132, style: 'garage', root: [44, 44, 47, 42] },
  { id: 'voices', name: 'Voices in the Machine', bpm: 130, style: 'techno', root: [45, 45, 41, 43], vox: { steps: [0, 0.75, 1.5, 2.5, 3], deg: [4, 4, 2, 0, 2], vowels: 'aoaei', len: 0.6 } },
  { id: 'saytwice', name: 'Say It Twice', bpm: 124, style: 'house', root: [48, 45, 41, 43], vox: { steps: [0.5, 1, 2.5, 3], deg: [2, 4, 4, 7], vowels: 'oaoa', len: 0.45 } },
  { id: 'nightcall', name: 'Night Call', bpm: 136, style: 'techno', root: [40, 40, 43, 38], vox: { steps: [0, 2], deg: [7, 4], vowels: 'au', len: 1.6 } },
];
const Q16 = [0.25, 0.5, 0.75, 1.25, 1.5, 1.75, 2.25, 2.5, 2.75, 3.25, 3.5, 3.75];
const STYLES = {
  house: { kick: [0, 1, 2, 3], snare: [1, 3], hats: [0.5, 1.5, 2.5, 3.5], hatV: 0.22, bass: [0.5, 1.5, 2.5, 3.5], bassLen: 0.42, pad: 0.04,
    lead: { wave: 'square', steps: [0, 0.75, 1.5, 2, 2.75, 3.5], deg: [0, 2, 4, 2, 4, 6], len: 0.18, vol: 0.035 } },
  techno: { kick: [0, 1, 2, 3], snare: [1, 3], hats: [0.5, 1.5, 2.5, 3.5, ...Q16], hatV: 0.1, bass: Q16, bassLen: 0.2, pad: 0.025,
    lead: { wave: 'sawtooth', steps: [0, 1.5, 3], deg: [0, 0, 3], len: 0.12, vol: 0.03 } },
  chill: { kick: [0, 2], snare: [1, 3], snareV: 0.18, hats: [0.5, 1.5, 2.5, 3.5], hatV: 0.1, bass: [0, 1.5, 2, 3.5], bassLen: 0.8, pad: 0.07,
    lead: { wave: 'triangle', steps: [0, 1, 2.5, 3], deg: [4, 2, 0, 2], len: 0.7, vol: 0.05 } },
  hiphop: { kick: [0, 1.75, 2.5], snare: [1, 3], snareV: 0.36, hats: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], hatV: 0.12, bass: [0, 1.75, 2.5], bassLen: 0.6, pad: 0.045,
    lead: { wave: 'triangle', steps: [0, 0.5, 1, 2, 2.5, 3], deg: [0, 2, 4, 0, 2, 6], len: 0.35, vol: 0.05 } },
  trance: { kick: [0, 1, 2, 3], snare: [1, 3], snareV: 0.2, hats: [0.5, 1.5, 2.5, 3.5], hatV: 0.2, bass: Q16, bassLen: 0.18, pad: 0.05,
    lead: { wave: 'sawtooth', steps: [0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75], deg: [0, 2, 4, 7, 4, 2, 0, 2, 4, 7, 9, 7, 4, 2, 4, 7], len: 0.12, vol: 0.022 } },
  disco: { kick: [0, 1, 2, 3], snare: [1, 3], hats: [0.5, 1.5, 2.5, 3.5], hatV: 0.26, openHat: true, bass: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], octaveBass: true, bassLen: 0.22, pad: 0.03,
    lead: { wave: 'square', steps: [0.5, 1.5, 2.5, 3.5], chord: true, len: 0.15, vol: 0.028 } },
  afro: { kick: [0, 1.5, 2, 3], snare: [1, 3], snareV: 0.22, hats: [0.5, 1.5, 2.5, 3.5, ...Q16], hatV: 0.07, perc: [0.75, 1.75, 2.25, 3.75], bass: [0, 1.5, 2, 3], bassLen: 0.4, pad: 0.035,
    lead: { wave: 'sine', steps: [0, 0.5, 1.25, 2, 2.5, 3.25], deg: [4, 2, 4, 7, 4, 2], len: 0.2, vol: 0.09 } },
  dnb: { kick: [0, 2.5], snare: [1, 3], snareV: 0.38, hats: [0.5, 1.5, 2.5, 3.5, ...Q16], hatV: 0.11, bass: [0, 0.75, 2.5, 3.25], bassLen: 0.55, bassWave: 'sine', bassCut: 0, pad: 0.04,
    lead: { wave: 'triangle', steps: [0, 1, 2, 3], deg: [0, 4, 2, 6], len: 0.6, vol: 0.05 } },
  reggaeton: { kick: [0, 1, 2, 3], snare: [0.75, 1.5, 2.75, 3.5], snareV: 0.3, hats: [0.5, 1.5, 2.5, 3.5], hatV: 0.12, bass: [0, 0.75, 1.5, 2, 2.75, 3.5], bassLen: 0.3, pad: 0.03,
    lead: { wave: 'square', steps: [0, 0.75, 1.5, 2.5, 3], deg: [0, 2, 4, 2, 0], len: 0.2, vol: 0.03 } },
  lofi: { kick: [0, 1.75, 2.5], snare: [1, 3], snareV: 0.2, hats: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], hatV: 0.06, swing: 0.09, bass: [0, 2.5], bassLen: 1.2, bassWave: 'triangle', bassCut: 300, pad: 0.07,
    lead: { wave: 'triangle', steps: [0, 2], chord: true, len: 1.6, vol: 0.03 } },
  trap: { kick: [0, 1.75, 2.75], snare: [2], snareV: 0.42, hats: [0, 0.5, 1, 1.5, 2, 2.5, ...Q16, 3.125, 3.375, 3.625, 3.875], hatV: 0.1, bass: [0, 1.75, 2.75], bassLen: 1.2, bassWave: 'sine', bassCut: 0, pad: 0.03,
    lead: { wave: 'square', steps: [0, 1, 2, 3], deg: [0, 3, 5, 3], len: 0.25, vol: 0.025 } },
  dubstep: { kick: [0], snare: [2], snareV: 0.45, hats: [0.5, 1, 1.5, 2.5, 3, 3.5], hatV: 0.1, bass: [0, 1, 2, 3], bassLen: 0.95, wobble: true, bassCut: 700, pad: 0.02,
    lead: { wave: 'sine', steps: [0, 2], deg: [0, 4], len: 0.5, vol: 0.04 } },
  funk: { kick: [0, 1.75, 2.5], snare: [1, 3], snareV: 0.3, hats: [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, ...Q16], hatV: 0.09, bass: [0, 0.5, 0.75, 1.5, 2, 2.75, 3.25], octaveBass: true, bassLen: 0.2, pad: 0.03,
    lead: { wave: 'square', steps: [0.5, 1.25, 2.5, 3.25], chord: true, len: 0.1, vol: 0.03 } },
  ambient: { kick: [], snare: [], hats: [0, 2], hatV: 0.03, bass: [0], bassLen: 3.8, bassWave: 'sine', bassCut: 0, pad: 0.09,
    lead: { wave: 'sine', steps: [0, 1.5, 3], deg: [4, 7, 9], len: 1.4, vol: 0.045 } },
  garage: { kick: [0, 2.25], snare: [1, 3], snareV: 0.3, hats: [0.5, 1.5, 2.5, 3.5, 0.75, 2.75], hatV: 0.14, swing: 0.07, bass: [0, 0.75, 2.25, 3], bassLen: 0.35, pad: 0.045,
    lead: { wave: 'square', steps: [0.5, 1.25, 2, 3.5], deg: [0, 2, 4, 2], len: 0.2, vol: 0.03 } },
};
const GENRES = { house: 'House', techno: 'Techno', disco: 'Disco', afro: 'Afro', trance: 'Trance', hiphop: 'Hip-hop', chill: 'Chill', dnb: 'Drum & bass', reggaeton: 'Reggaeton', lofi: 'Lo-fi', trap: 'Trap', dubstep: 'Dubstep', funk: 'Funk', ambient: 'Ambient', garage: 'UK garage' };
const DEMO_CREDIT = 'DMIX demo track, generated in the app, free to remix';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const status = (m) => { $('status').textContent = m; };
const HAS_SERVER = true; // the live (hosted) build sets this to false
const VERSION = '1.0';

/* ---------- deck markup ---------- */
const opts = DEMOS.map((d) => `<option value="${d.id}">${d.name}</option>`).join('');
const knobTpl = (k, n, label, min, max, step, def, cls, simple) => `<div class="knobw ${cls || ''}"><input type="range" class="knob-in" id="${k}-${n}" min="${min}" max="${max}" step="${step}" value="${def}" data-default="${def}" aria-label="${label}${simple ? ' (' + simple + ')' : ''}"><div class="knob" aria-hidden="true"></div><label for="${k}-${n}">${simple ? `<span class="t-dj">${label}</span><span class="t-simple">${simple}</span>` : label}</label><output id="${k}-${n}-o"></output></div>`;
const deckTpl = (k, other) => `<section class="card deck" id="deck-${k}-card" aria-label="Deck ${k.toUpperCase()}">
 <div class="dh"><div><h2>Deck ${k.toUpperCase()}</h2><p class="tn" id="${k}-name">No track loaded</p><p class="cr" id="${k}-credit">Choose a demo song or your own file</p></div>
 <div class="bpm" id="${k}-bpmw"><b id="${k}-bpm" class="num">--</b> BPM<span id="${k}-tempo-o">0.0%</span></div></div>
 <canvas class="wave" id="${k}-wave" aria-label="Waveform, click to jump"></canvas>
 <div class="deck-body">
  <div class="platter-w"><canvas class="platter" id="${k}-platter" aria-label="Vinyl: drag to nudge or scrub"></canvas><span class="small">Spin to nudge</span></div>
  <div class="deck-ctl">
   <div class="row"><button class="btn main play" id="${k}-play" disabled>Play</button><button class="btn" id="${k}-sync" disabled>Sync to ${other}</button></div>
   <div class="pads"><span class="padl" title="Save a spot, then jump back to it">Jump to</span>${[1, 2, 3, 4].map((i) => `<button class="pad cue" id="${k}-cue${i}" title="Click to set, click again to jump, double-click to clear">${i}</button>`).join('')}</div>
   <div class="pads"><span class="padl" title="Repeat a few beats">Repeat</span>${[1, 2, 4, 8].map((n) => `<button class="pad loop" id="${k}-loop${n}" title="Loop ${n} beat${n > 1 ? 's' : ''}">${n}</button>`).join('')}</div>
  </div>
 </div>
 <div class="row"><select id="${k}-demo" aria-label="Demo songs"><option value="">Choose a demo song</option>${opts}</select>
 <label class="btn">Your file<input type="file" accept="audio/*" id="${k}-file" hidden></label>
 <label class="small">BPM <input type="number" id="${k}-orig" min="40" max="220" step="0.1"></label></div>
 <div class="ctl"><label for="${k}-tempo">Speed</label><input type="range" id="${k}-tempo" min="-50" max="50" step="0.1" value="0"></div>
 <div class="knobs">
  ${knobTpl(k, 'low', 'Bass', -24, 6, 0.5, 0, 'lo')}${knobTpl(k, 'mid', 'Voice', -24, 6, 0.5, 0, 'mi')}${knobTpl(k, 'high', 'Sparkle', -24, 6, 0.5, 0, 'hg')}${knobTpl(k, 'filter', 'Filter', -1, 1, 0.01, 0, 'fx')}
  <button class="pad echo" id="${k}-echo" aria-pressed="false" title="Echo: repeats on the beat">Echo</button>
 </div>
</section>`;
$('deck-a').innerHTML = deckTpl('a', 'B');
$('deck-b').innerHTML = deckTpl('b', 'A');

/* ---------- audio graph ---------- */
const AC = window.AudioContext || window.webkitAudioContext;
const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
let ctx = null, master, analyser, recDest = null;
const decks = ['a', 'b'].map((k) => ({ k, buffer: null, wave: null, bpm: null, rate: 1, bend: 1, src: null, playing: false, offset: 0, startedAt: 0, name: '', credit: '', ref: null, synced: false, cues: [null, null, null, null], loop: null, echo: false, level: 0 }));
const other = (d) => decks[d.k === 'a' ? 1 : 0];

function ensureCtx() {
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9;
    analyser = ctx.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0.8;
    master.connect(analyser); analyser.connect(ctx.destination);
    if (ctx.createMediaStreamDestination) { recDest = ctx.createMediaStreamDestination(); master.connect(recDest); }
    decks.forEach((d) => {
      d.fl = ctx.createBiquadFilter(); d.fl.type = 'lowshelf'; d.fl.frequency.value = 250;
      d.fm = ctx.createBiquadFilter(); d.fm.type = 'peaking'; d.fm.frequency.value = 1000; d.fm.Q.value = 0.7;
      d.fh = ctx.createBiquadFilter(); d.fh.type = 'highshelf'; d.fh.frequency.value = 4000;
      d.ff = ctx.createBiquadFilter(); d.ff.type = 'lowpass'; d.ff.frequency.value = 22000; d.ff.Q.value = 0.5;
      d.gv = ctx.createGain(); d.gx = ctx.createGain();
      d.es = ctx.createGain(); d.es.gain.value = 0; d.dl = ctx.createDelay(2); d.fb = ctx.createGain(); d.fb.gain.value = 0.42;
      d.an = ctx.createAnalyser(); d.an.fftSize = 512; d.td = new Float32Array(512);
      d.fl.connect(d.fm); d.fm.connect(d.fh); d.fh.connect(d.ff); d.ff.connect(d.gv);
      d.ff.connect(d.es); d.es.connect(d.dl); d.dl.connect(d.fb); d.fb.connect(d.dl); d.dl.connect(d.gv);
      d.gv.connect(d.an); d.gv.connect(d.gx); d.gx.connect(master);
      applyDeck(d);
    });
    applyXf();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
const setP = (p, v) => p.setTargetAtTime(v, ctx.currentTime, 0.015);
const db = (v) => (+v > 0 ? '+' : '') + (+v).toFixed(1).replace('.0', '') + ' dB';
const fxLabel = (v) => (Math.abs(v) < 0.02 ? 'Off' : v < 0 ? 'Low-pass' : 'High-pass');
function applyFilter(d) {
  const v = +$(d.k + '-filter').value;
  $(d.k + '-filter-o').textContent = fxLabel(v);
  if (!ctx || !d.ff) return;
  if (v < -0.02) { d.ff.type = 'lowpass'; setP(d.ff.frequency, 80 * Math.pow(20000 / 80, 1 + v)); d.ff.Q.value = 0.9; }
  else if (v > 0.02) { d.ff.type = 'highpass'; setP(d.ff.frequency, 20 * Math.pow(8000 / 20, v)); d.ff.Q.value = 0.9; }
  else { d.ff.type = 'lowpass'; setP(d.ff.frequency, 22000); d.ff.Q.value = 0.5; }
}
function applyEcho(d) {
  $(d.k + '-echo').setAttribute('aria-pressed', String(d.echo));
  if (!ctx || !d.es) return;
  const beat = d.bpm ? 60 / (d.bpm * d.rate) : 0.5;
  setP(d.dl.delayTime, Math.min(1.9, beat * 0.75));
  setP(d.es.gain, d.echo ? 0.5 : 0);
}
function applyDeck(d) {
  const k = d.k;
  ['low', 'mid', 'high'].forEach((n) => { $(k + '-' + n + '-o').textContent = db($(k + '-' + n).value); });
  $(k + '-vol-o').textContent = $(k + '-vol').value + '%';
  document.querySelectorAll(`#deck-${k}-card .knob-in`).forEach(drawKnob);
  applyFilter(d); applyEcho(d);
  if (!ctx || !d.fl) return;
  setP(d.fl.gain, +$(k + '-low').value); setP(d.fm.gain, +$(k + '-mid').value); setP(d.fh.gain, +$(k + '-high').value);
  setP(d.gv.gain, (+$(k + '-vol').value / 100) ** 1.5);
}
function applyXf() {
  const x = +$('xf').value / 100;
  ['p-xf', 'o-xf'].forEach((id) => { const el = $(id); if (el && document.activeElement !== el) el.value = $('xf').value; });
  $('xf-o').textContent = x === 0.5 ? 'Center' : x < 0.5 ? 'Deck A ' + Math.round((1 - x) * 100) + '%' : 'Deck B ' + Math.round(x * 100) + '%';
  if (!ctx) return;
  setP(decks[0].gx.gain, Math.cos(x * Math.PI / 2)); setP(decks[1].gx.gain, Math.sin(x * Math.PI / 2));
}

/* ---------- knobs ---------- */
const polar = (cx, cy, r, a) => [cx + r * Math.cos((a - 90) * Math.PI / 180), cy + r * Math.sin((a - 90) * Math.PI / 180)];
const arc = (cx, cy, r, a0, a1) => { const [x0, y0] = polar(cx, cy, r, a0), [x1, y1] = polar(cx, cy, r, a1); return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${a1 > a0 ? 1 : 0} ${x1.toFixed(2)} ${y1.toFixed(2)}`; };
function drawKnob(inp) {
  const min = +inp.min, max = +inp.max, v = +inp.value, def = +inp.dataset.default;
  const ang = (x) => -135 + 270 * (x - min) / (max - min), a = ang(v), a0 = ang(def);
  const [px, py] = polar(28, 28, 15, a);
  inp.nextElementSibling.innerHTML = `<svg viewBox="0 0 56 56"><path d="${arc(28, 28, 23, -135, 135)}" class="kt"/>${Math.abs(a - a0) > 0.5 ? `<path d="${arc(28, 28, 23, Math.min(a0, a), Math.max(a0, a))}" class="kv"/>` : ''}<circle cx="28" cy="28" r="17" class="kc"/><line x1="28" y1="28" x2="${px.toFixed(2)}" y2="${py.toFixed(2)}" class="kp"/></svg>`;
}
function setInput(inp, v) {
  const min = +inp.min, max = +inp.max, step = +inp.step || 1;
  inp.value = Math.min(max, Math.max(min, Math.round(v / step) * step));
  inp.dispatchEvent(new Event('input', { bubbles: true }));
}
function bindKnobs() {
  document.querySelectorAll('.knob-in').forEach((inp) => {
    const kn = inp.nextElementSibling; drawKnob(inp);
    let startY = 0, startV = 0;
    kn.addEventListener('pointerdown', (e) => { startY = e.clientY; startV = +inp.value; kn.setPointerCapture(e.pointerId); inp.focus({ preventScroll: true }); e.preventDefault(); });
    kn.addEventListener('pointermove', (e) => { if (kn.hasPointerCapture(e.pointerId)) setInput(inp, startV + (startY - e.clientY) / 140 * (inp.max - inp.min)); });
    kn.addEventListener('dblclick', () => setInput(inp, +inp.dataset.default));
    kn.addEventListener('wheel', (e) => { e.preventDefault(); setInput(inp, +inp.value - Math.sign(e.deltaY) * (inp.max - inp.min) / 40); }, { passive: false });
    inp.addEventListener('input', () => drawKnob(inp));
  });
}

/* ---------- playback ---------- */
const dur = (d) => (d.buffer ? d.buffer.duration : 1);
const eff = (d) => d.rate * d.bend;
function pos(d) {
  if (!d.buffer) return 0;
  let p = d.playing ? d.offset + (ctx.currentTime - d.startedAt) * eff(d) : d.offset;
  if (d.loop && p >= d.loop.end) p = d.loop.start + ((p - d.loop.start) % (d.loop.end - d.loop.start));
  return ((p % dur(d)) + dur(d)) % dur(d);
}
function rebase(d) { if (d.playing) { d.offset = pos(d); d.startedAt = ctx.currentTime; } }
function play(d) {
  if (!d.buffer) return; ensureCtx();
  const s = ctx.createBufferSource(); s.buffer = d.buffer; s.loop = true; s.playbackRate.value = eff(d); s.connect(d.fl);
  if (d.loop) { s.loopStart = d.loop.start; s.loopEnd = d.loop.end; }
  const at = pos(d); s.start(0, at); d.src = s; d.startedAt = ctx.currentTime; d.offset = at; d.playing = true; ui(d);
}
function pause(d) {
  if (!d.playing) return;
  d.offset = pos(d); try { d.src.stop(); } catch (e) {} d.src.disconnect(); d.src = null; d.playing = false; ui(d);
}
function seek(d, p) {
  const was = d.playing; if (was) pause(d);
  if (d.loop && (p < d.loop.start || p >= d.loop.end)) d.loop = null;
  d.offset = Math.max(0, Math.min(dur(d) - 0.01, p)); if (was) play(d); ui(d);
}
function setRate(d, r) {
  rebase(d); d.rate = r;
  if (d.src) d.src.playbackRate.setValueAtTime(eff(d), ctx.currentTime);
  $(d.k + '-tempo').value = ((r - 1) * 100).toFixed(1); applyEcho(d); ui(d);
}
function setBend(d, b) {
  if (d.bend === b) return;
  rebase(d); d.bend = b; if (d.src) d.src.playbackRate.setValueAtTime(eff(d), ctx.currentTime);
}
function ui(d) {
  const k = d.k;
  $(k + '-bpm').textContent = d.bpm ? (d.bpm * d.rate).toFixed(1) : '--';
  $(k + '-bpmw').classList.toggle('synced', d.synced);
  $(k + '-name').textContent = d.name || 'No track loaded';
  $(k + '-credit').textContent = d.credit || 'Choose a demo song or your own file';
  $(k + '-play').textContent = d.playing ? 'Pause' : 'Play';
  $(k + '-play').disabled = !d.buffer; $(k + '-sync').disabled = !(d.bpm && other(d).bpm);
  $(`deck-${k}-card`).classList.toggle('live', d.playing);
  const pct = (d.rate - 1) * 100;
  $(k + '-tempo-o').textContent = (pct >= 0 ? '+' : '') + pct.toFixed(1) + '%';
  d.cues.forEach((c, i) => $(`${k}-cue${i + 1}`).classList.toggle('on', c != null));
  [1, 2, 4, 8].forEach((n) => $(`${k}-loop${n}`).classList.toggle('on', !!(d.loop && d.loop.beats === n)));
  if (document.activeElement !== $(k + '-orig')) $(k + '-orig').value = d.bpm ? d.bpm.toFixed(1) : '';
  // Play screen + See Blend controls
  $(`p${k}-title`).textContent = d.buffer ? d.name : 'Pick a song';
  $(`p${k}-sub`).textContent = d.buffer ? `${d.track && d.track.style ? d.track.style + ' · ' : ''}${d.bpm ? (d.bpm * d.rate).toFixed(0) + ' BPM' : ''}${d.synced ? ' · in time' : ''}` : 'Tap “Choose song” or a story above';
  $(`p${k}-play`).disabled = !d.buffer;
  [$(`p${k}-play`), $(`v${k}-play`)].forEach((b) => b.classList.toggle('on', d.playing));
  $(`p${k}-card`).classList.toggle('live', d.playing);
}
function doSync(d) {
  const o = other(d);
  if (!d.bpm || !o.bpm) { status('Both decks need a BPM to sync.'); return; }
  const target = o.bpm * o.rate, r = target / d.bpm;
  if (r > 1.5 || r < 0.5) { status(`Tempo gap too big (${d.bpm.toFixed(0)} vs ${target.toFixed(0)} BPM). Try another song.`); return; }
  setRate(d, r); d.synced = true;
  if (d.playing && o.playing) {
    const ph = (pos(o) / (60 / o.bpm)) % 1, bd = 60 / d.bpm, n = Math.floor(pos(d) / bd);
    pause(d); d.offset = ((n + ph) * bd) % dur(d); play(d);
  }
  ui(d); status(`Deck ${d.k.toUpperCase()} synced to ${target.toFixed(1)} BPM${d.playing && o.playing ? ' and beat-aligned' : ''}.`);
}

/* ---------- hot cues, loops, echo ---------- */
const beatLen = (d) => 60 / d.bpm;
function hotCue(d, i) {
  if (!d.buffer) return; ensureCtx();
  if (d.cues[i] == null) {
    let p = pos(d); if (d.bpm) p = Math.round(p / beatLen(d)) * beatLen(d);
    d.cues[i] = Math.min(p, dur(d) - 0.05); ui(d); status(`Hot cue ${i + 1} set on Deck ${d.k.toUpperCase()}.`); return;
  }
  seek(d, d.cues[i]); if (!d.playing) play(d);
}
function setLoop(d, beats) {
  if (!d.buffer || !d.bpm) { status('Load a song with a BPM first.'); return; }
  ensureCtx(); rebase(d);
  if (d.loop && d.loop.beats === beats) {
    d.loop = null; if (d.src) { d.src.loopStart = 0; d.src.loopEnd = 0; }
    ui(d); return;
  }
  const bl = beatLen(d), p = pos(d), start = Math.floor(p / bl) * bl, end = Math.min(start + beats * bl, dur(d));
  d.loop = { start, end, beats };
  if (d.src) { d.src.loopStart = start; d.src.loopEnd = end; }
  ui(d);
}
function toggleEcho(d) { ensureCtx(); d.echo = !d.echo; applyEcho(d); }

/* ---------- analysis ---------- */
function computeWave(buf, n = 900) {
  const c = buf.getChannelData(0), step = Math.max(1, Math.floor(c.length / n)), out = new Float32Array(n);
  let mx = 0.0001;
  for (let i = 0; i < n; i++) { let m = 0; for (let j = i * step; j < (i + 1) * step && j < c.length; j += 8) { const v = Math.abs(c[j]); if (v > m) m = v; } out[i] = m; if (m > mx) mx = m; }
  for (let i = 0; i < n; i++) out[i] /= mx;
  return out;
}
async function detectBPM(buffer) {
  const sr = buffer.sampleRate, len = Math.min(buffer.length, Math.floor(sr * 30)), start = Math.floor((buffer.length - len) / 2);
  const off = new OAC(1, len, sr), seg = off.createBuffer(buffer.numberOfChannels, len, sr);
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) seg.getChannelData(ch).set(buffer.getChannelData(ch).subarray(start, start + len));
  const s = off.createBufferSource(); s.buffer = seg;
  const lp = off.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 150; lp.Q.value = 1;
  s.connect(lp); lp.connect(off.destination); s.start(0);
  const data = (await off.startRendering()).getChannelData(0);
  let max = 0; for (let i = 0; i < data.length; i++) { const v = Math.abs(data[i]); if (v > max) max = v; }
  if (max < 0.01) return null;
  let peaks = [];
  for (let th = 0.9; th >= 0.3; th -= 0.05) {
    peaks = []; for (let i = 0; i < data.length; i++) { if (Math.abs(data[i]) > max * th) { peaks.push(i); i += Math.floor(sr / 4); } }
    if (peaks.length >= 30) break;
  }
  const counts = {};
  for (let i = 0; i < peaks.length; i++) for (let j = 1; j <= 10 && i + j < peaks.length; j++) {
    let t = 60 / ((peaks[i + j] - peaks[i]) / sr); while (t < 90) t *= 2; while (t > 180) t /= 2;
    const key = Math.round(t); counts[key] = (counts[key] || 0) + 1;
  }
  let best = null, bc = 0; for (const key in counts) if (counts[key] > bc) { bc = counts[key]; best = +key; }
  return best;
}

/* ---------- demo track generator ---------- */
const cache = {};
const mf = (m) => 440 * 2 ** ((m - 69) / 12);
const SCALE = [0, 2, 3, 5, 7, 8, 10]; // natural minor
const deg = (root, d) => root + 24 + SCALE[d % 7] + 12 * Math.floor(d / 7);
/* Every demo is a full arranged song: which instruments play in each section.
   (The ML Lab still uses short 8-bar loops: it passes its own sample rate.) */
const PARTS = ['drums', 'bass', 'chords', 'melody', 'vocals'];
const ARRANGEMENT = [
  { name: 'Intro', bars: 4, parts: { hats: 1, chords: 1 } },
  { name: 'Build-up', bars: 4, parts: { kick: 1, hats: 1, bass: 1, chords: 1 } },
  { name: 'Drop', bars: 8, parts: { kick: 1, snare: 1, hats: 1, bass: 1, chords: 1, melody: 1, vocals: 1 } },
  { name: 'Break', bars: 4, parts: { hats: 1, chords: 1, melody: 1, vocals: 1 } },
  { name: 'Drop', bars: 8, parts: { kick: 1, snare: 1, hats: 1, bass: 1, chords: 1, melody: 1, vocals: 1 } },
  { name: 'Outro', bars: 4, parts: { kick: 1, hats: 1, bass: 1 } },
];
function songPlan(p) {
  const beat = 60 / p.bpm, barLen = 4 * beat; let bar = 0;
  return ARRANGEMENT.map((s) => { const o = { ...s, startBar: bar, t0: bar * barLen, t1: (bar + s.bars) * barLen }; bar += s.bars; return o; });
}
let lastStems = null;   // the instrument tracks of the most recent D·MIX song (for Know it)
const partsOf = (p) => { const st = STYLES[p.style] || STYLES.house; return ['kick', 'snare', 'hats', 'bass', 'chords', 'melody', 'vocals'].filter((k) => (k === 'kick' ? st.kick.length : k === 'snare' ? st.snare.length : k === 'hats' ? st.hats.length : k === 'melody' ? st.lead : k === 'vocals' ? p.vox : true)); };
async function genDemo(p) {
  const ck = p.id + (p.only ? ':' + p.only : '');
  if (!p.nocache && cache[ck]) return cache[ck];
  if (!p.sr && !p.only) {   // a full song: render every instrument side by side (much faster), then add them up
    const parts = partsOf(p), bufs = await Promise.all(parts.map((k) => genDemo({ ...p, only: k, nocache: true })));
    const out = new AudioBuffer({ length: bufs[0].length, numberOfChannels: 2, sampleRate: bufs[0].sampleRate });
    for (let c = 0; c < 2; c++) { const d = out.getChannelData(c); bufs.forEach((b) => { const s = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] += s[i]; }); }
    lastStems = { id: p.id, parts: Object.fromEntries(parts.map((k, i) => [k, bufs[i]])) };
    if (!p.nocache) cache[ck] = out;
    return out;
  }
  const st = STYLES[p.style] || STYLES.house, arranged = !p.sr;
  const plan = arranged ? songPlan(p) : null;
  const sr = p.sr || 44100, beat = 60 / p.bpm, bars = arranged ? plan.reduce((a, s) => a + s.bars, 0) : 8, len = Math.ceil(bars * 4 * beat * sr);
  const o = new OAC(2, len, sr), out = o.createGain(); out.gain.value = 0.55; out.connect(o.destination);
  const has = (b, part) => {   // does this instrument play in bar b?
    const grp = ['kick', 'snare', 'hats'].includes(part) ? 'drums' : part;
    if (p.only && p.only !== grp && p.only !== part) return false;
    if (!arranged) return part === 'chords' || part === 'melody' ? b >= 2 : true;
    const s = plan.find((x) => b >= x.startBar && b < x.startBar + x.bars); return !!(s && s.parts[part]);
  };
  const noise = o.createBuffer(1, sr, sr), nd = noise.getChannelData(0); for (let i = 0; i < sr; i++) nd[i] = Math.random() * 2 - 1;
  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const hit = (t, type, f, q, peak, d) => { const s = o.createBufferSource(); s.buffer = noise; const fl = o.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = o.createGain(); s.connect(fl); fl.connect(g); g.connect(out); env(g, t, 0.002, peak, d); s.start(t, Math.random() * 0.5, d + 0.05); };
  const tone = (t, wave, freq, peak, d, cutoff) => { const os = o.createOscillator(), g = o.createGain(); os.type = wave; os.frequency.value = freq; let n = os; if (cutoff) { const f = o.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; os.connect(f); n = f; } n.connect(g); g.connect(out); env(g, t, 0.006, peak, d); os.start(t); os.stop(t + d + 0.05); };
  for (let b = 0; b < bars; b++) {
    const root = p.root[b % 4], t0 = b * 4 * beat, padV = st.pad;
    if (has(b, 'chords')) [0, 3, 7].forEach((iv) => { const os = o.createOscillator(); os.type = 'triangle'; os.frequency.value = mf(root + 12 + iv); const g = o.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(padV, t0 + 0.3); g.gain.setValueAtTime(padV, t0 + 4 * beat - 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 4 * beat); os.connect(g); g.connect(out); os.start(t0); os.stop(t0 + 4 * beat); });
    if (has(b, 'kick')) st.kick.forEach((x) => { const t = t0 + x * beat, k = o.createOscillator(), g = o.createGain(); k.frequency.setValueAtTime(150, t); k.frequency.exponentialRampToValueAtTime(45, t + 0.12); env(g, t, 0.003, 0.95, 0.35); k.connect(g); g.connect(out); k.start(t); k.stop(t + 0.42); });
    if (has(b, 'snare')) st.snare.forEach((x) => hit(t0 + x * beat, 'bandpass', 1800, 0.8, st.snareV || 0.32, 0.16));
    if (has(b, 'hats')) st.hats.forEach((x) => hit(t0 + (x + (st.swing && x % 1 === 0.5 ? st.swing : 0)) * beat, 'highpass', x % 0.5 ? 9000 : 7000, 0.7, x % 0.5 ? st.hatV * 0.6 : st.hatV, st.openHat && x % 1 === 0.5 ? 0.18 : 0.045));
    if (has(b, 'snare')) (st.perc || []).forEach((x) => tone(t0 + x * beat, 'sine', mf(root + 36), 0.12, 0.12));
    if (has(b, 'bass')) st.bass.forEach((x, i) => {
      const t = t0 + x * beat, f = mf(root + (st.octaveBass && i % 2 ? 12 : 0));
      if (st.wobble) { // dubstep: a saw bass whose filter opens and closes in eighth notes
        const os = o.createOscillator(), fl = o.createBiquadFilter(), lfo = o.createOscillator(), lg = o.createGain(), g = o.createGain();
        os.type = 'sawtooth'; os.frequency.value = f; fl.type = 'lowpass'; fl.Q.value = 6; fl.frequency.value = st.bassCut;
        lfo.frequency.value = 2 / beat * (i % 2 ? 1.5 : 1); lg.gain.value = st.bassCut * 0.85; lfo.connect(lg); lg.connect(fl.frequency);
        os.connect(fl); fl.connect(g); g.connect(out); env(g, t, 0.01, 0.3, beat * st.bassLen); os.start(t); lfo.start(t); os.stop(t + beat * st.bassLen + 0.05); lfo.stop(t + beat * st.bassLen + 0.05);
        return;
      }
      const cut = st.bassCut === 0 ? 0 : st.bassCut || (p.style === 'chill' ? 250 : 380);
      tone(t, st.bassWave || 'sawtooth', f, st.bassWave === 'sine' ? 0.42 : p.style === 'chill' ? 0.2 : 0.26, beat * st.bassLen, cut);
    });
    if (p.vox && has(b, 'vocals')) {   // a sung-style voice: a buzzy tone shaped into vowels by three formant filters, with vibrato
      const V = p.vox, F = { a: [800, 1150, 2900], o: [450, 800, 2830], e: [400, 2000, 2600], i: [270, 2140, 2950], u: [325, 700, 2700] };
      V.steps.forEach((x, i) => {
        const t = t0 + x * beat, d = beat * V.len, f = mf(deg(root - 12, V.deg[i % V.deg.length])), fm = F[V.vowels[i % V.vowels.length]] || F.a;
        const os = o.createOscillator(), vib = o.createOscillator(), vg = o.createGain(), g = o.createGain();
        os.type = 'sawtooth'; os.frequency.setValueAtTime(f * 0.96, t); os.frequency.linearRampToValueAtTime(f, t + 0.07);
        vib.frequency.value = 5.6; vg.gain.value = f * 0.012; vib.connect(vg); vg.connect(os.frequency);
        fm.forEach((ff, k) => { const bp = o.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = 9; const fg = o.createGain(); fg.gain.value = [1, 0.55, 0.3][k]; os.connect(bp); bp.connect(fg); fg.connect(g); });
        g.connect(out); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.03); g.gain.setValueAtTime(0.5, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        os.start(t); vib.start(t); os.stop(t + d + 0.05); vib.stop(t + d + 0.05);
      });
    }
    if (has(b, 'melody') && st.lead) {
      const L = st.lead;
      L.steps.forEach((x, i) => {
        const t = t0 + x * beat;
        if (L.chord) [0, 2, 4].forEach((d) => tone(t, L.wave, mf(deg(root - 12, d)), L.vol, beat * L.len, 2500));
        else tone(t, L.wave, mf(deg(root, L.deg[i % L.deg.length] + (b % 4 === 3 && i === L.steps.length - 1 ? 1 : 0))), L.vol, beat * L.len, 3200);
      });
    }
  }
  const rendered = await o.startRendering();
  if (!p.nocache) cache[ck] = rendered;
  return rendered;
}

/* ---------- loading songs ---------- */
const demoTrack = (p) => ({ id: 'demo-' + p.id, demoId: p.id, title: p.name, artist: 'DMIX', source: 'Demo', style: p.style, bpm: p.bpm, license: 'Free to remix' });
const UPBUF = new Map();   // song id -> decoded sound, so added songs and clips play at once
const uploads = [];        // songs added in this visit (and clips cut from moments)
const keyOf = (s) => String(s).replace(/[^\w.~:@+-]+/g, '-').slice(0, 180);
async function setTrack(d, buf, meta, fallbackBpm, knownBpm, trustFallback) {
  const was = d.playing; pause(d);
  d.buffer = buf; d.offset = 0; d.cues = [null, null, null, null]; d.loop = null; d.bend = 1; d.wave = computeWave(buf);
  d.name = meta.name; d.credit = meta.credit; d.ref = meta.ref; d.track = meta.track || null;
  d.bpm = null; d.synced = false; d.rate = 1; $(d.k + '-tempo').value = 0;
  ui(d); status(`Detecting BPM on Deck ${d.k.toUpperCase()}…`);
  let bpm = knownBpm || null;
  if (!bpm) { try { bpm = await detectBPM(buf); } catch (e) {} }
  if (trustFallback && fallbackBpm && (!bpm || Math.abs(bpm - fallbackBpm) > 1.5)) bpm = fallbackBpm;
  d.bpm = bpm || fallbackBpm || null; ui(d); ui(other(d));
  status(knownBpm ? `${Number(knownBpm).toFixed(0)} BPM on Deck ${d.k.toUpperCase()} (remembered from the database).`
    : d.bpm ? `Detected ${Number(d.bpm).toFixed(0)} BPM on Deck ${d.k.toUpperCase()}.` : 'Could not detect BPM. Type it into the BPM box.');
  if (d.track && d.bpm && !knownBpm) Data.saveSong({ ...d.track, bpm: d.bpm }).catch(() => {});
  if ($('autosync').checked && d.bpm && other(d).bpm && other(d).buffer) doSync(d);
  if (was) play(d);
}
async function loadDemo(d, id) {
  const p = DEMOS.find((x) => x.id === id); if (!p) return;
  status('Generating demo song…');
  const buf = await genDemo(p);
  $(d.k + '-demo').value = id;
  const t = demoTrack(p), known = await Data.bpmOf(t.id);
  await setTrack(d, buf, { name: p.name, credit: DEMO_CREDIT, ref: { type: 'demo', id }, track: t }, p.bpm, known, true);
}
async function loadRemote(d, t) {
  ensureCtx();
  status(`Loading “${t.title}”…`);
  const url = t.url.startsWith('/') ? t.url : '/api/audio?url=' + encodeURIComponent(t.url);
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const buf = await ctx.decodeAudioData(await r.arrayBuffer());
    $(d.k + '-demo').value = '';
    const known = t.bpm || (await Data.bpmOf(t.id));
    await setTrack(d, buf, { name: `${t.title} – ${t.artist}`, credit: `${t.license || 'Free to remix'}`, ref: { type: 'track', track: t }, track: t }, null, known);
  } catch (e) {
    status(`Could not load “${t.title}” (${e.message}). Try another song.`);
  }
}
function loadTrack(d, t) {
  ensureCtx();
  if (UPBUF.has(t.id)) return setTrack(d, UPBUF.get(t.id), { name: t.title, credit: t.artist === 'Your moment' ? 'A clip of a moment you saved' : 'Your upload: only use music you own or that is CC-licensed', ref: { type: 'track', track: t }, track: t }, t.bpm, t.bpm, true);
  if (t.demoId) return loadDemo(d, t.demoId);
  if (t.url && HAS_SERVER && Data.mode === 'server') return loadRemote(d, t);
  status('This song can only be played in the Docker version of DMIX.');
  return Promise.resolve();
}

decks.forEach((d) => {
  const k = d.k;
  $(k + '-demo').addEventListener('change', (e) => { ensureCtx(); if (e.target.value) loadDemo(d, e.target.value); });
  $(k + '-file').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return; ensureCtx(); status('Decoding ' + f.name + '…');
    try {
      const buf = await ctx.decodeAudioData(await f.arrayBuffer()); $(k + '-demo').value = '';
      const t = { id: keyOf('file-' + f.name.toLowerCase() + '-' + f.size), title: f.name, artist: 'Your upload', source: 'Upload' }, known = await Data.bpmOf(t.id);
      await setTrack(d, buf, { name: f.name, credit: 'Your upload: only use music you own or that is CC-licensed', ref: { type: 'file', name: f.name }, track: t }, null, known);
    } catch (err) { status('That file could not be decoded. Try an MP3, WAV or OGG file.'); }
    e.target.value = '';
  });
  $(k + '-play').addEventListener('click', () => { ensureCtx(); d.playing ? pause(d) : play(d); });
  $(k + '-sync').addEventListener('click', () => { ensureCtx(); doSync(d); });
  $(k + '-tempo').addEventListener('input', (e) => { d.synced = false; if (ctx) setRate(d, 1 + e.target.value / 100); else { d.rate = 1 + e.target.value / 100; ui(d); } });
  $(k + '-orig').addEventListener('change', (e) => { const v = parseFloat(e.target.value); if (v >= 40 && v <= 220) { d.bpm = v; d.synced = false; ui(d); ui(other(d)); } });
  ['low', 'mid', 'high', 'vol'].forEach((n) => {
    $(k + '-' + n).addEventListener('input', () => applyDeck(d));
    $(k + '-' + n).addEventListener('dblclick', (e) => { e.target.value = n === 'vol' ? 100 : 0; applyDeck(d); });
  });
  $(k + '-wave').addEventListener('click', (e) => {
    if (!d.buffer) return; const r = e.target.getBoundingClientRect(), p = (e.clientX - r.left) / r.width * dur(d);
    seek(d, p);
  });
  applyDeck(d); ui(d);
});
$('xf').addEventListener('input', applyXf);
$('xf').addEventListener('dblclick', (e) => { e.target.value = 50; applyXf(); });

/* ---------- search engine ---------- */
const SOURCES = { all: 'All', mine: 'My uploads', demo: 'Demo songs', db: 'My songs', local: 'Downloaded', online: 'Free online' };
const REMOTE = ['local', 'jamendo', 'archive', 'ccmixter'];
let source = 'all', results = [];
async function fetchSource(src, q) {
  if (src === 'demo') return DEMOS.map(demoTrack);
  if (src === 'mine') {
    const saved = HAS_SERVER && Data.mode === 'server' ? (await fetchSource('local', '').catch(() => [])).filter((t) => t.source === 'Your upload') : [];
    return [...uploads, ...saved.filter((t) => !uploads.some((u) => u.id === t.id))];
  }
  if (src === 'db') return (await Data.songs()).filter((t) => t.demoId || t.url);
  if (!HAS_SERVER || Data.mode !== 'server') return [];
  const g = $('f-style').value, qq = src === 'online' ? (q || (g ? GENRES[g] : 'electronic')) : q;
  const r = await fetch(`/api/tracks?source=${src}&q=${encodeURIComponent(qq)}&limit=24`);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'HTTP ' + r.status);
  return (j.tracks || []).map((t) => ({ ...t, remote: src !== 'local', style: t.style || (src === 'online' && g ? g : t.style) }));
}
function scoreTrack(t, words, bpmQ) {
  const title = (t.title || '').toLowerCase(), artist = (t.artist || '').toLowerCase(), style = (t.style || '').toLowerCase();
  const all = `${title} ${artist} ${style} ${(t.source || '').toLowerCase()} ${(t.license || '').toLowerCase()}`;
  let s = t.remote ? 1 : 0;
  for (const w of words) {
    if (title === w) s += 6; else if (title.startsWith(w)) s += 4; else if (title.includes(w)) s += 3;
    else if (artist.includes(w)) s += 2; else if (style === w) s += 3; else if (all.includes(w)) s += 1;
    else if (!t.remote) return -1; // local results must match every word
  }
  if (bpmQ) { if (!t.bpm || Math.abs(t.bpm - bpmQ) / bpmQ > 0.1) return t.remote ? s : -1; s += 4 - Math.abs(t.bpm - bpmQ) / 2; }
  return s;
}
async function search() {
  const t0 = performance.now(), raw = $('q').value.trim().toLowerCase();
  const nums = raw.match(/\b(\d{2,3})\b/), bpmQ = nums && +nums[1] >= 60 && +nums[1] <= 200 ? +nums[1] : null;
  const words = raw.replace(/\b\d{2,3}\b/, ' ').split(/\s+/).filter(Boolean), q = words.join(' ');
  const srcs = source === 'all' ? ['mine', 'demo', 'db', ...(HAS_SERVER && Data.mode === 'server' ? ['local'] : [])] : [source];
  renderResults(source === 'online' ? 'Searching free music online (Creative Commons, free to remix)…' : 'Searching…');
  const errs = [];
  const lists = await Promise.all(srcs.map((s) => fetchSource(s, q).catch((e) => { errs.push(`${SOURCES[s]}: ${e.message}`); return []; })));
  const seen = new Map();
  lists.flat().forEach((t) => { const prev = seen.get(t.id); if (!prev || (!prev.bpm && t.bpm)) seen.set(t.id, prev ? { ...prev, ...t } : t); });
  const style = $('f-style').value, bmin = +$('f-bmin').value || 0, bmax = +$('f-bmax').value || 999;
  results = [...seen.values()]
    .map((t) => ({ t, s: scoreTrack(t, words, bpmQ) }))
    .filter(({ t, s }) => s >= 0 && (!style || t.style === style) && (!t.bpm || (t.bpm >= bmin && t.bpm <= bmax)) && (!(bmin || bmax < 999) || t.bpm))
    .sort((a, b) => ($('f-sort').value === 'bpm' ? (a.t.bpm || 999) - (b.t.bpm || 999) : $('f-sort').value === 'title' ? a.t.title.localeCompare(b.t.title) : b.s - a.s))
    .map(({ t }) => t);
  $('search-meta').textContent = `${results.length} song${results.length === 1 ? '' : 's'}`;
  if (!results.length) return renderResults(source === 'db' ? 'No songs in your database yet. Load songs on a deck: each one is saved with its BPM.' : source === 'local' ? 'No downloaded songs yet. Run the free-music download (npm run docker:dataset).' : source === 'online' ? (errs.length ? 'Free music online is not reachable right now. Try again in a moment.' : 'Nothing found online. Try another genre or word.') : 'No songs match. Try fewer words, another style or a wider BPM range.');
  renderResults();
}
function renderResults(msg) {
  const R = $('results');
  if (msg) { R.innerHTML = `<p class="empty">${esc(msg)}</p>`; return; }
  R.innerHTML = results.slice(0, 60).map((t, i) => `<div class="item song"><div class="song-h"><b title="${esc(t.title)}">${esc(t.title)}</b>${t.bpm ? `<span class="bpmtag">${esc(Number(t.bpm).toFixed(0))} BPM</span>` : ''}</div>
    <span>${esc(t.artist || '')}${t.style ? ' · ' + esc(t.style) : ''}</span>
    ${t.demoId ? '' : `<span class="lic">${esc(t.license || '')}</span>`}
    <div class="row"><button class="btn sm" data-i="${i}" data-deck="0">A</button><button class="btn sm" data-i="${i}" data-deck="1">B</button><button class="btn sm" data-i="${i}" data-add="1">+ Playlist</button></div></div>`).join('');
}
document.querySelectorAll('#src-tabs button').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('#src-tabs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  source = b.dataset.src; search();
}));
$('search').addEventListener('submit', (e) => { e.preventDefault(); search(); });
['f-style', 'f-sort'].forEach((id) => $(id).addEventListener('change', search));
let searchT = 0;
['f-bmin', 'f-bmax'].forEach((id) => $(id).addEventListener('input', () => { clearTimeout(searchT); searchT = setTimeout(search, 350); }));
$('results').addEventListener('click', (e) => {
  const b = e.target.closest('[data-i]'); if (!b) return;
  const t = results[+b.dataset.i]; if (!t) return;
  if (b.dataset.add) addToPlaylist(t); else loadTrack(decks[+b.dataset.deck], t);
});
$('f-style').innerHTML = '<option value="">Any style</option>' + Object.keys(GENRES).map((s) => `<option value="${s}">${GENRES[s]}</option>`).join('');
$('genre-chips').innerHTML = '<button type="button" data-g="" aria-pressed="true">All genres</button>' + Object.keys(GENRES).map((s) => `<button type="button" data-g="${s}" aria-pressed="false">${GENRES[s]}</button>`).join('');
$('genre-chips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-g]'); if (!b) return;
  $('genre-chips').querySelectorAll('[data-g]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  $('f-style').value = b.dataset.g; search();
});

/* ---------- playlists + Auto DJ ---------- */
let pls = [], plId = null, plPos = 0, plForm = null;
const curPl = () => pls.find((p) => p.id === plId);
const cleanTrack = (t) => { const o = {}; ['id', 'title', 'artist', 'source', 'license', 'licenseUrl', 'page', 'bpm', 'style', 'demoId', 'url'].forEach((k) => { if (t[k] != null) o[k] = t[k]; }); return o; };
async function loadPls() {
  try { pls = await Data.listPlaylists(); } catch (e) { pls = []; }
  if (!curPl()) plId = pls.length ? pls[0].id : null;
  renderPls();
}
function renderPls() {
  const p = curPl();
  $('pl-select').innerHTML = pls.length ? pls.map((x) => `<option value="${esc(x.id)}"${x.id === plId ? ' selected' : ''}>${esc(x.name)} (${x.tracks.length})</option>`).join('') : '<option value="">No playlists yet</option>';
  ['pl-rename', 'pl-del', 'pl-play', 'pl-next'].forEach((id) => { $(id).disabled = !p || (id !== 'pl-rename' && id !== 'pl-del' && !p.tracks.length); });
  $('pl-meta').textContent = p ? `${p.tracks.length} song${p.tracks.length === 1 ? '' : 's'}${p.tracks.length ? ` · next: ${plPos < p.tracks.length ? p.tracks[plPos].title : 'end'}` : ''}` : '';
  $('pl-list').innerHTML = !p ? '<li class="empty">Create a playlist, then press “+ Playlist” on any song.</li>'
    : !p.tracks.length ? '<li class="empty">Empty. Press “+ Playlist” on songs in Search music.</li>'
    : p.tracks.map((t, i) => `<li class="${i === plPos - 1 || i === plPos - 2 ? 'played' : ''}${i === plPos ? ' next' : ''}"><span class="n">${i + 1}</span><div><b>${esc(t.title)}</b><span>${esc(t.artist || '')}${t.bpm ? ' · ' + esc(Number(t.bpm).toFixed(0)) + ' BPM' : ''}</span></div>
      <button class="ic" data-pl="up" data-j="${i}" aria-label="Move up"${i === 0 ? ' disabled' : ''}>↑</button><button class="ic" data-pl="down" data-j="${i}" aria-label="Move down"${i === p.tracks.length - 1 ? ' disabled' : ''}>↓</button><button class="ic" data-pl="rm" data-j="${i}" aria-label="Remove">×</button></li>`).join('');
}
async function storePl(p) {
  try { const saved = await Data.savePlaylist(p); const i = pls.findIndex((x) => x.id === p.id || x.id === saved.id); if (i >= 0) pls[i] = saved; else pls.unshift(saved); plId = saved.id; renderPls(); return saved; }
  catch (e) { status('Could not save the playlist (' + ((e && (e.code || e.message)) || 'error') + ').'); return null; }
}
async function addToPlaylist(t) {
  if (!t.demoId && !t.url) { status('Your own files cannot go in a playlist yet.'); return; }
  let p = curPl();
  if (!p) p = { id: 'pl-' + Date.now().toString(36), name: 'My playlist', tracks: [] };
  if (p.tracks.some((x) => x.id === t.id)) { toast(`<span>Already in “${esc(p.name)}”</span>`); return; }
  const saved = await storePl({ ...p, tracks: [...p.tracks, cleanTrack(t)] });
  if (saved) toast(`<span>Added to “${esc(saved.name)}”</span>`);
}
function showPlForm(mode) { plForm = mode; $('pl-form').hidden = false; $('pl-name').value = mode === 'rename' && curPl() ? curPl().name : ''; $('pl-create').textContent = mode === 'rename' ? 'Rename' : 'Create'; $('pl-name').focus(); }
$('pl-new').addEventListener('click', () => { if (!Plan.pro && pls.length >= FREE_PLAYLISTS) { upsell('playlists'); return; } showPlForm('new'); });
$('pl-rename').addEventListener('click', () => showPlForm('rename'));
$('pl-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const name = $('pl-name').value.trim().slice(0, 60) || 'My playlist';
  if (plForm === 'rename' && curPl()) await storePl({ ...curPl(), name });
  else { plPos = 0; await storePl({ id: 'pl-' + Date.now().toString(36), name, tracks: [] }); }
  $('pl-form').hidden = true;
});
$('pl-select').addEventListener('change', (e) => { plId = e.target.value; plPos = 0; renderPls(); });
$('pl-del').addEventListener('click', async () => {
  const p = curPl(); if (!p) return;
  if ($('pl-del').dataset.confirm !== p.id) { $('pl-del').dataset.confirm = p.id; $('pl-del').textContent = 'Click again to delete'; setTimeout(() => { $('pl-del').textContent = 'Delete'; delete $('pl-del').dataset.confirm; }, 3000); return; }
  try { await Data.deletePlaylist(p.id); pls = pls.filter((x) => x.id !== p.id); plId = pls.length ? pls[0].id : null; plPos = 0; $('pl-del').textContent = 'Delete'; delete $('pl-del').dataset.confirm; renderPls(); status('Playlist deleted.'); }
  catch (e) { status('Could not delete the playlist.'); }
});
$('pl-list').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-pl]'); const p = curPl(); if (!b || !p) return;
  const j = +b.dataset.j, tr = [...p.tracks];
  if (b.dataset.pl === 'rm') tr.splice(j, 1);
  else { const k = b.dataset.pl === 'up' ? j - 1 : j + 1; if (k < 0 || k >= tr.length) return; [tr[j], tr[k]] = [tr[k], tr[j]]; }
  await storePl({ ...p, tracks: tr });
});
async function playPlaylist() {
  const p = curPl(); if (!p || !p.tracks.length) return;
  ensureCtx(); decks.forEach(pause);
  const auto = $('autosync').checked; $('autosync').checked = false;
  await loadTrack(decks[0], p.tracks[0]);
  if (p.tracks[1]) await loadTrack(decks[1], p.tracks[1]);
  $('autosync').checked = auto;
  $('xf').value = 0; applyXf(); play(decks[0]);
  if (decks[1].buffer) { play(decks[1]); doSync(decks[1]); }
  plPos = Math.min(2, p.tracks.length); renderPls();
  status(`Playing “${p.name}”. Crossfade to Deck B${$('autodj').checked ? '. Auto DJ loads the next song after each crossfade' : ', then press Next song'}.`);
}
async function nextSong() {
  const p = curPl(); if (!p) return;
  if (plPos >= p.tracks.length) { status('End of the playlist.'); toast('<span>End of the playlist</span>'); return; }
  const x = +$('xf').value / 100, target = x >= 0.5 ? decks[0] : decks[1], live = other(target), t = p.tracks[plPos];
  plPos++; renderPls();
  await loadTrack(target, t);
  if (live.playing && target.buffer) { play(target); doSync(target); }
  status(`Next up on Deck ${target.k.toUpperCase()}: ${t.title}. Crossfade when ready.`);
}
function afterTransition() { if ($('autodj').checked && curPl()) setTimeout(nextSong, 400); }
$('pl-play').addEventListener('click', playPlaylist);
$('pl-next').addEventListener('click', nextSong);

/* ---------- deck extras: knobs, cues, loops, echo, vinyl ---------- */
bindKnobs();
const SPIN = 1.8; // seconds per vinyl turn (33 rpm)
decks.forEach((d) => {
  const k = d.k;
  $(k + '-filter').addEventListener('input', () => applyFilter(d));
  [1, 2, 3, 4].forEach((i) => {
    $(`${k}-cue${i}`).addEventListener('click', () => hotCue(d, i - 1));
    $(`${k}-cue${i}`).addEventListener('dblclick', () => { d.cues[i - 1] = null; ui(d); status(`Hot cue ${i} cleared.`); });
  });
  [1, 2, 4, 8].forEach((n) => $(`${k}-loop${n}`).addEventListener('click', () => setLoop(d, n)));
  $(k + '-echo').addEventListener('click', () => toggleEcho(d));
  // vinyl: drag to nudge while playing (beat-matching by hand), or to scrub while paused
  const pl = $(k + '-platter'); let lastA = null;
  const angleOf = (e) => { const r = pl.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  pl.addEventListener('pointerdown', (e) => { if (!d.buffer) return; ensureCtx(); lastA = angleOf(e); pl.setPointerCapture(e.pointerId); e.preventDefault(); });
  pl.addEventListener('pointermove', (e) => {
    if (lastA == null) return;
    const a = angleOf(e); let da = a - lastA; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI; lastA = a;
    if (d.playing) setBend(d, da > 0.002 ? 1.06 : da < -0.002 ? 0.94 : d.bend);
    else seek(d, pos(d) + da / (2 * Math.PI) * SPIN);
  });
  const up = () => { if (lastA != null) { lastA = null; if (ctx) setBend(d, 1); } };
  pl.addEventListener('pointerup', up); pl.addEventListener('pointercancel', up);
});

/* ---------- keyboard ---------- */
const KEYS = { q: () => toggle(decks[0]), p: () => toggle(decks[1]), a: () => doSync(decks[0]), l: () => doSync(decks[1]),
  1: () => hotCue(decks[0], 0), 2: () => hotCue(decks[0], 1), 3: () => hotCue(decks[0], 2), 4: () => hotCue(decks[0], 3),
  7: () => hotCue(decks[1], 0), 8: () => hotCue(decks[1], 1), 9: () => hotCue(decks[1], 2), 0: () => hotCue(decks[1], 3),
  z: () => toggleEcho(decks[0]), m: () => toggleEcho(decks[1]), h: () => heartNow(), ' ': () => playPauseAll(), n: () => goNext(),
  arrowleft: () => setInput($('xf'), +$('xf').value - 5), arrowright: () => setInput($('xf'), +$('xf').value + 5) };
function toggle(d) { ensureCtx(); d.playing ? pause(d) : play(d); }
document.addEventListener('keydown', (e) => {
  const t = e.target, tag = t && t.tagName;
  if (e.metaKey || e.ctrlKey || e.altKey || tag === 'SELECT' || tag === 'TEXTAREA' || (tag === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox')) return;
  if (tag === 'INPUT' && t.type === 'range' && e.key.startsWith('Arrow')) return;
  if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { if ($('tour').hidden && !(document.getElementById('studio-view') && document.getElementById('studio-view').hidden)) { e.preventDefault(); skipBars(e.key === 'ArrowRight' ? 4 : -4); } return; }
  const f = KEYS[e.key.toLowerCase()]; if (!f || !$('tour').hidden) return;
  if (document.getElementById('studio-view') && document.getElementById('studio-view').hidden) return;
  e.preventDefault(); f();
});
$('keys-btn').addEventListener('click', () => { const p = $('keys'); p.hidden = !p.hidden; $('keys-btn').setAttribute('aria-expanded', String(!p.hidden)); });

/* ---------- toast + transition score ---------- */
let toastT = 0;
function toast(msg, big) { const t = $('toast'); t.innerHTML = msg; t.classList.toggle('big', !!big); t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3200); }
let best = 0; try { best = +localStorage.getItem('dmix-best-transition') || 0; } catch (e) {}
let trans = null, side = null;
function phaseErrMs() {
  const [A, B] = decks; if (!(A.playing && B.playing && A.bpm && B.bpm)) return null;
  const pa = (pos(A) / beatLen(A)) % 1, pb = (pos(B) / beatLen(B)) % 1; let dph = pa - pb; dph -= Math.round(dph);
  return { ms: dph * beatLen(A) / eff(A) * 1000, bpmDiff: Math.abs(A.bpm * eff(A) - B.bpm * eff(B)) };
}
function trackTransition() {
  const x = +$('xf').value / 100, err = phaseErrMs();
  if (!err) { trans = null; return; }
  if (x <= 0.12) side = 'A'; else if (x >= 0.88) side = 'B';
  if (!trans && side && ((side === 'A' && x > 0.12) || (side === 'B' && x < 0.88))) trans = { from: side, errs: [], bpm: [] };
  if (!trans) return;
  trans.errs.push(Math.abs(err.ms)); trans.bpm.push(err.bpmDiff);
  const done = (trans.from === 'A' && x >= 0.88) || (trans.from === 'B' && x <= 0.12);
  const back = (trans.from === 'A' && x <= 0.12) || (trans.from === 'B' && x >= 0.88);
  if (back) { trans = null; return; }
  if (done && trans.errs.length > 20) {
    const avg = trans.errs.reduce((a, b) => a + b, 0) / trans.errs.length, bd = trans.bpm.reduce((a, b) => a + b, 0) / trans.bpm.length;
    const score = Math.max(0, Math.min(100, Math.round(100 - avg * 1.1 - bd * 12)));
    const word = score >= 90 ? 'Silky smooth' : score >= 75 ? 'Nice blend' : score >= 50 ? 'Getting there' : 'Train wreck! Try Sync';
    const isBest = score > best; if (isBest) { best = score; try { localStorage.setItem('dmix-best-transition', String(best)); } catch (e) {} }
    $('best').textContent = best;
    toast(`<b>${score}</b><span>${word}${isBest ? ' · new best!' : ''}</span>`, true);
    trans = null; afterTransition();
  } else if (done) { trans = null; afterTransition(); }
}

/* ---------- drawing ---------- */
function fit(c) { const dpr = window.devicePixelRatio || 1, w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } return [w, h, dpr]; }
function drawWave(d) {
  const c = $(d.k + '-wave'), [w, h, dpr] = fit(c), g = c.getContext('2d'); g.clearRect(0, 0, w, h);
  if (!d.wave) { g.fillStyle = C.quiet; g.font = `${13 * dpr}px Inter,sans-serif`; g.fillText('No track loaded', 12 * dpr, h / 2 + 4 * dpr); return; }
  const D = dur(d), px = pos(d) / D * w, bw = Math.max(1, 2 * dpr);
  if (d.loop) { g.fillStyle = 'rgba(163,50,74,.22)'; g.fillRect(d.loop.start / D * w, 0, (d.loop.end - d.loop.start) / D * w, h); }
  for (let x = 0; x < w; x += bw + dpr) { const a = d.wave[Math.min(d.wave.length - 1, Math.floor(x / w * d.wave.length))] * h * 0.42; g.fillStyle = x < px ? '#a3324a' : C.idle; g.fillRect(x, h / 2 - a, bw, a * 2 || dpr); }
  if (d.bpm) { g.fillStyle = document.documentElement.dataset.mode === 'light' ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.08)'; const beats = D / beatLen(d); for (let i = 0; i < beats; i += 4) g.fillRect(i / beats * w, 0, dpr, h); }
  g.font = `600 ${10 * dpr}px Inter,sans-serif`;
  d.cues.forEach((cp, i) => { if (cp == null) return; const x = cp / D * w; g.fillStyle = C.ink; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 7 * dpr, 0); g.lineTo(x, 9 * dpr); g.fill(); g.fillStyle = C.bg; g.fillText(String(i + 1), x + 1 * dpr, 7 * dpr); });
  g.fillStyle = C.ink; g.fillRect(px - dpr, 0, 2 * dpr, h);
}
function drawPlatter(d, c) {
  c = c || $(d.k + '-platter'); if (!c.offsetParent) return;
  const [w, h, dpr] = fit(c), g = c.getContext('2d'), r = Math.min(w, h) / 2 - 2 * dpr, cx = w / 2, cy = h / 2;
  if (r < 8) return;
  g.clearRect(0, 0, w, h);
  if (d.playing) { const glow = g.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 1.02); glow.addColorStop(0, 'rgba(128,0,32,0)'); glow.addColorStop(1, `rgba(163,50,74,${0.25 + d.level * 1.2})`); g.fillStyle = glow; g.beginPath(); g.arc(cx, cy, r * 1.02, 0, 7); g.fill(); }
  g.fillStyle = '#0b0b0b'; g.beginPath(); g.arc(cx, cy, r * 0.97, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = dpr;
  for (let rr = r * 0.42; rr < r * 0.95; rr += 3.2 * dpr) { g.beginPath(); g.arc(cx, cy, rr, 0, 7); g.stroke(); }
  const ang = d.buffer ? (pos(d) / SPIN) * 2 * Math.PI : 0;
  g.save(); g.translate(cx, cy); g.rotate(ang);
  const sheen = g.createLinearGradient(-r, -r, r, r); sheen.addColorStop(0.35, 'rgba(255,255,255,0)'); sheen.addColorStop(0.5, 'rgba(255,255,255,.07)'); sheen.addColorStop(0.65, 'rgba(255,255,255,0)');
  g.fillStyle = sheen; g.beginPath(); g.arc(0, 0, r * 0.97, 0, 7); g.fill();
  g.fillStyle = d.buffer ? '#800020' : '#2a2a2a'; g.beginPath(); g.arc(0, 0, r * 0.36, 0, 7); g.fill();
  g.fillStyle = '#e6e6e6'; g.fillRect(-dpr, -r * 0.36, 2 * dpr, r * 0.2);
  g.fillStyle = 'rgba(255,255,255,.85)'; g.font = `700 ${Math.round(r * 0.24)}px Inter,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(d.k.toUpperCase(), 0, r * 0.05);
  g.restore();
  g.fillStyle = '#0d0d0d'; g.beginPath(); g.arc(cx, cy, r * 0.04, 0, 7); g.fill();
}
function drawPhase() {
  const c = $('phase'), [w, h, dpr] = fit(c), g = c.getContext('2d'); g.clearRect(0, 0, w, h);
  const rowH = h * 0.3, gap = 4 * dpr, bw = (w - 3 * gap) / 4;
  decks.forEach((d, row) => {
    const y = row * (rowH + gap), cur = d.buffer && d.bpm ? Math.floor(pos(d) / beatLen(d)) % 4 : -1;
    for (let i = 0; i < 4; i++) { g.fillStyle = i === cur && d.playing ? (i === 0 ? C.hi : '#a3324a') : C.surf2; g.fillRect(i * (bw + gap), y, bw, rowH); }
  });
  const err = phaseErrMs(), y = 2 * (rowH + gap) + 6 * dpr, mid = w / 2;
  g.fillStyle = C.surf2; g.fillRect(0, y, w, 6 * dpr); g.fillStyle = C.quiet; g.fillRect(mid - dpr / 2, y - 3 * dpr, dpr, 12 * dpr);
  let label = 'Play both decks';
  if (err) {
    const x = mid + Math.max(-1, Math.min(1, err.ms / 120)) * (w / 2 - 6 * dpr), ok = Math.abs(err.ms) < 15 && err.bpmDiff < 0.3;
    g.fillStyle = ok ? C.ink : '#a3324a'; g.beginPath(); g.arc(x, y + 3 * dpr, 5 * dpr, 0, 7); g.fill();
    label = err.bpmDiff >= 0.3 ? `Tempo off by ${err.bpmDiff.toFixed(1)} BPM` : ok ? 'In phase' : `${err.ms > 0 ? 'A ahead' : 'B ahead'} ${Math.abs(err.ms).toFixed(0)} ms`;
  }
  $('phase-o').textContent = label;
}
let fbuf = null, pulse = 0;
const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function drawSpec() {
  const c = $('spec'), [w, h, dpr] = fit(c), g = c.getContext('2d'); g.clearRect(0, 0, w, h);
  if (!ctx) { g.fillStyle = C.quiet; g.font = `${13 * dpr}px Inter,sans-serif`; g.fillText('Load a song and press Play', 12 * dpr, h / 2 + 4 * dpr); return; }
  if (!fbuf) fbuf = new Uint8Array(analyser.frequencyBinCount);
  analyser.getByteFrequencyData(fbuf);
  const hz = ctx.sampleRate / analyser.fftSize, N = 72, band = { low: [0, 0], mid: [0, 0], high: [0, 0] };
  let kick = 0, kn = 0;
  for (let i = 0; i < fbuf.length; i++) { const f = i * hz, b = f < 20 ? null : f < 250 ? band.low : f < 4000 ? band.mid : f < 20000 ? band.high : null; if (b) { b[0] += fbuf[i]; b[1]++; } if (f > 30 && f < 140) { kick += fbuf[i]; kn++; } }
  const bw = w / N;
  for (let i = 0; i < N; i++) {
    const f0 = 20 * 1000 ** (i / N), f1 = 20 * 1000 ** ((i + 1) / N); let s = 0, n = 0;
    for (let j = Math.floor(f0 / hz); j <= Math.ceil(f1 / hz) && j < fbuf.length; j++) { s += fbuf[j]; n++; }
    const v = n ? s / n / 255 : 0; g.fillStyle = f0 < 250 ? '#800020' : f0 < 4000 ? '#a3324a' : C.hi;
    g.fillRect(i * bw + dpr, h - v * h * 0.95, bw - 2 * dpr, v * h * 0.95);
  }
  g.fillStyle = C.quiet; g.font = `${11 * dpr}px Inter,sans-serif`;
  [['250 Hz', 250], ['4 kHz', 4000]].forEach(([t, f]) => { const x = Math.log(f / 20) / Math.log(1000) * w; g.fillRect(x, 0, dpr, h); g.fillText(t, x + 4 * dpr, 14 * dpr); });
  for (const n of ['low', 'mid', 'high']) { const b = band[n]; $('m-' + n).style.width = (b[1] ? Math.min(100, b[0] / b[1] / 255 * 160) : 0) + '%'; }
  const k = kn ? kick / kn / 255 : 0, target = Math.max(0, (k - 0.45) * 2.2);
  pulse = Math.max(target, pulse * 0.88);
  if (!reduceMotion) document.documentElement.style.setProperty('--pulse', pulse.toFixed(3));
}
function drawMeters() {
  decks.forEach((d) => {
    let lvl = 0;
    if (ctx && d.an) { d.an.getFloatTimeDomainData(d.td); let s = 0; for (let i = 0; i < d.td.length; i++) s += d.td[i] * d.td[i]; lvl = Math.min(1, Math.sqrt(s / d.td.length) * 3.2); }
    d.level = Math.max(lvl, d.level * 0.9);
    $(d.k + '-meter').style.height = (d.level * 100).toFixed(1) + '%';
  });
}
const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function frame() {
  decks.forEach((d) => { drawWave(d); drawPlatter(d); drawPlatter(d, $(d.k + '-pvinyl')); });
  playBpm();
  drawSpec(); drawPhase(); drawMeters(); trackTransition();
  if (recorder && recorder.state === 'recording') $('rec-t').textContent = 'Recording ' + fmt((performance.now() - recStart) / 1000);
  requestAnimationFrame(frame);
}
$('best').textContent = best;

/* ---------- recording + downloads ---------- */
let recorder = null, chunks = [], recStart = 0, lastBlob = null, recLimitT = 0;
const FREE_REC_SECONDS = 60, FREE_PLAYLISTS = 3;
let dl = null;
if (!HAS_SERVER && window.claude && window.claude.use) window.claude.use('downloads').then((x) => { dl = x; }).catch(() => {});
async function download(filename, data) {
  if (HAS_SERVER) {
    const blob = data instanceof Blob ? data : new Blob([data], { type: /\.json$/.test(filename) ? 'application/json' : /\.csv$/.test(filename) ? 'text/csv' : 'text/plain' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    status('Downloaded ' + filename + '.'); return;
  }
  if (!dl) { status('Downloads are not available in this view.'); return; }
  try { await dl.save({ filename, data }); status('Saved ' + filename + '.'); }
  catch (e) { status(e && e.code === 'declined' ? 'Download cancelled.' : 'Download failed (' + ((e && e.code) || 'error') + ').'); }
}
function encodeWav(buf) {
  const ch = Math.min(2, buf.numberOfChannels), sr = buf.sampleRate, n = buf.length, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
  out.setUint16(22, ch, true); out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true);
  w(36, 'data'); out.setUint32(40, n * ch * 2, true);
  const data = [...Array(ch)].map((_, c) => buf.getChannelData(c));
  let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, data[c][i])); out.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2; }
  return new Blob([out], { type: 'audio/wav' });
}
$('rec').addEventListener('click', () => {
  ensureCtx();
  if (!recDest || !window.MediaRecorder) { status('Recording is not supported in this browser.'); return; }
  if (recorder && recorder.state === 'recording') { recorder.stop(); return; }
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m));
  try { recorder = new MediaRecorder(recDest.stream, mime ? { mimeType: mime } : undefined); } catch (e) { status('Recording could not start.'); return; }
  chunks = []; recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  recorder.onstop = () => {
    clearTimeout(recLimitT);
    lastBlob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
    $('rec-audio').src = URL.createObjectURL(lastBlob); $('rec-out').hidden = false;
    $('rec').textContent = 'Record mix'; $('rec').classList.remove('on');
    $('rec-t').textContent = 'Last take ' + fmt((performance.now() - recStart) / 1000);
    status('Recording ready. Listen, then download it.');
  };
  clearTimeout(recLimitT);
  if (!Plan.pro) recLimitT = setTimeout(() => { if (recorder && recorder.state === 'recording') { recorder.stop(); upsell('record'); } }, FREE_REC_SECONDS * 1000);
  recorder.start(250); recStart = performance.now(); $('rec').textContent = 'Stop recording'; $('rec').classList.add('on'); status('Recording the master output…');
});
const mixSlug = () => ($('mix-name').value.trim() || 'my-mix').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-mix';
function credits() {
  const l = ['DMIX mix: ' + ($('mix-name').value.trim() || 'Untitled mix'), 'Recorded: ' + new Date().toLocaleString(), '', 'Tracks:'];
  decks.forEach((d) => { if (d.buffer) l.push(`- Deck ${d.k.toUpperCase()}: ${d.name} (${d.bpm ? d.bpm.toFixed(0) + ' BPM' : 'BPM unknown'}) - ${d.credit}`); });
  l.push('', 'Made with DMIX. Always credit the original artists.');
  return l.join('\n');
}
$('save-webm').addEventListener('click', () => { if (lastBlob) download(`dmix-${mixSlug()}.${(lastBlob.type || '').includes('mp4') ? 'mp4' : 'webm'}`, lastBlob); });
$('save-wav').addEventListener('click', async () => {
  if (!lastBlob) return;
  if (!Plan.pro) { upsell('wav'); return; } status('Converting to WAV…');
  try { download(`dmix-${mixSlug()}.wav`, encodeWav(await ctx.decodeAudioData(await lastBlob.arrayBuffer()))); }
  catch (e) { status('WAV conversion failed in this browser. Use the WEBM download.'); }
});
$('save-credits').addEventListener('click', () => download(`dmix-${mixSlug()}-credits.txt`, credits()));

/* ---------- remix library ---------- */
let lib = [], curId = null;
const when = (ms) => { const t = new Date(ms); return isNaN(t) ? '' : t.toLocaleString(); };
const snapshot = () => decks.map((d) => ({ ref: d.ref, name: d.name, credit: d.credit, bpm: d.bpm, rate: d.rate, low: +$(d.k + '-low').value, mid: +$(d.k + '-mid').value, high: +$(d.k + '-high').value, vol: +$(d.k + '-vol').value, filter: +$(d.k + '-filter').value }));
async function refreshStats() {
  const c = await Data.counts().catch(() => null); if (!c) return;
  $('db-mixes').textContent = c.mixes; $('db-songs').textContent = c.tracks; $('db-pls').textContent = c.playlists; $('db-exp').textContent = c.experiments;
}
async function loadLib() {
  const timer = setTimeout(() => status('The database is slow to answer. Your mixes will appear when it connects.'), 10000);
  try { lib = await Data.listMixes(); } catch (e) { lib = []; status('Could not load your library (' + ((e && (e.code || e.message)) || 'error') + ').'); }
  clearTimeout(timer); renderLib(); refreshStats();
}
function renderLib() {
  const L = $('list');
  if (!lib.length) { L.innerHTML = '<p class="empty">Nothing saved yet. Play any mix above, then press Save.</p>'; $('cur-mix').textContent = 'No mix open'; return; }
  L.innerHTML = lib.map((m) => `<div class="item${m.id === curId ? ' cur' : ''}"><b>${esc(m.name)}</b><span>${esc(m.decks.map((x) => x.name || 'empty').join(' + '))}</span><div class="row"><button class="btn sm main" data-open="${esc(m.id)}">▶ Play</button><button class="btn sm" data-del="${esc(m.id)}" aria-label="Delete ${esc(m.name)}">Delete</button></div></div>`).join('');
  const cur = lib.find((m) => m.id === curId); $('cur-mix').textContent = cur ? 'Open: ' + cur.name : 'No mix open';
}
$('save-mix').addEventListener('click', async () => {
  if (!decks.some((d) => d.buffer)) { status('Load at least one song before saving.'); return; }
  const name = $('mix-name').value.trim().slice(0, 60) || 'Untitled mix';
  const existing = lib.find((x) => x.name.toLowerCase() === name.toLowerCase());
  try {
    curId = await Data.saveMix({ id: existing ? existing.id : 'mix-' + Date.now().toString(36), name, decks: snapshot(), xf: +$('xf').value, savedAt: Date.now(), createdAt: existing ? existing.createdAt || Date.now() : Date.now() });
    await loadLib(); status('Saved “' + name + '” to the database.');
  } catch (e) { status(e && e.code === 'quota_exceeded' ? 'The database is full. Delete some mixes first.' : 'Could not save (' + ((e && (e.code || e.message)) || 'error') + ').'); }
});
$('list').addEventListener('click', async (e) => {
  const o = e.target.closest('[data-open]'), x = e.target.closest('[data-del]');
  if (x) {
    try { await Data.deleteMix(x.dataset.del); if (curId === x.dataset.del) curId = null; await loadLib(); status('Mix deleted.'); }
    catch (err) { status('Could not delete the mix.'); }
    return;
  }
  if (!o) return;
  const m = lib.find((v) => v.id === o.dataset.open); if (!m) return; ensureCtx();
  const auto = $('autosync').checked; $('autosync').checked = false;
  const missing = [];
  for (let i = 0; i < 2; i++) {
    const d = decks[i], s = m.decks[i]; if (!s || !s.ref) continue;
    if (s.ref.type === 'demo') await loadDemo(d, s.ref.id);
    else if (s.ref.type === 'track') await loadTrack(d, s.ref.track);
    else if (!(d.ref && d.ref.type === 'file' && d.ref.name === s.ref.name)) missing.push(`Deck ${d.k.toUpperCase()}: ${s.ref.name}`);
    if (d.buffer) { if (s.bpm) d.bpm = s.bpm; setRate(d, s.rate || 1); }
    ['low', 'mid', 'high', 'vol', 'filter'].forEach((n) => { if (s[n] != null) $(d.k + '-' + n).value = s[n]; }); applyDeck(d); ui(d);
  }
  $('autosync').checked = auto; $('xf').value = m.xf; applyXf(); $('mix-name').value = m.name; curId = m.id; renderLib();
  status(missing.length ? 'Opened. Re-select your own file for ' + missing.join(', ') + '.' : 'Opened “' + m.name + '”. Load another song on a deck to swap it, then Save mix.');
});

/* DATA-START: server version (the live build swaps this block for the page's own cloud database) */
const api = async (url, opts = {}) => {
  const r = await fetch(url, { ...opts, headers: { 'Content-Type': 'application/json' } });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || 'HTTP ' + r.status);
  return data;
};
const parseWhen = (s) => (typeof s === 'number' ? s : Date.parse(/^\d{4}-\d\d-\d\d \d/.test(s || '') ? s.replace(' ', 'T') + 'Z' : s));
const Data = {
  mode: 'server', jamendo: false,
  async init() {
    try {
      const h = await api('/api/health'); this.jamendo = !!h.jamendo;
      $('api-state').textContent = 'Connected';
    } catch (e) { this.mode = 'offline'; $('api-state').textContent = 'Server offline: demo songs and your files only'; }
    $('db-mode').textContent = this.mode === 'server' ? 'SQLite in Docker' : 'Offline';
  },
  async listMixes() { return (await api('/api/mixes')).mixes.map((m) => ({ ...m, savedAt: parseWhen(m.saved) })); },
  async saveMix(m) { return (await api('/api/mixes', { method: 'POST', body: JSON.stringify({ name: m.name, decks: m.decks, xf: m.xf }) })).mix.id; },
  async deleteMix(id) { await api('/api/mixes/' + encodeURIComponent(id), { method: 'DELETE' }); },
  async songs() { try { return (await api('/api/songs')).songs; } catch (e) { return []; } },
  async bpmOf(id) { try { return (await api('/api/tracks/bpm?id=' + encodeURIComponent(id))).bpm; } catch (e) { return null; } },
  async saveSong(t) { const { bpm, ...track } = t; await api('/api/tracks/bpm', { method: 'POST', body: JSON.stringify({ track, bpm }) }); },
  async listPlaylists() { return (await api('/api/playlists')).playlists; },
  async savePlaylist(p) { return (await api('/api/playlists', { method: 'POST', body: JSON.stringify(p) })).playlist; },
  async deletePlaylist(id) { await api('/api/playlists/' + encodeURIComponent(id), { method: 'DELETE' }); },
  async listExperiments() { return (await api('/api/experiments')).experiments.map((x) => ({ ...x, createdAt: parseWhen(x.createdAt) })); },
  async saveExperiment(x) { const e = (await api('/api/experiments', { method: 'POST', body: JSON.stringify(x) })).experiment; return { ...e, createdAt: parseWhen(e.createdAt) }; },
  async counts() { try { const h = await api('/api/health'); return h.db; } catch (e) { return null; } },
};
/* DATA-END */

/* ---------- night / bright mode ---------- */
let C = {};
function readColors() {
  const cs = getComputedStyle(document.documentElement), g = (n) => cs.getPropertyValue(n).trim();
  C = { ink: g('--ink'), idle: g('--idle'), surf2: g('--surf2'), hi: g('--hi'), quiet: g('--quiet'), bg: g('--bg'), well: g('--well') };
}
function setMode(m) {
  document.documentElement.dataset.mode = m;
  try { localStorage.setItem('dmix-mode', m); } catch (e) {}
  document.querySelectorAll('.mode-btn').forEach((b) => { b.setAttribute('aria-label', m === 'light' ? 'Switch to night mode' : 'Switch to bright mode'); b.title = b.getAttribute('aria-label'); });
  readColors();
}
if (!window.__dmixModeBound) { window.__dmixModeBound = true; document.querySelectorAll('.mode-btn').forEach((b) => b.addEventListener('click', () => setMode(document.documentElement.dataset.mode === 'light' ? 'dark' : 'light'))); }
new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ['data-mode'] });
setMode(document.documentElement.dataset.mode === 'light' ? 'light' : 'dark');

/* ---------- Simple / DJ mode ---------- */
let pbLast = '';
function playBpm() {
  const L = decks.filter((d) => d.playing && d.bpm), txt = L.length ? (L[0].bpm * eff(L[0])).toFixed(0) : '–';
  const e = phaseErrMs(), sub = !L.length ? 'beats per minute' : L.length === 2 && e ? (Math.abs(e.ms) < 15 && e.bpmDiff < 0.3 ? 'beats per minute · both in time' : 'beats per minute · finding the beat…') : 'beats per minute';
  const key = txt + sub; if (key === pbLast) return; pbLast = key;
  $('p-bpm').textContent = txt; $('p-sync').textContent = sub;
}
function setUi(m) {
  document.documentElement.dataset.ui = m;
  try { localStorage.setItem('dmix-ui', m); } catch (e) {}
  document.querySelectorAll('#ui-seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ui === m)));
}
document.querySelectorAll('#ui-seg button').forEach((b) => b.addEventListener('click', () => { setUi(b.dataset.ui); toast(`<span>${b.dataset.ui === 'dj' ? 'DJ mode: hot cues, loops, effects and the full mixer' : 'Simple mode: just the essentials'}</span>`); }));
setUi('dj');
/* ---------- screens: Play / DJ / See Blend / Together ---------- */
const SCREENS = ['play', 'dj', 'blend', 'together'];
let screen = 'play';
function setScreen(s) {
  if (!SCREENS.includes(s)) return;
  const dir = SCREENS.indexOf(s) - SCREENS.indexOf(screen); screen = s;
  const st = $('stage'); st.dataset.screen = s;
  st.classList.remove('slide-l', 'slide-r'); void st.offsetWidth; if (dir) st.classList.add(dir > 0 ? 'slide-r' : 'slide-l');
  document.querySelectorAll('#screens button').forEach((b, i) => { const on = b.dataset.screen === s; b.setAttribute('aria-selected', String(on)); if (on) { const ind = document.querySelector('.screens-ind'); ind.style.width = b.offsetWidth + 'px'; ind.style.transform = `translateX(${b.offsetLeft}px)`; } });
  try { localStorage.setItem('dmix-screen', s); } catch (e) {}
}
document.querySelectorAll('#screens button').forEach((b) => b.addEventListener('click', () => setScreen(b.dataset.screen)));
$('scr-prev').addEventListener('click', () => setScreen(SCREENS[(SCREENS.indexOf(screen) + SCREENS.length - 1) % SCREENS.length]));
$('scr-next').addEventListener('click', () => setScreen(SCREENS[(SCREENS.indexOf(screen) + 1) % SCREENS.length]));
$('see-blend').addEventListener('click', () => setScreen('blend'));
$('p-see').addEventListener('click', () => setScreen('blend'));
window.addEventListener('resize', () => setScreen(screen));

/* ---------- Play screen ---------- */
['a', 'b'].forEach((k, i) => {
  const d = decks[i];
  $(`p${k}-play`).addEventListener('click', () => toggle(d));
  $(`p${k}-pick`).addEventListener('click', () => openPicker(i));
});
$('va-play').addEventListener('click', () => toggle(decks[0]));
$('vb-play').addEventListener('click', () => toggle(decks[1]));
['p-xf', 'o-xf'].forEach((id) => $(id).addEventListener('input', (e) => setInput($('xf'), +e.target.value)));
$('p-rec').addEventListener('click', () => $('rec').click());
const KILL = { low: -24, mid: -24, high: -24 }, killMem = {};
document.querySelectorAll('[data-kill]').forEach((b) => b.addEventListener('click', () => {
  const d = decks[+b.dataset.deck], inp = $(d.k + '-' + b.dataset.kill), key = d.k + b.dataset.kill;
  ensureCtx();
  if (+inp.value <= -20) setInput(inp, killMem[key] != null ? killMem[key] : 0);
  else { killMem[key] = +inp.value; setInput(inp, KILL[b.dataset.kill]); }
  syncKills();
}));
function syncKills() { document.querySelectorAll('[data-kill]').forEach((b) => { const d = decks[+b.dataset.deck]; b.setAttribute('aria-pressed', String(+$(d.k + '-' + b.dataset.kill).value <= -20)); }); }
document.querySelectorAll('.knob-in').forEach((inp) => inp.addEventListener('input', syncKills));

/* ---------- song picker ---------- */
let pickDeck = 0, pickList = [];
const STYLE_ART = { house: ['#7a0e2a', '#d9a066'], techno: ['#1d2b4a', '#7a8fb3'], chill: ['#3d5a4f', '#c9b79c'], hiphop: ['#4a2b1d', '#e0a458'], trance: ['#2b1d4a', '#d4677f'], disco: ['#6b1d4a', '#f0c75e'], afro: ['#5a3a10', '#e07a3a'] };
let pickAdd = null;
async function openPicker(i) {
  pickDeck = i; $('picker-deck').textContent = i ? 'B' : 'A'; $('picker').hidden = false;
  const mine = (await Data.songs().catch(() => [])).filter((t) => !t.demoId && t.url && HAS_SERVER && Data.mode === 'server');
  pickList = [...DEMOS.map(demoTrack), ...mine];
  $('picker-list').innerHTML = '<button type="button" class="pick pick-add" data-add><i>+</i><b>From your computer</b><span>Add your own songs (MP3, WAV, M4A…)</span></button>' + pickList.map((t, j) => { const a = STYLE_ART[t.style] || ['#3a2f2f', '#a69a8c']; return `<button type="button" class="pick" data-j="${j}"><i style="background:linear-gradient(135deg,${a[0]},${a[1]})"></i><b>${esc(t.title)}</b><span>${esc(t.style || t.source || '')}${t.bpm ? ' · ' + esc(Number(t.bpm).toFixed(0)) + ' BPM' : ''}</span></button>`; }).join('');
  const first = $('picker-list').querySelector('button'); if (first) first.focus();
}
function closePicker() { $('picker').hidden = true; }
$('picker-x').addEventListener('click', closePicker);
$('picker').addEventListener('click', (e) => { if (e.target === $('picker')) closePicker(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('picker').hidden) closePicker(); });
$('picker-list').addEventListener('click', async (e) => {
  if (e.target.closest('[data-add]')) { closePicker(); pickAdd = pickDeck; $('add-input').click(); return; }
  const b = e.target.closest('[data-j]'); if (!b) return;
  const t = pickList[+b.dataset.j], d = decks[pickDeck]; closePicker();
  const live = other(d);
  await loadTrack(d, t);
  if (live.playing && d.buffer) { play(d); doSync(d); }
});

/* ---------- stories (narratives) ---------- */
const STORIES = [
  { id: 'sunrise', title: 'Sunrise', line: 'Wake up slow, then let the groove rise with the light.', a: 'velvet', b: 'groove', vis: 'water', pal: 'aurora', art: ['#2f6b5a', '#e8c27a'] },
  { id: 'night', title: 'Night Drive', line: 'Empty roads, city lights and a pulse that never stops.', a: 'night', b: 'sprint', vis: 'genre', pal: 'ocean', art: ['#0d1b3a', '#5b8fd6'] },
  { id: 'party', title: 'Block Party', line: 'Everyone on their feet, glitter in the air.', a: 'mirror', b: 'groove', vis: 'spectrum', pal: 'candy', art: ['#7a1d5a', '#f0c75e'] },
  { id: 'journey', title: 'Lagos to Berlin', line: 'Warm rhythms travel north into a long night.', a: 'lagos', b: 'night', vis: 'radial', pal: 'sunset', art: ['#8a3a12', '#2b2b5a'] },
  { id: 'run', title: 'Run Club', line: 'Fast feet, no stopping, one more mile.', a: 'sunrise', b: 'sprint', vis: 'waves', pal: 'fire', art: ['#8a1a0a', '#f0a23c'] },
  { id: 'study', title: 'Late Study', line: 'Soft beats for long thoughts.', a: 'brick', b: 'velvet', vis: 'smoke', pal: 'dmix', art: ['#3a0d1a', '#c9a66b'] },
];
$('stories').innerHTML = STORIES.map((s) => `<button type="button" class="story" data-story="${s.id}" style="--s1:${s.art[0]};--s2:${s.art[1]}"><span class="story-art" aria-hidden="true"></span><b>${s.title}</b><span>${s.line}</span><em>${DEMOS.find((p) => p.id === s.a).name} + ${DEMOS.find((p) => p.id === s.b).name}</em></button>`).join('');
/* ready-made mixes for the Library: two songs that fit, a look, one tap */
const READY = [
  { id: 'warehouse', title: 'Warehouse Hours', line: 'Dark, steady techno for late nights.', a: 'night', b: 'nightcall', vis: 'contour', pal: 'dmix', art: ['#111', '#9a9a9a'] },
  { id: 'sunday', title: 'Vocal House Sunday', line: 'Warm voices over a bouncy groove.', a: 'saytwice', b: 'groove', vis: 'tunnel', pal: 'candy', art: ['#5a1840', '#f0b0c8'] },
  { id: 'machine', title: 'Machine Voices', line: 'Robot vocals meet a pounding kick.', a: 'voices', b: 'night', vis: 'club', pal: 'neon', art: ['#200a3a', '#00e5ff'] },
  { id: 'strut', title: 'Disco Strut', line: 'Glitter, bass guitar and a big smile.', a: 'mirror', b: 'strut', vis: 'spectrum', pal: 'gold', art: ['#4a2a08', '#f0c75e'] },
  { id: 'afro', title: 'Afro Sunset', line: 'Warm drums as the sky turns orange.', a: 'lagos', b: 'calor', vis: 'swirl', pal: 'sunset', art: ['#8a3a12', '#ffb060'] },
  { id: 'rainy', title: 'Rainy Window', line: 'Slow, soft and calm. Good for reading.', a: 'rain', b: 'drift', vis: 'contour', pal: 'ocean', art: ['#0d2a3a', '#8ad0e8'] },
  { id: 'garage', title: 'Garage Tuesday', line: 'Skippy beats with a London feel.', a: 'twostep', b: 'saytwice', vis: 'moire', pal: 'candy', art: ['#2a2a40', '#c8c8ff'] },
  { id: 'bass', title: 'Bass Pressure', line: 'Heavy wobbles and trap drums.', a: 'wobble', b: 'trapdoor', vis: 'glitch', pal: 'fire', art: ['#3a0800', '#ff6a00'] },
  { id: 'lift', title: 'Trance Lift', line: 'Fast, bright and full of energy.', a: 'sunrise', b: 'sprint', vis: 'tunnel', pal: 'aurora', art: ['#0a3a2a', '#80c8ff'] },
  { id: 'jungle', title: 'Jungle Run', line: 'Racing breakbeats for a quick workout.', a: 'jungle', b: 'sprint', vis: 'waves', pal: 'fire', art: ['#2a1000', '#f0a23c'] },
  { id: 'lofi', title: 'Lo-fi Bounce', line: 'Head-nod beats with a dusty feel.', a: 'brick', b: 'rain', vis: 'ink', pal: 'velvet', art: ['#3a0d1a', '#c9a66b'] },
  { id: 'cloud', title: 'Cloud Float', line: 'No drums to rush you. Just drift.', a: 'velvet', b: 'drift', vis: 'watercolor', pal: 'aurora', art: ['#1a3a3a', '#d0f0e0'] },
];
async function playPair(s) {
  ensureCtx(); decks.forEach(pause);
  document.querySelectorAll('[data-story],[data-ready]').forEach((b) => b.classList.toggle('on', b.dataset.story === s.id || b.dataset.ready === s.id));
  status(`Loading “${s.title}”…`);
  const auto = $('autosync').checked; $('autosync').checked = false;
  await loadDemo(decks[0], s.a); await loadDemo(decks[1], s.b);
  $('autosync').checked = auto;
  setInput($('xf'), 15); play(decks[0]); play(decks[1]); doSync(decks[1]);
  if (window.DMIX && window.DMIX.visuals) { window.DMIX.visuals.setMode(s.vis); window.DMIX.visuals.setPal(s.pal); }
  closeDrawer(); setScreen('together'); $('mix-name').value = s.title;
  status(`“${s.title}” is playing. Slide Blend towards B to bring in ${DEMOS.find((p) => p.id === s.b).name}.`);
}
const playStory = (id) => { const s = STORIES.find((x) => x.id === id); if (s) playPair(s); };
const pairCard = (s, attr) => `<button type="button" class="story" data-${attr}="${s.id}" style="--s1:${s.art[0]};--s2:${s.art[1]}"><span class="story-art" aria-hidden="true"></span><b>${s.title}</b><span>${s.line}</span><em>${DEMOS.find((p) => p.id === s.a).name} + ${DEMOS.find((p) => p.id === s.b).name}</em></button>`;
$('ready').innerHTML = READY.map((s) => pairCard(s, 'ready')).join('');
$('ready').addEventListener('click', (e) => { const b = e.target.closest('[data-ready]'); if (b) playPair(READY.find((x) => x.id === b.dataset.ready)); });
$('stories').addEventListener('click', (e) => { const b = e.target.closest('[data-story]'); if (b) playStory(b.dataset.story); });



/* ---------- drawer (Music, Playlists, Library, ML Lab) ---------- */
const PANELS = { music: 'search-sec', playlists: 'playlists', library: 'library', lab: 'lab', know: 'know' };
let drawerPanel = null, drawerReturn = null;
function openDrawer(name) {
  if (!PANELS[name]) { closeDrawer(); return; }
  drawerPanel = name; drawerReturn = drawerReturn || document.activeElement;
  document.querySelectorAll('.dpanel').forEach((p) => { p.hidden = p.dataset.panel !== name; });
  document.querySelectorAll('.dtabs [data-drawer]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.drawer === name)));
  document.querySelectorAll('.bottombar [data-drawer]').forEach((b) => b.toggleAttribute('aria-current', b.dataset.drawer === name));
  $('drawer').classList.add('open'); $('drawer').setAttribute('aria-hidden', 'false'); $('scrim').hidden = false;
  document.body.classList.add('drawer-open');
  $('drawer').querySelector('.drawer-body').scrollTop = 0;
  if (name === 'music') setTimeout(() => $('q').focus({ preventScroll: true }), 250);
}
function closeDrawer() {
  drawerPanel = null; $('drawer').classList.remove('open'); $('drawer').setAttribute('aria-hidden', 'true'); $('scrim').hidden = true;
  document.body.classList.remove('drawer-open');
  document.querySelectorAll('.bottombar [data-drawer]').forEach((b) => b.toggleAttribute('aria-current', b.dataset.drawer === 'mix'));
  if (drawerReturn && drawerReturn.focus) drawerReturn.focus({ preventScroll: true }); drawerReturn = null;
}
document.querySelectorAll('[data-drawer]').forEach((b) => b.addEventListener('click', () => (b.dataset.drawer === 'mix' || (drawerPanel === b.dataset.drawer && !b.closest('.dtabs')) ? closeDrawer() : openDrawer(b.dataset.drawer))));
$('drawer-x').addEventListener('click', closeDrawer);
$('scrim').addEventListener('click', closeDrawer);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawerPanel && $('picker').hidden && $('tour').hidden) closeDrawer(); });
const HASH_PANELS = { '#search-sec': 'music', '#music': 'music', '#playlists': 'playlists', '#library': 'library', '#lab': 'lab', '#know': 'know' };
function fromHash() { if (location.hash === '#pro') { upsell(); return; } const p = HASH_PANELS[location.hash]; if (p) openDrawer(p); else if (location.hash === '#visuals') setScreen('blend'); }
window.addEventListener('hashchange', fromHash);
$('results').addEventListener('click', (e) => { const b = e.target.closest('[data-deck]'); if (b && window.innerWidth < 900) setTimeout(closeDrawer, 150); });

/* ---------- Auto Blend: a smooth 16-beat transition with a bass swap ---------- */
let blendJob = null;
function setAutoLabels(on) { ['p-auto', 'dj-auto', 'o-auto'].forEach((id) => { $(id).textContent = on ? 'Stop' : id === 'o-auto' ? 'Auto' : 'Auto Blend'; $(id).classList.toggle('busy', on); }); }
function stopAutoBlend(msg) {
  if (!blendJob) return; cancelAnimationFrame(blendJob.raf);
  const { inD, outD, inLow, outLow } = blendJob;
  setInput($(inD.k + '-low'), inLow); setInput($(outD.k + '-low'), outLow); syncKills();
  blendJob = null; setAutoLabels(false); if (msg) status(msg);
}
function autoBlend() {
  if (blendJob) { stopAutoBlend('Auto Blend stopped.'); return; }
  ensureCtx();
  const x0 = +$('xf').value, toB = x0 < 50, inD = toB ? decks[1] : decks[0], outD = other(inD);
  if (!inD.buffer) { status(`Load a song on ${inD.k.toUpperCase()} first, or tap Surprise me.`); toast(`<span>Song ${inD.k.toUpperCase()} is empty. Try Surprise me</span>`); return; }
  if (!outD.playing && !inD.playing) { play(outD.buffer ? outD : inD); }
  if (!inD.playing) play(inD);
  if (inD.bpm && outD.bpm && outD.playing) doSync(inD);
  const ref = outD.playing && outD.bpm ? outD : inD, bpm = (ref.bpm || 120) * eff(ref), ms = Math.max(4000, 16 * 60 / bpm * 1000);
  blendJob = { inD, outD, inLow: +$(inD.k + '-low').value, outLow: +$(outD.k + '-low').value, start: performance.now(), x0, target: toB ? 100 : 0, swapped: false };
  if (blendJob.inLow > -20) setInput($(inD.k + '-low'), -24);
  setAutoLabels(true); syncKills();
  status(`Auto Blend: moving to ${inD.name} over 16 beats…`);
  const step = (now) => {
    const j = blendJob; if (!j) return;
    const t = Math.min(1, (now - j.start) / ms), e = 0.5 - 0.5 * Math.cos(Math.PI * t);
    setInput($('xf'), Math.round(j.x0 + (j.target - j.x0) * e));
    if (!j.swapped && t >= 0.5) { j.swapped = true; setInput($(j.inD.k + '-low'), j.inLow); setInput($(j.outD.k + '-low'), -24); syncKills(); }
    if (t < 1) { j.raf = requestAnimationFrame(step); return; }
    const out = j.outD; stopAutoBlend(`Now playing ${j.inD.name}. Tap Surprise me for the next song.`); pause(out);
  };
  blendJob.raf = requestAnimationFrame(step);
}
['p-auto', 'dj-auto', 'o-auto'].forEach((id) => $(id).addEventListener('click', autoBlend));

/* ---------- Surprise me: a song that fits the one playing ---------- */
async function surprise() {
  ensureCtx();
  const x = +$('xf').value, live = decks.find((d) => d.playing && (x < 50 ? d.k === 'a' : d.k === 'b')) || decks.find((d) => d.playing) || (decks[0].buffer ? decks[0] : null);
  const target = live ? other(live) : decks[0], liveBpm = live && live.bpm ? live.bpm * eff(live) : null;
  const mine = (await Data.songs().catch(() => [])).filter((t) => !t.demoId && t.url && HAS_SERVER && Data.mode === 'server');
  const pool = [...DEMOS.map(demoTrack), ...mine].filter((t) => !(live && live.track && live.track.id === t.id) && !(target.track && target.track.id === t.id));
  const scored = pool.map((t) => {
    const fit = liveBpm && t.bpm ? Math.max(0, 1 - Math.abs(t.bpm / liveBpm - 1) / 0.12) : 0.5;
    return { t, s: fit * 0.75 + Math.random() * 0.25 };
  }).sort((a, b) => b.s - a.s);
  if (!scored.length) { status('No other songs to suggest yet.'); return; }
  const pick = scored[0].t;
  await loadTrack(target, pick);
  if (live && live.playing && target.buffer) { play(target); doSync(target); }
  status(`Surprise! ${pick.title} on ${target.k.toUpperCase()}${liveBpm ? ` fits at ${liveBpm.toFixed(0)} BPM` : ''}. Tap Auto Blend to move over.`);
  toast(`<span>Surprise: ${esc(pick.title)} on ${target.k.toUpperCase()}</span>`);
}
$('p-surprise').addEventListener('click', surprise);


/* ---------- Add your own songs: drop them anywhere ---------- */
const AUDIO_RX = /\.(mp3|wav|m4a|ogg|oga|flac|aac|webm|opus)$/i;
const niceName = (n) => n.replace(/\.[a-z0-9]+$/i, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'My song';
async function hashOf(ab) { try { const h = await crypto.subtle.digest('SHA-1', ab); return [...new Uint8Array(h)].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join(''); } catch (e) { return ab.byteLength.toString(36) + Date.now().toString(36); } }
const serverMode = () => HAS_SERVER && Data.mode === 'server';
async function storeOnServer(blob, name, t) {
  const r = await fetch(`/api/upload?name=${encodeURIComponent(name)}&title=${encodeURIComponent(t.title)}&artist=${encodeURIComponent(t.artist)}${t.style ? '&style=' + t.style : ''}${t.bpm ? '&bpm=' + t.bpm : ''}`, { method: 'POST', body: blob });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.track) throw new Error(j.error || 'HTTP ' + r.status); return j.track;
}
async function addSongs(files, opts = {}) {
  const list = [...files].filter((f) => f && (AUDIO_RX.test(f.name) || /^audio\//.test(f.type)));
  if (!list.length) { toast('<span>Those are not songs. Add MP3, WAV, M4A, OGG or FLAC files.</span>'); return []; }
  ensureCtx(); const added = [];
  for (let i = 0; i < list.length; i++) {
    const f = list[i]; status(`Adding ${list.length > 1 ? `${i + 1} of ${list.length}: ` : ''}${f.name}…`);
    try {
      const ab = await f.arrayBuffer(), buf = await ctx.decodeAudioData(ab.slice(0));
      let bpm = null; try { bpm = await detectBPM(buf); } catch (e) {}
      let style = null; try { style = window.DMIX.know ? window.DMIX.know.quickGenre(buf, bpm) : null; } catch (e) {}
      const t = { id: 'upload-' + await hashOf(ab), title: niceName(f.name), artist: 'Your upload', source: 'Your upload', style, bpm: bpm ? Math.round(bpm * 10) / 10 : undefined };
      if (serverMode()) { try { const s = await storeOnServer(f, f.name, t); t.id = s.id; t.url = s.url; } catch (e) { t.unsaved = true; } }
      UPBUF.set(t.id, buf); const old = uploads.findIndex((u) => u.id === t.id); if (old >= 0) uploads.splice(old, 1); uploads.unshift(t); added.push(t);
    } catch (e) { toast(`<span>${esc(f.name)} could not be opened. Try an MP3, WAV, M4A or OGG file.</span>`); }
  }
  if (!added.length) { status('No songs were added.'); return []; }
  let target = null;
  if (!opts.noLoad) { target = decks.find((d) => !d.buffer) || decks.find((d) => !d.playing); if (target) await loadTrack(target, added[0]); }
  const n = added.length, where = serverMode() ? 'They are saved in Music → My uploads.' : 'Find them in Music → My uploads.';
  toast(`<span>Added ${n} song${n > 1 ? 's' : ''}${target ? ` · “${esc(added[0].title)}” is on deck ${target.k.toUpperCase()}` : ''}. ${where}</span>`);
  status(`Added ${n} song${n > 1 ? 's' : ''}.${target ? ` Press play on deck ${target.k.toUpperCase()}.` : ''}`);
  if (drawerPanel === 'music') search();
  return added;
}
$('add-input').addEventListener('change', async (e) => {
  const want = pickAdd; pickAdd = null; const added = await addSongs(e.target.files, { noLoad: want != null }); e.target.value = '';
  if (want != null && added.length) await loadTrack(decks[want], added[0]);
});
document.querySelectorAll('[data-add-songs]').forEach((b) => b.addEventListener('click', () => $('add-input').click()));
{ // drag songs from the computer anywhere onto D·MIX
  let depth = 0; const zone = $('dropzone'), hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  window.addEventListener('dragenter', (e) => { if (!hasFiles(e) || e.target.closest && e.target.closest('#k-drop')) return; e.preventDefault(); depth++; zone.hidden = false; });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; zone.hidden = true; } });
  window.addEventListener('drop', (e) => { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; zone.hidden = true; if (e.target.closest && e.target.closest('#k-drop')) return; addSongs(e.dataTransfer.files); });
}

/* ---------- Listen what moves you: save a moment, loop it, cut it ---------- */
let moments = []; try { moments = JSON.parse(localStorage.getItem('dmix-moments') || '[]'); } catch (e) {}
const saveMoments = () => { try { localStorage.setItem('dmix-moments', JSON.stringify(moments.slice(0, 60))); } catch (e) {} };
const fmtT = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const slim = (t) => t && ({ id: t.id, title: t.title, artist: t.artist, source: t.source, style: t.style, bpm: t.bpm, demoId: t.demoId, url: t.url, license: t.license });
function momentFrom(track, buffer, start, bars, bpm, why) {
  const b = bpm || 120, barLen = 4 * 60 / b, dmax = buffer ? buffer.duration : start + bars * barLen;
  start = Math.max(0, Math.min(start, dmax - barLen));
  const m = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: `${track ? track.title : 'Moment'} · ${fmtT(start)}`, track: slim(track), start, bars, bpm: b,
    end: Math.min(dmax, start + bars * barLen), why: why || 'heart', created: new Date().toISOString() };
  moments.unshift(m); saveMoments(); renderMoments(); return m;
}
function heartNow(d, at, why) {
  d = d || [...decks].filter((x) => x.playing).sort((a, b) => (b.k === 'b' ? +$('xf').value : 100 - +$('xf').value) - (a.k === 'b' ? +$('xf').value : 100 - +$('xf').value))[0] || decks.find((x) => x.buffer);
  if (!d || !d.buffer) { status('Play a song first, then tap ♥ when you hear something you love.'); return; }
  if (!d.track) d.track = { id: keyOf('song-' + d.name), title: d.name, artist: '', source: 'Song' };
  const bl = 60 / (d.bpm || 120), p = at == null ? pos(d) : at;
  const start = why === 'drop' ? Math.floor(p / (4 * bl)) * 4 * bl : Math.max(0, Math.floor(p / (4 * bl)) * 4 * bl - 4 * bl);
  const m = momentFrom(d.track, d.buffer, start, 8, d.bpm, why);
  document.querySelectorAll('.heart').forEach((h) => { h.classList.remove('beat'); void h.offsetWidth; h.classList.add('beat'); });
  toast(`<span>♥ Saved “${esc(m.title)}”, 8 bars. Loop it or cut it in Library → Your moments.</span>`);
  return m;
}
async function bufferFor(t) {
  if (!t) return null;
  const onDeck = decks.find((d) => d.track && d.track.id === t.id && d.buffer); if (onDeck) return onDeck.buffer;
  if (UPBUF.has(t.id)) return UPBUF.get(t.id);
  ensureCtx();
  if (t.demoId) { const p = DEMOS.find((x) => x.id === t.demoId); return p ? genDemo(p) : null; }
  if (t.url && serverMode()) { const r = await fetch(t.url.startsWith('/') ? t.url : '/api/audio?url=' + encodeURIComponent(t.url)); if (r.ok) { const b = await ctx.decodeAudioData(await r.arrayBuffer()); UPBUF.set(t.id, b); return b; } }
  return null;
}
function sliceBuffer(buf, start, end) {
  const sr = buf.sampleRate, a = Math.floor(start * sr), n = Math.max(1, Math.floor((end - start) * sr)), out = ctx.createBuffer(buf.numberOfChannels, n, sr), fade = Math.min(n / 4, Math.floor(sr * 0.006));
  for (let c = 0; c < buf.numberOfChannels; c++) { const src = buf.getChannelData(c), dst = out.getChannelData(c); dst.set(src.subarray(a, a + n)); for (let i = 0; i < fade; i++) { dst[i] *= i / fade; dst[n - 1 - i] *= i / fade; } }
  return out;
}
async function momentLoop(m, k) {
  const d = decks[k === 'b' ? 1 : 0]; ensureCtx();
  if (!d.track || d.track.id !== m.track.id) {
    if (UPBUF.has(m.track.id) || m.track.demoId || (m.track.url && serverMode())) await loadTrack(d, m.track);
    else { status('This song was added in an earlier visit. Add the file again to loop this moment.'); return; }
  }
  if (!d.buffer) return;
  const was = d.playing; if (was) pause(d);
  d.loop = { start: m.start, end: Math.min(m.end, d.buffer.duration), beats: 0, moment: m.id }; d.offset = m.start;
  if (!decks.some((x) => x !== d && x.playing)) setInput($('xf'), d.k === 'a' ? 0 : 100);
  play(d); status(`Looping “${m.title}” on deck ${d.k.toUpperCase()}. Press a loop button or load another song to stop.`);
}
async function momentClip(m, k) {
  const buf = await bufferFor(m.track); if (!buf) { status('This song was added in an earlier visit. Add the file again to cut this moment.'); return null; }
  const clip = sliceBuffer(buf, m.start, Math.min(m.end, buf.duration));
  const t = { id: 'clip-' + m.id, title: m.title.replace(' · ', ' (clip ') + ')', artist: 'Your moment', source: 'Your upload', style: m.track.style, bpm: m.bpm };
  UPBUF.set(t.id, clip); if (!uploads.some((u) => u.id === t.id)) uploads.unshift(t);
  if (serverMode()) { try { const s = await storeOnServer(encodeWav(clip), slugName(t.title) + '.wav', t); UPBUF.delete(t.id); t.id = s.id; t.url = s.url; UPBUF.set(t.id, clip); } catch (e) {} }
  if (k) { const d = decks[k === 'b' ? 1 : 0]; await loadTrack(d, t); if (!decks.some((x) => x !== d && x.playing)) setInput($('xf'), d.k === 'a' ? 0 : 100); play(d); }
  toast(`<span>✂ Cut “${esc(t.title)}”: ${m.bars} bars that loop forever. It is in Music → My uploads.</span>`);
  return { t, clip };
}
const slugName = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'moment';
async function momentDownload(m) {
  const buf = await bufferFor(m.track); if (!buf) { status('Add the song again to download this moment.'); return; }
  download(`dmix-moment-${slugName(m.title)}.wav`, encodeWav(sliceBuffer(buf, m.start, Math.min(m.end, buf.duration))));
}
function renderMoments() {
  const box = $('moments'); if (!box) return;
  $('moments-count').textContent = moments.length ? `${moments.length} saved` : '';
  box.innerHTML = moments.length ? moments.map((m) => `
    <div class="moment" data-m="${m.id}">
      <div class="mo-top"><span class="mo-heart">${m.why === 'drop' ? '⚡' : '♥'}</span><div class="mo-t"><b>${esc(m.title)}</b><span class="small">${fmtT(m.start)}–${fmtT(m.end)} · ${m.bars} bars · ${Math.round(m.bpm)} BPM${m.track && m.track.style ? ' · ' + esc(GENRES[m.track.style] || m.track.style) : ''}${m.why === 'drop' ? ' · after the drop' : ''}</span></div>
        <button class="btn sm ghost" data-act="del" type="button" aria-label="Delete moment">✕</button></div>
      <div class="mo-row">
        <button class="btn sm main" data-act="loop" data-k="a" type="button">⟲ Loop on A</button><button class="btn sm" data-act="loop" data-k="b" type="button">⟲ Loop on B</button>
        <button class="btn sm" data-act="clip" type="button">✂ Cut as a clip</button>${HAS_SERVER ? '<button class="btn sm" data-act="dl" type="button">⬇ Download</button>' : ''}
      </div>
      <div class="mo-row mo-len"><span class="small">Length</span>${[4, 8, 16].map((b) => `<button class="chip${m.bars === b ? ' on' : ''}" data-act="len" data-b="${b}" type="button">${b} bars</button>`).join('')}<span class="small">Move</span><button class="chip" data-act="nudge" data-n="-1" type="button" aria-label="One bar earlier">‹ 1 bar</button><button class="chip" data-act="nudge" data-n="1" type="button" aria-label="One bar later">1 bar ›</button></div>
    </div>`).join('') : '<p class="small mo-empty">Nothing saved yet. Tap <b>♥</b> (or H) while a song plays.</p>';
}
$('moments').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]'), card = e.target.closest('[data-m]'); if (!b || !card) return;
  const m = moments.find((x) => x.id === card.dataset.m); if (!m) return;
  const barLen = 4 * 60 / m.bpm, act = b.dataset.act;
  if (act === 'del') { moments = moments.filter((x) => x !== m); saveMoments(); renderMoments(); return; }
  if (act === 'len') { m.bars = +b.dataset.b; m.end = m.start + m.bars * barLen; }
  if (act === 'nudge') { m.start = Math.max(0, m.start + +b.dataset.n * barLen); m.end = m.start + m.bars * barLen; m.title = m.title.replace(/ · \d+:\d+$/, ' · ' + fmtT(m.start)); }
  if (act === 'len' || act === 'nudge') { saveMoments(); renderMoments(); const d = decks.find((x) => x.loop && x.loop.moment === m.id); if (d) momentLoop(m, d.k); return; }
  b.disabled = true;
  try { if (act === 'loop') await momentLoop(m, b.dataset.k); if (act === 'clip') await momentClip(m, decks[0].playing && !decks[1].playing ? 'b' : decks[1].playing && !decks[0].playing ? 'a' : null); if (act === 'dl') await momentDownload(m); }
  finally { b.disabled = false; }
});
document.querySelectorAll('.heart').forEach((h) => h.addEventListener('click', () => heartNow()));
// after a drop, offer to keep it
let dropOffer = null;
window.addEventListener('dmix-drop', () => {
  const d = [...decks].filter((x) => x.playing).sort((a, b) => (b.k === 'b' ? +$('xf').value : 100 - +$('xf').value) - (a.k === 'b' ? +$('xf').value : 100 - +$('xf').value))[0];
  if (!d) return; dropOffer = { d, at: pos(d), buf: d.buffer };
  const pop = $('mpop'); pop.hidden = false; pop.classList.remove('show'); void pop.offsetWidth; pop.classList.add('show');
  clearTimeout(pop._t); pop._t = setTimeout(() => { pop.hidden = true; }, 7000);
});
$('mpop-save').addEventListener('click', () => { if (dropOffer && dropOffer.d.buffer === dropOffer.buf) heartNow(dropOffer.d, dropOffer.at, 'drop'); $('mpop').hidden = true; });
$('mpop-x').addEventListener('click', () => { $('mpop').hidden = true; });
renderMoments();


/* ---------- Transport: play/pause, skip, next song (buttons everywhere + Space key) ---------- */
let pausedSet = [];
const deckWeight = (d) => (d.k === 'b' ? +$('xf').value : 100 - +$('xf').value);
function leadDeck() {
  const on = decks.filter((d) => d.playing); if (on.length) return on.sort((a, b) => deckWeight(b) - deckWeight(a))[0];
  if (pausedSet.length) return pausedSet.sort((a, b) => deckWeight(b) - deckWeight(a))[0];
  return [...decks].filter((d) => d.buffer).sort((a, b) => deckWeight(b) - deckWeight(a))[0] || null;
}
function playPauseAll() {
  ensureCtx(); const on = decks.filter((d) => d.playing);
  if (on.length) { pausedSet = on; on.forEach(pause); status('Paused. Press Space or ▶ to continue.'); }
  else {
    const go = pausedSet.filter((d) => d.buffer).length ? pausedSet.filter((d) => d.buffer) : [leadDeck()].filter(Boolean);
    if (!go.length) { status('Pick a song first, or press Mix for me.'); return; }
    go.forEach(play); pausedSet = []; status(`Playing ${go.map((d) => d.name).join(' + ')}.`);
  }
  transportUI();
}
function skipBars(n) {
  const on = decks.filter((d) => d.playing), list = on.length ? on : [leadDeck()].filter(Boolean);
  if (!list.length) { status('Pick a song first.'); return; }
  list.forEach((d) => { const bar = 4 * beatLen(d); seek(d, Math.max(0, Math.min(dur(d) - 0.05, pos(d) + n * bar))); });
  status(`${n > 0 ? 'Forward' : 'Back'} ${Math.abs(n)} bars.`); transportUI();
}
async function goNext() {
  ensureCtx();
  if (easy) { if (!blendJob) easyNext(); return; }
  if (blendJob) { status('Already blending into the next song.'); return; }
  const live = leadDeck(); if (!live || !live.buffer) { status('Pick a song first, or press Mix for me.'); return; }
  if (!live.playing) play(live);
  setInput($('xf'), live.k === 'a' ? 0 : 100);
  const p = curPl();
  if (p && plPos < p.tracks.length) await nextSong();   // the next song of the open playlist
  else await surprise();                                  // or a song that fits the tempo
  if (other(live).buffer) autoBlend();
}
const tFmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function transportUI() {
  const d = leadDeck(), any = decks.some((x) => x.playing), np = $('np');
  if (np) np.hidden = !decks.some((x) => x.buffer);
  document.querySelectorAll('.tp').forEach((tp) => {
    tp.classList.toggle('playing', any);
    const pp = tp.querySelector('[data-tp=pp]'); if (pp) pp.setAttribute('aria-label', any ? 'Pause (Space)' : 'Play (Space)');
    const t = tp.querySelector('.tp-title'), tm = tp.querySelector('.tp-time'), bar = tp.querySelector('.tp-seek');
    if (!d || !d.buffer) { if (t) t.textContent = 'Nothing playing'; if (tm) tm.textContent = ''; if (bar) bar.value = 0; return; }
    const p = pos(d), D = dur(d);
    if (t && t.textContent !== `${d.k.toUpperCase()} · ${d.name}`) t.textContent = `${d.k.toUpperCase()} · ${d.name}`;
    if (tm) tm.textContent = `${tFmt(p)} / ${tFmt(D)}`;
    if (bar && !bar.matches(':active')) bar.value = Math.round(p / D * 1000);
  });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tp]'); if (!b || b.classList.contains('tp-seek')) return;
  const a = b.dataset.tp;
  if (a === 'pp') playPauseAll(); else if (a === 'back') skipBars(-4); else if (a === 'fwd') skipBars(4); else if (a === 'next') goNext();
});
document.addEventListener('input', (e) => {
  if (!e.target.classList || !e.target.classList.contains('tp-seek')) return;
  const d = leadDeck(); if (d && d.buffer) seek(d, +e.target.value / 1000 * dur(d));
});
setInterval(transportUI, 250);

/* ---------- Mix for me: pick a genre, D·MIX keeps mixing by itself ---------- */
const NEAR = { house: ['disco', 'garage', 'afro'], techno: ['trance', 'house'], disco: ['funk', 'house'], afro: ['reggaeton', 'house'], trance: ['techno'], hiphop: ['trap', 'lofi'],
  chill: ['lofi', 'ambient'], dnb: ['dubstep', 'garage'], reggaeton: ['afro', 'hiphop'], lofi: ['chill', 'hiphop'], trap: ['hiphop', 'dubstep'], dubstep: ['trap', 'dnb'],
  funk: ['disco', 'hiphop'], ambient: ['chill', 'lofi'], garage: ['house', 'dnb'] };
let easy = null, easyGenre = 'house';
async function easyPool(gn) {
  const ok = [gn, ...(NEAR[gn] || [])];
  let mine = [];
  if (HAS_SERVER && Data.mode === 'server') mine = [...(await Data.songs().catch(() => [])).filter((t) => t.url), ...(await fetchSource('local', '').catch(() => []))];
  return [...DEMOS.map(demoTrack), ...mine].filter((t) => ok.includes(t.style)).map((t) => ({ t, w: t.style === gn ? 3 : 1 }));
}
async function easyNext() {
  if (!easy || easy.busy) return; easy.busy = true;
  try {
    const live = decks.find((d) => d.playing) || decks[0], target = other(live), playing = [live.track && live.track.id, target.track && target.track.id];
    const pool = (await easyPool(easyGenre)).filter((c) => !playing.includes(c.t.id)), bag = pool.flatMap((c) => Array(c.w).fill(c.t));
    const pick = bag[Math.floor(Math.random() * bag.length)] || demoTrack(DEMOS[0]);
    $('easy-now').textContent = `Bringing in ${pick.title}…`;
    await loadTrack(target, pick); if (!easy) return;
    setInput($('xf'), live.k === 'a' ? 0 : 100);
    autoBlend(); easy.last = performance.now();
  } finally { if (easy) easy.busy = false; }
}
async function easyStart(gn) {
  ensureCtx(); stopAutoBlend(); decks.forEach(pause); easyGenre = gn || easyGenre;
  easy = { busy: true, last: performance.now() };
  $('easy-go').textContent = '■ Stop'; $('easy-go').classList.add('on'); $('easy-next').hidden = false;
  const pool = await easyPool(easyGenre), first = pool.filter((c) => c.w === 3)[0] || pool[0];
  const auto = $('autosync').checked; $('autosync').checked = false;
  await loadTrack(decks[0], first.t); $('autosync').checked = auto;
  setInput($('xf'), 0); play(decks[0]); easy.busy = false; easy.last = performance.now();
  if (window.DMIX.visuals) window.DMIX.visuals.setMode('genre');
  easy.timer = setInterval(() => {
    if (!easy || easy.busy || blendJob) return;
    const live = decks.find((d) => d.playing); if (!live) return;
    const seg = Math.max(20, Math.min(45, 64 * 60 / ((live.bpm || 120) * eff(live)))), left = seg - (performance.now() - easy.last) / 1000;
    $('easy-now').textContent = `Now playing ${live.name} · ${GENRES[easyGenre]} mix · next blend in ${Math.max(0, Math.ceil(left))} s`;
    if (left <= 0) easyNext();
  }, 500);
  status(`Mix for me: ${GENRES[easyGenre]}. Sit back, D·MIX blends a new song in every half minute or so.`);
}
function easyStop() {
  if (!easy) return; clearInterval(easy.timer); easy = null; stopAutoBlend(); decks.forEach(pause);
  $('easy-go').textContent = '▶ Mix for me'; $('easy-go').classList.remove('on'); $('easy-next').hidden = true; $('easy-now').textContent = '';
}
$('easy-genres').innerHTML = Object.keys(GENRES).map((s) => `<button type="button" data-g="${s}" aria-pressed="${s === easyGenre}">${GENRES[s]}</button>`).join('');
$('easy-genres').addEventListener('click', (e) => {
  const b = e.target.closest('[data-g]'); if (!b) return;
  $('easy-genres').querySelectorAll('[data-g]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  easyGenre = b.dataset.g; if (easy) easyStart(easyGenre);
});
$('easy-go').addEventListener('click', () => (easy ? easyStop() : easyStart(easyGenre)));
$('easy-next').addEventListener('click', () => { if (easy && !blendJob) easyNext(); });

/* ---------- first-time tour ---------- */
const TOUR = [
  { sel: '#easy', t: 'Easiest start', p: 'Pick a genre, press Mix for me. That is all.' },
  { sel: '#pa-card', t: 'Your two songs', p: 'Play, pause or choose another song here.' },
  { sel: '#p-xf', t: 'Blend', p: 'Slide from A to B. The beat stays in sync.' },
  { sel: '.pmid .heart', t: 'Keep a moment', p: 'Love what you hear? Tap ♥.' },
  { sel: '.topright', t: 'Everything else', p: 'Music, playlists, Know it and your library open here. Tap ? to see this again.' },
];
let tourI = 0;
function placeTour() {
  const s = TOUR[tourI], el = document.querySelector(s.sel);
  if (!el || !el.offsetParent) { nextTour(); return; }
  el.scrollIntoView({ block: 'center', behavior: 'auto' });
  const r = el.getBoundingClientRect(), pad = 8, hole = $('tour-hole'), card = $('tour-card');
  Object.assign(hole.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + 2 * pad + 'px', height: r.height + 2 * pad + 'px' });
  $('tour-n').textContent = `${tourI + 1} of ${TOUR.length}`; $('tour-t').textContent = s.t; $('tour-p').textContent = s.p;
  $('tour-next').textContent = tourI === TOUR.length - 1 ? 'Start mixing' : 'Next';
  const cw = Math.min(340, window.innerWidth - 24), below = r.bottom + 16 + 190 < window.innerHeight;
  card.style.width = cw + 'px';
  card.style.left = Math.max(12, Math.min(window.innerWidth - cw - 12, r.left + r.width / 2 - cw / 2)) + 'px';
  card.style.top = (below ? r.bottom + 16 : Math.max(12, r.top - 16 - card.offsetHeight)) + 'px';
}
function maybeTour() {
  let toured = false; try { toured = !!localStorage.getItem('dmix-toured'); } catch (e) {}
  if (toured) return;
  const sv = document.getElementById('studio-view');
  if (sv && sv.hidden) { const once = () => { if (!sv.hidden) { window.removeEventListener('hashchange', once); setTimeout(startTour, 700); } }; window.addEventListener('hashchange', once); return; }
  if (!HASH_PANELS[location.hash] && location.hash !== '#pro') setTimeout(startTour, 700);
}
function startTour() { closeDrawer(); setScreen('play'); tourI = 0; $('tour').hidden = false; requestAnimationFrame(placeTour); $('tour-next').focus({ preventScroll: true }); }
function endTour() { $('tour').hidden = true; try { localStorage.setItem('dmix-toured', '1'); } catch (e) {} }
function nextTour() { tourI++; if (tourI >= TOUR.length) endTour(); else placeTour(); }
$('tour-next').addEventListener('click', nextTour);
$('tour-skip').addEventListener('click', endTour);
$('help-btn').addEventListener('click', startTour);
$('help-btn').title = `Show the tour · D·MIX version ${VERSION}`;
document.addEventListener('keydown', (e) => { if (!$('tour').hidden && e.key === 'Escape') endTour(); });
window.addEventListener('resize', () => { if (!$('tour').hidden) placeTour(); });

/* ---------- start ---------- */
$('save-wav').hidden = !HAS_SERVER;
let sc0 = 'play'; try { sc0 = localStorage.getItem('dmix-screen') || 'play'; } catch (e) {}
setScreen(sc0);
Data.init().then(() => {
  if (!HAS_SERVER || Data.mode !== 'server') document.querySelectorAll('[data-server]').forEach((b) => { b.hidden = true; });
  loadLib(); loadPls(); search(); refreshStats();
  window.dispatchEvent(new Event('dmix-ready'));
  fromHash();
  maybeTour();
});

/* ---------- D·MIX Pro (freemium) ----------
   Prototype: the trial unlocks Pro on this device only; no payment is taken. */
const PRICES = { month: { amt: '€4.99', per: '/ month', note: 'Then €4.99 a month. Cancel anytime.' }, year: { amt: '€39.99', per: '/ year', note: 'Then €39.99 a year (€3.33 a month). Cancel anytime.' } };
const UPSELL = {
  default: ['D·MIX Pro', 'Make every mix your signature.', 'Free stays free forever. Pro adds the studio extras that make your mixes stand out.'],
  visuals: ['Signature visuals', 'See your blend like nobody else can.', 'Vinyl, Blend DNA, Skyline and Kaleido react to both songs at once and only exist in D·MIX.'],
  palettes: ['Signature colours', 'Velvet and Gold are Pro palettes.', 'Deep burgundy velvet and warm brass, made to match the D·MIX look.'],
  record: ['Recording stopped at 60 seconds', 'Record your whole mix with Pro.', 'Your first 60 seconds are saved below. Pro records with no time limit.'],
  wav: ['Studio-quality export', 'WAV export is part of Pro.', 'Free downloads are WEBM. Pro saves lossless WAV, ready for any app or DJ software.'],
  playlists: ['3 of 3 playlists used', 'Unlimited playlists with Pro.', 'Keep a playlist for every mood, class and party, and let Auto DJ play them all.'],
};
const Plan = {
  get state() { try { return JSON.parse(localStorage.getItem('dmix-plan') || '{}') || {}; } catch (e) { return {}; } },
  get pro() { const s = this.state; return s.tier === 'pro' && (!s.until || s.until > Date.now()); },
  get daysLeft() { const s = this.state; return s.until ? Math.max(0, Math.ceil((s.until - Date.now()) / 864e5)) : null; },
  set(s) { try { localStorage.setItem('dmix-plan', JSON.stringify(s)); } catch (e) {} renderPlan(); window.dispatchEvent(new CustomEvent('dmix-plan')); },
  start(kind) { this.set({ tier: 'pro', kind: kind || 'trial', since: Date.now(), until: Date.now() + 7 * 864e5 }); },
  cancel() { this.set({ tier: 'free' }); },
};
let bill = 'month';
function renderPlan() {
  const pro = Plan.pro, b = $('pro-btn'), d = Plan.daysLeft, st = Plan.state;
  document.documentElement.dataset.plan = pro ? 'pro' : 'free';
  if (b) { b.innerHTML = pro ? `<span class="spark">✦</span> Pro${d != null ? ` · ${d} day${d === 1 ? '' : 's'} left` : ''}` : '<span class="spark">✦</span> Go Pro'; b.classList.toggle('is-pro', pro); }
  const p = PRICES[bill];
  if ($('pro-amt')) { $('pro-amt').textContent = p.amt; $('pro-per').textContent = p.per; $('pro-note').textContent = pro ? (st.kind === 'student' ? 'Student trial active on this device.' : 'Pro trial active on this device.') : p.note; }
  document.querySelectorAll('#pro-modal [data-bill]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.bill === bill)));
  if ($('pro-trial')) { $('pro-trial').disabled = pro; $('pro-trial').textContent = pro ? `Your plan${d != null ? ` · ${d} days left` : ''}` : 'Start 7-day free trial'; }
  if ($('pro-student')) $('pro-student').disabled = pro;
  if ($('pro-free')) $('pro-free').textContent = pro ? 'Switch back to Free' : 'Your plan';
  if ($('pro-free')) $('pro-free').disabled = !pro;
}
function upsell(reason) {
  const [k, h, s] = UPSELL[reason] || UPSELL.default;
  $('pro-why').textContent = k; $('pro-h').textContent = h; $('pro-sub').textContent = s;
  renderPlan(); $('pro-modal').hidden = false; setTimeout(() => ($('pro-trial').disabled ? $('pro-x') : $('pro-trial')).focus(), 30);
}
function closeUpsell() { $('pro-modal').hidden = true; if (location.hash === '#pro') history.replaceState(null, '', location.pathname + location.search); }
function startPro(kind) {
  Plan.start(kind); closeUpsell();
  toast('<span>✦ Welcome to D·MIX Pro. Signature visuals, Velvet and Gold, unlimited recording and playlists are yours for 7 days.</span>');
  status('D·MIX Pro is on. Enjoy every signature visual.');
}
if ($('pro-modal')) {
  $('pro-btn').addEventListener('click', () => upsell());
  $('pro-x').addEventListener('click', closeUpsell);
  $('pro-modal').addEventListener('click', (e) => { if (e.target === $('pro-modal')) closeUpsell(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('pro-modal').hidden) closeUpsell(); });
  $('pro-trial').addEventListener('click', () => startPro('trial'));
  $('pro-student').addEventListener('click', () => startPro('student'));
  $('pro-free').addEventListener('click', () => { Plan.cancel(); toast('<span>You are back on D·MIX Free. Your mixes and playlists stay.</span>'); });
  document.querySelectorAll('#pro-modal [data-bill]').forEach((x) => x.addEventListener('click', () => { bill = x.dataset.bill; renderPlan(); }));
  renderPlan();
  setInterval(() => { if (document.documentElement.dataset.plan === 'pro' && !Plan.pro) { renderPlan(); window.dispatchEvent(new CustomEvent('dmix-plan')); toast('<span>Your Pro trial has ended. Everything you made stays in your library.</span>'); } }, 60000);
}

window.DMIX = { stemsOf: (id) => (lastStems && lastStems.id === id ? lastStems.parts : null), songPlan, PARTS, pause, play, bufferOf: (id) => UPBUF.get(id), addSongs, heartNow, momentFrom, moments: () => moments, GENRES, setTrack, keyOf, Plan, upsell, startPro, openDrawer, closeDrawer, startTour, setScreen, pos, eff, get analyser() { return analyser; }, xf: () => +$('xf').value / 100, DEMOS, STYLES, genDemo, detectBPM, decks, loadTrack, demoTrack, Data, status, toast, esc, $, download, ensureCtx, HAS_SERVER, refreshStats, other, get ctx() { return ctx; } };
requestAnimationFrame(frame);
}

// D·MIX automated tests. Run with:  npm test
// Starts the real server on a spare port with a temporary database and checks every API.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isRemixable, licenseName, allowedAudioHost } from '../server/sources.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3900 + Math.floor(Math.random() * 90);
const BASE = `http://localhost:${PORT}`;
const TMP = mkdtempSync(path.join(tmpdir(), 'dmix-test-'));
let srv;

before(async () => {
  srv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/server.js'], {
    cwd: ROOT, env: { ...process.env, PORT: String(PORT), DB_PATH: path.join(TMP, 'test.db'), MUSIC_DIR: path.join(TMP, 'music'), JAMENDO_CLIENT_ID: '' }, stdio: 'pipe',
  });
  for (let i = 0; i < 50; i++) { try { if ((await fetch(BASE + '/api/health')).ok) return; } catch {} await new Promise((r) => setTimeout(r, 100)); }
  throw new Error('server did not start');
});
after(() => { srv && srv.kill(); rmSync(TMP, { recursive: true, force: true }); });

const json = async (url, opts) => { const r = await fetch(BASE + url, opts); return { status: r.status, body: await r.json() }; };
const post = (url, body) => json(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('health reports the version and an empty database', async () => {
  const { status, body } = await json('/api/health');
  assert.equal(status, 200); assert.equal(body.ok, true); assert.match(body.version, /^\d+\.\d+/);
  assert.deepEqual(body.db, { mixes: 0, tracks: 0, playlists: 0, experiments: 0 });
});

test('pages are served with the current design', async () => {
  const home = await (await fetch(BASE + '/')).text();
  assert.match(home, /Made for you/);
  const studio = await (await fetch(BASE + '/studio')).text();
  for (const s of ['Auto Blend', 'Surprise me', 'See Blend', 'data-screen="together"', 'id="drawer"', 'id="pro-modal"', 'data-vis="vinyl"', 'data-vis="dna"', 'data-vis="skyline"', 'data-vis="kaleido"', 'data-vis="genre"', 'data-vis="watercolor"', 'id="know"', 'id="easy-go"', 'data-src="online"', '/js/knowit.js', 'id="moments"', 'data-add-songs', 'id="dropzone"', 'class="btn heart"', 'id="k-demo"', 'data-vis="club"', 'data-vis="contour"', 'data-vis="tunnel"', 'data-vis="moire"', 'data-vis="swirl"', 'id="vis-make"', 'id="ready"']) assert.ok(studio.includes(s), s);
  assert.match(home, /Try Pro free for 7 days/);
  assert.ok(!/Jamendo|ccMixter|Internet Archive/.test(studio), 'no outside-service names on screen');
  assert.ok(!/data-vis="universe"/.test(studio), 'Universe was replaced by the art styles');
  const r = await fetch(BASE + '/js/studio.js'); assert.equal(r.headers.get('cache-control'), 'no-cache');
});

test('mixes: save, update by name, list, delete', async () => {
  const deck = { ref: { type: 'demo', id: 'groove' }, name: 'Burgundy Groove', rate: 1, low: 4, mid: 0, high: 0, vol: 100 };
  const a = await post('/api/mixes', { name: 'Friday Warm-up', decks: [deck], xf: 40 });
  assert.equal(a.status, 200); assert.equal(a.body.mix.name, 'Friday Warm-up');
  const b = await post('/api/mixes', { name: 'friday warm-up', decks: [deck, deck], xf: 60 });
  assert.equal(b.body.mix.id, a.body.mix.id, 'same name updates the same mix');
  const list = await json('/api/mixes'); assert.equal(list.body.mixes.length, 1); assert.equal(list.body.mixes[0].decks.length, 2);
  assert.equal((await json('/api/mixes/' + a.body.mix.id, { method: 'DELETE' })).status, 200);
  assert.equal((await json('/api/mixes')).body.mixes.length, 0);
});

test('songs remember their BPM, and bad BPM values are refused', async () => {
  const t = { id: 'demo-groove', title: 'Burgundy Groove', artist: 'DMIX', source: 'Demo', demoId: 'groove', style: 'house' };
  assert.equal((await post('/api/tracks/bpm', { track: t, bpm: 124 })).status, 200);
  assert.equal((await json('/api/tracks/bpm?id=demo-groove')).body.bpm, 124);
  assert.equal((await post('/api/tracks/bpm', { track: t, bpm: 999 })).status, 400);
  const songs = (await json('/api/songs')).body.songs; assert.equal(songs[0].demoId, 'groove');
});

test('playlists: create, reorder, delete', async () => {
  const p = await post('/api/playlists', { name: 'Saturday', tracks: [{ id: 'demo-groove', title: 'A' }, { id: 'demo-night', title: 'B' }] });
  assert.equal(p.status, 200);
  const q = await post('/api/playlists', { ...p.body.playlist, tracks: [...p.body.playlist.tracks].reverse() });
  assert.equal(q.body.playlist.tracks[0].id, 'demo-night');
  assert.equal((await json('/api/playlists/' + p.body.playlist.id, { method: 'DELETE' })).status, 200);
});

test('ML experiments are stored with their results', async () => {
  const e = await post('/api/experiments', { kind: 'ml-lab', summary: { accuracy: 0.75, songs: 28 }, results: { confusion: { labels: ['house'], matrix: [[4]] } } });
  assert.equal(e.status, 200);
  const one = await json('/api/experiments/' + e.body.experiment.id);
  assert.deepEqual(one.body.experiment.results.confusion.matrix, [[4]]);
  assert.equal((await json('/api/experiments')).body.experiments.length, 1);
});

test('your own songs can be added and are listed under My uploads', async () => {
  const wav = Buffer.alloc(44 + 8000); wav.write('RIFF', 0); wav.write('WAVE', 8);
  const r = await fetch(BASE + '/api/upload?name=' + encodeURIComponent('My Song.wav') + '&style=house&bpm=124', { method: 'POST', body: wav });
  const j = await r.json(); assert.equal(r.status, 200, j.error); assert.match(j.track.url, /^\/music\/upload-My-Song-/);
  assert.equal((await fetch(BASE + j.track.url)).status, 200);
  const local = (await json('/api/tracks?source=local')).body.tracks; const t = local.find((x) => x.id === j.track.id);
  assert.equal(t.source, 'Your upload'); assert.equal(t.style, 'house'); assert.equal(t.bpm, 124);
  assert.equal((await fetch(BASE + '/api/upload?name=evil.exe', { method: 'POST', body: wav })).status, 415);
});

test('security: no files outside the app, no audio from unknown sites, no huge uploads', async () => {
  assert.notEqual((await fetch(BASE + '/..%2f..%2fpackage.json')).status, 200);
  assert.equal((await fetch(BASE + '/api/audio?url=' + encodeURIComponent('https://evil.example/a.mp3'))).status, 403);
  const big = await fetch(BASE + '/api/mixes', { method: 'POST', body: 'x'.repeat(200_000) });
  assert.equal(big.status, 413);
});

test('license filter only allows music that may be remixed', () => {
  assert.equal(isRemixable('https://creativecommons.org/licenses/by-nc-sa/3.0/'), true);
  assert.equal(isRemixable('http://creativecommons.org/publicdomain/zero/1.0/'), true);
  assert.equal(isRemixable('https://creativecommons.org/licenses/by-nd/4.0/'), false);
  assert.equal(isRemixable('https://creativecommons.org/licenses/by-nc-nd/3.0/'), false);
  assert.equal(licenseName('https://creativecommons.org/licenses/by-sa/4.0/'), 'CC BY-SA 4.0');
  assert.equal(allowedAudioHost('ia800.us.archive.org'), true);
  assert.equal(allowedAudioHost('evil.example'), false);
});

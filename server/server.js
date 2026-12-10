// DMIX local server: serves the web app, the starter music pack, and a small API
// that finds free Creative Commons music. No npm dependencies (Node 20+).

import http from 'node:http';
import { readFile, stat, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jamendo, ccmixter, archiveOrg, allowedAudioHost } from './sources.js';
import * as db from './db.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const MUSIC = process.env.MUSIC_DIR ? path.resolve(process.env.MUSIC_DIR) : path.join(ROOT, 'music');

// Minimal .env loader (KEY=value lines), so no extra package is needed.
const envFile = path.join(ROOT, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}
const PORT = Number(process.env.PORT) || 3000;
const VERSION = (() => { try { return JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version.replace(/\.0$/, ''); } catch { return 'dev'; } })();
const CLIENT_ID = process.env.JAMENDO_CLIENT_ID || '';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.oga': 'audio/ogg', '.opus': 'audio/ogg', '.webm': 'audio/webm', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac', '.txt': 'text/plain; charset=utf-8',
};

const send = (res, status, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' ? body : JSON.stringify(body));
};

async function serveFile(res, base, rel) {
  const file = path.normalize(path.join(base, rel));
  if (file !== base && !file.startsWith(base + path.sep)) return send(res, 403, { error: 'Forbidden' });
  try {
    const s = await stat(file);
    if (s.isDirectory()) return serveFile(res, base, path.join(rel, 'index.html'));
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': s.size, 'Cache-Control': file.startsWith(MUSIC) ? 'public, max-age=86400' : 'no-cache' });
    createReadStream(file).pipe(res);
  } catch {
    send(res, 404, { error: 'Not found' });
  }
}

// Import an existing music/credits.json (from fetch-music) into the database.
try {
  const list = JSON.parse(readFileSync(path.join(MUSIC, 'credits.json'), 'utf8'));
  list.forEach((t) => db.upsertTrack(t));
} catch {}

async function readJson(req, max = 100_000) {
  let size = 0; const parts = [];
  for await (const c of req) { size += c.length; if (size > max) throw Object.assign(new Error('Body too large'), { status: 413 }); parts.push(c); }
  try { return JSON.parse(Buffer.concat(parts).toString('utf8') || '{}'); } catch { throw Object.assign(new Error('Invalid JSON'), { status: 400 }); }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const p = decodeURIComponent(url.pathname);
  try {
    // ---- your own songs: the file is stored in ./music and listed with the other songs ----
    if (p === '/api/upload' && req.method === 'POST') {
      const name = String(url.searchParams.get('name') || 'song').slice(0, 120);
      const ext = (path.extname(name).toLowerCase().match(/^\.(mp3|wav|m4a|ogg|oga|flac|aac|webm|opus)$/) || [])[0];
      if (!ext) return send(res, 415, { error: 'Only audio files (MP3, WAV, M4A, OGG, FLAC, AAC, WEBM) can be added.' });
      const parts = []; let size = 0;
      for await (const c of req) { size += c.length; if (size > 80 * 1024 * 1024) return send(res, 413, { error: 'Songs can be at most 80 MB.' }); parts.push(c); }
      if (size < 1000) return send(res, 400, { error: 'That file is empty.' });
      const body = Buffer.concat(parts), hash = createHash('sha1').update(body).digest('hex').slice(0, 12);
      const base = path.basename(name, path.extname(name)).replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'song';
      const file = `upload-${base}-${hash}${ext}`;
      await mkdir(MUSIC, { recursive: true }); await writeFile(path.join(MUSIC, file), body);
      const bpm = Number(url.searchParams.get('bpm')); const style = String(url.searchParams.get('style') || '').replace(/[^a-z]/g, '').slice(0, 20) || null;
      const title = String(url.searchParams.get('title') || path.basename(name, path.extname(name))).slice(0, 120);
      const track = { id: 'upload-' + hash, title, artist: url.searchParams.get('artist') || 'Your upload', source: 'Upload', file, style, bpm: bpm >= 40 && bpm <= 220 ? bpm : null };
      db.upsertTrack(track);
      return send(res, 200, { track: { ...track, url: `/music/${encodeURIComponent(file)}` } });
    }
    if (p === '/api/health') return send(res, 200, { ok: true, version: VERSION, jamendo: Boolean(CLIENT_ID), db: db.stats() });

    // ---- remix library (database) ----
    if (p === '/api/mixes' && req.method === 'GET') return send(res, 200, { mixes: db.listMixes() });
    if (p === '/api/mixes' && req.method === 'POST') return send(res, 200, { mix: db.saveMix(await readJson(req)) });
    const mm = p.match(/^\/api\/mixes\/([\w-]+)$/);
    if (mm && req.method === 'GET') { const m = db.getMix(mm[1]); return m ? send(res, 200, { mix: m }) : send(res, 404, { error: 'Mix not found' }); }
    if (mm && req.method === 'DELETE') return db.deleteMix(mm[1]) ? send(res, 200, { ok: true }) : send(res, 404, { error: 'Mix not found' });

    // ---- songs, playlists, ML experiments ----
    if (p === '/api/songs' && req.method === 'GET') return send(res, 200, { songs: db.allSongs() });
    if (p === '/api/tracks/bpm' && req.method === 'GET') return send(res, 200, { bpm: db.bpmOf(url.searchParams.get('id') || '') });
    if (p === '/api/playlists' && req.method === 'GET') return send(res, 200, { playlists: db.listPlaylists() });
    if (p === '/api/playlists' && req.method === 'POST') return send(res, 200, { playlist: db.savePlaylist(await readJson(req, 500_000)) });
    const pm = p.match(/^\/api\/playlists\/([\w-]+)$/);
    if (pm && req.method === 'DELETE') return db.deletePlaylist(pm[1]) ? send(res, 200, { ok: true }) : send(res, 404, { error: 'Playlist not found' });
    if (p === '/api/experiments' && req.method === 'GET') return send(res, 200, { experiments: db.listExperiments() });
    if (p === '/api/experiments' && req.method === 'POST') return send(res, 200, { experiment: db.saveExperiment(await readJson(req, 2_500_000)) });
    const em = p.match(/^\/api\/experiments\/([\w-]+)$/);
    if (em && req.method === 'GET') { const x = db.getExperiment(em[1]); return x ? send(res, 200, { experiment: x }) : send(res, 404, { error: 'Experiment not found' }); }

    // ---- remember a detected BPM for a song ----
    if (p === '/api/tracks/bpm' && req.method === 'POST') {
      const { track, bpm } = await readJson(req);
      if (!track || !track.id) return send(res, 400, { error: 'track.id is required' });
      if (!(Number(bpm) >= 40 && Number(bpm) <= 220)) return send(res, 400, { error: 'bpm must be between 40 and 220' });
      db.upsertTrack({ ...track, bpm });
      db.setTrackBpm(track.id, bpm);
      return send(res, 200, { ok: true });
    }

    if (p === '/api/tracks') {
      const source = url.searchParams.get('source') || 'local';
      const q = (url.searchParams.get('q') || '').slice(0, 80);
      const genre = (url.searchParams.get('genre') || '').slice(0, 40);
      const limit = Math.min(Number(url.searchParams.get('limit')) || 20, 50);
      let tracks;
      if (source === 'jamendo') tracks = db.withBpm(await jamendo({ q, genre, limit, clientId: CLIENT_ID }));
      else if (source === 'ccmixter') tracks = db.withBpm(await ccmixter({ q, limit }));
      else if (source === 'archive') tracks = db.withBpm(await archiveOrg({ q, limit: Math.min(limit, 16) }));
      else if (source === 'online') {
        // every free, remixable source that answers, mixed together (only Creative Commons music that allows remixing)
        const lists = (await Promise.allSettled([archiveOrg({ q, limit: Math.min(limit, 16) }), ccmixter({ q, limit }), CLIENT_ID ? jamendo({ q, genre, limit, clientId: CLIENT_ID }) : Promise.resolve([])]))
          .map((r) => (r.status === 'fulfilled' ? r.value : []));
        const mixed = []; for (let i = 0; mixed.length < limit && lists.some((l) => i < l.length); i++) lists.forEach((l) => { if (l[i] && mixed.length < limit) mixed.push(l[i]); });
        tracks = db.withBpm(mixed);
      }
      else tracks = db.localTracks().filter((t) => !q || `${t.title} ${t.artist}`.toLowerCase().includes(q.toLowerCase()));
      return send(res, 200, { source, tracks });
    }

    // Audio proxy: lets the browser analyse remote songs (avoids CORS), only for allowed hosts.
    if (p === '/api/audio') {
      let target;
      try { target = new URL(url.searchParams.get('url') || ''); } catch { return send(res, 400, { error: 'Bad url' }); }
      if (target.protocol !== 'https:' && target.protocol !== 'http:') return send(res, 400, { error: 'Bad url' });
      if (!allowedAudioHost(target.hostname)) return send(res, 403, { error: 'Host not allowed' });
      const r = await fetch(target, { headers: { 'User-Agent': 'DMIX/0.1' }, redirect: 'follow' });
      if (!r.ok || !r.body) return send(res, 502, { error: `Audio source answered ${r.status}` });
      if (!allowedAudioHost(new URL(r.url).hostname)) return send(res, 403, { error: 'Redirected to a host that is not allowed' });
      res.writeHead(200, { 'Content-Type': r.headers.get('content-type') || 'audio/mpeg', 'Cache-Control': 'public, max-age=3600' });
      return Readable.fromWeb(r.body).pipe(res);
    }

    if (p.startsWith('/music/')) return serveFile(res, MUSIC, p.slice('/music/'.length));
    if (p === '/studio') return serveFile(res, PUBLIC, 'studio.html');
    return serveFile(res, PUBLIC, p === '/' ? 'index.html' : p.slice(1));
  } catch (err) {
    send(res, err.status || 500, { error: err.message || 'Server error' });
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\nPort ${PORT} is already in use, probably by an older D·MIX that is still running.`);
    console.error('Fix: run  bash restart-dmix.sh  (stops old copies and starts this one), or close the other terminal.\n');
  } else console.error(err);
  process.exit(1);
});

server.listen(PORT, () => {
  console.log(`D·MIX ${VERSION} running at http://localhost:${PORT}`);
  console.log(CLIENT_ID ? 'Jamendo: enabled' : 'Jamendo: off (set JAMENDO_CLIENT_ID in .env to enable)');
  console.log(`Database: ${db.DB_FILE}`);
});

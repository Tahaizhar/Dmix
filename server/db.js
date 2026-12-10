// DMIX database: SQLite, built into Node 22 (no packages to install).
// File: data/dmix.db (open it in VS Code with the "SQLite Viewer" extension).
//
// Tables
//   mixes   - saved remix projects (decks, tempo, EQ, crossfader)
//   tracks  - every song DMIX has seen: credits, license and detected BPM

let DatabaseSync;
try {
  ({ DatabaseSync } = await import('node:sqlite'));
} catch {
  console.error(`\nD·MIX needs Node.js 22.5 or newer for its built-in database (you have ${process.version}).`);
  console.error('Easiest fix: run D·MIX with Docker:  bash restart-dmix.sh   (or install Node 22 from nodejs.org)\n');
  process.exit(1);
}
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DB_PATH = process.env.DB_PATH || path.join(ROOT, 'data', 'dmix.db');
mkdirSync(path.dirname(DB_PATH), { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS mixes (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL UNIQUE COLLATE NOCASE,
    decks       TEXT NOT NULL,            -- JSON: two deck snapshots
    crossfader  REAL NOT NULL DEFAULT 50,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS tracks (
    id          TEXT PRIMARY KEY,         -- e.g. jamendo-123, ccmixter-456, demo-groove
    title       TEXT NOT NULL,
    artist      TEXT,
    source      TEXT,
    license     TEXT,
    license_url TEXT,
    page        TEXT,
    file        TEXT,                     -- set for starter-pack songs in ./music
    bpm         REAL,                     -- detected in the studio
    added_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS playlists (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    tracks      TEXT NOT NULL,            -- JSON: ordered list of songs
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS experiments (
    id          TEXT PRIMARY KEY,
    kind        TEXT NOT NULL,            -- e.g. 'ml-lab'
    summary     TEXT NOT NULL,            -- JSON: headline metrics
    results     TEXT NOT NULL,            -- JSON: full results (per-track, confusion matrix, ...)
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);
// columns added in v0.3 (ignored if they already exist)
for (const col of ['url TEXT', 'style TEXT', 'demo_id TEXT']) { try { db.exec(`ALTER TABLE tracks ADD COLUMN ${col}`); } catch {} }

export const DB_FILE = DB_PATH;

/* ---------- mixes ---------- */
const parseMix = (r) => r && { id: r.id, name: r.name, decks: JSON.parse(r.decks), xf: r.crossfader, created: r.created_at, saved: r.updated_at };

export function listMixes() {
  return db.prepare('SELECT * FROM mixes ORDER BY updated_at DESC').all().map(parseMix);
}
export function getMix(id) {
  return parseMix(db.prepare('SELECT * FROM mixes WHERE id = ?').get(id));
}
/** Create a mix, or update the one with the same name (case-insensitive). */
export function saveMix({ name, decks, xf }) {
  const clean = String(name || 'Untitled mix').trim().slice(0, 60) || 'Untitled mix';
  if (!Array.isArray(decks) || decks.length > 2) throw Object.assign(new Error('decks must be an array of up to 2 decks'), { status: 400 });
  const json = JSON.stringify(decks);
  if (json.length > 50_000) throw Object.assign(new Error('Mix is too large'), { status: 400 });
  const existing = db.prepare('SELECT id FROM mixes WHERE name = ?').get(clean);
  const id = existing ? existing.id : 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  if (existing) {
    db.prepare("UPDATE mixes SET decks = ?, crossfader = ?, updated_at = datetime('now') WHERE id = ?").run(json, Number(xf) || 50, id);
  } else {
    db.prepare('INSERT INTO mixes (id, name, decks, crossfader) VALUES (?, ?, ?, ?)').run(id, clean, json, Number(xf) || 50);
  }
  return getMix(id);
}
export function deleteMix(id) {
  return db.prepare('DELETE FROM mixes WHERE id = ?').run(id).changes > 0;
}

/* ---------- tracks ---------- */
export function upsertTrack(t) {
  if (!t || !t.id || !t.title) return;
  db.prepare(`
    INSERT INTO tracks (id, title, artist, source, license, license_url, page, file, bpm, url, style, demo_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title, artist = excluded.artist, source = excluded.source,
      license = excluded.license, license_url = excluded.license_url, page = excluded.page,
      file = COALESCE(excluded.file, tracks.file), bpm = COALESCE(excluded.bpm, tracks.bpm),
      url = COALESCE(excluded.url, tracks.url), style = COALESCE(excluded.style, tracks.style),
      demo_id = COALESCE(excluded.demo_id, tracks.demo_id)
  `).run(String(t.id), String(t.title), t.artist ?? null, t.source ?? null, t.license ?? null, t.licenseUrl ?? null, t.page ?? null, t.file ?? null, Number(t.bpm) || null,
    t.url && /^(https?:\/\/|\/music\/)/.test(t.url) ? String(t.url) : null, t.style ?? null, t.demoId ?? null);
}
export function setTrackBpm(id, bpm) {
  const v = Number(bpm);
  if (!id || !(v >= 40 && v <= 220)) throw Object.assign(new Error('bpm must be between 40 and 220'), { status: 400 });
  return db.prepare('UPDATE tracks SET bpm = ? WHERE id = ?').run(v, String(id)).changes > 0;
}
/** Adds cached BPM values to a list of tracks from an API. */
export function withBpm(tracks) {
  const get = db.prepare('SELECT bpm FROM tracks WHERE id = ?');
  return tracks.map((t) => {
    upsertTrack(t);
    const r = get.get(t.id);
    return r && r.bpm ? { ...t, bpm: r.bpm } : t;
  });
}
export function localTracks() {
  return db.prepare('SELECT * FROM tracks WHERE file IS NOT NULL ORDER BY added_at DESC').all().map((r) => ({
    id: r.id, title: r.title, artist: r.artist, license: r.license, licenseUrl: r.license_url, page: r.page,
    url: `/music/${encodeURIComponent(r.file)}`, source: r.source === 'Upload' ? 'Your upload' : `Starter pack (${r.source})`, bpm: r.bpm || undefined, style: r.style || undefined,
  }));
}
export function stats() {
  return {
    mixes: db.prepare('SELECT COUNT(*) AS n FROM mixes').get().n,
    tracks: db.prepare('SELECT COUNT(*) AS n FROM tracks').get().n,
    playlists: db.prepare('SELECT COUNT(*) AS n FROM playlists').get().n,
    experiments: db.prepare('SELECT COUNT(*) AS n FROM experiments').get().n,
  };
}

/** Every song in the database, as the studio uses them. */
export function allSongs() {
  return db.prepare('SELECT * FROM tracks ORDER BY added_at DESC LIMIT 1000').all().map((r) => ({
    id: r.id, title: r.title, artist: r.artist, source: r.source, license: r.license, licenseUrl: r.license_url, page: r.page,
    bpm: r.bpm || undefined, style: r.style || undefined, demoId: r.demo_id || undefined,
    url: r.file ? `/music/${encodeURIComponent(r.file)}` : r.url || undefined,
  }));
}
export function bpmOf(id) {
  const r = db.prepare('SELECT bpm FROM tracks WHERE id = ?').get(String(id));
  return r && r.bpm ? r.bpm : null;
}

/* ---------- playlists ---------- */
const parsePl = (r) => r && { id: r.id, name: r.name, tracks: JSON.parse(r.tracks), updatedAt: r.updated_at };
export function listPlaylists() { return db.prepare('SELECT * FROM playlists ORDER BY updated_at DESC').all().map(parsePl); }
export function savePlaylist({ id, name, tracks }) {
  const clean = String(name || 'My playlist').trim().slice(0, 60) || 'My playlist';
  if (!Array.isArray(tracks) || tracks.length > 500) throw Object.assign(new Error('tracks must be a list of up to 500 songs'), { status: 400 });
  const json = JSON.stringify(tracks);
  if (json.length > 400_000) throw Object.assign(new Error('Playlist is too large'), { status: 400 });
  const pid = /^[\w-]{1,64}$/.test(id || '') ? id : 'pl' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  db.prepare(`INSERT INTO playlists (id, name, tracks) VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET name = excluded.name, tracks = excluded.tracks, updated_at = datetime('now')`).run(pid, clean, json);
  return parsePl(db.prepare('SELECT * FROM playlists WHERE id = ?').get(pid));
}
export function deletePlaylist(id) { return db.prepare('DELETE FROM playlists WHERE id = ?').run(id).changes > 0; }

/* ---------- ML experiments ---------- */
const parseEx = (r, full) => r && { id: r.id, kind: r.kind, summary: JSON.parse(r.summary), createdAt: r.created_at, ...(full ? { results: JSON.parse(r.results) } : {}) };
export function listExperiments() { return db.prepare('SELECT * FROM experiments ORDER BY created_at DESC LIMIT 100').all().map((r) => parseEx(r, false)); }
export function getExperiment(id) { return parseEx(db.prepare('SELECT * FROM experiments WHERE id = ?').get(id), true); }
export function saveExperiment({ kind, summary, results }) {
  const s = JSON.stringify(summary || {}), r = JSON.stringify(results || {});
  if (s.length > 20_000 || r.length > 2_000_000) throw Object.assign(new Error('Experiment is too large'), { status: 400 });
  const id = 'ex' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  db.prepare('INSERT INTO experiments (id, kind, summary, results) VALUES (?, ?, ?, ?)').run(id, String(kind || 'ml-lab').slice(0, 40), s, r);
  return getExperiment(id);
}

// Downloads a starter pack of free, remixable Creative Commons songs into ./music
// and writes ./music/credits.json so every song keeps its artist and license.
//
// Usage:
//   npm run fetch-music                              (3 songs for every genre, about 45 songs)
//   npm run fetch-music -- --per-genre 5             (5 songs for every genre)
//   npm run fetch-music -- --genres house,lofi,trap  (only these genres)
//   npm run fetch-music -- --vocals 5                (5 songs with vocals per vocal search; 0 = none)
//   npm run fetch-music -- --count 12 --q techno     (one search, 12 songs)
//
// Sources: Internet Archive netlabels + ccMixter (no key needed),
//          and Jamendo (needs a free JAMENDO_CLIENT_ID in .env).

import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { jamendo, ccmixter, archiveOrg } from '../server/sources.js';
import { upsertTrack } from '../server/db.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MUSIC = path.join(ROOT, 'music');

const envFile = path.join(ROOT, '.env');
if (existsSync(envFile)) {
  for (const line of readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const count = Math.max(1, Math.min(Number(arg('count', 8)) || 8, 40));
const q = arg('q', '');
// Genre -> the words free-music libraries use for it
const GENRE_Q = { house: 'house', techno: 'techno', disco: 'disco', afro: 'afrobeat', trance: 'trance', hiphop: 'hip hop', chill: 'chillout', dnb: 'drum and bass',
  reggaeton: 'reggaeton', lofi: 'lofi', trap: 'trap', dubstep: 'dubstep', funk: 'funk', ambient: 'ambient', garage: 'uk garage' };
const genres = arg('genres', Object.keys(GENRE_Q).join(',')).split(',').map((g) => g.trim()).filter((g) => GENRE_Q[g]);
const perGenre = Math.max(1, Math.min(Number(arg('per-genre', 3)) || 3, 10));
// Songs with vocals (sung or spoken), searched separately because most free dance music is instrumental
const VOCAL_Q = [['techno', 'techno vocal'], ['techno', 'vocal techno'], ['house', 'vocal house'], ['house', 'deep house vocals']];
const vocals = arg('vocals', '3') !== '0' ? Math.max(1, Math.min(Number(arg('vocals', 3)) || 3, 10)) : 0;
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'track';

async function find(query, want, style) {
  const clientId = process.env.JAMENDO_CLIENT_ID || '';
  const sources = [
    ['Internet Archive', () => archiveOrg({ q: query, limit: want + 4 })],
    ['ccMixter', () => ccmixter({ q: query, limit: want + 4 })],
  ];
  if (clientId) sources.unshift(['Jamendo', () => jamendo({ q: query, limit: want + 4, clientId })]);

  // Take songs from every source that answers, mixed, until we have `count`.
  const lists = [];
  for (const [name, get] of sources) {
    try {
      const list = await get();
      console.log(`${name}: found ${list.length} remixable song(s)`);
      lists.push(list);
    } catch (e) {
      console.warn(`${name}: not reachable right now - ${e.message}`);
    }
  }
  const found = [];
  for (let i = 0; found.length < want && lists.some((l) => i < l.length); i++) lists.forEach((l) => { if (l[i] && found.length < want) found.push(style ? { ...l[i], style } : l[i]); });
  return found;
}

async function main() {
  await mkdir(MUSIC, { recursive: true });
  if (!process.env.JAMENDO_CLIENT_ID) console.log('Tip: add JAMENDO_CLIENT_ID to .env to also download from Jamendo.');
  const found = [];
  if (q) found.push(...await find(q, count));
  else {
    for (const g of genres) { console.log(`\n${g}: searching for ${perGenre} free song(s)…`); found.push(...await find(GENRE_Q[g], perGenre, g)); }
    if (vocals) for (const [g, q2] of VOCAL_Q) { if (!genres.includes(g)) continue; console.log(`\nwith vocals (${q2}): searching for ${vocals} free song(s)…`); found.push(...(await find(q2, vocals, g)).map((t) => ({ ...t, vocals: true }))); }
  }

  let credits = [];
  try { credits = JSON.parse(await readFile(path.join(MUSIC, 'credits.json'), 'utf8')); } catch {}
  const have = new Set(credits.map((c) => c.id));

  let added = 0;
  for (const t of found) {
    if (have.has(t.id)) continue;
    const file = `${slug(t.artist)}-${slug(t.title)}.mp3`;
    try {
      const r = await fetch(t.download || t.url, { headers: { 'User-Agent': 'DMIX/0.1' }, signal: AbortSignal.timeout(120000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      await writeFile(path.join(MUSIC, file), Buffer.from(await r.arrayBuffer()));
      const entry = { id: t.id, file, title: t.title, artist: t.artist, license: t.license, licenseUrl: t.licenseUrl, page: t.page, source: t.source, style: t.style };
      credits.push(entry); have.add(t.id);
      upsertTrack(entry);
      added++;
      console.log(`  + ${t.artist} - ${t.title} (${t.license}, ${t.source})`);
    } catch (e) {
      console.warn(`  ! skipped ${t.title}: ${e.message}`);
    }
  }

  await writeFile(path.join(MUSIC, 'credits.json'), JSON.stringify(credits, null, 2));
  console.log(`\nDone: ${added} new song(s), ${credits.length} in ./music. Credits saved to music/credits.json and the database.`);
  if (!credits.length) {
    console.log('No songs could be downloaded. Check your internet connection, try again later,');
    console.log('or add a free Jamendo key to .env (see README). DMIX still works with its demo songs.');
    process.exitCode = 1;
  }
}

main();

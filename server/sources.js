// Free, legal music sources for DMIX.
// Only Creative Commons tracks whose license allows changes (no "ND" / No-Derivatives).

const UA = 'DMIX/0.1 (university project; CC remix app)';

/** True when a CC license URL allows remixing (not No-Derivatives). */
export function isRemixable(licenseUrl = '') {
  const u = String(licenseUrl).toLowerCase();
  if (!u) return false;
  return !/(^|[-/])nd([-/]|$)/.test(u) && !u.includes('noderiv');
}

/** "https://creativecommons.org/licenses/by-nc-sa/3.0/" -> "CC BY-NC-SA 3.0" */
export function licenseName(licenseUrl = '') {
  const u = String(licenseUrl);
  if (/publicdomain\/zero/i.test(u)) return 'CC0 (public domain)';
  const m = u.match(/licenses\/([a-z-]+)\/([\d.]+)/i);
  return m ? `CC ${m[1].toUpperCase()} ${m[2]}` : 'Creative Commons';
}

async function getJson(url, { httpFallback = false } = {}) {
  const tryOnce = async (u) => {
    const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`${new URL(u).host} answered ${r.status}`);
    const text = await r.text();
    try { return JSON.parse(text); } catch { throw new Error(`${new URL(u).host} did not send JSON`); }
  };
  try {
    return await tryOnce(url);
  } catch (e) {
    if (httpFallback && url.startsWith('https://')) {
      try { return await tryOnce('http://' + url.slice(8)); } catch {}
    }
    throw new Error(e.message + (e.cause ? ` (${e.cause.code || e.cause.message})` : ''));
  }
}

/**
 * Jamendo API v3 (https://developer.jamendo.com/v3.0/docs).
 * Needs a free client id from https://devportal.jamendo.com.
 */
export async function jamendo({ q = '', genre = '', limit = 20, clientId }) {
  if (!clientId) {
    const e = new Error('Jamendo needs a free client id: set JAMENDO_CLIENT_ID in your .env file (see README).');
    e.status = 400;
    throw e;
  }
  const p = new URLSearchParams({
    client_id: clientId,
    format: 'json',
    limit: String(Math.min(limit * 2, 100)), // ask for more, some get filtered out
    audioformat: 'mp32',
    include: 'musicinfo licenses',
    order: 'popularity_total',
  });
  if (q) p.set('search', q);
  if (genre) p.set('tags', genre);
  const data = await getJson(`https://api.jamendo.com/v3.0/tracks/?${p}`);
  if (data.headers && data.headers.status === 'failed') {
    throw new Error('Jamendo: ' + (data.headers.error_message || 'request failed'));
  }
  return (data.results || [])
    .filter((t) => t.audio && isRemixable(t.license_ccurl))
    .slice(0, limit)
    .map((t) => ({
      id: `jamendo-${t.id}`,
      title: t.name,
      artist: t.artist_name,
      url: t.audio,
      download: t.audiodownload_allowed ? t.audiodownload : t.audio,
      duration: t.duration,
      license: licenseName(t.license_ccurl),
      licenseUrl: t.license_ccurl,
      page: t.shareurl || `https://www.jamendo.com/track/${t.id}`,
      source: 'Jamendo',
    }));
}

/**
 * ccMixter Query API (https://ccmixter.org/query-api). Open, no key needed.
 * Every upload on ccMixter is CC-licensed for remixing.
 */
export async function ccmixter({ q = '', limit = 20 }) {
  const p = new URLSearchParams({ f: 'json', limit: String(Math.min(limit * 2, 60)), sort: 'rank' });
  p.set('tags', (q || 'instrumental').toLowerCase().replace(/[^a-z0-9_ ,-]/g, '').split(/[\s,]+/).filter(Boolean).join('+') || 'instrumental');
  const data = await getJson(`https://ccmixter.org/api/query?${p}`, { httpFallback: true });
  const list = Array.isArray(data) ? data : [];
  return list
    .map((u) => {
      const files = Array.isArray(u.files) ? u.files : [];
      const mp3 = files.find((f) => /\.mp3($|\?)/i.test(f.download_url || '')) || files[0];
      const lic = u.license_url || '';
      return mp3 && mp3.download_url && isRemixable(lic)
        ? {
            id: `ccmixter-${u.upload_id}`,
            title: u.upload_name,
            artist: u.user_real_name || u.user_name,
            url: mp3.download_url,
            download: mp3.download_url,
            license: u.license_name || licenseName(lic),
            licenseUrl: lic,
            page: u.file_page_url || 'https://ccmixter.org',
            source: 'ccMixter',
          }
        : null;
    })
    .filter(Boolean)
    .slice(0, limit);
}

/**
 * Internet Archive, "netlabels" collection (https://archive.org/details/netlabels).
 * Free Creative Commons music released by independent net labels. Open API, no key.
 */
export async function archiveOrg({ q = '', limit = 20 }) {
  const terms = ['collection:netlabels', 'mediatype:audio', 'licenseurl:*creativecommons.org*'];
  const clean = String(q).replace(/[^\p{L}\p{N} -]/gu, ' ').trim();
  if (clean) terms.push(`(subject:(${clean}) OR title:(${clean}) OR description:(${clean}))`);
  const p = new URLSearchParams({ q: terms.join(' AND '), rows: String(Math.min(limit * 2, 60)), output: 'json' });
  ['identifier', 'title', 'creator', 'licenseurl'].forEach((f) => p.append('fl[]', f));
  p.append('sort[]', 'downloads desc');
  const data = await getJson(`https://archive.org/advancedsearch.php?${p}`);
  const docs = ((data.response && data.response.docs) || []).filter((d) => d.identifier && isRemixable(d.licenseurl)).slice(0, limit);
  const one = (v) => (Array.isArray(v) ? v[0] : v) || '';
  const items = await Promise.all(docs.map(async (d) => {
    try {
      const meta = await getJson(`https://archive.org/metadata/${encodeURIComponent(d.identifier)}/files`);
      const files = Array.isArray(meta.result) ? meta.result : [];
      const mp3 = files.find((f) => /\.mp3$/i.test(f.name || '') && /mp3/i.test(f.format || 'mp3'));
      if (!mp3) return null;
      const url = `https://archive.org/download/${encodeURIComponent(d.identifier)}/${mp3.name.split('/').map(encodeURIComponent).join('/')}`;
      return {
        id: `archive-${d.identifier}-${mp3.name}`.replace(/[^\w.:@+~-]+/g, '-').slice(0, 180),
        title: mp3.title || one(d.title),
        artist: mp3.creator || mp3.artist || one(d.creator) || 'Unknown artist',
        url,
        download: url,
        license: licenseName(d.licenseurl),
        licenseUrl: d.licenseurl,
        page: `https://archive.org/details/${encodeURIComponent(d.identifier)}`,
        source: 'Internet Archive',
      };
    } catch {
      return null;
    }
  }));
  return items.filter(Boolean);
}

/** Hosts the audio proxy may fetch from. */
export function allowedAudioHost(hostname) {
  const h = String(hostname).toLowerCase();
  return ['jamendo.com', 'ccmixter.org', 'archive.org'].some((d) => h === d || h.endsWith('.' + d));
}

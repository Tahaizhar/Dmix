/* DATA-START: live version, using the page's own cloud database (private per person), with browser storage as fallback */
const LS = 'dmix-live-v2';
const EMPTY = () => ({ mixes: {}, songs: {}, playlists: {}, experiments: {} });
const lsGet = () => { try { return Object.assign(EMPTY(), JSON.parse(localStorage.getItem(LS) || '{}')); } catch (e) { return EMPTY(); } };
const lsPut = (v) => { try { localStorage.setItem(LS, JSON.stringify(v)); } catch (e) {} };
const plain = (o) => JSON.parse(JSON.stringify(o));
const dkey = (s) => String(s).replace(/[^\w.~:@+-]+/g, '-').slice(0, 180) || 'x';
const Data = {
  mode: 'browser', jamendo: false, db: null, uid: null,
  async init() {
    try {
      if (window.claude && window.claude.use) {
        const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
        const uid = user ? await user.id() : null;
        if (db && uid) { this.db = db; this.uid = uid; this.mode = 'cloud'; }
      }
    } catch (e) {}
    $('api-state').textContent = this.mode === 'cloud' ? 'Cloud database connected' : 'Saving in this browser only';
    $('db-mode').textContent = this.mode === 'cloud' ? 'Cloud, private to you' : 'This browser';
  },
  col(name) { return name === 'mixes' ? this.db.collection('data/users/' + this.uid) : this.db.doc('data/users/' + this.uid + '/library').collection(name); },
  async all(name) {
    if (this.mode !== 'cloud') return Object.values(lsGet()[name]);
    const snap = await this.col(name).limit(500).get();
    return snap.docs.filter((d) => name !== 'mixes' || d.id.startsWith('mix-')).map((d) => ({ id: d.id, ...d.data() }));
  },
  async put(name, id, body) {
    id = dkey(id);
    if (this.mode !== 'cloud') { const v = lsGet(); v[name][id] = { ...plain(body), id }; lsPut(v); return id; }
    const { id: _drop, ...b } = plain(body); await this.col(name).doc(id).set(b); return id;
  },
  async del(name, id) {
    if (this.mode !== 'cloud') { const v = lsGet(); delete v[name][id]; lsPut(v); return; }
    await this.col(name).doc(id).delete();
  },
  async listMixes() { return (await this.all('mixes')).sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0)); },
  async saveMix(m) { return this.put('mixes', m.id, m); },
  async deleteMix(id) { return this.del('mixes', id); },
  async songs() { try { return await this.all('songs'); } catch (e) { return []; } },
  async bpmOf(id) {
    try {
      if (this.mode !== 'cloud') { const t = lsGet().songs[dkey(id)]; return t && t.bpm; }
      const s = await this.col('songs').doc(dkey(id)).get(); return s.exists ? s.data().bpm : null;
    } catch (e) { return null; }
  },
  async saveSong(t) { await this.put('songs', t.id, { ...t, savedAt: Date.now() }); },
  async listPlaylists() { return (await this.all('playlists')).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)); },
  async savePlaylist(p) { const body = { ...p, updatedAt: Date.now() }; const id = await this.put('playlists', p.id || 'pl-' + Date.now().toString(36), body); return { ...plain(body), id }; },
  async deletePlaylist(id) { return this.del('playlists', id); },
  async listExperiments() { return (await this.all('experiments')).map(({ results, ...x }) => x).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)); },
  async saveExperiment(x) { const body = { ...x, createdAt: Date.now() }; const id = await this.put('experiments', 'ex-' + Date.now().toString(36), body); return { ...body, id }; },
  async counts() {
    const [m, s, p, e] = await Promise.all([this.listMixes(), this.songs(), this.listPlaylists(), this.listExperiments()]);
    return { mixes: m.length, tracks: s.length, playlists: p.length, experiments: e.length };
  },
};
/* DATA-END */

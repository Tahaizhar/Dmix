# D·MIX — Do it yourself

Remix free Creative Commons music in the browser: automatic BPM detection and sync, vinyl decks, a 3-band EQ (lows, mids, highs), a crossfader, **Mix for me** (one tap, endless genre mix), **Know it** (tempo, key, genre, song map, drums, instruments, lyrics), **Listen what moves you** (save, loop and cut moments), live art visuals with **Genre Match**, playlists, a freemium Pro plan and an **ML Lab** that trains and tests a genre classifier.

**Try it online: https://tahaizhar.github.io/Dmix/** · Code: https://github.com/Tahaizhar/Dmix

University UX/UI portfolio project by **Taha Izhar** (IU International University of Applied Sciences), version **1.0**.

| Portfolio part | File |
| --- | --- |
| Phase 1: Conception | [`docs/portfolio/Izhar-Taha_DMIX_Conception.pdf`](docs/portfolio/Izhar-Taha_DMIX_Conception.pdf) |
| Phase 2: Development and reflection | [`docs/portfolio/Izhar-Taha_DMIX_Development.pdf`](docs/portfolio/Izhar-Taha_DMIX_Development.pdf) |
| Phase 3: Abstract (making-of) | [`docs/portfolio/Izhar-Taha_DMIX_Abstract.pdf`](docs/portfolio/Izhar-Taha_DMIX_Abstract.pdf) |
| Final product | this repository (the submitted zip file is identical) |

Music is not part of the repository: it is downloaded from free Creative Commons sources by `npm run docker:dataset`, and each song keeps its licence and credits.

## Quick start (2 steps)

1. Open **Docker Desktop** and wait until it says *Engine running*.
2. In the VS Code terminal (inside this folder) run:

```bash
bash restart-dmix.sh
```

It stops any old D·MIX, rebuilds, starts the new one and opens **http://localhost:3000/studio**.
Check you have the newest build: **http://localhost:3000/api/health** must show `"version":"1.0"`.
If the page still looks old, press **Cmd + Shift + R** once (hard refresh).

| Problem | Fix |
| --- | --- |
| Localhost shows an old design | `bash restart-dmix.sh`, then Cmd + Shift + R |
| "Port 3000 is already in use" | Another D·MIX is still running: `bash restart-dmix.sh` stops it |
| "Docker is not running" | Open Docker Desktop and wait for *Engine running* |
| "needs Node.js 22.5 or newer" | Use Docker (above), or install Node 22 from nodejs.org |
| No songs in *Downloaded* | `npm run docker:dataset` (the 8 built-in demo songs always work) |

```
dmix/
├── public/              Web app (what you see)
│   ├── index.html       Home screen
│   ├── studio.html      The mixer (two decks, EQ, library, music browser)
│   ├── js/studio.js     Audio engine, decks, effects, search, playlists, library
│   ├── js/lab.js        ML Lab: features, k-NN classifier, evaluation, recommender
│   ├── js/visuals.js    See the blend: six BPM-synced music visuals
│   ├── css/dmix.css     Burgundy / gray / black styles
│   └── logo.svg         Histogram sound-wave logo
├── server/
│   ├── server.js        Small Node server + API (no npm packages needed)
│   ├── db.js            SQLite database: saved mixes + songs (credits, BPM)
│   └── sources.js       Jamendo + ccMixter search, license filter
├── scripts/
│   └── fetch-music.js   Downloads a free starter pack into ./music
├── test/                Automated tests (npm test)
├── .github/workflows/   CI: check, test and build Docker on every push
├── restart-dmix.sh      One command: stop old copies, rebuild, start, open
├── music/, data/        Only used without Docker (with Docker the data is in volumes)
├── Dockerfile           App image
├── docker/
│   └── dataset.Dockerfile  Dataset image: downloads the free-music pack + fills the database
├── docker-compose.yml   App + dataset + database viewer, with Docker volumes for the data
├── .devcontainer/       Open in VS Code dev container
└── .vscode/             Run/debug configs and tasks
```

## What lives where

| Where | What | Files |
| --- | --- | --- |
| **VS Code** (this folder) | All the code and settings you edit | `public/` (pages, studio, styles), `server/` (API, database code, music sources), `scripts/`, `Dockerfile`, `docker/dataset.Dockerfile`, `docker-compose.yml`, `package.json`, `.env`, VS Code settings |
| **Docker volume `dmix-music`** | The free-music dataset | Downloaded MP3s + `credits.json` (artist, license, source for every song) |
| **Docker volume `dmix-db`** | The database | `dmix.db`: saved mixes, every song's license and detected BPM |

The code folder stays small and clean for VS Code and GitHub. The data stays inside Docker, survives restarts and rebuilds, and can be backed up in one command. You can see both volumes in **Docker Desktop → Volumes**.

## 1. Get a free Jamendo key (optional, 2 minutes)

ccMixter works without a key. For Jamendo's large library:

1. Go to https://devportal.jamendo.com and sign up.
2. Create an app (non-commercial). Copy the **Client ID**.
3. Copy `.env.example` to `.env` and paste it:
   ```
   JAMENDO_CLIENT_ID=your_id_here
   ```

## 2. Run with Docker

Needs Docker Desktop (running). In the VS Code terminal, inside this folder:

```bash
docker compose up --build -d                        # 1. start DMIX
docker compose --profile dataset run --rm dataset   # 2. download the free-music dataset
```

Open http://localhost:3000. In the studio, the **Starter pack** tab now lists the downloaded songs.

More songs or a different style:

```bash
docker compose --profile dataset run --rm dataset --count 20 --q house
```

| Task | Command (or `npm run …`) |
| --- | --- |
| Start | `docker compose up --build -d` (`npm run docker:up`) |
| Stop (data is kept) | `docker compose down` (`npm run docker:down`) |
| Download music dataset | `npm run docker:dataset` |
| Database viewer → http://localhost:8080 | `npm run docker:db-viewer` |
| Back up music + database to `backups/` | `npm run docker:backup` |
| Server logs | `npm run docker:logs` |

## 2b. VS Code

Open the folder in VS Code. **Terminal → Run Task** lists every command above as a "DMIX: …" task, and **F5** runs the server without Docker. Recommended extensions (Docker, Dev Containers, SQLite Viewer, Prettier) are suggested when you open the folder.

**Without Docker** (Node 22.5+): `npm run dev`, then `npm run fetch-music`. In that case songs and the database go into the local `music/` and `data/` folders instead of Docker volumes.

## 3. Use the studio

1. Open http://localhost:3000 and click **Open the studio**.
2. In **Free music**, pick a tab (Demo tracks, Starter pack, Jamendo, ccMixter), search, and press **Load to A** / **Load to B**.
3. BPM is detected on load. With auto-sync on, the second deck matches the first and lines up on the beat.
4. Shape each deck with **Low / Mid / High** (double-click a slider to reset) and blend with the **crossfader**.
5. **Record mix**, then download it as WAV or WEBM, plus a credits file.
6. Name the mix and press **Save** in the Library. Or start from one of the 12 **Ready-made mixes** there. Open it later, load a different song on one deck to swap it, and save again.

## Screens

The studio has four screens. Switch between them with the slider at the top or the arrows:

- **Play**: the simplest way to mix. Pick a **story** (two songs that belong together, with matching colours and visuals) or choose two songs, press play, and slide **Blend**. Tap **Bass**, **Voice** or **Sparkle** to cut that part of a song and tap again to bring it back. Songs are kept in time automatically.
- **DJ**: the full mixer: vinyl you can spin to nudge, jump points, repeat loops, Bass/Voice/Sparkle knobs, filter, echo, channel faders, the beat-match lights and keyboard shortcuts.
- **See Blend**: the visuals, with play buttons and the Blend slider on top so you can mix while you watch. A colour key shows which colour is lows, mids and highs.
- **Together**: visuals and mixing side by side on one page.

**Made easy:**
- **Auto Blend** does a smooth 16-beat transition to the other song, with a DJ-style bass swap halfway. Tap again to stop.
- **Surprise me** loads a song whose tempo fits the one playing.
- A short **tour** runs on the first visit; the **?** button replays it.
- **Music, Playlists, Library and ML Lab** open in a side drawer (a bottom tab bar on phones), so the mixing stage stays uncluttered. Links like `/studio#lab` open the right drawer tab.

Stories: *Sunrise*, *Night Drive*, *Block Party*, *Lagos to Berlin*, *Run Club* and *Late Study*.

## See Blend (visuals)

A full-width visual stage that shows what is playing, in three groups. **Live art** paints the mix in different media: Watercolor, Ink, Graffiti, Pixel, Glitch, Oil paint and Stained glass. **Genre Match** gives each song the art and colours of its genre, and when two genres play, the two artworks meet at the crossfader. **Classic**: Spectrum, Radial, Waves, Water and Smoke. **Signature** (Pro): Vinyl, Blend DNA, Skyline and Kaleido. Bass, mids and highs drive the shapes, and the beat grid of the leading deck (the one the blend leans towards) triggers the pulses, so every style moves with the BPM. Eight colour palettes (DMIX, Neon, Ocean, Sunset, Aurora, Fire, Candy, Rainbow) or **Cycle**, which changes palette with the music every 8 bars. Press **V** for the next style, **C** for the next colours and **F** for full screen. Code: `public/js/visuals.js`.

## Search, playlists and Auto DJ

- **Search music** searches every source at once (demo songs, your songs, starter pack, Jamendo, Internet Archive, ccMixter). Type words and/or a BPM (`house 124`), filter by style and BPM range, and sort by best match, BPM or title.
- **Playlists**: press **+ Playlist** on any song, reorder with ↑ ↓, then **Play from the top**. With **Auto DJ** on, every finished crossfade loads the next song on the free deck, synced and in phase.

## ML Lab (the machine-learning part)

| Step | What happens |
| --- | --- |
| Dataset | 7 music styles × 2–5 songs each, generated with different tempo, key and noise (labelled automatically) |
| Features | 13 per song: tempo, kicks per beat, hi-hats per beat, melodic movement, spectral centroid, roll-off, flatness, mid/treble level, loudness, dynamics, zero-crossing rate, onsets per second (FFT-based, in `public/js/lab.js`) |
| Model | k-nearest neighbours on z-score-standardised features, distance-weighted votes |
| Testing | Leave-one-out cross-validation: each song is predicted by a model trained without it |
| Results | Accuracy vs chance, macro F1, confusion matrix, accuracy for k = 1/3/5/7, permutation feature importance, PCA feature map, BPM-detector accuracy (±4% and octave-tolerant) and mean error |
| Use | **Analyse Deck A/B** predicts the style of any loaded song (also your own MP3s) and recommends the next song by sound and tempo match |
| Export | **Export CSV** (one row per song with features and prediction) and **Export JSON** (everything). Every run is saved in the `experiments` table |

Typical results: about 75% style accuracy with 4 songs per style (chance is 14%) and about 90% BPM accuracy. Accuracy rises with more songs per style, which you can show by running the experiment with 2, 3, 4 and 5. The training songs are synthetic, so the scores show that the pipeline works; adding real labelled songs is the natural next step.

## Database

DMIX uses **SQLite**, which is built into Node 22, so there is no database server to install. Everything lives in one file, `data/dmix.db`.

| Table | What it stores |
| --- | --- |
| `mixes` | Saved remix projects: name, both decks (song, tempo, EQ, filter, volume) and crossfader |
| `tracks` | Every song DMIX has used: title, artist, license, source, link, style and the detected BPM |
| `playlists` | Your playlists: name and the ordered list of songs |
| `experiments` | Every ML Lab run: headline metrics plus the full results (per-song features and predictions, confusion matrix, …) |

When a song's BPM is detected once, it is remembered, so it loads instantly next time. To look inside, run the database viewer (`npm run docker:db-viewer`, then http://localhost:8080). Back up with `npm run docker:backup`. Without Docker, the file is `data/dmix.db` and opens in VS Code with the **SQLite Viewer** extension. For the full product, the same tables move to PostgreSQL / Supabase with user accounts.

## Music and licenses

- Only Creative Commons songs that **allow changes** are shown. "ND" (No-Derivatives) licenses are filtered out in `server/sources.js`.
- Every song keeps its artist and license, shown on the deck and written to the credits file. `fetch-music` saves them in `music/credits.json`.
- Many songs are **non-commercial (NC)**: fine for this free university project, but don't sell mixes that use them.
- Demo tracks are generated by the app itself and are free to use.

## API (for development)

| Endpoint | What it returns |
| --- | --- |
| `GET /api/health` | `{ ok, jamendo }` |
| `GET /api/tracks?source=local\|jamendo\|ccmixter&q=house&limit=20` | Normalised track list with title, artist, license, url |
| `GET /api/audio?url=…` | Streams a Jamendo/ccMixter audio file through the server (needed for BPM analysis) |
| `GET /music/<file>` | A song from the starter pack |
| `GET /api/mixes` · `POST /api/mixes` | List saved mixes · save a mix (same name = update) |
| `GET /api/mixes/:id` · `DELETE /api/mixes/:id` | Open or delete one mix |
| `POST /api/tracks/bpm` · `GET /api/tracks/bpm?id=` | Remember / look up the detected BPM of a song |
| `GET /api/songs` | Every song in the database |
| `GET /api/playlists` · `POST /api/playlists` · `DELETE /api/playlists/:id` | List, save or delete playlists |
| `GET /api/experiments` · `POST /api/experiments` · `GET /api/experiments/:id` | List, save or open ML Lab runs |

## Tests

```bash
npm test        # starts a throw-away server + database and checks every API
npm run check   # syntax check of every file
```

The tests cover: health/version, the pages (and that no outside-service names appear on screen), mixes, BPM memory and validation, playlists, ML experiments, security (path traversal, audio-host allow-list, upload size) and the Creative Commons license filter (ND music is never allowed). GitHub runs the same checks plus a Docker build on every push.

## Roadmap status

| Sprint | Goal | Status |
| --- | --- | --- |
| 1 | Environment: Docker, database, VS Code, free-music dataset | Done |
| 2 | Core mixing: BPM detect + sync, 3-band EQ, crossfader, cues, loops, effects | Done |
| 3 | Easy for non-DJs: Simple screen, Auto Blend, Surprise me, Stories, tour, drawers | Done |
| 4 | See Blend visuals (6 modes, 9 palettes, BPM-synced), Together screen, day/night | Done |
| 5 | ML Lab: features, k-NN, cross-validation, confusion matrix, PCA, recommender, export | Done |
| 6 | Quality: friendly errors, automated tests, CI, one-command restart | Done (v0.7) |
| 6b | Freemium: Go Pro button, pricing dialog, 7-day trial, upsell moments (60 s recording, WAV, 3 playlists), 4 signature visuals, Velvet and Gold, drop detection | Done (v0.8) |
| 6c | Live art (Watercolor, Ink, Graffiti, Pixel, Glitch, Oil, Stained glass) with Genre Match, 15 genres, Free online search, genre downloads, Mix for me, Know it (tempo, key, genre, song map, drum pattern, instruments, lyrics) | Done (v0.9) |
| 6d | Add songs anywhere (drag and drop, multi-file, saved to the music folder), Listen what moves you (save, loop, cut, download moments; drop offers) | Done (v1.0) |
| 6e | Transport everywhere: back / play-pause / forward / next song / progress bar, on every screen and on the visuals (also in full screen); keys Space, Shift + ← →, N, H | Done (v1.0) |
| 7 | Accounts + cloud database (PostgreSQL / Supabase) | Next |
| 8 | MP3 export (ffmpeg.wasm) and Premium limits (freemium) | Next |
| 9 | Usability test with the 6 personas (tasks + SUS questionnaire), then Figma polish | Next |
| 10 | Mobile app (React Native / Expo) on the same engine; more music sources | Later |

## Know it (what is inside a song)

Open **Know it** in the drawer, drop in a song (or explain the song on deck A or B). D·MIX works out, from the sound alone:
tempo and beat grid, key (with Camelot code for harmonic mixing), genre, energy, loudness and mood, a map of the song
(intro, build-up, drop, break, outro), the drum pattern of one bar (kick, snare, hi-hats), which instruments play and where
(kick, bass, snare, hi-hats, vocals, pads, melody), and on request the **lyrics**, written out by a speech model (Whisper)
that runs in your browser and is downloaded once (about 80 MB). Everything is an estimate and can be downloaded as a report.

**Listen inside and Sampler.** Every built-in D·MIX song is a full arranged song (intro, build-up, drop, break, drop, outro), and
Know it breaks it down *exactly*: how each instrument is composed (kick, snare, hi-hats, bass, chords, melody and, in the vocal
songs, a synthesised voice), where it plays, and its own audio track to switch on and off or solo. Any song you upload can be
split too: harmonic/percussive separation plus pitch ranges and the stereo centre give estimated kick, snare, hi-hats, bass,
voice and chord tracks (tested against the exact tracks of a D·MIX song: kick 1.00, voice 0.95, bass 0.90, hi-hats 0.57
correlation). Every song also plays as Lows / Mids / Highs. The **Sampler** turns each section and each instrument into a pad
(keys 1–0, Q–Y) that starts on the beat of the playing deck and loops over your mix.
Code: `public/js/knowit.js`.

## More music

`npm run docker:dataset` now downloads free, remixable songs for **every genre** (3 each, about 45 songs).
Options: `--per-genre 5`, `--genres house,lofi,trap`, `--vocals 5` (extra searches for vocal techno and vocal house; `0` turns them off). In the studio, **Music → Free online** searches free
Creative Commons music live, by genre.

## Publish this repository on GitHub

1. On github.com, click **New repository**, name it `dmix`, leave it empty (no README, no licence) and create it.
2. In a terminal inside this folder:

```bash
git init
git add .
git commit -m "D·MIX 1.0: final portfolio submission"
git branch -M main
git remote add origin https://github.com/Tahaizhar/Dmix.git
git push -u origin main
```

GitHub then runs the checks in `.github/workflows/ci.yml` (syntax check, tests, Docker build) on every push.

## Web version (GitHub Pages)

`docs/index.html` is the complete app as one page that needs no server: demo songs, your own songs, mixing, visuals, Know it, the ML Lab and moments all run in the browser, and saved mixes stay in the visitor's browser. GitHub Pages serves it from the `docs` folder (Settings → Pages → Branch `main`, folder `/docs`). After changing the app, rebuild it with:

```bash
python3 scripts/build-web.py
```

The full version with the database, the music download and Free online search is the Docker version above.

## Licence

Code: MIT licence (see `LICENSE`). Music downloaded by the app keeps its own Creative Commons licence; credits are stored with every song.

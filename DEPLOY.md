# Deploying the RWD site

Static site. No build step, no dependencies, no server code. Upload the folder
and it works.

```
index.html                    the whole site — markup, styles, router, project data
assets/css/hero.css           everything the scroll hero and the redesigned pages add
assets/js/hero.js             the frame scrubber, preloader and opening auto-scroll
assets/js/nav.js              header states and the Projects dropdown
assets/js/reveal.js           fade-ins and the counting stat band
assets/media/frames.json      manifest — filename, byte size, clip boundaries
assets/media/frames/          181 WebP plates, 1928x1072, 55 MB
assets/media/habib.jpg        chairman portrait, pre-squared to 601x601
_headers                      cache rules (Netlify, Cloudflare Pages)
netlify.toml / vercel.json    host config
.nojekyll                     stops GitHub Pages running Jekyll over it
robots.txt
serve.cmd / serve.sh          local preview
```

Working files — screenshots, the source artifact, the client brief, backups —
live in `../rwd-source/` and are deliberately **outside** this folder, because a
drag-and-drop deploy uploads everything in the publish root regardless of
`.gitignore`.

## Preview locally

Must be served over http. Opening `index.html` from the filesystem blocks the
manifest fetch, and the page will say so rather than sitting blank.

```bash
python -m http.server 8123     # http://localhost:8123
```

Windows: double-click `serve.cmd`.

## Deploy

**Netlify** — drag the folder onto app.netlify.com/drop, or `netlify deploy --prod --dir .`
Reads `netlify.toml` and `_headers` automatically.

**Vercel** — `vercel --prod` from this folder. Reads `vercel.json`.

**Cloudflare Pages** — connect the repo, leave the build command empty, output
directory `/`. Reads `_headers`.

**GitHub Pages** — push and enable Pages on the branch root. `.nojekyll` is
already here.

## Cache rules matter more than usual here

55 MB of it is 181 immutable files. Set correctly, a returning visitor downloads
almost nothing.

| path | header |
|---|---|
| `assets/media/frames/*` | `public, max-age=31536000, immutable` |
| `assets/css/*`, `assets/js/*` | `public, max-age=31536000, immutable` |
| `assets/media/frames.json` | `public, max-age=3600` |
| `index.html` | `public, max-age=0, must-revalidate` |

If you ever regenerate frames, either change the filenames or purge the CDN.

## Tuning

| what | where | effect |
|---|---|---|
| `.track { height }` | `hero.css` | scroll pace. 250vh ≈ 8px per frame. Lower is faster. |
| `FILM_MS` / `HOLD_MS` / `TEXT_MS` | `hero.js` | the opening auto-scroll: 10s build, 0.55s beat, 2.4s for the headline. |
| `PHONE_ZOOM_OUT` | `hero.js` | how far a portrait phone pulls back from the plate. |

---

# Before this goes public

## 1. Payload — 55 MB, all of it before first paint

The preloader waits for every frame, by design: released early, the tower jumps
between whichever plates have arrived, which reads as a broken page.

| connection | wait |
|---|---|
| good wifi | ~9 s |
| average 4G | **~38 s** |
| weak 4G | ~115 s |

The brief expects most traffic from WhatsApp, campaigns and search — i.e.
phones. Thirty-eight seconds loses most of them. **Cut frame count, not
resolution:** every second frame halves this to ~27 MB and is very hard to see,
since 90 frames over 250vh is still ~16px of scroll per frame.

## 2. Every project image is hotlinked

80 references to `rwd.in/wp-content/uploads`, plus the Marbella aerial from
`rwdvistamarbella.in`. They break if either site reorganises, and they put RWD's
own servers in the critical path. Localise before launch.

Also external: Google Fonts (3 families), 12 Google Maps embeds, 1 YouTube
embed. The maps and YouTube set cookies — see the cookie-consent gap below.

## 3. The hero film is not an RWD project

The 181 plates are a generic tower in an invented masterplan — eight-lane
boulevards, an artificial lake, a cricket stadium. The middle third also has a
known massing defect where the building sheds width as it clads.

The brief is explicit: *"Actual project photography, architectural renders and
location imagery should dominate. Avoid generic stock."* Indian real-estate
advertising rules also govern how a project's surroundings may be depicted.

## 4. The proof numbers are disputed

The stat band shows `6,500+ residents · 13.5M sq. ft. · 15+ years · 200+
projects`, taken from rwd.in. The brief's proof strip says `7,000 families ·
13.5 million sq. ft. · 100+ completed projects`, and marks all such figures
**CONFIRM BEFORE GO-LIVE**. Three of the four disagree. Management has to pick.

## 5. vistabliss.in is a parked domain

RWD's own navigation links a *Now Selling* project to a dead site. It returns a
lander, not a website. It is also the only project on the site with no image,
because none exists anywhere — not on rwd.in, not on the domain, not in the
Wayback capture.

## 6. Office address disagrees with itself

| source | address |
|---|---|
| rwd.in contact card | Level **2**, Chennai **600029** |
| rwd.in footer & careers | Level **5**, Chennai **600029** |
| their Google listing | Level **5**, Chennai **600030** |

The site uses Level 5 / 600029. The map pin will say 600030.

## 7. Still missing against the brief

- **Pages:** Partner with RWD, Customer Zone, Insights
- **Project template:** specifications, floor-plan filtering, construction
  updates, downloads/brochure, FAQ, statutory disclaimer, official-website
  warning
- **Project cards:** price or "Price on Request", RERA, land size, unit count
- **Footer legal:** RERA · Privacy · Terms · Disclaimer · **Cookie
  Preferences** · Official Website Warning — none are links yet, and cookie
  consent is required given the embeds

## 8. Stale certifications were removed

The About page previously listed ISO 9001:2008, ISO 14001:2004 and OHSAS
18001:2007. All three are superseded; OHSAS 18001 was withdrawn in 2021. They
are out until RWD supplies current certificates.

---

Production frames, prompts and the anchor set live in the `rwd-img` repo.
Working files for this build are in `../rwd-source/`.

# Deploying the RWD site

Astro 5, static by default, on Vercel. Every marketing page is prerendered to
real HTML at a real URL; the only server code is the lead endpoint
(`src/pages/api/lead.ts`), which Vercel runs as a function.

```
src/content/projects/*.md   one file per project — the data every project page,
                            card, map pin, header menu and the RERA page read
src/content.config.ts       the schema those files are checked against at build
src/pages/                  one file per route; projects/[slug].astro is the
                            project sheet, legal/ the five legal pages
src/pages/api/lead.ts       the one endpoint every form posts to
src/components/             header, footer, cards, legal page shell
src/data/                   coming-soon list, testimonials
public/assets/css, js       the stylesheets and scripts, unbundled
public/assets/media/        images; projects/<slug>/ holds each project's own
public/assets/downloads/    brochures and master layouts, served as-is
```

## Run it locally

```bash
npm ci
npm run dev        # http://localhost:4321
npm run build      # what Vercel runs; fails on any project file that breaks the schema
npx astro check    # type check — run it before pushing
```

Node 22 is what Vercel uses. A newer local Node builds fine with a warning.

## Deploy

`vercel --prod` from this folder, or push to the connected branch. Vercel
detects Astro; `vercel.json` adds the headers below.

### Environment variables (Vercel → Settings → Environment Variables)

See `.env.example`. With none set, every form answers 503 and tells the
visitor to call — it never pretends a lead was sent.

| variable | what it does |
|---|---|
| `RESEND_API_KEY` | email delivery via resend.com. The sending domain (rwd.in) must be verified in Resend first. |
| `LEAD_TO` | comma-separated recipients. Default `sales@rwd.in`. |
| `LEAD_FROM` | default `RWD Website <website@rwd.in>`. |
| `LEAD_WEBHOOK_URL` | the CRM slot: each lead POSTed as JSON. |
| `LEAD_WEBHOOK_SECRET` | sent as `Authorization: Bearer …` to the webhook. |

The endpoint's own rate limit is per-instance and best-effort. Add a rate
limit rule for `/api/lead/` in Vercel's Firewall for the real thing.

## Cache rules (`vercel.json`)

| path | header | why |
|---|---|---|
| `/assets/media/*` | `max-age=31536000, immutable` | images never change under a filename |
| `/assets/css/*`, `/assets/js/*` | `max-age=600, must-revalidate` | names carry no version |
| everything else | `max-age=0, must-revalidate` | pages and downloads |

**Because media is immutable, never overwrite an image in place — give the new
one a new filename.** A returning visitor would otherwise keep the old one for
a year.

## Editing project content

Everything about a project lives in its markdown file's frontmatter.

- **Images**: add to `public/assets/media/projects/<slug>/`. Photos are kept
  at `name-1600.jpg` (gallery, hero) and `name-800.jpg` (cards); plans at
  `plan-*.jpg`, about 2200px on the long edge so they stay legible full size.
- **Brochures**: add the PDF to `public/assets/downloads/` and list it under
  `downloads:`. A label containing "Brochure" also drives the card's Brochure
  button. Compress large ones first; most RWD brochures arrive at 30–300 MB.
  Every link to a PDF under `/assets/downloads/` opens in the flip book
  (`flipbook.js`, with PDF.js and StPageFlip vendored in
  `public/assets/js/vendor/`); add `download` or `data-noflip` to a link to
  send it straight to the file instead. Brochures that mix a single cover with
  double-width spreads have the spreads cut into two pages automatically.
- **`provisional:`** lists sections whose data RWD has not confirmed. Each
  prints a "Pending confirmation" note on the page. Removing an id publishes
  the section as fact.
- **RERA**: the `rera:` field shows on the project page and is collected onto
  `/legal/rera/` automatically.

## Cookies and embeds

The site sets no cookies and runs no analytics, so there is no cookie banner.
Google Maps and YouTube frames load directly and set their own cookies; the
privacy page (`/legal/privacy/#cookies`) names them. Update that section if a
new third party is added.

## Before this goes public

1. Set `RESEND_API_KEY` and verify rwd.in in Resend, then send a test lead
   from each form.
2. Have RWD's lawyer review the five legal pages under `/legal/`. They are
   written against what the site actually does, but they are not legal advice,
   and RWD should name a contact for personal-data requests (currently
   sales@rwd.in).
3. Items still waiting on RWD are flagged on the pages themselves as "Pending
   confirmation"; `grep -rn provisional src/content/projects` lists them.

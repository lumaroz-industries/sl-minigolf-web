# SL Mini Golf Association: rebuild handoff

This repository is the **new** website of SL Mini Golf Association, rebuilt on
Cloudflare. The **old** site keeps running untouched until the switch:

- Old code: `lumaroz-industries/sl-mini-golf-association` (Next.js 16 on Vercel,
  content as JSON/Markdown in `src/content/sources/local`, admin commits to
  GitHub). Live at https://sl-mini-golf-association.vercel.app
- New code: this repo, private. Live (not public yet) at https://sl.minigolf-association.workers.dev

**Never change the old repo's `main` in ways that break the live site** until
the switch. Copy what is worth keeping from it into this repo.

## People and roles

- **Chaitanya Payghan**: developer and designer. The person you work with.
- **Suyash Lahane**: founder, the client (also a player).
- From now on **credits are equal and professional** for both: no more
  "crafted by" signatures everywhere. To be decided together during the restyle.
- **"SL" now officially means "Super Legends"** (decided by the officials and
  committee), **not** Suyash Lahane. Update every place that says or implies
  otherwise.

## Hard rules

- **Everything must be free**: no trials, no plans that start charging after
  N visitors or N months. Check current free-tier terms before relying on them.
- Never invent player data, results, medals or claims.
- Never lighten anyone's skin tone. No AI regeneration of real people's photos;
  classic edits only (exposure, contrast, white balance, denoise, sharpen).
- Don't commit secrets. No paid services without asking.
- No pull requests unless asked. Commit with
  `git -c user.name="Claude" -c user.email="noreply@anthropic.com"`.
- The lock password is stored only as a scrypt fingerprint (see the old repo's
  `src/lib/admin/locks.ts`); never write the password itself into code.

## Target architecture (all on Cloudflare, free)

| Part | Where | Notes |
|---|---|---|
| Public website | Cloudflare (static assets) | Pre-built pages: static asset requests are free and unlimited |
| Backend API | Cloudflare Workers | Free: 100,000 requests/day (visitors' analytics pings + admin + downloads) |
| Database | Cloudflare D1 | Players, officials, districts, articles, updates, gallery, locks, analytics counts |
| Files | D1 + static assets | No R2: enabling it needs a card. Photos are stored in D1 and copied into the static assets on every rebuild |
| Admin | Same site, behind login | Real accounts with roles (owner/admin/editor) and an audit log; keep the position locks |

- Public pages are pre-built; publishing in the admin saves to D1 instantly
  and triggers a rebuild (live in ~1–2 minutes). Keep requests per visitor low
  (batched/light analytics) so the free 100k/day covers far more visitors.
- Free tier worker size limit: 3 MiB (gzip). Admin image work (resize, WebP,
  background removal, framing) runs in the **browser**; `sharp` cannot run on
  Workers.
- Analytics moves from Upstash into D1 (the old site uses Upstash via
  `KV_REST_API_URL`/`KV_REST_API_TOKEN`).
- APK downloads: the apps' code is in `android/` here, built by the "SL Mini Golf APK" / "SL Admin APK"
  workflows as releases of this repo (tags `sl-app-vN` / `sl-admin-vN`, numbering continues from 7). Each
  deploy puts the newest APKs at `/app/` on the website; `/download` (and `/download/admin`) counts the
  click and redirects there. Moved from the old repository on 27 Dec 2026.
- Domain: free Cloudflare subdomain (`*.pages.dev` / `*.workers.dev`), plus a
  free eu.org domain if obtained. At the end, the Vercel site becomes a fast
  redirect to the new address (old paths map to new paths).

## Credentials

- Cloudflare API token: added by Chaitanya in the cloud environment's
  **Network secrets** for host `api.cloudflare.com` (Authorization: Bearer).
  Wrangler can use it with a dummy `CLOUDFLARE_API_TOKEN` value, since the proxy
  injects the real header. Get the account id from `GET /client/v4/accounts`.
- ElevenLabs: connected through the MCP connector; a second free account may be
  connected for more credits.

## Plan (in order)

1. **Speed**: measure the old site (Lighthouse) and fix the lag. Main causes:
   the 3D ball scene (three.js), the intro, large images, fonts loading at once.
   Load the 3D scene after the page is visible, offer a light version on slow
   phones, lazy-load and size images, preload only what the first screen needs.
2. **Backend**: Workers API, D1 schema, file storage in D1, admin auth (hashed passwords,
   sessions, roles, audit log, locks).
3. **Migrate content** from the old repo (JSON/Markdown + `public/` images) into
   D1 with a script, then verify every page.
4. **Frontend + admin** on the new backend; test publishing, background removal,
   arranging, districts, analytics, downloads.
5. **Restyle**: more professional look for an official association site;
   Super Legends; equal credits.
6. **Go live** on Cloudflare; Vercel redirects to it.
7. **Event video (4 minutes, landscape, for an LED screen)**: rebuilt later. See
   "Video notes" below.

## How it works now (built)

- `site/`: the website + admin (Next.js 16 **static export**). `next build` writes `site/out`.
- `worker/`: the backend (Cloudflare Worker + D1). `/api/*` and `/download` run the Worker;
  every other path is a static file; when no file matches, the Worker serves a
  just-published photo from D1 (until the rebuild) or the 404 page.
- **Content store**: D1 tables `files`/`file_chunks` hold the old repository's content
  files at the same paths (`src/content/sources/local/...`, `public/...`). Every admin
  save is one commit (`commits` table; previous text versions under `.history/<n>/`).
  The admin logic (`worker/src/admin/content.ts`) is the old site's, unchanged in spirit.
- **Build** (`.github/workflows/deploy.yml`): migrations → (first run: import the old
  site) → `scripts/pull-content.mjs` (D1 → files) → `next build` → `scripts/images.mjs`
  (WebP sizes in `/_img/<w>/`, cached) → `wrangler deploy`. `public/build.json` holds the
  content commit the build is from (admin's "live" check).
- **Publish → live**: the Worker starts the workflow through the GitHub API when the
  `DISPATCH_TOKEN` repo secret is set (fine-grained token, this repo, Actions: write).
- **Accounts**: `users`/`sessions`; roles owner/admin/editor; audit log. Passwords are
  stretched in the browser (PBKDF2 600k); the server stores SHA-256 of that. First owner
  via the one-time setup code (hash in migration 0003). Lock password: same scheme,
  set by an owner on the Accounts page.
- **Optional secrets** (GitHub → Actions secrets): `DISPATCH_TOKEN`, `RESEND_API_KEY`,
  `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` (contact form).
- Images: no R2 (needs a card). Photos are made in the browser (WebP) and stored in D1.

## Speed findings (old site, measured 2026-11-30)

Done in the new build: three.js no longer in the first download (constant moved to
`ball/phases.ts`; scene loads when idle; still version with data saver / ≤2 GB memory);
intro plays once per visit; mobile Lighthouse 68 → 82 (local).

- Lighthouse home: desktop 100; **mobile 68** (FCP 1.1 s, LCP 3.6 s, total blocking
  time 960 ms, interactive 4.4 s). Page weight is small (~0.8 MB incl. scroll), so
  downloads are not the problem.
- three.js (148 KB gzip chunk) is downloaded and parsed on first load, before Enter.
- After Enter on a 4x-slowed phone: 60 long tasks (3.8 s) in 12 s; the intro
  sequence itself holds content back for 5.4 s.
- Rules for the new build: content (text + first image) visible in the first
  paint with no gate; the intro must never block reading; load the 3D only
  after first paint and idle, only on capable devices (and never with
  save-data / reduced motion), with a lighter 2D/CSS version otherwise;
  responsive images with width/height; at most 2 font files preloaded.

## What the old site has (to carry over)

- Pages: Home (intro with Enter screen, 3D ball dive, story notes, people),
  Players (Top 7 carousel, International and National walls with flip cards,
  Districts section, Player directory with search/filters/sort, player pages),
  District pages (`/players/districts/[district]`: main official card,
  association card, level filters, small player cards with an arranged order;
  only International/National cards link to profiles), Officials (India,
  Maharashtra; official cards with Instagram ids), Articles, Updates, Gallery
  (albums, lightbox), Social Media (federation card, district association cards
  in one shared design, orbit), Contact.
- Admin: players (card photo with **manual** "Remove background", green-screen
  keying, transparent-PNG support, body-based framing), International/National
  arrangers with position locks, Districts (list, main official picker, player
  order), officials, articles, updates, gallery, card maker, analytics.
- Android apps: TWA builds via GitHub Actions (website app package
  `com.slminigolfassociation.app`, latest release `sl-app-v2`).

## Video notes (for later)

- 4 minutes, 1920×1080 or higher, delivered at the highest quality.
- Style: **energetic, fast-edit**, slowing down only a little for short
  explanations of each page. Not cinematic/slow.
- Voice: ElevenLabs voice **"Bunty – Reel Perfect Voice"** (`FZkK3TvQ0pjyDmT8fzIW`),
  **unprocessed** (no pitch change). Script: simple English only.
- Footage: generate opening and ending in Google Flow as **continuous extended
  shots in one project**, with a **locked (static) camera** whenever a laptop or
  phone screen is visible, so the website can be placed on the green screen
  without wobble. Ending: no sparkle or "firecracker" effect when the ball drops.
- Chaitanya's face must not be shown from the front (back, over the shoulder,
  hands, slight three-quarter from behind only).
- First draft was rejected: wobbling screen replacement, dark spots on hair from
  green spill, processed voice, slow cinematic music, sparkles at the hole.

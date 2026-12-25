# SnapConvert

Convert images, video, audio, PDF, Office and data files. In 25 languages. Next.js frontend, FastAPI + LibreOffice
backend, Redis for limits and usage totals.

**Where files go:** images, video, audio, PDF tools and data are converted in the visitor's own browser and never
uploaded. Only Office conversions (including PDF to Word and CSV to Excel, ODS or PDF) go to the backend, which deletes them right after.

## Structure

```
├── docker-compose.yml        redis + backend + frontend
├── docker-compose.prod.yml   adds Caddy (HTTPS, single domain)
├── Caddyfile
├── .env.example              every setting, copy to .env
├── scripts/                  server-setup, deploy, check, update (VPS)
├── backend/
│   ├── src/
│   │   ├── main.py               app wiring
│   │   ├── core/                 config, formats, limits, spam guard, notifier (Telegram), usage
│   │   └── domains/              conversions/ (router, LibreOffice engine), feedback/
│   ├── sandbox/nonet.c           keeps LibreOffice off the network
│   ├── fonts/                    adds Khmer letters to the document fonts
│   └── tests/
└── frontend/
    ├── engines/                  our video worker
    ├── scripts/                  copy-engines (fills public/engines), check-locales
    └── src/
        ├── app/                  routes, sitemap, robots, manifest, icons, share images
        │   └── [lang]/           homepage, [tool] pages, (legal) pages
        ├── converters/           image, media (FFmpeg), pdf, data, document (calls the backend)
        ├── features/             converter/ (queue, options, 3D scene), landing/ (page text, structured data)
        ├── components/           Header, Footer, KindNav, LanguageMenu, ThemeToggle, …
        ├── config/               formats (every conversion and page), site, ads, logo, fonts
        ├── fonts/                page fonts, so a build never waits for Google
        ├── i18n/, locales/       languages and all page text
        └── services/api.ts       calls to the backend
```

## Run locally

Needs Docker.

```bash
cp .env.example .env
docker compose up --build
```

Open the `SITE_URL` from `.env` (http://localhost:3000 by default). API docs: http://localhost:8000/docs

If a port is taken, change `FRONTEND_PORT` **and** `SITE_URL` together: the API only accepts browser
calls from `SITE_URL`.

For work on the pages alone, `cd frontend && npm install && npm run dev` is enough; only Office conversions need the backend.

Tests:

```bash
docker build --target test -t snapconvert-test backend && docker run --rm --init snapconvert-test
```

## Deploy to a Linux VPS

You need an Ubuntu or Debian VPS with 2 GB of RAM or more and a normal amount of traffic (most files never reach it), and a domain whose **A record** points at the server's IP address. Set the record up first: the
HTTPS certificate can't be issued without it.

**1. Copy the project to the server.** The repository is private, so give the server its own read-only key. As
root on the server:

```bash
apt-get update && apt-get install -y git
ssh-keygen -t ed25519 -N "" -f ~/.ssh/id_ed25519
cat ~/.ssh/id_ed25519.pub
```

Add the printed line on GitHub under the repository's **Settings → Deploy keys** (leave write access off), then:

```bash
git clone git@github.com:YOUR-NAME/YOUR-REPO.git /opt/snapconvert
cd /opt/snapconvert
```

**2. Prepare the server** (once). Installs Docker, opens the firewall for SSH and web only, adds swap on small
servers, turns on security updates and schedules the weekly API update:

```bash
./scripts/server-setup.sh
```

If your provider has its own firewall page, open TCP 80, TCP 443 and UDP 443 there too.

**3. Fill in the settings.** `.env` is never in git, so it has to be created on the server:

```bash
cp .env.example .env && nano .env
```

| Setting | Value |
|---|---|
| `SITE_URL` | `https://your-domain.com`, no slash at the end. For a new domain, also change `home` in `frontend/src/config/site.ts` and `home_origin` in `backend/src/core/config.py` |
| `CONTACT_EMAIL` | a real address; it is shown on the contact and DMCA pages |
| `SHOW_AD_PLACEHOLDERS` | `false` |
| `TELEGRAM_…` | bot token, chat and topic for alerts |
| `WWW_URL` | optional: `https://www.your-domain.com`, if `www` also has a DNS record |

**4. Launch**, then check it. `deploy.sh` stops and explains if a setting is wrong:

```bash
./scripts/deploy.sh
./scripts/check.sh
```

`check.sh` tests HTTPS, what Google sees, the API, the video converter file and one real document conversion.

### After launch

- In Google Search Console, verify the domain (DNS, or put the HTML-tag code in `GOOGLE_VERIFICATION` and deploy
  again), then submit `https://your-domain.com/sitemap.xml`.
- Have an outside monitor such as cron-job.org or UptimeRobot open `https://your-domain.com/api/health` every
  5 minutes and tell you if it fails. The Telegram alerts can't report the whole server being down.
- Have the legal pages reviewed; they are boilerplate.
- Add a cookie-consent tool if you show ads to visitors in the EEA or UK.

### Everyday commands

| To | Run in `/opt/snapconvert`, as root |
|---|---|
| Publish new code or settings | `git pull && ./scripts/deploy.sh` |
| Update LibreOffice now | `./scripts/update.sh` |
| See API logs | `docker logs --tail 100 snapconvert-backend` |
| See the last weekly update | `journalctl -u snapconvert-update` |

LibreOffice opens files from strangers, so it must stay up to date: `update.sh` runs every Monday. It only goes live
if the tests pass, goes back if the new version doesn't start, and tells you on Telegram when either happens.

If you put Cloudflare or another proxy in front of Caddy, set `trusted_proxies` in the Caddyfile and raise
`TRUSTED_PROXY_HOPS` to 2. Otherwise all visitors share one rate limit.

## Frontend and API on separate hosts

- Set `FRONTEND_ORIGINS` on the API to the website's address, with no slash at the end. Without it browsers block
  Office conversions.
- Set `NEXT_PUBLIC_API_URL` when building the website (`netlify.toml` for Netlify, the environment page on Render).
  It is compiled into the pages, so build again after changing it.
- The site's own address is not a server setting. To move to another domain, change `home` in
  `frontend/src/config/site.ts` and `home_origin` in `backend/src/core/config.py`.
- LibreOffice needs memory: give the API 1 GB. With 512 MB, large documents can fail.

## API

`POST /api/convert?source=docx&target=pdf` with the file as the request body returns the converted file.
`POST /api/events` counts conversions done in the browser: formats, number and size, never a file name.
`POST /api/feedback` forwards the feedback form to Telegram. `GET /api/health` reports `redis` or `memory`.

Errors always look like `{"error": {"code": "protected", "message": "…"}}`.

The same list of server conversions is in `backend/src/core/formats.py` and `frontend/src/config/formats.ts`; change both.
The same goes for the 25 MB limit: `MAX_UPLOAD_MB`, `documentLimitMb`, and `max_size` in the Caddyfile.

## Safety

- Each document is converted by its own LibreOffice process with a fresh profile, no network, macros off, and a time
  limit, then deleted.
- **Limits:** 20 documents per visitor and minute, 3 at the same time. One document per worker is converted at a time,
  others wait their turn. More workers (`WEB_CONCURRENCY`) need more memory (`BACKEND_MEMORY`).
- **Blocking:** 20 bad requests within 10 minutes block a visitor for 10 minutes, then 1 hour, then 24 hours. Looking
  for security holes (`/.env`, `/wp-login.php`) counts as 10. Change the number with `SPAM_STRIKES`; 0 turns it off.
- **Who is who:** on Render the address comes from Cloudflare, on a VPS from Caddy (`TRUSTED_PROXY_HOPS`). When the
  real address is unknown nobody is blocked.

## Telegram

Set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` and optionally `TELEGRAM_THREAD_ID` (a forum topic). Send a test message:

```bash
docker compose exec backend python -m src.core.notifier
```

- **Conversions:** formats, size and today's total. Those less than 20 seconds apart share one message.
  `NOTIFY_CONVERSIONS=false` turns it off.
- **Errors:** the formats and the problem, never the file name. `NOTIFY_ERRORS=false` turns it off.
- **Feedback** arrives at once and isn't stored on the server.
- **Every Monday at 1:00 AM Cambodia time:** last week's totals. A week without visitors sends nothing, and neither does a
  copy running on localhost. Change the hour with `USAGE_REPORT_HOUR`.

Without Redis (`REDIS_URL` empty) the totals are lost whenever the API restarts.

Several projects can share one Redis: give them the same `REDIS_URL`. Every key starts with `REDIS_PREFIX`
(`snapconvert` here), so a new project only needs a name of its own.

## Ads

Ad units belong to one website: the ones in `frontend/src/config/ads.ts` are for snapconvert.space. To add or change
one, paste its code there and rebuild. Real ads never load on localhost.

## Languages

English, Khmer, Chinese, Thai, Vietnamese, Indonesian, Hindi, Japanese, Spanish, Portuguese, French and Arabic
(right to left). To change text, edit `frontend/src/locales/<code>.json`. To add a language, add it to
`frontend/src/i18n/config.ts` and `index.ts` and create its JSON file. The build stops if a file has missing keys.
Legal pages are in English only, so that there is one binding version.

## Logo

The mark is defined in `frontend/src/config/logo.ts`. `frontend/src/app/icon.svg` and `favicon.ico` are separate copies.

## Licences of the converters

- **FFmpeg** (`@ffmpeg/core`) is GPL-2.0-or-later. It runs as its own program in the visitor's browser. The website serves
  it, so keep the link to its source on the Terms page.
- **heic-to** is LGPL-3.0, **pdf.js** Apache-2.0; pdf-lib, fflate and gifenc are MIT.
- **Fonts:** Inter and Noto Sans (pages) are under the SIL Open Font License. The document fonts are changed copies made
  while the image builds. They stay on your server, apart from the letters embedded in converted PDFs.
- H.264, AAC and HEVC are patented formats. Small free sites are rarely affected, but ask a lawyer before growing big.

## Known limits

- Long or large videos are slow, because one processor core in the browser does the work, and very large ones can run out of memory.
- PDF to Word keeps the look, not the structure: text lands in frames, and scanned pages stay pictures.
- Animated WebP and AVIF pictures keep only their first frame.

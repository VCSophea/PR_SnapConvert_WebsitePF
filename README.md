# SnapFetch

Paste a public YouTube, TikTok, Facebook, Instagram, X, Threads, Pinterest, Snapchat, Reddit, LinkedIn, Vimeo, Twitch or Dailymotion link and save the video, photo or MP3.
In 12 languages. Next.js frontend, FastAPI + yt-dlp backend, Redis cache. No media is stored on the server.

## Structure

```
├── docker-compose.yml        redis + backend + frontend
├── docker-compose.prod.yml   adds Caddy (HTTPS, single domain)
├── Caddyfile
├── .env.example              every setting, copy to .env
├── scripts/                  server-setup, deploy, check, update (VPS)
├── secrets/                  optional cookies.txt (git-ignored)
├── backend/
│   ├── src/
│   │   ├── main.py               app wiring
│   │   ├── core/                 config, store (Redis), notifier (Telegram), limits, exceptions
│   │   └── domains/downloads/    router, service, extractor (yt-dlp), media (proxy, ffmpeg), schemas
│   ├── requirements.txt
│   └── tests/
└── frontend/
    ├── scripts/check-locales.mjs
    └── src/
        ├── app/                  routes, sitemap, robots, manifest, icons, share images
        │   └── [lang]/           homepage, [platform] pages, (legal) pages
        ├── features/             downloader/ (form, result), landing/ (page, structured data)
        ├── components/           Header, Footer, LanguageMenu, ThemeToggle, AdBanner, LogoMark, …
        ├── config/               site, platforms, ads, fonts, metadata, logo
        ├── i18n/                 list of languages, URL helpers
        ├── locales/              en.json, km.json, … all page text
        └── services/api.ts       calls to the backend
```

A new feature gets its own folder in `backend/src/domains/` and `frontend/src/features/`.

## Run locally

Needs Docker.

```bash
cp .env.example .env
docker compose up --build
```

Open the `SITE_URL` from `.env` (http://localhost:3000 by default). API docs: http://localhost:8000/docs

If a port is taken, change `FRONTEND_PORT` **and** `SITE_URL` together: the API only accepts browser
calls from `SITE_URL`.

Without Docker (Python 3.11+, Node 20.9+ and ffmpeg):

```bash
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt && .venv/bin/uvicorn src.main:app --reload
cd frontend && npm install && npm run dev
```

Tests:

```bash
docker build --target test -t snapfetch-test backend && docker run --rm snapfetch-test
```

## Deploy to a Linux VPS

You need an Ubuntu or Debian VPS with 2 GB of RAM or more and plenty of monthly traffic (every download passes
through it), and a domain whose **A record** points at the server's IP address. Set the record up first: the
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
git clone git@github.com:VCSophea/PR_SnapFetch_WebsitePF.git /opt/snapfetch
cd /opt/snapfetch
```

**2. Prepare the server** (once). Installs Docker, opens the firewall for SSH and web only, adds swap on small
servers, turns on security updates and schedules the weekly yt-dlp update:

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
| `SITE_URL` | `https://your-domain.com`, no slash at the end |
| `CONTACT_EMAIL` | a real address; it is shown on the contact and DMCA pages |
| `SHOW_AD_PLACEHOLDERS` | `false` |
| `TELEGRAM_…` | bot token, chat and topic for alerts |
| `WWW_URL` | optional: `https://www.your-domain.com`, if `www` also has a DNS record |

**4. Launch**, then check it. `deploy.sh` stops and explains if a setting is wrong:

```bash
./scripts/deploy.sh
./scripts/check.sh
```

`check.sh` tests HTTPS, what Google sees, the API, and one real lookup per platform. If only the lookups fail,
the platform is probably blocking the server's IP (see Known limits).

### After launch

- In Google Search Console, verify the domain (DNS, or put the HTML-tag code in `GOOGLE_VERIFICATION` and deploy
  again), then submit `https://your-domain.com/sitemap.xml`.
- Have an outside monitor such as cron-job.org or UptimeRobot open `https://your-domain.com/api/health` every
  5 minutes and tell you if it fails. The Telegram alerts can't report the whole server being down.
- Have the legal pages reviewed; they are boilerplate.
- Add a cookie-consent tool if you show ads to visitors in the EEA or UK.

### Everyday commands

| To | Run in `/opt/snapfetch`, as root |
|---|---|
| Publish new code or settings | `git pull && ./scripts/deploy.sh` |
| Update yt-dlp now | `./scripts/update.sh` |
| See API logs | `docker logs --tail 100 snapfetch-backend` |
| See the last weekly update | `journalctl -u snapfetch-update` |

Platforms change often and old yt-dlp versions stop working, so `update.sh` runs every Monday. It only goes live
if the tests pass, goes back if the new version doesn't start, and tells you on Telegram when either happens.

If you put Cloudflare or another proxy in front of Caddy, set `trusted_proxies` in the Caddyfile and raise
`TRUSTED_PROXY_HOPS` to 2. Otherwise all visitors share one rate limit.

## Frontend on Netlify, API on Render

An alternative to the VPS, for testing. `netlify.toml` holds the Netlify settings; Netlify reads them from GitHub.

- On Render, set `FRONTEND_ORIGINS` to the Netlify address, e.g. `https://snapfetchhr.netlify.app`, with no slash at
  the end. Without it browsers block every lookup.
- If either address changes, update `netlify.toml` and `FRONTEND_ORIGINS` together, then publish again.

Free plans have low limits: Render sleeps after 15 idle minutes and includes 5 GB of traffic a month.

## API

`POST /api/extract` with `{"url": "…"}` returns:

```json
{
  "title": "…", "author": "…", "platform": "tiktok", "duration": 24,
  "thumbnail": "https://…", "thumbnail_proxy": "/api/proxy-download?id=…&inline=1",
  "formats": [{
    "kind": "video", "label": "HD 1080p", "note": "No watermark", "resolution": "1080×1920",
    "ext": "mp4", "filesize": 3360445, "url": "https://…", "download_url": "/api/proxy-download?id=…"
  }]
}
```

Use `download_url`. The direct `url` is `null` for files built on the fly (merged HD, MP3), and TikTok
rejects direct links that don't come with its session cookies.

`GET /api/proxy-download?id=…` streams the file with `Content-Disposition: attachment`. It takes an ID from a
recent lookup, never a URL, so it can't be abused as an open proxy. IDs last an hour.

`GET /api/health` reports `redis` or `memory`.

Errors always look like `{"error": {"code": "private", "message": "…"}}`.

## Spam protection

- **Limits per visitor and minute:** 15 lookups and 90 files, plus 3 conversions and 25 files at the same time.
- **Blocking:** 20 bad requests within 10 minutes (junk instead of links, going over the limits, guessing download
  links) block a visitor for 10 minutes, then 1 hour, then 24 hours if they come back within a week. Looking for
  security holes (`/.env`, `/wp-login.php`) counts as 10. You get a Telegram message. Change the number with `SPAM_STRIKES`; 0 turns it off.
- **Who is who:** on Render the address comes from Cloudflare, on a VPS from Caddy (`TRUSTED_PROXY_HOPS`). When the real address is
  unknown nobody is blocked, because everybody would look like the same visitor.

This stops spam and simple attacks. Large network attacks have to be stopped before they reach the server; Render
does that itself, on a VPS put Cloudflare in front.

## Telegram alerts

Set `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` and optionally `TELEGRAM_THREAD_ID` (a forum topic). The bot must be
in the group and allowed to post. Send a test message:

```bash
docker compose exec backend python -m src.core.notifier
```

You are alerted when a platform fails 5 times in a row within 10 minutes, Redis goes down or recovers, Instagram cookies
expire, or the API crashes on a request. Each alert repeats at most every 30 minutes and never contains visitor
IPs or links. It can't report the whole server being down; use an external uptime monitor on `/api/health` for that.

### Downloads and usage

- **Each download** sends the platform, type, quality, size and today's total. Downloads less than 20 seconds apart
  share one message. Turn it off with `NOTIFY_DOWNLOADS=false`.
- **Every Monday at 1:00 AM Cambodia time** you get last week's (Monday to Sunday) downloads, searched links, failures
  and traffic. A week without visitors sends nothing. Change the hour with `USAGE_REPORT_HOUR`. Only a server whose
  `FRONTEND_ORIGINS` has a real address sends it, so a copy on your computer doesn't send a second one.

- **Each visitor error** sends the platform and the problem, never the link. Errors less than a minute apart share one
  message, and the same visitor repeating the same error counts once. Turn it off with `NOTIFY_ERRORS=false`.

- **Feedback** from the button on every page arrives at once: type, message, optional contact, and the page. One visitor
  can send 5 in 10 minutes, everybody together 10 a minute. Nothing is stored on the server; if Telegram doesn't
  accept it, the visitor is told to try again.

Only totals are stored, for 10 days. A file counts once it was sent completely, and once per visitor in 10 minutes.
Get today's numbers now:

```bash
docker compose exec backend python -m src.core.usage
```

Without Redis (`REDIS_URL` empty) the totals are lost whenever the API restarts.

## Ads

Paste ad code and page-wide script addresses in `frontend/src/config/ads.ts`. Real ads never load on localhost.
Rebuild the frontend afterwards. Slots have fixed sizes, so ads don't shift the page. AdSense often rejects
downloader sites; Adsterra and Monetag are more likely to accept one.

## Instagram Stories and cookies

Instagram only serves Stories to signed-in sessions. Export a Netscape-format `cookies.txt` to `secrets/`, run
`chmod 644 secrets/cookies.txt`, and set `COOKIES_FILE=/secrets/cookies.txt`.

**Use a throwaway account that follows no one.** Visitors can fetch anything that account can see, and Instagram
may suspend it.

## Languages

English, Khmer, Chinese, Thai, Vietnamese, Indonesian, Hindi, Japanese, Spanish, Portuguese, French and Arabic
(right to left). English is at `/tiktok-downloader`, the others at `/km/tiktok-downloader` and so on. Visitors
whose browser uses another language are offered it, never redirected, so search engines can reach every version.

To change text, edit `frontend/src/locales/<code>.json`. To add a language, add it to
`frontend/src/i18n/config.ts` and `index.ts` and create its JSON file. The build stops if a file has missing keys.
Legal pages are in English only, so that there is one binding version.

## Logo

The mark is defined in `frontend/src/config/logo.ts`; the header, phone icons and share images are drawn from it.
`frontend/src/app/icon.svg` (browser tab) is a separate copy, so change both.

## Known limits

- Facebook posts with both photos and videos only offer the photos. LinkedIn photos come in the size shown to visitors who aren't signed in.
- Platforms block some data-centre IPs. If lookups fail on the VPS but work locally, the VPS needs another IP or
  an outbound proxy.
- Downloads use your server's bandwidth. Check the VPS traffic allowance.

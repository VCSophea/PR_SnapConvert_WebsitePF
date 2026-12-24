#!/usr/bin/env bash
# Checks the settings, then builds and starts the production site. Run it again after every change.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

[ -f "$ENV_FILE" ] || die "$ENV_FILE is missing. Run: cp .env.example .env && nano .env"

say "1/3 Checking settings"
problems=()
site=$(setting SITE_URL)
contact=$(setting CONTACT_EMAIL)
[[ $site =~ ^https://[a-zA-Z0-9.-]+(:[0-9]+)?$ ]] || problems+=("SITE_URL must look like https://your-domain.com, with no slash at the end")
[[ $site == *example.com* || $site == *your-domain* ]] && problems+=("SITE_URL is still the example address")
[[ $contact == *@*.* && $contact != *@example.com ]] || problems+=("CONTACT_EMAIL must be a real address: it is shown on the contact and DMCA pages")
[ "$(setting SHOW_AD_PLACEHOLDERS)" = true ] && problems+=("SHOW_AD_PLACEHOLDERS must be false, or visitors see empty ad boxes")
cookies=$(setting COOKIES_FILE)
[ -n "$cookies" ] && [ ! -f "secrets/${cookies##*/}" ] && problems+=("COOKIES_FILE is set but secrets/${cookies##*/} does not exist")
if [ ${#problems[@]} -gt 0 ]; then
  printf '  - %s\n' "${problems[@]}"
  die "Fix these in $ENV_FILE, then run this again."
fi
[ -n "$(setting TELEGRAM_BOT_TOKEN)" ] || echo "Note: Telegram alerts are off (TELEGRAM_BOT_TOKEN is empty)."
chmod 600 "$ENV_FILE"  # it holds the bot token
echo "OK: $site"

say "2/3 Building (a few minutes the first time)"
dc build

say "3/3 Starting"
dc up -d --wait --wait-timeout 180 || { dc ps; die "Something did not start. See: docker logs snapfetch-backend, snapfetch-frontend or snapfetch-caddy"; }
dc ps --format 'table {{.Name}}\t{{.Status}}'

say "Started. Now check it from outside:  ./scripts/check.sh"

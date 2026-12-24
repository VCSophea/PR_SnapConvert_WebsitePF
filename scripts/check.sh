#!/usr/bin/env bash
# Checks the live site the way a visitor and Google see it. Works from the server or your own computer:
#   ./scripts/check.sh                         uses SITE_URL from .env
#   ./scripts/check.sh https://your-domain.com
set -uo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

site=${1:-$(setting SITE_URL)}
site=${site%/}
[ -n "$site" ] || die "Usage: ./scripts/check.sh https://your-domain.com"
read -ra opts <<< "${CURL_OPTS:-}"
get() { curl -sS --max-time 30 ${opts[@]+"${opts[@]}"} "$@"; }
code() { get -o /dev/null -w '%{http_code}' "$@" 2>/dev/null; }
failed=0
pass() { printf '  \033[32mOK\033[0m    %s\n' "$1"; }
fail() { printf '  \033[31mFAIL\033[0m  %s\n' "$1"; failed=1; }
check() { if [ "$2" = "$3" ]; then pass "$1"; else fail "$1 (expected $3, got ${2:-nothing})"; fi; }
has() { if [[ $2 == *"$3"* ]]; then pass "$1"; else fail "$1"; fi; }

say "Site: $site"
check "Home page over HTTPS" "$(code "$site/")" 200
check "Khmer page" "$(code "$site/km")" 200
check "Unknown page gives 404" "$(code "$site/no-such-page")" 404
[[ $site =~ :[0-9]+$ ]] || has "HTTP redirects to HTTPS" "$(get -o /dev/null -w '%{redirect_url}' "http://${site#https://}/")" "$site"

say "Google"
robots=$(get "$site/robots.txt")
has "robots.txt names the right sitemap" "$robots" "$site/sitemap.xml"
if grep -qE '^Disallow: /[[:space:]]*$' <<< "$robots"; then fail "robots.txt blocks the whole site"; else pass "robots.txt lets Google in"; fi
has "Sitemap uses your domain" "$(get "$site/sitemap.xml")" "<loc>$site"
has "Home page canonical address" "$(get "$site/")" "rel=\"canonical\" href=\"$site"

say "API"
has "Healthy, with Redis" "$(get "$site/api/health")" '"store":"redis"'
check "Other websites can't use the API" "$(get -o /dev/null -D - -H 'Origin: https://other-site.test' "$site/api/health" | grep -ci '^access-control-allow-origin')" 0

say "Real lookups (this is where a blocked server IP shows up)"
lookup() {
  local out
  out=$(get --max-time 60 -w '\n%{http_code}' -H 'Content-Type: application/json' -d "{\"url\":\"$2\"}" "$site/api/extract" 2>&1)
  if [ "${out##*$'\n'}" = 200 ]; then pass "$1"; else fail "$1: $(head -c 200 <<< "$out" | tr '\n' ' ')"; fi
}
# Public posts. If one gets deleted, replace the link here.
results=$(
  lookup TikTok https://www.tiktok.com/@tiktok/video/7106594312292453675 &
  lookup YouTube 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' &
  lookup Reddit https://www.reddit.com/r/aww/comments/90bu6w/ &
  lookup Vimeo https://vimeo.com/1084537 &
  lookup X https://x.com/i/status/719944021058060289 &
  lookup Twitch https://clips.twitch.tv/FaintLightGullWholeWheat &
  lookup Dailymotion https://www.dailymotion.com/video/x89eyek &
  lookup Facebook https://www.facebook.com/reel/1195289147628387 &
  lookup Instagram https://www.instagram.com/reel/Chunk8-jurw &
  lookup Pinterest https://www.pinterest.com/pin/664281013778109217 &
  wait
)
printf '%s\n' "$results"
[[ $results == *FAIL* ]] && failed=1

if [ "$failed" = 0 ]; then say "All checks passed."; else say "Some checks failed."; fi
exit "$failed"

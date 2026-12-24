#!/usr/bin/env bash
# Rebuilds the API with the newest yt-dlp. The tests must pass before the running version is replaced,
# and the old version comes back if the new one does not start. The weekly timer runs this.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

image=${BACKEND_IMAGE:-snapfetch-backend}
notify() { dc exec -T backend python -m src.core.notifier "$1" || true; }
version() { dc exec -T backend python -c 'import yt_dlp; print(yt_dlp.version.__version__)'; }

old=$(version) || die "The site is not running. Use ./scripts/deploy.sh first."

BACKEND_REFRESH=$(date +%s)
trap 'docker rmi "$image:test" >/dev/null 2>&1 || true' EXIT

say "Building and testing"
if ! docker build --pull --build-arg "REFRESH=$BACKEND_REFRESH" --target test -t "$image:test" backend || ! docker run --rm "$image:test"; then
  notify "⚠️ The weekly update failed its tests, so the site still runs yt-dlp $old. See: journalctl -u snapfetch-update"
  die "Update stopped. Nothing was changed."
fi

say "Switching"
docker tag "$image" "$image:previous"
# Same refresh value, so this reuses the layers that were just tested.
if ! dc build backend || ! dc up -d --wait --wait-timeout 120 backend; then
  docker tag "$image:previous" "$image"
  dc up -d --wait --wait-timeout 120 backend
  notify "⚠️ The weekly update did not start, so the site went back to yt-dlp $old. See: journalctl -u snapfetch-update"
  die "Rolled back to the previous version."
fi

echo "$BACKEND_REFRESH" > "$REFRESH_FILE"
docker image prune -f --filter "label=com.docker.compose.project=snapfetch" >/dev/null
docker builder prune -f --filter until=336h >/dev/null
say "Done: yt-dlp $old -> $(version)"

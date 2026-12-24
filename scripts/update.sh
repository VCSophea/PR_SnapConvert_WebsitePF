#!/usr/bin/env bash
# Rebuilds the API with the newest LibreOffice and security fixes. The tests must pass before the running
# version is replaced, and the old version comes back if the new one does not start. The weekly timer runs this.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

image=${BACKEND_IMAGE:-snapconvert-backend}
notify() { dc exec -T backend python -m src.core.notifier "$1" || true; }

[ -n "$(dc ps -q --status running backend)" ] || die "The site is not running. Use ./scripts/deploy.sh first."
trap 'docker rmi "$image:test" "$image:next" >/dev/null 2>&1 || true' EXIT

say "Building and testing"
# The test image is built from the same fresh layers as the one that goes live.
if ! docker build --pull --no-cache --target production -t "$image:next" backend \
  || ! docker build --target test -t "$image:test" backend \
  || ! docker run --rm --init "$image:test"; then
  notify "Weekly update failed its tests. The site still runs the previous version. See: journalctl -u snapconvert-update"
  die "Update stopped. Nothing was changed."
fi

say "Switching"
docker tag "$image" "$image:previous"
docker tag "$image:next" "$image"
if ! dc up -d --no-build --wait --wait-timeout 120 backend; then
  docker tag "$image:previous" "$image"
  dc up -d --no-build --wait --wait-timeout 120 backend
  notify "Weekly update did not start, so the site went back to the previous version. See: journalctl -u snapconvert-update"
  die "Rolled back to the previous version."
fi

docker image prune -f --filter "label=com.docker.compose.project=snapconvert" >/dev/null
docker builder prune -f --filter until=336h >/dev/null
say "Done."

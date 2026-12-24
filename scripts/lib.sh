# Shared by the other scripts. ENV_FILE and COMPOSE_FILE can be overridden, e.g. to rehearse locally.
cd "$(dirname "${BASH_SOURCE[0]}")/.." || exit 1
ENV_FILE=${ENV_FILE:-.env}
export COMPOSE_FILE=${COMPOSE_FILE:-docker-compose.yml:docker-compose.prod.yml}

# Which package refresh the API is on. Without it, a deploy could reuse older cached packages.
REFRESH_FILE=.backend-refresh
BACKEND_REFRESH=$(cat "$REFRESH_FILE" 2>/dev/null || true)
export BACKEND_REFRESH

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
die() { printf '\033[31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }
# Reads one value without running the file as code.
setting() { sed -n "s/^$1=//p" "$ENV_FILE" 2>/dev/null | tail -1 | tr -d '\r"'"'"; }
dc() { docker compose --env-file "$ENV_FILE" "$@"; }

#!/usr/bin/env bash
set -eu
export MSYS_NO_PATHCONV=1

# Quick-start helper for the local LMS stack (https://localhost).
# Keeps existing data and Caddy's local certificate intact unless --reset-seed is passed.

usage() {
  cat <<'EOF'
Usage: ./scripts/start-local.sh [--build] [--reset-seed] [--no-open]

Options:
  --build       Rebuild Docker images before starting (use after git pull).
  --reset-seed  Reset the database and load fresh demo seed data (destructive).
  --no-open     Do not open https://localhost in the browser automatically.
  -h, --help    Show this help message.
EOF
}

build=false
reset_seed=false
open_browser=true

for arg in "$@"; do
  case "$arg" in
    --build) build=true ;;
    --reset-seed) reset_seed=true ;;
    --no-open) open_browser=false ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      printf 'Unknown option: %s\n' "$arg" >&2
      usage >&2
      exit 2
      ;;
  esac
done

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$repo_root"

if [ ! -f .env ]; then
  printf 'Missing .env file. Copy .env.example to .env and fill in the required values first.\n' >&2
  exit 1
fi

wait_for_docker() {
  local tries=45
  local i
  for ((i = 1; i <= tries; i++)); do
    if docker info >/dev/null 2>&1; then
      return 0
    fi
    sleep 2
  done
  return 1
}

if ! docker info >/dev/null 2>&1; then
  printf 'Docker engine is not running; attempting to start Docker Desktop...\n'
  if [ -x "/c/Program Files/Docker/Docker/Docker Desktop.exe" ]; then
    powershell.exe -NoProfile -Command 'Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"' >/dev/null 2>&1 || true
  elif [ "$(uname -s)" = "Darwin" ]; then
    open -a Docker >/dev/null 2>&1 || true
  else
    printf 'Start Docker manually and run this script again.\n' >&2
    exit 1
  fi
  if ! wait_for_docker; then
    printf 'Docker engine did not become ready within 90 seconds.\n' >&2
    exit 1
  fi
fi

if [ "$build" = true ]; then
  printf 'Building and starting containers...\n'
  docker compose up -d --build
else
  printf 'Starting containers...\n'
  docker compose up -d
fi

if [ "$reset_seed" = true ]; then
  printf 'Resetting database and loading fresh seed data...\n'
  docker compose run --rm db-setup node dist/scripts/db-setup.js --reset --yes
  docker compose run --rm api npm run db:seed
  docker compose restart api
fi

site_address=$(sed -n 's/^[[:space:]]*SITE_ADDRESS=\(.*\)$/\1/p' .env | tail -n 1 | tr -d '\r')
site_address=${site_address:-localhost}
url="https://${site_address}"

printf 'Waiting for %s/api/health...\n' "$url"
healthy=false
for ((i = 1; i <= 30; i++)); do
  if curl -skf "${url}/api/health" >/dev/null 2>&1; then
    healthy=true
    break
  fi
  sleep 1
done

if [ "$healthy" != true ]; then
  printf 'Warning: %s/api/health did not respond within 30s. Check: docker compose ps -a\n' "$url" >&2
  exit 1
fi

printf 'LMS is ready at %s\n' "$url"

if [ "$open_browser" = true ]; then
  if command -v cmd.exe >/dev/null 2>&1; then
    cmd.exe /c start "" "$url" >/dev/null 2>&1 || true
  elif command -v open >/dev/null 2>&1; then
    open "$url" >/dev/null 2>&1 || true
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$url" >/dev/null 2>&1 || true
  fi
fi

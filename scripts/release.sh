#!/usr/bin/env bash
# Test, build, deploy to production, push, then check the live site.
# Pending migrations stop the release unless you pass --migrate.
set -euo pipefail
cd "$(dirname "$0")/.."

url=https://grow.karwande.workers.dev
export WRANGLER_HIDE_BANNER=true

fail() { echo "release: $*" >&2; exit 1; }
wrangler() { pnpm --filter @grow/api exec wrangler "$@"; }

migrate=false
case "${1-}" in
  "") ;;
  --migrate) migrate=true ;;
  *) fail "unknown option $1. Usage: pnpm release [--migrate]" ;;
esac

[ -z "$(git status --porcelain)" ] || fail "commit or stash your changes first"
branch=$(git symbolic-ref --short HEAD) || fail "check out a branch first"
git fetch --quiet origin
if git rev-parse --verify --quiet "origin/$branch" >/dev/null; then
  git merge-base --is-ancestor "origin/$branch" HEAD || fail "origin/$branch has commits you don't have, pull first"
fi

pnpm test
pnpm typecheck
pnpm build

pending=$(wrangler d1 migrations list DB --remote)
if [[ $pending != *"No migrations to apply"* ]]; then
  echo "$pending"
  $migrate || fail "review these migrations, then run: pnpm release --migrate"
  wrangler d1 migrations apply DB --remote
fi

wrangler deploy
git push --set-upstream origin "$branch"

# New files can take about a minute to spread.
echo "Checking $url"
for _ in {1..24}; do
  if curl -fsS --max-time 10 "$url/" | cmp -s - apps/web/dist/index.html; then
    status=$(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' "$url/v1/tree") || fail "the API did not answer"
    [ "$status" = 401 ] || fail "/v1/tree without a token returned $status, expected 401"
    echo "Released $(git rev-parse --short HEAD)"
    exit 0
  fi
  sleep 5
done
fail "deployed and pushed, but the live page doesn't match this build after 2 minutes"

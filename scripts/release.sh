#!/usr/bin/env bash
# Test, build, rehearse on staging, deploy to production, push, then check the live site.
# Pending migrations stop the release unless you pass --migrate.
set -euo pipefail
cd "$(dirname "$0")/.."

live=https://grow.karwande.workers.dev
staging=https://grow-staging.karwande.workers.dev
staging_tokens=apps/api/.dev.vars.staging
export WRANGLER_HIDE_BANNER=true

fail() { echo "release: $*" >&2; exit 1; }
wrangler() { pnpm --filter @grow/api exec wrangler "$@"; }

# Waits until a site serves this build. New files can take about a minute to spread.
check_page() {
  echo "Checking $1"
  for _ in {1..24}; do
    if curl -fsS --max-time 10 "$1/" | cmp -s - apps/web/dist/index.html; then
      status=$(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' "$1/v1/tree") || fail "the API at $1 did not answer"
      [ "$status" = 401 ] || fail "$1/v1/tree without a token returned $status, expected 401"
      return
    fi
    sleep 5
  done
  fail "deployed, but $1 doesn't match this build after 2 minutes"
}

# Reads through the new code and database. The token goes in through a pipe, so it never shows in the process list.
check_staging_data() {
  local token path status today
  token=$(sed -n 's/^WRITE_TOKEN=//p' "$staging_tokens")
  today=$(date -u +%F)
  for path in tree settings progress forest people "history?from=2026-01-01&to=$today"; do
    status=$(curl -sS --max-time 20 -o /dev/null -w '%{http_code}' -K - "$staging/v1/$path" <<<"header = \"Authorization: Bearer $token\"") || fail "staging did not answer /v1/$path"
    [ "$status" = 200 ] || fail "staging returned $status for /v1/$path. Nothing was deployed to production"
  done
}

migrate=false
case "${1-}" in
  "") ;;
  --migrate) migrate=true ;;
  *) fail "unknown option $1. Usage: pnpm release [--migrate]" ;;
esac

[ -z "$(git status --porcelain)" ] || fail "commit or stash your changes first"
[ -f "$staging_tokens" ] || fail "$staging_tokens is missing. See Staging in docs/deploy.md"
branch=$(git symbolic-ref --short HEAD) || fail "check out a branch first"
git fetch --quiet origin
if git rev-parse --verify --quiet "origin/$branch" >/dev/null; then
  git merge-base --is-ancestor "origin/$branch" HEAD || fail "origin/$branch has commits you don't have, pull first"
fi

pnpm test
pnpm typecheck
pnpm build

# Staging holds only made-up data, so its migrations run without asking.
wrangler d1 migrations apply DB --env staging --remote </dev/null
wrangler deploy --env staging --secrets-file .dev.vars.staging
check_page "$staging"
check_staging_data

# --env "" means production.
pending=$(wrangler d1 migrations list DB --env "" --remote)
if [[ $pending != *"No migrations to apply"* ]]; then
  echo "$pending"
  $migrate || fail "review these migrations, then run: pnpm release --migrate"
  wrangler d1 migrations apply DB --env "" --remote
fi

wrangler deploy --env ""
git push --set-upstream origin "$branch"

check_page "$live"
echo "Released $(git rev-parse --short HEAD)"

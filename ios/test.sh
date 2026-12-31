#!/usr/bin/env bash
# Runs the app in a simulator against a throwaway local server. Run `pnpm build` first.
# Usage: ios/test.sh [device type]
set -euo pipefail
cd "$(dirname "$0")"
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
export WRANGLER_HIDE_BANNER=true CI=1

data=$(mktemp -d)
# A new simulator each time, because Health data outlives the app that added it.
phone=$(xcrun simctl create "Grow test" "${1:-iPhone 17}")
token="test-$(uuidgen)"
api=http://localhost:8798
wrangler() { pnpm --silent --dir ../apps/api exec wrangler "$@"; }

wrangler d1 migrations apply DB --local --persist-to "$data" >/dev/null
wrangler dev --port 8798 --persist-to "$data" --var "WRITE_TOKEN:$token" --var "READ_TOKEN:$token-read" >"$data/server.log" 2>&1 &
server=$!
trap 'xcrun simctl delete $phone; pkill -P $server 2>/dev/null; kill $server 2>/dev/null; rm -rf "$data"' EXIT
curl -sS --retry 30 --retry-delay 1 --retry-connrefused -o /dev/null "$api/v1/tree"

curl -fsS -o /dev/null -X PUT "$api/v1/settings" -H "Authorization: Bearer $token" -d '{
  "tree":"oak","season":"home","calorieTarget":null,"calorieTolerancePct":10,"weeklyWorkoutTarget":3,"minWorkoutMinutes":20,
  "leafGoal":"steps","goalWeightKg":null,"units":"lb","weekStartsOn":1,"timezone":"America/Los_Angeles"}'

TEST_RUNNER_GROW_TOKEN=$token xcodebuild test -project Grow.xcodeproj -scheme Grow \
  -destination "platform=iOS Simulator,id=$phone" -derivedDataPath build -quiet

echo "The server received:"
curl -fsS "$api/v1/tree" -H "Authorization: Bearer $token"

#!/usr/bin/env bash
# Runs the app in four simulators, one per test, against a throwaway local server. Run `pnpm build` first.
# Usage: ios/test.sh [device type]
# Set KEEP to a folder to keep the logs and screenshots.
set -euo pipefail
cd "$(dirname "$0")"
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
export WRANGLER_HIDE_BANNER=true CI=1

data=$(mktemp -d)
# New simulators each time, because Health data outlives the app that added it.
phone1=$(xcrun simctl create "Grow test 1" "${1:-iPhone 17}")
phone2=$(xcrun simctl create "Grow test 2" "${1:-iPhone 17}")
phone3=$(xcrun simctl create "Grow test 3" "${1:-iPhone 17}")
phone4=$(xcrun simctl create "Grow test 4" "${1:-iPhone 17}")
token="test-$(uuidgen)"
api=http://localhost:8798
wrangler() { pnpm --silent --dir ../apps/api exec wrangler "$@"; }

wrangler d1 migrations apply DB --local --persist-to "$data" >/dev/null
wrangler dev --port 8798 --persist-to "$data" --var "WRITE_TOKEN:$token" --var "READ_TOKEN:$token-read" >"$data/server.log" 2>&1 &
server=$!
trap 'xcrun simctl delete $phone1 $phone2 $phone3 $phone4; pkill -P $server 2>/dev/null; kill $server 2>/dev/null; rm -rf "$data"' EXIT
curl -sS --retry 30 --retry-delay 1 --retry-connrefused -o /dev/null "$api/v1/tree"

settings='{
  "tree":"oak","season":"home","calorieTarget":null,"calorieTolerancePct":10,"weeklyWorkoutTarget":3,"minWorkoutMinutes":20,
  "leafGoal":"steps","goalWeightKg":null,"units":"lb","weekStartsOn":1,"timezone":"America/Los_Angeles"}'
curl -fsS -o /dev/null -X PUT "$api/v1/settings" -H "Authorization: Bearer $token" -d "$settings"

# The owner has to be in a forest to invite someone to it.
curl -fsS -X PUT "$api/v1/forest" -H "Authorization: Bearer $token" -d '{"id":1,"name":"Alex","sharing":"growth"}'
code=$(curl -fsS -X POST "$api/v1/invites" -H "Authorization: Bearer $token" -d '{"name":"Sam","forestId":1}' | sed 's/.*"code":"\([^"]*\)".*/\1/')

# Someone else for the notification test, because the other tests' workouts would grow the owner's tree first.
invite=$(curl -fsS -X POST "$api/v1/invites" -H "Authorization: Bearer $token" -d '{"name":"Robin","forestId":1}' | sed 's/.*"code":"\([^"]*\)".*/\1/')
friend=$(curl -fsS -X POST "$api/v1/join" -d "{\"code\":\"$invite\"}" | sed 's/.*"writeToken":"\([^"]*\)".*/\1/')
curl -fsS -o /dev/null -X PUT "$api/v1/settings" -H "Authorization: Bearer $friend" -d "$settings"

# Build once, then run the tests side by side.
xcodebuild build-for-testing -project Grow.xcodeproj -scheme Grow \
  -destination "platform=iOS Simulator,id=$phone1" -derivedDataPath build -quiet
tests=$(ls -t build/Build/Products/*.xctestrun | head -1)
run() {
  TEST_RUNNER_GROW_TOKEN=$token TEST_RUNNER_GROW_CODE=$code TEST_RUNNER_GROW_FRIEND=$friend xcodebuild test-without-building -xctestrun "$tests" \
    -destination "platform=iOS Simulator,id=$2" -resultBundlePath "$data/$1.xcresult" -only-testing:"UITests/HealthSyncTests/$1" \
    -test-timeouts-enabled YES -maximum-test-execution-time-allowance 180 \
    >"$data/$1.log" 2>&1 && echo "passed: $1" || { echo "FAILED: $1"; tail -40 "$data/$1.log"; return 1; }
}
run testAnInvitationJoins "$phone1" & first=$!
run testConnectingSyncsHealthData "$phone2" & second=$!
run testTheWidgetShowsTheTree "$phone3" & third=$!
run testAWorkoutWhileClosedSaysTheTreeGrew "$phone4" & fourth=$!
failed=0
wait $first || failed=1
wait $second || failed=1
wait $third || failed=1
wait $fourth || failed=1
[ -z "${KEEP-}" ] || cp -R "$data"/*.xcresult "$data"/*.log "$KEEP"
[ $failed = 0 ] || exit 1

echo "The server received:"
curl -fsS "$api/v1/tree" -H "Authorization: Bearer $token"

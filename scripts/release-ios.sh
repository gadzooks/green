#!/usr/bin/env bash
# Test and build the iPhone app, then upload it to TestFlight. Runs on a Mac with Xcode signed in.
# Web changes don't need this: `pnpm release` reaches the app by itself.
#   --check  Build and sign, but don't upload.
#   --again  Upload even if ios/ hasn't changed, because TestFlight builds expire after 90 days.
set -euo pipefail
cd "$(dirname "$0")/.."

fail() { echo "release:ios: $*" >&2; exit 1; }

upload=true
again=false
for option in "$@"; do
  case "$option" in
    --check) upload=false ;;
    --again) again=true ;;
    *) fail "unknown option $option. Usage: pnpm release:ios [--check] [--again]" ;;
  esac
done

[ "$(uname)" = Darwin ] || fail "this needs a Mac"
export DEVELOPER_DIR="${DEVELOPER_DIR:-/Applications/Xcode.app/Contents/Developer}"
[ -d "$DEVELOPER_DIR" ] || fail "can't find Xcode at $DEVELOPER_DIR"
team=$(sed -n 's/^[[:space:]]*DEVELOPMENT_TEAM[[:space:]]*=[[:space:]]*\([A-Z0-9]*\).*/\1/p' ios/Config/Local.xcconfig 2>/dev/null || true)
if [ -z "$team" ] || [ "$team" = ABCDE12345 ]; then fail "put your team ID in ios/Config/Local.xcconfig, see docs/iphone.md"; fi

if $upload; then
  [ -z "$(git status --porcelain)" ] || fail "commit or stash your changes first"
  git fetch --quiet --tags origin
  if git rev-parse --verify --quiet origin/master >/dev/null; then
    git merge-base --is-ancestor origin/master HEAD || fail "origin/master has commits you don't have, pull first"
  fi
  # Each upload leaves a tag, so it's clear what testers have.
  last=$(git describe --tags --match 'ios-*' --abbrev=0 2>/dev/null || true)
  if [ -n "$last" ] && ! $again && git diff --quiet "$last" HEAD -- ios; then
    fail "nothing in ios/ has changed since $last. For web changes, run pnpm release. To renew an expiring build, add --again"
  fi
fi

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

# UTC date and time, so each build number is higher than the last without a commit.
# 10# stops a time such as 0905 from being read as octal.
now=$(date -u +%y%m%d.%H%M)
build="${now%.*}.$((10#${now#*.}))"

swift test --quiet --package-path ios/GrowKit

echo "Building $build"
xcodebuild archive -quiet -project ios/Grow.xcodeproj -scheme Grow -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$work/Grow.xcarchive" \
  -allowProvisioningUpdates "CURRENT_PROJECT_VERSION=$build"

plist="$work/Grow.xcarchive/Products/Applications/Grow.app/Info.plist"
built=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' "$plist")
[ "$built" = "$build" ] || fail "the app says it is build $built, expected $build"
version=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$plist")

$upload && destination=upload || destination=export
# Without the last key, Xcode picks its own build number.
cat >"$work/options.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>method</key><string>app-store-connect</string>
	<key>destination</key><string>$destination</string>
	<key>signingStyle</key><string>automatic</string>
	<key>teamID</key><string>$team</string>
	<key>uploadSymbols</key><true/>
	<key>manageAppVersionAndBuildNumber</key><false/>
</dict>
</plist>
PLIST

xcodebuild -exportArchive -archivePath "$work/Grow.xcarchive" -exportOptionsPlist "$work/options.plist" \
  -exportPath "$work/export" -allowProvisioningUpdates \
  || fail "Xcode couldn't sign or upload the app. Check that Xcode > Settings > Accounts is signed in, and that App Store Connect has no agreement waiting"

if ! $upload; then
  echo "FitGrove $version ($build) builds and signs. Nothing was uploaded."
  exit 0
fi

git tag "ios-$build"
git push --quiet origin "ios-$build" || echo "Uploaded, but the tag wasn't pushed. Run: git push origin ios-$build" >&2
echo "Uploaded FitGrove $version ($build). Apple emails you when it's ready in TestFlight."
echo "Then add it to your external group: https://appstoreconnect.apple.com/apps"

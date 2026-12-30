#!/bin/sh
# Builds the watch face. Usage: GARMIN_KEY=/path/to/developer_key.der garmin/build.sh [--test]
set -eu
cd "$(dirname "$0")"
: "${GARMIN_KEY:?Set GARMIN_KEY to your developer key (.der)}"
[ -f resources/secrets/secrets.xml ] || { echo "Copy secrets.example.xml to resources/secrets/secrets.xml and fill it in"; exit 1; }
[ -f resources/generated/drawables.xml ] || { echo "Run pnpm art first"; exit 1; }
sdk=$(cat "$HOME/Library/Application Support/Garmin/ConnectIQ/current-sdk.cfg")
# Separate folders, so both can build at once.
if [ "${1:-}" = "--test" ]; then
  mkdir -p bin/test
  "$sdk/bin/monkeyc" -f monkey.jungle -d fr970 -y "$GARMIN_KEY" -o bin/test/grow.prg -w -l 3 -t
else
  mkdir -p bin/release
  "$sdk/bin/monkeyc" -f monkey.jungle -d fr970 -y "$GARMIN_KEY" -o bin/release/grow.prg -w -l 3 -r
fi

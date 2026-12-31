#!/usr/bin/env bash
# Usage: fixes-severe.sh OLD_DIR NEW_DIR
# Prints fixes=true if NEW_DIR has fewer high or critical vulnerabilities than OLD_DIR, and no new ones.
set -euo pipefail

severe() {
  local report
  # pnpm audit exits 1 when it finds anything, so judge it by its report instead.
  report=$(cd "$1" && pnpm audit --json) || true
  jq -er 'if .advisories then [.advisories[] | select(.severity == "high" or .severity == "critical") | .github_advisory_id] | unique | join("\n") else error("audit failed") end' <<<"$report"
}

old=$(severe "$1")
new=$(severe "$2")
added=$(comm -13 <(sort <<<"$old") <(sort <<<"$new") | sed '/^$/d')
if [ -z "$added" ] && [ "$old" != "$new" ]; then echo fixes=true; else echo fixes=false; fi

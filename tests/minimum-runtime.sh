#!/usr/bin/env bash
#
# Boots the oldest WordPress and PHP this plugin says it supports, then checks that the
# plugin activates, renders its block in a real post, works in the block editor, and logs
# no PHP errors.
#
# Usage: tests/minimum-runtime.sh <wordpress version> <php version>
# Set PLAYGROUND_CLI to use another copy of the Playground CLI. Needs npm ci and Chromium:
# npx playwright install chromium

set -euo pipefail

min_wp="${1:?Pass the WordPress version}"
min_php="${2:?Pass the PHP version}"

slug=trail-edits-article-changelog
page=/changelog-schema-demo/
markup='class="acl-schema">[{].*CorrectionComment'
front_script=build/view.js
editor_script=build/index.js

root="$(cd "$(dirname "$0")/.." && pwd)"
cli="${PLAYGROUND_CLI:-$root/node_modules/.bin/wp-playground-cli}"
port="${PORT:-9410}"
url="http://127.0.0.1:$port"
work="$(mktemp -d)"
mkdir "$work/log"
log="$work/log/debug.log"

# WordPress names the first release of a branch X.Y, not X.Y.0.
release="${min_wp%.0}"
[[ "$release" == *.* ]] || release="$min_wp"

# Reuse the end-to-end blueprint, which activates the plugin and adds the demo posts. Its
# preferredVersions would win over --wp and --php, so take that out. The welcome guide covers
# the editor on a first visit, so mark it as seen.
jq '
	del(.preferredVersions)
	| .steps += [ { step: "runPHP", code: "<?php require '\''/wordpress/wp-load.php'\''; update_user_meta( 1, '\''wp_persisted_preferences'\'', array( '\''core'\'' => array( '\''welcomeGuide'\'' => false ), '\''core/edit-post'\'' => array( '\''welcomeGuide'\'' => false ), '\''_modified'\'' => '\''2026-01-01T00:00:00.000Z'\'' ) ); error_log( '\''minimum-runtime: log is on'\'' );" } ]
' "$root/tests/e2e/fixtures/e2e-blueprint.json" > "$work/blueprint.json"

"$cli" server --port="$port" --login \
	--wp="https://wordpress.org/wordpress-$release.zip" \
	--php="$min_php" \
	--define-bool AUTOMATIC_UPDATER_DISABLED true \
	--define-bool WP_DEBUG true \
	--define-bool WP_DEBUG_DISPLAY false \
	--define WP_DEBUG_LOG /wordpress/minimum-log/debug.log \
	--mount-before-install="$work/log:/wordpress/minimum-log" \
	--mount-before-install="$root:/wordpress/wp-content/plugins/$slug" \
	--blueprint="$work/blueprint.json" > "$work/server.txt" 2>&1 &
server=$!
trap 'kill "$server" 2> /dev/null || true' EXIT

for _ in $(seq 1 180); do
	grep -q 'WordPress is running' "$work/server.txt" && break
	kill -0 "$server" 2> /dev/null || break
	sleep 1
done
if ! grep -q 'WordPress is running' "$work/server.txt"; then
	cat "$work/server.txt"
	[ ! -s "$log" ] || cat "$log"
	echo "::error::WordPress $release didn't start with $slug active"
	exit 1
fi

failed=0
# check <what should be true> <command that proves it>
check() {
	local label="$1"
	shift
	if "$@"; then
		echo "ok: $label"
	else
		echo "::error::Not true: $label"
		failed=1
	fi
}
visit() {
	curl -sS -L -b "$work/cookies" -c "$work/cookies" -D "$work/headers.txt" -o "$2" -w '%{http_code}' "$url$1" || true
}

front_status="$(visit "$page" "$work/front.html")"
running_php="$(sed -nE 's/^x-powered-by: PHP\/([0-9]+\.[0-9]+).*/\1/Ip' "$work/headers.txt" | tail -n 1)"
running_wp="$(sed -nE 's/.*<meta name="generator" content="WordPress ([^"]+)".*/\1/p' "$work/front.html" | head -n 1)"
editor_status="$(visit /wp-admin/post-new.php "$work/editor.html")"

echo "Running WordPress ${running_wp:-unknown} on PHP ${running_php:-unknown}; declared minimum WordPress $min_wp on PHP $min_php"
check "WordPress is exactly the declared minimum" [ "$running_wp" = "$release" ]
check "PHP is the declared minimum" [ "$running_php" = "$min_php" ]
check "$page answers 200 (got $front_status)" [ "$front_status" = 200 ]
check "The post prints the changelog as structured data" grep -qE -- "$markup" "$work/front.html"
check "The post loads $front_script" grep -qE "<script[^>]*/plugins/$slug/$front_script" "$work/front.html"
check "The block editor answers 200 (got $editor_status)" [ "$editor_status" = 200 ]
# WordPress leaves a script out, without an error, when it doesn't know one of the script's dependencies.
check "The block editor loads $editor_script" grep -qE "<script[^>]*/plugins/$slug/$editor_script" "$work/editor.html"
check "The block works in the editor and survives a save and a reload" node "$root/tests/minimum-editor.mjs" "$url"

# The blueprint writes one line, so an empty log means logging is broken, not that all is well.
check "The PHP error log is on" grep -qs 'minimum-runtime: log is on' "$log"
errors="$(grep -v 'minimum-runtime: log is on' "$log" 2> /dev/null || true)"
[ -z "$errors" ] || echo "$errors"
check "The PHP error log is clean" [ -z "$errors" ]

exit "$failed"

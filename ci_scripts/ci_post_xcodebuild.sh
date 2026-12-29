#!/bin/bash
# Verify the archived app identity before enabling any TestFlight distribution.
set -euo pipefail

if [[ "${CI_XCODEBUILD_ACTION:-}" != "archive" || "${CI_XCODEBUILD_EXIT_CODE:-1}" != "0" ]]; then
    exit 0
fi
: "${CI_ARCHIVE_PATH:?No archive path}"
: "${IAPS_EXPECTED_BUNDLE_ID:?No expected app identity}"
: "${CI_BUILD_NUMBER:?No build number}"

plist="$CI_ARCHIVE_PATH/Products/Applications/FreeAPS.app/Info.plist"
test -f "$plist"
bundle_id=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$plist")
build_number=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleVersion' "$plist")
if [[ "$bundle_id" != "$IAPS_EXPECTED_BUNDLE_ID" || "$build_number" != "$CI_BUILD_NUMBER" ]]; then
    echo "ERROR: Archived product identity or build number does not match the workflow." >&2
    exit 1
fi
echo "Archived app bundle identifier and build number verified."

#!/bin/bash
# Xcode Cloud only: reproduce the existing iAPS app identity without
# putting the developer team or personalized bundle identifier in Git.
set -euo pipefail

: "${CI_PRIMARY_REPOSITORY_PATH:?Missing Xcode Cloud repository path}"
: "${CI_TEAM_ID:?Missing Apple development team}"
: "${CI_BUNDLE_ID:?Missing Xcode Cloud product bundle identifier}"
: "${CI_BUILD_NUMBER:?Missing Xcode Cloud build number}"
: "${IAPS_EXPECTED_BUNDLE_ID:?Set IAPS_EXPECTED_BUNDLE_ID in the private workflow environment}"

if [[ ! "$CI_TEAM_ID" =~ ^[A-Z0-9]{10}$ ]] ||
   [[ ! "$CI_BUILD_NUMBER" =~ ^[1-9][0-9]*$ ]] ||
   [[ "$CI_BUNDLE_ID" != "$IAPS_EXPECTED_BUNDLE_ID" ]] ||
   [[ "$CI_BUNDLE_ID" != "ru.artpancreas.${CI_TEAM_ID}.FreeAPS" ]]; then
    echo "ERROR: Xcode Cloud product or signing team does not match the existing iAPS identity." >&2
    exit 1
fi

cd "$CI_PRIMARY_REPOSITORY_PATH"
test -f Config.xcconfig
test -d FreeAPS.xcworkspace
git submodule update --init --recursive
if git submodule status --recursive | grep -E '^[-+U]'; then
    echo "ERROR: A submodule did not resolve to its pinned commit." >&2
    exit 1
fi

umask 077
cat > ConfigOverride.xcconfig <<EOF
DEVELOPER_TEAM = $CI_TEAM_ID
BUNDLE_IDENTIFIER = $CI_BUNDLE_ID
APP_GROUP_ID = group.com.$CI_TEAM_ID.loopkit.LoopGroup
APP_BUILD_NUMBER = $CI_BUILD_NUMBER
EOF

echo "Xcode Cloud iAPS identity checked; signing is managed by Xcode Cloud."

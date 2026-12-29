#!/bin/bash
# Xcode Cloud only: reproduce the existing iAPS app identity without
# putting the developer team or personalized bundle identifier in Git.
set -euo pipefail

: "${CI_PRIMARY_REPOSITORY_PATH:?Missing Xcode Cloud repository path}"
: "${CI_TEAM_ID:?Missing Xcode Cloud team}"
: "${CI_BUNDLE_ID:?Missing Xcode Cloud product bundle identifier}"
: "${CI_BUILD_NUMBER:?Missing Xcode Cloud build number}"
: "${IAPS_EXPECTED_BUNDLE_ID:?Set IAPS_EXPECTED_BUNDLE_ID in the private workflow environment}"

if [[ "$CI_BUNDLE_ID" != "$IAPS_EXPECTED_BUNDLE_ID" ]] ||
   [[ ! "$IAPS_EXPECTED_BUNDLE_ID" =~ ^ru\.artpancreas\.([A-Z0-9]{10})\.FreeAPS$ ]]; then
    echo "ERROR: Xcode Cloud product does not match the existing iAPS identity." >&2
    exit 1
fi
# The iAPS bundle ID embeds the signing team. Xcode Cloud may expose an
# App Store Connect team UUID in CI_TEAM_ID instead of the signing team code.
signing_team="${BASH_REMATCH[1]}"
if [[ "$CI_TEAM_ID" != "$signing_team" ]] &&
   [[ ! "$CI_TEAM_ID" =~ ^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$ ]]; then
    echo "ERROR: Xcode Cloud team does not match the expected signing team." >&2
    exit 1
fi
if [[ ! "$CI_BUILD_NUMBER" =~ ^[1-9][0-9]*$ ]]; then
    echo "ERROR: Invalid Xcode Cloud build number." >&2
    exit 1
fi

cd "$CI_PRIMARY_REPOSITORY_PATH"
test -f Config.xcconfig
test -d FreeAPS.xcworkspace
git submodule update --init --recursive
submodule_status=$(git submodule status --recursive)
if grep -qE '^[-+U]' <<< "$submodule_status"; then
    echo "ERROR: A submodule did not resolve to its pinned commit." >&2
    exit 1
fi

umask 077
cat > ConfigOverride.xcconfig <<EOF
DEVELOPER_TEAM = $signing_team
BUNDLE_IDENTIFIER = $CI_BUNDLE_ID
APP_GROUP_ID = group.com.$signing_team.loopkit.LoopGroup
APP_BUILD_NUMBER = $CI_BUILD_NUMBER
EOF

echo "Xcode Cloud product identity checked; using the signing team embedded in the expected iAPS bundle ID."

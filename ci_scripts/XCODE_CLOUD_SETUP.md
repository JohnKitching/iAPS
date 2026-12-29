# Xcode Cloud pilot

This branch retains the source and submodule pins of alpha-rebuild-20261229, with two CI-only scripts.
It does not change the existing GitHub Actions setup or iAPS logic.

- Open FreeAPS.xcworkspace locally and select FreeAPSWorkspace.
- In Xcode's main FreeAPS target, set the exact existing App Store Connect bundle ID and select the existing Apple Developer team. Do not commit personalized settings to this public repository.
- Select the existing App Store Connect app record, set IAPS_EXPECTED_BUNDLE_ID in the private workflow environment to the existing iOS bundle ID, and use the FreeAPSWorkspace archive action.
- Restrict automatic starts to this branch. The Archive action compiles the app, so a separate Build action is not needed.
- Before enabling TestFlight distribution, verify the app's signed application identifier, signing team, app group and required device/HealthKit entitlements against the existing installation.
- Set the next Xcode Cloud build number above the latest existing TestFlight build for the same app version; avoid duplicate numbering if reverting to GitHub Actions.
- Use TestFlight Internal Testing Only and the intended internal tester group. Keep automatic installation disabled on test devices.
- Keep the existing GitHub pipeline and app installation unchanged as a fallback.

The post-clone script checks that the Xcode Cloud product identifier exactly matches the private expected identifier. It derives the iAPS signing team from that identifier, because Xcode Cloud may expose an App Store Connect team UUID rather than a short signing-team code in CI_TEAM_ID. It checks pinned submodules and writes the ignored ConfigOverride.xcconfig only in the temporary cloud checkout. The post-build script validates the archived iOS app's bundle ID and build number. An archive or TestFlight upload does not establish that physical pump/CGM state will restore correctly; test that separately before relying on any new alpha build.

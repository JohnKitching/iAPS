# Xcode Cloud pilot

This branch retains the source and submodule pins of alpha-rebuild-20261229, with two CI-only scripts.
It does not change the existing GitHub Actions setup or iAPS logic.

- Open FreeAPS.xcworkspace locally and select FreeAPSWorkspace.
- In Xcode's main FreeAPS target, set the exact existing App Store Connect bundle ID and select the existing Apple Developer team. Do not commit personalized settings to this public repository.
- For the first workflow, select the existing app record, set IAPS_EXPECTED_BUNDLE_ID in the private workflow environment to the existing iOS bundle ID, use the FreeAPSWorkspace archive action, and restrict builds to this branch.
- Do not enable automatic TestFlight distribution until the first archive and its signing entitlements have been checked. Confirm the next cloud build number is above the latest existing TestFlight build for the same app version.
- Keep the existing GitHub pipeline and app installation unchanged.

The post-clone script requires the selected product identifier to match both the workflow's expected identifier and the standard iAPS identifier for the selected developer team. It checks pinned submodules and writes the ignored ConfigOverride.xcconfig only in the temporary cloud checkout. The post-build script validates the archived iOS app's bundle ID and build number. Signed entitlements and physical pump/CGM state restoration still require verification before use.

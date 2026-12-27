# Automatic iAPS alpha builds

The **5. Automatic alpha updates** workflow checks [upstream alpha](https://github.com/Artificial-Pancreas/iAPS/tree/alpha) at 23 minutes past each hour. GitHub may delay scheduled runs. It merges new upstream alpha commits into [alpha-testing](https://github.com/JohnKitching/iAPS/tree/alpha-testing) and requests the official **4. Build iAPS** TestFlight workflow there. Leave `main` as the default branch for automation. This controller leaves `dev` and the separate `alpha` branch alone.

The [initial integration](https://github.com/JohnKitching/iAPS/commit/240846cc0f26891044d053c2bd8f35c55bd9b6c7) combines the build 25 stack (statistics, reports, Swift Oref and Boost at `0345a0006283d40831bd4ec7192c35ee56330c45`) and [Watch #2209](https://github.com/Artificial-Pancreas/iAPS/pull/2209) at `f7307fbfb8861a73aa8d54d405a90f466ddab389`. The [Home compatibility fix](https://github.com/JohnKitching/iAPS/commit/5283c97e298ed19048e86c946f229dc361f60310) uses the Watch row setting on the fixed-height header. These are experimental revisions. The Watch complication uses the same Statistics bands as Live Activity. Changes to open PRs and additional PRs require separate review. Changes already merged into upstream alpha come through automatically.

If a merge conflicts or upstream history is rewritten, the check fails before pushing or building. Review the Actions log. To approve a new integration, review the combined branch, update both initial commit constants in the check and its tests, and the ancestry check in the workflow. Do not force-push to `alpha-testing`.

The controller skips active builds and refreshes successful builds after 60 days. When a dispatched alpha-testing build fails or times out before its TestFlight upload, the controller requests another attempt of the failed jobs and their dependants as soon as GitHub reports the failure. It allows three attempts per run, including the original and any manual retries. The scheduled check also catches missed completion events. Quick retries skip cancelled runs, outdated builds and possible uploads. The existing fallback can request a fresh build after 24 hours without success, measured from the last attempt. Skipped push jobs do not count as uploads. Run `node .github/scripts/test-alpha.cjs` to test the controller.

## One-time setup

Follow the [official iAPS TestFlight instructions](https://github.com/Artificial-Pancreas/iAPS/blob/main/fastlane/testflight.md).

1. Have an active paid Apple Developer membership.
2. Create a private, empty `JohnKitching/Match-Secrets` repository (or reuse it
   if it already exists). Signing files must not be stored in a public repository.
3. Create an App Store Connect API key as described in those instructions.
4. Add these six **repository secrets** under this repository's Settings →
   Secrets and variables → Actions. Enter values directly into GitHub Secrets.

| Secret | Value |
| --- | --- |
| `TEAMID` | Your Apple Developer team ID |
| `FASTLANE_KEY_ID` | App Store Connect API key ID |
| `FASTLANE_ISSUER_ID` | App Store Connect API issuer ID |
| `FASTLANE_KEY` | Complete downloaded `.p8` private key text |
| `GH_PAT` | GitHub token with access to this repository and private Match-Secrets. The classic token needs `repo` and `workflow` scopes |
| `MATCH_PASSWORD` | Strong encryption password for Match signing files. Use its existing password if reusing Match-Secrets |

5. Keep `AUTO_BUILD_BRANCHES` unset. This controller explicitly requests builds,
   as push builds would create duplicates. Keep `SCHEDULED_SYNC` unset because
   this controller synchronises the intended commit before building.
6. Leave `SKIP_TESTFLIGHT_UPLOAD` unset or `false` to allow uploads.
7. Run **1. Validate Secrets** with branch **alpha-testing**, followed by
   **2. Add Identifiers** with branch **alpha-testing**.
8. In the Apple Developer portal, assign the Loop App Group to the iAPS app and
   Watch identifiers, including the widget ending in `.watchkitapp.widget`, as described in the official instructions. Existing Xcode
   signing does not guarantee that the distribution profiles have these assignments.
9. Create the iAPS app record in App Store Connect using the matching bundle ID,
   then add yourself to its TestFlight internal testing group with automatic
   build distribution enabled. Keep your existing bundle ID if it is a custom one and
   configure the optional `APP_IDENTIFIER` repository secret accordingly.
10. Run **5. Automatic alpha updates** on **main**. Follow the separate
    **4. Build iAPS** run through its TestFlight upload and Apple's processing.

The controller waits without starting builds while any of the six secrets is
missing. Its Actions summary lists missing secret names without exposing values.
It also waits while `SKIP_TESTFLIGHT_UPLOAD=true`.

The upstream certificate workflow can revoke all distribution certificates when
`ENABLE_NUKE_CERTS=true` or `FORCE_NUKE_CERTS=true`. Leave both unset. The controller stops if either is enabled.
If certificate renewal later fails, inspect the logs before enabling revocation,
especially when other apps share your Apple Developer account.

## Manual controls

- **5. Automatic alpha updates → Run workflow → main** checks now and can retry
  a failed build immediately. Tick **force** to rebuild unchanged code too.
- **4. Build iAPS → Run workflow → alpha-testing** builds the current combined branch.
- Disable **5. Automatic alpha updates** in Actions to pause future automatic checks.
- To choose when new builds install, turn off iAPS automatic updates in TestFlight.

Uploading a build is separate from installing it. Verify the first successful
build is visible to your TestFlight account before relying on the automation.

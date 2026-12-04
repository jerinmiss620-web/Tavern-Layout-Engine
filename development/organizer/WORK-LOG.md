# Organizer Workspace Recovery Log

Repository: `jerinmiss620-web/Tavern-Layout-Engine`  
Branch: `feat/organizer-workspace-module-20261204`  
PR: [#120](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/pull/120) — Draft  
Base: `main@86bb2e7eb44c7ca47a993ff76bd72853dce159fa`  
Inspected head: `65767646e13be0975d873d228f9faf2634623abb`  
Current comparison: 22 commits ahead, 0 behind.

## Device and artifact state

- ST and TT have both already received Test Core `v0.3.374` through Test Loader `0.3.8`.
- User-reported runtime: 13 modules running; `organizer.resources@1.3.1` and `organizer@1.0.0` present; clicking Organizer does not open the workspace in either host.
- The immutable `v0.3.374` artifact was built before the later Organizer click-interception commits. Do not treat it as containing the current branch fix and do not overwrite it.
- The next candidate should be a new immutable artifact (expected `v0.3.375`, after checking the release manifest/version). Stable Core `0.3.369`, Stable Loader `0.3.9`, Test Loader `0.3.8`, and Permanent Bootstrap `1.0.6` remain outside this change.

## CI evidence recovered

Latest branch head `65767646e13be0975d873d228f9faf2634623abb`:
- Push run [47396935060](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47396935060): failed.
- PR run [47396943703](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47396943703): failed.
- Only failed step: `Organizer workspace Chromium interaction regression`.
- Exact assertion: `tests/organizer-browser.mjs:154`; expected `aria-pressed="true"`, actual `"false"` after clicking Find/Replace.
- `npm test` completed with 35/35 passing in the latest job. The earlier full-source/update simulation step also passed. Later release/manifest checks were skipped because the browser regression stopped the job.
- The historical pass on `2a718f6` is not a pass for the current head.

### Ten recent Push runs classified

| Run | Commit | Failure evidence | Classification |
|---|---|---|---|
| 47390948955 | `456aad6c` | line 99, toggle visibility false | Fixture visibility assertion |
| 47391368159 | `f8dc3a10` | line 265, 30s wait for retry notice | Retry-path harness timeout |
| 47392408339 | `0a7bd162` | line 268, 30s wait for retry notice | Retry-path harness timeout |
| 47392735907 | `cb081fe6` | line 269, 30s wait for retry notice | Retry-path harness timeout |
| 47393025682 | `94778f3a` | line 269, 30s wait for retry notice | Retry-path harness timeout |
| 47393361700 | `4591be20` | line 271, 30s wait for retry notice | Retry-path harness timeout |
| 47395704317 | `f922b5ca` | line 271, 30s wait for retry notice | Retry-path harness timeout |
| 47396091856 | `333c85dc` | line 118, `undefined !== 0` | Missing test-harness getter |
| 47396499151 | `a325538e` | line 154, `false !== true` | Find/Replace click blocked |
| 47396935060 | `65767646` | line 154, `false !== true` | Same Find/Replace click blocked |

The six retry-path timeouts are repeated failures of the same browser-harness wait, not six separately established product defects. The old failures are preserved here so they do not need to be rediscovered.

## Current root cause

The current line-154 failure is caused by the test fixture, not by the Resources module's view-switch state logic:

1. The Organizer panel is appended under `#tle-organizer-entry`, which is under `#top-settings-holder`.
2. The fixture attached a capture listener to `#top-settings-holder` and unconditionally called `stopPropagation()` for every click in that subtree.
3. That synthetic listener swallowed Find/Replace tab clicks before the target button's `quickButton` listener could invoke `switchOrganizerView()`.
4. `switchOrganizerView()` itself correctly sets `resourceTab`, `chatFilesTab`, and `findReplaceTab` `aria-pressed` values when called.

## Correction in this checkpoint

- Register the test's `handleOrganizerNavigationClick` on `window` capture, matching production Core ordering.
- Simulate host interception only for the Organizer drawer toggle and its label, not for every descendant control.
- Keep the existing Find/Replace `aria-pressed` assertion: it verifies that panel controls remain interactive after the drawer opens.

This is a test-fixture correction. It is not yet CI-verified and is not proof of real ST/TT acceptance.

## Next actions

1. Run the corrected Organizer browser regression and full PR CI once; do not replay each historical failed run.
2. If CI passes, build and remotely verify the next immutable Test Core candidate (expected `v0.3.375`); never overwrite `v0.3.374`.
3. Install that new candidate in ST and TT and verify Organizer opening, Resources/Chats/Find-Replace switching, grouping, backup/restore, background-image management, chat-file management, and responsive layout.
4. Keep PR #120 Draft until explicit ST and TT acceptance. Only then merge; afterward rebase PR #123 and add the parent-module focused-test mapping.

## Boundaries

- Keep `feat/organizer-workspace-module-20261204` as the only active delivery branch.
- Do not mix or cherry-pick `feat/organizer-workspace-extraction-20261204`.
- Do not modify Stable Core, Stable Loader, Test Loader, or Permanent Bootstrap 1.0.6 for this task.
- Do not merge PR #120 or promote Organizer modules to Stable before explicit ST/TT acceptance.

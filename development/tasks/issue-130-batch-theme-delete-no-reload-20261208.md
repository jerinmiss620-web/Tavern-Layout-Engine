# Issue #130 — Organizer theme deletion without Tavern reload

**Status:** source fix and automated regression PASS; Test package publication and real ST/TT host acceptance intentionally pending  
**Branch:** `rebuild/issue-130-organizer-theme-delete-no-reload-20261208`  
**Base:** `rebuild/tle-runtime-20261206`  
**Related work:** Core API v3 UI restoration PR #125 remains separate and is not modified by this task.

## Verified root cause

1. `resource-workspace.js` loaded the active theme with `active: true`, but did not set `isCurrent: true`. The resource renderer disables deletion only for `disabled` and `isCurrent`, so the active theme could still be selected.
2. `deleteThemes()` handled deletion of the active theme by selecting a fallback option and dispatching the native theme selector `change` event. In ST/TT this native theme-change path can reload the Tavern page.
3. The old unit test explicitly expected that native `change` event and did not model the host reload side effect. It therefore certified the dangerous behavior instead of detecting it.

## Implemented correction

- Mark the active theme as `isCurrent` in the Organizer resource snapshot. Keep it visible, show `正在使用 · 请先切换后删除`, and disable its checkbox.
- Re-read the active theme immediately before each destructive request. If the selected entry is currently active, skip it and increment `activeSkipped`.
- Do not dispatch a native theme selector `change` event and do not reset/save the native theme preference as a side effect of deletion.
- Delete inactive themes through the existing native endpoint, remove their option without firing `change`, then refresh the resource catalog in place.
- Report clearly when the active theme was skipped.

## Regression coverage added

- Active theme direct deletion is skipped without API request, native change event, settings mutation, or page reload.
- Batch deletion skips the active theme while deleting inactive selected themes.
- Partial failure remains accurately reported while preserving the active theme.
- Organizer UI shows the active theme as non-selectable.
- Cancelling a batch delete makes no request and changes no theme state.
- Deleting an inactive theme refreshes the Organizer list in place and does not fire the host theme-change event.

## Additional binding-group requirements from Issue #130

When the virtual groups `已绑定壁纸` and `已绑定脚本` are available:
- Deletion from either group must use the same theme deletion path.
- Deleting a theme must not delete its associated wallpaper or Tavern Helper script files.
- Wallpaper binding mappings remain owned by the third-party theme-wallpaper script; TLE must not rewrite or delete those mappings.
- TLE-owned theme-to-script mappings may be removed only with shared-reference, original-state, and manual-override safeguards.
- Cover single delete, batch delete, cancel, and partial failure from both virtual groups.

These binding requirements are not claimed complete by this patch.

## Release and architecture boundaries

- Permanent Bootstrap `1.0.6` remains frozen.
- Stable Core `0.3.369`, Stable Loader `0.3.9`, and Stable pointers remain unchanged.
- No Stable promotion.
- This issue is tracked independently from PR #125. The PR base is the current Core API v3 branch so the diff remains limited to Issue #130.
- GitHub CI is not ST/TT host acceptance; real ST and TT verification remains a separate final gate.

## Latest regression extension

Commit `92d99257c51e2fa7594e11b42b455a4386dba6ee` adds a race-condition test where the active theme changes during batch deletion. The newly active theme is rechecked and skipped before its destructive request. The test asserts no native theme-change event and no Tavern reload.

All latest PR/push incremental and release-regression runs passed:
- PR incremental: `47953405888`
- PR release regression: `47953405916`
- Push incremental: `47953395766`
- Push release regression: `47953395845`

The guarded Test release run `47953395709` was intentionally skipped. No Test artifact was published.

## Next step

Keep PR #140 Draft until PR #125 completes the Stable 0.3.369 visual-parity gate. Do not publish a Test candidate or ask for ST/TT acceptance before that gate. Then bump Organizer to 1.0.15 through the guarded Test release pipeline and verify the exact same feed in ST and TT. Do not close Issue #130 before host acceptance and the virtual-group deletion requirements are covered.


## Independent package publication boundary

Organizer is an independently managed Runtime package. Its entrypoint is `runtime/features/organizer/entry.js`, which imports `runtime/features/organizer/index.js`. The Core bundle `development/organizer/TLE.js` is not expected to contain `deleteThemes`.

The current Test feed still pins Organizer `1.0.14` to immutable source commit `557494a27761c9737c92382eae3268ce733b6804`. The source fix will not reach ST/TT until a new immutable Organizer package is built and the Test Runtime feed is advanced.

A top-level regression now builds the Organizer package through `buildRuntimeArtifacts({ write: false })` and checks the actual bundled output for:
- `activeSkipped` and the active-theme `isCurrent` guard
- the explicit active-theme status label
- absence of the native theme-change dispatch

Do not overwrite the immutable `1.0.14` artifact. When the complete UI restoration is ready for its acceptance gate, bump Organizer to `1.0.16` and use the guarded Test release pipeline with the next Test Core version. No Test/Stable release has been triggered by this task.


### Package build test detail

The independent Organizer package build test verifies the bundled `activeSkipped` and `isCurrent` guards and confirms the native theme-change dispatch is absent. Esbuild's default ASCII output escapes non-ASCII UI text, so the exact Chinese status label is asserted against the source module rather than searched as literal UTF-8 in the generated bundle.


## Latest automated verification — 2026-12-08

All four latest runs passed:
- PR incremental: `47947453326`
- PR release regression: `47947453274`
- Push incremental: `47947445747`
- Push release regression: `47947445760`

This includes the focused Organizer Runtime tests, the full Core entry-cutover regression, the independent Organizer package build assertion, clean-clone checkpoint resume, Test Loader compatibility checks, and release publication guards.

## Current Test delivery state

No new Test candidate was published. The shared Test Runtime feed remains at Core `0.3.411`, Organizer `1.0.14`, pinned to immutable source commit `557494a27761c9737c92382eae3268ce733b6804`. That old artifact does not contain this fix.

Do not overwrite or repin `1.0.14`. When the complete UI restoration is ready for acceptance, bump Organizer to `1.0.16`, publish the next guarded Test candidate, and verify the same remote feed in ST and TT. Until then PR #140 stays Draft and Issue #130 stays open.


## Virtual binding group invariants

The virtual groups `已绑定壁纸` and `已绑定脚本` are not implemented on this branch yet; their deletion tests remain pending until the groups and providers exist.

- Wallpaper binding is owned by the third-party script in global variable `squirrel_theme_bg_bindings`, mapping theme names to pipe-separated wallpaper filenames. TLE may read it for display but must not rewrite/delete it. Deleting a theme must not delete wallpaper files.
- Script binding is TLE-owned and maps themes to global Tavern Helper scripts. Theme changes may enable associated scripts, but must preserve original enabled state, shared references and manual overrides; only restore scripts TLE itself auto-enabled. Missing scripts are warnings, not automatic file removal.
- Deleting a theme must never delete a bound script file. Remove only the TLE-owned theme mapping when shared-reference and state safeguards allow it.
- Cover single delete, batch delete, cancel and partial failure from both virtual groups once implemented.


## Package version allocation — 2026-12-08

PR #125's UI-parity candidate Test Core 0.3.412 consumes Organizer 1.0.15. This package does not include the Issue #130 theme-deletion correction. After PR #125 publishes, rebase this branch on its updated head and use Organizer 1.0.16 for the Issue #130 fix. Never overwrite or repurpose the immutable 1.0.15 artifact.

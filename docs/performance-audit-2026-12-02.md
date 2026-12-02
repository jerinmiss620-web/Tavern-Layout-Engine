# TLE Runtime Performance Audit — 2026-12-02

## Scope and confidence

- Repository baseline: `main@247408df2faaa767f919ac7bfa2e28cca2eb9bb1`.
- Reviewed the Core runtime, Module Kernel/Loader, and the principal feature modules: Session Shortcuts, Session Floor, Session Mask, Session Companion, Gallery Home, Chat Fade, Chat Scroll Bottom, Organizer Content, and HD Avatar.
- This is a **static source audit**, not a device benchmark. The findings below identify work that can be triggered frequently or scales with chat/DOM size; they do not claim a measured frame-rate or CPU regression on the user's machine.
- Test Core v0.3.356 applies two low-risk Core cleanups: the theme/info observer no longer subscribes to character-data changes, and the Advanced Formatting one-shot observer is disconnected after successful initialization. This is a Test-only change; Stable Core, manifests, Loader and Bootstrap remain unchanged.

## Executive summary

The main performance risk is not the Module Kernel or Module Loader. The reviewed Kernel/Loader contain no MutationObserver or `setInterval` loops. The risk is concentrated in **broad DOM observation and repeated full-scope scans**:

1. Several Core observers subscribe to `document.body` with `subtree: true`; some also observe `characterData` or broad class/style attributes. Chat rendering can therefore wake observers whose actual work is unrelated to chat.
2. HD Avatar performs a full-document avatar query after relevant mutations instead of processing only newly added/changed avatar nodes.
3. Mask Hero, while an effect is actively applied, reprocesses the entire chat on each observed chat mutation.
4. Session Shortcuts keeps a body-subtree child-list observer alive even when the user's shortcut configuration is off.
5. Hidden Floor Guard performs a whole-chat verification after new-message structure changes. It is throttled and scoped to `#chat`, so it is lower priority than the body-wide observers.

The Core source has **24 MutationObserver construction sites**. This is a count of code sites, not 24 observers necessarily running at once: many are temporary, panel-scoped, or feature-gated. Across the reviewed Core and module sources, no `setInterval` calls were found. Most timers are bounded waits or debounce timers rather than permanent polling.

## Findings

### P1 — Core has overlapping body-wide observers

**Files:** `development/organizer/TLE.js`

The following persistent observers overlap on the host document:

- Main layout observer: body child-list + subtree. It flattens all added/removed nodes before checking whether any structural selector changed.
- Chat-shortcut observer: body child-list + subtree, plus class/style/hidden/aria-hidden attribute changes.
- Theme/info observer: body child-list + subtree, `characterData: true`, and class/open/style attributes.
- Reasoning-format observer: another body child-list + subtree observer. It scans mutation nodes for `#reasoning_select`, but then queries the document for `#reasoning_select` on every callback, even when the mutation was unrelated.
- Global Search observer: created during Core initialization and kept until Core teardown; it watches body child-list + subtree + characterData even while the search panel is closed. Its heavier refresh path is gated by `globalSearchOpen`, but the observer callback still receives unrelated mutations.

The theme/info observer does not have a character-data-specific branch. Its current `characterData: true` option therefore causes it to receive text-node changes (including streamed chat text) that it cannot usefully process.

**Recommended treatment:**

1. Remove `characterData` from the theme/info observer.
2. Merge reasoning-select mount/unmount detection into the existing theme/info child-list path, then remove the duplicate reasoning-format observer.
3. Disconnect the one-shot Advanced Formatting initialization observer as soon as reasoning disclosure initialization succeeds; it currently remains attached and returns early on later mutations.
4. Make Global Search attach its mutation observer only while the search workflow needs it, or scope it to the active drawer/highlight owner. Preserve the post-navigation highlight-recovery behavior when doing so.
5. Add cheap target/root guards before allocating flattened node arrays in the main layout observer.

These are the first optimization targets because they reduce background observer wakeups without changing the visible UI.

### P1 — HD Avatar uses full-document rescans

**Files:** `modules/src/hd-avatar-engine.js`, `development/avatar-engine/avatar-engine.js`

The engine observes the entire body subtree for avatar-related attributes and child-list changes. When a relevant avatar mutation is found, it queues `scan()`, which runs `document.querySelectorAll(SELECTOR)` across the whole document.

This is correct and simple, but its work scales with all matching avatar nodes, not the changed subtree. A new message/avatar insertion can therefore cause another full scan even though the observer already knows which node changed.

**Recommended treatment:** keep one full scan at initial startup and after explicit global invalidation; for normal MutationObserver batches, collect only changed image targets and matching images under added nodes, then call `apply()` on that bounded set. Preserve the current URL invalidation, temporary-avatar exclusion, and restore protocol. This requires synchronized updates to the authoritative avatar source and its embedded Core fallback, with dedicated regression tests.

### P1 — Mask Hero reprocesses the full chat while active

**File:** `modules/src/session-mask.js`

When a mask plan is applied, the module observes `#chat` with subtree child-list, character-data, and avatar source attributes. Each relevant mutation schedules `maskHeroProcessChat()`. That function queries every `.mes` in the chat and revisits name nodes, body text nodes, and avatar images.

This is conditional: the observer is removed when mask effects are cleared. It is not a constant idle cost. However, during generation or repeated DOM updates in a long chat, the full-chat pass can run once per animation frame.

**Implemented in Test-only `session.mask@1.0.5`:**

- Initial application, explicit full invalidation and oversized structural batches retain a full scan as a safe fallback.
- Ordinary text and avatar-attribute mutations are collected from MutationRecords and process only the affected message.
- Latest-N scope uses a cached ordered message list and index map. Insertions, removals and moves update that cache from the changed subtrees; a cached scope-membership set identifies only the floors entering or leaving the window.
- Unchanged in-scope messages are not reprocessed. Removed messages restore reversible name/body/avatar state before detached references are released. Disable, chat switch and module destruction clear the observer, pending frame, caches and object URLs.
- DOM regression tests cover streamed text, latest-N append/delete transitions, no full-chat query during incremental work, unchanged-floor isolation, removed-message restoration and existing global/range/floor precedence.

The candidate is Test-only; Stable `session.mask@1.0.1` is unchanged. This verifies the intended DOM-work reduction structurally, but a new opt-in runtime sample is still required before reporting a numerical speedup.

### P2 — Session Shortcuts watches the whole body even when shortcuts are off

**File:** `modules/src/session-shortcuts.js`

The module creates a body-subtree child-list observer during startup regardless of whether the user's shortcut mode is currently `off`. Its callback walks added nodes and checks several selectors to detect the TLE entry, native drawer roots, and extension/Regex mounts.

The observer is needed for late-mounted native UI, but it also receives chat DOM insertions. The other observers in this module are mostly conditional or short-lived: the fold observer is only attached when fold management is required, navigation waits are bounded by timeouts, and the native-target observer is scoped to the top-settings holder.

**Recommended treatment:** keep late-mount detection, but add an early guard for ordinary message descendants and separate the small set of TLE/native mount points from chat-content mutations. Do not remove the body observer until equivalent late-mount behavior is covered by tests.

### P2 — Hidden Floor Guard verifies the full chat after new-message structure changes

**File:** `modules/src/session-floor.js`

The guard observer is scoped to `#chat`, ignores character-data mutations, and filters for message-level structural changes. It coalesces work through two animation frames before verification. The verification then reads the saved IndexedDB record and analyzes the current chat snapshot.

This is much narrower than the Core body-wide observers and is part of a data-protection feature, so it should not be weakened casually. On very long chats or bulk history loads, however, repeated full-chat fingerprint analysis may become noticeable.

**Recommended treatment:** measure first. If confirmed expensive, use a structural generation/diff to avoid re-fingerprinting unchanged messages. Keep the existing protection semantics and never auto-hide a message as a performance shortcut.

### P2 — Gallery Home has one body-wide popup observer

**File:** `modules/src/gallery-home.js`

Gallery Home's main welcome-panel observer is appropriately scoped to `#chat` and direct child-list changes. Its native settings-popup observer is broader: while Gallery Home is started, it observes body child-list changes and inspects mutation targets/added nodes for native `dialog.popup` elements.

This is not a continuous timer and it does not watch chat character data, but it can still receive chat subtree insertions. The inspection can be narrowed to skip ordinary chat/composer mutations while retaining detection of settings dialogs.

### P3 — Companion picker removal observers are per-picker

**File:** `modules/src/session-companion.js`

Each live picker can create a document-element subtree observer whose only purpose is to notice when that picker wrapper is removed. This is conditional and normally short-lived, so it is not an idle-page priority. If multiple pickers can coexist, a shared owner-level observer or explicit panel lifecycle cleanup would avoid duplicate observers.

## Components that currently look relatively healthy

- **Module Kernel / Module Loader:** no MutationObserver or `setInterval` loops in the reviewed sources; their main work is lifecycle, cache, and explicit update operations.
- **Chat Scroll Bottom:** event-driven (scroll and Tavern message/generation events), with a coalesced animation-frame update; no MutationObserver.
- **Chat Fade:** observers are bound to the wallpaper, its parent, and relevant theme ancestors; the engine is only active when the feature is enabled.
- **Organizer Content:** its main collection work is explicit user-triggered work rather than an always-running DOM observer.
- **Gallery Home's main chat observer:** scoped to `#chat` direct child-list changes, not the whole document subtree.

## Recommended execution order

| Priority | Work | Expected benefit | Regression risk |
|---|---|---|---|
| 1 | Remove unused Core character-data observation; disconnect one-shot initializer | Fewer background callbacks and one fewer persistent observer | Low; implemented in Test Core v0.3.356, CI passed in PR #81 |
| 2 | Narrow Global Search observer lifecycle/scope | Large reduction while search is closed | Medium; preserve highlight recovery |
| 3 | HD Avatar incremental mutation processing | Avoid full-document scans after local avatar changes | Medium; preserve native avatar reload behavior |
| 4 | Session Shortcuts body observer guards | Reduce work during ordinary chat rendering | Low–medium; preserve late-mount detection |
| 5 | Gallery popup observer guards | Reduce unrelated chat mutation inspection | Low |
| 6 | Mask Hero per-message incremental processing | Largest possible benefit during long-chat generation with masking active | High; scope/range and restore semantics |
| 7 | Hidden Floor Guard diff-based verification | Reduce full-chat fingerprint work on long histories | High; data-protection correctness takes precedence |

## Runtime validation plan

Static analysis cannot establish how much CPU time each item consumes on a specific ST/TT build or device. Before high-risk refactors, compare the same host/browser under these scenarios:

1. Idle on a normal chat for 60 seconds.
2. Scroll a long chat (preferably 500+ messages).
3. Generate a reply with Mask Hero off.
4. Repeat generation with Mask Hero on and a nontrivial rule set.
5. Open/close Record Preview and its settings popup.
6. Open/close native drawers and use Session Shortcuts.
7. Repeat on ST and TT separately; do not treat one host as a proxy for the other.

The existing Engine Diagnostics report already captures Long Task entry totals when the browser exposes that API, plus Chromium JS heap data when available. It does not currently produce a controlled FPS trace or per-module CPU attribution. A new always-on sampler is not recommended: profiling must remain explicitly opt-in and bounded so it does not become another permanent observer.

## Conclusion

There are concrete optimization opportunities, especially in Core's overlapping body-wide observers, Global Search's always-attached observer, HD Avatar's full-document scan, and Mask Hero's full-chat processing while active. The right sequence is to remove the clearly redundant background work first, then measure and refactor the larger full-scope algorithms with their existing correctness guarantees intact. No broad rewrite or speculative feature removal is justified by this static audit alone.


## User sample analysis · 2026-12-02

Two user-provided samples were identified as streamed generation (555.8 s) and non-streamed generation (154.7 s). The streamed sample reported 2,981 browser-wide Long Tasks / 395.0 s total; the non-streamed sample 188 / 21.8 s. These Long Task totals include the host and other scripts and are not TLE-attributed.

| TLE observer | Streamed calls / ms | Non-streamed calls / ms |
|---|---:|---:|
| `core.advanced-formatting.body` | 6,603 / 2,297.8 | 30 / 7.6 |
| `core.chat-shortcut.body` | 10,001 / 394.2 | 6,630 / 235.0 |
| `core.reasoning-format.body` | 6,565 / 294.1 | 277 / 14.3 |
| `core.layout.body` | 6,565 / 89.5 | 277 / 21.4 |
| `core.theme-controls.body` | 6,668 / 52.2 | 760 / 22.2 |
| `session.shortcuts.native-targets` | 104 / 48.0 | 129 / 166.9 |
| `core.global-search.body` | 6,565 / 7.1 | 277 / 0.6 |

Interpretation: Global Search is not the highest-cost observer in these samples. Advanced Formatting and Reasoning Format body observers were unnecessarily exposed to chat-subtree mutations; Test Core v0.3.357 scopes them to the native `#top-settings-holder` when present. `session.floor.verify` included asynchronous IndexedDB wait time, so Test module `session.floor@1.0.6` adds separate phase measurements before any algorithm rewrite.

The next sample should compare the same user workflow and report the new `session.floor.verify.indexeddb-read`, `.fingerprints`, `.analysis`, `.indexeddb-write`, and `.ui` rows. Heap deltas are not treated as leak evidence without controlled repeated samples and GC context.

## Follow-up sample after Test Core v0.3.358 · 2026-12-02

The user supplied a third opt-in sample after updating ST to Test Core v0.3.358. The sample lasted 138.8 s and reported 148 browser-wide Long Tasks / 17.66 s aggregate / 825 ms maximum. These Long Tasks include the host and other scripts; they are not attributed to TLE. The JS Heap snapshot delta was +70.9 MB and is not, by itself, evidence of a leak.

| TLE observer / operation | Calls | Total | Average | Maximum |
|---|---:|---:|---:|---:|
| `session.shortcuts.native-targets` | 105 | 226.5 ms | 2.16 ms | 9.5 ms |
| `core.chat-shortcut.body` | 2,089 | 180.1 ms | 0.09 ms | 41.8 ms |
| `core.layout.body` | 351 | 48.2 ms | 0.14 ms | 2.4 ms |
| `core.theme-controls.body` | 952 | 44.1 ms | 0.05 ms | 1.5 ms |
| `core.advanced-formatting.body` | 119 | 37.9 ms | 0.32 ms | 1.2 ms |
| `core.reasoning-format.body` | 105 | 7.4 ms | 0.07 ms | 0.5 ms |
| `core.global-search.body` | 351 | 1.6 ms | 0.00 ms | 0.3 ms |

Advanced Formatting's 37.9 ms / 138.8 s and Reasoning Format's 7.4 ms / 138.8 s are much lower on a time-normalized basis than the earlier streamed sample (2,297.8 ms / 555.8 s and 294.1 ms / 555.8 s respectively). This is encouraging evidence for the v0.3.357 observer-root change, not a controlled A/B benchmark: generation mode, host activity and mutation volume were not held constant.

### Hidden Floor Guard: IndexedDB, not matching

`session.floor.verify` ran 4 times for 951.1 ms total (237.8 ms average; 719.8 ms maximum). Its `indexeddb-read` phase ran 3 times for 948.1 ms total (316.0 ms average; 719.1 ms maximum). Fingerprint/matching analysis totaled about 1.0 ms and UI update about 0.4 ms. Approximately 99.7% of the measured verification time was inside the IndexedDB read phase.

**Do not optimize the fingerprint algorithm based on this report.** The data points to asynchronous storage wait, not CPU-heavy matching. Test-only `session.floor@1.0.7` therefore separates database open, object-store get request and transaction-completion tail into `session.floor.verify.indexeddb-open`, `.indexeddb-get` and `.indexeddb-transaction-tail`. The durable read and transaction-completion contract remain intact; no caching, schema migration or protection-rule change is introduced.

### Session Shortcuts: narrow the target observer

`session.shortcuts.native-targets` was the highest measured TLE observer in this sample (226.5 ms / 105 calls). The callback was observing the entire `#top-settings-holder` subtree, even though target discovery depends on top-level drawers and their toggle/icon structures. Test-only `session.shortcuts@2.4.8` now observes holder direct-child changes, direct drawer structure and each discovered toggle subtree; arbitrary drawer-content mutations are excluded. Regression tests retain late top-level target discovery, icon replacement detection and ignore nested extension drawers/content.

`core.chat-shortcut.body` still records 180.1 ms / 2,089 callbacks. Its average is low, but the 41.8 ms maximum warrants continued observation; do not remove modal/drawer detection paths without a targeted regression fixture. Global Search measured only 1.6 ms in this sample and is not the next optimization target.

### Session tab guidance

Test-only `session.companion@1.0.5` and `session.mask@1.0.4` add a small first-line description to their respective Session tabs. This is explanatory UI only; no extra panel, data schema, saved plan or behavior is introduced.

### Next validation

Collect a new sample after installing the updated Test modules, preferably with the same host and workflow as this sample. Compare the Session Shortcuts observer totals and inspect the three IndexedDB subphases before changing any persistence strategy. Stable Core v0.3.351, Stable Loader 0.3.7, Bootstrap 1.0.6 and the Stable Manifest remain unchanged.

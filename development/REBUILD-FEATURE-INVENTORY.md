# TLE Rebuild — Feature and Data Preservation Inventory

**Branch:** `rebuild/tle-runtime-20261206`  
**Current main ancestry:** `main@6aa932fb734e074b5b45e7648f2c19315a38a7e1`  
**Original inventory baseline:** `main@86bb2e7eb44c7ca47a993ff76bd72853dce159fa`  
**Inventory status (2026-12-07):** Test Core **0.3.384** is the actual Core API v3 runtime and consumes Test Runtime feed **0.3.384**, containing ten independently pinned packages. Test Loader **0.3.9** is remotely verified. Full Runtime CI passed 14 scopes / 55 test files / 12 isolated package builds; Organizer automated parity is complete. Same-candidate real ST and TT 2.4 acceptance remains pending. Sixteen explicit migration definitions are registered, but no production migration has been executed and no user data has been migrated or deleted.

## 1. Release/runtime inventory

| Component | Current reference | Rebuild treatment |
|---|---|---|
| Permanent Bootstrap | 1.0.6 | Immutable; exact JS/JSON bytes and public entry retained |
| Stable Loader Runtime | 0.3.9 | Rebuild implementation behind the existing Bootstrap contract |
| Stable Core | 0.3.369 | Rebuild runtime and feature orchestration; retain all user-visible behavior |
| Test Core candidate | 0.3.384 | Test-only Core API v3 runtime; consumes the remotely verified Test Runtime feed 0.3.384 with ten immutable packages; same-candidate ST/TT acceptance pending |
| Stable API v2 | 9 production feature modules | Port all nine capabilities and their current settings |
| Test manifest | 13 modules | Additionally account for HD Avatar standalone, Core Services Smoke, Organizer Resources and Organizer parent; no automatic adoption of old parent/dependency design |

## 2. Feature package inventory

### 2.1 Session family

| Feature | Current reference | Required behavior to preserve |
|---|---|---|
| Session Parent / Page Registry | Core API v3 `session-pages` service (Core-owned; no standalone feature package) | Preserve `getPage` / `listPages` / `subscribe` through the owner-scoped module view; add `register` / `unregister` / `setVisible`, AbortSignal cleanup, dynamic page mount/unmount, visibility fallback and permission-gated access. A redundant parent shim is intentionally not recreated. |
| Session Companion / 配套侠 | Stable API v2 1.0.9 → rebuild API v3 1.0.0 (2/2 tests; 128,024-byte isolated build) | Per-character plans, default plan, character-specific preset-entry selection, world-info selections, safe restore around shared presets, only apply on real character changes; legacy `tle.companion.v1` key and schema retained |
| Session Floor / 楼层侠 | Stable API v2 1.0.11 → rebuild API v3 1.0.0 (12/12 tests; 88,312-byte isolated build) | Jump, hide, restore, range parsing, keep latest X visible, optional auto-hide after AI completion, reconcile after native message deletion, no loss of older hide/restore controls |
| Session Mask / 伪装侠 | Stable API v2 1.0.6 → rebuild API v3 1.0.0 (2/2 tests; 84,171-byte isolated build) | Reversible display-layer replacement for names, avatars and whole/partial message content; precise/regex scopes; all/latest/range scopes; per-floor overrides; multiple local schemes; auto-restore on chat switch/native edits/disable; original chat data and `TLEMaskHeroAssets` IndexedDB records preserved |
| Session Shortcuts / 自定义快捷入口 | Stable API v2 2.4.8 → rebuild API v3 1.0.0 (focused CI passed; 65,640-byte isolated build) | Up to four entries; PC/mobile independent settings; double-click ellipsis; swipe from ellipsis origin; fixed native targets and dynamic top-bar targets; one-gesture activation without duplicate click; legacy storage keys retained through the scoped Host Service |

### 2.2 Organizer / 整理侠

| Area | Current source/reference | Required behavior to preserve |
|---|---|---|
| Resource catalog | Core v0.3.369 and Test Organizer Resources 1.3.1 | Search/filter supported native resource categories; refresh catalog; stable resource identity |
| Resource categories | Current Test candidate | Character cards, World Info, presets, reasoning formats, persona/User identity, UI themes, backgrounds; preserve category-specific host API and protections |
| Grouping | `tle.quickGroups.v2` plus v1 migration | Per-category groups, assignment, ungrouped state, rename, multi-select group deletion, group keyword metadata, import/export, legacy migration |
| Background management | Organizer Resources 1.3.1 candidate | Background catalog, local grouping and bulk deletion; active background protected; backgrounds excluded from quick-switch |
| Character chat-file management | Organizer Resources 1.3.1 candidate | List/search character chats, bulk deletion, exclude group chats, protect current chat, revalidate identity before deletion, repair default-chat pointer, emit native delete event and clear Gallery pinned-chat references |
| Content tools | Organizer Content 1.0.0 | Content search/replace page, scan/preview, scoped operations, explicit busy/dispose lifecycle |
| Workspace | Rebuild candidate `organizer@1.0.0` | Three-pane responsive Resource Workspace implemented for UI themes, backgrounds and character chat files; category groups, bulk assignment, schema-v2 backup import/export, search and protected deletion. Content tools are implemented as an internal page of the same exclusive Organizer surface and have source/CI coverage |
| Deletion semantics | Test candidate source audit | No generic page reload; revalidate, call the matching host adapter, confirm result, refresh catalog, report skipped/failed/successful separately |
 
**Organizer remediation status · 2026-12-07:** The Core API v3 workspace exposes all seven delete-capable resource categories (character cards, World Info, presets, reasoning formats, User Persona, UI themes and backgrounds), with character chat files managed on a separate protected page. Group multi-delete, keyword/prefix auto-grouping, Theme Manager Lite v2 import and background previews are implemented and covered by focused workspace/service tests. Organizer `1.0.1` builds independently. Real ST/TT acceptance remains a separate outstanding gate.

### 2.3 Navigation, Information Station and Core panel

- Navigation modes: icons; icons + labels; icons + labels + Information Station.
- User-configurable navigation width, icon sizing/opacity, desktop labels, mobile hamburger, docking, edge swipe and native-gesture restoration.
- TLE-owned workspace header and left navigation rail.
- Native drawer integration without unsafe reparenting.
- Information Station resource/preset/API/model quick-switch views.
- Preset streaming toggle synchronized with the native preset manager state.
- Global search, recent chat tools, chat quick actions and panel routing.
- Compatibility repair controls for navigation hitboxes, theme icon visibility, panel layers and panel backgrounds.
- Optional fold controls and native extension navigation entry points.

**New invariant:** Organizer and every other exclusive workspace must acquire the one surface lease. While the lease is held, the navigation rail, Information Station and quick-switch are hidden, inert, unfocusable and unable to receive pointer/keyboard events. Releasing the lease restores the exact previous state.

### 2.4 Gallery Home / 记录预览

- Home record-preview grid and existing 2/3/4-column responsive behavior.
- Recent-chat information and navigation.
- Character detail dialog, favorite state and native description expansion.
- Avatar rendering and the existing card information hierarchy.
- Do not replace the current design with a bookshelf or record-player home view; that direction was explicitly declined.

### 2.5 Chat presentation

| Feature | Current reference | Required behavior |
|---|---|---|
| Fade / 渐隐侠 | 1.0.1 | Wallpaper mirror, overlay, independent top/bottom controls, responsive behavior, bounded observers and cleanup |
| Scroll Bottom / 回底侠 | 1.0.1 | Return-to-bottom behavior, chat lifecycle handling and no unnecessary always-on polling |
| Chat actions | Core integration | Existing message/chat shortcuts and their enable/disable settings |

### 2.6 Avatar engine

- Preserve built-in HD Avatar fallback: 桃 mini 4.5.14.
- Preserve standalone Test HD Avatar Engine 1.0.1 as a separate reference candidate only if its behavior is still required.
- Keep ST/TT host-specific avatar handling and native TT bypass behavior.
- Do not show placeholder module version 0.0.0 for the built-in implementation.

### 2.7 Diagnostics and performance

- Runtime/host/module status and copyable diagnostic report.
- Bootstrap/Loader/Core startup failure stages and remote-update diagnostics.
- Performance sampling with Long Task, Long Animation Frame, TLE-attributed activity, generation interval classification, bounded details and sampling-overhead accounting.
- Preserve source attribution and the distinction between confirmed, unknown and non-TLE work.
- Performance tools must remain opt-in and must not add permanent observers/timers when disabled.

### 2.8 Separate products — not part of this rebuild

- Freesia Messenger remains an independent project.
- Archive/Planner remains an independent project.
- Neither is merged into TLE or made a runtime dependency.

## 3. Persistent settings and data preservation

The complete source-backed inventory, including exact keys, schemas, IndexedDB stores, host accountStorage records, TT extension-store namespace and non-destructive migration rules, is maintained in [REBUILD-STORAGE-INVENTORY.md](./REBUILD-STORAGE-INVENTORY.md). The abbreviated lists below are a quick reference only. Migration code is not yet enabled; all legacy data remains untouched.

### Navigation / UI

- `tle.desktopNavLabels`
- `tle.navigationMode`
- `tle.navigationDocked`
- `tle.navigation.iconOpacity`
- `tle.navigation.edgeSwipe`
- `tle.navigation.restoreNativeGestures`
- `tle.pcHamburgerEnabled`
- `tle.globalSearch.enabled`
- `tle.chatShortcutDestination`
- `tle.sidebarInfo.v1`
- `tle.sidebarInfo.navWidth`
- `tle.sidebarInfo.reasoningFormat.v1`

### Compatibility / diagnostics

- `tle.compatibility.layerRepair`
- `tle.compatibility.navigationRepair`
- `tle.compatibility.panelBackground`
- `tle.compatibility.panelBackgroundMode`
- `tle.compatibility.panelBackgroundColor`
- `tle.compatibility.navTextEnabled`
- `tle.compatibility.navTextColor`
- `tle.diagnosticMode`
- `tle.optionalFolds.v2`

### Feature toggles / display

- `tle.home.recordPreview.enabled`
- `tle.chatTools.enabled`
- `tle.chatQuickActions.enabled`
- `tle.chatFade.enabled`
- `tle.chatFade.bottomPadding`
- `tle.scrollBottom.enabled`
- `tle.maskHero.enabled`

### Organizer / theme-manager data

- `tle.quickGroups.v2`
- `tle.quickGroups.v1` (legacy migration source; do not delete during migration)
- `__ThemeManagerLite_groups_v2`
- `__ThemeManagerLite_favs`
- `__ThemeManagerLite_icon`
- `tle.organizer.content.resume.v1` (sessionStorage)

### Gallery Home data

- `freesiaGallerySettings`
- `freesiaGalleryDetailPinnedChats`

### Loader / Bootstrap persistence

- `TLE_Remote_Bootstrap_Cache` IndexedDB
- `TLE_Remote_Loader_Test_Cache` IndexedDB (historical cache name still used by current Stable Loader)
- `tle.loader.stable.autoUpdate.v1`
- `tle.loader.test.lastKnownGood.v1`
- `tle.loader.test.previousKnownGood.v1`
- `tle.loader.test.autoRestore.v1`

Old Core module-scoped settings are covered by a namespace-preserving migration that enumerates only the reserved `tle.module.*` prefix and retains each module ID and schema version. Known IndexedDB databases/stores and accountStorage/TT extension-store ownership boundaries are recorded in the storage inventory. Unknown IndexedDB database names remain count-only in diagnostics; unknown legacy module-setting keys cause a migration conflict rather than being skipped.

## 4. Current module manifest references

### Stable API v2 — 9 modules

- `session@1.0.0`
- `session.companion@1.0.9`
- `session.shortcuts@2.4.8`
- `session.floor@1.0.11`
- `session.mask@1.0.6`
- `organizer.content@1.0.0`
- `gallery.home@1.1.21`
- `chat.fade@1.0.1`
- `chat.scroll-bottom@1.0.1`

### Test manifest — 13 modules

Includes the nine production modules above plus:

- `avatar.hd@1.0.1`
- `core.services-smoke@1.0.1`
- `organizer.resources@1.3.1`
- `organizer@1.0.0`

The current Organizer parent declares direct dependencies on `organizer.resources` and `organizer.content`. This is recorded as a legacy design to replace, not a target dependency pattern.

### Rebuild branch — Core API v3 candidate

- `session.companion@1.0.0` — independent package; 2/2 focused tests passed. Role-specific prompt-entry switches preserve the shared preset baseline and restore it on real character change.

- `core@0.3.377`
- `loader@1.0.0`
- `session.floor@1.0.0` — independent package; 12/12 Session Floor scope tests passed; isolated build size 88,312 bytes.
- The frozen Permanent Bootstrap 1.0.6 contract starts Loader, Core and `session.floor` successfully. Loader scope passed 11/11 tests, including the immutable Bootstrap integration test.
- Stable Core/Loader pins, Stable manifest pointers and Bootstrap 1.0.6 remain unchanged.

## 5. Acceptance matrix to build

| Area | Required proof |
|---|---|
| Feature parity | Every row in this inventory has an owner, test and explicit pass result |
| Data migration | Key/store inventory, backup, idempotent migration, value/count comparison, rollback and old-key retention |
| Lifecycle | Repeated open/close, module start/stop, chat switch, host reload, abort and failed initialization leave no listeners, observers, timers or orphan DOM |
| Resource deletion | All categories; stale identity; protected item; partial failure; host API error; catalog refresh; assert no full page reload |
| Exclusive Organizer surface | Rail and Information Station invisible, inert, unfocusable and unclickable while open; exact state restoration on close |
| Host adapters | Same feature behavior through ST and TT adapters; unsupported capability fails closed |
| Update chain | Immutable Bootstrap -> new Loader -> new Core; hash/size validation, offline cache, LKG/Previous, startup failure and rollback |
| Performance | Disabled feature adds no permanent observers/timers; enabled cost measured and attributed |
| Real-device acceptance | User confirms ST and TT independently before Stable promotion |

## 6. Next rebuild tasks

1. Source-level ports and isolated builds for the ten listed Core API v3 packages are complete. Do not repeat these ports. The next architecture task is to wire the v3 Core bootstrap and Package Updater into the actual Test Core entry.
2. Complete the v2-to-v3 behavior/settings/storage parity matrix, then prove the built Core consumes the pinned Runtime feed. Keep every feature package independent, permission-gated and free of feature-to-feature private dependencies; Organizer Content remains an internal page of the existing exclusive Organizer workspace.
3. Complete browser-level acceptance against real ST and TT hosts, including mobile TT constraints and lifecycle cleanup.
4. Verify the remote package manifest, per-package last-known-good and rollback behavior after feature parity is complete.
5. Only after explicit ST/TT acceptance prepare a release plan. Do not change Stable pointers or Permanent Bootstrap 1.0.6 during rebuild work.


## 7. Current rebuild verification — 2026-12-07

- Test Core `0.3.384` and Runtime feed `0.3.384` are remote-verified; Test Loader `0.3.9` is pinned. Stable Core `0.3.369`, Stable Loader `0.3.9` and Bootstrap `1.0.6` are unchanged.
- Full Runtime CI **47677129777 — PASS**: 14 scopes, 55 test files, 12 isolated package builds. Release regression **47677425386 — PASS**.
- Clean-branch-clone checkpoint resume **47677425667 — PASS**. Checkpoint JSON files are now included in the rebuild CI path filters, so every checkpoint update is verified.
- Organizer focused affected-scope run **47677008059 — PASS**: only Organizer ran (8 test files) and `organizer@1.0.1` was built in isolation.
- Real ST and TT 2.4 acceptance remains pending. No user-data migration, Stable promotion or Bootstrap update is authorized by these automated results.

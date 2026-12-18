# TLE Rebuild — Persistent Storage Inventory

**Branch:** `rebuild/tle-runtime-20261206`  
**Source baseline:** `main@86bb2e7eb44c7ca47a993ff76bd72853dce159fa`  
**Audited references:** Stable Core `0.3.369`, Stable API v2 module sources, Stable Loader `0.3.9`, Permanent Bootstrap `1.0.6`, and the TT batch-backup adapter.  
**Status:** Static source inventory completed. Sixteen Core v3 migration definitions are registered (15 owner-specific preference groups plus the generic old module-settings namespace migration); plans are read-only and no user data has been migrated, overwritten or deleted.

## 1. Non-destructive migration contract

1. Never call `localStorage.clear()`, `sessionStorage.clear()`, `indexedDB.deleteDatabase()`, or delete an old database as part of migration.
2. Read the existing value using its exact old key/schema. Validate before transforming it.
3. Write the new representation to its destination, read it back, and compare a canonical representation or content hash.
4. Only then record the migration as complete. Keep the original key/database/table untouched through the first accepted release and rollback window.
5. If the old source is unreadable, the destination write fails, or read-back differs, stop that migration and keep the original data available. Do not silently replace it with defaults.
6. Preserve IndexedDB Blobs as Blobs, including record IDs, MIME type, metadata, and binary bytes. Never move binary assets into localStorage.
7. Host-owned `accountStorage` and TT extension-store data are not TLE-owned localStorage. Keep their namespace and ownership; do not rewrite unrelated host records.
8. Runtime caches may be rebuilt only after their replacement has been verified. Loader/Bootstrap rollback caches are protected state, not disposable caches.

## 2. Browser localStorage — exact keys

### 2.1 Core navigation and panel settings

| Key | Current owner / meaning | Migration requirement |
|---|---|---|
| `tle.desktopNavLabels` | Legacy desktop labels toggle | Keep as fallback when `tle.navigationMode` is absent; do not enable Information Station from this flag |
| `tle.navigationMode` | `icons` / `labels` / `info` | Preserve exact selected mode |
| `tle.navigationDocked` | Navigation dock state | Preserve boolean string |
| `tle.navigation.iconOpacity` | Navigation icon opacity | Preserve numeric string and current clamping semantics |
| `tle.navigation.edgeSwipe` | Edge-swipe navigation | Preserve boolean string |
| `tle.navigation.restoreNativeGestures` | Marker that TLE disabled a previously enabled native gesture | Preserve until the original native gesture has been restored |
| `tle.pcHamburgerEnabled` | PC hamburger control | Preserve boolean string |
| `tle.globalSearch.enabled` | Global search visibility | Preserve boolean string |
| `tle.chatShortcutDestination` | Chat shortcut destination (`chat` / `welcome`) | Preserve selected value |
| `tle.sidebarInfo.v1` | Information Station per-item visibility/jump/quick configuration | Preserve schema v1 object |
| `tle.sidebarInfo.navWidth` | Information Station navigation width | Preserve numeric value |
| `tle.sidebarInfo.reasoningFormat.v1` | Last known reasoning-format selection, including TT drawer unmounts | Preserve exact string; do not invent a default |

### 2.2 Core feature toggles and compatibility settings

| Key | Current owner / meaning |
|---|---|
| `tle.home.recordPreview.enabled` | Record Preview / Gallery Home toggle |
| `tle.chatTools.enabled` | Chat tools panel toggle |
| `tle.chatQuickActions.enabled` | Chat quick actions toggle |
| `tle.chatFade.enabled` | Fade Engine enabled state |
| `tle.chatFade.bottomPadding` | Fade Engine bottom-padding option |
| `tle.scrollBottom.enabled` | Scroll Bottom enabled state |
| `tle.maskHero.enabled` | Session Mask enabled state |
| `tle.diagnosticMode` | Opt-in diagnostic mode |
| `tle.compatibility.layerRepair` | Compatibility layer repair |
| `tle.compatibility.navigationRepair` | Compatibility navigation repair |
| `tle.compatibility.panelBackground` | Compatibility panel background toggle |
| `tle.compatibility.panelBackgroundMode` | Compatibility panel background mode |
| `tle.compatibility.panelBackgroundColor` | Compatibility custom panel background color |
| `tle.compatibility.navTextEnabled` | Compatibility navigation text toggle |
| `tle.compatibility.navTextColor` | Compatibility navigation text color |
| `tle.optionalFolds.v2` | Optional native drawer fold configuration, schema v2 |

### 2.3 Feature-module data

| Key | Current owner / schema | Migration requirement |
|---|---|---|
| `tle.presetPromptEntrySchemes.v1` | Preset Companion / Core Resource Catalog, schema 1 | Preserve reusable preset-scoped entry schemes and per-preset default bindings; store only entry identifiers and enabled booleans; preset rename migrates bindings and deletion clears only the default binding |
| `tle.companion.v1` | Session Companion / 配套侠, schema 1 | Preserve plans, role assignments, defaults, schedules, manual holds, schedule tokens, custom role prompt-entry snapshots, prompt baselines and active prompt overlays; legacy role snapshots without a mode remain custom schemes |
| `tle.sessionShortcuts.config.v2` | Session Shortcuts / 自定义快捷入口 | Preserve independent PC/mobile modes, targets and settings |
| `tle.chatTools.doubleClickTarget.v1` | Legacy Session Shortcuts setting | Read only as a fallback when v2 config is absent; do not discard before successful v2 write/read-back |
| `tle.sessionFloor.autoQuickHide.v1` | Session Floor / 楼层侠 auto-hide toggle | Preserve boolean string |
| `tle.sessionFloor.quickHideCount.v1` | Session Floor / keep-latest count | Preserve numeric string; invalid values must not overwrite the original |
| `tle.maskHero.plans.v1` | Session Mask / 伪装侠, plans array | Preserve every plan, rule, scope, avatar reference and identifier |
| `tle.quickGroups.v2` | Organizer quick groups, schema 2 | Preserve per-category groups and assignments |
| `tle.quickGroups.v1` | Organizer legacy shared group schema | Preserve as migration source; current migration can retain orphaned groups under Presets |
| `__ThemeManagerLite_groups_v2` | Third-party Theme Manager Lite v2 data read by TLE | External owner; read-only compatibility source |
| `__ThemeManagerLite_favs` | Theme Manager Lite legacy favorites | External owner; keep until the v2 conversion is independently verified |
| `__ThemeManagerLite_icon` | Theme Manager Lite legacy favorites icon | External owner; keep with its legacy favorites source |

### 2.4 Module Kernel settings namespaces

The existing Core v2 Module Kernel constructs settings keys as:

`tle.module.<module-id>.settings.v<settings-schema-version>.<setting-key>`

The rebuilt Core v3 writes its new package settings under:

`tle.v3.module.<module-id>.settings.v<settings-schema-version>.<setting-key>`

The module ID, schema version, and individual key are part of the identity. Preserve every key in both namespaces, including keys from modules not currently enabled. The new runtime must not collapse module settings into one unversioned global object. Inventory reports the two namespace counts separately and never returns setting values.

### 2.5 Loader settings and legacy cleanup

| Key | Current owner / meaning | Migration requirement |
|---|---|---|
| `tle.loader.stable.autoUpdate.v1` | Stable Loader auto-update preference | Preserve; default behavior is enabled when absent |
| `tle.loader.test.lastKnownGood.v1` | Legacy-named Stable Loader localStorage fallback pointer | Preserve until the new Loader has verified its IndexedDB LKG |
| `tle.loader.test.previousKnownGood.v1` | Legacy-named Stable Loader rollback pointer | Preserve through rollback acceptance |
| `tle.loader.test.autoRestore.v1` | Auto-restore authorization | Preserve exact authorization state |

The current Stable Loader still uses the historical `TLE_Remote_Loader_Test_Cache` database and the `tle.loader.test.*` fallback keys. Their names are intentionally retained by the existing Stable implementation; do not rename them during the rebuild.

**New rebuild-owned migration marker namespace (not written by inventory scans):** `tle.storageMigration.v1.<migration-id>`. A marker may be written only after an explicitly confirmed migration has passed destination read-back verification. It records only the migration ID/version and completion time; it never contains the migrated data.

**Retired cleanup key:** `tle.chatActions.v1` is explicitly removed by the current Core startup cleanup. It is not an active settings source. Do not revive it as a new setting.

## 3. Browser sessionStorage

| Key | Current behavior | Migration requirement |
|---|---|---|
| `tle.organizer.content.resume.v1` | Organizer content workspace resumes a recent interrupted operation/view; Core only auto-opens it when the record is less than 60 seconds old | Session-only state; do not promote it into durable user settings or replay an expired record |

No other production `sessionStorage` key was found in the audited Stable Core and module sources.

## 4. IndexedDB databases and object stores

| Database | Version | Object store(s) | Key shape / content | Treatment |
|---|---:|---|---|---|
| `TLE_Remote_Bootstrap_Cache` | 1 | `records` | `slot` keyPath; `last`, `previous`, `candidate` Loader records | Protected Bootstrap rollback cache; retain unchanged |
| `TLE_Remote_Loader_Test_Cache` | 1 | `records` | `slot` keyPath; Loader/Core `lkg`, `previous`, `candidate` records | Historical name used by Stable Loader 0.3.9; preserve for upgrade and rollback |
| `TLE_Core_Module_Cache` | 1 | `modules`, `manifests`, `states` | Module source/cache records, manifest records, and channel-scoped module state | Rebuildable cache, but do not delete until replacement package manifests and module states are verified |
| `global-batch-replace` | 1 | `config` | Key `gbr:<account-browser-namespace>:batch-config`; saved rules, combinations and organizer paths | User-owned configuration; preserve and verify any copy |
| `TLEMaskHeroAssets` | 1 | `assets` | `id` keyPath; avatar image Blob plus metadata/history | Critical user assets; preserve byte-for-byte |
| `TLEHiddenFloorGuard` | 1 | `chats` | `chatKey` keyPath; hidden-floor recovery records | Critical recovery data; preserve every chat record |

The Core Module Loader uses `stable:<module-id>:<version>` for module cache identity and `stable:<module-id>` for module state identity. The manifest store is also channel-scoped. Cache entries can be regenerated, but active/LKG module state must not be discarded before the replacement loader proves it can recover and start the corresponding modules.

## 5. Host-owned accountStorage

These keys are read or written through SillyTavern's `accountStorage`, not TLE localStorage. Keep the account scope and do not migrate them into browser-local settings.

| Key | Current owner / meaning | Treatment |
|---|---|---|
| `recentChatsSettings` | Native recent-chat display settings | Read-only from TLE Gallery Home |
| `pinnedChats` | Native pinned-chat records | Read-only source for Gallery Home |
| `freesiaGallerySettings` | Gallery Home columns, rows and display mode | Preserve exact JSON object |
| `freesiaGalleryPinnedCharacters` | Gallery Home character pins | Preserve exact JSON object |
| `freesiaGalleryDetailPinnedChats` | Gallery Home detail-view pinned chats | Preserve exact JSON object |
| `global-batch-replace-browser-key` | Namespace UUID for browser-local batch-replace configuration | Preserve; it determines the matching `gbr:<uuid>:batch-config` IndexedDB/localStorage record |

## 6. TT ABI v2 extension store

The Organizer batch-replace integration uses the verified TT extension store under namespace:

`global-batch-replace`

Known records include:

- JSON key `dataset`: current dataset ID and data-root binding.
- JSON table `datasets`: archived dataset-binding records.
- JSON table `transactions`: backup manifests.
- Blob keys referenced by transaction manifests: `.before.json`, `.after.json`, and optional `.png` image assets.

The namespace also contains dynamically generated backup IDs and blobs. Preserve the **entire namespace**, not only the currently selected dataset. Rebuild access must use TT ABI v2 `api.extension.store` methods and must fail closed if the required methods are absent. Do not emulate this store with localStorage or ST APIs.

## 7. Non-persistent runtime identifiers

The following globals are runtime ownership/coordination handles, not migration records:

- `__TAVERN_LAYOUT_ENGINE_V02__`
- `__TLE_REMOTE_LOADER_STABLE_V1__`
- `__TLE_REMOTE_BOOTSTRAP_V1__`
- `__TLE_PERFORMANCE_SAMPLER_V1__`
- `FreesiaGalleryHome`

The rebuild may replace these only through the existing lifecycle/health-check contract. They are not user-data stores.

## 8. Migration implementation order

The Core exposes a read-only `storage-inventory` service and an explicit `storage-migrations` registry. Inventory scans never write storage or return raw values/records. They report allowlisted key presence (including the disguise-enabled key), old/new module-settings counts, migration-marker count, known IndexedDB store counts, and only a count (not names) for unclassified databases. Account-storage values are not returned; TT extension-store contents are not enumerated or read.

Sixteen concrete migration definitions are registered: navigation, Information Station, global search, chat shortcut, Gallery Home toggle, Session tools, Fade, Scroll Bottom, Session Mask, diagnostics, host compatibility, Session Companion, Session Shortcuts, Session Floor, Organizer folds, and the generic old Core module-settings namespace. The generic migration preserves each module ID and schema version. Values are normalized into JSON for the Core v3 settings API; conflicts never overwrite existing v3 values. Navigation also retains the old desktop-label fallback when no explicit mode exists.

Migration planning is read-only. Execution requires an explicit confirmation flag, re-inspects after writing, requires the source and destination to remain present, and requires destination read-back plus source-retention verification before writing its completion marker. Completed markers are checked against live source and destination data on every subsequent plan/run. The original source is never intentionally removed. No migration has been executed; all user data remains in its original location.

1. Add a read-only inventory/diagnostic report for the above keys and databases. Do not collect raw API credentials, tokens, cookies, passwords, prompt text, chat contents or character/world-book bodies.
2. Implement per-owner, per-schema migration adapters. Keep legacy keys and DBs intact.
3. Test empty, populated, malformed, quota-failure, IndexedDB-blocked, partial-write and rollback cases.
4. Test ST localStorage/IndexedDB and TT localStorage/IndexedDB/ABI-v2 extension store independently.
5. Only after acceptance may an explicit cleanup plan be proposed for caches that are proven obsolete. User data and third-party-owned keys remain untouched.

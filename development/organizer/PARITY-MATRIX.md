# Organizer legacy-to-Core-v3 parity matrix

**Audit date:** 2026-12-06  
**Branch:** \`rebuild/tle-runtime-20261206\`  
**Status:** Source audit complete; implementation and host acceptance are incomplete.  
**Release rule:** No Core API v3 Test candidate is publishable until every required row below is implemented, covered by focused tests, and accepted on the same candidate in ST and TT.

This document distinguishes three separate systems which must not be conflated:

1. The Organizer resource workspace (resource grouping and native resource deletion).
2. The Information Station quick catalog (preset/API/model/reasoning/world-info/theme/character/persona switching).
3. Character chat-file management (a separate Organizer page with chat-specific protections).

## 1. Authoritative legacy behavior

Legacy reference: \`development/organizer/TLE.js\` (current API v2 source reference).

- Information Station modules are declared at lines 6908–6920.
- Organizer group schema is declared at lines 7558–7575.
- Legacy Organizer deletion categories are explicitly restricted by \`QUICK_DELETE_MODULES\` at lines 8666–8680.
- The visible Organizer resource tabs are \`QUICK_RESOURCE_MODULES\`, derived from those deletable categories. API/model is deliberately excluded from the Organizer tabs; it remains a quick catalog / group-schema category and is search/select only.
- Character World Book is also excluded from the Organizer tabs.
- Chat files are a separate Organizer page and are not a resource category in the quick-group list.

The seven actual legacy Organizer resource categories are therefore **character cards, World Info, presets, reasoning formats, User Persona, UI themes and backgrounds**. API/model must not gain a delete action.

## 2. Category parity

| Category | Legacy source and native operation | Core API v3 current owner | Current status / required work |
|---|---|---|---|
| Character cards | \`quickCatalog('character')\` reads \`context.characters\`, avatar and tags; deletion imports \`/script.js\` and calls \`deleteCharacter(avatars, { deleteChats: false })\`; then re-lists to verify. | \`runtime/core/resource-catalog.js\` lists cards, tags and avatar thumbnails. Host Adapter allows \`/script.js\`. | **PARTIAL.** Workspace tab and native bulk deletion are missing. Must preserve \`deleteChats:false\`, revalidate avatars immediately before deletion, verify each removed card, and never delete its chat files as a side effect. |
| World Info | \`/scripts/world-info.js\`: \`world_names\`, \`world_info\`, \`selected_world_info\`; stable name identity; binding status from primary character bindings, \`charLore.extraBooks\`, orphan references and global enablement. Filters: all / bound / unbound / suspected orphan / global. Explicit scan calls \`context.unshallowCharacter(index)\` for shallow cards. Delete calls \`deleteWorldInfo(name)\`; remove matching \`charLore.extraBooks\` and persist with \`saveSettingsDebounced\` before deletion when extra links exist. | \`resource-catalog.js\` builds binding metadata and stable name keys; Host Adapter allows \`/scripts/world-info.js\`. | **PARTIAL.** Listing and binding metadata exist, but the Organizer workspace has no category tab, filter bar or explicit scan action; native deletion and safe extra-link cleanup are missing. Unknown bindings must remain “待核对”; never classify them as unbound while cards remain shallow. |
| Presets | Native preset selector \`#settings_preset_openai\`; deletion uses \`getPresetManager('openai').deletePreset(label)\`. | \`resource-catalog.js\` lists and applies native preset options. | **PARTIAL.** Workspace tab and deletion are missing. Preserve native manager API, revalidate current options, and protect the reserved \`GUI\` preset. |
| Reasoning formats | Native \`#reasoning_select\`; deletion uses \`getPresetManager('reasoning').deletePreset(label)\`. Existing TT lazy/parked-panel behavior must be retained. | \`resource-catalog.js\` lists/applies reasoning formats and caches the current label. | **PARTIAL.** Workspace tab and deletion are missing. Preserve the TT control-mount contract, use the native preset manager, revalidate before deletion, and protect \`GUI\`. |
| User Persona | Reads \`powerUserSettings.personas\` and \`persona_descriptions\`; applies with \`/scripts/personas.js:setUserAvatar\`; deletes through native \`/persona-delete\` slash command. | \`resource-catalog.js\` contains list/apply logic. | **BROKEN/PARTIAL.** Host Adapter's exact import allowlist currently omits \`/scripts/personas.js\`, \`/scripts/power-user.js\` and \`/scripts/slash-commands.js\`; workspace tab and deletion are missing. Add only these exact, tested capabilities. Slash-command errors and aborts must count as failures. |
| UI themes | Native \`#themes\` list; deletion POSTs \`/api/themes/delete\`; if deleting the active theme, select a remaining fallback or reset the native theme setting and persist it. | Host Adapter \`listThemes/getActiveTheme/withThemeControl\`; Organizer \`deleteThemes\`. | **MOSTLY IMPLEMENTED.** Keep the existing active-theme fallback, native event dispatch and post-delete verification. Add category to the unified workspace without changing existing keys \`JSON.stringify(['themes', themeName])\`. |
| Background images | Native \`/scripts/backgrounds.js\` plus \`/api/backgrounds/all\` and \`/api/backgrounds/delete\`; exclude current global and current-chat backgrounds; re-check active use before every delete. Backgrounds are Organizer-only and never enter quick-switch. | \`resource-management.js\` lists and deletes backgrounds with fresh per-item protection checks. | **PARTIAL.** Category and deletion exist. Current rows have no image preview. Add a safe preview URL derived from the verified native background path; retain active global/chat protection and per-item revalidation. |
| Character chat files | Separate page; \`/api/chats/search\` / \`/api/chats/delete\`; character chats only (not groups); protect current chat; revalidate after async character unshallow; repair default-chat pointer; emit native chat-deleted event and clear Gallery pinned-chat references. | \`resource-management.js\` and Organizer chat page. | **IMPLEMENTED IN SOURCE/CI.** Keep separate from character-card deletion. Re-run focused ST/TT host tests after changes to shared resource services. |

### Explicit non-delete category

**API connection / model:** Legacy \`ORGANIZER_GROUP_MODULES\` and shared group schema retain this category, but \`QUICK_DELETE_MODULES\` excludes it and the legacy UI says it is search-only. It must not be exposed as a deletable Organizer resource category. Keep native connection-profile and model selectors under the Information Station quick catalog. Never delete or rewrite API credentials/configuration from Organizer.

## 3. Shared group and workspace behavior

| Behavior | Legacy contract | Core API v3 status |
|---|---|---|
| Storage | \`tle.quickGroups.v2\`; one-time v1 migration; independent \`groupsByModule\` and \`assignments\` per module. | Core \`resource-catalog.js\` supports schema-v2 storage and v1 migration. Preserve all existing IDs and assignments. |
| Group operations | Create, rename, keyword/icon metadata, assign selected resources, ungroup, filter all/ungrouped/custom group, multi-select group deletion. Deleting a group moves its resources to ungrouped; it never deletes resources. | Workspace supports create/edit/assign/ungroup and single-group deletion. **Multi-select group deletion is missing.** |
| Automatic grouping | Apply group keyword rules first; then infer shared name prefixes only when at least two items match. Never overwrite existing manual assignments; reuse same-name groups. | **MISSING.** Port as a deterministic pure helper with focused tests; no background/automatic mutation. |
| Backup | Schema-v2 export/import across all categories; validate duplicate IDs/names and assignment references before replacing data. | Core service and workspace support schema-v2 backup import/export. Keep strict validation and all-category preservation. |
| Theme Manager Lite import | Read-only import from Theme Manager Lite v2 local groups, with legacy “已标记” fallback; replace only the TLE theme group/assignment slice after explicit confirmation. | **MISSING.** Must remain read-only toward Theme Manager keys and only replace the TLE \`theme\` slice. |
| Search | Search label, details, tags/metadata, section and assigned group name. | Workspace supports generic label/detail/search and group-name matching; verify all new catalog fields. |
| World Info status | Independent global-enabled and character-bound status; unloaded cards create “待核对”; explicit scan can load metadata. | Catalog builds statuses; workspace filters and scan controls are missing. |
| Resource deletion | Confirm, re-fetch current catalog, validate selected stable keys, use the category's native delete API, verify removal, report success/failure/skipped separately, then clear assignments only for confirmed deletions. | Background/chat and theme have dedicated logic. Five category delete operations are missing. |

## 4. Host capability gaps

Current source: \`runtime/core/host-adapter.js\`.

The exact \`importHostModule\` allowlist includes \`/script.js\`, \`/scripts/backgrounds.js\`, \`/scripts/utils.js\` and \`/scripts/world-info.js\`. The legacy parity paths still needed are:

- \`/scripts/personas.js\`
- \`/scripts/power-user.js\`
- \`/scripts/preset-manager.js\`
- \`/scripts/slash-commands.js\`

Add them as exact allowlisted paths only, with ST and TT adapter tests. Do not restore unrestricted dynamic imports or expose raw Tavern globals to feature packages.

## 5. Test evidence and missing acceptance

Existing focused tests:

- \`tests/runtime/core/resource-catalog.test.mjs\`: native lists and apply behavior.
- \`tests/runtime/core/resource-management.test.mjs\`: background and character-chat listing/deletion, including TT host fixture.
- \`tests/runtime/organizer/resource-workspace.test.mjs\`: current three-pane workspace, themes/backgrounds/chats, grouping and backup workflow.
- \`tests/tle-organizer-worldbook.test.mjs\`: legacy API v2 reference behavior; not proof that v3 workspace implements it.

Required new/expanded tests:

1. All seven Organizer category tabs render and load through the v3 catalog; API/model remains excluded from Organizer delete tabs.
2. Character-card deletion uses \`deleteChats:false\`, revalidates the avatar and verifies removal.
3. World Info binding filters, unloaded-card “待核对”, explicit unshallow scan, extra-link cleanup and save failure behavior.
4. Preset/reasoning deletion uses the correct native manager and skips GUI.
5. Persona list/apply/delete uses exact allowlisted modules and the native slash-command executor.
6. Active theme fallback and active global/chat background protection remain intact.
7. Multi-select group deletion, keyword/prefix auto-grouping, Theme Manager Lite import and all-category backup round-trip.
8. Same focused contract suite runs against both ST and TT adapters; unsupported host APIs fail closed without mutation.

## 6. Implementation order

1. Add the five missing Organizer category tabs using the existing v3 Resource Catalog; keep API/model outside the delete-capable Organizer tabs.
2. Add safe native deletion for character cards, presets, reasoning formats and Persona, with fresh catalog revalidation and post-delete verification.
3. Add World Info workspace filters, explicit shallow-card scan and safe native deletion/extra-link cleanup.
4. Restore group multi-delete, deterministic auto-grouping and read-only Theme Manager Lite import.
5. Add background previews without changing the underlying deletion API.
6. Run focused ST/TT tests, full regression and a same-candidate host acceptance round.

**Do not publish Test Core 0.3.383 until all rows required for the Organizer are PASS.** A successful package build or isolated service test is not feature parity.


## 7. Verification update — 2026-12-06

The category rows above are now superseded by this implementation status. This records automated Core API v3 evidence only; it does not claim real ST/TT host acceptance.

| Category / behavior | Current Core API v3 status |
|---|---|
| Character cards | **PASS IN CI:** category tab, native delete with \`deleteChats:false\`, fresh validation, post-delete verification, chat preservation and avatar thumbnail |
| World Info | **PASS IN CI:** all/bound/unbound/orphan/global filters, explicit shallow-card scan/progress, unknown-state protection, native delete, \`charLore.extraBooks\` cleanup, save and rollback |
| Presets | **PASS IN CI:** native manager delete, fresh option validation, reserved GUI protection and post-delete verification |
| Reasoning formats | **PASS IN CI:** native reasoning manager delete, fresh option validation, GUI protection and post-delete verification |
| User Persona | **PASS IN CI:** native list/apply/delete, slash-command error/abort handling, post-delete verification and avatar thumbnail |
| UI themes | Existing native delete/fallback implementation remains covered by regression |
| Background images | Listing, native delete and active-use protection exist; **background preview remains pending** |
| Character chat files | Separate page, current-chat protection, pointer repair, delete event and Gallery pin cleanup remain implemented |
| Group operations | **PENDING:** multi-select group deletion; deletion must only ungroup resources |
| Automatic grouping | **PENDING:** deterministic keyword-first/shared-prefix grouping, never overwriting manual assignments |
| Theme Manager Lite import | **PENDING:** read-only source import, explicit confirmation, replace only TLE theme grouping slice |

The exact Host Adapter allowlist now includes the required \`/scripts/personas.js\`, \`/scripts/power-user.js\`, \`/scripts/preset-manager.js\` and \`/scripts/slash-commands.js\` paths. It remains an exact allowlist; unrestricted dynamic imports were not reintroduced.

**Bootstrap contract:** Permanent Bootstrap 1.0.6 is byte-identical to \`main\` and unchanged. It is not part of the v3 rewrite. Core v3 retains the existing \`__TAVERN_LAYOUT_ENGINE_V02__\` host-facing global; Loader/manifest/Core bytes are the remote-updatable layers.

**Test channel:** Test Loader 0.3.9 currently still points to the old integration branch and Test manifest 0.3.382/API v2. Repointing this manifest and its pinned Test Runtime feed is a release task after feature parity, not a Bootstrap update.

Latest CI: Core API v3 build 0.3.383, 348,298 bytes, 10 packages; affected Organizer scope workflow 47596798490 PASS; full release regression workflow 47596798390 PASS. No Test or Stable release was published.


## 8. Organizer group and preview verification — 2026-12-06

| Feature | Core API v3 implementation | Evidence |
|---|---|---|
| Multi-select group deletion | Removes selected group records; affected resource assignments become ungrouped. It does not call any resource deletion API. | Organizer workspace end-to-end test verifies all underlying background resources remain after deleting multiple groups. |
| Automatic grouping | Keyword rules execute first; then shared-prefix buckets. Existing assignments are preserved; inferred new groups require at least two unassigned resources; IDs are deterministic. | \`group-tools.test.mjs\` and Organizer workspace test. |
| Theme Manager Lite v2 import | Reads the source key without writing to it; explicit confirmation; replaces only \`groupsByModule.theme\` and \`assignments.theme\`. | Organizer workspace test verifies source key and background grouping remain unchanged. |
| Background previews | Uses native \`getBackgroundPath(filename)\`; only same-origin HTTP(S) paths are exposed to the UI. Cross-origin and non-HTTP(S) URLs are rejected. Lazy image rendering; no change to active-background delete protection. | Resource Management URL validation test and Organizer workspace preview-render test. |

Affected-scope rebuild workflow **47631623740 — PASS**. Latest full rebuild regression **47632215131 — PASS**. Latest full release regression **47632215158 — PASS**. These are automated tests; same-candidate ST/TT real-host acceptance remains pending.


## 9. Current authoritative Organizer parity status — 2026-12-07

This section supersedes the historical `PENDING` labels in sections 2, 5, 6, 7 and 8. The older rows are retained as an audit trail, not as the current implementation status.

| Category / behavior | Current Core API v3 status | Evidence |
|---|---|---|
| Character cards | **PASS IN CI:** category tab, avatar thumbnail, fresh identity validation, native delete with `deleteChats: false`, post-delete verification; chat files preserved | `resource-workspace.test.mjs`, `resource-management.test.mjs` |
| World Info | **PASS IN CI:** all/bound/unbound/orphan/global filters, shallow-card scan, unknown-state protection, native delete, extra-book cleanup and rollback | `resource-workspace.test.mjs`, `resource-management.test.mjs` |
| Presets and reasoning formats | **PASS IN CI:** native preset managers, fresh option validation, post-delete verification and reserved GUI protection | `resource-management.test.mjs`, `resource-workspace.test.mjs` |
| User Persona | **PASS IN CI:** native list/apply/delete, exact host-module allowlist, slash-command failure/abort handling and post-delete verification | `resource-management.test.mjs`, `resource-workspace.test.mjs` |
| UI themes | **PASS IN CI:** native deletion, active-theme fallback, read-back verification and in-place refresh without page reload | `resource-workspace.test.mjs`, `st-batch-integration.test.mjs` |
| Background images | **PASS IN CI:** native same-origin preview URLs, lazy previews, active global/chat use protection and verified deletion | `resource-management.test.mjs`, `resource-workspace.test.mjs` |
| Character chat files | **PASS IN CI:** separate page, current-chat protection, fresh identity validation, default-chat pointer reconciliation, native delete event and Gallery pin cleanup | `resource-management.test.mjs`, `resource-workspace.test.mjs` |
| Group operations | **PASS IN CI:** multi-select deletion only ungroups resources; keyword-first/prefix auto-grouping is deterministic and preserves manual assignments | `group-tools.test.mjs`, `resource-workspace.test.mjs` |
| Theme Manager Lite v2 import | **PASS IN CI:** source storage is read-only; only the TLE theme grouping slice is replaced | `resource-workspace.test.mjs` |
| Backup and search | **PASS IN CI:** schema-v2 export/import, category-specific groups and search filtering/selection behavior | `resource-workspace.test.mjs` |

Focused Organizer run **47677008059 — PASS** (8 test files; isolated `organizer@1.0.1` build, 229,692 bytes). Full Runtime PR run **47677129777 — PASS** (14 scopes; 55 test files; 12 package builds).

**Host gate remains separate:** same-candidate real SillyTavern and TavernAI 2.4 acceptance is not yet recorded. Do not equate automated CI with real-host acceptance.

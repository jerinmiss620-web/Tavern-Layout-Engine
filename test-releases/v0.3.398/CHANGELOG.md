# v0.3.398

# Test Core 0.3.398

## Engine Diagnostics and Performance Sample v6

- Restore Engine Diagnostics as an independent, opt-in Core service. Error capture remains off by default; when enabled it keeps at most 30 sanitized in-memory error records and supports clear, copy and debugger fallback.
- Diagnostic reports include bounded host, viewport, Core and module-health metadata. They exclude chat messages, prompts, character cards, World Info content, form values, raw storage and API credentials.
- Restore the floating diagnostics entry and manual Performance Sample v6 start/stop/export controls.
- Attribute Core module initialization/disposal, Core event callbacks and verified Runtime package sources to their owning module.

## Loader update management

- Restore channel-aware Core and Loader update controls in Engine Hub.
- Test Loader 0.3.9 remains manual-confirmation only. Test mode does not expose Stable Loader self-update or silent automatic installation.
- Stable Loader automatic update, adoption, self-update and rollback remain routed through the existing Bootstrap-managed Stable API.
- Opening or refreshing Engine Hub does not perform a remote update check or install anything. An explicit successful remote check is required before displaying a checked remote version.
- Preserve the user's explicit automatic-update opt-out.

## Core safety and Engine Hub parity

- Add Core-wide pause and resume controls. Pause stops enabled feature packages while keeping Engine Hub available; resume restarts the enabled packages.
- Add confirmed emergency Core restore. It unloads Core-owned packages and UI, releases active surface leases and restores the native interface without destroying the independently owned Loader or changing Bootstrap 1.0.6.
- Restore the five independent Native Fold areas and the optional script management entries for Theme Wallpaper v4.1 and Freesia Override v1.88.7.
- Restore Host Compatibility controls, independent Information Station provider preferences and channel-aware update status in Engine Hub.
- Enforce exclusive surface ownership: Engine Hub suspends Navigation, Information Station, Quick Switch and Organizer while open, then restores their prior accessibility and style state on close or teardown.
- Preserve Engine Hub route registration, settings refresh on reopen and complete route/style/root cleanup.

## Retained behavior

- Retain the fixed-width Navigation rail and the Information Station provider/quick-switch behavior restored in the 0.3.390 source candidate.
- Retain the automated no-reload UI-theme deletion path and its resource-management regression coverage. Real-host ST/TT observation remains part of acceptance.
- Keep the existing independent feature-package boundaries and Core API v3 runtime contract.

## Versions

- Core 0.3.398
- Information Station 1.0.3
- Navigation 1.0.5
- Organizer 1.0.3
- Test Loader 0.3.9 (source and installer bytes unchanged)
- Stable Core 0.3.369 and Stable Loader 0.3.9 unchanged
- Permanent Bootstrap 1.0.6 unchanged and not re-imported

## Release constraints

- Test-only candidate; this is not a Stable release or promotion.
- Do not replace or overwrite Test Core 0.3.385 or any immutable artifact path.
- Real SillyTavern and TavernAI 2.4 acceptance is required before any Stable promotion.
- Bootstrap 1.0.6 remains the permanent one-time installer and is not upgraded.

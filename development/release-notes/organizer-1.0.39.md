# Organizer 1.0.39 — v2 resource workspace and persistent theme sync

- Replaces the three-column resource workspace with a top horizontal category bar, a left group directory, and a wide resource list.
- Combines resource search, background list/grid selection, and list-level operations into a responsive toolbar.
- Moves selection-dependent operations into a floating batch bar that appears only while resources are selected.
- Keeps the Theme Manager Lite sync action in the global Organizer toolbar. When clicked from another category, it switches to UI Themes, loads the native theme inventory, and then runs the existing guarded import/confirmation/persistence flow.
- Retains the existing group schema, resource APIs, Theme Manager Lite source read-only behavior, and unrelated resource categories.
- All visible colors remain sourced from SillyTavern SmartTheme variables; native Tavern controls retain their host-provided skins.
- No Core, Stable, Loader, Bootstrap, or permanent installation contract changes.

# v0.3.454

# TLE Test Core 0.3.454

## Mobile background rename popup

- On mobile, background renaming now opens the Tavern-native input popup instead of placing an inline editor inside the resource list.
- The popup keeps the original file extension, includes the existing reference warning, and provides explicit Confirm / Cancel actions.
- The popup follows iOS VisualViewport changes so the input and actions remain inside the visible area when the system keyboard opens.
- Popup viewport listeners are removed on close. Desktop continues to use the existing inline editor.
- Added an Organizer-scoped Host Service capability for the native input popup; raw Tavern Context remains unavailable to Organizer and unrelated modules do not receive this capability.
- Added regression coverage for popup cancellation, extension preservation, keyboard-driven repositioning, listener cleanup, real rename execution and module-scoped Host Service access.

Organizer package: **1.0.37**.

This is a Test-only candidate. Stable Core 0.3.369, Stable Loader 0.3.9 and Permanent Bootstrap 1.0.6 remain unchanged.

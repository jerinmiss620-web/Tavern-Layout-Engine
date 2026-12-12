# Test Core 0.3.387

## Restore Engine Hub chat-control parity

- Restore the legacy `#tle-control-panel` anchor so Session Shortcuts can attach its settings page.
- Restore user-facing controls for Session Tools, Mask Hero, Chat Quick Actions, Scroll Bottom, Chat Fade and Chat Fade bottom padding.
- Expose active package APIs through Core only while their owner package is active.
- Wire Engine Hub controls to the actual Session Mask, Chat Fade and Scroll Bottom APIs.
- Restore Chat Tools master enable/disable and New / Close / Files quick-action buttons.
- Preserve the TLE flower mark and deterministic Organizer -> Information Station -> Engine Hub rail order.

## Versions

- Core 0.3.387
- Navigation 1.0.3
- Information Station 1.0.2
- Organizer 1.0.2
- Test Loader 0.3.9

## Release constraints

- Test-only candidate.
- Stable Core 0.3.369 and Stable Loader 0.3.9 unchanged.
- Permanent Bootstrap 1.0.6 unchanged.
- Real ST and TT 2.4 host acceptance remains required.

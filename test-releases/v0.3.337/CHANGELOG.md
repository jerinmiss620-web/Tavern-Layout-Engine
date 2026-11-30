# TLE Test Core v0.3.337

## Gallery Home 1.1.20

- Restore the native SillyTavern large description editor popup and its 90dvh sizing.
- Scope the editor layout to its own native popup; keep the textarea flexible and Save/Cancel controls at the bottom.
- Restore reliable native character-management drawer opening before entering the selected character editor.
- Preserve V1/V2 character-card description save payloads and retry behavior.
- Show the actual Gallery Home implementation version in the TLE Engine panel.

## Session Companion 1.0.3

- Cache the native prompt-manager import and deduplicate concurrent initialization.
- Avoid eager prompt-manager loading when no role-specific overlay needs restoration.
- Reuse the preflight manager and indexed prompt identifiers when the native preset context is unchanged.
- Preserve baseline recovery, locked/missing-entry safety checks, per-role isolation and the native save bridge.

## Compatibility

- Stable Core v0.3.314, Stable Loader Runtime 0.3.7 and Bootstrap v1.0.6 remain unchanged.
- Gallery Home 1.1.20 and Session Companion 1.0.3 are promoted through Stable API v2.
- Test Loader 0.3.8 remains in use; its existing channel URL is retained as a compatibility alias.

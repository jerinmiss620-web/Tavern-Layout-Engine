# v0.3.475

# TLE Test Core v0.3.475 — Preset Companion and preset transition arbitration

## Features

- Add the independent `preset.companion` package. Each chat-completion preset can store its own reasoning-format binding.
- Apply a preset's bound reasoning format when the user switches presets. Use the host's native preset-change event when the optional `PRESET_CHANGED` event is unavailable, including SillyTavern compatibility.
- Coordinate preset bindings with Session Companion role plans:
  - If the preset and role plan specify the same reasoning format, skip the redundant write.
  - If they differ, ask which format should take precedence.
  - Choosing the preset format replaces the reasoning format in the role plan and persists the updated plan.
  - Choosing the role-plan format preserves the role-specific choice.
- Preserve existing Organizer resource-group assignments when preset identities migrate from legacy value-based keys to stable identities.
- Retain compatibility with existing preset data and avoid polling or global DOM observers.

## Package updates

- `preset.companion` 1.0.0 — new independent package.
- `session.companion` 1.0.7 — preset/role-plan transition arbitration.
- `information-station` 1.0.27 — legacy preset group assignment compatibility.

## Desktop layout

- Include the Issue #200 Session Companion desktop plan-manager sizing correction (`min-height: 0`) in the combined candidate. This candidate is based on the Issue #200 work branch; validate the desktop dialog together with the preset workflow.

## Validation

- Full automated regression passed on source commit `420e301deca7ce1a113201ee88e607dbd1c50f4f` (GitHub Actions run 49173813220).
- The guarded release pipeline will rebuild the immutable Core and all 12 Runtime packages, run release validation, publish the Test-only feeds, and verify remote hashes.
- ST Windows, ST iPhone, and TT iPhone real-host acceptance remains pending.

This is a Test-only candidate. Stable Core 0.3.369, Stable Loader 0.3.9, and permanent Bootstrap 1.0.6 remain unchanged. Do not promote this candidate to Stable before real-host acceptance.

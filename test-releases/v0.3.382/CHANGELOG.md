# v0.3.382

# Test Core v0.3.382 · Theme deletion no-reload candidate

## Included

- Remove the unconditional delayed Tavern page reload after successful UI theme deletion.
- Refresh the Organizer resource catalog in place after deletion and verify the deleted entry is absent.
- Preserve the native theme deletion API, active-theme fallback selection and resource-group cleanup.
- Correct the Test Loader 0.3.8/Core remote-version display: read the startup check result from bounded Loader diagnostics, distinguish checking/failure/not-checked states, and retain the exact status message.
- Keep the no-reload regression guard attached to the actual Core resource-deletion flow.

## Verification

- Full repository regression, Test Loader status-parser cases and immutable Test artifact verification are required before this candidate is published.
- The same immutable candidate must be accepted in both SillyTavern and TauriTavern.
- Host acceptance must confirm that deleting a UI theme does not reload the Tavern page and that the Organizer list updates correctly.

## Release boundary

- Test channel only. This is not a Stable promotion.
- Stable Core 0.3.369, Stable Loader 0.3.9 and Permanent Bootstrap 1.0.6 remain unchanged.
- Core API v3 feature packages remain staged until the actual Core entry consumes the pinned Runtime package manifest. This candidate must not be described as completing the Core v3 cutover.

## Candidate gate

- Publication is conditional on the guarded Test release pipeline passing. A source commit or passing development CI alone does not constitute delivery.

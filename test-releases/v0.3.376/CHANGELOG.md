# v0.3.376

# Test Core v0.3.376

- Fix the Organizer workspace host-context bridge: obtain the live context through `SillyTavern.getContext()` instead of an undeclared ambient identifier.
- Add a Chromium regression that removes the test fixture's ambient `context` binding and verifies the exact host context is passed to Organizer Resources.
- No Stable Core, Stable Loader, Test Loader, or Permanent Bootstrap changes.

# v0.3.385

# Test Core 0.3.385

## Navigation rail layout correction

- Keep icon-only navigation at the existing 68px rail width.
- Give labels mode a dedicated 184px rail and information mode a dedicated 232px rail, each capped to the available viewport width.
- Preserve the fixed-position navigation contract so the reading column does not reflow.
- Retain full native/custom navigation labels in title attributes for accessible identification.
- Add regression assertions for both text modes.

## Release constraints

- Test-only candidate.
- Test Loader 0.3.9 unchanged.
- Stable Core 0.3.369, Stable Loader 0.3.9 and Permanent Bootstrap 1.0.6 unchanged.
- Real SillyTavern and TavernAI 2.4 acceptance is required before promotion.

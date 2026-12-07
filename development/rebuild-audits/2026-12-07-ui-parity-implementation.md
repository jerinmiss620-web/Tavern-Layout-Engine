# TLE UI parity implementation checkpoint

## Authoritative baseline

- Stable source: `releases/v0.3.369/TLE.js`
- Baseline commit: `13cba196d752a6b28ceda41b8c86c82a9c46dc9b`
- Baseline SHA-256: `2509d213d85d27d12c6a14367b4f00fc10aa93ea5b15dbd6fcc4cb3eaec070e3`
- Development branch: `rebuild/tle-runtime-20261206`
- Stable release pointer and Bootstrap 1.0.6 remain untouched.

## Architecture rule

The 0.3.369 source is the product's visual and interaction contract, not a code architecture template. Its CSS and DOM contracts are assigned to the v3 module that owns each surface. No feature package imports another feature package. Native host DOM transformations are isolated in the independent `host.workspaces` package and restored on disposal or mobile breakpoints.

## Implemented

- Navigation: original rail CSS and 68px/44px geometry; horizontal identity/actions header; legacy body attributes; native drawer-compatible nav entries; original Engine Hub entry structure.
- Information Station: original `.tle-sidebar-info` and `.tle-info-*` styling/DOM aliases; v3 registry and independent display/quick/jump settings remain.
- Engine Hub: original side Drawer surface and panel typography/sections/rows; v3 Core UI service and module lifecycle remain.
- Chat Tools and Quick UI: original panel/modal/picker CSS is injected by their owning Core components.
- Organizer: original organizer CSS is restored into the Organizer resource-workspace owner; v3 resource logic remains.
- Desktop host workspaces: the original character gallery, User Persona gallery, preset split and character identity/content split are restored by an independent `host.workspaces` package.

## Tests

- Navigation tests assert the legacy DOM/CSS contract and preserve v3 API behavior.
- Host workspace tests cover desktop layout, mobile no-op and restoration of original DOM order/ownership.
- Package manifest changes require full runtime CI.

## Explicitly unchanged

- Permanent Bootstrap 1.0.6.
- Stable 0.3.369 artifact and Stable release pointer.
- Existing storage keys and user settings.
- Core API v3 lifecycle, package isolation and Loader contracts.

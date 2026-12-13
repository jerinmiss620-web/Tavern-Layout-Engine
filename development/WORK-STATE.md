# Active checkpoint · Issue #131 + Issue #200 · Test Core 0.3.475 published

- Repository: `jerinmiss620-web/Tavern-Layout-Engine`
- Feature branch: `rebuild/issue-131-preset-reasoning-20261214`
- PR #207 remains Draft and is stacked on Issue #200 / PR #206 (`rebuild/issue-200-companion-manager-desktop-sizing-20261214`).
- Test Core **0.3.475** and Test Loader **0.3.14** are published to the Test compatibility feed.
- Test Runtime Feed **0.3.475** contains 12 independent packages, including `preset.companion 1.0.0`.
- Issue #131: per-preset reasoning-format bindings and preset/role-plan transition arbitration.
- Issue #200 dependency: Session Companion desktop plan-manager sizing correction; included in this combined Test candidate.
- Other package pins: `session.companion 1.0.7`, `information-station 1.0.27`.
- Guarded Test release workflow 49177569288 passed; the release checkpoint is `remote-verified`, status `complete`.
- The release pipeline passed candidate regression, local feed verification, compatibility-feed synchronization, remote SHA-256/byte-length verification, and remote Loader verification.
- Incremental runtime CI 49177819947 passed after updating the negative unpublished-package fixture for the now-published 12-package feed.
- Stable Core **0.3.473** is unchanged (SHA-256 `62b57f1cf5fa859279bd135ecdc88c93499cc7f78361d0d703fa9f36465c8712`).
- Stable Loader **2.0.0** is unchanged (SHA-256 `43506ddac9d7682adcf7614e8824ed0f684f7e87f546418682163f9afef724fa`).
- Permanent Bootstrap **1.0.6** is unchanged.
- ST Windows, ST iPhone, and TT iPhone real-host acceptance remains pending. Keep PR #207 Draft and do not promote this candidate to Stable until that acceptance is complete.

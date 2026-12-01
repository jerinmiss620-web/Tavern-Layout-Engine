# Test v0.3.345 validation

## Automated verification
- PASS — full-source regression, Core build consistency, compatibility and publication guards: [feature push run #46594382887](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/46594382887)
- PASS — pull-request validation, Stable baseline checks, pinned remote artifacts and runtime-chain replay: [PR run #46594389296](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/46594389296)
- PASS — installed Test Loader feed branch mirror, full-source regression and pinned remote artifact verification: [integration push run #46594616567](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/46594616567)
- PASS — Test Core SHA-256 and UTF-8 byte size match `channels/test.json` (`7bf8d4237b2800c2745bcf5d02edfd0c101c11bb01da6586396812cdb5d86742`, 934050 bytes).
- PASS — disabled Test importer embeds the exact Test Core bytes.
- PASS — Session Shortcuts 2.3.0 immutable module-manifest pin, source SHA-256 and byte size match (`e27491acf69906f45e12d8c1f96625a4d54e7b2fc7592a2d81d8ac8f6ce19783`, 40515 bytes).

## Manual device verification
- Pending — SillyTavern / TauriTavern desktop direct-icon and dynamic native-drawer checks.
- Pending — mobile swipe-from-「···」 and double-click checks.
- Stable Core v0.3.315, Stable Loader 0.3.7 and Bootstrap 1.0.6 remain unchanged.

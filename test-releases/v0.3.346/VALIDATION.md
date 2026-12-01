# Test v0.3.346 validation

## Automated verification
- PASS — full-source update simulation, compatibility and publication guards: [feature push run #46598119667](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/46598119667).
- PASS — PR validation, Stable baseline, remote manifests, immutable artifacts and downloaded runtime-chain replay: [PR run #46598127255](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/46598127255).
- PASS — Test Loader 0.3.8 feed mirror, full-source update simulation and pinned Test channel / remote artifact verification: [feed mirror run #46598827278](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/46598827278).
- PASS — Test Core SHA-256 and UTF-8 byte size match `channels/test.json` (`d72187a4796482486d08b3ee2bc21471f24bdf07386b60717f81de281de8e899`, 934044 bytes).
- PASS — disabled Test importer embeds the exact Test Core bytes.
- PASS — Session Shortcuts 2.4.1 immutable module-manifest pin, source SHA-256 and byte size match (`1bb8756477ed52fc75556a3a64c654b99c40864cdd203a94a86c46fe13032d4b`, 40091 bytes).
- PASS — Test Loader feed branch mirror commit: `7585a96d2d6a81070a62c4c894cfe3938d09472f`.

## Manual device verification
- Pending — SillyTavern / TauriTavern desktop direct shortcuts appear beside 「···」 and never in the navigation drawer.
- Pending — PC and mobile settings columns align; native option names match the navigation labels.
- Pending — mobile swipe starts on 「···」; double-click still opens the selected target.
- Stable Core v0.3.315, Stable Loader 0.3.7 and Bootstrap 1.0.6 remain unchanged.

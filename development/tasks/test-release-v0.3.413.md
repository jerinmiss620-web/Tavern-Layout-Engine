# Test Core 0.3.413 release record

<badge>Remote verified</badge>

- Workflow: [47962497948](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47962497948)
- Compatibility branch: `integration/phase-3.6.3-scroll-bottom-20261130`
- Compatibility branch head: `de2303b35490d0d33e21eb9bccd590e343353f27`
- Test manifest blob: `5bc122a987a4c40ba33931705bdf127ee1705f85`
- Runtime package feed blob: `e7281990d68f2968e2d5243b49913e16c3f50b89`

## Core and Loader

| Artifact | Version | SHA-256 | Bytes |
|---|---:|---|---:|
| Test Core | 0.3.413 | `604ac0a6d1d85c47ec563bef26f76ada922724540e7ec0a501ec10f116990daa` | 704,931 |
| Test Loader | 0.3.11 | `61f867c70bd36108e60219f49a7721db856943e0195d9416833e909a16e6f7ce` | 47,511 |

Test Core source commit: `83b5a3ca007776da9fb89de3f1c56aa75889ea75`.

Test Loader source commit: `0efaa65eab25a108308e52e11281ac53cdad2b2e`.

## Immutable Runtime package pins

| Package | Version | Bytes | SHA-256 |
|---|---:|---:|---|
| host.workspaces | 1.0.2 | 36,250 | `bb997025e56eaa1c11e048f381e4d345df5d01bdca6c635fa85d2d45ede9f0dc` |
| navigation | 1.0.16 | 102,074 | `7becea080a0d401aa683e2865afcba50ccbb82e1cbfab503bc5698d7ca2ba78f` |
| information-station | 1.0.11 | 41,575 | `289296f005fca9143eba6bbc454d84e09f71ad95f3fc511a5d3001a2149856ae` |
| organizer | 1.0.16 | 263,972 | `e5bc6bb1ba50a23c91e00d8c28470c52af1856f17894428559577bdbac381cca` |
| session.companion | 1.0.1 | 133,250 | `bfef4307cdb67a387698390820876a31f50feb14ce686b614092bc986e1e96aa` |
| session.floor | 1.0.0 | 88,312 | `c3612469d03e81e5b87dc0a77088cbdb14565ecfd3e08002c8eb29e2c479862b` |
| session.shortcuts | 1.0.0 | 65,640 | `c73c38cb42cf32fca790fb0a3614305f402a8e1669303e1915c6b939d4e03acf` |
| session.mask | 1.0.0 | 84,171 | `b583c6e6c3e932f9be42c264debdb39a71d481e1393a5976be35748c5dc79399` |
| gallery.home | 1.0.0 | 144,612 | `deeef8f2b3a873daa099c04e8ed1b2d5d99f981c5b1f5e6e88fc1a43dc2710ed` |
| chat.fade | 1.0.0 | 41,954 | `6323f73f07b3161bc399bc5bbb26091e1ba10fd84c640e125216fa9e5c448ace` |
| chat.scroll-bottom | 1.0.0 | 22,175 | `03a2d709109aebfa039a60d1c092eb933b6063b82b52c214a69266e39bafada7` |

All 11 packages are pinned to immutable source commit `83b5a3ca007776da9fb89de3f1c56aa75889ea75`.

## Verification

- Full `npm test`: PASS.
- Local Test channel verification: PASS.
- Compatibility feed push: PASS.
- Remote Test Core SHA-256 and byte length: PASS.
- Remote Test Loader SHA-256 and byte length: PASS.
- Test Loader installer synchronization: PASS.
- Core API v3 Runtime package feed and immutable package pins: PASS.
- Immutable GitHub artifacts and remote installer: PASS.

## Unchanged release pointers

- Stable Core: 0.3.369
- Stable Loader: 0.3.9
- Permanent Bootstrap: 1.0.6 (JS and installer Git blobs unchanged)

This is a Test-only release. No Stable promotion was performed. Fresh PR/push incremental and release-regression checks, and real ST/TT visual acceptance, remain pending.

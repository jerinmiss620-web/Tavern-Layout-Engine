# Test Core 0.3.412 release record

<badge>Remote verified</badge>

- Workflow: [47959426868](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47959426868)
- Shared compatibility branch: `integration/phase-3.6.3-scroll-bottom-20261130`
- Compatibility branch head: `ab0bf10149b0046246122d93f194924da2709123`
- Test manifest blob: `cd5ecf92e1b6d084cf87bf386288e86831f05c2c`
- Runtime package feed blob: `4cdfee07da0c8ca8e39775c84cf152842767d4ef`

## Core and Loader

| Artifact | Version | SHA-256 | Bytes |
|---|---:|---|---:|
| Test Core | 0.3.412 | `9ccddd7e8d26538b6f77052aa2fc29f47737ddb75a0287b6c72d4b2938a51ce5` | 704,931 |
| Test Loader | 0.3.11 | `61f867c70bd36108e60219f49a7721db856943e0195d9416833e909a16e6f7ce` | 47,511 |

Test Core source commit: `0961db48fa9eea657a615a91ab73f7bc11f62d38`.

Test Loader source commit: `71662b2427b9d1d22959c450522688d29c2a7c61`.

## Immutable Runtime package pins

| Package | Version | Bytes | SHA-256 |
|---|---:|---:|---|
| host.workspaces | 1.0.2 | 36,250 | `bb997025e56eaa1c11e048f381e4d345df5d01bdca6c635fa85d2d45ede9f0dc` |
| navigation | 1.0.15 | 102,074 | `92a423f1994f0fd1cbbd387dab172ab9d614a42814562f8f05fbd2e983a3d999` |
| information-station | 1.0.10 | 41,574 | `58c946b6aae3ff79e0d7cd6f7745c3202c5b6e1a7819b1ef37a660b4de662a05` |
| organizer | 1.0.15 | 263,972 | `ee46c801455245695d2aaed92c1ee832a87c27dd3fd5f674e859b191e2882c1b` |
| session.companion | 1.0.1 | 133,250 | `bfef4307cdb67a387698390820876a31f50feb14ce686b614092bc986e1e96aa` |
| session.floor | 1.0.0 | 88,312 | `c3612469d03e81e5b87dc0a77088cbdb14565ecfd3e08002c8eb29e2c479862b` |
| session.shortcuts | 1.0.0 | 65,640 | `c73c38cb42cf32fca790fb0a3614305f402a8e1669303e1915c6b939d4e03acf` |
| session.mask | 1.0.0 | 84,171 | `b583c6e6c3e932f9be42c264debdb39a71d481e1393a5976be35748c5dc79399` |
| gallery.home | 1.0.0 | 144,612 | `deeef8f2b3a873daa099c04e8ed1b2d5d99f981c5b1f5e6e88fc1a43dc2710ed` |
| chat.fade | 1.0.0 | 41,954 | `6323f73f07b3161bc399bc5bbb26091e1ba10fd84c640e125216fa9e5c448ace` |
| chat.scroll-bottom | 1.0.0 | 22,175 | `03a2d709109aebfa039a60d1c092eb933b6063b82b52c214a69266e39bafada7` |

All 11 packages are pinned to immutable source commit `0961db48fa9eea657a615a91ab73f7bc11f62d38`.

## Verification

- Full `npm test`: PASS.
- Local Test channel verification: PASS.
- Compatibility feed push: PASS.
- Remote Test Core SHA-256 and byte length: PASS.
- Remote Test Loader SHA-256 and byte length: PASS.
- Test Loader installer synchronization: PASS.
- Core API v3 Runtime package feed and immutable package pins: PASS.
- Immutable GitHub artifacts and remote installer: PASS.
- Push incremental [47959426972](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47959426972): PASS.
- Push release regression [47959426814](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/47959426814): PASS.

## Unchanged release pointers

- Stable Core: 0.3.369
- Stable Loader: 0.3.9
- Permanent Bootstrap: 1.0.6 (JS and installer Git blobs unchanged)

This is a Test-only release. No Stable promotion was performed. Real ST and TT 2.4 visual acceptance remains pending.

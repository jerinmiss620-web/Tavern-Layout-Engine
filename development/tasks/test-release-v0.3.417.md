# Test Core 0.3.417 release record

<badge>Remote verified</badge>

- Workflow: [48166676894](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48166676894)
- Push release regression: [48166676916](https://github.com/jerinmiss620-web/Tavern-Layout-Engine/actions/runs/48166676916)
- Compatibility branch: `integration/phase-3.6.3-scroll-bottom-20261130`
- Compatibility branch head: `cee834f1debc015d0ba7f02a473363fc7838b420`
- Artifact commit: `8ff6b7b734ebb78e0119b74ab4036b219ccd0ae7`
- Manifest commit: `6b8b07fd17a9fb63df80c5e79453651c322cfa7e`
- Test manifest blob: `61644851cbe6d17e5de6420d2943a22d33d1f60f`
- Runtime package feed blob: `d3f130b1e81213e83fe1ae90d329d868893a4501`

## Core and Loader

| Artifact | Version | SHA-256 | Bytes |
|---|---:|---|---:|
| Test Core | 0.3.417 | `89e02e815899ed6db896ce85f7523949f7e6c57aebc5e84230bb2f085656c841` | 724,369 |
| Test Loader | 0.3.11 | `61f867c70bd36108e60219f49a7721db856943e0195d9416833e909a16e6f7ce` | 47,511 |

Test Core source commit: `8ff6b7b734ebb78e0119b74ab4036b219ccd0ae7`.

Test Loader source commit: `656aed18662adee1bf6bfcad6690fdbd4519ad04`.

## Immutable Runtime package pins

| Package | Version | Bytes | SHA-256 |
|---|---:|---:|---|
| host.workspaces | 1.0.2 | 36,250 | `bb997025e56eaa1c11e048f381e4d345df5d01bdca6c635fa85d2d45ede9f0dc` |
| navigation | 1.0.19 | 111,935 | `7fd82e106b710bd1faba7b664e2069c8af4121f83542e4de5940ae631e867caf` |
| information-station | 1.0.13 | 42,995 | `1e3b8cd8fc685e5625e69c7dd6927f9c4233faa684c118db8d15983b0b3dfd78` |
| organizer | 1.0.17 | 272,700 | `d7c724c9c436fcc75f7eae84012ddbbdc1838f8c8a27c51d2fb2396071b270ba` |
| session.companion | 1.0.1 | 133,250 | `bfef4307cdb67a387698390820876a31f50feb14ce686b614092bc986e1e96aa` |
| session.floor | 1.0.0 | 88,312 | `c3612469d03e81e5b87dc0a77088cbdb14565ecfd3e08002c8eb29e2c479862b` |
| session.shortcuts | 1.0.1 | 67,880 | `b92841f1d1518d6cfefedefab835a7bf2b4d801add40171345075e38ec468e7c` |
| session.mask | 1.0.0 | 84,171 | `b583c6e6c3e932f9be42c264debdb39a71d481e1393a5976be35748c5dc79399` |
| gallery.home | 1.0.0 | 144,612 | `deeef8f2b3a873daa099c04e8ed1b2d5d99f981c5b1f5e6e88fc1a43dc2710ed` |
| chat.fade | 1.0.0 | 41,954 | `6323f73f07b3161bc399bc5bbb26091e1ba10fd84c640e125216fa9e5c448ace` |
| chat.scroll-bottom | 1.0.0 | 22,175 | `03a2d709109aebfa039a60d1c092eb933b6063b82b52c214a69266e39bafada7` |

All 11 packages are pinned to immutable source commit `8ff6b7b734ebb78e0119b74ab4036b219ccd0ae7`. Navigation is **1.0.19** and Custom Quick Entry is **1.0.1**.

## Verification

- Full `npm test`: PASS.
- Local Test channel verification: PASS.
- Shared compatibility feed push: PASS.
- Remote Test Core SHA-256 and byte length: PASS.
- Remote Test Loader SHA-256 and byte length: PASS.
- All 11 Runtime package SHA-256 and byte lengths: PASS.
- Remote Loader channel verification: PASS.

## Unchanged release pointers

- Stable Core: 0.3.369
- Stable Loader: 0.3.9
- Permanent Bootstrap: 1.0.6

This is a Test-only release. No Stable promotion was performed. PR #125 remains Draft. Real ST and TT 2.4 visual acceptance is still required before merge or Stable promotion.

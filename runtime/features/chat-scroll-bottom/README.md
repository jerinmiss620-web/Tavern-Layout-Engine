# Scroll Bottom · Core API v3

- Package ID: `chat.scroll-bottom`
- Package version: `1.0.0`
- Core API: `3`
- Independent package dependencies: none
- Default enabled state: `true`
- Legacy preference: `tle.scrollBottom.enabled` (default `true`)

## Preserved behavior

The package retains the existing return-to-latest control inside the native `#form_sheld` composer. It does not create a second settings interface; the existing TLE control panel continues to own `[data-tle-setting="scroll-bottom-enabled"]`.

The control becomes visible when the chat contains messages and the reader is more than 100 px from the bottom, or while a normal AI generation is active. During generation it shows the existing three-dot indicator. The control is not clickable when already at the bottom. A click scrolls the native `#chat` to its latest position, respecting reduced-motion preferences.

The original engine source remains authoritative at `development/chat-scroll-bottom/chat-scroll-bottom.js`. The Core runtime engine and the legacy remote bundle are generated copies, checked by `tests/runtime/chat-scroll-bottom/source-parity.test.mjs`.

## Core services and host events

The module declares only `service:host` and `service:chat-context`. Native events are subscribed through Core Chat Context, not through a raw Tavern global.

The allowlisted event set is:

- Generation: `GENERATION_STARTED`, `GENERATION_ENDED`, `GENERATION_STOPPED`
- Chat lifecycle: `CHAT_CHANGED`, `CHAT_LOADED`
- Message lifecycle: `MESSAGE_SENT`, `MESSAGE_RECEIVED`, `MESSAGE_UPDATED`, `MESSAGE_SWIPED`, `MESSAGE_DELETED`, `MORE_MESSAGES_LOADED`, `USER_MESSAGE_RENDERED`, `CHARACTER_MESSAGE_RENDERED`

Quiet, impersonation and dry-run generation starts do not activate the generation indicator.

The module observes replacement of `#chat` and `#form_sheld`, rebinds the scroll listener, and moves the existing composer control to a replacement form without replacing its node or click handler. Resize, lifecycle and mutation observers are active only while the feature is enabled.

## Scroll hot path

Scroll-only geometry sampling is limited to one leading sample per 80 ms and one trailing sample. Native lifecycle and generation updates remain immediate. No idle timer or permanent observer was added; queued work is cancelled on replacement or stop.

## Cleanup

Disabling or stopping the module removes the button and owned stylesheet, cancels a queued animation frame, removes the scroll listener, unsubscribes native events and disconnects chat-root/composer observers. The legacy preference write is best-effort so storage quota/security failures do not prevent the user from toggling the feature.

## Verification boundary

The isolated `chat-scroll-bottom` Runtime scope covers the Core package lifecycle, preserved behavior, source parity, package registration, and real ST / TT Mobile Host Adapter event contracts in the test environment. These tests do not claim live acceptance inside an installed ST or TT application.

## Post-render scroll sampling (1.0.4)

Only scroll-driven geometry reads are moved from the animation callback into a subsequent one-shot task. This gives native virtualization a rendering opportunity before reading layout, but is not a guaranteed paint fence. Native lifecycle updates supersede pending scroll work and keep next-frame behavior. No added idle polling, DOM sentinels, CSS, or observers. Measured improvement requires real-browser verification.

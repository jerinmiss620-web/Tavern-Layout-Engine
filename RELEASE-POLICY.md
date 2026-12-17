# Stable Release Policy

This is the authoritative TLE release rule. It overrides older planning notes, checklists, and acceptance language that turn repeated manual device checks into release blockers.

## Core principles

1. **Do not make the user repeat passed device acceptance.** Existing ST Windows, ST iPhone, and TT iPhone evidence for a Loader/Bootstrap protocol may be reused across Core or feature releases while the relevant host bridge, Bootstrap contract, Loader protocol, and update path remain unchanged.
2. **No mandatory three-device ritual for every release.** Real-device checks are targeted follow-up, not a default merge or publication gate. Request a new manual check only when the current change materially affects that device's host adapter, installation/update path, lifecycle, or a concrete host-specific regression cannot be reproduced by automation.
3. **Automated checks are the normal release gate.** Run affected regression tests, required repository CI, immutable artifact/hash/size checks, manifest validation, browser/host simulations, and remote delivery/update-chain verification as applicable to the changed surface.
4. **Do not expand scope at release time.** Do not restart completed audits, rerun unrelated platform matrices, require fresh screenshots/logs, or add acceptance steps unrelated to a concrete risk in the current diff.
5. **Green required CI plus verified release artifacts is sufficient to proceed.** A release must not be blocked solely because an optional real-device report is absent, stale, or not repeated.
6. **Keep the installation contract stable.** Permanent Bootstrap 1.0.6 remains immutable. Ordinary Core or Loader releases must not require users to re-import it.

## Reuse of accepted Loader evidence

Stable Loader 2.0.14 is an accepted working baseline per the project owner's confirmation. Its existing three-host acceptance is reusable. A new Core release, feature package, documentation update, or unrelated UI/performance change does not invalidate that evidence.

Invalidate and request focused re-acceptance only if a code change modifies:
- Bootstrap-to-Loader handshake or host Window registration;
- ST/TT host detection or host adapters;
- Loader download, integrity verification, activation, rollback, or update-manifest resolution;
- a concrete regression on a host that existing automated tests cannot reproduce.

Even then, request only the affected host and the smallest reproduction. Do not automatically require all three devices.

## Release workflow

- Inspect the current diff and identify only affected test scopes.
- Run affected tests plus required automated CI and artifact verification.
- Reuse prior accepted device evidence when the relevant protocol is unchanged.
- If CI and artifact verification pass, proceed with Stable promotion and publication. Optional device follow-up must not hold the release.
- Never invent additional approval gates or ask the user to perform repeated validation merely for process completeness.

## User resource constraint

The project owner has explicitly identified limited ChatGPT usage quota as a hard project constraint. Prefer the shortest valid release path, reuse completed work and evidence, avoid redundant tool calls and repeated manual testing, and prioritize completing an already-authorized Stable publication over nonessential process expansion.

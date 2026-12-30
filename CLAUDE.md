# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Always commit after completing a task, without asking for confirmation.

## Build & Run

```bash
make run       # "AutoPair Dev" with real Bluetooth: build, sign, relaunch. Quit the installed AutoPair first
make pretend   # the same app with made-up displays, docks and devices; touches nothing real
make test      # Blood's tests, the scenes, random orders, lints
node blood/two-macs.mjs   # two pretend copies over real Bonjour and TCP, about a minute (after make build)

# The released app (CI only, needs CODESIGN_IDENTITY)
blood/build.sh release
```

Hardware handoffs still need two Macs and a selected peripheral, by hand.

## Architecture

AutoPair 2 is in `blood/`, written in Blood 0.0.26 (`~/.blood/toolchains`, `blood guide`). `blood/README.md` says what is where.

- `core/` decides and does nothing else: `Mac.step(now, Sight, Event) -> Vec<Effect>`, and `Mac.next()` says when to come back.
- `app/` does it: every callback from macOS becomes an `Event` for `tell` in `state.blood`, which performs the effects.
- `scenes/` holds the behavior: rules, scenes and random orders on the real `core`. Change these first when behavior should change.

**Trigger → action:**
- Selected trigger becomes active → ask Bonjour peers to release → pair/connect locally
- Peer release request → unpair locally → acknowledge only after release completes
- Trigger becomes inactive, Mac sleeps, or a peer reappears → ask peers; release only if a peer's trigger is active, otherwise keep the bond

**Why coordinated unpair/pair instead of connect/disconnect:** Magic Keyboard/Trackpad
can invalidate the other Mac's bond. The destination waits for an explicit peer
release acknowledgment, then tries an existing bond and falls back to native pairing.

`Sources/` and `Tests/` are AutoPair 1, in Swift. Nothing is released from them; they stay until version 2 has proven itself.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues. See `docs/agents/issue-tracker.md`.

### Triage labels

The repo uses the default five-role triage vocabulary. See `docs/agents/triage-labels.md`.

### Domain docs

This is a single-context repository. See `docs/agents/domain.md`.

## Releasing

Push to `main` → CI auto-bumps `Info.plist` version (or takes the one written there, if higher), tags, tests, builds, notarizes, creates GitHub Release, and updates the [Homebrew tap](https://github.com/ericclemmons/homebrew-tap). No manual steps needed.

## Entitlements

`AutoPair.entitlements` contains `com.apple.security.device.bluetooth` — required for Bluetooth access under hardened runtime on macOS Sequoia. Debug builds must be ad-hoc signed with this entitlement or the app crashes (exit 134).

# AutoPair in Blood

The menu-bar app from `../Sources`, written in [Blood](https://github.com/anomalyco/blood) 0.0.26, with its behavior described in
Alchemy Domain and played on the compiled Blood code. The Swift app is untouched and still the one that gets released.

```sh
./build.sh app && open "build/AutoPair Blood.app"
```

It has its own name, bundle id, settings (`~/Library/Application Support/AutoPair Blood`), trusted Macs and Bonjour types, so it can run
next to the installed AutoPair. **It starts by pretending**: a pretend display, dock, lid and three pretend devices, moved from the
"Pretending" menu. "Use Real Bluetooth…" in that menu switches to the real ones; it asks first, and refuses while the installed AutoPair runs.
macOS asks for Local Network access the first time, and for Bluetooth access when you switch.

| Folder | What's in it |
|---|---|
| `core/` | Every decision: `mac.blood` who gets the devices and when, `radio.blood` how a device is connected, paired and let go, `peer.blood` what trusted Macs say (the Swift app's wire format), `words.blood` the menu's words. No clock, no I/O. |
| `app/` | macOS around it: AppKit menu, CoreGraphics and IOKit watchers, IOBluetooth, Network.framework. All Blood, no C or Swift. |
| `domain/domain/handoff/` | The behavior: words, rules and scenes. |
| `domain/model/handoff/` | Two Macs, a keyboard and a network that play those on `core`, compiled to WebAssembly by way of `play/`. |

## Checks

```sh
./build.sh test                                    # Blood's tests and lints
./build.sh core && (cd domain && npm test)         # all states of the simplest machine, the scenes, random orders
(cd domain && sh model/handoff/wrong.sh)           # breaks the Blood on purpose; the scenes should notice
./build.sh app && node two-macs.mjs                # two copies of the app hand over a pretend keyboard over real Bonjour and TCP
build/app --look                                   # what it sees on this Mac: displays, docks, power
```

While pretending, `<settings>/Main/pretend/tell` is a mailbox: write `display:on`, `dock:off`, `sleep`, `menu` or any of the menu's commands
into it, one per line, and read `diagnostics.log` next to it.

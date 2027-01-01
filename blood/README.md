# AutoPair 2

The menu-bar app, all of it in [Blood](https://github.com/anomalyco/blood) 0.0.26.

| Folder | What's in it |
|---|---|
| `core/` | Every decision: `mac.blood` who gets the devices and when, `radio.blood` how a device is connected, paired and let go, `peer.blood` what trusted Macs say to each other, `launch.blood` the small apps that open the other Mac's apps, `settings.blood` what is remembered and what comes over from version 1, `peek.blood` what is said while one Mac peeks at another, `lend.blood` how a window of this Mac is lent to another and comes back, `awake.blood` whether a shut Mac stays awake, `menu.blood` what the menu shows, `words.blood` its words. No clock, no I/O. |
| `app/` | macOS around it: AppKit menu, CoreGraphics and IOKit watchers, IOBluetooth, Network.framework, and for peeking ScreenCaptureKit and VideoToolbox (`peek.blood`, `media.blood`). `cli.blood` is the `autopair` command. No C or Swift. |
| `scenes/` | What must come of it. `rules.blood` are the rules, `scenes_tests.blood` the scenes, `orders_tests.blood` plays everything that can happen in random orders. `dropping_tests.blood` does both for files dragged across, and `lending_tests.blood` for a lent window, on a pretend macOS, and `awake_tests.blood` for the lid and the charger. `world.blood` is a keyboard, a network and two Macs that run the real `core`. |

```sh
./build.sh app              # build/AutoPair Dev.app: its own name, bundle id and settings
./build.sh test             # tests, scenes, random orders, lints
scenes/mistakes.sh          # breaks `core` on purpose; the scenes should notice
node two-macs.mjs           # two copies of the app hand over a pretend keyboard over real Bonjour and TCP
build/app help              # the `autopair` command; `--folder <folder>/<profile>` asks a pretending one
build/app --look            # what it sees on this Mac: displays, docks, power
```

`AutoPair Dev` uses real Bluetooth, and quits an AutoPair that already runs. With `--pretend` it has a made-up display, dock, lid and three
devices, moved from the "Pretending" menu. Then `<folder>/<profile>/tell` is a mailbox: write `display:on`, `dock:off`, `sleep`, `menu` or any
of the menu's commands into it, one per line, and read `diagnostics.log` next to it.

When a random order breaks a rule, the test prints the shortest story that still does and a token to replay it.

<p align="center">
  <img src="icon.png" width="128" height="128" alt="AutoPair icon">
</p>

# AutoPair

AutoPair hands Apple Bluetooth peripherals between Macs when a physical ownership
signal appears. Use an external display or any attached USB/Thunderbolt device as
the signal; the Mac with that signal asks its trusted peer to release the devices.

## Install

```sh
brew install --cask ericclemmons/tap/autopair
open /Applications/AutoPair.app
```

Install and run AutoPair on **both Macs**. Approve Bluetooth and Local Network
access when macOS asks. AutoPair 2 needs macOS 15 and Apple silicon.

AutoPair opens at login, and again if it crashes; what went wrong is then in the
diagnostics. After **Quit** it stays away until you open it or log in. Turn this off in
System Settings → General → Login Items.

### From version 1 to 2

AutoPair 2 is written in [Blood](https://github.com/anomalyco/blood). It takes over the
devices, trigger, and trusted computers from version 1, so there is nothing to set up
again. When AutoPair 2 starts, it quits an older one that is still running.

```sh
brew update && brew upgrade --cask ericclemmons/tap/autopair
open -n /Applications/AutoPair.app
```

Without `-n`, macOS only brings the old one that still runs to the front.

The menu shows the version next to **Quit**. Both versions speak the same language, so
one Mac can already run 2 while the other still runs 1.

### Back to version 1

Version 2 leaves the settings of version 1 as they were.

```sh
pkill -x AutoPair
curl -fL https://github.com/ericclemmons/autopair/releases/download/v1.2.40/AutoPair.zip -o /tmp/AutoPair-1.zip &&
  rm -rf /Applications/AutoPair.app && ditto -xk /tmp/AutoPair-1.zip /Applications &&
  open /Applications/AutoPair.app
```

## Set up both Macs

1. Pair the keyboard, mouse, or trackpad normally with each Mac at least once.
2. Open AutoPair and select the same devices on each Mac, in **Settings → Devices That
   Move Between Macs**.
3. On one Mac, choose **Settings → Add a Mac → Show a Code on This Mac…**.
4. On the other, choose **Settings → Add a Mac**, select the first Mac, and enter its
   temporary six-digit code.
5. Open **Settings → They Go to the Mac With** and choose one of:
   - **An External Display** — preserves AutoPair's original behavior.
   - **A Dock or Other Hardware** — select a currently attached USB/Thunderbolt device.
6. Attach the chosen display or hardware to the Mac that should own the devices.

## Remote control of the other Mac

Leave the display, keyboard and trackpad where they are, and use the other Mac in a
full-screen Space. It can be shut, as long as it's awake and on the same network.

1. On the Mac to look at, choose **Settings → Allow Remote Control of This Mac**. It's
   off until you do. Allow AutoPair under **Screen & System Audio Recording**
   and **Accessibility** when macOS asks, and open AutoPair again. The Mac you sit at needs
   neither.
2. On the Mac you sit at, open the other Mac's submenu. Under **Remote Control**, choose
   **Entire Screen** or one of its apps. A window opens at once, and the picture follows.
   **Stop Remote Control** in the same submenu ends it; on the other Mac it's
   **Stop It Using This Mac**.

**Entire Screen** gets a Space of its own. Swipe, or press Control and an arrow key, to go back
and forth.

An app opens in a window of its own here, with the other Mac's menu bar on top. Open as many as you like. Move it by the free part of
that menu bar or by the app's title bar. The app's red, yellow and green buttons mean the window here: red ends
the remote control, and the app stays open there. So does **Disconnect** at the right end of the menu bar, or a click on the app in AutoPair's menu, where everything
that's open has a line of its own. The green button or ⌃⌘F takes you to the Entire Screen, with the app in full screen there, as one of the
Spaces. Other keys go to the app: ⌘W closes its window or tab on the other Mac, and ⌘Q quits it there. Resize it, and the window there gets the same size. For as
long as you use it, that window is on a display of its own that nobody sees on the other Mac. Then it goes back
to where it was. A pop-up menu that reaches beyond the window's edge is cut off. Open the app on the Mac it's on,
with a click on its icon in the Dock or with ⌘Tab, and it's back there at once: that ends the remote control.

The other Mac's open apps are also among this Mac's own, so Raycast and Spotlight find them: type the app's name and
open "T3 Code on *your other Mac*". "*Your other Mac* Screen" opens the Entire Screen. AutoPair keeps them in
`~/Applications/AutoPair`, and they come and go within about 15 seconds as you open and quit apps there. Turn them off with
**Settings → Show Its Open Apps in Raycast and Spotlight**.

Drag files or a picture onto the window, or onto the Entire Screen, and they land where you let go, as if
you had dragged them on that Mac. Up to 200 MB at once, and no folders.

The other Mac's screen sits on a soft red background, with its name at the top left and a
× to disconnect at the top right. Between them are its Spaces. Point at them
and they grow, and a click goes to one. The other Mac's screen takes on the size of the
screen you look at it on, less the background.

A modifier key held by itself stays on the Mac you sit at, so push-to-talk listens there
only. It goes to the other Mac with the first key or click you hold it for.

| Keys | Do |
|---|---|
| Control-← and → | Move between Spaces of the Mac you sit at |
| Control-Option-← and → | Move between Spaces of the other Mac |
| Control-Option-↑ | Mission Control of the other Mac |
| Command-Tab, Command-Space | Stay with the Mac you sit at |

Copied text goes both ways, except what a password manager marks as concealed. A Mac without
a monitor gets a virtual display of your screen's size while you look, and its own screen
shows the same. Pictures and keys travel over TLS, under a new key for each connection that is made
from the secret the two Macs got when they were paired.

While AutoPair runs, a Mac that's plugged in stays awake with its lid shut, with or without a
monitor. On battery it sleeps as usual, also when you unplug it while it's shut. macOS wants a
password for that once: choose **Settings → Stay Awake With the Lid Shut, When Plugged In…**.
The line is gone when there's nothing to allow. It lets you run `pmset -a disablesleep` with 0
or 1 without a password, and nothing else (`/etc/sudoers.d/autopair`). **Quit AutoPair** ends it.

## From the command line

Homebrew also installs `autopair`, for scripts and agents. It talks to the AutoPair that runs
on this Mac, over a socket only you can open, and needs no permissions of its own.

```sh
autopair windows                            # number, app and title of the other Mac's windows
autopair peek --window "T3 Code" --hidden   # look at one, without showing it here
autopair screenshot                         # prints the path of a PNG
autopair click 720 450                      # in pixels of that PNG
autopair type "hello" && autopair key return
autopair drop 400 300 shot.png              # files, let go of at that point
autopair leave
autopair diagnostics                        # what both Macs wrote down lately
```

`autopair help` has the rest. The other Mac has to allow remote control, as above.
Without `--hidden` it opens here as from the menu, and the same commands work on it. One Mac
can be looked at at a time. The other Mac has one pointer, so don't use it there meanwhile.

## If a device was asleep

If a device was asleep during a handoff, wake it and choose **Connect
Again** in its submenu.

## How handoff works

```text
Selected trigger becomes active on Mac B
        ↓
Mac B sends an authenticated release request to its trusted peer
        ↓
Mac A removes its pairing when reachable; Mac B waits briefly either way
        ↓
Mac B pairs and connects through Apple's native IOBluetooth framework
```

An unpaired Magic peripheral that no Mac claims goes quiet until it is turned off and
on, while one that keeps its pairing reconnects on a click. So a Mac never releases its
devices unless a trusted peer wants them. When its trigger disappears, before it sleeps,
and whenever a trusted peer reappears on the network, AutoPair asks reachable trusted
peers whether their trigger is active. It releases only if one says yes; otherwise it
keeps the pairing, and a later peer release request hands the devices over. Before
sleep, AutoPair briefly delays the final sleep acknowledgement while it asks and
releases (with a 12-second safety limit). A destination that is still acquiring, or
acquired within the last 10 seconds, keeps its devices through transient
clamshell/login sleep notifications, and a docked owner keeps them through ordinary
sleep while the dock still supplies power. The winning Mac requests peer release as a
best-effort hint, then continues after a bounded settling interval even if the old Mac is
unreachable. AutoPair no longer embeds `blueutil` or power-cycles Bluetooth.
Transient dock re-enumeration is debounced, duplicate ownership events are ignored, and
a Mac with an active physical trigger will not honor a peer's release request. AutoPair
also re-evaluates current ownership after wake instead of preserving a stale menu state.
Pairing completion requires both a successful native delegate callback and a recorded
Bluetooth bond. Wireless connection stability is verified separately, and a connection
timeout preserves that bond so a Magic peripheral attached by USB is not repeatedly
unpaired. An open menu updates its handoff status live. If the initial pairing burst fails
while the ownership trigger remains active, AutoPair starts a new coordinated handoff
after a cooldown and keeps recovering until ownership changes.

Hardware detection is event-driven (IOKit first-match and termination notifications),
not polling. AutoPair records serial number when available, otherwise vendor/product
IDs, so the trigger survives restarts and changing ports. Docks exposing multiple
components also get a vendor-level hardware choice. Existing CalDigit configuration
is migrated automatically.

External-display detection uses CoreGraphics display-reconfiguration events and its
online-display list, with AppKit screen notifications as a fallback. Diagnostics include
the display IDs and built-in/external classification observed inside AutoPair.

Pairing codes expire after five minutes and allow five attempts. Successful pairing
creates a random 256-bit shared secret. Handoff messages are authenticated with
HMAC-SHA256, expire after 60 seconds, and include replay-protected nonces. Unpaired
AutoPair instances can be discovered for setup but cannot release devices.

## Caveats

- Both Macs must be awake, running AutoPair, and on the same local network during
  initial computer pairing.
- If the Mac holding the devices is asleep or away when another Mac claims them, click
  the device to wake it. If it still won't connect, turn it off and on. AutoPair shows
  this hint in the menu bar.
- Legacy saved addresses whose Bluetooth metadata is no longer available appear as
  **Unknown Saved Device** so they can be removed instead of silently participating
  in handoffs.
- Choose **Settings → Copy Diagnostics From All Macs** after a failed handoff to copy AutoPair's
  recent trigger, sleep, release, and acquisition timelines from this Mac and every
  reachable trusted Mac. Sleeping, offline, and older peers are marked unavailable.
- AutoPair uses IOBluetooth's private `remove` selector to release a pairing. This is
  suitable for a directly distributed/notarized app, but not for the Mac App Store,
  and a future macOS release could change it.
- Bonjour discovery triggers macOS's Local Network permission prompt. Bluetooth
  permission is also required. Only a Mac that allows remote control needs Screen Recording and
  Accessibility.
- The six-digit code is intended for quick, in-person pairing. Generate it only while
  both Macs are present and cancel the code window when setup is finished.

## Adding another trigger

Add its case to `TriggerKind` in `blood/core/mac.blood`, say whether it is there in
`App.look` (`blood/app/state.blood`), and tell the app when it moves, as
`blood/app/watch.blood` does. The built-in Connected Hardware trigger already supports
new USB and Thunderbolt products without code changes.

## Development

```sh
make pretend   # made-up displays, docks and devices; touches nothing real
make run       # "AutoPair Dev", with real Bluetooth. Quits the installed AutoPair
make test
```

[blood/README.md](blood/README.md) says what is where.

## Releasing

Every push to `main` auto-creates the next patch tag, or the version in `Info.plist` if
that is higher. CI runs the tests, builds, signs, notarizes,
creates the GitHub Release, and updates the
[Homebrew tap](https://github.com/ericclemmons/homebrew-tap).

## Uninstall

```sh
brew uninstall autopair
```

Or delete `/Applications/AutoPair.app` and remove
`~/Library/Application Support/AutoPair` and
`~/Library/Preferences/com.ericclemmons.AutoPair.plist` (version 1).

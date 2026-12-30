# Contributing

## Requirements

- macOS 15+ on Apple silicon, with Xcode's command line tools
- [Blood](https://github.com/anomalyco/blood) 0.0.26 in `~/.blood/toolchains/v0.0.26`

## Local development

```sh
make pretend   # no hardware, no permissions needed for Bluetooth
make run       # real Bluetooth, as "AutoPair Dev", next to the installed app
make test
```

`AutoPair Dev` has its own bundle id and settings. While pretending, the menu bar icon is unfilled (`link.circle`).

## Releasing

Push to `main`. The workflows:

1. Take the next patch version, or the one in `Info.plist` if that is higher, and create a tag
2. Test, build, sign, and notarize the app on `macos-26`
3. Create a GitHub Release
4. Update [`ericclemmons/homebrew-tap`](https://github.com/ericclemmons/homebrew-tap)

Users get the update via `brew upgrade ericclemmons/tap/autopair`.

## Project structure

See [blood/README.md](blood/README.md). `Sources/` and `Tests/` are AutoPair 1, in Swift.

#!/bin/sh
# ./build.sh core   the decisions, as WebAssembly for the scenes: build/core.wasm
# ./build.sh app    the menu-bar app: build/AutoPair Blood.app
# ./build.sh test   Blood's own tests and lints
set -e
cd "$(dirname "$0")"
blood="$HOME/.blood/toolchains/v0.0.26/blood"; [ -x "$blood" ] || blood="$HOME/.blood/bin/blood"
mkdir -p build
case "${1:-app}" in
app)
  "$blood" build app.main --release -o build/app
  out="build/AutoPair Blood.app"
  rm -rf "$out"; mkdir -p "$out/Contents/MacOS" "$out/Contents/Resources"
  cp build/app "$out/Contents/MacOS/AutoPair Blood"
  cp Info.plist "$out/Contents/Info.plist"
  cp ../AppIcon.icns "$out/Contents/Resources/AppIcon.icns"
  # Without the Bluetooth entitlement macOS kills the app as soon as it touches Bluetooth, in debug builds too.
  codesign --force --sign - --entitlements ../AutoPair.entitlements "$out"
  echo "Run: open \"$PWD/$out\""
  ;;
test)
  "$blood" test
  # One by one: all at once also checks the `objc` package itself, which 0.0.26 refuses outside Blood's own repository.
  for package in core play app; do "$blood" lint "$package"; done
  ;;
core) "$blood" build play.root --emit cdylib --target wasm32-unknown-unknown -o build/core.wasm ;;
esac

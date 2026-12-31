#!/bin/sh
# ./build.sh app       a build to try things with: build/AutoPair Dev.app, next to the installed AutoPair
# ./build.sh release   the app that gets released: build/AutoPair.app, signed as $CODESIGN_IDENTITY
# ./build.sh test      the tests, the scenes and the lints
set -e
cd "$(dirname "$0")"
blood="$HOME/.blood/toolchains/v0.0.26/blood"; [ -x "$blood" ] || blood="$HOME/.blood/bin/blood"
mkdir -p build

bundle() { # bundle <name>
  "$blood" build app.main --release -o build/app
  out="build/$1.app"
  rm -rf "$out"; mkdir -p "$out/Contents/MacOS" "$out/Contents/Resources"
  cp build/app "$out/Contents/MacOS/$1"
  cp ../Info.plist "$out/Contents/Info.plist"
  cp ../AppIcon.icns "$out/Contents/Resources/AppIcon.icns"
}
# Opened at login and after a crash. Not in development builds, which would come back when they shouldn't.
login_item() {
  id=$(plutil -extract CFBundleIdentifier raw "$out/Contents/Info.plist")
  mkdir -p "$out/Contents/Library/LaunchAgents"
  plutil -insert AutoPairLoginItem -string yes "$out/Contents/Info.plist"
  cat > "$out/Contents/Library/LaunchAgents/$id.agent.plist" <<END
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$id.agent</string>
  <key>BundleProgram</key><string>Contents/MacOS/AutoPair</string>
  <key>ProgramArguments</key><array><string>AutoPair</string><string>--at-login</string></array>
  <key>AssociatedBundleIdentifiers</key><string>$id</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><dict><key>SuccessfulExit</key><false/></dict>
  <key>ProcessType</key><string>Interactive</string>
  <key>LimitLoadToSessionType</key><string>Aqua</string>
</dict>
</plist>
END
}
# Without the Bluetooth entitlement macOS kills the app as soon as it touches Bluetooth, in development builds too.
sign() { codesign --force --options runtime --entitlements ../AutoPair.entitlements --sign "$1" "$out"; codesign --verify --strict "$out"; }

case "${1:-app}" in
app)
  bundle "AutoPair Dev"
  set_plist() { plutil -replace "$1" "$2" "$3" "$out/Contents/Info.plist"; }
  set_plist CFBundleIdentifier -string com.ericclemmons.AutoPair.dev
  set_plist CFBundleName -string "AutoPair Dev"
  set_plist CFBundleExecutable -string "AutoPair Dev"
  set_plist NSBonjourServices -json '["_autopair._tcp", "_autopair-peek._tcp", "_apbpretend._tcp"]'
  sign -
  echo "Pretend: open \"$PWD/$out\" --args --pretend"
  echo "Real:    open \"$PWD/$out\""
  ;;
release)
  bundle AutoPair
  login_item
  strip "$out/Contents/MacOS/AutoPair"
  sign "${CODESIGN_IDENTITY:--}"
  ;;
test)
  "$blood" test --release
  # One by one: all at once also checks the `objc` package itself, which 0.0.26 refuses outside Blood's own repository.
  for package in core app scenes; do "$blood" lint "$package"; done
  ;;
*) sed -n '2,4s/^# //p' "$0"; exit 1 ;;
esac

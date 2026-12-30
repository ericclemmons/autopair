#!/bin/sh
# ./build.sh core   the decisions, as WebAssembly for the scenes: build/core.wasm
# ./build.sh app    the menu-bar app: build/AutoPair Blood.app
set -e
cd "$(dirname "$0")"
blood="$HOME/.blood/toolchains/v0.0.26/blood"; [ -x "$blood" ] || blood="$HOME/.blood/bin/blood"
mkdir -p build
case "${1:-app}" in
core) "$blood" build play.root --emit cdylib --target wasm32-unknown-unknown -o build/core.wasm ;;
esac

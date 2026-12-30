.PHONY: run pretend build test

# Real Bluetooth. Quit the installed AutoPair first.
run: build
	pkill -x "AutoPair Dev" 2>/dev/null || true
	open "blood/build/AutoPair Dev.app"

# Made-up displays, docks and devices.
pretend: build
	open -n "blood/build/AutoPair Dev.app" --args --pretend

build:
	blood/build.sh app

test:
	blood/build.sh test

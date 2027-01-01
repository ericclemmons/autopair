#!/bin/sh
# scenes/mistakes.sh   puts one mistake at a time into a copy of `core`. Do the scenes and the random orders notice?
blood="$HOME/.blood/toolchains/v0.0.26/blood"
root=$(cd "$(dirname "$0")/.." && pwd); tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
one() { # one <nth> <what is wrong> <file> <perl substitution>
  d=$tmp/$1; mkdir -p "$d"; cp -R "$root/core" "$root/app" "$root/scenes" "$root/workspace.blood" "$root/package.lock" "$d/"
  perl -0pi -e "$4" "$d/core/$3"
  if cmp -s "$d/core/$3" "$root/core/$3"; then echo "?  $2: NOTHING CHANGED"; return; fi
  (cd "$d" && "$blood" test scenes --release -k "every order" >orders 2>&1); orders=$?
  (cd "$d" && "$blood" test scenes --release >all 2>&1); all=$?
  if ! grep -q "executed=" "$d/all"; then echo "?  $2: DOESN'T BUILD"; head -5 "$d/all"; return; fi
  scenes=$(($(sed -n 's/.*failed=\([0-9]*\).*/\1/p' "$d/all") - (orders != 0)))
  echo "$([ $all = 0 ] && echo '✗ missed ' || echo '✓ noticed')  $([ $orders = 0 ] && echo 'orders -' || echo 'orders ✓')  $scenes scenes  $2"
}
one 1 "lets go without asking whether anybody wants them" mac.blood 's/if q\.op != m\.op \|\| !yes \{/if q.op != m.op {/' &
one 2 "a docked Mac lets go when it is asked" mac.blood 's/if ours\.is_empty\(\) \|\| m\.active\(see\)/if ours.is_empty()/' &
one 3 "says it let go though the pairing is still there" radio.blood 's/(still here after.*\n\s+m\.device_done\()false/$1true/' &
one 4 "a sleeping keyboard loses its pairing" radio.blood 's/result == SUCCESS \|\| result == TIMEOUT \|\| /result == SUCCESS || /' &
one 5 "gives up after the first round" mac.blood 's/    m\.later = \.Some\(Later \{ at: m\.now \+ wait, what: \.Recover \}\)\n//' &
wait
one 6 "forgets the time limit for sleep, and an answer gets lost" mac.blood 's/if q\.sleep \{ m\.allow_sleep\(\) \}\n        return/return/; s/if s\.limit <= m\.now \{ m\.allow_sleep\(\) \}\n        else //' &
one 7 "a closed Mac on its dock gives the devices away" mac.blood 's/m\.active\(see\) && \(see\.external_power \?\? \(busy \|\| recent\)\)/false/' &
one 8 "a flap hides that the dock is back" mac.blood 's/m\.show\(true, see\)\n            m\.should_own\(true, see\)/m.show(true, see)/' &
one 9 "a dock counts as gone at once" mac.blood 's/DOCK_FLAPS: u64 = 750/DOCK_FLAPS: u64 = 0/' &
one 10 "an old answer counts for a new question" mac.blood 's/if op == m\.op && m\.phase == \.WaitingForPeer/if m.phase == .WaitingForPeer/' &
wait
one 11 "nobody hands over when a Mac comes back to the network" mac.blood 's/\.PeersMoved => if [^\n]+/.PeersMoved => {}/' &
one 12 "a refused pairing is never replaced" radio.blood 's/\|\| m\.jobs\[0\]\.new_pairing \{/|| true {/' &
one 13 "after waking up it does not look again" mac.blood 's/\.Woke => m\.retry\(see\)/.Woke => {}/' &
one 14 "asks for help and never stops" mac.blood 's/if reachable \{ m\.unreachable = false \}//' &
wait
one 15 "a second screen for another size" lend.blood 's/l\.tries = 0; l\.place\(\) \}\n        \.Some\(\.Starting\)/l.make(0) }\n        .Some(.Starting)/' &
one 16 "the next window does not wait until the last one is back" lend.blood 's/l\.wait\(\.Returning, now \+ RETURNS\)\n        return/l.held = .None; l.out.push(.Release)/' &
one 17 "a window that was full screen comes back small" lend.blood 's/full: h\.spot\.full/full: false/' &
one 18 "an old answer counts for a new recording" lend.blood 's/if turn == l\.turn \&\& /if /' &
one 19 "nobody notices that the window was closed" lend.blood 's/l\.out\.push\(\.Check\)/{}/' &
wait
one 20 "somebody switches it off, and nobody notices" awake.blood 's/plugged \|\| first/first/' &
one 21 "stays awake on battery" awake.blood 's/see\.plugged == \.Some\(true\)/true/' &
one 22 "falls asleep in the middle of an update" awake.blood 's/see\.shut \|\| a\.said/a.said/' &
one 23 "unplugged while it's shut, it stays awake" awake.blood 's/\[\.NeverSleep\(false\), \.SleepNow\]/[.NeverSleep(false)]/' &
wait
one 24 "a lent window stays behind its app's others" lend.blood 's/l\.out\.push\(\.Front\)/{}/' &
wait
one 25 "files are dropped before they are here" drop.blood 's/if c\.arrived \{/if true {/' &
one 26 "files that leave again are forgotten in the drag" drop.blood 's/if !c\.wanted \|\| c\.held != c\.turn \{ return/if false { return/' &
one 27 "macOS begins no drag, and the button stays down" drop.blood 's/(wanted = false \}\n            )if down \{/$1if false {/' &
one 28 "the end of the last drag counts for this one" drop.blood 's/if turn == c\.held \{/if true {/' &
one 29 "a drag that is called off ends as a drop" drop.blood 's/c\.down = how == \.CallOff/c.down = false/; s/return c\.end\(now, \.CallOff\)/let a = c.end(now, .CallOff); a.push(.LetGo); return a/' &
wait

#!/bin/sh
# model/handoff/wrong.sh   puts one mistake at a time into a copy of the Blood code. Do the people's rules and scenes notice?
ORDERS=${ORDERS:-1500}
here=$(cd "$(dirname "$0")" && pwd); blood=$(cd "$here/../../.." && pwd); tmp=$(mktemp -d)
one() { # one <nth> <what is wrong> <file> <perl substitution>
  d=$tmp/$1; mkdir -p "$d/domain"; cp -R "$blood/core" "$blood/play" "$blood/app" "$blood/workspace.blood" "$blood/package.lock" "$blood/build.sh" "$d/"
  perl -0pi -e "$4" "$d/core/$3"
  if cmp -s "$d/core/$3" "$blood/core/$3"; then echo "?  $2: NOTHING CHANGED"; return; fi
  if ! "$d/build.sh" core >"$d/log" 2>&1; then echo "?  $2: DOESN'T BUILD"; head -5 "$d/log"; return; fi
  CORE_WASM="$d/build/core.wasm" node "$here/scenes.ts" >"$d/scenes" 2>&1 && scenes="scenes ✗ missed " || scenes="scenes ✓ noticed"
  CORE_WASM="$d/build/core.wasm" node "$here/orders.ts" "$ORDERS" >"$d/orders" 2>&1 && rules="rules ✗ missed " || rules="rules ✓ noticed"
  echo "$scenes  $rules  $2"
}
node "$here/scenes.ts" >/dev/null && node "$here/orders.ts" "$ORDERS" >/dev/null || { echo "The right code fails already"; exit 1; }
one 1 "lets go without asking whether anybody wants them" mac.blood 's/if q\.op != m\.op \|\| !yes \{/if q.op != m.op {/' &
one 2 "a docked Mac lets go when it is asked" mac.blood 's/if ours\.is_empty\(\) \|\| m\.active\(see\)/if ours.is_empty()/' &
one 3 "says it let go though the pairing is still there" radio.blood 's/(still here after.*\n\s+m\.device_done\()false/$1true/' &
one 4 "a sleeping keyboard loses its pairing" radio.blood 's/result == SUCCESS \|\| result == TIMEOUT \|\| /result == SUCCESS || /' &
one 5 "gives up after the first round" mac.blood 's/    m\.later = \.Some\(Later \{ at: m\.now \+ wait, what: \.Recover \}\)\n//' &
one 6 "forgets the time limit for sleep, and an answer gets lost" mac.blood 's/if q\.sleep \{ m\.allow_sleep\(\) \}\n        return/return/; s/if s\.limit <= m\.now \{ m\.allow_sleep\(\) \}\n        else //' &
one 7 "a closed Mac on its dock gives the devices away" mac.blood 's/m\.active\(see\) && \(see\.external_power \?\? \(busy \|\| recent\)\)/false/' &
wait
one 8 "a flap hides that the dock is back" mac.blood 's/m\.show\(true, see\)\n            m\.should_own\(true, see\)/m.show(true, see)/' &
one 9 "a dock counts as gone at once" mac.blood 's/DOCK_FLAPS: u64 = 750/DOCK_FLAPS: u64 = 0/' &
one 10 "an old answer counts for a new question" mac.blood 's/if op == m\.op && m\.phase == \.WaitingForPeer/if m.phase == .WaitingForPeer/' &
one 11 "nobody hands over when a Mac comes back to the network" mac.blood 's/\.PeersMoved => if [^\n]+/.PeersMoved => {}/' &
one 12 "a refused pairing is never replaced" radio.blood 's/\|\| m\.jobs\[0\]\.new_pairing \{/|| true {/' &
one 13 "after waking up it does not look again" mac.blood 's/\.Woke => m\.retry\(see\)/.Woke => {}/' &
one 14 "asks for help and never stops" mac.blood 's/if reachable \{ m\.unreachable = false \}//' &
wait
rm -rf "$tmp"

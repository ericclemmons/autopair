// node model/handoff/scenes.ts [part of a name]   every scene of domain/handoff/scenes.ts, on the compiled Blood code of two Macs:
// with a display, with a dock, and once more for every message that can get lost and every Bluetooth call that can fail.
import { scenes } from "../../domain/handoff/scenes.ts";
import { inTheEnd } from "../../domain/handoff/rules.ts";
import { look } from "./broken.ts";
import { play } from "./stories.ts";
import type { Kind, World, Wrong } from "./world.ts";

type Scene = (typeof scenes)[string];
const kinds: Record<Kind, string> = { ExternalDisplay: "display", ConnectedHardware: "dock" };
const only = process.argv[2], started = Date.now();
const differs = (scene: Scene, world: World) => {
  const said: string[] = [], { asks } = world;
  if (world.where() !== scene.keyboard) said.push(`the keyboard is ${world.where()}`);
  if (asks !== (scene.asksForHelp ?? "")) said.push(asks ? `${asks} asks for help` : `${scene.asksForHelp} doesn't ask for help`);
  return [...said, ...look(world.facts).broken.filter(rule => world.reachable || !(rule in inTheEnd))];
};
let bad = 0;
for (const [name, scene] of Object.entries(scenes)) {
  if (only && !name.includes(only)) continue;
  const lines: string[] = [], marks: string[] = [];
  for (const kind of Object.keys(kinds) as Kind[]) {
    const told: string[] = [], seen = differs(scene, play(kind, scene.happens, {}, line => told.push(line)));
    marks.push(`${seen.length ? "✗" : "✓"} ${kinds[kind]}`);
    if (seen.length) { bad++; lines.push(`with a ${kinds[kind]}: ${seen.join("; ")}`, ...(only ? told : [])); continue; }
    let tried = 0, wrong = 0;
    for (const key of ["lose", "radio"] as const) for (let nth = 1; ; nth++) {
      const told: string[] = [], one: Wrong = { [key]: nth }, world = play(kind, scene.happens, one, line => told.push(line), !scene.asksForHelp);
      if (!world.wrong.length) break; // The scene was over before that.
      tried++;
      const seen = differs(scene, world);
      if (seen.length) { wrong++; bad++; lines.push(`with a ${kinds[kind]}, when ${world.wrong.join()}: ${seen.join("; ")}`, ...(only ? told : [])); }
    }
    marks.push((wrong ? `✗ ${wrong} of ${tried} failures` : `✓ ${tried} failures`).padEnd(18));
  }
  console.log(`${marks.join("  ")}  ${name}`);
  for (const line of lines) console.log(`      ${line}`);
}
console.log(`${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(bad ? 1 : 0);

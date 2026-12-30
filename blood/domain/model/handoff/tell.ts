// node model/handoff/tell.ts display|dock '<step>' '<step>' …   one story, second by second, and the rules it breaks.
import { look } from "./broken.ts";
import { play } from "./stories.ts";
const [kind, ...steps] = process.argv.slice(2);
const world = play(kind === "dock" ? "ConnectedHardware" : "ExternalDisplay", steps, JSON.parse(process.env.WRONG ?? "{}"), line => { if (Number.parseFloat(line) >= 10 && Number.parseFloat(line) < 90) console.log(line); });
console.log(`the keyboard is ${world.where()}`, look(world.facts).broken);

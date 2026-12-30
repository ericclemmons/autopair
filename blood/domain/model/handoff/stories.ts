// What people and the outside can do, one step at a time, and random sequences of it.
import { World, type Kind, type Name, type Wrong } from "./world.ts";

/** Waits until nothing moves any more. */
export const settle = 150_000;
export const step = (world: World, what: string) => {
  const mac = world.macs[/Desk|Laptop/.exec(what)?.[0] as Name], keyboard = world.devices[0]!;
  const is = (text: string) => what.endsWith(text);
  if (is("seconds pass")) world.run(Number.parseFloat(what) * 1000);
  else if (is("is docked")) world.dock(mac, true);
  else if (is("is undocked")) world.dock(mac, false);
  else if (is("dock flaps")) { if (mac.trigger) { world.dock(mac, false); world.run(200); world.dock(mac, true); } }
  else if (is("is closed")) world.close(mac);
  else if (is("is closed on battery")) world.close(mac, true);
  else if (is("is opened")) world.open(mac);
  else if (is("leaves the network")) world.network(mac, false);
  else if (is("is back on the network")) world.network(mac, true);
  else if (is("falls asleep")) world.rest(keyboard);
  else if (is("clicks the keyboard")) world.click(keyboard);
  else if (is("switches the keyboard off and on")) world.click(keyboard, true);
  else if (what.startsWith("somebody picks Retry Handoff")) world.retry(mac);
  else throw Error(`Nobody can do "${what}"`);
};

export const play = (kind: Kind, steps: ReadonlyArray<string>, wrong?: Wrong, tell?: (line: string) => void, helpful = true) => {
  const world = new World(kind, wrong, tell);
  for (const what of steps) step(world, what);
  world.run(settle);
  // Something went wrong on the way: people do what the menu bar asks for. First a click, then its switch.
  if (helpful && world.wrong.length) for (const switched of [false, true]) if (world.asks && !world.reachable) { world.click(world.devices[0]!, switched); world.run(settle); }
  world.drop();
  return world;
};

const random = (seed: number) => () => { seed |= 0; seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** Ends with both Macs open, on the network, and a keyboard that was just switched off and on: from there nothing is in the way any more. */
export const sequence = (seed: number) => {
  const next = random(seed * 7919), pick = <A>(list: ReadonlyArray<A>) => list[Math.floor(next() * list.length)]!, mac = () => pick(["Desk", "Laptop"]);
  const steps = Array.from({ length: 2 + Math.floor(next() * 12) }, () => pick([
    () => `${mac()} is docked`, () => `${mac()} is docked`, () => `${mac()} is undocked`, () => `${mac()} is undocked`, () => `${mac()}'s dock flaps`,
    () => `${mac()} is closed`, () => `${mac()} is closed on battery`, () => `${mac()} is opened`, () => `${mac()} is opened`,
    () => `${mac()} leaves the network`, () => `${mac()} is back on the network`,
    () => "the keyboard falls asleep", () => "somebody clicks the keyboard", () => "somebody switches the keyboard off and on", () => `somebody picks Retry Handoff on ${mac()}`,
    ...Array.from({ length: 7 }, () => () => `${pick([0.05, 0.3, 0.6, 1, 2, 4, 9, 25])} seconds pass`),
  ])());
  const wrong: Wrong = next() < 0.3 ? { lose: 1 + Math.floor(next() * 12) } : next() < 0.4 ? { radio: 1 + Math.floor(next() * 6) } : {};
  const last = ["40 seconds pass", "Desk is opened", "Laptop is opened", "Desk is back on the network", "Laptop is back on the network", "5 seconds pass", "somebody switches the keyboard off and on"];
  return { kind: seed % 2 ? "ExternalDisplay" as const : "ConnectedHardware" as const, steps, last, wrong };
};

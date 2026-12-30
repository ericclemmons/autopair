// Two Macs that run the compiled Blood code (../../../build/core.wasm), in an outside world that is all in memory: a keyboard,
// a network between them, macOS and time. What somebody at the desk would see is written down as facts, in the words of
// ../../domain/handoff/words.ts. It never asks the code what it believes, except for what the menu shows.
import { readFileSync } from "node:fs";
import { nobody } from "../../domain/handoff/words.ts";

export type Fact = { readonly aggregate: "Mac"; readonly id: string; readonly event: { readonly _tag: string; readonly [field: string]: unknown } };
export type Name = "Desk" | "Laptop";
export type Kind = "ExternalDisplay" | "ConnectedHardware";
type Effect = string | { [name: string]: any };
type Due = { at: number; nth: number; run: () => void };
type Out = { effects: Effect[]; next: number | null; phase: string; unreachable: boolean; active: boolean };

const wasm = process.env.CORE_WASM ?? new URL("../../../build/core.wasm", import.meta.url).pathname;
const blood: any = (await WebAssembly.instantiate(readFileSync(wasm), {})).instance.exports;
const room = 1 << 16, input = blood.blood_alloc(room, 16) >>> 0, output = blood.blood_alloc(room, 16) >>> 0;
const put = (value: unknown) => { const { written } = new TextEncoder().encodeInto(JSON.stringify(value), new Uint8Array(blood.memory.buffer, input, room)); return written; };

// How the hardware behaves, in milliseconds. Measured nowhere: these are what AutoPair's README and its waits assume.
const hop = 50, answers = 250, calls = 1280, pairs = 1500, pairCall = 5120, goesQuiet = 20_000, askFails = 8000, queryFails = 3000;
const SUCCESS = 0, TIMEOUT = -536870186, REFUSED = 5, NO_ANSWER = 4;

class Mac {
  readonly handle: bigint;
  trigger = false; since = 0; power: boolean | null = true; asleep = false; online = true; paired = new Set<string>();
  closing: number | undefined; has = false;
  next: number | null = null; phase = "Idle"; unreachable = false; active = false;
  /** A trusted Mac wants the devices, as far as this one was told: it said so, or it asked for them. */
  wanted = false; asked = 0; refused = false; pairing: { call: number; device: Device } | undefined;
  /** What came while it slept. */
  later: unknown[] = [];
  readonly name: Name;
  constructor(name: Name, kind: Kind, devices: string[]) { this.name = name; this.handle = blood.mac_new(input, put({ kind, devices })); }
}
class Device {
  /** The one Mac it knows, or nobody. */
  knows: Name | undefined; at: Mac | undefined; awake = true; quietAt: number | undefined;
  readonly name: string;
  constructor(name: string) { this.name = name; }
}

export type Wrong = { readonly lose?: number; readonly radio?: number };
export class World {
  now = 0; facts: Fact[] = []; wrong: string[] = []; menu: Record<Name, string> = { Desk: "", Laptop: "" };
  readonly macs: Record<Name, Mac>; readonly devices: Device[];
  #queue: Due[] = []; #nth = 0; #messages = 0; #radio = 0; #started = false;

  readonly break_: Wrong; readonly tell: ((line: string) => void) | undefined;
  constructor(kind: Kind, break_: Wrong = {}, tell?: (line: string) => void, names = ["keyboard"]) {
    this.break_ = break_; this.tell = tell;
    this.devices = names.map(name => new Device(name));
    this.macs = { Desk: new Mac("Desk", kind, names), Laptop: new Mac("Laptop", kind, names) };
    for (const device of this.devices) { device.knows = "Desk"; device.at = this.macs.Desk; this.macs.Desk.paired.add(device.name); }
    this.macs.Desk.trigger = true; this.macs.Laptop.power = false;
    this.fact(this.macs.Desk, { _tag: "TriggerCame" }); this.#look();
    for (const mac of Object.values(this.macs)) this.feed(mac, "Started");
    this.run(10_000);
    this.#started = true; this.#messages = this.#radio = 0;
  }
  drop() { for (const mac of Object.values(this.macs)) blood.mac_drop(mac.handle); }
  other(mac: Mac) { return mac.name === "Desk" ? this.macs.Laptop : this.macs.Desk; }
  fact(mac: Mac, event: Fact["event"]) { this.facts.push({ aggregate: "Mac", id: mac.name, event }); }
  say(line: string) { this.tell?.(`${(this.now / 1000).toFixed(2).padStart(7)} s  ${line}`); }
  after(wait: number, run: () => void) { this.#queue.push({ at: this.now + wait, nth: this.#nth++, run }); }

  /** Lets time pass. */
  run(wait: number) {
    const until = this.now + wait;
    for (let turns = 0; ; turns++) {
      if (turns > 100_000) throw Error("The code never comes to rest");
      const first = this.#queue.reduce<Due | undefined>((a, b) => !a || b.at < a.at || b.at === a.at && b.nth < a.nth ? b : a, undefined);
      const mac = Object.values(this.macs).filter(mac => !mac.asleep && mac.next !== null).sort((a, b) => a.next! - b.next!)[0];
      const at = Math.min(first?.at ?? Infinity, mac?.next ?? Infinity);
      if (at > until) break;
      this.now = Math.max(this.now, at);
      if (first && first.at === at) { this.#queue.splice(this.#queue.indexOf(first), 1); first.run(); } else this.feed(mac!, "Tick");
    }
    this.now = until;
  }

  /** Something happens at a Mac: its Blood code decides, and we do what it says. */
  feed(mac: Mac, event: unknown) {
    if (mac.asleep) { if (event !== "Tick") mac.later.push(event); return; }
    const see = { trigger: mac.trigger, external_power: mac.power, links: this.devices.map(({ name, at }) => ({ address: name, paired: mac.paired.has(name), connected: at === mac })) };
    const length = blood.mac_step(mac.handle, input, put({ now: this.now, see, event }), output, room);
    if (!length) throw Error(`The code can't read ${JSON.stringify(event)}`);
    const out: Out = JSON.parse(new TextDecoder().decode(new Uint8Array(blood.memory.buffer, output, length)));
    if (out.phase !== mac.phase) this.say(`${mac.name}: ${out.phase}`);
    Object.assign(mac, { next: out.next, phase: out.phase, unreachable: out.unreachable, active: out.active });
    this.menu[mac.name] = out.phase;
    for (const effect of out.effects) { const [name, about] = typeof effect === "string" ? [effect, {}] : Object.entries(effect)[0]!; this.#does(mac, name, about); }
  }

  #reach(from: Mac) { const to = this.other(from); return from.online && to.online && !to.asleep && !from.asleep; }
  /** A message to the other Mac and back. A lost one ends in a timeout; `no` is what that means to the one who asked. */
  #ask(from: Mac, fails: number, no: unknown, ask: (to: Mac, answer: (event: unknown, yes?: boolean) => void) => void) {
    // Bonjour already knows that nobody is there.
    if (!this.#reach(from)) return this.after(hop, () => this.feed(from, no));
    let done = false;
    const answer = (event: unknown, yes = false) => { if (!done) { done = true; if (yes) from.wanted = true; this.feed(from, event); } };
    this.after(fails, () => answer(no));
    if (this.#lost()) return;
    this.after(hop, () => { if (this.#reach(from)) ask(this.other(from), (event, yes) => { if (!this.#lost()) this.after(hop, () => { if (this.#reach(from)) answer(event, yes); }); }); });
  }
  #lost() { if (!this.#started) return false; const lost = ++this.#messages === this.break_.lose; if (lost) { this.wrong.push(`message ${this.#messages} is lost`); this.say("× a message is lost"); } return lost; }
  #fails(what: string) { if (!this.#started) return false; const fails = ++this.#radio === this.break_.radio; if (fails) { this.wrong.push(`${what} fails`); this.say(`× ${what} fails`); } return fails; }
  readonly #asked = new Map<number, (all: boolean) => void>(); #ids = 0;

  #does(mac: Mac, name: string, about: any) {
    const device = this.devices.find(({ name }) => name === about.address)!;
    if (name === "Note") return this.say(`${mac.name}:   ${about.text}`);
    this.say(`${mac.name} → ${name}${about.address ? ` ${about.address}` : ""}`);
    if (name === "AskPeersToRelease") {
      mac.wanted = false; mac.asked = 0;
      const no = { PeersReleased: { op: about.op, all: false } };
      this.#ask(mac, askFails, no, (to, answer) => {
        const ask = ++this.#ids; to.asked = ask;
        this.#asked.set(ask, all => answer({ PeersReleased: { op: about.op, all } }));
        this.feed(to, { PeerAsks: { ask, devices: about.devices } });
      });
    } else if (name === "AnswerPeer") {
      if (!about.released && mac.asked === about.ask) mac.asked = 0;
      this.fact(mac, { _tag: "Answered", said: about.released ? "it let go" : "no", stillPaired: this.devices.some(({ name }) => mac.paired.has(name)) });
      this.#asked.get(about.ask)?.(about.released); this.#asked.delete(about.ask);
    } else if (name === "AskWhoWantsThem") {
      this.#ask(mac, queryFails, { PeersWant: { query: about.query, yes: false } }, (to, answer) => {
        this.feed(to, "Tick");
        const yes = to.active;
        answer({ PeersWant: { query: about.query, yes } }, yes);
      });
    } else if (name === "Open") {
      const fails = this.#fails(`connecting ${device.name}`), end = (wait: number, result: number) => this.after(wait, () => { if (result === REFUSED) mac.refused = true; this.feed(mac, { Opened: { call: about.call, result } }); });
      if (fails || !device.awake || device.at && device.at !== mac) return end(calls, TIMEOUT);
      if (device.knows !== mac.name) return end(answers, REFUSED);
      this.after(answers, () => { if (!mac.asleep && device.awake && !device.at && device.knows === mac.name && mac.paired.has(device.name)) this.#join(device, mac); });
      end(answers, SUCCESS);
    } else if (name === "Pair") {
      const fails = this.#fails(`pairing ${device.name}`), pairing = { call: about.call, device }; mac.pairing = pairing;
      const still = () => mac.pairing === pairing && !mac.asleep && device.awake && !device.at;
      const noAnswer = (wait: number) => this.after(wait, () => { if (mac.pairing === pairing) { mac.pairing = undefined; this.feed(mac, { PairEnded: { call: about.call, result: NO_ANSWER } }); } });
      if (fails || !still()) return noAnswer(pairCall);
      this.after(pairs, () => { if (still()) this.feed(mac, { PairLinked: { call: about.call } }); });
      this.after(pairs * 2, () => {
        if (!still()) return noAnswer(pairCall - pairs * 2);
        mac.pairing = undefined; device.knows = mac.name; device.quietAt = undefined; mac.paired.add(device.name); this.#join(device, mac);
        this.feed(mac, { PairEnded: { call: about.call, result: SUCCESS } });
      });
    } else if (name === "StopPairing") mac.pairing = undefined;
    else if (name === "Forget") {
      if (this.#fails(`removing the pairing with ${device.name}`)) return;
      const where = mac.closing !== undefined ? "on its way to sleep" : mac.trigger && this.now - mac.since > 1000 ? "at its trigger" : "away from its trigger";
      if (mac.refused || mac.phase === "Acquiring") this.fact(mac, { _tag: "ReplacedPairing", because: mac.refused ? "the device refused it" : "no reason" });
      else this.fact(mac, { _tag: "LetGo", because: mac.wanted || mac.asked ? "a trusted Mac wanted them" : "nobody asked", where });
      mac.refused = false; mac.paired.delete(device.name);
      if (device.at === mac) this.#part(device);
      if (device.knows === mac.name) {
        device.knows = undefined; const at = device.quietAt = this.now + goesQuiet;
        this.after(goesQuiet, () => { if (device.quietAt === at) { device.awake = false; this.say(`the ${device.name}, paired with nobody, goes quiet`); } });
      }
    } else if (name === "AllowSleep") this.#sleeps(mac);
    else throw Error(`The world has no ${name}`);
  }

  #look() { for (const mac of Object.values(this.macs)) { const has = this.devices.every(({ at }) => at === mac); if (has !== mac.has) { mac.has = has; this.fact(mac, { _tag: has ? "Got" : "Lost" }); } } }
  #join(device: Device, mac: Mac) { device.at = mac; this.say(`the ${device.name} is connected to ${mac.name}`); this.#look(); this.feed(mac, "LinksMoved"); }
  #part(device: Device) { const mac = device.at!; device.at = undefined; this.#look(); this.feed(mac, "LinksMoved"); }
  #news(mac: Mac) { this.after(hop, () => { if (mac.online) this.feed(mac, "PeersMoved"); }); }

  #sleeps(mac: Mac) {
    if (mac.closing === undefined) return;
    this.fact(mac, { _tag: "FellAsleep", waited: (this.now - mac.closing) / 1000 }); mac.closing = undefined; mac.has = false;
    this.say(`${mac.name} sleeps`); mac.asleep = true; mac.pairing = undefined;
    for (const device of this.devices) if (device.at === mac) { device.at = undefined; device.awake = false; }
    this.#news(this.other(mac));
  }

  // ── What people do ──
  dock(mac: Mac, there: boolean) {
    if (mac.trigger === there) return;
    mac.trigger = there; mac.since = this.now; mac.power = there; this.say(`${mac.name} is ${there ? "docked" : "undocked"}`);
    this.fact(mac, { _tag: there ? "TriggerCame" : "TriggerWent" }); this.feed(mac, "TriggerMoved");
  }
  close(mac: Mac, battery = false) {
    if (mac.asleep || mac.closing !== undefined) return;
    if (battery) mac.power = false;
    this.say(`${mac.name} is closed${battery ? " on battery" : ""}`); mac.closing = this.now; this.feed(mac, "WillSleep");
    // macOS doesn't wait forever.
    const since = this.now; this.after(30_000, () => { if (mac.closing === since) this.#sleeps(mac); });
  }
  open(mac: Mac) {
    if (!mac.asleep) return;
    this.say(`${mac.name} is opened`); mac.asleep = false; mac.power = mac.trigger; this.fact(mac, { _tag: "WokeUp" });
    const later = mac.later; mac.later = [];
    for (const event of [...later, "Woke"]) this.feed(mac, event);
    this.#news(mac); this.#news(this.other(mac));
  }
  network(mac: Mac, there: boolean) { if (mac.online === there) return; mac.online = there; this.say(`${mac.name} is ${there ? "back on" : "off"} the network`); this.#news(this.other(mac)); if (there) this.#news(mac); else this.feed(mac, "PeersMoved"); }
  rest(device: Device) { if (!device.awake) return; this.say(`the ${device.name} falls asleep`); device.awake = false; if (device.at) this.#part(device); }
  /** A click wakes a keyboard that some Mac is paired with. Only its switch wakes one that nobody is. */
  click(device: Device, switched = false) {
    if (switched) { this.say(`the ${device.name} is switched off and on`); if (device.at) this.#part(device); }
    else { this.say(`somebody clicks the ${device.name}`); if (device.at || !device.knows) return; }
    device.awake = true; device.quietAt = undefined;
    const mac = device.knows && this.macs[device.knows];
    this.after(answers, () => { if (mac && !mac.asleep && !device.at && device.awake && device.knows === mac.name && mac.paired.has(device.name)) this.#join(device, mac); });
  }
  /** It answers a Mac that calls. */
  get reachable() { return this.devices.every(({ awake }) => awake); }
  /** What the menu bar asks people to do about. */
  get asks() { return Object.values(this.macs).filter(mac => !mac.asleep && mac.unreachable && mac.phase !== "Owned").map(({ name }) => name).join(", "); }
  retry(mac: Mac) { this.feed(mac, "Retry"); }

  /** Where one can type, or could after a click. */
  where() {
    const at = this.devices.every(d => d.at) && new Set(this.devices.map(d => d.at)).size === 1 ? this.devices[0]!.at!.name : undefined;
    const knows = new Set(this.devices.map(d => d.knows && this.macs[d.knows].paired.has(d.name) ? d.knows : nobody));
    return at ? `on ${at}` : knows.size === 1 && !knows.has(nobody) ? `a click away from ${[...knows][0]}` : "with nobody";
  }
}

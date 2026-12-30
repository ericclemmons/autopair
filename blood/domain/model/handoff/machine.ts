// The simplest machine that keeps the rules: whoever sits at a trigger takes the devices, unless the other one sits at one too and has them.
// Agents own this file. The Blood code is cleverer: it waits, tries again, and copes with a Mac or a keyboard that doesn't answer. orders.ts holds it to the same rules.
import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import * as Rules from "../../domain/handoff/rules.ts";
import * as Words from "../../domain/handoff/words.ts";
import { aMac, Answered, FellAsleep, Got, LetGo, Lost, ReplacedPairing, shouldHave, TriggerCame, TriggerWent, WokeUp } from "../../domain/handoff/words.ts";

const Id = Schema.Literals(["Desk", "Laptop"]);
type Id = typeof Id.Type;
const otherOf = (id: string): Id => (id === "Desk" ? "Laptop" : "Desk");

export class Dock extends Domain.Command("Dock", { input: { mac: Id }, events: [TriggerCame, Got, LetGo, Answered] }) {}
export class Undock extends Domain.Command("Undock", { input: { mac: Id }, events: [TriggerWent, Got, LetGo, Answered] }) {}
export class Close extends Domain.Command("Close", { input: { mac: Id }, events: [FellAsleep, Got, LetGo, Answered] }) {}
export class Open extends Domain.Command("Open", { input: { mac: Id }, events: [WokeUp, Got, LetGo, Answered] }) {}

export class Mac extends Domain.Aggregate("Mac", {
  id: Id, state: Words.MacState, initial: aMac, events: [TriggerCame, TriggerWent, FellAsleep, WokeUp, Got, Lost, LetGo, ReplacedPairing, Answered],
  evolve: Words.macAfter, invariants: Rules.mac as never,
}) {}

const both = { reads: { mac: Mac, other: Mac }, keyOf: ({ mac }: { readonly mac: Id }) => ({ mac, other: otherOf(mac) }) };
const askedFor = "a trusted Mac wanted them", asked = { said: "it let go", stillPaired: false } as const, no = { said: "no", stillPaired: true } as const;

/** Its trigger is there and it's awake now. The other one has the devices, or nobody does. */
export class Docking extends Domain.Decision(Dock, { ...both,
  decide: ({ mac, other }) => {
    if (mac.state.atTrigger) return [];
    if (mac.state.asleep || mac.state.has) return [mac.record(new TriggerCame())];
    if (!other.state.has) return [mac.record(new TriggerCame()), mac.record(new Got())];
    if (other.state.atTrigger) return [mac.record(new TriggerCame()), other.record(new Answered(no))];
    return [mac.record(new TriggerCame()), other.record(new LetGo({ because: askedFor, where: "away from its trigger" })), other.record(new Answered(asked)), mac.record(new Got())];
  },
}) {}
export class Opening extends Domain.Decision(Open, { ...both,
  decide: ({ mac, other }) => {
    if (!mac.state.asleep) return [];
    if (!mac.state.atTrigger) return [mac.record(new WokeUp())];
    if (!other.state.has) return [mac.record(new WokeUp()), mac.record(new Got())];
    if (other.state.atTrigger) return [mac.record(new WokeUp()), other.record(new Answered(no))];
    return [mac.record(new WokeUp()), other.record(new LetGo({ because: askedFor, where: "away from its trigger" })), other.record(new Answered(asked)), mac.record(new Got())];
  },
}) {}
/** It leaves, or goes to sleep: whoever waits at a trigger gets the devices. */
export class Undocking extends Domain.Decision(Undock, { ...both,
  decide: ({ mac, other }) => {
    if (!mac.state.atTrigger) return [];
    if (!mac.state.has || !shouldHave(other.state)) return [mac.record(new TriggerWent())];
    return [mac.record(new TriggerWent()), mac.record(new LetGo({ because: askedFor, where: "away from its trigger" })), other.record(new Got())];
  },
}) {}
export class Closing extends Domain.Decision(Close, { ...both,
  decide: ({ mac, other }) => {
    if (mac.state.asleep) return [];
    if (!mac.state.has || !shouldHave(other.state)) return [mac.record(new FellAsleep({ waited: 0 }))];
    return [mac.record(new LetGo({ because: askedFor, where: "on its way to sleep" })), mac.record(new FellAsleep({ waited: 0 })), other.record(new Got())];
  },
}) {}

const plain = ({ id, state }: { readonly id: string; readonly state: typeof Words.MacState.Type }) => ({ ...state, id });
const all = (everything: { readonly Mac: ReadonlyArray<{ readonly id: string; readonly state: typeof Words.MacState.Type }> }) => ({ macs: everything.Mac.map(plain) });

export class Model extends Domain.Model("Model", {
  aggregates: [Mac], decisions: [Docking, Opening, Undocking, Closing],
  relations: {
    "Two Macs never have the devices at once": Domain.Relation({ over: { one: Mac, other: Mac }, holds: ({ one, other }) => Rules.together["Two Macs never have the devices at once"]({ one: plain(one), other: plain(other) } as never) }),
  },
  eventually: {
    "A Mac at its trigger has the devices": (everything) => Rules.inTheEnd["A Mac at its trigger has the devices"](all(everything as never)),
  },
  sometimes: {
    "The devices go from one Mac to the other": (everything) => Rules.canHappen["The devices go from one Mac to the other"](all(everything as never)),
    "A Mac lets go on its way to sleep": (everything) => Rules.canHappen["A Mac lets go on its way to sleep"](all(everything as never)),
    "A Mac at its trigger refuses": (everything) => Rules.canHappen["A Mac at its trigger refuses"](all(everything as never)),
  },
}) {}
export class ModelApi extends Domain.Api("ModelApi", { model: Model, commands: ["Dock", "Undock", "Close", "Open"], views: [], streams: [], queries: [] }) {}

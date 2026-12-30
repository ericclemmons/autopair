// Who has the devices: the words. What can happen, as somebody at the desk could see it, and what it tells us.
import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export const nobody = "nobody";

// ── What can happen to a Mac ────────────────────────────────────────────────

/** Its display or its dock is there: this Mac should have the devices. */
export class TriggerCame extends Domain.Event("TriggerCame", {}) {}
export class TriggerWent extends Domain.Event("TriggerWent", {}) {}
/** macOS wanted to sleep and waited this many seconds for us. */
export class FellAsleep extends Domain.Event("FellAsleep", { waited: Schema.Number }) {}
export class WokeUp extends Domain.Event("WokeUp", {}) {}
/** All the devices are connected to it. */
export class Got extends Domain.Event("Got", {}) {}
export class Lost extends Domain.Event("Lost", {}) {}
/** It removed its pairing with a device. */
export class LetGo extends Domain.Event("LetGo", { because: Schema.Literals(["a trusted Mac wanted them", "nobody asked"]), where: Schema.Literals(["away from its trigger", "at its trigger", "on its way to sleep"]) }) {}
/** It removed a pairing to make a new one with the same device. */
export class ReplacedPairing extends Domain.Event("ReplacedPairing", { because: Schema.Literals(["the device refused it", "no reason"]) }) {}
/** A trusted Mac asked it to let go, and heard this. */
export class Answered extends Domain.Event("Answered", { said: Schema.Literals(["it let go", "no"]), stillPaired: Schema.Boolean }) {}

// ── What it tells us ────────────────────────────────────────────────────────

export const MacState = Schema.Struct({ atTrigger: Schema.Boolean, asleep: Schema.Boolean, has: Schema.Boolean,
  letGo: Schema.Literals(["never", "a trusted Mac wanted them", "nobody asked"]), where: Schema.Literals(["nowhere", "away from its trigger", "at its trigger", "on its way to sleep"]),
  replaced: Schema.Literals(["never", "the device refused it", "no reason"]),
  said: Schema.Literals(["nothing", "it let go", "no"]), stillPaired: Schema.Boolean, waited: Schema.Number });
type M = typeof MacState.Type;
export const aMac: M = { atTrigger: false, asleep: false, has: false, letGo: "never", where: "nowhere", replaced: "never", said: "nothing", stillPaired: false, waited: 0 };
export const macAfter = {
  TriggerCame: (mac: M) => ({ ...mac, atTrigger: true }),
  TriggerWent: (mac: M) => ({ ...mac, atTrigger: false }),
  FellAsleep: (mac: M, { waited }: FellAsleep) => ({ ...mac, asleep: true, has: false, waited }),
  WokeUp: (mac: M) => ({ ...mac, asleep: false }),
  Got: (mac: M) => ({ ...mac, has: true }),
  Lost: (mac: M) => ({ ...mac, has: false }),
  LetGo: (mac: M, { because, where }: LetGo) => ({ ...mac, has: false, letGo: because, where }),
  ReplacedPairing: (mac: M, { because }: ReplacedPairing) => ({ ...mac, replaced: because }),
  Answered: (mac: M, { said, stillPaired }: Answered) => ({ ...mac, said, stillPaired }),
};

// ── What the rules call it ──────────────────────────────────────────────────

/** When this is so, that must be so too. */
export const when = (this_: boolean, that: boolean) => !this_ || that;
/** It's awake and its trigger is there. */
export const shouldHave = (mac: { readonly atTrigger: boolean; readonly asleep: boolean }) => mac.atTrigger && !mac.asleep;

export type Mac = { readonly id: string } & M;
export type Everything = { readonly macs: ReadonlyArray<Mac> };
export type Together = { readonly one: Mac; readonly other: Mac };
export type RulesAbout<Thing> = Readonly<Record<string, (thing: Thing) => boolean>>;

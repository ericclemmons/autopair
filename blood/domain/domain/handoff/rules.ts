// Who has the devices: the rules. People own this folder. Agents own the code, and may do there what they like as long as it keeps to this.
//
//   the devices    the keyboard, mouse or trackpad picked in the menu; they go together
//   the trigger    a Mac's external display, or the dock picked in the menu. It counts once it was there for a second
//   letting go     removing the pairing. Nobody can use a device that no Mac is paired with until it's switched off and on
//
// Not in here: how Macs find and trust each other, how Bluetooth works, what the menu looks like, how long a try takes.
import { shouldHave, when, type Everything, type Mac, type RulesAbout, type Together } from "./words.ts";

// ── At every moment ─────────────────────────────────────────────────────────

export const mac = {
  "A Mac lets go only when a trusted Mac wants the devices": (mac) => mac.letGo !== "nobody asked",
  "A Mac at its trigger lets go only on its way to sleep": (mac) => mac.where !== "at its trigger",
  "A Mac that says it let go is no longer paired": (mac) => when(mac.said === "it let go", !mac.stillPaired),
  "A pairing is replaced only after the device refused it": (mac) => mac.replaced !== "no reason",
  "Sleep never waits longer than 12 seconds": (mac) => mac.waited <= 12,
} satisfies RulesAbout<Mac>;

export const together = {
  "Two Macs never have the devices at once": ({ one, other }) => !(one.has && other.has),
} satisfies RulesAbout<Together>;

// ── Once nothing moves any more, and the devices are awake ──────────────────

export const inTheEnd = {
  "A Mac at its trigger has the devices": ({ macs }) => when(macs.some(shouldHave), macs.some((mac) => shouldHave(mac) && mac.has)),
} satisfies RulesAbout<Everything>;

// ── What must be able to happen: code that never does anything keeps all the rules above ──

export const canHappen = {
  "The devices go from one Mac to the other": ({ macs }) => macs.some((mac) => mac.letGo === "a trusted Mac wanted them") && macs.some((mac) => mac.has && mac.letGo === "never"),
  "A Mac at its trigger refuses": ({ macs }) => macs.some((mac) => mac.said === "no" && mac.has),
  "A Mac lets go on its way to sleep": ({ macs }) => macs.some((mac) => mac.where === "on its way to sleep"),
} satisfies RulesAbout<Everything>;

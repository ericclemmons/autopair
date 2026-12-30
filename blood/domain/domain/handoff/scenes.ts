// Who has the devices: the scenes. People own this folder.
// Each one is played on the compiled Blood code of two Macs, once with a display as the trigger and once with a dock, and again and again while
// one message gets lost or one Bluetooth call fails. It must always end like this. (After such a failure people may have to do what the menu
// bar asks for: click the keyboard, or switch it off and on.)
// It starts with both Macs awake and trusting each other. Desk is at its trigger and has the keyboard; Laptop isn't.

type Mac = "Desk" | "Laptop";
type What =
  | `${Mac} is docked` | `${Mac} is undocked` | `${Mac}'s dock flaps`
  | `${Mac} is closed` | `${Mac} is closed on battery` // its display stays plugged in, but gives no power
  | `${Mac} is opened`
  | `${Mac} leaves the network` | `${Mac} is back on the network`
  | "the keyboard falls asleep" | "somebody clicks the keyboard" | "somebody switches the keyboard off and on"
  | `somebody picks Retry Handoff on ${Mac}`
  | `${number} seconds pass`;
type Scene = {
  readonly happens: ReadonlyArray<What>;
  /** Where one can type at the end. "a click away": still paired, and a click brings it back. */
  readonly keyboard: `on ${Mac}` | `a click away from ${Mac}`;
  /** Who shows "Can't reach your devices" in the menu bar. */
  readonly asksForHelp?: Mac;
};

export const scenes: Readonly<Record<string, Scene>> = {
  "Moving the dock moves the keyboard": {
    happens: ["Desk is undocked", "1 seconds pass", "Laptop is docked"],
    keyboard: "on Laptop",
  },
  "… also when the other Mac is docked first": {
    happens: ["Laptop is docked", "3 seconds pass", "Desk is undocked"],
    keyboard: "on Laptop",
  },
  "… and back again": {
    happens: ["Desk is undocked", "Laptop is docked", "30 seconds pass", "Laptop is undocked", "Desk is docked"],
    keyboard: "on Desk",
  },
  "Undocking without a Mac to go to keeps the keyboard": {
    happens: ["Desk is undocked"],
    keyboard: "on Desk",
  },
  "Two docked Macs: the one that has it keeps it": {
    happens: ["Laptop is docked"],
    keyboard: "on Desk",
    asksForHelp: "Laptop",
  },
  "A dock that flaps changes nothing": {
    happens: ["Desk's dock flaps", "5 seconds pass", "Desk's dock flaps"],
    keyboard: "on Desk",
  },
  "… also while another docked Mac waits": {
    happens: ["Laptop is docked", "20 seconds pass", "Desk's dock flaps"],
    keyboard: "on Desk",
    asksForHelp: "Laptop",
  },
  "The keyboard slept through the move: its switch brings it": {
    happens: ["Desk is undocked", "the keyboard falls asleep", "Laptop is docked", "20 seconds pass", "somebody switches the keyboard off and on"],
    keyboard: "on Laptop",
  },
  "The keyboard sleeps at its own Mac: the pairing stays": {
    happens: ["the keyboard falls asleep"],
    keyboard: "a click away from Desk",
    asksForHelp: "Desk",
  },
  "Undocking stops asking for a click": {
    happens: ["the keyboard falls asleep", "60 seconds pass", "Desk is undocked"],
    keyboard: "a click away from Desk",
  },
  "The other Mac can't be reached: we still get it once it's free": {
    happens: ["Desk is undocked", "Desk is closed", "5 seconds pass", "Laptop is docked", "somebody clicks the keyboard"],
    keyboard: "on Laptop",
  },
  "Closing the lid at the dock keeps the keyboard": {
    happens: ["Desk is closed", "20 seconds pass", "Desk is opened", "somebody clicks the keyboard"],
    keyboard: "on Desk",
  },
  "… also while another docked Mac waits for it": {
    happens: ["Laptop is docked", "20 seconds pass", "Desk is closed"],
    keyboard: "a click away from Desk",
    asksForHelp: "Laptop",
  },
  "Closing the lid with nobody waiting keeps the pairing": {
    happens: ["Desk is undocked", "Desk is closed", "20 seconds pass"],
    keyboard: "a click away from Desk",
  },
  "Closing the lid on battery hands it to the Mac that waits": {
    happens: ["Laptop is docked", "20 seconds pass", "Desk is closed on battery"],
    keyboard: "on Laptop",
  },
  "The other Mac was off the network and comes back": {
    happens: ["Laptop leaves the network", "Laptop is docked", "Desk is undocked", "20 seconds pass", "Laptop is back on the network"],
    keyboard: "on Laptop",
  },
  "Asleep at home, docked at work, opened again without a dock: it stays at work": {
    happens: ["Desk is undocked", "Desk is closed", "5 seconds pass", "Laptop is docked", "somebody clicks the keyboard", "30 seconds pass", "Desk is opened"],
    keyboard: "on Laptop",
  },
  "Retry Handoff finds a keyboard that was switched off and on": {
    happens: ["Desk is undocked", "the keyboard falls asleep", "Laptop is docked", "60 seconds pass", "somebody switches the keyboard off and on", "somebody picks Retry Handoff on Laptop"],
    keyboard: "on Laptop",
  },
  // Found by random orders. The Swift app gets the first two wrong with a dock, and the third with a display.
  "Desk's dock flaps just as Laptop asks: Desk still wants its keyboard back": {
    happens: ["Laptop is docked", "Desk's dock flaps", "Laptop is undocked"],
    keyboard: "on Desk",
  },
  "Desk wakes up before its dock does": {
    happens: ["Desk is closed", "20 seconds pass", "Desk is undocked", "Desk is opened", "0.3 seconds pass", "Desk is docked", "somebody clicks the keyboard"],
    keyboard: "on Desk",
  },
  "The dock came back while Desk slept: Desk keeps its keyboard": {
    happens: ["Desk is undocked", "Desk is closed", "5 seconds pass", "Desk is docked", "Laptop is docked", "2 seconds pass", "Desk is opened", "somebody clicks the keyboard"],
    keyboard: "on Desk",
    asksForHelp: "Laptop",
  },
  "The devices refuse an old pairing: we make a new one": {
    happens: ["Desk is undocked", "Desk is closed", "5 seconds pass", "Laptop is docked", "somebody clicks the keyboard", "30 seconds pass", "Laptop is undocked", "Laptop is closed",
      "5 seconds pass", "Desk is docked", "Desk is opened", "somebody clicks the keyboard"],
    keyboard: "on Desk",
  },
};

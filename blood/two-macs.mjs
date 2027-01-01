// Pairs of copies of the real app on this Mac, each with its own pretend display and radio, talking over real Bonjour and TCP.
// No Bluetooth is touched, and Eric's settings aren't either: everything is in a temporary folder.
// This runs the bare binary, which may use the network as the terminal may; the .app has to be allowed by hand first.
import { execFile, execFileSync, spawn } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const app = join(import.meta.dirname, "build/app")
const keyboard = "00-00-00-00-00-01"
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

class Mac {
  constructor(folder, name) { this.folder = folder; this.name = name; this.dir = join(folder, name) }
  start() { this.stopping = false; this.process = spawn(app, ["--pretend", "--folder", this.folder, "--profile", this.name, "--quiet"], { stdio: "inherit" }); this.process.on("exit", (code, signal) => { if (!this.stopping) this.died = `${this.name} died (${code ?? signal})` }) }
  stop() { this.stopping = true; this.process?.kill("SIGKILL") }
  async tell(...lines) {
    while (existsSync(join(this.dir, "tell"))) await sleep(20)
    // In one go, or the app may read it half-written.
    writeFileSync(join(this.dir, "tell.new"), lines.join("\n"))
    renameSync(join(this.dir, "tell.new"), join(this.dir, "tell"))
    while (existsSync(join(this.dir, "tell"))) await sleep(20)
  }
  /** What an agent types. Gives back what's printed, and whether it worked. */
  cli(...words) { return new Promise((r) => execFile(app, ["cli", "--folder", this.dir, ...words], (e, out, err) => r({ ok: !e, said: (out + err).trim() }))) }
  get log() { try { return readFileSync(join(this.dir, "diagnostics.log"), "utf8") } catch { return "" } }
  get settings() { return JSON.parse(readFileSync(join(this.dir, "settings.json"), "utf8")) }
  get status() { return this.log.match(/status: .*/g)?.at(-1)?.replace(/.*\(pretending\): /, "") }
}

/** Two Macs that trust each other and have both selected the keyboard, which is with A. */
async function play(title, story) {
  const folder = mkdtempSync(join(tmpdir(), "autopair-"))
  const a = new Mac(folder, "A"), b = new Mac(folder, "B")
  const lines = [title]
  const has = () => { try { return readFileSync(join(folder, "pretend devices", keyboard), "utf8") } catch { return "?" } }
  const until = async (what, ok, seconds = 15) => {
    for (const start = Date.now(); Date.now() - start < seconds * 1000; await sleep(50)) {
      if (ok()) { lines.push(`  ✓ ${what} (${((Date.now() - start) / 1000).toFixed(1)} s)`); return }
    }
    throw new Error(`not within ${seconds} s: ${what}`)
  }
  const stays = async (what, ok, seconds) => {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(50)) if (!ok()) throw new Error(`it changed: ${what}`)
    lines.push(`  ✓ ${what}, for ${seconds} s`)
  }
  const world = { a, b, has, until, stays }
  try {
    a.start()
    await until("A starts with the keyboard", () => has() === "A" && a.status)
    b.start()
    await until("B starts", () => b.status)
    await sleep(1500)
    if (!story.unpaired) {
      await b.tell("show-code")
      await a.tell(`pair:${b.settings.id}:${b.log.match(/code (\d{6})/)[1]}`)
      await until("they trust each other", () => a.settings.trusted.length === 1 && b.settings.trusted.length === 1)
    }
    await a.tell(`toggle:${keyboard}`)
    await b.tell(`toggle:${keyboard}`)
    await story(world)
    await sleep(700)
    if (a.died || b.died) throw new Error(a.died ?? b.died)
    rmSync(folder, { recursive: true })
  } catch (e) {
    lines.push(`  ✗ ${e.message}`, folder, "— A —", ...a.log.split("\n").slice(-30), "— B —", ...b.log.split("\n").slice(-30))
    process.exitCode = 1
  } finally {
    a.stop(); b.stop()
    console.log(lines.join("\n"))
  }
}

async function pairing({ a, b, until }) {
  await b.tell("show-code")
  const code = b.log.match(/code (\d{6})/)[1]
  await a.tell(`pair:${b.settings.id}:${code === "000000" ? "111111" : "000000"}`)
  await until("a wrong code is refused", () => a.log.includes("The pairing code didn't match") && b.settings.trusted.length === 0)
  await a.tell(`pair:${b.settings.id}:${code}`)
  await until("the right code works", () => a.settings.trusted[0]?.id === b.settings.id && b.settings.trusted[0]?.id === a.settings.id)
  if (`${a.settings.trusted[0].secret}` !== `${b.settings.trusted[0].secret}`) throw new Error("they don't share a secret")
  await a.tell(`pair:${b.settings.id}:${code}`)
  await until("a code works only once", () => a.log.includes("The pairing code expired"))
  await a.tell("diagnostics")
  await until("A collects B's diagnostics", () => /collected: This Mac, B.*\d{3,} bytes/.test(a.log))
  await b.tell(`forget:${a.settings.id}`)
  await a.tell("display:on")
  await until("B forgot A and ignores it", () => b.log.includes("ignored a message we can't trust"))
}
pairing.unpaired = true

async function moving({ a, b, has, until, stays }) {
  await a.tell("display:on")
  await until("A gets a display and owns the keyboard", () => a.status === "Devices connected")
  await a.tell("link:")
  await until("A hears about Bluetooth on another thread, and lives", () => a.log.includes("Bluetooth: links moved"))
  await a.tell("display:off")
  await stays("no Mac wants the keyboard, so A keeps it", () => has() === "A", 3)
  await b.tell("display:on")
  await until("the display goes to B, and the keyboard follows", () => has() === "B" && b.status === "Devices connected", 25)
  if (a.settings.pretend_paired.includes(keyboard)) throw new Error("A still has a pairing")
  await b.tell("display:off")
  await a.tell("display:on")
  await until("and back to A", () => has() === "A" && a.status === "Devices connected", 25)
}

async function refusing({ a, b, has, until }) {
  await a.tell("display:on")
  await until("A owns the keyboard", () => a.status === "Devices connected")
  await b.tell("display:on")
  await until("B gets a display too; A refuses", () => a.log.includes("asked for the devices; refused"))
  await until("B says that it can't reach the keyboard", () => b.status.startsWith("Can't reach Pretend Keyboard"), 50)
  if (has() !== "A") throw new Error("A lost the keyboard")
  await a.tell("display:off")
  await until("A's display goes away, and B gets the keyboard without a click", () => has() === "B" && b.status === "Devices connected", 40)
}

async function sleeping({ a, b, has, until }) {
  await a.tell("display:on")
  await until("A owns the keyboard", () => a.status === "Devices connected")
  await b.tell("display:on")
  await until("B wants it too; A refuses", () => a.log.includes("asked for the devices; refused"))
  await a.tell("power:ac", "sleep")
  await until("A's lid closes at its display: it sleeps with the keyboard", () => a.log.includes("keeping the devices") && a.log.includes("sleep: go ahead"))
  if (has() !== "A") throw new Error("A gave it away")
  await a.tell("wake", "display:off", "power:battery", "sleep")
  await until("A is unplugged and its lid closes: B has the keyboard", () => has() === "B" && b.status === "Devices connected", 40)
  if (a.log.split("sleep: go ahead").length !== 3) throw new Error("A didn't go to sleep")
}

async function alone({ a, b, until }) {
  await a.tell("display:on")
  await until("A owns the keyboard", () => a.status === "Devices connected")
  a.stop()
  await b.tell("display:on")
  await until("A is off with the keyboard: B tries, and says that it can't", () => b.status.startsWith("Can't reach"), 62)
}

async function docking({ a, b, has, until, stays }) {
  const dock = JSON.stringify({ plug: "Thunderbolt", vendor: 1, product: 1, vendor_name: "Pretend", name: "Pretend Dock", serial: null })
  await a.tell("dock:on", `hardware:${dock}`)
  await until("A owns the keyboard by its dock, not a display", () => a.status === "Devices connected")
  await b.tell("dock:on", `hardware:${dock}`)
  await until("B is docked too; A refuses", () => a.log.includes("asked for the devices; refused"))
  await a.tell("dock:off")
  await a.tell("dock:on")
  await stays("A's dock drops out for a moment: A keeps the keyboard", () => has() === "A", 2)
  await a.tell("dock:off")
  await until("A leaves its dock, and B gets the keyboard", () => has() === "B" && b.status === "Devices connected", 50)
}

async function peeking({ a, b, until, stays }) {
  await a.tell(`peek:${b.settings.id}`)
  await until("B hasn't allowed it, and A says how to", () => b.log.includes("isn't allowed here") && a.log.includes("Allow Remote Control of This Mac"))
  await b.tell("peeking:on")
  await a.tell(`peek:${b.settings.id}`)
  const at = (log, words) => Date.parse(log.split("\n").find((l) => l.includes(words))?.slice(0, 23) + "Z")
  await until("A sees B's pictures", () => /peek: looking at B/.test(a.log) && b.log.includes("is looking"))
  if (!(at(a.log, "opened a window") <= at(b.log, "waiting for A"))) throw new Error("the window waited for B")
  await a.tell("press:124")
  await until("Control, Option and → arrives as Control and →", () => b.log.includes(`peek: key 124 down ${0xA40101}`) || b.log.includes(`peek: key 124 down ${0xA40121}`))
  await until("A sees B's Spaces", () => a.log.includes("2 Spaces there"))
  await a.tell("space:1")
  await until("A picks one, and B hears which", () => b.log.includes("they go to Space 1"))
  await stays("the pictures keep coming", () => !/stopped looking .*after [1-9]/.test(a.log + b.log), 3)
  await a.tell("menu")
  await until("A's menu can stop it", () => a.log.includes("Stop Remote Control"))
  await a.tell("peek-leave")
  await until("A stops, and B notices", () => /stopped looking after \d+/.test(b.log))
  const shown = Number(a.log.match(/after ([1-9]\d*) pictures/)[1])
  if (shown < 20) throw new Error(`only ${shown} pictures arrived`)
  await a.tell(`peek:${b.settings.id}`)
  await until("A looks again", () => a.log.split("peek: looking at B").length === 3)
  const opened = () => a.log.split("peek: opened a window").length - 1, views = () => a.log.split("peek: looking at B").length - 1, ended = () => a.log.split("stopped looking at").length - 1
  await until("the menu asks B for its windows", () => true)
  await a.tell("menu")
  await sleep(700)
  await a.tell("menu")
  await until("and has them", () => a.log.includes("Pretend App"))
  await a.tell(`window:${b.settings.id}:7`)
  await until("A opens one of B's windows", () => b.log.includes("they want window 7") && views() === 3)
  for (const size of ["1704x1304", "1130x1304", "660x420", "1704x1304"]) await a.tell(`fit:${size}`)
  await until("B follows every size", () => b.log.split("the window is").length === 5)
  await stays("and the pictures keep coming", () => opened() === ended() + 1 && views() === 3, 2)
  await a.tell("menu")
  await until("the menu says what A uses", () => /You're using Pretend App/.test(a.log) || /✓ Pretend App/.test(a.log))
  // Impatient clicks: only the last one counts, and nothing stays behind.
  // Often, as the requests only sometimes overtake each other.
  for (let i = 1; i <= 6; i++) {
    await a.tell(["peek", "window", "peek"].map((w) => `${w}:${b.settings.id}${w === "window" ? ":7" : ""}`).join("\n"))
    await until(`three clicks in a row end with the last one, ${i}`, () => views() === 3 + i && opened() === ended() + 1)
  }
  await a.tell(`peek:${b.settings.id}`)
  await stays("a click on what's open already opens nothing new", () => opened() === ended() + 1 && views() === 9, 1.5)
  await a.tell("peek-leave", `window:${b.settings.id}:7`, "peek-leave")
  await until("A closes a window before B answers", () => opened() === ended())
  await stays("a window that's closed before B answers stays closed", () => opened() === ended(), 3)
  await a.tell(`peek:${b.settings.id}`)
  await until("and the next one works", () => views() === 10)
  await b.tell("peeking:off")
  await until("B doesn't allow it any more, and A says why it's over", () => opened() === ended() && /Remote Control Ended: B.*not allowed any more/.test(a.log))
}

/** The same, from the command line. */
async function commands({ a, b, until }) {
  const says = async (what, words, ok, works = true) => {
    const { ok: worked, said } = await a.cli(...words)
    if (worked !== works || !ok(said)) throw new Error(`${what}: autopair ${words.join(" ")} said (${worked}) ${said}`)
    await until(what, () => true)
    return said
  }
  await says("help needs no app", ["help"], (s) => s.includes("autopair screenshot"))
  await says("nonsense is refused", ["dance"], (s) => s.includes("autopair help"), false)
  await says("status names both", ["status"], (s) => /This Mac: A.*Other Mac: B.*, reachable/s.test(s))
  await says("B hasn't allowed it, for windows", ["windows"], (s) => s.includes("Allow Remote Control"), false)
  await says("nor for its screen", ["peek", "--hidden"], (s) => s.includes("Allow Remote Control"), false)
  await says("the diagnostics of both", ["diagnostics"], (s) => /===== A.* \(This Mac\) =====/.test(s) && /===== B.* =====/.test(s))
  await b.tell("peeking:on")
  await says("A lists B's windows", ["windows", "b,"], (s) => s === "7\tPretend App\tPretend Window")
  if (b.log.includes("Pretend Window")) throw new Error("window titles are in the diagnostics")
  await says("nothing to click yet", ["click", "1", "1"], (s) => s.includes("autopair peek"), false)
  await says("a window that isn't there", ["peek", "--window", "nope", "--hidden"], (s) => s.includes("No window"), false)
  await says("A peeks at a window by its name, hidden", ["peek", "--window", "pretend win", "--hidden"], (s) => s.includes("1440x900"))
  if (!b.log.includes("they want window 7")) throw new Error("B showed something else")
  await says("one at a time", ["peek"], (s) => s.includes("autopair leave"), false)
  const file = join(a.dir, "shot.png")
  await says("a screenshot", ["screenshot", file], (s) => s === file)
  const png = readFileSync(file)
  if (png.toString("latin1", 1, 4) !== "PNG" || png.readUInt32BE(16) !== 1440 || png.readUInt32BE(20) !== 900) throw new Error("that's no 1440x900 PNG")
  await says("outside of it", ["click", "1440", "10"], (s) => s.includes("1439"), false)
  await says("a click", ["click", "720", "450", "--hold", "cmd"], () => true)
  await says("words", ["type", "Grüße --hidden 👋"], () => true)
  await says("a key", ["key", "cmd+t"], () => true)
  await says("a drag", ["drag", "10", "10", "300", "300"], () => true)
  await says("a scroll", ["scroll", "300", "300", "-5"], () => true)
  await until("B can read the scroll", () => b.log.includes("they scroll by 5, trackpad 0"))
  const [one, two] = ["Grüße 1.txt", "big.bin"].map((n) => join(a.dir, n))
  writeFileSync(one, "hello")
  writeFileSync(two, Buffer.alloc(3_000_000, 7))
  await says("dropping files", ["drop", "300", "300", one, two], () => true)
  await says("one that isn't there", ["drop", "300", "300", join(a.dir, "nope")], (s) => s.includes("isn't there"), false)
  await until("B has them, whole", () => b.log.includes("they dropped 2 files, 3000005 bytes"))
  await until("B hears the words and the key", () => b.log.includes("they typed Grüße --hidden 👋") && b.log.includes("peek: key 17 down") && b.log.includes("peek: key 55 up 0"))
  await says("A leaves", ["leave"], () => true)
  await until("B notices", () => /stopped looking after \d+/.test(b.log))
}

/** Any number of B's windows on A. */
async function several({ a, b, until, stays }) {
  await b.tell("peeking:on")
  const id = b.settings.id, count = (log, words) => log.split(words).length - 1
  const open = () => count(a.log, "peek: opened a window") - count(a.log, "stopped looking at"), seen = () => count(a.log, "peek: looking at B")
  const guests = () => count(b.log, "is looking\n") - count(b.log, "stopped looking after")
  await a.tell(`window:${id}:7`, `window:${id}:8`, `window:${id}:9`)
  await until("three windows, clicked one right after the other, all open", () => open() === 3 && seen() === 3 && guests() === 3)
  for (const n of [7, 8, 9]) if (!b.log.includes(`they want window ${n}`)) throw new Error(`B never heard of window ${n}`)
  await a.tell(`window:${id}:8`)
  await stays("one that's open already doesn't open twice, and all stay", () => open() === 3 && seen() === 3 && guests() === 3, 2)
  await a.tell("menu")
  await until("A knows B's windows", () => true)
  await sleep(700)
  await a.tell("menu")
  await until("the menu ticks one and can end them", () => a.log.includes("✓ Pretend App") && a.log.includes("Stop Remote Control"))
  await a.tell(`peek:${id}`)
  await until("the entire screen takes their place", () => open() === 1 && guests() === 1 && seen() === 4)
  await a.tell(`window:${id}:7`, `window:${id}:8`)
  await until("and two windows take its place", () => open() === 2 && guests() === 2 && seen() === 6)
  await a.tell(`close:${id}:7`)
  await until("one is closed from the menu", () => open() === 1 && guests() === 1)
  await stays("and the other stays", () => open() === 1 && guests() === 1, 2)
  await a.tell(`window:${id}:7`)
  await until("the closed one opens again", () => open() === 2 && guests() === 2)
  await a.tell("full:8")
  await until("full screen: one entire screen takes their place", () => open() === 1 && guests() === 1 && b.log.includes("they want window 8 to fill the screen"))
  await a.tell(`window:${id}:7`, `window:${id}:8`)
  await until("and back to windows", () => open() === 2 && guests() === 2)
  await a.tell("peek-leave")
  await until("all are closed at once", () => open() === 0 && guests() === 0)
  await a.tell(`window:${id}:7`, `window:${id}:8`)
  await until("two again", () => open() === 2 && guests() === 2)
  await b.tell("peek-stop")
  await until("B ends them all", () => open() === 0 && guests() === 0)
}

/** A small app on A for each app that's open on B. */
async function launchers({ a, b, until, stays }) {
  const folder = join(a.dir, "Launchers"), there = () => { try { return readdirSync(folder).filter((f) => f.endsWith(".app")).sort() } catch { return [] } }
  const open = () => a.log.split("peek: opened a window").length - a.log.split("stopped looking at").length
  const launch = (name) => new Promise((r) => execFile(join(folder, name, "Contents/MacOS/open"), (e) => r(!e)))
  await b.tell("peeking:on")
  await until("A has one for B's app and one for its screen", () => there().length === 2, 25)
  const [app, screen] = [there().find((f) => f.startsWith("Pretend App on B")), there().find((f) => f.endsWith(" Screen.app"))]
  if (!app || !screen) throw new Error(`other names: ${there()}`)
  for (const f of [app, screen]) {
    execFileSync("plutil", ["-lint", join(folder, f, "Contents/Info.plist")])
    execFileSync("iconutil", ["-c", "iconset", "-o", join(a.dir, "icon.iconset"), join(folder, f, "Contents/Resources/icon.icns")])
  }
  if (!await launch(app)) throw new Error("the launcher says it failed")
  await until("it opens the app's window", () => open() === 1 && b.log.includes("they want window 7"))
  await launch(app)
  await stays("once, however often it's opened", () => open() === 1, 2)
  await launch(screen)
  await until("the other one opens the screen", () => open() === 1 && /peek: looking at B.*[^]*stopped looking at B[^]*peek: looking at B/.test(a.log))
  await a.tell("peek-leave")
  mkdirSync(join(folder, "Mine.app"))
  await a.tell("launchers:off")
  await until("turned off, they're gone, and only they", () => there().join() === "Mine.app")
  await a.tell("launchers:on")
  await until("and on again", () => there().length === 3, 25)
  await b.tell("peeking:off")
  await until("they go when B allows it no more", () => there().join() === "Mine.app", 25)
}

/** Its charger and its lid. */
async function lid({ a, until, stays }) {
  const last = () => a.log.match(/awake: .*/g)?.at(-1)
  await until("plugged in, the lid doesn't count", () => /stays awake when it's shut/.test(last()))
  await a.tell("lid:shut")
  await stays("shut, A stays awake", () => /stays awake when it's shut/.test(last()), 6)
  await a.tell("power:battery")
  await until("unplugged, it sleeps", () => /on battery, so it sleeps now/.test(last()))
  await a.tell("lid:open", "power:ac", "power:battery", "power:ac")
  await until("and back on its charger it stays awake again", () => /stays awake when it's shut/.test(last()))
}

const all = { launchers, several, lid, peeking, commands, pairing, docking, moving, refusing, sleeping, alone }
const picked = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(all)
await Promise.all(picked.map((name) => play(name, all[name])))

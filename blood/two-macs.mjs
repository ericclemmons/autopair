// Pairs of copies of the real app on this Mac, each with its own pretend display and radio, talking over real Bonjour and TCP.
// No Bluetooth is touched, and Eric's settings aren't either: everything is in a temporary folder.
// This runs the bare binary, which may use the network as the terminal may; the .app has to be allowed by hand first.
import { spawn } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const app = join(import.meta.dirname, "build/app")
const keyboard = "00-00-00-00-00-01"
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

class Mac {
  constructor(folder, name) { this.folder = folder; this.name = name; this.dir = join(folder, name) }
  start() { this.process = spawn(app, ["--pretend", "--folder", this.folder, "--profile", this.name, "--quiet"], { stdio: "inherit" }) }
  stop() { this.process?.kill("SIGKILL") }
  async tell(...lines) {
    while (existsSync(join(this.dir, "tell"))) await sleep(20)
    // In one go, or the app may read it half-written.
    writeFileSync(join(this.dir, "tell.new"), lines.join("\n"))
    renameSync(join(this.dir, "tell.new"), join(this.dir, "tell"))
    while (existsSync(join(this.dir, "tell"))) await sleep(20)
  }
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
  await until("B hasn't allowed it, and A says how to", () => b.log.includes("isn't allowed here") && a.log.includes("Let Trusted Computers Peek"))
  await b.tell("peeking:on")
  await a.tell(`peek:${b.settings.id}`)
  await until("A sees B's pictures", () => /peek: looking at B/.test(a.log) && b.log.includes("is looking"))
  await a.tell("press:124")
  await until("Control, Option and → arrives as Control and →", () => b.log.includes(`peek: key 124 down ${0xA40101}`) || b.log.includes(`peek: key 124 down ${0xA40121}`))
  await until("A sees B's Spaces", () => a.log.includes("2 Spaces there"))
  await a.tell("space:1")
  await until("A picks one, and B hears which", () => b.log.includes("they go to Space 1"))
  await stays("the pictures keep coming", () => !/stopped looking/.test(a.log + b.log), 3)
  await a.tell("menu")
  await until("A's menu can stop it", () => a.log.includes("Stop Peeking at B"))
  await a.tell("peek-leave")
  await until("A stops, and B notices", () => /stopped looking after \d+/.test(b.log))
  const shown = Number(a.log.match(/after (\d+) pictures/)[1])
  if (shown < 20) throw new Error(`only ${shown} pictures arrived`)
  await a.tell(`peek:${b.settings.id}`)
  await until("A looks again", () => a.log.split("peek: looking at B").length === 3)
  await a.tell(`window:${b.settings.id}`)
  await until("A sees which windows B has", () => a.log.includes("1 windows there"))
  await a.tell("pick:7")
  await until("A picks one, and B's pictures come", () => b.log.includes("they want window 7") && a.log.split("peek: looking at B").length === 4)
  await b.tell("peeking:off")
  await until("B doesn't allow it any more, and A's window goes", () => a.log.split("stopped looking at").length === 4)
}

const all = { peeking, pairing, docking, moving, refusing, sleeping, alone }
const picked = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(all)
await Promise.all(picked.map((name) => play(name, all[name])))

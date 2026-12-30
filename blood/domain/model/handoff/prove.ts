// node model/handoff/prove.ts   every rule of domain/handoff/rules.ts, for the simplest machine: can they all be kept at once, in every state two Macs can reach?
import * as Verify from "@alchemy.run/domain/Verify";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Effect from "effect/Effect";
import { Model, ModelApi } from "./machine.ts";

const started = Date.now();
const options = { apis: [ModelApi], source: new URL("./machine.ts", import.meta.url), limit: 200_000 };
const exit: any = await Effect.runPromiseExit(Verify.model(Model, options as never).pipe(Effect.provide(NodeServices.layer)) as never);
const failure = exit._tag === "Failure" ? exit.cause.reasons?.[0]?.error : undefined, report = exit.value ?? failure?.report;
if (!report) { console.log(String(exit.cause)); process.exit(1); }
if (process.env.WHY) console.log(JSON.stringify({ search: report.search, rules: report.rules.map((r: any) => ({ name: r.name, standing: r.standing, unproved: r.unproved })) }, null, 1));
const states = report.search.states.toLocaleString("en-US");
const why: Record<string, string> = { proved: "proved for every case", checked: report.search.complete ? `held in all ${states} states there are` : `held in the ${states} states tried`, reached: "can happen" };
for (const rule of report.rules) console.log(`  ${why[rule.standing] ? "✓" : "✗"} ${rule.name.replace(/^\w+\./, "").padEnd(60)} ${why[rule.standing] ?? rule.standing}`);
console.log(`  ${((Date.now() - started) / 1000).toFixed(1)} s`);
if (exit._tag === "Failure") {
  // The shortest way to break it.
  let shown = false;
  for (const line of String(failure?.message ?? exit.cause).split("\n")) { if (/^  \S/.test(line)) shown = line.startsWith("  ✗"); if (shown) console.log(line); }
  process.exitCode = 1;
}

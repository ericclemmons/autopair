// node model/handoff/orders.ts [orders]   the compiled Blood code of two Macs, in random orders of everything that can happen, held to the rules people own.
// Shows the shortest story that still breaks a rule.
import { canHappen } from "../../domain/handoff/rules.ts";
import { look } from "./broken.ts";
import { play, sequence } from "./stories.ts";

const orders = Number(process.argv[2] ?? 4000), first = Number(process.argv[3] ?? 1), started = Date.now();
type Story = ReturnType<typeof sequence>;
const judge = ({ kind, steps, last, wrong }: Story, tell?: (line: string) => void) => {
  try { return look(play(kind, [...steps, ...last], wrong, tell).facts); } catch (error) { return { broken: [`The code threw ${String(error)}`], happened: [] as string[] }; }
};
const found = new Map<string, { count: number; story: Story }>(), happened = new Set<string>();
let facts = 0;
for (let seed = first; seed < first + orders; seed++) {
  const story = sequence(seed), seen = judge(story); facts++;
  for (const name of seen.happened) happened.add(name);
  for (const rule of seen.broken) { const known = found.get(rule); if (known) { known.count++; if (story.steps.length < known.story.steps.length) known.story = story; } else found.set(rule, { count: 1, story }); }
}
const never = Object.keys(canHappen).filter(name => !happened.has(name));
console.log(`${orders.toLocaleString("en-US")} random orders, ${((Date.now() - started) / 1000).toFixed(1)} s`);
if (!found.size && !never.length) console.log("  ✓ every rule held");
for (const name of never) console.log(`  ✗ It never happened: ${name}`);
for (const [rule, { count, story }] of found) {
  let now = story;
  if (judge({ ...now, wrong: {} }).broken.includes(rule)) now = { ...now, wrong: {} };
  for (let shorter = true; shorter;) {
    shorter = false;
    for (let at = now.steps.length - 1; at >= 0; at--) { const without = { ...now, steps: now.steps.filter((_, i) => i !== at) }; if (judge(without).broken.includes(rule)) { now = without; shorter = true; } }
  }
  console.log(`\n  ✗ ${rule}   (${count}×, ${now.kind}${Object.keys(now.wrong).length ? `, ${JSON.stringify(now.wrong)}` : ""})`);
  for (const what of now.steps) console.log(`      ${what}`);
  // How it went, up to a minute after it began.
  if (process.env.TELL) judge(now, line => { const at = Number.parseFloat(line); if (at >= 10 && at < 70) console.log(`         ${line}`); });
}
process.exit(found.size || never.length ? 1 : 0);

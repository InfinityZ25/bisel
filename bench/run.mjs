/*
 * What components cost to draw: npm run bench. Names after it pick some:
 * npm run bench -- Button Table. --save <file> keeps the figures, --against <file>
 * sets them beside these, and --dist <folder> measures another build of Bisel.
 *
 * npm run bench:counts looks only at what's the same on any computer: how many
 * elements there are, and how often the browser had to stop and work out styles
 * or the layout. It fails when there's more of any than counts.json says. After a
 * change that's worth it, npm run bench:counts -- --write takes the new ones.
 */
import { readFileSync, writeFileSync } from "node:fs";

import { middle, open, option, print } from "./open.mjs";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name) && args.splice(args.indexOf(name), 1).length > 0;
const [counts, write] = [flag("--counts"), flag("--write")];
const [save, against, dist, repeats = counts ? 1 : 5] = ["save", "against", "dist", "repeats"].map((name) => option(args, name));
const KNOWN = `${import.meta.dirname}/counts.json`;
const { page, metrics, close } = await open({ dist });
try {
  const names = (await page.evaluate(() => window.names)).filter((name) => !args.length || args.some((arg) => name.toLowerCase().startsWith(arg.toLowerCase())));
  const results = {};
  for (const name of names) {
    const rounds = [];
    // The first is for the browser to warm up.
    for (let round = 0; round <= Number(repeats); round++) {
      await page.evaluate(() => gc());
      const before = await metrics();
      // Counted in the same breath: a chart draws more once it has measured itself, and on a slow machine a frame fits in between.
      const [mount, nodes] = await page.evaluate((each) => [window.steps.mount(each), window.steps.nodes()], name);
      const after = await metrics();
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 30))));
      const again = await page.evaluate(([each, tick]) => window.steps.again(each, tick), [name, round + 1]);
      const theme = await page.evaluate(() => window.steps.theme());
      const unmount = await page.evaluate(() => window.steps.unmount());
      const [style, layout] = ["RecalcStyleDuration", "LayoutDuration"].map((key) => (after[key] - before[key]) * 1000);
      rounds.push({ script: Math.max(0, mount - style - layout), style, layout, again, theme, unmount, styles: after.RecalcStyleCount - before.RecalcStyleCount, layouts: after.LayoutCount - before.LayoutCount, nodes });
    }
    rounds.shift();
    results[name] = Object.fromEntries(Object.keys(rounds[0]).map((key) => [key, middle(rounds.map((round) => round[key]))]));
  }
  if (counts) check(results);
  else {
    console.log("Milliseconds for all of them, the middle of", repeats, "rounds. script, style, layout: what drawing them the first time takes.");
    console.log("styles, layouts: how many times each was worked out then. again: their parent draws again. theme: another main colour.\n");
    print(results, ["script", "style", "layout", "again", "theme", "unmount", "styles", "layouts", "nodes"], against && JSON.parse(readFileSync(against, "utf8")), ["styles", "layouts", "nodes"]);
  }
  if (save) writeFileSync(save, JSON.stringify(results, null, 1));
} finally {
  await close();
}
process.exit();

function check(results) {
  const now = Object.fromEntries(Object.entries(results).map(([name, { nodes, styles, layouts }]) => [name, { nodes, styles, layouts }]));
  if (write) return writeFileSync(KNOWN, `{\n${Object.entries(now).map(([name, each]) => `  ${JSON.stringify(name)}: ${JSON.stringify(each)}`).join(",\n")}\n}\n`);
  const known = JSON.parse(readFileSync(KNOWN, "utf8"));
  // A frame may fall between two of its steps, which makes one or two more of them.
  const more = Object.entries(now).flatMap(([name, each]) => Object.entries(each).filter(([key, value]) => value > (known[name]?.[key] ?? Infinity) + (key === "nodes" ? 0 : 2)).map(([key, value]) => `${name}: ${value} ${key}, and it was ${known[name][key]}`));
  console.log(more.length ? more.join("\n") : `${Object.keys(now).length} components make no more work than they did`);
  if (more.length) process.exitCode = 1;
}

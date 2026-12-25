import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";

import { classes } from "../scripts/classes.js";
import { homes, needs, parts } from "../scripts/needs.js";

const sheet = (name: string) => readFileSync(new URL(`../src/styles/${name}.css`, import.meta.url), "utf8");

/* What most pages are made of looks right with styles.css alone. A class from another file in one of these would break it for whoever hasn't got that file. */
test("everyday components need no stylesheet but the first", () => {
  const all = needs();
  const everyday = ["action-bar", "activity", "appearance-picker", "appearance", "avatar", "badge", "board", "button", "calendar", "card", "carousel", "chart", "choice", "color-picker", "combobox", "command", "compare", "date-range", "dial", "dialog", "disclosure", "empty", "event-calendar", "face", "field", "file", "filter-bar", "floating-bar", "form", "hold-button", "input", "kbd", "lightbox", "line-chart", "menu", "meter", "month", "motion", "nav-menu", "notice", "page", "pager", "pin-input", "plot", "popover", "progress", "provider", "rating", "segmented", "shell", "skeleton", "slider", "sortable", "spinner", "splitter", "stat", "stepper", "steps", "swipe-row", "table", "tabs", "thumb", "ticker", "toast", "toc", "toolbar", "tooltip", "tree", "veil", "wheel-picker"];
  expect(everyday.filter((name) => all.get(`components/${name}.tsx`)!.size)).toEqual([]);
});

test("what needs another says which", () => {
  const all = needs();
  expect([...all.get("components/gauge.tsx")!]).toEqual(["loud"]);
  expect([...all.get("components/time-chart.tsx")!]).toEqual(["charts"]);
});

/* Forced colours and less motion come last in the first file. For a class of a family they have to be in the family's own, or its other rules, coming later, win. */
test("what's said for some readers is said beside the rest", () => {
  const classes = (file: string) => new Set(readFileSync(new URL(`../src/styles/${file}`, import.meta.url), "utf8").match(/(?<=\.)bisel-[\w-]+/g));
  const everyday = new Set(readdirSync(new URL("../src/styles/components", import.meta.url)).filter((file) => sheet("components").includes(`/${file}`) && !/^(forced|less)\.css$/.test(file)).flatMap((file) => [...classes(`components/${file}`)]));
  const families = ["loud", "charts"].flatMap((family) => [...sheet(family).matchAll(/@import "\.\/([^"]+)"/g)].flatMap(([, file]) => [...classes(file)])).filter((name) => !everyday.has(name));
  const again = new Set([...classes("components/forced.css"), ...classes("components/less.css")]);
  expect(families.filter((name) => again.has(name))).toEqual([]);
});

/* The loud side comes in parts so that a page with a Dock can have dock.css alone. That only holds while no part leans on another. */
test("a part of the loud side stands by itself", () => {
  const texts = new Map([...parts()].filter(([name]) => name.startsWith("loud/")).map(([name, file]) => [name, readFileSync(new URL(`../src/styles/${file}`, import.meta.url), "utf8").replace(/\/\*[^]*?\*\//g, "")]));
  const everyday = readdirSync(new URL("../src/styles", import.meta.url), { recursive: true }).map(String).filter((file) => file.endsWith(".css") && ![...parts().values()].includes(file)).map((file) => readFileSync(new URL(`../src/styles/${file}`, import.meta.url), "utf8")).join("\n");
  const made = (text: string) => new Set([...text.matchAll(/@(?:keyframes|property) ([\w-]+)/g)].map(([, name]) => name));
  for (const [name, text] of texts)
    for (const [other, its] of texts) {
      if (name === other) continue;
      const leans = [...made(its)].filter((each) => !made(text).has(each) && !everyday.includes(` ${each} `) && new RegExp(`(?<![\\w-])${each}(?![\\w-])`).test(text));
      expect(leans, `${name} uses what's in ${other}`).toEqual([]);
    }
});

test("a component needs one part of it", () => {
  const several = [...needs(parts())].filter(([file, found]) => file.startsWith("components/") && found.size > 1).map(([file, found]) => `${file}: ${[...found].join(", ")}`);
  expect(several).toEqual([]);
});

/* Utilities only the charts say are in charts.css, and none of them is anywhere twice. */
test("a class only one part says goes with it", async () => {
  expect(homes().get("components/price-chart-settings.tsx")).toBe("charts");
  expect(homes().get("components/button.tsx")).toBe(undefined);
  const { names, sheet, families } = await classes();
  // A group is only a name for others to ask about.
  const groups = new Set([...names].filter(([name]) => /^(?:group|peer)(?:\/|$)/.test(name)).map(([, short]) => short));
  const ruled = (css: string) => new Set([...css.matchAll(/\._[a-zA-Z]\w?(?![\w-])/g)].map(([name]) => name.slice(1)).filter((name) => !groups.has(name)));
  const [everyday, charts, loud] = [sheet, families.charts, families.loud].map(ruled);
  expect(charts.size).toBeGreaterThan(40);
  expect([...charts, ...loud].filter((name) => everyday.has(name))).toEqual([]);
  expect([...charts].filter((name) => loud.has(name))).toEqual([]);
  expect([...names.values()].filter((name) => !groups.has(name) && !everyday.has(name) && !charts.has(name) && !loud.has(name))).toEqual([]);
});

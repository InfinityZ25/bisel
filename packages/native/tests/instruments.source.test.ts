/* Node's own, asked of jest: the rest of this is typed for a phone, which has no files. */
const { existsSync, readFileSync } = jest.requireActual<{ existsSync: (path: string) => boolean; readFileSync: (path: string, encoding: "utf8") => string }>("node:fs");
const { dirname, join } = jest.requireActual<{ dirname: (path: string) => string; join: (...parts: string[]) => string }>("node:path");

/** Where both libraries are. This one has files of the same names, so it's looked for by what only that has. */
let root = dirname(expect.getState().testPath ?? "/");
while (!existsSync(join(root, "packages/native")) && root !== dirname(root)) root = dirname(root);

/*
 * A dial, a lever and a cover are worked out here with the web's own sums. This
 * holds the numbers together, so that one can't be tuned without the other.
 */
const bare = (text: string) => text.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "").replace(/\s+/g, " ");
const both = (name: string) => ["src", "packages/native/src"].map((folder) => bare(readFileSync(join(root, folder, "components", `${name}.tsx`), "utf8"))) as [string, string];
/** What's written after these words, up to the end of the line it was. */
const said = (text: string, pattern: RegExp) => {
  const found = pattern.exec(text);
  if (!found) throw new Error(`There's no ${pattern}`);
  return found.slice(1).map((each) => each.trim());
};

test("a dial turns, gives and is laid out as on the web", () => {
  const [web, ours] = both("dial");
  for (const pattern of [/const SWEEP = (\d+)/, /const TRAVEL = (\d+)/, /const FINE = ([^;]+);/, /coarse = each \* SWEEP > (\d+)/, /pull\.(?:current!\.to\(|value = springTo\()0, \{ response: ([\d.]+), damping: ([\d.]+)/]) expect(said(ours, pattern)).toEqual(said(web, pattern));
  expect(said(ours, /const \[OVER, GIVE\] = \[([^\]]+)\]/)).toEqual(said(web, /const GIVE = \[([^\]]+)\]/));
  // Every place on it, for every size.
  const places = /if \(ring\) \{ (const width = .*?) return \{/;
  expect(said(ours, places)).toEqual(said(web, places));
  const knob = /return \{[^}]*\}; \} (const width = .*?) return \{/;
  expect(said(ours, knob)).toEqual(said(web, knob));
});

test("a lever leans, catches and stops as on the web", () => {
  const [web, ours] = both("lever");
  for (const pattern of [/const \[DRUM, STEM, TILT\] = \[([^\]]+)\]/, /const TURN = (\d+)/, /const ASIDE = ([\d.]+)/, /const CATCH = ([\d.]+)/, /< reach \* ([\d.]+) \?/, /gone > ([\d.]+)/, /rubberband\(over, ([^)]+)\)/]) expect(said(ours, pattern)).toEqual(said(web, pattern));
});

test("a cover is as long, stands as far open and falls as it does on the web", () => {
  const [web, ours] = both("guard");
  expect(said(ours, /const \[WIDE, LONG, DEEP, EYE, LOOK\] = \[4\.4, ([^\]]+)\]/)).toEqual(said(web, /const \[LONG, DEEP, EYE, LOOK\] = \[([^\]]+)\]/));
  for (const pattern of [/const \[UP, MOST\] = \[([^\]]+)\]/, /\((\d+) \* Math\.sin\(radians\([^)]*\)\) \+ (\d+)\)/, /\*= (-[\d.]+)/, /shutAfter = (\d+)/, /(?:it\.at|angle) \+ (?:thrown|speed) \* ([\d.]+) > (\d+)/]) expect(said(ours, pattern)).toEqual(said(web, pattern));
});

export {};

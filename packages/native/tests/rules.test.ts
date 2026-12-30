/*
 * What CONTRIBUTING.md asks of a component and a script can see. Each of these
 * was a mistake before it was a rule.
 */
const { existsSync, readdirSync, readFileSync } = jest.requireActual<{ existsSync: (path: string) => boolean; readdirSync: (path: string) => string[]; readFileSync: (path: string, encoding: "utf8") => string }>("node:fs");
const { dirname, join } = jest.requireActual<{ dirname: (path: string) => string; join: (...parts: string[]) => string }>("node:path");

const library = join(dirname(expect.getState().testPath ?? "/"), "..");
const source = [join(library, "src"), join(library, "node_modules/@bisel/native/src")].find(existsSync)!;
const read = (folder: string) => readdirSync(folder).filter((file) => /\.tsx?$/.test(file)).map((file) => [file, readFileSync(join(folder, file), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "")] as const);
const components = read(join(source, "components"));
const all = [...components, ...read(join(source, "lib"))];

test("there's something to look at", () => expect(components.length).toBeGreaterThan(10));

test("nobody writes an edge by hand: it comes from theme.edges, or it wouldn't follow the theme", () => {
  for (const [file, text] of components) for (const found of text.match(/(?:boxShadow|backgroundImage|experimental_backgroundImage):[^,\n]*["'`]/g) ?? []) throw new Error(`${file} writes ${found}`);
});

test("a style that moves says what it's made of through needs(), or every app's console would fill with warnings", () => {
  const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;
  for (const [file, text] of all) {
    const asked = count(text, /\buse(?:AnimatedStyle|AnimatedProps|DerivedValue|AnimatedReaction|AnimatedScrollHandler)\(/g);
    const told = count(text, /\bneeds(?:OnWeb)?\(/g);
    if (asked !== told) throw new Error(`${file} has ${asked} that move, and ${told} that say what they're made of`);
  }
});

test("less motion, the way it reads and what's pressed are asked of our own, and not of what only knows how it was as the app started", () => {
  const instead = { useReducedMotion: "useStill()", I18nManager: "useForward()", TouchableOpacity: "Press", TouchableHighlight: "Press", hairlineWidth: "1" };
  for (const [file, text] of all) for (const [name, ours] of Object.entries(instead)) if (new RegExp(`\\b${name}\\b`).test(text)) throw new Error(`${file} uses ${name}. Here it's ${ours}`);
});

test("start and end, not left and right, or it would be wrong from right to left", () => {
  for (const [file, text] of components) for (const found of text.match(/\b(?:margin|padding)(?:Left|Right): \d+/g) ?? []) throw new Error(`${file} says ${found}`);
});

test("no component has words of its own: they're in say.ts, in both languages", () => {
  for (const [file, text] of components) for (const found of text.match(/aria-label="[^"]+"|placeholder="[^"]+"/g) ?? []) throw new Error(`${file} says ${found}`);
});

test("every file of components is one a server can leave to the client", () => {
  for (const [file, text] of components) if (file !== "index.ts" && !text.startsWith('"use client";')) throw new Error(`${file} doesn't begin with "use client"`);
});

test("everything that's exported has been put in the gallery", () => {
  const gallery = join(library, "example/demos");
  if (!existsSync(gallery)) return;
  const shown = [...read(gallery), ...read(join(library, "example"))].map(([, text]) => text).join("\n");
  const names = [...readFileSync(join(source, "components/index.ts"), "utf8").matchAll(/export \{([^}]*)\}/g)].flatMap(([, list]) => list!.split(",").map((name) => name.trim())).filter((name) => /^[A-Z]/.test(name));
  expect(names.length).toBeGreaterThan(15);
  for (const name of names) if (!new RegExp(`<${name}\\b`).test(shown)) throw new Error(`${name} is in no demo`);
});

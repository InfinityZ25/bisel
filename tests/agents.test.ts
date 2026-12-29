import { existsSync, readFileSync } from "node:fs";
import { posix, resolve } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

import { annotate, local, mark, origin, packageAgents, packageFiles, prompts, readExamples, siteFiles, tokens, version } from "../scripts/agents.js";
import { readDemos, readExports } from "../scripts/read.js";
import { catalog } from "../site/catalog.js";
import { guides } from "../site/guides.js";
import { effects } from "../site/prompts/effects.js";
import { functions } from "../site/prompts/functions.js";
import { fillTheme } from "../site/prompts/look.js";
import { makes } from "../site/prompts/make.js";
import { names } from "../site/prompts/names.js";
import { notes } from "../site/prompts/notes.js";
import { sampleNotes } from "../site/prompts/samples.js";
import { wants } from "../site/prompts/wants.js";
import { samples } from "../site/samples.js";

const root = resolve(import.meta.dirname, "..");
const readme = readFileSync(resolve(root, "README.md"), "utf8");
const entries = catalog.flatMap(({ entries }) => entries);
const slugs = entries.map(({ slug }) => slug);
const all = readExports();
const values = all.filter(({ kind }) => kind !== "type").map(({ name }) => name);
const site = siteFiles();
const packed = packageFiles();
const kept = prompts();

describe("what's written for agents", () => {
  it("has a place for everything that can be imported", () => {
    const placed = new Set([...entries.flatMap(({ exports }) => exports), ...functions.flatMap(({ names }) => names)]);
    expect(values.filter((name) => !placed.has(name))).toEqual([]);
    expect([...placed].filter((name) => !values.includes(name))).toEqual([]);
  });

  it("has a page for every page, and says what it's for", () => {
    for (const slug of slugs) expect([slug, site.has(`components/${slug}.md`), packed.has(`docs/components/${slug}.md`)]).toEqual([slug, true, true]);
    for (const { path } of guides) expect(site.has(`${path.slice(1)}.md`), path).toBe(true);
    for (const { slug } of samples) expect(site.has(`samples/${slug}.md`), slug).toBe(true);
    expect(slugs.filter((slug) => !notes[slug]), "without a note in site/prompts/notes.ts").toEqual([]);
    expect(Object.keys(notes).filter((slug) => !slugs.includes(slug)), "notes for a page that isn't there").toEqual([]);
    expect(samples.map(({ slug }) => slug).filter((slug) => !sampleNotes[slug]), "without a note in site/prompts/samples.ts").toEqual([]);
  });

  it("finds each page by what someone wants to do, once", () => {
    const pages = wants.flatMap(({ rows }) => rows.map(([, , page]) => page));
    expect(slugs.filter((slug) => !pages.includes(slug)), "without a row in site/prompts/wants.ts").toEqual([]);
    for (const [, listed] of wants.flatMap(({ rows }) => rows)) for (const name of listed.split(", ")) expect(values, listed).toContain(name.replace(/\(\)$|…$/g, ""));
  });

  it("only names what there is", () => {
    const known = new Set([...values, ...slugs]);
    for (const [slug, { instead = [], start, props = [], calls = [] }] of Object.entries(notes)) {
      const { exports } = entries.find((entry) => entry.slug === slug)!;
      const demos = readDemos(resolve(root, `site/demos/${slug}.tsx`));
      for (const [what] of instead) expect(known.has(what), `${slug}: ${what}`).toBe(true);
      if (start) expect([...demos.map(({ name }) => name), ...readExamples().keys()], slug).toContain(start);
      for (const name of calls) expect(functions.flatMap(({ names }) => names), slug).toContain(name);
      const page = site.get(`components/${slug}.md`)!;
      // With what it does said beside it: one whose comment is missing explains nothing in a prompt.
      for (const prop of props) expect(page, `${slug}: ${prop}`).toMatch(new RegExp(`- \`${prop.split(".").at(-1)}\\??: .*\` \\S|- \`${prop.split(".").at(-1)}\\??: "`));
      for (const prop of props) if (prop.includes(".")) expect(exports, `${slug}: ${prop}`).toContain(prop.split(".")[0]);
    }
    for (const { theirs, ours } of names.flatMap(({ names }) => names)) for (const name of ours) expect(values, theirs).toContain(name);
    // A component named in what's to be built has to be one. What's named as a mistake is often another library's.
    const others = new Set(["FormData", "Promise", "Geist", "Escape", "Enter", "Shift", "Space", "Link", "Date"]);
    const said = [...makes.filter(({ id }) => id !== "move").map(({ prompt }) => prompt.split("Easy to get wrong")[0]), ...Object.values(sampleNotes).flatMap(({ goal, shape, good }) => [goal, ...shape, ...good]), ...Object.values(notes).map(({ use, access }) => `${use} ${access ?? ""}`)].join("\n");
    for (const [, name] of said.matchAll(/`<?([A-Z][a-z]\w+)(?: |`|\/|>)/g)) expect(values.includes(name) || others.has(name) || all.some((each) => each.name === name), name).toBe(true);
  });

  it("starts from code that compiles, wherever it's pasted", () => {
    const options = ts.parseJsonConfigFileContent(ts.readConfigFile(resolve(root, "tsconfig.json"), ts.sys.readFile).config, ts.sys, root).options;
    const pasted = new Map<string, string>();
    const themed = fillTheme(kept.get("theme")!, { hue: 155, shape: "soft" });
    const from = [...[...kept].map(([id, text]) => [`prompt ${id}`, id === "theme" ? themed : text]), ...[...site].filter(([file]) => /^(components|docs)\/.*\.md$/.test(file))];
    for (const [where, text] of from) {
      let count = 0;
      for (const [, code] of text.matchAll(/```tsx\n(.*?)```/gs)) if (/^import .* from "@bisel\/react"/m.test(code)) pasted.set(resolve(root, `site/pasted/${where.replace(/\W+/g, "-")}-${(count += 1)}.tsx`), code);
    }
    expect(pasted.size).toBeGreaterThan(700);
    for (const [where, code] of pasted) expect(code.match(/from "\..*"/)?.[0], `${where} brings something of the site's`).toBeUndefined();
    const host = ts.createCompilerHost(options);
    const { getSourceFile, fileExists, readFile } = host;
    host.getSourceFile = (name, ...rest) => (pasted.has(name) ? ts.createSourceFile(name, pasted.get(name)!, ts.ScriptTarget.ES2023, true, ts.ScriptKind.TSX) : getSourceFile.call(host, name, ...rest));
    host.fileExists = (name) => pasted.has(name) || fileExists.call(host, name);
    host.readFile = (name) => pasted.get(name) ?? readFile.call(host, name);
    const program = ts.createProgram([...pasted.keys()], { ...options, noUnusedLocals: false, noUnusedParameters: false }, host);
    const wrong = [...pasted.keys()].flatMap((name) => {
      const file = program.getSourceFile(name)!;
      return [...program.getSyntacticDiagnostics(file), ...program.getSemanticDiagnostics(file)].map((each) => `${posix.basename(name)}:${each.start === undefined ? "" : file.getLineAndCharacterOfPosition(each.start).line + 1} ${ts.flattenDiagnosticMessageText(each.messageText, "\n").split("\n")[0]}`);
    });
    // Next's own link isn't here, nor is React Router's: there's one example of each.
    expect(wrong.filter((each) => !/'(next\/link|react-router)'/.test(each))).toEqual([]);
  }, 180_000);

  it("leads somewhere, on the site and once it's installed", () => {
    const pages = new Set(["/", "/components", "/samples", "/themes", ...guides.map(({ path }) => path), ...slugs.map((slug) => `/components/${slug}`), ...samples.map(({ slug }) => `/samples/${slug}`)]);
    const slugOf = (heading: string) => heading.toLowerCase().replace(/`/g, "").replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s+/g, "-");
    const broken: string[] = [];
    const check = (files: Map<string, string>, base: string) => {
      for (const [file, text] of files) {
        if (!/\.(md|mdc|txt)$/.test(file)) continue;
        for (const [, to] of text.replace(/```.*?```/gs, "").matchAll(/(?<!!)\[[^\]]+\]\(([^)\s]+)\)/g)) {
          if (to.startsWith(origin)) continue;
          if (/^https?:/.test(to)) continue;
          const [path, hash] = to.split("#");
          const at = path ? posix.join(posix.dirname(file), path) : file;
          const there = files.get(at) ?? (at === "../STYLE.md" ? readFileSync(resolve(root, "STYLE.md"), "utf8") : at === "../AGENTS.md" ? packageAgents() : undefined);
          if (there === undefined) broken.push(`${base} ${file}: ${to}`);
          else if (hash && ![...there.matchAll(/^#+ (.*)$/gm)].some(([, heading]) => heading === hash || slugOf(heading) === hash)) broken.push(`${base} ${file}: ${to}`);
        }
        for (const [address] of text.matchAll(new RegExp(`${origin.replace(/\./g, "\\.")}[\\w/.-]*`, "g"))) {
          const path = address.slice(origin.length).replace(/[.]$/, "").replace(/(?<=.)\/$/, "") || "/";
          // "…/components/<name>.md" says where they are, and "/skill/{…}" is three.
          if (!pages.has(path) && !site.has(path.slice(1)) && !/^\/(components|skill|rules)$/.test(path)) broken.push(`${base} ${file}: ${address}`);
        }
        for (const [, path] of text.matchAll(/node_modules\/bisel\/([\w/.-]*\w)/g)) if (path !== "AGENTS.md" && path !== "STYLE.md" && !/^dist\/(skill|docs(\/components)?)$/.test(path) && !packed.has(path.replace(/^dist\//, ""))) broken.push(`${base} ${file}: ${path}`);
      }
    };
    check(site, "site");
    check(packed, "package");
    expect(broken).toEqual([]);
    for (const [, path] of packageAgents().matchAll(/\]\((?:dist\/)?([^)]+)\)/g)) expect(["STYLE.md", "CHANGELOG.md"].includes(path) || packed.has(path), path).toBe(true);
  });

  it("is as short as it can be read", () => {
    const sizes = [...site].filter(([file]) => /^components\/.*\.md$/.test(file)).map(([file, text]) => [file, tokens(text)] as const).sort((a, b) => a[1] - b[1]);
    expect(tokens(site.get("llms.txt")!)).toBeLessThan(4000);
    expect(tokens(packed.get("docs/index.md")!)).toBeLessThan(4000);
    expect(tokens(packageAgents())).toBeLessThan(2000);
    expect(sizes[sizes.length >> 1][1]).toBeLessThan(2000);
    // The longest is a trading terminal, with all that can be drawn on one.
    expect(sizes.filter(([, size]) => size > 9350)).toEqual([]);
    const lengths = [...kept].map(([id, text]) => [id, tokens(text)] as const).sort((a, b) => a[1] - b[1]);
    expect(lengths[lengths.length >> 1][1]).toBeLessThan(900);
    // The longest is six charts that filter each other, with their questions.
    expect(lengths.filter(([, size]) => size > 3800)).toEqual([]);
    expect([...packed.values()].reduce((sum, text) => sum + text.length, 0)).toBeLessThan(1_010_000);
  });

  it("starts from what would be built, and says what it needs", () => {
    for (const { slug } of entries) {
      const text = kept.get(slug)!;
      const code = text.match(/```tsx\n(.*?)```/s)![1];
      // Those are for showing one in a box on its page, and for trying its settings out.
      expect(code, slug).not.toMatch(/\b(inline|contained)\b(?!:)|hotkey=\{false\}|calc\(100%\+/);
      expect(tokens(text), slug).toBeLessThan(1500);
    }
    const loud = new Set([...kept].filter(([, text]) => /or what’s here has no styles/.test(text)).map(([id]) => id));
    for (const id of ["dock", "gauge", "time-chart", "sankey", "effects/settings", "make/louder"]) expect(loud.has(id), id).toBe(true);
    for (const [id, text] of kept) if (/^import .*\btoast\b.* from "@bisel\/react"/m.test(text)) expect(text, id).toContain("<Toaster />");
  });

  it("has a prompt for every place that offers one", () => {
    for (const { slug } of entries) for (const id of [slug, ...readDemos(resolve(root, `site/demos/${slug}.tsx`)).map(({ name }) => `${slug}/${name.toLowerCase()}`)]) expect(kept.has(id), id).toBe(true);
    const places = ["home", "agents", "start", "style", "theming", "light", "feel", "themes"].flatMap((page) => [...readFileSync(resolve(root, `site/pages/${page}.tsx`), "utf8").matchAll(/<CopyPrompt[^>]*? id="([^"]+)"/g)].map(([, id]) => id));
    expect(places.length).toBeGreaterThan(15);
    for (const id of places) expect(kept.has(id), id).toBe(true);
    for (const { id } of effects) expect(kept.has(`effects/${id}`), id).toBe(true);
    for (const { slug } of samples) expect(kept.has(`samples/${slug}`), slug).toBe(true);
  });

  it("leaves nothing to fill in, but a theme's own", () => {
    const words = (text: string) => text.replace(/```.*?```|`[^`\n]*`/gs, "");
    for (const [id, text] of kept) if (id !== "theme") expect(words(text), id).not.toMatch(/\{\{|undefined|\[object/);
    expect(words(fillTheme(kept.get("theme")!, { hue: 155, shape: "soft" }))).not.toMatch(/\{\{|undefined/);
  });

  it("is of this version, and comes from npm, everywhere it's said", () => {
    expect(JSON.parse(site.get("bisel.json")!).version).toBe(version);
    expect(packageAgents()).toContain(`version ${version}`);
    expect(packageAgents().startsWith(mark)).toBe(true);
    const said = new Map([["README.md", readme], ...site, ...[...packed].map(([file, text]) => [`dist/${file}`, text] as const)]);
    for (const [file, text] of said) expect(/releases\/download|allow-remote/.test(text), file).toBe(false);
    for (const file of ["README.md", "llms.txt", "docs/start.md", "prompts/start.md", "prompts/button.md", "skill/SKILL.md", "dist/docs/guides/start.md"]) expect(said.get(file), file).toMatch(/npm install @bisel\/react\b(?!@|-)/);
  });
});

describe("the README", () => {
  it("can be read on npm too, where nothing is beside it", () => {
    const addresses = [...readme.matchAll(/\b(?:src|srcset|href)="([^"]*)"|\]\(([^)\s]*)\)/g)].map(([, one, other]) => one ?? other);
    expect(addresses.length).toBeGreaterThan(40);
    expect(addresses.filter((each) => !/^(https:\/\/|#)/.test(each))).toEqual([]);
    // Those that lead back here lead to something.
    for (const each of addresses) {
      const here = each.match(/^https:\/\/(?:raw\.githubusercontent\.com\/InfinityZ25\/bisel|github\.com\/InfinityZ25\/bisel\/blob)\/HEAD\/(.*)$/)?.[1];
      if (here) expect(existsSync(resolve(root, here)), each).toBe(true);
    }
  });
  it("counts as many pages of components as there are", () => {
    expect(readme).toContain(`**${entries.length} pages of components**`);
  });
});

describe("the comments in the types", () => {
  const before = `import { type ReactNode } from "react";
export type ButtonProps = { variant?: "primary" };
/** What someone can press. */
export declare function Button({ variant }: ButtonProps): ReactNode;
export declare const initials: (name: string) => string;
declare const own = 1;
`;
  const after = annotate(before);
  it("get an example, and where to read more", () => {
    expect(after).toMatch(/\/\*\*\n \* What someone can press\.\n \*\n \* @example\n[^]*?\* .*<Button/);
    expect(after).toContain(` * @see ${local}/components/button.md\n */\nexport declare function Button`);
    expect(after).toContain(` * @see ${local}/guides/functions.md\n */\nexport declare const initials`);
  });
  it("leave the types themselves as they were", () => {
    expect(after.replace(/\/\*\*.*?\*\/\n/gs, "")).toBe(before.replace(/\/\*\*.*?\*\/\n/gs, ""));
  });
});

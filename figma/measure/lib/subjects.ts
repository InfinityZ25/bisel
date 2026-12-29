/* What can be asked for by name: the examples of the site, and a line of JSX. */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";

import { root } from "../bench/build.ts";

export type Example = { slug: string; name: string; title: string; caption: string };
/** What an example is and is called, from the comment over it, as the site reads it. */
export function examples(slug: string): Example[] {
  const text = readFileSync(resolve(root, `site/demos/${slug}.tsx`), "utf8");
  return [...text.matchAll(/(?:\/\*\*((?:(?!\*\/)[^])*)\*\/\n)?export function (\w+)\(/g)].map(([, about = "", name]) => {
    const [title, ...caption] = about.replace(/^\s*\*? ?/gm, "").replace(/\s+/g, " ").trim().split(/(?<=[^.]\.)\s+/);
    return { slug, name, title: (title || name).replace(/\.$/, ""), caption: caption.join(" ") };
  });
}
const slugs = () => readdirSync(resolve(root, "site/demos")).filter((each) => each.endsWith(".tsx")).map((each) => each.slice(0, -4));

/** button/Variants is one, button is all it has. */
export function spell(want: string): string[] {
  const [slug, name] = want.split("/");
  if (!slugs().includes(slug)) throw new Error(`There's no ${slug} on the site. There are ${slugs().join(", ")}.`);
  const all = examples(slug).map((each) => each.name);
  if (!name) return all.map((each) => `${slug}/${each}`);
  const found = all.find((each) => each.toLowerCase() === name.toLowerCase().replaceAll("-", ""));
  if (!found) throw new Error(`${slug} has no ${name}. It has ${all.join(", ")}.`);
  return [`${slug}/${found}`];
}

/** A file for a line of JSX. What it names comes from Bisel, or from Lucide when Bisel has none. */
export function written(jsx: string, work: string): string {
  const ours = readFileSync(resolve(root, "src/index.ts"), "utf8");
  const components = readdirSync(resolve(root, "src/components")).map((each) => readFileSync(resolve(root, "src/components", each), "utf8")).join("\n");
  const isOurs = (name: string) => new RegExp(`\\b${name}\\b`).test(ours) || new RegExp(`export (?:function|const) ${name}\\b`).test(components);
  const names = [...new Set([...jsx.matchAll(/<([A-Z]\w*)/g)].map(([, name]) => name))];
  const [bisel, lucide] = [names.filter(isOurs), names.filter((name) => !isOurs(name))];
  const text = `${bisel.length ? `import { ${bisel.join(", ")} } from "@bisel/react";\n` : ""}${lucide.length ? `import { ${lucide.join(", ")} } from "lucide-react";\n` : ""}\nexport default function Asked() {\n  return <>${jsx}</>;\n}\n`;
  const folder = join(work, "written");
  mkdirSync(folder, { recursive: true });
  const file = join(folder, `jsx-${createHash("sha1").update(text).digest("hex").slice(0, 8)}.tsx`);
  writeFileSync(file, text);
  return file;
}

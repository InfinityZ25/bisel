/*
 * The whole build, a step at a time. The window, a test and an agent's piece
 * all come through here.
 */
import { catalog } from "./data/catalog.ts";
import { icons } from "./data/icons.ts";
import { DOCS, parts } from "./docs/parts.ts";
import { gallery, type Guide } from "./docs/gallery.ts";
import { pageFor } from "./docs/page.ts";
import type { Example } from "./examples.ts";
import { foundationPages, partsPage } from "./foundations/pages.ts";
import { read, readIcons } from "./foundations/read.ts";
import { styles } from "./foundations/styles.ts";
import { variables } from "./foundations/variables.ts";
import { begin } from "./engine.ts";
import { setOut } from "./kit/canvas.ts";
import { ensure } from "./kit/component.ts";
import { makeIcons } from "./kit/icons.ts";
import type { Family } from "./kit/define.ts";
import { drawIn } from "./kit/mount.ts";
import { breathe, file, missing, settleKeys } from "./kit/file.ts";
import { FOUNDATIONS, PARTS, START, placesOf } from "./pages.ts";
import type { Choice, Progress, Result } from "./said.ts";

export async function build(families: Family[], examples: Example[], choice: Choice, tell: (now: Progress) => void = () => {}, guides: Guide[] = []): Promise<Result> {
  let step = "Getting ready";
  let share = 0;
  const say = (detail = "") => tell({ share, step, detail });
  const places = placesOf(catalog, [...families, ...guides], examples);
  const sheet = await begin([DOCS, ...families], places, choice.layout, say);
  const { layout } = sheet;

  const wanted = (key: string) => choice.what === "all" || choice.what.includes(key);
  const [chosen, screens] = [families.filter(({ slug }) => wanted(slug)), examples.filter(({ key }) => wanted(key))];
  const steps: [name: string, weight: number, run: () => Promise<unknown>][] = [];
  if (choice.foundations) {
    steps.push(
      ["Variables", 4, variables],
      ["Styles", 1, styles],
      [
        "Icons",
        4,
        async () => makeIcons(icons, await sheet.section("icons"), say),
      ],
      ["Parts of the pages", 1, async () => {
        for (const def of parts) await ensure(def);
        await drawIn(await sheet.frame(PARTS.key, PARTS.name), partsPage());
      }],
    );
    if (choice.foundations !== "ground") for (const { key, name, draw } of foundationPages([...families, ...guides], layout)) steps.push([
        name,
        2,
        async () => {
          const frame = await sheet.frame(key, name);
          await drawIn(frame, draw());
          // The file's own picture. An agent's way in can't set it, and nothing's lost without.
          if (key === "cover") await figma.setFileThumbnailNodeAsync?.(frame).catch(() => {});
        },
      ]);
  } else steps.push(["Reading what's there", 1, async () => (await read(), await readIcons())]);

  for (const family of chosen) {
    const entry = catalog.find(({ slug }) => slug === family.slug);
    if (!entry) {
      missing(`“${family.slug}” isn't in site/catalog.ts, so it has no page`);
      continue;
    }
    steps.push([
      entry.name,
      5,
      async () => {
        // One after the other: they share the page they're made on.
        for (const def of family.components) await ensure(def);
        await drawIn(await sheet.frame(entry.slug, entry.name), pageFor(family, entry));
      },
    ]);
  }
  for (const { slug, demos } of guides) {
    if (!wanted(slug)) continue;
    const entry = catalog.find((one) => one.slug === slug);
    if (!entry) throw new Error(`Unknown gallery entry ${slug}`);
    steps.push([entry.name, 1, async () => drawIn(await sheet.frame(slug, entry.name), gallery(entry, demos))]);
  }
  for (const { key, name, draw } of screens) steps.push([name, 3, async () => drawIn(await sheet.frame(key, name), draw())]);
  steps.push(["Setting it out", 1, () => setOut(sheet)]);

  const all = steps.reduce((sum, [, weight]) => sum + weight, 0);
  let done = 0;
  for (const [name, weight, run] of steps) {
    step = name;
    share = done / all;
    say();
    try {
      await run();
    } finally {
      // What was made is written down whatever happens next, or it would be made twice.
      settleKeys();
    }
    done += weight;
    // Undo goes back a step of ours, and not all of them.
    figma.commitUndo?.();
    await breathe();
  }
  share = 1;
  step = "Done";
  say();

  const out: Result["drawn"] = [];
  for (const place of places) {
    if (!wanted(place.key) && !(choice.foundations && [...START, ...FOUNDATIONS].includes(place))) continue;
    const id = file.known.get("sections")?.[`sections/${place.key}`];
    if (id) out.push({ name: place.name, id });
  }
  return { report: file.report, layout, drawn: out };
}

/* Pages and sections: made once, found again, and set out so they can be walked through. */
import { type Layout, type Place, FEW_ORDER, pageOf } from "../pages.ts";
import { count, file, find, forget, keep, keysOf, left, put, recall, remember, remembers, round } from "./file.ts";
import { solid } from "./look.ts";

export interface Canvas {
  layout: Layout;
  places: Place[];
  section(key: string): Promise<SectionNode>;
  /** A frame in a section, for a page to be drawn in. */
  frame(key: string, name: string): Promise<FrameNode>;
}

const DAY = { scheme: "light", zoom: 1 } as const;
let sections = new Map<string, Promise<SectionNode>>();

/** Whether this plan lets a file have as many pages as it likes. It only says so when it's asked for a fourth. */
export async function probe(wanted: "auto" | "few"): Promise<Layout> {
  sections = new Map();
  if (wanted === "few") return "few";
  const before = recall("layout").is as Layout | undefined;
  if (before === "many") return "many";
  const made: PageNode[] = [];
  try {
    while (figma.root.children.length < 4) made.push(figma.createPage());
    if (!made.length) made.push(figma.createPage());
    for (const page of made) page.remove();
    return "many";
  } catch {
    for (const page of made) page.remove();
    left("This plan has three pages in a file. So they're Start here, Components and Examples, with a section for each thing. On a paid plan each section is a page of its own");
    return "few";
  }
}

export async function page(name: string): Promise<PageNode> {
  const key = `pages/${name}`;
  let it = await find<PageNode>(key, ["PAGE"], () => figma.root.children.find((one) => one.name === name));
  if (!it) {
    // The empty one that every new file has is as good as another.
    const [first] = figma.root.children;
    if (figma.root.children.length === 1) await first!.loadAsync();
    if (figma.root.children.length === 1 && !first!.children.length && /^Page \d+$/.test(first!.name)) it = first!;
    else {
      try {
        it = figma.createPage();
      } catch {
        // Someone else's pages are in the file already, and there's no room for ours.
        left(`There was no room for a page called “${name}”, so its sections are on “${figma.currentPage.name}”`);
        return figma.currentPage;
      }
    }
    it.name = name;
    count("pages");
  }
  await it.loadAsync();
  keep(key, it);
  const paint = solid("canvas", DAY);
  if ((it.backgrounds[0] as SolidPaint | undefined)?.boundVariables?.color?.id !== paint.boundVariables!.color!.id) it.backgrounds = [paint];
  return it;
}

export function canvas(layout: Layout, places: Place[]): Canvas {
  const section = (key: string) => {
    let promise = sections.get(key);
    if (promise) return promise;
    promise = (async () => {
      const place = places.find((one) => one.key === key) ?? { key, name: key, group: "Parts" };
      const on = await page(pageOf(place, layout));
      const own = `sections/${key}`;
      let it = await find<SectionNode>(own, ["SECTION"], () => on.children.find((one): one is SectionNode => one.type === "SECTION" && one.name === place.name));
      if (!it) {
        it = figma.createSection();
        count("sections");
      }
      put(it, "name", place.name);
      // From three pages to one each, or back: it moves, with everything in it.
      if (it.parent?.id !== on.id) on.appendChild(it);
      const paint = solid("canvas", DAY);
      if ((it.fills as SolidPaint[])[0]?.boundVariables?.color?.id !== paint.boundVariables!.color!.id) it.fills = [paint];
      keep(own, it);
      return it;
    })();
    sections.set(key, promise);
    return promise;
  };
  const it: Canvas = {
    layout,
    places,
    section,
    async frame(key, name) {
      const home = await section(key);
      const own = `${key}/frame:${name}`;
      let frame = await find<FrameNode>(own, ["FRAME"], () => home.children.find((one): one is FrameNode => one.type === "FRAME" && one.name === name));
      if (!frame) {
        frame = figma.createFrame();
        count("frames");
      }
      if (frame.parent?.id !== home.id) home.appendChild(frame);
      put(frame, "name", name);
      keep(own, frame);
      return frame;
    },
  };
  return it;
}

const pageCalled = (name: string) => find<PageNode>(`pages/${name}`, ["PAGE"], () => figma.root.children.find((one) => one.name === name));
/** The section of a place, if it's been made. */
async function sectionOf(place: Place, layout: Layout) {
  const on = await pageCalled(pageOf(place, layout));
  await on?.loadAsync();
  return find<SectionNode>(`sections/${place.key}`, ["SECTION"], () => on?.children.find((one): one is SectionNode => one.type === "SECTION" && one.name === place.name));
}

const MARGIN = 80;
const BETWEEN = 160;

/** Each section as large as what's in it, one beside the other, a line for each group. */
export async function setOut({ layout, places }: Canvas) {
  // One line down a page of their own, and a line for each group on one they share.
  const byPage = new Map<string, Place[]>();
  const signs = new Set<string>();
  for (const place of places) {
    const name = pageOf(place, layout);
    byPage.set(name, [...(byPage.get(name) ?? []), place]);
  }
  for (const list of byPage.values()) {
    let y = 0;
    let group = "";
    const shared = new Set(list.map((one) => one.group)).size > 1;
    let x = 0;
    let tall = 0;
    for (const place of list) {
      const it = await sectionOf(place, layout);
      if (!it || !it.children.length) {
        if (it) it.remove();
        continue;
      }
      await (it.parent as PageNode).loadAsync();
      let at = MARGIN;
      let high = 0;
      for (const child of it.children) {
        put(child as FrameNode, "x", at);
        put(child as FrameNode, "y", MARGIN);
        at += child.width + MARGIN;
        high = Math.max(high, child.height);
      }
      const [w, h] = [Math.ceil(at), Math.ceil(high + MARGIN * 2)];
      if (it.width !== w || it.height !== h) it.resizeWithoutConstraints(w, h);
      if (group !== place.group) {
        if (group) y += tall + BETWEEN * 2;
        x = 0;
        tall = 0;
        group = place.group;
        // So large that it can be read with the whole page in view.
        if (shared) y += (await sign(it.parent as PageNode, group, y, signs)) + BETWEEN / 2;
      }
      put(it, "x", round(x));
      put(it, "y", round(y));
      x += w + BETWEEN;
      tall = Math.max(tall, h);
    }
  }
  // One over a line that isn't there now: from three pages to one each.
  await find("signs/", []);
  for (const key of keysOf("signs")) {
    if (signs.has(key)) continue;
    (await find<TextNode>(key, ["TEXT"]))?.remove();
    forget(key);
  }
  await order(layout, places);
}

/** What a line of sections is, over it. */
async function sign(on: PageNode, group: string, y: number, all: Set<string>) {
  const key = `signs/${on.name}:${group}`;
  all.add(key);
  let it = await find<TextNode>(key, ["TEXT"], () => on.children.find((one): one is TextNode => one.type === "TEXT" && one.name === group));
  if (!it) it = figma.createText();
  if (it.parent?.id !== on.id) on.appendChild(it);
  const style = file.texts.get("docs/cover")!;
  if (it.textStyleId !== style.id) await it.setTextStyleIdAsync(style.id);
  if (it.characters !== group) it.characters = group;
  put(it, "name", group);
  const ink = solid("ink", DAY);
  if ((it.fills as SolidPaint[])[0]?.boundVariables?.color?.id !== ink.boundVariables!.color!.id) it.fills = [ink];
  put(it, "x", 0);
  put(it, "y", y);
  keep(key, it);
  return it.height;
}

/** The pages in their order, with a line before each group. Whoever's pages were there already stay after ours. */
async function order(layout: Layout, places: Place[]) {
  const wanted: (PageNode | null)[] = [];
  if (layout === "few") for (const name of FEW_ORDER) wanted.push(await pageCalled(name));
  else {
    let group = places[0]!.group;
    // Whoever's lines are there already keeps them, unless nothing says whose they are.
    const lines = remembers() ? [] : figma.root.children.filter((one) => one.isPageDivider);
    for (const place of places) {
      const it = await pageCalled(place.name);
      if (!it) continue;
      if (place.group !== group) {
        const key = `pages/line:${place.group}`;
        let line = await find<PageNode>(key, ["PAGE"], () => lines.shift());
        if (!line) {
          try {
            line = figma.createPageDivider();
          } catch {
            line = null;
          }
        }
        if (line) keep(key, line);
        wanted.push(line);
        group = place.group;
      }
      wanted.push(it);
    }
  }
  let at = 0;
  for (const it of wanted) {
    if (!it) continue;
    if (figma.root.children[at]?.id !== it.id) figma.root.insertChild(at, it);
    at++;
  }
  // Pages of ours with nothing left on them, from another layout.
  for (const it of figma.root.children.slice(at)) {
    await it.loadAsync();
    if (it.children.length || !at || !Object.values(file.known.get("pages") ?? {}).includes(it.id)) continue;
    // Figma keeps the page that's open.
    if (figma.currentPage.id === it.id) await figma.setCurrentPageAsync(figma.root.children[0]!);
    it.remove();
  }
  remember("layout", { is: layout });
}

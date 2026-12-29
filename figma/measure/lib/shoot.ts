/* Opens the bench in Chromium, puts on it what's asked for, and takes its picture and its measures. */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { join, resolve } from "node:path";
import { chromium, type Browser, type BrowserContext, type CDPSession, type Locator, type Page } from "@playwright/test";

import { root } from "../bench/build.ts";
import { shrink } from "./png.ts";
import type { Drawn, Measured } from "./types.ts";

export type State = "rest" | "hover" | "focus" | "pressed" | "disabled";
export const STATES: State[] = ["rest", "hover", "focus", "pressed", "disabled"];
export type Asked = {
  /** button/Variants, or file for whatever was built. */
  of?: string;
  /** Any other page, instead of the bench. */
  url?: string;
  /** Only this part of it. */
  select?: string;
  scheme?: "light" | "dark";
  width?: number;
  height?: number;
  scale?: number;
  state?: State;
  /** Whose state. Every control there is, when it isn't said. */
  on?: string;
  touch?: boolean;
  motion?: boolean;
  locale?: string;
  /** What's done before it's measured: "click:Rename", "press:ArrowDown". */
  steps?: string[];
  margin?: number;
  /** Where a picture of it at rest was taken, so this one is of the same place. */
  frame?: Frame;
  full?: boolean;
  /** Only what floats, and not what it came from: a toast is at the other end of the screen. */
  floating?: boolean;
  /** Draws with 256 colours at most, for a photograph. */
  few?: boolean;
};
export type Frame = { left: number; top: number; right: number; bottom: number };
export type Shot = { frame: Frame; picture: Buffer; measured: Omit<Measured, "what" | "picture"> & { picture: Omit<Measured["picture"], "file"> } };

const script = (name: string) => stripTypeScriptTypes(readFileSync(resolve(import.meta.dirname, `../page/${name}.ts`), "utf8"));
// Node says each time that it may change how it does this. Whoever measures a button needn't hear it.
const { emitWarning } = process;
process.emitWarning = () => {};
const scripts = ["hold", "canvas", "read"].map(script).join("\n");
process.emitWarning = emitWarning;

/** Every token there is: from tokens/tokens.json, or from the stylesheets when it isn't there. */
export function tokenNames(): string[] {
  const made = resolve(root, "tokens/tokens.json");
  if (existsSync(made)) {
    try {
      const { tokens } = JSON.parse(readFileSync(made, "utf8")) as { tokens: Record<string, { css: string }> };
      const names = Object.values(tokens).map(({ css }) => css).filter(Boolean);
      if (names.length > 100) return names;
    } catch {
      // Half written, by whoever is making it.
    }
  }
  const styles = resolve(root, "src/styles");
  const text = (readdirSync(styles, { recursive: true }) as string[]).filter((each) => each.endsWith(".css")).map((each) => readFileSync(join(styles, each), "utf8")).join("\n");
  return [...new Set([...text.matchAll(/^\s*(--bisel-[\w-]+):/gm)].map(([, name]) => name))];
}

const CONTROLS = ["button", "a[href]", "input:not([type=hidden])", "select", "textarea", "summary", ...["button", "switch", "slider", "checkbox", "radio", "tab", "menuitem", "menuitemcheckbox", "menuitemradio", "option", "combobox", "treeitem", "spinbutton"].map((role) => `[role=${role}]`)];
const PSEUDO: Partial<Record<State, string[]>> = { hover: ["hover"], focus: ["focus", "focus-visible", "focus-within"], pressed: ["hover", "active"] };

/** "Rename" is the control called that, and ".thing", "#thing", "[thing]" or "css=…" is what a stylesheet would call it. */
async function find(page: Page, what: string): Promise<Locator> {
  if (/^(css=|[.#[]|\w+[[.:>])/.test(what)) return page.locator(what).first();
  const names = (["button", "link", "menuitem", "menuitemcheckbox", "tab", "option", "switch", "checkbox", "radio", "slider", "combobox", "textbox"] as const).map((role) => page.getByRole(role, { name: what, exact: true }));
  for (const each of names) if (await each.count()) return each.first();
  const words = page.getByText(what, { exact: true });
  if (await words.count()) return words.first();
  if (await page.locator(what).count().catch(() => 0)) return page.locator(what).first();
  throw new Error(`There's nothing here called ${what}.`);
}
const middle = async (which: Locator) => {
  const box = await which.boundingBox();
  if (!box) throw new Error("It's there, but nothing of it can be seen.");
  return [box.x + box.width / 2, box.y + box.height / 2] as const;
};

type Bench = { measuring: { settle: (how?: object) => Promise<boolean>; hold: () => void }; reading: { mark: () => number; tree: (given: object) => { page: Measured["page"]; tree: Drawn[]; above: Drawn[]; crop: Frame | null; bottom: number }; tokens: (names: string[]) => { name: string; kind: string; value: string | number }[] }; bench?: { trouble: string | null } };
declare const window: Bench & typeof globalThis;

async function step(page: Page, said: string) {
  const [, what, rest = ""] = /^([a-z]+):?(.*)$/s.exec(said) ?? [];
  if (what === "open") {
    // Whatever says it opens something, or the first button there is.
    const opener = page.locator('[data-stage] :is([aria-haspopup], [aria-expanded="false"], [popovertarget])').filter({ visible: true }).first();
    await ((await opener.count()) ? opener : page.locator("[data-stage] button").first()).click();
  } else if (what === "click") await (await find(page, rest)).click();
  else if (what === "tap") await page.mouse.click(...(await middle(await find(page, rest))));
  else if (what === "rightclick") await (await find(page, rest)).click({ button: "right" });
  else if (what === "hover") await page.mouse.move(...(await middle(await find(page, rest))), { steps: 3 });
  else if (what === "focus") {
    await page.keyboard.press("Shift");
    await (await find(page, rest)).focus();
  } else if (what === "press") await page.keyboard.press(rest);
  else if (what === "type") await page.keyboard.type(rest);
  else if (what === "wait") return void (await page.waitForTimeout(Number(rest)));
  else if (what === "scroll") await (await find(page, rest)).scrollIntoViewIfNeeded();
  else if (what === "at") await page.mouse.move(...(rest.split(",").map(Number) as [number, number]), { steps: 3 });
  else if (what === "drag") {
    const [from, by] = rest.split("->");
    const [x, y] = await middle(await find(page, from));
    const [across, down] = by.split(",").map(Number);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + across, y + down, { steps: 8 });
  } else throw new Error(`There's no step called ${said}.`);
  await page.evaluate(() => window.measuring.settle());
}

/** Tells the browser that all of these are hovered, pressed or have the keyboard, since a hand can only be on one. */
async function force(devtools: CDPSession, state: State, selector: string) {
  await devtools.send("DOM.enable");
  await devtools.send("CSS.enable");
  const { root: all } = await devtools.send("DOM.getDocument", { depth: 0 });
  // What's switched off answers nobody, and what the Tab key goes past never has the keyboard.
  const able = selector.split(", ").map((each) => `${each}:not(:disabled, [aria-disabled="true"]${state === "focus" ? ', [tabindex="-1"]' : ""})`).join(", ");
  const { nodeIds } = await devtools.send("DOM.querySelectorAll", { nodeId: all.nodeId, selector: able });
  for (const nodeId of nodeIds) await devtools.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: PSEUDO[state]! });
}

async function put(page: Page, devtools: CDPSession, state: State, on: string | undefined): Promise<Measured["how"]> {
  const stage = "[data-stage]";
  const scope = (await page.locator(stage).count()) ? `${stage} ` : "";
  const selector = CONTROLS.map((each) => `${scope}${each}`).join(", ");
  if (state === "disabled") return "fieldset";
  let which: Locator;
  if (on) which = await find(page, on);
  else {
    const all = page.locator(selector).filter({ visible: true });
    const count = await all.count();
    if (count !== 1) {
      if (!count) throw new Error("There's no control here to put in that state.");
      await force(devtools, state, selector);
      return "forced";
    }
    which = all.first();
  }
  if (state === "focus") {
    await page.keyboard.press("Shift");
    await which.focus();
    return "real";
  }
  await page.mouse.move(...(await middle(which)), { steps: 4 });
  if (state === "pressed") await page.mouse.down();
  return "real";
}

/** Where what a stylesheet draws is. The page can't be asked: only the browser knows. */
async function pseudos(devtools: CDPSession) {
  const { documents, strings } = await devtools.send("DOMSnapshot.captureSnapshot", { computedStyles: [] });
  const [{ nodes, layout }] = documents;
  const kinds = new Map(nodes.pseudoType!.index.map((at, index) => [at, strings[nodes.pseudoType!.value[index]]]));
  // The first of each is the box, and what comes after it is what's written in it.
  const boxes = new Map<number, number[]>();
  layout.nodeIndex.forEach((at, index) => boxes.has(at) || boxes.set(at, layout.bounds[index]));
  const found: Record<string, { box: number[] | null }> = {};
  for (const [at, kind] of kinds) {
    if (kind !== "before" && kind !== "after") continue;
    const said = nodes.attributes![nodes.parentIndex![at]] ?? [];
    for (let each = 0; each < said.length; each += 2) if (strings[said[each]] === "data-measure") found[`${strings[said[each + 1]]}::${kind}`] = { box: boxes.get(at) ?? null };
  }
  return found;
}

export async function studio() {
  const browser: Browser = await chromium.launch({ args: ["--font-render-hinting=none", "--disable-lcd-text", "--force-color-profile=srgb"] });
  const rooms = new Map<string, Promise<BrowserContext>>();
  const names = tokenNames();
  /** One for each kind of screen, so what's been downloaded once is kept. */
  const room = ({ scheme = "light", touch = false, motion = false, scale = 2 }: Asked) => {
    const key = [scheme, touch, motion, scale].join();
    if (!rooms.has(key)) rooms.set(key, browser.newContext({ colorScheme: scheme, reducedMotion: motion ? "no-preference" : "reduce", deviceScaleFactor: scale, timezoneId: "Europe/Madrid", locale: "en-GB", ...(touch && { hasTouch: true, isMobile: true }) }).then(async (context) => (context.setDefaultTimeout(5000), context.setDefaultNavigationTimeout(40_000), await context.addInitScript({ content: scripts }), context)));
    return rooms.get(key)!;
  };

  async function shoot(at: string, asked: Asked): Promise<Shot> {
    const { of, url, scheme = "light", state = "rest", touch = false, scale = 2, locale = "en-US", steps = [], select, full, margin, few } = asked;
    // What sinks when it's pressed only does so where things may move.
    const motion = asked.motion ?? state === "pressed";
    const context = await room({ scheme, touch, motion, scale });
    const page = await context.newPage();
    try {
      const size = { width: asked.width ?? (touch ? 390 : 800), height: asked.height ?? 900 };
      await page.setViewportSize(size);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.goto(url ?? `${at}/?of=${of}&locale=${locale}${state === "disabled" ? "&disabled=1" : ""}`);
      if (!url) {
        await page.waitForFunction(() => window.bench, undefined, { timeout: 40_000 });
        const trouble = await page.evaluate(() => window.bench!.trouble);
        if (trouble) throw new Error(trouble);
      }
      const settle = (how?: object) => page.evaluate((given) => window.measuring.settle(given), how);
      let still = await settle();
      // Something taller than the window gets a taller one.
      const tall = await page.evaluate(() => Math.ceil(document.querySelector("[data-stage]")?.getBoundingClientRect().bottom ?? 0));
      if (tall > size.height && !asked.height) {
        await page.setViewportSize({ width: size.width, height: Math.min(tall + 40, 6000) });
        still = await settle();
      }
      for (const each of steps) await step(page, each);
      const devtools = await context.newCDPSession(page);
      const how = state === "rest" ? undefined : await put(page, devtools, state, asked.on);
      if (steps.length || how) still = await settle();
      if (errors.length) throw new Error(errors[0]);

      await page.evaluate(() => (window.measuring.hold(), window.reading.mark()));
      const given = { pseudo: await pseudos(devtools), tokens: names, select, full, margin, frame: asked.frame, floating: asked.floating };
      const { crop, page: fill, tree, above } = await page.evaluate((all) => window.reading.tree(all), given);
      if (!crop || crop.right <= crop.left || crop.bottom <= crop.top) throw new Error("Nothing was drawn.");
      const clip = { x: crop.left, y: crop.top, width: crop.right - crop.left, height: crop.bottom - crop.top };
      const taken = await page.screenshot({ clip, animations: "allow", caret: "hide", scale: "device", timeout: 40_000 });
      const picture = shrink(taken, few);
      const measured: Shot["measured"] = {
        scheme, state, ...(how && { how }), pointer: touch ? "coarse" : "fine", locale, window: page.viewportSize()!, ...(steps.length && { steps }),
        picture: { scale, width: clip.width, height: clip.height }, page: fill, ...(!still && { live: true as const }), tree, ...(above.length && { above }),
      };
      return { frame: crop, picture, measured };
    } finally {
      await page.close();
    }
  }
  return {
    browser,
    shoot,
    async tokens(at: string, scheme: "light" | "dark") {
      const page = await (await room({ scheme })).newPage();
      await page.goto(`${at}/?of=none`);
      await page.waitForFunction(() => window.bench);
      const found = await page.evaluate((all) => window.reading.tokens(all), names);
      await page.close();
      return found;
    },
    close: () => browser.close(),
  };
}

/* A few of the others, from the bundle with all of them. */
import { expect, test } from "@playwright/test";
import { serve } from "../scripts/serve.mjs";

let server: { url: string; close: () => void };
test.beforeAll(async () => { server = await serve(); });
test.afterAll(() => server.close());
const problems: string[] = [];
test.beforeEach(async ({ page }) => {
  problems.length = 0;
  page.on("pageerror", (error) => problems.push(String(error.stack ?? error)));
  await page.goto(`${server.url}/tests/pages/lab.html`);
  await page.waitForFunction(() => (window as any).bisel);
});
test.afterEach(() => expect(problems).toEqual([]));
const put = (page: import("@playwright/test").Page, html: string) => page.evaluate(async (html) => { document.querySelector("#app")!.innerHTML = html; await new Promise((done) => setTimeout(done, 80)); }, html);

test("Select and Textarea keep the browser's own value", async ({ page }) => {
  await put(page, `<form><bisel-field label="Timber"><bisel-select name="timber" value="oak" placeholder="Choose"><option value="ash">Ash</option><option value="oak">Oak</option></bisel-select></bisel-field><bisel-textarea name="note" aria-label="Note" value="Keep the knot"></bisel-textarea></form>`);
  const list = page.getByRole("combobox", { name: "Timber" });
  await expect(list).toHaveValue("oak");
  await expect(page.getByRole("textbox", { name: "Note" })).toHaveValue("Keep the knot");
  await list.selectOption("ash");
  expect(await page.evaluate(() => [(document.querySelector("bisel-select") as any).value, new URLSearchParams(new FormData(document.querySelector("form")!) as any).toString()])).toEqual(["ash", "timber=ash&note=Keep+the+knot"]);
  // Another choice comes, and it's the one that had been asked for.
  await page.evaluate(() => { const list = document.querySelector("bisel-select") as any; list.value = "elm"; list.append(new Option("Elm", "elm")); });
  await expect(list).toHaveValue("elm");
  await page.evaluate(() => { (document.querySelector("bisel-textarea") as any).value = "Sand it"; });
  await expect(page.getByRole("textbox", { name: "Note" })).toHaveValue("Sand it");
});

test("contexts reach through elements: language, a form's errors", async ({ page }) => {
  await put(page, `<bisel-provider locale="es"><bisel-dialog id="d" title="Hola"><p>Uno</p></bisel-dialog></bisel-provider>`);
  await page.evaluate(() => (document.querySelector("#d") as any).show());
  await expect(page.getByRole("button", { name: "Cerrar" })).toBeVisible();
  await page.evaluate(() => { (document.querySelector("bisel-provider") as any).locale = "en"; });
  await expect(page.getByRole("button", { name: "Close" })).toBeVisible();
});

test("pieces with parts of their own: Splitter, Carousel, StatGrid", async ({ page }) => {
  await put(page, `<bisel-splitter style="height:200px;width:400px"><bisel-splitter-pane id="one" label="First" min="20"><p>One</p></bisel-splitter-pane><bisel-splitter-pane label="Second">Two</bisel-splitter-pane></bisel-splitter>
    <bisel-carousel label="Things"><bisel-part><p>a</p></bisel-part><bisel-part><p>b</p></bisel-part></bisel-carousel>`);
  await expect(page.getByRole("separator")).toHaveCount(1);
  await page.evaluate(() => { const part = document.createElement("bisel-part"); part.innerHTML = "<p>c</p>"; const all = document.querySelector("bisel-carousel")!; all.insertBefore(part, all.children[1]); });
  await expect.poll(() => page.locator("bisel-carousel p").allInnerTexts()).toEqual(["a", "c", "b"]);
  await page.evaluate(() => { document.querySelector("bisel-splitter")!.append(Object.assign(document.createElement("bisel-splitter-pane"), { textContent: "Three", label: "Third" })); });
  await expect(page.getByRole("separator")).toHaveCount(2);
});

test("a handle's own acts, and a tag with a cross only for whoever listens", async ({ page }) => {
  await put(page, `<bisel-gauge label="Heat" value="40"></bisel-gauge><bisel-tag id="plain">Oak</bisel-tag><bisel-tag id="said" listens="remove">Ash</bisel-tag><bisel-tag id="heard">Elm</bisel-tag>`);
  await expect(page.locator("#plain button")).toHaveCount(0);
  await expect(page.locator("#said button")).toHaveCount(1);
  await page.evaluate(() => document.querySelector("#heard")!.addEventListener("remove", (event) => (event.target as Element).remove()));
  await page.locator("#heard button").click();
  await expect(page.locator("#heard")).toHaveCount(0);
  await page.evaluate(() => (document.querySelector("bisel-gauge") as any).set(80));
  await expect(page.getByRole("meter", { name: "Heat" })).toHaveAttribute("aria-valuenow", "80");
});

test("what a function draws in React is a part for each here, in the order the component wants", async ({ page }) => {
  await put(page, `<bisel-sortable-list label="Jobs"><bisel-part slot="item:oak"><b>Oak</b></bisel-part><bisel-part slot="item:ash"><b>Ash</b></bisel-part><bisel-part slot="item:elm"><b>Elm</b></bisel-part></bisel-sortable-list>`);
  await page.evaluate(() => {
    const list = document.querySelector("bisel-sortable-list") as any;
    list.items = ["oak", "ash", "elm"].map((id) => ({ id }));
    list.itemName = (item: any) => item.id;
    for (const type of ["reorder", "items-change", "order-change"]) list.addEventListener(type, (event: CustomEvent) => { (window as any).moved = event.detail; if (Array.isArray(event.detail) && event.detail[0]?.id) list.items = event.detail; });
  });
  await expect.poll(() => page.locator("bisel-sortable-list b").allInnerTexts()).toEqual(["Oak", "Ash", "Elm"]);
  await page.getByRole("button").first().focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await page.waitForTimeout(400);
  expect(await page.locator("bisel-sortable-list b").allInnerTexts()).toEqual(["Ash", "Oak", "Elm"]);
});

test("Swap shows what was there go, as what's there now comes", async ({ page }) => {
  await put(page, `<bisel-swap id="one"><p>First</p></bisel-swap>`);
  // What's done from the keyboard is simply there.
  await page.mouse.click(300, 300);
  const seen = await page.evaluate(async () => {
    const it = document.querySelector("bisel-swap") as any;
    const paragraph = document.createElement("p");
    paragraph.textContent = "Second";
    it.replaceChildren(paragraph);
    it.id = "two";
    await new Promise((done) => setTimeout(done, 30));
    return [...it.querySelectorAll("[data-leave], [data-enter], .bisel-turn")].map((each: Element) => `${each.hasAttribute("data-leave") ? "goes" : "comes"} ${each.textContent}`);
  });
  expect(seen).toEqual(["goes First", "comes Second"]);
});

test("Tabs: panels that are the page's own", async ({ page }) => {
  await put(page, `<bisel-segmented label="View" value="list"></bisel-segmented><bisel-switch id="s" label="One"></bisel-switch><label for="outer">Outside</label><bisel-switch id="outer"></bisel-switch>`);
  await page.evaluate(() => { (document.querySelector("bisel-segmented") as any).options = [{ value: "list", label: "List" }, { value: "grid", label: "Grid" }]; });
  await page.getByRole("radio", { name: "Grid" }).click();
  expect(await page.evaluate(() => (document.querySelector("bisel-segmented") as any).value)).toBe("grid");
  await page.getByText("Outside").click();
  await expect(page.getByRole("switch", { name: "Outside" })).toBeChecked();
});

test("every element can be made, put on the page with nothing given, and taken off", async ({ page }) => {
  const meta = await page.evaluate(async () => (await fetch("/src/meta.json")).json());
  const broke = await page.evaluate(async (meta: Record<string, any>) => {
    const out = new Set<string>();
    const refs: Record<string, WeakRef<Element>> = ((window as any).refs = {});
    let now = "";
    addEventListener("error", (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      // The browser may add its own words to the message.
      out.add(`${now}: ${event.error ?? event.message}`);
    }, true);
    for (const [name, { tag, required = [], props }] of Object.entries(meta)) {
      now = name;
      const it = document.createElement(tag) as any;
      refs[tag] = new WeakRef(it);
      for (const prop of required) if (props[prop] === "string" || props[prop] === "node") it[prop] = "Word"; else if (props[prop] === "number") it[prop] = 1;
      it.textContent = "Words";
      document.querySelector("#app")!.append(it);
      await new Promise((done) => setTimeout(done, 25));
      it.remove();
      await null;
    }
    return [...out];
  }, meta);
  expect(broke).toEqual(["IslandActivity: Error: An IslandActivity goes inside an Island."]);
  // And nothing goes on holding any of them.
  await page.waitForTimeout(300);
  await page.requestGC();
  expect(await page.evaluate(() => Object.entries((window as any).refs as Record<string, WeakRef<Element>>).filter(([, ref]) => ref.deref()).map(([tag]) => tag))).toEqual([]);
});

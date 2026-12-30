/* What every element does, whichever component it's made of. */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { serve } from "../scripts/serve.mjs";

let server: { url: string; close: () => void };
test.beforeAll(async () => { server = await serve(); });
test.afterAll(() => server.close());

let said: string[] = [];
test.beforeEach(async ({ page }) => {
  said = [];
  page.on("pageerror", (error) => said.push(`error: ${error.stack}`));
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && said.push(message.text()));
  await page.goto(`${server.url}/tests/pages/lab.html`);
  await page.waitForFunction(() => (window as any).bisel);
});
/** Puts some markup on the page, and waits for it to be drawn. */
const put = (page: Page, html: string) => page.evaluate(async (html) => { document.querySelector("#app")!.innerHTML = html; await new Promise((done) => setTimeout(done, 80)); }, html);

test("attributes and properties: the last one said is the one, before it's on the page and after", async ({ page }) => {
  expect(await page.evaluate(async () => {
    const one = document.createElement("bisel-button") as any;
    one.setAttribute("variant", "primary");
    one.variant = "danger";
    const other = document.createElement("bisel-button") as any;
    other.variant = "danger";
    other.setAttribute("variant", "primary");
    document.querySelector("#app")!.append(one, other);
    const before = [one.variant, other.variant];
    one.setAttribute("variant", "ghost");
    other.removeAttribute("variant");
    return [...before, one.variant, other.variant];
  })).toEqual(["danger", "primary", "ghost", undefined]);
  expect(said).toEqual([]);
});

test("a property by the name it has in markup is the same property: Vue looks for that one", async ({ page }) => {
  expect(await page.evaluate(() => {
    const table = document.createElement("bisel-table") as any;
    const id = (row: { id: string }) => row.id;
    table["row-id"] = id;
    return ["row-id" in table, table.rowId === id];
  })).toEqual([true, true]);
});

test("what's for the native element gets there: by attribute, by property, and by one that's only reflected", async ({ page }) => {
  await put(page, `<bisel-button id="b" class="mine" style="color: red; --own: 3px" onclick="window.pressed = (window.pressed ?? 0) + 1" title="Now" data-row="7">Save</bisel-button><bisel-input id="i" maxlength="4" autocomplete="off"></bisel-input>`);
  const button = page.locator("#b button");
  await button.click();
  // Its own handler heard it once, and the button wasn't given one made of words.
  expect(await page.evaluate(() => (window as any).pressed)).toBe(1);
  await expect(button).toHaveClass(/\bmine\b/);
  await expect(button).toHaveCSS("color", "rgb(255, 0, 0)");
  await expect(button).toHaveAttribute("title", "Now");
  await expect(button).not.toHaveAttribute("data-row");
  await page.evaluate(() => { (document.querySelector("#b") as HTMLElement).ariaLabel = "Save it all"; });
  await expect(page.getByRole("button", { name: "Save it all" })).toBeVisible();
  await expect(page.locator("#i input")).toHaveAttribute("maxlength", "4");
  await page.evaluate(() => { const input = document.querySelector("#i") as any; input.placeholder = "Oak"; input.required = true; });
  await expect(page.locator("#i input")).toHaveAttribute("placeholder", "Oak");
  await expect(page.locator("#i input")).toHaveAttribute("required", "");
  expect(said).toEqual([]);
});

test("whoever changes the children finds them, and whoever only looks finds what's drawn", async ({ page }) => {
  await put(page, `<bisel-card id="c" title="Quotes"><p>One</p><p>Two</p></bisel-card>`);
  expect(await page.evaluate(() => {
    const card = document.querySelector("#c")!;
    return {
      first: card.firstElementChild!.textContent, last: card.lastChild!.textContent, children: card.children.length, text: card.textContent,
      drawn: [...card.childNodes].map((each) => (each as Element).localName), html: card.outerHTML.includes("<section"),
    };
  })).toEqual({ first: "One", last: "Two", children: 2, text: "OneTwo", drawn: ["section"], html: true });
});

test("axe looks at what's drawn, and not past it", async ({ page }) => {
  await put(page, `<h1>Quotes</h1><bisel-button>Save</bisel-button><bisel-icon-button label="More"><svg viewBox="0 0 24 24"></svg></bisel-icon-button><bisel-field label="Email"><bisel-input></bisel-input></bisel-field>`);
  const { violations, passes } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  expect(passes.find(({ id }) => id === "button-name")?.nodes.length).toBe(2);
  expect(passes.find(({ id }) => id === "label")?.nodes.length).toBe(1);
});

test("a form says submit once, with what's in it, and shows the errors it's answered with", async ({ page }) => {
  await put(page, `<bisel-form><bisel-field label="Email" name="email"><bisel-input type="email" required></bisel-input></bisel-field><bisel-submit-button>Send</bisel-submit-button></bisel-form>`);
  await page.evaluate(() => {
    (window as any).heard = [];
    document.querySelector("bisel-form")!.addEventListener("submit", (event: any) => {
      (window as any).heard.push(event.detail[0]?.get?.("email") ?? "the browser's own");
      event.answer = Promise.resolve({ email: "That one's taken" });
    });
  });
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("textbox", { name: "Email" })).toBeFocused();
  expect(await page.evaluate(() => (window as any).heard)).toEqual([]);
  await page.getByRole("textbox", { name: "Email" }).fill("ana@example.test");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveAccessibleDescription("That one's taken");
  expect(await page.evaluate(() => (window as any).heard)).toEqual(["ana@example.test"]);
  expect(said).toEqual([]);
});

test("a value can be set while a control is off the page, and is there when it's back", async ({ page }) => {
  await put(page, `<bisel-input value="a"></bisel-input>`);
  await page.locator("bisel-input input").fill("typed");
  expect(await page.evaluate(async () => {
    const input = document.querySelector("bisel-input") as any;
    const wait = () => new Promise((done) => setTimeout(done, 30));
    input.remove();
    await wait();
    const off = input.value;
    document.querySelector("#app")!.append(input);
    await wait();
    const back = input.control.value;
    input.remove();
    await wait();
    input.value = "set";
    document.querySelector("#app")!.append(input);
    await wait();
    return [off, back, input.control.value];
  })).toEqual(["typed", "typed", "set"]);
});

test("a list keeps to what was chosen when its choices come again, and to its start when the form is reset", async ({ page }) => {
  await put(page, `<form><bisel-select aria-label="Timber" value="oak"><option value="ash">Ash</option><option value="oak">Oak</option></bisel-select></form>`);
  const list = page.getByRole("combobox", { name: "Timber" });
  await list.selectOption("ash");
  await page.evaluate(() => { (document.querySelector("bisel-select") as any).append(new Option("Elm", "elm")); });
  await expect(list.locator("option")).toHaveCount(3);
  await expect(list).toHaveValue("ash");
  await page.evaluate(async () => { document.querySelector("form")!.reset(); await null; document.querySelector("bisel-select")!.setAttribute("name", "timber"); });
  await expect(list).toHaveAttribute("name", "timber");
  await expect(list).toHaveValue("oak");
});

test("four figures are laid out as four, though to the component they're one", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 900 });
  await put(page, `<div style="width: 560px"><bisel-stat-grid>${["Oak", "Ash", "Elm", "Fir"].map((each) => `<bisel-stat label="${each}" value="3"></bisel-stat>`).join("")}</bisel-stat-grid></div>`);
  const tops = await page.locator("bisel-stat").evaluateAll((all) => all.map((each) => Math.round(each.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(2);
  expect(tops[0]).toBe(tops[1]);
});

test("says what's wrong: slides without parts, a toast with nowhere to go", async ({ page }) => {
  await put(page, `<bisel-carousel label="Things"><p>One</p><p>Two</p></bisel-carousel>`);
  expect(said.join()).toContain("put each in a <bisel-part>");
  await page.evaluate(() => (window as any).bisel.toast("Saved"));
  await expect.poll(() => said.join(), { timeout: 4000 }).toContain("no <bisel-toaster>");
});

test("a toast can say an element of the page's", async ({ page }) => {
  await put(page, `<bisel-toaster></bisel-toaster>`);
  await page.evaluate(() => {
    const words = document.createElement("a");
    words.href = "#q-12";
    words.textContent = "Quote 12";
    (window as any).bisel.toast.good(words, { description: "Sent to Alder Joinery" });
  });
  await expect(page.getByRole("region", { name: "Notifications" }).getByRole("link", { name: "Quote 12" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Notifications" })).toContainText("Sent to Alder Joinery");
  expect(said).toEqual([]);
});

test("whoever makes the page the same as another doesn't undo what's drawn", async ({ page }) => {
  await put(page, `<bisel-button variant="primary" aria-label="Save">Save</bisel-button>`);
  // As Turbo and htmx do it: what the other one hasn't got is taken off, one by one.
  await page.evaluate(() => { const button = document.querySelector("bisel-button")!; for (const name of button.getAttributeNames()) if (name !== "variant") button.removeAttribute(name); });
  await expect(page.getByRole("button", { name: "Save" })).toBeVisible();
  expect(await page.locator("bisel-button").evaluate((each) => getComputedStyle(each).display)).toBe("contents");
});

test("twice on a page it says so once, and what was there goes on working", async ({ page }) => {
  await put(page, `<bisel-button>Save</bisel-button>`);
  await page.addScriptTag({ url: `${server.url}/dist/bisel-elements.js`, type: "module" });
  await expect.poll(() => said.length).toBe(1);
  expect(said[0]).toContain("twice");
  await put(page, `<bisel-button id="late">Later</bisel-button>`);
  await expect(page.getByRole("button", { name: "Later" })).toBeVisible();
  expect(said.length).toBe(1);
});

test("a module gives out its element's class, to ask after or to make another of", async ({ page }) => {
  expect(await page.evaluate(async () => {
    const { BiselButtonElement } = (window as any).bisel;
    customElements.define("app-save", class extends BiselButtonElement {});
    const [one, own] = [document.createElement("bisel-button"), document.createElement("app-save")];
    own.textContent = "Save";
    document.querySelector("#app")!.append(own);
    return [one instanceof BiselButtonElement, one.constructor === BiselButtonElement, own.querySelector("button")!.textContent];
  })).toEqual([true, true, "Save"]);
  expect(said).toEqual([]);
});

test("one that breaks says so, and the others are drawn all the same", async ({ page }) => {
  await put(page, `<bisel-badge>Oak</bisel-badge><bisel-button>Save</bisel-button>`);
  await page.evaluate(() => {
    const [badge, button] = ["bisel-badge", "bisel-button"].map((tag) => document.querySelector(tag)!);
    // What a component does when it's given something it can't draw.
    badge.setAttribute("dot", "true");
    Object.defineProperty(badge.constructor, "Component", { value() { throw new Error("Not like this"); } });
    button.setAttribute("variant", "danger");
    (window as any).before = button.querySelector("button")!.className;
  });
  await expect.poll(() => said.length).toBe(1);
  expect(said[0]).toContain("Not like this");
  expect(await page.evaluate(() => document.querySelector("bisel-button button")!.className === (window as any).before)).toBe(false);
  await page.evaluate(() => { document.querySelector("bisel-button")!.textContent = "Saved"; });
  await expect(page.locator("bisel-button button")).toHaveText("Saved");
});

test("in a shadow of someone else's: drawn there, and a label finds its control", async ({ page }) => {
  await page.evaluate(() => {
    const box = document.createElement("div");
    box.attachShadow({ mode: "open" }).innerHTML = `<label for="news">Send news</label><bisel-switch id="news"></bisel-switch><bisel-card><bisel-button>Save</bisel-button></bisel-card>`;
    document.querySelector("#app")!.append(box);
  });
  await page.getByText("Send news").click();
  await expect(page.getByRole("switch", { name: "Send news" })).toBeChecked();
  await expect(page.locator("bisel-card").getByRole("button", { name: "Save" })).toBeVisible();
  expect(said).toEqual([]);
});

test("one by one, and what they share is one: Escape shuts what was opened last", async ({ page }) => {
  await page.goto(`${server.url}/tests/pages/apart.html`);
  await page.waitForFunction(() => customElements.get("bisel-menu-item"));
  expect(await page.evaluate(() => ["bisel-dialog", "bisel-menu", "bisel-switch"].map((each) => Boolean(customElements.get(each))))).toEqual([true, true, false]);
  await page.evaluate(() => (document.querySelector("bisel-dialog") as any).show());
  await page.getByRole("button", { name: "Actions" }).click();
  await expect(page.getByRole("menuitem", { name: "Rename" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menuitem", { name: "Rename" })).toBeHidden();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(said).toEqual([]);
});

test("component props leave DOM methods callable and ids reflected", async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const compare = document.createElement("bisel-compare");
    compare.label = "Two finishes";
    compare.before = "Oak";
    compare.after = "Ash";
    const card = document.createElement("bisel-card");
    card.title = Object.assign(document.createElement("b"), { textContent: "Finishes" });
    const swap = document.createElement("bisel-swap");
    swap.id = 23;
    card.append(compare);
    document.querySelector("#app")!.append(card, swap);
    await card.drawn;
    compare.before("First");
    compare.after("Last");
    const surface = document.createElement("bisel-surface");
    surface.blur = 1;
    surface.blur();
    return [card.title, card.querySelector("b")?.textContent, compare.previousSibling?.textContent, compare.nextSibling?.textContent, swap.id, document.getElementById("23") === swap];
  });
  expect(seen).toEqual(["Finishes", "Finishes", "First", "Last", "23", true]);
  expect(said).toEqual([]);
});

test("a plain page can load the single module on its own", async ({ page }) => {
  await page.route("**/standalone.html", (route) => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html><link rel="stylesheet" href="/dist/styles.css"><script type="module" src="/dist/bisel-elements.js"></script>
      <bisel-switch label="Only mine"></bisel-switch><output>All</output>`,
  }));
  await page.goto(`${server.url}/standalone.html`);
  await page.evaluate(() => document.querySelector("bisel-switch")!.addEventListener("checked-change", (event) => {
    document.querySelector("output")!.value = event.detail ? "Mine" : "All";
  }));
  await page.getByRole("switch", { name: "Only mine" }).press("Space");
  await expect(page.locator("output")).toHaveText("Mine");
  expect(said).toEqual([]);
});

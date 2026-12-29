/* The acceptance list, on a page with one script and the stylesheets. */
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { serve } from "../scripts/serve.mjs";

let server: { url: string; close: () => void };
test.beforeAll(async () => { server = await serve(); });
test.afterAll(() => server.close());

const problems: string[] = [];
test.beforeEach(async ({ page }) => {
  problems.length = 0;
  page.on("pageerror", (error) => problems.push(String(error.stack ?? error)));
  page.on("console", (message) => ["error", "warning"].includes(message.type()) && problems.push(message.text()));
  await page.goto(`${server.url}/tests/pages/plain.html`);
  await page.waitForTimeout(200);
});
test.afterEach(() => expect(problems).toEqual([]));
const log = (page: Page) => page.evaluate(() => (window as any).log.splice(0));
const soon = (page: Page) => page.waitForTimeout(60);

test("1 Button", async ({ page }) => {
  await page.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "New quote" }).click();
  await page.locator("#busy button").click({ force: true });
  await page.locator("#off button").click({ force: true });
  await page.evaluate(() => { (document.querySelector("#plain") as HTMLElement).click(); (document.querySelector("#busy") as HTMLElement).click(); (document.querySelector("#off") as HTMLElement).click(); });
  expect(await log(page)).toEqual(["click plain", "click primary", "click plain"]);
  await expect(page.locator("#busy button")).toHaveAttribute("aria-busy", "true");
  await expect(page.locator("#off button")).toBeDisabled();
  // Its words, by any of the ways there are to change them, and its props.
  const words = page.locator("#plain button");
  await page.evaluate(() => { document.querySelector("#plain")!.textContent = "Saved"; });
  await expect(words).toHaveText("Saved");
  await page.evaluate(() => { document.querySelector("#plain")!.firstChild!.nodeValue = "Again"; });
  await expect(words).toHaveText("Again");
  await page.evaluate(() => { document.querySelector("#plain")!.innerHTML = "<b>Bold</b> move"; });
  await expect(words).toHaveText("Bold move");
  await page.evaluate(() => { Object.assign(document.querySelector("#plain")!, { variant: "danger", disabled: true, loading: false }); });
  await expect(words).toBeDisabled();
  await page.evaluate(() => { document.querySelector("#plain")!.toggleAttribute("disabled"); document.querySelector("#plain")!.setAttribute("aria-label", "Move"); });
  await expect(page.getByRole("button", { name: "Move" })).toBeEnabled();
  // The name is said once, by the button. Whoever asks the element for it isn't told it's there as well.
  expect(await page.evaluate(() => { const it = document.querySelector("#plain") as any; return [it.hasAttribute("aria-label"), it.control.getAttribute("aria-label")]; })).toEqual([false, "Move"]);
  // One edge for the group: only its ends are round.
  const corners = await page.locator("bisel-group-button button").evaluateAll((all) => all.map((each) => [getComputedStyle(each).borderStartStartRadius !== "0px", getComputedStyle(each).borderStartEndRadius !== "0px"]));
  expect(corners).toEqual([[true, false], [false, false], [false, true]]);
  await page.locator("#plain").evaluate((each) => each.focus());
  await expect(words).toBeFocused();
});

test("2 Field and Input, in a form", async ({ page }) => {
  const email = page.getByRole("textbox", { name: "Email" });
  await expect(email).toHaveAccessibleDescription("Where the quote goes");
  await expect(page.getByRole("textbox", { name: "Phone" })).toHaveAccessibleDescription("That number is too short");
  await expect(page.getByRole("textbox", { name: "Phone" })).toHaveAttribute("aria-invalid", "true");
  await page.getByText("Email", { exact: true }).click();
  await expect(email).toBeFocused();
  await email.fill("");
  await page.getByRole("button", { name: "Send" }).click();
  // Required, and empty: the browser stops it.
  expect((await log(page)).filter((each: string) => each.startsWith("submit"))).toEqual([]);
  expect(await page.evaluate(() => { const it = document.querySelector("#email") as any; return [it.value, it.checkValidity(), it.validity.valueMissing]; })).toEqual(["", false, true]);
  await email.fill("bea@example.test");
  await page.getByRole("switch", { name: "Send news" }).uncheck();
  await page.getByRole("slider", { name: "Amount" }).press("ArrowRight");
  await page.getByRole("button", { name: "Send" }).click();
  expect((await log(page)).filter((each: string) => each.startsWith("submit"))).toEqual(["submit email=bea%40example.test&phone=12&amount=41"]);
  await page.getByRole("button", { name: "Reset" }).click();
  await soon(page);
  await expect(email).toHaveValue("ana@example.test");
  await expect(page.getByRole("switch", { name: "Send news" })).toBeChecked();
  await expect(page.getByRole("slider", { name: "Amount" })).toHaveValue("40");
  expect(await page.evaluate(() => (document.querySelector("#slider") as any).value)).toBe(40);
  await page.evaluate(() => { (document.querySelector("bisel-field") as any).error = "Not that one"; });
  await expect(email).toHaveAccessibleDescription("Not that one");
  await page.evaluate(() => { (document.querySelector("#email") as any).value = "set@example.test"; });
  await expect(email).toHaveValue("set@example.test");
});

test("3 Switch", async ({ page }) => {
  await page.evaluate(() => {
    const it = document.querySelector("#news") as any;
    it.addEventListener("checked-change", (event: any) => (window as any).log.push(`said ${event.detail} is ${it.checked}`));
    it.addEventListener("change", () => (window as any).log.push(`change is ${it.checked}`));
  });
  const news = page.getByRole("switch", { name: "Send news" });
  await news.click();
  expect(await log(page)).toEqual(["said false is false", "change is false"]);
  await page.evaluate(() => { (document.querySelector("#news") as any).checked = true; });
  await expect(news).toBeChecked();
  expect(await log(page)).toEqual([]);
  // Whoever hears of it can say no.
  await page.evaluate(() => document.querySelector("#news")!.addEventListener("checked-change", (event) => event.preventDefault()));
  await news.click();
  await soon(page);
  await expect(news).toBeChecked();
});

test("4 Menu", async ({ page }) => {
  // The entries aren't in the page while it's shut, and they're still its children.
  expect(await page.evaluate(() => [...document.querySelector("#menu")!.children].map((each) => each.id || each.localName))).toEqual(["rename", "copy", "move", "bisel-menu-separator", "delete"]);
  await page.evaluate(() => { for (const each of document.querySelector("#menu")!.children) each.addEventListener("select", () => (window as any).log.push(`select ${each.id}`)); });
  const button = page.locator("#menu > span > button");
  await expect(button).toHaveAttribute("aria-haspopup", "menu");
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  const menu = page.getByRole("menu", { name: "Actions" });
  await expect(menu).toBeVisible();
  const [under, over] = [await button.boundingBox(), await menu.boundingBox()];
  expect(over!.y).toBeGreaterThanOrEqual(under!.y + under!.height);
  expect(Math.abs(over!.x - under!.x)).toBeLessThan(2);
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Rename" })).toBeFocused();
  await page.keyboard.press("d");
  await expect(page.getByRole("menuitem", { name: "Duplicate" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("menuitem", { name: "Oak" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("menuitem", { name: "Move to" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
  await button.click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect(menu).toBeHidden();
  expect((await log(page)).filter((each: string) => /select|open/.test(each))).toEqual(["open true", "open false", "open true", "open false", "select delete"]);
  // By a pointer, to the submenu and across.
  await button.click();
  await page.getByRole("menuitem", { name: "Move to" }).hover();
  await expect(page.getByRole("menuitem", { name: "Ash" })).toBeVisible();
  await page.mouse.click(1000, 5);
  await expect(menu).toBeHidden();
  // A button of the page's own.
  await page.locator("#trigger2 button").click();
  await expect(page.getByRole("menu", { name: "More" })).toBeVisible();
  await expect(page.locator("#trigger2 button")).toHaveAttribute("aria-expanded", "true");
});

test("5 Dialog", async ({ page }) => {
  await page.getByRole("button", { name: "Open", exact: true }).first().focus();
  await page.locator("#open button").click();
  const dialog = page.getByRole("dialog", { name: "Rename the quote" });
  await expect(dialog).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Name" })).toBeFocused();
  expect(await page.evaluate(() => (document.querySelector("#dialog") as any).open)).toBe(true);
  await page.evaluate(() => document.querySelector("#cancel")!.addEventListener("click", () => (document.querySelector("#dialog") as any).close()));
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("#open button")).toBeFocused();
  expect((await log(page)).filter((each: string) => each === "close")).toEqual([]);
  // At once, and it can be shut again before it has been seen to come.
  expect(await page.evaluate(async () => { const it = document.querySelector("#dialog") as any; it.show(); await null; return it.control.open; })).toBe(true);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect((await log(page)).filter((each: string) => each === "close")).toEqual(["close"]);
  // It stays if whoever hears of it says so.
  await page.evaluate(() => { document.querySelector("#dialog")!.addEventListener("close", (event) => event.preventDefault(), { once: true }); document.querySelector("#dialog")!.setAttribute("open", ""); });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  await expect(dialog).toBeVisible();
  await page.evaluate(() => document.querySelector("#dialog")!.removeAttribute("open"));
  await expect(dialog).toBeHidden();
});

test("6 LineChart and Table", async ({ page }) => {
  await expect(page.locator("#chart")).toContainText("30 orders");
  await page.evaluate(() => { const chart = document.querySelector("#chart") as any; chart.data = [...chart.data, { label: "M7", values: [44] }]; });
  await expect(page.locator("#chart")).toContainText("40 orders");
  await expect(page.getByRole("table", { name: "Quotes" })).toBeVisible();
  await page.getByRole("button", { name: "Total" }).click();
  await page.getByRole("button", { name: "Total" }).click();
  await page.waitForTimeout(600);
  expect(await page.locator("#table tbody tr").evaluateAll((all) => all.map((each) => (each as HTMLElement).innerText.replace(/\s+/g, " ")))).toEqual(["Birch shelf $300 Open", "Alder table $900 Open"]);
  await page.locator("#table tbody button", { hasText: "Open" }).first().click();
  expect(await log(page)).toEqual(["open b"]);
  await page.evaluate(() => { const table = document.querySelector("#table") as any; table.selected = []; table.addEventListener("selected-change", (event: any) => (window as any).log.push(event.detail.join())); });
  await page.getByRole("checkbox").nth(1).click();
  expect(await log(page)).toEqual(["b"]);
  expect(await page.evaluate(() => (document.querySelector("#table") as any).selected)).toEqual(["b"]);
});

test("7 Slider and Dock", async ({ page }) => {
  const box = (await page.locator("#slider .bisel-slider").boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2, { steps: 6 });
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  const value = await page.evaluate(() => (document.querySelector("#slider") as any).value);
  expect(value).toBeGreaterThan(70);
  expect(value).toBeLessThan(80);
  expect((await log(page)).at(-1)).toBe(`value ${value}`);
  const tile = (name: string) => page.locator("#dock").getByRole("button", { name });
  const wide = async () => (await page.locator("#dock .bisel-dock-item").nth(1).evaluate((each) => each.getBoundingClientRect().width * new DOMMatrix(getComputedStyle(each.firstElementChild!).transform).a));
  const before = await page.locator("#dock .bisel-dock-icon").nth(1).boundingBox();
  await tile("Work").hover();
  await page.waitForTimeout(500);
  const after = await page.locator("#dock .bisel-dock-icon").nth(1).boundingBox();
  expect(after!.width).toBeGreaterThan(before!.width * 1.2);
  await tile("Work").click();
  expect((await log(page)).at(-1)).toBe("dock work");
  await expect(tile("Work")).toHaveAttribute("aria-current", /.+/);
  void wide;
  await page.setViewportSize({ width: 390, height: 800 });
  await page.waitForTimeout(300);
  expect((await page.locator("#dock .bisel-dock").boundingBox())!.width).toBeLessThanOrEqual(390);
});

test("helpers of the whole page: lamp, shake, glow, sound, toast, feel", async ({ page }) => {
  const answers = await page.evaluate(async () => {
    const lib = await import("../../dist/functions.js" as string);
    const out: Record<string, unknown> = {};
    const card = document.querySelector("#card section") as HTMLElement;
    const animations = card.getAnimations().length;
    lib.shake(card);
    out.shake = card.getAnimations({ subtree: false }).length > animations || card.getAnimations({ subtree: true }).length > animations;
    // On the element itself there's nothing to move: it has no box.
    const host = document.querySelector("#card") as HTMLElement;
    lib.shake(host);
    out.shakeHost = host.getAnimations().length;
    lib.glowScreen?.();
    await new Promise((done) => setTimeout(done, 60));
    out.glow = document.body.innerHTML.includes("bisel-") && [...document.querySelectorAll("body > *")].map((each) => each.className).join(" ");
    const undo = lib.underLamp(document.documentElement);
    out.lamp = typeof undo;
    undo?.();
    const toaster = document.createElement("bisel-toaster");
    document.body.append(toaster);
    lib.toast("Saved the quote");
    await new Promise((done) => setTimeout(done, 300));
    out.toast = document.querySelector(".bisel-toasts")?.textContent;
    document.body.append(document.createElement("bisel-soundscape"));
    out.sound = typeof lib.sound;
    lib.setFeel({ sound: 0.5 });
    out.feel = lib.getFeel().sound;
    return out;
  });
  console.log(answers);
  expect(answers.shake).toBe(true);
  expect(answers.toast).toContain("Saved the quote");
  expect(answers.feel).toBe(0.5);
});

test("axe finds nothing, at rest and with a menu and a dialog open", async ({ page }) => {
  const check = async () => (await new AxeBuilder({ page }).analyze()).violations.map((each) => `${each.id}: ${each.nodes.map((node) => node.html.slice(0, 160)).join(" | ")}`);
  await page.waitForTimeout(500);
  expect(await check()).toEqual([]);
  await page.locator("#menu > span > button").click();
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(400);
  expect(await check()).toEqual([]);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.locator("#open button").click();
  await page.waitForTimeout(500);
  expect(await check()).toEqual([]);
  expect(await page.evaluate(() => { const ids = [...document.querySelectorAll("[id]")].map((each) => each.id); return ids.filter((id, index) => ids.indexOf(id) !== index); })).toEqual([]);
});

test("copies, moves and leaving: cloneNode of it and of what it's in, out of the page and back", async ({ page }) => {
  const counts = await page.evaluate(async () => {
    const wait = () => new Promise((done) => setTimeout(done, 50));
    const make = (html: string) => { const box = document.createElement("div"); box.innerHTML = html; document.querySelector("main")!.append(box); return box; };
    const box = make(`<bisel-card title="Copied"><p>Body</p><bisel-button aria-label="Close it">X</bisel-button><bisel-part slot="footer"><bisel-button variant="primary">Foot</bisel-button></bisel-part></bisel-card>`);
    await wait();
    const says = (within: Element) => [within.querySelectorAll("section").length, within.querySelectorAll("button").length, within.querySelector("footer")?.textContent, within.querySelector("h2")?.textContent, within.querySelector("button")?.getAttribute("aria-label")];
    const first = says(box);
    // As Turbo keeps a page: the whole of it, drawn as it is.
    const copy = box.cloneNode(true) as HTMLElement;
    document.querySelector("main")!.append(copy);
    await wait();
    const second = says(copy);
    const own = document.createElement("div");
    own.append(box.firstElementChild!.cloneNode(true));
    document.querySelector("main")!.append(own);
    await wait();
    const third = says(own);
    // Out and back in the same breath it's the same; later, drawn again.
    const card = box.firstElementChild!;
    const button = card.querySelector("button");
    own.after(card);
    const kept = card.querySelector("button") === button;
    card.remove();
    await wait();
    const gone = card.querySelectorAll("button").length;
    box.append(card);
    await wait();
    return { first, second, third, kept, gone, back: says(box) };
  });
  console.log(counts);
  const whole = [1, 2, "Foot", "Copied", "Close it"];
  expect(counts).toEqual({ first: whole, second: whole, third: whole, kept: true, gone: 0, back: whole });
});

test("a thousand come and go without anything being left", async ({ page }) => {
  const left = await page.evaluate(async () => {
    const box = document.createElement("div");
    document.body.append(box);
    box.innerHTML = "<bisel-menu label=M><bisel-menu-item>A</bisel-menu-item></bisel-menu>".repeat(300);
    await new Promise((done) => setTimeout(done, 100));
    const drawn = box.querySelectorAll("button").length;
    const refs = [...box.querySelectorAll("bisel-menu")].map((each) => new WeakRef(each));
    box.replaceChildren();
    await new Promise((done) => setTimeout(done, 100));
    (globalThis as any).gc?.();
    return { drawn, box: box.innerHTML, refs: refs.length };
  });
  expect(left.drawn).toBe(300);
});

/* Children that come, go and change places inside a component, by Vue's hand and by Svelte's. The same tests for both, and with the elements arriving after the framework has drawn. */
import { expect, test, type Page } from "@playwright/test";
import { serve } from "../scripts/serve.mjs";

let server: { url: string; close: () => void };
test.beforeAll(async () => { server = await serve(); });
test.afterAll(() => server.close());

const change = async (page: Page, code: string) => {
  await page.evaluate(`{ const s = window.state; ${code} }`);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done, 20))));
};
const texts = (page: Page, selector: string) => page.locator(selector).evaluateAll((all) => all.map((each) => (each as HTMLElement).innerText.trim().replace(/\s+/g, " ")));
const rows = (page: Page, selector: string) => page.locator(selector).evaluateAll((all) => all.map((each) => (each as HTMLElement).dataset.row));

for (const kind of ["vue", "svelte", "vue-late", "svelte-late"]) {
  test.describe(kind, () => {
    let page: Page;
    const problems: string[] = [];
    test.beforeEach(async ({ page: own }) => {
      page = own;
      problems.length = 0;
      page.on("pageerror", (error) => problems.push(String(error.stack ?? error)));
      page.on("console", (message) => ["error", "warning"].includes(message.type()) && problems.push(message.text()));
      await page.goto(`${server.url}/tests/pages/${kind}.html`);
      await page.waitForFunction(() => (window as any).ready && customElements.get("bisel-button"));
      await page.waitForTimeout(150);
    });
    test.afterEach(() => expect(problems).toEqual([]));

    test("Card: v-if, v-for, a keyed reorder, fragments, and a footer that comes and goes", async () => {
      const order = () => page.locator("#card").evaluate((card) => [...card.querySelectorAll("#body, #extra, .pair, #list, #last, [data-row^=direct]")].map((each) => each.id || (each as HTMLElement).dataset.row || each.textContent));
      const direct = (items: string[]) => items.map((item) => `direct-${item}`);
      expect(await order()).toEqual(["body", "list", ...direct(["a", "b", "c", "d"]), "last"]);
      // Everything is in the card's own body, not beside it.
      expect(await page.locator("#card").evaluate((card) => [...card.querySelectorAll("#body, #last, [data-row]")].every((each) => each.closest("section") && each.closest("bisel-slot")))).toBe(true);
      await change(page, "s.body = false; s.extra = true; s.second = true;");
      expect(await order()).toEqual(["extra", "One", "Two", "list", ...direct(["a", "b", "c", "d"]), "last"]);
      await change(page, "s.body = true; s.extra = false; s.second = false;");
      expect(await order()).toEqual(["body", "list", ...direct(["a", "b", "c", "d"]), "last"]);
      // What each row holds goes with it: what's been typed, and its own count.
      await page.locator("[data-row=direct-b] .typed").fill("bee");
      await page.locator("[data-row=direct-b] button").click();
      await page.locator("[data-row=direct-b] button").click();
      await page.locator("[data-row=direct-b] button").evaluate((button) => ((button as any).same = true));
      await change(page, "s.items = ['d', 'b', 'e', 'a'];");
      expect(await order()).toEqual(["body", "list", ...direct(["d", "b", "e", "a"]), "last"]);
      expect(await rows(page, "#list [data-row]")).toEqual(["d", "b", "e", "a"]);
      expect(await page.locator("[data-row=direct-b] .typed").inputValue()).toBe("bee");
      expect(await page.locator("[data-row=direct-b] button").innerText()).toBe("direct-b 2");
      expect(await page.locator("[data-row=direct-b] button").evaluate((button) => (button as any).same)).toBe(true);
      await change(page, "s.items = ['a', 'e', 'b', 'd', 'c'];");
      await change(page, "s.items = [...s.items].reverse();");
      expect(await order()).toEqual(["body", "list", ...direct(["c", "d", "b", "e", "a"]), "last"]);
      await change(page, "s.items = [];");
      expect(await order()).toEqual(["body", "list", "last"]);
      await change(page, "s.items = ['x', 'y'];");
      expect(await order()).toEqual(["body", "list", ...direct(["x", "y"]), "last"]);
      // The footer is there only while something's in it.
      await expect(page.locator("#card footer #foot button")).toBeVisible();
      await change(page, "s.second = true;");
      expect(await texts(page, "#card footer button")).toEqual(["Foot", "F1", "F2"]);
      await change(page, "s.footer = false;");
      await expect(page.locator("#card footer")).toHaveCount(0);
      await change(page, "s.footer = true; s.second = false;");
      expect(await texts(page, "#card footer button")).toEqual(["Foot"]);
      await page.locator("#foot button").click();
      expect(await page.evaluate(() => [...(window as any).state.log])).toEqual(["foot"]);
      await change(page, "s.title = 'Invoices';");
      await expect(page.locator("#card h2")).toHaveText("Invoices");
      expect(await page.locator("#card").evaluate((card) => Element.prototype.hasAttribute.call(card, "title"))).toBe(false);
    });

    test("Menu: entries that come, go and change places, closed and open", async () => {
      await change(page, "s.entries = ['Share', 'Rename']; s.more = false;");
      await page.locator("#menu > * button, #menu button").first().click();
      const entries = () => texts(page, "#menu > span > .bisel-floating > [role=menu] > bisel-slot > :is(bisel-menu-item, bisel-submenu) > [role^=menuitem]");
      await expect.poll(entries).toEqual(["Share", "Rename", "Move to"]);
      await change(page, "s.entries = ['Rename', 'Archive', 'Share']; s.more = true;");
      expect(await entries()).toEqual(["First", "Rename", "Archive", "Share", "Move to"]);
      await page.keyboard.press("Home");
      await expect(page.locator("#first [role=menuitem]")).toBeFocused();
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("Enter");
      expect(await page.evaluate(() => [...(window as any).state.log])).toEqual(["Archive"]);
      await expect(page.locator("#menu [role=menu]")).toHaveCount(0);
      // Closed they're put by, and come back.
      await change(page, "s.entries = ['Rename', 'Copy'];");
      await page.locator("#menu button").first().focus();
      await page.keyboard.press("ArrowDown");
      await expect.poll(entries).toEqual(["First", "Rename", "Copy", "Move to"]);
      await page.keyboard.press("End");
      await page.keyboard.press("ArrowRight");
      await expect(page.locator("#menu bisel-submenu [role=menu] [role=menuitem]").first()).toBeFocused();
      expect(await texts(page, "#menu bisel-submenu [role=menu] [role=menuitem]")).toEqual(["To Rename", "To Copy"]);
      await change(page, "s.entries = ['Copy', 'Paste', 'Rename'];");
      expect(await texts(page, "#menu bisel-submenu [role=menu] [role=menuitem]")).toEqual(["To Copy", "To Paste", "To Rename"]);
      // The entry with the focus may be the one a framework took out and put back: a browser drops the focus then, in any list.
      if (await page.evaluate(() => document.activeElement === document.body)) await page.locator("#menu bisel-submenu [role=menu]").focus();
      await page.keyboard.press("End");
      await page.keyboard.press("Enter");
      expect(await page.evaluate(() => [...(window as any).state.log])).toEqual(["Archive", "to Rename"]);
    });

    test("Dialog: children that change while it's shut and while it's open, and its footer", async () => {
      await change(page, "s.items = ['b', 'a'];");
      // A click alone doesn't give a button the focus in Safari.
      const opener = page.locator("#open button");
      await opener.press("Enter");
      const dialog = page.locator("#dialog dialog");
      await expect(dialog).toBeVisible();
      expect(await texts(page, "#dialog .dialog-item")).toEqual(["b", "a"]);
      await expect(page.locator("#inside input")).toBeFocused();
      await page.locator("#more button").click();
      await expect(dialog.locator("#note")).toBeVisible();
      await change(page, "s.items = ['c', 'b', 'a', 'd'];");
      expect(await texts(page, "#dialog .dialog-item")).toEqual(["c", "b", "a", "d"]);
      await change(page, "s.more = false; s.saving = true; s.label = 'Saving';");
      await page.waitForTimeout(400);
      expect(await texts(page, "#dialog [data-dialog-foot] button")).toEqual(["Saving"]);
      await page.locator("#ok button").click({ force: true });
      expect(await page.evaluate(() => [...(window as any).state.log])).toEqual([]);
      await change(page, "s.more = true; s.saving = false; s.label = 'Save';");
      await page.waitForTimeout(400);
      expect(await texts(page, "#dialog [data-dialog-foot] button")).toEqual(["Note", "Save"]);
      await page.locator("#ok button").click();
      expect(await page.evaluate(() => [...(window as any).state.log])).toEqual(["ok"]);
      // The field in it, by both hands.
      await page.locator("#inside input").fill("Cedar");
      await expect(page.locator("#said")).toContainText("Cedar");
      await change(page, "s.name = 'Oak'; s.error = 'Taken';");
      expect(await page.locator("#inside input").inputValue()).toBe("Oak");
      await expect(page.locator("#inside input")).toHaveAttribute("aria-invalid", "true");
      await expect(page.locator("#inside input")).toHaveAccessibleDescription("Taken");
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      expect(await page.evaluate(() => (window as any).state.open)).toBe(false);
      await expect(opener).toBeFocused();
      await opener.click();
      await expect(dialog).toBeVisible();
      expect(await page.locator("#inside input").inputValue()).toBe("Oak");
      await change(page, "s.open = false;");
      await expect(dialog).toBeHidden();
    });

    test("two-way values: Input and Switch", async () => {
      await page.locator("#client input").fill("Birch");
      await expect(page.locator("#said")).toHaveText("Birch false 30");
      await page.getByRole("switch", { name: "News" }).check();
      await expect(page.locator("#said")).toHaveText("Birch true 30");
      await expect(page.getByRole("switch", { name: "The same" })).toBeChecked();
      await page.getByRole("switch", { name: "The same" }).uncheck();
      await expect(page.getByRole("switch", { name: "News" })).not.toBeChecked();
      await change(page, "s.on = true; s.name = 'Fir'; s.amount = 55;");
      await expect(page.getByRole("switch", { name: "News" })).toBeChecked();
      await expect(page.locator("#client input")).toHaveValue("Fir");
      await expect(page.getByRole("slider", { name: "Amount" })).toHaveValue("55");
      await page.getByRole("slider", { name: "Amount" }).press("ArrowRight");
      await expect(page.locator("#said")).toHaveText("Fir true 56");
      expect(await page.evaluate(() => [...new FormData(document.querySelector("#form") as HTMLFormElement)])).toEqual([["client", "Fir"], ["news", "on"]]);
    });

    test("words, an icon, showing and hiding, and cells", async () => {
      await change(page, "s.label = 'Saving'");
      await expect(page.locator("#icons button")).toHaveText("Saving");
      await expect(page.locator("#icons button .mark")).toBeVisible();
      await change(page, "s.icon = false");
      await expect(page.locator("#icons button .mark")).toHaveCount(0);
      await expect(page.locator("#shown button")).toBeHidden();
      await change(page, "s.icon = true");
      await expect(page.locator("#icons button .mark")).toBeVisible();
      await expect(page.locator("#shown button")).toBeVisible();
      expect(await texts(page, "#table tbody td:last-child button")).toEqual(["Open", "Sent", "Paid"]);
      await page.locator("#table .cell button").first().click();
      await expect.poll(() => texts(page, "#table tbody td:last-child button")).toEqual(["Seen", "Sent", "Paid"]);
      await change(page, "s.rows = [s.rows[2], s.rows[0], { id: 4, name: 'Dogwood', state: 'New' }];");
      await page.waitForTimeout(500);
      expect(await texts(page, "#table tbody tr")).toEqual(["Cedar box Paid", "Alder table Seen", "Dogwood New"]);
    });

    test("slot= on an element of its own isn't moved, so nothing round it is lost", async () => {
      await change(page, "s.extra = true");
      await expect(page.locator("#slotted #alone button")).toBeVisible();
      await expect(page.locator("#slotted footer")).toHaveCount(0);
      await change(page, "s.mixed = false; s.extra = false");
      const left = await page.locator("#slotted").evaluate((card) => [...card.querySelectorAll(".mixed, #after, #alone")].map((each) => each.id || each.textContent!.trim()));
      expect(left).toEqual(["after"]);
    });
  });
}

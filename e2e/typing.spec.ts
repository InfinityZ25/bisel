/*
 * What's typed, chosen from a list or added as a file: that a form sends what
 * the field shows, that a reset puts it all back, and that nothing which only
 * the eye could see is left unsaid.
 */
import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, path: string) => {
  await page.goto(`/bisel${path}/`);
  await page.locator("html[data-ready]").waitFor();
};
const demo = (page: Page, name: string) => page.locator(`[data-demo="${name}"]`);

/** What the form of every control sent under a name, once it has been sent. */
const sent = (form: Locator, name: string) => form.locator('dl[aria-label="What was sent"] > div').filter({ has: form.page().locator("dt", { hasText: new RegExp(`^${name}$`) }) }).locator("dd");

const file = (name: string) => ({ name, mimeType: "application/pdf", buffer: Buffer.from(name) });
/** Lets go of a file over the area that takes them, as from another window. */
const drop = (area: Locator, name: string) =>
  area.evaluate((element, called) => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File(["dropped"], called));
    element.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer }));
  }, name);

test("a form that's reset shows and sends what it started with", async ({ page }) => {
  await open(page, "/components/form");
  const form = demo(page, "Everything");
  const [price, client, tags, gate] = [form.getByLabel("Price"), form.getByRole("combobox", { name: "Client" }), form.getByRole("combobox", { name: "Tags" }), form.getByLabel("Gate code")];

  await price.fill("99");
  await client.fill("cafe");
  await page.keyboard.press("Enter");
  await expect(client).toHaveValue("Café Tramuntana");
  await tags.focus();
  await page.keyboard.press("Backspace");
  await expect(form.getByRole("button", { name: "Remove Oak" })).toHaveCount(0);
  await gate.focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("9");
  await expect(gate).toHaveValue("9428");
  await form.locator("input[type=file]").setInputFiles(file("Cut list.pdf"));
  await expect(form.getByRole("button", { name: "Remove Cut list.pdf" })).toBeVisible();

  await form.getByRole("button", { name: "Reset" }).click();
  await expect(price).toHaveValue("2,480.00");
  await expect(client).toHaveValue("Harbour School");
  await expect(form.getByRole("button", { name: "Remove Oak" })).toBeVisible();
  await expect(gate).toHaveValue("1428");
  await expect(form.getByRole("button", { name: "Remove Cut list.pdf" })).toHaveCount(0);

  await form.getByRole("button", { name: "Send", exact: true }).click();
  await expect(sent(form, "price")).toHaveText("2480");
  await expect(sent(form, "client")).toHaveText("harbour");
  await expect(sent(form, "tags")).toHaveText("Oak");
  await expect(sent(form, "gate")).toHaveText("1428");
  await expect(sent(form, "drawings")).toHaveText("empty");
});

test("an amount typed with too many decimals is sent as it's shown", async ({ page }) => {
  await open(page, "/components/form");
  const form = demo(page, "Everything");
  const price = form.getByLabel("Price");
  await price.fill("1.239");
  // Enter sends the form from inside the field.
  await price.press("Enter");
  await expect(price).toHaveValue("1.24");
  await expect(sent(form, "price")).toHaveText("1.24");
  await price.fill("7,5");
  await form.getByLabel("Title").focus();
  await expect(price).toHaveValue("7.50");
  await form.getByRole("button", { name: "Send", exact: true }).click();
  await expect(sent(form, "price")).toHaveText("7.5");
});

test("fields that are switched off take nothing", async ({ page }) => {
  await open(page, "/components/form");
  const form = demo(page, "Everything");
  await form.locator("input[type=file]").setInputFiles(file("Cut list.pdf"));
  const remove = form.getByRole("button", { name: "Remove Cut list.pdf" });
  await expect(remove).toBeEnabled();
  await form.getByRole("button", { name: "Switch the fields off" }).click();
  await expect(remove).toBeDisabled();
  const area = form.locator("label", { has: page.locator("input[type=file]") });
  await drop(area, "Grain.pdf");
  // On the word it holds, where there's no input to press.
  await form.getByRole("button", { name: "Remove Oak" }).locator("..").getByText("Oak").click();
  await expect(form.getByRole("combobox", { name: "Tags" })).toHaveAttribute("aria-expanded", "false");
  // On again, it takes the same file at once, and the one before never came.
  await form.getByRole("button", { name: "Switch the fields on" }).click();
  await drop(area, "Plan.pdf");
  await expect(form.getByRole("button", { name: "Remove Plan.pdf" })).toBeVisible();
  await expect(form.getByRole("button", { name: "Remove Grain.pdf" })).toHaveCount(0);
  await form.getByRole("button", { name: "Send", exact: true }).click();
  await expect(sent(form, "drawings")).toHaveText(["Cut list.pdf", "Plan.pdf"]);
});

test("taking files away with the keyboard never loses the focus", async ({ page }) => {
  await open(page, "/components/file-upload");
  const upload = demo(page, "Upload");
  await upload.locator("input[type=file]").setInputFiles(["Plan.pdf", "Cut list.pdf", "Grain.pdf"].map(file));
  const cross = (name: string) => upload.getByRole("button", { name: `Remove ${name}` });
  await cross("Cut list.pdf").focus();
  await page.keyboard.press("Enter");
  await expect(cross("Cut list.pdf")).toHaveCount(0);
  await expect(cross("Grain.pdf")).toBeFocused();
  // The last of the list goes back to the one before it.
  await page.keyboard.press("Enter");
  await expect(cross("Plan.pdf")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(cross("Plan.pdf")).toHaveCount(0);
  await expect(upload.locator("input[type=file]")).toBeFocused();
});

test("a choice taken back with its cross leaves the focus in the field", async ({ page }) => {
  await open(page, "/components/select");
  const searchable = demo(page, "Searchable");
  await searchable.getByRole("button", { name: "Clear" }).click();
  await expect(searchable.getByRole("combobox")).toHaveValue("");
  await expect(searchable.getByRole("combobox")).toBeFocused();
});

test("a list that finds nothing says so, and points at nothing", async ({ page }) => {
  await open(page, "/components/select");
  const client = demo(page, "Searchable").getByRole("combobox");
  const said = demo(page, "Searchable").getByRole("status");
  // It's there before it has anything to say, or it wouldn't be heard.
  await expect(said).toHaveText("");
  await client.fill("nobody");
  await expect(said).toHaveText("No matches");
  await page.keyboard.press("Escape");
  await expect(said).toHaveText("");
  const remote = demo(page, "Remote");
  await remote.getByRole("combobox").click();
  await expect(remote.getByRole("status")).toHaveText("Loading…");
  await expect(remote.getByRole("status")).toHaveText("");

  await open(page, "/components/tag-picker");
  const tags = demo(page, "Picker").getByRole("combobox");
  await tags.fill("kit");
  await expect(tags).toHaveAttribute("aria-activedescendant", /./);
  await expect.poll(() => tags.evaluate((input) => Boolean(document.getElementById(input.getAttribute("aria-activedescendant")!)))).toBe(true);

  await open(page, "/components/command-palette");
  await demo(page, "Palette").getByRole("button").click();
  const palette = page.getByRole("dialog");
  await expect(palette.getByRole("status")).toHaveText("");
  await palette.getByRole("combobox").fill("nothing like it");
  await expect(palette.getByRole("status")).toHaveText("No matches. Try another word.");
  await expect(palette.getByRole("listbox")).toHaveCount(0);
});

test("Enter before the answer is here waits for it, and takes nothing that was there from before", async ({ page }) => {
  await open(page, "/components/command-palette");
  const button = demo(page, "Palette").getByRole("button");
  const said = page.getByRole("region", { name: "Notifications" });
  await button.click();
  const field = page.getByRole("dialog").getByRole("combobox");
  await field.pressSequentially("oak bo");
  await expect(page.getByRole("dialog").getByRole("option", { name: "Oak bookcase" })).toBeVisible();
  // The oak is still listed when Enter is pressed.
  await field.fill("walnut");
  await field.press("Enter");
  await expect(said.getByText("Walnut writing desk")).toBeVisible();
  await expect(said.getByText("Oak bookcase")).toHaveCount(0);
  await expect(page.getByRole("dialog")).toBeHidden();

  await open(page, "/components/select");
  const client = demo(page, "Remote").getByRole("combobox");
  await client.fill("a");
  await expect(demo(page, "Remote").getByRole("option").first()).toBeVisible();
  const last = await demo(page, "Remote").getByRole("option").last().innerText();
  const [name] = last.split("\n");
  await client.fill(name);
  await client.press("Enter");
  await expect(client).toHaveValue(name);
  await expect(client).toHaveAttribute("aria-expanded", "false");
});

test("the palette shrinks to what's left from the first letter, and doesn't open again from nothing", async ({ page }) => {
  await open(page, "/components/command-palette");
  await demo(page, "Palette").getByRole("button").click();
  const palette = page.getByRole("dialog");
  await expect(palette.getByRole("option")).toHaveCount(5);
  const tall = (await palette.boundingBox())!.height;
  await palette.evaluate((dialog) => {
    const heights: number[] = [];
    Object.assign(window, { heights });
    const look = () => {
      heights.push((dialog as HTMLElement).offsetHeight);
      requestAnimationFrame(look);
    };
    look();
  });
  await palette.getByRole("combobox").pressSequentially("z");
  await expect(palette.getByText("No matches", { exact: true })).toBeVisible();
  const heights = () => page.evaluate(() => (window as unknown as { heights: number[] }).heights);
  await expect.poll(async () => new Set((await heights()).slice(-5)).size).toBe(1);
  await expect.poll(async () => (await heights()).at(-1)!).toBeLessThan(tall - 40);
  const seen = await heights();
  expect(Math.min(...seen)).toBeGreaterThanOrEqual(seen.at(-1)! - 2);
});

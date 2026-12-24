import { expect, test, type Locator, type Page } from "@playwright/test";

const open = async (page: Page, hash = "") => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto(`/bisel/samples/trains/${hash}`);
  await page.locator("html[data-ready]").waitFor();
};
const field = (page: Page, name: "From" | "To") => page.getByRole("combobox", { name, exact: true });
const headline = (page: Page) => page.getByRole("heading", { level: 1 });
const middle = async (element: Locator) => {
  const box = (await element.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

test("a journey drawn on the map fills in the search, and the search turns it round", async ({ page }) => {
  await open(page);
  // There are two drawings of the country, and one of them is showing.
  const town = (name: string) => page.getByRole("button", { name: `Go to ${name}` }).filter({ visible: true });
  const from = await middle(town("Merrow Sands"));
  const to = await middle(town("High Vell"));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x - 80, from.y - 20, { steps: 6 });
  await page.mouse.move(to.x - 60, to.y + 60, { steps: 8 });
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
  await expect(field(page, "From")).toHaveValue("Merrow Sands");
  await expect(field(page, "To")).toHaveValue("High Vell");
  await expect(headline(page)).toContainText("High Vell");

  await page.getByRole("button", { name: "Swap the two places" }).click();
  await expect(field(page, "From")).toHaveValue("High Vell");
  await expect(field(page, "To")).toHaveValue("Merrow Sands");
  // The names that crossed are gone, and the fields show their own again.
  await expect(page.locator("[data-crossing]")).toHaveCount(0);
  await town("Pell Harbour").click();
  await expect(field(page, "To")).toHaveValue("Pell Harbour");
});

test("the trains sort by price, and stay in order on another day", async ({ page }) => {
  await open(page);
  const prices = async () => (await page.locator("[data-train]:not([data-leaving])").evaluateAll((rows) => rows.map((row) => Number(/\$(\d+)/.exec(row.querySelector("button")!.textContent!)![1])))) as number[];
  await page.getByRole("radio", { name: "Cheapest" }).click();
  await expect.poll(async () => { const all = await prices(); return all.length > 5 && all.every((price, index) => index === 0 || all[index - 1] <= price); }).toBe(true);
  // The strip of days says the same lowest fare as the list under it.
  const day = page.getByRole("radio", { name: /May 17/ });
  await day.click();
  const lowest = Number(/\$(\d+)/.exec((await day.getAttribute("aria-label")) ?? (await day.textContent())!)![1]);
  await expect.poll(async () => (await prices())[0]).toBe(lowest);
});

test("from the keyboard: a train, two seats, paid, and the pass is printed", async ({ page }) => {
  await open(page);
  await page.locator("[data-train='103'] > button").focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Choose seats" }).focus();
  await page.keyboard.press("Enter");
  const free = page.locator("[data-seat][aria-pressed='false']");
  const [first, second] = await free.evaluateAll((all) => all.slice(0, 2).map((seat) => (seat as HTMLElement).dataset.seat!));
  const seat = (id: string) => page.locator(`[data-seat="${id}"]`);
  await page.locator("[data-seat][tabindex='0']").focus();
  const start = await page.evaluate(() => (document.activeElement as HTMLElement).dataset.seat!);
  await page.keyboard.press("ArrowRight");
  expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset.seat)).not.toBe(start);
  for (const id of [first, second]) {
    await seat(id).focus();
    await page.keyboard.press("Enter");
    await expect(seat(id)).toHaveAttribute("aria-pressed", "true");
  }
  await expect(seat(first)).toHaveText("AQ");
  await expect(seat(second)).toHaveText("BQ");

  await page.getByRole("button", { name: /^Pay \$/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#tickets$/);
  const pass = page.getByRole("region", { name: "Your pass" });
  await expect(pass).toContainText(`${first} ${second}`);
  await expect(page.getByRole("heading", { name: "Port Averil to Cape Orrin", level: 2 })).toBeFocused();
  await page.goBack();
  await expect(field(page, "From")).toHaveValue("Port Averil");
});

test("the stub comes off in the hand, not before it's pulled far enough, and goes back", async ({ page, browserName }) => {
  test.skip(browserName === "firefox", "When the page changes under the pointer Firefox says again where it is, and with no window it believes that's the corner of the screen.");
  await open(page, "#tickets");
  const stub = page.getByText("The conductor keeps this half");
  await stub.scrollIntoViewIfNeeded();
  const lies = await stub.evaluate((element) => { const box = element.getBoundingClientRect(); return box.y + box.height / 2 + scrollY; });
  const pull = async (by: number) => {
    const { x, y } = await middle(stub);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 10, y + by, { steps: 10 });
  };
  const back = page.getByRole("button", { name: "Put the stub back" });
  await pull(40);
  await page.mouse.up();
  await expect(back).toHaveCount(0);
  await expect(page.getByText("Ready")).toBeVisible();
  // On the page, which reaching for the button may scroll. Both asked at once, or a scroll could come between them.
  const height = () => stub.evaluate((element) => { const box = element.getBoundingClientRect(); return box.y + box.height / 2 + scrollY; });
  await expect.poll(async () => Math.abs((await height()) - lies)).toBeLessThan(0.5);
  await pull(150);
  // Held: it's in the hand, well below where it was.
  await expect.poll(async () => (await height()) - lies).toBeGreaterThan(110);
  await page.mouse.up();
  await expect(page.getByText("Checked in")).toBeVisible();
  await back.click();
  await expect(page.getByText("Ready")).toBeVisible();
  await expect.poll(async () => Math.abs((await height()) - lies)).toBeLessThan(1.5);
});

test("the pass turns over to its stops", async ({ page }) => {
  await open(page, "#tickets");
  const pass = page.getByRole("region", { name: "Your pass" });
  await pass.getByText("Passengers").scrollIntoViewIfNeeded();
  await expect(pass.getByText("Tarn Cross")).toBeHidden();
  const { x, y } = await middle(pass.getByText("Passengers"));
  await page.mouse.move(x, y - 60);
  await page.mouse.down();
  await page.mouse.move(x + 200, y - 60, { steps: 8 });
  await page.mouse.up();
  await expect(pass.getByText("Tarn Cross")).toBeVisible();
  await expect(pass.getByText("Passengers")).toBeHidden();
  await page.getByRole("button", { name: "See the front" }).click();
  await expect(pass.getByText("Passengers")).toBeVisible();
});

test("the clock moves the train, and a refund can be taken back", async ({ page }) => {
  await open(page, "#tickets");
  await expect(page.getByText(/^Leaves in/).first()).toBeVisible();
  await page.getByRole("slider", { name: "The time" }).focus();
  await page.keyboard.press("End");
  await expect(page.getByText(/^Arrived at/).first()).toBeVisible();

  await page.getByRole("button", { name: /^Refund/ }).click();
  await expect(page.getByText("No trips ahead")).toBeVisible();
  await page.getByRole("button", { name: "Keep the ticket" }).click();
  await expect(page.getByText("No trips ahead")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Refund/ })).toBeVisible();
});

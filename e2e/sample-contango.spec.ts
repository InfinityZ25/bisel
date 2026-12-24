import { expect as sharp, test, type Locator, type Page } from "@playwright/test";

/** The morning so far has to be run through first, and a busy machine takes its time over that. */
const expect = sharp.configure({ timeout: 15_000 });
test.slow();

type Kept = { clock: number; focus: string; desk: string; running: boolean; day: number; account: { cash: number; positions: { code: string; quantity: number }[]; orders: { code: string; kind: string; price?: number; closing?: string }[]; trips: { code: string; closed?: number[] }[] } };
const kept = (page: Page): Promise<Kept> => page.evaluate(() => JSON.parse(localStorage.getItem("bisel-contango") ?? "null"));
/** The desk, stopped at nine o'clock on its first day, unless something was left there. Nothing in it moves until it's told to. */
const open = async (page: Page, { welcomed = true, ...left }: Record<string, unknown> = {}) => {
  await page.addInitScript((kept) => {
    if (!localStorage.getItem("bisel-contango")) localStorage.setItem("bisel-contango", JSON.stringify(kept));
  }, { v: 1, seed: 2, day: 0, clock: 3600, running: false, speed: 5, welcomed, account: { cash: 100_000, positions: [], orders: [], trips: [], line: [], dawn: 100_000, count: 0 }, ...left });
  await page.goto("/bisel/samples/contango/");
  await page.locator("html[data-ready]").waitFor();
  await page.locator('.contango [data-floor="open"]').waitFor({ timeout: 60_000 });
};
/** The market goes on by so many seconds at once. */
const jump = (page: Page, seconds: number) => page.evaluate((detail) => void dispatchEvent(new CustomEvent("contango:jump", { detail })), seconds);
const say = async (page: Page, words: string) => {
  await page.keyboard.press("ControlOrMeta+k");
  const box = page.getByPlaceholder("buy 100 KORR at 41.2 stop 40.8");
  await expect(box).toBeFocused();
  await box.fill(words);
};
const panel = (page: Page, name: string) => page.locator(`[data-panel="${name}"]`);
/** An hour of a brisk morning, with 300 of KORR held from ten past eight on. */
const HOLDING = { clock: 9720, account: { cash: 87_678, positions: [{ code: "KORR", quantity: 300, average: 41.06, trip: "t1" }], orders: [], trips: [{ id: "t1", code: "KORR", side: 1, quantity: 300, entry: 41.06, exit: 0, opened: [0, 600], fills: [{ at: [0, 600], side: 1, quantity: 300, price: 41.06 }], fees: 2.46, profit: -2.46, best: 0, worst: 0 }], line: [], dawn: 100_000, count: 4 } };
/** Whether a table's first row can be seen inside of what it's in. */
const seenIn = async (row: Locator, box: Locator) => {
  await expect(row).toBeVisible();
  // What's as tall as its panel hears of that a moment later.
  await expect(async () => {
    const [one, around] = [(await row.boundingBox())!, (await box.boundingBox())!];
    sharp(one.y).toBeGreaterThanOrEqual(around.y - 1);
    sharp(one.y + one.height).toBeLessThanOrEqual(around.y + around.height + 1);
  }).toPass({ timeout: 15_000 });
};
/** How many pixels of a canvas are clearly green, and how many clearly red. */
const tones = (canvas: Locator) => canvas.evaluate((element: HTMLCanvasElement) => {
  const { data } = element.getContext("2d")!.getImageData(0, 0, element.width, element.height);
  let [green, red] = [0, 0];
  for (let at = 0; at < data.length; at += 4) {
    if (data[at + 3] < 60) continue;
    if (data[at + 1] - data[at] > 30) green += 1;
    else if (data[at] - data[at + 1] > 30) red += 1;
  }
  return { green, red };
});

test.describe("at a desk", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("the first time it says what it is, and lets go", async ({ page }) => {
    await open(page, { welcomed: false });
    const welcome = page.getByRole("dialog", { name: "A trading desk, for paper money" });
    await expect(welcome).toBeVisible();
    await welcome.getByRole("button", { name: "To the desk" }).click();
    await expect(welcome).toBeHidden();
    await page.reload();
    await expect(page.locator('.contango [data-floor="open"]')).toBeAttached();
    await expect(welcome).toHaveCount(0);
  });

  test("an order in plain words is read back with its cost, and is held once it's sent", async ({ page }) => {
    await open(page);
    await say(page, "buy 200 korr stop 2%");
    const said = page.getByRole("option", { name: /^Buy 200 KORR, stop/ });
    await expect(said).toContainText("at risk");
    await expect(page.getByRole("option", { name: /^Read it over first/ })).toContainText("to do it");
    await page.keyboard.press("Enter");
    const held = panel(page, "held");
    await expect(held.getByRole("region", { name: "What you hold" })).toContainText("KORR");
    await expect(held).toContainText("stop");
    await expect(page.getByText(/^Bought 200 KORR at/).first()).toBeVisible();
    // What getting out of a part of it would make is said before that's sent, too.
    await say(page, "sell half korr");
    await expect(page.getByRole("option", { name: /^Sell 100 KORR/ })).toBeVisible();
    await expect(page.locator(".contango-answers")).toContainText(/Makes[−+]/);
    await page.keyboard.press("Escape");
    // Out again: it's in the journal, with its chart.
    await held.getByRole("button", { name: /^Close Korr/ }).click();
    await expect(held.getByText("You hold nothing")).toBeVisible();
    await page.getByRole("tab", { name: "Journal" }).click();
    await panel(page, "journal").getByRole("button", { name: /KORR bought 200/ }).click();
    await expect(panel(page, "journal").getByText("Furthest down")).toBeVisible();
    const thought = panel(page, "journal").getByRole("textbox", { name: "What you were thinking" });
    await thought.fill("It was going up.");
    await thought.blur();
    await panel(page, "journal").getByRole("button", { name: "All of them" }).click();
    await expect(panel(page, "journal")).toContainText("It was going up.");
  });

  test("what can't be done says why, and nothing's sent", async ({ page }) => {
    await open(page);
    await say(page, "buy 1m korr");
    await expect(page.getByRole("option", { name: /^Buy 1,000,000 KORR/ })).toContainText("more than twice what you have");
    await page.keyboard.press("Escape");
    await say(page, "buy 100 zzzz");
    await expect(page.getByRole("option", { name: "There’s nothing here called ZZZZ." })).toBeVisible();
    expect((await kept(page)).account.positions).toEqual([]);
  });

  test("the ladder is traded by its keys: into the queue, and out of it with a way back", async ({ page }) => {
    await open(page);
    const ladder = panel(page, "depth").getByRole("slider", { name: /^Orders of/ });
    await ladder.focus();
    await page.keyboard.press("Home");
    for (let step = 0; step < 6; step += 1) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("b");
    await expect(ladder).toHaveAttribute("aria-valuetext", /You buy 100 here, with [\d,]+ before you/);
    await expect(panel(page, "held").getByRole("region", { name: "What you’ve asked for" })).toContainText("Buy 100 KORR at");
    await page.keyboard.press("Delete");
    await expect(panel(page, "held").getByText("You hold nothing")).toBeVisible();
    await page.getByText("Undo", { exact: true }).click();
    await expect(panel(page, "held")).toContainText("Buy 100 KORR at");
  });

  test("any minute of the day can be looked at again, and nothing's sent from there", async ({ page }) => {
    await open(page);
    const day = page.getByRole("slider", { name: /^The day/ });
    await expect(day).toHaveAttribute("aria-valuetext", "09:00, now");
    await day.focus();
    await page.keyboard.press("PageDown");
    await expect(day).toHaveAttribute("aria-valuetext", "08:45, looking back");
    await say(page, "buy 100 korr");
    await expect(page.getByRole("option", { name: /^Buy 100 KORR/ })).toContainText("That was then");
    await page.keyboard.press("Escape");
    await page.getByRole("group", { name: "The day" }).getByRole("button", { name: "Back to now" }).click();
    await expect(day).toHaveAttribute("aria-valuetext", "09:00, now");
  });

  test("news says what it moved, and takes the chart there", async ({ page }) => {
    await open(page);
    // Points & Crossing had a signal stick at 08:31.
    const item = panel(page, "news").getByRole("button", { name: /A signal sticks at Points & Crossing/ });
    await expect(item).toContainText("−");
    await item.click();
    await expect(item).toHaveAttribute("aria-pressed", "true");
    await expect(panel(page, "chart").getByRole("application", { name: /^Points & Crossing/ })).toBeVisible();
    await expect.poll(async () => (await kept(page)).focus).toBe("PNTS");
  });

  test("panels are folded, taken away, pulled and dragged, and it's all there the next time", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Fold news" }).click();
    await expect(panel(page, "news")).toHaveCount(0);
    const wide = page.getByRole("separator", { name: "How wide these two are" }).first();
    const before = Number(await wide.getAttribute("aria-valuenow"));
    await wide.focus();
    await page.keyboard.press("Shift+ArrowRight");
    await expect(wide).toHaveAttribute("aria-valuenow", String(before + 6));
    // Trades, from behind the ticket to under the ladder's place in a column of its own.
    const from = (await page.getByRole("tab", { name: "Trades" }).boundingBox())!;
    const to = (await panel(page, "depth").boundingBox())!;
    await page.mouse.move(from.x + 10, from.y + 10);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + 40, { steps: 6 });
    await page.mouse.move(to.x + to.width - 8, to.y + to.height / 2, { steps: 4 });
    await page.mouse.up();
    await expect(page.getByRole("separator", { name: "How wide these two are" })).toHaveCount(3);
    await page.reload();
    await expect(page.getByRole("button", { name: "Unfold news" })).toBeVisible();
    await expect(page.getByRole("separator", { name: "How wide these two are" })).toHaveCount(3);
    await page.getByRole("button", { name: "What’s on the desk" }).click();
    await page.getByRole("menuitem", { name: "As it was drawn" }).click();
    await expect(page.getByRole("separator", { name: "How wide these two are" })).toHaveCount(2);
  });

  test("the bell goes, the day is told, and there's a next one", async ({ page }) => {
    await open(page, { clock: 30_000 });
    await say(page, "sell 300 talf");
    await page.keyboard.press("Enter");
    await expect(panel(page, "held")).toContainText("TALF");
    await say(page, "buy 100 korr at 30");
    await page.keyboard.press("Enter");
    await expect(panel(page, "held")).toContainText(/since 16:\d\d,/);
    await jump(page, 700);
    const evening = page.getByRole("dialog", { name: "Monday is over" });
    await expect(evening).toBeVisible();
    await expect(evening).toContainText("home for the night");
    await evening.getByRole("button", { name: "To Tuesday" }).click();
    await expect(evening).toBeHidden();
    await expect.poll(async () => (await kept(page)).day).toBe(1);
    await expect(panel(page, "held")).toContainText("TALF");
    // What waited goes on waiting, and says since which day.
    await expect(panel(page, "held")).toContainText(/since 1 Mar, 16:\d\d,/);
    // Monday is still on the chart.
    await expect(panel(page, "chart")).toContainText(/1 Mar.* – 2 Mar 2027|1\D+2 Mar 2027/);
  });

  test("the evening's picture answers at any moment, and leads back to it", async ({ page }) => {
    await open(page, { clock: 30_000 });
    await jump(page, 700);
    const day = page.getByRole("dialog", { name: "Monday is over" }).getByRole("slider", { name: /^The day, with what you were worth/ });
    await day.focus();
    for (let step = 0; step < 3; step += 1) await page.keyboard.press("PageDown");
    await expect(day).toHaveAttribute("aria-valuetext", /^15:00: ¤100,000/);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("slider", { name: "The day. Go back to any minute of it" })).toHaveAttribute("aria-valuetext", "15:00, looking back");
  });

  test("the lists have their colours before a chart is there", async ({ page }) => {
    await page.route(/charts?[^/]*\.css|\.bisel\/charts/, async (route) => {
      await new Promise((done) => setTimeout(done, 500));
      await route.continue();
    });
    await open(page);
    for (const canvas of [panel(page, "watch").locator("canvas").last(), page.getByRole("slider", { name: /^The day/ }).locator("canvas").first()]) {
      await expect.poll(async () => { const { green, red } = await tones(canvas); return green > 40 && red > 40; }).toBe(true);
    }
  });

  test("once the market stands still, everything in the list is what it is then", async ({ page }) => {
    await open(page, { speed: 60, running: true, clock: 5000 });
    const prices = () => panel(page, "watch").locator("[data-price]").allTextContents();
    await page.waitForTimeout(1200);
    await page.getByRole("button", { name: "Stop the market" }).click();
    await expect(page.getByRole("button", { name: "Let it go on" })).toBeVisible();
    // The last ones are written a frame or two later, and a busy machine takes its time over those.
    let stopped: string[] = [];
    await expect(async () => {
      const before = await prices();
      await page.waitForTimeout(600);
      stopped = await prices();
      sharp(stopped).toEqual(before);
    }).toPass();
    // Scrolled by a hair, all of them are written once more.
    const list = panel(page, "watch").getByRole("list", { name: "Watchlist" });
    await list.evaluate((element) => { element.parentElement!.parentElement!.scrollTop += 2; });
    await page.waitForTimeout(200);
    expect(await prices()).toEqual(stopped);
  });

  test("looked back at, the chart, the list and the ladder say the same price at any length of bar", async ({ page }) => {
    await open(page, { clock: 9720 });
    const day = page.getByRole("slider", { name: /^The day/ });
    const listed = panel(page, "watch").locator('[data-pick="KORR"] [data-price]');
    for (const length of ["10s", "1m", "15m", "1h"]) {
      await panel(page, "chart").getByRole("radio", { name: length, exact: true }).click();
      await day.focus();
      for (const [press, at] of [["Home", "08:01"], ["PageUp", "08:16"], ["PageUp", "08:31"]] as const) {
        await page.keyboard.press(press);
        await expect(day).toHaveAttribute("aria-valuetext", `${at}, looking back`);
        const price = (await listed.textContent())!;
        await expect(panel(page, "depth").locator("p").last()).toHaveText(new RegExp(`\\. ${price.replace(".", "\\.")}$`));
        await expect.poll(async () => /C\s*([\d.]+)/.exec((await panel(page, "chart").locator(".bisel-market-row").first().textContent())!)?.[1]).toBe(price);
      }
    }
  });

  test("nothing's closed by somebody who's looking at an hour ago", async ({ page }) => {
    await open(page, HOLDING);
    const held = panel(page, "held").getByRole("button", { name: /^Close Korr/ });
    const ladder = panel(page, "depth").getByRole("button", { name: "Close", exact: true });
    await expect(held).toBeEnabled();
    await expect(ladder).toBeEnabled();
    const day = page.getByRole("slider", { name: /^The day/ });
    await day.focus();
    await page.keyboard.press("PageDown");
    await expect(held).toBeDisabled();
    await expect(held).toHaveAttribute("title", /That was then/);
    await expect(ladder).toBeDisabled();
    await page.keyboard.press("Shift+X");
    await expect(page.getByText("That was then. Go back to now to trade.").first()).toBeVisible();
    // Before it was bought there was nothing.
    await page.keyboard.press("Home");
    await expect(panel(page, "held").getByText("You held nothing then")).toBeVisible();
    await page.keyboard.press("End");
    await expect(held).toBeEnabled();
    await page.reload();
    await expect(held).toBeEnabled();
    expect((await kept(page)).account.positions).toMatchObject([{ code: "KORR", quantity: 300 }]);
  });

  test("an order is typed with the desk in view, and is drawn on it before it's sent", async ({ page }) => {
    await open(page);
    await say(page, "korr");
    await expect(page.getByRole("option", { name: /^KORR/ })).toHaveCount(1);
    const price = Number(await panel(page, "watch").locator('[data-pick="KORR"] [data-price]').textContent());
    await page.getByPlaceholder("buy 100 KORR at 41.2 stop 40.8").fill(`buy 100 korr at ${(price - 0.1).toFixed(2)} stop ${(price - 0.3).toFixed(2)}`);
    expect(await page.locator("dialog[open]").count()).toBe(0);
    await expect(panel(page, "chart").locator('[data-line="typed:price"]')).toBeAttached();
    await expect(panel(page, "chart").locator('[data-line="typed:stop"]')).toBeAttached();
    await page.keyboard.press("Escape");
    await expect(panel(page, "chart").locator('[data-line="typed:price"]')).toHaveCount(0);
    // What can't be read does nothing, however often it's asked for.
    await say(page, "buy 100 korr at 40.5o");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("option", { name: /isn’t one/ })).toBeVisible();
    expect((await kept(page)).account.positions).toEqual([]);
  });

  test("the picture of the orders says what was there then, by hand and by keys", async ({ page }) => {
    await open(page, { clock: 5000 });
    const ladder = panel(page, "depth").getByRole("slider", { name: /^Orders of/ });
    const box = (await ladder.boundingBox())!;
    await page.mouse.move(box.x + 60, box.y + box.height / 2);
    await expect(panel(page, "depth").locator("p").last()).toHaveText(/ago: .*(waited|traded)/);
    await ladder.focus();
    await page.keyboard.press("Shift+ArrowLeft");
    await expect(ladder).toHaveAttribute("aria-valuetext", /s ago: /);
    // From there nothing is bought. It goes to that price as it is now.
    await page.keyboard.press("b");
    await expect(ladder).toHaveAttribute("aria-valuetext", /wait/);
    expect((await kept(page)).account.orders).toEqual([]);
    await page.keyboard.press("ArrowLeft");
    await expect(ladder).toHaveAttribute("aria-valuetext", /ago: /);
    await page.keyboard.press("Home");
    await expect(ladder).toHaveAttribute("aria-valuetext", /wait/);
  });

  test("the keys go down the list as it stands, from panel to panel, and back from the chart", async ({ page }) => {
    await open(page, { starred: ["SNIF"] });
    const at = (name: string) => panel(page, "watch").locator(`[data-pick="${name}"]`);
    await expect(at("SNIF")).toHaveCount(1);
    const order = await panel(page, "watch").locator("[data-pick]").evaluateAll((all) => all.map((each) => (each as HTMLElement).dataset.pick!));
    await page.keyboard.press("j");
    await expect(at(order[order.indexOf("KORR") + 1])).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("k");
    await page.keyboard.press("k");
    await expect(at(order[order.indexOf("KORR") - 1])).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("F6");
    await expect(panel(page, "watch")).toBeFocused();
    await page.keyboard.press("Shift+F6");
    await expect(panel(page, "watch")).not.toBeFocused();
    // The map gives way to the chart of what's picked, and Escape goes back to it.
    await page.getByRole("tab", { name: "Market", exact: true }).click();
    await panel(page, "map").getByRole("group", { name: "Moved the most" }).getByRole("button").first().click();
    await expect(panel(page, "chart")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel(page, "map")).toBeVisible();
  });

  test("a desk of one's own is kept by its name, and is taken away with a way back", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Fold news" }).click();
    await page.getByRole("button", { name: "What’s on the desk" }).click();
    await page.getByRole("menuitem", { name: "Keep it as your own…" }).click();
    await page.getByRole("textbox", { name: "What to call it" }).fill("Mornings");
    await page.keyboard.press("Enter");
    await expect.poll(async () => (await kept(page)).desk).toBe("Mornings");
    await page.reload();
    await expect(page.getByRole("radio", { name: "Mornings" })).toBeChecked();
    await expect(page.getByRole("button", { name: "Unfold news" })).toBeVisible();
    await page.getByRole("button", { name: "What’s on the desk" }).click();
    await page.getByRole("menuitem", { name: "Remove it" }).click();
    await expect(page.getByRole("radio", { name: "Mornings" })).toHaveCount(0);
    await page.getByText("Undo", { exact: true }).click();
    await expect(page.getByRole("radio", { name: "Mornings" })).toBeChecked();
  });

  test("letters by themselves can be turned off", async ({ page }) => {
    await open(page, { letters: false });
    await page.keyboard.press("j");
    await page.keyboard.press("Shift+X");
    await expect(panel(page, "watch").locator('[data-pick="KORR"]')).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("F6");
    await expect(page.locator("[data-panel]:focus")).toHaveCount(1);
  });

  test("the figures of a chart, the map and the finder are where they can be read", async ({ page }) => {
    await open(page);
    const read = async (name: string) => {
      const press = panel(page, name).getByRole("button", { name: "Figures" });
      await press.click();
      await seenIn(panel(page, name).locator("tbody tr").first(), panel(page, name));
      await seenIn(press, panel(page, name));
      await press.click();
    };
    await read("chart");
    await page.getByRole("radio", { name: "Market", exact: true }).click();
    await read("map");
    await read("find");
  });

  test("charts beside one another show the same stretch, and the same moment at the same place", async ({ page }) => {
    await open(page, { clock: 9720, desk: "Charts" });
    const charts = panel(page, "chart").locator("[data-chart]");
    await expect(charts).toHaveCount(4);
    const places = () => charts.evaluateAll((all) => all.map((chart) => {
      const plot = chart.querySelector(".bisel-market-plot")!.getBoundingClientRect();
      const found = [...chart.querySelectorAll(".bisel-label")].find((each) => each.textContent === "10:00" && !each.hasAttribute("data-leave"))?.getBoundingClientRect();
      return found ? Math.round(found.left + found.width / 2 - plot.left) : null;
    }));
    /** How far apart ten o'clock is in the first and in the last of them, and in the first two. */
    const apart = async () => { const all = await places(); return all.every((each) => each !== null) ? [0, 1, 3].map((other) => all[other]! - all[0]!) : null; };
    await expect.poll(apart).toEqual([0, 0, 0]);
    await charts.nth(3).getByRole("button", { name: "1m: how long a bar is" }).click();
    await page.getByRole("menuitemcheckbox", { name: "5m", exact: true }).click();
    // Five minutes are as wide as five of one, and their name is under the middle of them: two minutes further on.
    const minute = await charts.first().evaluate((chart) => {
      const at = (words: string) => [...chart.querySelectorAll(".bisel-label")].find((each) => each.textContent === words)!.getBoundingClientRect();
      return (at("10:30").left - at("10:00").left) / 30;
    });
    await expect.poll(async () => { const [, , far] = (await apart()) ?? [0, 0, 0]; return Math.abs(far - minute * 2); }).toBeLessThanOrEqual(1.5);
  });
});

for (const [width, height] of [[820, 1180], [1024, 768], [1280, 640]]) test(`nothing runs out of its panel at ${width} by ${height}`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await open(page, HOLDING);
  await page.getByRole("tab", { name: "Ticket" }).click();
  for (const shown of ["ticket", "depth"]) {
    if (!(await panel(page, shown).count())) await page.getByRole("tab", { name: shown === "depth" ? "Orders" : "Ticket" }).click();
    await expect(panel(page, shown)).toBeVisible();
    const out = await page.locator("[data-panel]").evaluateAll((all) => all.flatMap((panel) => {
      const box = panel.getBoundingClientRect();
      return [...panel.querySelectorAll<HTMLElement>("button, input, [data-price], [data-share], dd")].filter((each) => {
        const { left, right, width } = each.getBoundingClientRect();
        return width > 1 && getComputedStyle(each).visibility !== "hidden" && !each.closest("[role=tablist]") && (left < box.left - 1 || right > box.right + 1);
      }).map((each) => `${(panel as HTMLElement).dataset.panel}: ${each.textContent || each.getAttribute("aria-label")}`);
    }));
    expect(out).toEqual([]);
  }
  // Eleven prices, or it's no ladder.
  expect((await panel(page, "depth").getByRole("slider").boundingBox())!.height).toBeGreaterThanOrEqual(11 * 18 + 16);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

for (const height of [900, 640]) test(`the line of what it's all worth has its times under it, in a window ${height} high`, async ({ page }) => {
  await page.setViewportSize({ width: 1440, height });
  await open(page, { ...HOLDING, account: { ...HOLDING.account, line: Array.from({ length: 24 }, (_, at) => [0, (at + 1) * 5, 100_000 + at * 40]) } });
  await page.getByRole("tab", { name: "Worth" }).click();
  const worth = panel(page, "worth");
  await seenIn(worth.getByText("09:00", { exact: true }), worth);
});

test.describe("in a hand", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("one thing at a time: a name, its chart, an order, and what came of it", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Market", exact: true }).click();
    await page.getByRole("list", { name: "Watchlist" }).getByRole("button", { name: /^TALF/ }).click();
    await expect(page.getByRole("application", { name: /^Tallowfield Mills/ })).toBeVisible();
    await page.getByRole("button", { name: "Buy", exact: true }).click();
    const ticket = page.getByRole("form", { name: "Buy Tallowfield Mills" });
    await expect(ticket).toContainText("To do it");
    await ticket.getByRole("button", { name: "Buy 100 TALF" }).click();
    await expect(ticket).toBeHidden();
    // What came of it is said above what a thumb is on its way to.
    const told = page.getByRole("region", { name: "Notifications" }).getByText("Bought 100 TALF");
    await expect(told).toBeVisible();
    const top = (await page.getByRole("button", { name: "Sell", exact: true }).boundingBox())!.y;
    await expect.poll(async () => { const box = await told.boundingBox(); return box ? box.y + box.height : 0; }).toBeLessThan(top);
    await page.getByRole("button", { name: /^Yours/ }).click();
    await expect(page.getByRole("region", { name: "What you hold" })).toContainText("TALF");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
});

test("on a phone the map is whole, its figures are there to be read, and so are the chart's", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page.getByRole("button", { name: "Market", exact: true }).click();
  await page.getByRole("radio", { name: "Map" }).click();
  const press = page.getByRole("button", { name: "Figures" });
  const floor = page.getByRole("group", { name: "Moved the most" });
  await expect(press).toBeVisible();
  expect((await press.boundingBox())!.y).toBeLessThan((await floor.boundingBox())!.y);
  await press.click();
  const row = page.locator("tbody tr").first();
  await expect(row).toBeVisible();
  expect((await row.boundingBox())!.y + 20).toBeLessThan((await floor.boundingBox())!.y);
  await page.getByRole("button", { name: "Chart", exact: true }).click();
  await page.getByRole("button", { name: "How the chart is drawn" }).click();
  const sheet = page.getByRole("dialog", { name: "The chart" });
  await sheet.getByRole("switch", { name: /^How hard/ }).click();
  await sheet.getByRole("button", { name: "Figures" }).click();
  await expect(page.getByRole("dialog").locator("tbody tr").first()).toContainText(/1 Mar(,| at) 08:59/);
  await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  await expect(page.locator("[data-chart]")).toContainText("RSI");
});

test("rubbish in its memory is a first morning", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("bisel-contango", '{"v":1,"account":{"cash":"lots"'));
  await page.goto("/bisel/samples/contango/");
  await expect(page.getByRole("dialog", { name: "A trading desk, for paper money" })).toBeVisible({ timeout: 30_000 });
});

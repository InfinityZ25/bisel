import { expect, test, type Page } from "@playwright/test";

async function open(page: Page) {
  await page.goto("/bisel/#comparison");
  await page.locator("html[data-ready]").waitFor();
  const demo = page.locator("[data-demo=comparison]");
  const light = demo.getByRole("group", { name: "Light", exact: true });
  const dark = demo.getByRole("group", { name: "Dark", exact: true });
  // The server draws the cards. Once the meter has measured its rail the controls are live.
  await light.scrollIntoViewIfNeeded();
  await expect(light.locator(".bisel-meter-part").first()).toHaveAttribute("style", /--from:\s*[\d.]+px/);
  await expect(light).toHaveCSS("color-scheme", "light");
  await expect(dark).toHaveCSS("color-scheme", "dark");
  return { demo, light, dark };
}

test("light and dark sit side by side and share the same controls", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const { demo, light, dark } = await open(page);
  await expect(demo.locator("video")).toHaveCount(0);
  for (const board of [light, dark]) await expect(board.locator("section")).toHaveCount(7);
  const left = (await light.boundingBox())!;
  const right = (await dark.boundingBox())!;
  expect(left.y).toBe(right.y);
  expect(left.x + left.width).toBeLessThan(right.x);
  await light.getByRole("button", { name: "Change city, now Lunton" }).click();
  await expect(dark.getByText("14:32")).toBeVisible();
  await dark.getByRole("button", { name: "Call" }).click();
  await expect(light.getByText("Demo call")).toBeVisible();
  await light.getByRole("button", { name: "End" }).click();
  await expect(dark.getByText("Dana K.")).toBeVisible();
  await dark.getByRole("checkbox", { name: "No sugar today" }).press("Space");
  await expect(light.getByRole("checkbox", { name: "No sugar today" })).toBeChecked();
  await expect(light.getByText("All done")).toBeVisible();
  await light.getByRole("switch", { name: "06:30 alarm" }).press("Space");
  await expect(dark.getByRole("switch", { name: "06:30 alarm" })).not.toBeChecked();
  await expect(dark.getByText("Weekdays")).toBeVisible();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(light).toHaveCSS("color-scheme", "light");
});

test("both themes fit on a phone with one board below the other", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 });
  const { light, dark } = await open(page);
  const first = (await light.boundingBox())!;
  expect((await dark.boundingBox())!.y).toBeGreaterThan(first.y + first.height);
  await light.getByText("No sugar").click();
  await expect(dark.getByText("All done")).toBeVisible();
  await dark.getByRole("switch").click();
  await expect(light.getByText("Weekdays")).toBeVisible();
  for (const board of [light, dark]) {
    expect(await board.locator("section").evaluateAll((cards) => cards.every((card) => card.scrollWidth <= card.clientWidth && card.scrollHeight <= card.clientHeight))).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

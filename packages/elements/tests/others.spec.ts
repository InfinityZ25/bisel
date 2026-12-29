import { expect, test } from "@playwright/test";
import { serve } from "../scripts/serve.mjs";

let server: { url: string; close: () => void };
test.beforeAll(async () => { server = await serve(); });
test.afterAll(() => server.close());

for (const kind of ["lit", "solid", "react"]) test(`${kind}: children of Card, Menu and Dialog come, go and change places`, async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(String(error.stack ?? error)));
  await page.goto(`${server.url}/tests/pages/others.html`);
  await page.waitForFunction(() => (window as any).ready);
  const change = async (state: object) => { await page.evaluate(([kind, state]) => (window as any).set[kind as string](state), [kind, state] as const); await page.waitForTimeout(60); };
  const order = () => page.locator(`#${kind} bisel-card`).evaluate((card) => [...card.querySelectorAll(".extra, bisel-button.each, .last, footer bisel-button")].map((each) => (each as HTMLElement).textContent!.trim()).join(" "));
  const base = { items: ["a", "b", "c"], extra: false, foot: true, open: false };
  expect(await order()).toBe("a b c Last Foot");
  await change({ ...base, items: ["c", "x", "a"], extra: true });
  expect(await order()).toBe("Extra c x a Last Foot");
  await change({ ...base, items: ["b", "a", "x", "c"], foot: false });
  expect(await order()).toBe("b a x c Last");
  await expect(page.locator(`#${kind} footer`)).toHaveCount(0);
  await page.locator(`#${kind} bisel-button.each button`).nth(2).click();
  await page.locator(`#${kind} bisel-menu > span > button`).click();
  await expect.poll(() => page.locator(`#${kind} [role=menuitem]`).allInnerTexts()).toEqual(["b", "a", "x", "c"]);
  await change({ ...base, items: ["x", "b"] });
  await page.getByRole("menuitem", { name: "b" }).click();
  expect(await page.evaluate(() => (window as any).log)).toEqual(["x", "select b"]);
  await change({ ...base, items: ["x", "b"], open: true });
  await expect(page.getByRole("dialog")).toBeVisible();
  await change({ ...base, items: ["b", "y", "x"], open: true });
  expect(await page.locator(`#${kind} dialog .line`).allInnerTexts()).toEqual(["b", "y", "x"]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(problems).toEqual([]);
});

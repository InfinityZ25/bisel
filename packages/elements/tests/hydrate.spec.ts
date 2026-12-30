/* A page that Vue or Svelte drew on a server, whose elements are defined before the framework takes it over, or after. */
import { expect, test } from "@playwright/test";
import { serve } from "../scripts/serve.mjs";

let server: { url: string; close: () => void };
test.beforeAll(async () => { server = await serve(); });
test.afterAll(() => server.close());

for (const name of ["vue", "svelte"]) for (const first of ["elements", "app", "drawn"]) test(`${name}, ${first === "drawn" ? "drawn on the server" : first + " first"}`, async ({ page }) => {
  const said: string[] = [];
  page.on("pageerror", (error) => said.push(String(error.stack)));
  page.on("console", (message) => ["warning", "error"].includes(message.type()) && said.push(message.text()));
  await page.goto(`${server.url}/tests/dist/hydrate-${name}-${first}.html`);
  await page.waitForFunction(() => (window as any).ready && document.querySelector("#card footer button"));
  const order = () => page.locator("#card").evaluate((card) => [...card.querySelectorAll("#extra, li, .each button, #last, footer button")].map((each) => each.textContent!.trim()).join(" "));
  expect(await order()).toBe("a b c a b c 0 Foot");
  await expect(page.locator("#card section")).toHaveCount(1);
  await page.evaluate(() => { const { state } = window as any; state.extra = true; state.items = ["c", "x", "a"]; });
  await expect.poll(order).toBe("Extra c x a c x a 0 Foot");
  await page.locator("#card .each button").first().click();
  await page.locator("#card footer button").click();
  await expect.poll(order).toBe("Extra c x a c x a 2 Foot");
  await page.evaluate(() => { (window as any).state.name = "Birch"; });
  await expect(page.locator("#name input")).toHaveValue("Birch");
  expect(said).toEqual([]);
});

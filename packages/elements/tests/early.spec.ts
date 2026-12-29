/* Before the script is here, and while the page is still arriving. */
import { createServer } from "node:http";
import { expect, test } from "@playwright/test";
import { serve } from "../scripts/serve.mjs";

let server: { url: string; close: () => void };
test.beforeAll(async () => { server = await serve(); });
test.afterAll(() => server.close());

test("what isn't drawn yet has the room it'll have, so nothing moves when it is", async ({ page }) => {
  await page.goto(`${server.url}/tests/pages/early.html`, { waitUntil: "commit" });
  await page.locator("#last").waitFor();
  const rooms = () => page.locator(".row").evaluateAll((all) => all.map((each) => [each.firstElementChild!.outerHTML.slice(0, 60), Math.round(each.getBoundingClientRect().height)] as const));
  const before = await rooms();
  expect(await page.evaluate(() => customElements.get("bisel-button"))).toBeUndefined();
  await page.waitForFunction(() => document.querySelector("#last bisel-button button"));
  await page.waitForTimeout(400);
  const after = await rooms();
  expect(before.filter(([, tall], index) => Math.abs(tall - after[index][1]) > 1).map(([name, tall], index) => `${name}: ${tall}, then ${after[index][1]}`)).toEqual([]);
  // As the browser counts it, when it can. A tenth is where it starts to be bad.
  expect(await page.evaluate(() => (window as any).shifts.reduce((all: number, each: number) => all + each, 0))).toBeLessThan(0.01);
});

test("an element that's drawn before all of its children are here has them all in the end", async ({ page }) => {
  // The page comes in pieces, and it's cut in the middle of a card.
  const slow = createServer(async (_, answer) => {
    answer.writeHead(200, { "content-type": "text/html" });
    const pieces = [`<!doctype html><html lang="en"><head><title>Slow</title><link rel="stylesheet" href="${server.url}/dist/styles.css"><script type="module" async src="${server.url}/dist/index.js"></script></head><body><bisel-card title="Quotes"><p>One</p>`, `<bisel-button>Two</bisel-button><bisel-part slot="footer"><bisel-button>Fo`, `ot</bisel-button></bisel-part></bisel-card><bisel-button>After</bisel-button></body></html>`];
    for (const piece of pieces) {
      answer.write(piece);
      await new Promise((done) => setTimeout(done, 500));
    }
    answer.end();
  });
  await new Promise<void>((done) => slow.listen(0, "127.0.0.1", done));
  try {
    await page.goto(`http://127.0.0.1:${(slow.address() as { port: number }).port}/`);
    await expect(page.locator("bisel-card section > div")).toHaveText("OneTwo");
    await expect(page.locator("bisel-card footer button")).toHaveText("Foot");
    await expect(page.locator("section")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "After" })).toBeVisible();
  } finally {
    slow.close();
  }
});

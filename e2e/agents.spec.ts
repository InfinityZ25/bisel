import { expect, test, type Page } from "@playwright/test";

/** What was copied, kept where a test can read it: only one of the three engines lets a page read its clipboard back. */
async function keepCopies(page: Page) {
  await page.addInitScript(() => {
    const kept = window as unknown as { copied: string[] };
    kept.copied = [];
    Object.defineProperty(navigator, "clipboard", {
      value: {
        write: async ([item]: ClipboardItem[]) => void kept.copied.push(await (await item!.getType("text/plain")).text()),
        writeText: async (text: string) => void kept.copied.push(text),
      },
    });
  });
}
const copies = (page: Page) => page.evaluate(() => (window as unknown as { copied: string[] }).copied);
const visit = async (page: Page, path: string) => {
  await page.goto(`/bisel${path}`);
  await page.locator("html[data-ready]").waitFor();
};
const prompt = (page: Page, about: string) => page.getByRole("group", { name: `Prompt: ${about}`, exact: true });

test("one press copies a prompt that stands by itself, and says so", async ({ page }) => {
  await keepCopies(page);
  await visit(page, "/components/dialog/");
  const button = prompt(page, "Dialog").getByRole("button", { name: "Copy prompt" });
  const before = await button.boundingBox();
  await button.click();
  await expect(prompt(page, "Dialog").or(page.locator("main")).getByText("Copied. Paste it in your agent.")).toBeAttached();
  // Nothing moves to say it.
  expect(await button.boundingBox()).toEqual(before);
  const [text] = await copies(page);
  expect(text).toContain('from "@bisel/react"');
  expect(text).toContain("```tsx");
  expect(text).toContain("onClose");
  expect(text).toContain("It’s done when:");
  expect(text).not.toMatch(/\{\{|undefined|\[object/);
});

test("nothing of it is fetched until a hand is on its way", async ({ page }) => {
  const fetched: string[] = [];
  page.on("request", (request) => /\/prompts\/|\.md$|prompt-panel/.test(request.url()) && fetched.push(request.url()));
  await visit(page, "/components/dialog/");
  await page.waitForLoadState("networkidle");
  expect(fetched).toEqual([]);
  await prompt(page, "Dialog").getByRole("button", { name: "Copy prompt" }).hover();
  await expect.poll(() => fetched.length).toBeGreaterThan(0);
});

test("what it says can be read first, from the keyboard, and taken somewhere else", async ({ page }) => {
  await keepCopies(page);
  await visit(page, "/components/button/");
  const more = prompt(page, "Button").getByRole("button", { name: "See the prompt, and more" });
  await more.focus();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("dialog", { name: "Prompt: Button" });
  await expect(panel.locator("[data-prompt]")).toContainText("Easy to get wrong");
  await expect(panel.getByText(/^About [\d,]+ tokens$/)).toBeVisible();
  for (const [name, start] of [["Claude", "https://claude.ai/new?q="], ["ChatGPT", "https://chatgpt.com/?q="]] as const) {
    const link = panel.getByRole("link", { name: `Open in ${name}` });
    const address = (await link.getAttribute("href"))!;
    expect(address.startsWith(start)).toBe(true);
    expect(decodeURIComponent(address.slice(start.length))).toMatch(/button/i);
    expect(address.length).toBeLessThan(7000);
  }
  await panel.getByRole("button", { name: "Copy this page as Markdown" }).click();
  await expect(panel.getByRole("status")).toHaveText("Copied");
  expect((await copies(page))[0]).toMatch(/^# Button/);
  await expect(panel.getByRole("link", { name: "See this page as Markdown" })).toHaveAttribute("href", "/bisel/components/button.md");
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  await expect(more).toBeFocused();
});

test("without the network it opens and says so", async ({ page }) => {
  await keepCopies(page);
  await page.route("**/prompts/**", (route) => route.abort());
  await visit(page, "/components/button/");
  await prompt(page, "Button").getByRole("button", { name: "Copy prompt" }).click();
  await expect(page.getByRole("dialog", { name: "Prompt: Button" })).toContainText("It couldn’t be fetched");
  expect(await copies(page)).toEqual([]);
});

test("the prompt on the Themes page has the theme in it", async ({ page }) => {
  await keepCopies(page);
  await visit(page, "/themes/");
  const code = page.locator("[data-code]").first();
  const first = await code.innerText();
  await page.getByRole("button", { name: "Shuffle", exact: true }).first().click();
  await expect(code).not.toHaveText(first);
  await page.getByRole("button", { name: "Copy prompt" }).first().click();
  await expect.poll(async () => (await copies(page)).length).toBe(1);
  const [text] = await copies(page);
  expect(text).not.toContain("{{");
  expect(text).toContain(`whole of it is in one code: ${await code.innerText()}`);
  expect(text).toMatch(/```css\n[^`]*--bisel-[a-z-]+: /);
});

test("on a phone a prompt fits, and its panel too", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 760 });
  await visit(page, "/components/dialog/");
  await prompt(page, "Dialog").getByRole("button", { name: "See the prompt, and more" }).click();
  const panel = page.getByRole("dialog", { name: "Prompt: Dialog" });
  await expect(panel.locator("[data-prompt]")).toBeVisible();
  await expect(async () => {
    const box = (await panel.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  }).toPass();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test("every kind of page has its Markdown, where it says", async ({ page, request }) => {
  test.skip((await (await request.get("/bisel/")).text()).includes("@vite/client"), "A page’s head is written when the site is built");
  for (const path of ["/", "/components/", "/components/table/", "/docs/start/", "/docs/agents/", "/docs/names/", "/docs/functions/", "/themes/", "/samples/"]) {
    const html = await (await request.get(`/bisel${path}`)).text();
    const address = html.match(/<link rel="alternate" type="text\/markdown" href="([^"]+)"/)?.[1];
    expect(address, path).toBeTruthy();
    const answer = await request.get(address!);
    expect(answer.ok(), address).toBe(true);
    expect(await answer.text(), address).toMatch(/^# /);
  }
  for (const [file, start] of [["llms.txt", "# Bisel"], ["llms-full.txt", "# Bisel"], ["skill/SKILL.md", "---\nname: bisel"], ["rules/bisel.mdc", "---"]] as const) expect((await (await request.get(`/bisel/${file}`)).text()).startsWith(start), file).toBe(true);
  expect((await (await request.get("/bisel/bisel.json")).json()).components.length).toBeGreaterThan(80);
  // Going to another page takes the link along.
  await visit(page, "/docs/start/");
  await page.getByRole("link", { name: "With your agent" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "With your agent" })).toBeVisible();
  await expect(page.locator('link[rel="alternate"][type="text/markdown"]')).toHaveAttribute("href", "/bisel/docs/agents.md");
});

test("the gallery shows what came out of each", async ({ page }) => {
  await visit(page, "/docs/agents/");
  const list = page.getByRole("region", { name: "Prompts that make something whole" });
  await expect(list.getByRole("listitem")).toHaveCount(7);
  for (const picture of await list.getByRole("img").all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1280);
  }
});

test("what’s called and not drawn is on the page of what shows it", async ({ page }) => {
  await visit(page, "/components/toast/");
  await expect(page.getByRole("main").getByText('import { Toaster, toast } from "@bisel/react";')).toBeVisible();
  const calls = page.getByRole("region", { name: "Calls", exact: true });
  await expect(calls.getByRole("heading", { name: "toast", exact: true })).toBeVisible();
  await expect(calls.getByText("One thing to do about it, like undoing it.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Good to know" })).toBeVisible();
  // A page with nothing to draw has no props to list, and says each name once.
  await visit(page, "/components/crossfilter/");
  await expect(page.getByRole("main").getByText('import { useCrossfilter, useNarrowed, useStandouts } from "@bisel/react";')).toBeVisible();
  await expect(calls.getByRole("heading", { name: "useNarrowed", exact: true })).toBeVisible();
  await expect(page.getByRole("region", { name: "Props", exact: true })).toHaveCount(0);
});

test("a name from another library finds ours", async ({ page }) => {
  await visit(page, "/docs/names/");
  await page.getByRole("searchbox").fill("sheet");
  await expect(page.getByRole("main").getByRole("link", { name: "Panel", exact: true }).first()).toBeVisible();
  await page.getByRole("searchbox").fill("zzz");
  await expect(page.getByRole("main").getByText(/nothing|no /i).first()).toBeVisible();
});

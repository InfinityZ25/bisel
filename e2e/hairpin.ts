import { expect, test, type Page } from "@playwright/test";

/**
 * Straight into Hairpin, with Vera on the sofa. A race is a few thousand
 * pictures, and without a graphics card each takes its time: unless a test is
 * about what's seen, nothing is drawn and all the rest is as it is.
 */
export const open = async (page: Page, { drawn = false }: { drawn?: boolean } = {}) => {
  await page.addInitScript((save) => localStorage.getItem("bisel-consola") ?? localStorage.setItem("bisel-consola", save), JSON.stringify({ version: 1, started: true, who: "vera", jobs: [], players: { vera: { last: "home" } } }));
  if (!drawn) await page.addInitScript(() => {
    if (!window.WebGL2RenderingContext) return;
    const card = WebGL2RenderingContext.prototype;
    for (const each of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"] as const) card[each] = () => {};
  });
  // The clock is ours before there's a page. Taken over later, there may be a picture the game has asked for already, and on a slow machine it waits for that while the test is seconds ahead.
  if (!drawn) await page.clock.install();
  await page.goto("/bisel/samples/consola/#hairpin");
  await page.locator("html[data-ready]").waitFor();
  // Firefox has no WebGL on a machine without a screen, and there the game says so. The others have to draw it.
  test.skip(test.info().project.name === "firefox" && !(await page.evaluate(() => document.createElement("canvas").getContext("webgl2"))), "no WebGL here");
  // What draws it is made on the spot, and without a card that takes its time as well.
  await expect(page.locator(".hai-road[data-ready]")).toBeVisible({ timeout: 15_000 });
  // Before the light is there Enter is for nobody, nor is a pad's A.
  await expect(road(page, "Lantern Way")).toBeFocused();
};
/** So many seconds of it, a tenth in every picture: more than that it never makes up for. */
export const go = async (page: Page, seconds: number) => {
  for (let left = Math.round(seconds * 10); left > 0; left--) await page.clock.fastForward(100);
};
export const road = (page: Page, name: string) => page.getByRole("button", { name: new RegExp(`^${name}`) });
export const stage = (page: Page) => page.locator(".hai-stage");

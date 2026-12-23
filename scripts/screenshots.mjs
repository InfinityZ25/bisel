/* The README's pictures and the one links show, taken from the built site. Run `npm run build:site` first, and again after, so the site carries the new og.png. */
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { chromium } from "@playwright/test";

const port = 4176;
const server = spawn("npx", ["vite", "preview", "--config", "site/vite.config.ts", "--port", String(port), "--strictPort"], { stdio: "ignore", detached: true });
const site = `http://localhost:${port}/bisel`;
try {
  for (let tries = 0; !(await fetch(`${site}/`).then((response) => response.ok, () => false)); tries++) {
    if (tries > 50) throw new Error("The preview didn't start.");
    await wait(100);
  }
  const browser = await chromium.launch();
  const open = async (path, viewport, colorScheme, deviceScaleFactor = 2) => {
    const page = await browser.newPage({ viewport, colorScheme, deviceScaleFactor, reducedMotion: "reduce" });
    await page.goto(site + path);
    await page.locator("html[data-ready]").waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  await Promise.all(["light", "dark"].flatMap((scheme) => [
    open("/", { width: 1280, height: 760 }, scheme).then((page) => page.screenshot({ path: `docs/home-${scheme}.png` })),
    open("/example/#jobs", { width: 1280, height: 800 }, scheme).then((page) => page.screenshot({ path: `docs/app-${scheme}.png` })),
  ]));
  const card = await open("/", { width: 1200, height: 630 }, "light", 1);
  await card.addStyleTag({ content: "header { display: none !important } main > div > section { height: 630px; padding-block: 0 !important } main > div { padding-inline: 64px !important }" });
  await card.screenshot({ path: "site/public/og.png" });
  await browser.close();
} finally {
  process.kill(-server.pid);
}

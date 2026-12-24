/*
 * The README's pictures, the one links show and those of the samples, taken from
 * the built site. Run `npm run build:site` first, and again after, so the site
 * carries the new ones. With names after it, only those samples: npm run screenshots -- studio shop
 */
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

import { samples } from "../site/samples.ts";

/** What's done in a sample before its picture is taken, where it doesn't open on what it's about. */
const first = {
  consola: (page) => page.keyboard.press("Enter"),
  volta: async (page) => {
    await page.keyboard.down("ArrowUp");
    await page.waitForTimeout(3200);
  },
  contango: (page) => page.keyboard.press("Escape"),
};

const port = 4176;
// Vite only serves one preview of a project: with one open already, say where in BISEL_URL.
const server = !process.env.BISEL_URL && spawn("npx", ["vite", "preview", "--config", "site/vite.config.ts", "--port", String(port), "--strictPort"], { stdio: ["ignore", "ignore", "inherit"], detached: true });
const site = `${process.env.BISEL_URL ?? `http://localhost:${port}`}/bisel`;
try {
  for (let tries = 0; !(await fetch(`${site}/`).then((response) => response.ok, () => false)); tries++) {
    if (tries > 50) throw new Error("The preview didn't start.");
    await wait(100);
  }
  // The whole browser, for its graphics card: some of what's lit is drawn by one, and left out without.
  const browser = await chromium.launch({ channel: "chromium", args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const open = async (path, viewport, colorScheme, deviceScaleFactor = 2) => {
    const page = await browser.newPage({ viewport, colorScheme, deviceScaleFactor, reducedMotion: "reduce" });
    await page.goto(site + path);
    await page.locator("html[data-ready]").waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const only = process.argv.slice(2);
  // Without the bar over it, as a small WebP: Chromium can write one.
  const picture = async ({ slug, picture = "" }, scheme) => {
    const page = await open(`/samples/${slug}/${picture}`, { width: 1280, height: 844 }, scheme, 1.25);
    await page.waitForTimeout(1500);
    if (first[slug]) {
      await first[slug](page);
      await page.waitForTimeout(1800);
    }
    const png = await page.screenshot({ clip: { x: 0, y: 44, width: 1280, height: 800 } });
    const webp = await page.evaluate(async (data) => {
      const image = await createImageBitmap(await (await fetch(data)).blob());
      const canvas = Object.assign(document.createElement("canvas"), { width: image.width, height: image.height });
      canvas.getContext("2d").drawImage(image, 0, 0);
      return canvas.toDataURL("image/webp", 0.86).split(",")[1];
    }, `data:image/png;base64,${png.toString("base64")}`);
    writeFileSync(`site/samples/${slug}/picture-${scheme}.webp`, Buffer.from(webp, "base64"));
    await page.close();
  };
  // Two samples at a time: with all of them starting at once, one may still be empty when its picture is taken.
  const wanted = samples.filter(({ slug }) => !only.length || only.includes(slug));
  while (wanted.length) await Promise.all(wanted.splice(0, 2).flatMap((sample) => ["light", "dark"].map((scheme) => picture(sample, scheme))));
  if (!only.length) await Promise.all(["light", "dark"].map((scheme) => open("/", { width: 1280, height: 760 }, scheme).then((page) => page.screenshot({ path: `docs/home-${scheme}.png` }))));
  if (!only.length) {
    const card = await open("/", { width: 1200, height: 630 }, "light", 1);
    await card.addStyleTag({ content: "header { display: none !important } main > div > section { height: 630px; padding-block: 0 !important } main > div { padding-inline: 64px !important }" });
    await card.screenshot({ path: "site/public/og.png" });
  }
  await browser.close();
} finally {
  if (server && server.exitCode === null) process.kill(-server.pid);
}

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

import pkg from "../package.json";

it("can be imported where there's no document, and does nothing there", async () => {
  const { BiselButtonElement } = await import("@bisel/elements/button.js");
  expect({} instanceof BiselButtonElement).toBe(false);
  expect((await import("@bisel/elements")).BiselButtonElement).toBe(BiselButtonElement);
  expect((await import("@bisel/elements/functions.js")).toast).toBeTypeOf("function");
});

it("ships its entry points, declarations and editor data together", () => {
  const files = Object.values(pkg.exports).flatMap((entry) => typeof entry === "string" ? [entry] : Object.values(entry));
  files.push(pkg.customElements, pkg["web-types"], pkg.unpkg, ...Object.values(pkg.bin));
  for (const file of files) if (!file.includes("*") && file.startsWith("./")) expect(existsSync(file), file).toBe(true);
});

it("draws through the installed command and checks a page without writing it", () => {
  const run = (input: string, ...args: string[]) => spawnSync(process.execPath, [resolve(pkg.bin["bisel-elements"]), "draw", "-", ...args], { input, encoding: "utf8" });
  const html = "<bisel-button>Save</bisel-button>";
  expect(run(html, "--check")).toMatchObject({ status: 1, stdout: "" });
  const drawn = run(html);
  expect(drawn.status).toBe(0);
  expect(drawn.stdout).toContain("<button ");
  expect(run(drawn.stdout, "--check")).toMatchObject({ status: 0, stdout: "" });
});

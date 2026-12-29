import { existsSync } from "node:fs";
import { expect, it } from "vitest";

const file = new URL("../dist/", import.meta.url);

it.skipIf(!existsSync(file))("can be imported where there's no document, and does nothing there", async () => {
  expect(await import(new URL("elements/button.js", file).href)).toMatchObject({ BiselButtonElement: undefined });
  await import(new URL("index.js", file).href);
  await import(new URL("functions.js", file).href);
});

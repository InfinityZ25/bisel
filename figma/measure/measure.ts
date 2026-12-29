#!/usr/bin/env node
/*
 * node figma/measure/measure.ts button/Variants --scheme dark
 *
 * A picture of anything from Bisel, and everything a person would need to draw
 * it again: see README.md beside this.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { bench, serve, work } from "./bench/build.ts";
import { print } from "./lib/print.ts";
import { STATES, studio, type Asked, type Frame, type State } from "./lib/shoot.ts";
import { spell, written } from "./lib/subjects.ts";
import type { Measured } from "./lib/types.ts";

// What went wrong, for a person. Where it was in here helps nobody.
process.on("uncaughtException", (error: Error) => {
  console.error(error.message.split("\n")[0]);
  process.exit(1);
});
const { values: said, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    scheme: { type: "string", multiple: true }, width: { type: "string" }, height: { type: "string" }, scale: { type: "string" },
    state: { type: "string", multiple: true }, on: { type: "string" }, do: { type: "string", multiple: true }, open: { type: "boolean" },
    touch: { type: "boolean" }, motion: { type: "boolean" }, locale: { type: "string" }, select: { type: "string" },
    jsx: { type: "string" }, out: { type: "string" }, margin: { type: "string" }, full: { type: "boolean" }, floating: { type: "boolean" }, tokens: { type: "boolean" }, help: { type: "boolean" },
  },
});
if (said.help || (!positionals.length && !said.jsx && !said.tokens)) {
  console.log(readFileSync(resolve(import.meta.dirname, "README.md"), "utf8").split("\n## ")[1]);
  process.exit(0);
}

const wants = positionals.length ? positionals : [""];
const schemes = (said.scheme ?? ["light"]).flatMap((each) => (each === "both" ? ["light", "dark"] : each.split(","))) as ("light" | "dark")[];
const states = (said.state ?? ["rest"]).flatMap((each) => (each === "all" ? STATES : each.split(","))) as State[];
for (const each of schemes) if (each !== "light" && each !== "dark") throw new Error(`--scheme is light, dark or both, not ${each}.`);
for (const each of states) if (!STATES.includes(each)) throw new Error(`--state is ${STATES.join(", ")} or all, not ${each}.`);
let frame: Frame | undefined;
const out = said.out ?? join(work, "out");

const opened = await studio();
try {
  if (said.tokens) {
    const served = await serve(await bench());
    const [light, dark] = await Promise.all((["light", "dark"] as const).map((scheme) => opened.tokens(served.url, scheme)));
    const night = new Map(dark.map(({ name, value }) => [name, value]));
    const found = Object.fromEntries(light.map(({ name, kind, value }) => [name, { kind, light: value, dark: night.get(name) }]));
    console.log(JSON.stringify(found, null, 1));
    await served.close();
  } else for (const want of wants) {
    // An address, a file, some JSX, or an example of the site's.
    const address = /^https?:/.test(want) ? want : undefined;
    const file = said.jsx ? written(said.jsx, work) : !address && /\.[jt]sx$/.test(want.replace(/\.([jt]sx)\/\w+$/, ".$1")) ? resolve(want.replace(/\.([jt]sx)\/\w+$/, ".$1")) : undefined;
    if (file && !existsSync(file)) throw new Error(`There's no ${file}.`);
    const examples = address ? [undefined] : file ? [/\.[jt]sx\/(\w+)$/.exec(want)?.[1]].map((name) => (name ? `file/${name}` : "file")) : spell(want);
    const served = address ? undefined : await serve(await bench(file));
    for (const of of examples) for (const scheme of schemes) for (const state of states) {
      if (state === states[0]) frame = undefined;
      const asked: Asked = { of, url: address, scheme, state, on: said.on, touch: said.touch, motion: said.motion, locale: { es: "es-EC", en: "en-US" }[said.locale ?? "en"] ?? said.locale, steps: [...(said.open ? ["open"] : []), ...(said.do ?? [])], select: said.select, full: said.full, floating: said.floating, width: said.width ? Number(said.width) : undefined, height: said.height ? Number(said.height) : undefined, scale: said.scale ? Number(said.scale) : undefined, margin: said.margin ? Number(said.margin) : undefined, frame };
      const shot = await opened.shoot(served?.url ?? "", asked).catch((error: Error) => void console.error(`${of ?? address}, ${scheme}, ${state}: ${error.message.split("\n")[0]}`));
      if (!shot) {
        process.exitCode = 1;
        continue;
      }
      const { picture, measured, frame: taken } = shot;
      frame ??= taken;
      const what = address ?? (file ? `${basename(file)}${of === "file" ? "" : of!.slice(4)}` : of!);
      const name = [address ? new URL(address).pathname.replace(/\W+/g, "-").replace(/^-|-$/g, "") || "page" : file ? basename(file, extname(file)) + of!.slice(4).replace("/", "-") : of!.replace("/", "-"), said.open || said.do ? "open" : "", state === "rest" ? "" : state, said.touch ? "touch" : "", said.locale === "es" ? "es" : "", scheme].filter(Boolean).join("-").toLowerCase();
      const to = join(out, `${name}.png`);
      mkdirSync(dirname(to), { recursive: true });
      const { scheme: shown, ...rest } = measured;
      const whole: Measured = { what, scheme: shown, ...rest, picture: { file: `${name}.png`, ...measured.picture } };
      writeFileSync(to, picture);
      const text = print(whole);
      writeFileSync(to.replace(/png$/, "json"), text);
      console.log(`${to}  ${whole.picture.width}×${whole.picture.height} at ${whole.picture.scale}x, ${Math.round(picture.length / 1024)} KB\n${to.replace(/png$/, "json")}  ${Math.round(text.length / 1024)} KB`);
    }
    await served?.close();
  }
} finally {
  await opened.close();
}

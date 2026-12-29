import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { designTokens, type TokenFile } from "../scripts/tokens.dtcg.js";
import { readTables, readTheme, readTokens, readUtilities } from "../scripts/tokens.read.js";
import type { Colour } from "../scripts/tokens.js";
import { groups, moves } from "../scripts/tokens.words.js";
import { buttonClass, type ButtonVariant } from "../src/components/button.js";

import { hexOf, readTokens as workOut, type Mode } from "./tokens.js";

/** What tokens/ says, which only a browser can write. Everything it was made from can be read without one. */
const written = (name: string) => JSON.parse(readFileSync(new URL(`../tokens/${name}`, import.meta.url), "utf8"));
type Token = TokenFile["tokens"][string] & { source: string; also?: { when: string; source: string }[]; file: string; theme?: string[] };
type Part = TokenFile["depths"][string] & { source?: Record<string, string>; classes: string; variant?: string };
const file = written("tokens.json") as Omit<TokenFile, "tokens" | "depths" | "buttons"> & { tokens: Record<string, Token>; depths: Record<string, Part>; buttons: Record<string, Part>; corners: Record<string, { radius: number; use: string }> };
const again = "It's no longer what the stylesheets say. Make it again: node scripts/tokens.ts";

const declared = readTokens();
const table = (name: string) => readTables().get(name)!;

describe("tokens/", () => {
  it("has every token the stylesheets have, and no others", () => {
    expect(Object.keys(file.tokens), again).toEqual(declared.map(({ name }) => name));
  });
  it("was made from what they say now", () => {
    const said = Object.fromEntries(declared.map(({ name, source, file: from, also }) => [name, { source, from, also }]));
    expect(Object.fromEntries(Object.entries(file.tokens).map(([name, { source, file: from, also = [] }]) => [name, { source, from, also }])), again).toEqual(said);
  });
  it("was made from the utilities there are now", () => {
    const utilities = readUtilities();
    for (const [name, { source }] of Object.entries(file.depths)) for (const [utility, said] of Object.entries(source!)) expect(said, `${utility}, for ${name}. ${again}`).toBe(utilities.get(utility));
    const called = [...readTheme()].filter(([, said]) => /^var\(--bisel-[\w-]+\)$/.test(said)).map(([name]) => name).sort();
    expect(Object.values(file.tokens).flatMap(({ theme = [] }) => theme).sort(), again).toEqual(called);
  });
  it("was made from the buttons there are now", () => {
    const all = Object.values({ ...file.depths, ...file.buttons }).filter(({ variant }) => variant);
    expect(all).toHaveLength(7);
    for (const { variant, classes } of all) expect(classes, `${variant}. ${again}`).toBe(buttonClass(variant as ButtonVariant));
  });
  it("says what each is for, in the words there are now", () => {
    const words = Object.fromEntries(Object.entries(groups).flatMap(([group, all]) => Object.entries(all).map(([name, meaning]) => [name, { group, meaning }])));
    expect(Object.fromEntries(Object.entries(file.tokens).map(([name, { group, meaning }]) => [name, { group, meaning }])), again).toEqual(words);
  });
  it("agrees with the tables of STYLE.md", () => {
    expect(Object.entries(file.type.sizes).map(([name, { size, line, use }]) => [name, `${size} / ${line}`, use]), again).toEqual(table("Type"));
    expect(Object.entries(file.corners).map(([name, { radius, use }]) => [name, String(radius), use]), again).toEqual(table("Corners"));
    expect(file.motion.moves.map(({ what, how }) => [what, how]), again).toEqual(table("Motion").map(([what, , how]) => [what, how]));
    expect(file.motion.moves.map(({ ms }) => ms), again).toEqual(table("Motion").map(([, long]) => Number.parseFloat(long)));
    expect(Object.keys(moves)).toEqual(table("Motion").map(([what]) => what));
  });

  it("has the colours the sums come to, worked out without a browser", () => {
    const sums = workOut();
    const known = new Set(sums.names);
    const far: string[] = [];
    for (const [name, token] of Object.entries(file.tokens)) {
      if (token.kind !== "color" || !known.has(name)) continue;
      for (const mode of ["light", "dark"] as Mode[]) {
        const { hex, oklch } = token[mode] as Colour;
        const paint = sums.paint(name, mode);
        const step = (text: string, at: number) => Number.parseInt(text.slice(at, at + 2), 16);
        const apart = Math.max(Math.abs(step(hex, 7) - paint.alpha * 255), ...(paint.alpha ? [1, 3, 5].map((at) => Math.abs(step(hex, at) - step(hexOf(paint), at))) : []));
        if (apart > 1 || Math.abs(oklch.alpha - paint.alpha) > 0.005) far.push(`${name}, ${mode}: ${hex} and ${hexOf(paint)} at ${paint.alpha}`);
      }
    }
    expect(far).toEqual([]);
  });

  it("says the same in the format of the Design Tokens Community Group", () => {
    for (const [name, data] of Object.entries(designTokens(file))) expect(written(name), `${name}. ${again}`).toEqual(JSON.parse(JSON.stringify(data)));
  });
  it("has everything it points at", () => {
    const tree = written("tokens.dtcg.json");
    const pointed = [...JSON.stringify(tree).matchAll(/"\{([^}]+)\}"/g)].map(([, path]) => path);
    expect(pointed.length).toBeGreaterThan(0);
    for (const path of pointed) expect(path.split(".").reduce((at, step) => at?.[step], tree)?.$value, path).toBeDefined();
  });
});

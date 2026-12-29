import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { classes } from "../scripts/classes.js";
import { pure } from "../scripts/pure.js";
import { readExports } from "../scripts/read.js";

describe("class names", async () => {
  const { names, sheet, rename } = await classes();
  const called = (name: string) => names.get(name)!;

  it("are shortened where they're classes, and only there", () => {
    const made = rename(`const a = <p className={cn("flex", on && "text-ink", className)} title="flex" />;`, "a.tsx");
    expect(made).toBe(`const a = <p className={cn("${called("flex")}", on && "${called("text-ink")}", className)} title="flex" />;`);
  });
  it("are found in tables of looks", () => {
    expect(rename(`const sizes = { md: "px-4", id: "flex" };`, "a.tsx")).toBe(`const sizes = { md: "${called("px-4")}", id: "flex" };`);
  });
  it("keep the ones the styles know by heart", () => {
    expect(rename(`<i className="bisel-spinner flex" />`, "a.tsx")).toBe(`<i className="bisel-spinner ${called("flex")}" />`);
  });
  it("stop at one that doesn't exist", () => {
    expect(() => rename(`<i className="flexx" />`, "a.tsx")).toThrow("a.tsx:1: there's no class called flexx");
  });
  it("have their rules below Tailwind's utilities, so a class of the reader's wins", () => {
    expect(sheet.indexOf("@layer theme, base, components, utilities")).toBeGreaterThan(-1);
    expect(sheet).not.toMatch(/@layer utilities \{/);
    expect(sheet).toMatch(new RegExp(`\\.${called("flex")} \\{\\s*display: flex`));
  });
});

describe("what's made as a file loads", () => {
  it("can be left out with its name", () => {
    expect(pure("const kept = new Map(all());", "a.ts")).toBe("const kept = /* @__PURE__ */ new Map(/* @__PURE__ */ all());");
    expect(pure("export const Row = memo(function Row() { return draw(); });", "a.ts")).toBe("export const Row = /* @__PURE__ */ memo(function Row() { return draw(); });");
  });
  it("leaves alone what only looks like it, and what's marked already", () => {
    for (const text of ["const f = () => make();", "listen(document);", "const a = /* @__PURE__ */ make();"]) expect(pure(text, "a.ts")).toBe(text);
  });
});

describe("what only makes text or a style", () => {
  it("can be called where a page is drawn on a server, so it isn't in a file for the browser", () => {
    const files = new Map(readExports().map(({ name, file }) => [name, file]));
    const called = ["buttonClass", "cn", "themeStyle", "themeCss", "formatAmount", "formatDate", "addDays", "contrast", "tagColorFor"];
    expect(called.filter((name) => readFileSync(resolve(import.meta.dirname, "..", files.get(name)!), "utf8").startsWith('"use client"'))).toEqual([]);
  });
});

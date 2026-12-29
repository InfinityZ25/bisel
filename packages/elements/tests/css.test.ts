import { expect, it } from "vitest";

// @ts-expect-error A script, without types.
import { seesPast } from "../scripts/css.mjs";

const selectors = (css: string) => (seesPast(`${css}{color:red}`) as string).split("{")[0];

/** What may be in between: a slot or an element, or one of those in a slot. */
const past = (before: string, after: string) => `${before}>${after},${before}>:where(bisel-slot,[data-bisel])>${after},${before}>:where(bisel-slot)>:where(bisel-slot,[data-bisel])>${after}`;

it("finds what's right inside, when it's in a slot", () => {
  expect(selectors(".bar > svg")).toBe(past(".bar", "svg"));
});
it("asks the element round it which one it is, and doesn't take what's alone in one for the first", () => {
  const [alone, first] = [":not(:where([data-bisel]>*))", ":not(:first-child)"];
  expect(selectors(`.group > button${first}`).split(",")).toEqual([`.group>button${first}${alone}`, `.group>:where([data-bisel])${first}>button`, `.group>:where(bisel-slot)>button${first}${alone}`, `.group>:where(bisel-slot)>:where([data-bisel])${first}>button`]);
});
it("finds a component that goes right inside another", () => {
  expect(selectors(".wheels > .bisel-wheel")).toBe(past(".wheels", ".bisel-wheel"));
});
it("leaves alone what's drawn by one component", () => {
  for (const each of [".tick path:first-child", ".a .b", ".row > .face", ".area>canvas"]) expect(selectors(each)).toBe(each.replace(" > ", ">"));
});

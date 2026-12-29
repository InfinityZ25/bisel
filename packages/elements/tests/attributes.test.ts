import { afterEach, expect, it, vi } from "vitest";

import { native, read, STAYS, TAKEN } from "../src/attributes.js";

afterEach(() => vi.restoreAllMocks());

it("reads an attribute by what its prop is", () => {
  expect(read("string", "7", "label")).toBe("7");
  expect(read("number", "7", "min")).toBe(7);
  expect(read("number", "", "min")).toBeUndefined();
  expect([read("boolean", "", "flush"), read("boolean", "false", "flush"), read("boolean", "flush", "flush")]).toEqual([true, false, true]);
  expect(["", "false", "12.5", "24rem"].map((each) => read("mixed", each, "height"))).toEqual([true, false, 12.5, "24rem"]);
  expect(read("data", '[{"label":"Oak","value":3}]', "data")).toEqual([{ label: "Oak", value: 3 }]);
});

it("takes a format from markup, as Intl has it, and no other function", () => {
  const format = read("function", '{"locale":"en","style":"currency","currency":"USD"}', "format") as (value: number) => string;
  expect(format(1200)).toBe("$1,200.00");
  expect(read("function", "alert(1)", "rowId")).toBeUndefined();
});

it("says so when an object was written out as words", () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(read("data", "[object Object]", "rows")).toBeUndefined();
  expect(warn.mock.calls[0][0]).toContain('"rows" isn\'t JSON');
});

it("gives the rest to the native element by the names React has for them", () => {
  expect(native("maxlength", "9")).toEqual(["maxLength", "9"]);
  expect(native("required", "")).toEqual(["required", true]);
  expect(native("disabled", "false")).toEqual(["disabled", false]);
  expect(native("type", null)).toEqual(["type", undefined]);
});

it("knows what stays on the element and what's taken off it", () => {
  for (const name of ["id", "class", "slot", "onclick", "data-row", "lang"]) expect(STAYS.test(name), name).toBe(true);
  for (const name of ["aria-label", "role", "title", "tabindex", "data-v-7ba5bd90"]) expect([STAYS.test(name), TAKEN.test(name)], name).toEqual([false, true]);
  for (const name of ["type", "placeholder", "href"]) expect([STAYS.test(name), TAKEN.test(name)], name).toEqual([false, false]);
});

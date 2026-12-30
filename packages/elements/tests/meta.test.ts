import { expect, it } from "vitest";

import { describe, eventName, kebab, type Entry } from "../src/meta.js";
import found from "../src/meta.json" with { type: "json" };
import { overrides } from "../src/overrides.js";

const all = found as unknown as Record<string, Entry>;
const of = (name: string) => describe(all[name], overrides[name]);

it("has an attribute for each prop, and an event for each thing that happens", () => {
  expect([kebab("maxHeight"), kebab("rowId"), eventName("onCheckedChange"), eventName("onClose")]).toEqual(["max-height", "row-id", "checked-change", "close"]);
  const { attrs, events, goes } = of("Table");
  expect(attrs["row-id"]).toBe("rowId");
  expect(events).toContain("onSelectedChange");
  expect(goes.onSelectedChange).toBe("selected");
});

it("leaves a control's value to the browser when the component does", () => {
  expect(of("Input").native).toBe("value");
  expect(of("Switch").native).toBe("checked");
  expect(of("Slider").native).toBeUndefined();
});

it("knows where a value goes back to, and what's drawn for each of several", () => {
  expect(of("Slider").starts).toEqual({ value: "defaultValue" });
  expect(of("SortableList").each).toEqual({ item: "renderItem" });
});

it("has no two elements by one name, and no override for a component that's gone", () => {
  const tags = Object.values(all).map(({ tag }) => tag);
  expect(new Set(tags).size).toBe(tags.length);
  expect(Object.keys(overrides).filter((name) => !all[name])).toEqual([]);
});

it("knows the functions of every handle by their names", () => {
  for (const [name, { handle }] of Object.entries(all)) for (const each of handle ?? []) expect(each, name).toMatch(/^[a-z]/);
});

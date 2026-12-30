import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { FrameNode, PluginAPI, RGBA, SolidPaint, Variable } from "@figma/plugin-typings/plugin-api-standalone.d.ts";
import { RED, file, kinds } from "./help.ts";

const WHITE = { r: 1, g: 1, b: 1, a: 1 };
const BLACK = { r: 0, g: 0, b: 0, a: 1 };

function theme(figma: PluginAPI) {
  const collection = figma.variables.createVariableCollection("Theme");
  collection.renameMode(collection.defaultModeId, "Light");
  const light = collection.defaultModeId;
  const dark = collection.addMode("Dark");
  const ink = figma.variables.createVariable("ink", collection, "COLOR");
  ink.setValueForMode(light, BLACK);
  ink.setValueForMode(dark, WHITE);
  return { collection, light, dark, ink };
}
const bound = (figma: PluginAPI, variable: Variable, paint: SolidPaint = RED) => figma.variables.setBoundVariableForPaint(paint, "color", variable);
const colour = (node: { fills: unknown }) => (node.fills as SolidPaint[])[0]!.color;

describe("values", () => {
  test("a new one says something in every mode, and a new mode what the last one did (seen in Figma)", async () => {
    const { figma } = await file();
    const collection = figma.variables.createVariableCollection("Sizes");
    assert.deepEqual(collection.modes.map((m) => m.name), ["Mode 1"]);
    const all = (["COLOR", "FLOAT", "STRING", "BOOLEAN"] as const).map((type) => figma.variables.createVariable(type, collection, type));
    assert.deepEqual(all.map((v) => v.valuesByMode[collection.defaultModeId]), [WHITE, 0, "String value", false]);
    all[1]!.setValueForMode(collection.defaultModeId, 7);
    const next = collection.addMode("Wide");
    assert.equal(all[1]!.valuesByMode[next], 7);
  });

  test("the type has to be right, and so has the mode", async () => {
    const { figma } = await file();
    const { collection, light, ink } = theme(figma);
    const size = figma.variables.createVariable("size", collection, "FLOAT");
    const wrong = { message: `in setValueForMode: Mismatched variable resolved type for mode ${light}` };
    assert.throws(() => size.setValueForMode(light, "4"), wrong);
    assert.throws(() => ink.setValueForMode(light, 4), wrong);
    assert.throws(() => ink.setValueForMode(light, figma.variables.createVariableAlias(size)), wrong);
    assert.throws(() => ink.setValueForMode(light, { r: 2, g: 0, b: 0 }), /Too big: expected number to be <=1 at r/);
    assert.throws(() => size.setValueForMode("9:9", 4), { message: "in setValueForMode: mode with id 9:9 not defined for variable" });
    assert.throws(() => size.setValueForMode("Light", 4), { message: "in setValueForMode: Invalid mode id Light" });
    assert.throws(() => size.setValueForMode(light, { type: "VARIABLE_ALIAS", id: "VariableID:9:9" }), { message: "in setValueForMode: aliased variable with ID VariableID:9:9 does not exist" });
  });

  test("names can't be taken, empty, or have dots", async () => {
    const { figma } = await file();
    const { collection, ink } = theme(figma);
    assert.throws(() => figma.variables.createVariable("ink", collection, "FLOAT"), { message: "in createVariable: duplicate variable name" });
    assert.throws(() => figma.variables.createVariable("space/0.5", collection, "FLOAT"), { message: "in createVariable: invalid variable name" });
    assert.throws(() => (ink.name = "{ink}"), { message: "in set_name: invalid variable name" });
    figma.variables.createVariable("ink", figma.variables.createVariableCollection("Theme"), "COLOR");
  });

  test("scopes are the type's own (seen in Figma)", async () => {
    const { figma } = await file();
    const { collection, ink } = theme(figma);
    assert.deepEqual(ink.scopes, ["ALL_SCOPES"]);
    ink.scopes = ["TEXT_FILL", "STROKE_COLOR"];
    assert.throws(() => (ink.scopes = ["GAP"]), { message: "in set_scopes: Invalid scope for this variable type" });
    assert.throws(() => (ink.scopes = ["ALL_SCOPES", "TEXT_FILL"]), { message: "in set_scopes: If ALL_SCOPES is set, other scopes cannot be set" });
    assert.throws(() => (ink.scopes = ["ALL_FILLS", "TEXT_FILL"]), { message: "in set_scopes: If ALL_FILLS is set, other fill scopes cannot be set" });
    assert.throws(() => (ink.scopes = ["TEXT_FILL", "TEXT_FILL"]), { message: "in set_scopes: Duplicate scopes" });
    assert.throws(() => (ink.scopes = ["EVERYTHING" as never]), /Invalid option/);
    assert.deepEqual(ink.scopes, ["TEXT_FILL", "STROKE_COLOR"]);
    figma.variables.createVariable("gap", collection, "FLOAT").scopes = ["GAP"];
  });

  test("a colour at an opacity counts in hundredths, and only a whole colour takes it", async () => {
    const { figma } = await file();
    const { collection, light, ink } = theme(figma);
    const much = figma.variables.createVariable("much", collection, "FLOAT");
    much.setValueForMode(light, 40);
    const faint = figma.variables.createVariable("faint", collection, "COLOR");
    const frame = figma.createFrame();
    const read = () => faint.resolveForConsumer(frame).value as RGBA;
    faint.setValueForMode(light, { color: figma.variables.createVariableAlias(ink), opacity: figma.variables.createVariableAlias(much) });
    assert.equal(read().a, 0.4);
    ink.setValueForMode(light, { ...BLACK, a: 0.5 });
    assert.equal(read().a, 0.5);
    assert.throws(() => faint.setValueForMode(light, { color: figma.variables.createVariableAlias(much), opacity: 50 }), /COMPOSE_COLOR's first argument/);
  });

  test("a loop is ignored without a word, and noted here", async () => {
    const { figma, sim } = await file();
    const { collection, light, ink } = theme(figma);
    const other = figma.variables.createVariable("other", collection, "COLOR");
    other.setValueForMode(light, figma.variables.createVariableAlias(ink));
    ink.setValueForMode(light, figma.variables.createVariableAlias(other));
    assert.deepEqual(ink.valuesByMode[light], BLACK);
    assert.ok(kinds(sim.notes()).includes("alias-loop"));
  });
});

describe("on a node", () => {
  test("a paint follows its variable in the mode of whoever's nearest", async () => {
    const { figma } = await file();
    const { collection, light, dark, ink } = theme(figma);
    const [outer, inner] = [figma.createFrame(), figma.createFrame()];
    outer.appendChild(inner);
    inner.fills = [bound(figma, ink)];
    assert.deepEqual(colour(inner), { r: 0, g: 0, b: 0 });
    outer.setExplicitVariableModeForCollection(collection, dark);
    assert.deepEqual(colour(inner), { r: 1, g: 1, b: 1 });
    assert.deepEqual(inner.resolvedVariableModes, { [collection.id]: dark });
    inner.setExplicitVariableModeForCollection(collection, light);
    assert.deepEqual(colour(inner), { r: 0, g: 0, b: 0 });
    inner.clearExplicitVariableModeForCollection(collection);
    assert.deepEqual(inner.explicitVariableModes, {});
    assert.deepEqual(inner.boundVariables!.fills, [{ type: "VARIABLE_ALIAS", id: ink.id }]);
    assert.throws(() => inner.setExplicitVariableModeForCollection(collection, "9:9"), /Could not find modeId 9:9/);
  });

  test("modes reach into instances, through every alias on the way", async () => {
    const { figma } = await file();
    const { collection, light, dark } = theme(figma);
    const paints = figma.variables.createVariableCollection("Paints");
    const [day, night] = [["day", WHITE], ["night", BLACK]].map(([name, value]) => {
      const variable = figma.variables.createVariable(name as string, paints, "COLOR");
      variable.setValueForMode(paints.defaultModeId, value as RGBA);
      return variable;
    }) as [Variable, Variable];
    const page = figma.variables.createVariable("page", collection, "COLOR");
    page.setValueForMode(light, figma.variables.createVariableAlias(day));
    page.setValueForMode(dark, figma.variables.createVariableAlias(night));
    const component = figma.createComponent();
    component.fills = [bound(figma, page)];
    const instance = component.createInstance();
    instance.setExplicitVariableModeForCollection(collection, dark);
    assert.deepEqual([colour(component), colour(instance)], [{ r: 1, g: 1, b: 1 }, { r: 0, g: 0, b: 0 }]);
  });

  test("the paint that's given back is the one that's bound", async () => {
    const { figma } = await file();
    const { ink } = theme(figma);
    const paint = { ...RED };
    const made = bound(figma, ink, paint);
    assert.equal("boundVariables" in paint, false);
    assert.deepEqual(made.boundVariables, { color: { type: "VARIABLE_ALIAS", id: ink.id } });
    assert.throws(() => figma.createFrame().setBoundVariable("fills" as never, ink), { message: "in setBoundVariable: fills and strokes variable bindings must be set on paints directly" });
    assert.throws(() => bound(figma, ink, { type: "GRADIENT_LINEAR", gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: [] } as never), /solid paints/);
  });

  test("bound a second time it may show the colour it was given, which is noted (seen in Figma)", async () => {
    const { figma, sim } = await file();
    const { ink } = theme(figma);
    const frame = figma.createFrame();
    frame.fills = [bound(figma, ink)];
    assert.ok(!kinds(sim.notes()).includes("bound-again"));
    frame.fills = [bound(figma, ink)];
    assert.ok(kinds(sim.notes()).includes("bound-again"));
    const other = figma.createFrame();
    other.fills = [bound(figma, ink)];
    other.fills = [];
    other.fills = [bound(figma, ink)];
    other.fills = [bound(figma, ink, { type: "SOLID", color: { r: 0, g: 0, b: 0 } })];
    assert.equal(kinds(sim.notes()).filter((kind) => kind === "bound-again").length, 1);
  });

  test("a size follows too, and is laid out again when it changes", async () => {
    const { figma } = await file();
    const { collection, light, dark } = theme(figma);
    const gap = figma.variables.createVariable("gap", collection, "FLOAT");
    gap.setValueForMode(light, 8);
    gap.setValueForMode(dark, 20);
    const row = figma.createFrame();
    row.layoutMode = "HORIZONTAL";
    row.appendChild(figma.createRectangle());
    row.appendChild(figma.createRectangle());
    row.setBoundVariable("itemSpacing", gap);
    assert.deepEqual([row.itemSpacing, row.width], [8, 208]);
    row.setExplicitVariableModeForCollection(collection, dark);
    assert.deepEqual([row.itemSpacing, row.width], [20, 220]);
    row.itemSpacing = 1;
    assert.equal(row.boundVariables!.itemSpacing, undefined);
    row.children[0]!.setBoundVariable("width", gap);
    assert.equal(row.width, 20 + 1 + 100);
    assert.throws(() => row.setBoundVariable("itemSpacing", figma.variables.createVariable("s", collection, "STRING")), { message: "in setBoundVariable: variable of resolved type 'STRING' cannot be bound to 'itemSpacing'" });
  });

  test("an opacity is read in hundredths, and four corners are four (seen in Figma)", async () => {
    const { figma, sim } = await file();
    const { collection, light } = theme(figma);
    const half = figma.variables.createVariable("half", collection, "FLOAT");
    half.setValueForMode(light, 50);
    const node = figma.createRectangle();
    node.setBoundVariable("opacity", half);
    assert.equal(node.opacity, 0.5);
    node.setBoundVariable("cornerRadius", half);
    assert.deepEqual(Object.keys(node.boundVariables!).sort(), ["bottomLeftRadius", "bottomRightRadius", "opacity", "topLeftRadius", "topRightRadius"]);
    node.setBoundVariable("cornerRadius", null);
    assert.equal(node.cornerRadius, 50);
    assert.ok(node.boundVariables!.topLeftRadius);
    assert.ok(kinds(sim.notes()).includes("unbind-all"));
    node.setBoundVariable("topLeftRadius", null);
    node.topLeftRadius = 4;
    assert.equal(node.cornerRadius, figma.mixed);
  });

  test("an effect loses its spread on the way (seen in Figma)", async () => {
    const { figma, sim } = await file();
    const { ink } = theme(figma);
    const shadow = { type: "DROP_SHADOW", color: { r: 0, g: 0, b: 0, a: 1 }, offset: { x: 0, y: 1 }, radius: 2, spread: 4, visible: true, blendMode: "NORMAL" } as const;
    const made = figma.variables.setBoundVariableForEffect(shadow, "color", ink) as typeof shadow;
    assert.equal(made.spread, 0);
    assert.ok(kinds(sim.notes()).includes("spread-lost"));
    assert.throws(() => figma.variables.setBoundVariableForEffect({ type: "LAYER_BLUR", blurType: "NORMAL", radius: 2, visible: true }, "color", ink), /Invalid option: expected one of "radius"/);
    assert.throws(() => figma.variables.setBoundVariableForEffect(shadow, "radius", ink), { message: "in setBoundVariableForEffect: can only bind float variables to radius" });
  });

  test("a property and a variant can follow one", async () => {
    const { figma } = await file();
    const { collection, light, dark } = theme(figma);
    const word = figma.variables.createVariable("word", collection, "STRING");
    word.setValueForMode(light, "Day");
    word.setValueForMode(dark, "Night");
    const list = ["Day", "Night"].map((name) => Object.assign(figma.createComponent(), { name: `Time=${name}` }));
    const set = figma.combineAsVariants(list, figma.currentPage);
    const label = set.addComponentProperty("Label", "TEXT", "?");
    const instance = list[0]!.createInstance();
    instance.setProperties({ Time: figma.variables.createVariableAlias(word), [label]: figma.variables.createVariableAlias(word) });
    assert.equal(instance.componentProperties[label]!.value, "Day");
    instance.setExplicitVariableModeForCollection(collection, dark);
    assert.equal(await instance.getMainComponentAsync(), list[1]);
    assert.deepEqual(instance.componentProperties[label], { type: "TEXT", value: "Night", boundVariables: { value: { type: "VARIABLE_ALIAS", id: word.id } } });
  });
});

describe("styles", () => {
  test("a layer wears one until it's painted by hand", async () => {
    const { figma } = await file();
    const { ink } = theme(figma);
    const style = figma.createPaintStyle();
    style.name = "Ink/1";
    style.paints = [bound(figma, ink)];
    const frame: FrameNode = figma.createFrame();
    await frame.setFillStyleIdAsync(style.id);
    assert.equal(frame.fillStyleId, style.id);
    assert.deepEqual(colour(frame), { r: 0, g: 0, b: 0 });
    style.paints = [RED];
    assert.deepEqual(colour(frame), RED.color);
    assert.deepEqual(await style.getStyleConsumersAsync(), [{ node: frame, fields: ["fillStyleId"] }]);
    frame.fills = [];
    assert.equal(frame.fillStyleId, "");
    await assert.rejects(frame.setFillStyleIdAsync("S:nothing,"), /in setFillStyleIdAsync: Cannot find paint style/);
    await assert.rejects(frame.setEffectStyleIdAsync(style.id), /Cannot find effect style/);
    assert.deepEqual((await figma.getLocalPaintStylesAsync()).map((s) => s.name), ["Ink/1"]);
  });

  test("a text style says the font, and lets go of the range that's changed", async () => {
    const { figma } = await file();
    const style = figma.createTextStyle();
    style.fontName = { family: "Geist", style: "SemiBold" };
    style.fontSize = 20;
    style.lineHeight = { unit: "PIXELS", value: 28 };
    const text = figma.createText();
    text.characters = "Heading\nand more";
    await text.setTextStyleIdAsync(style.id);
    assert.deepEqual([text.fontSize, text.height, text.textStyleId], [20, 56, style.id]);
    style.fontSize = 24;
    assert.equal(text.fontSize, 24);
    text.setRangeFontSize(8, 11, 12);
    assert.equal(text.textStyleId, figma.mixed);
    assert.equal(text.getRangeTextStyleId(0, 7), style.id);
    assert.equal(text.getRangeTextStyleId(8, 11), "");
    text.setRangeFills(0, 3, [RED]);
    assert.equal(text.getRangeTextStyleId(0, 3), style.id);
  });

  test("are kept in order inside their folder", async () => {
    const { figma } = await file();
    const [a, b, c, d] = ["A/one", "A/two", "B/three", "alone"].map((name) => Object.assign(figma.createEffectStyle(), { name })) as [never, never, never, never];
    const names = async () => (await figma.getLocalEffectStylesAsync()).map((s) => s.name);
    figma.moveLocalEffectStyleAfter(a, b);
    assert.deepEqual(await names(), ["alone", "A/two", "A/one", "B/three"]);
    assert.throws(() => figma.moveLocalEffectStyleAfter(a, c), { message: "in moveLocalEffectStyleAfter: Target and reference node must live in the same folder." });
    figma.moveLocalEffectStyleAfter(a, null);
    assert.deepEqual(await names(), ["alone", "A/one", "A/two", "B/three"]);
    void d;
  });
});

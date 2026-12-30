/*
 * Figma's own examples, run as they stand in its documentation. Whatever they
 * say comes out has to come out here.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { ComponentSetNode, InstanceNode, SlotNode } from "@figma/plugin-typings/plugin-api-standalone.d.ts";
import { file, size } from "./help.ts";

/** From "Editing Properties": the better clone function. */
function clone<T>(value: T): T {
  const type = typeof value;
  if (value === null) return null as T;
  if (type === "undefined" || type === "number" || type === "string" || type === "boolean") return value;
  if (type === "object") {
    if (value instanceof Array) return value.map((x) => clone(x)) as T;
    if (value instanceof Uint8Array) return new Uint8Array(value) as T;
    const o: Record<string, unknown> = {};
    for (const key in value) o[key] = clone(value[key]);
    return o as T;
  }
  throw new Error("unknown");
}

test("Editing Properties: change fills", async () => {
  const { figma } = await file();
  const rect = figma.createRectangle();
  const fills = clone(rect.fills) as unknown as { color: { r: number } }[];
  fills[0]!.color.r = 0.5;
  rect.fills = fills as never;
  assert.equal((rect.fills as unknown as typeof fills)[0]!.color.r, 0.5);
  figma.currentPage.selection = figma.currentPage.selection.concat(rect);
  assert.deepEqual(figma.currentPage.selection, [rect]);
});

test("Working with Component Properties: boolean, text, swap and variant", async () => {
  const { figma } = await file();
  const component = figma.createComponent();
  component.name = "Size=Small, State=Default";
  const [icon, other] = [figma.createComponent(), figma.createComponent()];
  const nested = icon.createInstance();
  const text = figma.createText();
  text.characters = "Label";
  component.appendChild(nested);
  component.appendChild(text);
  const visible = component.addComponentProperty("IconVisible", "BOOLEAN", false);
  nested.componentPropertyReferences = { visible };
  assert.equal(nested.visible, false);
  const label = component.addComponentProperty("ButtonText", "TEXT", "Label");
  text.componentPropertyReferences = { characters: label };
  const swap = component.addComponentProperty("ButtonIcon", "INSTANCE_SWAP", icon.id, { preferredValues: [{ type: "COMPONENT", key: other.key }] });
  nested.componentPropertyReferences = { visible, mainComponent: swap };
  assert.match(swap, /^ButtonIcon#/);

  const componentSet: ComponentSetNode = figma.combineAsVariants([component], figma.currentPage);
  const largeHoverVariant = figma.createComponent();
  largeHoverVariant.name = "Size=Large, State=Hover";
  componentSet.appendChild(largeHoverVariant);
  assert.deepEqual(largeHoverVariant.variantProperties, { Size: "Large", State: "Hover" });

  const instance = component.createInstance();
  instance.setProperties({ [visible]: true });
  assert.equal(instance.componentProperties[visible]!.value, true);
  const renamed = componentSet.editComponentProperty(swap, { name: "PrimaryButtonIcon", defaultValue: other.id });
  assert.match(renamed, /^PrimaryButtonIcon#/);
  componentSet.deleteComponentProperty(renamed);
  assert.equal(renamed in componentSet.componentPropertyDefinitions, false);
});

test("Working with Component Properties: slots", async () => {
  const { figma } = await file();
  const component = figma.createComponent();
  const slotNode = component.createSlot();
  slotNode.appendChild(figma.createEllipse());
  const propId = (slotNode.componentPropertyReferences as unknown as { slotContentId: string }).slotContentId;
  component.editComponentProperty(propId, { preferredValues: [], description: "Slot description", slotSettings: {} });
  const instanceNode: InstanceNode = component.createInstance();
  const inside = instanceNode.children[0] as SlotNode;
  inside.appendChild(figma.createRectangle());
  assert.equal(inside.children.length, 2);
  inside.resetSlot();
  assert.deepEqual(inside.children.map((n) => n.type), ["ELLIPSE"]);
});

test("Working with Variables: a collection with two modes, and styles that follow it", async () => {
  const { figma } = await file();
  const collection = figma.variables.createVariableCollection("new-collection");
  collection.renameMode(collection.modes[0]!.modeId, "light");
  const colorVariable = figma.variables.createVariable("color-variable", collection, "COLOR");
  colorVariable.name = "text-primary";
  collection.name = "semantic colors";
  const lightModeId = collection.modes[0]!.modeId;
  const darkModeId = collection.addMode("dark");
  colorVariable.setValueForMode(lightModeId, { r: 0, g: 0, b: 0 });
  colorVariable.setValueForMode(darkModeId, { r: 1, g: 1, b: 1 });

  const widthVariable = figma.variables.createVariable("width-variable", collection, "FLOAT");
  widthVariable.setValueForMode(lightModeId, 64);
  const node = figma.createRectangle();
  node.setBoundVariable("width", widthVariable);
  assert.equal(widthVariable.resolveForConsumer(node).value, node.width);

  const style = figma.createPaintStyle();
  style.paints = [{ type: "SOLID", color: { r: 1, g: 0, b: 0 } }];
  const paintsCopy = clone(style.paints) as { type: "SOLID"; color: { r: number; g: number; b: number } }[];
  paintsCopy[0] = figma.variables.setBoundVariableForPaint(paintsCopy[0]!, "color", colorVariable);
  style.paints = paintsCopy;
  assert.deepEqual(style.boundVariables, { paints: [{ type: "VARIABLE_ALIAS", id: colorVariable.id }] });

  const countVar = figma.variables.createVariable("count-variable", collection, "FLOAT");
  const frame = figma.createFrame();
  frame.layoutGrids = [{ pattern: "COLUMNS", alignment: "STRETCH", gutterSize: 8, count: 4 }];
  const grids = clone(frame.layoutGrids) as never[];
  grids[0] = figma.variables.setBoundVariableForLayoutGrid(grids[0]!, "count", countVar) as never;
  frame.layoutGrids = grids;
  assert.deepEqual(frame.boundVariables!.layoutGrids, [{ type: "VARIABLE_ALIAS", id: countVar.id }]);
});

test("Working with Variables: a family for a text, and a style for part of it", async () => {
  const { figma } = await file({ fonts: [{ family: "Roboto", styles: ["Regular", "Bold"] }], bare: true });
  const collection = figma.variables.createVariableCollection("new-collection");
  const modeId = collection.modes[0]!.modeId;
  const fontFamilyVar = figma.variables.createVariable("fontFamily", collection, "STRING");
  fontFamilyVar.setValueForMode(modeId, "Roboto");
  const fontStyleVar = figma.variables.createVariable("fontStyle", collection, "STRING");
  fontStyleVar.setValueForMode(modeId, "Bold");
  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  const text = figma.createText();
  text.characters = "Hello world!";
  assert.throws(() => text.setBoundVariable("fontFamily", fontFamilyVar), /unloaded font "Roboto Regular"/);
  await figma.loadFontAsync({ family: "Roboto", style: "Regular" });
  await figma.loadFontAsync({ family: "Inter", style: "Bold" });
  text.setRangeBoundVariable(0, 5, "fontStyle", fontStyleVar);
  assert.deepEqual(text.getRangeBoundVariable(0, 5, "fontStyle"), { type: "VARIABLE_ALIAS", id: fontStyleVar.id });
  assert.equal(text.getRangeBoundVariable(0, 6, "fontStyle"), figma.mixed);
  assert.deepEqual(text.getStyledTextSegments(["boundVariables", "fontName"]).map((s) => [s.characters, s.fontName.style, Object.keys(s.boundVariables!)]), [["Hello", "Bold", ["fontStyle"]], [" world!", "Regular", []]]);
});

test("strokesIncludedInLayout and counterAxisSizingMode: the drawings in the typings", async () => {
  const { figma } = await file();
  const parentFrame = figma.createFrame();
  const child2 = figma.createFrame();
  child2.resize(100, 200);
  parentFrame.appendChild(figma.createFrame());
  parentFrame.appendChild(child2);
  parentFrame.layoutMode = "HORIZONTAL";
  assert.deepEqual(size(parentFrame), [200, 100]);
  parentFrame.counterAxisSizingMode = "AUTO";
  assert.deepEqual(size(parentFrame), [200, 200]);
  parentFrame.strokes = [{ type: "SOLID", color: { r: 0, g: 0, b: 0 } }];
  parentFrame.strokeWeight = 10;
  assert.deepEqual(size(parentFrame), [200, 200]);
  parentFrame.strokesIncludedInLayout = true;
  assert.deepEqual(size(parentFrame), [220, 220]);
});

test("reactions: a button that shows and hides a frame", async () => {
  const { figma } = await file();
  const collection = figma.variables.createVariableCollection("prototyping");
  const modeId = collection.modes[0]!.modeId;
  const showVariable = figma.variables.createVariable("show", collection, "BOOLEAN");
  showVariable.setValueForMode(modeId, true);
  const parentFrame = figma.createFrame();
  parentFrame.resize(350, 200);
  const toggleButton = figma.createFrame();
  parentFrame.appendChild(toggleButton);
  toggleButton.x = 50;
  toggleButton.y = 50;
  toggleButton.layoutMode = "HORIZONTAL";
  toggleButton.layoutSizingHorizontal = "HUG";
  toggleButton.layoutSizingVertical = "HUG";
  toggleButton.fills = [{ type: "SOLID", color: { r: 0, g: 1, b: 0 } }];
  const text = figma.createText();
  await figma.loadFontAsync(text.fontName as never);
  text.characters = "Click me";
  toggleButton.appendChild(text);
  const frame = figma.createFrame();
  parentFrame.appendChild(frame);
  frame.setBoundVariable("visible", showVariable);
  const set = (value: boolean) => ({ type: "SET_VARIABLE", variableId: showVariable.id, variableValue: { resolvedType: "BOOLEAN", type: "BOOLEAN", value } }) as const;
  await toggleButton.setReactionsAsync([
    {
      trigger: { type: "ON_CLICK" },
      actions: [
        {
          type: "CONDITIONAL",
          conditionalBlocks: [
            {
              condition: {
                type: "EXPRESSION",
                resolvedType: "BOOLEAN",
                value: {
                  expressionArguments: [
                    { type: "VARIABLE_ALIAS", resolvedType: "BOOLEAN", value: { type: "VARIABLE_ALIAS", id: showVariable.id } },
                    { type: "BOOLEAN", resolvedType: "BOOLEAN", value: true },
                  ],
                  expressionFunction: "EQUALS",
                },
              },
              actions: [set(false)],
            },
            { actions: [set(true)] },
          ],
        },
      ],
    },
  ]);
  assert.equal(toggleButton.reactions.length, 1);
  showVariable.setValueForMode(modeId, false);
  assert.equal(frame.visible, false);
  await assert.rejects(toggleButton.setReactionsAsync([{ trigger: { type: "ON_CLICK" }, actions: [{ type: "NODE", destinationId: frame.id, navigation: "CHANGE_TO", transition: null }] }]), /in setReactionsAsync: CHANGE_TO can only go to another variant/);
  await assert.rejects(toggleButton.setReactionsAsync([{ trigger: { type: "ON_TAP" as never }, actions: [] }]), /Invalid option/);
});

test("figma.util reads CSS colours", async () => {
  const { figma } = await file();
  assert.deepEqual(figma.util.rgb("#FF00FF"), { r: 1, g: 0, b: 1 });
  assert.deepEqual(figma.util.rgba("rgb(25% 25% 25% / 0.5)"), { r: 0.25, g: 0.25, b: 0.25, a: 0.5 });
  assert.deepEqual(figma.util.solidPaint("#FF00FF88", { type: "SOLID", color: { r: 0, g: 0, b: 0 }, visible: false }), { type: "SOLID", color: { r: 1, g: 0, b: 1 }, visible: false, opacity: 136 / 255 });
  // What Chromium 161 paints for the same words.
  const near = (css: string, r: number, g: number, b: number) => {
    const c = figma.util.rgb(css);
    assert.deepEqual([c.r, c.g, c.b].map((n) => Math.round(n * 255)), [r, g, b], css);
  };
  near("oklch(40.1% 0.123 21.57)", 125, 36, 41);
  near("lab(50% 40 20)", 185, 88, 87);
  near("hsl(210 50% 40%)", 51, 102, 153);
  near("oklab(60% 0.1 -0.1)", 159, 99, 186);
  near("oklch(52% 0.11 215)", 0, 120, 144);
  assert.throws(() => figma.util.rgb("lch(50% 70 50)"), { message: "in rgb: failed to parse color: lch(50% 70 50)" });
});

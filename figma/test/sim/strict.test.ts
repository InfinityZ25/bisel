/*
 * What Figma refuses, in its own words. Each is in its documentation, its
 * guide for agents, or was seen in Figma: README.md says which is which.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { FrameNode, PageNode, SceneNode } from "@figma/plugin-typings/plugin-api-standalone.d.ts";
import { RED, file, kinds, size } from "./help.ts";

const anything = (value: unknown) => value as never;

describe("values", () => {
  test("colours go from 0 to 1, and a paint has no alpha in its colour", async () => {
    const { figma } = await file();
    const node = figma.createRectangle();
    assert.throws(() => (node.fills = [{ type: "SOLID", color: { r: 255, g: 0, b: 0 } }]), { message: 'in set_fills: Property "fills" failed validation: Too big: expected number to be <=1 at [0].color.r' });
    assert.throws(() => (node.fills = [{ type: "SOLID", color: anything({ r: 1, g: 1, b: 1, a: 0.1 }) }]), { message: "in set_fills: Property \"fills\" failed validation: Unrecognized key(s) in object: 'a' at [0].color" });
    assert.throws(() => (node.fills = [anything({ type: "GRADIENT_LINEAR", gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: [{ position: 0, color: { r: 0, g: 0, b: 0 } }] })]), /Required value missing at \[0\]\.gradientStops\[0\]\.color\.a/);
    assert.throws(() => (node.fills = [anything({ type: "GRADIENT_LINEAR", gradientTransform: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], gradientStops: [] })]), /Too big: expected array to have exactly 2 items at \[0\]\.gradientTransform/);
    assert.throws(() => (node.fills = anything([{ type: "GLITTER" }])), /Invalid option: expected one of .* at \[0\]\.type/);
    assert.throws(() => (node.opacity = anything("half")), /Expected number, received string/);
    assert.throws(() => (node.opacity = 1.2), /Too big: expected number to be <=1/);
    assert.throws(() => (node.cornerRadius = -1), /Too small: expected number to be >=0/);
  });

  test("an effect has to be whole", async () => {
    const { figma } = await file();
    const node = figma.createFrame();
    const shadow = { type: "DROP_SHADOW", color: { r: 0, g: 0, b: 0, a: 0.2 }, offset: { x: 0, y: 1 }, radius: 2, visible: true, blendMode: "NORMAL" } as const;
    node.effects = [shadow];
    assert.deepEqual(node.effects[0], { ...shadow, spread: 0, showShadowBehindNode: false, boundVariables: {} });
    for (const missing of ["visible", "blendMode", "offset"]) assert.throws(() => (node.effects = [anything({ ...shadow, [missing]: undefined })]), new RegExp(`Required value missing at \\[0\\]\\.${missing}`));
    assert.throws(() => (node.effects = [anything({ ...shadow, color: { r: 0, g: 0, b: 0 } })]), /Required value missing at \[0\]\.color\.a/);
    assert.throws(() => (node.effects = [{ ...shadow, radius: -1 }]), /Too small/);
    node.effects = [anything({ type: "BACKGROUND_BLUR", radius: 16, visible: true })];
    assert.equal((node.effects[0] as { blurType: string }).blurType, "NORMAL");
    node.effects = [{ type: "GLASS", visible: true, lightIntensity: 0.5, lightAngle: -45, refraction: 0.8, depth: 20, dispersion: 0.2, radius: 4 }];
    assert.throws(() => (node.effects = [{ type: "GLASS", visible: true, lightIntensity: 0.5, lightAngle: 0, refraction: 2, depth: 20, dispersion: 0, radius: 4 }]), /Too big: expected number to be <=1 at \[0\]\.refraction/);
    assert.throws(() => (node.effects = [anything({ type: "NOISE", noiseType: "MONOTONE", color: { r: 0, g: 0, b: 0, a: 1 }, visible: true, blendMode: "NORMAL", noiseSize: 1, noiseSizeVector: { x: 3, y: 1 }, density: 0.5 })]), /noiseSize \(1\) does not match noiseSizeVector.x \(3\)/);
  });

  test("what's read is frozen, and only what's written counts", async () => {
    const { figma } = await file();
    const node = figma.createFrame();
    assert.throws(() => (node.fills as unknown[]).push(RED), TypeError);
    assert.throws(() => ((node.fills as unknown as { color: { r: number } }[])[0]!.color.r = 0), TypeError);
    assert.throws(() => (node.children as unknown[]).push(node), TypeError);
    const paints = JSON.parse(JSON.stringify(node.fills)) as { color: { r: number } }[];
    paints[0]!.color.r = 0;
    node.fills = anything(paints);
    paints[0]!.color.r = 1;
    assert.equal((node.fills as unknown as { color: { r: number } }[])[0]!.color.r, 0);
  });

  test("names of choices are the exact ones", async () => {
    const { figma } = await file();
    const frame = figma.createFrame();
    frame.layoutMode = "HORIZONTAL";
    assert.throws(() => (frame.counterAxisAlignItems = anything("STRETCH")), { message: 'in set_counterAxisAlignItems: Property "counterAxisAlignItems" failed validation: Invalid option: expected one of "MIN"|"MAX"|"CENTER"|"BASELINE"' });
    assert.throws(() => (frame.counterAxisSizingMode = anything("FILL")), /expected one of "FIXED"\|"AUTO"/);
    assert.throws(() => (frame.layoutSizingVertical = anything("AUTO")), /expected one of "FIXED"\|"HUG"\|"FILL"/);
    assert.throws(() => (frame.layoutGrow = 2), /expected one of 0\|1/);
    frame.layoutMode = "VERTICAL";
    assert.throws(() => (frame.counterAxisAlignItems = "BASELINE"), /only be set on horizontal/);
  });
});

describe("auto layout", () => {
  test("HUG and FILL need a flow to be in", async () => {
    const { figma } = await file();
    const loose = figma.createFrame();
    assert.throws(() => (loose.layoutSizingHorizontal = "FILL"), { message: "in set_layoutSizingHorizontal: node must be an auto-layout frame or a child of an auto-layout frame" });
    assert.throws(() => (loose.layoutSizingVertical = "HUG"), { message: "in set_layoutSizingVertical: node must be an auto-layout frame or a child of an auto-layout frame" });
    const row = figma.createFrame();
    row.layoutMode = "HORIZONTAL";
    assert.throws(() => (row.layoutSizingHorizontal = "FILL"), { message: "in set_layoutSizingHorizontal: FILL can only be set on children of auto-layout frames" });
    const rect = figma.createRectangle();
    row.appendChild(rect);
    assert.throws(() => (rect.layoutSizingHorizontal = "HUG"), { message: "in set_layoutSizingHorizontal: HUG can only be set on auto-layout frames or text children of auto-layout frames" });
    rect.layoutPositioning = "ABSOLUTE";
    assert.throws(() => (rect.layoutSizingHorizontal = "FILL"), { message: "in set_layoutSizingHorizontal: FILL cannot be set on absolute positioned auto-layout children" });
    assert.throws(() => (loose.layoutPositioning = "ABSOLUTE"), /parent node has layoutMode !== NONE/);
  });

  test("the four older properties follow the two newer ones (measured)", async () => {
    const { figma } = await file();
    const column = figma.createFrame();
    column.layoutMode = "VERTICAL";
    column.resize(300, 300);
    column.primaryAxisSizingMode = "FIXED";
    const inner = figma.createFrame();
    inner.layoutMode = "HORIZONTAL";
    column.appendChild(inner);
    const read = () => [inner.layoutSizingHorizontal, inner.layoutSizingVertical, inner.layoutGrow, inner.layoutAlign, inner.primaryAxisSizingMode, inner.counterAxisSizingMode];
    inner.layoutSizingHorizontal = "FILL";
    inner.layoutSizingVertical = "HUG";
    assert.deepEqual(read(), ["FILL", "HUG", 0, "STRETCH", "FIXED", "AUTO"]);
    inner.layoutSizingVertical = "FILL";
    assert.deepEqual(read(), ["FILL", "FILL", 1, "STRETCH", "FIXED", "FIXED"]);
    assert.deepEqual(size(inner), [300, 300]);
  });

  test("resize fixes the side it changes (measured)", async () => {
    const { figma } = await file();
    const row = figma.createFrame();
    row.layoutMode = "HORIZONTAL";
    row.counterAxisSizingMode = "AUTO";
    const inside = figma.createRectangle();
    inside.resize(50, 100);
    row.appendChild(inside);
    row.resize(50, 120);
    assert.deepEqual([row.layoutSizingHorizontal, row.layoutSizingVertical], ["HUG", "FIXED"]);
    row.resize(150, 120);
    assert.deepEqual([row.layoutSizingHorizontal, row.width], ["FIXED", 150]);
  });

  test("what does nothing is noted", async () => {
    const { figma, sim } = await file();
    const row = figma.createFrame();
    row.layoutMode = "HORIZONTAL";
    const child = figma.createRectangle();
    row.appendChild(child);
    child.x = 40;
    assert.equal(child.x, 0);
    assert.ok(kinds(sim.notes()).includes("placed-in-flow"));
  });

  test("a slot can't be a grid, and only a row or a column can wrap", async () => {
    const { figma } = await file();
    const slot = figma.createComponent().createSlot();
    assert.throws(() => (slot.layoutMode = "GRID"), { message: "in set_layoutMode: GRID layoutMode cannot be applied to Slot frames" });
    assert.throws(() => (figma.createFrame().layoutWrap = "WRAP"), /layoutWrap can only be set/);
    const row = figma.createFrame();
    row.layoutMode = "HORIZONTAL";
    assert.throws(() => (row.counterAxisAlignContent = "SPACE_BETWEEN"), /layoutWrap WRAP/);
  });
});

describe("the tree", () => {
  const moves = (run: () => unknown, why: string) => assert.throws(run, { message: `in appendChild: Cannot move node. ${why}` });

  test("what can't go where", async () => {
    const { figma } = await file();
    const [outer, inner, component] = [figma.createFrame(), figma.createFrame(), figma.createComponent()];
    outer.appendChild(inner);
    moves(() => inner.appendChild(outer), "Doing so would create a parenting cycle");
    moves(() => component.appendChild(figma.createComponent()), "Reparenting would create a component inside a component");
    moves(() => outer.appendChild(anything(figma.currentPage)), "Nodes other than the root node cannot have children of type PAGE");
    moves(() => figma.root.appendChild(anything(outer)), "The root node cannot have children of type other than PAGE");
    component.appendChild(figma.createRectangle());
    const instance = component.createInstance();
    moves(() => component.appendChild(instance), "Reparenting would create a component cycle");
    moves(() => instance.appendChild(outer), "New parent is an instance or is inside of an instance");
    moves(() => outer.appendChild(instance.children[0]!), "Node is inside of an instance");
    const set = figma.combineAsVariants([component], figma.currentPage);
    moves(() => set.appendChild(anything(outer)), "A COMPONENT_SET node cannot have children of type other than COMPONENT");
    assert.throws(() => outer.insertChild(4, figma.createFrame()), /index greater than the number of existing siblings/);
  });

  test("what an instance's layers can't do", async () => {
    const { figma, sim } = await file();
    const component = figma.createComponent();
    component.appendChild(figma.createRectangle());
    const [layer] = component.createInstance().children as [SceneNode & { x: number; rotation: number; constraints: unknown; strokeWeight: number; resize(w: number, h: number): void }];
    for (const [key, value, name] of [["x", 5, "relative-transform"], ["rotation", 10, "relative-transform"], ["constraints", { horizontal: "MAX", vertical: "MIN" }, "vertical-constraint"], ["isMask", true, "is-mask"]] as const) {
      assert.throws(() => Object.assign(layer, { [key]: value }), { message: `in set_${key}: This property cannot be overridden in an instance: ${name}` });
    }
    assert.throws(() => layer.remove(), { message: "in remove: Removing this node is not allowed" });
    layer.resize(5, 5);
    assert.deepEqual(size(layer as never), [100, 100]);
    assert.ok(kinds(sim.notes()).includes("resized-in-instance"));
    layer.strokeWeight = 4;
    assert.equal(layer.strokeWeight, 4);
  });

  test("a removed node answers for nothing but its id", async () => {
    const { figma } = await file();
    const node = figma.createFrame();
    const { id } = node;
    node.remove();
    assert.equal(node.removed, true);
    assert.equal(node.id, id);
    assert.throws(() => node.name, { message: `in get_name: The node with id "${id}" does not exist` });
    assert.equal(await figma.getNodeByIdAsync(id), null);
  });
});

describe("pages that are loaded as they're needed", () => {
  test("the calls of before are turned away", async () => {
    const { figma } = await file();
    const node = figma.createFrame();
    const said = (use: string) => new RegExp(`Cannot call with documentAccess: dynamic-page\\. Use ${use.replace(/\./g, "\\.")} instead\\.`);
    assert.throws(() => figma.getNodeById(node.id), said("figma.getNodeByIdAsync"));
    assert.throws(() => (figma.currentPage = figma.createPage()), said("figma.setCurrentPageAsync"));
    assert.throws(() => figma.getLocalPaintStyles(), said("figma.getLocalPaintStylesAsync"));
    assert.throws(() => figma.variables.getLocalVariables(), said("figma.variables.getLocalVariablesAsync"));
    assert.throws(() => (node.fillStyleId = "S:1,"), said("node.setFillStyleIdAsync"));
    assert.throws(() => (node.effectStyleId = "S:1,"), said("node.setEffectStyleIdAsync"));
    assert.throws(() => (node.reactions = []), said("node.setReactionsAsync"));
    assert.throws(() => figma.createComponent().createInstance().mainComponent, said("node.getMainComponentAsync"));
    assert.throws(() => figma.createComponent().instances, said("node.getInstancesAsync"));
    assert.throws(() => figma.root.findAll(), /loadAllPagesAsync/);
    const collection = figma.variables.createVariableCollection("Theme");
    assert.throws(() => figma.variables.createVariable("a", collection.id, "COLOR"), /Cannot call createVariable with a collection id in incremental mode/);
    const variable = figma.variables.createVariable("a", collection, "FLOAT");
    assert.throws(() => node.setBoundVariable("width", variable.id), /Cannot call setBoundVariable with a variable id\. Please pass a variable object instead\./);
    assert.throws(() => node.setExplicitVariableModeForCollection(collection.id, collection.defaultModeId), /with a collection id in incremental mode/);
    assert.throws(() => figma.on("documentchange", () => {}), /Cannot register documentchange handler in incremental mode/);
  });

  test("and let through where the manifest doesn't say so", async () => {
    const { figma } = await file({ documentAccess: "legacy" });
    const node = figma.createFrame();
    assert.equal(figma.getNodeById(node.id), node);
    assert.equal(figma.root.findAll((n) => n.type === "FRAME").length, 1);
  });

  test("a page that hasn't been loaded can't be looked into", async () => {
    const { figma, sim } = await file();
    const page = figma.createPage();
    // As if it had been there before the plugin started.
    sim.doc.root.kids[1]!.loaded = false;
    assert.throws(() => page.children, /Cannot access property `children` on a page that has not been explicitly loaded/);
    assert.throws(() => page.findAll(), /has not been explicitly loaded/);
    await page.loadAsync();
    assert.deepEqual(page.children, []);
  });
});

describe("plans", () => {
  test("a starter file has three pages and one mode", async () => {
    const { figma } = await file({ plan: "starter" });
    figma.createPage();
    figma.createPage();
    assert.throws(() => figma.createPage(), { message: "in createPage: The Starter plan only comes with 3 pages. Upgrade to Professional for unlimited pages." });
    assert.throws(() => figma.createPageDivider(), /only comes with 3 pages/);
    const collection = figma.variables.createVariableCollection("Theme");
    assert.throws(() => collection.addMode("Dark"), { message: "in addMode: Limited to 1 modes only" });
  });

  test("a professional one has ten", async () => {
    const { figma } = await file();
    const collection = figma.variables.createVariableCollection("Theme");
    for (let i = 1; i < 10; i++) collection.addMode(`Mode ${i + 1}`);
    assert.throws(() => collection.addMode("One more"), { message: "in addMode: Limited to 10 modes only" });
    assert.throws(() => collection.extend("More"), { message: "in extend: Cannot create extended collections outside of enterprise plan." });
    let pages: PageNode[] = [];
    pages = Array.from({ length: 5 }, () => figma.createPage());
    assert.equal(figma.root.children.length, pages.length + 1);
  });
});

describe("notes on a node", () => {
  test("only strings, and an empty one takes it away", async () => {
    const { figma } = await file();
    const node: FrameNode = figma.createFrame();
    assert.throws(() => node.setPluginData("a", anything(1)), { message: 'in setPluginData: Property "value" failed validation: Expected string, received number' });
    node.setPluginData("a", "1");
    assert.deepEqual([node.getPluginData("a"), node.getPluginData("b"), node.getPluginDataKeys()], ["1", "", ["a"]]);
    node.setPluginData("a", "");
    assert.deepEqual(node.getPluginDataKeys(), []);
    assert.throws(() => node.setPluginData("k", "x".repeat(102_400)), /exceeds 100 kB per entry limit/);
    assert.throws(() => node.setSharedPluginData("ab", "k", "v"), { message: "in setSharedPluginData: The namespace must be at least 3 characters" });
    assert.throws(() => node.setSharedPluginData("bisel-figma", "k", "v"), { message: "in setSharedPluginData: The namespace can only consist of alphanumeric characters, _ or ." });
    node.setSharedPluginData("bisel", "k", "v");
    assert.deepEqual(node.clone().getSharedPluginData("bisel", "k"), "v");
    assert.equal(figma.currentPage.findAllWithCriteria({ sharedPluginData: { namespace: "bisel" } }).length, 2);
  });
});

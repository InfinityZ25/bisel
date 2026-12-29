import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { ComponentNode, InstanceNode, PluginAPI, SceneNode, SlotNode, TextNode } from "@figma/plugin-typings/plugin-api-standalone.d.ts";
import { RED, file, kinds, size } from "./help.ts";

const text = (figma: PluginAPI, words: string) => {
  const node = figma.createText();
  node.fontName = { family: "Geist", style: "Medium" };
  node.characters = words;
  return node;
};

/** A button with a label and an icon that can be changed, in the sizes and states asked for. */
function button(figma: PluginAPI, names: string[]) {
  const [check, anchor] = ["Check", "Anchor"].map((name) => {
    const icon = figma.createComponent();
    icon.name = name;
    icon.resize(16, 16);
    icon.fills = [];
    const shape = figma.createRectangle();
    shape.name = "Shape";
    icon.appendChild(shape);
    return icon;
  }) as [ComponentNode, ComponentNode];
  const variants = names.map((name, i) => {
    const component = figma.createComponent();
    component.name = name;
    component.layoutMode = "HORIZONTAL";
    component.itemSpacing = 8;
    component.paddingLeft = component.paddingRight = 10 * (i + 1);
    const icon = check.createInstance();
    icon.name = "Icon";
    component.appendChild(icon);
    component.appendChild(text(figma, "Save it"));
    return component;
  });
  const set = figma.combineAsVariants(variants, figma.currentPage);
  set.name = "Button";
  const label = set.addComponentProperty("Label", "TEXT", "Save it");
  const shown = set.addComponentProperty("Show icon", "BOOLEAN", true);
  const which = set.addComponentProperty("Icon", "INSTANCE_SWAP", check.id);
  for (const variant of variants) {
    (variant.children[0] as InstanceNode).componentPropertyReferences = { visible: shown, mainComponent: which };
    (variant.children[1] as TextNode).componentPropertyReferences = { characters: label };
  }
  return { set, variants, label, shown, which, check, anchor };
}

const words = (instance: InstanceNode) => (instance.findOne((n) => n.type === "TEXT") as TextNode).characters;
const main = async (instance: InstanceNode) => (await instance.getMainComponentAsync())?.name;

describe("a set of variants", () => {
  test("has its properties from their names", async () => {
    const { figma } = await file();
    const { set, variants, label } = button(figma, ["Size=Small, State=Rest", "Size=Small, State=Hover", "Size=Large, State=Rest"]);
    assert.deepEqual(set.componentPropertyDefinitions.Size, { type: "VARIANT", defaultValue: "Small", variantOptions: ["Small", "Large"] });
    assert.deepEqual(set.componentPropertyDefinitions[label], { type: "TEXT", defaultValue: "Save it" });
    assert.match(label, /^Label#\d+:\d+$/);
    assert.deepEqual(variants[1]!.variantProperties, { Size: "Small", State: "Hover" });
    assert.throws(() => variants[0]!.componentPropertyDefinitions, { message: "in get_componentPropertyDefinitions: Can only get component property definitions of a component set or non-variant component" });
    assert.throws(() => variants[0]!.addComponentProperty("X", "BOOLEAN", true), { message: "in addComponentProperty: Can only set component property definitions on a product component" });
  });

  test("names that say nothing become Property 1", async () => {
    const { figma, sim } = await file();
    const list = ["Primary", "Secondary"].map((name) => Object.assign(figma.createComponent(), { name }));
    figma.combineAsVariants(list, figma.currentPage);
    assert.deepEqual(list.map((c) => c.name), ["Property 1=Primary", "Property 1=Secondary"]);
    assert.ok(kinds(sim.notes()).includes("variant-name"));
  });

  test("two of the same make a set that can't be read, and that's when it's said", async () => {
    const { figma, sim } = await file();
    const list = ["State=Rest", "State=Rest"].map((name) => Object.assign(figma.createComponent(), { name }));
    const set = figma.combineAsVariants(list, figma.currentPage);
    assert.throws(() => set.componentPropertyDefinitions, { message: "in get_componentPropertyDefinitions: Component set has existing errors" });
    assert.throws(() => list[0]!.variantProperties, /existing errors/);
    assert.throws(() => list[0]!.createInstance().componentProperties, { message: "in get_componentProperties: Component set for node has existing errors" });
    assert.ok(kinds(sim.notes()).includes("variant-errors"));
    list[1]!.name = "State=Hover";
    assert.deepEqual(set.componentPropertyDefinitions.State!.variantOptions, ["Rest", "Hover"]);
    list[1]!.name = "Size=Large";
    assert.throws(() => set.componentPropertyDefinitions, /existing errors/);
  });

  test("takes only components, and at least one", async () => {
    const { figma } = await file();
    assert.throws(() => figma.combineAsVariants([], figma.currentPage), /at least one node/);
    assert.throws(() => figma.combineAsVariants([figma.createFrame() as never], figma.currentPage), /A COMPONENT_SET node cannot have children of type other than COMPONENT/);
  });

  test("shows the one at the top left by default", async () => {
    const { figma } = await file();
    const { set, variants } = button(figma, ["A=1", "A=2", "A=3"]);
    assert.equal(set.defaultVariant, variants[0]);
    set.resize(600, 200);
    variants.forEach((v, i) => ((v.x = 200 - i * 100), (v.y = 0)));
    assert.equal(set.defaultVariant, variants[2]);
  });

  test("a new axis, and one that's renamed, are in every name (measured)", async () => {
    const { figma } = await file();
    const { set, variants } = button(figma, ["State=Rest", "State=Hover"]);
    const instance = variants[0]!.createInstance();
    assert.equal(set.addComponentProperty("Size", "VARIANT", "sm"), "Size");
    assert.deepEqual(variants.map((v) => v.name), ["State=Rest, Size=sm", "State=Hover, Size=sm"]);
    assert.equal(set.editComponentProperty("State", { name: "Mood" }), "Mood");
    assert.deepEqual(instance.variantProperties, { Mood: "Rest", Size: "sm" });
    assert.throws(() => set.addComponentProperty("Size", "VARIANT", "md"), { message: "in addComponentProperty: Node already has a variant property with name Size" });
    assert.throws(() => set.addComponentProperty("Tone", "VARIANT", ""), { message: "in addComponentProperty: Component property default value cannot be empty" });
    assert.throws(() => set.deleteComponentProperty("Size"), { message: "in deleteComponentProperty: Invalid component property name" });
  });
});

describe("an instance", () => {
  test("follows its component, except in what it says itself", async () => {
    const { figma } = await file();
    const component = figma.createComponent();
    component.layoutMode = "HORIZONTAL";
    component.primaryAxisSizingMode = component.counterAxisSizingMode = "AUTO";
    const label = text(figma, "Hello");
    component.appendChild(label);
    const [a, b] = [component.createInstance(), component.createInstance()];
    (a.children[0] as TextNode).characters = "Something longer";
    assert.ok(a.width > b.width);
    label.characters = "Hi";
    assert.equal(words(a), "Something longer");
    assert.equal(words(b), "Hi");
    component.paddingLeft = 30;
    assert.equal(b.paddingLeft, 30);
    assert.equal(b.width, component.width);
    component.appendChild(figma.createRectangle());
    assert.equal(a.children.length, 2);
    assert.equal(a.children[0]!.id, `I${a.id};${label.id}`);
    assert.equal(await figma.getNodeByIdAsync(a.children[0]!.id), a.children[0]);
  });

  test("changes variant and keeps the rest (measured)", async () => {
    const { figma } = await file();
    const { variants, label } = button(figma, ["Size=Small, State=Rest", "Size=Small, State=Hover", "Size=Large, State=Rest"]);
    const instance = variants[0]!.createInstance();
    assert.equal(instance.name, "Button");
    instance.setProperties({ [label]: "Buy" });
    const wide = instance.width;
    instance.setProperties({ Size: "Large" });
    assert.deepEqual([await main(instance), words(instance), instance.width], ["Size=Large, State=Rest", "Buy", wide + 40]);
    assert.throws(() => instance.setProperties({ State: "Hover" }), { message: "in setProperties: Unable to find a variant with those property values" });
    assert.throws(() => instance.setProperties({ [label]: "Lost", Size: "Huge" }), /Unable to find a variant/);
    assert.throws(() => instance.setProperties({ Label: "Lost" }), { message: "in setProperties: Could not find a component property with name: 'Label'" });
    assert.throws(() => instance.setProperties({ [label]: true }), /Expected string, received boolean/);
    assert.equal(words(instance), "Buy");
  });

  test("hides and swaps what its properties say", async () => {
    const { figma } = await file();
    const { variants, shown, which, anchor } = button(figma, ["A=1"]);
    (variants[0]!.children[0] as InstanceNode & { children: { fills: unknown }[] }).children[0]!.fills = [RED];
    const instance = variants[0]!.createInstance();
    const wide = instance.width;
    instance.setProperties({ [shown]: false });
    assert.equal(instance.children[0]!.visible, false);
    assert.equal(instance.width, wide - 24);
    instance.setProperties({ [shown]: true, [which]: anchor.id });
    const icon = instance.children[0] as InstanceNode;
    assert.equal(await main(icon), "Anchor");
    assert.equal(icon.name, "Icon");
    // The colour given to a layer of the old icon goes to the one of that name in the new.
    assert.deepEqual((icon.children[0] as unknown as { fills: { color: object }[] }).fills[0]!.color, RED.color);
    assert.throws(() => instance.setProperties({ [which]: "9:99" }), { message: "in setProperties: Unable to apply component property: Icon" });
  });

  test("a property that's written on its layer is the property", async () => {
    const { figma } = await file();
    const { variants, label } = button(figma, ["A=1"]);
    const instance = variants[0]!.createInstance();
    (instance.children[1] as TextNode).characters = "Send it";
    assert.equal(instance.componentProperties[label]!.value, "Send it");
    (variants[0]!.children[1] as TextNode).characters = "Keep it";
    assert.equal(words(variants[0]!.createInstance()), "Keep it");
  });

  test("inside another, it can be told apart from both", async () => {
    const { figma } = await file();
    const { variants, label } = button(figma, ["A=1", "A=2"]);
    const card = figma.createComponent();
    card.layoutMode = "VERTICAL";
    const inner = variants[0]!.createInstance();
    card.appendChild(inner);
    inner.setProperties({ [label]: "In the card" });
    inner.isExposedInstance = true;
    const outer = card.createInstance();
    const [nested] = outer.children as [InstanceNode];
    assert.equal(words(nested), "In the card");
    assert.deepEqual(outer.exposedInstances, [nested]);
    assert.throws(() => (nested.isExposedInstance = false), { message: "in set_isExposedInstance: Can only expose primary instances." });
    nested.setProperties({ [label]: "In the instance", A: "2" });
    assert.deepEqual([words(nested), await main(nested)], ["In the instance", "A=2"]);
    assert.deepEqual([words(inner), await main(inner)], ["In the card", "A=1"]);
    assert.equal(nested.paddingLeft, 20);
    assert.equal((await variants[1]!.getInstancesAsync()).length, 1);
  });

  test("swapped it keeps what was changed, and set outright it doesn't (measured)", async () => {
    const { figma } = await file();
    const make = (name: string, w: number) => {
      const component = figma.createComponent();
      component.name = name;
      component.resize(w, 20);
      component.appendChild(text(figma, name));
      component.children[0]!.name = "Label";
      return component;
    };
    const [a, b] = [make("A", 50), make("B", 80)];
    const instance = a.createInstance();
    (instance.children[0] as TextNode).characters = "Mine";
    instance.opacity = 0.5;
    instance.swapComponent(b);
    assert.deepEqual([words(instance), instance.opacity, instance.width, instance.name], ["Mine", 0.5, 80, "B"]);
    instance.mainComponent = a;
    assert.deepEqual([words(instance), instance.opacity, instance.width], ["A", 1, 50]);
    b.appendChild(a.createInstance());
    assert.throws(() => (b.children[1] as InstanceNode).swapComponent(b), { message: "in swapComponent: Cannot swap main component, change would create a cycle" });
    assert.throws(() => (instance.mainComponent = figma.createFrame() as never), /to node that is not a component/);
  });

  test("comes apart into a frame", async () => {
    const { figma } = await file();
    const { variants, label } = button(figma, ["A=1"]);
    const instance = variants[0]!.createInstance();
    instance.setProperties({ [label]: "Loose" });
    const wide = instance.width;
    const frame = instance.detachInstance();
    assert.equal(frame.type, "FRAME");
    assert.equal(instance.removed, true);
    assert.equal(frame.width, wide);
    assert.equal((frame.children[1] as TextNode).characters, "Loose");
    assert.equal(frame.children[0]!.type, "INSTANCE");
    (frame.children[1] as TextNode).characters = "Free";
    frame.children[0]!.remove();
    assert.equal(frame.children.length, 1);
  });

  test("outlives its component, and not what held it", async () => {
    const { figma, sim } = await file();
    const component = figma.createComponent();
    const instance = component.createInstance();
    component.remove();
    assert.deepEqual([component.removed, component.parent], [false, null]);
    assert.equal(await instance.getMainComponentAsync(), component);
    const section = figma.createSection();
    const other = figma.createComponent();
    section.appendChild(other);
    const left = other.createInstance();
    left.name = "Left behind";
    section.remove();
    assert.equal(left.removed, true);
    assert.equal(figma.currentPage.findOne((n) => n.name === "Left behind")!.type, "FRAME");
    assert.ok(kinds(sim.notes()).includes("component-lost"));
  });

  test("grows with constraints when it's resized, and its sizes stay its own", async () => {
    const { figma } = await file();
    const component = figma.createComponent();
    component.resize(100, 40);
    const line = figma.createRectangle();
    line.resize(80, 2);
    line.x = 10;
    line.constraints = { horizontal: "STRETCH", vertical: "MIN" };
    component.appendChild(line);
    const instance = component.createInstance();
    instance.resize(200, 40);
    assert.equal(instance.children[0]!.width, 180);
    component.resize(120, 60);
    assert.deepEqual(size(instance), [200, 60]);
    assert.equal(instance.children[0]!.width, 180);
  });

  test("lists what it changed, and lets go of it", async () => {
    const { figma } = await file();
    const { variants } = button(figma, ["A=1"]);
    const instance = variants[0]!.createInstance();
    assert.deepEqual(instance.overrides, []);
    (instance.children[1] as TextNode).fills = [RED];
    instance.children[0]!.locked = true;
    assert.deepEqual((instance.overrides as { overriddenFields: string[] }[]).map((o) => o.overriddenFields), [["locked"], ["styledTextSegments"]]);
    instance.removeOverrides();
    assert.deepEqual(instance.overrides, []);
  });
});

describe("properties", () => {
  test("take what they're for, and are tied only to what can have them", async () => {
    const { figma } = await file();
    const component = figma.createComponent();
    const label = text(figma, "Yes");
    component.appendChild(label);
    const [says, shows] = [component.addComponentProperty("Label", "TEXT", "Yes"), component.addComponentProperty("Shown", "BOOLEAN", true)];
    assert.throws(() => component.addComponentProperty("Icon", "INSTANCE_SWAP", label.id), /Property type mismatch/);
    assert.throws(() => component.addComponentProperty("Shown", "BOOLEAN", "true"), /Expected boolean, received string/);
    assert.throws(() => component.addComponentProperty("Size", "VARIANT", "sm"), { message: "in addComponentProperty: Can only add variant property to a component set" });
    assert.throws(() => (label.componentPropertyReferences = { characters: shows }), /characters takes a TEXT property/);
    assert.throws(() => (label.componentPropertyReferences = { characters: "Label#0:1" }), /Could not find a component property with name: 'Label#0:1'/);
    assert.throws(() => (figma.createText().componentPropertyReferences = { characters: says }), /component sublayer/);
    label.componentPropertyReferences = { characters: says, visible: shows };
    assert.deepEqual(label.componentPropertyReferences, { characters: says, visible: shows });
    const next = component.editComponentProperty(says, { name: "Words", defaultValue: "No" });
    assert.equal(next.split("#")[1], says.split("#")[1]);
    assert.equal(label.characters, "No");
    component.deleteComponentProperty(next);
    assert.deepEqual(label.componentPropertyReferences, { visible: shows });
    assert.equal(label.characters, "No");
  });

  test("each component's own become the set's", async () => {
    const { figma } = await file();
    const list = ["A=1", "A=2"].map((name) => {
      const component = Object.assign(figma.createComponent(), { name });
      const label = text(figma, "Yes");
      component.appendChild(label);
      label.componentPropertyReferences = { characters: component.addComponentProperty("Label", "TEXT", "Yes") };
      return component;
    });
    const set = figma.combineAsVariants(list, figma.currentPage);
    const keys = Object.keys(set.componentPropertyDefinitions).filter((key) => key !== "A");
    assert.equal(keys.length, 1);
    for (const component of list) assert.deepEqual(component.children[0]!.componentPropertyReferences, { characters: keys[0] });
  });

  test("one that no layer uses is noted", async () => {
    const { figma, sim } = await file();
    figma.createComponent().addComponentProperty("Label", "TEXT", "Yes");
    assert.ok(kinds(sim.notes()).includes("property-unused"));
  });
});

describe("a slot (seen in Figma)", () => {
  function card(figma: PluginAPI) {
    const component = figma.createComponent();
    component.name = "Card";
    component.layoutMode = "VERTICAL";
    const slot = component.createSlot();
    const first = text(figma, "Default");
    slot.appendChild(first);
    return { component, slot, first };
  }
  const slotOf = (instance: InstanceNode) => instance.findOne((n) => n.type === "SLOT") as SlotNode;
  const names = (slot: { children: readonly SceneNode[] }) => slot.children.map((n) => n.name);

  test("has a property of its own, with the same name", async () => {
    const { figma } = await file();
    const { component, slot } = card(figma);
    const key = () => (slot.componentPropertyReferences as { slotContentId: string }).slotContentId;
    const before = key();
    assert.match(before, /^Slot#/);
    slot.name = "Content";
    assert.equal(key(), before.replace("Slot", "Content"));
    assert.deepEqual(component.componentPropertyDefinitions[key()], { type: "SLOT", description: null, preferredValues: [] });
    assert.equal(component.editComponentProperty(key(), { name: "Body", description: "What it's about" }), before.replace("Slot", "Body"));
    assert.equal(slot.name, "Body");
  });

  test("shows its component's content until it's given some", async () => {
    const { figma } = await file();
    const { component, slot } = card(figma);
    const [untouched, filled] = [component.createInstance(), component.createInstance()];
    const mine = figma.createRectangle();
    mine.name = "Mine";
    slotOf(filled).appendChild(mine);
    slot.appendChild(Object.assign(figma.createRectangle(), { name: "Later" }));
    assert.deepEqual(names(slotOf(untouched)), ["Default", "Later"]);
    assert.deepEqual(names(slotOf(filled)), ["Default", "Mine"]);
    mine.x = 12;
    assert.equal(mine.x, 12);
    slotOf(filled).children[0]!.remove();
    assert.deepEqual(names(slotOf(filled)), ["Mine"]);
    slotOf(filled).resetSlot();
    assert.deepEqual(names(slotOf(filled)), ["Default", "Later"]);
    assert.deepEqual(filled.overrides, []);
  });

  test("goes along to another variant when they share one, and not when each has its own", async () => {
    const { figma } = await file();
    const build = (names: [string, string]) => {
      const list = names.map((name, i) => {
        const component = Object.assign(figma.createComponent(), { name: `Size=${i ? "Large" : "Small"}` });
        const slot = component.createSlot();
        slot.name = name;
        return { component, key: (slot.componentPropertyReferences as { slotContentId: string }).slotContentId, slot };
      });
      const set = figma.combineAsVariants(list.map((l) => l.component), figma.currentPage);
      const instance = list[0]!.component.createInstance();
      slotOf(instance).appendChild(Object.assign(figma.createRectangle(), { name: "Mine" }));
      instance.setProperties({ Size: "Large" });
      return { set, list, instance };
    };
    const shared = build(["Body", "Body"]);
    assert.deepEqual(names(slotOf(shared.instance)), ["Mine"]);
    const [key] = Object.keys(shared.set.componentPropertyDefinitions).filter((k) => k !== "Size");
    assert.ok(shared.list.every((l) => l.key !== key && (l.slot.componentPropertyReferences as { slotContentId: string }).slotContentId === key));
    assert.deepEqual(names(slotOf(build(["Body", "Content"]).instance)), []);
  });

  test("won't be set as a property, nor hold a component", async () => {
    const { figma } = await file();
    const { component, slot } = card(figma);
    const instance = component.createInstance();
    const key = (slot.componentPropertyReferences as { slotContentId: string }).slotContentId;
    assert.throws(() => instance.setProperties({ [key]: "x" }), { message: "in setProperties: Slot component property values cannot be edited" });
    assert.throws(() => slot.appendChild(figma.createComponent()), { message: "in appendChild: Cannot move node. Node is not allowed SLOT node" });
    assert.throws(() => (slot.children[0]!.componentPropertyReferences = {}), { message: "in set_componentPropertyReferences: Cannot set component property references on slot sublayer" });
    slotOf(instance).appendChild(component.createInstance());
    assert.equal(slotOf(instance).children.length, 2);
  });

  test("says when it's over its limits, and doesn't mind", async () => {
    const { figma } = await file();
    const { component, slot, first } = card(figma);
    first.remove();
    const liked = figma.createComponent();
    const key = (slot.componentPropertyReferences as { slotContentId: string }).slotContentId;
    component.editComponentProperty(key, { slotSettings: { minChildren: 1, maxChildren: 1, allowPreferredValuesOnly: true }, preferredValues: [{ type: "COMPONENT", key: liked.key }] });
    const inside = slotOf(component.createInstance());
    assert.deepEqual(inside.limitViolations, ["BELOW_MIN"]);
    inside.appendChild(liked.createInstance());
    assert.deepEqual(inside.limitViolations, []);
    inside.appendChild(figma.createRectangle());
    assert.deepEqual(inside.limitViolations, ["ABOVE_MAX", "HAS_NON_PREFERRED"]);
  });

  test("can be made of a frame that's there already", async () => {
    const { figma } = await file();
    const component = figma.createComponent();
    const frame = figma.createFrame();
    component.appendChild(frame);
    const key = component.addComponentProperty("Area", "SLOT", "");
    frame.componentPropertyReferences = { slotContentId: key } as never;
    assert.equal(component.createInstance().children[0]!.type, "SLOT");
    assert.throws(() => (figma.createRectangle().componentPropertyReferences = { slotContentId: key } as never), /non-frame node/);
  });
});

describe("copies", () => {
  test("a copy of a component is another component, and of a set another set", async () => {
    const { figma } = await file();
    const { set, variants, label } = button(figma, ["A=1", "A=2"]);
    const again = set.clone();
    assert.equal(again.type, "COMPONENT_SET");
    assert.deepEqual(again.children.map((c) => c.type), ["COMPONENT", "COMPONENT"]);
    assert.notEqual((again.children[0] as ComponentNode).key, variants[0]!.key);
    const instance = (again.children[0] as ComponentNode).createInstance();
    instance.setProperties({ [label]: "Copied" });
    assert.equal(words(instance), "Copied");
    const one = variants[0]!.clone();
    assert.equal(one.parent, figma.currentPage);
    assert.deepEqual(one.children[1]!.componentPropertyReferences, {});
  });

  test("a frame copied holds instances of the components in it", async () => {
    const { figma } = await file();
    const frame = figma.createFrame();
    frame.appendChild(figma.createComponent());
    assert.equal(frame.clone().children[0]!.type, "INSTANCE");
  });

  test("a component made of a node keeps it, or is it (measured)", async () => {
    const { figma } = await file();
    const frame = figma.createFrame();
    frame.name = "f";
    frame.cornerRadius = 4;
    const inside = figma.createEllipse();
    frame.appendChild(inside);
    const component = figma.createComponentFromNode(frame);
    assert.deepEqual([component.name, component.cornerRadius, component.clipsContent, component.children[0], frame.removed], ["f", 4, true, inside, true]);
    const rect = figma.createRectangle();
    rect.x = 40;
    const wrapped = figma.createComponentFromNode(rect);
    assert.deepEqual([wrapped.x, rect.x, wrapped.children[0]], [40, 0, rect]);
    assert.throws(() => figma.createComponentFromNode(inside), { message: "in createComponentFromNode: Cannot create component from node" });
  });
});

test("a new component is white and doesn't clip, and whoever forgets is told (measured)", async () => {
  const { figma, sim } = await file();
  const component = figma.createComponent();
  assert.deepEqual((component.fills as unknown as { color: object }[])[0]!.color, { r: 1, g: 1, b: 1 });
  assert.equal(component.clipsContent, false);
  assert.equal(figma.createFrame().clipsContent, true);
  component.effects = [{ type: "DROP_SHADOW", color: { r: 0, g: 0, b: 0, a: 0.2 }, offset: { x: 0, y: 1 }, radius: 2, spread: 3, visible: true, blendMode: "NORMAL" }];
  const said = sim.notes();
  assert.ok(kinds(said).includes("component-fill"));
  assert.match(said.find((n) => n.kind === "spread-lost")!.text, /doesn't clip its content/);
});

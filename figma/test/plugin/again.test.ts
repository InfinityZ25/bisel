/*
 * What a second run may never do: make something twice, or take away what
 * someone has already done with the first.
 */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import type { ComponentNode, ComponentSetNode, InstanceNode, TextNode } from "@figma/plugin-typings/plugin-api-standalone.d.ts";
import { type Def, type Family, component as said, family, words, yes } from "../../src/kit/define.ts";
import { type El, column, row, text, use } from "../../src/kit/el.ts";
import { component, drawn, file, keyOf, sectionOf, whole } from "./help.ts";

/** A family that's in the catalogue and small enough to change under someone's hands. */
const tagWith = (over: Partial<{ name: string; was: string; tones: string[]; pad: number; words: string; mark: boolean; more: Def[] }> = {}): Family => {
  const { name = "Test badge", was, tones = ["Quiet", "Loud", "Odd"], pad = 8, words: usual = "New", mark = true, more = [] } = over;
  const one = said({
    name,
    ...(was ? { was } : {}),
    says: "A word on a ground.",
    variants: { Tone: tones },
    variantsSay: { Tone: "How loud." },
    properties: { Label: words(usual, "What it says."), ...(mark ? { Mark: yes(true, "A dot before it.") } : {}) },
    draw: ({ Tone }, p) => row({ pad: [2, pad], gap: 4, radius: "control", fill: Tone === "Loud" ? "accent" : "surface-2" }, mark ? text("·", { name: "Dot", show: (p as Record<string, never>).Mark }) : null, text(p.Label, { size: "caption", color: Tone === "Loud" ? "on-accent" : "ink-2" })),
  });
  const draw = (): El => use(name, {});
  return family({
    slug: "badge",
    components: [one, ...more],
    docs: {
      hero: { draw },
      use: ["A state, in a word"],
      instead: ["A sentence"],
      anatomy: { draw, parts: [{ layer: "Label", name: "Label", says: "A word." }] },
      measures: [{ name: "Badge", draw }],
      looks: () => column({ name: "Two", gap: 8 }, draw(), draw()),
      advice: [{ do: draw, dont: draw, why: ["This.", "Not this."] }],
      scenes: [
        { name: "One", says: "In a list.", draw },
        { name: "Two", says: "In a card.", draw },
      ],
      access: ["It's words."],
      code: { react: "<Badge />", element: "<bisel-badge>", native: "<Badge />" },
    },
  });
};

describe("a second run", () => {
  test("keeps what someone changed in an instance, and brings what has changed in Bisel", async () => {
    const { figma, run } = file();
    await run([tagWith()]);
    const set = component<ComponentSetNode>(figma, "Test badge")!;
    const mine = figma.createPage();
    mine.name = "Mine";
    const one = set.defaultVariant.createInstance();
    mine.appendChild(one);
    one.setProperties({ [keyOf(one, "Label")]: "Paid", Tone: "Loud" });
    const ids = [set.id, one.id, (await one.getMainComponentAsync())!.id];

    const { report } = await run([tagWith({ pad: 12, words: "Fresh" })]);
    assert.deepEqual([component(figma, "Test badge")!.id, one.id, (await one.getMainComponentAsync())!.id], ids);
    assert.equal(one.componentProperties[keyOf(one, "Label")]!.value, "Paid");
    assert.equal(one.componentProperties.Tone!.value, "Loud");
    assert.equal(one.paddingLeft, 12);
    assert.equal((one.findOne(({ type }) => type === "TEXT" && true) as TextNode).removed, false);
    assert.deepEqual(report.made.components, undefined);
    assert.equal(figma.root.children.filter(({ name }) => name === "Mine").length, 1);
  });

  test("keeps a variant that's gone from Bisel, for whoever uses it", async () => {
    const { figma, sim, run } = file();
    await run([tagWith()]);
    const mine = figma.createPage();
    const odd = component<ComponentSetNode>(figma, "Test badge")!.children.find(({ name }) => name === "Tone=Odd") as ComponentNode;
    const one = odd.createInstance();
    mine.appendChild(one);
    const { report } = await run([tagWith({ tones: ["Quiet", "Loud"] })]);
    assert.equal(odd.removed, false);
    assert.equal((await one.getMainComponentAsync())!.id, odd.id);
    assert.equal(sectionOf(figma, "No longer in Bisel")!.children[0]!.id, odd.id);
    assert.equal(component<ComponentSetNode>(figma, "Test badge")!.children.length, 2);
    assert.match(report.kept.join(), /Tone=Odd/);
    assert.deepEqual(sim.notes(), []);
  });

  test("keeps a component that's gone from Bisel, and one with another name is the same one", async () => {
    const extra = (): Def => ({ ...tagWith({ name: "Test other" }).components[0]!, family: "badge" });
    const { figma, run } = file();
    await run([tagWith({ more: [extra()] })]);
    const [set, other] = [component(figma, "Test badge")!, component(figma, "Test other")!];
    const { report } = await run([tagWith({ name: "Test tag", was: "Test badge" })]);
    assert.equal(component(figma, "Test tag")!.id, set.id);
    assert.equal(component(figma, "Test badge"), null);
    assert.equal(other.removed, false);
    assert.equal(other.parent!.name, "No longer in Bisel");
    assert.match(report.kept.join(), /Test other/);
  });

  test("takes a property away with the layer that had it", async () => {
    const { figma, sim, run } = file();
    await run([tagWith()]);
    await run([tagWith({ mark: false })]);
    const set = component<ComponentSetNode>(figma, "Test badge")!;
    assert.deepEqual(Object.keys(set.componentPropertyDefinitions).map((key) => key.replace(/#.*$/, "")), ["Tone", "Label"]);
    assert.equal(set.findOne(({ name }) => name === "Dot"), null);
    assert.deepEqual(sim.notes(), []);
  });

  test("goes on from where the last one was stopped", async () => {
    const { stop, Stopped } = await import("../../src/kit/file.ts");
    const { figma, run } = file();
    const going = run([tagWith()], [], {});
    setTimeout(() => stop(true), 300);
    await assert.rejects(going, Stopped);
    stop(false);
    await run([tagWith()]);
    const names = figma.root.children.map(({ name, isPageDivider }) => (isPageDivider ? "—" : name));
    assert.deepEqual(names.filter((name) => name !== "—"), [...new Set(names.filter((name) => name !== "—"))]);
    const twice = whole(figma);
    const { report } = await run([tagWith()]);
    assert.deepEqual(Object.keys(report.made), ["layers"]);
    assert.equal(whole(figma), twice);
  });
});

describe("a file that isn't new", () => {
  test("keeps its own pages, after ours", async () => {
    const { figma, run } = file();
    figma.currentPage.name = "My shop";
    figma.currentPage.appendChild(figma.createRectangle());
    await run([tagWith()]);
    assert.equal(figma.root.children.at(-1)!.name, "My shop");
    assert.equal(figma.root.children.at(-1)!.children.length, 1);
    assert.equal(figma.root.children[0]!.name, "Cover");
  });

  test("on the free plan with no room left puts it all on what there is", async () => {
    const { figma, run } = file("starter");
    figma.currentPage.name = "My shop";
    figma.currentPage.appendChild(figma.createRectangle());
    figma.createPage().name = "My other shop";
    const { report } = await run([tagWith()]);
    assert.equal(figma.root.children.length, 3);
    assert.ok(component(figma, "Test badge"));
    assert.match(report.left.join(), /no room for a page/);
  });

  test("moves out of three pages once the plan has more, and its instances don't notice", async () => {
    const { figma, sim, run } = file("starter");
    await run([tagWith()]);
    assert.deepEqual(figma.root.children.map(({ name }) => name), ["Start here", "Components"]);
    const set = component<ComponentSetNode>(figma, "Test badge")!;
    await figma.setCurrentPageAsync(figma.root.children[1]!);
    sim.doc.options.plan = "professional";
    const { report, layout } = await run([tagWith()]);
    assert.equal(layout, "many");
    assert.equal(component(figma, "Test badge")!.id, set.id);
    const names = figma.root.children.filter(({ isPageDivider }) => !isPageDivider).map(({ name }) => name);
    assert.deepEqual(names, ["Cover", "Start here", "Colour", "Type", "Corners and space", "Depth and edge", "Motion", "Icons", "Badge and tag", "Parts of these pages"]);
    assert.deepEqual(figma.root.children.filter(({ isPageDivider }) => !isPageDivider).map(({ children }) => children.map(({ type }) => type)), names.map(() => ["SECTION"]));
    const colour = (await figma.variables.getLocalVariableCollectionsAsync()).find(({ name }) => name === "Colour")!;
    assert.deepEqual(colour.modes.map(({ name }) => name), ["Light", "Dark"]);
    assert.match(report.kept.join(), /Colour dark/);
    assert.deepEqual(sim.notes(), []);
    // And what's shown in the dark is an instance now.
    const dark = sectionOf(figma, "Badge and tag")!.findOne((one) => one.name === "Dark" && one.type === "FRAME") as import("@figma/plugin-typings/plugin-api-standalone.d.ts").FrameNode;
    assert.ok(dark.findOne(({ type }) => type === "INSTANCE"));
    const twice = whole(figma);
    assert.deepEqual(Object.keys((await run([tagWith()])).report.made), ["layers"]);
    assert.equal(whole(figma), twice);
  });
});

describe("what's asked for and isn't there", () => {
  let families: Family[];
  before(async () => void ({ families } = await drawn("switch")));

  test("says which properties and values there are", async () => {
    const broken = (draw: () => El) => ({ ...tagWith(), docs: { ...tagWith().docs, looks: draw } });
    const { run } = file();
    await assert.rejects(run([broken(() => use("Test badge", { Tone: "Shy" }))]), /Test badge has no Tone “Shy”. There are: Quiet, Loud, Odd/);
    await assert.rejects(run([broken(() => use("Test badge", { Words: "Hi" }))]), /no property “Words”. It has: Tone, Label, Mark/);
    await assert.rejects(run([broken(() => use("Test badge", { Mark: "Yes" }))]), /a yes or no/);
    await assert.rejects(run([broken(() => text("Hi", { color: "blurple" }))]), /blurple/);
  });

  test("puts a box in the place of a component nobody has drawn, and says so", async () => {
    const { run } = file();
    const { report } = await run([{ ...tagWith(), docs: { ...tagWith().docs, looks: () => use("Not drawn yet", {}) } }]);
    assert.match(report.missing.join(), /Not drawn yet/);
  });

  test("doesn't take two of the same name", async () => {
    const { run } = file();
    await assert.rejects(run([tagWith(), { ...tagWith(), slug: "switch" }]), /Two components are called “Test badge”/);
  });

  test("a part of it can be built by itself", async () => {
    const { figma, sim, run } = file();
    await run([tagWith(), ...families], [], { what: [], foundations: true });
    assert.equal(component(figma, "Switch"), null);
    const { drawn: shown } = await run([tagWith(), ...families], [], { what: ["switch"], foundations: false });
    assert.deepEqual(shown.map(({ name }) => name), ["Switch"]);
    assert.ok(component(figma, "Switch"));
    assert.equal(component(figma, "Test badge"), null);
    assert.deepEqual(sim.notes(), []);
    const instances = sectionOf(figma, "Switch")!.findAllWithCriteria({ types: ["INSTANCE"] }) as InstanceNode[];
    assert.ok(instances.length > 20);
  });
});

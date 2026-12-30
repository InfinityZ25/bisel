import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { RED, file, size } from "./help.ts";

const GEIST = { family: "Geist", style: "Regular" };

describe("fonts", () => {
  test("have to be loaded before a word is written", async () => {
    const { figma } = await file({ bare: true });
    const text = figma.createText();
    assert.throws(() => (text.characters = "Hello"), { message: 'in set_characters: Cannot write to node with unloaded font "Inter Regular". Please call figma.loadFontAsync({ family: "Inter", style: "Regular" }) and await the returned promise first.' });
    assert.throws(() => (text.fontSize = 14), /in set_fontSize: Cannot write to node with unloaded font/);
    assert.throws(() => (text.fontName = GEIST), /in set_fontName: Cannot use unloaded font "Geist Regular"/);
    await figma.loadFontAsync(GEIST);
    // Only the new one is needed to change to it. [text]
    text.fontName = GEIST;
    text.characters = "Hello";
    // And colours need none.
    text.fills = [RED];
    assert.throws(() => (figma.createTextStyle().fontSize = 14), /unloaded font "Inter Regular"/);
  });

  test("are called exactly what they're called (seen in Figma)", async () => {
    const { figma } = await file({ bare: true });
    await assert.rejects(figma.loadFontAsync({ family: "Inter", style: "SemiBold" }), /in loadFontAsync: The font "Inter SemiBold" could not be loaded\. This family calls it "Semi Bold"/);
    await assert.rejects(figma.loadFontAsync({ family: "Geist", style: "Semi Bold" }), /This family calls it "SemiBold"/);
    await assert.rejects(figma.loadFontAsync({ family: "Bisel Sans", style: "Regular" }), /could not be loaded$/);
    const all = await figma.listAvailableFontsAsync();
    assert.ok(all.some(({ fontName }) => fontName.family === "Geist Mono" && fontName.style === "Medium"));
    assert.throws(() => figma.getFontFamilyVariationAxes("Nothing"), /is not available/);
    await assert.rejects(figma.loadFontAsync(figma.mixed as never), { message: "in loadFontAsync: Cannot unwrap symbol" });
  });

  test("a variable one takes any weight, and the nearest name", async () => {
    const { figma } = await file();
    assert.deepEqual(figma.getFontFamilyVariationAxes("Geist"), ["wght"]);
    const text = figma.createText();
    text.characters = "Tide";
    text.setRangeFontName(0, text.characters.length || 1, { family: "Geist", variationSettings: { wght: 620 } });
    assert.deepEqual(text.fontName, { family: "Geist", style: "SemiBold", variationSettings: { wght: 620 } });
    assert.throws(() => (text.fontName = { family: "Geist", style: "Regular", variationSettings: { slnt: 4 } }), { message: 'in set_fontName: "slnt" is not a valid variation setting. Valid settings are ["wght"].' });
  });
});

describe("a text", () => {
  test("starts empty, and is as big as what it says (measured)", async () => {
    const { figma } = await file();
    const text = figma.createText();
    assert.deepEqual([...size(text), text.fontSize, text.textAutoResize, text.name], [0, 16, 12, "WIDTH_AND_HEIGHT", "Text"]);
    text.fontName = GEIST;
    text.fontSize = 14;
    text.characters = "Buttons and AVATAR settings, 1234";
    // 220.93 in Chromium as well, and Figma rounds it up.
    assert.deepEqual(size(text), [221, 18]);
    text.lineHeight = { unit: "PIXELS", value: 22.5 };
    assert.equal(text.height, 23);
    text.lineHeight = { unit: "PERCENT", value: 150 };
    assert.equal(text.height, 21);
    text.letterSpacing = { unit: "PERCENT", value: 10 };
    assert.equal(text.width, Math.ceil(220.93 + 33 * 1.4));
    assert.throws(() => (text.lineHeight = 24 as never), /Expected/);
    assert.throws(() => (text.letterSpacing = 0 as never), /Expected object, received number/);
  });

  test("resizing it fixes what changed (measured)", async () => {
    const { figma } = await file();
    const text = figma.createText();
    text.characters = "Hello there, this goes on for a while";
    text.resize(100, text.height);
    assert.equal(text.textAutoResize, "HEIGHT");
    assert.ok(text.height > 30);
    text.resize(150, text.height);
    assert.equal(text.textAutoResize, "HEIGHT");
    text.resize(100, 10);
    assert.equal(text.textAutoResize, "NONE");
    assert.deepEqual(size(text), [100, 10]);
  });

  test("its sizing in a flow goes by how it resizes (measured)", async () => {
    const { figma } = await file();
    const row = figma.createFrame();
    row.layoutMode = "HORIZONTAL";
    row.resize(300, 300);
    const text = figma.createText();
    text.characters = "Hello";
    assert.deepEqual([text.layoutSizingHorizontal, text.layoutSizingVertical], ["FIXED", "FIXED"]);
    row.appendChild(text);
    const read = () => [text.layoutSizingHorizontal, text.layoutSizingVertical, text.layoutGrow, text.layoutAlign, text.textAutoResize];
    assert.deepEqual(read(), ["HUG", "HUG", 0, "INHERIT", "WIDTH_AND_HEIGHT"]);
    text.layoutSizingHorizontal = "FIXED";
    assert.deepEqual(read(), ["FIXED", "HUG", 0, "INHERIT", "HEIGHT"]);
    text.layoutSizingVertical = "FIXED";
    assert.equal(text.textAutoResize, "NONE");
    text.layoutSizingVertical = "HUG";
    text.layoutSizingHorizontal = "HUG";
    assert.equal(text.textAutoResize, "WIDTH_AND_HEIGHT");
    text.layoutSizingHorizontal = "FILL";
    assert.deepEqual(read(), ["FILL", "HUG", 1, "INHERIT", "HEIGHT"]);
    assert.equal(text.width, 300);
    text.layoutSizingVertical = "FILL";
    assert.deepEqual(read(), ["FILL", "FILL", 1, "STRETCH", "NONE"]);
    text.layoutSizingHorizontal = "HUG";
    assert.deepEqual(read(), ["FIXED", "FILL", 0, "STRETCH", "NONE"]);
  });

  test("filling something without a width makes a thread of it, which is noted", async () => {
    const { figma, sim } = await file();
    const column = figma.createFrame();
    column.layoutMode = "VERTICAL";
    column.counterAxisSizingMode = "AUTO";
    const text = figma.createText();
    column.appendChild(text);
    text.layoutSizingHorizontal = "FILL";
    text.characters = "A long line that has nowhere to go";
    assert.ok(text.width <= 1 && text.height > 400, `${text.width} × ${text.height}`);
    assert.ok(sim.notes().some((n) => n.kind === "thread"));
  });

  test("stops at so many lines", async () => {
    const { figma } = await file();
    const text = figma.createText();
    text.characters = "One two three four five six seven eight nine ten";
    text.resize(60, text.height);
    const all = text.height;
    text.textTruncation = "ENDING";
    text.maxLines = 2;
    assert.equal(text.height, 32);
    assert.ok(all > 32);
    assert.throws(() => (text.maxLines = 0), /Too small/);
  });

  test("is called what it says, until it's called something else (measured)", async () => {
    const { figma } = await file();
    const text = figma.createText();
    text.characters = "Line one\nLine two";
    assert.equal(text.name, "Line one Line two");
    text.name = "Custom";
    text.characters = "Changed";
    assert.deepEqual([text.name, text.autoRename], ["Custom", false]);
    text.autoRename = true;
    assert.equal(text.name, "Changed");
  });
});

describe("a range", () => {
  test("may look its own way, and then the whole is mixed", async () => {
    const { figma } = await file();
    const text = figma.createText();
    text.characters = "Hello World";
    text.setRangeFontName(0, 5, { family: "Geist", style: "Bold" });
    assert.equal(text.fontName, figma.mixed);
    assert.deepEqual(text.getStyledTextSegments(["fontName"]).map((s) => [s.characters, s.start, s.end, s.fontName.style]), [["Hello", 0, 5, "Bold"], [" World", 5, 11, "Regular"]]);
    assert.deepEqual(text.getRangeAllFontNames(0, 11).map((f) => f.family), ["Geist", "Inter"]);
    text.setRangeFills(6, 11, [RED]);
    assert.equal(text.fills, figma.mixed);
    assert.deepEqual(text.getStyledTextSegments(["fills"]).map((s) => [s.start, s.end]), [[0, 6], [6, 11]]);
    text.insertCharacters(5, ",");
    assert.equal((text.getRangeFontName(0, 6) as { style: string }).style, "Bold");
    text.deleteCharacters(0, 6);
    assert.deepEqual([text.characters, text.getRangeFills(1, 6)], [" World", text.getRangeFills(1, 2)]);
    text.characters = "Again";
    assert.notEqual(text.fontName, figma.mixed);
  });

  test("has an end after its start, inside the text (seen in Figma)", async () => {
    const { figma } = await file();
    const text = figma.createText();
    text.characters = "A😀B";
    assert.throws(() => text.setRangeFontSize(2, 2, 20), { message: "in setRangeFontSize: Empty range selected. 'end' must be greater than 'start'" });
    assert.throws(() => text.setRangeFontSize(0, 9, 20), /in setRangeFontSize: Range outside of available characters\./);
    text.setRangeFontSize(1, 2, 24);
    assert.equal(text.getRangeFontSize(1, 3), 24);
    assert.throws(() => figma.createText().getRangeAllFontNames(0, 0), /Empty range selected/);
    assert.deepEqual(figma.createText().getStyledTextSegments(["fills"]), []);
    assert.equal(text.getRangeHyperlink(0, 1), 1);
    assert.throws(() => text.setRangeHyperlink(0, 1, { type: "URL", value: "component.example" }), { message: "in setRangeHyperlink: Unsupported or invalid hyperlink url" });
  });

  test("a paragraph is one, for what only a paragraph has", async () => {
    const { figma } = await file();
    const text = figma.createText();
    text.characters = "First\nSecond\nThird";
    const before = text.height;
    text.setRangeParagraphSpacing(0, 1, 20);
    assert.equal(text.height, before + 20);
    assert.equal(text.paragraphSpacing, figma.mixed);
    assert.deepEqual(text.getStyledTextSegments(["paragraphSpacing"]).map((s) => [s.characters, s.paragraphSpacing]), [["First\n", 20], ["Second\nThird", 0]]);
    text.setRangeListOptions(7, 8, { type: "UNORDERED" });
    assert.deepEqual(text.getRangeListOptions(6, 12), { type: "UNORDERED" });
  });
});

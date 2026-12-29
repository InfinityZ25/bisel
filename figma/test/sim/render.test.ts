/*
 * The pictures: that the browser puts every layer where the simulator says it
 * is, and that what's drawn is drawn as Figma does.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import type { BaseNode, DropShadowEffect, FrameNode, InnerShadowEffect } from "@figma/plugin-typings/plugin-api-standalone.d.ts";
import type { N } from "../../sim/document.ts";
import { behind } from "../../sim/expose.ts";
import { type Shot, close, picture } from "../../sim/render/picture.ts";
import { runPlugin } from "../../sim/run.ts";
import { RED, file, kinds } from "./help.ts";
import { tangle } from "./tangle.ts";

after(close);

const BLUE = { type: "SOLID", color: { r: 0, g: 0, b: 1 } } as const;
const GREEN = { type: "SOLID", color: { r: 0, g: 1, b: 0 } } as const;
const node = (it: BaseNode) => behind<N>(it)!;

const { chromium } = createRequire(new URL("../../../package.json", import.meta.url))("playwright") as typeof import("playwright");

/** The colours at some places in a picture. */
async function pixels(it: BaseNode, places: [x: number, y: number][], shot: Shot = {}) {
  const { image } = await picture(node(it), shot);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    return await page.evaluate(
      async ([data, at]) => {
        const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
        const context = new OffscreenCanvas(picture.width, picture.height).getContext("2d")!;
        context.drawImage(picture, 0, 0);
        return at.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data]);
      },
      [image.toString("base64"), places] as const,
    );
  } finally {
    await browser.close();
  }
}

describe("the browser agrees", () => {
  test("on where everything is, in a hundred frames of frames", async () => {
    const { figma } = await file();
    for (let seed = 0; seed < 100; seed++) tangle(figma, seed).x = seed * 700;
    const { differences } = await picture(node(figma.currentPage), { compare: true, labels: false, scale: 0.1 });
    assert.deepEqual(differences, []);
  });

  test("on letters that stand on one line, give or take the pixel it rounds by", async () => {
    const { figma } = await file();
    const row = figma.createFrame();
    row.layoutMode = "HORIZONTAL";
    row.counterAxisSizingMode = "AUTO";
    row.counterAxisAlignItems = "BASELINE";
    row.itemSpacing = 4;
    for (const size of [11, 28, 14]) {
      const text = figma.createText();
      text.fontName = { family: "Geist", style: "Regular" };
      text.fontSize = size;
      text.lineHeight = { unit: "PIXELS", value: size + 12 };
      text.characters = "Pier";
      row.appendChild(text);
    }
    const { differences } = await picture(node(row), { compare: true });
    for (const { ours, browser } of differences) ours.forEach((n, i) => assert.ok(Math.abs(n - browser[i]!) <= 1.05, `${ours.join(" ")} and ${browser.join(" ")}`));
  });

  test("on all of a small design system, by day and by night", async () => {
    const { sim } = await runPlugin({ plugin: fileURLToPath(new URL("./plugin/manifest.json", import.meta.url)), log: () => {} });
    for (const page of sim.doc.root.kids) for (const mode of ["Light", "dark"]) assert.deepEqual((await picture(page, { mode, compare: true })).differences, []);
  });
});

describe("what's drawn", () => {
  const plate = async () => {
    const { figma, sim } = await file();
    const frame = figma.createFrame();
    frame.resize(60, 60);
    frame.fills = [RED];
    const child = figma.createRectangle();
    child.resize(60, 30);
    child.fills = [BLUE];
    frame.appendChild(child);
    return { figma, sim, frame, child };
  };

  test("a stroke lies over what the frame holds", async () => {
    const { frame } = await plate();
    frame.strokes = [GREEN];
    frame.strokeWeight = 4;
    assert.deepEqual(await pixels(frame, [[1, 10], [10, 10], [10, 50]]), [[0, 255, 0, 255], [0, 0, 255, 255], [255, 0, 0, 255]]);
  });

  test("and so does an inner shadow (measured)", async () => {
    const { frame } = await plate();
    const shadow: InnerShadowEffect = { type: "INNER_SHADOW", color: { r: 0, g: 0, b: 0, a: 1 }, offset: { x: 8, y: 0 }, radius: 0, visible: true, blendMode: "NORMAL" };
    frame.effects = [shadow];
    assert.deepEqual(await pixels(frame, [[3, 10], [3, 50], [20, 10]]), [[0, 0, 0, 255], [0, 0, 0, 255], [0, 0, 255, 255]]);
  });

  test("a shadow spreads only from a frame that clips and has a fill (measured)", async () => {
    const { figma, frame, child } = await plate();
    child.remove();
    const shadow: DropShadowEffect = { type: "DROP_SHADOW", color: { r: 0, g: 0, b: 0, a: 1 }, offset: { x: 0, y: 0 }, radius: 0, spread: 8, visible: true, blendMode: "NORMAL" };
    frame.effects = [shadow];
    const holder = figma.createFrame();
    holder.fills = [];
    holder.appendChild(frame);
    frame.x = frame.y = 20;
    const edge = async () => (await pixels(holder, [[15, 40]]))[0]![3];
    assert.equal(await edge(), 255);
    frame.clipsContent = false;
    assert.equal(await edge(), 0);
  });

  test("the last shadow is the one on top (seen in Figma)", async () => {
    const { figma, frame, child } = await plate();
    child.remove();
    const shadow = (r: number, b: number): DropShadowEffect => ({ type: "DROP_SHADOW", color: { r, g: 0, b, a: 1 }, offset: { x: 20, y: 0 }, radius: 0, visible: true, blendMode: "NORMAL" });
    frame.effects = [shadow(1, 0), shadow(0, 1)];
    const holder = figma.createFrame();
    holder.fills = [];
    holder.appendChild(frame);
    assert.deepEqual(await pixels(holder, [[70, 30]]), [[0, 0, 255, 255]]);
  });

  test("paints lie on one another, and the opacity is each one's own", async () => {
    const { frame, child } = await plate();
    child.remove();
    frame.fills = [RED, { ...BLUE, opacity: 0.5 }];
    const [[r, , b]] = (await pixels(frame, [[5, 5]])) as [[number, number, number]];
    assert.ok(Math.abs(r - 128) < 2 && Math.abs(b - 128) < 2);
    frame.fills = [{ type: "GRADIENT_LINEAR", gradientTransform: [[0, 1, 0], [-1, 0, 1]], gradientStops: [{ position: 0, color: { r: 1, g: 0, b: 0, a: 1 } }, { position: 1, color: { r: 0, g: 0, b: 1, a: 1 } }] }];
    const [top, foot] = (await pixels(frame, [[30, 1], [30, 58]])) as [number[], number[]];
    assert.ok(top[0]! > 240 && foot[2]! > 240, `${top} ${foot}`);
  });

  test("clips, masks, cuts and turns", async () => {
    const { figma, frame, child } = await plate();
    child.x = 30;
    child.resize(60, 60);
    frame.cornerRadius = 30;
    assert.deepEqual(await pixels(frame, [[1, 1], [40, 30]]), [[0, 0, 0, 0], [0, 0, 255, 255]]);
    const [a, b] = [figma.createRectangle(), figma.createRectangle()];
    b.x = b.y = 50;
    a.fills = b.fills = [BLUE];
    const cut = figma.subtract([a, b], figma.currentPage);
    assert.deepEqual(await pixels(cut, [[25, 25], [75, 75]]), [[0, 0, 255, 255], [0, 0, 0, 0]]);
    const [mask, under] = [figma.createEllipse(), figma.createRectangle()];
    under.fills = [GREEN];
    mask.isMask = true;
    const group = figma.group([mask, under], figma.currentPage);
    assert.deepEqual(await pixels(group, [[2, 2], [50, 50]]), [[0, 0, 0, 0], [0, 255, 0, 255]]);
    const turned = figma.createRectangle();
    turned.resize(40, 20);
    turned.fills = [RED];
    const holder = figma.createFrame();
    holder.fills = [];
    holder.appendChild(turned);
    turned.x = 10;
    turned.y = 60;
    turned.rotation = 90;
    assert.deepEqual(await pixels(holder, [[20, 30], [35, 50]]), [[255, 0, 0, 255], [0, 0, 0, 0]]);
  });

  test("in the mode that's asked for, except where the file says another", async () => {
    const { figma } = await file();
    const theme = figma.variables.createVariableCollection("Theme");
    theme.renameMode(theme.defaultModeId, "Light");
    const night = theme.addMode("Dark");
    const page = figma.variables.createVariable("page", theme, "COLOR");
    page.setValueForMode(theme.defaultModeId, { r: 1, g: 1, b: 1 });
    page.setValueForMode(night, { r: 0, g: 0, b: 0 });
    const frame = figma.createFrame();
    frame.fills = [figma.variables.setBoundVariableForPaint(RED, "color", page)];
    const island: FrameNode = frame.clone();
    island.resize(20, 20);
    frame.appendChild(island);
    island.x = island.y = 0;
    island.setExplicitVariableModeForCollection(theme, theme.defaultModeId);
    const at: [number, number][] = [[50, 50], [5, 5]];
    assert.deepEqual(await pixels(frame, at), [[255, 255, 255, 255], [255, 255, 255, 255]]);
    assert.deepEqual(await pixels(frame, at, { mode: "dark" }), [[0, 0, 0, 255], [255, 255, 255, 255]]);
    assert.deepEqual(await pixels(frame, at, { mode: { Theme: "Dark" } }), [[0, 0, 0, 255], [255, 255, 255, 255]]);
    assert.deepEqual(await pixels(frame, at), [[255, 255, 255, 255], [255, 255, 255, 255]]);
    await assert.rejects(picture(node(frame), { mode: "Dusk" }), /No collection has a mode called Dusk\. There are: Theme \(Light, Dark\)/);
  });

  test("and what isn't drawn as it would be is said", async () => {
    const { sim, frame } = await plate();
    frame.effects = [{ type: "TEXTURE", visible: true, noiseSize: 1, radius: 4, clipToShape: true }, { type: "GLASS", visible: true, lightIntensity: 0.5, lightAngle: 45, refraction: 0.5, depth: 10, dispersion: 0, radius: 8 }];
    await picture(node(frame));
    assert.deepEqual(kinds(sim.notes()).filter((kind) => /drawn/.test(kind)).sort(), ["drawn-near", "not-drawn"]);
  });
});

test("exportAsync is the same picture", async () => {
  const { figma } = await file();
  const frame = figma.createFrame();
  const png = await frame.exportAsync({ format: "PNG", constraint: { type: "SCALE", value: 2 } });
  assert.deepEqual([...png.slice(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
  assert.equal(new DataView(png.buffer).getUint32(16), 200);
  await assert.rejects(frame.exportAsync({ format: "PDF" }), { message: "not simulated: exportAsync as PDF" });
});

import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { FrameNode, VectorNode } from "@figma/plugin-typings/plugin-api-standalone.d.ts";
import { bounds, pieces, written } from "../../sim/paths.ts";
import { RED, box, file, kinds, size } from "./help.ts";

const near = (a: number[], b: number[], by = 0.01) => a.forEach((n, i) => assert.ok(Math.abs(n - b[i]!) < by, `${a.join(" ")} isn't ${b.join(" ")}`));

describe("outlines", () => {
  test("every way of writing one comes to the same few", () => {
    assert.equal(written(pieces("m10 10h20v20H10z")), "M 10 10 L 30 10 L 30 30 L 10 30 Z");
    assert.equal(written(pieces("M0,0L10-5.5.5.5")), "M 0 0 L 10 -5.5 L 0.5 0.5");
    assert.equal(written(pieces("M0 0Q10 0 10 10")), "M 0 0 C 6.6667 0 10 3.3333 10 10");
    // Two flags without a space between them, as Lucide writes them.
    const circle = pieces("M2 12a10 10 0 1020 0 10 10 0 10-20 0");
    near(Object.values(bounds([circle])), [2, 2, 20, 20]);
    assert.throws(() => pieces("M 0 0 X"), /Invalid command/);
  });

  test("a curve is as big as it is, and not as its handles", () => {
    near(Object.values(bounds([pieces("M 0 0 C 0 100 100 100 100 0")])), [0, 0, 100, 75]);
  });

  test("a vector takes five commands and no more (seen in Figma)", async () => {
    const { figma } = await file();
    const vector = figma.createVector();
    for (const [data, bad] of [["M 0 0 H 10", "H"], ["M 0 0 l 10 0", "l"], ["M 0 0 A 5 5 0 0 1 10 10", "A"]] as const) {
      assert.throws(() => (vector.vectorPaths = [{ windingRule: "NONZERO", data }]), { message: `in set_vectorPaths: Failed to convert path. Invalid command at ${bad}` });
    }
    assert.throws(() => (vector.vectorPaths = [{ data: "M 0 0" } as never]), /Required value missing at \[0\]\.windingRule/);
    vector.vectorPaths = [{ windingRule: "NONZERO", data: "M 10 20 L 60 20 L 60 50 Z" }];
    assert.deepEqual(box(vector), [10, 20, 50, 30]);
    assert.equal(vector.vectorPaths[0]!.data, "M 0 0 L 50 0 L 50 30 Z");
    vector.resize(100, 30);
    assert.equal(vector.vectorPaths[0]!.data, "M 0 0 L 100 0 L 100 30 Z");
  });

  test("a network goes there and back", async () => {
    const { figma } = await file();
    const vector = figma.createVector();
    const data = "M 0 0 L 50 0 C 60 10 60 20 50 30 L 0 30 Z";
    vector.vectorPaths = [{ windingRule: "EVENODD", data }];
    const net = vector.vectorNetwork;
    assert.deepEqual([net.vertices.length, net.segments.length, net.regions!.length], [4, 4, 1]);
    await vector.setVectorNetworkAsync(net);
    assert.equal(vector.vectorPaths[0]!.data, "M 0 0 L 50 0 C 60 10 60 20 50 30 L 0 30 L 0 0 Z");
    assert.equal(vector.vectorPaths[0]!.windingRule, "EVENODD");
  });

  test("a line is flat, and a slice has no paint", async () => {
    const { figma, sim } = await file();
    const line = figma.createLine();
    assert.deepEqual([...size(line), line.strokeWeight, line.fills], [100, 0, 1, []]);
    line.resize(40, 0);
    assert.equal(line.height, 0);
    line.resize(40, 2);
    assert.ok(kinds(sim.notes()).includes("line-height"));
    assert.throws(() => (figma.createSlice() as unknown as FrameNode).fills, /no such property 'fills' on SLICE node/);
  });
});

describe("an SVG", () => {
  const icon = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/><circle cx="12" cy="4" r="2"/></svg>';

  test("is a frame with a vector for each shape, that scale with it", async () => {
    const { figma } = await file();
    const frame = figma.createNodeFromSvg(icon);
    assert.deepEqual([frame.type, ...size(frame), frame.fills], ["FRAME", 16, 16, []]);
    const [tick, dot] = frame.children as readonly VectorNode[] as [VectorNode, VectorNode];
    near(box(tick), [2.667, 4, 10.667, 7.333]);
    near(box(dot), [6.667, 1.333, 2.667, 2.667]);
    near([tick.strokeWeight as number], [1.333]);
    assert.deepEqual([tick.strokeCap, tick.strokeJoin, tick.fills], ["ROUND", "ROUND", []]);
    assert.deepEqual((tick.strokes as unknown as { color: object }[])[0]!.color, { r: 0, g: 0, b: 0 });
    frame.resize(32, 32);
    near(box(tick), [5.333, 8, 21.333, 14.667]);
  });

  test("keeps its colours, its groups and its gradients", async () => {
    const { figma } = await file();
    const frame = figma.createNodeFromSvg('<svg width="40" height="20"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f00"/><stop offset="100%" stop-color="blue" stop-opacity=".5"/></linearGradient></defs><g id="Boat" opacity=".5" transform="translate(4 2)"><rect width="10" height="8" rx="2" fill="url(#g)"/><path d="M0 0h4v4z" style="fill:#00ff0080"/></g></svg>');
    const [group] = frame.children;
    assert.deepEqual([group!.type, group!.name, (group as FrameNode).opacity], ["GROUP", "Boat", 0.5]);
    const [rect, path] = (group as FrameNode).children as readonly VectorNode[] as [VectorNode, VectorNode];
    near(box(rect), [4, 2, 10, 8]);
    const [paint] = rect.fills as unknown as [{ type: string; gradientStops: { color: object }[]; gradientTransform: number[][] }];
    assert.equal(paint.type, "GRADIENT_LINEAR");
    assert.deepEqual(paint.gradientStops[1]!.color, { r: 0, g: 0, b: 1, a: 0.5 });
    near(paint.gradientTransform[0]!, [0, 1, 0]);
    near([(path.fills as unknown as { opacity: number }[])[0]!.opacity], [128 / 255]);
  });

  test("says what it can't read, and what isn't one", async () => {
    const { figma } = await file();
    assert.throws(() => figma.createNodeFromSvg('<svg width="9" height="9"><text>Hi</text></svg>'), { message: "not simulated: <text> in an SVG" });
    for (const wrong of ["", "not svg", '<svg viewBox="0 0 10 10"><rect width="10" height="10"/>']) assert.throws(() => figma.createNodeFromSvg(wrong), { message: "in createNodeFromSvg: Failed to convert SVG file" });
  });

  test("flattened is one outline, painted as its topmost was", async () => {
    const { figma } = await file();
    const frame = figma.createNodeFromSvg(icon);
    const vector = figma.flatten(frame.children, frame);
    assert.equal(frame.children.length, 1);
    assert.equal(vector.vectorPaths.length, 2);
    near(box(vector), [2.667, 1.333, 10.667, 10]);
    assert.equal(vector.strokeCap, "ROUND");
    vector.strokes = [RED];
  });
});

describe("pictures", () => {
  const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
  test("are known by what's in them", async () => {
    const { figma } = await file();
    const image = figma.createImage(png);
    assert.deepEqual(await image.getSizeAsync(), { width: 1, height: 1 });
    assert.match(image.hash, /^[0-9a-f]{40}$/);
    const node = figma.createRectangle();
    node.fills = [{ type: "IMAGE", scaleMode: "FILL", imageHash: image.hash }];
    assert.throws(() => (node.fills = [{ type: "IMAGE", scaleMode: "FILL", imageHash: "boat" }]), { message: "in set_fills: Invalid SHA1 hash" });
    assert.throws(() => (node.fills = [{ type: "IMAGE", imageHash: image.hash } as never]), /at \[0\]\.scaleMode/);
    assert.throws(() => figma.createImage(new Uint8Array([1, 2, 3])), { message: "in createImage: Image type is unsupported" });
    assert.deepEqual(await figma.getImageByHash(image.hash)!.getBytesAsync(), png);
  });
});

/*
 * Sizes and places. The ones that say "measured" were read from Figma itself
 * by others: README.md says who.
 */
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { ConstraintType, FrameNode, PluginAPI } from "@figma/plugin-typings/plugin-api-standalone.d.ts";
import { RED, box, file, kinds, size } from "./help.ts";

const rect = (figma: PluginAPI, w: number, h: number, into?: FrameNode) => {
  const node = figma.createRectangle();
  node.resize(w, h);
  into?.appendChild(node);
  return node;
};

/** Hugs, with 10 round and between a 60 × 40 and a 50 × 30. */
function row(figma: PluginAPI) {
  const frame = figma.createFrame();
  frame.layoutMode = "HORIZONTAL";
  frame.paddingLeft = frame.paddingRight = frame.paddingTop = frame.paddingBottom = 10;
  frame.itemSpacing = 10;
  const first = rect(figma, 60, 40, frame);
  const second = rect(figma, 50, 30, frame);
  frame.layoutSizingHorizontal = "HUG";
  frame.layoutSizingVertical = "HUG";
  return { frame, first, second };
}

describe("a flow", () => {
  test("hugs what it holds, and a new one keeps its height", async () => {
    const { figma } = await file();
    const { frame, second } = row(figma);
    assert.deepEqual(size(frame), [140, 60]);
    assert.deepEqual(box(second), [80, 10, 50, 30]);
    const fresh = figma.createFrame();
    fresh.layoutMode = "HORIZONTAL";
    rect(figma, 40, 20, fresh);
    assert.deepEqual([fresh.primaryAxisSizingMode, fresh.counterAxisSizingMode], ["AUTO", "FIXED"]);
    assert.deepEqual(size(fresh), [40, 100]);
  });

  test("shares what's left among those that fill, inside their limits", async () => {
    const { figma } = await file();
    const frame = figma.createFrame();
    frame.layoutMode = "HORIZONTAL";
    frame.resize(300, 50);
    frame.itemSpacing = 10;
    const list = [1, 2, 3].map(() => rect(figma, 10, 10, frame));
    for (const node of list) node.layoutSizingHorizontal = "FILL";
    assert.deepEqual(list.map((n) => Math.round(n.width * 100) / 100), [93.33, 93.33, 93.33]);
    list[0]!.maxWidth = 40;
    list[1]!.minWidth = 150;
    assert.deepEqual(list.map((n) => n.width), [40, 150, 90]);
    assert.deepEqual(list.map((n) => n.x), [0, 50, 210]);
  });

  test("stands its layers where it's told", async () => {
    const { figma } = await file();
    const frame = figma.createFrame();
    frame.layoutMode = "VERTICAL";
    frame.resize(100, 200);
    frame.itemSpacing = 10;
    const [a, b] = [rect(figma, 20, 20, frame), rect(figma, 40, 40, frame)];
    const places = () => [a.x, a.y, b.x, b.y];
    assert.deepEqual(places(), [0, 0, 0, 30]);
    frame.primaryAxisAlignItems = "CENTER";
    frame.counterAxisAlignItems = "CENTER";
    assert.deepEqual(places(), [40, 65, 30, 95]);
    frame.primaryAxisAlignItems = "MAX";
    frame.counterAxisAlignItems = "MAX";
    assert.deepEqual(places(), [80, 130, 60, 160]);
    frame.primaryAxisAlignItems = "SPACE_BETWEEN";
    assert.deepEqual([a.y, b.y], [0, 160]);
    frame.primaryAxisAlignItems = "SPACE_EVENLY";
    assert.deepEqual([a.y, b.y].map(Math.round), [47, 113]);
    frame.primaryAxisAlignItems = "SPACE_AROUND";
    assert.deepEqual([a.y, b.y], [35, 125]);
  });

  test("wraps, and spreads its lines", async () => {
    const { figma } = await file();
    const frame = figma.createFrame();
    frame.layoutMode = "HORIZONTAL";
    frame.resize(110, 200);
    frame.layoutWrap = "WRAP";
    frame.itemSpacing = 10;
    const list = [1, 2, 3, 4, 5].map((n) => rect(figma, 50, 10 * n, frame));
    assert.deepEqual(list.map((n) => [n.x, n.y]), [[0, 0], [60, 0], [0, 30], [60, 30], [0, 80]]);
    frame.counterAxisSpacing = 5;
    assert.deepEqual(list.map((n) => n.y), [0, 0, 25, 25, 70]);
    frame.counterAxisAlignContent = "SPACE_BETWEEN";
    assert.deepEqual(list.map((n) => n.y), [0, 0, 65, 65, 150]);
    frame.counterAxisAlignContent = "AUTO";
    frame.counterAxisSizingMode = "AUTO";
    assert.deepEqual(size(frame), [110, 120]);
    frame.counterAxisSpacing = null;
    assert.equal(frame.counterAxisSpacing, 10);
  });

  test("leaves out what's hidden, and what's placed by hand", async () => {
    const { figma } = await file();
    const { frame, first, second } = row(figma);
    first.visible = false;
    assert.deepEqual(size(frame), [70, 50]);
    first.visible = true;
    second.layoutPositioning = "ABSOLUTE";
    second.x = -5;
    second.y = -6;
    assert.deepEqual(size(frame), [80, 60]);
    assert.deepEqual(box(second), [-5, -6, 50, 30]);
  });

  test("lines letters up on what they stand on", async () => {
    const { figma } = await file();
    const frame = figma.createFrame();
    frame.layoutMode = "HORIZONTAL";
    frame.counterAxisAlignItems = "BASELINE";
    const texts = [12, 28].map((fontSize) => {
      const text = figma.createText();
      text.fontName = { family: "Geist", style: "Regular" };
      text.fontSize = fontSize;
      text.characters = "Tide";
      frame.appendChild(text);
      return text;
    });
    // Geist stands 1.005 of its size below the top of its line, in whole pixels.
    const [small, large] = texts.map((t) => t.y + Math.round(1.005 * (t.fontSize as number)));
    assert.equal(small, large);
    // What hangs under the line counts for a row that hugs.
    frame.counterAxisSizingMode = "AUTO";
    const box = figma.createRectangle();
    box.resize(10, 50);
    frame.appendChild(box);
    assert.equal(frame.height, 50 + texts[1]!.height - 28);
  });

  test("overlaps with a gap below nothing", async () => {
    const { figma } = await file();
    const { frame, second } = row(figma);
    frame.itemSpacing = -12;
    assert.equal(frame.width, 118);
    assert.equal(second.x, 58);
  });

  test("places a turned layer by the box it takes", async () => {
    const { figma } = await file();
    const frame = figma.createFrame();
    frame.layoutMode = "HORIZONTAL";
    frame.counterAxisSizingMode = "AUTO";
    const node = rect(figma, 60, 20, frame);
    node.rotation = 90;
    assert.deepEqual(size(frame), [20, 60]);
    assert.deepEqual([node.x, node.y].map(Math.round), [0, 60]);
  });
});

describe("filling what hugs (measured)", () => {
  test("along the flow it keeps its width", async () => {
    const { figma, sim } = await file();
    const { frame, second } = row(figma);
    second.layoutSizingHorizontal = "FILL";
    assert.deepEqual([frame.width, second.width], [140, 50]);
    assert.ok(kinds(sim.notes()).includes("fill-in-hug"));
  });

  test("a parent that starts to hug keeps the width its child had", async () => {
    const { figma } = await file();
    const { frame, second } = row(figma);
    frame.layoutSizingHorizontal = "FIXED";
    frame.resize(320, frame.height);
    second.layoutSizingHorizontal = "FILL";
    assert.equal(second.width, 230);
    frame.layoutSizingHorizontal = "HUG";
    assert.deepEqual([frame.width, second.width], [320, 230]);
  });

  test("across it, it's as tall as the tallest of the others", async () => {
    const { figma } = await file();
    const { frame, second } = row(figma);
    second.layoutSizingVertical = "FILL";
    assert.deepEqual([frame.height, second.height], [60, 40]);
    frame.layoutSizingVertical = "FIXED";
    frame.resize(frame.width, 100);
    assert.equal(second.height, 80);
    frame.layoutSizingVertical = "HUG";
    assert.deepEqual([frame.height, second.height], [60, 40]);
  });

  test("when all of them fill, the parent keeps the width it had", async () => {
    const { figma } = await file();
    const column = figma.createFrame();
    column.layoutMode = "VERTICAL";
    column.layoutSizingHorizontal = "HUG";
    column.layoutSizingVertical = "HUG";
    const list = [100, 140].map((w) => rect(figma, w, 30, column));
    assert.equal(column.width, 140);
    for (const node of list) node.layoutSizingHorizontal = "FILL";
    assert.deepEqual([column.width, ...list.map((n) => n.width)], [140, 140, 140]);
    list[1]!.resize(60, 30);
    assert.deepEqual([column.width, ...list.map((n) => n.width)], [60, 60, 60]);
  });

  test("a layer that fills no room at all is a pixel wide", async () => {
    const { figma } = await file();
    for (const mode of ["HORIZONTAL", "VERTICAL", "GRID"] as const) {
      const frame = figma.createFrame();
      frame.layoutMode = mode;
      frame.primaryAxisSizingMode = frame.counterAxisSizingMode = "FIXED";
      frame.resize(20, 200);
      frame.paddingLeft = frame.paddingRight = 16;
      const node = rect(figma, 100, 100, frame);
      node.layoutSizingHorizontal = "FILL";
      assert.equal(node.width, 1, mode);
    }
  });

  test("a hugging frame with nothing in it keeps its size", async () => {
    const { figma } = await file();
    const frame = figma.createFrame();
    frame.resize(200, 120);
    frame.layoutMode = "VERTICAL";
    frame.primaryAxisSizingMode = frame.counterAxisSizingMode = "AUTO";
    frame.paddingLeft = 8;
    assert.deepEqual(size(frame), [200, 120]);
    const first = rect(figma, 50, 30, frame);
    assert.deepEqual(size(frame), [58, 30]);
    first.remove();
    frame.itemSpacing = 6;
    assert.deepEqual(size(frame), [58, 30]);
  });
});

describe("strokes in the sums (measured)", () => {
  const framed = (figma: PluginAPI) => {
    const frame = figma.createFrame();
    frame.layoutMode = "VERTICAL";
    frame.primaryAxisSizingMode = frame.counterAxisSizingMode = "AUTO";
    frame.paddingTop = frame.paddingRight = frame.paddingBottom = frame.paddingLeft = 10;
    frame.strokes = [RED];
    frame.strokeWeight = 4;
    frame.strokesIncludedInLayout = true;
    return { frame, child: rect(figma, 50, 50, frame) };
  };

  test("an inner stroke that counts adds to every side", async () => {
    const { figma } = await file();
    const { frame, child } = framed(figma);
    assert.deepEqual([...size(frame), child.x, child.y], [78, 78, 14, 14]);
    frame.strokeTopWeight = 8;
    frame.strokeRightWeight = 2;
    frame.strokeBottomWeight = 6;
    assert.deepEqual([...size(frame), child.x, child.y], [76, 84, 14, 18]);
    assert.equal(frame.strokeWeight, figma.mixed);
  });

  test("one that's outside, hidden, or doesn't count takes no room", async () => {
    const { figma } = await file();
    for (const change of [(f: FrameNode) => (f.strokesIncludedInLayout = false), (f: FrameNode) => (f.strokeAlign = "OUTSIDE"), (f: FrameNode) => (f.strokeAlign = "CENTER"), (f: FrameNode) => (f.strokes = [{ ...RED, visible: false }])]) {
      const { frame, child } = framed(figma);
      change(frame);
      assert.deepEqual([...size(frame), child.x, child.y], [70, 70, 10, 10]);
    }
  });
});

describe("constraints (measured)", () => {
  const cases: Record<string, { grown: number[]; shrunk: number[] }> = {
    "MAX/MIN": { grown: [183.25, 64, 167.5, -8.5, 24, 24], shrunk: [52, 48, 36.5, -8.5, 24, 24] },
    "CENTER/CENTER": { grown: [183.25, 64, 122.5, -0.5, 24, 24], shrunk: [52, 48, 56.5, -8.5, 24, 24] },
    "STRETCH/STRETCH": { grown: [183.25, 64, 76.5, -8.5, 115, 40], shrunk: [52, 48, 76.5, -8.5, 16, 24] },
    "SCALE/SCALE": { grown: [183.25, 64, 152.376359, -11.333333, 47.804348, 32], shrunk: [52, 48, 43.23913, -8.5, 13.565217, 24] },
    "MIN/MAX": { grown: [183.25, 64, 76.5, 7.5, 24, 24], shrunk: [52, 48, 76.5, -8.5, 24, 24] },
  };
  for (const [name, { grown, shrunk }] of Object.entries(cases)) {
    test(`${name} on a badge, as its hugging button grows and shrinks`, async () => {
      const { figma } = await file();
      const frame = figma.createFrame();
      frame.layoutMode = "HORIZONTAL";
      frame.paddingLeft = frame.paddingRight = 16;
      frame.paddingTop = frame.paddingBottom = 12;
      frame.layoutSizingHorizontal = "HUG";
      frame.layoutSizingVertical = "HUG";
      const label = rect(figma, 60, 24, frame);
      const badge = rect(figma, 24, 24, frame);
      badge.layoutPositioning = "ABSOLUTE";
      badge.x = frame.width - 15.5;
      badge.y = -8.5;
      const [horizontal, vertical] = name.split("/") as [ConstraintType, ConstraintType];
      badge.constraints = { horizontal, vertical };
      const near = (expected: number[]) => [...size(frame), ...box(badge)].forEach((n, i) => assert.ok(Math.abs(n - expected[i]!) < 1e-4, `${i}: ${n}, not ${expected[i]}`));
      near([92, 48, 76.5, -8.5, 24, 24]);
      label.resize(151.25, 40);
      near(grown);
      label.resize(20, 24);
      near(shrunk);
    });
  }

  test("resize pulls children along, and resizeWithoutConstraints doesn't", async () => {
    const { figma } = await file();
    const frame = figma.createFrame();
    const child = rect(figma, 80, 80, frame);
    child.constraints = { horizontal: "STRETCH", vertical: "STRETCH" };
    frame.resize(200, 200);
    assert.deepEqual(size(child), [180, 180]);
    frame.resizeWithoutConstraints(100, 100);
    assert.deepEqual(size(child), [180, 180]);
  });
});

describe("a grid", () => {
  /** 300 × 200 with gaps of 10. */
  const grid = (figma: PluginAPI, columns: string, rows = "1fr") => {
    const frame = figma.createFrame();
    frame.layoutMode = "GRID";
    frame.resize(300, 200);
    const [c, r] = [columns.split(" "), rows.split(" ")];
    frame.gridColumnCount = c.length;
    frame.gridRowCount = r.length;
    frame.gridColumnGap = frame.gridRowGap = 10;
    for (const [list, tracks] of [[c, frame.gridColumnSizes], [r, frame.gridRowSizes]] as const) {
      list.forEach((said, i) => {
        tracks[i]!.type = said === "hug" ? "HUG" : said.endsWith("fr") ? "FLEX" : "FIXED";
        if (said !== "hug") tracks[i]!.value = parseFloat(said);
      });
    }
    return frame;
  };
  const put = (figma: PluginAPI, frame: FrameNode, w: number, row: number, column: number, span = 1) => {
    const node = figma.createRectangle();
    node.resize(w, 10);
    frame.appendChildAt(node, row, column);
    if (span > 1) node.gridColumnSpan = span;
    return node;
  };
  const xs = (...nodes: { x: number }[]) => nodes.map((n) => Math.round(n.x * 10) / 10);

  test("shares, fixed tracks and tracks that hug (measured)", async () => {
    const { figma } = await file();
    const wide = grid(figma, "1fr 1fr");
    assert.deepEqual(xs(put(figma, wide, 220, 0, 0), put(figma, wide, 10, 0, 1)), [0, 155]);
    const less = grid(figma, "0.25fr 0.25fr 20", "0.5fr 0.25fr");
    const [, b, c] = [put(figma, less, 10, 0, 0), put(figma, less, 10, 1, 1), put(figma, less, 10, 0, 2)];
    assert.deepEqual([Math.round(b.x), Math.round(b.y * 10) / 10, c.x], [140, 136.7, 280]);
    const hugs = grid(figma, "hug hug");
    assert.deepEqual(xs(put(figma, hugs, 30, 0, 0), put(figma, hugs, 40, 0, 1)), [0, 40]);
    const spans = grid(figma, "hug hug 1fr", "1fr 1fr");
    put(figma, spans, 160, 0, 0, 2);
    assert.deepEqual(xs(put(figma, spans, 10, 1, 1), put(figma, spans, 10, 1, 2)), [150, 170]);
    const over = grid(figma, "hug 1fr");
    assert.deepEqual(xs(put(figma, over, 400, 0, 0), put(figma, over, 10, 0, 1)), [0, 410]);
  });

  test("hugs its tracks", async () => {
    const { figma } = await file();
    const frame = grid(figma, "40 hug", "hug 30");
    put(figma, frame, 70, 0, 1);
    frame.paddingLeft = 5;
    frame.layoutSizingHorizontal = "HUG";
    frame.layoutSizingVertical = "HUG";
    assert.deepEqual(size(frame), [40 + 10 + 70 + 5, 10 + 10 + 30]);
    assert.throws(() => (frame.gridColumnSizes[0]!.type = "FLEX"), /FLEX tracks cannot be set on a grid that hugs/);
  });

  test("takes one more row when it's full, and puts children in the next free cell", async () => {
    const { figma } = await file();
    const frame = figma.createFrame();
    frame.layoutMode = "GRID";
    frame.gridColumnCount = 3;
    frame.gridAutoTracks = "ROWS";
    const kids = Array.from({ length: 7 }, () => {
      const child = figma.createFrame();
      frame.appendChild(child);
      return child;
    });
    assert.equal(frame.gridRowCount, 3);
    assert.deepEqual(kids.map((k) => [k.gridRowAnchorIndex, k.gridColumnAnchorIndex]), [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0]]);
    kids[6]!.remove();
    assert.equal(frame.gridRowCount, 2);
    assert.throws(() => (frame.gridRowCount = 4), /rows are managed automatically/);
  });

  test("refuses what doesn't fit", async () => {
    const { figma } = await file();
    const frame = grid(figma, "1fr 1fr 1fr", "1fr 1fr");
    const a = put(figma, frame, 10, 0, 0);
    const b = put(figma, frame, 10, 1, 1);
    assert.throws(() => frame.appendChildAt(figma.createFrame(), 5, 0), { message: "in appendChildAt: Column index 0 or row index 5 out of bounds for grid with 3 columns and 2 rows" });
    assert.throws(() => frame.appendChildAt(figma.createFrame(), 0, 0), { message: "in appendChildAt: Cannot append child to grid at specified position: Can't place child at this position because it is occupied by another node" });
    assert.throws(() => a.setGridChildPosition(1, 1), /occupied by another node/);
    assert.throws(() => (a.gridRowSpan = 3), { message: "in set_gridRowSpan: Row span exceeds grid row count" });
    assert.throws(() => (frame.gridRowCount = 1), { message: "in set_gridRowCount: Cannot set grid row count: Cannot delete occupied row/column" });
    b.remove();
    frame.gridRowCount = 1;
    assert.equal(frame.gridRowSizes.length, 1);
  });

  test("aligns a child in its cell, or fills it", async () => {
    const { figma } = await file();
    const frame = grid(figma, "1fr 1fr", "1fr");
    const node = put(figma, frame, 45, 0, 1);
    node.gridChildHorizontalAlign = "CENTER";
    node.gridChildVerticalAlign = "MAX";
    assert.deepEqual([node.x, node.y], [205, 190]);
    node.layoutSizingHorizontal = "FILL";
    assert.deepEqual([node.x, node.width], [155, 145]);
  });
});

describe("groups", () => {
  test("are as big as what they show, and leave coordinates alone (measured)", async () => {
    const { figma } = await file();
    const frame = figma.createFrame();
    frame.resize(800, 800);
    const at = (x: number, y: number) => {
      const node = rect(figma, 60, 60, frame);
      node.x = x;
      node.y = y;
      return node;
    };
    const [a, b] = [at(100, 100), at(200, 200)];
    const group = figma.group([a, b], frame);
    assert.deepEqual(box(group), [100, 100, 160, 160]);
    assert.deepEqual([a.x, a.y], [100, 100]);
    a.x = 50;
    assert.deepEqual(box(group), [50, 100, 210, 160]);
    group.x = 300;
    assert.deepEqual([a.x, a.y, b.x, b.y], [300, 100, 450, 200]);
    b.remove();
    a.remove();
    assert.equal(group.removed, true);
  });

  test("a boolean keeps its parts and takes their box", async () => {
    const { figma } = await file();
    const [a, b] = [rect(figma, 40, 40), rect(figma, 40, 40)];
    b.x = b.y = 20;
    const cut = figma.intersect([a, b], figma.currentPage);
    assert.deepEqual(box(cut), [20, 20, 20, 20]);
    cut.booleanOperation = "UNION";
    assert.deepEqual(box(cut), [0, 0, 60, 60]);
    assert.equal(a.parent, cut);
  });
});

test("turns against the clock about its corner, and says so on the page", async () => {
  const { figma } = await file();
  const node = rect(figma, 100, 40);
  node.x = node.y = 100;
  node.rotation = 90;
  assert.deepEqual([node.x, node.y], [100, 100]);
  const { x, y, width, height } = node.absoluteBoundingBox!;
  assert.deepEqual([x, y, width, height].map(Math.round), [100, 0, 40, 100]);
  node.rotation = 200;
  assert.equal(Math.round(node.rotation), -160);
  assert.throws(() => ((node.relativeTransform as unknown as number[][])[0]![0] = 0), TypeError);
});

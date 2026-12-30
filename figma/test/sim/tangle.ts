import type { FrameNode, PluginAPI, RectangleNode, TextNode } from "@figma/plugin-typings/plugin-api-standalone.d.ts";

/** Numbers that seem to be anything, and are the same every time. */
export function dice(seed: number) {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)]!, upTo: (n: number) => Math.floor(next() * (n + 1)), odds: (p: number) => next() < p };
}

const WORDS = "the tide comes in twice a day and nobody on the north pier has ever asked it why so-and-so left early".split(" ");

/**
 * A frame of frames, with flows, grids, words and boxes in no order at all.
 * What Figma would refuse isn't in it, and neither is what stands on its
 * letters: a browser rounds those its own way, and they have a test to themselves.
 */
export function tangle(figma: PluginAPI, seed: number): FrameNode {
  const { next, pick, upTo, odds } = dice(seed);
  const colour = () => ({ type: "SOLID", color: { r: 0.6 + next() * 0.4, g: 0.6 + next() * 0.4, b: 0.6 + next() * 0.4 } }) as const;

  const fill = (frame: FrameNode, depth: number) => {
    const count = 1 + upTo(3);
    for (let i = 0; i < count; i++) {
      const kind = depth > 2 ? pick(["box", "text"]) : pick(["box", "text", "text", "frame", "frame"]);
      let node: FrameNode | RectangleNode | TextNode;
      if (kind === "text") {
        const text = figma.createText();
        text.fontName = { family: "Geist", style: pick(["Regular", "Medium", "SemiBold"]) };
        text.fontSize = pick([11, 12, 13, 14, 16, 20]);
        text.lineHeight = pick([{ unit: "AUTO" }, { unit: "PIXELS", value: 22 }, { unit: "PERCENT", value: 140 }]);
        text.characters = Array.from({ length: 1 + upTo(9) }, () => pick(WORDS)).join(" ");
        node = text;
      } else if (kind === "box") {
        node = figma.createRectangle();
        node.resize(10 + upTo(70), 10 + upTo(40));
      } else {
        node = figma.createFrame();
        node.resize(60 + upTo(200), 40 + upTo(80));
      }
      if (node.type !== "TEXT") node.fills = [colour()];
      if (frame.layoutMode === "GRID" && frame.children.length >= frame.gridColumnCount * frame.gridRowCount) frame.gridRowCount++;
      frame.appendChild(node);
      if (node.type === "FRAME") {
        lay(node);
        fill(node, depth + 1);
      }
      size(frame, node);
    }
  };

  const lay = (frame: FrameNode) => {
    frame.layoutMode = pick(["HORIZONTAL", "VERTICAL", "VERTICAL", "HORIZONTAL", "GRID"]);
    frame.paddingLeft = upTo(20);
    frame.paddingRight = upTo(20);
    frame.paddingTop = upTo(20);
    frame.paddingBottom = upTo(20);
    if (odds(0.3)) {
      frame.strokes = [colour()];
      frame.strokeWeight = 1 + upTo(3);
      frame.strokeAlign = pick(["INSIDE", "OUTSIDE", "CENTER"]);
      frame.strokesIncludedInLayout = odds(0.5);
    }
    if (frame.layoutMode === "GRID") {
      frame.gridColumnCount = 1 + upTo(2);
      frame.gridRowCount = 1 + upTo(1);
      frame.gridColumnGap = upTo(12);
      frame.gridRowGap = upTo(12);
      for (const track of [...frame.gridColumnSizes, ...frame.gridRowSizes]) {
        track.type = pick(["FLEX", "HUG", "FIXED"]);
        if (track.type === "FIXED") track.value = 20 + upTo(60);
      }
      return;
    }
    frame.itemSpacing = odds(0.15) ? -upTo(8) : upTo(16);
    frame.primaryAxisAlignItems = pick(["MIN", "CENTER", "MAX", "SPACE_BETWEEN", "SPACE_EVENLY", "SPACE_AROUND"]);
    frame.counterAxisAlignItems = pick(["MIN", "CENTER", "MAX"]);
    if (frame.layoutMode === "HORIZONTAL" && frame.itemSpacing >= 0 && odds(0.25)) {
      frame.layoutWrap = "WRAP";
      frame.counterAxisSpacing = upTo(12);
      if (odds(0.3)) frame.counterAxisAlignContent = "SPACE_BETWEEN";
    }
  };

  /** Fills only where there's something to fill. */
  const size = (parent: FrameNode, node: FrameNode | RectangleNode | TextNode) => {
    const grid = parent.layoutMode === "GRID";
    const wraps = parent.layoutWrap === "WRAP";
    for (const side of ["layoutSizingHorizontal", "layoutSizingVertical"] as const) {
      const along = (parent.layoutMode === "VERTICAL") === (side === "layoutSizingVertical");
      const hugs = (node.type === "FRAME" && node.layoutMode !== "GRID" && !(node.layoutWrap === "WRAP" && side === "layoutSizingHorizontal")) || node.type === "TEXT";
      const mayFill = parent[side] === "FIXED" && !grid && !(wraps && (along || side === "layoutSizingVertical"));
      if (mayFill && odds(0.4)) node[side] = "FILL";
      else if (hugs && odds(0.6)) node[side] = "HUG";
    }
    if (node.type === "FRAME" && odds(0.15)) node.minWidth = 30 + upTo(80);
    if (odds(0.08)) node.visible = false;
  };

  const top = figma.createFrame();
  top.name = `Tangle ${seed}`;
  top.fills = [colour()];
  lay(top);
  top.resize(200 + upTo(260), 160 + upTo(200));
  top.primaryAxisSizingMode = "FIXED";
  top.counterAxisSizingMode = "FIXED";
  fill(top, 0);
  return top;
}

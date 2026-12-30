import type { PropRef } from "../kit/define.ts";
import { column, ellipse, free, path, rect, row, text } from "../kit/el.ts";

export const states = ["Rest", "Hover", "Pressed", "Focus", "Disabled"] as const;
export const answers = { prop: "State", rest: "Rest", hover: "Hover", pressed: "Pressed" };

export function mark(radio: boolean, on: string, state: string) {
  const filled = on !== "No";
  const radius = radio ? "control" : "mark";
  const down = state === "Pressed";
  return free(
    {
      name: radio ? "Circle" : "Box", w: 18, h: 18, radius,
      ...(filled
        ? { depth: "fill", ...(down ? { fill: { face: "fill-hover" } } : {}) }
        : { fill: down ? "surface-3" : "surface", stroke: down || state === "Hover" ? "ink-3" : "line-field", shadows: [{ inset: true, y: 1, blur: 2, colour: "groove-shade" }] }),
      ...(state === "Disabled" ? { opacity: "opacity/off" } : {}),
    },
    state === "Focus" && rect({ name: "Focus", inset: -4, radius: radio ? radius : 9, stroke: "focus", strokeW: "focus/width" }),
    filled && (radio
      ? ellipse({ name: "Dot", w: 7, h: 7, at: [5.5, 5.5], fill: "on-accent" })
      : path(on === "Some" ? "M 4.9 9 L 13.1 9" : "M 4.33 9 L 7.25 11.92 L 13.67 5.5", { name: "Tick", stroke: "on-accent", strokeW: 1.75, cap: "ROUND" })),
  );
}

export function choice(radio: boolean, on: string, state: string, p: Record<string, PropRef>) {
  return row({ w: 224, gap: 10, align: "start" },
    row({ name: "First line", h: 22 }, mark(radio, on, state)),
    column({ name: "Words", w: "fill", show: p["Show label"], ...(state === "Disabled" ? { opacity: 60 } : {}) },
      text(p.Label, { w: "fill" }), text(p.Description, { w: "fill", size: "caption", color: "ink-3", show: p["Show description"] })),
  );
}

/*
 * Writes src/lib/icons.tsx: the few of Lucide's icons the components draw, each
 * as one line of path. Add a name here and run node scripts/icons.mjs. Yours can
 * come from Lucide or anywhere else; these are only what Bisel shows by itself.
 */
import { readFileSync, writeFileSync } from "node:fs";

const names = `ArrowDownRight ArrowLeft ArrowRight ArrowUp ArrowUpRight CalendarDays Check ChevronDown ChevronLeft ChevronRight ChevronsLeftRight ChevronsUpDown
  CircleAlert CircleCheck Copy File FileArchive FileImage FileSpreadsheet FileText FileVideo Folder FolderOpen GripVertical Info Menu Minus Monitor Moon
  MoreHorizontal PanelLeftClose PanelLeftOpen Pin Pipette Plus Ruler Search Sparkles Star Sun TriangleAlert Upload X
  ChartSpline Eye EyeOff Hand Lasso Lock LockOpen Magnet Maximize2 Minimize2 Pause Pencil Play Redo2 Rewind SquareDashed StepBack StepForward Trash2 Undo2`.split(/\s+/);

const file = (name) => ({ MoreHorizontal: "ellipsis" })[name] ?? name.replace(/(?<=[a-z])(?:[A-Z]|\d)/g, "-$&").toLowerCase();
/** A path's first move is from the corner, whichever way it's written. After another path it wouldn't be. */
const fromCorner = (d) => d.replace(/^m\s*(-?[\d.]+(?:\s*,?\s*)-?[\d.]+)\s*(?=(-?[\d.])?)/, (_, point, more) => `M${point}${more ? "l" : ""}`);
const round = (value) => String(Math.round(value * 1000) / 1000);
const shapes = {
  path: ({ d }) => fromCorner(d),
  line: ({ x1, y1, x2, y2 }) => `M${x1} ${y1}L${x2} ${y2}`,
  circle: ({ cx, cy, r }) => `M${round(cx - r)} ${cy}a${r} ${r} 0 1 0 ${round(r * 2)} 0a${r} ${r} 0 1 0-${round(r * 2)} 0`,
  polyline: ({ points }) => `M${points}`,
  rect({ x = 0, y = 0, width, height, rx = 0, ry = rx }) {
    const [wide, tall] = [round(width - rx * 2), round(height - ry * 2)];
    const corner = (to) => (Number(rx) ? `a${rx} ${ry} 0 0 1 ${to}` : "");
    return `M${round(+x + +rx)} ${y}h${wide}${corner(`${rx} ${ry}`)}v${tall}${corner(`-${rx} ${ry}`)}h-${wide}${corner(`-${rx}-${ry}`)}v-${tall}${corner(`${rx}-${ry}`)}z`;
  },
};
/** Some are only another name for one. */
async function data(name) {
  const path = new URL(`../node_modules/lucide-react/dist/esm/icons/${name}.mjs`, import.meta.url);
  const alias = /from ['"]\.\/([\w-]+)\.mjs['"]/.exec(readFileSync(path, "utf8"));
  return alias ? data(alias[1]) : (await import(path)).__iconData;
}
const drawn = await Promise.all(names.map(async (name) => {
  const { node } = await data(file(name));
  return `export const ${name} = /* @__PURE__ */ icon("${node.map(([shape, given]) => shapes[shape](given)).join("")}"${name === "Check" ? ', "lucide-check"' : ""});`;
}));
writeFileSync(new URL("../src/lib/icons.tsx", import.meta.url), `/* Written by scripts/icons.mjs, from Lucide (ISC, see THIRD-PARTY.md). */
import type { ComponentProps } from "react";

import { cn } from "./cn.js";

const icon = (d: string, name?: string) => ({ className, ...props }: ComponentProps<"svg">) => (
  <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={cn("lucide", name, className)} {...props}>
    <path d={d} />
  </svg>
);

${drawn.join("\n")}
`);

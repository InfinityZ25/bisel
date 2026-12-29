import type { TreemapItem } from "@bisel/react";

const MB = 1e6;
/** Invented files. `value` is how many bytes one is, and `shade` how many days ago somebody opened it. */
const folder = (name: string, count: number, largest: number, days: number): TreemapItem => ({
  name,
  children: Array.from({ length: count }, (_, at) => ({ name: `${name} ${at + 1}`, value: Math.round((largest * MB) / (at + 1) ** 0.6), shade: Math.round(days * (0.5 + ((at * 7) % 10) / 10)) })),
});
const held: TreemapItem[] = [
  folder("Photos", 240, 900, 400),
  { name: "Projects", children: [folder("Harbour film", 24, 9000, 30), folder("Mill documentary", 40, 12_000, 610)] },
  folder("Music", 160, 300, 500),
  folder("Downloads", 90, 800, 700),
  { name: "Old laptop.img", value: 41_800 * MB, shade: 1130 },
];
export const disk = () => held;

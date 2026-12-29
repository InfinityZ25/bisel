import { Atlas, BarChart, Distribution, Flame, Heatmap, Horizon, LineChart, Overlaps, PriceChart, Sankey, Scatter, Spans, TimeChart, Treemap, Web, bars, useCrossfilter } from "@bisel/react";
import { useEffect, type ReactNode } from "react";

import { bell, seeded } from "../../demos/data/random.js";

const DAY = 86_400_000;
const heights = Array.from({ length: 180 }, (_, index) => 1.1 + Math.sin(index / 26) * 0.3 + Math.sin(index / 7) * 0.1 + 2.1 * Math.exp(-(((index - 118) / 9) ** 2)) + Math.sin(index * 2.3) * 0.04);

/** Two heaps, for a small picture. */
const heaps = Array.from({ length: 900 }, (_, index) => (index % 5 < 2 ? 24 : 58) + ((((index * 0.618) % 1) + ((index * 0.755) % 1) + ((index * 0.57) % 1)) / 1.5 - 1) * (index % 5 < 2 ? 18 : 40));

/** An island in seven parts, for a small picture. */
const parts = [[4, 40, 30, 8, 58, 30, 48, 62, 16, 70], [30, 8, 74, 2, 92, 26, 58, 30], [58, 30, 92, 26, 104, 58, 78, 70, 48, 62], [92, 26, 74, 2, 118, 6, 140, 34, 104, 58], [104, 58, 140, 34, 150, 66, 124, 92, 78, 70], [16, 70, 48, 62, 78, 70, 70, 100, 34, 104], [78, 70, 124, 92, 104, 112, 70, 100]].map((outline, index) => ({ id: String(index), name: "", outline }));
/** Three rings that are only tied where they meet. */
const ring = (from: number, many: number) => Array.from({ length: many }, (_, index) => ({ from: String(from), to: String(from + index + 1) }));
const knots = { nodes: Array.from({ length: 21 }, (_, index) => ({ id: String(index), kind: index % 7 ? 0 : 1, size: index % 7 ? 2 : 9 })), links: [...ring(0, 6), ...ring(7, 6), ...ring(14, 6), { from: "3", to: "7" }, { from: "10", to: "14" }, { from: "17", to: "0" }] };
/** Who has what, of five. Two of them go together. */
const having = Array.from({ length: 260 }, (_, index) => (index % 3 ? [3, 3, 1, 4, 3, 8, 12][index % 7] : [16, 2, 5, 9][index % 4]));
/** Forty that end with the same thing. */
const lanes = Array.from({ length: 40 }, (_, lane) => ({ lane, from: 4 + ((lane * 7) % 40) + lane, turn: 52 + (lane % 4) + Math.floor(lane / 14) * 14, to: 70 + ((lane * 11) % 24) + Math.floor(lane / 14) * 8 }));

/** A week by the hour. */
const week = Array.from({ length: 7 * 24 }, (_, index) => {
  const [day, hour] = [Math.floor(index / 24), index % 24];
  return 12 + 40 * Math.exp(-(((hour - 8) / 2.4) ** 2)) * (day > 4 ? 0.2 : 1) + 52 * Math.exp(-(((hour - 18.5) / 3) ** 2)) * (day > 4 ? 0.7 : 1) + 6 * Math.sin(index * 1.7);
});

/** Three rows of a month by the hour, of which one does something else. */
const rows = ["North", "South", "East"].map((_, row) => Float32Array.from({ length: 720 }, (_, hour) => 1.1 * Math.sin((hour / 24 + row) * 0.9) + 0.7 * Math.sin(hour / 5.1 + row * 2) + (row === 1 && hour > 430 && hour < 610 ? 2.4 * Math.sin(((hour - 430) / 180) * Math.PI) : 0)));

/** Ten weeks of a price, from where it was the day before. */
const priced = (() => {
  const close = Array.from({ length: 60 }, (_, day) => 40 + 5 * Math.sin(day / 8.5 + 6.4) + day * 0.09 + 1.5 * Math.sin(day * 2.3) + 0.9 * Math.sin(day * 5.1));
  const open = close.map((_, day) => close[day - 1] ?? 36);
  const reach = (day: number) => 0.4 + 0.9 * Math.abs(Math.sin(day * 3.7));
  return bars({ time: close.map((_, day) => Date.UTC(2026, 8, 1) + day * DAY), open, close, high: close.map((price, day) => Math.max(price, open[day]) + reach(day)), low: close.map((price, day) => Math.min(price, open[day]) - reach(day + 1)) });
})();

/** Two heaps of points. */
const spots = (() => {
  const random = seeded(41);
  const near = bell(random);
  return Array.from({ length: 700 }, (_, index) => {
    const along = near() * 26;
    return index % 5 < 3 ? [32 + along, 30 + along * 0.4 + near() * 18] : [72 + near() * 20, 66 + near() * 20];
  });
})();

/** Journeys by the hour and how late: a hand is on the evening, and the other chart answers. */
const trips = (() => {
  const all = Array.from({ length: 2400 }, (_, index) => [(index * 0.618) % 1, (index * 0.7549) % 1, (index * 0.5698) % 1]);
  const hour = all.map(([a, b, c]) => (c < 0.45 ? 8 : 17.5) + (a + b - 1) * 7);
  return { hour, late: all.map(([a, b], index) => 3 + (hour[index] > 15 && hour[index] < 20 ? 9 : 0) + (a + ((b * 7.3) % 1) - 1) * 6) };
})();
function Together() {
  const things = useCrossfilter(trips);
  useEffect(() => things.filter("hour", { from: 15, to: 20 }), [things]);
  return (
    <div className="grid w-64 grid-cols-2 gap-x-4">
      <Distribution label="Journeys by the hour" height={118} controls={false} from={things} values="hour" width={1} format={(hour) => `${Math.round(hour)}:00`} />
      <Distribution label="How late they were" height={118} controls={false} from={things} values="late" width={1} format={(late) => `${Math.round(late)} min`} />
    </div>
  );
}

export const thumbs: Record<string, ReactNode> = {
  chart: <div className="w-60"><BarChart label="Hours by week" height={110} series={[{ name: "Hours" }]} data={[42, 58, 51, 70, 64, 82].map((value, index) => ({ label: `W${45 + index}`, values: [value] }))} /></div>,
  "line-chart": <div className="w-60"><LineChart label="Enquiries by week" height={110} series={[{ name: "Enquiries" }]} data={[12, 15, 11, 18, 17, 24, 22, 31].map((value, index) => ({ label: `W${43 + index}`, values: [value] }))} /></div>,
  "time-chart": <div className="w-60"><TimeChart label="A river, day by day" height={84} controls={false} series={[{ name: "Height", area: true }]} data={{ times: { start: Date.UTC(2026, 5, 1), step: DAY }, values: [heights] }} start={[Date.UTC(2026, 7, 20), Date.UTC(2026, 9, 20)]} /></div>,
  "price-chart": <div className="w-60"><PriceChart label="A price, day by day" height={118} legend={false} controls={false} decimals={0} bars={priced} start={34} defaultIndicators={[{ kind: "ema", length: 9 }]} /></div>,
  scatter: <div className="w-60"><Scatter label="Two heaps of points" height={120} controls={false} edges={false} x={spots.map(([x]) => x)} y={spots.map(([, y]) => y)} /></div>,
  horizon: <div className="w-60"><Horizon label="Three rows of a month" controls={false} base={0} fold={1} series={["North", "South", "East"]} data={{ times: { start: Date.UTC(2026, 5, 1), step: DAY / 24 }, values: rows }} format={(value) => value.toFixed(1)} /></div>,
  crossfilter: <Together />,
  distribution: <div className="w-60"><Distribution label="Two heaps" height={110} controls={false} values={heaps} width={4} /></div>,
  heatmap: <div className="w-60"><Heatmap label="A week by the hour" height={108} controls={false} legend={false} edges={false} rows={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]} columns={Array.from({ length: 24 }, (_, hour) => String(hour))} values={week} /></div>,
  // Drawn as wide as it lies down, and made small: at this size it's the bands that tell, and not their names.
  sankey: <div className="h-32 w-64"><div className="h-72 w-152 origin-top-left scale-[0.42] [&_.bisel-label]:hidden"><Sankey label="Where a town’s water goes" height={288} controls={false} gather={0} defaultKept={["Farms"]} links={[["River", "Works", 6], ["Wells", "Works", 4], ["Rain", "Tanks", 3], ["Works", "Homes", 5], ["Works", "Farms", 3], ["Works", "Lost", 2], ["Tanks", "Farms", 2], ["Tanks", "Homes", 1]].map(([from, to, value]) => ({ from: String(from), to: String(to), value: Number(value) }))} /></div></div>,
  treemap: <div className="w-60"><Treemap label="What fills a shelf, and what’s asked for more than last year" height={128} controls={false} shade={{ label: "Change", middle: 0 }} items={[["Maps", 34, 4], ["Novels", 27, -3], ["Atlases", 15, 1], ["Poems", 12, -1], ["Plays", 9, 3], ["Notes", 8, -4]].map(([name, value, shade]) => ({ name: String(name), value: Number(value), shade: Number(shade) }))} /></div>,
  atlas: <div className="h-33 w-52 overflow-hidden [&_.bisel-label]:hidden"><Atlas label="An island by how much of it there is in each part" areas={parts} values={[3, 6, 9, 4, 2, 5, 7]} height={168} controls={false} /></div>,
  web: <div className="w-60 [&_.bisel-label]:hidden"><Web label="What’s tied to what" nodes={knots.nodes} links={knots.links} kinds={["Places", "Suppliers"]} labels={0} height={148} controls={false} /></div>,
  overlaps: <div className="h-34 w-60"><div className="w-100 origin-top-left scale-[0.6]"><Overlaps label="What comes together" sets={["Slugs", "Rust", "Mice", "Frost", "Mould"]} members={having} height={226} controls={false} /></div></div>,
  spans: <div className="w-60"><Spans label="Forty courses, in the order they ended" spans={{ lane: lanes.flatMap(({ lane }) => [lane, lane]), from: lanes.flatMap(({ from, turn }) => [from, turn]), to: lanes.flatMap(({ turn, to }) => [turn, to]), kind: lanes.flatMap(() => [0, 1]) }} lanes={40} kinds={["Before", "After"]} format={(time) => String(Math.round(time))} height={132} controls={false} /></div>,
  flame: <div className="w-60"><Flame label="Calls inside calls" controls={false} strip={false} calls={[{ name: "open", length: 100, kind: "one", children: [{ name: "read", length: 58, kind: "two", children: [{ name: "parse", length: 40, kind: "two" }] }, { name: "draw", start: 60, length: 38, kind: "three", children: [{ name: "lines", start: 62, length: 26, kind: "three" }] }] }]} /></div>,
};

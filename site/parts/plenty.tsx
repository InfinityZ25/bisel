import { Road } from "../demos/heatmap.js";
import { Terminal } from "../demos/price-chart.js";
import { Power } from "../demos/sankey.js";

/** The big charts, as they are on their own pages: one to draw on, one to follow, and one to get closer to. */
export function Plenty() {
  return (
    <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-2">
      <div data-demo="price-chart" className="lg:col-span-2"><Terminal /></div>
      <div data-demo="sankey" className="grid"><Power /></div>
      <div data-demo="heatmap" className="grid"><Road /></div>
    </div>
  );
}

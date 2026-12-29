/* Ward by day. Where nothing is dark at the end of a row, nobody may have been asked yet. */
import { Heatmap, Segmented } from "@bisel/react";

import { useCases } from "../cases.js";
import { set, useStore } from "../store.js";

export default function Word({ height = "fill" }: { height?: number | "fill" }) {
  const cases = useCases();
  const by = useStore((state) => state.by);
  return (
    <>
      <div className="miasma-tools">
        <Segmented size="sm" label="Count each of them on the day" value={by} onValueChange={(next) => {
          // Two filters on days at once would say something nobody asked.
          cases.filter(by, null);
          set({ by: next });
        }} options={[{ value: "ill", label: "They fell ill" }, { value: "heard", label: "Somebody heard" }]} />
      </div>
      <Heatmap
        className="miasma-view"
        label={by === "ill" ? "How many fell ill in each ward on each day. In the harbour most did two or three days after a Tuesday or a Friday." : "How many were heard of from each ward on each day. From the fell it’s two or three days later than from the harbour."}
        from={cases}
        rows="ward"
        columns={by}
        rowsName="Ward"
        columnsName={by === "ill" ? "Fell ill" : "Heard of"}
        height={height}
        edges
        legend={false}
        controls={false}
      />
    </>
  );
}

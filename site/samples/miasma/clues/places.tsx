/* Every place there is to eat and drink: how many go there, and how many of them fell ill. */
import { Button, Scatter } from "@bisel/react";
import { useMemo } from "react";

import { count, usePassing } from "../cases.js";
import { placesSuspect, placeSuspect, ratesOf, standOut } from "../model/ask.js";
import { KINDS, venues } from "../model/place.js";
import { set, useStore } from "../store.js";

const guests = venues.map(({ people }) => people);
const kind = venues.map((venue) => venue.kind);
const names = venues.map(({ name }) => name);
const few = (value: number) => value.toFixed(value < 10 ? 1 : 0);

/** One is a place, and several are something to find a reason for. */
const suspect = (picked: ArrayLike<number> | null) => {
  const list = Array.from(picked ?? []);
  set({ suspect: list.length === 0 ? null : list.length === 1 ? placeSuspect(list[0]) : placesSuspect(list, `${list.length} places`) });
};

export default function Places({ height = "fill" }: { height?: number | "fill" }) {
  const { people } = usePassing();
  const { rate } = useMemo(() => ratesOf(people), [people]);
  const out = useMemo(() => standOut(people), [people]);
  const picked = useStore((state) => state.suspect?.venues ?? null);
  return (
    <>
      <div className="miasma-tools">
        <Button size="sm" disabled={!out.length} onClick={() => suspect(out)}>{out.length ? `Pick the ${out.length} that stand out` : "None stands out"}</Button>
        <p className="text-small text-ink-3">Or draw round some.</p>
      </div>
      <Scatter
        className="miasma-view"
        label="180 places by how many go there in a day and how many of every hundred guests fell ill. With only the cramps counted, nine stand far above the others."
        x={guests}
        y={rate}
        kind={kind}
        kinds={KINDS}
        names={names}
        xAxis={{ name: "Guests in a day", log: true, format: (value) => count(Math.round(value)) }}
        yAxis={{ name: "Ill, of every hundred guests", from: 0, format: few }}
        labels={9}
        defaultTool="lasso"
        picked={picked}
        onPickedChange={suspect}
        height={height}
      />
    </>
  );
}

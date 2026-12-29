/* The town, and the fortnight: how many are ill in each ward, and how many fell ill each day. */
import { Atlas, Segmented, TimeChart, type AtlasPoint } from "@bisel/react";
import { useMemo } from "react";

import { count, useCases, usePassing } from "./cases.js";
import { byDay, supplierAt, toCome, without } from "./model/ask.js";
import { DAY, DAYS, dayOf, land, NOW, residents, START, venues } from "./model/place.js";
import { useStore, set } from "./store.js";

const thousandth = (share: number) => (share * 1000).toFixed(share && share < 0.01 ? 1 : 0);
const ofThousand = (counts: Float64Array) => Array.from(counts, (many, ward) => many / residents[ward]);
const NOBODY: AtlasPoint[] = [];

export function Map({ height = "fill" }: { height?: number | "fill" }) {
  const cases = useCases();
  const suspect = useStore((state) => state.suspect);
  const signed = useStore((state) => state.signed);
  const ahead = useStore((state) => state.ahead);
  const { all } = usePassing();
  const coming = useMemo(() => ofThousand(toCome(without(signed))), [signed]);
  // The same colours with an order and without one, or there'd be nothing to see of what it does.
  const most = useMemo(() => Math.max(...ofThousand(toCome(without(null)))), []);
  const points = useMemo<AtlasPoint[]>(() => {
    if (!suspect) return NOBODY;
    const places = suspect.venues.map((venue) => ({ x: venues[venue].x, y: venues[venue].y, name: venues[venue].name, kind: 0 }));
    return suspect.what === "supplier" ? [...places, { ...suspect.at, name: suspect.name, kind: 1 }] : places;
  }, [suspect]);
  const label = ahead
    ? `How many more fall ill in each ward by the end of the three weeks${signed ? `, with ${signed.name} closed` : ", if nothing is done"}.`
    : `How many are ill in each ward, for every thousand who live there${all ? "" : ". Only those that pass the filters are counted"}.`;
  return (
    <div className="miasma-town flex min-h-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pb-2">
        <h2 className="text-body font-semibold text-ink">{ahead ? "Still to fall ill" : "Ill so far"}<span className="ms-1.5 font-normal text-ink-3">for every thousand</span></h2>
        <Segmented size="sm" className="ms-auto" label="The map shows" value={ahead ? "ahead" : "now"} onValueChange={(next) => set({ ahead: next === "ahead" })} options={[{ value: "now", label: "So far" }, { value: "ahead", label: "To come" }]} />
      </header>
      <Atlas
        className="min-h-0 flex-1"
        label={label}
        areas={land}
        {...(ahead ? { values: coming, most } : { from: cases, by: "ward", per: residents })}
        origin={ahead && signed ? signed.at : null}
        points={points}
        kinds={["A place under suspicion", supplierAt(suspect)]}
        marked={suspect?.what === "supplier" ? points.length - 1 : suspect?.what === "place" ? 0 : null}
        measure="for every thousand"
        format={thousandth}
        height={height}
        controls={false}
      />
    </div>
  );
}

const noon = Float64Array.from({ length: DAYS }, (_, day) => START + (day + 0.5) * DAY);
const today = dayOf(NOW);
/** Until now or from now on, and nothing on the other side of it. */
const until = (days: Float64Array) => Array.from(days, (many, day) => (day <= today ? many : null));
const since = (days: Float64Array) => Array.from(days, (many, day) => (day >= today ? many : null));

export function Curve({ height }: { height: number }) {
  const { people, all } = usePassing();
  const signed = useStore((state) => state.signed);
  const suspect = signed?.name;
  const data = useMemo(() => {
    const whole = byDay(without(null));
    return { times: noon, values: [Array.from(whole), until(byDay(people)), ...(signed ? [since(byDay(without(signed)))] : [])] };
  }, [people, signed]);
  return (
    <TimeChart
      label={`How many fell ill each day of the festival, and how many still will. It goes up two days after every Tuesday and every Friday${suspect ? `. Another line shows it with ${suspect} closed` : ""}.`}
      height={height}
      series={[{ name: "If nothing’s done", muted: true }, { name: all ? "Known to be ill" : "Those picked out", area: true }, ...(suspect ? [{ name: "With this closed" }] : [])]}
      data={data}
      zero
      strip={false}
      format={(value) => count(Math.round(value))}
      bands={[{ from: NOW - 2.75 * DAY, to: NOW, label: "Until now, and not all in yet" }]}
      controls={false}
    />
  );
}

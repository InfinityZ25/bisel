/* Who brings what to whom: 180 places, and 24 who go round with a cart. */
import { Web, type WebLink, type WebNode } from "@bisel/react";
import { useMemo } from "react";

import { usePassing } from "../cases.js";
import { idOf } from "../leads.js";
import { placeSuspect, ratesOf, supplierSuspect } from "../model/ask.js";
import { KINDS, suppliers, venueAt, venues, WATER } from "../model/place.js";
import { set, useStore } from "../store.js";

const links: WebLink[] = venues.flatMap(({ from }, venue) => from.map(({ supplier, often }) => ({ from: idOf.supplier(supplier), to: idOf.venue(venue), weight: often })));
/** Nobody is brought anything at a fountain, and it would only float about. So the last kind of place makes way for who does the bringing. */
const SUPPLIER = WATER;
const kinds = [...KINDS.slice(0, SUPPLIER), "Suppliers"];
const tied = venues.flatMap(({ from }, venue) => (from.length ? [venue] : []));
const sayOften = (often: number) => (often === 1 ? "once a week" : often === 2 ? "twice a week" : `${often} times a week`);

export default function Supply({ height = "fill" }: { height?: number | "fill" }) {
  const { people } = usePassing();
  const kept = useStore((state) => state.kept);
  const nodes = useMemo<WebNode[]>(() => {
    const { ill } = ratesOf(people);
    return [
      ...tied.map((venue) => ({ id: idOf.venue(venue), name: venues[venue].name, kind: venues[venue].kind, size: 4 + ill[venue] })),
      ...suppliers.map(({ name }, supplier) => ({ id: idOf.supplier(supplier), name, kind: SUPPLIER, size: 130 })),
    ];
  }, [people]);
  return (
    <Web
      className="miasma-view"
      label="Who brings something to which place. The disc of a place is as large as the number of its guests who fell ill. The two that are furthest apart have one supplier in common, Floe Ice House."
      nodes={nodes}
      links={links}
      kinds={kinds}
      kept={kept}
      onKeptChange={(next) => {
        const last = next.at(-1);
        const supplier = suppliers.findIndex((_, each) => idOf.supplier(each) === last);
        // The last one pressed is who's asked about. With two places it's the way between them that counts.
        set({ kept: next, ...(last && next.length > kept.length && (supplier >= 0 ? { suspect: supplierSuspect(supplier) } : next.length === 1 && { suspect: placeSuspect(venueAt.get(last)!) })) });
      }}
      labels={14}
      format={sayOften}
      height={height}
    />
  );
}

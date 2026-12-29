/* In a hand: the question on top, one thing under it, and the order a thumb away. */
import { TabBar, type Place } from "@bisel/react";
import { FileSignature, MapPinned, SearchCheck } from "lucide-react";
import { useEffect, useRef } from "react";

import { Clues } from "./clues/index.js";
import { Question } from "./lead.js";
import { useMedia } from "./media.js";
import { Evidence, Paper } from "./order.js";
import { set, useStore, type State } from "./store.js";
import { Picked } from "./top.js";
import { Curve, Map } from "./town.js";

const places: (Place & { id: State["place"] })[] = [
  { id: "town", label: "Town", icon: <MapPinned /> },
  { id: "clues", label: "Clues", icon: <SearchCheck /> },
  { id: "order", label: "Order", icon: <FileSignature /> },
];

export function Phone() {
  const place = useStore((state) => state.place);
  const signed = useStore((state) => state.signed);
  // Lying down there's less than half as much of it, and a map that's cut off says nothing.
  const low = useMedia("(max-height: 540px)");
  const page = useRef<HTMLDivElement>(null);
  // Another place begins at its top. And what an order does is seen on the map, with what it came to right under it.
  useEffect(() => void page.current?.scrollTo({ top: 0 }), [place, signed]);
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div ref={page} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto flex max-w-180 flex-col gap-5 ps-[max(1rem,env(safe-area-inset-left))] pe-[max(1rem,env(safe-area-inset-right))] pt-4 pb-8">
          {place !== "order" && <Question />}
          <Picked className="fade-x overflow-x-auto [scrollbar-width:none]" />
          {place === "town" && <><Map height={low ? 260 : 440} /><Curve height={180} /></>}
          {place === "clues" && <Clues full height={low ? 260 : 400} />}
          {place === "order" && <><Map height={low ? 240 : 320} />{!signed && <Evidence />}<Paper /></>}
        </div>
      </div>
      <TabBar label="Places" contained places={places} value={place} onValueChange={(next) => set({ place: next as State["place"] })} className="miasma-places shrink-0" />
    </div>
  );
}

import { Modal, Segmented, SoundToggle, cn } from "@bisel/react";
import { lazy, useEffect, useRef, useState, type ReactNode } from "react";

import { Depth } from "./depth.js";
import { Held } from "./held.js";
import { Box, load, shut as unsay } from "./say.js";
import { set, useStore } from "./store.js";
import { Tape } from "./tape.js";
import { Ticket } from "./ticket.js";
import { Worth } from "./top.js";
import { Watch } from "./watch.js";

/* What isn't on a phone's first screen. It comes as soon as that's there, before a thumb can want it. */

export { NewsPanel as News } from "./news.js";

const Journal = lazy(() => import("./journal.js").then(({ Journal }) => ({ default: Journal })));
const WorthPanel = lazy(() => import("./worth.js").then(({ WorthPanel }) => ({ default: WorthPanel })));
const MarketMap = lazy(() => import("./map.js").then(({ MarketMap }) => ({ default: MarketMap })));
const Finder = lazy(() => import("./finder.js").then(({ Finder }) => ({ default: Finder })));

export function Market({ lying }: { lying: boolean }) {
  const [view, setView] = useState<"list" | "map" | "find">("list");
  const chart = () => set({ place: "chart" });
  return (
    <div className="flex h-full flex-col">
      <div className={cn("shrink-0 border-b border-line px-3 py-2", lying && "py-1")}><Segmented full label="How to see it" value={view} onValueChange={setView} options={[{ value: "list", label: "List" }, { value: "map", label: "Map" }, { value: "find", label: "Finder" }]} /></div>
      <div className="min-h-0 flex-1">
        {view === "list" && <Watch tall={56} onPick={chart} />}
        {view === "map" && <MarketMap onPick={chart} />}
        {view === "find" && <Finder onPick={chart} />}
      </div>
    </div>
  );
}

export function Orders({ lying, children }: { lying: boolean; children: ReactNode }) {
  if (lying) return <div className="flex h-full"><div className="min-w-0 flex-1"><Depth row={24} /></div><div className="w-72 shrink-0 border-s border-line"><Tape /></div></div>;
  return <div className="flex h-full flex-col"><div className="min-h-0 flex-3"><Depth row={26} /></div><div className="min-h-0 flex-1 border-t border-line"><Tape /></div>{children}</div>;
}
/** The ladder, beside a chart that lies down. */
export const Beside = () => <Depth row={20} bare />;

export function Yours({ lying }: { lying: boolean }) {
  const trip = useStore((state) => state.trip);
  const [chosen, setView] = useState<"held" | "journal" | "worth">("held");
  const view = trip ? "journal" : chosen;
  return (
    <div className="flex h-full flex-col">
      <div className={cn("flex shrink-0 items-center justify-between px-2", lying ? "h-9" : "h-12")}><Worth className="text-title" /><SoundToggle variant="ghost" /></div>
      <div className="shrink-0 border-b border-line px-3 pb-2"><Segmented full label="What of yours" value={view} onValueChange={(next) => { set({ trip: null }); setView(next); }} options={[{ value: "held", label: "Now" }, { value: "journal", label: "Journal" }, { value: "worth", label: "Worth" }]} /></div>
      <div className="min-h-0 flex-1">
        {view === "held" && <Held onTrade={() => set({ place: "orders" })} />}
        {view === "journal" && <Journal />}
        {view === "worth" && <WorthPanel />}
      </div>
    </div>
  );
}

/** The ticket, and the field for everything. */
export const Over = () => <><Sheet /><SayIn /></>;
function Sheet() {
  const open = useStore((state) => state.ticket);
  const { side, code } = useStore((state) => state.draft);
  const shut = () => set({ ticket: false });
  return <Modal open={open} sheet onClose={shut} label={`${side > 0 ? "Buy" : "Sell"} ${code}`} className="w-[min(26rem,100vw)]"><Ticket onSent={shut} /></Modal>;
}
/** In a hand it's a page of its own at the top, over the keys. */
function SayIn() {
  const open = useStore((state) => state.open === "command");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => void load(), []);
  return <Modal open={open} onClose={unsay} label="Find one, or type an order" placement="top" dismissible className="w-[min(30rem,calc(100vw-1rem))]"><Box phone field={field} open={open} className="flex h-13 items-center gap-2.5 border-b border-line ps-4 pe-3 [&_svg]:size-4" /></Modal>;
}

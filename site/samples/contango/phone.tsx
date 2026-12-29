import { Button, IconButton, SoundToggle, TabBar, cn, type Place as Tab } from "@bisel/react";
import { BriefcaseBusiness, CandlestickChart, Layers, List, Newspaper, Search, Settings2 } from "lucide-react";
import { Suspense, lazy, useSyncExternalStore } from "react";

import { useSeen } from "./beat.js";
import { Gain } from "./bits.js";
import { floor, priceOf } from "./floor.js";
import { foot } from "./foot.js";
import { sayShare } from "./model/account.js";
import { instrumentOf, sayPrice } from "./model/names.js";
import { Overs } from "./overs.js";
import { layoutNow, set, useStore, type Place } from "./store.js";
import { Drive, Line } from "./strip.js";

const Chart = lazy(() => import("./chart.js").then(({ Chart }) => ({ default: Chart })));
const more = () => import("./phone-more.js");
const Market = lazy(() => more().then(({ Market }) => ({ default: Market })));
const Orders = lazy(() => more().then(({ Orders }) => ({ default: Orders })));
const Yours = lazy(() => more().then(({ Yours }) => ({ default: Yours })));
const News = lazy(() => more().then(({ News }) => ({ default: News })));
const Beside = lazy(() => more().then(({ Beside }) => ({ default: Beside })));
const Over = lazy(() => more().then(({ Over }) => ({ default: Over })));

const places: (Tab & { id: Place })[] = [
  { id: "market", label: "Market", icon: <List /> },
  { id: "chart", label: "Chart", icon: <CandlestickChart /> },
  { id: "orders", label: "Orders", icon: <Layers /> },
  { id: "yours", label: "Yours", icon: <BriefcaseBusiness /> },
  { id: "news", label: "News", icon: <Newspaper /> },
];
const LYING = "(max-height: 460px)";
const useLying = () => useSyncExternalStore((listener) => {
  const query = matchMedia(LYING);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}, () => matchMedia(LYING).matches, () => false);

/** In a hand: one thing at a time, the price on top of it, the day under it, and everything within a thumb's reach. */
export function Phone() {
  const place = useStore((state) => state.place);
  const lying = useLying();
  const open = useStore((state) => state.caught >= 1);
  const waiting = useStore((state) => state.account.orders.filter(({ closing }) => !closing).length);
  const go = (next: string) => set({ place: next as Place });
  const bar = <TabBar label="Places" contained className="contango-tabs" places={places.map((each) => (each.id === "yours" && waiting ? { ...each, badge: waiting } : each))} value={place} onValueChange={go} />;
  return (
    <div data-floor={open ? "open" : "filling"} className="flex h-full min-h-0 flex-col bg-canvas">
      <Head lying={lying} />
      <div className="relative min-h-0 flex-1 overflow-hidden bg-surface">
        <Suspense>
          {place === "market" && <Market lying={lying} />}
          {place === "chart" && <ChartPlace lying={lying} />}
          {place === "orders" && <Orders lying={lying}><Sides /></Orders>}
          {place === "yours" && <Yours lying={lying} />}
          {place === "news" && <News onPick={() => go("chart")} />}
        </Suspense>
      </div>
      {!lying && (
        <div ref={foot} className="flex h-13 shrink-0 items-center gap-2.5 border-t border-line bg-surface-2 ps-2 pe-3">
          <Drive small />
          <Line className="h-full flex-1" />
        </div>
      )}
      <div ref={foot} className="relative shrink-0">{bar}</div>
      <Overs />
      {open && <Suspense><Over /></Suspense>}
    </div>
  );
}

/** The one it's about, wherever you are. Press it for another. */
function Head({ lying }: { lying: boolean }) {
  const code = useStore((state) => state.focus);
  const looking = useStore((state) => state.looking);
  const { index, decimals, name } = instrumentOf(code);
  const { price, change } = useSeen(() => ({ price: priceOf(code), change: Math.round(floor.market.change(index) * 1e4) / 1e4 }), 250, [code, looking]);
  return (
    <header className={cn("flex shrink-0 items-center gap-1 border-b border-line bg-surface-2 ps-3 pe-1", lying ? "h-11" : "h-14")}>
      <button type="button" onClick={() => set({ open: "command" })} aria-label={`${name}. Choose another, or type an order`} className={cn(!lying && "flex-1", "focus-ring-inset -mx-1 flex min-w-0 cursor-pointer items-center gap-2.5 rounded-item px-1 text-start")}>
        <span className="min-w-0 leading-tight"><span className="block text-title font-semibold tracking-tight">{code}</span>{!lying && <span className="block truncate text-caption text-ink-3">{name}</span>}</span>
        <span className="ms-auto text-end leading-tight tabular-nums"><span className="block text-title font-semibold">{sayPrice(price, decimals)}</span><Gain value={change} className="block text-caption">{sayShare(change)}</Gain></span>
      </button>
      {lying && <div className="ms-2 flex h-full min-w-0 flex-1 items-center gap-2.5 border-s border-line ps-2"><Drive small /><Line className="h-full flex-1" /></div>}
      <IconButton label="Find one, or type an order" onClick={() => set({ open: "command" })}><Search aria-hidden /></IconButton>
      {lying && <SoundToggle variant="ghost" />}
      <IconButton label="Settings" onClick={() => set({ open: "settings" })}><Settings2 aria-hidden /></IconButton>
    </header>
  );
}

function ChartPlace({ lying }: { lying: boolean }) {
  const code = useStore((state) => state.focus);
  const slot = useStore((state) => layoutNow(state).slots[0]);
  const own = slot.code === code ? slot : { ...slot, code };
  // It comes after what's under the thumb, which has no need of it.
  const chart = <Suspense><Chart at={0} slot={own} active alone plain /></Suspense>;
  if (lying) return <div className="flex h-full"><div className="min-w-0 flex-1">{chart}</div><div className="w-72 shrink-0 border-s border-line"><Suspense><Beside /></Suspense></div></div>;
  return <div className="flex h-full flex-col"><div className="min-h-0 flex-1">{chart}</div><Sides /></div>;
}

/** Buy or sell, where the thumb is. */
function Sides() {
  const open = (side: 1 | -1) => {
    set((now) => ({ draft: { ...now.draft, side, stop: undefined, target: undefined } }));
    set({ ticket: true });
  };
  return <div ref={foot} className="grid shrink-0 grid-cols-2 gap-2 border-t border-line bg-surface-2 px-3 py-2"><Button onClick={() => open(-1)}>Sell</Button><Button onClick={() => open(1)}>Buy</Button></div>;
}

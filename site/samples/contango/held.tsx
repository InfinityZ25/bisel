import { Button, EmptyState, IconButton } from "@bisel/react";
import { Layers, X } from "lucide-react";
import type { ReactNode, Ref } from "react";

import { useSeen } from "./beat.js";
import { Gain, Heads, Rolls } from "./bits.js";
import { cancel, out, useClosed } from "./deal.js";
import { priceOf } from "./floor.js";
import { foot } from "./foot.js";
import { gainOf, heldAt, nameOfOrder, sayCount, sayGain, sayShare, type Order, type Position } from "./model/account.js";
import { sayDay, sayTime } from "./model/day.js";
import { instrumentOf, sayPrice } from "./model/names.js";
import { focus, get, set, useStore } from "./store.js";

/** What was yours at the moment that's shown. What was only asked for then isn't kept. */
const holding = (): Position[] => {
  const { account, looking, day } = get();
  return looking === null ? account.positions : heldAt(account, [day, looking]);
};
/** What's yours at this moment: what you hold, and what you've asked for. */
export function Held({ onTrade }: { onTrade?: () => void }) {
  const account = useStore((state) => state.account);
  const looking = useStore((state) => state.looking);
  const shut = useClosed();
  const known = useSeen(() => holding().map((position) => {
    const price = priceOf(position.code);
    return { price, gain: Math.round(gainOf(position, price) * 100) / 100 };
  }), 350, [account, looking]);
  const positions = holding();
  const orders = looking === null ? account.orders : [];
  if (!positions.length && !orders.length) {
    return (
      <div className="flex h-full items-center justify-center overflow-y-auto">
        {looking !== null ? <EmptyState size="sm" icon={<Layers />} title="You held nothing then">It was {sayTime(looking)}.</EmptyState> : <EmptyState size="sm" icon={<Layers />} title="You hold nothing" action={onTrade ? <Button size="sm" onClick={onTrade}>To the orders</Button> : <Button size="sm" onClick={() => set({ open: "command" })}>Type an order</Button>}>Which is a position too, and seldom the worst one.</EmptyState>}
      </div>
    );
  }
  const waiting = orders.filter(({ closing }) => !closing);
  const all = known.reduce((sum, { gain }) => sum + gain, 0);
  return (
    <div className="@container flex h-full flex-col text-small">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {positions.length > 0 && (
          <section aria-label="What you hold">
            <Heads><span className="flex-1">{looking === null ? "Held" : `Held at ${sayTime(looking)}`}</span><span className="w-18 text-end @max-md:hidden">Paid</span><span className="w-18 text-end">Now</span><span className="w-26 text-end @max-md:w-20">So far</span><span className="w-24 @max-md:w-16" /></Heads>
            <ul>
              {positions.map((position, at) => {
                const { decimals, name } = instrumentOf(position.code);
                const { price, gain } = known[at] ?? { price: position.average, gain: 0 };
                const guards = orders.filter((order) => order.code === position.code && order.closing);
                return (
                  <li key={position.code} className="group flex h-10 items-center border-b border-line px-2.5 tabular-nums touch:h-14">
                    <button type="button" onClick={() => focus(position.code)} className="focus-ring-inset -mx-1 min-w-0 flex-1 cursor-pointer rounded-item px-1 py-0.5 text-start leading-tight">
                      <span className="font-medium">{position.code}</span> <span className="text-ink-2">{position.quantity < 0 ? "owe " : ""}{sayCount(Math.abs(position.quantity))}</span>
                      <span className="block truncate text-caption text-ink-3">{guards.length ? guards.map((order) => `${order.closing} ${sayPrice(order.price!, decimals)}`).join(", ") : looking === null ? `${name}, no stop` : name}</span>
                    </button>
                    <span className="w-18 text-end text-ink-2 @max-md:hidden">{sayPrice(position.average, decimals)}</span>
                    <span className="w-18 text-end">{sayPrice(price, decimals)}</span>
                    <span className="w-26 text-end leading-tight @max-md:w-20"><Gain value={gain} className="font-medium"><Rolls>{sayGain(gain, Math.abs(gain) < 10_000)}</Rolls></Gain><Gain value={gain} className="block text-caption">{sayShare(gain / Math.abs(position.average * position.quantity))}</Gain></span>
                    <span className="flex w-24 justify-end @max-md:w-16"><Button size="sm" variant="secondary" disabled={shut !== null} title={shut ?? undefined} onClick={() => out(position.code)} aria-label={`Close ${name}`}>Close</Button></span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {waiting.length > 0 && (
          <section aria-label="What you’ve asked for">
            <Heads><span className="flex-1">Waiting</span><span className="w-32 text-end">Before you</span><span className="w-10" /></Heads>
            <ul>{waiting.map((order) => <Waiting key={order.id} order={order} />)}</ul>
          </section>
        )}
      </div>
      {positions.length > 1 && <Foot ref={onTrade && foot}><span className="flex-1 text-ink-2">Together</span><Gain value={all} className="font-medium">{sayGain(all)}</Gain><Button size="sm" variant="ghost" disabled={shut !== null} title={shut ?? undefined} onClick={() => out()}>Close everything</Button></Foot>}
    </div>
  );
}
const Foot = ({ children, ref }: { children: ReactNode; ref?: Ref<HTMLDivElement> }) => <div ref={ref} className="flex h-9 shrink-0 items-center gap-2 border-t border-line bg-surface-2 ps-2.5 pe-1 tabular-nums">{children}</div>;

function Waiting({ order }: { order: Order }) {
  const today = useStore((state) => state.day);
  const far = useSeen(() => (priceOf(order.code) ? order.price! / priceOf(order.code) - 1 : 0), 700, [order]);
  return (
    <li className="flex h-10 items-center border-b border-line px-2.5 tabular-nums touch:h-14">
      <button type="button" onClick={() => focus(order.code)} className="focus-ring-inset -mx-1 min-w-0 flex-1 cursor-pointer truncate rounded-item px-1 py-0.5 text-start leading-tight">
        <span className="font-medium">{nameOfOrder(order)}</span>
        <span className="block text-caption text-ink-3">since {order.placed[0] === today ? "" : `${sayDay(order.placed[0], true)}, `}{sayTime(order.placed[1])}, {sayShare(far).replace("+", "").replace("−", "")} away{order.filled ? `, ${sayCount(order.filled)} done` : ""}</span>
      </button>
      <span className="w-32 text-end text-ink-2">{order.kind === "stop" ? "asleep" : order.ahead ? sayCount(order.ahead) : "nobody"}</span>
      <span className="flex w-10 justify-end"><IconButton size="sm" label={`Take back: ${nameOfOrder(order)}`} onClick={() => cancel(order.id)}><X aria-hidden /></IconButton></span>
    </li>
  );
}

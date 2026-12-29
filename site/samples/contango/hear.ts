import { sound, toast, touch } from "@bisel/react";

import { reveal } from "./dock-bar.js";
import { floor, onFloor } from "./floor.js";
import { sayCount, sayGain, sayMoney, type Fill, type Order } from "./model/account.js";
import { instrumentOf, sayPrice } from "./model/names.js";
import { focus, get, set } from "./store.js";

/* What's heard, felt and said when something happens on the floor. */

/** Something was bought or sold. It has weight: a click, and lower the larger it is. */
function filled(fill: Fill, order: Order) {
  const { decimals } = instrumentOf(fill.code);
  const heavy = Math.min(1, (fill.price * fill.quantity) / 40_000);
  sound("press", { volume: 0.55 + heavy * 0.4, pitch: (fill.side > 0 ? 2 : -3) - heavy * 4 });
  touch(heavy > 0.5 ? "thud" : "press");
  // What's left of it is still waiting. It's said once, when it's done.
  if (fill.quantity < order.quantity) return;
  const trip = floor.broker?.account.trips.findLast((each) => each.code === fill.code && each.closed && each.closed[1] === fill.at[1] && each.closed[0] === fill.at[0]);
  const what = `${fill.side > 0 ? "Bought" : "Sold"} ${sayCount(order.quantity)} ${fill.code} at ${sayPrice(fill.price, decimals)}`;
  if (!trip) return void toast(what, { description: order.stop !== undefined || order.target !== undefined ? "Its stop and target are in place." : undefined });
  const good = trip.profit > 0;
  setTimeout(() => sound(good ? "coin" : "drop", { volume: good ? 0.45 : 0.3 }), 140);
  const why = fill.closing === "stop" ? "The stop did what it was there for." : fill.closing === "target" ? "It got there." : good ? "And out." : "Out, and that’s that one done.";
  toast(`${fill.code}: ${sayGain(trip.profit)}`, { tone: good ? "good" : undefined, description: `${what}. ${why}`, action: { label: "Look at it", onSelect: () => {
    set({ trip: trip.id, place: "yours" });
    reveal("journal");
  } } });
}

export function hear(): () => void {
  return onFloor((happened) => {
    if (happened.kind === "fill") filled(happened.fill, happened.order);
    else if (happened.kind === "alert") {
      sound("notice", { volume: 0.7 });
      touch("warn");
      toast(`${happened.code} is at ${sayPrice(happened.price, instrumentOf(happened.code).decimals)}`, { description: "You asked to be told.", action: { label: "Show me", onSelect: () => {
        focus(happened.code);
        set({ place: "chart" });
      } }, duration: 12_000 });
    } else if (happened.kind === "limit") {
      sound("release", { volume: 0.5, pitch: -5 });
      toast("That’s enough for today", { description: `You asked to be stopped at this. It cost ${sayMoney(happened.lost, false)}, everything is closed, and the rest of it is still yours.`, duration: 15_000 });
    } else if (happened.kind === "news") {
      if (get().speed <= 20) sound("tick", { volume: 0.35 });
    } else sound("notice", { volume: 0.5, pitch: -7 });
  });
}

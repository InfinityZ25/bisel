import { apply, beside, feeOf, mark, opened, type Account, type Fill, type Order, type Side } from "./model/account.js";
import { BAR } from "./model/lane.js";
import type { Market } from "./model/market.js";
import { instrumentOf, priceOf, ticksOf } from "./model/names.js";
import { FIRST, type State } from "./store.js";

/*
 * What the address asks for. #floor is the desk in the middle of a good
 * morning, for its picture: things have been bought and sold on it, at the
 * prices there were, and nothing of it is kept. Anything else is whatever was
 * left here.
 */
export function poseOf(hash: string): Partial<State> | undefined {
  if (hash !== "#floor") return undefined;
  return { ...FIRST, day: 0, speed: 5, welcomed: true, focus: "HALT", starred: ["HALT", "TALF", "SNIF"], draft: { code: "HALT", side: 1, kind: "market", quantity: 1000 } };
}

/** What was done that morning: whom, which way, how many, and between which two moments. */
const deals: [code: string, side: Side, quantity: number, from: number, to?: number][] = [
  ["LINC", 1, 900, 3300, 4260],
  ["TALF", 1, 600, 5520, 8900],
  ["CRMB", -1, 2000, 6240, 8700],
  ["HALT", 1, 3000, 6060],
  ["PWTR", 1, 5000, 7000],
];
export function dress(market: Market): Account {
  let account = opened();
  const priceAt = (code: string, second: number) => {
    const instrument = instrumentOf(code);
    return priceOf(instrument, market.lanes[instrument.index].bars.close[Math.max(0, Math.floor(second / BAR) - 1)]);
  };
  const moments = deals.flatMap(([code, side, quantity, from, to]) => [{ at: from, code, side, quantity }, ...(to ? [{ at: to, code, side: -side as Side, quantity }] : [])]).sort((one, other) => one.at - other.at);
  for (let second = 300; second <= market.clock; second += 60) {
    while (moments[0]?.at <= second) {
      const { at, code, side, quantity } = moments.shift()!;
      const price = priceAt(code, at);
      const { wild } = instrumentOf(code);
      const fill: Fill = { id: `f${at}`, order: `d${at}`, code, side, quantity, price, fee: feeOf(price * quantity), at: [0, at] };
      account = apply(account, fill, beside(instrumentOf(code), price, -side * wild * 0.5));
    }
    account = mark(account, (code) => priceAt(code, second), [0, second]);
  }
  // What's held is looked after, and there's one more they'd like to have, if it comes down to them.
  const guard = (code: string, closing: "stop" | "target", share: number, quantity: number): Order => {
    const instrument = instrumentOf(code);
    const price = beside(instrument, account.positions.find((each) => each.code === code)!.average, share);
    return { id: `${closing}-${code}`, code, side: -1, kind: closing === "stop" ? "stop" : "limit", quantity, price, placed: [0, 7900], filled: 0, ahead: closing === "target" ? 1800 : 0, closing };
  };
  const halt = instrumentOf("HALT");
  const lane = market.lanes[halt.index];
  const under = priceOf(halt, lane.bid - 3);
  return { ...account, orders: [guard("HALT", "stop", 0.052, 3000), guard("HALT", "target", 0.118, 3000), { id: "more", code: "HALT", side: 1, kind: "limit", quantity: 1000, price: Number(under.toFixed(halt.decimals)), placed: [0, Math.floor(market.clock) - 400], filled: 0, ahead: Math.round(lane.sizeAt(ticksOf(halt, under)) * 0.6) }] };
}

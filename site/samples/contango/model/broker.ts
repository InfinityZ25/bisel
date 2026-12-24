import { along, apply, feeOf, heldOf, judge, mark, positionOf, walk, type Account, type Draft, type Fill, type Judged, type Order, type Side } from "./account.js";
import { TAPE, type Lane } from "./lane.js";
import type { Market } from "./market.js";
import { instrumentOf, ticksOf } from "./names.js";

/*
 * Takes orders to the market and waits with them. A limit stands in the queue
 * behind whoever was there first, and moves up as they're served or leave. A
 * stop goes off when somebody trades at its price. When one of a pair has done
 * its work, so has the other.
 */

export type Broker = {
  readonly account: Account;
  /** Whether it was taken, and why not. */
  place: (draft: Draft) => { order?: Order; judged: Judged };
  judge: (draft: Draft) => Judged;
  cancel: (id: string) => Order | undefined;
  /** Puts one back that was taken away, at the end of the queue. */
  again: (order: Order) => void;
  /** The first thing in the morning: what the night has gone past is seen to at the price it opens at, and not at the one it waited for. */
  open: () => void;
  /** Another price or another quantity. It goes to the back of the queue, as anybody would, or to whoever is there if it can be done at once. What hangs on it goes along. */
  amend: (id: string, change: Partial<Pick<Order, "price" | "quantity" | "stop" | "target">>) => void;
  /** Hangs a stop or a target on what's held, or moves the one that's there. */
  protect: (code: string, closing: "stop" | "target", price: number | null) => void;
  /** Out of one, or out of everything. */
  flatten: (code?: string) => void;
  note: (trip: string, note: string) => void;
  /** Once in a while: what everything's worth goes in the book. */
  mark: () => void;
  stop: () => void;
};
export type BrokerEvents = {
  onChange: (account: Account) => void;
  onFill?: (fill: Fill, order: Order, account: Account) => void;
};

export function createBroker(market: Market, start: Account, { onChange, onFill }: BrokerEvents): Broker {
  let account = start;
  /** Up to where the tape has been read, for each that's watched. */
  const read = new Map<number, { count: number; stop: () => void }>();
  const prices = (code: string) => {
    const { index, tick } = instrumentOf(code);
    return market.lanes[index].last * tick;
  };
  const when = (lane: Lane): [number, number] => [market.day.index, lane.t];
  const next = () => {
    account = { ...account, count: account.count + 1 };
    return `o${account.count}`;
  };

  const tell = () => {
    // Only what has an order waiting is watched, second by second.
    const wanted = new Set(account.orders.map(({ code }) => instrumentOf(code).index));
    for (const [index, { stop }] of read) if (!wanted.has(index)) {
      stop();
      read.delete(index);
    }
    for (const index of wanted) if (!read.has(index)) read.set(index, { count: market.lanes[index].tape.count, stop: market.watch(index, work) });
    onChange(account);
  };

  /** So many of an order are done. What's left of it stays, and what hangs on it is seen to. */
  const settle = (order: Order, quantity: number, price: number, lane: Lane) => {
    const { decimals } = lane.instrument;
    const fill: Fill = { id: next(), order: order.id, code: order.code, side: order.side, quantity, price: Number(price.toFixed(decimals + 2)), fee: feeOf(price * quantity), at: when(lane), closing: order.closing };
    account = apply(account, fill, order.stop);
    const left = order.quantity - quantity;
    account = { ...account, orders: account.orders.flatMap((each) => (each.id !== order.id ? [each] : left > 0 ? [{ ...each, quantity: left, filled: each.filled + quantity }] : [])) };
    if (!order.closing && (order.stop !== undefined || order.target !== undefined)) hang(order, lane);
    trim(order.code);
    onFill?.(fill, order, account);
  };
  /** The stop and the target of something just bought, as large as what's held. */
  const hang = (order: Order, lane: Lane) => {
    const held = positionOf(account, order.code);
    if (!held || Math.sign(held.quantity) !== order.side) return;
    for (const closing of ["stop", "target"] as const) {
      const price = order[closing];
      if (price !== undefined) guard(order.code, closing, price, lane);
    }
  };
  const guard = (code: string, closing: "stop" | "target", price: number, lane: Lane) => {
    const held = positionOf(account, code);
    if (!held) return;
    const side = -Math.sign(held.quantity) as Side;
    const others = account.orders.filter((each) => !(each.code === code && each.closing === closing));
    const made: Order = { id: next(), code, side, kind: closing === "stop" ? "stop" : "limit", quantity: Math.abs(held.quantity), price, placed: when(lane), filled: 0, ahead: closing === "target" ? lane.sizeAt(ticksOf(lane.instrument, price)) : 0, closing };
    account = { ...account, orders: [...others, made] };
  };
  /** What closes never closes more than there is. */
  const trim = (code: string) => {
    const held = positionOf(account, code)?.quantity ?? 0;
    account = {
      ...account,
      orders: account.orders.flatMap((each) => {
        if (each.code !== code || !each.closing) return [each];
        if (!held || Math.sign(held) === each.side) return [];
        return [each.quantity === Math.abs(held) ? each : { ...each, quantity: Math.abs(held) }];
      }),
    };
  };

  /** Takes what it can at once, up to its price. */
  const go = (order: Order, lane: Lane, limit?: number) => {
    const { filled, average } = walk(lane, order.side, order.quantity, limit);
    if (filled) settle(order, filled, average, lane);
  };

  /** One that waits, and needn't any more: whoever is there is better than its price, and it gets theirs. */
  const meet = (id: string, lane: Lane) => {
    const order = account.orders.find((each) => each.id === id);
    if (order?.kind !== "limit") return;
    const level = ticksOf(lane.instrument, order.price!);
    if (order.side > 0 ? lane.ask <= level : lane.bid >= level) go(order, lane, order.price);
  };

  /** What a second of trading did to the orders waiting there. */
  function work(lane: Lane) {
    const { index, code, tick } = lane.instrument;
    const known = read.get(index);
    if (!known) return;
    const { tape } = lane;
    const from = Math.max(known.count, tape.count - TAPE);
    known.count = tape.count;
    const before = account;
    for (const waiting of account.orders.filter((each) => each.code === code)) {
      // An earlier one may have done away with it.
      const now = () => account.orders.find((each) => each.id === waiting.id);
      const { side, kind } = waiting;
      const level = ticksOf(lane.instrument, waiting.price!);
      if (kind === "stop") {
        for (let at = from; at < tape.count; at += 1) {
          const traded = tape.tick[at % TAPE];
          if (side > 0 ? traded < level : traded > level) continue;
          const order = now();
          if (order) go(order, lane);
          break;
        }
        continue;
      }
      let { ahead } = waiting;
      for (let at = from; at < tape.count; at += 1) {
        const order = now();
        if (!order) break;
        const [traded, size, bought] = [tape.tick[at % TAPE], tape.size[at % TAPE], tape.who[at % TAPE] >= 128];
        if (side > 0 ? traded < level : traded > level) {
          // Traded past it, so everybody at its price has been served.
          settle(order, order.quantity, level * tick, lane);
          break;
        }
        if (traded !== level || bought === side > 0) continue;
        ahead -= size;
        if (ahead < 0) {
          settle(order, Math.min(order.quantity, -ahead), level * tick, lane);
          ahead = 0;
        }
      }
      const order = now();
      if (!order) continue;
      meet(order.id, lane);
      if (now() !== order) continue;
      // Some of those before it have given up.
      ahead = Math.min(ahead, lane.sizeAt(level));
      if (ahead !== order.ahead) account = { ...account, orders: account.orders.map((each) => (each === order ? { ...each, ahead } : each)) };
    }
    if (account !== before) tell();
  }

  const self: Broker = {
    get account() { return account; },
    judge: (draft) => judge(account, market.lanes[instrumentOf(draft.code).index], draft, prices),
    place(draft) {
      const lane = market.lanes[instrumentOf(draft.code).index];
      const judged = self.judge(draft);
      if (judged.no) return { judged };
      const order: Order = { ...draft, id: next(), placed: when(lane), filled: 0, ahead: judged.waits && draft.kind === "limit" ? lane.sizeAt(ticksOf(lane.instrument, draft.price!)) : 0 };
      account = { ...account, orders: [...account.orders, order] };
      if (!judged.waits) go(order, lane, draft.kind === "limit" ? draft.price : undefined);
      tell();
      return { order, judged };
    },
    cancel(id) {
      const order = account.orders.find((each) => each.id === id);
      if (!order) return undefined;
      account = { ...account, orders: account.orders.filter((each) => each !== order) };
      tell();
      return order;
    },
    again(order) {
      const lane = market.lanes[instrumentOf(order.code).index];
      if (order.closing && !positionOf(account, order.code)) return;
      account = { ...account, orders: [...account.orders, { ...order, ahead: order.kind === "limit" ? lane.sizeAt(ticksOf(lane.instrument, order.price!)) : 0 }] };
      trim(order.code);
      meet(order.id, lane);
      tell();
    },
    open() {
      for (const { id, code, kind, side, price } of account.orders) {
        const lane = market.lanes[instrumentOf(code).index];
        const level = ticksOf(lane.instrument, price!);
        if (kind === "limit") meet(id, lane);
        else if (side > 0 ? lane.last >= level : lane.last <= level) {
          const order = account.orders.find((each) => each.id === id);
          if (order) go(order, lane);
        }
      }
      tell();
    },
    amend(id, change) {
      const order = account.orders.find((each) => each.id === id);
      if (!order) return;
      const lane = market.lanes[instrumentOf(order.code).index];
      const next = { ...order, ...change };
      if (change.price !== undefined && order.kind === "limit") next.ahead = lane.sizeAt(ticksOf(lane.instrument, change.price));
      if (change.price !== undefined) Object.assign(next, along(order, change.price), change);
      account = { ...account, orders: account.orders.map((each) => (each === order ? next : each)) };
      meet(id, lane);
      tell();
    },
    protect(code, closing, price) {
      const lane = market.lanes[instrumentOf(code).index];
      if (price === null) account = { ...account, orders: account.orders.filter((each) => !(each.code === code && each.closing === closing)) };
      else {
        guard(code, closing, price, lane);
        meet(account.orders.at(-1)?.id ?? "", lane);
      }
      tell();
    },
    flatten(code) {
      for (const position of account.positions.filter((each) => !code || each.code === code)) {
        const lane = market.lanes[instrumentOf(position.code).index];
        const order: Order = { id: next(), code: position.code, side: -Math.sign(position.quantity) as Side, kind: "market", quantity: Math.abs(position.quantity), placed: when(lane), filled: 0, ahead: 0 };
        account = { ...account, orders: [...account.orders.filter((each) => each.code !== position.code || !each.closing), order] };
        go(order, lane);
      }
      tell();
    },
    note(trip, note) {
      account = { ...account, trips: account.trips.map((each) => (each.id === trip ? { ...each, note } : each)) };
      onChange(account);
    },
    mark() {
      const after = mark(account, prices, [market.day.index, Math.floor(market.clock)]);
      if (after === account) return;
      account = after;
      onChange(account);
    },
    stop() {
      for (const { stop } of read.values()) stop();
      read.clear();
    },
  };
  if (account.orders.length) tell();
  return self;
}
export const roomOf = (account: Account, prices: (code: string) => number, equity: number) => equity * 2 - heldOf(account, prices);

import { Button, NumberStepper, cn, formatCompact, sound } from "@bisel/react";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { hairline, onTheme, reword } from "./canvas.js";
import { useBeat, useSeen } from "./beat.js";
import { readAt } from "./board.js";
import { cellFor, createBook, type Book } from "./book.js";
import { cancel, out, place, send, useClosed } from "./deal.js";
import { floor, onFloor } from "./floor.js";
import { FOOT, columnsIn, ordersOf, paintBook, pastOf, placesIn, tickAt, yOf, type Scene } from "./ladder.js";
import { meant, positionOf, sayCount, sayMoney, type Draft, type Order, type Side } from "./model/account.js";
import { momentOf, sayTime, secondOf } from "./model/day.js";
import { instrumentOf, sayPrice, ticksOf } from "./model/names.js";
import { useStage, type Layer } from "./stage.js";
import { get, set, useStore } from "./store.js";
import { useTall } from "./tall.js";

type Aim = { tick: number; side: Side | null; x: number };
/** Where something is read: a price, and the moment if it's one that has gone. */
type Spot = { tick: number; second: number | null };
const sayAgo = (seconds: number) => (seconds < 90 ? `${Math.max(1, Math.round(seconds))} s ago` : seconds < 5400 ? `${Math.round(seconds / 60)} min ago` : `${(seconds / 3600).toFixed(1)} h ago`);

/** The orders of one of them: what's there, what was there, and yours among them. Press a price and you're in the queue. */
export function Depth({ row = 18, bare = false }: { row?: number; /** Only the picture, where there's no room for more. */ bare?: boolean }) {
  const code = useStore((state) => state.focus);
  const looking = useStore((state) => state.looking);
  const speed = useStore((state) => state.speed);
  const account = useStore((state) => state.account);
  const quantity = useStore((state) => state.draft.quantity);
  const typed = useStore((state) => state.typed);
  const draft = useStore((state) => state.draft);
  const shut = useClosed();
  const instrument = instrumentOf(code);
  const { index, tick, decimals, lot, name } = instrument;
  const host = useRef<HTMLDivElement>(null);
  const book = useRef<Book | null>(null);
  const scene = useRef<Pick<Scene, "centre" | "held"> & { aim: Aim | null; wants: number | null; /** Until when it stays where a hand has put it. */ free: number; hit: { tick: number; side: Side; at: number } | null; /** What a chart is read at. */ read: { second: number; tick: number | null } | null }>({ centre: 0, held: null, aim: null, wants: null, free: 0, hit: null, read: null });
  const says = useRef<HTMLParagraphElement>(null);
  const press = useRef<{ aim: Aim; order?: Order; /** Where it went down, and whether it has gone further than a press does. */ y: number; pans: boolean; /** A finger that stays where it is reads, and doesn't take the prices along. */ reads: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);
  /** Where the keys are. */
  const [cursor, setCursor] = useState<Spot | null>(null);
  const cell = cellFor(speed);
  const columns = columnsIn(useTall(host, 440, "clientWidth"));

  useEffect(() => {
    const made = createBook(floor.market, index, cell, columns);
    book.current = made;
    const { lane } = made;
    const middle = (lane.bid + lane.ask) / 2;
    if (Math.abs(scene.current.centre - middle) > 60 || !scene.current.centre) scene.current.centre = middle;
    stage.current?.redraw();
    return () => made.stop();
  }, [index, cell, looking, columns]);
  useEffect(() => {
    scene.current.centre = 0;
    const { bid, ask } = floor.market.laneAt(index);
    scene.current.centre = (bid + ask) / 2;
    setCursor(null);
  }, [index]);

  const now = (): Scene => ({ book: book.current!, account: get().account, centre: scene.current.centre, row, time: floor.market.time, held: scene.current.held, draft: get().typed ?? (get().draft.kind === "market" ? null : meant(get().account, get().draft)) });
  const past = (width: number) => pastOf(floor.market.time, placesIn(width).heat, cell);
  /** What the hand is on, or the keys: with a moment, once it's in the part that has gone. */
  const spotOf = (aim: Aim | null, width: number): Spot | null => (aim ? { tick: aim.tick, second: aim.side === null ? (Math.floor(past(width).second(aim.x) / cell) + 0.5) * cell : null } : cursor);
  /** Along the prices by hand, to see what's further away. A while later it's back at the price by itself. */
  const pan = (rows: number) => {
    const { lane } = book.current!;
    const self = scene.current;
    self.centre = Math.max(lane.bid - 110, Math.min(lane.ask + 110, self.centre + rows));
    self.free = performance.now() + 4000;
    self.wants = null;
    stage.current?.redraw();
  };
  const draw = (layer: Layer, elapsed: number, at: number) => {
    if (!book.current) return false;
    const { lane } = book.current;
    const self = scene.current;
    const middle = (lane.bid + lane.ask) / 2;
    const half = (layer.height - FOOT) / 2 / row;
    // It stands still to be read, and never slides away from under a hand. Once the price nears an edge, it comes along.
    const away = Math.abs(middle - self.centre);
    if (self.wants === null && at > self.free && !press.current && away > half * (self.aim || self.held ? 0.92 : 0.45)) self.wants = middle;
    if (self.wants !== null) {
      self.wants = middle;
      self.centre += (middle - self.centre) * (1 - Math.exp(-elapsed * 9));
      if (Math.abs(middle - self.centre) < 0.03) self.wants = null;
    }
    paintBook(layer, now());
    return self.wants !== null;
  };
  /** What follows the hand, and what has just been hit. */
  const over = (layer: Layer, _elapsed: number, at: number) => {
    const { context, width, height, ink } = layer;
    const { aim, hit, read } = scene.current;
    const { heat, price, asks, bids, end } = placesIn(width);
    const look = { centre: scene.current.centre, row };
    const own = spotOf(aim, width);
    const spot = own?.tick ?? read?.tick ?? null;
    const second = own ? own.second : (read?.second ?? null);
    if (second !== null && heat > 30) {
      // The same moment as on the chart.
      const x = past(width).x(second);
      if (x >= 0 && x <= heat) {
        hairline(layer, "down", x, 0, height - FOOT, ink("ink-3"));
        if (own) {
          context.strokeStyle = ink("ink");
          context.lineWidth = 1.5;
          context.strokeRect(x - 3.5, yOf(own.tick, look, height) - row / 2 + 1, 7, row - 2);
        }
      }
    }
    if (spot !== null) {
      const y = yOf(spot, look, height);
      context.globalAlpha = 0.08;
      context.fillStyle = ink("ink");
      context.fillRect(0, y - row / 2, width, row);
      context.globalAlpha = 1;
      if (aim?.side && !scene.current.held) {
        const [left, right] = aim.side > 0 ? [bids, price] : [asks, end];
        context.strokeStyle = ink("accent");
        context.lineWidth = 1.5;
        context.beginPath();
        context.roundRect(left + 2, y - 8, right - left - 4, 16, 5);
        context.stroke();
      }
    }
    if (!hit) return false;
    const share = (at - hit.at) / 1100;
    if (share >= 1) {
      scene.current.hit = null;
      return false;
    }
    // A light on the line that was hit, going out along it both ways.
    const y = yOf(hit.tick, look, height);
    const ease = 1 - (1 - share) ** 3;
    const from = hit.side > 0 ? price : asks;
    const light = context.createLinearGradient(from - width * ease, 0, from + width * ease, 0);
    const color = ink(hit.side > 0 ? "up" : "down");
    light.addColorStop(0, "transparent");
    light.addColorStop(0.5, color);
    light.addColorStop(1, "transparent");
    context.globalAlpha = 0.5 * (1 - share) ** 1.5;
    context.fillStyle = light;
    context.fillRect(0, y - row / 2, width, row);
    context.globalAlpha = 1;
    return true;
  };
  const stage = useStage(host, [draw, over], { sharp: 2 });
  useBeat(() => {
    stage.current?.redraw(0);
    say();
  }, { every: 90, heavy: true, within: host });
  useEffect(() => stage.current?.redraw(), [account, row, cursor, typed, draft]);
  // What's being typed is brought into view, and once it isn't any more, the price is.
  useEffect(() => {
    if (typed?.code !== code || typed.price === undefined) return;
    const half = ((host.current!.clientHeight - FOOT) / 2 / row) - 2;
    const self = scene.current;
    const at = ticksOf(instrument, typed.price);
    if (Math.abs(at - self.centre) > half) self.centre = Math.abs(at - floor.market.lanes[index].last) < 110 ? at + Math.sign(self.centre - at) * half : self.centre;
    [self.free, self.wants] = [performance.now() + 60_000, null];
    stage.current?.redraw();
    return () => void (self.free = 0);
  }, [typed?.price, typed?.code, code]);
  // One hairline for this and for the chart of it.
  useEffect(() => readAt.listen((from, of, moment, price) => {
    if (from !== "chart" || of !== code) return;
    scene.current.read = moment === null ? null : { second: secondOf(get().day, moment), tick: price === null ? null : Math.round(price / tick) };
    stage.current?.redraw(1);
  }), [code]);
  const tellRead = (spot: Spot | null) => readAt("depth", code, spot?.second == null ? null : momentOf(get().day, spot.second), spot?.second == null ? null : Number((spot.tick * tick).toFixed(decimals)));
  useEffect(() => onTheme(host.current!, () => book.current?.renew()), []);
  useEffect(() => onFloor((happened) => {
    if (happened.kind !== "fill" || happened.fill.code !== get().focus) return;
    scene.current.hit = { tick: ticksOf(instrumentOf(happened.fill.code), happened.fill.price), side: happened.fill.side, at: performance.now() };
    stage.current?.redraw(1);
  }), []);

  const draftOf = (tickAt: number, side: Side): Draft => ({ code, side, kind: "limit", quantity: get().draft.quantity, price: Number((tickAt * tick).toFixed(decimals)) });
  /** What was here at a moment that's gone. */
  const then = ({ tick: at, second }: Spot): string => {
    const past = book.current!.at(Math.floor(second! / cell), at);
    if (second! < 0) return "It wasn’t open yet.";
    const ago = floor.market.time - second!;
    const when = `${sayPrice(at * tick, decimals)}${ago < 90 ? "" : ` at ${sayTime(second!)}`}, ${sayAgo(ago)}`;
    if (!past) return `${when}: too far away to be seen`;
    const waits = past.waits >= 1 ? `${sayCount(Math.round(past.waits))} waited to ${past.buys ? "buy" : "sell"}` : "nobody waited";
    return `${when}: ${waits}${past.traded ? `, ${sayCount(Math.round(past.traded))} traded` : ""}`;
  };
  /** What would happen here, before it does. */
  const say = () => {
    const { aim, held } = scene.current;
    const line = says.current;
    if (!line || !book.current) return;
    const price = (at: number) => sayPrice(at * tick, decimals);
    const { lane } = book.current;
    let text = `${name}. ${sayPrice(floor.market.last(index) * tick, decimals)}`;
    const width = host.current!.clientWidth;
    const spot = held ? null : spotOf(aim, width);
    if (held) {
      const order = get().account.orders.find(({ id }) => id === held.id);
      if (order) {
        const what = `${order.closing ? (order.closing === "stop" ? "Stop" : "Target") : order.side > 0 ? "Buy" : "Sell"} ${sayCount(order.quantity)}`;
        const [buys, stops] = [order.side > 0, order.kind === "stop"];
        // It isn't done at the price it's let go of, but at the one there is.
        const now = stops ? (buys ? held.tick <= lane.last : held.tick >= lane.last) : buys ? held.tick >= lane.ask : held.tick <= lane.bid;
        text = `${what}${now ? `: ${stops ? "goes off" : buys ? "buys" : "sells"} now, at about ${price(buys ? lane.ask : lane.bid)}` : ` at ${price(held.tick)}`}. Outside the ladder it’s taken away.`;
      }
    } else if (spot?.second != null) text = then(spot); else if (aim?.side && floor.broker && looking === null) {
      const { walk, worth, waits, no, fee } = floor.broker.judge(draftOf(aim.tick, aim.side));
      const verb = aim.side > 0 ? "Buy" : "Sell";
      const size = book.current.lane.sizeAt(aim.tick);
      text = no ?? (waits ? `${verb} ${sayCount(get().draft.quantity)} at ${price(aim.tick)}, behind ${sayCount(size)}. ${sayMoney(worth, false)}, and ${sayMoney(fee)} to do it` : `${verb} ${sayCount(walk.filled)} now, at about ${sayPrice(walk.average, decimals)}. ${sayMoney(worth, false)}, and ${sayMoney(fee)} to do it`);
    } else if (aim) {
      const size = book.current.lane.sizeAt(aim.tick);
      text = `${price(aim.tick)}: ${size ? `${sayCount(size)} wait to ${aim.tick <= book.current.lane.bid ? "buy" : "sell"}` : "nobody waits here"}`;
    }
    if (line.textContent !== text) reword(line, text);
  };
  useEffect(say, [code, looking, cursor]);

  const aimAt = (event: React.PointerEvent): Aim => {
    const box = host.current!.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    const { heat, price, asks } = placesIn(box.width);
    const middle = (price + asks) / 2;
    return { tick: tickAt(y, { centre: scene.current.centre, row }, box.height), side: x < heat ? null : x < middle ? 1 : -1, x };
  };
  /** The order that's under a hand, if it's one of yours. */
  const orderAt = (aim: Aim): Order | undefined => (aim.side === null ? undefined : ordersOf(get().account, code).find((order) => order.side === aim.side && ticksOf(instrument, order.price!) === aim.tick));
  const put = (at: number, side: Side, thumb = false) => {
    const draft = draftOf(at, side);
    const { bid, ask } = book.current!.lane;
    // A thumb covers three prices. What would be bought or sold at once is read over first.
    if (get().ask || (thumb && (side > 0 ? at >= ask : at <= bid))) return send(draft);
    place(draft);
  };
  const held = positionOf(account, code);
  const mine = ordersOf(account, code);
  const [least, most] = useSeen(() => { const { deep } = floor.market.lanes[index]; return [deep * 0.25, deep * 4.65].map((many) => Number(many.toPrecision(2))); }, 4000, [index]);
  return (
    <div className="@container flex h-full flex-col">
      {!bare && <div className="flex h-9 shrink-0 items-center gap-2 border-b border-line ps-3 pe-1.5 touch:h-13">
        <span className="min-w-10 flex-1 truncate text-small font-medium">{code}</span>
        {mine.length > 0 && <Button size="sm" variant="ghost" disabled={looking !== null} title={looking === null ? undefined : shut ?? undefined} onClick={() => mine.forEach(({ id }) => cancel(id))}><X aria-hidden className="@min-[24rem]:hidden" /><span><span className="@max-[24rem]:sr-only">Take back </span>{mine.length}</span></Button>}
        {held && <Button size="sm" variant="secondary" disabled={shut !== null} title={shut ?? undefined} onClick={() => out(code)}>Close</Button>}
        <NumberStepper aria-label="How many in one press" size="sm" className="w-28 touch:w-36" value={quantity} min={lot / 10} step={lot} onValueChange={(next) => set((now) => ({ draft: { ...now.draft, quantity: next } }))} />
      </div>}
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Orders of ${name}, price by price`}
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuemax={1e6}
        aria-valuenow={cursor?.tick ?? 0}
        aria-valuetext={cursor === null ? "Up and down go from price to price, left and right back in time. B buys there, S sells there" : cursor.second === null ? tell(cursor.tick) : then(cursor)}
        className={cn("focus-ring-inset relative min-h-0 flex-1 touch-none select-none", looking === null && "cursor-pointer")}
        onPointerMove={(event) => {
          const aim = aimAt(event);
          scene.current.aim = aim;
          const held = press.current;
          if (held?.order) {
            scene.current.held = { id: held.order.id, tick: aim.tick };
            stage.current?.redraw(0);
          } else if (held && !held.reads && (held.pans ||= Math.abs(event.clientY - held.y) > 8)) {
            pan((event.clientY - held.y) / row);
            held.y = event.clientY;
            clearTimeout(held.timer);
          }
          say();
          tellRead(aim.side === null ? spotOf(aim, host.current!.clientWidth) : null);
          stage.current?.redraw(1);
        }}
        onPointerLeave={() => {
          if (press.current) return;
          scene.current.aim = null;
          say();
          tellRead(null);
          stage.current?.redraw(1);
        }}
        onPointerDown={(event) => {
          if (event.button) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          const aim = aimAt(event);
          const pressed = { aim, order: shut === null ? orderAt(aim) : undefined, y: event.clientY, pans: false, reads: false };
          press.current = pressed;
          if (event.pointerType === "touch" && aim.side === null) press.current.timer = setTimeout(() => {
            if (!pressed.pans) pressed.reads = true;
          }, 280);
          if (press.current.order) {
            scene.current.held = { id: press.current.order.id, tick: aim.tick };
            sound("tap", { volume: 0.4 });
            stage.current?.redraw(0);
          }
        }}
        onPointerUp={(event) => {
          const from = press.current;
          press.current = null;
          scene.current.held = null;
          if (!from) return;
          clearTimeout(from.timer);
          const aim = aimAt(event);
          const box = host.current!.getBoundingClientRect();
          const inside = event.clientX > box.left && event.clientX < box.right && event.clientY > box.top && event.clientY < box.bottom;
          if (from.order) {
            if (!inside) cancel(from.order.id);
            else if (aim.tick !== from.aim.tick) {
              floor.broker?.amend(from.order.id, { price: Number((aim.tick * tick).toFixed(decimals)) });
              sound("drop", { volume: 0.5 });
            }
          } else if (inside && !from.pans && !from.reads && shut === null && aim.side && aim.tick === from.aim.tick && aim.side === from.aim.side) put(aim.tick, aim.side, event.pointerType === "touch");
          // What a finger has pointed at in the past stays, to be read once the finger is out of the way.
          if (event.pointerType === "touch" && (aim.side !== null || from.pans)) {
            scene.current.aim = null;
            tellRead(null);
          }
          say();
          stage.current?.redraw();
        }}
        onWheel={(event) => pan(-Math.sign(event.deltaY) * Math.min(4, Math.abs(event.deltaY) / 24))}
        onPointerCancel={() => {
          clearTimeout(press.current?.timer);
          press.current = null;
          scene.current.held = null;
          stage.current?.redraw();
        }}
        onKeyDown={(event) => {
          const { lane } = book.current!;
          const { tick: at, second } = cursor ?? { tick: lane.last, second: null };
          const by = { ArrowUp: 1, ArrowDown: -1, PageUp: 10, PageDown: -10 }[event.key];
          const back = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
          const key = event.key.toLowerCase();
          const go = (next: Spot | null) => {
            setCursor(next);
            tellRead(next);
          };
          if (by) go({ tick: at + by, second });
          else if (back) {
            // From now on back, a column at a time, and out at the near end into now again.
            const next = (Math.floor((second ?? floor.market.time) / cell) + back * (event.shiftKey ? 10 : 1) + 0.5) * cell;
            const first = Math.max(0, past(host.current!.clientWidth).second(0));
            go({ tick: at, second: next >= Math.floor(floor.market.time / cell) * cell ? null : Math.max(first, next) });
          } else if (event.key === "Home") {
            go({ tick: lane.last, second: null });
            scene.current.free = 0;
            scene.current.wants = lane.last;
          } else if ((key === "b" || key === "s") && !event.metaKey && !event.ctrlKey) {
            // What was there then can't be had. The first press goes to that price as it is now, and the next one sends.
            if (second === null) put(at, key === "b" ? 1 : -1);
            else go({ tick: at, second: null });
          } else if (event.key === "Delete" || event.key === "Backspace") ordersOf(get().account, code).filter((order) => ticksOf(instrument, order.price!) === at).forEach(({ id }) => cancel(id));
          else if (event.key === "Escape" && cursor) go(null);
          else return;
          event.preventDefault();
          event.stopPropagation();
        }}
        onBlur={() => {
          setCursor(null);
          tellRead(null);
        }}
      >
        <div ref={host} className="contango-drawn absolute inset-0" />
        {/* How many it takes for how much light: under the ladder, where the times end. */}
        <p aria-hidden className={cn("pointer-events-none absolute end-2 bottom-0 flex h-4 items-center gap-1.5 text-micro text-ink-3 tabular-nums @max-[21rem]:hidden", bare && "hidden")}>{formatCompact(least, "en-GB")}<i className="contango-scale" />{formatCompact(most, "en-GB")}</p>
      </div>
      <p ref={says} className={cn("h-7 shrink-0 truncate border-t border-line px-3 text-caption leading-7 text-ink-2 tabular-nums", bare && "hidden")} />
    </div>
  );

  function tell(at: number) {
    const lane = book.current?.lane;
    const size = lane?.sizeAt(at) ?? 0;
    const own = mine.filter((order) => ticksOf(instrument, order.price!) === at);
    return `${sayPrice(at * tick, decimals)}: ${size ? `${sayCount(size)} wait to ${at <= lane!.bid ? "buy" : "sell"}` : "nobody waits"}${own.map((order) => `. You ${order.side > 0 ? "buy" : "sell"} ${sayCount(order.quantity)} here, with ${sayCount(order.ahead)} before you`).join("")}`;
  }
}

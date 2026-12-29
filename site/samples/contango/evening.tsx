import { Button, Dialog } from "@bisel/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { bead, hairline } from "./canvas.js";
import { Gain } from "./bits.js";
import { floor, worthNow } from "./floor.js";
import { dayTold } from "./model/told.js";
import { sayCount, sayGain, sayMoney, sayShare } from "./model/account.js";
import { sayTime, SECONDS, weekdayOf } from "./model/day.js";
import { instrumentOf, instruments, sayPrice } from "./model/names.js";
import { createRibbon, type Ribbon } from "./ribbon.js";
import { useStage, type Layer } from "./stage.js";
import { get, set } from "./store.js";

/** The bell has gone: how the day went, said kindly, and the way to the next one. */
export function Evening() {
  const { account, day } = get();
  const worth = worthNow();
  const today = worth - account.dawn;
  const { title, text, notes } = useMemo(() => dayTold(account, day, worth), []);
  const moved = useMemo(() => instruments.map(({ index, code }) => ({ code, change: floor.market.change(index) })).sort((one, other) => other.change - one.change), []);
  const shut = () => set({ open: null });
  return (
    <Dialog open sheet title={title} description={text} onClose={shut} actions={<><Button onClick={shut}>Stay a while</Button><Button variant="primary" onClick={() => floor.tomorrow()}>To {weekdayOf(day + 1)}</Button></>}>
      <Picture />
      <dl className="mt-3 grid grid-cols-2 gap-4 tabular-nums">
        <div><dt className="text-small text-ink-3">Worth</dt><dd className="text-heading font-semibold">{sayMoney(worth, false)}</dd></div>
        <div><dt className="text-small text-ink-3">Since this morning</dt><dd className="text-heading font-semibold"><Gain value={Math.round(today)}>{sayGain(today, false)}</Gain></dd></div>
      </dl>
      {notes.length > 0 && <ul className="mt-4 grid gap-2 border-t border-line pt-4 text-body text-pretty text-ink-2">{notes.map((note) => <li key={note}>{note}</li>)}</ul>}
      <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-small tabular-nums">
        {[...moved.slice(0, 3), ...moved.slice(-3)].map(({ code, change }) => <span key={code}><span className="font-medium">{code}</span> <Gain value={change}>{sayShare(change, 1)}</Gain></span>)}
      </p>
    </Dialog>
  );
}
/** The last five minutes' worth there was, at a moment of today. */
const worthAt = (second: number) => {
  const { account, day } = get();
  return account.line.findLast(([on, minute]) => on < day || (on === day && minute * 60 <= second))?.[2] ?? account.dawn;
};
const STEP = 300;

/** The day on its ribbon, from the open to the bell, with what you were worth across it and what you did over it. Point at a moment to read it, and press to go back there. */
function Picture() {
  const host = useRef<HTMLDivElement>(null);
  const ribbon = useRef<Ribbon | null>(null);
  const [at, setAt] = useState<number | null>(null);
  const { account, day } = get();
  const fills = useMemo(() => account.trips.flatMap(({ code, fills }) => fills.filter((fill) => fill.at[0] === day).map(({ side, quantity, price, at }) => ({ side, second: at[1], words: `${side > 0 ? "bought" : "sold"} ${sayCount(quantity)} ${code} at ${sayPrice(price, instrumentOf(code).decimals)}` }))).sort((one, other) => one.second - other.second), []);
  const { news } = floor.market.day;
  const y = (() => {
    const mine = [account.dawn, ...account.line.filter(([on]) => on === day).map(([, , worth]) => worth)];
    const [most, least] = [Math.max(...mine), Math.min(...mine)];
    const span = Math.max(most - least, account.dawn * 0.004);
    return (worth: number, height: number) => MARKS + (height - MARKS) / 2 - ((worth - (most + least) / 2) / span) * (height - MARKS - 32);
  })();
  const stage = useStage(host, [(layer: Layer) => {
    const { context, width, height, ink } = layer;
    ribbon.current ??= createRibbon();
    ribbon.current.empty();
    ribbon.current.fill(floor.market, ink);
    const x = (second: number) => (second / SECONDS) * width;
    context.save();
    context.imageSmoothingQuality = "high";
    context.beginPath();
    context.roundRect(0, MARKS, width, height - MARKS, 10);
    context.clip();
    context.drawImage(ribbon.current.canvas, 0, MARKS, width, height - MARKS);
    const mine = account.line.filter(([on]) => on === day);
    if (mine.length > 1) {
      context.beginPath();
      context.moveTo(0, y(account.dawn, height));
      for (const [, minute, worth] of mine) context.lineTo(x(minute * 60), y(worth, height));
      context.lineJoin = "round";
      for (const [color, wide, much] of [["surface", 5, 0.5], ["ink", 2, 1]] as const) {
        context.strokeStyle = ink(color);
        context.lineWidth = wide;
        context.globalAlpha = much;
        context.stroke();
      }
    }
    context.restore();
    // Over it, as on the ribbon at the foot of the desk: the news, and what you did.
    context.fillStyle = ink("ink-3");
    for (const { at } of news) context.fillRect(Math.round(x(at)) - 0.5, 2, 1.5, 7);
    context.fillStyle = ink("accent-ink");
    for (const { side, second } of fills) {
      const [cx, cy] = [Math.max(5, Math.min(width - 5, x(second))), MARKS - 1.5];
      context.beginPath();
      context.moveTo(cx - 4, cy - (side > 0 ? 0 : 8));
      context.lineTo(cx + 4, cy - (side > 0 ? 0 : 8));
      context.lineTo(cx, cy - (side > 0 ? 8 : 0));
      context.fill();
    }
  }, (layer: Layer) => {
    const { width, height, ink } = layer;
    const second = at ?? SECONDS;
    const x = Math.min(width - 9, (second / SECONDS) * width);
    if (at !== null) hairline(layer, "down", x, MARKS, height, ink("ink"), 1.5);
    bead(layer, x, y(worthAt(second), height), ink("ink"), true, 4);
  }], { sharp: 2 });
  useEffect(() => stage.current?.redraw(1), [at]);

  const near = at === null ? [] : [...fills.filter(({ second }) => Math.abs(second - at) < STEP).map(({ words }) => `You ${words}.`), ...news.filter((item) => Math.abs(item.at - at) < STEP).map(({ title }) => `${title}.`)];
  const words = at === null ? null : `${sayTime(at)}: ${sayMoney(worthAt(at), false)}, ${sayGain(worthAt(at) - account.dawn, false)}`;
  const go = (second: number) => {
    set({ open: null });
    floor.look(second);
  };
  const aim = (event: React.PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    setAt(Math.round((Math.max(0.002, Math.min(1, (event.clientX - box.left) / box.width)) * SECONDS) / 60) * 60);
  };
  return (
    <div>
      <div
        role="slider"
        tabIndex={0}
        aria-label="The day, with what you were worth across it"
        aria-valuemin={0}
        aria-valuemax={SECONDS / 60}
        aria-valuenow={(at ?? SECONDS) / 60}
        aria-valuetext={words ? [words, ...near].join(". ") : `The bell: ${sayMoney(worthAt(SECONDS), false)}`}
        className="focus-ring relative h-32 cursor-pointer touch-pan-y rounded-item select-none"
        onPointerMove={aim}
        onPointerDown={aim}
        onPointerLeave={(event) => event.pointerType === "mouse" && setAt(null)}
        // A finger points first, and goes there with the button.
        onPointerUp={(event) => event.pointerType === "mouse" && at !== null && go(at)}
        onKeyDown={(event) => {
          const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -6, PageUp: 6 }[event.key];
          if (by) setAt((now) => Math.max(60, Math.min(SECONDS, (now ?? SECONDS) + by * STEP)));
          else if (event.key === "Home" || event.key === "End") setAt(event.key === "Home" ? 60 : SECONDS);
          else if ((event.key === "Enter" || event.key === " ") && at !== null) go(at);
          else return;
          event.preventDefault();
        }}
      ><div ref={host} className="contango-drawn absolute inset-0" /></div>
      <div className="mt-1.5 flex h-10 items-start gap-3 text-small">
        <p className="min-w-0 flex-1 text-ink-3">{words ? <><span className="block font-medium text-ink tabular-nums">{words}</span><span className="block truncate">{near[0]}</span></> : "Point at any moment of it. Press, and the desk is as it was then."}</p>
        {at !== null && <Button size="sm" className="pointer-fine:hidden" onClick={() => go(at)}>Go there</Button>}
      </div>
    </div>
  );
}
/** How high the marks over it stand. */
const MARKS = 12;

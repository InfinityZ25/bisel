import { Popover, cn } from "@bisel/react";
import { useEffect, useRef, useState } from "react";

import { hairline, words } from "./canvas.js";
import { useBeat, useSeen } from "./beat.js";
import { floor } from "./floor.js";
import { sayCount } from "./model/account.js";
import { sayTime } from "./model/day.js";
import { TAPE, traders, type Lane } from "./model/lane.js";
import { instrumentOf, sayPrice } from "./model/names.js";
import { useStage, type Layer } from "./stage.js";
import { useStore } from "./store.js";

type Trade = { at: number; tick: number; size: number; bought: boolean; who: number; times: number };
const ROW = 18;

/** The last so many trades, newest first. One order that took several prices, or came in small pieces, is one line. */
function read(lane: Lane, most: number): Trade[] {
  const { tape } = lane;
  const out: Trade[] = [];
  for (let at = tape.count - 1; at >= Math.max(0, tape.count - TAPE + 1) && out.length <= most; at -= 1) {
    const place = at % TAPE;
    if (!tape.size[place]) break;
    const [who, bought] = [tape.who[place] & 127, tape.who[place] >= 128];
    const last = out.at(-1);
    if (last && last.who === who && last.bought === bought && Math.abs(last.at - tape.at[place]) < 0.02 && who !== 0) {
      last.size += tape.size[place];
      last.times += 1;
    } else out.push({ at: tape.at[place], tick: tape.tick[place], size: tape.size[place], bought, who, times: 1 });
  }
  return out.slice(0, most);
}

/** The trades as they happen. An ordinary one is a line; a large one has a light behind it, and is written larger. */
export function Tape() {
  const code = useStore((state) => state.focus);
  const looking = useStore((state) => state.looking);
  const { index, tick, decimals, name } = instrumentOf(code);
  const host = useRef<HTMLDivElement>(null);
  const known = useRef<Trade[]>([]);
  const [over, setOver] = useState(false);
  const past = useRef<{ key: string; lane: Lane } | null>(null);
  /** Looked back at, the trades before that moment have to be run once more. */
  const laneNow = () => {
    if (looking === null) return floor.market.lanes[index];
    const key = `${index}|${looking}`;
    if (past.current?.key !== key) {
      const lane = floor.market.replay(index, Math.max(0, looking - 240));
      while (lane.t < looking) lane.step();
      past.current = { key, lane };
    }
    return past.current.lane;
  };
  const draw = (layer: Layer) => {
    const { context, width, height, ink } = layer;
    const lane = laneNow();
    // While a hand is on it, it stands still.
    if (!over || !known.current.length) known.current = read(lane, Math.ceil(height / ROW) + 1);
    const wide = width > 250;
    known.current.forEach((trade, at) => {
      const y = at * ROW;
      const much = trade.size / lane.usual;
      const large = much > 7;
      const color = ink(trade.bought ? "up" : "down");
      if (much > 2.5) {
        context.globalAlpha = Math.min(0.42, 0.05 + much * 0.018);
        context.fillStyle = color;
        context.beginPath();
        context.roundRect(4, y + 1, width - 8, ROW - 2, 4);
        context.fill();
        context.globalAlpha = 1;
      }
      context.fillStyle = color;
      context.fillRect(4, y + 4, 2, ROW - 8);
      const line = y + ROW / 2;
      words(layer, sayTime(trade.at, true), 12, line, { size: 11, color: ink("ink-3") });
      words(layer, sayPrice(trade.tick * tick, decimals), wide ? 122 : 116, line, { size: 11, align: "end", weight: large ? 600 : 400, color: ink(trade.bought ? "up-ink" : "down-ink") });
      words(layer, sayCount(trade.size), wide ? 184 : width - 10, line, { size: large ? 12 : 11, align: "end", weight: large ? 650 : 400, color: ink(much > 1.2 ? "ink" : "ink-2") });
      if (wide && trade.who) words(layer, traders[trade.who].name, 196, line, { size: 11, color: ink(large ? "ink" : "ink-3"), room: width - 206 });
      // Nobody in particular: how large it was, as a stroke. From above, that's the rhythm of it.
      else if (wide) {
        context.globalAlpha = 0.4;
        context.fillStyle = color;
        context.fillRect(196, line - 1, Math.max(2, Math.min(1, much / 9) * (width - 208)), 2);
        context.globalAlpha = 1;
      }
    });
    hairline(layer, "across", height - 0.5, 0, 0, ink("line"));
  };
  const stage = useStage(host, [draw], { sharp: 2 });
  useBeat(() => stage.current?.redraw(), { every: 160, heavy: true, within: host });
  useEffect(() => stage.current?.redraw(), [index, looking, over]);
  // For whoever doesn't see it: the largest one of the last minutes, and not all of them.
  const large = useSeen(() => {
    const most = read(laneNow(), 200).sort((one, other) => other.size - one.size)[0];
    return most ? `The largest lately: ${sayCount(most.size)} ${most.bought ? "bought" : "sold"} at ${sayPrice(most.tick * tick, decimals)}, ${sayTime(most.at)}` : "Nobody has traded yet";
  }, 5000, [index, looking]);
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-7 shrink-0 items-center border-b border-line ps-3 pe-2 text-caption text-ink-3">
        <span className="min-w-0 flex-1 truncate"><span className="font-medium text-ink">{code}</span>, as it’s traded{over ? ". Held still" : ""}</span>
        <Popover label="Who trades here" align="end" className="w-80" trigger={<button type="button" className="focus-ring cursor-pointer rounded-item px-1 text-ink-2 underline decoration-dotted underline-offset-2 hover:text-ink touch:h-10">Who trades</button>}><Who /></Popover>
      </div>
      <div role="img" aria-label={`Trades in ${name}. ${large}`} className={cn("relative min-h-0 flex-1", over && "bg-ink/2")} onPointerEnter={(event) => event.pointerType === "mouse" && setOver(true)} onPointerLeave={() => setOver(false)}>
        <div ref={host} className="contango-drawn absolute inset-0" />
      </div>
    </div>
  );
}
/** Everybody who trades here, and how to know them. */
export const Who = () => <dl className="grid max-w-80 gap-2 text-small">{traders.map(({ name, manner }) => <div key={name}><dt className="font-medium">{name}</dt><dd className="text-pretty text-ink-2">{manner}</dd></div>)}</dl>;

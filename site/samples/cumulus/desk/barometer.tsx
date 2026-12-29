import { sound, Ticker, touch } from "@bisel/react";
import { useEffect, useRef } from "react";

import { between, dice } from "../model/maths.js";
import { engraved, trendName, whole } from "../model/say.js";
import { onShow, show, useShown } from "../show/clock.js";
import { remember, useMemory } from "../show/memory.js";
import { createNeedle, type Needle } from "../show/needle.js";
import { useInSight } from "../show/sight.js";
import { Piece } from "./room.js";

const [LOW, HIGH] = [955, 1050];
/** Degrees round the face, with "Change" at the top. */
const turnOf = (pressure: number) => ((between(pressure, LOW, HIGH) - 1005) / 45) * 122;
const place = (pressure: number, reach: number) => {
  const turn = (turnOf(pressure) * Math.PI) / 180;
  return [100 + Math.sin(turn) * reach, 100 - Math.cos(turn) * reach] as const;
};
const lines = Array.from({ length: (HIGH - LOW) / 5 + 1 }, (_, index) => LOW + index * 5);
/** Three words that can be read, and three figures outside them: what's engraved on a barometer is for a glance from the door. */
const words: [text: string, at: number][] = [["Rain", 981.6], ["Change", 1005], ["Fair", 1028.4]];
const figures = [960, 1000, 1040];
const arc = (from: number, to: number, reach: number) => {
  const [one, other] = [place(from, reach), place(to, reach)];
  return `M${one[0].toFixed(2)} ${one[1].toFixed(2)}A${reach} ${reach} 0 0 1 ${other[0].toFixed(2)} ${other[1].toFixed(2)}`;
};

/** An aneroid barometer. Tap the glass, as one does, and its brass hand stays where the other one is: next time you see what's changed. */
export function Barometer({ className }: { className?: string }) {
  const [hand, brass] = [useRef<SVGSVGElement>(null), useRef<SVGSVGElement>(null)];
  const sight = useInSight();
  const needle = useRef<Needle>(null);
  const id = useShown(({ here }) => here.town.id);
  const { hands } = useMemory();
  const kept = hands[id];
  const pressure = useShown(({ here }) => whole(here.air.pressure));
  const word = useShown(({ here }) => engraved(here.air.pressure));
  const trend = useShown(({ here }) => trendName(here.air.trend));
  const since = useShown(({ here }) => (kept ? Math.round((here.air.pressure - kept.pressure) * 10) / 10 : 0));
  useEffect(() => {
    needle.current = createNeedle((turn) => hand.current && (hand.current.style.transform = `rotate(${turn.toFixed(2)}deg)`), { quick: 1.5, rest: 0.3, fine: 0.05 });
    return onShow(({ here }) => needle.current!.to(turnOf(here.air.pressure)), sight);
  }, [sight]);
  useEffect(() => void (brass.current!.style.transform = `rotate(${turnOf(kept?.pressure ?? show.here.air.pressure).toFixed(2)}deg)`), [kept, id]);
  // The first time it's seen it's still settling, as if somebody had only just hung it there.
  const glass = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      needle.current?.knock(64);
    }, { threshold: 0.6 });
    watch.observe(glass.current!);
    return () => watch.disconnect();
  }, []);
  const tap = () => {
    needle.current!.knock(150 * (dice(Math.round(show.at * 100), 3) > 0.5 ? 1 : -1));
    remember({ hands: { ...hands, [id]: { at: show.at, pressure: show.here.air.pressure } } });
    sound("tap", { kit: "glass", volume: 0.8 });
    sound("tick", { kit: "metal", volume: 0.4, delay: 90 });
    touch("tap");
  };
  return (
    <Piece title="Barometer" className={className} inside="flex flex-col items-center">
      <button ref={glass} type="button" onClick={tap} className="cumulus-barometer focus-ring press-wide">
        <span className="sr-only">{`Tap the barometer. ${pressure} hectopascals, ${trend.toLowerCase()}`}</span>
        <svg viewBox="0 0 200 200" aria-hidden>
          <defs>
            <linearGradient id="cumulus-brass" x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stopColor="#f6e2b0" /><stop offset="0.35" stopColor="#c79a4e" /><stop offset="0.6" stopColor="#f0d79c" /><stop offset="1" stopColor="#94692b" /></linearGradient>
            {words.map(([text, at]) => <path key={text} id={`cumulus-${text}`} d={arc(at - 14, at + 14, 46)} />)}
          </defs>
          <circle cx="100" cy="100" r="98" fill="url(#cumulus-brass)" />
          <circle cx="100" cy="100" r="98" className="rim" />
          <circle cx="100" cy="100" r="88" className="face" />
          {lines.map((line) => {
            const long = line % 10 === 0;
            const [one, other] = [place(line, 82), place(line, long ? 73 : 77)];
            return <path key={line} d={`M${one.join(" ")}L${other.join(" ")}`} className={long ? "tick long" : "tick"} />;
          })}
          {figures.map((line) => { const [x, y] = place(line, line === 1000 ? 64 : 57); return <text key={line} x={x} y={y + 4} className="number">{line}</text>; })}
          {words.map(([text]) => <text key={text} className="word"><textPath href={`#cumulus-${text}`} startOffset="50%">{text}</textPath></text>)}
        </svg>
        {/* The hands turn on their own, over a face that's only drawn once. */}
        <svg ref={brass} viewBox="0 0 200 200" aria-hidden><path d="M100 114V28" stroke="#c0924a" strokeWidth="1.8" strokeLinecap="round" /><path d="M100 17L104.6 30H95.4Z" fill="#c0924a" stroke="rgb(70 46 12 / 0.5)" strokeWidth="0.6" /></svg>
        <svg ref={hand} viewBox="0 0 200 200" aria-hidden><path d="M100 126L97.4 100L99.3 22H100.7L102.6 100Z" className="hand" /><circle cx="100" cy="128" r="5" className="hand hollow" /></svg>
        <svg viewBox="0 0 200 200" aria-hidden>
          <circle cx="100" cy="100" r="6.5" fill="url(#cumulus-brass)" stroke="rgb(60 40 10 / 0.5)" strokeWidth="0.7" />
          <path d="M34 62A76 76 0 0 1 98 23A90 90 0 0 0 34 62Z" className="glint" />
        </svg>
      </button>
      <p className="mt-2 text-center text-title font-semibold tabular-nums text-ink"><Ticker>{pressure}</Ticker> <span className="text-small font-normal text-ink-3">hPa</span></p>
      <p className="text-center text-small text-balance text-ink-2">{trend}. <span className="text-ink-3">{!kept ? "Tap the glass to set the brass hand." : Math.abs(since) < 0.1 ? `${word}, and as you left it.` : `${since > 0 ? "Up" : "Down"} ${Math.abs(since).toFixed(1)} since you tapped it.`}</span></p>
    </Piece>
  );
}

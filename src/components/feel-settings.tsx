"use client";

import { useRef, useSyncExternalStore, type ComponentProps, type ReactNode } from "react";

import { burst } from "../lib/burst.js";
import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { getFeel, setFeel, useFeel, type Feel } from "../lib/feel.js";
import { numberFormat } from "../lib/intl.js";
import { shake } from "../lib/shake.js";
import { shine } from "../lib/shine.js";
import { sound } from "../lib/sound.js";
import { canTouch, touch } from "../lib/touch.js";

import { useSettings, useWords } from "./provider.js";
import { Slider } from "./slider.js";

type Kind = keyof Feel;
const all: Kind[] = ["sound", "shake", "glow", "sparks", "touch"];

const never = () => () => {};
/** Asked of the browser once the page is alive. The server can't know. */
const useKnown = (ask: () => boolean) => useSyncExternalStore(never, ask, () => false);
function useCalm() {
  return useSyncExternalStore(
    (listener) => {
      const query = matchMedia("(prefers-reduced-motion: reduce)");
      query.addEventListener("change", listener);
      return () => query.removeEventListener("change", listener);
    },
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

/**
 * What stands for each of them: a thing that does it. The part that moves is a
 * group of its own, and how much is --level, from 0 to 1.
 */
const things: Record<Kind, ReactNode> = {
  // The cone of a loudspeaker, seen from the front, and what comes off it: another wave for every third.
  sound: (
    <>
      <circle cx="21" cy="28" r="14" className="bisel-feel-dark" />
      <g data-part><circle cx="21" cy="28" r="10.5" className="bisel-feel-ring" /><circle cx="21" cy="28" r="7.5" className="bisel-feel-ring" /><circle cx="21" cy="28" r="4.5" className="bisel-feel-cap" /></g>
      <g className="bisel-feel-each"><path d="M38 23a11 11 0 0 1 0 10" /><path d="M41.6 19.5a18 18 0 0 1 0 17" /><path d="M45.2 16a25 25 0 0 1 0 24" /></g>
    </>
  ),
  // A weight on a spring. The more there is of it, the wider it's seen to swing.
  shake: (
    <>
      <path d="M15 45.5h26" className="bisel-feel-line" />
      <g data-part><path d="M34 45l-12-3.5L34 38l-12-3.5L34 31l-6-2" className="bisel-feel-line" /><rect x="18" y="12.5" width="20" height="16.5" rx="4.5" className="bisel-feel-shade" /><path d="M22.5 17h11" className="bisel-feel-shine" /></g>
      <g className="bisel-feel-each"><path d="M14.6 17.5q-1.4 3.5 0 7M41.4 17.5q1.4 3.5 0 7" /><path d="M11.4 15.5q-2.2 5.5 0 11M44.6 15.5q2.2 5.5 0 11" /><path d="M8.2 13.5q-3 7.5 0 15M47.8 13.5q3 7.5 0 15" /></g>
    </>
  ),
  // A lamp over the page, and what it throws on it.
  glow: (
    <>
      <g className="bisel-feel-light"><path d="M20 25h16l8 21H12z" className="bisel-feel-beam" /><ellipse cx="28" cy="46" rx="16" ry="2.5" className="bisel-feel-pool" /></g>
      <path d="M28 8v5M19 25c0-7 3.6-12 9-12s9 5 9 12z" className="bisel-feel-shade" />
      <ellipse cx="28" cy="25" rx="6" ry="2.4" className="bisel-feel-bulb" />
    </>
  ),
  // A grindstone, and what flies off it.
  sparks: (
    <>
      <path d="M12 46l8.5-16h3L32 46z" className="bisel-feel-shade" />
      <g data-part className="bisel-feel-wheel"><circle cx="22" cy="26" r="13" className="bisel-feel-cap" /><path d="M22 16.5v3M22 32.5v3M12.5 26h3M28.5 26h3" className="bisel-feel-line" /><circle cx="22" cy="26" r="3.5" className="bisel-feel-dark" /></g>
      <g className="bisel-feel-each"><path d="M38.5 27.5h9" /><path d="M37.5 21.5l8-4" /><path d="M37.5 33l7 4M35 15.5l4.5-5" /></g>
    </>
  ),
  // A phone that buzzes.
  touch: (
    <>
      <g className="bisel-feel-each"><path d="M13.5 20v16M42.5 20v16" /><path d="M9.5 23v10M46.5 23v10" /><path d="M5.5 26v4M50.5 26v4" /></g>
      <g data-part><rect x="18" y="12" width="20" height="32" rx="4.5" className="bisel-feel-cap" /><path d="M26 40h4" className="bisel-feel-line" /></g>
    </>
  ),
};

/** Each one shows what it's set to by doing it. */
const answers: Record<Kind, (thing: HTMLElement, turning: boolean) => void> = {
  sound(thing, turning) {
    sound(turning ? "tap" : "good", { from: thing, pitch: turning ? getFeel().sound * 12 - 6 : 0 });
    const much = getFeel().sound;
    thing.querySelector("[data-part]")?.animate({ scale: ["1", String(1 + 0.16 * much), String(1 - 0.05 * much), "1"] }, { duration: 180, easing: "ease-out" });
  },
  shake: (thing, turning) => shake(thing.querySelector("[data-part]"), { strength: turning ? 0.5 : 1 }),
  glow: (thing, turning) => void (turning || shine(thing, { tone: "warn", strength: 0.9 })),
  sparks(thing, turning) {
    const box = thing.getBoundingClientRect();
    burst({ x: box.x + box.width * 0.6, y: box.y + box.height * 0.46 }, { count: turning ? 7 : 40, power: turning ? 0.12 : 0.45, angle: -28, spread: 50 });
    thing.querySelector("[data-part]")?.animate({ rotate: ["0deg", turning ? "50deg" : "220deg"] }, { duration: turning ? 160 : 420, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
  },
  touch: (_, turning) => touch(turning ? "tap" : "good"),
};

const feelSettingsWords = { feelSound: say.feelSound, feelShake: say.feelShake, feelGlow: say.feelGlow, feelSparks: say.feelSparks, feelTouch: say.feelTouch, feelOff: say.feelOff, feelCalm: say.feelCalm, feelNoMotor: say.feelNoMotor, feelTry: say.feelTry };
const nameOf = { sound: "feelSound", shake: "feelShake", glow: "feelGlow", sparks: "feelSparks", touch: "feelTouch" } as const;

function Row({ kind, off }: { kind: Kind; /** Why it can't be turned here. */ off?: string }) {
  const t = useWords(feelSettingsWords);
  const { locale } = useSettings();
  const [feel] = useFeel();
  const thing = useRef<HTMLButtonElement>(null);
  const answered = useRef(0);
  const byKey = useRef(false);
  const level = off ? 0 : feel[kind];
  const name = t[nameOf[kind]];
  const format = (value: number) => (value ? numberFormat(locale, { style: "percent" }).format(value) : t.feelOff);
  const set = (value: number) => {
    setFeel({ [kind]: value });
    const now = performance.now();
    if (now - answered.current < 70 || !thing.current) return;
    answered.current = now;
    // A light only answers whole. While it's dragged that waits until it's let go, and a key never lets go.
    answers[kind](thing.current, kind !== "glow" || !byKey.current);
  };
  return (
    <div data-sound="none" onKeyDown={() => (byKey.current = true)} onPointerDown={() => (byKey.current = false)} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4">
      <button ref={thing} type="button" disabled={Boolean(off)} aria-label={t.feelTry(name)} onClick={(event) => answers[kind](event.currentTarget, false)} className={cn("bisel-feel-thing grid size-14 place-items-center rounded-card", off ? "cursor-not-allowed border border-line" : "press focus-ring raised cursor-pointer")} style={{ "--level": level } as React.CSSProperties}>
        <svg aria-hidden viewBox="0 0 56 56" fill="none" className="size-14">{things[kind]}</svg>
      </button>
      <div className="min-w-0">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-body font-medium text-ink">{name}</span>
          {!off && <span aria-hidden className="text-small text-ink-2 tabular-nums">{format(level)}</span>}
        </div>
        {off ? <p className="text-small text-ink-3">{off}</p> : <Slider aria-label={name} min={0} max={1} step={0.05} value={level} format={format} onValueChange={set} onValueCommit={() => !byKey.current && thing.current && answers[kind](thing.current, false)} className="mt-1" />}
      </div>
    </div>
  );
}

export type FeelSettingsProps = Omit<ComponentProps<"div">, "children"> & {
  /** Which of them, and in what order. Without it, all that the device in front of them can do. */
  kinds?: (keyof Feel)[];
};

/**
 * How much of all that someone wants, for them to say, as in the settings of a
 * game. Each answers as it's turned, and its picture is a button that does it
 * once more. It keeps what they choose, and it's just the rows: put them in a
 * page, a dialog or a popover of your own.
 */
export function FeelSettings({ kinds, className, ...props }: FeelSettingsProps) {
  const t = useWords(feelSettingsWords);
  const calm = useCalm();
  const motor = useKnown(canTouch);
  return (
    <div className={cn("grid gap-5", className)} {...props}>
      {(kinds ?? all.filter((kind) => kind !== "touch" || motor)).map((kind) => <Row key={kind} kind={kind} off={calm && (kind === "shake" || kind === "sparks") ? t.feelCalm : kind === "touch" && !motor ? t.feelNoMotor : undefined} />)}
    </div>
  );
}

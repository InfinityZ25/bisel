import { cn, createSpring, holdCursor, project, rubberband, themeStyle, velocityTracker, type LiveSpring, type Theme } from "@bisel/react";
import { useEffect, useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";

import { changeTheme, holdSun } from "../theme.js";
import { Tiles } from "./harmony.js";

/**
 * Only some of a theme's knobs, by how their names begin. The rest comes from
 * the page a picture is on, so a colour that's dragged is nothing for React to do.
 */
export const some = (look: Partial<Theme>, ...names: string[]) =>
  Object.fromEntries(Object.entries(themeStyle(look)).filter(([name]) => names.some((each) => name.startsWith(`--bisel-${each}`)))) as CSSProperties;

/** A corner of a page with a knob of its own, drawn large and shown small, so that blurs and shadows are in proportion. */
function Small({ style, mode, children }: { style: CSSProperties; mode?: "light" | "dark"; children: ReactNode }) {
  return (
    <span aria-hidden className="block h-9 w-13 overflow-clip rounded-mark shadow-[0_0_0_1px_var(--bisel-line)]">
      <span data-appearance={mode} className="bisel-theme relative block h-18 w-26 origin-top-left scale-50 bg-canvas" style={style}>{children}</span>
    </span>
  );
}

const materials: Record<Theme["material"], { name: string; gives: string }> = {
  solid: { name: "Solid", gives: "Paper by day, slate by night. Nothing shows through, and nothing has to be worked out." },
  frosted: { name: "Frosted", gives: "Milky. You can tell there’s something behind it, and not what." },
  glass: { name: "Glass", gives: "Clear, with a cut edge that’s bright where it faces the light." },
  liquid: { name: "Liquid", gives: "Glass that’s round at the edge, and bends what’s behind it there. In Chrome and Edge, with a mouse; glass everywhere else." },
};
const made = Object.keys(materials) as Theme["material"][];
const panes = Object.fromEntries(made.map((material) => [material, some({ material, cast: "soft", round: 1 }, "clear", "behind", "bend", "scene", "cast", "round")]));
/** A bit of the coast with a line and a word on it, for a pane to lie over: its edge crosses both. By day in either mode, as by night there's less to tell them apart by. */
const coast = (
  <svg aria-hidden viewBox="0 0 152 108" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
    <path d="M0 0H152V108H0Z" className="fill-accent-muted" />
    <path d="M0 0H152V26C126 42 112 18 86 34S48 56 0 40Z" className="fill-canvas" />
    <path d="M-4 66C18 78 40 54 62 56S110 66 156 34" fill="none" className="stroke-highlight" strokeWidth="6" />
    <path d="M100 -4L126 112" className="stroke-ink" strokeWidth="5" />
    <text x="-2" y="99" textLength="158" className="fill-accent text-[2.5rem] font-bold">Harbour</text>
  </svg>
);
/** What floats is made of, each as a real pane over the same bit of coast. */
export function MaterialTiles({ theme, low, row }: { theme: Theme; /** In a panel: less of each, and nothing said about it. */ low?: boolean; /** All four side by side, where there's room. */ row?: boolean }) {
  return (
    <div>
      <Tiles
        label="Material"
        className={cn("grid-cols-2", row && "sm:grid-cols-4")}
        value={theme.material}
        onChange={(material) => changeTheme({ material }, { melt: true })}
        wide
        options={made.map((material) => ({
          value: material,
          name: materials[material].name,
          face: (
            <span aria-hidden data-appearance="light" style={panes[material]} className={cn("bisel-theme relative block overflow-clip rounded-mark bg-canvas text-ink shadow-[0_0_0_1px_var(--bisel-line)]", low ? "h-17" : "h-27")}>
              {coast}
              <span className={cn("absolute inset-x-4 grid place-items-center floating-surface font-semibold", low ? "inset-y-2.5 rounded-item text-title" : "inset-y-4.5 rounded-float text-heading")}>Aa</span>
            </span>
          ),
        }))}
      />
      {!low && <p className="mt-3 min-h-15 text-small text-pretty text-ink-2">{materials[theme.material].gives}</p>}
    </div>
  );
}

const casts: Record<Theme["cast"], { name: string; gives: string }> = {
  soft: { name: "Soft", gives: "A cloudy day. The shadow is there, and you don’t look at it." },
  crisp: { name: "Crisp", gives: "Noon. Short, and sharp at the edge." },
  long: { name: "Long", gives: "The end of the afternoon. Everything reaches across the page." },
  deep: { name: "Deep", gives: "Close and dark, then far and wide: things stand well clear of the page." },
  tinted: { name: "Tinted", gives: "The shadow takes the colour of what casts it, as it does on a white tablecloth." },
  hard: { name: "Printed", gives: "A second plate, a little to one side. No blur anywhere." },
  neon: { name: "Neon", gives: "Light instead of shadow. For the dark." },
};
const falls = Object.keys(casts) as Theme["cast"][];
const cards = Object.fromEntries(falls.map((cast) => [cast, some({ cast, light: 1.5, round: 1 }, "clear", "behind", "bend", "scene", "cast", "shade-light", "round")]));
/** A shadow is only long when the sun is low. Overhead it would fall straight down, so it goes down on the side it was. */
const sunFor = (cast: Theme["cast"], sun: number) => (cast === "long" && Math.abs(sun) < 0.5 ? (sun < 0 ? -0.75 : 0.75) : sun);
/** The seven ways a shadow falls, from where the light stands now. */
export function CastTiles({ theme }: { theme: Theme }) {
  return (
    <div>
      <Tiles
        label="Shadows"
        className="grid-cols-4"
        value={theme.cast}
        onChange={(cast) => changeTheme({ cast, sun: sunFor(cast, theme.sun) }, { melt: true })}
        options={falls.map((cast) => ({
          value: cast,
          name: casts[cast].name,
          // By day, whatever the page is in: by night most of them are hardly there. Neon is the other way round.
          face: <Small mode={cast === "neon" ? "dark" : "light"} style={cast === "long" ? { ...cards.long, ["--bisel-sun" as string]: sunFor(cast, theme.sun) } : cards[cast]}><span className="absolute top-3.5 left-8 size-10 rounded-item floating-surface" /></Small>,
        }))}
      />
      <p className="mt-3 min-h-10 text-small text-pretty text-ink-2">{casts[theme.cast].gives}</p>
    </div>
  );
}

/** Where the light stands, in words. */
export const sunName = (sun: number) => (sun === 0 ? "Overhead" : `${["", "A little to", "To", "Far to", "Low on"][Math.abs(sun) * 4]} the ${sun < 0 ? "left" : "right"}`);

const quarter = (at: number) => Math.min(1, Math.max(-1, Math.round(at * 4) / 4));
/** How much of the width there is from the middle to one end of its way. */
const SPAN = 0.42;

/**
 * The light on its way over what it lights. Taken anywhere, it keeps the
 * distance it was taken at and goes wherever the hand does. Let go, it settles
 * on the nearest quarter, which is as much as a theme can hold. In here that's
 * at once, whatever the rest of the page can manage. The arrows move a real
 * slider that nobody sees.
 */
export function Sun({ theme, low }: { theme: Theme; /** Where there isn't much height to spare. */ low?: boolean }) {
  const sky = useRef<HTMLDivElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const spring = useRef<LiveSpring | null>(null);
  const taken = useRef<{ at: number; x: number; from: number; wide: number; moved: boolean; let: () => void; speed: ReturnType<typeof velocityTracker> } | null>(null);
  /** Where it's going by itself, once it's been let go. */
  const bound = useRef<number | null>(null);
  const now = useRef(theme.sun);
  now.current = theme.sun;

  const stand = (at: number) => {
    sky.current?.style.setProperty("--bisel-sun", String(at));
    changeTheme({ sun: quarter(at) }, { step: "sun" });
    holdSun(Math.min(1, Math.max(-1, at)));
  };
  const rest = () => {
    spring.current?.stop();
    spring.current = null;
    bound.current = null;
    holdSun(null);
  };
  useEffect(() => {
    // Moved by something else, an undo or another theme: it goes along with the page.
    if (taken.current || (bound.current !== null && spring.current && quarter(spring.current.value) === theme.sun)) return;
    if (bound.current !== null) rest();
    sky.current?.style.removeProperty("--bisel-sun");
  }, [theme.sun]);
  useEffect(() => () => {
    taken.current?.let();
    rest();
  }, []);

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button) return;
    event.preventDefault();
    const box = event.currentTarget.getBoundingClientRect();
    const at = spring.current?.value ?? now.current;
    rest();
    slider.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.dataset.held = "";
    taken.current = { at, x: event.clientX, from: at, wide: box.width * SPAN, moved: false, let: holdCursor("grabbing"), speed: velocityTracker() };
    taken.current.speed.add(event.timeStamp, event.clientX);
  };
  const move = (event: PointerEvent) => {
    const held = taken.current;
    if (!held) return;
    held.speed.add(event.timeStamp, event.clientX);
    if (!held.moved && event.clientX === held.x) return;
    held.moved = true;
    const to = held.from + (event.clientX - held.x) / held.wide;
    // Past an end it gives a little.
    held.at = Math.abs(to) > 1 ? Math.sign(to) * (1 + rubberband(Math.abs(to) - 1, 0.14)) : to;
    stand(held.at);
  };
  const release = (event: PointerEvent<HTMLDivElement>) => {
    const held = taken.current;
    if (!held) return;
    taken.current = null;
    held.let();
    delete event.currentTarget.dataset.held;
    held.speed.add(event.timeStamp, event.clientX);
    const box = event.currentTarget.getBoundingClientRect();
    const speed = event.type === "pointerup" ? held.speed.velocity() : 0;
    // Pressed and not moved, it goes there. Thrown, it goes where it was going.
    const to = quarter(held.moved ? held.at + project(speed, 0.985) / held.wide : event.type === "pointerup" ? (event.clientX - box.left - box.width / 2) / held.wide : held.at);
    bound.current = to;
    spring.current = createSpring(held.at, (at, speed) => {
      stand(at);
      if (!speed && at === to) rest();
    }, 0.002);
    spring.current.to(to, { velocity: speed / held.wide, response: 0.42 });
  };
  return (
    <div
      ref={sky}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={release}
      onPointerCancel={release}
      className={cn("bisel-theme scene group/sky relative isolate cursor-grab touch-pan-y overflow-clip rounded-item bg-canvas shadow-[inset_0_0_0_1px_var(--bisel-line)] select-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus", low ? "h-29" : "h-36")}
    >
      <svg aria-hidden viewBox="0 0 300 100" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-25 w-full"><path d="M24 70Q150 -28 276 70" fill="none" className="stroke-line-strong" strokeDasharray="1 5" strokeLinecap="round" strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>
      <span aria-hidden className="absolute size-5 -translate-1/2 rounded-full transition-[scale] duration-150 ease-settle group-data-held/sky:scale-120 motion-reduce:transition-none" style={{ top: "calc(21px + 49px * var(--bisel-sun) * var(--bisel-sun))", left: "calc(50% + 42% * var(--bisel-sun))", background: "light-dark(oklch(0.86 0.15 88), oklch(0.93 0.07 90))", boxShadow: "0 0 0 5px oklch(0.88 0.13 88 / 0.22), 0 0 26px 6px oklch(0.88 0.13 88 / 0.4)" }} />
      <span aria-hidden className={cn("absolute left-1/2 flex -translate-x-1/2 items-end gap-5", low ? "bottom-4 origin-bottom scale-80" : "bottom-6")}>
        <span className="size-9 rounded-full raised" />
        <span className="grid h-13 w-22 place-items-center rounded-item floating-surface"><span className="raised-fill h-6 w-14 rounded-control" /></span>
        <span className="h-9 w-12 rounded-item lifted" />
      </span>
      <input ref={slider} type="range" aria-label="Where the light stands" aria-valuetext={sunName(theme.sun)} min={-1} max={1} step={0.25} value={theme.sun} onChange={(event) => changeTheme({ sun: Number(event.target.value) }, { step: "sun" })} className="pointer-events-none absolute inset-0 m-0 size-full appearance-none opacity-0" />
    </div>
  );
}

const motions: Record<Theme["motion"], { name: string; gives: string }> = {
  settled: { name: "Settled", gives: "Arrives and stays there." },
  fluid: { name: "Fluid", gives: "Sets off gently, takes its time and lets the rest follow." },
  lively: { name: "Lively", gives: "Goes a little too far, and comes back." },
};
/** Where it is at each moment, from the bottom to the line at the top. */
const curves: Record<Theme["motion"], string> = {
  settled: "M2 38C8 38 10 14 26 10C36 8 60 8 94 8",
  fluid: "M2 38C20 37 24 27 36 18C48 9 60 8 94 8",
  lively: "M2 38C8 38 12 2 25 1C35 0 40 8.5 52 8.5C64 8.5 70 8 94 8",
};
/** Each as the way it goes, and as something going that way: it sets off when you choose it, or come near it. */
export function MotionTiles({ theme }: { theme: Theme }) {
  return (
    <div>
      <Tiles
        label="Motion"
        className="grid-cols-3"
        value={theme.motion}
        onChange={(motion) => changeTheme({ motion })}
        options={(Object.keys(motions) as Theme["motion"][]).map((motion) => ({
          value: motion,
          name: motions[motion].name,
          face: (
            <span aria-hidden className="block w-20" style={{ "--ease": `var(--bisel-ease-${motion})`, "--time": { settled: "440ms", fluid: "780ms", lively: "720ms" }[motion] } as CSSProperties}>
              <svg viewBox="0 0 96 44" className="block w-full overflow-visible"><path d="M2 8H94" className="stroke-line-strong" strokeDasharray="1 4" strokeLinecap="round" /><path d={curves[motion]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              <span className="mt-1.5 block h-3 rounded-full bg-(--bisel-groove) p-0.5"><span className="block size-2 rounded-full bg-current transition-[translate] duration-(--time) ease-(--ease) group-hover/tile:translate-x-16 group-data-selected/tile:translate-x-16 motion-reduce:transition-none" /></span>
            </span>
          ),
        }))}
      />
      <p className="mt-3 min-h-5 text-small text-pretty text-ink-2">{motions[theme.motion].gives}</p>
    </div>
  );
}

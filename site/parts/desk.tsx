import { Button, CopyButton, Field, Lit, LitGroup, Segmented, Slider, Surface, Tilt, TiltLayer, carryLamp, cn, createSpring, moveLamp, underLamp, type SurfaceProps } from "@bisel/react";
import { Smartphone } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { lampFoil } from "./foils.js";
import { ShelvesPicture } from "./pictures.js";
import { LampPrint } from "./prints.js";
import { Studs } from "./studs.js";

type Material = NonNullable<SurfaceProps["material"]>;
type Cast = NonNullable<SurfaceProps["cast"]>;

const materials: { value: Material; label: string }[] = [{ value: "solid", label: "Solid" }, { value: "frosted", label: "Frosted" }, { value: "glass", label: "Glass" }, { value: "liquid", label: "Liquid" }, { value: "metal", label: "Metal" }, { value: "paper", label: "Paper" }];
const casts: { value: Cast; label: string }[] = [{ value: "soft", label: "Soft" }, { value: "crisp", label: "Crisp" }, { value: "long", label: "Long" }, { value: "deep", label: "Deep" }, { value: "hard", label: "Hard" }, { value: "neon", label: "Neon" }];
const lies = ["Lying flat", "One card high", "Picked up", "As high as a menu", "As high as a dialog"];
const falls: Record<string, string> = { soft: "a soft shadow", crisp: "a crisp shadow", long: "a long shadow", deep: "a deep shadow", hard: "a hard shadow", neon: "a light under it" };

/** An old bulb, whatever the theme's colours are. */
const bulb = "oklch(0.84 0.12 78)";
/** The lamp reaches all of the desk, less and less. */
const lit = { tone: bulb, reach: 1500, spread: 620 };

/** A cutting mat: a line every so often, and a stronger one every fifth. */
const mat = ["90deg", "0deg"].flatMap((way) => [
  `repeating-linear-gradient(${way}, var(--bisel-line) 0 1px, transparent 1px 120px)`,
  `repeating-linear-gradient(${way}, color-mix(in oklab, var(--bisel-line) 45%, transparent) 0 1px, transparent 1px 24px)`,
]).join(", ");

/** Without the lamp: the sun through a window on the side it stands, and at night the moon. It's drawn once and slides. */
const daylight = { background: "radial-gradient(50% 150% at 50% -30%, light-dark(white, oklch(0.8 0.045 255 / 0.2)), light-dark(rgb(255 255 255 / 0.6), oklch(0.8 0.045 255 / 0.09)) 40%, transparent), light-dark(rgb(27 26 24 / 0.045), transparent)", transform: "translateX(calc(var(--bisel-sun) * 24%))" };

/** Something to see through what's clear. */
const stripes = "repeating-linear-gradient(115deg, color-mix(in oklab, var(--bisel-accent) 72%, var(--bisel-canvas)) 0 6px, var(--bisel-highlight-muted) 6px 12px, transparent 12px 22px)";

const engraved = { textShadow: "calc(0.6px * var(--bisel-lean)) 1px 0 light-dark(rgb(255 255 255 / 0.65), rgb(255 255 255 / 0.12)), calc(-0.6px * var(--bisel-lean)) -1px 0 light-dark(transparent, rgb(0 0 0 / 0.7))" };

/** Where the lamp is, for whoever can't see it: beside, above or over the card, and where along that. */
function whereIs(x: number, y: number, desk: HTMLElement, card: HTMLElement) {
  const third = (at: number, size: number, names: [string, string, string]) => names[Math.max(0, Math.min(2, Math.floor((at / size) * 3)))];
  const [left, top, right, bottom] = [card.offsetLeft, card.offsetTop, card.offsetLeft + card.offsetWidth, card.offsetTop + card.offsetHeight];
  if (x < left || x > right) return `${x < left ? "Left" : "Right"} of the card, ${third(y, desk.offsetHeight, ["near the top", "halfway down", "near the bottom"])}`;
  return `${y < top ? "Above" : y > bottom ? "Below" : "Over"} the card, ${third(x - left, right - left, ["towards its left", "at its middle", "towards its right"])}`;
}

const knobs = [{ value: "material", label: "Material" }, { value: "shadow", label: "Shadow" }, { value: "height", label: "Height" }, { value: "sun", label: "Sun" }] as const;
type Knob = (typeof knobs)[number]["value"];

/** One of a few, each shown as it is. */
function Choice<T extends string>({ name, value, options, ground, onValueChange, children }: { name: string; value: T; options: { value: T; label: string }[]; ground?: string; onValueChange: (value: T) => void; children: (value: T) => ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-small font-medium text-ink-2 @max-3xl:sr-only">{name}</legend>
      <div className="grid grid-cols-6 gap-2">
        {options.map((option) => (
          <label key={option.value} className="relative grid cursor-pointer gap-1.5 text-center text-caption font-medium text-ink-2 has-checked:text-ink">
            <input type="radio" name={name} value={option.value} checked={option.value === value} onChange={() => onValueChange(option.value)} className="peer absolute inset-0 z-2 size-full cursor-[inherit] appearance-none rounded-item outline-none" />
            <span className="relative isolate grid h-13 overflow-clip rounded-item border border-line bg-canvas p-2 outline-2 outline-offset-2 outline-transparent transition-[outline-color] duration-150 peer-checked:outline-accent peer-focus-visible:outline-focus forced-colors:outline-0 forced-colors:peer-checked:outline-2">
              {ground && <span aria-hidden className="absolute inset-0" style={{ background: ground }} />}
              {children(option.value)}
            </span>
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** At night what's far from the lamp is dark, a card with gold on it as well. */
function Dusk() {
  const veil = useRef<HTMLSpanElement>(null);
  useEffect(() => underLamp(veil.current!, ({ near }) => void (veil.current!.style.opacity = (1 - near).toFixed(3)), { reach: lit.reach * 0.7 }), []);
  return <span ref={veil} aria-hidden className="absolute inset-0 rounded-[inherit] bg-[light-dark(transparent,rgb(4_5_9/0.66))]" />;
}

/** A desk from above, with a lamp to move. Everything on it is lit by that one lamp, and by nothing of its own. Put out, it's all lit by the sun, or at night by the moon. */
export function Desk() {
  const [material, setMaterial] = useState<Material>("glass");
  const [height, setHeight] = useState(3);
  const [cast, setCast] = useState<Cast>("soft");
  const [sun, setSun] = useState(0);
  // Day or night as the page is, until someone says.
  const [look, setLook] = useState<"light" | "dark" | null>(null);
  const [seen, setSeen] = useState<"light" | "dark">("light");
  const [burns, setBurns] = useState(true);
  // On a phone one at a time, so what it changes is still in sight.
  const [knob, setKnob] = useState<Knob>("material");
  const desk = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLButtonElement>(null);
  const rod = useRef<HTMLSpanElement>(null);
  const go = useRef<(x: number, y: number, glide?: boolean) => void>(null);
  const at = useRef<{ x: number; y: number } | null>(null);
  const carried = useRef<(() => void) | null>(null);
  const [phone, setPhone] = useState(false);
  const night = (look ?? seen) === "dark";

  useEffect(() => {
    const [page, system] = [document.documentElement, matchMedia("(prefers-color-scheme: dark)")];
    const see = () => setSeen((page.dataset.appearance ?? (system.matches ? "dark" : "light")) === "dark" ? "dark" : "light");
    const watch = new MutationObserver(see);
    watch.observe(page, { attributeFilter: ["data-appearance"] });
    system.addEventListener("change", see);
    see();
    return () => {
      watch.disconnect();
      system.removeEventListener("change", see);
    };
  }, []);

  const lights = useRef(burns);
  const hang = useRef<(() => void) | null>(null);
  useEffect(() => {
    lights.current = burns;
    if (!burns) {
      carried.current?.();
      carried.current = null;
    }
    hang.current?.();
  }, [burns]);

  useEffect(() => {
    const element = desk.current!;
    setPhone(matchMedia("(pointer: coarse)").matches && "DeviceOrientationEvent" in window);
    let box = { width: 0, height: 0 };
    let shown = false;
    hang.current = () => shown && !carried.current && moveLamp(head.current, Number(lights.current));
    const draw = () => {
      const [x, y] = [across.value, down.value];
      head.current!.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      // The rod slides through a ring at the top of the desk, and the lamp hangs from its end.
      const turn = Math.atan2(x - box.width / 2, -2 - y);
      rod.current!.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${turn.toFixed(4)}rad)`;
      hang.current!();
    };
    const across = createSpring(0, draw);
    const down = createSpring(0, draw);
    go.current = (x, y, glide) => {
      const to = [Math.max(24, Math.min(box.width - 24, x)), Math.max(30, Math.min(box.height - 24, y))];
      at.current = { x: to[0] / box.width, y: to[1] / box.height };
      head.current!.setAttribute("aria-valuenow", String(Math.round(at.current.x * 100)));
      head.current!.setAttribute("aria-valuetext", whereIs(to[0], to[1], element, card.current!));
      [across, down].forEach((spring, index) => (glide ? spring.to(to[index], { response: 0.55, damping: 0.86 }) : spring.jump(to[index])));
    };
    const size = new ResizeObserver(([{ contentRect }]) => {
      box = contentRect;
      // Until it's moved it's where there's nothing under it.
      at.current ??= box.width < 700 ? { x: 0.84, y: 0.1 } : { x: 0.67, y: 0.3 };
      go.current!(at.current.x * box.width, at.current.y * box.height);
    });
    size.observe(element);
    // The page has one lamp. It's on this desk while most of the desk is in view, and then in the hand again.
    const view = new IntersectionObserver(([{ intersectionRatio }]) => {
      shown = intersectionRatio >= 0.3;
      if (shown) draw();
      else if (!carried.current) moveLamp(null);
    }, { threshold: 0.3 });
    view.observe(element);
    return () => {
      size.disconnect();
      view.disconnect();
      across.stop();
      down.stop();
      carried.current?.();
      moveLamp(null);
    };
  }, []);

  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  /** Whoever takes hold of the lamp wants it on. */
  const light = () => setBurns(true);
  const place = (event: React.PointerEvent, glide?: boolean) => {
    const box = desk.current!.getBoundingClientRect();
    go.current!(event.clientX - box.x - (drag.current?.x ?? 0), event.clientY - box.y - (drag.current?.y ?? 0), glide);
  };

  return (
    <figure className="@container min-w-0">
      <LitGroup
        {...lit}
        ref={desk}
        data-demo
        data-appearance={look ?? undefined}
        onPointerDown={(event) => {
          // Put down wherever the desk is touched. A finger that scrolls past isn't asking for that.
          if (event.pointerType === "touch" || event.button || (event.target as Element).closest("button")) return;
          light();
          place(event, true);
        }}
        onClick={(event) => {
          if (!event.detail || !matchMedia("(pointer: coarse)").matches || (event.target as Element).closest("button")) return;
          light();
          place(event as unknown as React.PointerEvent, true);
        }}
        className="bisel-theme h-[25rem] overflow-clip rounded-well border border-line bg-canvas text-body text-ink select-none @3xl:h-[32rem]"
        style={{ "--bisel-sun": sun } as React.CSSProperties}
      >
        <span aria-hidden className="absolute inset-0 -z-1" style={{ background: mat }} />
        <span aria-hidden className={cn("absolute inset-0 -z-1 transition-opacity duration-300", burns && "opacity-0")}><i className="absolute -inset-x-1/2 inset-y-0" style={daylight} /></span>

        <Lit {...lit} height={1} frame={7} picture={<ShelvesPicture className={cn("aspect-4/3 transition-[filter] duration-300", night && !burns && "brightness-55 saturate-75")} />} className="absolute start-[4%] top-3 w-46 rounded-item @3xl:top-8 @3xl:w-76" />
        <Lit {...lit} height={2} material="paper" className="absolute start-[5%] bottom-7 hidden w-52 -rotate-2 p-5 text-small @3xl:block">
          <p className="font-semibold text-ink">Cut list</p>
          <ul className="mt-1.5 text-ink-2 tabular-nums">{["4 shelves, 860", "2 sides, 1900", "1 back, 9 thick"].map((each) => <li key={each}>{each}</li>)}</ul>
        </Lit>
        <Lit {...lit} height={1} material="metal" tint="oklch(0.76 0.12 78)" className="absolute end-[4%] bottom-[6.6rem] grid h-11 w-[52%] place-items-center rounded-item @3xl:end-auto @3xl:start-[34%] @3xl:bottom-8 @3xl:h-22 @3xl:w-64">
          {[["start-2.5 top-2.5"], ["end-2.5 top-2.5"], ["start-2.5 bottom-2.5"], ["end-2.5 bottom-2.5"]].map(([className]) => <span key={className} aria-hidden className={cn("absolute size-1.5 rounded-full bg-black/45 inset-shadow-[0_1px_1px_rgb(0_0_0/0.6)]", className)} />)}
          <p className="text-title font-semibold tracking-[-0.01em] text-ink" style={engraved}>Bench 12</p>
        </Lit>
        <Tilt to="lamp" reach={lit.reach} max={9} foil="gold" foilMask={lampFoil} className="absolute start-[4%] bottom-4 aspect-5/7 w-[33%] rounded-item @max-3xl:max-w-26 @3xl:start-auto @3xl:end-[5%] @3xl:top-8 @3xl:bottom-auto @3xl:w-46 @3xl:rounded-card" picture={<LampPrint />}>
          <Dusk />
          <TiltLayer depth={16} className="absolute inset-x-0 bottom-[7%] text-center text-caption font-semibold text-[oklch(0.86_0.1_90)] @3xl:bottom-[9%] @3xl:text-body">The Lamp</TiltLayer>
        </Tilt>
        <Lit {...lit} height={0} className="absolute end-[4%] bottom-4 w-[52%] rounded-item p-2 @3xl:end-[5%] @3xl:bottom-8 @3xl:w-60 @3xl:p-3">
          <Studs count={40} reach={lit.reach} className="grid-cols-10" />
        </Lit>

        <Lit {...lit} ref={card} material={material} height={height as SurfaceProps["height"]} cast={cast} className={cn("absolute start-[17%] top-19 isolate! z-3 grid h-37 w-[76%] content-between p-5 @3xl:start-[25%] @3xl:top-28 @3xl:h-54 @3xl:w-96 @3xl:p-7", material === "paper" ? "rounded-[3px]" : "rounded-dialog")}>
          <p className="text-[2.75rem] leading-none font-semibold tracking-[-0.045em] text-ink @3xl:text-[3.5rem]">{materials.find((each) => each.value === material)!.label}</p>
          <p className="text-body text-pretty text-ink-2">{lies[height]}, with {falls[cast]}.</p>
        </Lit>

        <span ref={rod} aria-hidden className="pointer-events-none absolute start-0 top-0 z-5 -ms-[3px] h-[70rem] w-1.5 origin-top will-change-transform">
          <span className="block size-full rounded-full bg-[linear-gradient(90deg,var(--bisel-metal-low),var(--bisel-metal-high)_40%,var(--bisel-metal)_70%,var(--bisel-metal-low))]" />
        </span>
        <span aria-hidden className="absolute start-1/2 -top-4 z-5 -ms-4 raised size-8 rounded-full" />
        <button
          ref={head}
          type="button"
          role="slider"
          aria-label="Lamp"
          aria-roledescription="lamp to move"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={67}
          aria-describedby="lamp-help"
          className="absolute start-0 top-0 z-6 -ms-8 -mt-8 focus-ring size-16 cursor-grab touch-none rounded-full will-change-transform active:cursor-grabbing"
          onPointerDown={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            light();
            drag.current = { id: event.pointerId, x: event.clientX - box.x - box.width / 2, y: event.clientY - box.y - box.height / 2 };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => drag.current?.id === event.pointerId && place(event)}
          onLostPointerCapture={() => (drag.current = null)}
          onKeyDown={(event) => {
            // Home and End are the two sides, and the page keys the top and the bottom.
            const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], Home: [-99, 0], End: [99, 0], PageUp: [0, -99], PageDown: [0, 99] }[event.key];
            if (!step) return;
            event.preventDefault();
            light();
            const { offsetWidth, offsetHeight } = desk.current!;
            const far = event.shiftKey ? 120 : 24;
            go.current!(at.current!.x * offsetWidth + step[0] * far, at.current!.y * offsetHeight + step[1] * far, true);
          }}
        >
          <span aria-hidden className={cn("pointer-events-none absolute -inset-10 rounded-full transition-opacity duration-200 bg-[radial-gradient(closest-side,oklch(0.9_0.12_82/0.55),oklch(0.88_0.12_80/0.2)_45%,transparent)]", !burns && "opacity-0")} />
          <span aria-hidden className="absolute inset-1 rounded-full bg-[radial-gradient(closest-side,light-dark(white,oklch(0.5_0.006_85)),light-dark(oklch(0.93_0.008_85),oklch(0.36_0.006_85))_70%,light-dark(oklch(0.84_0.01_85),oklch(0.29_0.006_85))_96%)] shadow-[0_0_0_1px_light-dark(rgb(27_26_24/0.16),rgb(255_255_255/0.14))]" />
          <span aria-hidden className={cn("absolute inset-1 rounded-full transition-opacity duration-200 forced-colors:border-4 bg-[radial-gradient(closest-side,oklch(0.995_0.02_95),oklch(0.97_0.07_92)_55%,oklch(0.88_0.13_80)_96%)] shadow-[0_0_0_1px_oklch(0.75_0.12_70/0.5)]", !burns && "opacity-0")} />
          <span aria-hidden className="absolute inset-[33%] raised rounded-full" />
        </button>
      </LitGroup>

      <Segmented full size="sm" label="What to change" value={knob} onValueChange={setKnob} options={[...knobs.slice(0, 3), { value: "sun", label: night ? "Moon" : "Sun" }]} className="mt-3 @3xl:hidden" />
      <div className="mt-4 grid gap-x-10 gap-y-6 @max-3xl:min-h-19 @3xl:mt-6 @3xl:grid-cols-2">
        {([
          ["material", <Choice name="Material" value={material} onValueChange={setMaterial} options={materials} ground={stripes}>{(each) => <Surface material={each} height={2} className={each === "paper" ? undefined : "rounded-mark"} />}</Choice>],
          ["shadow", <Choice name="Shadow" value={cast} onValueChange={setCast} options={casts}>{(each) => <Surface cast={each} height={2} className="rounded-mark" />}</Choice>],
          ["height", <Field label="Height"><Slider max={4} value={height} onValueChange={setHeight} format={(value) => `${value}`} marks={[0, 1, 2, 3, 4]} /></Field>],
          // With the lamp on there's nothing for the sun to light. Whoever moves it wants to see it.
          ["sun", <Field label={night ? "Where the moon is" : "Where the sun is"}><Slider min={-1} max={1} step={0.05} origin={0} value={sun} onValueChange={(next) => { setSun(next); setBurns(false); }} format={(value) => (value ? `${Math.round(Math.abs(value) * 100)}% to the ${value < 0 ? "left" : "right"}` : "Overhead")} marks={[-1, 0, 1]} /></Field>],
        ] as [Knob, ReactNode][]).map(([name, control]) => <div key={name} className={cn("min-w-0", name !== knob && "@max-3xl:hidden")}>{control}</div>)}
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p id="lamp-help" className="text-small text-ink-3">Drag the lamp or press anywhere on the desk.<span className="pointer-coarse:hidden"> The arrow keys move it too.</span></p>
        <div className="flex flex-wrap gap-2">
          {phone && <Button size="sm" icon={<Smartphone aria-hidden />} onClick={() => void carryLamp().then((stop) => { carried.current = stop; if (stop) light(); })}>Carry the lamp</Button>}
          <Segmented size="sm" label="What lights the desk" value={burns ? "lamp" : "sun"} onValueChange={(next) => setBurns(next === "lamp")} options={[{ value: "lamp", label: "Lamp" }, { value: "sun", label: night ? "Moon" : "Sun" }]} />
          <Segmented size="sm" label="Time of day" value={look ?? seen} onValueChange={setLook} options={[{ value: "light", label: "Day" }, { value: "dark", label: "Night" }]} />
        </div>
      </div>
      <div className="mt-5 flex items-center gap-2">
        <code className="min-w-0 truncate font-mono text-small text-ink-2">{`<Surface material="${material}" height={${height}} cast="${cast}" />`}</code>
        <CopyButton size="sm" label="Copy the code" value={`<Surface material="${material}" height={${height}} cast="${cast}" />`} />
      </div>
    </figure>
  );
}

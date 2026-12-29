/* The choices, in the order you'd make them, and what each one adds. */
import { Button, ColorSwatches, Glide, Segmented, Slider, Swap, Ticker, cn } from "@bisel/react";
import { ShoppingBasket } from "lucide-react";
import { useId, type ReactNode } from "react";

import { colourOf, colours, cordOf, cords, DELIVERY, FREE_FROM, HEIGHTS, money, priceOf, shadeOf, shades, tall, woodOf, woods, type Lamp, type Wood, type WoodId } from "./data.js";
import { css, toneOf, WARMTH } from "./light.js";
import { silhouette } from "./shape.js";

const ShadeIcon = ({ of }: { of: Lamp["shade"] }) => <svg aria-hidden viewBox="-152 -214 304 228" className="candil-small-shade"><path d={silhouette(of)} fill="currentColor" /></svg>;

/** The same place on every line of the bill: what it is, which one, and what it adds. */
function Choice({ id, label, value, adds, children }: { id?: string; label: string; value?: string; adds?: number; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-3 text-small">
        <span className="flex min-w-0 items-baseline gap-1.5"><span id={id} className="font-medium text-ink-2">{label}</span>{value && <Swap as="span" id={value.replace(/\d+/, "")} className="text-ink-3 tabular-nums">{value}</Swap>}</span>
        {adds !== undefined && <Swap as="span" id={adds ? "adds" : "included"} className="text-end text-ink-3">{adds ? <Ticker className="font-medium text-ink">{`+${money(adds)}`}</Ticker> : "Included"}</Swap>}
      </div>
      {children}
    </div>
  );
}

function Plank({ wood }: { wood: Wood }) {
  return (
    <svg aria-hidden viewBox="0 0 96 40" preserveAspectRatio="xMidYMid slice" className="block h-9 w-full rounded-item touch:h-11">
      <path d="M0 0H96V40H0Z" fill={wood.base} />
      <g fill="none" stroke={wood.dark} strokeOpacity="0.42">
        <path d="M-4 5C24 3 60 7 100 4M-4 36C30 38 58 34 100 37M-4 10C20 8 70 12 100 9M-4 31C26 33 66 29 100 32" />
        <path d="M100 13C60 12 34 14 26 20.5S52 28.5 100 27.5M100 16C70 15.5 48 17 42 20.5S64 25 100 24.5M100 18.5C82 18.5 66 19 62 20.6S80 22.4 100 22" />
      </g>
      <path d="M0 0H96V1.5H0Z" fill={wood.light} fillOpacity="0.8" />
    </svg>
  );
}

function WoodPicker({ value, onValueChange }: { value: WoodId; onValueChange: (value: WoodId) => void }) {
  const name = useId();
  return (
    <div role="radiogroup" aria-label="Wood" className="relative isolate grid grid-cols-3 gap-2">
      <Glide watch={value} className="z-1 rounded-card bg-accent-soft shadow-[0_0_0_2px_var(--bisel-accent)]" />
      {woods.map((wood) => {
        const chosen = wood.id === value;
        return (
          <label key={wood.id} data-selected={chosen || undefined} className={cn("group/wood relative rounded-card has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-focus", !chosen && "cursor-pointer")}>
            <span aria-hidden className={cn("absolute inset-0 rounded-card lifted transition-[scale,background-color] duration-(--bisel-duration-press) ease-settle", chosen ? "not-in-data-thumb:shadow-[0_0_0_2px_var(--bisel-accent)]" : "group-hover/wood:bg-surface-2 motion-safe:group-active/wood:scale-[0.97]")} />
            <span className={cn("relative z-2 block p-1.5 transition-[scale] duration-(--bisel-duration-press) ease-settle", !chosen && "motion-safe:group-active/wood:scale-[0.97]")}>
              <Plank wood={wood} />
              <span className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2 px-1 text-small"><span className={cn("font-medium", chosen ? "text-accent-ink" : "text-ink")}>{wood.name}</span><span className="text-caption text-ink-2 tabular-nums">{wood.adds ? `+${money(wood.adds)}` : ""}</span></span>
            </span>
            <input type="radio" name={name} value={wood.id} checked={chosen} onChange={() => onValueChange(wood.id)} className="absolute inset-0 z-3 size-full cursor-[inherit] opacity-0" />
          </label>
        );
      })}
    </div>
  );
}

export type Light = { on: boolean; brightness: number; warmth: number };
export type BuilderProps = {
  lamp: Lamp;
  onLamp: (change: Partial<Lamp>) => void;
  /** While the height is in somebody's hand. */
  onMeasuring: (measuring: boolean) => void;
  light: Light;
  onLight: (change: Partial<Light>) => void;
  onAdd: () => void;
  className?: string;
};

export function Builder({ lamp, onLamp, onMeasuring, light, onLight, onAdd, className }: BuilderProps) {
  const id = useId();
  const percent = (value: number) => `${value} %`;
  return (
    <div className={cn("candil-builder", className)}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 px-5 pt-5 pb-4">
        <div>
          <h1 className="text-display font-semibold text-ink">Build your lamp</h1>
          <p className="mt-1 text-body text-ink-2">Ines Falk makes each one herself, in eleven working days. Change anything you like.</p>
        </div>
        <Choice label="Shade" value={shadeOf(lamp.shade).made} adds={shadeOf(lamp.shade).adds}>
          <Segmented full label="Shade" value={lamp.shade} onValueChange={(shade) => onLamp({ shade })} options={shades.map(({ id: value, name }) => ({ value, label: name, icon: <ShadeIcon of={value} /> }))} />
        </Choice>
        <Choice label="Colour" value={colourOf(lamp.colour).name}>
          <ColorSwatches label="Colour of the shade" value={lamp.colour} onValueChange={(colour) => onLamp({ colour })} options={colours.map(({ id: value, name, shade }) => ({ value, label: name, color: shade }))} />
        </Choice>
        <Choice label="Cord" value={cordOf(lamp.cord).name}>
          <ColorSwatches label="Colour of the cord" value={lamp.cord} onValueChange={(cord) => onLamp({ cord })} options={cords.map(({ id: value, name, colour }) => ({ value, label: name, color: colour }))} />
        </Choice>
        <Choice label="Stem" value={`Turned ${woodOf(lamp.wood).name.toLowerCase()}`} adds={woodOf(lamp.wood).adds}>
          <WoodPicker value={lamp.wood} onValueChange={(wood) => onLamp({ wood })} />
        </Choice>
        <Choice id={`${id}height`} label="Height" value={`${lamp.height} cm`} adds={tall(lamp.height)}>
          <Slider aria-labelledby={`${id}height`} min={HEIGHTS.min} max={HEIGHTS.max} value={lamp.height} format={(cm) => `${cm} cm`} onValueChange={(height) => { onMeasuring(true); onLamp({ height }); }} onValueCommit={() => onMeasuring(false)} />
        </Choice>
        <div className="grid grid-cols-2 gap-5 border-t border-line pt-3.5">
          <Choice id={`${id}bright`} label="Brightness" value={percent(light.brightness)}>
            <Slider aria-labelledby={`${id}bright`} min={10} max={100} step={5} value={light.brightness} format={percent} onValueChange={(brightness) => onLight({ brightness, on: true })} />
          </Choice>
          <Choice id={`${id}warm`} label="Warmth" value={`${light.warmth} K`}>
            <Slider aria-labelledby={`${id}warm`} min={WARMTH.min} max={WARMTH.max} step={100} value={light.warmth} format={(kelvin) => `${kelvin} K`} onValueChange={(warmth) => onLight({ warmth, on: true })} track={`linear-gradient(to right, ${[2200, 2700, 3200, 4000].map((kelvin) => css(toneOf(kelvin))).join(", ")})`} />
          </Choice>
        </div>
      </div>
      <div className="candil-till sticky bottom-0 z-10 flex items-center *:layered justify-between gap-4 border-t border-line px-5 py-3.5">
        <p className="min-w-0"><span className="sr-only">Price </span><Ticker className="text-heading font-semibold text-ink">{money(priceOf(lamp))}</Ticker><span className="block text-caption text-ink-3">Delivery {money(DELIVERY)}, free from {money(FREE_FROM)}</span></p>
        <Button variant="primary" size="lg" icon={<ShoppingBasket aria-hidden />} onClick={onAdd}>Add to basket</Button>
      </div>
    </div>
  );
}

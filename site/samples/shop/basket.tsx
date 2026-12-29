/* What you're taking: the button it goes into, the way it gets there, and the panel that shows it. */
import { Button, EmptyState, Meter, NumberStepper, Panel, Rearrange, Swap, Ticker, toast } from "@bisel/react";
import { ShoppingBasket } from "lucide-react";
import { useRef, type CSSProperties, type Ref } from "react";

import { DELIVERY, describe, FREE_FROM, keyOf, money, nameOf, priceOf, type Lamp } from "./data.js";
import { dyes, LampPicture, StillLamp, useBrowserLayout } from "./lamp.js";
import { css, toneOf } from "./light.js";

export type Line = { lamp: Lamp; count: number };
export const countOf = (lines: Line[]) => lines.reduce((sum, line) => sum + line.count, 0);
export const sumOf = (lines: Line[]) => lines.reduce((sum, line) => sum + line.count * priceOf(line.lamp), 0);
export const deliveryOf = (lines: Line[], collected = false) => (collected || sumOf(lines) >= FREE_FROM || !lines.length ? 0 : DELIVERY);
/** Each lamp's name while it goes from one view to the next. */
export const travelName = (lamp: Lamp) => `candil-${keyOf(lamp)}`;

export function BasketButton({ count, onOpen, ref }: { count: number; onOpen: () => void; ref: Ref<HTMLButtonElement> }) {
  return (
    <Button ref={ref} aria-haspopup="dialog" icon={<span data-basket className="block"><ShoppingBasket aria-hidden /></span>} onClick={onOpen}>
      <span className="flex gap-1.5"><span className="max-sm:sr-only">Basket</span><Ticker className={count ? "font-semibold text-accent-ink" : "text-ink-3"}>{count}</Ticker></span>
    </Button>
  );
}

export type Flight = { id: number; lamp: Lamp; from: DOMRect; light: { brightness: number; warmth: number; on: boolean } };
/** A copy of the lamp, on its way from the table to the basket. It goes up and over, and drops in. */
export function FlyingLamp({ flight, target, onLand }: { flight: Flight; target: () => HTMLElement | null; onLand: () => void }) {
  const across = useRef<HTMLDivElement>(null);
  const down = useRef<HTMLDivElement>(null);
  const landed = useRef(onLand);
  const { lamp, from, light } = flight;
  useBrowserLayout(() => {
    const basket = target()?.getBoundingClientRect();
    if (!basket) return landed.current();
    const x = basket.x + Math.min(26, basket.width / 2) - (from.x + from.width / 2);
    const y = basket.y + basket.height / 2 - (from.y + from.height * 0.56);
    const small = 26 / (from.height * 0.62);
    const timing = { duration: 720, fill: "both" } as const;
    across.current!.animate([{ translate: "0 0" }, { translate: `${x}px 0` }], { ...timing, easing: "cubic-bezier(0.5, 0.05, 0.4, 0.95)" });
    const fall = down.current!.animate(
      [
        { translate: "0 0", scale: 1, rotate: "0deg", opacity: 1, easing: "cubic-bezier(0.35, 0, 0.3, 1)" },
        { translate: `0 ${y - 44}px`, scale: small * 1.7, rotate: `${Math.sign(x) * 9}deg`, opacity: 1, offset: 0.7, easing: "cubic-bezier(0.5, 0, 0.9, 0.6)" },
        { translate: `0 ${y - 4}px`, scale: small, opacity: 1, offset: 0.95 },
        { translate: `0 ${y}px`, scale: small * 0.9, rotate: "0deg", opacity: 0 },
      ],
      timing,
    );
    fall.finished.then(() => {
      target()?.querySelector("[data-basket]")?.animate([{ translate: "0 0" }, { translate: "0 3px", offset: 0.3, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }, { translate: "0 0" }], 320);
      landed.current();
    }, () => {});
    return () => fall.cancel();
  }, []);
  const unit = from.width / 640;
  const level = light.on ? light.brightness / 100 : 0;
  return (
    <div ref={across} aria-hidden className="pointer-events-none fixed top-0 left-0 z-40" style={{ width: from.width, height: from.height, marginLeft: from.x, marginTop: from.y }}>
      <div ref={down} className="candil-loose relative size-full origin-[50%_56%]" style={{ ...dyes(lamp), "--u": `${unit}px`, "--middle": `${from.width / 2}px`, "--on": light.on ? 1 : 0, "--level": level, "--glow": light.on ? 0.35 + 0.65 * level : 0, "--candil-tone": css(toneOf(light.warmth)) } as CSSProperties}><LampPicture lamp={lamp} /></div>
    </div>
  );
}

/** What it all comes to, line by line. */
export function Sums({ lines, collected = false, named = false }: { lines: Line[]; collected?: boolean; /** Each lamp on a line of its own, where they aren't listed already. */ named?: boolean }) {
  const [sum, delivery] = [sumOf(lines), deliveryOf(lines, collected)];
  const rows = [
    ...(named ? lines.map(({ lamp, count }) => ({ label: `${nameOf(lamp)}${count > 1 ? ` × ${count}` : ""}`, value: money(priceOf(lamp) * count) })) : [{ label: "Lamps", value: money(sum) }]),
    { label: collected ? "Collected by you" : "Delivery", value: delivery ? money(delivery) : "Free" },
  ];
  return (
    <dl className="grid gap-1.5 text-body text-ink-2">
      {rows.map((row) => <div key={row.label} className="flex justify-between gap-4"><dt>{row.label}</dt><dd className="text-ink"><Ticker>{row.value}</Ticker></dd></div>)}
      <div className="mt-1.5 flex items-baseline justify-between gap-4 border-t border-line pt-3 text-title font-semibold text-ink"><dt>Total</dt><dd className="text-heading"><Ticker>{money(sum + delivery)}</Ticker></dd></div>
    </dl>
  );
}

export type BasketPanelProps = { open: boolean; onClose: () => void; lines: Line[]; onLines: (change: (lines: Line[]) => Line[]) => void; onPay: () => void };
export function BasketPanel({ open, onClose, lines, onLines, onPay }: BasketPanelProps) {
  const sum = sumOf(lines);
  const short = FREE_FROM - sum;
  const take = (line: Line) => {
    const place = lines.indexOf(line);
    onLines((now) => now.filter((each) => keyOf(each.lamp) !== keyOf(line.lamp)));
    toast(`${nameOf(line.lamp)} taken out`, { action: { label: "Undo", onSelect: () => onLines((now) => (now.some((each) => keyOf(each.lamp) === keyOf(line.lamp)) ? now : now.toSpliced(place, 0, line))) } });
  };
  return (
    <Panel
      dismissible
      open={open}
      onClose={onClose}
      icon={<ShoppingBasket aria-hidden />}
      title="Your basket"
      actions={lines.length > 0 && <Button variant="primary" size="lg" className="w-full" onClick={onPay}>Go to pay</Button>}
    >
      {lines.length ? (
        <>
          <div className="grid gap-2">
            <Swap id={short > 0 ? "short" : "free"} className="text-small text-ink-2">
              {short > 0 ? <p>Add <Ticker className="font-medium text-ink">{money(short)}</Ticker> more and delivery is free.</p> : <p className="font-medium text-good">Delivery is free.</p>}
            </Swap>
            <Meter label="Towards free delivery" value={Math.min(sum, FREE_FROM)} max={FREE_FROM} tone={short > 0 ? "accent" : "good"} format={money} />
          </div>
          <Rearrange as="ul" aria-label="Lamps" className="grid gap-6">
            {lines.map((line) => {
              const { lamp, count } = line;
              const set = (next: number) => onLines((now) => now.map((each) => (keyOf(each.lamp) === keyOf(lamp) ? { ...each, count: next } : each)));
              return (
                <li key={keyOf(lamp)} className="flex gap-4">
                  <StillLamp lamp={lamp} travel={travelName(lamp)} style={{ viewTransitionName: `${travelName(lamp)}-room` }} className="h-28 w-23 shrink-0 rounded-card max-[22rem]:w-16" />
                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                    <div>
                      <div className="flex items-baseline justify-between gap-3"><h3 className="min-w-0 text-body font-medium text-ink">{nameOf(lamp)}</h3><Ticker className="font-medium text-ink">{money(priceOf(lamp) * count)}</Ticker></div>
                      <p className="text-small text-ink-3">{describe(lamp)}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <NumberStepper size="sm" min={1} max={9} value={count} onValueChange={set} aria-label={`How many of ${nameOf(lamp)}`} />
                      <Button variant="ghost" size="sm" className="-me-3" aria-label={`Take out ${nameOf(lamp)}`} onClick={() => take(line)}>Take out</Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </Rearrange>
          <div className="mt-auto"><Sums lines={lines} /></div>
        </>
      ) : <EmptyState className="my-auto" icon={<ShoppingBasket aria-hidden />} title="Nothing in it yet" action={<Button onClick={onClose}>Back to the lamp</Button>}>Build a lamp, put it in, and it waits here as you made it.</EmptyState>}
    </Panel>
  );
}

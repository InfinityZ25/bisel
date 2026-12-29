/* Where, when and who: the bar over the lower edge of the map. */
import { Button, cn, Combobox, createSpring, DateInput, Field, IconButton, type LiveSpring, NumberStepper, Popover, still, Ticker } from "@bisel/react";
import { ArrowRightLeft, ChevronDown, Users } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { BICYCLE, lastDay, many, now, towns, type Party, type TownId } from "./data.js";

export type Search = { from: TownId; to: TownId; date: string; party: Party };
const options = towns.map(({ id, name, about }) => ({ value: id, label: name, detail: about }));

const people = (party: Party) => {
  const count = party.adults + party.children;
  return `${count} ${count === 1 ? "person" : "people"}${party.bicycles ? `, ${party.bicycles} ${party.bicycles === 1 ? "bicycle" : "bicycles"}` : ""}`;
};

export function SearchBar({ value, onChange, count, boats, onShow }: { value: Search; onChange: (to: Partial<Search>) => void; count: number; boats: boolean; onShow: () => void }) {
  const places = useRef<HTMLDivElement>(null);
  const cross = useCrossing(places);
  const { from, to, date, party } = value;
  const swap = () => {
    cross();
    onChange({ from: to, to: from });
  };
  return (
    <div role="search" aria-label="Find a train" className="grid gap-x-3 gap-y-3.5 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,2.5fr)_minmax(0,1fr)_minmax(0,1.05fr)_auto] lg:items-end">
      <div ref={places} className="relative grid items-end gap-x-2 gap-y-3.5 max-md:pe-14 md:col-span-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:col-span-1">
        {/* Choosing the place at the other end trades the two. */}
        <Field label="From"><Combobox size="lg" required options={options} value={from} onValueChange={(id) => id && (id === to ? swap() : onChange({ from: id as TownId }))} /></Field>
        <IconButton label="Swap the two places" variant="secondary" size="lg" onClick={swap} className="[&_svg]:transition-[rotate] max-md:absolute max-md:end-0 max-md:top-[calc(50%+0.7rem)] max-md:-translate-y-1/2 max-md:[&_svg]:rotate-90"><ArrowRightLeft aria-hidden /></IconButton>
        <Field label="To"><Combobox size="lg" required options={options} value={to} onValueChange={(id) => id && (id === from ? swap() : onChange({ to: id as TownId }))} /></Field>
      </div>
      <Field label="Day"><DateInput size="lg" required value={date} min={now.date} max={lastDay} onValueChange={(day) => day && onChange({ date: day })} /></Field>
      <div className="grid gap-1.5">
        <span className="text-small font-medium text-ink-2" id="trains-who">Who’s going</span>
        <Popover
          label="Who’s going"
          align="end"
          trigger={
            <button type="button" aria-describedby="trains-who" className="field-control flex h-control-lg w-full min-w-0 cursor-pointer items-center gap-2.5 rounded-control px-3.5 text-start">
              <Users aria-hidden className="size-4 shrink-0 text-ink-3" />
              <span className="min-w-0 flex-1 overflow-hidden whitespace-nowrap"><Ticker>{people(party)}</Ticker></span>
              <ChevronDown aria-hidden className="size-4 shrink-0 text-ink-3" />
            </button>
          }
        >
          <div className="grid gap-4">
            <Many label="Adults" hint="15 and over"><NumberStepper aria-label="Adults" min={1} max={6 - party.children} value={party.adults} onValueChange={(adults) => onChange({ party: { ...party, adults } })} /></Many>
            <Many label="Children" hint="Half fare"><NumberStepper aria-label="Children" min={0} max={Math.min(4, 6 - party.adults)} value={party.children} onValueChange={(children) => onChange({ party: { ...party, children } })} /></Many>
            <Many label="Bicycles" hint={`$${BICYCLE} each, on a hook in the last coach`}><NumberStepper aria-label="Bicycles" min={0} max={3} value={party.bicycles} onValueChange={(bicycles) => onChange({ party: { ...party, bicycles } })} /></Many>
          </div>
        </Popover>
      </div>
      <Button size="lg" variant="primary" onClick={onShow} disabled={!count} className="md:col-span-2 lg:col-span-1 lg:min-w-34"><Ticker>{count ? `See ${many(count, boats)}` : `No ${boats ? "boats" : "trains"}`}</Ticker></Button>
    </div>
  );
}

const Many = ({ label, hint, children }: { label: string; hint: ReactNode; children: ReactNode }) => (
  <div className="flex items-center gap-4"><span className="min-w-0 flex-1"><span className="block text-body font-medium text-ink">{label}</span><span className="block text-small text-ink-3">{hint}</span></span>{children}</div>
);

/**
 * The two places pass each other. Their names leave the fields, cross in the
 * middle, one over the other, and settle where the other one was. Asked again
 * on the way, they turn round from where they are.
 */
function useCrossing(root: React.RefObject<HTMLDivElement | null>) {
  const spring = useRef<LiveSpring | null>(null);
  const ghosts = useRef<HTMLElement[]>([]);
  useEffect(() => () => {
    spring.current?.stop();
    ghosts.current.forEach((ghost) => ghost.remove());
  }, []);
  return () => {
    const holder = root.current;
    const inputs = [...(holder?.querySelectorAll<HTMLInputElement>("[role=combobox]") ?? [])];
    if (!holder || inputs.length !== 2 || still()) return;
    if (ghosts.current.length) {
      // Half-way across already: the same two names, back the way they came.
      ghosts.current.reverse();
      const { value, velocity } = spring.current!;
      spring.current!.jump(1 - value);
      return spring.current!.to(1, { response: 0.42, velocity: -velocity });
    }
    const box = holder.getBoundingClientRect();
    const spots = inputs.map((input) => {
      const field = input.getBoundingClientRect();
      const look = getComputedStyle(input);
      return { x: field.left - box.left + parseFloat(look.paddingInlineStart), y: field.top - box.top + field.height / 2, font: look.font };
    });
    const across = Math.abs(spots[1].x - spots[0].x) > Math.abs(spots[1].y - spots[0].y);
    // Each starts where it is and goes to the other field.
    ghosts.current = inputs.map((input, index) => {
      const ghost = document.createElement("span");
      ghost.textContent = input.value;
      ghost.ariaHidden = "true";
      ghost.className = "pointer-events-none absolute start-0 top-0 z-1 whitespace-nowrap text-ink";
      ghost.style.font = spots[index].font;
      holder.append(ghost);
      return ghost;
    }).reverse();
    holder.toggleAttribute("data-crossing", true);
    // ghosts[0] is on its way into the first field, ghosts[1] into the second.
    const draw = (t: number) => {
      ghosts.current.forEach((ghost, index) => {
        const [a, b] = [spots[1 - index], spots[index]];
        const bow = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * (index ? 1 : -1) * (across ? 13 : 38);
        const x = a.x + (b.x - a.x) * t + (across ? 0 : Math.max(0, bow * 2));
        ghost.style.translate = `${x}px calc(${a.y + (b.y - a.y) * t + (across ? bow : 0)}px - 50%)`;
      });
    };
    spring.current = createSpring(0, (t, speed) => {
      draw(t);
      if (t !== 1 || speed !== 0) return;
      ghosts.current.forEach((ghost) => ghost.remove());
      ghosts.current = [];
      holder.removeAttribute("data-crossing");
    }, 0.002);
    draw(0);
    spring.current.to(1, { response: 0.46 });
  };
}

export const crossing = cn("[&_[data-crossing]_input]:text-transparent");

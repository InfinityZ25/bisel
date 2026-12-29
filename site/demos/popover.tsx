import { Button, Field, Popover, Select, Swap, Switch } from "@bisel/react";
import { Check, ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { useState } from "react";

/** A few fields that belong to a button. The page stays usable behind it; Escape gives the focus back. */
export function Options() {
  return (
    <Popover label="View options" trigger={<Button icon={<SlidersHorizontal aria-hidden />}>View</Button>}>
      {({ close }) => (
        <div className="grid gap-4">
          <Field label="Order by"><Select defaultValue="due"><option value="due">Promised date</option><option value="price">Price</option></Select></Field>
          <Switch end label="Show delivered" />
          <Button size="sm" onClick={close} className="justify-self-end">Done</Button>
        </div>
      )}
    </Popover>
  );
}

const choices = {
  Timber: ["Alder", "Ash", "Oak", "Walnut"],
  Finish: ["Oil", "Lacquer"],
  Legs: ["Turned", "Tapered", "Square"],
};
type Part = keyof typeof choices;
const row = "press-wide flex h-control-md w-full cursor-pointer items-center gap-2 rounded-control px-2.5 text-start hover:bg-surface-3 focus-ring-inset";

/** It fits itself to what it holds. Go into a part and back: the panel takes the height of each, and stays inside the window. */
export function Pages() {
  const [chosen, setChosen] = useState<Record<Part, string>>({ Timber: "Oak", Finish: "Oil", Legs: "Tapered" });
  const [part, setPart] = useState<Part | null>(null);
  const [last, setLast] = useState<Part>("Timber");
  const go = (to: Part | null) => {
    if (part) setLast(part);
    setPart(to);
  };
  return (
    <Popover label="The table" className="w-60 p-1.5" trigger={<Button>The table</Button>} onOpenChange={(open) => open && setPart(null)}>
      <Swap id={part ?? "all"} direction={part ? 1 : -1}>
        {part ? (
          <>
            <button type="button" autoFocus className={`${row} font-medium`} onClick={() => go(null)}><ChevronLeft aria-hidden className="size-4 text-ink-3 rtl:-scale-x-100" />{part}</button>
            <div role="group" aria-label={part}>
              {choices[part].map((choice) => (
                <button key={choice} type="button" aria-pressed={chosen[part] === choice} className={row} onClick={() => setChosen({ ...chosen, [part]: choice })}>
                  <Check aria-hidden className={chosen[part] === choice ? "icon-strong size-4 text-accent" : "size-4 opacity-0"} />
                  {choice}
                </button>
              ))}
            </div>
          </>
        ) : (
          (Object.keys(choices) as Part[]).map((each) => (
            <button key={each} type="button" autoFocus={each === last} className={row} onClick={() => go(each)}>
              <span className="flex-1">{each}</span>
              <span className="text-ink-3">{chosen[each]}</span>
              <ChevronRight aria-hidden className="size-4 text-ink-3 rtl:-scale-x-100" />
            </button>
          ))
        )}
      </Swap>
    </Popover>
  );
}

/** On any side of its button, and it grows from there. Where there's no room it goes to the other side. */
export function Sides() {
  return (
    <>
      {(["left", "top", "bottom", "right"] as const).map((side) => (
        <Popover key={side} side={side} align="center" label={`Opens at the ${side}`} className="w-48" trigger={<Button className="capitalize">{side}</Button>}>
          <p className="font-semibold">Oak bookcase</p>
          <p className="text-ink-2">950 by 2200 mm, five shelves.</p>
        </Popover>
      ))}
    </>
  );
}

import { Button, Glide, IconButton, Rearrange, Segmented, cn } from "@bisel/react";
import { Plus, X } from "lucide-react";
import { useState } from "react";

type Piece = { id: number; name: string; price: number };
const start: Piece[] = [{ id: 1, name: "Oak bookcase", price: 3900 }, { id: 2, name: "Alder table", price: 2480 }, { id: 3, name: "Window seat", price: 1900 }, { id: 4, name: "Writing desk", price: 3150 }, { id: 5, name: "School stool", price: 180 }];
const more = ["Step ladder", "Plate rack", "Coat stand", "Toy chest"];

/** Sorted, added to or taken from, each thing goes to its new place, and turns round if you change your mind. Give the children keys; there's nothing else to do. */
export function Basic() {
  const [pieces, setPieces] = useState(start);
  const [sort, setSort] = useState("name");
  const shown = pieces.toSorted((a, b) => (sort === "name" ? a.name.localeCompare(b.name) : b.price - a.price));
  return (
    <div className="grid w-full max-w-lg gap-4">
      <div className="flex justify-between gap-3">
        <Segmented size="sm" label="Order" value={sort} onValueChange={setSort} options={[{ value: "name", label: "By name" }, { value: "price", label: "By price" }]} />
        <Button size="sm" icon={<Plus aria-hidden />} disabled={pieces.length > 8} onClick={() => setPieces((now) => [...now, { id: Math.max(0, ...now.map((piece) => piece.id)) + 1, name: more[now.length % more.length], price: 300 + now.length * 370 }])}>Add one</Button>
      </div>
      <Rearrange as="ul" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {shown.map((piece) => (
          <li key={piece.id} className="rounded-card p-3 lifted">
            <div className="flex items-start justify-between gap-1">
              <span className="text-body font-medium text-ink">{piece.name}</span>
              <IconButton size="sm" tip={false} label={`Remove ${piece.name}`} className="-me-1.5 -mt-1.5" onClick={() => setPieces((now) => now.filter((each) => each !== piece))}><X aria-hidden /></IconButton>
            </div>
            <span className="text-small text-ink-3 tabular-nums">${piece.price.toLocaleString("en-US")}</span>
          </li>
        ))}
      </Rearrange>
    </div>
  );
}

const chapters = ["Timber", "Joints", "Glue", "Finish", "Hardware"];

/** Glide is the sliding selection on its own, for a group you draw yourself. It finds the selected one and goes there. */
export function Selection() {
  const [at, setAt] = useState("Joints");
  return (
    <div role="radiogroup" aria-label="Chapter" className="relative isolate grid w-56">
      <Glide watch={at} className="-z-1 rounded-item bg-accent-soft" />
      {chapters.map((chapter) => (
        <button key={chapter} type="button" role="radio" aria-checked={chapter === at} onClick={() => setAt(chapter)} className={cn("focus-ring-inset cursor-pointer rounded-item px-3 py-2 text-start text-body transition-colors", chapter === at ? "font-medium text-accent-ink" : "text-ink-2 hover:text-ink")}>{chapter}</button>
      ))}
    </div>
  );
}

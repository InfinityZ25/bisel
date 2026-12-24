import { Badge, SortableList, Ticker } from "bisel";
import { useState } from "react";

type Job = { id: string; piece: string; client: string; hours: number; late?: boolean; note?: string };

const jobs: Job[] = [
  { id: "0141", piece: "Oak bookcase", client: "Harbour School", hours: 54, late: true },
  { id: "0140", piece: "Walnut writing desk", client: "Idris Kane", hours: 42, note: "Wait for the brass pulls before cutting the drawer fronts." },
  { id: "0142", piece: "Alder dining table", client: "Pilar Soto", hours: 31 },
  { id: "0145", piece: "Window seat", client: "Noémie Laurent", hours: 18 },
  { id: "0138", piece: "Ash bench", client: "Café Tramuntana", hours: 12 },
];

/** Take a row by its handle and the others make way. Throw it and it lands at your speed. Escape puts it back. With the handle focused, Space picks up and the arrows move. */
export function Jobs() {
  const [order, setOrder] = useState(jobs);
  return (
    <SortableList
      className="w-full max-w-md"
      label="Jobs, in the order they'll be done"
      items={order}
      itemName={(job) => job.piece}
      onReorder={setOrder}
      renderItem={(job, place) => (
        <div className="flex items-baseline gap-3">
          <Ticker className="w-4 justify-end text-small text-ink-3">{place + 1}</Ticker>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-body font-medium text-ink"><span className="truncate">{job.piece}</span>{job.late && <Badge size="sm" tone="bad">Late</Badge>}</p>
            <p className="text-small text-ink-3">{job.note ?? job.client}</p>
          </div>
          <span className="shrink-0 text-small text-ink-3 tabular-nums">{job.hours} h</span>
        </div>
      )}
    />
  );
}

const steps = ["Choose the boards", "Cut to length", "Plane", "Cut the joints", "Dry fit", "Glue up", "Sand", "Oil", "Second coat", "Fit the hardware"].map((name) => ({ id: name, name }));

/** No handle: the whole row is one. On a touch screen a finger that moves scrolls the list, and one that rests picks the row up. Held near an edge, the list goes by. */
export function WholeRow() {
  const [order, setOrder] = useState(steps);
  return (
    <div className="well w-full max-w-sm overflow-hidden">
      <div className="h-72 overflow-y-auto overscroll-y-contain p-[9px] fade-y [scrollbar-width:none]">
        <SortableList handle={false} label="Steps" items={order} itemName={(step) => step.name} onReorder={setOrder} renderItem={(step) => <span className="text-body font-medium text-ink">{step.name}</span>} />
      </div>
    </div>
  );
}

const boards = [
  { id: "alder", name: "Alder", ink: "#c99a6b" },
  { id: "ash", name: "Ash", ink: "#d9c3a0" },
  { id: "oak", name: "Oak", ink: "#b98a52" },
  { id: "walnut", name: "Walnut", ink: "#6b4a35" },
  { id: "cherry", name: "Cherry", ink: "#a85f3d" },
  { id: "maple", name: "Maple", ink: "#e3cda6" },
  { id: "beech", name: "Beech", ink: "#d1a37a" },
  { id: "elm", name: "Elm", ink: "#94704b" },
];

/** A grid of things of one size. It wraps, and so does the way through it. */
export function Grid() {
  const [order, setOrder] = useState(boards);
  return (
    <SortableList
      className="w-full max-w-lg"
      layout="grid"
      label="Timbers, best first"
      items={order}
      itemName={(board) => board.name}
      onReorder={setOrder}
      itemClassName="p-1.5"
      renderItem={(board) => (
        <>
          <div className="h-16 rounded-item" style={{ backgroundColor: board.ink }} />
          <p className="px-1.5 pt-1.5 pb-0.5 text-small font-medium text-ink">{board.name}</p>
        </>
      )}
    />
  );
}

/** A strip goes along instead of down, with things as wide as they need to be. */
export function Strip() {
  const [order, setOrder] = useState(steps);
  return <SortableList className="w-full max-w-md" layout="strip" label="Steps" items={order} itemName={(step) => step.name} onReorder={setOrder} itemClassName="rounded-control px-4 py-2" renderItem={(step) => <span className="text-small font-medium whitespace-nowrap text-ink">{step.name}</span>} />;
}

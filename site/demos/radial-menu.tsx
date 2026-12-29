import { Button, IconButton, RadialMenu, cn, type RadialMenuItem } from "@bisel/react";
import { Archive, Camera, Copy, Hammer, Heart, Mic, PencilLine, Plus, Ruler, Send, Star, Trash2, Truck, Undo2 } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";

import { ChairPicture, ShelvesPicture, TablePicture, WindowPicture } from "../parts/pictures.js";

const pieces = [
  { name: "Alder table", picture: TablePicture },
  { name: "Oak bookcase", picture: ShelvesPicture },
  { name: "Ash chair", picture: ChairPicture },
  { name: "Window seat", picture: WindowPicture },
];

/** Press a picture and hold, slide to an action and let go. Each is the same way wherever you press, so with a mouse a flick is soon enough. A finger that doesn’t wait scrolls the page. Move has a second ring behind it: go on outwards. */
export function OnAPicture() {
  const [gone, setGone] = useState<string[]>([]);
  const [marked, setMarked] = useState<string[]>(["Oak bookcase"]);
  const [said, setSaid] = useState("");
  const actions = (name: string): RadialMenuItem[] => [
    { label: "Copy", icon: <Copy aria-hidden />, onSelect: () => setSaid(`${name} copied`) },
    {
      label: "Move",
      icon: <Archive aria-hidden />,
      items: [
        { label: "Workshop", icon: <Hammer aria-hidden />, onSelect: () => setSaid(`${name} is in the workshop`) },
        { label: "Van", icon: <Truck aria-hidden />, onSelect: () => setSaid(`${name} is on the van`) },
        { label: "Drawings", icon: <Ruler aria-hidden />, onSelect: () => setSaid(`${name} is with the drawings`) },
      ],
    },
    { label: marked.includes(name) ? "Unmark" : "Mark", icon: <Star aria-hidden fill={marked.includes(name) ? "currentColor" : "none"} />, onSelect: () => setMarked(marked.includes(name) ? marked.filter((each) => each !== name) : [...marked, name]) },
    { label: "Send", icon: <Send aria-hidden />, onSelect: () => setSaid(`${name} sent to Pilar`) },
    { label: "Throw away", icon: <Trash2 aria-hidden />, tone: "bad", onSelect: () => { setGone([...gone, name]); setSaid(`${name} thrown away`); } },
  ];
  return (
    <div className="grid w-full max-w-xl gap-4">
      <ul className="grid grid-cols-2 gap-3 sm:gap-4">
        {pieces.filter(({ name }) => !gone.includes(name)).map(({ name, picture: Picture }) => (
          <li key={name}>
            <RadialMenu label={name} items={actions(name)}>
              <button type="button" className="focus-ring press-wide block w-full cursor-pointer rounded-card text-start">
                <span className="relative block aspect-[4/3] overflow-hidden rounded-card">
                  <Picture className="size-full" />
                  {marked.includes(name) && <Star aria-label="Marked" fill="currentColor" className="absolute end-2.5 top-2.5 size-5 text-on-accent drop-shadow" />}
                </span>
                <span className="mt-2 block text-small font-medium text-ink">{name}</span>
              </button>
            </RadialMenu>
          </li>
        ))}
      </ul>
      <div className="flex min-h-control-md items-center justify-between gap-3 text-small text-ink-3">
        <span role="status">{said || "Press and hold a picture"}</span>
        {gone.length > 0 && <Button size="sm" icon={<Undo2 aria-hidden />} onClick={() => { setGone([]); setSaid(""); }}>Bring back</Button>}
      </div>
    </div>
  );
}

/* What there is to put down, seen from above. */
const plans: Record<string, { size: string; drawn: ReactNode }> = {
  Shelf: { size: "w-20", drawn: <><rect x="1" y="1" width="78" height="18" rx="2" /><path d="M27 1v18M53 1v18" /></> },
  Table: { size: "w-20", drawn: <><rect x="1" y="1" width="78" height="46" rx="8" /><path d="M14 16h30M22 32h40" /></> },
  Chair: { size: "w-7", drawn: <><rect x="3" y="7" width="22" height="20" rx="5" /><path d="M2 8c5-7 19-7 24 0" /></> },
  Lamp: { size: "w-8", drawn: <><circle cx="16" cy="16" r="15" strokeDasharray="3 3.7" /><circle cx="16" cy="16" r="5" /></> },
  Rug: { size: "w-32", drawn: <><rect x="1" y="1" width="126" height="78" rx="4" /><rect x="8" y="8" width="112" height="64" rx="2" strokeDasharray="5 5" /></> },
};
const boxes: Record<string, string> = { Shelf: "0 0 80 20", Table: "0 0 80 48", Chair: "0 0 28 28", Lamp: "0 0 32 32", Rug: "0 0 128 80" };
const Plan = ({ of, className = "fill-none" }: { of: string; className?: string }) => <svg aria-hidden viewBox={boxes[of]} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className={cn("[&_*]:[vector-effect:non-scaling-stroke]", className)}>{plans[of].drawn}</svg>;

/** On a drawing there’s nothing to scroll, so a finger can flick too. Flick up for a chair: it stands where you pressed, and the ring never had to open. */
export function OnAPlan() {
  const [placed, setPlaced] = useState([{ kind: "Rug", x: 58, y: 54 }, { kind: "Table", x: 58, y: 54 }, { kind: "Chair", x: 58, y: 31 }, { kind: "Shelf", x: 20, y: 12 }, { kind: "Lamp", x: 88, y: 18 }]);
  const spot = useRef({ x: 50, y: 50 });
  return (
    <div className="grid w-full max-w-xl gap-4">
      <RadialMenu
        label="Put down"
        scrolls={false}
        items={Object.keys(plans).map((kind) => ({ label: kind, icon: <Plan of={kind} />, onSelect: () => setPlaced([...placed, { kind, ...spot.current }]) }))}
      >
        <button
          type="button"
          aria-label="The room"
          className="focus-ring relative block aspect-[4/3] w-full cursor-crosshair overflow-hidden rounded-card border-2 border-ink-3 bg-surface bg-[radial-gradient(var(--bisel-line-strong)_1px,transparent_1px)] bg-size-[20px_20px] sm:aspect-[2/1]"
          onPointerDown={({ currentTarget, clientX, clientY }) => {
            const box = currentTarget.getBoundingClientRect();
            spot.current = { x: ((clientX - box.x) / box.width) * 100, y: ((clientY - box.y) / box.height) * 100 };
          }}
        >
          {placed.map(({ kind, x, y }, index) => (
            <span key={index} className="absolute -translate-1/2 text-ink-2 transition-[scale,opacity] duration-spring-fast ease-lively starting:scale-50 starting:opacity-0" style={{ left: `${x}%`, top: `${y}%`, zIndex: kind === "Rug" ? 0 : 1 }}>
              <Plan of={kind} className={cn(plans[kind].size, kind === "Rug" ? "fill-accent-soft" : "fill-surface")} />
            </span>
          ))}
        </button>
      </RadialMenu>
      <div className="flex min-h-control-md items-center justify-between gap-3 text-small text-ink-3">
        <span role="status">{placed.length === 1 ? "One thing in the room" : `${placed.length} things in the room`}</span>
        <Button size="sm" icon={<Undo2 aria-hidden />} disabled={!placed.length} onClick={() => setPlaced(placed.slice(0, -1))}>Take back</Button>
      </div>
    </div>
  );
}

/** From a button of its own it opens at once, and a click leaves it open. It's at the edge here, so it turns to where there’s room. */
export function FromAButton() {
  const [added, setAdded] = useState("Nothing added yet");
  return (
    <div className="flex w-full max-w-xl items-center justify-between gap-4">
      <span role="status" className="text-small text-ink-3">{added}</span>
      <RadialMenu
        label="Add to the job"
        opens="press"
        items={[
          { label: "Photo", icon: <Camera aria-hidden />, onSelect: () => setAdded("A photo added") },
          { label: "Note", icon: <PencilLine aria-hidden />, onSelect: () => setAdded("A note added") },
          { label: "Voice", icon: <Mic aria-hidden />, onSelect: () => setAdded("A recording added") },
          { label: "Thanks", icon: <Heart aria-hidden />, onSelect: () => setAdded("Thanks passed on") },
        ]}
      >
        <IconButton size="lg" variant="primary" label="Add"><Plus aria-hidden /></IconButton>
      </RadialMenu>
    </div>
  );
}

import { TabBar, type Place } from "@bisel/react";
import { CalendarDays, Camera, Home, Map, MessageCircle, Plus, Search, Settings2, Star, Trees, UserRound } from "lucide-react";
import { useState, type ReactNode } from "react";

const places: Place[] = [
  { id: "today", label: "Today", icon: <Home /> },
  { id: "walks", label: "Walks", icon: <Map /> },
  { id: "talk", label: "Talk", icon: <MessageCircle />, badge: 3 },
  { id: "you", label: "You", icon: <UserRound /> },
];

/** What a page of an app looks like, for something to scroll and to stand over. */
function Phone({ children, rows = 9 }: { children: ReactNode; rows?: number }) {
  const walks = ["Over the ridge", "Round the two lakes", "The old quarry path", "Down to the ferry", "Through the beeches", "Along the sea wall", "Up to the beacon", "The mill and back", "Four bridges"];
  return (
    <div className="relative h-120 w-full max-w-90 overflow-hidden rounded-[2.25rem] bg-canvas shadow-float ring-6 ring-ink/85">
      <div tabIndex={0} role="group" aria-label="Walks near you" className="focus-ring-inset h-full overflow-y-auto overscroll-contain px-4 pt-7 pb-28 [scrollbar-width:none]">
        <p className="mb-4 px-1 text-heading font-medium">Walks near you</p>
        <ul className="grid gap-3">
          {walks.slice(0, rows).map((name, index) => (
            <li key={name} className="rounded-card bg-surface p-2 shadow-card">
              <svg aria-hidden viewBox="0 0 300 96" preserveAspectRatio="none" className="h-24 w-full rounded-item">
                <path d="M0 0h300v96H0z" fill={`oklch(from var(--bisel-lamp-accent) l c calc(h + ${index * 47}))`} opacity=".55" />
                <path d={`M0 ${64 - (index % 3) * 9}C60 ${30 + (index % 4) * 9} 110 ${70 - (index % 2) * 22} 170 52S260 ${38 + (index % 3) * 8} 300 ${58 - (index % 2) * 12}V96H0Z`} fill={`oklch(from var(--bisel-accent) l c calc(h + ${index * 47}))`} opacity=".8" />
                <path d={`M0 ${84 - (index % 2) * 7}C80 ${66 + (index % 3) * 6} 150 92 210 76S280 70 300 80V96H0Z`} fill={`oklch(from var(--bisel-accent-edge) l c calc(h + ${index * 47}))`} />
              </svg>
              <p className="flex justify-between px-1.5 pt-2 pb-1 text-small"><span className="font-medium">{name}</span><span className="text-ink-2 tabular-nums">{4 + ((index * 7) % 11)} km</span></p>
            </li>
          ))}
        </ul>
      </div>
      {children}
    </div>
  );
}

/** A lamp runs in a groove along the foot of the bar and shines up onto the one you’re in. */
export function Lamp() {
  return <Phone><TabBar contained label="Walks app, with a lamp" places={places} defaultValue="today" /></Phone>;
}

/** Glass above the page. The selection is a drop: it’s pulled out as it travels, and the colours turn exactly at its edge. Slide a finger along it. Read down the page and it goes, and at the first scroll back it’s there. */
export function Float() {
  return <Phone><TabBar contained hides variant="float" label="Walks app, floating" places={places} defaultValue="walks" /></Phone>;
}

/** The bar is cut, and the cut goes wherever you go. It has something to do in the middle, which steps aside. */
export function Notch() {
  const [count, setCount] = useState(0);
  return <Phone rows={4 + count}><TabBar contained variant="notch" icons="draw" label="Walks app, cut" places={places} defaultValue="talk" action={{ label: "New walk", icon: <Plus />, onSelect: () => setCount((now) => (now + 1) % 6) }} /></Phone>;
}

/** Printed keys on solid blocks. The one you’re in stays down. */
export function Blocks() {
  return <Phone><TabBar contained variant="blocks" label="Walks app, printed" places={places} defaultValue="walks" className="bottom-4 px-1.5" /></Phone>;
}

/** Five of them, with words as long as they come. Where they don’t fit, only the place you’re in says its own. */
export function LongWords() {
  const lugares: Place[] = [
    { id: "inicio", label: "Inicio", icon: <Home /> },
    { id: "excursiones", label: "Excursiones", icon: <Trees /> },
    { id: "calendario", label: "Calendario", icon: <CalendarDays />, badge: true },
    { id: "fotografias", label: "Fotografías", icon: <Camera /> },
    { id: "configuracion", label: "Configuración", icon: <Settings2 /> },
  ];
  return (
    <div className="grid w-full gap-8" lang="es">
      {(["bar", "float", "notch", "blocks"] as const).map((variant) => <div key={variant} className="relative h-24 w-full max-w-110 justify-self-center"><TabBar contained variant={variant} label={`Aplicación, ${variant}`} places={lugares} defaultValue="excursiones" /></div>)}
    </div>
  );
}

/** On a wide screen it’s the same bar, gathered in the middle. */
export function Wide() {
  const [at, setAt] = useState("search");
  return <div className="relative h-64 w-full overflow-clip rounded-card bg-well"><TabBar contained label="Library" places={[{ id: "search", label: "Search", icon: <Search /> }, { id: "saved", label: "Saved", icon: <Star /> }, ...places.slice(1)]} value={at} onValueChange={setAt} /></div>;
}

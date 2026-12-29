import { Avatar, BiselProvider, Places, Rail, type Place } from "@bisel/react";
import { Archive, BellRing, CalendarDays, Camera, Compass, Footprints, Map, MessageCircle, Mountain, Settings2, Tent, TreePine } from "lucide-react";
import { useState, type ReactNode } from "react";

const places: Place[] = [
  { id: "today", label: "Today", icon: <Compass /> },
  { id: "talk", label: "Talk", icon: <MessageCircle />, badge: 3 },
  { id: "walks", label: "Walks", icon: <Footprints />, group: "Outside" },
  { id: "peaks", label: "Peaks", icon: <Mountain />, group: "Outside" },
  { id: "camps", label: "Camps", icon: <Tent />, group: "Outside", badge: true },
  { id: "woods", label: "Woods", icon: <TreePine />, group: "Outside" },
  { id: "photos", label: "Photographs", icon: <Camera />, group: "Kept" },
  { id: "maps", label: "Maps", icon: <Map />, group: "Kept" },
  { id: "archive", label: "Everything older than a year", icon: <Archive />, group: "Kept" },
];
const nameOf = (id: string) => places.find((place) => place.id === id)?.label;

const Mark = () => (
  <svg aria-hidden viewBox="0 0 28 28" className="size-7">
    <rect width="28" height="28" rx="8" fill="var(--bisel-inverse)" />
    <path d="M4.5 21 11 9.5l4 6.5 2.5-3.5 6 8.5z" fill="var(--bisel-lamp-accent)" />
  </svg>
);

function Page({ title, children }: { title?: string; children?: ReactNode }) {
  return (
    <div tabIndex={0} role="group" aria-label={`${title}, the page`} className="focus-ring-inset min-w-0 flex-1 overflow-y-auto p-6 max-sm:px-4">
      <p className="mb-4 text-heading font-medium">{title}</p>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
        {Array.from({ length: 8 }, (_, index) => (
          <svg key={index} aria-hidden viewBox="0 0 160 110" preserveAspectRatio="none" className="h-26 w-full rounded-card shadow-card">
            <path d="M0 0h160v110H0z" fill={`oklch(from var(--bisel-lamp-accent) l c calc(h + ${index * 41}))`} opacity=".55" />
            <path d={`M0 ${70 - (index % 3) * 12}C40 ${40 + (index % 4) * 8} 70 84 100 58S140 48 160 ${62 - (index % 2) * 14}V110H0Z`} fill={`oklch(from var(--bisel-accent) l c calc(h + ${index * 41}))`} opacity=".8" />
            <path d={`M0 ${94 - (index % 2) * 9}C50 72 90 100 160 ${86 - (index % 3) * 6}V110H0Z`} fill={`oklch(from var(--bisel-accent-edge) l c calc(h + ${index * 41}))`} />
          </svg>
        ))}
      </div>
      {children}
    </div>
  );
}

/** Go into it, and the icons open into words over the page. The button at its foot keeps it open, and then the page makes room. Fold a group away and what shows where you are goes with it. */
export function Side() {
  const [at, setAt] = useState("walks");
  return (
    <div className="flex h-136 w-full overflow-clip rounded-card bg-canvas shadow-card">
      <Rail label="Walks app" folds places={places} value={at} onValueChange={setAt} header={<><Mark /><span className="text-title font-medium">Ridgeway</span></>} footer={<><Avatar name="Ada Moss" size="sm" /><span className="font-medium">Ada Moss</span></>} />
      <Page title={nameOf(at)} />
    </div>
  );
}

/** Only its button opens this one. Shut, each icon says its name. */
export function ByButton() {
  return (
    <div className="flex h-104 w-full overflow-clip rounded-card bg-canvas shadow-card">
      <Rail label="Library" opens="button" places={places.slice(0, 6)} defaultValue="today" />
      <Page title="Today" />
    </div>
  );
}

/** One list. With room for it it’s a rail, and without it a tab bar: what doesn’t fit there is behind the last one. Make the window narrow, or take this by its corner. */
export function Either() {
  const [at, setAt] = useState("today");
  return (
    <div className="h-120 w-full max-w-full min-w-72 resize-x overflow-hidden rounded-card bg-canvas shadow-card">
      <Places label="Walks app, by its width" places={places} value={at} onValueChange={setAt} bar={{ variant: "float" }}><Page title={nameOf(at)}><div className="h-20" /></Page></Places>
    </div>
  );
}

/** Words as long as they come, and nowhere to put them all. */
export function LongWords() {
  return (
    <div className="flex h-96 w-full overflow-clip rounded-card bg-canvas shadow-card" lang="es">
      <BiselProvider locale="es">
        <Rail
          label="Aplicación"
          defaultOpen
          folds
          defaultFolded={["Administración y mantenimiento"]}
          defaultValue="avisos"
          places={[
            { id: "calendario", label: "Calendario de excursiones", icon: <CalendarDays /> },
            { id: "avisos", label: "Avisos y recordatorios pendientes", icon: <BellRing />, badge: 128 },
            { id: "fotografias", label: "Fotografías", icon: <Camera />, group: "Recuerdos" },
            { id: "configuracion", label: "Configuración", icon: <Settings2 />, group: "Administración y mantenimiento" },
          ]}
        />
      </BiselProvider>
      <Page title="Avisos" />
    </div>
  );
}

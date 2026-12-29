import { Dock, DockTile, type DockItem } from "@bisel/react";
import { Camera, CloudSun, Compass, Folder, Images, Lightbulb, Mail, MapPinned, MessageCircle, Mic, Music, NotebookPen, Palette, Scissors, Settings2, Sprout, SquareTerminal, Telescope, Trash2, Wallet } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

/** Something worth looking at through glass: a coast at the hour the theme's own colours are in the sky. */
function Coast({ children, className = "h-96" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`relative w-full overflow-clip rounded-card ${className}`}>
      <svg aria-hidden viewBox="0 0 800 400" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id="coast-sky" x2="0" y2="1">
            <stop stopColor="light-dark(color-mix(in oklab, var(--bisel-lamp-accent) 78%, white), color-mix(in oklab, var(--bisel-lamp-accent) 22%, var(--bisel-canvas)))" />
            <stop offset=".5" stopColor="light-dark(color-mix(in oklab, var(--bisel-lamp-highlight) 42%, white), color-mix(in oklab, var(--bisel-lamp-highlight) 40%, var(--bisel-canvas)))" />
            <stop offset=".72" stopColor="light-dark(color-mix(in oklab, var(--bisel-lamp-third) 52%, white), color-mix(in oklab, var(--bisel-lamp-third) 72%, var(--bisel-canvas)))" />
          </linearGradient>
        </defs>
        <rect width="800" height="400" fill="url(#coast-sky)" />
        <circle cx="560" cy="226" r="40" fill="color-mix(in oklab, var(--bisel-lamp-third) 14%, white)" />
        {[["M0 262C90 226 150 214 232 236S372 284 470 250 640 196 800 240V400H0Z", 52], ["M0 304C120 262 214 288 318 300S520 268 612 282 742 312 800 292V400H0Z", 28], ["M0 338C80 322 190 336 300 344S560 318 800 350V400H0Z", 6]].map(([d, far]) => <path key={far} d={String(d)} fill={`color-mix(in oklab, color-mix(in oklab, var(--bisel-lamp-highlight) 70%, light-dark(white, var(--bisel-canvas))) ${far}%, var(--bisel-accent-edge))`} />)}
      </svg>
      {children}
    </div>
  );
}

/** A face that tells the time. */
function Clock() {
  const hands = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const tell = () => {
      const now = new Date();
      const [hour, minute] = hands.current!.querySelectorAll("g");
      hour.style.transform = `rotate(${(now.getHours() % 12) * 30 + now.getMinutes() / 2}deg)`;
      minute.style.transform = `rotate(${now.getMinutes() * 6}deg)`;
    };
    tell();
    const timer = setInterval(tell, 20_000);
    return () => clearInterval(timer);
  }, []);
  return (
    <DockTile paint="ink">
      <svg ref={hands} viewBox="-50 -50 100 100" style={{ width: "100%", height: "100%", filter: "none" }} fill="none" strokeLinecap="round">
        <circle r="38" fill="var(--bisel-grip-ring)" />
        <circle r="38" fill="white" />
        {Array.from({ length: 12 }, (_, index) => <path key={index} d="M0-33v3" stroke="black" strokeWidth={index % 3 ? 1.6 : 3} transform={`rotate(${index * 30})`} />)}
        <g><path d="M0 4V-18" stroke="black" strokeWidth="4.5" /></g>
        <g><path d="M0 6V-27" stroke="black" strokeWidth="3" /></g>
        <circle r="3.4" fill="var(--bisel-lamp-highlight)" />
      </svg>
    </DockTile>
  );
}

const Day = () => (
  <DockTile paint="paper">
    <svg viewBox="0 0 48 48" style={{ width: "100%", height: "100%" }}>
      <path d="M0 0h48v14H0z" fill="var(--bisel-accent)" />
      <text x="24" y="37" textAnchor="middle" fontSize="23" fontWeight="500" fill="black" letterSpacing="-1">24</text>
    </svg>
  </DockTile>
);

const apps: DockItem[] = [
  { id: "places", label: "Places", icon: <DockTile turn={0}><Compass /></DockTile>, open: true },
  { id: "post", label: "Post", icon: <DockTile turn={-28}><Mail /></DockTile>, open: true, badge: 3 },
  { id: "talk", label: "Talk", icon: <DockTile turn={150}><MessageCircle /></DockTile> },
  { id: "day", label: "Calendar", icon: <Day /> },
  { id: "clock", label: "Clock", icon: <Clock /> },
  { id: "pictures", label: "Pictures", icon: <DockTile turn={100}><Images /></DockTile>, open: true },
  { id: "songs", label: "Songs", icon: <DockTile turn={200}><Music /></DockTile> },
  { id: "notes", label: "Notes", icon: <DockTile paint="paper"><NotebookPen /></DockTile> },
];
const kept: DockItem[] = [
  { id: "folder", label: "Drawings", icon: <DockTile turn={60}><Folder /></DockTile> },
  { id: "bin", label: "Bin", icon: <DockTile paint="ink"><Trash2 /></DockTile> },
];

/** Run along it. What you point at stays under the pointer and the rest makes room, so nothing slips away. Press one that's shut and it hops while it opens, drag them into another order, or slide a finger along and let go on the one you want. */
export function Desk() {
  const [items, setItems] = useState<(DockItem | "line")[]>([...apps, "line", ...kept]);
  const [at, setAt] = useState("places");
  const change = (id: string, part: Partial<DockItem>) => setItems((now) => now.map((item) => (item !== "line" && item.id === id ? { ...item, ...part } : item)));
  const open = (id: string) => {
    setAt(id);
    if (items.some((item) => item !== "line" && item.id === id && item.open)) return;
    change(id, { asking: true });
    setTimeout(() => change(id, { asking: false, open: true }), 1500);
  };
  return <Coast><Dock contained label="Desk" shelf="glass" items={items} value={at} onValueChange={open} onReorder={setItems} /></Coast>;
}

const tools: DockItem[] = [
  { id: "camera", label: "Camera", icon: <DockTile paint="ink"><Camera /></DockTile> },
  { id: "colour", label: "Colour", icon: <DockTile turn={210}><Palette /></DockTile>, open: true },
  { id: "cut", label: "Cut", icon: <DockTile turn={60}><Scissors /></DockTile> },
  { id: "sound", label: "Sound", icon: <DockTile turn={180}><Mic /></DockTile>, open: true },
  { id: "light", label: "Light", icon: <DockTile turn={120}><Lightbulb /></DockTile> },
  { id: "write", label: "Write", icon: <DockTile paint="paper"><NotebookPen /></DockTile> },
  { id: "set", label: "Settings", icon: <DockTile turn={0}><Settings2 /></DockTile> },
];

/** A ledge. It has depth, and what stands on it throws its shadow forward, longer as it grows. */
export function Ledge() {
  return <div className="relative h-52 w-full"><Dock contained label="Studio" shelf="ledge" size={56} items={tools} defaultValue="colour" /></div>;
}

/** At the side of the screen, either side. */
export function Sides() {
  return (
    <Coast className="h-[27rem]">
      <Dock contained label="Tools on the left" side="start" shelf="glass" size={44} items={tools} defaultValue="cut" />
      <Dock contained label="Tools on the right" side="end" size={44} items={tools} defaultValue="light" />
    </Coast>
  );
}

const plain = [Compass, Mail, MessageCircle, Images, Music, NotebookPen, Folder, Camera, Palette, Scissors, Mic, Lightbulb, Settings2, CloudSun, MapPinned, Sprout, SquareTerminal, Telescope, Wallet, Trash2];
const names = ["Places", "Post", "Talk", "Pictures", "Songs", "Notes", "Drawings", "Camera", "Colour", "Cut", "Sound", "Light", "Settings", "Weather", "Map", "Garden", "Terminal", "Stars", "Money", "Bin"];

/** Twenty, with icons as they come. Where they don’t fit they’re smaller, but never too small for a thumb. After that the rest is round the corner, and passes by under your hand. */
export function Many() {
  return <div className="relative h-36 w-full"><Dock contained label="Everything" magnify={0.8} size={44} items={plain.map((Icon, index) => ({ id: names[index], label: names[index], icon: <Icon aria-hidden /> }))} defaultValue="Songs" /></div>;
}

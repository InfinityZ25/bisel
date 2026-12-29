import { Backdrop, Button, Compare, Segmented, Slider, Swap, aurora, city, ember, field, paper, prefersReducedMotion, rain, silk, sound, stars, topo, touch, water, type BackdropHandle, type BackdropProps } from "@bisel/react";
import { PanelBottom, PanelLeft, PanelRight, PanelTop, Square } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";

/** A mouse or a pen lands as it comes down. A finger may only be scrolling past, and hasn't pressed anything until it's lifted where it was. */
function usePress(press: (at: { x: number; y: number; ground: Element }) => void) {
  const finger = useRef(false);
  const land = ({ clientX: x, clientY: y, currentTarget: ground }: MouseEvent) => press({ x, y, ground });
  return {
    onPointerDown: (event: PointerEvent) => {
      finger.current = event.pointerType === "touch";
      if (!finger.current && event.button === 0) land(event);
    },
    onClick: (event: MouseEvent) => {
      if (finger.current) land(event);
    },
  };
}

/** Out to the edges of the example. */
const wide = "-m-5 w-[calc(100%+2.5rem)] sm:-m-8 sm:w-[calc(100%+4rem)]";

const places = {
  aurora: { kind: aurora, says: "Clear to the north until four", more: "Wrap up. The best of it comes after midnight." },
  water: { kind: water, says: "Low water at ten past four", more: "The pools stay warm for an hour after." },
  silk: { kind: silk, says: "Cut to hang, not to cling", more: "Forty metres of it, and not one seam on show." },
  field: { kind: field, says: "The wind has gone round to the west", more: "Hold out a hand and it leans your way." },
  stars: { kind: stars, says: "Nothing to see but everything", more: "The next cloud is due on Thursday." },
  ember: { kind: ember, says: "Leave it alone for twenty minutes", more: "It’s hottest once the flames have gone.", quiet: "top" },
  rain: { kind: rain, says: "It won’t stop before six", more: "Stay. There’s soup, and you can draw on the window.", quiet: "top" },
  paper: { kind: paper, says: "Say it in ink", more: "Cotton, pressed wet. Lean on it, and it remembers for a moment." },
  topo: { kind: topo, says: "Eleven kilometres and one good climb", more: "The last water is at the second bridge." },
  city: { kind: city, says: "Last tram in nine minutes", more: "Four, if the lights are with you.", quiet: "top" },
} satisfies Record<string, { kind: BackdropProps["kind"]; says: string; more: string; quiet?: "top" }>;
type Place = keyof typeof places;

/** Ten places, each a small program that’s only loaded if you use it. Move over it, and press where you like. */
export function Places() {
  const [name, setName] = useState<Place>("aurora");
  const back = useRef<BackdropHandle>(null);
  const press = usePress(({ x, y }) => back.current?.stir({ x, y }));
  const { kind, says, more, quiet = "bottom" }: (typeof places)[Place] & { quiet?: "top" | "bottom" } = places[name];
  return (
    <div className={`${wide} @container`}>
      <Backdrop ref={back} kind={kind} quiet={quiet} className={`flex h-120 p-6 select-none sm:h-136 sm:p-10 ${quiet === "top" ? "items-start" : "items-end"}`} {...press}>
        <Swap id={name} className="w-full">
          <h3 className="max-w-[16ch] text-[clamp(2.125rem,8cqi,4.25rem)] leading-[0.98] font-semibold tracking-[-0.045em] text-balance text-ink">{says}</h3>
          <p className="mt-4 text-title text-ink-2">{more}</p>
        </Swap>
      </Backdrop>
      <fieldset className="grid grid-cols-5 gap-x-2 gap-y-3 border-t border-line p-4 sm:grid-cols-10 sm:p-5">
        <legend className="sr-only">Place</legend>
        {(Object.keys(places) as Place[]).map((each) => (
          <label key={each} className="group min-w-0 cursor-pointer text-center text-caption text-ink-2 has-checked:font-medium has-checked:text-ink">
            <input type="radio" name="place" className="peer sr-only" checked={each === name} onChange={() => setName(each)} />
            <span className="relative isolate mb-1.5 block aspect-square overflow-clip rounded-item border border-line-strong outline-offset-3 outline-focus group-has-checked:border-accent group-has-checked:shadow-[0_0_0_1px_var(--bisel-accent)] peer-focus-visible:outline-2"><span className="absolute start-0 top-0 size-[300%] origin-top-left scale-[0.3333] rtl:origin-top-right"><Backdrop kind={places[each].kind} /></span></span>
            {each}
          </label>
        ))}
      </fieldset>
    </div>
  );
}

type Dropped = { id: number; x: number; y: number; size: number };

const outlines = ["46% 54% 58% 42% / 52% 46% 54% 48%", "58% 42% 47% 53% / 44% 56% 48% 52%", "50% 50% 40% 60% / 57% 48% 52% 43%"];

/** It comes down from over your shoulder, and what it lands on hears of it when it's there and not before. */
function Stone({ id, x, y, size, onLand }: Dropped & { onLand: (stone: HTMLElement) => void }) {
  const stone = useRef<HTMLSpanElement>(null);
  const shadow = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const element = stone.current!;
    if (prefersReducedMotion()) return onLand(element);
    const how = { duration: 280, easing: "cubic-bezier(0.55, 0, 0.9, 0.5)" };
    shadow.current!.animate({ translate: ["44px 70px", "3px 5px"], opacity: [0, 1] }, how);
    const fall = element.animate({ scale: [2.4, 1], opacity: [0, 1, 1] }, how);
    fall.onfinish = () => {
      element.animate({ scale: ["1", "1.05 0.94", "1"] }, { duration: 160, easing: "ease-out" });
      onLand(element);
    };
    return () => fall.cancel();
  }, []);
  const shape: CSSProperties = { width: size, height: size * (0.74 + (id % 4) * 0.06), borderRadius: outlines[id % 3] };
  return (
    <span className="pointer-events-none absolute size-0" style={{ left: `${x}%`, top: `${y}%` }}>
      <span ref={shadow} className="absolute translate-x-[3px] translate-y-[5px]"><span className="block -translate-1/2 bg-[rgb(20_18_14/0.5)] blur-[4px]" style={shape} /></span>
      <span ref={stone} className="absolute"><span className="block -translate-1/2 bg-[radial-gradient(90%_80%_at_32%_18%,#d9d5cb,#9d978a_46%,#5d584e_92%)] shadow-[inset_-4px_-6px_10px_rgb(30_26_20/0.35),inset_2px_3px_5px_rgb(255_255_255/0.35)]" style={shape} /></span>
    </span>
  );
}

const grounds = { pins: field, water, silk };

/** Something lands, and the place knows. Press anywhere to drop a stone there. Its handle has a stir, to say where and how hard. */
export function Landing() {
  const [ground, setGround] = useState<keyof typeof grounds>("pins");
  const [stones, setStones] = useState<Dropped[]>([]);
  const back = useRef<BackdropHandle>(null);
  const drop = (x: number, y: number) => setStones([...stones.slice(-8), { id: (stones.at(-1)?.id ?? 0) + 1, x, y, size: 34 + Math.random() * 40 }]);
  const press = usePress(({ x, y, ground }) => {
    const box = ground.getBoundingClientRect();
    drop(((x - box.x) / box.width) * 100, ((y - box.y) / box.height) * 100);
  });
  return (
    <div className={wide}>
      <Backdrop
        ref={back}
        kind={grounds[ground]}
        className="h-96 overflow-clip select-none"
        {...press}
      >
        {stones.map((stone) => (
          <Stone
            key={stone.id}
            {...stone}
            onLand={(element) => {
              const { x, y } = element.getBoundingClientRect();
              back.current?.stir({ x, y, power: stone.size / 80 });
              sound("thud", { volume: stone.size / 120, pitch: (54 - stone.size) / 5 });
              touch("tap");
            }}
          />
        ))}
      </Backdrop>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-4 sm:p-5">
        <Segmented label="Ground" value={ground} onValueChange={setGround} options={[{ value: "pins", label: "Pins" }, { value: "water", label: "Water" }, { value: "silk", label: "Silk" }]} />
        <div className="flex gap-2">
          <Button disabled={!stones.length} onClick={() => setStones([])}>Pick them up</Button>
          <Button onClick={() => drop(15 + Math.random() * 70, 20 + Math.random() * 60)}>Drop one</Button>
        </div>
      </div>
    </div>
  );
}

const sides = [["start", PanelLeft], ["middle", Square], ["end", PanelRight], ["top", PanelTop], ["bottom", PanelBottom]] as const;
type Side = (typeof sides)[number][0];
const where: Record<Side, string> = { start: "items-start @xl:justify-center", middle: "items-center justify-center text-center", end: "justify-end @xl:items-end @xl:justify-center", top: "items-start", bottom: "items-start justify-end" };

/** Say where the words are, and it goes quiet there. How much of it there is, and how fast it goes, are yours too. In a narrow box the start is the top. */
export function Quiet() {
  const [quiet, setQuiet] = useState<Side>("start");
  const [strength, setStrength] = useState(100);
  const [calm, setCalm] = useState(0);
  return (
    <div className={`${wide} @container`}>
      <Backdrop kind={water} quiet={quiet} strength={strength / 100} calm={calm / 100} className={`flex h-112 flex-col p-6 @xl:h-96 @xl:p-10 ${where[quiet]}`}>
        <div className="max-w-64">
          <h3 className="text-display font-semibold text-balance text-ink">The long pool is open until ten</h3>
          <p className="mt-2 mb-5 text-body text-ink-2">Two lanes are for people who only want to float.</p>
          <Button variant="primary">Book a lane</Button>
        </div>
      </Backdrop>
      <div className="grid items-center gap-x-8 gap-y-4 border-t border-line p-4 @xl:grid-cols-[auto_1fr_1fr] sm:p-5">
        <Segmented label="Where the words are" value={quiet} onValueChange={setQuiet} options={sides.map(([value, Icon]) => ({ value, name: value, label: <Icon aria-hidden className="size-4" /> }))} />
        <label className="grid gap-1 text-small text-ink-2">Strength<Slider value={strength} onValueChange={setStrength} /></label>
        <label className="grid gap-1 text-small text-ink-2">Calm<Slider value={calm} onValueChange={setCalm} /></label>
      </div>
    </div>
  );
}

/** It’s made for the light as much as for the dark. By day the stars are a chart in ink. Drag the edge, and they’re the sky. */
export function DayAndNight() {
  return <Compare label="By day and by night" defaultValue={50} beforeLabel="Day" afterLabel="Night" className={`${wide} h-104 max-w-none rounded-none`} before={<div data-appearance="light" className="relative isolate size-full"><Backdrop kind={stars} /></div>} after={<div data-appearance="dark" className="relative isolate size-full"><Backdrop kind={stars} /></div>} />;
}

const dyes = [
  { name: "Madder", root: "Roots, three summers old", tones: ["oklch(0.62 0.17 32)", "oklch(0.72 0.12 62)", "oklch(0.95 0.04 60)"] },
  { name: "Weld", root: "The whole plant, in flower", tones: ["oklch(0.83 0.15 98)", "oklch(0.72 0.12 128)", "oklch(0.98 0.03 100)"] },
  { name: "Walnut", root: "Green husks, left to rot", tones: ["oklch(0.56 0.07 62)", "oklch(0.5 0.06 150)", "oklch(0.93 0.03 80)"] },
] as const;

/** Three colours of your own instead of the theme’s. The same cloth, out of three pots. */
export function Dyes() {
  return (
    <div className="grid w-full max-w-3xl gap-4 sm:grid-cols-3">
      {dyes.map(({ name, root, tones }) => (
        <article key={name} className="lifted rounded-card p-2">
          <Backdrop kind={silk} tones={tones} calm={0.5} className="h-32 rounded-[calc(var(--bisel-radius-card)-0.5rem)] sm:h-64">{" "}</Backdrop>
          <h3 className="px-2 pt-3 text-title font-semibold text-ink">{name}</h3>
          <p className="px-2 pb-2 text-small text-ink-2">{root}</p>
        </article>
      ))}
    </div>
  );
}

const behind = { none: undefined, paper: { kind: paper, strength: 1 }, topo: { kind: topo, strength: 0.35 }, rain: { kind: rain, strength: 0.28 } };

/** Behind a whole page. It stays put while the page goes by. Put one behind this one, and scroll. */
export function BehindThePage() {
  const [name, setName] = useState<keyof typeof behind>("none");
  const chosen = behind[name];
  return (
    <>
      <Segmented label="Behind this page" value={name} onValueChange={setName} options={[{ value: "none", label: "Nothing" }, { value: "paper", label: "Paper" }, { value: "topo", label: "Map" }, { value: "rain", label: "Rain" }]} />
      {chosen && createPortal(<Backdrop page {...chosen} />, document.body)}
    </>
  );
}

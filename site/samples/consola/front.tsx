import { Button, IconButton, PowerButton, cn, type ButtonProps } from "bisel";
import { ArrowDownToLine, Circle, CircleArrowOutUpRight, Gamepad2, Images, LibraryBig, Play, Power, ShoppingBag, Square, Triangle, Trophy, Undo2, Users, X, type LucideIcon, type LucideProps } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import { useConsole, type Place } from "./console.js";
import type { Game } from "./games.js";
import type { By } from "./light.js";
import { useMarks, type Marks } from "./pad.js";
import type { Sizes } from "./shelf.js";

const keys: { place: Place; name: string; icon: LucideIcon }[] = [
  { place: "shelf", name: "Shelf", icon: LibraryBig },
  { place: "friends", name: "Friends", icon: Users },
  { place: "trophies", name: "Trophies", icon: Trophy },
  { place: "shop", name: "Shop", icon: ShoppingBag },
  { place: "gallery", name: "Pictures", icon: Images },
  { place: "downloads", name: "Queue", icon: ArrowDownToLine },
];

/** The keys set into the machine: one for each place it has. The one they're in stays down. */
export function Keys({ busy }: { /** How many things are on their way down. */ busy: number }) {
  const { place, visit, reach } = useConsole();
  return (
    <nav aria-label="Places" data-keep onPointerOver={reach} onFocus={reach} className="con-keys">
      {keys.map(({ place: each, name, icon: Icon }) => (
        <button key={each} type="button" aria-label={each === "downloads" && busy ? `${name}, ${busy} coming` : name} aria-current={place === each ? "page" : undefined} onClick={() => visit(each)} className={cn("con-key focus-ring", place === each ? "con-down" : "raised press")}>
          <Icon aria-hidden />
          <span>{name}</span>
          {each === "downloads" && busy > 0 && <b aria-hidden className="con-count">{busy}</b>}
        </button>
      ))}
    </nav>
  );
}

/** A controller. It's in rooms that arrive at different times, and comes with this one, which is always there. */
export const PadSign = (props: LucideProps) => <Gamepad2 aria-hidden {...props} />;
const shapes: Record<string, [icon: LucideIcon, name: string]> = { A: [X, "Cross"], B: [Circle, "Circle"], X: [Square, "Square"], Y: [Triangle, "Triangle"] };
const printed: Record<Marks, Record<string, string>> = { letters: {}, shapes: { L: "L1", R: "R1", LT: "L2", RT: "R2" }, swapped: { A: "B", B: "A", X: "Y", Y: "X", LT: "ZL", RT: "ZR" } };
/** The same in a word, for where there's only words. */
export const keyName = (name: string, marks: Marks) => (marks === "shapes" && shapes[name]?.[1]) || (printed[marks][name] ?? name);
/** A key of a pad, as it's printed on the one they have in their hands. It's told by where it is: A is the lowest of the four. */
export function PadKey({ name, marks }: { name: string; /** Of a pad that isn't the one used last. */ marks?: Marks }) {
  const own = useMarks();
  const [Icon, said] = ((marks ?? own) === "shapes" && shapes[name]) || [];
  return Icon ? <><Icon aria-hidden className="con-shape" /><span className="sr-only">{said}</span></> : printed[marks ?? own][name] ?? name;
}

/** What a key is called on whatever they're holding. A finger needs no telling. */
export function Hint({ by, on, children }: { by: By; on: { keys: string; pad: string }; children: ReactNode }) {
  if (by === "finger") return null;
  return <span className="con-hint"><kbd data-pad={by === "pad" || undefined}>{by === "pad" ? <PadKey name={on.pad} /> : on.keys}</kbd>{children}</span>;
}

/** The machine's face: the switch, the keys, and what's in the slot. On a phone it's what the thumb rests on. */
export function Front({ ink, sizes, slot, chosen, inHand, busy, going, onPlay, onEject }: { /** The colour of the light. */ ink: CSSProperties; sizes: Sizes; slot: Game | null; /** What the light is on, or what's in the hand. */ chosen: Game; inHand: boolean; busy: number; /** Something is on its way into the slot, or about to open. */ going: boolean; onPlay: (game: Game) => void; onEject: () => void }) {
  const { sleep, place, by } = useConsole();
  const inSlot = slot?.slug === chosen.slug;
  if (sizes.kind === "tall") {
    return (
      <>
        <div data-own className="con-thumb con-own" style={ink} inert={place !== "shelf"}>
          <Big icon={<Play aria-hidden className="fill-current" />} onClick={() => onPlay(chosen)} className="min-w-0 flex-1"><span className="truncate">{inSlot ? "Back to" : "Play"} {chosen.name}</span></Big>
          {slot && !inHand && <IconButton label={`Take ${slot.name} out of the slot`} size="lg" variant="secondary" onClick={onEject} className="size-15 shrink-0"><Undo2 aria-hidden /></IconButton>}
        </div>
        <Keys busy={busy} />
      </>
    );
  }
  return (
    <>
      <div className="con-switch">
        {sizes.kind === "low" ? <IconButton label="Put it to sleep" variant="secondary" size="lg" onClick={sleep}><Power aria-hidden /></IconButton> : <PowerButton label="Consola" state="on" tone="var(--ember)" size={Math.max(56, Math.round(60 * sizes.unit))} onClick={sleep} title="Put it to sleep" />}
        <span className="con-wordmark" aria-hidden>consola</span>
      </div>
      <Keys busy={busy} />
      <div className="con-status">
        {slot ? (
          <div className="flex min-w-0 items-center gap-2">
            <div className="min-w-0 text-end max-xl:hidden"><p className="text-caption text-ink-3">In the slot</p><p className="truncate text-body font-medium">{slot.name}</p></div>
            {sizes.kind === "low" ? <IconButton label="Carry on" variant="secondary" onClick={() => onPlay(slot)}><CircleArrowOutUpRight aria-hidden /></IconButton> : <Button icon={<CircleArrowOutUpRight aria-hidden />} onClick={() => onPlay(slot)}>Carry on</Button>}
            <IconButton label={`Take ${slot.name} out of the slot`} variant="secondary" onClick={onEject}><Undo2 aria-hidden /></IconButton>
          </div>
        ) : (
          <p className="con-hints">
            {!going && <Hint by={by} on={{ keys: "Enter", pad: "A" }}>{inHand ? "Play it" : place === "shelf" ? "Take it out" : "Choose"}</Hint>}
            {(inHand || going || place !== "shelf") && <Hint by={by} on={{ keys: "Esc", pad: "B" }}>{going ? "Not that one" : inHand ? "Put it back" : "Back"}</Hint>}
          </p>
        )}
      </div>
    </>
  );
}

/** The one large button there is, and there's never more than one of it. */
export const Big = ({ className, ...props }: ButtonProps) => <Button variant="primary" size="lg" {...props} className={cn("con-big", className)} />;

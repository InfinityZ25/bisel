import { IconButton, Island, IslandActivity, Popover, Segmented, SoundToggle, Soundscape, Surface, cn } from "@bisel/react";
import { Settings2, Warehouse } from "lucide-react";
import { Suspense, lazy, memo, useEffect, useRef, useState } from "react";

import { useLeft } from "./aboard/left.js";
import { Bar } from "./bar.js";
import { boardOf, type Tile } from "./board.js";
import { clock, whole } from "./clock.js";
import { inTheAir, turnOf, type Day, type Entry } from "./day.js";
import { Dials, Tanks } from "./dials.js";
import { denied, follow } from "./effects.js";
import { LAST_STOP } from "./ground.js";
import { CountKeys, FlightKeys } from "./keys.js";
import { SILENCE, next, type Next } from "./next.js";
import { Lamp, Plate, useRoom, useShown, type Room } from "./parts.js";
import { byPad, relight, takePad } from "./pads.js";
import { Recorder } from "./recorder.js";
import { Ride } from "./ride.js";
import type { Run } from "./run.js";
import { Log, Wall, type Page } from "./wall.js";
import { Window } from "./window.js";

const loud: Entry["what"][] = ["hold", "resume", "recycle", "closing", "fault", "fixed", "all-go", "commit", "ignition", "abort", "liftoff", "max-q", "cut-off", "part", "light", "engine-out", "stuck", "coast", "orbit", "lost", "scrub", "no"];
const FeelSettings = lazy(() => import("./settings.js"));
const GoOn = lazy(() => import("./aboard/goon.js"));
const icons = "[&_svg]:size-4.5";
/** How long the last lamp is looked at before the page turns to what it unlocked. */
const LOOKS = 1300;

/** What the light in the room is on: the ones being asked, the button that's theirs now, the seconds after it, or nothing at all. */
function moodOf(day: Day, cleared: boolean, many: number): "poll" | "yours" | "dark" | "lost" | undefined {
  const { phase, time, since } = day;
  if (phase === "lost") return since.lost! < SILENCE ? "lost" : undefined;
  if (phase === "final") return "dark";
  if (turnOf(day, many)) return "poll";
  return phase === "count" && cleared && time >= -LAST_STOP - 0.01 ? "yours" : undefined;
}

/** The room: the window, and the console in front of it. */
export function Console({ run, calm, onReport, onHangar, onAboard }: { run: Run; calm: () => boolean; onReport: () => void; onHangar: () => void; onAboard: () => void }) {
  const { day, stations, cleared, rate, still, theirs } = useShown(run);
  const [page, setPage] = useState<Page>("room");
  /** Whether the settings have been opened. They aren't fetched before. */
  const [asked, setAsked] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const desk = useRef<HTMLElement>(null);
  const { phase } = day;
  const room = useRoom();
  const left = useLeft();
  // The console goes down as one piece once it's off the ground, and what flies the thing comes up in its place.
  const onGround = !inTheAir(day) && phase !== "orbit" && !(phase === "lost" && day.time > 0);
  const now = next(day, stations, cleared, { still, theirs });
  const mood = moodOf(day, cleared, stations.length);
  const tiles = boardOf(day, stations);

  const effects = useRef<ReturnType<typeof follow>>(null);
  useEffect(() => {
    effects.current = follow(run, stage.current!, calm);
    return () => effects.current!.stop();
  }, [run, calm]);
  const [below, setBelow] = useState(onGround);
  if (below !== onGround) {
    setBelow(onGround);
    setPage(onGround ? "room" : "rocket");
  }
  // They're asked where they can be seen, whoever asked them and from wherever. And then it's the button's turn.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const forget = run.hear(({ what }) => {
      if (what !== "ask" && what !== "all-go") return;
      clearTimeout(timer);
      if (what === "ask") setPage("room");
      else timer = setTimeout(() => setPage((at) => (at === "room" ? "keys" : at)), LOOKS);
    });
    return () => {
      clearTimeout(timer);
      forget();
    };
  }, [run]);
  const tall = useRef(0);
  const byKeys = useRef(false);
  useEffect(() => {
    const element = desk.current!;
    effects.current?.relight();
    const before = tall.current;
    tall.current = element.offsetHeight;
    // Whoever got here by the keyboard, and had the big one under it, has the lever now.
    if (before && !onGround && byKeys.current && !byPad() && (!document.activeElement || document.activeElement === document.body)) element.querySelector<HTMLElement>("[data-throttle]")?.focus({ preventScroll: true });
    const by = before - tall.current;
    if (!before || Math.abs(by) < 8 || calm()) return;
    element.animate({ transform: [`translateY(${-by}px)`, "translateY(0)"] }, { duration: 760, easing: "cubic-bezier(0.3, 0.1, 0.1, 1)" });
  }, [onGround, calm]);

  // The keys press the buttons they're written on: what those can't do now, the keys can't either. And the arrows are the lever.
  useEffect(() => {
    const onPointer = () => void (byKeys.current = false);
    const away = () => Boolean(stage.current!.closest("[inert]"));
    /** Further with the lever, if it's theirs to move. */
    const pull = (by: number) => {
      const { phase: at, throttle } = run.shown().day;
      if (at === "burn") run.order({ do: "throttle", to: Math.round((throttle.asked + by) * 20) / 20 });
      return at === "burn";
    };
    const press = (which: "hold" | "ask" | "act") => {
      const button = desk.current!.querySelector<HTMLButtonElement>(`[data-${which}]`);
      if (button?.disabled || button?.ariaDisabled) denied(button);
      else button?.click();
      return true;
    };
    const onKey = (event: KeyboardEvent) => {
      byKeys.current = true;
      const { key, ctrlKey, metaKey, altKey, repeat } = event;
      const target = event.target as HTMLElement;
      if (ctrlKey || metaKey || altKey || away() || target.closest?.("[role=dialog]")) return;
      const lever = { ArrowUp: 0.05, ArrowDown: -0.05 }[key];
      if (lever) {
        if (!target.closest?.("input, [role=log]") && pull(lever)) event.preventDefault();
        return;
      }
      const which = ({ h: "hold", p: "ask", d: "act" } as const)[key.toLowerCase()];
      if (!which || repeat || target.closest?.("input:not([type=radio], [type=checkbox], [type=range])")) return;
      press(which);
    };
    // A is what there is to do now, for as long as the light isn't on anything else. In the air the stick's the lever, and so are the two that are pulled.
    const forget = takePad({
      button(name, down, lit) {
        if (away()) return false;
        if (!down) return true;
        switch (name) {
          case "a": return !lit && press("act");
          case "x": return press("ask");
          case "y": return press("hold");
          case "b": lit?.blur(); return true;
          case "l": case "r": return faster(desk.current!, name === "r" ? 1 : -1);
          case "lt": case "rt": pull(name === "rt" ? 0.1 : -0.1); return true;
        }
        return false;
      },
      way(way, cross) {
        // Only the cross moves the light up there: whoever leans on the stick means the rocket, and not the switch that ends it.
        if (away() || cross || !inTheAir(run.shown().day)) return false;
        if (way === "up" || way === "down") pull(way === "up" ? 0.05 : -0.05);
        return true;
      },
    });
    addEventListener("keydown", onKey);
    addEventListener("pointerdown", onPointer, true);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("pointerdown", onPointer, true);
      forget();
    };
  }, [run]);
  // With a pad the light goes out once a switch has been thrown, or the next press would throw it back.
  const { pressing, internal } = day.ground;
  useEffect(() => {
    const { activeElement: on } = document;
    if (byPad() && on?.matches("[data-panel=keys] input:checked")) (on as HTMLElement).blur();
  }, [pressing, internal]);
  useEffect(() => relight());

  const go = (to: NonNullable<Next["act"]>["to"]) => {
    if (to === "report") return onReport();
    if (to === "aboard") return onAboard();
    if (to === "skip") return run.skip();
    if (to === "on") return run.go();
    if (!to) return;
    setPage(to);
    if (to === "keys") requestAnimationFrame(() => desk.current?.querySelector<HTMLElement>("[data-panel=keys] input:not(:checked), [data-panel=keys] .apogee-lid")?.focus());
  };

  const last = day.log.findLast(({ what }) => loud.includes(what) && !(what === "lost" && mood === "lost"));
  const told = last && phase !== "ready" && mood !== "lost" ? last : null;
  return (
    <div className="apogee">
      <Soundscape kit="metal" volume={0.7} haptics />
      <div ref={stage} className="apogee-stage">
        <Window run={run} desk={desk} calm={calm} />
        <header className="apogee-top">
          <div className="flex min-w-0 items-center gap-2">
            <IconButton label="The hangar" variant="secondary" onClick={onHangar} className={icons}><Warehouse aria-hidden /></IconButton>
            <p className="apogee-name min-w-0 text-small leading-4 text-ink"><strong className="block text-title leading-5 font-semibold">{day.rocket.name}</strong><span className="tabular-nums">{whole(day.cargo)} kg aboard</span></p>
          </div>
          <div className="flex items-center gap-1.5">
            <SoundToggle className="apogee-sound raised" />
            <Popover label="How it feels" align="end" className="w-72" onOpenChange={() => setAsked(true)} trigger={<IconButton data-settings="" label="Sound, light and shaking" variant="secondary" className={icons}><Settings2 aria-hidden /></IconButton>}>{asked && <Suspense fallback={<div className="h-72" />}><FeelSettings /></Suspense>}</Popover>
          </div>
        </header>
        {left && <Suspense fallback={null}><GoOn /></Suspense>}
        <div className="apogee-island"><Island label="The count" contained>
          <IslandActivity
            id="count"
            label="The count"
            compact={<span className="flex items-center gap-2.5 px-1 tabular-nums"><span className={cn("font-semibold", phase === "lost" && "text-bad")}>{clock(day.time)}</span><Lamps tiles={tiles} /></span>}
            expanded={() => <div className="flex flex-col gap-3 p-1"><div className="flex flex-col gap-0.5"><p className="text-heading font-semibold tabular-nums">{clock(day.time)}</p><p className="text-small font-medium">{now.say}</p><p className="text-small opacity-75">{now.why}</p></div><ul className="grid grid-cols-3 gap-x-3 gap-y-1.5">{tiles.map(({ id, name, tone }) => <li key={id} className="flex items-center gap-2 text-caption font-medium"><Lamp tone={tone} />{name}</li>)}</ul></div>}
          />
        </Island></div>
        <section ref={desk} aria-label="Console" data-part={onGround ? "count" : "flight"} data-page={page} data-mood={mood} className="apogee-desk">
          <Surface aria-hidden material="metal" tint="oklch(0.7 0.014 105)" height={0} className="apogee-slab" />
          {told && told.what !== "lost" && <p key={told.id} data-tone={told.tone} className={cn("apogee-caption", told.what === "orbit" && "max-w-md")}><span className="font-semibold tabular-nums">{told.at}</span>{told.text}</p>}
          <ol aria-hidden className="apogee-board">{tiles.map(({ id, name, tone, on }) => <li key={id} data-tone={tone} data-on={on || undefined}><span>{name}</span></li>)}</ol>
          <Bar {...{ run, day, now, rate }} big={mood === "poll" || mood === "yours" || mood === "dark"} onGo={go} />
          {onGround && (
            <div className="apogee-plates apogee-count">
              <Wall {...{ run, day, stations, page }} onPage={setPage} />
              <Tanks day={day} />
              <Plate title="Dials" aria-label="Dials" data-panel="dials"><Dials {...{ run, day, room }} flying={false} /></Plate>
              <Plate aria-label="Keys" data-panel="keys"><CountKeys {...{ run, day, cleared, room }} /></Plate>
            </div>
          )}
          {(!onGround || phase === "final") && <Flight {...{ run, day, room }} hidden={onGround} />}
          <Segmented label="Part of the console" full size="lg" value={!onGround && page === "room" ? "rocket" : page} onValueChange={setPage} className="apogee-pages apogee-pages-four" options={onGround ? [{ value: "room", label: "Room" }, { value: "rocket", label: "Rocket" }, { value: "keys", label: "Keys" }, { value: "log", label: "Log" }] : [{ value: "rocket", label: "Fly" }, { value: "keys", label: "Keys" }, { value: "log", label: "Tape" }]} />
          <Segmented label="Side of the console" full value={onGround ? (page === "rocket" || page === "log" ? "rocket" : "room") : page === "keys" ? "room" : "rocket"} onValueChange={(to) => setPage(to === "room" ? (onGround ? "room" : "keys") : "rocket")} className="apogee-pages apogee-pages-two" options={onGround ? [{ value: "room", label: "The room and the keys" }, { value: "rocket", label: "The rocket and the log" }] : [{ value: "rocket", label: "The lever and the dials" }, { value: "room", label: "The keys and the tape" }]} />
        </section>
        <p role="status" className="sr-only">{told ? `${told.at}. ${told.text}` : ""}</p>
      </div>
    </div>
  );
}

/** The next one along of how fast it goes, or the one button there is for it on a small screen. */
function faster(desk: HTMLElement, by: number) {
  const place = desk.querySelector(".apogee-pace");
  const paces = [...(place?.querySelectorAll<HTMLButtonElement>("[role=radio]:not(:disabled)") ?? [])].filter((each) => each.getClientRects().length);
  const next = paces.length ? paces[paces.findIndex((each) => each.ariaChecked === "true") + by] : place?.querySelector<HTMLButtonElement>("button:not(:disabled, [role=radio], .apogee-also)");
  next?.click();
  return true;
}

/** What it's flown with. It's put together during the last ten seconds, when there's time for it, and then left alone until it leaves. */
const Flight = memo(
  function Flight({ run, day, room, hidden }: { run: Run; day: Day; room: Room; hidden: boolean }) {
    return (
      <div hidden={hidden} className="apogee-plates apogee-flight">
        <Ride {...{ run, day, room }} />
        <Plate aria-label="Dials" data-panel="dials"><Dials {...{ run, day, room }} flying /></Plate>
        <Plate aria-label="Recorder" data-panel="tape"><div className="flex min-h-0 flex-1 gap-4 p-3"><Recorder run={run} flying className="flex-1" /><div className="apogee-aside min-h-0 flex-1 flex-col"><Log entries={day.log} /></div></div></Plate>
        <Plate aria-label="Keys" data-panel="keys"><FlightKeys {...{ run, day, room }} /></Plate>
      </div>
    );
  },
  (before, now) => before.hidden && now.hidden && before.room === now.room,
);

const Lamps = ({ tiles }: { tiles: Tile[] }) => <span aria-hidden className="apogee-lamps">{tiles.map(({ id, tone, on }) => <Lamp key={id} tone={tone} className={on ? "apogee-lamp-on" : undefined} />)}</span>;

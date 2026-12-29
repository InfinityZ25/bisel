/* The train from above, on the same ground as the map: mountains over it, sea under it. Drag it along, and give everyone a seat. */
import { Button, cn, createSpring, holdCursor, initials, type LiveSpring, project, rubberband, Segmented, still, Swap, velocityTracker } from "@bisel/react";
import { Bike, Coffee, MountainSnow, MoveLeft, MoveRight, User, VolumeX, Waves } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";

import { PITCH, clock, coachesOf, describe, heading, passes, seatOf, taken, together, town, type Coach, type Leg, type Seat } from "./data.js";
import { SeatWindow } from "./window.js";

const GAP = 10;
const NOSE = 40;
const HEAD = 48;
const FOOT = 72;
const DEEP = 218;
const across: Record<Seat["letter"], number> = { D: 9, C: 52, B: 126, A: 169 };
const icons: Record<string, ReactNode> = { A: <VolumeX aria-hidden />, B: <Coffee aria-hidden />, C: <Bike aria-hidden /> };

type Placed = { coach: Coach; x: number };
function lay(coaches: Coach[]): { placed: Placed[]; length: number } {
  let x = NOSE + 24;
  const placed = coaches.map((coach) => {
    const at = { coach, x };
    x += coach.length + GAP;
    return at;
  });
  return { placed, length: x - GAP + NOSE + 24 };
}

export type CarriageProps = {
  leg: Leg;
  date: string;
  /** Seats on this train that are on this person's other tickets. */
  held: Set<string>;
  people: string[];
  /** A seat for each of them, or null. */
  seats: (string | null)[];
  onSeats: (seats: (string | null)[]) => void;
};

export function Carriage({ leg, date, held, people, seats, onSeats }: CarriageProps) {
  const { service } = leg;
  const way = heading(leg);
  const coaches = useMemo(() => coachesOf(service), [service]);
  const { placed, length } = useMemo(() => lay(coaches), [coaches]);
  const gone = useMemo(() => new Set([...taken(service, date), ...held]), [service, date, held]);
  const root = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLDivElement>(null);
  const [turn, setTurn] = useState<number | null>(null);
  const waiting = seats.findIndex((seat) => seat === null);
  /** Who the next press is for: whoever was asked for, or the first without a seat. */
  const active = turn !== null && turn < people.length ? turn : waiting === -1 ? 0 : waiting;
  const [pointed, setPointed] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const pan = usePan(strip, ground);
  const flight = useFlights(root);
  const [inCoach, setInCoach] = useState(coaches[0].id);

  const all = useMemo(() => placed.flatMap(({ coach, x }) => coach.seats.map((seat) => ({ seat, x: x + seat.x }))), [placed]);
  const stop = cursor && all.some(({ seat }) => seat.id === cursor) ? cursor : (seats.find((seat) => seat !== null) ?? all.find(({ seat }) => !gone.has(seat.id))?.seat.id);

  const chip = (person: number) => root.current?.querySelector<HTMLElement>(`[data-chip="${person}"]`) ?? null;
  const place = (id: string | null, person: number) => (id ? root.current?.querySelector<HTMLElement>(`[data-seat="${id}"]`) : null) ?? chip(person);
  const move = (next: (string | null)[], wait = 0) => {
    let order = 0;
    next.forEach((to, person) => {
      if (to === seats[person]) return;
      const from = place(seats[person], person);
      flight.launch(person, initials(people[person]), from, () => place(to, person), wait * order++);
    });
    onSeats(next);
  };
  const press = (id: string) => {
    if (gone.has(id)) return;
    setCursor(id);
    const owner = seats.indexOf(id);
    if (owner !== -1) {
      // Their own seat again gives it back. Somebody else's asks for that person.
      if (owner === active || turn === null) move(seats.with(owner, null));
      setTurn(owner === active || turn === null ? null : owner);
      return;
    }
    move(seats.with(active, id));
    setTurn(null);
  };
  const choose = () => {
    const ids = together(service, way, (id) => !gone.has(id), people.length);
    move(ids, 70);
    setTurn(null);
    const middle = ids.reduce((sum, id) => sum + all.find(({ seat }) => seat.id === id)!.x, 0) / ids.length;
    pan.to(middle + PITCH / 2);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const here = all.find(({ seat }) => seat.id === (event.target as HTMLElement).dataset.seat);
    if (!here) return;
    const row = "DCBA";
    let next: string | undefined;
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      const letter = row[row.indexOf(here.seat.letter) + (event.key === "ArrowDown" ? 1 : -1)];
      next = letter && `${here.seat.row}${letter}`;
    } else {
      const line = all.filter(({ seat }) => seat.letter === here.seat.letter);
      const at = line.indexOf(here);
      const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: line.length - 1 }[event.key];
      if (to === undefined) return;
      next = line[to]?.seat.id;
    }
    event.preventDefault();
    if (!next) return;
    setCursor(next);
    const element = root.current?.querySelector<HTMLElement>(`[data-seat="${next}"]`);
    element?.focus({ preventScroll: true });
    element?.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" });
  };
  const onScroll = () => {
    const element = strip.current;
    if (!element) return;
    const middle = element.scrollLeft + element.clientWidth / 2;
    // At either end it's the coach at that end, however short it is.
    const at = element.scrollLeft < 8 ? placed[0] : element.scrollLeft > element.scrollWidth - element.clientWidth - 8 ? placed.at(-1)! : (placed.findLast(({ x }) => x <= middle) ?? placed[0]);
    if (!pan.busy()) setInCoach(at.coach.id);
  };

  const looking = seats[active] ?? seats.findLast((seat) => seat !== null) ?? null;
  const looked = looking ? seatOf(looking) : null;
  const read = pointed ? seatOf(pointed) : looked;
  // The view follows once a seat has been rested on, so crossing the coach doesn't spin it.
  const [viewed, setViewed] = useState(read);
  useEffect(() => {
    const timer = window.setTimeout(() => setViewed(read), still() ? 0 : 130);
    return () => clearTimeout(timer);
  }, [read?.id]);
  const side = viewed?.side ?? "sea";
  const middle = (leg.calls[0].leaves + leg.calls.at(-1)!.arrives) / 2;
  return (
    <div ref={root} className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
        <div role="group" aria-label="Whose seat" className="flex min-w-0 flex-1 basis-60 flex-wrap items-center gap-2">
          {people.map((name, person) => {
            const seat = seats[person];
            const on = person === active;
            return (
              <button key={person} type="button" aria-pressed={on} onClick={() => { setTurn(person); if (seat) pan.to(all.find((each) => each.seat.id === seat)!.x + PITCH / 2); }} className={cn("press focus-ring flex h-11 cursor-pointer items-center gap-2.5 rounded-control ps-2 pe-3.5 text-start", on ? "raised" : "hover:bg-surface-3")}>
                <span data-chip={person} className={cn("grid size-7 place-items-center rounded-full text-micro font-semibold transition-colors duration-(--bisel-duration-base)", seat || flight.flying.has(person) ? "text-transparent shadow-[inset_0_0_0_1.5px_var(--bisel-line-strong)]" : "bg-accent text-on-accent")}>{initials(name)}</span>
                <span className="min-w-0"><span className="block max-w-36 truncate text-small font-medium text-ink">{name || `Passenger ${person + 1}`}</span><span className={cn("block text-caption", seat ? "text-ink-2" : on ? "text-accent-ink" : "text-ink-3")}><Swap as="span" id={seat ?? "none"}>{seat ? `Seat ${seat}` : on ? "Choose a seat" : "No seat yet"}</Swap></span></span>
              </button>
            );
          })}
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-2 max-sm:w-full">
          <Button onClick={choose} className="min-[360px]:max-sm:flex-1 max-[359px]:w-full">{people.length > 1 ? "Seat us together" : "Choose for me"}</Button>
          <Segmented label="Coach" value={inCoach} onValueChange={(id) => { setInCoach(id); const at = placed.find(({ coach }) => coach.id === id)!; pan.to(at.x + at.coach.length / 2); }} options={coaches.map((coach) => ({ value: coach.id, label: coach.id, icon: icons[coach.id], name: `Coach ${coach.id}, ${coach.name.toLowerCase()}` }))} />
        </div>
      </div>

      <div className="well relative overflow-hidden bg-(--land) [--land:light-dark(#f8f7f4,#121314)]">
        <div ref={strip} onScroll={onScroll} onPointerDown={pan.onPointerDown} role="group" aria-label={`Seats on ${service.name} ${service.id}. Use the arrow keys to go from one to the next.`} className="cursor-grab overflow-x-auto overscroll-x-contain [scrollbar-width:none]">
          <div ref={ground} className="relative" style={{ width: length, height: HEAD + DEEP + FOOT }} onKeyDown={onKeyDown}>
            <Ground length={length} />
            {placed.map(({ coach, x }, index) => (
              <CoachBody key={coach.id} coach={coach} x={x} start={index === 0} end={index === placed.length - 1}>
                {coach.seats.map((seat) => {
                  const owner = seats.indexOf(seat.id);
                  const landed = owner !== -1 && !flight.flying.has(owner);
                  return (
                    <SeatButton
                      key={seat.id}
                      seat={seat}
                      gone={gone.has(seat.id)}
                      owner={owner === -1 ? null : initials(people[owner])}
                      landed={landed}
                      mine={owner === active}
                      stop={seat.id === stop}
                      label={`${seat.id}. ${describe(seat, way)}. ${gone.has(seat.id) ? "Taken" : owner !== -1 ? `${people[owner]} sits here` : "Free"}`}
                      onPress={() => press(seat.id)}
                      onPoint={setPointed}
                    />
                  );
                })}
              </CoachBody>
            ))}
          </div>
        </div>
        <p aria-hidden className="pointer-events-none absolute start-4 top-3 flex items-center gap-1.5 text-caption font-medium text-ink-2 [&_svg]:size-4"><MountainSnow /> Mountain side</p>
        <p aria-hidden className="pointer-events-none absolute start-4 bottom-2.5 flex items-center gap-1.5 text-caption font-medium text-ink-2 [&_svg]:size-4"><Waves /> Sea side</p>
        <p className="pointer-events-none absolute end-4 top-3 flex items-center gap-1.5 text-caption font-medium text-ink-2 [&_svg]:size-4">{way === -1 && <MoveLeft aria-hidden />}To {town(leg.calls.at(-1)!.town).name}{way === 1 && <MoveRight aria-hidden />}</p>
      </div>

      <div className="grid items-center gap-x-8 gap-y-4 md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="edge overflow-hidden rounded-card lifted"><div className="aspect-[560/300]"><SeatWindow side={side} aisle={viewed ? !viewed.window : false} way={way} minute={middle} label={side === "sea" ? "The view on the sea side: open water, the island and the lighthouse" : "The view on the mountain side: snow on the tops, firs and a stone wall"} /></div></div>
        <div className="grid gap-3">
          <div className="min-h-[4.75rem]">
            <h3 className="text-heading font-semibold text-ink">{read ? `Seat ${read.id}` : "Out of the window"}</h3>
            <p className="mt-1 text-body text-ink-2">{read ? `${describe(read, way)}, in coach ${read.coach}.` : `Choose a seat to see its side of the line. With the sea on the ${way === 1 ? "right" : "left"} on the way to ${town(leg.calls.at(-1)!.town).name}, those go first.`}</p>
          </div>
          <Sights leg={leg} side={side} />
          <Legend />
        </div>
      </div>
    </div>
  );
}

/** What goes past on that side, and when. */
function Sights({ leg, side }: { leg: Leg; side: Seat["side"] }) {
  const sights = side === "sea"
    ? [["lanthorn", "The light at Lanthorn"], ["merrow", "Merrow Sands, all nine kilometres"], ["pell", "The boats at Pell Harbour"]] as const
    : [["sallow", "Sheep, mostly"], ["tarn", "High Vell behind Tarn Cross"], ["pell", "The quarry road over Pell"]] as const;
  const passed = sights.flatMap(([id, words]) => {
    const minute = passes(leg, id);
    return minute === null ? [] : [{ words, minute }];
  }).sort((a, b) => a.minute - b.minute);
  return passed.length > 0 && (
    <Swap id={side}>
      <ul className="grid gap-1.5">{passed.map(({ words, minute }) => <li key={words} className="flex gap-3 text-small text-ink-2"><span className="w-10 shrink-0 font-medium text-ink tabular-nums">{clock(minute)}</span>{words}</li>)}</ul>
    </Swap>
  );
}

const Legend = () => (
  <ul aria-label="What the seats look like" className="flex flex-wrap gap-x-4 gap-y-1.5 text-caption text-ink-3">
    <li className="flex items-center gap-1.5"><span className="raised size-4 rounded-mark" />Free</li>
    <li className="flex items-center gap-1.5"><span className="grid size-4 place-items-center rounded-mark bg-[light-dark(var(--bisel-line),var(--bisel-canvas))]"><User aria-hidden className="size-3 text-ink-3" /></span>Taken</li>
    <li className="flex items-center gap-1.5"><span className="raised-fill size-4 rounded-mark" />Yours</li>
  </ul>
);

function SeatButton({ seat, gone, owner, landed, mine, stop, label, onPress, onPoint }: { seat: Seat; gone: boolean; owner: string | null; landed: boolean; mine: boolean; stop: boolean; label: string; onPress: () => void; onPoint: (id: string | null) => void }) {
  return (
    <button
      type="button"
      data-seat={seat.id}
      aria-label={label}
      aria-pressed={gone ? undefined : owner !== null}
      aria-disabled={gone || undefined}
      tabIndex={stop ? 0 : -1}
      onClick={onPress}
      onPointerEnter={(event) => event.pointerType === "mouse" && onPoint(seat.id)}
      onPointerLeave={() => onPoint(null)}
      onFocus={(event) => event.currentTarget.matches(":focus-visible") && onPoint(seat.id)}
      onBlur={() => onPoint(null)}
      className={cn(
        "focus-ring absolute grid h-10 w-[42px] place-items-center rounded-item text-caption font-semibold before:absolute before:-inset-x-[3px] before:-inset-y-[2px]",
        gone ? "cursor-[inherit] bg-[light-dark(var(--bisel-line),var(--bisel-canvas))] text-ink-3" : "press cursor-pointer",
        !gone && (landed ? "raised-fill text-on-accent transition-[scale]!" : owner ? "raised text-transparent" : "raised text-ink-3 hover:bg-control-hover hover:text-ink"),
        landed && mine && "ring-3 ring-accent/25",
      )}
      style={{ insetInlineStart: seat.x + 3, top: across[seat.letter] }}
    >
      {/* The back of the seat, on the side its passenger leans on. */}
      <span aria-hidden data-back className={cn("absolute inset-y-1 w-[5px] rounded-full", seat.faces === 1 ? "start-1" : "end-1", landed ? "bg-on-accent/45" : "bg-line-strong")} />
      {gone ? <User aria-hidden className="size-4" /> : landed ? <span aria-hidden>{owner}</span> : <span aria-hidden className="opacity-0 [button:hover>&]:opacity-100">{seat.id}</span>}
    </button>
  );
}

function CoachBody({ coach, x, start, end, children }: { coach: Coach; x: number; start: boolean; end: boolean; children: ReactNode }) {
  const nose = "110px 50%";
  return (
    <div className="absolute" style={{ insetInlineStart: x, top: HEAD, width: coach.length, height: DEEP }}>
      <div className="lifted absolute inset-y-0 rounded-card" style={{ insetInlineStart: start ? -NOSE : 0, insetInlineEnd: end ? -NOSE : 0, ...(start && { borderStartStartRadius: nose, borderEndStartRadius: nose }), ...(end && { borderStartEndRadius: nose, borderEndEndRadius: nose }) }} />
      {coach.panes.map((pane) => ["-top-px", "-bottom-px"].map((edge) => <span key={`${pane}${edge}`} aria-hidden className={cn("absolute h-1 w-9 rounded-full bg-(--water) shadow-[inset_0_0_0_1px_var(--shore)]", edge)} style={{ insetInlineStart: pane + 6 }} />))}
      <span aria-hidden className="absolute top-1/2 flex -translate-y-1/2 items-center gap-1.5 text-caption text-ink-3 [&_svg]:size-3.5" style={{ insetInlineStart: 52 }}><b className="font-semibold text-ink-2">Coach {coach.id}</b>{icons[coach.id]}{coach.about}</span>
      {coach.things.map(({ kind, x, width }) => (
        <div key={`${kind}${x}`} aria-hidden className="absolute inset-y-0" style={{ insetInlineStart: x, width }}>
          {kind === "table" && ["top-[9px]", "bottom-[9px]"].map((edge) => <span key={edge} className={cn("absolute inset-x-1 h-[83px] rounded-mark border border-line-strong bg-surface-2", edge)} />)}
          {/* Where the nose curves in there is no wall for a door to be in. */}
          {kind === "door" && !(start && x < 60) && !(end && x + width > coach.length - 60) && ["top-0", "bottom-0"].map((edge) => <span key={edge} className={cn("absolute inset-x-1.5 h-0.5 bg-surface shadow-[-1px_0_var(--bisel-line-strong),1px_0_var(--bisel-line-strong)]", edge)} />)}
          {kind === "bikes" && <span className="absolute inset-x-2 inset-y-3 grid grid-cols-2 place-items-center rounded-item border border-dashed border-line-strong text-ink-3 [&_svg]:size-6">{[0, 1, 2, 3].map((each) => <Bike key={each} className="rotate-90" />)}</span>}
          {kind === "cafe" && <><span className="absolute inset-x-2 top-3 grid h-14 place-items-center rounded-item border border-line-strong bg-surface-2 text-ink-3 [&_svg]:size-6"><Coffee /></span><span className="absolute inset-x-6 bottom-6 flex justify-between">{[0, 1, 2, 3].map((each) => <span key={each} className="size-6 rounded-full border border-line-strong bg-surface-2" />)}</span></>}
        </div>
      ))}
      {children}
    </div>
  );
}

/** The shore the line runs along. */
function Ground({ length }: { length: number }) {
  const height = HEAD + DEEP + FOOT;
  const middle = HEAD + DEEP / 2;
  const shore = Array.from({ length: Math.ceil(length / 60) + 2 }, (_, index) => `${index ? "L" : "M"}${index * 60} ${(height - 40 + Math.sin(index * 0.9) * 6 + Math.sin(index * 0.37) * 7).toFixed(1)}`).join("");
  const ridge = (lift: number) => Array.from({ length: Math.ceil(length / 60) + 2 }, (_, index) => `${index ? "L" : "M"}${index * 60} ${(lift + Math.sin(index * 0.7 + lift) * 5 + Math.sin(index * 0.31) * 8).toFixed(1)}`).join("");
  return (
    <svg aria-hidden width={length} height={height} className="absolute inset-0" fill="none" strokeLinejoin="round">
      {[34, 16, 2].map((lift, index) => <path key={lift} d={`${ridge(lift)}V-20H0Z`} fill="var(--rise)" fillOpacity="0.055" stroke="var(--contour)" strokeWidth={index ? 0.8 : 1.1} />)}
      <path d={`${shore}V${height}H0Z`} fill="var(--water)" />
      <path d={shore} stroke="var(--shallow)" strokeWidth="26" />
      <path d={`${shore}V${HEAD + DEEP}H0Z`} fill="var(--land)" />
      <path d={shore} stroke="var(--shore)" strokeWidth="1.25" />
      <path d={`M0 ${middle}H${length}`} stroke="var(--track)" strokeOpacity="0.35" strokeWidth="92" strokeDasharray="5 11" />
      {[-30, 30].map((side) => <path key={side} d={`M0 ${middle + side}H${length}`} stroke="var(--track)" strokeWidth="3" />)}
    </svg>
  );
}

/** Moves a long thing along in its frame. A finger scrolls it as it scrolls anything; a mouse takes hold of it and can throw it. */
function usePan(frame: RefObject<HTMLDivElement | null>, content: RefObject<HTMLDivElement | null>) {
  const spring = useRef<LiveSpring | null>(null);
  const pull = useRef<LiveSpring | null>(null);
  const release = useRef<(() => void) | null>(null);
  useEffect(() => {
    spring.current = createSpring(0, (x) => frame.current && (frame.current.scrollLeft = x), 0.5);
    pull.current = createSpring(0, (x) => content.current && (content.current.style.translate = `${x.toFixed(1)}px 0`), 0.2);
    // A finger or a wheel takes over from wherever it was going.
    const stop = () => spring.current?.velocity !== 0 && spring.current?.stop();
    const element = frame.current;
    element?.addEventListener("wheel", stop, { passive: true });
    element?.addEventListener("touchstart", stop, { passive: true });
    return () => {
      element?.removeEventListener("wheel", stop);
      element?.removeEventListener("touchstart", stop);
      release.current?.();
      spring.current?.stop();
      pull.current?.stop();
    };
  }, []);
  const most = () => (frame.current ? frame.current.scrollWidth - frame.current.clientWidth : 0);
  const inside = (x: number) => Math.max(0, Math.min(most(), x));
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const element = frame.current;
    if (!element || event.pointerType !== "mouse" || event.button !== 0 || release.current) return;
    spring.current!.stop();
    const start = { x: event.clientX, at: element.scrollLeft };
    const speed = velocityTracker();
    let caught = false;
    let letGoCursor: (() => void) | null = null;
    const onMove = (moved: globalThis.PointerEvent) => {
      if (!caught) {
        if (Math.abs(moved.clientX - start.x) < 5) return;
        caught = true;
        letGoCursor = holdCursor("grabbing");
      }
      speed.add(moved.timeStamp, moved.clientX);
      const raw = start.at + start.x - moved.clientX;
      element.scrollLeft = inside(raw);
      const past = raw - inside(raw);
      if (past !== 0 || pull.current!.value !== 0) pull.current!.jump(-rubberband(past, element.clientWidth * 0.4));
    };
    const end = () => {
      release.current = null;
      letGoCursor?.();
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      pull.current!.to(0, { response: 0.36 });
    };
    const onUp = (up: globalThis.PointerEvent) => {
      speed.add(up.timeStamp, up.clientX);
      end();
      if (!caught) return;
      addEventListener("click", (click) => (click.preventDefault(), click.stopPropagation()), { capture: true, once: true, signal: AbortSignal.timeout(60) });
      const thrown = -speed.velocity();
      if (Math.abs(thrown) < 40) return;
      spring.current!.jump(element.scrollLeft);
      spring.current!.to(inside(element.scrollLeft + project(thrown, 0.997)), { velocity: thrown, response: 0.7 });
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    release.current = end;
  };
  return {
    onPointerDown,
    busy: () => (spring.current?.velocity ?? 0) !== 0 && release.current === null,
    /** Brings a place into the middle. */
    to(x: number) {
      const element = frame.current;
      if (!element) return;
      const goal = inside(x - element.clientWidth / 2);
      if (still()) return spring.current!.jump(goal);
      if (spring.current!.velocity === 0) spring.current!.jump(element.scrollLeft);
      spring.current!.to(goal, { response: 0.5 });
    },
  };
}

/** Somebody's initials on their way: from their name to a seat, from one seat to another, or back again. */
function useFlights(root: RefObject<HTMLDivElement | null>) {
  const [flying, setFlying] = useState<ReadonlySet<number>>(new Set());
  const going = useRef(new Map<number, { ghost: HTMLElement; spring: LiveSpring; timer: number }>());
  useEffect(() => () => going.current.forEach(({ ghost, spring, timer }) => {
    clearTimeout(timer);
    spring.stop();
    ghost.remove();
  }), []);
  const launch = (person: number, text: string, from: HTMLElement | null, to: () => HTMLElement | null, wait: number) => {
    const last = going.current.get(person);
    const box = last?.ghost.getBoundingClientRect() ?? from?.getBoundingClientRect();
    if (last) {
      clearTimeout(last.timer);
      last.spring.stop();
      last.ghost.remove();
      going.current.delete(person);
    }
    if (!box || still() || !root.current) return setFlying((old) => without(old, person));
    const ghost = document.createElement("span");
    ghost.ariaHidden = "true";
    ghost.textContent = text;
    ghost.className = "raised-fill pointer-events-none fixed start-0 top-0 z-30 grid h-10 w-[42px] place-items-center text-caption font-semibold text-on-accent";
    const back = to()?.querySelector("[data-back]")?.cloneNode() as HTMLElement | undefined;
    back?.classList.replace("bg-line-strong", "bg-on-accent/45");
    ghost.append(back ?? "");
    root.current.append(ghost);
    const round = from?.dataset.chip === undefined ? 8 : 21;
    const draw = (t: number) => {
      const goal = to();
      const end = goal?.getBoundingClientRect() ?? box;
      const mix = (a: number, b: number) => a + (b - a) * t;
      // Up a little on the way, like something handed over.
      const lift = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) * Math.min(26, Math.hypot(end.x - box.x, end.y - box.y) * 0.12);
      ghost.style.translate = `${mix(box.x + box.width / 2, end.x + end.width / 2) - 21}px ${mix(box.y + box.height / 2, end.y + end.height / 2) - 20 - lift}px`;
      if (back) back.style.opacity = String(t);
      ghost.style.scale = String(mix(box.width, end.width) / 42);
      ghost.style.borderRadius = `${mix(round, goal?.dataset.chip === undefined ? 8 : 21)}px`;
    };
    const spring = createSpring(0, (t, speed) => {
      draw(t);
      if (t !== 1 || speed !== 0) return;
      ghost.remove();
      going.current.delete(person);
      setFlying((old) => without(old, person));
    }, 0.004);
    draw(0);
    const timer = window.setTimeout(() => spring.to(1, { response: 0.42, damping: 0.9 }), wait);
    going.current.set(person, { ghost, spring, timer });
    setFlying((old) => new Set(old).add(person));
  };
  return { flying, launch };
}
const without = (set: ReadonlySet<number>, item: number): ReadonlySet<number> => {
  if (!set.has(item)) return set;
  const next = new Set(set);
  next.delete(item);
  return next;
};

/* A boarding pass: it comes out of a slot, turns over under a finger, and its stub tears off along the holes. */
import { cn, createSpring, formatDate, holdCursor, type LiveSpring, project, still, useSettings, velocityTracker } from "@bisel/react";
import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode, type Ref } from "react";

import { chance, clock, lasts, seatOf, seated, span, town, type Ticket } from "./data.js";
import { wide } from "./geo.js";
import { Wordmark } from "./mark.js";
import { Calls } from "./times.js";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** How far it has to be pulled before the last hole gives. */
const TEAR = 104;
/** Where a torn stub comes to rest: a little lower, and not quite straight. */
const REST = { y: 30, angle: -2.4 };
/** Turns a piece of the pass. Only the side that's showing is drawn: Safari shows the back of a face with a mask on it, whatever it's told. */
const face = (piece: HTMLElement, angle: number) => {
  piece.style.transform = `perspective(1100px) rotateY(${angle.toFixed(2)}deg)`;
  piece.dataset.side = Math.cos((angle * Math.PI) / 180) < 0 ? "back" : "front";
};

export type PassHandle = { turn: () => void; tear: () => void; mend: () => void };
export type PassProps = { ticket: Ticket; onTorn: (torn: boolean) => void; onTurn?: (back: boolean) => void; ref?: Ref<PassHandle> };

export function Pass({ ticket, onTorn, onTurn, ref }: PassProps) {
  const root = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const stub = useRef<HTMLDivElement>(null);
  const slip = useRef<HTMLDivElement>(null);
  const [back, setBack] = useState(false);
  const torn = useRef(ticket.torn);
  const release = useRef<(() => void) | null>(null);
  const made = useRef<{ turn: LiveSpring; x: LiveSpring; y: LiveSpring; angle: LiveSpring } | null>(null);
  /** The point of the stub it's drawn around: where it's held, or its middle. */
  const grip = useRef({ x: 0, y: 0 });
  const latest = useRef({ onTorn, onTurn });
  useBeforePaint(() => {
    latest.current = { onTorn, onTurn };
  });

  const draw = () => {
    const now = made.current;
    if (!now || !stub.current || !slip.current || !body.current) return;
    const { x: gx, y: gy } = grip.current;
    stub.current.style.transform = `translate(${now.x.value.toFixed(2)}px, ${now.y.value.toFixed(2)}px) translate(${gx}px, ${gy}px) rotate(${now.angle.value.toFixed(3)}deg) translate(${-gx}px, ${-gy}px)`;
    face(body.current, now.turn.value);
    // On its own, the stub stays the way up it was.
    if (!torn.current) face(slip.current, now.turn.value);
  };
  useBeforePaint(() => {
    const now = { turn: createSpring(0, draw, 0.05), x: createSpring(0, draw, 0.05), y: createSpring(0, draw, 0.05), angle: createSpring(0, draw, 0.01) };
    made.current = now;
    const box = stub.current!;
    grip.current = { x: box.offsetWidth / 2, y: box.offsetHeight / 2 };
    if (torn.current) {
      now.y.jump(REST.y);
      now.angle.jump(REST.angle);
    }
    draw();
    return () => {
      release.current?.();
      Object.values(now).forEach((spring) => spring.stop());
    };
  }, []);

  const settle = (over: boolean, velocity?: number) => {
    const to = Math.round((made.current!.turn.value - (over ? 180 : 0)) / 360) * 360 + (over ? 180 : 0);
    if (still()) made.current!.turn.jump(to);
    else made.current!.turn.to(to, { response: 0.5, velocity });
    setBack(over);
    latest.current.onTurn?.(over);
  };
  /** Draws it around another of its points without moving it. */
  const regrip = (x: number, y: number) => {
    const { angle, x: left, y: top } = made.current!;
    const turned = (angle.value * Math.PI) / 180;
    const [dx, dy] = [x - grip.current.x, y - grip.current.y];
    const at = { x: left.value + (dx * Math.cos(turned) - dy * Math.sin(turned) - dx), y: top.value + (dx * Math.sin(turned) + dy * Math.cos(turned) - dy) };
    grip.current = { x, y };
    left.jump(at.x);
    top.jump(at.y);
  };
  const rest = (off: boolean, velocity = { x: 0, y: 0 }) => {
    const box = stub.current!;
    const [spin, turn] = [made.current!.angle.velocity, made.current!.angle.value];
    regrip(box.offsetWidth / 2, box.offsetHeight / 2);
    void turn;
    const { x, y, angle } = made.current!;
    const goal = off ? REST : { y: 0, angle: 0 };
    if (still()) return void (x.jump(0), y.jump(goal.y), angle.jump(goal.angle));
    x.to(0, { response: 0.5, damping: 0.86, velocity: velocity.x });
    y.to(goal.y, { response: 0.5, damping: 0.86, velocity: velocity.y });
    angle.to(goal.angle, { response: 0.6, damping: off ? 0.5 : 0.9, velocity: spin });
  };
  const comeOff = (off: boolean) => {
    if (!off && made.current) face(slip.current!, made.current.turn.value);
    torn.current = off;
    latest.current.onTorn(off);
  };
  useImperativeHandle(ref, () => ({
    turn: () => settle(!back),
    tear: () => {
      if (torn.current) return;
      const width = stub.current!.offsetWidth;
      regrip(width, 0);
      comeOff(true);
      rest(true, { x: 0, y: 420 });
    },
    mend: () => {
      if (!torn.current) return;
      rest(false);
      comeOff(false);
    },
  }));

  /** Taken by its upper part and pulled sideways, it turns over. */
  const onBodyDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || release.current) return;
    const { turn } = made.current!;
    const start = { x: event.clientX, y: event.clientY, at: turn.value };
    const width = event.currentTarget.offsetWidth;
    const speed = velocityTracker();
    let caught = false;
    let letGoCursor: (() => void) | null = null;
    listen(event.pointerId, (moved) => {
      const [x, y] = [moved.clientX - start.x, moved.clientY - start.y];
      if (!caught) {
        if (Math.abs(x) < 6 || Math.abs(x) < Math.abs(y)) return;
        caught = true;
        letGoCursor = holdCursor("grabbing");
      }
      speed.add(moved.timeStamp, moved.clientX);
      turn.jump(start.at + (x / width) * 180);
    }, (up) => {
      letGoCursor?.();
      if (!caught) return;
      if (up) speed.add(up.timeStamp, up.clientX);
      const thrown = (speed.velocity() / width) * 180;
      const goal = Math.round((turn.value + project(thrown, 0.99)) / 180);
      const near = Math.max(Math.round(start.at / 180) - 1, Math.min(Math.round(start.at / 180) + 1, goal));
      settle(near % 2 !== 0, thrown);
    });
  };

  /**
   * The stub, in a hand. While it's attached it hangs on the far end of the
   * holes, and gives more the harder it's pulled. Once the last one goes it's
   * wherever the hand is, and swings from it.
   */
  const onStubDown = (event: PointerEvent<HTMLElement>) => {
    const element = stub.current!;
    if (event.button !== 0 || release.current) return;
    const { x, y, angle } = made.current!;
    const box = root.current!.getBoundingClientRect();
    const home = { x: box.left + element.offsetLeft, y: box.top + element.offsetTop };
    const width = element.offsetWidth;
    // Where on the stub it's held, whichever way that has come to rest.
    const middle = { x: home.x + grip.current.x + x.value, y: home.y + grip.current.y + y.value };
    const turned = (-angle.value * Math.PI) / 180;
    const [ox, oy] = [event.clientX - middle.x, event.clientY - middle.y];
    const held = { x: grip.current.x + ox * Math.cos(turned) - oy * Math.sin(turned), y: grip.current.y + ox * Math.sin(turned) + oy * Math.cos(turned) };
    const start = { x: event.clientX, y: event.clientY };
    const speeds = [velocityTracker(), velocityTracker()];
    const hinge = held.x > width / 2 ? 0 : width;
    const sense = hinge === 0 ? 1 : -1;
    let caught = false;
    /** What was left between the stub and the hand as it came off, closing. */
    let behind = { x: 0, y: 0 };
    let closing: LiveSpring | null = null;
    let letGoCursor: (() => void) | null = null;
    let hand = { x: 0, y: 0 };
    let origin = { x: 0, y: 0 };
    const loose = () => {
      x.jump(origin.x + hand.x + behind.x);
      y.jump(origin.y + hand.y + behind.y);
    };
    listen(event.pointerId, (moved) => {
      hand = { x: moved.clientX - start.x, y: moved.clientY - start.y };
      if (!caught) {
        if (Math.hypot(hand.x, hand.y) < 4) return;
        caught = true;
        letGoCursor = holdCursor("grabbing");
        [x, y, angle].forEach((spring) => spring.jump(spring.value));
        if (torn.current) {
          regrip(held.x, held.y);
          origin = { x: x.value, y: y.value };
        } else regrip(hinge, 0);
      }
      speeds[0].add(moved.timeStamp, moved.clientX);
      speeds[1].add(moved.timeStamp, moved.clientY);
      if (!torn.current) {
        const pull = Math.hypot(hand.x * 0.7, Math.max(0, hand.y));
        const share = Math.min(1, pull / TEAR);
        const reach = Math.max(60, Math.abs(held.x - hinge));
        const asked = (Math.atan2(Math.max(0, hand.y) + Math.abs(hand.x) * 0.35, reach) * 180) / Math.PI;
        angle.jump(sense * asked * (0.22 + 0.6 * share * share));
        x.jump(hand.x * 0.05 * share);
        y.jump(Math.max(0, hand.y) * 0.08 * share);
        if (share < 1) return;
        // The last hole goes.
        comeOff(true);
        regrip(held.x, held.y);
        origin = { x: 0, y: 0 };
        behind = { x: x.value - hand.x, y: y.value - hand.y };
        const [bx, by] = [behind.x, behind.y];
        if (still()) behind = { x: 0, y: 0 };
        else {
          closing = createSpring(1, (left) => {
            behind = { x: bx * left, y: by * left };
            loose();
          }, 0.004);
          closing.to(0, { response: 0.22 });
        }
      }
      if (torn.current) {
        loose();
        const lean = -((held.x - width / 2) / width) * 20 + Math.max(-16, Math.min(16, speeds[0].velocity() / -55));
        angle.to(lean, { response: 0.55, damping: 0.42 });
      }
    }, () => {
      closing?.stop();
      letGoCursor?.();
      if (caught) rest(torn.current, { x: speeds[0].velocity(), y: speeds[1].velocity() });
    });
  };

  const listen = (pointer: number, onMove: (event: globalThis.PointerEvent) => void, onEnd: (event?: globalThis.PointerEvent) => void) => {
    const move = (event: globalThis.PointerEvent) => event.pointerId === pointer && onMove(event);
    const end = (event?: globalThis.PointerEvent) => {
      if (event && event.pointerId !== pointer) return;
      release.current = null;
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
      onEnd(event);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
    release.current = end;
  };

  const { journey } = ticket;
  const holes = (edge: "100%" | "0%") => {
    const cut = (size: number, x: string) => `radial-gradient(circle ${size}px at ${x} ${edge}, transparent 96%, #000)`;
    return { maskImage: `${cut(2.6, "50%")}, ${cut(9, "0%")}, ${cut(9, "100%")}`, maskSize: "12px 100%, 100% 100%, 100% 100%", maskPosition: "50% 0, 0 0, 0 0", maskComposite: "intersect" } as React.CSSProperties;
  };
  return (
    <div ref={root} className="relative [filter:drop-shadow(0_0_0.5px_rgb(0_0_0/0.35))_drop-shadow(0_1px_2px_rgb(0_0_0/0.1))_drop-shadow(0_10px_18px_rgb(0_0_0/0.12))]">
      <div onPointerDown={onBodyDown} data-side="front" className="relative h-92 cursor-grab touch-pan-y select-none [transform-origin:50%_0]" ref={body}>
        <Face style={holes("100%")} className="rounded-t-card"><Front ticket={ticket} /></Face>
        <Face style={holes("100%")} back className="rounded-t-card">
          <div className="grid h-full content-start gap-3 p-5">
            <p className="flex items-baseline justify-between text-title font-semibold text-ink">Stops<span className="text-small font-normal text-ink-3">{span(lasts(journey))}</span></p>
            <div className="-ms-2 grid gap-1.5">
              {journey.legs.map((leg, index) => <div key={index}>{index > 0 && <p className="ps-18 pb-1.5 text-caption text-ink-3">Change to {leg.service.name} {leg.service.id}</p>}<Calls leg={leg} /></div>)}
            </div>
          </div>
        </Face>
      </div>
      <div ref={stub} onPointerDown={onStubDown} className="relative h-33 cursor-grab touch-none select-none [transform-origin:0_0]">
        <div ref={slip} data-side="front" className="absolute inset-0 [transform-origin:50%_-23rem]">
          <Face style={holes("0%")} className="rounded-b-card">
            <div className="flex h-full items-center gap-4 px-5 pt-2">
              <Code text={ticket.id} />
              <div className="min-w-0">
                <p className="font-mono text-heading font-semibold text-ink">{ticket.id}</p>
                <p className="mt-0.5 text-small text-ink-2">{clock(journey.leaves)}, {town(journey.from).name}</p>
                <p className="text-caption text-ink-3">The conductor keeps this half</p>
              </div>
            </div>
          </Face>
          <Face style={holes("0%")} back className="rounded-b-card"><p className="grid h-full content-center px-5 pt-2 text-caption text-ink-3">Money back in full until the train leaves. Dogs travel free, and may have the window if nobody else wants it.</p></Face>
        </div>
      </div>
    </div>
  );
}

const Face = ({ back, className, style, children }: { back?: boolean; className?: string; style: React.CSSProperties; children: ReactNode }) => (
  <div className={cn("absolute inset-0 overflow-hidden bg-surface", back ? "-scale-x-100 [[data-side=front]>&]:invisible" : "[[data-side=back]>&]:invisible", className)} style={style}>{children}</div>
);

function Front({ ticket }: { ticket: Ticket }) {
  const { locale } = useSettings();
  const { journey, seats, people } = ticket;
  const leg = seated(journey);
  const coaches = [...new Set(seats.map((id) => seatOf(id).coach))];
  return (
    <div className="relative isolate flex h-full flex-col p-5">
      <svg aria-hidden viewBox="560 -30 420 260" preserveAspectRatio="xMidYMax slice" className="absolute inset-x-0 bottom-0 -z-1 h-56 w-full [mask-image:linear-gradient(transparent,#000)]" fill="none">{wide.contours.map((d, index) => <path key={index} d={d} fill="var(--rise)" fillOpacity="0.045" stroke="var(--contour)" strokeWidth="0.7" />)}</svg>
      <div className="flex items-center justify-between"><Wordmark small /><span className="text-small font-medium text-ink-2">{formatDate(ticket.date, locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span></div>
      <div className="mt-6 grid grid-cols-[auto_1rem_minmax(0,1fr)] gap-x-3">
        <Stop time={journey.leaves} name={town(journey.from).name} />
        <span /><span aria-hidden className="mx-auto -my-3 h-17 w-0.5 bg-(--route)" />
        <span className="self-center text-small text-ink-3">{span(lasts(journey))}<br />{journey.legs.map(({ service }) => `${service.name} ${service.id}`).join(", ")}</span>
        <Stop time={journey.arrives} name={town(journey.to).name} end />
      </div>
      <dl className="mt-auto grid grid-cols-[auto_auto_1fr] gap-x-6 gap-y-3 [&_dd]:text-title [&_dd]:font-semibold [&_dd]:text-ink [&_dt]:text-caption [&_dt]:text-ink-3">
        <div><dt>{coaches.length > 1 ? "Coaches" : "Coach"}</dt><dd>{leg && coaches.length ? coaches.join(", ") : "Any"}</dd></div>
        <div className="min-w-0"><dt>{seats.length === 1 ? "Seat" : "Seats"}</dt><dd>{seats.length ? seats.join(" ") : "Sit anywhere"}</dd></div>
        <div className="col-span-full min-w-0"><dt>{people.length === 1 ? "Passenger" : "Passengers"}</dt><dd className={cn("font-medium!", people.length > 3 ? "line-clamp-4 text-small!" : "line-clamp-2 text-body!")}>{people.join(", ")}</dd></div>
      </dl>
    </div>
  );
}

const Stop = ({ time, name, end }: { time: number; name: string; end?: boolean }) => (
  <>
    <span className="text-display font-semibold text-ink tabular-nums">{clock(time)}</span>
    <span aria-hidden className={cn("relative mx-auto mt-2.5 size-3.5 rounded-full border-3 border-(--route)", end ? "bg-(--route)" : "bg-surface")} />
    <span className="truncate pt-1.5 text-title font-semibold text-ink">{name}</span>
  </>
);

/** The railway's own mark for a ticket: a sun with a ray for each part of its reference. Nothing reads it but people. */
function Code({ text }: { text: string }) {
  return (
    <svg aria-hidden viewBox="-50 -50 100 100" className="size-22 shrink-0" stroke="var(--bisel-ink)" strokeWidth="2" strokeLinecap="round" fill="none">
      <circle r="13" stroke="var(--route)" strokeWidth="5" />
      {Array.from({ length: 48 }, (_, index) => {
        const angle = (index / 48) * Math.PI * 2;
        const long = 26 + Math.round(chance(`${text} ray ${index}`) * 4) * 5;
        return <path key={index} d={`M${(Math.cos(angle) * 22).toFixed(1)} ${(Math.sin(angle) * 22).toFixed(1)}L${(Math.cos(angle) * long).toFixed(1)} ${(Math.sin(angle) * long).toFixed(1)}`} />;
      })}
    </svg>
  );
}

/** Where passes come out. A new one feeds down out of it; asked for another, it draws the last one back in first. */
export function Printer({ ticket, fresh, children }: { ticket: Ticket | null; /** Just bought: it takes its time. */ fresh: boolean; children: (ticket: Ticket) => ReactNode }) {
  const paper = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(ticket);
  const motion = useRef<Animation | null>(null);
  const first = useRef(true);
  // The same pass with something changed on it is the same piece of paper.
  if (ticket && shown?.id === ticket.id && shown !== ticket) setShown(ticket);
  useBeforePaint(() => {
    if (shown?.id === ticket?.id) return;
    const element = paper.current;
    const from = element ? getComputedStyle(element).translate : "0px 0px";
    motion.current?.cancel();
    if (still() || !shown || !element) return setShown(ticket);
    const back = element.animate([{ translate: from === "none" ? "0px 0px" : from }, { translate: "0px -106%" }], { duration: 240, easing: "cubic-bezier(0.5, 0, 0.8, 0.6)", fill: "forwards" });
    motion.current = back;
    back.finished.then(() => setShown(ticket), () => {});
  }, [ticket?.id]);
  useBeforePaint(() => {
    const element = paper.current;
    const quiet = first.current && !fresh;
    first.current = false;
    motion.current?.cancel();
    if (!element || !shown || still() || quiet) return;
    motion.current = fresh
      ? element.animate([{ translate: "0px -106%" }, { translate: "0px -70%", offset: 0.27 }, { translate: "0px -70%", offset: 0.33 }, { translate: "0px -33%", offset: 0.6 }, { translate: "0px -33%", offset: 0.66 }, { translate: "0px 0px" }], { duration: 1500, delay: 260, fill: "backwards", easing: "linear" })
      : element.animate([{ translate: "0px -106%" }, { translate: "0px 0px" }], { duration: 460, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  }, [shown?.id]);
  return (
    <div className="relative">
      <div aria-hidden className="relative z-1 mx-auto h-4 w-[23.5rem] max-w-full rounded-full bg-surface-3 shadow-[inset_0_0_0_1px_var(--bisel-line-strong),0_1px_0_var(--bisel-bevel-inner)]"><span className="absolute inset-x-3 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ink/80 shadow-[inset_0_1px_1px_rgb(0_0_0/0.6)]" /></div>
      <div className="-mt-2 grid min-h-137 grid-cols-[minmax(0,21.5rem)] justify-center px-2 [clip-path:inset(0_-100vw_-100vh)]">
        {shown && <div ref={paper} key={shown.id}>{children(shown)}</div>}
      </div>
    </div>
  );
}

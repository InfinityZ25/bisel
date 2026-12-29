/*
 * Your arm. One large thing under the thumb: press and it's a bid for what it
 * says, hold and it climbs, throw it up and it jumps, pull it away and it was
 * nothing. While it's down nobody else can bid, so it never costs more than it
 * said. And only what was meant for it counts: not the second half of a double
 * press, not a finger on its way home from the bottom edge.
 */
import { Kbd, Ticker, cn, createSpring, deny, sound, touch, velocityTracker } from "@bisel/react";
import { useEffect, useImperativeHandle, useRef, useState, type RefObject } from "react";

import type { Engine, Room } from "./engine.js";
import { carried } from "./keep.js";
import { costs, pounds, up } from "./money.js";
import { BLINK } from "./sale.js";
import { JUMP, nextClimb, swing, type Swing } from "./throw.js";

export type Status = "ready" | "with" | "promise" | "broke" | "own" | "rest";
export function statusOf({ state, promised, afford, broken }: Room): Status {
  if (state.entry.reserve !== undefined) return "own";
  if (state.phase === "sold" || state.phase === "passed" || state.phase === "over") return "rest";
  if (state.leader === "you") return "with";
  if (state.ask > afford) return "broke";
  return !broken && state.ask > promised ? "promise" : "ready";
}
/** How long you have to mean it. */
const MEANT = 1200;
/** As much of the bottom as a phone listens to by itself. */
const HOME = 28;
/** After the page has put your hand on it, a key was still meant for what had it before. */
const HANDED = 800;
const INTERACTIVE = "a, button, input, select, textarea, [role=dialog], [role=slider], [contenteditable]";

export type Grip = { take: () => void };
export type PaddleProps = {
  engine: Engine;
  room: Room;
  number: number;
  /** Puts your hand on it, for a page that knows where it belongs. */
  grip: RefObject<Grip | null>;
  /** Something to be said about it, in words. */
  onNote: (text: string) => void;
  /** What it would bid if it came down now. Shown where no hand is in the way. */
  now: Swing | null;
  onSwing: (now: Swing | null) => void;
};
export function Paddle({ engine, room, number, grip, onNote, now, onSwing }: PaddleProps) {
  const status = statusOf(room);
  const { ask, price } = room.state;
  const most = room.broken ? room.afford : Math.min(room.afford, room.promised);
  const [meaning, setMeaning] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const thing = useRef<HTMLSpanElement>(null);
  // What the hand needs to know, and nobody has to draw.
  const latest = useRef<Latest>({ status, ask, most, price, was: null });
  useEffect(() => {
    const { was, ...before } = latest.current;
    latest.current = { status, ask, most, price, was: before.ask === ask && before.status === status ? was : { ...before, at: performance.now() } };
  });
  const [arm] = useState(() => createArm({ engine, latest, thing, button, setNow: onSwing, setMeaning, onNote }));
  useEffect(() => arm.live(), [arm]);
  useEffect(() => arm.settle(status), [arm, status]);
  useImperativeHandle(grip, () => ({ take: arm.take }), [arm]);

  const won = status === "rest" && room.state.phase === "sold" && room.state.leader === "you" && room.state.entry.reserve === undefined;
  const shown = now?.amount ?? (status === "with" || won ? price! : ask);
  const words = now ? { bid: "Bid", more: "Make it", jump: "Straight to", off: "Let go, and it was nothing" }[now.way] : { ready: room.state.phase === "shown" ? "Open at" : "Bid", with: "It’s with you at", promise: meaning ? "Keep holding" : "Past your promise", broke: "The purse says no", own: "This one’s yours", rest: won ? "It’s yours, for" : room.state.phase === "over" ? "That’s all" : "And breathe" }[status];
  const figure = won || (status !== "own" && status !== "rest" && now?.way !== "off");
  const label = { ready: `Bid ${pounds(ask)}`, with: `It’s with you at ${pounds(price ?? 0)}`, promise: `Past your promise. Hold to bid ${pounds(ask)} anyway`, broke: "You can’t afford the next bid", own: "This lot is yours: you can’t bid on it", rest: "Wait for the next lot" }[status];
  return (
    <div className="gavel-arm" data-status={status} data-won={won || undefined} data-way={now?.way}>
      <p aria-hidden className="gavel-hint gavel-hint-start"><Kbd>Space</Kbd><span>bids. Hold it for more</span></p>
      <button ref={button} type="button" aria-label={label} aria-describedby={figure ? "gavel-allin" : undefined} aria-disabled={status !== "ready" && status !== "promise"} data-sound="none" className="gavel-grip" onPointerDown={arm.down} onPointerMove={arm.move} onPointerUp={arm.up} onPointerCancel={arm.cancel} onKeyDown={arm.keyDown} onKeyUp={arm.keyUp} onBlur={arm.left} onClick={arm.click} onContextMenu={(event) => event.preventDefault()}>
        {/* Where a press counts: the blade and a little round it, and never the edge of the screen. */}
        <span className="gavel-hit" />
        <span ref={thing} className="gavel-paddle" data-hop="0.7" data-goes="paddle" data-meaning={meaning || undefined} style={{ "--meant": `${MEANT}ms` } as React.CSSProperties}>
          <span className="gavel-stick" />
          <span className={cn("gavel-blade", status === "ready" && now?.way !== "off" ? "raised-fill" : "raised")}>
            {now?.way !== "off" && <span className="gavel-blade-no tabular-nums">{number}</span>}
            <span className="gavel-blade-word">{words}</span>
            {figure && <><span className="gavel-blade-sum"><Ticker>{pounds(shown)}</Ticker></span><span id="gavel-allin" className="gavel-blade-all tabular-nums">{pounds(costs(shown))} all in</span></>}
          </span>
        </span>
      </button>
      <p aria-hidden className="gavel-hint gavel-hint-end"><Kbd>↑</Kbd><span>throws it up, to {pounds(Math.min(up(ask, JUMP), Math.max(ask, most)))}</span></p>
    </div>
  );
}

type Seen = { status: Status; ask: number; most: number; price: number | null };
type Latest = Seen & { /** What it said before that, and when it changed. */ was: (Seen & { at: number }) | null };
type Parts = {
  engine: Engine;
  latest: RefObject<Latest>;
  thing: RefObject<HTMLSpanElement | null>;
  button: RefObject<HTMLButtonElement | null>;
  setNow: (now: Swing | null) => void;
  setMeaning: (meaning: boolean) => void;
  onNote: (text: string) => void;
};
/** Where it is while nobody touches it: raised when it's with you, and half down when it can't. */
const heights: Record<Status, number> = { ready: 0, with: -30, promise: 14, broke: 26, own: 40, rest: 10 };

function createArm({ engine, latest, thing, button, setNow, setMeaning, onNote }: Parts) {
  type Held = { id: number | "key"; at: number; x: number; y: number; ask: number; most: number; dx: number; dy: number; said: Swing };
  let held: Held | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let meant: ReturnType<typeof setTimeout> | undefined;
  let status: Status = "ready";
  /** What has it down: a key, or one finger of several. */
  let by: number | "key" | null = null;
  /** Until when keys are for something else. */
  let handed = 0;
  /** What you were looking at. A figure that changed a blink ago hasn't been read yet, and it's the one before it that's meant: if that's gone, nothing is bid. */
  const meantBy = (): Seen => {
    const { was, ...is } = latest.current;
    return was?.status === "ready" && was.ask < is.ask && (is.status === "ready" || is.status === "promise" || is.status === "broke") && performance.now() - was.at < BLINK - 60 ? was : is;
  };
  const speed = velocityTracker();
  const lift = createSpring(0, (value, going) => {
    if (thing.current) thing.current.style.transform = `translateY(${value.toFixed(2)}px) rotate(${(-Math.max(-60, Math.min(30, value)) * 0.09 + Math.max(-4, Math.min(4, going * 0.0022))).toFixed(2)}deg)`;
  }, 0.1);
  /** Where there's little room above it, it goes up less: whoever sits there wants to see too. */
  const height = (is: Status) => heights[is] * (is === "with" && button.current && button.current.offsetHeight < 170 ? 0.35 : 1);
  const rest = (how = { damping: 0.62, response: 0.42 }) => lift.to(height(status), how);

  function measure() {
    if (!held) return;
    const next = swing({ ask: held.ask, most: held.most, held: performance.now() - held.at, x: held.dx, y: held.dy, speed: speed.velocity() });
    const { said } = held;
    if (next.way !== said.way || next.amount !== said.amount) {
      if (next.way === "more" && (next.steps > said.steps || said.way === "bid")) {
        sound("detent", { pitch: next.steps * 1.5 - 3, from: button.current });
        touch("tick");
      } else if (next.way !== said.way) sound(next.way === "off" ? "close" : next.way === "jump" ? "open" : "tick", { volume: 0.7, from: button.current });
      held.said = next;
      setNow(next);
    }
    clearTimeout(timer);
    // It climbs with the time, so it has to look again by itself.
    if (next.way === "bid" || next.way === "more") timer = setTimeout(measure, Math.max(16, nextClimb(performance.now() - held.at) - (performance.now() - held.at) + 4));
  }
  /** What can't be done says so, and says what can. */
  function no() {
    const { status: is, price } = latest.current;
    if (is === "rest") return;
    if (is === "with") {
      sound("tick", { pitch: -5, from: button.current });
      lift.to(height("with") - 7, { damping: 0.5, response: 0.2 });
      setTimeout(() => !held && rest(), 110);
      return onNote(`It’s already with you at ${pounds(price!)}. Sit on your hands.`);
    }
    deny(thing.current);
    onNote(is === "own" ? "You can’t bid on your own things. People have tried." : "That’s more than there is in the purse. The house can tell.");
  }
  const deaf = (id: number | "key") => engine.deaf || (id === "key" && performance.now() < handed);
  function start(id: number | "key", x = 0, y = 0) {
    if (held || meant || deaf(id)) return;
    by = id;
    const { status: is, ask, most } = meantBy();
    if (is === "promise") {
      engine.hand(true);
      setMeaning(true);
      sound("press", { pitch: -5, from: button.current });
      lift.to(20, { response: 0.2 });
      meant = setTimeout(() => {
        meant = undefined;
        setMeaning(false);
        engine.hand(false);
        engine.push();
        sound("warn", { from: button.current });
        touch("warn");
        onNote("Right. That promise is broken. The paddle’s yours again.");
      }, MEANT);
      return;
    }
    if (is !== "ready") return no();
    engine.hand(true);
    held = { id, at: performance.now(), x, y, ask, most, dx: 0, dy: 0, said: { amount: ask, steps: 0, way: "bid" } };
    speed.reset();
    speed.add(performance.now(), y);
    sound("press", { from: button.current });
    touch("press");
    lift.to(9, { response: 0.14, damping: 0.9 });
    setNow(held.said);
    measure();
  }
  function unmean() {
    if (!meant) return false;
    clearTimeout(meant);
    meant = undefined;
    setMeaning(false);
    engine.hand(false);
    rest();
    onNote("Good. Hold it longer if you mean it.");
    return true;
  }
  function drop() {
    held = null;
    clearTimeout(timer);
    setNow(null);
  }
  function give(amount: number, way: Swing["way"]) {
    drop();
    const came = engine.bid(amount);
    if (came === "bid") {
      sound(way === "jump" ? "whoosh" : "pop", { pitch: way === "jump" ? 2 : 4, from: button.current });
      sound("good", { volume: 0.35, delay: 40, from: button.current });
      touch("good");
      lift.to(height("with"), { damping: 0.42, response: 0.36, velocity: way === "jump" ? -1500 : -640 });
      return;
    }
    rest();
    if (came === "yours") return no();
    sound("bad", { volume: 0.6, from: button.current });
    onNote(came === "late" ? `Someone was there first. It’s ${pounds(latest.current.ask)} now, and you haven’t bid.` : "The hammer was down. That didn’t count.");
  }
  const cancel = () => {
    if (unmean() || !held) return;
    drop();
    engine.hand(false);
    rest();
  };
  /** Only by what has it down: the end of a press that began somewhere else is nothing. */
  function finish(id: number | "key") {
    if (by !== id) return;
    by = null;
    if (unmean() || !held) return;
    // As it was seen: what the figure said when the hand let go is what's bid.
    const { amount, way } = held.said;
    if (amount === null) return cancel();
    give(amount, way);
  }
  function jump() {
    if (deaf("key")) return;
    const { status: is, ask, most } = meantBy();
    if (is !== "ready") return no();
    engine.hand(true);
    give(swing({ ask, most, held: 0, x: 0, y: -200, speed: -2000 }).amount!, "jump");
  }
  type Key = { key: string; repeat: boolean; preventDefault: () => void };
  const keyDown = (event: Key) => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat) start("key");
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!event.repeat && !held) jump();
    } else if (event.key === "Escape" && held) {
      event.preventDefault();
      cancel();
    }
  };
  const keyUp = (event: Key) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    finish("key");
  };
  return {
    keyDown, keyUp, cancel,
    /** A key that's down is let go of when the focus leaves. A hand isn't: Safari takes the focus from a button by pressing it. */
    left: () => void (by === "key" && cancel()),
    /** Your hand is on it, because the page put it there. What had it before is often pressed twice. */
    take() {
      button.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
      handed = performance.now() + HANDED;
    },
    down(event: React.PointerEvent<HTMLButtonElement>) {
      // The very bottom belongs to the phone: a finger that begins there is on its way home.
      if (event.button || held || (event.pointerType === "touch" && event.clientY > innerHeight - HOME)) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      start(event.pointerId, event.clientX, event.clientY);
    },
    move(event: React.PointerEvent) {
      if (!held || held.id !== event.pointerId) return;
      held.dx = event.clientX - held.x;
      held.dy = event.clientY - held.y;
      speed.add(performance.now(), event.clientY);
      // It comes along with the hand, less and less.
      const pull = held.dy < 0 ? -110 * (1 - Math.exp(held.dy / 110)) : 60 * (1 - Math.exp(-held.dy / 80));
      lift.to(9 + pull, { response: 0.12, damping: 1 });
      measure();
    },
    up(event: React.PointerEvent) {
      if (held?.id === event.pointerId) measure();
      finish(event.pointerId);
    },
    /** From something that doesn't press but only says so: a screen reader, a switch. */
    click(event: React.MouseEvent) {
      if (event.detail !== 0 || held) return;
      start("key");
      finish("key");
    },
    settle(next: Status) {
      const was = status;
      status = next;
      if (held && next !== "ready") {
        drop();
        engine.hand(false);
      }
      if (!held && !meant && was !== next) rest(next === "with" ? { damping: 0.42, response: 0.36 } : { damping: 0.8, response: 0.5 });
    },
    /** Anywhere in the room the space bar is your arm, unless it's something else's just then. */
    live() {
      const own = (event: KeyboardEvent) => event.target instanceof Element && event.target.closest(INTERACTIVE);
      const down = (event: KeyboardEvent) => void (!own(event) && !event.metaKey && !event.ctrlKey && !event.altKey && event.key !== "Enter" && keyDown(event));
      const release = (event: KeyboardEvent) => void (!own(event) && event.key === " " && keyUp(event));
      addEventListener("keydown", down);
      addEventListener("keyup", release);
      addEventListener("blur", cancel);
      // It comes up from under the table, unless you've brought it with you.
      lift.jump(height(status) + (carried("paddle") ? 0 : 300));
      rest({ damping: 0.72, response: 0.5 });
      return () => {
        removeEventListener("keydown", down);
        removeEventListener("keyup", release);
        removeEventListener("blur", cancel);
        cancel();
        clearTimeout(timer);
        lift.stop();
      };
    },
  };
}

/* The room, while it's happening. What matters is large, what's next is under your thumb, and the hammer comes for all of it. */
import { Button, IconButton, Meter, SoundToggle, prefersReducedMotion, sound } from "@bisel/react";
import { ArrowLeft, ChevronsRight } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";

import { bidderOf } from "./bidders.js";
import { createDust } from "./dust.js";
import { createEngine, playOut, posed, resume, type Engine, type Room as RoomState } from "./engine.js";
import { createHammer, type Hammer } from "./hammer.js";
import { chairOf, promiseOf, settle } from "./house.js";
import { carried, change, getHouse, go, pose, useHouse } from "./keep.js";
import { costs, pounds } from "./money.js";
import { useSeat } from "./one.js";
import { Paddle, type Grip } from "./paddle.js";
import css from "./room.css?inline";
import { FALL, type Happened, type SaleState } from "./sale.js";
import { PaddleSign } from "./seat.js";
import { Seats } from "./seats.js";
import { Stage } from "./stage.js";
import { fetchThing } from "./still.js";
import { strike, struck } from "./strike.js";
import type { Swing } from "./throw.js";
import { Ticket, isYours } from "./ticket.js";
import { createVoice } from "./voice.js";

export type RoomProps = { /** "step" waits for a test to move the clock, "sold" is held still for a picture. */ detail: string; settings: ReactNode };
export default function Room(props: RoomProps) {
  const [where, take] = useSeat(props.detail === "sold");
  // Whoever takes the chair back reads the books again: it went on somewhere else.
  return where === "elsewhere" ? <Elsewhere onTake={take} /> : <Seated {...props} here={where === "here"} />;
}

/** There's one of you, and it's sitting in another window. */
function Elsewhere({ onTake }: { onTake: () => void }) {
  return (
    <main id="bisel-main" tabIndex={-1} className="gavel-elsewhere">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <PaddleSign number={chairOf(getHouse().standing).paddle} className="h-28" />
      <h1 className="text-heading font-semibold">You’re already sitting down</h1>
      <p className="max-w-[36ch] text-body text-pretty text-ink-2">In another window, with the same paddle. If you bid from both, one of you will win and the other will want to know why.</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2.5">
        <Button variant="primary" onClick={onTake}>Sit here instead</Button>
        <Button onClick={() => go("desk")}>Back to the desk</Button>
      </div>
    </main>
  );
}

function Seated({ detail, settings, here }: RoomProps & { here: boolean }) {
  const still = detail === "sold";
  const [undo] = useState(() => (still ? pose(posed()) : null));
  const [engine] = useState(() => (still ? createEngine({ byHand: true }) : resume({ byHand: detail === "step" })));
  useEffect(() => () => undo?.(), [undo]);
  const room = useSyncExternalStore(engine.subscribe, () => engine.room, () => engine.room);
  const { pace } = useHouse();
  useEffect(() => engine.pace(pace), [engine, pace]);
  const root = useRef<HTMLDivElement>(null);
  const ticket = useRef<HTMLDivElement>(null);
  const grip = useRef<Grip>(null);
  const [swing, setSwing] = useState<Swing | null>(null);
  const [note, setNote] = useState<{ text: string; at: number }>({ text: "", at: 0 });
  const said = useCallback((text: string) => setNote((now) => ({ text, at: now.at + 1 })), []);
  const { aloud, shout, tell } = useAloud(engine);
  useStandstill(engine, here);
  useHappenings({ engine, root, ticket, tell, still });
  useEffect(() => {
    if (!note.text) return;
    const timer = setTimeout(() => setNote((now) => (now.at === note.at ? { ...now, text: "" } : now)), 3600);
    return () => clearTimeout(timer);
  }, [note]);
  // Your hand is on it from the start.
  useEffect(() => grip.current?.take(), []);

  const { state } = room;
  const { phase, lot, index } = state;
  // What came along from the desk is put down already.
  const [came] = useState(() => (carried(lot.id) ? lot.id : null));
  const between = phase === "sold" || phase === "passed";
  const slow = phase === "once" ? 1 : phase === "twice" || phase === "falling" ? 2 : 0;
  const byHand = pace === "hand" && (phase === "shown" || phase === "open" || phase === "once" || phase === "twice") && !(phase === "open" && state.price === null);
  return (
    <div ref={root} className="gavel-room" data-phase={phase} data-slow={slow || undefined} data-held={room.held || undefined} data-posed={still || undefined}>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <header className="gavel-roomtop">
        <IconButton label="Leave the room" onClick={() => go("desk", undefined, { carry: [lot.id, "paddle"] })}><ArrowLeft aria-hidden /></IconButton>
        <h1 className="gavel-roomname"><span className="truncate">{engine.sale.name}</span></h1>
        <Lots state={state} total={room.total} />
        <Promise room={room} />
        <span className="flex items-center gap-1"><SoundToggle variant="ghost" />{settings}</span>
      </header>
      <main id="bisel-main" tabIndex={-1} className="gavel-floor">
        <section className="gavel-stage" aria-label={`Lot ${index + 1}`}>
          <Stage lot={lot} came={came === lot.id} />
          <p className="gavel-condition">{lot.condition}</p>
        </section>
        <Says state={state} held={room.held} />
        <div ref={ticket} className="gavel-slot" style={{ "--filed": Math.min(4, index) } as React.CSSProperties}><Ticket room={room} house={engine.house} arm={swing} /></div>
        <Seats state={state} />
        <span aria-hidden className="gavel-dusk" />
        <div className="gavel-hand">
          <p className="gavel-note" data-shown={note.text ? "" : undefined}>{note.text || " "}</p>
          <Paddle engine={engine} room={room} number={chairOf(engine.house.standing).paddle} grip={grip} onNote={said} now={swing} onSwing={setSwing} />
        </div>
        {(between || byHand || phase === "shown") && (
          <Onward engine={engine} grip={grip} says={between ? (index + 1 < room.total ? "Next lot" : "The bill, please") : phase === "shown" ? "Begin" : phase === "open" ? "Going once" : phase === "once" ? "Going twice" : "Let it fall"} />
        )}
      </main>
      <div data-hammer className="gavel-over gavel-over-all" />
      <p aria-live="polite" className="sr-only">{note.text || aloud}</p>
      <p aria-live="assertive" className="sr-only">{shout}</p>
    </div>
  );
}

/** For whoever doesn't wait for him. Its words change under the finger, and the second half of a double press was meant for the ones before. */
const READ = 450;
function Onward({ engine, grip, says }: { engine: Engine; grip: RefObject<Grip | null>; says: string }) {
  const since = useRef(0);
  useEffect(() => void (since.current = performance.now()), [says]);
  return (
    <Button size="sm" variant="secondary" icon={<ChevronsRight aria-hidden />} className="gavel-on" onClick={(event) => {
      if (event.detail > 1 || performance.now() - since.current < READ) return;
      engine.onward();
      grip.current?.take();
    }}>{says}</Button>
  );
}

/** One place for each lot: what became of it, and where we are. */
function Lots({ state, total }: { state: SaleState; total: number }) {
  return (
    <ol className="gavel-lots" data-hop="0.4" aria-label={`Lot ${state.index + 1} of ${total}`}>
      {Array.from({ length: total }, (_, index) => {
        const result = state.results[index];
        return (
          <li key={index} aria-hidden={!result || undefined} data-is={result ? (isYours(result) ? "yours" : result.to ? "sold" : "passed") : index === state.index ? "now" : undefined}>
            {result && <span className="sr-only">Lot {index + 1}: {result.to ? `${pounds(result.price)}, to ${result.to === "you" ? "you" : bidderOf(result.to).called}` : "not sold"}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** What you said you'd spend, and how much of it is spoken for. */
function Promise({ room }: { room: RoomState }) {
  const { leader, price, entry, results, index } = room.state;
  // Once it's sold it's spent, and only once.
  const at = leader === "you" && price && entry.reserve === undefined && results.length === index ? costs(price) : 0;
  return (
    <div className="gavel-promise" data-hop="0.4" data-over={room.spent + at > room.promise || undefined}>
      <span className="text-small whitespace-nowrap text-ink-3 tabular-nums">{pounds(room.spent + at)} of {pounds(room.promise)}</span>
      <Meter label="Of what you promised yourself" parts={[{ label: "Spent", value: room.spent }, { label: "If it’s yours", value: at, tone: "estimate" }]} max={Math.max(room.promise, room.spent + at, 1)} format={pounds} />
    </div>
  );
}

/** The auctioneer. The less he says, the larger. What he adds after the hammer is only said. */
function Says({ state: { said: he, index }, held }: { state: SaleState; held: boolean }) {
  const said: SaleState["said"] = held ? { text: "In your own time. He’s polishing the hammer.", weight: 0 } : he;
  // Fifty-eight is one word, and it isn't broken in two.
  const text = said.text.replaceAll("-", "-\u2060");
  const [, first, rest] = said.weight === 3 ? /^(.+?[.!]) ?(.*)$/.exec(text)! : [, text, ""];
  return <div className="gavel-says" aria-hidden><p key={`${index}${said.text}`} data-weight={said.weight}>{first}{rest && <span>{rest}</span>}</p></div>;
}

/** What's worth reading aloud, and no more than that: every bid would be a torrent. */
function useAloud(engine: Engine) {
  const [aloud, setAloud] = useState("");
  const [shout, setShout] = useState("");
  const last = useRef(0);
  const tell = useCallback((event: Happened, state: Readonly<SaleState>) => {
    const { price, leader, lot, ask } = state;
    const who = leader && leader !== "you" ? bidderOf(leader).called : "you";
    if (event.kind === "lot") setAloud(`${state.said.text || `Lot ${state.index + 1}. ${lot.title}.`} The house says ${pounds(lot.estimate[0])} to ${pounds(lot.estimate[1])}.`);
    if (event.kind === "back") setAloud(`Lot ${state.index + 1}. ${lot.title}. ${state.said.text} Next is ${pounds(ask)}.`);
    if (event.kind === "bid") {
      const mine = event.bid.by === "you";
      const beaten = !mine && state.bids[1]?.by === "you";
      if (mine || beaten || performance.now() - last.current > 5000) {
        last.current = performance.now();
        setAloud(mine ? `${pounds(event.bid.amount)}, with you.` : `${pounds(event.bid.amount)}, ${who}. ${beaten ? `You’re out. ` : ""}Next is ${pounds(ask)}.`);
      }
    }
    if (event.kind === "once") setAloud(`Going once at ${pounds(price!)}, to ${who}.`);
    if (event.kind === "twice") setShout(`Going twice, to ${who}.`);
    if (event.kind === "caught") setShout("The hammer’s waiting for you.");
    if (event.kind === "sold") setShout(event.to === "you" ? `Sold, to you, for ${pounds(event.price)}.` : `Sold for ${pounds(event.price)}, to ${bidderOf(event.to).called}.`);
    if (event.kind === "passed") setShout("Not sold.");
  }, []);
  void engine;
  return { aloud, shout, tell };
}

/** Nothing is sold behind something that's open over it, nor in two windows at once. */
function useStandstill(engine: Engine, here: boolean) {
  useLayoutEffect(() => engine.hold("elsewhere", !here), [engine, here]);
  useEffect(() => {
    const look = () => engine.hold("busy", document.querySelector("dialog[open], [popover][role=dialog]:popover-open, [popover]:popover-open [role=menu]") !== null);
    // It doesn't bubble, but it does come past.
    document.addEventListener("toggle", look, true);
    return () => {
      document.removeEventListener("toggle", look, true);
      engine.hold("busy", false);
    };
  }, [engine]);
}

/** Everything that isn't React's: the hammer, the noise, and the end of it. */
function useHappenings({ engine, root, ticket, tell, still }: { still: boolean; engine: Engine; root: React.RefObject<HTMLDivElement | null>; ticket: React.RefObject<HTMLDivElement | null>; tell: (event: Happened, state: Readonly<SaleState>) => void }) {
  useLayoutEffect(() => {
    const room = root.current!;
    const [dusty, canvas] = ["gavel-dust", "gavel-hammer"].map((name) => {
      const made = document.createElement("canvas");
      made.className = name;
      made.ariaHidden = "true";
      room.querySelector("[data-hammer]")!.append(made);
      return made;
    });
    const hammer: Hammer = createHammer(canvas, { still: prefersReducedMotion });
    const dust = createDust(dusty);
    /** What colour it is says whether it's evening, and then only the lamp shows it. */
    const settleDust = () => {
      const color = getComputedStyle(dusty).color;
      const [box, own] = [room.querySelector(".gavel-stage")!.getBoundingClientRect(), room.getBoundingClientRect()];
      dust.ready(color, Number(/\d+/.exec(color)![0]) > 160 ? { x: box.right - own.x - box.width * 0.24, y: box.y - own.y + box.height * 0.3 } : null);
    };
    const voice = createVoice();
    /** Where it comes down: beside the figure, on the lot's own ticket. */
    const spot = () => {
      const block = ticket.current!.querySelector<HTMLElement>("[data-block]")!;
      const at = { x: block.offsetWidth / 2, y: block.offsetHeight / 2 };
      // Where it lies, and not where it happens to be: the ticket may be on its way still.
      for (let each: HTMLElement | null = block; each && each !== room; each = each.offsetParent as HTMLElement | null) {
        at.x += each.offsetLeft;
        at.y += each.offsetTop;
      }
      return at;
    };
    let leave: ReturnType<typeof setTimeout> | undefined;
    const stop = engine.begin((event, state) => {
      tell(event, state);
      if (still) return;
      switch (event.kind) {
        case "say":
          return voice.say(state.said.text, state.said.weight);
        case "lot":
          hammer?.away();
          voice.hold(0);
          return sound("drop", { pitch: -4, volume: 0.7, from: -0.4, delay: 200 });
        case "bid":
          hammer?.away();
          voice.hold(0);
          if (event.bid.by !== "you") sound("tap", { pitch: 5, volume: 0.6, from: room.querySelector(`[data-seat="${event.bid.by}"]`) });
          return;
        case "out":
          return sound("tick", { pitch: -7, volume: 0.35, from: room.querySelector(`[data-seat="${event.who}"]`) });
        case "once":
          hammer?.raise(spot(), 1);
          sound("whoosh", { pitch: -7, volume: 0.35, from: 0.5 });
          return voice.hold(0.3);
        case "twice":
          hammer?.raise(spot(), 2);
          settleDust();
          return voice.hold(0.8);
        case "fall":
          return hammer?.fall(FALL);
        case "caught":
          hammer?.halt();
          return sound("bad", { pitch: 7, volume: 0.4 });
        case "sold": {
          voice.hold(0);
          const at = spot();
          const own = room.getBoundingClientRect();
          strike(room, { x: at.x + own.x, y: at.y + own.y }, ticket.current, dust);
          if (event.to === "you") sound("level", { delay: 420, volume: 0.6 });
          return;
        }
        case "passed":
          hammer?.away();
          return voice.hold(0);
        case "over": {
          // The ticket turns into the bill, and what's yours comes with it.
          leave = setTimeout(() => {
            const now = getHouse();
            change(settle(now, state.results, promiseOf(now)).house);
            go("bill", undefined, { quietly: true, carry: ["paper", ...state.results.filter(isYours).map(({ lot }) => lot)] });
          }, 0);
        }
      }
    });
    // Somebody came back to it in the middle: it's in the air where it was.
    const { phase, ends, now } = engine.room.state;
    if (phase === "once") hammer?.raise(spot(), 1);
    if (phase === "twice" || phase === "falling") {
      hammer?.raise(spot(), 2);
      settleDust();
    }
    if (phase === "falling") hammer?.fall(Math.max(60, ends - now));
    // Held where it has just sprung off the paper again.
    let held: ReturnType<typeof setTimeout> | undefined;
    if (still) {
      playOut(engine);
      void fetchThing(engine.room.state.lot.id).then(() => (held = setTimeout(() => {
        if (!canvas.isConnected) return;
        const at = spot();
        const own = room.getBoundingClientRect();
        struck(room, { x: at.x + own.x, y: at.y + own.y });
        hammer?.pose(at, 0.3, 14);
      }, 150)));
    }
    return () => {
      stop();
      clearTimeout(held);
      voice.stop();
      hammer?.stop();
      dust.stop();
      dusty.remove();
      canvas.remove();
      clearTimeout(leave);
    };
  }, [engine, root, ticket, tell, still]);
}

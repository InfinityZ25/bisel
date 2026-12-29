import { Avatar, Button, cn, createSpring, Dialog, holdCursor, type LiveSpring, rubberband, still, Ticker } from "@bisel/react";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

import { YOU, people, type Payment } from "./data.js";
import { useMoney } from "./money.js";

const friends = people.slice(0, 5).map((each) => each.name);
/** What a hand and an arrow go by. */
const STEP = 10;
/** The least a part can be, so there's always enough of it to take hold of. */
const leastOf = (total: number) => Math.max(STEP, Math.round((total * 0.06) / STEP) * STEP);

/** Where the parts meet, in cents from the start, when everyone pays the same. What doesn't divide goes to you, who come first. */
const evenly = (total: number, count: number) => {
  const each = Math.floor(total / count);
  return Array.from({ length: count - 1 }, (_, index) => total - each * (count - 1 - index));
};
const partsOf = (cuts: number[], total: number) => [...cuts, total].map((cut, index) => cut - (cuts[index - 1] ?? 0));

/** One bill as one bar. Everyone has a part of it, and the edges between them can be dragged. */
function Bar({ names, total, cuts, onCuts }: { names: string[]; total: number; cuts: number[]; onCuts: (cuts: number[]) => void }) {
  const money = useMoney();
  const root = useRef<HTMLDivElement>(null);
  const springs = useRef<LiveSpring[]>([]);
  const holding = useRef<number | null>(null);
  const [held, setHeld] = useState<number | null>(null);

  const draw = () => {
    const element = root.current;
    if (!element) return;
    const places = [0, ...springs.current.slice(0, element.querySelectorAll("[data-edge]").length).map((spring) => spring.value), 1];
    element.querySelectorAll<HTMLElement>("[data-part]").forEach((part, index) => {
      part.style.insetInlineStart = `${places[index] * 100}%`;
      part.style.width = `${Math.max(0, places[index + 1] - places[index]) * 100}%`;
    });
    element.querySelectorAll<HTMLElement>("[data-edge]").forEach((edge, index) => (edge.style.insetInlineStart = `${places[index + 1] * 100}%`));
  };
  // Changed by anything but the hand on it, an edge glides to its new place. A new part opens from the end.
  useLayoutEffect(() => {
    const live = springs.current;
    const first = live.length === 0;
    cuts.forEach((cut, index) => {
      const to = cut / total;
      live[index] ??= createSpring(first ? to : 1, () => draw(), 0.0005);
      if (holding.current === index || live[index].target === to) return;
      if (still()) live[index].jump(to);
      else live[index].to(to, { response: 0.36 });
    });
    live.splice(cuts.length).forEach((spring) => spring.stop());
    draw();
  }, [cuts.join(), total]);
  useEffect(() => () => {
    springs.current.forEach((spring) => spring.stop());
    springs.current = [];
  }, []);

  const least = leastOf(total);
  const clamp = (cut: number, index: number) => Math.max((cuts[index - 1] ?? 0) + least, Math.min((cuts[index + 1] ?? total) - least, cut));
  const put = (index: number, cut: number) => onCuts(cuts.with(index, clamp(cut, index)));
  const latest = useRef({ put, clamp });
  latest.current = { put, clamp };

  const onPointerDown = (event: PointerEvent<HTMLElement>, index: number) => {
    if (event.button !== 0 || holding.current !== null) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    const element = event.currentTarget;
    element.setPointerCapture(event.pointerId);
    const box = root.current!.getBoundingClientRect();
    const spring = springs.current[index];
    const grip = spring.value - (event.clientX - box.left) / box.width;
    const letGoCursor = holdCursor("grabbing");
    const even = evenly(total, names.length)[index];
    holding.current = index;
    setHeld(index);
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      const raw = ((moved.clientX - box.left) / box.width + grip) * total;
      const inside = latest.current.clamp(raw, index);
      // Near the same for everyone it holds on a little.
      const caught = Math.abs(inside - even) < total * 0.012;
      spring.jump((caught ? even : inside + rubberband(raw - inside, total * 0.05, 0.4)) / total);
      latest.current.put(index, caught ? even : Math.round(inside / STEP) * STEP);
    };
    const end = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerup", end);
      element.removeEventListener("pointercancel", end);
      letGoCursor();
      holding.current = null;
      setHeld(null);
      spring.to(settled.current[index] / total, { response: 0.3 });
    };
    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerup", end);
    element.addEventListener("pointercancel", end);
  };
  const settled = useRef(cuts);
  settled.current = cuts;
  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const by = { ArrowLeft: -STEP, ArrowDown: -STEP, ArrowRight: STEP, ArrowUp: STEP, PageDown: -STEP * 10, PageUp: STEP * 10 }[event.key];
    if (!by) return;
    event.preventDefault();
    put(index, cuts[index] + by);
  };
  const parts = partsOf(cuts, total);
  return (
    <div ref={root} className="relative h-20 touch-pan-y rounded-card bg-surface-3 select-none">
      {names.map((name, index) => (
        <div key={name} data-part className="absolute inset-y-0 px-px">
          <div className={cn("tern-part @container grid h-full min-w-0 content-center justify-items-center gap-1 overflow-hidden", index === 0 ? "raised-fill text-on-accent" : "raised text-ink")}>
            <Avatar name={name} size="sm" decorative className="@max-[2.5rem]:scale-75" />
            <span className="text-small font-semibold whitespace-nowrap tabular-nums @max-[3.75rem]:hidden">{money(parts[index])}</span>
          </div>
        </div>
      ))}
      {cuts.map((cut, index) => (
        <span
          key={index}
          data-edge
          data-held={held === index || undefined}
          role="slider"
          tabIndex={0}
          aria-label={`Between ${names[index] === YOU ? "you" : names[index]} and ${names[index + 1]}`}
          aria-valuemin={(cuts[index - 1] ?? 0) + least}
          aria-valuemax={(cuts[index + 1] ?? total) - least}
          aria-valuenow={cut}
          aria-valuetext={`${names[index] === YOU ? "You" : names[index]} ${money(parts[index])}, ${names[index + 1]} ${money(parts[index + 1])}`}
          onPointerDown={(event) => onPointerDown(event, index)}
          onKeyDown={(event) => onKeyDown(event, index)}
          className="tern-edge group/edge absolute inset-y-0 z-1 grid w-6 -translate-x-1/2 cursor-grab touch-none place-items-center outline-none touch:w-9 rtl:translate-x-1/2"
        >
          <span className="h-9 w-2 rounded-full raised group-focus-visible/edge:outline-2 group-focus-visible/edge:outline-offset-2 group-focus-visible/edge:outline-focus" />
        </span>
      ))}
    </div>
  );
}

/** Who was there and what each of them pays. It always comes to the whole bill. */
export function Split({ payment, onClose, onSplit }: { payment: Payment | null; onClose: () => void; onSplit: (payment: Payment, owed: { name: string; amount: number }[]) => void }) {
  const money = useMoney();
  const [last, setLast] = useState<Payment | null>(null);
  const [withWhom, setWithWhom] = useState<string[]>([]);
  const [cuts, setCuts] = useState<number[]>([]);
  if (payment && payment !== last) {
    setLast(payment);
    const names = payment.owed?.map((each) => each.name) ?? friends.slice(0, 2);
    setWithWhom(names);
    let at = -payment.amount - (payment.owed?.reduce((sum, each) => sum + each.amount, 0) ?? 0);
    setCuts(payment.owed ? names.map((_, index) => (index ? (at += payment.owed![index - 1].amount) : at)) : evenly(-payment.amount, names.length + 1));
  }
  const shown = payment ?? last;
  if (!shown) return null;
  const total = -shown.amount;
  const names = [YOU, ...withWhom];
  const parts = partsOf(cuts, total);
  const even = cuts.join() === evenly(total, names.length).join();
  const toggle = (name: string) => {
    const next = withWhom.includes(name) ? withWhom.filter((each) => each !== name) : [...withWhom, name];
    setWithWhom(next);
    setCuts(evenly(total, next.length + 1));
  };
  return (
    <Dialog
      sheet
      dismissible
      open={payment !== null}
      onClose={onClose}
      title={`Split ${money(total)}`}
      description={shown.name}
      actions={
        <>
          <Button variant="ghost" onClick={() => setCuts(evenly(total, names.length))} disabled={even} className="me-auto -ms-2">Make it even</Button>
          <Button variant="primary" disabled={!withWhom.length} onClick={() => onSplit(shown, withWhom.map((name, index) => ({ name, amount: parts[index + 1] })))}>Ask for <Ticker>{money(total - parts[0])}</Ticker></Button>
        </>
      }
    >
      <div className="grid gap-5">
        <Bar names={names} total={total} cuts={cuts} onCuts={setCuts} />
        <div>
          <p className="text-small font-medium text-ink-3">Who was there?</p>
          <ul className="mt-2 grid grid-cols-5 gap-1">
            {friends.map((name) => {
              const on = withWhom.includes(name);
              return (
                <li key={name} className="min-w-0">
                  <button type="button" aria-pressed={on} onClick={() => toggle(name)} className="press focus-ring-inset grid w-full cursor-pointer justify-items-center gap-1.5 rounded-card py-2 hover:bg-surface-2">
                    <span data-on={on || undefined} className="tern-chosen"><Avatar name={name} size="lg" decorative /></span>
                    <span className={cn("max-w-full truncate px-1 text-caption", on ? "font-medium text-ink" : "text-ink-3")}>{name.split(" ")[0]}</span>
                    <span className="h-4.5 text-caption text-ink-3 tabular-nums">{on && money(parts[withWhom.indexOf(name) + 1])}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </Dialog>
  );
}

import { Button, cn, createSpring, Field, holdCursor, type LiveSpring, Meter, project, Reveal, Select, Slider, swallowClick, Ticker, velocityTracker } from "@bisel/react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

import { inPot, pots, type Payment, type PotId } from "./data.js";
import { useMoney } from "./money.js";

/** What each one is for, drawn in its ring. */
const scenes: Record<PotId, ReactNode> = {
  norway: (
    <>
      <path d="M0 0h80v80H0z" fill="oklch(0.86 0.05 60)" /><circle cx="54" cy="27" r="9" fill="oklch(0.95 0.07 85)" />
      <path d="M-4 56 18 22l12 17 9-9 20 26z" fill="oklch(0.5 0.06 285)" /><path d="M18 22l6.5 9.2-4 3.4-4-2.6-5.2 4.4z" fill="oklch(0.96 0.01 285)" />
      <path d="M34 56 58 33l26 23z" fill="oklch(0.4 0.06 280)" /><path d="M0 54h80v26H0z" fill="oklch(0.62 0.07 235)" /><path d="M46 60h16M50 65h9M12 62h14M8 69h22" stroke="oklch(0.88 0.05 80)" strokeWidth="1.6" strokeLinecap="round" />
    </>
  ),
  rainy: (
    <>
      <path d="M0 0h80v80H0z" fill="oklch(0.74 0.035 240)" /><path d="M14 10l-5 13M30 4l-5 13M50 6l-5 13M68 12l-5 13M9 40l-5 13M74 42l-5 13M20 56l-4 11M64 60l-4 11" stroke="oklch(0.92 0.02 240)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M16 44a24 24 0 0 1 48 0c-3-4-9-4-12 0-3-4-9-4-12 0-3-4-9-4-12 0-3-4-9-4-12 0z" fill="oklch(0.62 0.15 30)" /><path d="M28 44c0-12 5-20 12-24 7 4 12 12 12 24-3-4-9-4-12 0-3-4-9-4-12 0z" fill="oklch(0.72 0.13 35)" /><path d="M40 16v4M40 42v20a5 5 0 0 0 10 0" fill="none" stroke="oklch(0.33 0.04 40)" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  bike: (
    <>
      <path d="M0 0h80v80H0z" fill="oklch(0.88 0.06 95)" /><path d="M0 58q22-9 44-4t36-3v29H0z" fill="oklch(0.66 0.08 140)" />
      <g fill="none" stroke="oklch(0.32 0.04 285)" strokeWidth="2.6"><circle cx="25" cy="50" r="10.5" /><circle cx="56" cy="50" r="10.5" /></g>
      <path d="M25 50l9-17h17l5 17M34 33l7 17 10-17M25 50h16" fill="none" stroke="oklch(0.55 0.16 25)" strokeWidth="2.8" strokeLinejoin="round" strokeLinecap="round" /><path d="M34 33l-2-5M28.500 27.500h7M51 33l-2-7 6-2" fill="none" stroke="oklch(0.32 0.04 285)" strokeWidth="2.6" strokeLinecap="round" />
    </>
  ),
  forty: (
    <>
      <path d="M0 0h80v80H0z" fill="oklch(0.78 0.07 350)" /><path d="M0 60h80v20H0z" fill="oklch(0.55 0.08 340)" />
      <path d="M19 44h42v18H19z" fill="oklch(0.95 0.03 80)" /><path d="M19 44h42v5q-3 6-6 0-3 7-7.500 0-3 5-7 0-3.500 7-7.500 0-3 5-7 0-3.500 5-7 0z" fill="oklch(0.6 0.14 20)" /><ellipse cx="40" cy="62" rx="27" ry="3" fill="oklch(0.9 0.03 80)" />
      <path d="M31 33v11M40 31v13M49 33v11" stroke="oklch(0.5 0.12 285)" strokeWidth="2.6" /><g fill="oklch(0.88 0.14 85)"><ellipse cx="31" cy="29" rx="2" ry="3.4" /><ellipse cx="40" cy="27" rx="2" ry="3.4" /><ellipse cx="49" cy="29" rx="2" ry="3.4" /></g>
    </>
  ),
};

type Moving = { from: PotId; to: PotId; amount: number };
const REACH = 76;

/** Goals as rings. Take one and let it go on another to move money between them; both show what they'd be before it's done. */
export function Pots({ payments, onMove }: { payments: Payment[]; onMove: (from: PotId, to: PotId, amount: number) => void }) {
  const money = useMoney();
  const root = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<PotId | null>(null);
  const [held, setHeld] = useState<PotId | null>(null);
  const [moving, setMoving] = useState<Moving | null>(null);
  const [last, setLast] = useState<Moving>({ from: "rainy", to: "norway", amount: 0 });
  if (moving && moving !== last) setLast(moving);
  const form = moving ?? last;
  const has = (pot: PotId) => inPot(payments, pot);
  const would = (pot: PotId) => has(pot) + (moving ? (moving.to === pot ? moving.amount : moving.from === pot ? -moving.amount : 0) : 0);
  const start = (from: PotId, to: PotId) => setMoving({ from, to, amount: Math.min(50_00, Math.floor(has(from) / 100) * 100) });
  const change = (to: Partial<Moving>) => {
    const next = { ...form, ...to };
    // The two are never the same: choosing the other's place swaps them.
    if (next.from === next.to) Object.assign(next, to.from ? { to: form.from } : { from: form.to });
    setMoving({ ...next, amount: Math.min(next.amount, Math.floor(has(next.from) / 100) * 100) });
  };

  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);
  const onPointerDown = (event: PointerEvent<HTMLElement>, pot: PotId) => {
    if (event.button !== 0 || release.current) return;
    const ring = event.currentTarget.querySelector<HTMLElement>("[data-ring]")!;
    const origin = { x: event.clientX, y: event.clientY };
    const speeds = { x: velocityTracker(), y: velocityTracker() };
    let ghost: HTMLElement | null = null;
    let box = ring.getBoundingClientRect();
    let springs: Record<"x" | "y" | "size", LiveSpring> | null = null;
    let letGoCursor = () => {};
    let on: PotId | null = null;

    const clear = () => {
      ghost?.remove();
      springs && Object.values(springs).forEach((spring) => spring.stop());
      setHeld(null);
      release.current = null;
    };
    const lift = () => {
      box = ring.getBoundingClientRect();
      ghost = ring.cloneNode(true) as HTMLElement;
      ghost.querySelectorAll("[id]").forEach((each) => each.removeAttribute("id"));
      ghost.setAttribute("aria-hidden", "true");
      ghost.className = "tern-pot-ghost";
      Object.assign(ghost.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` });
      root.current!.append(ghost);
      const draw = () => {
        if (!ghost || !springs) return;
        ghost.style.transform = `translate(${springs.x.value}px, ${springs.y.value}px) scale(${springs.size.value})`;
      };
      springs = { x: createSpring(0, draw), y: createSpring(0, draw), size: createSpring(1, draw, 0.001) };
      springs.size.to(0.94, { response: 0.25 });
      letGoCursor = holdCursor("grabbing");
      setHeld(pot);
    };
    const find = (): PotId | null => {
      const middle = { x: box.x + box.width / 2 + springs!.x.value, y: box.y + box.height / 2 + springs!.y.value };
      let best: { pot: PotId; off: number } | null = null;
      for (const each of root.current!.querySelectorAll<HTMLElement>("[data-pot]")) {
        const name = each.dataset.pot as PotId;
        if (name === pot) continue;
        const at = each.querySelector("[data-ring]")!.getBoundingClientRect();
        const off = Math.hypot(at.x + at.width / 2 - middle.x, at.y + at.height / 2 - middle.y);
        if (off < REACH && (!best || off < best.off)) best = { pot: name, off };
      }
      return best?.pot ?? null;
    };
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      const [x, y] = [moved.clientX - origin.x, moved.clientY - origin.y];
      if (!ghost) {
        if (Math.hypot(x, y) < 5) return;
        lift();
      }
      speeds.x.add(moved.timeStamp, moved.clientX);
      speeds.y.add(moved.timeStamp, moved.clientY);
      springs!.x.jump(x);
      springs!.y.jump(y);
      const next = find();
      if (next === on) return;
      on = next;
      springs!.size.to(on ? 0.82 : 0.94, { response: 0.25 });
      setOver(on);
    };
    const stop = () => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onCancel);
      removeEventListener("keydown", onKey, true);
      letGoCursor();
      setOver(null);
    };
    const back = (velocity = { x: 0, y: 0 }) => {
      springs!.size.to(1, { response: 0.35 });
      springs!.x.to(0, { response: 0.36, velocity: velocity.x });
      springs!.y.to(0, { response: 0.36, velocity: velocity.y });
      setTimeout(clear, 480);
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      stop();
      if (!ghost) return void (release.current = null);
      swallowClick();
      speeds.x.add(up.timeStamp, up.clientX);
      speeds.y.add(up.timeStamp, up.clientY);
      const velocity = { x: speeds.x.velocity(), y: speeds.y.velocity() };
      // A throw counts for where it was going.
      if (!on && Math.hypot(velocity.x, velocity.y) > 250) {
        const now = { x: springs!.x.value, y: springs!.y.value };
        springs!.x.jump(now.x + project(velocity.x, 0.99));
        springs!.y.jump(now.y + project(velocity.y, 0.99));
        on = find();
        springs!.x.jump(now.x);
        springs!.y.jump(now.y);
      }
      const goal = on && root.current?.querySelector(`[data-pot="${on}"] [data-ring]`)?.getBoundingClientRect();
      if (!on || !goal) return back(velocity);
      // It goes into the other one.
      springs!.x.to(goal.x + goal.width / 2 - box.x - box.width / 2, { response: 0.3, velocity: velocity.x });
      springs!.y.to(goal.y + goal.height / 2 - box.y - box.height / 2, { response: 0.3, velocity: velocity.y });
      springs!.size.to(0.3, { response: 0.34 });
      ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: "ease-in", fill: "forwards" });
      start(pot, on);
      setTimeout(clear, 300);
    };
    const onCancel = (cancel: globalThis.PointerEvent) => {
      if (cancel.pointerId !== event.pointerId) return;
      stop();
      if (ghost) back();
      else release.current = null;
    };
    const onKey = (key: KeyboardEvent) => {
      if (key.key !== "Escape" || !ghost) return;
      key.stopPropagation();
      stop();
      back();
    };
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onCancel);
    addEventListener("keydown", onKey, true);
    release.current = () => {
      stop();
      clear();
    };
  };

  return (
    <div ref={root}>
      <ul className="grid grid-cols-2 gap-x-2 gap-y-4">
        {pots.map((pot) => (
          <li key={pot.id} data-pot={pot.id} className="min-w-0">
            <button
              type="button"
              aria-label={`${pot.name} ${money.short(would(pot.id))} of ${money.short(pot.goal)}, move money`}
              aria-expanded={moving?.to === pot.id}
              onPointerDown={(event) => onPointerDown(event, pot.id)}
              onDragStart={(event) => event.preventDefault()}
              onClick={() => (moving?.to === pot.id ? setMoving(null) : start(pot.id === "rainy" ? "norway" : "rainy", pot.id))}
              className="focus-ring group/pot grid w-full cursor-grab touch-pan-y justify-items-center gap-2 rounded-card px-1 pt-1 pb-2 select-none"
            >
              <span data-ring data-over={over === pot.id || undefined} data-held={held === pot.id || undefined} data-from={moving?.from === pot.id || undefined} className="tern-pot block">
                <Meter label={pot.name} shape="ring" size={116} max={pot.goal} value={would(pot.id)} format={money} className="block">
                  <svg aria-hidden viewBox="0 0 80 80" className="block size-17 rounded-full">{scenes[pot.id]}</svg>
                </Meter>
              </span>
              <span className="grid max-w-full justify-items-center">
                <span className="max-w-full truncate text-body font-medium text-ink">{pot.name}</span>
                <span className="text-small text-ink-3 tabular-nums"><Ticker className={cn(moving && (moving.to === pot.id || moving.from === pot.id) && "font-medium text-accent-ink")}>{money.short(would(pot.id))}</Ticker> of {money.short(pot.goal)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Reveal open={moving === null}><p className="pt-3 text-small text-ink-3 max-lg:text-center">Press one, or drop it on another, to move money.</p></Reveal>
      <Reveal open={moving !== null} className="-mx-1 px-1 pt-3 pb-1">
        <div className="grid gap-4 rounded-card p-4 lifted">
          <div className="grid grid-cols-2 gap-3">
            <Field label="From"><Select value={form.from} onChange={(event) => change({ from: event.target.value as PotId })}>{pots.map((pot) => <option key={pot.id} value={pot.id}>{pot.name}</option>)}</Select></Field>
            <Field label="To"><Select value={form.to} onChange={(event) => change({ to: event.target.value as PotId })}>{pots.map((pot) => <option key={pot.id} value={pot.id}>{pot.name}</option>)}</Select></Field>
          </div>
          <Slider aria-label="How much" min={0} max={Math.max(1, Math.floor(has(form.from) / 100))} step={5} value={form.amount / 100} onValueChange={(value) => change({ amount: value * 100 })} format={(value) => money.short(value * 100)} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setMoving(null)}>Cancel</Button>
            <Button variant="primary" disabled={!form.amount} onClick={() => { onMove(form.from, form.to, form.amount); setMoving(null); }}>Move <Ticker>{money.short(form.amount)}</Ticker></Button>
          </div>
        </div>
      </Reveal>
    </div>
  );
}

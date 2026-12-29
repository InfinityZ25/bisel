/* The bar, the rack under it, and the hand between them. What moves is drawn by bench.ts; here is what it's told, and what can be pressed. */
import { IconButton, still, useAppearance } from "@bisel/react";
import { Minus } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";

import type { Fire, State } from "./act.js";
import type { Anvil, Bench } from "./bench.js";
import { Drawn } from "./drawn.js";
import { cools, linkShuts, oneRep, plateGoes, plateLands, wontGo } from "./hear.js";
import { across, fits, kilos, totalOf } from "./iron.js";
import { lampOn } from "./media.js";
import { doing, getState, posed } from "./store.js";
import { Warm } from "./warm.js";
import { totalOfWords } from "./words.js";

const useBrowserLayout = typeof window === "undefined" ? useEffect : useLayoutEffect;

function dress(bench: Bench | null, element: Element) {
  const { day, sun } = lampOn(element);
  bench?.dress(day, sun);
}

export function Bar({ state, reps, counted, near, next, ending, anvil, fresh, onLanded, said, head, foot }: {
  state: State;
  /** How many it is, and whether anyone has said so yet. Until then it's what the plan asks for. */
  reps: number;
  counted: boolean;
  /** With this on it, it would be a record. */
  near: boolean;
  /** The plate that comes next, if one does. */
  next: number | null;
  /** The last seconds of a rest, from ten down to 0, and null otherwise. */
  ending: number | null;
  /** Once the day is closed there's one, below, in the same picture. And whether it was closed just now. */
  anvil: Anvil | null;
  fresh: boolean;
  /** What's really on it now, as far as anyone can see. */
  onLanded: (stack: number[]) => void;
  /** Said when something can't be done. */
  said: (words: string) => void;
  /** Over the bar: what's being lifted, and how much is on it. */
  head: ReactNode;
  /** At its foot, just over the rack. */
  foot?: ReactNode;
}) {
  const [root, canvas, stage, shade] = [useRef<HTMLDivElement>(null), useRef<HTMLCanvasElement>(null), useRef<HTMLDivElement>(null), useRef<HTMLSpanElement>(null)];
  const bench = useRef<Bench | null>(null);
  const [appearance] = useAppearance();
  const [holding, setHolding] = useState<number | null>(null);
  const [drawn, setDrawn] = useState(false);
  const { stack, bar, plates, fire, over } = state;
  const latest = useRef({ said, reps, onLanded });
  useBrowserLayout(() => {
    latest.current = { said, reps, onLanded };
  });

  const put = (kg: number, at: Element | null) => {
    if (fits(getState().stack, kg)) return doing({ type: "put", kg });
    wontGo(at);
    latest.current.said("That’s all the bar has room for.");
    return false;
  };
  const count = () => {
    const to = getState().reps === null ? 1 : latest.current.reps + 1;
    if (!doing({ type: "reps", reps: to })) return;
    if (!still()) bench.current?.rep();
    oneRep(to, stage.current);
  };

  // Everything can be pressed before the iron is there: until then it's in lines, and without it it stays that way.
  const known = useRef(stack);
  useBrowserLayout(() => {
    const observer = new ResizeObserver(() => bench.current?.measure());
    let left = false;
    const figure = () => root.current?.querySelector("[data-figure]") ?? null;
    void import("./bench.js").then(({ makeBench }) => {
      if (left) return;
      const made = makeBench({ canvas: canvas.current!, stage: stage.current!, shade: shade.current! }, {
        onPut: (kg) => put(kg, root.current),
        onTake: () => doing({ type: "take" }),
        onLand: (kg, hard) => plateLands(kg, hard, stage.current, figure()),
        onOff: (kg) => plateGoes(kg, stage.current),
        onWeight: (stack) => latest.current.onLanded(stack),
        onHeld: (kg, from) => setHolding(from === "rack" ? kg : null),
        onStruck: linkShuts,
        slotOf: (kg) => root.current?.querySelector(`[data-kg="${kg}"] .forge-plate`) ?? null,
      });
      if (!made.drawn) return void made.end();
      bench.current = made;
      known.current = getState().stack;
      dress(made, root.current!);
      made.match(known.current, true);
      made.light(getState().fire?.at ?? null);
      setDrawn(true);
      observer.observe(canvas.current!);
      observer.observe(stage.current!);
    }, () => {});
    return () => {
      left = true;
      observer.disconnect();
      bench.current?.end();
      bench.current = null;
    };
  }, []);

  const [dressed, setDressed] = useState(0);
  useEffect(() => {
    if (!drawn) return;
    const again = () => {
      dress(bench.current, root.current!);
      setDressed((times) => times + 1);
    };
    again();
    // What's cast into them is written with the page's letters, which can come after the iron does.
    if (document.fonts?.status === "loading")
      void document.fonts.ready.then(() => {
        if (!bench.current) return;
        bench.current.write();
        again();
      });
    const media = matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", again);
    return () => media.removeEventListener("change", again);
  }, [appearance, drawn]);

  // Plates that were thrown are on their way already. Whatever else has changed, it sees to.
  useBrowserLayout(() => {
    if (known.current === stack) return;
    known.current = stack;
    bench.current?.match(stack, still() || posed());
  }, [stack]);
  useBrowserLayout(() => {
    bench.current?.light(fire?.at ?? null);
    if (fire) return cools(fire.at, stage.current);
  }, [fire]);
  useEffect(() => bench.current?.near(Number(near)), [near, drawn]);
  // It climbs a step with each second, and at the end of it the bar jumps.
  useEffect(() => {
    bench.current?.climb(ending ? (11 - ending) / 10 : 0);
    if (ending === 0 && !still()) bench.current?.jump();
  }, [ending, drawn]);

  useBrowserLayout(() => {
    if (!anvil || !drawn) return;
    const made = bench.current!;
    void made.close(anvil, fresh && !still());
    const observer = new ResizeObserver(() => made.measure());
    observer.observe(anvil.element);
    return () => {
      observer.disconnect();
      void made.close(null);
    };
  }, [anvil, drawn]);

  const outer = stack.at(-1);
  return (
    <div ref={root} className="forge-bench">
      <Warm fire={fire} className="forge-warm-room" />
      <div className="forge-head">{head}</div>
      <div ref={stage} className="forge-stage">
        <Drawn stack={stack} className="forge-drawn" />
        {/* Lit in lines as well, for as long as it's what the record was lifted with. */}
        {!drawn && fire?.set.weight === totalOf(stack, bar) && <Warm fire={fire} className="forge-drawn-hot"><Drawn stack={stack} className="forge-drawn" /></Warm>}
        {/* A closed day counts no reps. */}
        {!over && <button type="button" data-sound="none" aria-label={`Count a rep. ${counted ? reps : 0} so far`} className="forge-count" onKeyDown={(event) => event.repeat && event.key === "Enter" && event.preventDefault()} onClick={count} />}
      </div>
      <p className="sr-only">{totalOfWords(stack, bar)}</p>
      <div className="forge-foot">
        <div className="min-w-0 flex-1">{foot}</div>
        {outer !== undefined && <IconButton label={`Take off ${kilos(outer)}`} variant="secondary" data-sound="none" onClick={() => doing({ type: "take" })}><Minus aria-hidden /></IconButton>}
      </div>
      <div role="group" aria-label="Rack" className="forge-rack">
        <Warm fire={fire} className="forge-warm-edge" />
        {plates.toSorted((a, b) => b - a).map((kg) => (
          <button
            key={kg}
            type="button"
            data-kg={kg}
            data-sound="none"
            data-next={next === kg || undefined}
            data-held={holding === kg || undefined}
            aria-label={`Put ${kilos(kg)} on each side`}
            className="forge-slot"
            onClick={(event) => put(kg, event.currentTarget)}
            onPointerDown={(event) => bench.current?.take(event.nativeEvent, kg, event.currentTarget.querySelector(".forge-plate")!)}
          >
            <span className="forge-slot-room"><Plate kg={kg} bench={bench} dressed={dressed} fire={fire} /></span>
            <span className="forge-slot-name">{kilos(kg)}</span>
          </button>
        ))}
      </div>
      <span ref={shade} aria-hidden className="forge-shade" />
      <canvas ref={canvas} aria-hidden className="forge-canvas" />
    </div>
  );
}

/** One from the front: the same iron as on the bar, drawn once and kept, and again by the light of a record. */
function Plate({ kg, bench, dressed, fire }: { kg: number; bench: RefObject<Bench | null>; dressed: number; fire: Fire | null }) {
  const holder = useRef<HTMLSpanElement>(null);
  useBrowserLayout(() => {
    if (!dressed) return;
    // Larger on a desk than on a phone, by as much as sizes.css says.
    const larger = holder.current!.clientWidth / across(kg);
    const ratio = Math.min(3, Math.max(2, window.devicePixelRatio || 1) * larger);
    const [cold, warm] = holder.current!.children;
    for (const each of [cold, warm]) {
      const made = bench.current?.portrait(kg, ratio, each === warm);
      if (made) each.replaceChildren(made);
    }
  }, [kg, dressed, bench]);
  return (
    <span ref={holder} aria-hidden className="forge-plate" style={{ "--across": `${across(kg)}px` } as CSSProperties}>
      <span className="forge-plate-cold" />
      <Warm fire={fire} className="forge-plate-warm" />
    </span>
  );
}

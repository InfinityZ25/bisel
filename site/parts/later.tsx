/*
 * What doesn't have to be here yet. A page arrives complete as HTML, so its
 * scripts can come when they're of use: those of a part further down once it's
 * nearly in view, those of a panel once somebody goes to open it.
 */
import { Suspense, memo, use, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";

type Kept<Props> = { fetch: () => Promise<void>; here: () => boolean; Inside: ComponentType<Props> };

function keep<Props extends object>(load: () => Promise<ComponentType<Props>>): Kept<Props> {
  let Made: ComponentType<Props> | null = null;
  let loading: Promise<void> | null = null;
  let arrive = () => {};
  const arrived = new Promise<void>((resolve) => (arrive = resolve));
  return {
    here: () => Made !== null,
    fetch: () => (loading ??= load().then((made) => {
      Made = made;
      arrive();
      // As React marks a promise it has waited for: read again, it answers at once.
      Object.assign(arrived, { status: "fulfilled", value: undefined });
    })),
    Inside: function Inside(props) {
      use(arrived);
      return Made && <Made {...props} />;
    },
  };
}

const parts = new Set<() => Promise<void>>();
/** All the parts of the pages loaded so far. A page that's drawn here and now, not brought to life, needs them first. */
export const whole = () => Promise.all([...parts].map((fetch) => fetch()));

/** Part of a page further down. Until it's nearly in view it's what the server drew. */
export function later(load: () => Promise<ComponentType>) {
  const { fetch, here, Inside } = keep(load);
  parts.add(fetch);
  // Nothing about it ever changes from outside: drawn again before its script is here, it would have to start from nothing.
  return memo(function Later() {
    const place = useRef<HTMLDivElement>(null);
    useEffect(() => {
      if (here()) return;
      const near = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        near.disconnect();
        void fetch();
      }, { rootMargin: "60%" });
      near.observe(place.current!.firstElementChild ?? place.current!.parentElement!);
      return () => near.disconnect();
    }, []);
    return <div ref={place} className="contents"><Suspense><Inside /></Suspense></div>;
  });
}

/** Something behind a button. `fetch` it when somebody's hand is on the way. */
export function wanted<Props extends object = object>(load: () => Promise<ComponentType<Props>>, meanwhile?: ReactNode) {
  const { fetch, Inside } = keep(load);
  function Wanted(props: Props) {
    useEffect(() => void fetch(), []);
    return <Suspense fallback={meanwhile}><Inside {...props} /></Suspense>;
  }
  return Object.assign(Wanted, { fetch });
}

const signs = ["pointermove", "pointerdown", "touchstart", "keydown", "wheel"];
/** Whether the page has settled: a moment after it's there, or as soon as the visitor does anything. */
export function useSettled() {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const stop = new AbortController();
    const settle = () => {
      stop.abort();
      clearTimeout(timer);
      setSettled(true);
    };
    const timer = setTimeout(settle, 1000);
    for (const sign of signs) addEventListener(sign, settle, { signal: stop.signal, passive: true, capture: true });
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, []);
  return settled;
}

/* How quickly the machine's own time goes. With ?pace=20 in the address it's twenty times as quick, for whoever hasn't got all day: a test. */
import { useEffect, useRef, useState } from "react";

let pace = 0;
export function paceOf() {
  if (!pace) pace = Math.min(100, Math.max(1, Number(new URLSearchParams(location.search).get("pace")) || 1));
  return pace;
}
/** In so many of the machine's seconds. Gives back what calls it off. */
export function after(seconds: number, then: () => void) {
  const timer = setTimeout(then, (seconds * 1000) / paceOf());
  return () => clearTimeout(timer);
}

/** Calls it now, and as each minute begins: a clock needs no more than that. */
export function everyMinute(tell: (now: Date) => void) {
  let timer = 0;
  const say = () => {
    tell(new Date());
    timer = window.setTimeout(say, 60_050 - (Date.now() % 60_000));
  };
  say();
  return () => clearTimeout(timer);
}
export const clockOf = (now: Date) => `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`;

const TOUCHES = ["pointermove", "pointerdown", "keydown", "wheel"] as const;
/** Whether nobody has touched anything for so many seconds. These are real ones: it's about what a page costs, and not about what the machine does. */
export function useQuiet(seconds: number) {
  const [quiet, setQuiet] = useState(false);
  useEffect(() => {
    let [timer, last, still] = [0, performance.now(), false];
    // One alarm, that looks at the time when it goes off: a mouse on the move sets none.
    const wait = (milliseconds: number) => {
      timer = window.setTimeout(() => {
        const left = seconds * 1000 - (performance.now() - last);
        if (left > 20) return wait(left);
        setQuiet((still = true));
      }, milliseconds);
    };
    wait(seconds * 1000);
    const stir = () => {
      last = performance.now();
      if (!still) return;
      setQuiet((still = false));
      wait(seconds * 1000);
    };
    for (const type of TOUCHES) addEventListener(type, stir, { capture: true, passive: true });
    return () => {
      clearTimeout(timer);
      for (const type of TOUCHES) removeEventListener(type, stir, { capture: true });
    };
  }, [seconds]);
  return quiet;
}

/** Calls it once nobody has touched anything for so many seconds. A pad is heard by what it does to the page. */
export function useIdle(on: boolean, seconds: number, then: () => void) {
  const latest = useRef(then);
  useEffect(() => {
    latest.current = then;
  });
  useEffect(() => {
    if (!on) return;
    let last = performance.now();
    let stop = () => {};
    // The alarm is set once, and looks at the time when it goes off: a mouse on the move sets none.
    const wait = (left: number) => {
      stop = after(left, () => {
        const still = ((performance.now() - last) / 1000) * paceOf();
        if (still >= seconds - 0.05) latest.current();
        else wait(seconds - still);
      });
    };
    wait(seconds);
    const stir = () => (last = performance.now());
    for (const type of TOUCHES) addEventListener(type, stir, { capture: true, passive: true });
    return () => {
      stop();
      for (const type of TOUCHES) removeEventListener(type, stir, { capture: true });
    };
  }, [on, seconds]);
}

/* What's nearly over: the last seconds of a rest, and iron that's still hot. The bar asks as well as the clocks. */
import { useEffect, useReducer, useState } from "react";

import type { Fire } from "./act.js";
import { restLeft, type Rest } from "./clock.js";
import { COOLING } from "./fire.js";

/** So many seconds from its end a rest is everybody's business. */
const SOON = 10;
/**
 * The end of a rest: ten down to 0, and 0 for the second in which it's over. null
 * before and after, and until then nothing runs. Somebody on a bench with the
 * phone on the floor and the sound off has only this.
 */
export function useEnding(rest: Rest | null): number | null {
  const [, again] = useReducer((count: number) => count + 1, 0);
  useEffect(() => {
    if (!rest) return;
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      const left = rest.until - Date.now();
      if (left < -1000) return;
      timer = setTimeout(() => {
        again();
        wait();
      }, left > SOON * 1000 ? left - SOON * 1000 + 4 : (((left % 1000) + 1000) % 1000) + 4);
    };
    const back = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      again();
      wait();
    };
    back();
    document.addEventListener("visibilitychange", back);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [rest]);
  const left = rest ? restLeft(rest, Date.now()) : Infinity;
  return left <= SOON && left >= 0 ? left : null;
}

/** It has the top for as long as it takes to read, and then goes on cooling beside the rest. */
const SAYS = 6000;
export function useCooling(fire: Fire | null): { hot: boolean; fresh: boolean } {
  const [, again] = useState(0);
  const since = fire ? Date.now() - fire.at : Infinity;
  useEffect(() => {
    if (!fire) return;
    const timers = [SAYS, COOLING].map((until) => until + 50 - (Date.now() - fire.at)).filter((wait) => wait > 0).map((wait) => setTimeout(() => again((count) => count + 1), wait));
    return () => timers.forEach(clearTimeout);
  }, [fire]);
  return { hot: since < COOLING, fresh: since < SAYS };
}

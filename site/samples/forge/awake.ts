/* A phone that goes dark in the middle of a rest has to be picked up, with chalk on one's hands. It stays lit for as long as there's a clock to look at, where the browser can do that. */
import { useEffect } from "react";

export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let left = false;
    const ask = () => {
      if (document.hidden) return;
      // It says no with an empty battery, and then it's no.
      navigator.wakeLock.request("screen").then((got) => {
        if (left) void got.release();
        else lock = got;
      }, () => {});
    };
    ask();
    // It's taken away whenever the page is.
    document.addEventListener("visibilitychange", ask);
    return () => {
      left = true;
      document.removeEventListener("visibilitychange", ask);
      void lock?.release();
    };
  }, [on]);
}

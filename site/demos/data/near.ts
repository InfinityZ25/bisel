import { useEffect, useRef } from "react";

/** Begins when it's nearly in view: nobody waits for what they don't reach. */
export function useNear(begin: () => void | (() => void)) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let end: void | (() => void);
    const near = new IntersectionObserver((seen) => {
      if (!seen.some((entry) => entry.isIntersecting)) return;
      near.disconnect();
      end = begin();
    }, { rootMargin: "50%" });
    near.observe(place.current!);
    return () => {
      near.disconnect();
      end?.();
    };
  }, []);
  return place;
}

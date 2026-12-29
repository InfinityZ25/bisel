import { onSize } from "@bisel/react";
import { useEffect, useState, type RefObject } from "react";

/** How high something is, or how wide, for a chart that has to be told. */
export function useTall(host: RefObject<HTMLElement | null>, first = 240, side: "clientHeight" | "clientWidth" = "clientHeight"): number {
  const [tall, setTall] = useState(first);
  useEffect(() => {
    const element = host.current!;
    return onSize([element], () => {
      const next = element[side];
      return () => next && setTall(next);
    });
  }, []);
  return tall;
}

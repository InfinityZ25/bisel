/*
 * What's out of sight while the hours go by needn't keep up with them. It's
 * told where they've got to when they rest, which is before anyone can scroll
 * down to it, and long before a screen reader has asked.
 */
import { createContext, useContext, useEffect, useState, type ReactNode, type RefObject } from "react";

export type Sight = { seen: boolean };
const InSight = createContext<Sight | null>(null);
/** For what's in no piece. Nobody else's to write in: one card that scrolls away would stop the words of all the others. */
const ALWAYS: Sight = Object.freeze({ seen: true });

/** Round one piece, whose own card says where it stands. */
export function Sighted({ children }: { children: ReactNode }) {
  const [sight] = useState<Sight>(() => ({ seen: true }));
  return <InSight value={sight}>{children}</InSight>;
}
/** Whether the piece one's in can be seen. */
export const useInSight = () => useContext(InSight) ?? ALWAYS;
/** For the card itself: watches whether it's on the screen, or nearly. */
export function useSight(element: RefObject<HTMLElement | null>): Sight {
  const given = useContext(InSight);
  const [own] = useState<Sight>(() => ({ seen: true }));
  const sight = given ?? own;
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => void (sight.seen = entry.isIntersecting), { rootMargin: "120px" });
    watch.observe(element.current!);
    return () => {
      watch.disconnect();
      sight.seen = true;
    };
  }, [sight, element]);
  return sight;
}

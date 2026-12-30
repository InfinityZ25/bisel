import { createContext, useEffect, useMemo, type RefObject } from "react";
import { Keyboard, Platform, TextInput } from "react-native";

import { useStill } from "../theme/provider";

/** As much of a ScrollView as this asks for: React Native's own, Gesture Handler's or an animated one. */
export type Scroller = { scrollTo: (to: { y: number; animated: boolean }) => void; getInnerViewRef: () => unknown };
/** @internal The list of the sheet or the dialog something's in, or null on a page: that one is the app's. */
export const ListContext = createContext<RefObject<Scroller | null> | null>(null);

type Placed = { getBoundingClientRect?: () => { top: number; bottom: number; height: number }; scrollIntoView?: (options: object) => void; contains?: (other: unknown) => boolean };
const web = Platform.OS === "web";
/** What's left between something and the edge of the list it was brought from behind. */
const CLEAR = 16;
/** How far under the top it lands when the keyboard is about to come up. */
const UNDER = 72;

export type Lands = /** As little as it takes. */ "near" | /** With as much over it as under it. */ "middle" | /** In the upper half: the keyboard is about to cover the other. */ "upper";

/** Scrolls until something can be seen. What's in view already stays where it is. Without a list, only a browser knows what to scroll. */
export function bring(view: unknown, list: Scroller | null | undefined, { still, lands = "near" }: { still: boolean; lands?: Lands }) {
  if (!list) return web ? (view as Placed | null)?.scrollIntoView?.({ block: "nearest", behavior: still ? "auto" : "smooth" }) : undefined;
  const [thing, window, page] = [view, list, list.getInnerViewRef()].map((each) => (each as Placed | null | undefined)?.getBoundingClientRect?.());
  if (!thing || !window || !page) return;
  const from = thing.top - window.top;
  if (from >= 0 && from + thing.height <= (lands === "upper" ? window.height / 2 : window.height)) return;
  const at = thing.top - page.top;
  const near = from < 0 ? at - CLEAR : at + thing.height + CLEAR - window.height;
  const to = lands === "middle" ? at - (window.height - thing.height) / 2 : lands === "upper" ? at - UNDER : near;
  list.scrollTo({ y: Math.max(0, Math.min(to, page.height - window.height)), animated: !still });
}

/**
 * Keeps what's being typed in where it can be seen, in a list that the keyboard
 * takes room from: as it comes up, and as someone goes on to the next field with
 * it. Give what comes back to a view round the fields. A browser does it by
 * itself.
 */
export function useInSight(list: RefObject<Scroller | null>) {
  const still = useStill();
  const [soon, never] = useMemo(() => {
    const look = () => {
      const typed = TextInput.State.currentlyFocusedInput() as Placed | null;
      if (typed && (list.current?.getInnerViewRef() as Placed | null)?.contains?.(typed)) bring(typed, list.current, { still });
    };
    let timer: ReturnType<typeof setTimeout>;
    const never = () => clearTimeout(timer);
    // Once the list has given up the room.
    const soon = (ms: number) => {
      never();
      timer = setTimeout(look, ms);
    };
    return [soon, never];
  }, [list, still]);
  useEffect(() => {
    if (web) return;
    const heard = Keyboard.addListener("keyboardDidShow", () => soon(Platform.OS === "android" ? 220 : 40));
    return () => {
      heard.remove();
      never();
    };
  }, [soon, never]);
  return useMemo(() => (web ? {} : { onFocus: () => void (Keyboard.isVisible() && soon(40)) }), [soon]);
}

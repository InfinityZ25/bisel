import { useEffect, useSyncExternalStore } from "react";

import { useEdges } from "./keyboard";
import { useInLayer } from "./layer";

/*
 * The foot of the screen is shared: a tab bar stands there, or the buttons of a
 * sheet, and what comes up after them stands over them. Whoever is there says
 * how much of it they take, and only what's in the same layer is asked: an open
 * sheet covers the tab bar, and is in nobody's way.
 */
type Standing = { height: number; layer: object | null; /** It goes up with the keyboard, which would cover the others. */ lifted: boolean };

let standing: readonly Standing[] = [];
const listeners = new Set<() => void>();
const set = (next: readonly Standing[]) => {
  standing = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const get = () => standing;

/** Says that something takes this many points of the foot of the screen, from the edge up. 0 takes none. */
export function useStanding(height: number, { lifted = false }: { lifted?: boolean } = {}) {
  const layer = useInLayer();
  useEffect(() => {
    if (height <= 0) return;
    const own: Standing = { height, layer, lifted };
    set([...standing, own]);
    return () => set(standing.filter((each) => each !== own));
  }, [height, layer, lifted]);
}

const nobody: Standing = { height: 0, layer: null, lifted: false };

/** The tallest of what stands at the foot of the layer this is in. */
export function useStands(): Standing {
  const layer = useInLayer();
  return useSyncExternalStore(subscribe, get, get).reduce((most, each) => (each.layer === layer && each.height > most.height ? each : most), nobody);
}

/**
 * How many points to leave free at the end of a page that goes on behind a
 * TabBar: `contentContainerStyle={{ paddingBottom: useBottomSpace() }}`. With no
 * bar there, it's what the phone keeps for itself.
 */
export function useBottomSpace(): number {
  const { bottom } = useEdges();
  return Math.max(useStands().height, bottom);
}

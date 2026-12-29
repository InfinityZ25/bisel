import { Fragment, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

type Guest = { readonly key: number; node: ReactNode };
type State = { hosts: readonly object[]; guests: readonly Guest[] };

let state: State = { hosts: [], guests: [] };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const get = () => state;

/**
 * Where a Portal's children are drawn: over everything of the app, and it lets
 * every touch through that isn't on one of them. The provider has one, and so
 * has each layer, because a phone draws a modal over all the rest. Whichever
 * came last is the one in use. With nobody in it, it isn't there.
 */
export function Host() {
  const [self] = useState(() => ({}));
  const { hosts, guests } = useSyncExternalStore(subscribe, get, get);
  useLayoutEffect(() => {
    set({ hosts: [...state.hosts, self] });
    return () => set({ hosts: state.hosts.filter((host) => host !== self) });
  }, [self]);
  if (!guests.length || hosts.at(-1) !== self) return null;
  return (
    <View style={[StyleSheet.absoluteFill, styles.host]}>
      {guests.map(({ key, node }) => <Fragment key={key}>{node}</Fragment>)}
    </View>
  );
}

let made = 0;

/**
 * Draws its children over everything, sheets and dialogs too: a toast, a mark
 * that travels. They aren't in this place of the tree any more, so what they
 * ask of a context is what the provider has. A thing that stops the app until
 * it's answered is a Layer, and that keeps its place.
 */
export function Portal({ children }: { children: ReactNode }) {
  const guest = useRef<Guest | null>(null);
  useEffect(() => {
    guest.current ??= { key: ++made, node: children };
    guest.current.node = children;
    const own = guest.current;
    set({ guests: state.guests.includes(own) ? [...state.guests] : [...state.guests, own] });
  }, [children]);
  useEffect(() => () => set({ guests: state.guests.filter((each) => each !== guest.current) }), []);
  return null;
}

const styles = StyleSheet.create({ host: { pointerEvents: "box-none", zIndex: 1 } });

/** Room at the two ends of a plot, before it and after it, that charts one under the other agree on: so the same moment is at the same place in all of them. */
export type Edges = {
  /** Says how much this chart needs, and gives back how much all of them take. */
  ask: (owner: object, before: number, after: number) => { before: number; after: number };
  /** One that's gone needs none. */
  leave: (owner: object) => void;
  /** Called when it has become more or less for all. */
  subscribe: (listener: () => void) => () => void;
};

export function createEdges(): Edges {
  const needs = new Map<object, { before: number; after: number }>();
  const listeners = new Set<() => void>();
  let agreed = { before: 0, after: 0 };
  const agree = () => {
    const all = [...needs.values()];
    const next = { before: Math.max(0, ...all.map((each) => each.before)), after: Math.max(0, ...all.map((each) => each.after)) };
    if (next.before === agreed.before && next.after === agreed.after) return;
    agreed = next;
    listeners.forEach((listener) => listener());
  };
  return {
    ask(owner, before, after) {
      const known = needs.get(owner);
      if (known?.before !== before || known.after !== after) {
        needs.set(owner, { before, after });
        agree();
      }
      return agreed;
    },
    leave(owner) {
      if (needs.delete(owner)) agree();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

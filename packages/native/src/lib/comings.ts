import { useEffect, useLayoutEffect, useRef, useState } from "react";

export type Coming = { entering?: boolean; leaving?: boolean };

/**
 * A list of named things with those that have just gone still in it, for as long
 * as they take to leave, and those that have just come marked. Those that go are
 * where they were in the order. The web's own, from src/lib/comings.ts.
 */
export function useComings<Item extends { key: string }>(items: Item[], quiet: boolean, linger = 260): (Item & Coming)[] {
  type Gone = { item: Item; after: string | null };
  const signature = items.map((item) => item.key).join("\n");
  // As they last were on the screen: what goes leaves from there.
  const seen = useRef<Item[]>(items);
  const [state, setState] = useState<{ signature: string; gone: Gone[]; fresh: Set<string> }>({ signature, gone: [], fresh: new Set() });
  let { gone, fresh } = state;
  if (state.signature !== signature) {
    const now = new Set(items.map((item) => item.key));
    const before = seen.current;
    const had = new Set(before.filter((item) => !gone.some((each) => each.item.key === item.key)).map((item) => item.key));
    gone = quiet ? [] : before.map((item, index) => ({ item, after: before[index - 1]?.key ?? null })).filter(({ item }) => !now.has(item.key));
    fresh = quiet ? new Set() : new Set(items.filter((item) => !had.has(item.key)).map((item) => item.key));
    setState({ signature, gone, fresh });
  }
  useEffect(() => {
    if (!state.gone.length) return;
    const timer = setTimeout(() => setState((now) => (now.gone === state.gone ? { ...now, gone: [] } : now)), linger);
    return () => clearTimeout(timer);
  }, [state.gone, linger]);
  const shown: (Item & Coming)[] = items.map((item) => ({ ...item, entering: fresh.has(item.key) }));
  for (const { item, after } of gone) shown.splice(shown.findIndex((each) => each.key === after) + 1, 0, { ...item, entering: false, leaving: true });
  useLayoutEffect(() => {
    seen.current = shown;
  });
  return shown;
}

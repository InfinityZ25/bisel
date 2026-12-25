import { useCallback, useSyncExternalStore } from "react";

/** Whether the screen is of a kind, and told when that changes: a tablet is turned round in the middle of a question. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback((listener: () => void) => {
    const media = matchMedia(query);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [query]);
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => false);
}

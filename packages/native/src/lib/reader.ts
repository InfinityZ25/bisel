import { useEffect, useRef, type RefObject } from "react";
import { AccessibilityInfo, Platform } from "react-native";

/**
 * Whether a screen reader is on, for what's only asked when it's pressed: what's
 * held or slid by a hand is pressed twice by one. An iPhone presses for it as a
 * finger would, so the press itself doesn't say. A browser can't tell, and it's
 * never on there.
 */
export function useReader(): RefObject<boolean> {
  const on = useRef(false);
  useEffect(() => {
    if (Platform.OS === "web") return;
    AccessibilityInfo.isScreenReaderEnabled().then((is) => (on.current = is), () => {});
    const heard = AccessibilityInfo.addEventListener("screenReaderChanged", (is) => (on.current = is));
    return () => heard.remove();
  }, []);
  return on;
}

type Element = Parameters<typeof AccessibilityInfo.sendAccessibilityEvent>[0];
/** Takes whoever listens to something that has nothing to type in: a screen reader goes there, and in a browser so does the keyboard. `quiet` leaves the page where it is, for something that's still on its way in. */
export function attend(element: unknown, { quiet = false }: { quiet?: boolean } = {}) {
  if (!element) return;
  if (Platform.OS === "web") (element as { focus?: (how: { preventScroll: boolean }) => void }).focus?.({ preventScroll: quiet });
  else AccessibilityInfo.sendAccessibilityEvent(element as Element, "focus");
}

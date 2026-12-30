import { useCallback, useLayoutEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import type { LayoutChangeEvent, View } from "react-native";

interface Wide {
  ref: RefObject<ComponentRef<typeof View> | null>;
  wide: number;
  onLayout: (event: LayoutChangeEvent) => void;
}

/**
 * How wide something is, for what's drawn in points inside of it. It's asked as
 * soon as it has been laid out, before anything is on the screen, so what's
 * inside is right in its first frame. Until then it's 0.
 */
export function useWide(): Wide {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [wide, setWide] = useState(0);
  useLayoutEffect(() => {
    setWide((ref.current as unknown as { offsetWidth?: number } | null)?.offsetWidth ?? 0);
  }, []);
  const onLayout = useCallback((event: LayoutChangeEvent) => setWide(event.nativeEvent.layout.width), []);
  return { ref, wide, onLayout };
}

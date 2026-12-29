import { Backdrop, aurora, water, type Stir } from "@bisel/react";
import { useEffect, useRef, type ComponentRef } from "react";

import { loudnessOf, sky } from "../loudness.js";
import { useTheme } from "../theme.js";

/** Behind the first screen, from where there's glass to see it through: northern lights by night, sun on water by day. */
export function Sky() {
  const level = loudnessOf(useTheme());
  const night = useRef<ComponentRef<typeof Backdrop>>(null);
  const day = useRef<ComponentRef<typeof Backdrop>>(null);
  useEffect(() => {
    sky.stir = (at: Stir) => [night, day].forEach(({ current }) => current?.stir(at));
    return () => void (sky.stir = undefined);
  }, []);
  // The one that isn't shown isn't drawn either.
  return [[night, aurora, "only-dark"] as const, [day, water, "only-light"] as const].map(([ref, kind, when]) => (
    <Backdrop key={when} ref={ref} kind={kind} strength={0.4 + (level - 5) * 0.1} quiet="start" className={`${when} transition-opacity duration-700 [mask-image:linear-gradient(black_55%,transparent)] starting:opacity-0`} />
  ));
}

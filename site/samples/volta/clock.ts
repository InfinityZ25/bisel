/* What time it is, what time it will be, and whether it's dark. */
import { useAppearance } from "@bisel/react";
import { useSyncExternalStore } from "react";

import { useReadings } from "./world.js";

/** It's looked at once every twenty seconds, which is as wrong as a car's clock may be. */
const everyMinute = (listener: () => void) => {
  const timer = setInterval(listener, 20000);
  return () => clearInterval(timer);
};
const timeOf = (minutes: number) => new Date(Date.now() + minutes * 60000).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
/** So many minutes from now. What was slept through, or spent on a cable, went by on the car's own clock and on nobody else's. */
export const useTime = (ahead = 0) => {
  const { skipped } = useReadings();
  return useSyncExternalStore(everyMinute, () => timeOf(ahead + skipped), () => "");
};
/** Whether it's dark out there, which here means whether the page is. */
export function useNight() {
  const [appearance] = useAppearance();
  const system = useSyncExternalStore((listener) => {
    const query = matchMedia("(prefers-color-scheme: dark)");
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
  }, () => matchMedia("(prefers-color-scheme: dark)").matches, () => false);
  return appearance === "system" ? system : appearance === "dark";
}

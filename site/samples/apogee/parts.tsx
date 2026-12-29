import { Kbd, cn } from "@bisel/react";
import { useSyncExternalStore, type ComponentProps, type ReactNode } from "react";

import { PadKey } from "../../parts/pad/pad.js";
import { useByPad } from "./pads.js";
import type { Run } from "./run.js";

/** What there is to draw, four times a second at most. */
export const useShown = (run: Run) => useSyncExternalStore(run.watch, run.shown, run.shown);

/** One plate of the console. Whatever burns outside lights its lower edge. */
export function Plate({ title, aside, className, children, ...props }: Omit<ComponentProps<"section">, "title"> & { title?: ReactNode; aside?: ReactNode }) {
  return (
    <section className={cn("apogee-plate lifted edge relative flex min-h-0 min-w-0 flex-col rounded-card", className)} {...props}>
      {title && (
        <header className="flex h-10 shrink-0 items-center justify-between gap-2 ps-3.5 pe-2">
          <h2 className="truncate text-small font-semibold text-ink">{title}</h2>
          {aside}
        </header>
      )}
      {children}
      <span aria-hidden className="apogee-fire" />
      <span aria-hidden className="apogee-shade" />
    </section>
  );
}

/** A lamp the size of a lentil. Unlit until there's an answer. */
export const Lamp = ({ tone, className }: { tone?: "good" | "warn" | "bad"; className?: string }) => <span aria-hidden data-tone={tone} className={cn("apogee-lamp", className)} />;

/** What it's pressed with, on whatever they have in their hands. On a phone there's only room for it once that's a pad. */
export function Key({ keys, pad, free = false }: { keys?: string; pad: string; /** Only while the light's on nothing, as that's when this is what it presses. */ free?: boolean }) {
  const by = useByPad();
  if (by) return free && by === "lit" ? null : <Kbd aria-hidden className="apogee-pad-key"><PadKey name={pad} /></Kbd>;
  return keys ? <Kbd aria-hidden className="max-xl:hidden touch:hidden">{keys}</Kbd> : null;
}

/**
 * What kind of room there is for it, for what's drawn to a size: a desk, a
 * phone held upright, a small one, or one lying down.
 */
export type Room = "desk" | "phone" | "small" | "lying";
const LYING = "(height < 32.5rem) and (35rem <= width < 76rem)";
const NARROW = "(width < 43.75rem)";
const SMALL = "(width < 43.75rem) and (height < 44rem), (width < 22rem)";
const roomNow = (): Room => (matchMedia(LYING).matches ? "lying" : matchMedia(SMALL).matches ? "small" : matchMedia(NARROW).matches ? "phone" : "desk");
const watchRoom = (listener: () => void) => {
  const all = [LYING, NARROW, SMALL].map((each) => matchMedia(each));
  all.forEach((media) => media.addEventListener("change", listener));
  return () => all.forEach((media) => media.removeEventListener("change", listener));
};
export const useRoom = () => useSyncExternalStore(watchRoom, roomNow, () => "desk" as Room);

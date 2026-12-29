import { Ticker, cn } from "@bisel/react";
import { useEffect, type ReactNode } from "react";

import { useBeat } from "./beat.js";
import { priceOf, worthNow } from "./floor.js";
import { heldOf } from "./model/account.js";
import { get, set, useStore } from "./store.js";

/* Small things that several panels say the same way. */

/** Which colour a change has. Its sign says it too, for whoever can't tell the two apart. */
const toneOf = (value: number) => (value > 0 ? "text-(--bisel-up-ink)" : value < 0 ? "text-(--bisel-down-ink)" : "text-ink-3");
export const Gain = ({ value, className, children }: { value: number; className?: string; children: ReactNode }) => <span className={cn("tabular-nums", toneOf(value), className)}>{children}</span>;

/** Money that rolls as it changes. Once a day goes by in minutes there's nothing in that to be read, and it only changes. */
export const Rolls = ({ children }: { children: string }) => (useStore(({ speed, running }) => running && speed > 20) ? children : <Ticker>{children}</Ticker>);

/** The names over columns of figures. */
export const Heads = ({ className, children }: { className?: string; children: ReactNode }) => <div aria-hidden className={cn("flex h-6 shrink-0 items-center border-b border-line px-2.5 text-caption text-ink-3", className)}>{children}</div>;

const readWorth = () => {
  const { account } = get();
  const worth = worthNow();
  return { worth: Math.round(worth), today: Math.round(worth - account.dawn), held: Math.round((heldOf(account, priceOf) / Math.max(1, worth)) * 100) };
};
/** What it's all worth. Whoever says it reads it for all of them. */
export function useWorth() {
  const looking = useStore((state) => state.looking);
  const account = useStore((state) => state.account);
  const known = useStore((state) => state.worth);
  const look = () => {
    const now = readWorth();
    const was = get().worth;
    if (!was || was.worth !== now.worth || was.today !== now.today || was.held !== now.held) set({ worth: now });
  };
  useBeat(look, { every: 500 });
  useEffect(look, [account, looking]);
  return known ?? readWorth();
}

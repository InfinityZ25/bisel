/* A streak that forgives, forged: a link for every week that was kept, and one of another make where a spare one was spent. */
import { cn, type DateString } from "@bisel/react";
import { useMemo } from "react";

import { chainOf, KEEPS } from "./body.js";
import { Links } from "./links.js";
import { useMedia } from "./media.js";
import type { Session } from "./strength.js";
import { many } from "./words.js";

export function Chain({ sessions, today, className }: { sessions: readonly Session[]; today: DateString; className?: string }) {
  const { weeks, long, spare, best } = useMemo(() => chainOf(sessions, today), [sessions, today]);
  // As many as have room to be links and not dots.
  const narrow = useMedia("(max-width: 39.99rem), (max-height: 30rem)", true);
  const last = weeks.slice(narrow ? -12 : -18);
  const now = weeks[weeks.length - 1];
  const left = KEEPS - now.done;
  return (
    <section aria-label="Weeks in a row" className={cn("forge-chain", className)}>
      <p className="flex items-baseline gap-2"><span className="text-heading font-semibold tabular-nums">{many(long, "week")}</span><span className="text-small text-ink-3">{long === 0 ? "in a row. Everyone starts here" : long >= best ? "in a row, the longest yet" : `in a row. The longest was ${best}`}</span></p>
      <Links weeks={last} />
      <p className="text-small text-ink-3">{now.state === "now" ? (left === KEEPS ? "Two sessions keep this week." : "One more session keeps this week.") : "This week’s kept."} {spare ? `${spare === 2 ? "Two weeks" : "A week"} off in hand, for a cold or a beach.` : "Four kept weeks earn one off."}</p>
    </section>
  );
}

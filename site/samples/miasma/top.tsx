/* Where it is, when it is, and what's been picked out of it all. */
import { Button, Tag, cn, useNarrowed } from "@bisel/react";

import { count, said, useCases } from "./cases.js";

export function Top({ className }: { className?: string }) {
  return (
    <header className={cn("flex shrink-0 items-center gap-x-4 gap-y-1.5", className)}>
      <p className="shrink-0 text-body"><span className="font-semibold text-ink">Sallow Quay</span><span className="ms-2 text-ink-3 max-sm:hidden">Friday 18 September, 18:00</span></p>
      <Picked className="ms-auto" />
    </header>
  );
}

export function Picked({ className }: { className?: string }) {
  const cases = useCases();
  const { count: all, left, filters } = useNarrowed(cases);
  return (
    <div className={cn("flex min-w-0 items-center gap-1.5 text-small", className)}>
      {[...filters].map(([column, filter]) => <Tag key={column} color="gray" onRemove={() => cases.filter(column, null)}>{said(column, filter)}</Tag>)}
      {filters.size > 1 && <Button size="sm" variant="ghost" onClick={() => cases.clear()}>Everybody</Button>}
      <p className="shrink-0 not-first:ms-1.5 text-ink-2 tabular-nums" aria-live="polite"><strong className="font-semibold text-ink">{count(left)}</strong> {filters.size ? `of ${count(all)} ill` : "known to be ill"}</p>
    </div>
  );
}

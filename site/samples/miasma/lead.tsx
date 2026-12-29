/* The question that's being asked, and the next one. */
import { Button, IconButton, Swap } from "@bisel/react";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { useCases } from "./cases.js";
import { ask, leads } from "./leads.js";
import { useStore } from "./store.js";

export function Question() {
  const cases = useCases();
  const lead = useStore((state) => state.lead);
  const { ask: question, see } = leads[lead];
  const go = (next: number) => {
    ask(cases, next);
    history.replaceState(history.state, "", `#${leads[next].id}`);
  };
  return (
    <section aria-label="What to ask" className="flex min-w-0 items-start gap-x-6 gap-y-2 max-sm:flex-col">
      <div className="min-w-0 flex-1" aria-live="polite">
        <Swap id={lead}>
          <h2 className="text-heading font-semibold text-ink">{question}</h2>
          <p className="miasma-see mt-0.5 text-body text-pretty text-ink-2">{see}</p>
        </Swap>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="me-1 text-small text-ink-3 tabular-nums">{lead + 1} of {leads.length}</span>
        <IconButton label="The question before" variant="secondary" size="sm" disabled={!lead} onClick={() => go(lead - 1)}><ArrowLeft aria-hidden /></IconButton>
        <Button size="sm" variant={lead === leads.length - 1 ? "secondary" : "primary"} icon={<ArrowRight aria-hidden />} onClick={() => go((lead + 1) % leads.length)}>{lead === leads.length - 1 ? "Start over" : "Next"}</Button>
      </div>
    </section>
  );
}

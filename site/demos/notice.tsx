import { Button, Notice } from "@bisel/react";
import { useState } from "react";

/** Something to know before going on. What just happened is a toast. The highlight is for good news nobody has to act on. */
export function Tones() {
  return (
    <div className="grid w-full max-w-xl gap-3">
      <Notice>The shop is closed from 24 December to 6 January.</Notice>
      <Notice tone="accent" title="A new drawing is waiting">Maren uploaded revision 04 this morning.</Notice>
      <Notice tone="highlight" title="You can now quote in euros">Choose the currency beside the total.</Notice>
      <Notice tone="good">The deposit arrived.</Notice>
      <Notice tone="warn" title="The alder is two weeks late" action={<Button size="sm">Move the date</Button>}>This job was promised for 19 February.</Notice>
      <Notice tone="bad" title="The quote didn’t go out">The address pilar@ is missing its second half. Fix it and send again.</Notice>
    </div>
  );
}

/** One that can be put away once it’s read. The page makes room for it and closes up after it. */
export function Dismissed() {
  const [open, setOpen] = useState(true);
  return (
    <div className="w-full max-w-xl">
      <Notice open={open} onDismiss={() => setOpen(false)} tone="accent" title="The workshop moves on Friday" className="mb-3">Deliveries come to the back gate until then.</Notice>
      <div className="flex items-center justify-between gap-4 rounded-card px-5 py-4 lifted">
        <span className="min-w-0"><span className="block font-medium text-ink">Oak bookcase</span><span className="block text-small text-ink-3">Leaves on Tuesday at ten</span></span>
        <Button size="sm" disabled={open} onClick={() => setOpen(true)}>Show it again</Button>
      </div>
    </div>
  );
}

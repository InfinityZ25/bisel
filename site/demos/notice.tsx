import { Button, Notice } from "bisel";

/** Something to know before going on. What just happened is a toast. */
export function Tones() {
  return (
    <div className="grid w-full max-w-xl gap-3">
      <Notice>The shop is closed from 24 December to 6 January.</Notice>
      <Notice tone="accent" title="A new drawing is waiting">Maren uploaded revision 04 this morning.</Notice>
      <Notice tone="good">The deposit arrived.</Notice>
      <Notice tone="warn" title="The alder is two weeks late" action={<Button size="sm">Move the date</Button>}>This job was promised for 19 February.</Notice>
      <Notice tone="bad" title="The quote didn’t go out">The address pilar@ is missing its second half. Fix it and send again.</Notice>
    </div>
  );
}

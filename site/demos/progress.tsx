import { Button, Card, Progress, Skeleton, Spinner } from "bisel";
import { useState } from "react";

/** How far along something is. */
export function Bar() {
  const [done, setDone] = useState(24);
  return (
    <div className="grid w-full max-w-sm gap-5">
      <Progress detailed label="Oak bookcase, hours used" value={done} max={54} />
      <Progress detailed label="Timber budget" value={96} tone="warn" />
      <Progress label="Reading the drawing" />
      <Button size="sm" className="justify-self-start" onClick={() => setDone(done >= 54 ? 6 : done + 12)}>Work a day</Button>
    </div>
  );
}

/** A spinner takes the size and colour of its text. */
export function Spinners() {
  return (
    <>
      <Spinner label="Loading" />
      <span className="inline-flex items-center gap-2 text-ink-2"><Spinner /> Saving the drawing…</span>
      <Spinner className="size-6 text-accent" label="Loading" />
    </>
  );
}

/** The shape of what's coming. Give it the size of the real thing and nothing jumps when it arrives. */
export function Skeletons() {
  return (
    <Card className="w-full max-w-sm">
      <div className="flex items-center gap-3">
        <Skeleton className="size-11 rounded-full" />
        <div className="flex-1 space-y-2"><Skeleton className="w-2/5" /><Skeleton className="h-3 w-3/5" /></div>
      </div>
      <Skeleton lines={3} className="mt-5" />
    </Card>
  );
}

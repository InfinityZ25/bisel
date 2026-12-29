import { Avatar, Button, Card, Placeholder, Progress, Skeleton, Spinner } from "@bisel/react";
import { useEffect, useState } from "react";

/** How far along something is. A full bar says it's done. */
export function Bar() {
  const [done, setDone] = useState(24);
  return (
    <div className="grid w-full max-w-sm gap-5">
      <Progress detailed label="Oak bookcase, hours used" value={done} max={54} />
      <Progress detailed label="Timber budget" value={96} tone="warn" />
      <Button size="sm" className="justify-self-start" onClick={() => setDone(done >= 54 ? 0 : Math.min(54, done + 10))}>{done >= 54 ? "Start another" : "Work a day"}</Button>
    </div>
  );
}

/** When the size isn't known yet. It only says that something is moving. As soon as there's a figure, the piece that was moving becomes the bar. */
export function Unknown() {
  const [sent, setSent] = useState<number>();
  useEffect(() => {
    if (sent === undefined || sent >= 100) return;
    const timer = setTimeout(() => setSent(Math.min(100, sent + 7 + ((sent * 13) % 19))), 420);
    return () => clearTimeout(timer);
  }, [sent]);
  return (
    <div className="grid w-full max-w-sm gap-5">
      <Progress detailed label="Sending the drawings" value={sent} />
      <Button size="sm" className="justify-self-start" onClick={() => setSent(sent === undefined ? 12 : undefined)}>{sent === undefined ? "Find out how much there is" : "Start again"}</Button>
    </div>
  );
}

/** The shape of what's coming, then the thing itself. Give each piece the size of the real one and nothing jumps when it arrives. What's below moves over if it turns out taller. */
export function Skeletons() {
  const [ready, setReady] = useState(false);
  return (
    <div className="grid w-full max-w-sm gap-4">
      <Card>
        <Placeholder
          ready={ready}
          skeleton={
            <>
              <div className="flex items-center gap-3">
                <Skeleton className="size-11 rounded-full" />
                <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-2/5" /><Skeleton className="h-3 w-3/5" /></div>
              </div>
              <Skeleton lines={3} className="mt-5 pb-1" />
            </>
          }
        >
          <div className="flex items-center gap-3">
            <Avatar name="Pilar Soto" size="lg" />
            <div><p className="font-semibold text-ink">Pilar Soto</p><p className="text-small text-ink-3">Alder dining table, seats eight</p></div>
          </div>
          <p className="mt-4 text-ink-2">Could the top be oiled rather than lacquered? We’ve two small children and I’d rather it could be sanded back one day. The knot at the left end stays, please.</p>
        </Placeholder>
      </Card>
      <Button size="sm" className="justify-self-start" onClick={() => setReady(!ready)}>{ready ? "Wait again" : "It’s here"}</Button>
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

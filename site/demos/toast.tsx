import { Button, toast } from "bisel";

/** Says that something happened. Call it from anywhere; one Toaster in the page shows it. It waits while you point at it, and while the tab is hidden. */
export function Tones() {
  return (
    <>
      <Button onClick={() => toast("The van leaves at ten")}>Plain</Button>
      <Button onClick={() => toast.good("Quote sent")}>Good</Button>
      <Button onClick={() => toast.warn("Two boards left", { description: "Order more before the bench job." })}>Warning</Button>
      <Button onClick={() => toast.bad("Couldn’t send the quote")}>Error</Button>
    </>
  );
}

/** One thing to do about it. A toast with something to press stays longer. */
export function Undo() {
  return <Button onClick={() => toast("Ash bench archived", { action: { label: "Undo", onSelect: () => toast.good("It’s back") } })}>Archive</Button>;
}

/** Work that takes a moment: one toast that waits, then says how it went. */
export function Work() {
  return (
    <Button
      onClick={() =>
        toast.promise(new Promise<number>((resolve) => setTimeout(() => resolve(4), 1800)), {
          loading: "Uploading drawings…",
          good: (count) => `${count} drawings uploaded`,
          bad: "The upload stopped",
        })
      }
    >
      Upload
    </Button>
  );
}

import { Button, toast } from "@bisel/react";

/** Says that something happened. Call it from anywhere; one Toaster in the page shows it. Send one away with a flick, sideways or down. */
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

/** Work that takes a moment: one toast that waits, then says how it went. It fits itself to the new words. */
export function Work() {
  const upload = (works: boolean) =>
    toast.promise(new Promise<number>((resolve, reject) => setTimeout(() => (works ? resolve(4) : reject(new Error())), 1800)), {
      loading: "Uploading…",
      good: (count) => `${count} drawings uploaded to the oak bookcase`,
      bad: "The upload stopped half-way",
    }).catch(() => {});
  return (
    <>
      <Button onClick={() => upload(true)}>Upload</Button>
      <Button variant="ghost" onClick={() => upload(false)}>Upload, and fail</Button>
    </>
  );
}

const news = ["Pilar accepted the quote", "The oak is in: twelve boards", "Idris moved Friday’s delivery", "Café Tramuntana paid the deposit"];

/** Several stand behind the newest one. Point at them, or tap them, and they spread out and wait while you read; so they do while the tab is hidden. */
export function Several() {
  return <Button onClick={() => news.forEach((each, index) => setTimeout(() => toast(each, { tone: index % 2 ? "good" : "neutral" }), index * 260))}>Come back from lunch</Button>;
}

/** One thing to do about it. A toast with something to press stays longer. */
export function Undo() {
  return <Button onClick={() => toast("Ash bench archived", { action: { label: "Undo", onSelect: () => toast.good("It’s back") } })}>Archive</Button>;
}

import { Button, HoverCard, InfoTip, Tooltip } from "bisel";

/** A few words about a control. The first waits half a second; the next along the row opens at once. */
export function Basic() {
  return (
    <>
      <Tooltip content="Sent to the client as a PDF"><Button>Send quote</Button></Tooltip>
      <Tooltip content="Only you can see drafts"><Button>Save draft</Button></Tooltip>
      <Tooltip content="Keeps the drawings" side="bottom"><Button>Archive</Button></Tooltip>
    </>
  );
}

/** An "i" for the sentence that would crowd a label. It opens on hover, on focus and on tap. */
export function Info() {
  return <p className="flex items-center gap-1.5">Kerf allowance <InfoTip>What the saw turns to dust: three millimetres a cut, on our blades.</InfoTip></p>;
}

/** A card with more in it. The pointer can travel inside. */
export function WithCard() {
  return (
    <HoverCard label="Alder" content={<><p className="font-semibold text-ink">Alder</p><p>Light, even and easy to carve. It darkens to a warm brown within a year.</p></>}>
      <button type="button" className="focus-ring cursor-help rounded-mark font-medium text-ink underline decoration-line-field decoration-dotted underline-offset-4">Alder</button>
    </HoverCard>
  );
}

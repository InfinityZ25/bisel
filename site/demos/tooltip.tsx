import { Button, HoverCard, IconButton, InfoTip, Tooltip } from "@bisel/react";
import { Archive, Copy, Printer, Send, Undo2 } from "lucide-react";

/** A few words about a control. The first waits half a second. After that it's one bubble, which goes along the row with the pointer and takes the size of what it says. */
export function Basic() {
  return (
    <>
      <Tooltip content="Sent to the client as a PDF"><Button>Send quote</Button></Tooltip>
      <Tooltip content="Only you can see drafts"><Button>Save draft</Button></Tooltip>
      <Tooltip content="Keeps the drawings"><Button>Archive</Button></Tooltip>
    </>
  );
}

/** An icon's name. An IconButton brings its own, so a row of them explains itself. */
export function Names() {
  return (
    <div className="flex gap-1">
      <IconButton label="Undo"><Undo2 aria-hidden /></IconButton>
      <IconButton label="Copy the measurements"><Copy aria-hidden /></IconButton>
      <IconButton label="Print"><Printer aria-hidden /></IconButton>
      <IconButton label="Send to Harbour School"><Send aria-hidden /></IconButton>
      <IconButton label="Archive"><Archive aria-hidden /></IconButton>
    </div>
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

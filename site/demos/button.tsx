import { Button, ButtonGroup, ButtonLink, CopyButton, GroupButton, IconButton, TextLink, Ticker, ToggleButton } from "@bisel/react";
import { Bell, Check, ChevronLeft, ChevronRight, Clock, Download, MoreHorizontal, Plus, Send, Star, Trash2 } from "lucide-react";
import { useState } from "react";

/** Four variants. One primary per view, for the thing most people came to do. Everything else is secondary, or ghost where it repeats. */
export function Variants() {
  return (
    <>
      <Button variant="primary">Send quote</Button>
      <Button>Save draft</Button>
      <Button variant="ghost">Cancel</Button>
      <Button variant="danger">Delete</Button>
    </>
  );
}

/** Three sizes. Under a finger they all grow to at least 44 pixels, whatever the screen's width. */
export function Sizes() {
  return (
    <>
      <Button size="sm">Small</Button>
      <Button>Medium</Button>
      <Button size="lg">Large</Button>
    </>
  );
}

/** With an icon. It hangs two pixels nearer the edge, because an icon weighs less than a word. */
export function WithIcon() {
  return (
    <>
      <Button variant="primary" icon={<Plus aria-hidden />}>New job</Button>
      <Button icon={<Download aria-hidden />}>Export</Button>
      <ButtonLink href="#with-icon" icon={<ChevronLeft aria-hidden />}>A link</ButtonLink>
    </>
  );
}

/** Its words can change. The new ones take the place of the old, a spinner takes the place of the icon, and the width follows. While it works it keeps the focus and ignores presses. */
export function Changing() {
  const [quote, setQuote] = useState<"draft" | "sending" | "sent">("draft");
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button
        variant="primary"
        loading={quote === "sending"}
        icon={quote === "sent" ? <Check aria-hidden /> : <Send aria-hidden />}
        onClick={() => {
          if (quote === "sent") return setQuote("draft");
          setQuote("sending");
          setTimeout(() => setQuote("sent"), 1600);
        }}
      >
        {{ draft: "Send quote", sending: "Sending…", sent: "Sent" }[quote]}
      </Button>
      <Button
        loading={busy}
        onClick={() => {
          setBusy(true);
          setTimeout(() => setBusy(false), 1600);
        }}
      >
        Save draft
      </Button>
    </>
  );
}

/** Icon buttons need a label. It's read aloud, and shown on hover: run along the row and the next ones open at once. The star stays down while it's pressed. */
export function Icons() {
  const [starred, setStarred] = useState(true);
  return (
    <>
      <IconButton label="Notifications" variant="secondary"><Bell aria-hidden /></IconButton>
      <IconButton label="Star" variant="secondary" pressed={starred} onClick={() => setStarred(!starred)}><Star aria-hidden /></IconButton>
      <IconButton label="History"><Clock aria-hidden /></IconButton>
      <IconButton label="Delete"><Trash2 aria-hidden /></IconButton>
      <IconButton label="More"><MoreHorizontal aria-hidden /></IconButton>
      <CopyButton value="JOB-0142" label="Copy the job number" />
    </>
  );
}

/** A group shares one edge between buttons that act on the same thing. */
export function Group() {
  const [week, setWeek] = useState(48);
  return (
    <ButtonGroup label="Week">
      <GroupButton aria-label="Previous week" onClick={() => setWeek(week - 1)}><ChevronLeft aria-hidden /></GroupButton>
      <GroupButton onClick={() => setWeek(48)} className="min-w-24"><span>Week <Ticker>{week}</Ticker></span></GroupButton>
      <GroupButton aria-label="Next week" onClick={() => setWeek(week + 1)}><ChevronRight aria-hidden /></GroupButton>
    </ButtonGroup>
  );
}

/** A toggle is still a button: a filter, a mode. For a setting that is saved, use a Switch. */
export function Toggle() {
  const [late, setLate] = useState(true);
  const [mine, setMine] = useState(false);
  return (
    <>
      <ToggleButton pressed={late} onPressedChange={setLate} icon={<Clock aria-hidden />} count={3}>Needs attention</ToggleButton>
      <ToggleButton pressed={mine} onPressedChange={setMine}>My jobs</ToggleButton>
    </>
  );
}

/** A link in a sentence. It is underlined at rest, so colour is never the only sign. */
export function Link() {
  return <p>The drawing is in <TextLink href="#link">Alder table, final.pdf</TextLink>, with the client’s notes.</p>;
}

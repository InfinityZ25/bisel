import { Button, ButtonGroup, ButtonLink, CopyButton, GroupButton, IconButton, TextLink, ToggleButton } from "bisel";
import { Bell, ChevronLeft, ChevronRight, Clock, Download, MoreHorizontal, Plus, Trash2 } from "lucide-react";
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

/** Loading keeps the button's width and its focus, and ignores presses until the work is done. */
export function Loading() {
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="primary"
      loading={busy}
      onClick={() => {
        setBusy(true);
        setTimeout(() => setBusy(false), 1600);
      }}
    >
      Send to the shop
    </Button>
  );
}

/** Icon buttons need a label. It's read aloud, and shown on hover: run along the row and the next ones open at once. */
export function Icons() {
  return (
    <>
      <IconButton label="Notifications" variant="secondary"><Bell aria-hidden /></IconButton>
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
      <GroupButton onClick={() => setWeek(48)} className="min-w-24 tabular-nums">Week {week}</GroupButton>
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

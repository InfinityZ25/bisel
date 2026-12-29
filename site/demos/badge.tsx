import { Badge, Button, Count, Rearrange, Tag, type Tone } from "@bisel/react";
import { Check } from "lucide-react";
import { useState } from "react";

/** A state in a word. The dot marks one that changes. The text carries the meaning; the colour only repeats it. */
export function Tones() {
  return (
    <>
      <Badge dot>Enquiry</Badge>
      <Badge dot tone="accent">Quoted</Badge>
      <Badge dot tone="warn">Waiting for timber</Badge>
      <Badge dot tone="good">Delivered</Badge>
      <Badge dot tone="bad">Late</Badge>
    </>
  );
}

const states: [string, Tone][] = [["Enquiry", "neutral"], ["Quoted", "accent"], ["Waiting for timber", "warn"], ["In the shop", "accent"], ["Delivered", "good"]];

/** From one state to the next. The badge takes the new words and their colour where it is, and its width follows. */
export function Changing() {
  const [at, setAt] = useState(1);
  const [state, tone] = states[at];
  return (
    <div className="flex w-full max-w-sm items-center justify-between gap-3 rounded-card py-3 ps-4 pe-3 lifted">
      <span className="grid justify-items-start gap-1">
        <span className="text-body font-medium text-ink">Alder dining table</span>
        <Badge dot tone={tone}>{state}</Badge>
      </span>
      <Button size="sm" onClick={() => setAt((at + 1) % states.length)}>{at === states.length - 1 ? "Start again" : "Next step"}</Button>
    </div>
  );
}

/** Plain labels, small ones and counts. The highlight is for what’s worth noticing and isn’t a state: something new, something recommended. */
export function Kinds() {
  return (
    <>
      <Badge>Repair</Badge>
      <Badge tone="good" icon={<Check aria-hidden />}>Paid</Badge>
      <Badge size="sm" tone="highlight">New</Badge>
      <Count>12</Count>
      <Count tone="accent">3</Count>
      <Count tone="highlight">1</Count>
    </>
  );
}

const words = ["Kitchen", "Outdoor", "Repair", "School", "Restoration", "Rush", "Gift"];

/** Tags are what people file things under. They're square where badges are round, and a word always gets the same colour. */
export function Tags() {
  return <>{words.map((name) => <Tag key={name}>{name}</Tag>)}</>;
}

/** Tags with a cross. In a Rearrange, the others close up when one goes. */
export function Removable() {
  const [tags, setTags] = useState(words);
  return (
    <Rearrange className="flex min-h-control-md w-full max-w-sm flex-wrap items-center justify-center gap-1.5">
      {tags.map((name) => <Tag key={name} onRemove={() => setTags(tags.filter((each) => each !== name))}>{name}</Tag>)}
      {!tags.length && <Button size="sm" onClick={() => setTags(words)}>Put them back</Button>}
    </Rearrange>
  );
}

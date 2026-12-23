import { Badge, Count, Tag } from "bisel";
import { Check } from "lucide-react";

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

/** Plain labels, small ones and counts. */
export function Kinds() {
  return (
    <>
      <Badge>Repair</Badge>
      <Badge tone="good" icon={<Check aria-hidden />}>Paid</Badge>
      <Badge size="sm" tone="accent">New</Badge>
      <Count>12</Count>
      <Count tone="accent">3</Count>
    </>
  );
}

/** Tags are what people file things under. They're square where badges are round, and a word always gets the same colour. */
export function Tags() {
  return <>{["Kitchen", "Outdoor", "Repair", "School", "Restoration", "Rush", "Gift"].map((name) => <Tag key={name}>{name}</Tag>)}</>;
}

import { Activity, CommentBox, RelativeTime, type ActivityItem } from "@bisel/react";
import { FileCheck } from "lucide-react";
import { useState } from "react";

const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();

/** What happened and what was said, in one line of time. Write something: ⌘ or Ctrl with Enter sends it. */
export function Feed() {
  const [items, setItems] = useState<ActivityItem[]>([
    { id: "1", person: { name: "Maren Holt" }, action: "sent the quote", date: ago(76) },
    { id: "2", icon: <FileCheck aria-hidden />, action: "Pilar Soto accepted it", date: ago(29) },
    { id: "3", person: { name: "Idris Kane" }, date: ago(3), comment: "The wide board has a knot at the left end. She wants to keep it." },
  ]);
  return (
    <div className="grid w-full max-w-md gap-5">
      <Activity label="Job 0142" items={items} />
      <CommentBox onSend={(comment) => setItems([...items, { id: crypto.randomUUID(), person: { name: "You" }, date: ago(0), comment }])} />
    </div>
  );
}

/** A moment, said the way people say it, and kept up to date. Hover for the exact one. */
export function Time() {
  return <p>Last cut <RelativeTime date={ago(5)} className="font-medium" />, first drawn <RelativeTime date="2026-10-02T09:30:00Z" className="font-medium" />.</p>;
}

import { Calendar, DateInput, Field } from "@bisel/react";
import { useState } from "react";

/** Typed or picked. The separators appear as you type, in the reader's own order: change the language in the corner and this field follows. The form always gets YYYY-MM-DD. */
export function Input() {
  const [due, setDue] = useState<string | null>("2027-02-19");
  return (
    <div className="grid w-full max-w-xs gap-2">
      <Field label="Promised for"><DateInput value={due} onValueChange={setDue} /></Field>
      <p className="text-small text-ink-3">The form gets <code className="font-mono text-ink">{due ?? "nothing"}</code></p>
    </div>
  );
}

/** The month on its own. Press its name to go out to the months and the years, or swipe from one month to the next. Arrows move by day and week, Page Up and Page Down by month. Here the weekends are closed. */
export function Month() {
  const [day, setDay] = useState("2027-02-19");
  return (
    <div className="rounded-card p-3 lifted">
      <Calendar value={day} onSelect={setDay} isDisabled={(date) => [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay())} />
    </div>
  );
}

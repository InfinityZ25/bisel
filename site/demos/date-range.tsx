import { Card, DateRangeInput, Field, Form, RangeCalendar, SubmitButton, toast, type DateRange, type DateRangePreset } from "@bisel/react";
import { useState } from "react";

const presets: DateRangePreset[] = [
  { label: "This week", range: { from: "2027-02-15", to: "2027-02-21" } },
  { label: "Last 7 days", range: { from: "2027-02-13", to: "2027-02-19" } },
  { label: "Last 30 days", range: { from: "2027-01-21", to: "2027-02-19" } },
  { label: "February", range: { from: "2027-02-01", to: "2027-02-28" } },
  { label: "This quarter", range: { from: "2027-01-01", to: "2027-03-31" } },
];

/** One stretch across two months. Press the first day and the last, or drag from one to the other. Take either end again to change it. A range that has a name glides there. */
export function Months() {
  const [range, setRange] = useState<DateRange | null>({ from: "2027-02-10", to: "2027-02-19" });
  return (
    <div className="max-w-full rounded-card p-3 lifted">
      <RangeCalendar value={range} onValueChange={setRange} presets={presets} />
    </div>
  );
}

/** Two dates in one field. Type both, or open the months. The form gets each as YYYY-MM-DD. */
export function Input() {
  const [range, setRange] = useState<DateRange | null>({ from: "2027-02-10", to: "2027-02-19" });
  return (
    <div className="grid w-full max-w-xs gap-2">
      <Field label="Hours between"><DateRangeInput value={range} onValueChange={setRange} presets={presets} /></Field>
      <p className="text-small text-ink-3">The form gets <code className="font-mono text-ink">{range ? `${range.from} ${range.to}` : "nothing"}</code></p>
    </div>
  );
}

/** With limits. Two weeks at most, not before February, and it can’t start or end on a weekend, though it can go over one. */
export function Limits() {
  return (
    <Card title="Close the workshop" className="w-full max-w-sm">
      <Form onSubmit={(data) => { toast(`Closed from ${data.get("closed-from")} to ${data.get("closed-to")}`); }}>
        <Field label="Closed" name="closed" hint="14 days at most">
          <DateRangeInput required month="2027-02-01" min="2027-02-01" maxDays={14} isDisabled={(day) => [0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay())} />
        </Field>
        <SubmitButton>Tell everyone</SubmitButton>
      </Form>
    </Card>
  );
}

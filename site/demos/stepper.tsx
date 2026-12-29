import { Field, NumberStepper } from "@bisel/react";
import { useState } from "react";

/** Press, or hold and it runs. At its limit the figure strains a little and comes back. Drag the figure sideways to go further, or press it and type. */
export function Basic() {
  return <NumberStepper aria-label="Chairs" defaultValue={6} max={12} />;
}

const people = [
  { name: "Adults", note: "16 and over", from: 1 },
  { name: "Children", note: "4 to 15", from: 0 },
  { name: "Under 4", note: "On a lap, free", from: 0 },
];

/** A row for each thing that's counted. Every stepper is as wide as its longest figure, so nothing moves when a digit is added. */
export function Travellers() {
  const [count, setCount] = useState([2, 1, 0]);
  return (
    <ul className="w-full max-w-sm divide-y divide-line rounded-card px-5 lifted">
      {people.map(({ name, note, from }, index) => (
        <li key={name} className="flex items-center justify-between gap-4 py-3.5">
          <span className="min-w-0">
            <span id={`count-${index}`} className="block font-medium text-ink">{name}</span>
            <span className="block text-small text-ink-3">{note}</span>
          </span>
          <NumberStepper aria-labelledby={`count-${index}`} min={from} max={9} value={count[index]} onValueChange={(next) => setCount((now) => now.with(index, next))} />
        </li>
      ))}
    </ul>
  );
}

/** With a unit, decimals and a size. In a form it's a plain number under its name. */
export function Units() {
  return (
    <div className="flex flex-wrap items-end justify-center gap-x-6 gap-y-5">
      <Field label="Nights" name="nights"><NumberStepper size="sm" min={1} max={30} defaultValue={3} format={(value) => (value === 1 ? "1 night" : `${value} nights`)} /></Field>
      <Field label="Board" name="board"><NumberStepper min={1.5} max={8} step={0.5} defaultValue={2.5} format={(value) => `${value.toFixed(1)} cm`} /></Field>
      <Field label="Copies" name="copies"><NumberStepper size="lg" min={1} max={2000} defaultValue={250} /></Field>
    </div>
  );
}

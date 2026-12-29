import { Rating, Swap } from "@bisel/react";
import { Hammer } from "lucide-react";
import { useState } from "react";

const words = ["Not rated yet", "Poor", "Could be better", "Good", "Very good", "Couldn’t be better"];

/** The light runs to the star under the pointer. Press to keep it, or slide along and let go. Slide off the start to take it back. */
export function Basic() {
  const [stars, setStars] = useState(3);
  return (
    <div className="grid justify-items-center gap-3">
      <Rating label="How was the table?" size="lg" value={stars} onValueChange={setStars} />
      <Swap id={stars} className="text-center text-body font-medium text-ink-2">{words[stars]}</Swap>
    </div>
  );
}

const reviews = [
  { piece: "Alder dining table", rating: 4.8, count: 32 },
  { piece: "Oak bookcase", rating: 4.3, count: 18 },
  { piece: "Ash bench", rating: 3.6, count: 7 },
];

/** An average is only shown, to the exact fraction. */
export function Average() {
  return (
    <ul className="w-full max-w-sm divide-y divide-line rounded-card px-5 lifted">
      {reviews.map(({ piece, rating, count }) => (
        <li key={piece} className="flex items-center gap-3 py-3">
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-ink">{piece}</span>
            <Rating readOnly size="sm" label={piece} value={rating} />
          </span>
          <span className="text-end">
            <span className="block font-semibold text-ink tabular-nums">{rating}</span>
            <span className="block text-small text-ink-3">{count} reviews</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Halves, and any icon. */
export function Halves() {
  return <Rating label="Workmanship" step={0.5} defaultValue={3.5} icon={<Hammer />} />;
}

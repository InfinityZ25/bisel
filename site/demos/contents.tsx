import { Contents, cn } from "@bisel/react";

const parts = [
  { id: "timber", label: "Choosing the timber", level: 1, lines: 3 },
  { id: "moisture", label: "How dry it should be", level: 2, lines: 1 },
  { id: "joints", label: "Joints", level: 1, lines: 2 },
  { id: "tenon", label: "Mortise and tenon", level: 2, lines: 1 },
  { id: "dovetail", label: "Dovetails", level: 2, lines: 1 },
  { id: "glue", label: "Gluing up", level: 1, lines: 3 },
  { id: "finish", label: "Oil or wax", level: 1, lines: 4 },
];

/** Scroll the page beside it. The mark follows what’s being read and stretches over every part in view. Pressing a heading takes you there. */
export function Guide() {
  return (
    <div className="grid w-full max-w-2xl gap-6 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <Contents title="Making a table" items={parts} />
      <div tabIndex={0} role="region" aria-label="Making a table" className="focus-ring h-72 fade-y overflow-y-auto overscroll-contain rounded-item pe-3">
        {parts.map((part) => (
          <section key={part.id} className="pb-6">
            <h3 id={part.id} className={cn("scroll-mt-4 font-semibold text-ink", part.level === 1 && "text-title")}>{part.label}</h3>
            {Array.from({ length: part.lines }, (_, line) => <p key={line} className="mt-2 text-ink-2">Lay the boards out for a week where the table will live. They move most in the first days, and what they do then they won’t do later.</p>)}
          </section>
        ))}
      </div>
    </div>
  );
}

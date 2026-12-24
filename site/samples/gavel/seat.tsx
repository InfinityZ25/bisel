/* Somebody in the room: head and shoulders, and a paddle when they mean it. */
import { useId, useMemo, type ComponentProps } from "react";

import { bidderOf, type BidderId } from "./bidders.js";
import { faces } from "./faces.js";
import { pen } from "./light.js";

export function Portrait({ who, className }: { who: BidderId; className?: string }) {
  const id = `f${useId().replace(/[^a-z0-9]/gi, "")}`;
  const drawn = useMemo(() => faces[who](pen(id)), [who, id]);
  return <svg viewBox="0 0 160 168" aria-hidden className={className} dangerouslySetInnerHTML={{ __html: drawn }} />;
}

/** A paddle: a round of wood on a stick, with a number. */
export function PaddleSign({ number, ...props }: ComponentProps<"svg"> & { number: number }) {
  return (
    <svg viewBox="0 0 60 96" aria-hidden {...props}>
      <path d="M26 50h8l1.4 44h-10.8Z" fill="var(--g-oak-3)" /><path d="M30 50h4l1.4 44h-3Z" fill="var(--g-oak-1)" />
      <circle cx="30" cy="30" r="28" fill="var(--g-paper-3)" /><circle cx="30.8" cy="29.4" r="27" fill="var(--g-paper-1)" /><path d="M30.8 2.4A27 27 0 0 1 57.8 29.4A28 28 0 0 0 30.8 2.4Z" fill="var(--g-paper-0)" />
      <text x="30" y="40" textAnchor="middle" fontSize="29" fontWeight="700" fill="var(--gavel-number)" className="tabular-nums">{number}</text>
    </svg>
  );
}
export const signOf = (who: BidderId) => bidderOf(who).paddle;

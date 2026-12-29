import { cn } from "@bisel/react";

/** The railway's name, with its mark: the sun half-way across the line. */
export function Wordmark({ small }: { small?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold text-ink", small ? "text-body" : "text-title")}>
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="var(--route)" strokeWidth="2.6" strokeLinecap="round" className={small ? "size-5" : "size-6"}><path d="M2 16h20" /><path d="M5.500 16a6.500 6.500 0 0 1 13 0" /><path d="M12 5.200V2.800M4.600 8.300 3 6.700M19.400 8.300 21 6.700" strokeWidth="2.200" /></svg>
      Meridian
    </span>
  );
}

/* The key that turns the sound on. It has all of the feel settings behind it, which nobody needs for the first look at a road, so it comes a moment later and its place is kept. */
import { cn } from "@bisel/react";
import { Suspense, lazy } from "react";

const Key = lazy(() => import("../../../src/components/sound-toggle.js").then(({ SoundToggle }) => ({ default: SoundToggle })));

export const SoundKey = ({ className }: { className?: string }) => (
  <span className={cn("size-11 shrink-0", className)}><Suspense><Key size="lg" variant="ghost" /></Suspense></span>
);

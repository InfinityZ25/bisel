import { cn } from "@bisel/react";
import type { ReactNode } from "react";

export const none = () => {};
export const Row = ({ children }: { children: ReactNode }) => <div className="flex flex-wrap items-center justify-center gap-2.5">{children}</div>;
export const Floating = ({ round = "rounded-float", className, children }: { round?: string; className?: string; children: ReactNode }) => <div className={cn("floating-surface", round, className)}>{children}</div>;
export const Entry = ({ icon, children, on, bad }: { icon?: ReactNode; children: ReactNode; on?: boolean; bad?: boolean }) => (
  <div className={cn("flex h-8 items-center gap-2.5 rounded-item px-2.5 text-body [&>svg]:size-4 [&>svg]:opacity-70", on && "bg-surface-3", bad ? "text-bad" : "text-ink")}>{icon}{children}</div>
);

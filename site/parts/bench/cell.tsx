import { cn } from "@bisel/react";
import type { ReactNode } from "react";

export const Cell = ({ className, children }: { className?: string; children: ReactNode }) => <div className={cn("min-w-0 rounded-card lifted", className)}>{children}</div>;

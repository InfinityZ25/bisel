/* The top of every panel: what it is, and at most one thing to do about it. */
import type { ReactNode } from "react";

export const PanelHead = ({ title, start, end, children }: { title: ReactNode; start?: ReactNode; end?: ReactNode; children?: ReactNode }) => (
  <header className="flex min-h-11 items-center gap-2">
    {start}
    <div className="min-w-0 flex-1">
      <h2 className="truncate text-heading font-semibold">{title}</h2>
      {children && <p className="truncate text-small text-ink-2">{children}</p>}
    </div>
    {end}
  </header>
);

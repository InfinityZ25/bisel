import { cn } from "bisel";
import type { ReactNode } from "react";

/** The top of a guide. */
export const Title = ({ name, children }: { name: string; children: ReactNode }) => (
  <header className="mb-10">
    <h1 className="text-[2.25rem] leading-tight font-semibold tracking-[-0.03em] text-ink">{name}</h1>
    <p className="mt-2 max-w-2xl text-[1.0625rem] leading-relaxed text-pretty text-ink-2">{children}</p>
  </header>
);

export const Section = ({ id, title, children, figure }: { id: string; title: string; children?: ReactNode; figure?: ReactNode }) => (
  <section aria-labelledby={id} className="mt-12 first-of-type:mt-0">
    <h2 id={id} className="text-heading font-semibold text-ink">{title}</h2>
    {children && <div className="prose mt-2">{children}</div>}
    {figure && <div className="mt-5 min-w-0">{figure}</div>}
  </section>
);

export const Plate = ({ className, children }: { className?: string; children: ReactNode }) => <div data-demo className={cn("rounded-well border border-line p-5 text-body sm:p-8", className)}>{children}</div>;

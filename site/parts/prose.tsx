import { cn } from "@bisel/react";
import type { ReactNode } from "react";

/** The top of a guide. `prompt` is what an agent is given to do what it says. */
export const Title = ({ name, prompt, children }: { name: string; prompt?: ReactNode; children: ReactNode }) => (
  <header className="mb-10">
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <h1 className="text-[2.25rem] leading-tight font-semibold tracking-[-0.03em] text-ink">{name}</h1>
      {prompt}
    </div>
    <p className="mt-2 max-w-2xl text-[1.0625rem] leading-relaxed text-pretty text-ink-2">{children}</p>
  </header>
);

export const Section = ({ id, title, prompt, children, figure }: { id: string; title: string; prompt?: ReactNode; children?: ReactNode; figure?: ReactNode }) => (
  <section aria-labelledby={id} className="mt-12 first-of-type:mt-0">
    {prompt ? <div className="flex items-center justify-between gap-4"><h2 id={id} className="min-w-0 text-heading font-semibold text-ink">{title}</h2>{prompt}</div> : <h2 id={id} className="text-heading font-semibold text-ink">{title}</h2>}
    {children && <div className="prose mt-2">{children}</div>}
    {figure && <div className="mt-5 min-w-0">{figure}</div>}
  </section>
);

export const Plate = ({ className, children }: { className?: string; children: ReactNode }) => <div data-demo className={cn("rounded-well border border-line p-5 text-body sm:p-8", className)}>{children}</div>;

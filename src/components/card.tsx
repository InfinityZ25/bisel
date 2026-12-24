import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn.js";

export type CardProps = ComponentProps<"section"> & {
  title?: ReactNode;
  description?: ReactNode;
  /** At the end of the header: a link to the rest, a small menu. */
  actions?: ReactNode;
  /** Fixed at the bottom, over a line. */
  footer?: ReactNode;
  /** The content goes edge to edge, for a table or a list with padding of its own. */
  flush?: boolean;
  /** The heading's level, to keep the page's outline in order. */
  level?: 2 | 3 | 4;
};

/** One subject on its own surface. If everything is a card, nothing is: group with space first. */
export function Card({ title, description, actions, footer, flush = false, level = 2, className, children, ...props }: CardProps) {
  const Heading = `h${level}` as "h2";
  return (
    <section className={cn("edge flex min-w-0 flex-col overflow-clip rounded-card lifted", className)} {...props}>
      {(title || actions) && (
        <header className={cn("flex items-start gap-3 px-5 pt-4", flush && "border-b border-line pb-3.5")}>
          <div className="min-w-0 flex-1">
            {title && <Heading className="text-title font-semibold text-ink wrap-anywhere">{title}</Heading>}
            {description && <p className="text-small text-ink-3">{description}</p>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-1.5">{actions}</div>}
        </header>
      )}
      {children !== undefined && <div className={cn("min-w-0 flex-1", !flush && "px-5 pb-5", !flush && (title || actions ? "pt-3.5" : "pt-5"))}>{children}</div>}
      {footer && <footer className="flex flex-wrap items-center gap-2 border-t border-line bg-surface-2 px-5 py-3 text-small text-ink-2">{footer}</footer>}
    </section>
  );
}

export type WellProps = ComponentProps<"div">;

/** A recess that holds cards. Its corner is theirs plus the padding between them, so the curves run parallel. */
export function Well({ className, ...props }: WellProps) {
  return <div className={cn("well p-[calc(0.625rem-1px)]", className)} {...props} />;
}

export type FactsProps = ComponentProps<"dl"> & {
  items: { label: ReactNode; value: ReactNode }[];
  /** "row" puts each name beside its value; "grid" puts it above. */
  layout?: "row" | "grid";
};

/** The facts about one thing: a name and a value each. Empty ones show a dash, so a gap is never a mystery. */
export function Facts({ items, layout = "row", className, ...props }: FactsProps) {
  return (
    <dl className={cn(layout === "grid" && "grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-x-6 gap-y-4", className)} {...props}>
      {items.map((item, index) => (
        <div key={index} className={cn("min-w-0", layout === "row" && "flex items-baseline justify-between gap-6 border-line py-2.5 first:pt-0 not-last:border-b last:pb-0")}>
          <dt className="shrink-0 text-small text-ink-3">{item.label}</dt>
          <dd className={cn("min-w-0 text-body text-ink wrap-anywhere", layout === "row" && "text-end")}>{item.value ?? "–"}</dd>
        </div>
      ))}
    </dl>
  );
}

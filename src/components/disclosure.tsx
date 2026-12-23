import { ChevronRight } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "../lib/cn.js";

export type DisclosureProps = Omit<ComponentProps<"details">, "title"> & {
  title: ReactNode;
  /** At the end of the row: a count, a state. */
  aside?: ReactNode;
};

/** More, for those who want it. Native details, so it works before the script does and the browser's search opens it. */
export function Disclosure({ title, aside, className, children, ...props }: DisclosureProps) {
  return (
    <details className={cn("bisel-details group/details min-w-0", className)} {...props}>
      <summary className="focus-ring-inset flex min-h-control-md cursor-pointer items-center gap-2 rounded-item text-body font-medium text-ink select-none hover:text-accent-ink">
        <ChevronRight aria-hidden className="bisel-chevron icon-strong size-3.5 shrink-0 text-ink-3" />
        <span className="min-w-0 flex-1">{title}</span>
        {aside && <span className="shrink-0 text-small font-normal text-ink-3">{aside}</span>}
      </summary>
      <div className="pt-1 pb-3 ps-[1.375rem] text-body text-ink-2">{children}</div>
    </details>
  );
}

export type AccordionProps = {
  /** Shared by its parts so that opening one closes the last. Left out, each opens on its own. */
  name?: string;
  items: { title: ReactNode; aside?: ReactNode; content: ReactNode; defaultOpen?: boolean }[];
  className?: string;
};

/** Several disclosures as one surface. */
export function Accordion({ name, items, className }: AccordionProps) {
  return (
    <div className={cn("divide-y divide-line overflow-clip rounded-card px-4 lifted", className)}>
      {items.map((item, index) => (
        <Disclosure key={index} name={name} title={item.title} aside={item.aside} open={item.defaultOpen} className="py-1">{item.content}</Disclosure>
      ))}
    </div>
  );
}

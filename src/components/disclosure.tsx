"use client";

import { ChevronRight } from "lucide-react";
import { useRef, useState, type ComponentProps, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { still } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { useMergedRefs } from "../lib/refs.js";
import { createSpring, type LiveSpring } from "../lib/spring.js";

type Fold = { spring: LiveSpring; /** What to do once it's there. */ arrive: () => void; /** Its group, while it's leaving it. */ name: string | null };
const folds = new WeakMap<HTMLDetailsElement, Fold>();

const foldOf = (details: HTMLDetailsElement): Fold => {
  let fold = folds.get(details);
  if (!fold) {
    const spring = createSpring(0, (height, velocity) => {
      details.style.height = `${height}px`;
      if (!velocity && height === spring.target) fold!.arrive();
    });
    folds.set(details, (fold = { spring, arrive: () => {}, name: null }));
  }
  return fold;
};

/**
 * Opens or closes a <details> from the height it has at that moment, so it can
 * be turned round on the way. The browser only hides what's inside once it has
 * closed. The same in every browser: no ::details-content needed.
 */
function setOpen(details: HTMLDetailsElement, open: boolean, response = open ? 0.34 : 0.26) {
  const fold = foldOf(details);
  const { spring } = fold;
  const from = details.offsetHeight;
  const rest = () => {
    details.style.height = "";
    details.removeAttribute("data-moving");
    if (!open) details.open = false;
    details.removeAttribute("data-closing");
    if (fold.name !== null) details.setAttribute("name", fold.name);
    fold.name = null;
  };
  if (open) {
    // The browser would shut the others of its group at once.
    const name = fold.name ?? details.getAttribute("name");
    if (name) for (const other of (details.getRootNode() as Document).querySelectorAll<HTMLDetailsElement>(`details[open][name="${CSS.escape(name)}"]`)) {
      if (other === details) continue;
      foldOf(other).name = name;
      other.removeAttribute("name");
      // At the same pace, so what's under them both doesn't bob.
      setOpen(other, false, response);
    }
    if (fold.name !== null) details.setAttribute("name", fold.name);
    fold.name = null;
    details.open = true;
  }
  details.toggleAttribute("data-closing", !open);
  details.style.height = "";
  details.toggleAttribute("data-instant", still());
  if (still()) {
    spring.jump(details.offsetHeight);
    return rest();
  }
  const content = details.lastElementChild as HTMLElement;
  const full = details.offsetHeight;
  const to = open ? full : full - content.offsetHeight;
  const { velocity } = spring;
  fold.arrive = () => {};
  details.setAttribute("data-moving", "");
  spring.jump(from);
  fold.arrive = rest;
  spring.to(to, { response, velocity });
}

export type DisclosureProps = Omit<ComponentProps<"details">, "title"> & {
  title: ReactNode;
  /** At the end of the row: a count, a state. */
  aside?: ReactNode;
};

/** More, for those who want it. Native details, so it works before the script does and the browser's search opens it. It can be turned round half-way. */
export function Disclosure({ title, aside, open, ref, className, children, ...props }: DisclosureProps) {
  const details = useRef<HTMLDetailsElement>(null);
  // React sets it once; from then on it's opened and closed here, or by the browser.
  const [first] = useState(open);
  const known = useRef(open);
  useIsomorphicLayoutEffect(() => {
    if (known.current === open) return;
    known.current = open;
    const element = details.current;
    if (element && open !== undefined && open !== (element.open && !element.hasAttribute("data-closing"))) setOpen(element, open);
  }, [open]);
  return (
    <details ref={useMergedRefs(details, ref)} open={first} className={cn("bisel-details group/details min-w-0", className)} {...props}>
      <summary
        onClick={(event) => {
          const element = details.current;
          if (!element || event.defaultPrevented || (event.target as Element).closest("a, button, input, label, select")) return;
          event.preventDefault();
          setOpen(element, !element.open || element.hasAttribute("data-closing"));
        }}
        className="focus-ring-inset flex min-h-control-md cursor-pointer items-center gap-2 rounded-item text-body font-medium text-ink select-none hover:text-accent-ink"
      >
        <ChevronRight aria-hidden className="bisel-chevron icon-strong size-3.5 shrink-0 text-ink-3 rtl:-scale-x-100" />
        <span className="min-w-0 flex-1">{title}</span>
        {aside && <span className="shrink-0 text-small font-normal text-ink-3">{aside}</span>}
      </summary>
      <div className="bisel-details-body pt-1 pb-3 ps-[1.375rem] text-body text-ink-2">{children}</div>
    </details>
  );
}

export type AccordionProps = {
  /** Shared by its parts so that opening one closes the last. Left out, each opens on its own. */
  name?: string;
  items: { title: ReactNode; aside?: ReactNode; content: ReactNode; defaultOpen?: boolean }[];
  className?: string;
};

/** Several disclosures as one surface. With a name, one closes as another opens, in one movement. */
export function Accordion({ name, items, className }: AccordionProps) {
  return (
    <div className={cn("overflow-clip rounded-card px-4 lifted", className)}>
      {items.map((item, index) => (
        <Disclosure key={index} name={name} title={item.title} aside={item.aside} open={item.defaultOpen} className="border-line py-1 not-last:border-b">{item.content}</Disclosure>
      ))}
    </div>
  );
}

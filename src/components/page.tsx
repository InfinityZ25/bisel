"use client";

import { Fragment, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { ArrowLeft, ChevronRight, MoreHorizontal } from "../lib/icons.js";

import { QuietIconButton } from "./button.js";
import { Menu, MenuItem } from "./menu.js";
import { useSettings, useWords } from "./provider.js";

export type BreadcrumbsProps = { items: { label: ReactNode; href?: string }[]; className?: string };

const breadcrumbsWords = { breadcrumbs: say.breadcrumbs, more: say.more };

/**
 * The way back up. The last one is where you are. When they don't all fit, long
 * names give way before short ones, and on a phone the first few go into a menu.
 */
export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  const { Link } = useSettings();
  const t = useWords(breadcrumbsWords);
  const folded = items.length > 2 ? items.slice(0, -2) : [];
  return (
    <nav aria-label={t.breadcrumbs} className={cn("min-w-0 text-small", className)}>
      <ol className="flex min-w-0 items-center gap-1">
        {folded.length > 0 && (
          <li className="-my-1.5 -ms-1.5 shrink-0 sm:hidden">
            <Menu label={t.breadcrumbs} align="start" trigger={<QuietIconButton size="sm" label={t.more}><MoreHorizontal aria-hidden /></QuietIconButton>}>
              {folded.map((item, index) => <MenuItem key={index} href={item.href}>{item.label}</MenuItem>)}
            </Menu>
          </li>
        )}
        {items.map((item, index) => {
          const last = index === items.length - 1;
          const short = typeof item.label === "string" && item.label.length <= 16;
          const away = index < folded.length && "max-sm:hidden";
          return (
            <Fragment key={index}>
              {index > 0 && <li aria-hidden className={cn("shrink-0 text-ink-3", away)}><ChevronRight className="size-3.5 rtl:-scale-x-100" /></li>}
              <li className={cn("-m-1 truncate p-1", last ? "min-w-0 shrink" : short ? "shrink-0" : "min-w-12 shrink-[4]", away)}>
                {item.href && !last ? <Link href={item.href} className="focus-ring rounded-mark text-ink-3 transition-colors hover:text-ink">{item.label}</Link> : <span aria-current={last ? "page" : undefined} className="font-medium text-ink-2">{item.label}</span>}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}

export type PageHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  /** Beside the title: a status. */
  badge?: ReactNode;
  /** At the end. One of them primary at most. */
  actions?: ReactNode;
  /** Over the title: Breadcrumbs, or a link back. */
  above?: ReactNode;
  className?: string;
};

/** What this page is and what can be done from it. */
export function PageHeader({ title, description, badge, actions, above, className }: PageHeaderProps) {
  return (
    <header className={cn("min-w-0", className)}>
      {above && <div className="mb-2">{above}</div>}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="min-w-0 text-display font-semibold text-ink wrap-anywhere">{title}</h1>
            {badge}
          </div>
          {description && <p className="mt-1 max-w-2xl text-body text-ink-2">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}

const backLinkWords = { back: say.back };

/** Back to where this was opened from, by name. */
export function BackLink({ href, children }: { href: string; children?: ReactNode }) {
  const { Link } = useSettings();
  const t = useWords(backLinkWords);
  return (
    <Link href={href} className="focus-ring group/back inline-flex items-center gap-1.5 rounded-mark text-small font-medium text-ink-3 transition-colors hover:text-ink">
      <ArrowLeft aria-hidden className="size-3.5 rtl:-scale-x-100 transition-[translate] duration-(--bisel-duration-press) ease-settle motion-safe:group-hover/back:-translate-x-0.5" />
      {children ?? t.back}
    </Link>
  );
}

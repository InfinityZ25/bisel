"use client";

import { ArrowLeft, ChevronRight, Monitor, Moon, Sun } from "lucide-react";
import { Fragment, type ReactNode } from "react";

import { useAppearance, type Appearance } from "../lib/appearance.js";
import { cn } from "../lib/cn.js";

import { IconButton, type IconButtonProps } from "./button.js";
import { Menu, MenuItem } from "./menu.js";
import { useBisel } from "./provider.js";
import { Segmented } from "./segmented.js";

export type BreadcrumbsProps = { items: { label: ReactNode; href?: string }[]; className?: string };

/** The way back up. The last one is where you are. */
export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  const { t, Link } = useBisel();
  return (
    <nav aria-label={t.breadcrumbs} className={cn("min-w-0 text-small", className)}>
      <ol className="flex min-w-0 items-center gap-1">
        {items.map((item, index) => {
          const last = index === items.length - 1;
          return (
            <Fragment key={index}>
              {index > 0 && <li aria-hidden className="shrink-0 text-ink-3"><ChevronRight className="size-3.5" /></li>}
              <li className={cn("min-w-0 truncate", last ? "shrink-0 max-w-[60%]" : "shrink")}>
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

/** Back to where this was opened from, by name. */
export function BackLink({ href, children }: { href: string; children?: ReactNode }) {
  const { t, Link } = useBisel();
  return (
    <Link href={href} className="focus-ring group/back inline-flex items-center gap-1.5 rounded-mark text-small font-medium text-ink-3 transition-colors hover:text-ink">
      <ArrowLeft aria-hidden className="size-3.5 transition-[translate] duration-(--bisel-duration-press) ease-settle motion-safe:group-hover/back:-translate-x-0.5" />
      {children ?? t.back}
    </Link>
  );
}

export type AppearanceToggleProps = Pick<IconButtonProps, "variant" | "size"> & { /** All three side by side, for a settings page. */ expanded?: boolean };

/** Light, dark, or whatever the system says. */
export function AppearanceToggle({ expanded = false, variant = "secondary", size }: AppearanceToggleProps) {
  const { t } = useBisel();
  const [appearance, setAppearance] = useAppearance();
  const options = [
    { value: "system", name: t.system, icon: <Monitor aria-hidden /> },
    { value: "light", name: t.light, icon: <Sun aria-hidden /> },
    { value: "dark", name: t.dark, icon: <Moon aria-hidden /> },
  ] satisfies { value: Appearance; name: string; icon: ReactNode }[];
  if (expanded) return <Segmented label={t.appearance} value={appearance} onValueChange={setAppearance} options={options.map(({ name, ...option }) => ({ ...option, label: name }))} />;
  const current = options.find((option) => option.value === appearance)!;
  return (
    <Menu label={t.appearance} trigger={<IconButton label={`${t.appearance}: ${current.name}`} variant={variant} size={size}>{current.icon}</IconButton>}>
      {options.map((option) => <MenuItem key={option.value} icon={option.icon} checked={option.value === appearance} onSelect={() => setAppearance(option.value)}>{option.name}</MenuItem>)}
    </Menu>
  );
}

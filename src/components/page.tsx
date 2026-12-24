"use client";

import { ArrowLeft, ChevronRight, Monitor, Moon, MoreHorizontal, Sun } from "lucide-react";
import { Fragment, useEffect, useId, useRef, useState, type ReactNode } from "react";

import { useAppearance, type Appearance } from "../lib/appearance.js";
import { cn } from "../lib/cn.js";
import { keyboardInitiated } from "../lib/modality.js";

import { IconButton, type IconButtonProps } from "./button.js";
import { Menu, MenuItem } from "./menu.js";
import { useBisel } from "./provider.js";
import { Segmented } from "./segmented.js";

export type BreadcrumbsProps = { items: { label: ReactNode; href?: string }[]; className?: string };

/**
 * The way back up. The last one is where you are. When they don't all fit, long
 * names give way before short ones, and on a phone the first few go into a menu.
 */
export function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  const { t, Link } = useBisel();
  const folded = items.length > 2 ? items.slice(0, -2) : [];
  return (
    <nav aria-label={t.breadcrumbs} className={cn("min-w-0 text-small", className)}>
      <ol className="flex min-w-0 items-center gap-1">
        {folded.length > 0 && (
          <li className="-my-1.5 -ms-1.5 shrink-0 sm:hidden">
            <Menu label={t.breadcrumbs} align="start" trigger={<IconButton size="sm" label={t.more} tip={false}><MoreHorizontal aria-hidden /></IconButton>}>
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

/** Back to where this was opened from, by name. */
export function BackLink({ href, children }: { href: string; children?: ReactNode }) {
  const { t, Link } = useBisel();
  return (
    <Link href={href} className="focus-ring group/back inline-flex items-center gap-1.5 rounded-mark text-small font-medium text-ink-3 transition-colors hover:text-ink">
      <ArrowLeft aria-hidden className="size-3.5 rtl:-scale-x-100 transition-[translate] duration-(--bisel-duration-press) ease-settle motion-safe:group-hover/back:-translate-x-0.5" />
      {children ?? t.back}
    </Link>
  );
}

/** One drawing for both: the disc grows, a second one bites into it, and the rays draw in. */
function SunMoon({ dark }: { dark: boolean }) {
  const id = useId();
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" data-dark={dark || undefined} className="bisel-sun">
      <mask id={`${id}a`}>
        <rect width="24" height="24" fill="white" />
        <circle cx="17" cy="7" r="6" fill="black" stroke="none" className="bisel-sun-bite" />
      </mask>
      <mask id={`${id}b`}>
        <circle cx="12" cy="12" r="9" fill="white" stroke="none" className="bisel-sun-disc" />
      </mask>
      <g mask={`url(#${id}a)`}><circle cx="12" cy="12" r="9" className="bisel-sun-disc" /></g>
      <g mask={`url(#${id}b)`}><circle cx="17" cy="7" r="6" className="bisel-sun-bite" /></g>
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" className="bisel-sun-rays" />
    </svg>
  );
}

export type AppearanceToggleProps = Pick<IconButtonProps, "variant" | "size"> & { /** All three side by side, for a settings page. */ expanded?: boolean };

/** Light, dark, or whatever the system says. The new one spreads over the page from the button. */
export function AppearanceToggle({ expanded = false, variant = "secondary", size }: AppearanceToggleProps) {
  const { t } = useBisel();
  const [appearance, setAppearance] = useAppearance();
  const pressed = useRef<Element | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  // Drawn a moment later, once the page has changed colour in its one frame, so that it can be seen changing.
  const [drawn, setDrawn] = useState(appearance);
  useEffect(() => {
    if (drawn === appearance) return;
    const timer = setTimeout(() => setDrawn(appearance), keyboardInitiated() ? 0 : 60);
    return () => clearTimeout(timer);
  }, [appearance, drawn]);
  const options = [
    { value: "system", name: t.system, icon: <Monitor aria-hidden /> },
    { value: "light", name: t.light, icon: <Sun aria-hidden /> },
    { value: "dark", name: t.dark, icon: <Moon aria-hidden /> },
  ] satisfies { value: Appearance; name: string; icon: ReactNode }[];
  if (expanded)
    return (
      <span className="contents" onClickCapture={(event) => (pressed.current = (event.target as Element).closest("button"))}>
        <Segmented label={t.appearance} value={appearance} onValueChange={(next) => setAppearance(next, pressed.current)} options={options.map(({ name, ...option }) => ({ ...option, label: name }))} />
      </span>
    );
  const current = options.find((option) => option.value === appearance)!;
  return (
    <Menu
      label={t.appearance}
      trigger={
        <IconButton ref={button} label={`${t.appearance}: ${current.name}`} variant={variant} size={size}>
          <span className="bisel-swap [&_svg]:size-4">
            <span data-hidden={drawn !== "system" || undefined} className="grid"><Monitor aria-hidden /></span>
            <span data-hidden={drawn === "system" || undefined} className="grid"><SunMoon dark={drawn === "dark"} /></span>
          </span>
        </IconButton>
      }
    >
      {options.map((option) => <MenuItem key={option.value} icon={option.icon} checked={option.value === appearance} onSelect={() => setAppearance(option.value, button.current)}>{option.name}</MenuItem>)}
    </Menu>
  );
}

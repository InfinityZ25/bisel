"use client";

import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { keyboardInitiated } from "../lib/modality.js";

import { Count } from "./badge.js";
import { Kbd } from "./kbd.js";
import { useBisel } from "./provider.js";
import { TipBubble } from "./tooltip.js";

const Shell = createContext<{ collapsed: boolean; toggle: () => void }>({ collapsed: false, toggle: () => {} });

export type AppShellProps = {
  /** A Sidebar. Below 1024 pixels it gives way to `mobileNav`. */
  sidebar: ReactNode;
  /** A TopBar. */
  topBar?: ReactNode;
  /** A MobileNav: the few places people go from a phone. */
  mobileNav?: ReactNode;
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Off when something before the shell already has a link past itself, to #bisel-main. */
  skipLink?: boolean;
  children: ReactNode;
  className?: string;
};

/** The frame of an app: where you can go, where you are, and the place itself, which is the only part that scrolls. */
export function AppShell({ sidebar, topBar, mobileNav, collapsed, defaultCollapsed = false, onCollapsedChange, skipLink = true, children, className }: AppShellProps) {
  const { t } = useBisel();
  const [own, setOwn] = useState(defaultCollapsed);
  const folded = collapsed ?? own;
  const root = useRef<HTMLDivElement>(null);
  const toggle = () => {
    // From the keyboard it snaps.
    root.current?.toggleAttribute("data-instant", keyboardInitiated());
    setOwn(!folded);
    onCollapsedChange?.(!folded);
  };
  const latest = useRef(toggle);
  useEffect(() => {
    latest.current = toggle;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key !== "[" || event.metaKey || event.ctrlKey || target.isContentEditable || target.closest("input, textarea, select, dialog")) return;
      event.preventDefault();
      latest.current();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
  return (
    <Shell value={{ collapsed: folded, toggle }}>
      <div ref={root} data-sidebar={folded ? "collapsed" : "open"} className={cn("bisel-shell h-dvh bg-canvas text-ink", className)}>
        {skipLink && <a href="#bisel-main" className="pointer-events-none absolute z-50 m-2 rounded-control bg-accent px-4 py-2 text-body font-medium text-on-accent opacity-0 focus:pointer-events-auto focus:opacity-100">{t.skipToContent}</a>}
        <div className="bisel-shell-grid grid h-full grid-cols-[minmax(0,1fr)] lg:grid-cols-[var(--bisel-sidebar)_minmax(0,1fr)]">
          <div className="hidden min-h-0 min-w-0 border-e border-line lg:block">{sidebar}</div>
          <div className="flex min-h-0 min-w-0 flex-col">
            {topBar}
            <main id="bisel-main" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 py-6 outline-none sm:px-8 max-lg:pb-28 lg:px-10">{children}</main>
          </div>
        </div>
        {mobileNav}
      </div>
    </Shell>
  );
}

export type SidebarProps = {
  /** At the top: the app's mark and name. */
  header?: ReactNode;
  children: ReactNode;
  /** At the bottom, over the button that folds it. */
  footer?: ReactNode;
  /** What screen readers call it, when a page has more than one. */
  label?: string;
};

/** The places of an app. Folded, it keeps their icons, and names each on hover. */
export function Sidebar({ header, children, footer, label }: SidebarProps) {
  const { t } = useBisel();
  const { collapsed, toggle } = useContext(Shell);
  const button = useRef<HTMLButtonElement>(null);
  const name = collapsed ? t.expandSidebar : t.collapseSidebar;
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;
  return (
    <nav aria-label={label ?? t.main} className="flex h-full min-w-0 flex-col overflow-hidden">
      {header && <div className="flex h-16 shrink-0 items-center gap-3 overflow-hidden border-b border-line px-4 whitespace-nowrap">{header}</div>}
      <div className="min-h-0 flex-1 space-y-4 overflow-x-hidden overflow-y-auto overscroll-contain px-2.5 py-3.5 [scrollbar-width:none]">{children}</div>
      <div className="shrink-0 space-y-1 px-2.5 py-3">
        {footer}
        <button ref={button} type="button" aria-label={name} aria-keyshortcuts="[" onClick={toggle} className="focus-ring-inset flex h-9 w-full cursor-pointer items-center gap-3 overflow-hidden rounded-item px-2.5 text-body whitespace-nowrap text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink">
          <Icon aria-hidden className="size-4.5 shrink-0" />
          {!collapsed && <span className="flex-1 text-start">{name}</span>}
          {!collapsed && <Kbd>[</Kbd>}
          {collapsed && <TipBubble lazy side="right" anchor={() => button.current}>{name}</TipBubble>}
        </button>
      </div>
    </nav>
  );
}

/** Places that go together, under a small name. */
export function SidebarGroup({ label, children }: { label?: string; children: ReactNode }) {
  const { collapsed } = useContext(Shell);
  return (
    <div role="group" aria-label={label}>
      {label && (collapsed ? <div aria-hidden className="mx-2.5 mb-2 h-px bg-line" /> : <p aria-hidden className="truncate px-2.5 pb-1 text-caption font-medium text-ink-3">{label}</p>)}
      <ul className="space-y-0.5">{children}</ul>
    </div>
  );
}

export type SidebarLinkProps = { href: string; icon: ReactNode; children: string; /** The page being shown. */ current?: boolean; count?: ReactNode; onClick?: () => void };

/** One place. Only where you are is raised. */
export function SidebarLink({ href, icon, children, current = false, count, onClick }: SidebarLinkProps) {
  const { Link } = useBisel();
  const { collapsed } = useContext(Shell);
  const item = useRef<HTMLLIElement>(null);
  return (
    <li ref={item} className="relative">
      <Link
        href={href}
        onClick={onClick}
        aria-current={current ? "page" : undefined}
        aria-label={collapsed ? children : undefined}
        className={cn("focus-ring flex h-9 items-center gap-3 overflow-hidden rounded-item px-2.5 text-body whitespace-nowrap", current ? "raised font-medium text-ink [&>svg]:text-accent-ink" : "text-ink-2 hover:bg-surface-3 hover:text-ink active:bg-line", "[&>svg]:size-4.5 [&>svg]:shrink-0", !current && "[&>svg]:text-ink-3")}
      >
        {icon}
        {!collapsed && <span className="min-w-0 flex-1 truncate">{children}</span>}
        {!collapsed && count !== undefined && <Count>{count}</Count>}
        {collapsed && count !== undefined && <span aria-hidden className="absolute end-1.5 top-1.5 size-1.5 rounded-full bg-accent" />}
      </Link>
      {collapsed && <TipBubble lazy side="right" anchor={() => item.current?.querySelector("a") ?? null}>{children}</TipBubble>}
    </li>
  );
}

export type TopBarProps = { title?: ReactNode; /** Beside the title. */ children?: ReactNode; /** At the end: search, notifications, who you are. */ actions?: ReactNode };

/** Where you are, and what follows you everywhere. */
export function TopBar({ title, children, actions }: TopBarProps) {
  return (
    <div className="frosted z-10 flex h-16 shrink-0 items-center gap-3 border-b border-line px-4 sm:px-8 lg:px-10">
      {title && <div className="min-w-0 truncate text-title font-semibold text-ink">{title}</div>}
      {children}
      {actions && <div className="ms-auto flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export type MobileNavProps = { label: string; items: { href: string; label: string; icon: ReactNode; current?: boolean }[]; /** Keeps it inside its box instead of the window's bottom edge. */ inline?: boolean };

/** Up to five places within a thumb's reach, floating over the page. */
export function MobileNav({ label, items, inline = false }: MobileNavProps) {
  const { Link } = useBisel();
  return (
    <nav aria-label={label} className={cn("floating-surface z-20 grid auto-cols-fr grid-flow-col gap-0.5 rounded-full bg-surface/75 p-1.25 backdrop-blur-xl backdrop-saturate-150", inline ? "w-full max-w-md" : "fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] mx-auto max-w-md lg:hidden")}>
      {items.map((item) => (
        <Link key={item.href} href={item.href} aria-current={item.current ? "page" : undefined} className={cn("focus-ring-inset flex min-h-13 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full text-micro font-medium [&>svg]:size-5", item.current ? "bg-accent-soft text-accent-ink" : "text-ink-2 active:bg-surface-3")}>
          {item.icon}
          <span className="max-w-full truncate px-1">{item.label}</span>
        </Link>
      ))}
    </nav>
  );
}

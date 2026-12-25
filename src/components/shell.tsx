"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { useBottomBar } from "../lib/bottom.js";
import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { PanelLeftClose, PanelLeftOpen } from "../lib/icons.js";
import { keyboardInitiated } from "../lib/modality.js";

import { Count } from "./badge.js";
import { Kbd } from "./kbd.js";
import { useSettings, useWords } from "./provider.js";
import { Glide } from "./thumb.js";
import { TipBubble } from "./tooltip.js";

const Shell = createContext<{ collapsed: boolean; toggle: (() => void) | null }>({ collapsed: false, toggle: null });
/** Where the current link of a Sidebar tells it so. */
const Current = createContext<(update: (now: string | null) => string | null) => void>(() => {});

/** What is there only while the sidebar is open, or only while it's folded. Neither changes the size of anything. */
const whenOpen = "transition-opacity duration-(--bisel-duration-enter) ease-settle rail:opacity-0 rail:duration-(--bisel-duration-leave)";
const whenFolded = "opacity-0 transition-opacity duration-(--bisel-duration-leave) ease-settle rail:opacity-100 rail:duration-(--bisel-duration-enter)";
/** As wide as it is when the sidebar is open, whatever is showing of it, so nothing wraps or shortens on the way. */
const row = "flex w-full min-w-(--bisel-sidebar-row,0px) items-center gap-3 px-2.5 whitespace-nowrap";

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
  /** A shell inside a page instead of the page itself. Give it a height. */
  inline?: boolean;
  children: ReactNode;
  className?: string;
};

const appShellWords = { skipToContent: say.skipToContent };

/** The frame of an app: where you can go, where you are, and the place itself, which is the only part that scrolls. */
export function AppShell({ sidebar, topBar, mobileNav, collapsed, defaultCollapsed = false, onCollapsedChange, inline = false, skipLink = !inline, children, className }: AppShellProps) {
  const t = useWords(appShellWords);
  const Main = inline ? "div" : "main";
  const [own, setOwn] = useState(defaultCollapsed);
  const folded = collapsed ?? own;
  const root = useRef<HTMLDivElement>(null);
  const toggle = () => {
    // From the keyboard it snaps.
    root.current?.toggleAttribute("data-by-keys", keyboardInitiated());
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
      <div ref={root} data-inline={inline || undefined} data-sidebar={folded ? "collapsed" : "open"} className={cn("bisel-shell bg-canvas text-ink", inline ? "relative isolate h-auto overflow-hidden" : "h-dvh", className)}>
        {skipLink && <a href="#bisel-main" className="pointer-events-none absolute z-50 m-2 rounded-control bg-accent px-4 py-2 text-body font-medium text-on-accent opacity-0 focus:pointer-events-auto focus:opacity-100">{t.skipToContent}</a>}
        <div className="bisel-shell-grid grid h-full grid-cols-[minmax(0,1fr)] lg:grid-cols-[var(--bisel-sidebar)_minmax(0,1fr)]">
          <div className="hidden min-h-0 min-w-0 overflow-hidden border-e border-line lg:block">{sidebar}</div>
          <div className="flex min-h-0 min-w-0 flex-col">
            {topBar}
            <Main id={inline ? undefined : "bisel-main"} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 py-6 outline-none in-data-inline:overscroll-y-auto sm:px-8 max-lg:pb-28 lg:px-10">{children}</Main>
          </div>
        </div>
        {mobileNav}
      </div>
    </Shell>
  );
}

export type SidebarProps = {
  /** At the top: the app's mark and name. Folded, only the first thing in it shows. */
  header?: ReactNode;
  children: ReactNode;
  /** At the bottom, over the button that folds it. */
  footer?: ReactNode;
  /** What screen readers call it, when a page has more than one. */
  label?: string;
};

const sidebarWords = { collapseSidebar: say.collapseSidebar, expandSidebar: say.expandSidebar, main: say.main };

/**
 * The places of an app. Folded, it keeps their icons where they were and names
 * each on hover. In an AppShell it has the button that folds it.
 */
export function Sidebar({ header, children, footer, label }: SidebarProps) {
  const t = useWords(sidebarWords);
  const { collapsed, toggle } = useContext(Shell);
  const button = useRef<HTMLButtonElement>(null);
  const [current, setCurrent] = useState<string | null>(null);
  const name = collapsed ? t.expandSidebar : t.collapseSidebar;
  return (
    <Current value={setCurrent}>
      <nav aria-label={label ?? t.main} className="flex h-full min-w-0 flex-col overflow-hidden">
        {header && <div className="bisel-sidebar-head flex h-16 shrink-0 items-center gap-3 overflow-hidden border-b border-line px-4 whitespace-nowrap">{header}</div>}
        <div className="fade-y relative isolate grid min-h-0 flex-1 grid-cols-1 content-start gap-4 overflow-x-hidden overflow-y-auto overscroll-contain px-2.5 py-3.5 in-data-inline:overscroll-auto [scrollbar-width:none]">
          {current !== null && <Glide watch={current} className="bisel-sidebar-thumb raised rounded-item" />}
          {children}
        </div>
        {(footer || toggle) && (
          <div className="grid shrink-0 grid-cols-1 gap-1 px-2.5 py-3">
            {footer}
            {toggle && (
              <button ref={button} type="button" aria-label={name} aria-keyshortcuts="[" onClick={toggle} className="focus-ring-inset flex h-9 w-full cursor-pointer overflow-hidden rounded-item text-body text-ink-3 transition-colors hover:bg-surface-3 hover:text-ink active:bg-line">
                <span className={cn(row, "h-full")}>
                  <span className="bisel-swap shrink-0 [&_svg]:size-4.5 rtl:-scale-x-100">
                    <PanelLeftClose aria-hidden data-hidden={collapsed || undefined} />
                    <PanelLeftOpen aria-hidden data-hidden={!collapsed || undefined} />
                  </span>
                  <span className={cn("flex-1 text-start", whenOpen)}>{t.collapseSidebar}</span>
                  <span className={cn("flex", whenOpen)}><Kbd>[</Kbd></span>
                </span>
                {collapsed && <TipBubble lazy side="right" anchor={() => button.current}>{name}</TipBubble>}
              </button>
            )}
          </div>
        )}
      </nav>
    </Current>
  );
}

/** Places that go together, under a small name. Folded, a line stands in for it. */
export function SidebarGroup({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="relative">
      {label && (
        <div aria-hidden className="relative pb-1">
          <p className={cn("w-full min-w-(--bisel-sidebar-row,0px) truncate px-2.5 text-caption font-medium text-ink-3", whenOpen)}>{label}</p>
          <span className={cn("absolute inset-x-2.5 top-2 h-px bg-line", whenFolded)} />
        </div>
      )}
      <ul className="grid grid-cols-1 gap-0.5">{children}</ul>
    </div>
  );
}

export type SidebarLinkProps = { href: string; icon: ReactNode; children: string; /** The page being shown. */ current?: boolean; count?: ReactNode; onClick?: () => void };

/** One place. Only where you are is raised, and the raised part goes from one to the next. */
export function SidebarLink({ href, icon, children, current = false, count, onClick }: SidebarLinkProps) {
  const { Link } = useSettings();
  const { collapsed } = useContext(Shell);
  const setCurrent = useContext(Current);
  const item = useRef<HTMLLIElement>(null);
  useIsomorphicLayoutEffect(() => {
    if (!current) return;
    setCurrent(() => href);
    return () => setCurrent((now) => (now === href ? null : now));
  }, [current, href, setCurrent]);
  return (
    <li ref={item} className="relative">
      <Link
        href={href}
        onClick={onClick}
        aria-current={current ? "page" : undefined}
        className={cn(
          "focus-ring flex h-9 overflow-hidden rounded-item text-body transition-colors duration-(--bisel-duration-press)",
          current ? "raised font-medium text-ink in-data-thumb:border-0 in-data-thumb:bg-transparent in-data-thumb:bg-none in-data-thumb:shadow-none" : "text-ink-2 hover:bg-surface-3 hover:text-ink active:bg-line",
        )}
      >
        <span className={cn(row, "[&>svg]:size-4.5 [&>svg]:shrink-0 [&>svg]:transition-colors", current ? "[&>svg]:text-accent-ink" : "[&>svg]:text-ink-3")}>
          {icon}
          <span className={cn("min-w-0 flex-1 truncate", whenOpen)}>{children}</span>
          {count !== undefined && <span className={cn("flex", whenOpen)}><Count className={current ? "over:bg-surface shadow-[0_0_0_1px_var(--bisel-line)]" : undefined}>{count}</Count></span>}
        </span>
        {count !== undefined && <span aria-hidden className={cn("absolute start-7 top-1.5 size-1.5 rounded-full bg-accent", whenFolded)} />}
      </Link>
      {collapsed && <TipBubble lazy side="right" anchor={() => item.current?.querySelector("a") ?? null}>{children}</TipBubble>}
    </li>
  );
}

export type TopBarProps = { title?: ReactNode; /** Beside the title. */ children?: ReactNode; /** At the end: search, notifications, who you are. */ actions?: ReactNode };

/** Where you are, and what follows you everywhere. */
export function TopBar({ title, children, actions }: TopBarProps) {
  return (
    <div className="z-10 flex h-16 shrink-0 items-center gap-3 border-b border-line px-4 sm:px-8 lg:px-10">
      {title && <div className="min-w-0 truncate text-title font-semibold text-ink">{title}</div>}
      {children}
      {actions && <div className="ms-auto flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export type MobileNavProps = { label: string; items: { href: string; label: string; icon: ReactNode; current?: boolean }[]; /** Keeps it inside its box instead of the window's bottom edge. */ inline?: boolean };

/** Up to five places within a thumb's reach, floating over the page. */
export function MobileNav({ label, items, inline = false }: MobileNavProps) {
  const { Link } = useSettings();
  const at = items.find((item) => item.current)?.href;
  const root = useRef<HTMLElement>(null);
  useBottomBar(root, "--bisel-nav-space", !inline);
  return (
    <nav ref={root} aria-label={label} className={cn("floating-surface rounded-full bg-surface/75 p-1.25 backdrop-blur-xl backdrop-saturate-150", inline ? "relative w-full max-w-md" : "fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 mx-auto max-w-md lg:hidden")}>
      <div className="layered relative isolate grid auto-cols-fr grid-flow-col gap-0.5">
        {at !== undefined && <Glide watch={at} className="rounded-full bg-accent-soft" />}
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.current ? "page" : undefined}
            className={cn(
              "focus-ring-inset relative flex min-h-13 min-w-0 flex-col items-center justify-center gap-0.5 rounded-full text-micro font-medium transition-colors duration-(--bisel-duration-press) [&>svg]:size-5",
              item.current ? "bg-accent-soft text-accent-ink in-data-thumb:bg-transparent" : "text-ink-2 active:bg-surface-3",
            )}
          >
            {item.icon}
            <span className="max-w-full truncate px-1">{item.label}</span>
          </Link>
        ))}
      </div>
    </nav>
  );
}

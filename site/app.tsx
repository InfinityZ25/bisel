import { AppearanceToggle, BiselProvider, Glide, IconButton, Kbd, Popover, cn } from "bisel";
import { Code2, Menu as MenuIcon, Palette, Search, X } from "lucide-react";
import { useEffect, useRef, useState, type ComponentType, type ReactNode, type CSSProperties } from "react";
import { places } from "virtual:docs-index";

import { guides } from "./guides.js";
import { useLocale } from "./locale.js";
import { useSettled, wanted } from "./parts/later.js";
import { Mark } from "./parts/mark.js";
import { Link, Router, useRoute, type Route } from "./router.js";

export const REPO = "https://github.com/InfinityZ25/bisel";
const nav = [{ path: "/docs/start", name: "Docs", under: "/docs" }, { path: "/components", name: "Components", under: "/components" }, { path: "/samples", name: "Samples", under: "/samples" }, { path: "/themes", name: "Themes", under: "/themes" }];

const Toasts = wanted(() => import("../src/components/toast.js").then((part) => part.Toaster));
const SearchPages = wanted(() => import("./parts/search.js").then((part) => part.SearchPages));
/** In a panel, with the height it'll have. */
export const ThemePanel = wanted(() => import("./parts/theme-panel.js").then((part) => part.ThemePanel), <div className="h-189" />);

export function App({ route, page }: { route: Route; page: ComponentType }) {
  const locale = useLocale();
  // Nobody has to ask for the toasts: a screen reader has to know their place before the first one.
  const settled = useSettled();
  // A theme in the address has been read by now, and the page can be shown in it.
  useEffect(() => {
    document.documentElement.removeAttribute("data-waiting");
    // Everything on the page is listening: what's inside comes before what's round it.
    document.documentElement.dataset.ready = "";
  }, []);
  return (
    <BiselProvider locale={locale} link={Link}>
      <Router initial={route} page={page} frame={Frame} />
      {settled && <Toasts />}
    </BiselProvider>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const route = useRoute();
  const [searching, setSearching] = useState(false);
  const [theming, setTheming] = useState(false);
  const [open, setOpen] = useState(false);
  const docs = !["/", "/components", "/samples", "/themes"].includes(route.path);
  // Its own ⌘K would only be heard once it's here.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
      event.preventDefault();
      setSearching((now) => !now);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  const [searched, setSearched] = useState(false);
  if (searching && !searched) setSearched(true);
  const [shownFor, setShownFor] = useState(route.path);
  if (shownFor !== route.path) {
    setShownFor(route.path);
    setOpen(false);
  }
  return (
    <>
      <a href="#main" className="pointer-events-none fixed z-50 m-2 rounded-control bg-accent px-4 py-2 text-body font-medium text-on-accent opacity-0 focus:pointer-events-auto focus:opacity-100">Skip to content</a>
      <header data-travels style={{ "--travels": "site-header" } as CSSProperties} className="frosted sticky top-0 z-20 border-b border-line">
        <div className="layered mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6">
          <Link href="/" aria-label="Bisel, home" className="focus-ring me-3 flex items-center gap-2.5 rounded-item text-title font-semibold text-ink"><Mark />Bisel</Link>
          <nav aria-label="Site" className="hidden items-center gap-1 md:flex">
            {nav.map((item) => <Link key={item.path} href={item.path} aria-current={route.path.startsWith(item.under) ? "page" : undefined} className={cn("focus-ring rounded-control px-3 py-1.5 text-body font-medium transition-colors", route.path.startsWith(item.under) ? "text-ink" : "text-ink-3 hover:text-ink")}>{item.name}</Link>)}
          </nav>
          <div className="ms-auto flex min-w-0 flex-1 items-center justify-end gap-2 *:shrink-0">
            <button type="button" onPointerEnter={SearchPages.fetch} onFocus={SearchPages.fetch} onClick={() => setSearching(true)} className="press focus-ring raised hidden h-control-md w-full max-w-56 min-w-24 shrink! cursor-pointer items-center gap-2 rounded-control px-3.5 text-body text-ink-3 sm:flex hover:bg-control-hover"><Search aria-hidden className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate text-start">Search</span><Kbd>⌘K</Kbd></button>
            <IconButton label="Search" variant="secondary" tip={false} className="sm:hidden" onClick={() => setSearching(true)}><Search aria-hidden /></IconButton>
            <Popover label="Theme" align="end" open={theming} onOpenChange={setTheming} trigger={<IconButton label="Theme" variant="secondary" onPointerEnter={ThemePanel.fetch} onFocus={ThemePanel.fetch}><Palette aria-hidden /></IconButton>}>{theming && <ThemePanel />}</Popover>
            <AppearanceToggle />
            <a href={REPO} aria-label="Bisel on GitHub" className="press focus-ring raised hidden size-control-md place-items-center rounded-control text-ink-2 sm:grid hover:bg-control-hover hover:text-ink"><Code2 aria-hidden className="size-4" /></a>
            <IconButton label={open ? "Close the menu" : "Open the menu"} aria-expanded={open} variant="secondary" tip={false} className="md:hidden" onClick={() => setOpen(!open)}>{open ? <X aria-hidden /> : <MenuIcon aria-hidden />}</IconButton>
          </div>
        </div>
      </header>
      {open && <div className="fixed inset-x-0 top-16 bottom-0 z-20 overflow-y-auto overscroll-contain bg-canvas px-4 py-5 md:hidden"><DocsNav top /></div>}
      {docs ? (
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] px-4 sm:px-6 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-10">
          {/* What stays isn't what travels: Safari loses the picture of a sticky thing with a list in it that's scrolled far, for as long as one page turns into the next. */}
          <div className="sticky top-16 hidden h-[calc(100dvh-4rem)] -mx-1.5 md:block">
            <div data-docs-nav data-travels style={{ "--travels": "site-nav" } as CSSProperties} className="fade-y layered h-full overflow-y-auto overscroll-contain px-1.5 py-8 [scrollbar-width:none]"><DocsNav /></div>
          </div>
          <main id="main" tabIndex={-1} className="min-w-0 py-8 outline-none sm:py-10">{children}</main>
        </div>
      ) : <main id="main" tabIndex={-1} className="outline-none">{children}</main>}
      <footer className="mt-16 border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-8 text-small text-ink-3 sm:px-6">
          <p className="flex-1">Bisel is Spanish for bevel. MIT licensed.</p>
          <a className="focus-ring rounded-mark hover:text-ink" href={REPO}>GitHub</a>
          <a className="focus-ring rounded-mark hover:text-ink" href={`${REPO}/releases`}>Releases</a>
          <a className="focus-ring rounded-mark hover:text-ink" href={`${REPO}/blob/main/STYLE.md`}>Style guide</a>
        </div>
      </footer>
      {searched && <SearchPages open={searching} onOpenChange={setSearching} />}
    </>
  );
}

function DocsNav({ top = false }: { top?: boolean }) {
  const route = useRoute();
  const root = useRef<HTMLElement>(null);
  // The list is longer than the window. The page you're on is always in view in it.
  useEffect(() => {
    const here = root.current?.querySelector<HTMLElement>("[aria-current=page]");
    const box = root.current?.closest<HTMLElement>("[data-docs-nav]");
    if (!here || !box?.clientHeight) return;
    const [at, view] = [here.getBoundingClientRect(), box.getBoundingClientRect()];
    if (at.top < view.top + 32 || at.bottom > view.bottom - 32) box.scrollBy({ top: at.top - view.top - view.height / 2, behavior: "instant" });
  }, [route.path]);
  const item = (path: string, name: string) => (
    <li key={path}>
      <Link href={path} aria-current={route.path === path ? "page" : undefined} className={cn("focus-ring-inset flex h-8 items-center rounded-item px-2.5 text-body transition-colors touch:h-10", route.path === path ? "font-medium text-ink not-in-data-thumb:raised" : "text-ink-2 hover:bg-surface-3 hover:text-ink")}>{name}</Link>
    </li>
  );
  return (
    <nav ref={root} aria-label="Documentation" className="relative isolate space-y-5">
      <Glide watch={route.path} className="raised -z-1 rounded-item" />
      <div><p className="px-2.5 pb-1 text-caption font-medium text-ink-3">Guides</p><ul className="space-y-0.5">{guides.map((guide) => item(guide.path, guide.name))}{top && item("/components", "All components")}{top && item("/samples", "Samples")}{top && item("/themes", "Themes")}</ul></div>
      {places.map(({ group, entries }) => <div key={group}><p className="px-2.5 pb-1 text-caption font-medium text-ink-3">{group}</p><ul className="space-y-0.5">{entries.map((entry) => item(`/components/${entry.slug}`, entry.name))}</ul></div>)}
    </nav>
  );
}

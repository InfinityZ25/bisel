import { AppearanceToggle, BiselProvider, Glide, IconButton, Kbd, Popover, cn } from "@bisel/react";
import { Code2, Menu as MenuIcon, Palette, Search } from "lucide-react";
import { useEffect, useRef, useState, type ComponentType, type ReactNode, type CSSProperties } from "react";

import { useLocale } from "./locale.js";
import { useSettled, wanted } from "./parts/later.js";
import { Mark } from "./parts/mark.js";
import { PageLink } from "./parts/page-link.js";
import { groups, main } from "./parts/pages.js";
import { Link, Router, useRoute, type Route } from "./router.js";

export const REPO = "https://github.com/InfinityZ25/bisel";

const Toasts = wanted(() => import("../src/components/toast.js").then((part) => part.Toaster));
const SearchPages = wanted(() => import("./parts/search.js").then((part) => part.SearchPages));
const SiteMenu = wanted(() => import("./parts/site-menu.js").then((part) => part.SiteMenu));
/** In a panel, with the height it'll have. */
export const ThemePanel = wanted(() => import("./parts/theme-panel.js").then((part) => part.ThemePanel), <div className="h-189" />);

export function App({ route, page }: { route: Route; page: ComponentType }) {
  const locale = useLocale();
  // Nobody has to ask for the toasts: a screen reader has to know their place before the first one.
  const settled = useSettled();
  // Where the menu's behind a button it's here before anybody's finger is on it.
  useEffect(() => {
    if (settled && matchMedia("(width < 48rem)").matches) void SiteMenu.fetch();
  }, [settled]);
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
  /** Open on the pages, or with the field ready to be typed in. */
  const [menu, setMenu] = useState<"pages" | "search" | null>(null);
  const [menued, setMenued] = useState(false);
  if (menu && !menued) setMenued(true);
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
  /** The menu has gone ahead of a page that's slow to come. */
  const early = useRef(false);
  const shown = useRef(route.path);
  // The menu goes once the page under it has changed and been drawn: there's something to go away from, and nothing left to hold it up on its way.
  useEffect(() => {
    // Nobody came to the first page by the menu. On a slow phone it can be open before that page has been drawn twice.
    if (shown.current === route.path) return;
    shown.current = route.path;
    // It may be open again by now, and that's for somewhere else.
    if (early.current) return void (early.current = false);
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => setMenu(null))));
    return () => cancelAnimationFrame(frame);
  }, [route.path]);
  return (
    <>
      <a href="#main" className="pointer-events-none fixed z-50 m-2 rounded-control bg-accent px-4 py-2 text-body font-medium text-on-accent opacity-0 focus:pointer-events-auto focus:opacity-100">Skip to content</a>
      <header data-travels style={{ "--travels": "site-header" } as CSSProperties} className="frosted sticky top-0 z-20 border-b border-line">
        <div className="layered mx-auto flex h-16 max-w-7xl items-center gap-2 page-x">
          <Link href="/" aria-label="Bisel, home" className="focus-ring me-3 flex items-center gap-2.5 rounded-item text-title font-semibold text-ink"><Mark />Bisel</Link>
          <nav aria-label="Site" className="hidden items-center gap-1 md:flex">
            {main.map((item) => <Link key={item.path} href={item.path} aria-current={route.path.startsWith(item.under) ? "page" : undefined} className={cn("focus-ring rounded-control px-3 py-1.5 text-body font-medium transition-colors", route.path.startsWith(item.under) ? "text-ink" : "text-ink-3 hover:text-ink")}>{item.name}</Link>)}
          </nav>
          <div className="ms-auto flex min-w-0 flex-1 items-center justify-end gap-2 *:shrink-0">
            <button type="button" onPointerEnter={SearchPages.fetch} onFocus={SearchPages.fetch} onClick={() => setSearching(true)} className="press focus-ring raised hidden h-control-md w-full max-w-56 min-w-24 shrink! cursor-pointer items-center gap-2 rounded-control px-3.5 text-body text-ink-3 sm:flex hover:bg-control-hover"><Search aria-hidden className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate text-start">Search</span><Kbd>⌘K</Kbd></button>
            <IconButton label="Search" tip={false} aria-haspopup="dialog" className="sm:hidden" onPointerDown={SiteMenu.fetch} onClick={() => setMenu("search")}><Search aria-hidden /></IconButton>
            <Popover label="Theme" align="end" open={theming} onOpenChange={setTheming} trigger={<IconButton label="Theme" variant="secondary" className="max-sm:hidden" onPointerEnter={ThemePanel.fetch} onFocus={ThemePanel.fetch}><Palette aria-hidden /></IconButton>}>{theming && <ThemePanel />}</Popover>
            <AppearanceToggle className="max-sm:hidden" />
            <a href={REPO} aria-label="Bisel on GitHub" className="press focus-ring raised hidden size-control-md place-items-center rounded-control text-ink-2 sm:grid hover:bg-control-hover hover:text-ink"><Code2 aria-hidden className="size-4" /></a>
            <IconButton label="Open the menu" aria-expanded={menu !== null} aria-haspopup="dialog" variant="secondary" tip={false} className="md:hidden" onPointerDown={SiteMenu.fetch} onFocus={SiteMenu.fetch} onClick={() => setMenu("pages")}><MenuIcon aria-hidden /></IconButton>
          </div>
        </div>
      </header>
      {docs ? (
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] page-x md:grid-cols-[13rem_minmax(0,1fr)] md:gap-10">
          {/* What stays isn't what travels: Safari loses the picture of a sticky thing with a list in it that's scrolled far, for as long as one page turns into the next. */}
          <div className="sticky top-16 hidden h-[calc(100dvh-4rem)] -mx-1.5 md:block">
            <div data-docs-nav data-travels style={{ "--travels": "site-nav" } as CSSProperties} className="fade-y layered h-full overflow-y-auto overscroll-contain px-1.5 py-8 [scrollbar-width:none]"><DocsNav /></div>
          </div>
          <main id="main" tabIndex={-1} className="min-w-0 py-8 outline-none sm:py-10">{children}</main>
        </div>
      ) : <main id="main" tabIndex={-1} className="outline-none">{children}</main>}
      <footer className="mt-16 border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 page-x py-8 text-small text-ink-3">
          <p className="flex-1">Bisel is Spanish for bevel. MIT licensed.</p>
          <a className="focus-ring rounded-mark hover:text-ink" href={REPO}>GitHub</a>
          <a className="focus-ring rounded-mark hover:text-ink" href={`${REPO}/releases`}>Releases</a>
          <a className="focus-ring rounded-mark hover:text-ink" href={`${REPO}/blob/main/STYLE.md`}>Style guide</a>
        </div>
      </footer>
      {searched && <SearchPages open={searching} onOpenChange={setSearching} />}
      {menued && <SiteMenu open={menu !== null} looking={menu === "search"} onClose={(before = false) => { early.current = before; setMenu(null); }} />}
    </>
  );
}

function DocsNav() {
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
  return (
    <nav ref={root} aria-label="Documentation" className="relative isolate space-y-5">
      <Glide watch={route.path} className="raised -z-1 rounded-item" />
      {groups.map(({ name, pages }) => (
        <div key={name}>
          <p className="px-2.5 pb-1 text-caption font-medium text-ink-3">{name}</p>
          <ul className="space-y-0.5">{pages.map((page) => <li key={page.path}><PageLink page={page} here={route.path === page.path} /></li>)}</ul>
        </div>
      ))}
    </nav>
  );
}

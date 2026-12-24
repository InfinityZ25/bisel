import { AppearanceToggle, BiselProvider, Button, CommandPalette, Field, Glide, IconButton, Kbd, Popover, Segmented, Slider, TextLink, Toaster, cn, defaultTheme, randomTheme } from "bisel";
import { Code2, Menu as MenuIcon, Palette, Search, Shuffle, X } from "lucide-react";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";

import { catalog, entries, guides } from "./catalog.js";
import { Mark } from "./parts/mark.js";
import { Link, Router, useGo, useRoute, url, type Route } from "./router.js";
import { samples } from "./samples.js";
import { changeTheme, setLocale, useSite } from "./theme.js";

export const REPO = "https://github.com/InfinityZ25/bisel";
const nav = [{ path: "/docs/start", name: "Docs", under: "/docs" }, { path: "/components", name: "Components", under: "/components" }, { path: "/samples", name: "Samples", under: "/samples" }, { path: "/themes", name: "Themes", under: "/themes" }];

export function App({ route, page }: { route: Route; page: ComponentType }) {
  const { locale } = useSite();
  // A theme in the address has been read by now, and the page can be shown in it.
  useEffect(() => document.documentElement.removeAttribute("data-waiting"), []);
  return (
    <BiselProvider locale={locale} link={Link}>
      <Router initial={route} page={page} frame={Frame} />
      <Toaster />
    </BiselProvider>
  );
}

/** Every hue there is, at the strength a slider can show. */
export const hueTrack = `linear-gradient(to right in oklch longer hue, oklch(.64 .13 0), oklch(.64 .13 360))`;

/** The few settings most people want. All of them are on the Themes page. */
export function ThemePanel() {
  const { theme, locale } = useSite();
  return (
    <div className="grid gap-4">
      <div>
        <div className="flex justify-between text-small"><label htmlFor="hue" className="font-medium text-ink-2">Main colour</label><output className="text-ink-3 tabular-nums">hue {theme.hue}</output></div>
        <Slider id="hue" max={359} value={theme.hue} onValueChange={(hue) => changeTheme({ hue }, { step: "hue" })} track={hueTrack} />
        <div className="mt-1 flex justify-between text-small"><label htmlFor="chroma" className="font-medium text-ink-2">Strength</label><output className="text-ink-3 tabular-nums">chroma {theme.chroma.toFixed(2)}</output></div>
        <Slider id="chroma" max={0.14} step={0.005} value={theme.chroma} onValueChange={(chroma) => changeTheme({ chroma }, { step: "chroma" })} />
      </div>
      <Field label="Shape"><Segmented full size="sm" label="Shape" value={theme.shape} onValueChange={(shape) => changeTheme({ shape })} options={[{ value: "pill", label: "Pill" }, { value: "soft", label: "Soft" }, { value: "square", label: "Square" }]} /></Field>
      <Field label="Language"><Segmented full size="sm" label="Language" value={locale} onValueChange={setLocale} options={[{ value: "en-US", label: "English" }, { value: "es-EC", label: "Español" }]} /></Field>
      <p className="text-caption text-ink-3">Components, dates and amounts change language. These pages stay in English.</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" icon={<Shuffle aria-hidden />} onClick={() => changeTheme(randomTheme(), { melt: true })}>Shuffle</Button>
        <Button size="sm" variant="ghost" onClick={() => changeTheme(defaultTheme, { melt: true })}>Original</Button>
        <TextLink href="/themes" className="ms-auto text-small">All the settings</TextLink>
      </div>
    </div>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const route = useRoute();
  const go = useGo();
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const docs = !["/", "/components", "/samples", "/themes"].includes(route.path);
  const pages = [
    ...guides.map((guide) => ({ id: guide.path, label: guide.name, group: "Guides", onSelect: () => go(url(guide.path)) })),
    { id: "themes", label: "Themes", group: "Guides", keywords: "colour wheel harmony share code random dark background edge", onSelect: () => go(url("/themes")) },
    ...samples.map((sample) => ({ id: `sample-${sample.slug}`, label: sample.name, group: "Samples", detail: sample.kind, onSelect: () => go(url(`/samples/${sample.slug}`)) })),
    ...catalog.flatMap(({ group, entries }) => entries.map((entry) => ({ id: entry.slug, label: entry.name, group, keywords: entry.exports.join(" "), detail: entry.exports.slice(0, 3).join(", "), onSelect: () => go(url(`/components/${entry.slug}`)) }))),
  ];
  const [shownFor, setShownFor] = useState(route.path);
  if (shownFor !== route.path) {
    setShownFor(route.path);
    setOpen(false);
  }
  return (
    <>
      <a href="#main" className="pointer-events-none fixed z-50 m-2 rounded-control bg-accent px-4 py-2 text-body font-medium text-on-accent opacity-0 focus:pointer-events-auto focus:opacity-100">Skip to content</a>
      <header style={{ viewTransitionName: "site-header" }} className="frosted sticky top-0 z-20 border-b border-line">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6">
          <Link href="/" aria-label="Bisel, home" className="focus-ring me-3 flex items-center gap-2.5 rounded-item text-title font-semibold text-ink"><Mark />Bisel</Link>
          <nav aria-label="Site" className="hidden items-center gap-1 md:flex">
            {nav.map((item) => <Link key={item.path} href={item.path} aria-current={route.path.startsWith(item.under) ? "page" : undefined} className={cn("focus-ring rounded-control px-3 py-1.5 text-body font-medium transition-colors", route.path.startsWith(item.under) ? "text-ink" : "text-ink-3 hover:text-ink")}>{item.name}</Link>)}
          </nav>
          <div className="ms-auto flex min-w-0 flex-1 items-center justify-end gap-2 *:shrink-0">
            <button type="button" onClick={() => setSearching(true)} className="press focus-ring raised hidden h-control-md w-full max-w-56 min-w-24 shrink! cursor-pointer items-center gap-2 rounded-control px-3.5 text-body text-ink-3 sm:flex hover:bg-control-hover"><Search aria-hidden className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate text-start">Search</span><Kbd>⌘K</Kbd></button>
            <IconButton label="Search" variant="secondary" tip={false} className="sm:hidden" onClick={() => setSearching(true)}><Search aria-hidden /></IconButton>
            <Popover label="Theme" align="end" trigger={<IconButton label="Theme" variant="secondary"><Palette aria-hidden /></IconButton>}><ThemePanel /></Popover>
            <AppearanceToggle />
            <a href={REPO} aria-label="Bisel on GitHub" className="press focus-ring raised hidden size-control-md place-items-center rounded-control text-ink-2 sm:grid hover:bg-control-hover hover:text-ink"><Code2 aria-hidden className="size-4" /></a>
            <IconButton label={open ? "Close the menu" : "Open the menu"} aria-expanded={open} variant="secondary" tip={false} className="md:hidden" onClick={() => setOpen(!open)}>{open ? <X aria-hidden /> : <MenuIcon aria-hidden />}</IconButton>
          </div>
        </div>
      </header>
      {open && <div className="fixed inset-x-0 top-16 bottom-0 z-20 overflow-y-auto overscroll-contain bg-canvas px-4 py-5 md:hidden"><DocsNav top /></div>}
      {docs ? (
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] px-4 sm:px-6 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-10">
          <div data-docs-nav style={{ viewTransitionName: "site-nav" }} className="fade-y sticky top-16 hidden h-[calc(100dvh-4rem)] -mx-1.5 overflow-y-auto overscroll-contain px-1.5 py-8 [scrollbar-width:none] md:block"><DocsNav /></div>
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
      <CommandPalette open={searching} onOpenChange={setSearching} commands={pages} placeholder="Search components and guides" />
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
      {catalog.map(({ group, entries }) => <div key={group}><p className="px-2.5 pb-1 text-caption font-medium text-ink-3">{group}</p><ul className="space-y-0.5">{entries.map((entry) => item(`/components/${entry.slug}`, entry.name))}</ul></div>)}
    </nav>
  );
}

export const total = entries.reduce((sum, entry) => sum + entry.exports.length, 0);

/*
 * The site's menu where there's no room for the list at the side: a sheet, with
 * the groups down one side and what's in one of them on the other. It opens
 * where you are, so what's near is one press away and everything else is two.
 */
import { AppearanceToggle, Glide, IconButton, Modal, SearchInput, Swap, cn } from "@bisel/react";
import { AppWindow, BookOpen, LayoutGrid, Palette, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { rove } from "../../src/components/thumb.js";
import { Link, useRoute } from "../router.js";
import { wanted } from "./later.js";
import { PageLink } from "./page-link.js";
import { groups, main } from "./pages.js";

/** What every page can be found by is only asked for by someone who's about to look. */
const Found = wanted(() => import("./found.js").then((part) => part.Found));
/** How long a page that's still on its way keeps the menu where it is, in milliseconds. */
const PATIENCE = 300;
const icons = [BookOpen, LayoutGrid, AppWindow, Palette];

export function SiteMenu({ open, looking, onClose }: { open: boolean; /** With the field ready to be typed in. */ looking: boolean; /** Early, when it doesn't wait for a page that's still to come. */ onClose: (early?: boolean) => void }) {
  const close = useRef(onClose);
  useEffect(() => void (close.current = onClose));
  // Where the list stands beside the page there's no use for this.
  useEffect(() => {
    const wide = matchMedia("(width >= 48rem)");
    const onChange = () => wide.matches && close.current();
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, []);
  return (
    <Modal panel dismissible open={open} onClose={() => onClose()} label="Menu" className="w-[min(24rem,100vw)]">
      <Inside looking={looking} onClose={onClose} />
    </Modal>
  );
}

function Inside({ looking, onClose }: { looking: boolean; onClose: (early?: boolean) => void }) {
  const route = useRoute();
  // What's pressed is marked at once. The page may take a moment, and then the menu goes by itself.
  const [chosen, setChosen] = useState<{ to: string; from: string } | null>(null);
  const coming = chosen?.from === route.path ? chosen.to : null;
  const path = coming ?? route.path;
  const choose = (to: string) => (to === route.path ? onClose() : setChosen({ to, from: route.path }));
  const close = useRef(onClose);
  useEffect(() => void (close.current = onClose));
  useEffect(() => {
    if (!coming) return;
    const timer = setTimeout(() => close.current(true), PATIENCE);
    return () => clearTimeout(timer);
  }, [coming]);
  const [text, setText] = useState("");
  const found = useRef<HTMLDivElement>(null);
  const asked = text.trim();
  return (
    <>
      <div data-sheet-handle className="flex shrink-0 items-center gap-1 px-4 pt-2 pb-3 sm:pt-4">
        <SearchInput
          value={text}
          onValueChange={setText}
          placeholder="Find a page"
          enterKeyHint="go"
          autoCapitalize="none"
          data-autofocus={looking || undefined}
          onFocus={Found.fetch}
          onKeyDown={(event) => event.key === "Enter" && !event.nativeEvent.isComposing && found.current?.querySelector("a")?.click()}
          className="me-1 min-w-0 flex-1"
        />
        <AppearanceToggle variant="ghost" className="sm:hidden" />
        <IconButton data-dialog-close label="Close the menu" tip={false} onClick={() => onClose()} className="-me-2"><X aria-hidden /></IconButton>
      </div>
      {asked ? <div ref={found} className="min-h-0 flex-1"><Found text={asked} onChoose={choose} /></div> : <Browse path={path} start={!looking} onChoose={choose} />}
      <nav aria-label="Site" className="shrink-0 border-t border-line px-3 py-1.5 in-data-keyboard:hidden">
        <ul className="grid grid-cols-4">
          {main.map((place, index) => {
            const Icon = icons[index];
            const here = path.startsWith(place.under);
            return (
              <li key={place.path}>
                <Link href={place.path} aria-current={here ? "page" : undefined} onClick={() => choose(place.path)} className={cn("focus-ring-inset flex h-13 flex-col items-center justify-center gap-1 rounded-card text-micro font-medium transition-colors", here ? "raised text-ink" : "text-ink-3 hover:text-ink active:text-ink")}>
                  <Icon aria-hidden className="size-4.5" strokeWidth={1.75} />
                  {place.name}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

/** Scrolls a list so that what's marked in it is in the middle, once the list has a height. */
function useInMiddle<Box extends HTMLElement>(what: string) {
  const box = useRef<Box>(null);
  useEffect(() => {
    const list = box.current!;
    const seen = new ResizeObserver(() => {
      if (!list.clientHeight) return;
      seen.disconnect();
      const marked = list.querySelector<HTMLElement>(what);
      if (!marked) return;
      const [at, around] = [marked.getBoundingClientRect(), list.getBoundingClientRect()];
      list.scrollTop += at.top + at.height / 2 - around.top - around.height / 2;
    });
    seen.observe(list);
    return () => seen.disconnect();
  }, [what]);
  return box;
}

function Browse({ path, start, onChoose }: { path: string; start: boolean; onChoose: (path: string) => void }) {
  const id = useId();
  const here = groups.findIndex(({ pages }) => pages.some((page) => page.path === path));
  // From the page with all the components it's the first of them that's near.
  const [{ at, way }, setShown] = useState<{ at: number; way: 1 | 0 | -1 }>({ at: here < 0 ? Number(path === "/components") : here, way: 0 });
  const rail = useInMiddle<HTMLDivElement>("[aria-selected=true]");
  const show = (next: number) => next !== at && setShown({ at: next, way: next > at ? 1 : -1 });
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const next = rove(event.key, at, groups.length, event.currentTarget);
    if (next === null) return;
    event.preventDefault();
    show(next);
    document.getElementById(`${id}-${next}`)?.focus();
  };
  return (
    <nav aria-label="Documentation" className="grid min-h-0 flex-1 grid-cols-[auto_minmax(0,1fr)] gap-2 px-4 pb-2">
      <div className="flex min-h-0 max-h-full self-start well rounded-card">
        <div ref={rail} role="tablist" aria-label="Groups" aria-orientation="vertical" onKeyDown={onKeyDown} className="fade-y relative isolate overflow-y-auto overscroll-contain rounded-card p-1 [scrollbar-width:none]">
          <Glide watch={at} className="raised -z-1 rounded-[calc(var(--bisel-radius-card)-0.25rem)]" />
          {groups.map(({ name }, index) => {
            const on = index === at;
            return (
              <button
                key={name}
                id={`${id}-${index}`}
                type="button"
                role="tab"
                aria-selected={on}
                aria-controls={on ? `${id}-pages` : undefined}
                tabIndex={on ? 0 : -1}
                data-autofocus={(start && on && here < 0) || undefined}
                onClick={() => show(index)}
                className={cn("focus-ring-inset flex h-9 w-full cursor-pointer items-center gap-2 rounded-[calc(var(--bisel-radius-card)-0.25rem)] ps-3 pe-2.5 text-body font-medium whitespace-nowrap transition-colors select-none touch:h-11", on ? "text-ink not-in-data-thumb:raised" : "text-ink-2 hover:text-ink active:text-ink")}
              >
                <span className="flex-1 text-start">{name}{index === here && !on && <span className="sr-only">, you’re here</span>}</span>
                {/* Where you are, for as long as you're looking somewhere else. */}
                <span aria-hidden className={cn("size-1.5 rounded-full bg-accent transition-opacity", (index !== here || on) && "opacity-0")} />
              </button>
            );
          })}
        </div>
      </div>
      <Swap id={at} direction={way} className="min-h-0 grid-rows-[minmax(0,1fr)] overflow-clip [--bisel-swap-blur:0px]">
        <Pages id={`${id}-pages`} by={`${id}-${at}`} group={groups[at]} path={path} start={start} onChoose={onChoose} />
      </Swap>
    </nav>
  );
}

function Pages({ id, by, group, path, start, onChoose }: { id: string; by: string; group: (typeof groups)[number]; path: string; start: boolean; onChoose: (path: string) => void }) {
  const list = useInMiddle<HTMLDivElement>("[aria-current=page]");
  return (
    <div ref={list} id={id} role="tabpanel" aria-labelledby={by} className="fade-y h-full overflow-y-auto overscroll-contain p-1 [scrollbar-width:none]">
      <ul>{group.pages.map((page) => <li key={page.path}><PageLink page={page} here={page.path === path} start={start && page.path === path} onClick={() => onChoose(page.path)} /></li>)}</ul>
    </div>
  );
}

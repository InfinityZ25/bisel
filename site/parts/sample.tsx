import { AppearanceToggle, Button, CopyButton, Glide, IconButton, Menu, MenuItem, MenuLabel, Popover, Segmented, cn, themeCode, themeStyle, type Theme } from "@bisel/react";
import { ChevronDown, Code2, Maximize, Minimize, Palette } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { useCentred } from "../../src/lib/centre.js";
import { REPO, ThemePanel } from "../app.js";
import { Link, url } from "../router.js";
import { applications, samples, small } from "../samples.js";
import { changeTheme, same, setDress, useSentTheme, useSite, wear, type Dress } from "../theme.js";
import "../.bisel/samples.css";
import { Mark } from "./mark.js";
import { CopyPrompt } from "./prompt.js";

const never = () => () => {};
/** Each button is told, and not all that's in the bar: a menu opens in there as well, and its rows would be as small. */
const LITTLE = "size-8 touch:size-10";

/** The sample alone, without the bar. Where the browser lets go of its own bars too, it's asked to; an iPhone doesn't, and only ours goes. */
function useAlone(): [alone: boolean, change: (alone: boolean) => void] {
  const [alone, setAlone] = useState(false);
  useEffect(() => {
    // Left with Escape, or however the browser has it.
    const onChange = () => !document.fullscreenElement && setAlone(false);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  return [alone, (next) => {
    setAlone(next);
    if (next) document.documentElement.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) void document.exitFullscreen();
  }];
}

/**
 * Around every sample: a thin bar to go from one to the next, and to choose what
 * it wears. That's its own look, the visitor's theme, or the one in the address
 * with ?theme=, and the next sample wears the same.
 *
 * An app fills what's left of the window and scrolls inside itself: pass `app`
 * and give its AppShell className="h-full" and skipLink={false}, or without one
 * give the content <main id="bisel-main" tabIndex={-1}>. Anything else is a page that
 * scrolls with the window; what it holds is already inside <main>.
 */
export function SampleFrame({ slug, app = false, children }: { slug: string; app?: boolean; children: ReactNode }) {
  const sample = samples.find((each) => each.slug === slug)!;
  const { theme, dress } = useSite();
  const sent = useSentTheme();
  const from = !sent ? dress : same(sent, theme) ? "mine" : "sent";
  const look = sent ?? (dress === "mine" ? theme : sample.look);
  const worn = useRef(false);
  useLayoutEffect(() => {
    // It opens in it. Changed from there, one turns into the other.
    wear(look, { melt: worn.current });
    worn.current = true;
  }, [look]);
  useLayoutEffect(() => () => wear(), []);
  // The page as it's built has its look on it. From then on it's the document that wears it.
  const built = useSyncExternalStore(never, () => false, () => true);
  const names = useRef<HTMLElement>(null);
  useCentred(names, slug);
  const [alone, setAlone] = useAlone();
  const to = (other: string) => `/samples/${other}${sent ? `?theme=${themeCode(sent)}` : ""}`;
  return (
    <div style={built ? themeStyle(look) : undefined} className={cn("flex flex-col bg-canvas text-ink", built && "bisel-theme", app ? "h-dvh" : "min-h-dvh")}>
      <a href={app ? "#bisel-main" : "#main"} className="pointer-events-none fixed z-50 m-2 rounded-control bg-accent px-4 py-2 text-body font-medium text-on-accent opacity-0 focus:pointer-events-auto focus:opacity-100">Skip to content</a>
      {alone && <IconButton label="Leave full screen" variant="secondary" size="sm" onClick={() => setAlone(false)} className="fixed end-2 bottom-2 z-40 opacity-25 hover:opacity-100 focus-visible:opacity-100"><Minimize aria-hidden /></IconButton>}
      <header className={cn("z-30 h-11 shrink-0 border-b border-line bg-surface-2", !app && "sticky top-0", alone && "hidden")}>
        <div className="layered flex h-full items-center gap-2 ps-3 pe-2">
          <Link href="/samples" aria-label="Bisel, all samples" className="focus-ring flex shrink-0 items-center gap-2 rounded-item text-small font-semibold text-ink [&_svg]:h-4.5 [&_svg]:w-auto"><Mark /><span className="max-sm:hidden">Bisel</span></Link>
          <span aria-hidden className="ms-1 h-4 w-px shrink-0 bg-line-strong" />
          <nav ref={names} aria-label="Samples" className="fade-x relative isolate flex min-w-0 flex-1 items-center overflow-x-auto [scrollbar-width:none] max-sm:hidden">
            <Glide watch={slug} className="-z-1 rounded-item bg-surface-3" />
            {samples.map((each) => (
              <Link key={each.slug} href={to(each.slug)} title={each.kind} aria-current={each.slug === slug ? "page" : undefined} className={cn("focus-ring-inset flex h-7 shrink-0 items-center rounded-item px-2.5 text-small whitespace-nowrap touch:h-10", each.slug === slug ? "font-medium text-ink" : "text-ink-3 hover:text-ink")}>{each.name}</Link>
            ))}
          </nav>
          {/* A phone has no room for the names in a row. */}
          <div className="flex min-w-0 flex-1 sm:hidden">
            <Menu label="Samples" trigger={<button type="button" className="focus-ring flex h-8 min-w-0 cursor-pointer items-center gap-1 rounded-item px-2 text-small font-medium text-ink touch:h-10"><span className="truncate">{sample.name}</span><ChevronDown aria-hidden className="size-4 shrink-0 text-ink-3" /></button>}>
              <MenuLabel>Applications</MenuLabel>
              {applications.map((each) => <MenuItem key={each.slug} href={to(each.slug)} checked={each.slug === slug}>{each.name}</MenuItem>)}
              <MenuLabel>Small sites</MenuLabel>
              {small.map((each) => <MenuItem key={each.slug} href={to(each.slug)} checked={each.slug === slug}>{each.name}</MenuItem>)}
            </Menu>
          </div>
          <Wearing name={sample.name} from={from} look={look} address={`/samples/${slug}`} />
          <a href={`${REPO}/tree/main/site/samples/${slug}`} className="focus-ring flex h-7 shrink-0 items-center gap-1.5 rounded-item px-2 text-small text-ink-3 hover:text-ink max-md:hidden"><Code2 aria-hidden className="size-4" />Source</a>
          <CopyPrompt quiet brief id={`samples/${slug}`} about={`Something like ${sample.name}`} />
          <span className="flex shrink-0 gap-1">{app && <IconButton label="Full screen" onClick={() => setAlone(true)} className={LITTLE}><Maximize aria-hidden /></IconButton>}<AppearanceToggle className={LITTLE} /></span>
        </div>
      </header>
      {app ? <div className="min-h-0 flex-1">{children}</div> : <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>}
    </div>
  );
}

/** What the sample wears, and the visitor's theme to change while it does. */
function Wearing({ name, from, look, address }: { name: string; from: Dress | "sent"; look: Partial<Theme>; address: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      label="Theme"
      align="end"
      className="w-80"
      open={open}
      onOpenChange={setOpen}
      trigger={<button type="button" onPointerEnter={ThemePanel.fetch} onFocus={ThemePanel.fetch} title="What it wears" className={cn("focus-ring flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-item px-2 text-small font-medium whitespace-nowrap touch:h-10 touch:min-w-10 touch:justify-center", from === "own" ? "text-ink-2 hover:bg-surface-3 hover:text-ink" : "bg-accent-soft text-accent-ink")}><Palette aria-hidden className="size-4" /><span className="max-sm:sr-only">{{ own: "Theme", mine: "Your theme", sent: "Theme from the link" }[from]}</span></button>}
    >
      <Segmented full size="sm" label="What it wears" value={from} onValueChange={(to) => to !== "sent" && setDress(to)} options={[{ value: "own", label: "Its own look" }, { value: "mine", label: "Your theme" }, ...(from === "sent" ? [{ value: "sent" as const, label: "The link’s" }] : [])]} />
      {from === "own" && <p className="mt-3 text-small text-pretty text-ink-3">{name} as it was drawn. In your theme, this and every other sample wears what you make.</p>}
      {from === "sent" && (
        <div className="mt-3 flex items-center gap-3">
          <p className="flex-1 text-small text-pretty text-ink-3">Someone made this one. Yours is as you left it.</p>
          <Button size="sm" onClick={() => { changeTheme(look); setDress("mine"); }}>Make it yours</Button>
        </div>
      )}
      {from === "mine" && open && (
        <div className="mt-4">
          <ThemePanel />
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3">
            <p className="text-small text-ink-3">A link to {name} like this</p>
            <CopyButton value={`${location.origin}${url(address)}?theme=${themeCode(look)}`} label="Copy the link" />
          </div>
        </div>
      )}
    </Popover>
  );
}

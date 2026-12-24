import { AppearanceToggle, Glide, cn, themeCode, themeStyle } from "bisel";
import { Code2, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

import { useCentred } from "../../src/lib/centre.js";
import { REPO } from "../app.js";
import { Link } from "../router.js";
import { samples } from "../samples.js";
import { useSentTheme, wear } from "../theme.js";
import { Mark } from "./mark.js";

/**
 * Around every sample: its look, and a thin bar to go from one to the next. With
 * ?theme= in the address it wears that instead, and so does the next one.
 *
 * An app fills what's left of the window and scrolls inside itself: pass `app`
 * and give its AppShell className="h-full" and skipLink={false}, or without one
 * give the content <main id="bisel-main" tabIndex={-1}>. Anything else is a page that
 * scrolls with the window; what it holds is already inside <main>.
 */
export function SampleFrame({ slug, app = false, children }: { slug: string; app?: boolean; children: ReactNode }) {
  const sample = samples.find((each) => each.slug === slug)!;
  const sent = useSentTheme();
  const look = sent ?? sample.look;
  useEffect(() => {
    wear(look);
    return () => wear();
  }, [look]);
  const names = useRef<HTMLElement>(null);
  useCentred(names, slug);
  return (
    <div style={themeStyle(look)} className={cn("bisel-theme flex flex-col bg-canvas text-ink", app ? "h-dvh" : "min-h-dvh")}>
      <a href={app ? "#bisel-main" : "#main"} className="pointer-events-none fixed z-50 m-2 rounded-control bg-accent px-4 py-2 text-body font-medium text-on-accent opacity-0 focus:pointer-events-auto focus:opacity-100">Skip to content</a>
      <header className={cn("z-30 flex h-11 shrink-0 items-center gap-2 border-b border-line bg-surface-2 ps-3 pe-2", !app && "sticky top-0")}>
        <Link href="/samples" aria-label="Bisel, all samples" className="focus-ring flex shrink-0 items-center gap-2 rounded-item text-small font-semibold text-ink [&_svg]:h-4.5 [&_svg]:w-auto"><Mark /><span className="max-sm:hidden">Bisel</span></Link>
        <span aria-hidden className="ms-1 h-4 w-px shrink-0 bg-line-strong" />
        <nav ref={names} aria-label="Samples" className="fade-x relative isolate flex min-w-0 flex-1 items-center overflow-x-auto [scrollbar-width:none]">
          <Glide watch={slug} className="-z-1 rounded-item bg-surface-3" />
          {samples.map((each) => (
            <Link key={each.slug} href={`/samples/${each.slug}${sent ? `?theme=${themeCode(sent)}` : ""}`} title={each.kind} aria-current={each.slug === slug ? "page" : undefined} className={cn("focus-ring-inset flex h-7 shrink-0 items-center rounded-item px-2.5 text-small whitespace-nowrap touch:h-10", each.slug === slug ? "font-medium text-ink" : "text-ink-3 hover:text-ink")}>{each.name}</Link>
          ))}
        </nav>
        {sent && <Link href={`/samples/${slug}`} title="Back to its own look" className="focus-ring flex h-7 shrink-0 items-center gap-1 rounded-item bg-accent-soft px-2 text-small font-medium whitespace-nowrap text-accent-ink"><span className="max-sm:hidden">Your theme</span><X aria-hidden className="icon-strong size-3.5" /><span className="sr-only">, take it off</span></Link>}
        <a href={`${REPO}/tree/main/site/samples/${slug}`} className="focus-ring flex h-7 shrink-0 items-center gap-1.5 rounded-item px-2 text-small text-ink-3 hover:text-ink max-md:hidden"><Code2 aria-hidden className="size-4" />Source</a>
        <span className="shrink-0 [&_button]:size-8 touch:[&_button]:size-10"><AppearanceToggle /></span>
      </header>
      {app ? <div className="min-h-0 flex-1">{children}</div> : <main id="main" tabIndex={-1} className="flex-1 outline-none">{children}</main>}
    </div>
  );
}

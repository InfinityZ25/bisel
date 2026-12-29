import { cn } from "@bisel/react";
import { useEffect, useRef, type ReactNode } from "react";

import { useConsole, type Place } from "./console.js";
import { useControls } from "./controls.js";
import { Friends } from "./friends.js";
import { Gallery } from "./gallery.js";
import css from "./places.css?inline";
import { Queue } from "./queue.js";
import { Shop } from "./shop.js";
import { Trophies } from "./trophies.js";

/** Everywhere there is to be, besides the shelf. The machine is seen from the front, and this stands on it. */
export default function Places({ place }: { place: Place }) {
  const { visit } = useConsole();
  useControls({ back: () => (visit("shelf"), true) });
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {place === "friends" ? <Friends /> : place === "trophies" ? <Trophies /> : place === "shop" ? <Shop /> : place === "gallery" ? <Gallery /> : place === "downloads" ? <Queue /> : null}
    </>
  );
}

/** A room: what it's called and what there is to know, what's done with all of it, and then what's in it, which goes under the bar. */
export function Room({ title, about, actions, className, children }: { title: string; about: ReactNode; actions?: ReactNode; className?: string; children: ReactNode }) {
  const { light } = useConsole();
  const root = useRef<HTMLElement>(null);
  // The light goes in with them, to the first thing worth being at.
  useEffect(() => {
    const first = root.current!.querySelector<HTMLElement>("[data-first]:not(:disabled)") ?? root.current!.querySelector<HTMLElement>(".con-floor :is(button, a, [tabindex='0']):not(:disabled)");
    light()?.put(first);
    root.current!.scrollTop = 0;
  }, [light]);
  return (
    <section ref={root} aria-label={title} className="con-place">
      <header className="con-place-head">
        <div className="min-w-0 flex-1"><h1>{title}</h1><p>{about}</p></div>
        {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
      </header>
      <div className={cn("con-floor", className)}>{children}</div>
    </section>
  );
}

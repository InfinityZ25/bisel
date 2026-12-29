import { Carousel, IconButton, onSize } from "@bisel/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import type { FilmId } from "./films.js";
import type { Shelf } from "./model.js";
import { PosterButton } from "./poster.js";

/** What there is to go along: how many posters fit at once, and whether it's at either end. None fit where all of them do. */
type Along = { fit: number; start: boolean; end: boolean };

function alongOf(scroller: HTMLElement): Along {
  const most = scroller.scrollWidth - scroller.clientWidth;
  const [first, second] = scroller.firstElementChild!.children as unknown as HTMLElement[];
  if (most <= 1 || !second) return { fit: 0, start: true, end: true };
  const at = Math.abs(scroller.scrollLeft);
  const each = Math.abs(second.offsetLeft - first.offsetLeft);
  return { fit: Math.max(1, Math.floor((scroller.clientWidth - first.offsetWidth / 4) / each)), start: at <= 1, end: at >= most - 1 };
}

/** A shelf of posters. */
export function Row({ shelf, onOpen }: { shelf: Shelf; onOpen: (film: FilmId, poster: Element) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const [{ fit, start, end }, setAlong] = useState<Along>({ fit: 0, start: true, end: true });
  const many = shelf.films.length;
  useEffect(() => {
    const scroller = root.current!.querySelector<HTMLElement>(".bisel-carousel-scroller")!;
    const told = () => {
      const next = alongOf(scroller);
      return () => setAlong((now) => (now.fit === next.fit && now.start === next.start && now.end === next.end ? now : next));
    };
    const onScroll = () => told()();
    scroller.addEventListener("scroll", onScroll, { passive: true });
    const stop = onSize([scroller], told);
    return () => {
      stop();
      scroller.removeEventListener("scroll", onScroll);
    };
  }, [many]);
  // As many as can be seen go past, so that none is missed and none is seen twice.
  const go = (by: number) => setAt((now) => Math.min(many - 1, Math.max(0, now + by)));
  return (
    <div ref={root} className="noct-posters">
      <div className="mb-3 flex min-h-control-sm items-center gap-3">
        <h2 className="min-w-0 flex-1 text-title font-semibold text-balance text-ink">{shelf.name}</h2>
        {fit > 0 && (
          <div className="flex gap-1.5 touch:hidden">
            <IconButton label="Back along the shelf" variant="secondary" size="sm" aria-disabled={start || undefined} className="aria-disabled:opacity-45" onClick={() => go(-fit)}><ChevronLeft aria-hidden className="rtl:-scale-x-100" /></IconButton>
            <IconButton label="Along the shelf" variant="secondary" size="sm" aria-disabled={end || undefined} className="aria-disabled:opacity-45" onClick={() => !end && go(fit)}><ChevronRight aria-hidden className="rtl:-scale-x-100" /></IconButton>
          </div>
        )}
      </div>
      <Carousel label={shelf.name} width="var(--noct-card)" controls={false} value={at} onValueChange={setAt} className="noct-row">
        {shelf.films.map((film) => <PosterButton key={film.id} film={film.id} onOpen={onOpen} />)}
      </Carousel>
    </div>
  );
}

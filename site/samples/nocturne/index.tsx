import { keyboardInitiated, Places, toast, useFeel, type Place as Entry } from "@bisel/react";
import { Clapperboard, LayoutGrid, ListVideo, Shuffle } from "lucide-react";
import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { SampleFrame } from "../../parts/sample.js";
import { At, clearCorner, fromCorner, toCorner, useBooth } from "./booth.js";
import type { Looking } from "./browse.js";
import { filmOf, type Film, type FilmId } from "./films.js";
import { useWatcher } from "./house.js";
import { useEscape } from "./keys.js";
import css from "./nocturne.css?inline";
import { back, go, useSpot, type Shelf } from "./place.js";
import { ready, whenIdle } from "./ready.js";
import { hasReel, type ReelId } from "./reels.js";
import dark from "./room.css?inline";
import { Screen } from "./screen.js";
import { boxOf, seatOf, type Seat } from "./seat.js";
import { fetchReel } from "./thread.js";
import { Tonight } from "./tonight.js";
import { Top } from "./top.js";
import { useLightOf } from "./wearing.js";

const Foyer = ready(() => import("./foyer.js").then((it) => it.Foyer));
const Room = ready(() => import("./room.js").then((it) => it.default));
const Browse = ready(() => import("./browse.js").then((it) => it.Browse));
const Keeping = ready(() => import("./list.js").then((it) => it.Keeping));
const Surprise = ready(() => import("./surprise.js").then((it) => it.Surprise));
const Corner = ready(() => import("./corner.js").then((it) => it.Corner));
const CornerIsland = ready(() => import("./corner.js").then((it) => it.CornerIsland));
const Soundtrack = ready(() => import("./soundtrack.js").then((it) => it.default));

const names: Record<Shelf, string> = { tonight: "Tonight", browse: "Browse", list: "Your list", surprise: "Surprise me" };
const icons: Record<Shelf, Entry["icon"]> = { tonight: <Clapperboard />, browse: <LayoutGrid />, list: <ListVideo />, surprise: <Shuffle /> };
const address = (shelf: Shelf) => (shelf === "tonight" ? "" : shelf);

const NARROW = "(max-width: 40rem)";
const onNarrow = (listener: () => void) => {
  const query = matchMedia(NARROW);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};

export default function Nocturne() {
  const spot = useSpot();
  const who = useWatcher();
  const booth = useBooth();
  const narrow = useSyncExternalStore(onNarrow, () => matchMedia(NARROW).matches, () => false);
  const shelf = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLElement>(null);
  const root = useRef<HTMLDivElement>(null);
  /** What had the focus when a film was chosen: it has it again afterwards. */
  const hand = useRef<HTMLElement | null>(null);
  /** What's still to come, when it's to be a whole evening of them. */
  const [later, setLater] = useState<FilmId[]>([]);
  const [looking, setLooking] = useState<Looking>({ query: "", sieve: {} });
  const places: Entry[] = (Object.keys(names) as Shelf[]).map((id) => ({ id, label: names[id], icon: icons[id], badge: id === "list" && who.list.length ? who.list.length : undefined }));

  // A film's page stays until its picture is back on the shelf.
  const [shown, setShown] = useState<FilmId | null>(null);
  if (spot.film && spot.film !== shown) setShown(spot.film);
  const leaving = !spot.film && shown !== null;
  // Sent straight into the room, there's no page behind it until you come out.
  const [paged, setPaged] = useState(false);
  if (spot.film && !spot.watching && !paged) setPaged(true);
  if (!shown && paged) setPaged(false);
  // And the room is still there for a moment after you've left it.
  const [room, setRoom] = useState<{ film: FilmId & ReelId; at: number | null } | null>(null);
  if (spot.watching && spot.film && hasReel(spot.film) && (room?.film !== spot.film || room.at !== spot.at)) setRoom({ film: spot.film, at: spot.at });
  // For longer when the picture goes home from there: then it's what the picture hangs in on its way.
  const homeward = leaving && !paged && !booth?.corner;
  useEffect(() => {
    if (spot.watching || homeward) return;
    const timer = setTimeout(() => setRoom(null), 360);
    return () => clearTimeout(timer);
  }, [spot.watching, homeward]);
  useEffect(() => {
    if (spot.film && booth) void booth.front.load(spot.film);
  }, [spot.film, booth]);
  useEffect(() => {
    if (!leaving || !booth) return;
    keepRailShut(root.current!);
    let gone = false;
    const { front } = booth;
    front.rest();
    void front.goBack((origin) => homeOf(shelf.current!, origin, shown!)).then(() => {
      if (gone) return;
      const from = front.cameFrom;
      front.unload();
      // A hand on the keys goes on from what it pressed.
      const next = hand.current?.isConnected && shelf.current!.contains(hand.current) ? hand.current : (from?.closest<HTMLElement>("button") ?? page.current);
      const { activeElement: on } = document;
      // Not every engine takes it away from a page that's on its way out.
      if (!on || on === document.body || on.closest("[inert]")) next?.focus({ preventScroll: true, focusVisible: keyboardInitiated() } as FocusOptions);
      setShown(null);
    });
    return () => void (gone = true);
  }, [leaving, booth, shown]);
  // What's wanted next is here before anybody wants it: what a picture comes out onto first, and then the other shelves.
  useEffect(() => whenIdle(() => void Promise.all([Foyer.bring(), Room.bring()]).then(() => whenIdle(() => {
    for (const each of [Browse, Keeping, Surprise, Corner, CornerIsland]) void each.bring();
  }))), []);
  useEffect(() => void page.current?.scrollTo({ top: 0 }), [spot.shelf]);

  /** Every way into a film but an address typed by hand: its picture comes out of what was pressed. */
  const forward = (film: FilmId, from: Element | null) => {
    // Safari gives a pressed button's focus to the page it's on.
    const { activeElement: on } = document;
    hand.current = on === page.current ? null : (on as HTMLElement | null);
    fetchReel(film);
    booth!.front.from(from as HTMLElement | null);
    void booth!.front.load(film);
  };
  /** Pressed twice, or on a shelf that has gone already. */
  const late = (from?: Element | null) => Boolean(spot.film && from && shelf.current!.contains(from));
  const open = (film: FilmId, from: Element | null) => {
    if (late(from)) return;
    forward(film, from);
    go(`film/${film}`);
  };
  /** Into the room with it. Whatever was in the corner makes way, and writes down where it was. */
  const watch = (film: FilmId, at?: number, from?: Element | null, then: FilmId[] = []) => {
    if (late(from)) return;
    void Room.bring();
    setLater(then);
    if (booth?.corner) {
      const other = booth.corner.showing.film!;
      clearCorner();
      if (other !== film) toast(`${filmOf(other).title} has kept your place`);
    }
    if (from !== undefined) forward(film, from);
    go(`watch/${film}${at === undefined ? "" : `?at=${at}`}`);
  };
  const play = (film: FilmId, from: Element | null, at?: number) => watch(film, at, from);
  const evening = ([first, ...rest]: FilmId[], from: Element | null) => watch(first, undefined, from, rest);
  const next = (film: FilmId) => {
    setLater((now) => now.slice(now.indexOf(film) + 1));
    go(`watch/${film}`, { replace: true });
  };
  const close = () => back(address(spot.shelf));
  const cornered = booth?.corner?.showing.film ?? null;
  const again = () => {
    fromCorner();
    go(`watch/${cornered}`);
  };
  // From the first moment, whatever has arrived. The room has keys of its own, once it's there.
  useEscape(Boolean(spot.film), () => !(spot.watching && document.querySelector(".noct-room")) && (spot.watching && paged ? back(`film/${spot.film}`) : close()));
  const [{ sound }] = useFeel();
  const InCorner = narrow ? CornerIsland : Corner;

  return (
    <SampleFrame slug="nocturne" app>
      <style>{css + dark}</style>
      <div ref={root} className="noct relative h-full overflow-clip">
        {/* Not inert as well: that's a new style for everything on it, in the one frame the picture sets off in. It's out of sight in a moment, and nothing can be reached there. */}
        <div ref={shelf} data-back={spot.film ? "" : undefined} className="noct-shelf h-full">
          <Places label="Nocturne" places={places} value={spot.shelf} onValueChange={(to) => go(to === "tonight" ? "" : to)} className="h-full">
            <main ref={page} id="bisel-main" tabIndex={-1} className="relative h-full overflow-y-auto overscroll-contain px-(--noct-side) pb-(--bisel-nav-space) outline-none">
              <h1 className="sr-only">Nocturne, {names[spot.shelf]}</h1>
              <Top over={spot.shelf === "tonight"} />
              <div className="grid grid-cols-[minmax(0,1fr)] gap-9 pb-10">
                {spot.shelf === "tonight" && <Tonight key={who.id} out={spot.film} corner={cornered} onOpen={open} onPlay={play} />}
                <Suspense fallback={<p aria-hidden className="noct-page-name pt-6">{names[spot.shelf]}</p>}>
                  {spot.shelf === "browse" && <Browse looking={looking} onLook={setLooking} onOpen={open} />}
                  {spot.shelf === "list" && <Keeping onOpen={open} onWatch={play} onEvening={evening} onBrowse={() => go("browse")} />}
                  {spot.shelf === "surprise" && <Surprise key={who.id} who={who} onOpen={open} />}
                </Suspense>
              </div>
            </main>
          </Places>
        </div>
        {shown && <Dusk film={filmOf(shown)} leaving={leaving} />}
        {booth && shown && (
          <At value={booth.front}>
            <Suspense fallback={<Ahead />}>
              {paged && <Foyer key={shown} film={filmOf(shown)} state={leaving ? "leaving" : spot.watching ? "behind" : "here"} onClose={close} onWatch={(at) => watch(shown, at)} onOpen={open} />}
            </Suspense>
            {sound > 0 && <Suspense><Soundtrack /></Suspense>}
          </At>
        )}
        {booth && shown && room && (
          // On its way out after the picture has gone to the corner, it's still about that picture.
          <At value={(!spot.watching && booth.corner) || booth.front}>
            <Suspense fallback={spot.watching && <Ahead />}>
              <Room key={room.film} film={room.film} at={room.at} state={spot.watching ? "here" : "leaving"} holds={!paged && !booth.corner} onLeave={() => (paged ? back(`film/${room.film}`) : close())} onCorner={() => { toCorner(); go(address(spot.shelf)); }} later={later} onNext={next} />
            </Suspense>
          </At>
        )}
        {booth?.corner && cornered && (
          <At value={booth.corner}>
            <Suspense><InCorner onBack={again} onClose={clearCorner} />{sound > 0 && <Soundtrack small />}</Suspense>
          </At>
        )}
      </div>
    </SampleFrame>
  );
}

/**
 * On the way back the hand is still where the way out was, which may well be
 * over the rail. That isn't asking for it: it stays shut until the hand has gone
 * somewhere.
 */
function keepRailShut(root: HTMLElement) {
  root.toggleAttribute("data-back-home", true);
  let from: PointerEvent | null = null;
  const onMove = (event: PointerEvent) => {
    from ??= event;
    if (Math.hypot(event.clientX - from.clientX, event.clientY - from.clientY) <= 8) return;
    root.removeAttribute("data-back-home");
    root.removeEventListener("pointermove", onMove);
  };
  root.addEventListener("pointermove", onMove);
}

/** The house lights going down, in the light of the film that's coming. */
const Dusk = ({ film, leaving }: { film: Film; leaving: boolean }) => <div aria-hidden data-appearance="dark" data-leaving={leaving || undefined} style={useLightOf(film)} className="noct-dusk bisel-theme" />;

/** Somewhere for the picture to go while the page it's for is still being fetched: where it will hang. */
const Ahead = () => (
  <div aria-hidden className="noct-foyer"><div className="noct-foyer-page"><div className="noct-foyer-picture"><Screen /></div></div></div>
);

/** Where a film's picture goes back to, once the shelf has come forward again. Nowhere, when nothing of it can be seen from here. */
function homeOf(shelf: HTMLElement, origin: HTMLElement | null, film: FilmId): Seat | null {
  const frame = boxOf(shelf);
  const size = frame.width / shelf.offsetWidth;
  // The shelf shrinks about this point, so that's what stays where it is.
  const [x, y] = [shelf.offsetWidth * 0.5, shelf.offsetHeight * 0.42];
  const fixed = { left: frame.left + x * size - x, top: frame.top + y * size - y };
  const page = shelf.querySelector("main")!.getBoundingClientRect();
  const all = [origin, ...shelf.querySelectorAll<HTMLElement>(`[data-seat="${film}"]`)].filter((each): each is HTMLElement => each?.dataset.seat === film && shelf.contains(each));
  for (const element of all) {
    const box = boxOf(element);
    const middle = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
    if (middle.x < page.left || middle.x > page.right || middle.y < page.top || middle.y > page.bottom || !box.width) continue;
    const seat = seatOf(element);
    const { place } = seat;
    return { ...seat, place: { left: fixed.left + (place.left - frame.left) / size, top: fixed.top + (place.top - frame.top) / size, width: place.width / size, height: place.height / size } };
  }
  return null;
}

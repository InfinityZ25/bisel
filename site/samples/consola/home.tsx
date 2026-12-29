import { createSpring, followPress, jolt, moveLamp, shakeScreen, shine, sound, thump, touch, useRelease, type LiveSpring } from "@bisel/react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { inkOf, Picture } from "./cart.js";
import { useConsole } from "./console.js";
import { useControls } from "./controls.js";
import { Edge } from "./edge.js";
import { Fade } from "./fade.js";
import { Front } from "./front.js";
import { gameOf, games, type Game } from "./games.js";
import { Hand } from "./hand.js";
import { Held, type HeldHandle, type Whereabouts } from "./held.js";
import { useCalm, useSettled, useWheel } from "./hooks.js";
import { fetchPage, useInsertion } from "./insert.js";
import { onWay } from "./light.js";
import { Machine } from "./machine.js";
import { tell, useSave, win } from "./memory.js";
import { whoIsAt } from "./people.js";
import { pictureOf } from "./pictures.js";
import { notchAt, type Sizes } from "./shelf.js";
import { Shelf, type ShelfHandle } from "./shelf.view.js";

const Company = lazy(() => import("./company.js").then(({ Company }) => ({ default: Company })));
const Places = lazy(() => import("./places.js"));

export type HomeHandle = { take: (game: Game) => void; play: (game: Game) => void };

/** The shelf, the machine under it, and whatever has been taken from the one on its way to the other. */
export function Home({ ref, sizes, room, alone, away: elsewhere, covered, flat, onOpen, onChosen, onHold }: {
  ref?: React.Ref<HomeHandle>;
  sizes: Sizes;
  room: number;
  /** It plays by itself. */
  alone: boolean;
  /** Something else has the screen: a game, or the night. */
  away: boolean;
  /** Something lies over it: the settings, or the night. Nothing opens under that. */
  covered: boolean;
  /** The machine is looked at straight on, as when they're in one of its places. */
  flat: boolean;
  /** One of the machine's own has gone in, or been left. */
  onOpen: (game: Game | null) => void;
  /** The light has come to rest on this one. */
  onChosen: (game: Game) => void;
  onHold: (holding: boolean) => void;
}) {
  const { place, light, by } = useConsole();
  const save = useSave();
  const calm = useCalm();
  const [chosen, setShown] = useState(() => Math.max(0, games.findIndex(({ slug }) => slug === (save.slot ?? (save.who && save.players[save.who].last) ?? "home"))));
  /** The same, at once: a quick thumb is two steps on before the first of them has been drawn. */
  const now = useRef(chosen);
  const setChosen = (index: number) => setShown((now.current = index));
  const [hand, setHand] = useState<string | null>(null);
  const [turned, setTurned] = useState(false);
  const [back, setBack] = useState<string[]>([]);
  const [finger, setFinger] = useState<string | null>(null);
  const [there] = useState(save.slot);
  const shelf = useRef<ShelfHandle>(null);
  const held = useRef(new Map<string, HeldHandle>());
  const gleam = useRef<HTMLSpanElement>(null);
  const machine = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const release = useRelease();
  const settled = useSettled(chosen, 220);
  const game = games[chosen];
  const inHand = gameOf(hand);
  const slot = gameOf(save.slot);
  const insertion = useInsertion(onOpen);
  const { opening } = insertion;
  const into = insertion.into?.slug ?? null;
  const busy = Boolean(into || opening);

  const loose = useMemo(() => [...new Set([save.slot, hand, into, finger, ...back].filter((slug): slug is string => gameOf(slug) !== null))], [save.slot, hand, into, finger, back]);
  const whereabouts = (slug: string): Whereabouts => (slug === finger ? "finger" : slug === hand ? "hand" : slug === into || (slug === save.slot && !back.includes(slug)) ? "slot" : "shelf");

  useEffect(() => {
    onChosen(games[settled]);
    tell({ type: "look", slug: games[settled].slug });
    // eslint-disable-next-line
  }, [settled]);

  useEffect(() => onHold(Boolean(hand)), [hand, onHold]);

  /** Calls off whatever is about to open. What was on its way in comes back up, to where it stood. */
  const callOff = () => {
    if (!insertion.busy) return false;
    const out = insertion.cancel();
    if (out) {
      setBack((now) => [...now, out.slug]);
      sound("release", { volume: 0.6, pitch: -2 });
    }
    return true;
  };
  const choose = (index: number, quick = false) => {
    if (index === now.current) return;
    // Whoever reaches for another one doesn't want this one any more.
    callOff();
    setChosen(index);
    sound("tick", { volume: 0.55, pitch: [0, 2, 4, 7, 9][index % 5] + 12 * Math.floor(index / 5) - 5 });
    touch("tick");
    if (!quick) light()?.rumble(0, 0.16, 20);
  };
  const focusShelf = () => requestAnimationFrame(() => light()?.put(wrap.current?.querySelector<HTMLElement>("[aria-current][data-place]")));

  const take = (next: Game, quiet = false) => {
    callOff();
    fetchPage(next);
    setChosen(games.indexOf(next));
    setBack((now) => (hand && hand !== next.slug ? [...now, hand] : now).filter((slug) => slug !== next.slug));
    if (next.slug === save.slot) tell({ type: "eject" });
    setTurned(false);
    setHand(next.slug);
    if (quiet) return;
    sound("slide", { volume: 0.5, pitch: 3 });
    touch("tap");
    light()?.rumble(0.12, 0.2, 40);
  };
  const putBack = (quiet = false) => {
    if (!hand) return;
    setBack((now) => [...now, hand]);
    setHand(null);
    if (quiet) return;
    sound("slide", { volume: 0.4, pitch: -3 });
    focusShelf();
  };
  const eject = () => {
    if (!save.slot) return;
    callOff();
    setBack((now) => [...now, save.slot!]);
    tell({ type: "eject" });
    sound("release", { volume: 0.8, pitch: -4 });
    touch("tap");
    thump(machine.current, { strength: 0.25 });
    focusShelf();
  };
  const play = (next: Game) => {
    if (insertion.busy) return;
    setChosen(games.indexOf(next));
    // It's in there already: no need to blow the dust off it.
    if (next.slug === save.slot && next.slug !== hand) return insertion.open(next);
    if (save.slot && save.slot !== next.slug) {
      setBack((now) => [...now, save.slot!]);
      tell({ type: "eject" });
    }
    setBack((now) => now.filter((slug) => slug !== next.slug));
    setHand(null);
    insertion.insert(next);
    sound("whoosh", { volume: 0.35, pitch: 4 });
    focusShelf();
  };
  /** Halfway down the slot it catches. */
  const click = (next: Game) => {
    sound("thud", { volume: 0.9 });
    sound("press", { volume: 0.7, pitch: -5, delay: 0.03 });
    touch("thud");
    light()?.rumble(0.9, 0.3, 90);
    shakeScreen({ strength: 0.16, angle: 90, duration: 220 });
    jolt(machine.current, 90, { strength: 0.18 });
    shine(machine.current, { tone: `oklch(0.76 0.15 ${next.look.hue ?? 241})`, strength: 0.5, duration: 900 });
  };
  const arrive = (slug: string, where: Whereabouts) => {
    if (where === "shelf") {
      if (!alone) sound("drop", { volume: 0.35, pitch: 4 });
      setBack((now) => now.filter((each) => each !== slug));
    }
    if (where === "slot") insertion.landed(slug);
  };
  /** From here on it hangs from the finger, until that lets go: over the slot it goes in, further up it's looked at, and otherwise it's put back. */
  const pull = (index: number, press: PointerEvent, from: { x: number; y: number }) => {
    const { slug } = games[index];
    if (insertion.busy || slug === save.slot) return;
    flushSync(() => setFinger(slug));
    const by = (event: PointerEvent) => ({ x: event.clientX - from.x, y: event.clientY - from.y });
    held.current.get(slug)?.carry(by(press));
    sound("pop", { volume: 0.4, pitch: 2 });
    release.current = followPress(press, (event) => held.current.get(slug)?.carry(by(event)), (event) => {
      release.current?.();
      release.current = null;
      const { y } = by(event);
      setFinger(null);
      if (event.type === "pointerup" && y > 46 * sizes.unit) play(games[index]);
      else if (event.type === "pointerup" && y < -34) take(games[index]);
      else setBack((now) => [...now, slug]);
    });
  };

  const latest = useRef({ choose, light, callOff, take, putBack, busy });
  useEffect(() => {
    latest.current = { choose, light, callOff, take, putBack, busy };
  });
  // Gone somewhere else in the meantime, nobody is torn out of there, and nobody takes along what was in their hand.
  useEffect(() => {
    if (place !== "shelf" || covered) latest.current.callOff();
    if (place !== "shelf") latest.current.putBack(true);
  }, [place, covered]);

  /*
   * The light. It goes out while something is on its way in: then it's the
   * cartridge that's to be looked at, and not where it stood. It's in the colour
   * of what's chosen, and round what's in the slot when that's the chosen one.
   */
  useEffect(() => light()?.dim(busy), [light, busy]);
  useEffect(() => light()?.ink(games[settled].look), [light, settled]);
  const inSlot = !into && slot?.slug === game.slug;
  useEffect(() => light()?.again(), [light, inSlot]);
  // What lies on the machine's edge is under the shelf's light, or under whatever has been taken off it.
  const led = hand ?? into ?? finger ?? (inSlot ? save.slot : null);
  const lies = useRef({ shelf: room / 2, held: room / 2, share: 0 });
  const lay = useCallback(() => {
    const { shelf, held, share } = lies.current;
    if (gleam.current) gleam.current.style.transform = `translateX(${(shelf + (held - shelf) * share).toFixed(1)}px)`;
  }, []);
  const sharing = useRef<LiveSpring | null>(null);
  useEffect(() => {
    sharing.current ??= createSpring(0, (value) => { lies.current.share = value; lay(); }, 0.004);
    if (inSlot) lies.current.held = room / 2;
    sharing.current.to(led ? 1 : 0, { response: 0.3 });
  }, [led, inSlot, room, lay]);
  useEffect(() => () => sharing.current?.stop(), []);
  // The shelf goes from one to the next by itself: they stand in a row, whatever it looks like.
  useEffect(() => {
    const element = wrap.current!.querySelector<HTMLElement>(".con-shelf")!;
    return onWay(element, (way, quick) => {
      if (way !== "left" && way !== "right") return false;
      const { choose, light, busy } = latest.current;
      if (busy) return true;
      const next = now.current + (way === "right" ? 1 : -1);
      if (next < 0 || next >= games.length) {
        shelf.current?.bump(way === "right" ? 1 : -1);
        sound("thud", { volume: 0.4, pitch: 3 });
        touch("tick");
        light()?.rumble(0.6, 0, 70);
        return "edge";
      }
      choose(next, quick);
      element.querySelector<HTMLElement>(`[data-place="${next}"]`)?.focus({ preventScroll: true });
      return true;
    });
  }, []);
  // The focus goes along with the one that's chosen, if that's where it was.
  useEffect(() => {
    const on = document.activeElement;
    if (on instanceof HTMLElement && on.dataset.place && Number(on.dataset.place) !== chosen) wrap.current!.querySelector<HTMLElement>(`[data-place="${chosen}"]`)?.focus({ preventScroll: true });
  }, [chosen]);
  // Whatever has gone away or come back, the light is where it can be found.
  useEffect(() => {
    if (place === "shelf" && !elsewhere && !hand) focusShelf();
    // eslint-disable-next-line
  }, [place, elsewhere]);
  // Nobody there: it shows what it has. Whoever comes back finds it as it is at that moment.
  useEffect(() => {
    if (!alone) return;
    let way = 1;
    // It's fetched when there's nobody to wait for it.
    let [over, stop] = [false, () => {}];
    void import("./show.js").then(({ startShow }) => {
      if (over) return;
      stop = startShow({
        calm,
        step: () => {
          if (now.current + way < 0 || now.current + way >= games.length) way = -way;
          setChosen(now.current + way);
        },
        take: () => latest.current.take(games[now.current], true),
        turn: (degrees, response) => held.current.get(games[now.current].slug)?.show(degrees, response),
        putBack: () => latest.current.putBack(true),
        play: (on) => onOpen(on ? gameOf("overhang") : null),
        seen: () => win("nobody"),
      });
    }, () => {});
    return () => {
      over = true;
      stop();
    };
  }, [alone, calm, onOpen]);
  // With no hand over the page and no ring round anything, the lamp still hangs over what's chosen. Elsewhere it's nobody's.
  const lampless = by !== "finger" || place !== "shelf" || elsewhere;
  useEffect(() => {
    if (lampless || !shelf.current || !wrap.current) return;
    const { x, y } = shelf.current.at(chosen);
    const box = wrap.current.getBoundingClientRect();
    moveLamp({ x: box.x + x, y: box.y + y - sizes.height * 0.3 });
    return () => moveLamp(null);
  }, [lampless, chosen, sizes]);

  useControls({
    back: () => callOff() || (hand ? (putBack(), true) : false),
    button: (name) => {
      if (name === "y" && hand) return setTurned(!turned), true;
      if (name === "x" && place === "shelf") return play(inHand ?? game), true;
    },
    lean: (x, y) => (hand ? (held.current.get(hand)?.lean(x, y), true) : false),
    // With a game over it the shelf isn't there: what the game doesn't want isn't for whatever was chosen here.
  }, !elsewhere);
  // Whoever asks from another place.
  const handle = useRef<HomeHandle>(null);
  handle.current = { take, play };
  useEffect(() => {
    if (typeof ref === "object" && ref) ref.current = { take: (game) => handle.current!.take(game), play: (game) => handle.current!.play(game) };
  }, [ref]);

  /** From one end to the other at once, as in any row. */
  const onKeyDown = (event: React.KeyboardEvent) => {
    const end = { Home: 0, End: games.length - 1 }[event.key];
    if (end === undefined || !(event.target as HTMLElement).dataset.place || busy) return;
    event.preventDefault();
    choose(end, true);
  };
  const onWheel = useWheel((by) => {
    choose(Math.max(0, Math.min(games.length - 1, now.current + by)), true);
  });
  /** It leans to the mouse that goes past it, as it would to whoever holds it. */
  const onLean = (event: React.PointerEvent) => {
    if (event.pointerType !== "mouse" || event.buttons) return;
    const box = event.currentTarget.getBoundingClientRect();
    held.current.get(hand!)?.lean(((event.clientX - box.x) / box.width - 0.335) * 1.7, ((event.clientY - box.y) / box.height - 0.45) * 1.7);
  };
  // Only on what's in it: on all of the shelf, every cartridge would be looked at again for each step of the light.
  const lamp = inkOf(games[settled]);
  const friend = whoIsAt(games[settled].slug);
  const idle = place !== "shelf" || Boolean(hand) || elsewhere;
  return (
    <div ref={wrap} data-hand={hand ? "" : undefined} className="con-home" onKeyDown={onKeyDown} onWheel={place === "shelf" && !hand ? onWheel : undefined} onPointerMove={hand ? onLean : undefined}>
      <div className="con-title" inert={idle}>
        <h1 aria-live="off">{game.name}</h1>
        <p><b>{game.kind}.</b> <span>{game.about}</span></p>
      </div>
      {friend && !alone && <div className="con-beside" inert={idle || busy}><Suspense><Company friend={friend} /></Suspense></div>}
      <div ref={machine} className="con-lower">
        <Machine sizes={sizes} room={room} shell={save.shell} gleam={gleam} lit={Boolean(slot || into || finger)} low={place !== "shelf" || flat} light={<Fade name={games[settled].slug} style={lamp} />} edge={<Edge ink={lamp} games={games} sizes={sizes} width={room} chosen={chosen} played={save.players[save.who ?? "guest"].played} inert={idle} onAlong={(place) => shelf.current?.along(place)} onChoose={(index) => choose(index, true)} />}>
          <Front ink={lamp} sizes={sizes} slot={into || finger ? null : slot} chosen={inHand ?? game} inHand={Boolean(hand)} busy={save.jobs.length} going={busy} onPlay={play} onEject={eject} />
        </Machine>
      </div>
      <div className="con-standing">
        <Shelf ref={shelf} games={games} sizes={sizes} width={room} chosen={chosen} away={loose} slot={into ? null : save.slot} hidden={idle} onChoose={(index) => choose(index, true)} onPress={(index) => (index !== now.current ? choose(index) : insertion.busy ? undefined : games[index].slug === save.slot ? play(games[index]) : take(games[index]))} onPull={pull} onLight={(x, place) => { lies.current.shelf = sizes.kind === "tall" ? notchAt(place, games.length, room, sizes) : x; lay(); }} />
        {loose.map((slug) => (
          <Held
            key={slug}
            ref={(handle) => void (handle ? held.current.set(slug, handle) : held.current.delete(slug))}
            game={gameOf(slug)!}
            where={whereabouts(slug)}
            already={slug === there}
            from={() => shelf.current!.at(games.findIndex((each) => each.slug === slug))}
            sizes={sizes}
            width={room}
            turned={slug === hand && turned}
            onTurn={(now) => { setTurned(now); if (now) win("back"); }}
            onArrive={(where) => arrive(slug, where)}
            onClick={() => click(gameOf(slug)!)}
            onMove={slug === led ? (x) => { lies.current.held = x; lay(); } : undefined}
            onPress={slug === save.slot && !hand ? () => play(gameOf(slug)!) : undefined}
          />
        ))}
      </div>
      {inHand && <Hand key={inHand.slug} game={inHand} sizes={sizes} turned={turned} alone={alone} onPlay={() => play(inHand)} onTurn={() => { setTurned(!turned); if (!turned) win("back"); }} onBack={() => putBack()} />}
      {place !== "shelf" && <Suspense><Places place={place} /></Suspense>}
      {opening && <div aria-hidden className="con-opening" style={{ ...inkOf(opening), "--from": `${sizes.lip}px` } as React.CSSProperties}>{(pictureOf(opening.slug, "light") ?? pictureOf(opening.slug, "dark")) ? <Picture game={opening} /> : <b>{opening.name}</b>}</div>}
    </div>
  );
}

import { followPress, useRelease } from "@bisel/react";
import type { CSSProperties, KeyboardEvent, PointerEvent as ReactPointerEvent } from "react";

import type { Game } from "./games.js";
import { notchAt, placeAt, type Sizes } from "./shelf.js";

/**
 * A notch in the machine's edge for each cartridge there is. The one the light
 * is in is where they are, those that have been played are worn bright, and a
 * thumb drawn along them runs the whole shelf. The arrows leave it out: they
 * have the shelf itself. By Tab it's reached like anything else.
 */
export function Edge({ ink, games, sizes, width, chosen, played, inert, onAlong, onChoose }: {
  /** The colour of the light. */
  ink: CSSProperties;
  games: Game[];
  sizes: Sizes;
  /** How wide the room is. */
  width: number;
  chosen: number;
  played: Readonly<Record<string, unknown>>;
  inert?: boolean;
  /** Where the thumb is, between two of them as well, and `null` once it's gone. */
  onAlong: (place: number | null) => void;
  onChoose: (index: number) => void;
}) {
  const release = useRelease();
  const last = games.length - 1;
  const [from, to] = [notchAt(0, games.length, width, sizes) - 22, notchAt(last, games.length, width, sizes) + 22];
  const onPointerDown = (press: ReactPointerEvent<HTMLDivElement>) => {
    if (press.button !== 0 || !press.isPrimary) return;
    const { left } = press.currentTarget.getBoundingClientRect();
    let told = chosen;
    const go = ({ clientX }: { clientX: number }) => {
      const place = placeAt(clientX - left + from, games.length, width, sizes);
      onAlong(place);
      if (Math.round(place) !== told) onChoose((told = Math.round(place)));
    };
    press.currentTarget.setPointerCapture(press.pointerId);
    go(press);
    release.current?.();
    release.current = followPress(press, go, () => {
      release.current?.();
      release.current = null;
      onAlong(null);
    });
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const goal = { ArrowLeft: chosen - 1, ArrowRight: chosen + 1, PageDown: chosen - 4, PageUp: chosen + 4, Home: 0, End: last }[event.key];
    if (goal === undefined) return;
    event.preventDefault();
    onChoose(Math.min(last, Math.max(0, goal)));
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      data-skip
      data-own
      data-sound="none"
      inert={inert}
      aria-label="Along the shelf"
      aria-valuemin={1}
      aria-valuemax={games.length}
      aria-valuenow={chosen + 1}
      aria-valuetext={`${games[chosen].name}, ${chosen + 1} of ${games.length}`}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      className="con-edge"
      style={{ ...ink, left: from - sizes.inset, width: to - from }}
    >
      {games.map(({ slug }, index) => <i key={slug} data-on={index === chosen || undefined} data-played={slug in played || undefined} style={{ left: notchAt(index, games.length, width, sizes) - from }} />)}
    </div>
  );
}

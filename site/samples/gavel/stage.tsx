/*
 * Where a lot stands: a wall, a table, and one light on them. By day it's the
 * sun through a window you can't see. In the evening it's a lamp on a string,
 * and when the hammer comes down it swings.
 */
import { memo, useMemo } from "react";

import { pen } from "./light.js";
import type { Lot } from "./lots.js";
import { Still, Wall } from "./still.js";

const box = { viewBox: "0 0 400 400", "aria-hidden": true } as const;
/** What the lamp reaches: up the wall as an arch, and out over the table. The wall and the table meet at 262. */
const pool = (wide: number, high: number, deep: number, x: number) => `M${x - wide} 262A${wide} ${high} 0 0 1 ${x + wide} 262A${wide} ${deep} 0 0 1 ${x - wide} 262Z`;
/** One pane, as it falls on the wall, or further on over the table. */
const pane = (x: number, y: number, wide: number, high: number) => `M${x} ${y + wide * 0.3}l${wide} ${-wide * 0.3}v${high}l${-wide} ${wide * 0.3}Z`;

/** Painted once, and from then on only moved and faded. */
export const Stage = memo(function Stage({ lot, came }: { lot: Lot; /** It has just been carried in from somewhere else. */ came: boolean }) {
  const lamp = useMemo(() => drawLamp("gavel-lamp"), []);
  return (
    <>
      <svg {...box} className="gavel-square"><Wall /></svg>
      <span className="gavel-night" />
      <svg {...box} className="gavel-square gavel-window">
        {[0, 1, 2].map((row) => [0, 1].map((column) => <path key={`${row}${column}`} d={pane(-74 + column * 104, -52 + row * 104 - column * 31.2, 94, 94)} />))}
      </svg>
      <span className="gavel-swings" data-swing="pool">
        <svg {...box} className="gavel-square gavel-pool"><path d={pool(206, 232, 132, 196)} /><path d={pool(158, 186, 98, 200)} /></svg>
      </span>
      <Still key={lot.id} lot={lot.id} label={lot.title} className="gavel-square gavel-lot-up" data-goes={lot.id} data-came={came || undefined} />
      <span className="gavel-swings" data-swing="lamp"><svg {...box} className="gavel-square gavel-lamp" dangerouslySetInnerHTML={{ __html: lamp }} /></span>
    </>
  );
});

function drawLamp(id: string) {
  const { turned, line, oval, tone, move, ring } = pen(id);
  return line("M330 -900V14", tone("ink", 3), 2) + move(
    ring(330, 10, 7, 12, "brass") + turned(330, [[9, 21, 1], [15, 28], [34, 44], [50, 72, 1]], "iron", { cap: false, base: 3 }) +
    `<g data-rim>${oval(330, 72, 50, 9, tone("iron", 4))}</g>` + oval(330, 72.6, 46, 7.4, "var(--g-flame-0)") + oval(330, 74, 13, 5.5, "var(--gavel-bulb)"), "rotate(9 330 -60)");
}

import type { CSSProperties, ReactNode, Ref } from "react";

import type { Sizes } from "./shelf.js";
import type { ShellId } from "./things.js";

/** How round its corners are, seen from above. */
const CORNER = 84;

/** Where a corner that goes away from you stops getting wider: from there down it's the machine's side that's seen. */
function widest(half: number, corner: number, eye: number, far: number) {
  let [across, up] = [0, 0];
  for (let step = 0; step <= 24; step++) {
    const angle = (step / 24) * (Math.PI / 2);
    const deep = corner * (1 - Math.cos(angle));
    const at = ((half - corner + corner * Math.sin(angle)) * far) / (far + deep);
    if (at > across) [across, up] = [at, (eye * deep) / (far + deep)];
  }
  return { side: half - across, up };
}

/**
 * The machine itself, along the foot of the screen: its top going away from you
 * with the slot cut in it, its face with whatever is set into it, and between
 * the two the edge. The light on the edge goes along with the light on the shelf.
 */
export function Machine({ sizes, room, shell, gleam, light, children, lit, low, edge }: { sizes: Sizes; /** How wide the room is. */ room: number; shell: ShellId; /** The light that runs along its edge. */ gleam?: Ref<HTMLSpanElement>; light?: ReactNode; /** There's light in the slot. */ lit?: boolean; /** Seen from the front and not from above: something else has the room. */ low?: boolean; /** What's cut in its edge. */ edge?: ReactNode; children?: ReactNode }) {
  const { foot, eye, far, back, front, face, inset, width, depth, unit } = sizes;
  // The top is a real surface, seen from where the shelf is seen from. A line on it that's drawn this high lies so far in.
  const inwards = (y: number) => Math.round(far * ((front - eye) / (y - eye) - 1));
  const { side, up } = widest(room / 2 - inset, CORNER * unit, front - eye, far);
  return (
    <div data-shell={shell} data-low={low || undefined} className="con-machine" style={{ "--face": `${face}px`, "--deep": `${inwards(back)}px`, "--eye": `${eye - front}px`, "--far": `${far}px`, "--in": `${inset}px`, "--corner": `${CORNER * unit}px`, "--side": `${side.toFixed(1)}px`, "--turn": `${up.toFixed(1)}px`, "--slot": `${inwards(sizes.lip)}px`, "--slot-width": `${Math.round((width * 1.12 * (front - eye)) / (foot - eye))}px`, "--slot-deep": `${Math.round(depth * 1.5)}px` } as CSSProperties}>
      <div aria-hidden className="con-body" />
      {/* The same outline twice, one a little under the other: what's seen between them is the cut. */}
      <div aria-hidden className="con-over con-rim"><div className="con-top"><span ref={gleam} className="con-gleam">{light}</span></div></div>
      <div aria-hidden className="con-over">
        <div className="con-top"><span className="con-slot" data-lit={lit || undefined}><i /></span></div>
      </div>
      {/* The same machine when it's looked at straight on. */}
      <div aria-hidden className="con-flat"><span><span className="con-gleam">{light}</span></span></div>
      <div className="con-face">{children}</div>
      {edge}
    </div>
  );
}

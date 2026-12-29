import { Backdrop, aurora, field, paper, rain, silk, stars, topo, water, type BackdropHandle, type BackdropKind } from "@bisel/react";
import { useEffect, useRef, useState, type Ref } from "react";

import { useQuiet } from "./time.js";

import type { Game } from "./games.js";
import type { RoomId } from "./things.js";

const kinds: Partial<Record<RoomId, BackdropKind>> = { silk, field, paper, topo, water, stars, rain, aurora };
/** How much of each: some of them speak up more than others. */
const much: Partial<Record<RoomId, number>> = { silk: 0.85, field: 0.9, paper: 1, topo: 0.8, water: 0.75, stars: 0.95, rain: 0.8, aurora: 0.75 };
const lampOf = ({ look: { hue = 241, chroma = 0.11 } }: Game) => `oklch(0.74 ${Math.min(0.17, chroma * 1.4).toFixed(3)} ${hue})`;

const STEPS = 9;

/** The wall behind it all. It takes on the colour of what's chosen, a little after the light, and turns into it instead of jumping. */
export function Room({ ref, room, game, still, dim }: { ref?: Ref<BackdropHandle>; room: RoomId; game: Game; still?: boolean; /** There are words in the middle of the room. */ dim?: boolean }) {
  const goal = lampOf(game);
  const [tone, setTone] = useState(goal);
  const from = useRef({ goal, tone: goal });
  useEffect(() => {
    if (from.current.goal === goal) return;
    const start = from.current.tone;
    from.current.goal = goal;
    let steps = 0;
    // From wherever it had got to, and in as few steps as nobody sees: each is a colour the wall has to look up.
    const timer = setInterval(() => {
      const share = ++steps / STEPS;
      from.current.tone = share === 1 ? goal : mixed(start, goal, share * share * (3 - 2 * share));
      setTone(from.current.tone);
      if (share === 1) clearInterval(timer);
    }, 56);
    return () => clearInterval(timer);
  }, [goal]);
  // Nobody touching anything, it slows down and stops: a wall that moves for nobody only costs. The next touch sets it going again.
  const quiet = useQuiet(4);
  const [calm, setCalm] = useState(0.35);
  useEffect(() => {
    if (!quiet) return setCalm(0.35);
    let steps = 0;
    const timer = setInterval(() => {
      setCalm(0.35 + 0.65 * (++steps / STEPS) ** 1.5);
      if (steps === STEPS) clearInterval(timer);
    }, 130);
    return () => clearInterval(timer);
  }, [quiet]);
  const kind = kinds[room];
  if (!kind) return null;
  return <Backdrop ref={ref} kind={kind} strength={much[room]! * (dim ? 0.45 : 1)} calm={still ? 1 : calm} quiet="top" tones={[tone, "accent", "highlight"]} className="con-room" />;
}

const numbers = (tone: string) => tone.match(/[\d.]+/g)!.map(Number);
/** By way of the wheel, the short way round: two colours mixed straight across meet in grey. */
function mixed(from: string, to: string, share: number) {
  const [a, b] = [numbers(from), numbers(to)];
  const turn = ((b[2] - a[2] + 540) % 360) - 180;
  return `oklch(${(a[0] + (b[0] - a[0]) * share).toFixed(3)} ${(a[1] + (b[1] - a[1]) * share).toFixed(4)} ${((a[2] + turn * share + 360) % 360).toFixed(1)})`;
}

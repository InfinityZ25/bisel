import { createSpring } from "./spring.js";

const n = (value: number) => value.toFixed(2);

export type Drop = {
  /** Its two ends, along. */
  low: number;
  high: number;
  /** Where its middle is across, and how far it reaches from there at rest. */
  middle: number;
  half: number;
  /** How round its ends may be. */
  round: number;
  /** How far it's stretched: 1 or more is all it'll give. Below nothing, it's on its way back. */
  stretch: number;
  /** It travels down instead of along. */
  upright?: boolean;
};

/** The line round a drop that's pulled out as it goes: what's ahead is nearly itself, what's behind gets thinner, and one runs into the other. At rest it's a pill. */
export function dropPath({ low, high, middle, half, round, stretch, upright = false }: Drop) {
  const far = Math.min(1, Math.abs(stretch));
  const [ahead, behind] = [half * (1 - 0.1 * far), half * (1 - 0.66 * far)];
  const [a, b] = stretch < 0 ? [ahead, behind] : [behind, ahead];
  const [ra, rb] = [a, b].map((end) => Math.max(0, Math.min(end, round, (high - low) / 2)));
  const [x1, x2] = [low + ra, Math.max(low + ra, high - rb)];
  const bend = x1 + (x2 - x1) * (stretch < 0 ? 0.42 : 0.58);
  const at = (x: number, y: number) => (upright ? `${n(y)} ${n(x)}` : `${n(x)} ${n(y)}`);
  const corner = (r: number, x: number, y: number) => `A${n(r)} ${n(r)} 0 0 ${upright ? 0 : 1} ${at(x, y)}`;
  return `M${at(x1, middle - a)}C${at(bend, middle - a)} ${at(bend, middle - b)} ${at(x2, middle - b)}${corner(rb, x2 + rb, middle - b + rb)}L${at(x2 + rb, middle + b - rb)}${corner(rb, x2, middle + b)}C${at(bend, middle + b)} ${at(bend, middle + a)} ${at(x1, middle + a)}${corner(ra, x1 - ra, middle + a - ra)}L${at(x1 - ra, middle - a + ra)}${corner(ra, x1, middle - a)}Z`;
}

/**
 * Calls `draw` once a frame, however many springs ask for it, and once more as
 * each comes to rest. Each spring has its turn by itself, so the drawing stands
 * in line behind them: with the first of them, the others would still be where
 * they were a frame ago. While it's held it only remembers.
 */
export function onceAFrame(draw: () => void) {
  let [held, wanted] = [false, false];
  let frame = 0;
  let since: unknown;
  /** Behind whoever has already asked for the next frame. */
  const queue = () => {
    cancelAnimationFrame(frame);
    since = document.timeline.currentTime;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!wanted) return;
      wanted = false;
      queue();
      draw();
    });
  };
  const ask = (_ = 0, velocity = 1) => {
    if (held) return;
    if (velocity !== 0) {
      if (frame && since !== document.timeline.currentTime) return void (wanted = true);
      queue();
    }
    draw();
  };
  /** Several things put somewhere together, without a picture of each. */
  const together = (work: () => void) => {
    held = true;
    work();
    held = false;
  };
  return { ask, together };
}

/** What's selected in a row or a column, by its two ends. The one ahead leaves first, and pulls the other after it. */
export function createFlow(draw: () => void) {
  const { ask, together } = onceAFrame(draw);
  const [low, high] = [createSpring(0, ask, 0.1), createSpring(0, ask, 0.1)];
  return {
    ask,
    together,
    spring: (precision = 0.1) => createSpring(0, ask, precision),
    get low() { return low.value; },
    get high() { return high.value; },
    get at() { return (low.value + high.value) / 2; },
    get speed() { return (low.velocity + high.velocity) / 2; },
    get goal() { return high.target - low.target; },
    get moving() { return low.velocity !== 0 || high.velocity !== 0; },
    /** At once, and drawn by whoever asked. */
    put(from: number, to: number) {
      together(() => {
        low.jump(from);
        high.jump(to);
      });
    },
    /** `lively` is the theme's. With `trails` what's behind takes longer than what's ahead. */
    to(from: number, to: number, { lively = 0, trails = true, velocity }: { lively?: number; trails?: boolean; velocity?: number } = {}) {
      const onward = from + to > low.value + high.value;
      const damping = 1 - 0.16 * lively;
      const first = { response: 0.26, damping, velocity };
      const last = trails ? { ...first, response: 0.4 + 0.05 * lively } : first;
      low.to(from, onward ? last : first);
      high.to(to, onward ? first : last);
    },
    stop() {
      low.stop();
      high.stop();
    },
  };
}

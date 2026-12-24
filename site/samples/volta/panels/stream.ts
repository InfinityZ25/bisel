/*
 * The air in the cabin, seen from above: out of the slots under the windscreen
 * and on to wherever it's been sent. It runs while the car does or while a hand
 * is on it, and otherwise it's a drawing of itself.
 */
import type { Aim, Pair } from "../model/car.js";

/** Where the slots are across the dash, and which side each is on. */
const slots = [{ x: 0.09, side: 0, half: -1 }, { x: 0.36, side: 0, half: 1 }, { x: 0.64, side: 1, half: -1 }, { x: 0.91, side: 1, half: 1 }] as const;
const LINES = 8;
export type Blowing = { aims: Pair<Aim>; much: number; /** Degrees over what's neither warm nor cool. */ warm: Pair<number>; time: number };
export type Colours = { cool: string; mild: string; warm: string; slot: string; dash: string };

export function drawAir(pen: CanvasRenderingContext2D, width: number, height: number, dense: number, { aims, much, warm, time }: Blowing, colours: Colours) {
  pen.setTransform(dense, 0, 0, dense, 0, 0);
  pen.clearRect(0, 0, width, height);
  const top = 26;
  pen.lineCap = "round";
  for (const { x, side, half } of slots) {
    const from = { x: x * width, y: top };
    const aim = { x: aims[side].x * width, y: aims[side].y * height };
    const heat = Math.max(-1, Math.min(1, warm[side] / 5));
    const colour = heat > 0.15 ? colours.warm : heat < -0.15 ? colours.cool : colours.mild;
    const away = Math.hypot(aim.x - from.x, aim.y - from.y) || 1;
    for (let line = 0; line < LINES; line++) {
      // Side by side all the way. The two slots of a side each do their own half of where it goes, so nothing crosses.
      const off = (line / (LINES - 1) - 0.5) * 2;
      const out = half * (0.08 + ((half * off + 1) / 2) * 0.92);
      const start = { x: from.x + off * width * 0.05, y: from.y };
      const reach = 26 + away * 0.13;
      const end = { x: aim.x + out * reach, y: aim.y - 6 + Math.abs(out) * 12 };
      const lift = heat * -30 * (0.3 + Math.abs(out));
      const wave = Math.sin(time * 1.1 + line * 0.8 + x * 7) * (2 + much * 7);
      pen.beginPath();
      pen.moveTo(start.x, start.y);
      pen.bezierCurveTo(start.x, start.y + away * 0.45, aim.x + out * reach * 0.62 + wave, aim.y - away * 0.36, end.x, end.y);
      pen.quadraticCurveTo(end.x + out * 14, end.y + 22 + lift * 0.3, end.x + out * 46, end.y + 26 + lift);
      const [dash, gap] = [16 + ((line * 7) % 5) * 9 + much * 26, 15 + ((line * 5) % 4) * 6];
      pen.setLineDash([dash, gap]);
      pen.lineDashOffset = -time * (50 + much * 190) * (1 - Math.abs(out) * 0.15) - line * 23;
      const run = pen.createLinearGradient(start.x, start.y, end.x, end.y + 20);
      run.addColorStop(0, `color-mix(in oklab, ${colour} 12%, transparent)`);
      run.addColorStop(0.35, colour);
      run.addColorStop(0.85, colour);
      run.addColorStop(1, `color-mix(in oklab, ${colour} 0%, transparent)`);
      pen.strokeStyle = run;
      pen.globalAlpha = (0.32 + much * 0.68) * (1 - Math.abs(out) * 0.4);
      pen.lineWidth = 1.6 + much * 2.4 * (1 - Math.abs(out) * 0.45);
      pen.stroke();
    }
  }
  pen.setLineDash([]);
  pen.globalAlpha = 1;
}

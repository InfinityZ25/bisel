import { useEffect, useRef, type ComponentProps } from "react";

const mix = (from: number, to: number, at: number) => from + (to - from) * at;
/** The sky at a few times of day: at the top, at the horizon, and the sea under it. */
const hours: { at: number; top: number[]; low: number[]; sea: number[] }[] = [
  { at: 0, top: [0.24, 0.06, 275], low: [0.42, 0.1, 320], sea: [0.2, 0.05, 265] },
  { at: 0.16, top: [0.5, 0.1, 285], low: [0.76, 0.15, 48], sea: [0.42, 0.09, 330] },
  { at: 0.34, top: [0.66, 0.12, 240], low: [0.88, 0.06, 210], sea: [0.55, 0.1, 225] },
  { at: 0.6, top: [0.62, 0.12, 245], low: [0.9, 0.07, 90], sea: [0.52, 0.09, 215] },
  { at: 0.8, top: [0.46, 0.13, 300], low: [0.72, 0.19, 38], sea: [0.4, 0.13, 350] },
  { at: 0.92, top: [0.28, 0.08, 285], low: [0.5, 0.14, 355], sea: [0.24, 0.07, 290] },
  { at: 1, top: [0.24, 0.06, 275], low: [0.42, 0.1, 320], sea: [0.2, 0.05, 265] },
];

function draw(pen: CanvasRenderingContext2D, now: number) {
  const { width, height } = pen.canvas;
  const next = Math.max(1, hours.findIndex((hour) => hour.at >= now));
  const [from, to] = [hours[next - 1], hours[next]];
  const share = (now - from.at) / (to.at - from.at);
  // Through grey and not round the wheel, where dawn would turn green on its way to blue.
  const color = (key: "top" | "low" | "sea", lighter = 0) => {
    const [[l, a, b], [l2, a2, b2]] = [from[key], to[key]].map(([light, strong, hue]) => [light, strong * Math.cos((hue * Math.PI) / 180), strong * Math.sin((hue * Math.PI) / 180)]);
    return `oklab(${mix(l, l2, share) + lighter} ${mix(a, a2, share)} ${mix(b, b2, share)})`;
  };
  const line = height * 0.62;
  const sky = pen.createLinearGradient(0, 0, 0, line);
  sky.addColorStop(0, color("top"));
  sky.addColorStop(1, color("low"));
  pen.fillStyle = sky;
  pen.fillRect(0, 0, width, line);
  const up = Math.sin(((now - 0.08) / 0.84) * Math.PI);
  const [x, y] = [width * mix(0.12, 0.88, (now - 0.08) / 0.84), line - up * height * 0.46 + 8];
  if (now > 0.05 && now < 0.95) {
    const glow = pen.createRadialGradient(x, y, 0, x, y, height * 0.5);
    glow.addColorStop(0, "oklch(0.95 0.11 85 / 0.7)");
    glow.addColorStop(1, "oklch(0.9 0.13 60 / 0)");
    pen.fillStyle = glow;
    pen.fillRect(0, 0, width, line);
    pen.fillStyle = `oklch(0.97 ${mix(0.13, 0.05, Math.max(0, up))} 88)`;
    pen.beginPath();
    pen.arc(x, y, height * 0.055, 0, 7);
    pen.fill();
  }
  const sea = pen.createLinearGradient(0, line, 0, height);
  sea.addColorStop(0, color("sea", 0.12));
  sea.addColorStop(1, color("sea", -0.06));
  pen.fillStyle = sea;
  pen.fillRect(0, line, width, height - line);
  // The sun on the water, in strokes that get longer as they come nearer.
  if (up > 0) {
    pen.fillStyle = "oklch(0.95 0.1 82 / 0.5)";
    for (let row = 0; row < 14; row++) {
      const down = (row / 14) ** 1.5;
      const wide = width * (0.018 + down * 0.1) * (0.7 + 0.3 * Math.sin(row * 2.3 + now * 160));
      pen.fillRect(x - wide + Math.sin(row * 1.7 + now * 90) * width * 0.012, line + 5 + down * (height - line), wide * 2, height * (0.004 + down * 0.008));
    }
  }
  // A headland and a boat, always darker than what's behind them.
  pen.fillStyle = color("top", -0.14);
  pen.beginPath();
  pen.moveTo(0, line + 1);
  pen.lineTo(0, line - height * 0.13);
  pen.quadraticCurveTo(width * 0.1, line - height * 0.15, width * 0.17, line - height * 0.06);
  pen.quadraticCurveTo(width * 0.22, line - height * 0.02, width * 0.31, line + 1);
  pen.fill();
  const [bx, by] = [width * mix(0.4, 0.72, now), line + height * 0.09 + Math.sin(now * 120) * height * 0.004];
  pen.beginPath();
  pen.moveTo(bx - width * 0.045, by);
  pen.lineTo(bx + width * 0.05, by);
  pen.lineTo(bx + width * 0.034, by + height * 0.026);
  pen.lineTo(bx - width * 0.032, by + height * 0.026);
  pen.fill();
  pen.fillRect(bx - width * 0.002, by - height * 0.15, width * 0.004, height * 0.15);
  pen.fillStyle = color("low", 0.08);
  pen.beginPath();
  pen.moveTo(bx + width * 0.004, by - height * 0.145);
  pen.quadraticCurveTo(bx + width * 0.05, by - height * 0.06, bx + width * 0.042, by - height * 0.012);
  pen.lineTo(bx + width * 0.004, by - height * 0.012);
  pen.fill();
}

/** A day at sea in twelve seconds. Drawn, so there's no film to download. */
export function DayFilm({ playing, from = 0.8, ...props }: ComponentProps<"canvas"> & { playing: boolean; from?: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const now = useRef(from);
  useEffect(() => {
    const pen = canvas.current!.getContext("2d")!;
    draw(pen, now.current);
    if (!playing) return;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(time) {
      now.current = (now.current + Math.min(100, time - last) / 12_000) % 1;
      last = time;
      draw(pen, now.current);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);
  return <canvas ref={canvas} width={960} height={540} {...props} />;
}

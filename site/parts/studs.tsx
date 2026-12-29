import { cn, underLamp } from "@bisel/react";
import { useEffect, useRef } from "react";

/** A steel head: bright where it faces the light, dark on the other side. Its shadow is a gradient and not a blur: there are three hundred of them. */
const steel = "radial-gradient(circle at 50% 24%, light-dark(white, oklch(0.93 0.004 240)), light-dark(oklch(0.93 0.004 240), oklch(0.66 0.006 240)) 22%, light-dark(oklch(0.8 0.006 240), oklch(0.42 0.006 240)) 55%, light-dark(oklch(0.66 0.008 240), oklch(0.26 0.004 240)) 80%, light-dark(oklch(0.72 0.008 240), oklch(0.34 0.004 240)))";
const shadow = "radial-gradient(closest-side, light-dark(rgb(27 26 24 / 0.42), rgb(0 0 0 / 0.95)) 30%, light-dark(rgb(27 26 24 / 0.2), rgb(0 0 0 / 0.6)) 62%, transparent)";

/** Everything on it is painted once: the light only turns it. */
function Stud({ reach }: { reach: number }) {
  const root = useRef<HTMLSpanElement>(null);
  const head = useRef<HTMLElement>(null);
  useEffect(() => {
    let turn = 0;
    return underLamp(root.current!, ({ x, y, near, width, height }) => {
      const { style } = head.current!;
      // Without a lamp it's turned to the theme's sun. It turns the short way from there.
      const to = near ? (Math.atan2(x - width / 2, height / 2 - y) * 180) / Math.PI : 0;
      turn += ((((to - turn) % 360) + 540) % 360) - 180;
      const much = Math.min(1, near * 3);
      style.transform = !near ? "" : much < 1 ? `rotate(calc(${(turn * much).toFixed(1)}deg + ${(1 - much).toFixed(2)} * var(--sunward)))` : `rotate(${turn.toFixed(1)}deg)`;
      // A picture of its own while the light is on it, so turning it paints nothing.
      style.willChange = near ? "transform" : "";
    }, { reach });
  }, [reach]);
  return <span ref={root} className="grid aspect-square p-[17%]"><i ref={head} className="relative [--sunward:calc(var(--bisel-sun)*52deg)] [transform:rotate(var(--sunward))]"><span className="absolute -inset-x-[14%] top-[6%] -bottom-[46%]" style={{ background: shadow }} /><span className="absolute inset-0 rounded-full forced-colors:border" style={{ background: steel }} /></i></span>;
}

/** Any number of them, each turned to the lamp. */
export const Studs = ({ count, reach = 700, className }: { count: number; reach?: number; className?: string }) => (
  <div aria-hidden className={cn("grid", className)}>{Array.from({ length: count }, (_, index) => <Stud key={index} reach={reach} />)}</div>
);

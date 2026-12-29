import { TiltLayer } from "@bisel/react";

/** Seven sheets of paper cut by hand, one behind the other. Each goes on past the frame, for when it slides. */
const sheets: [depth: number, color: string, d: string][] = [
  [-150, "light-dark(oklch(0.86 0.05 60), oklch(0.44 0.06 45))", "M0 78C40 60 70 74 104 58S170 44 206 62S270 78 320 54V240H0z"],
  [-112, "light-dark(oklch(0.77 0.075 45), oklch(0.375 0.065 32))", "M0 104 34 82 52 92 88 60 112 84 130 76 166 104 204 78 232 98 262 72 296 98 320 88V240H0z"],
  [-76, "light-dark(oklch(0.62 0.075 175), oklch(0.33 0.045 185))", "M0 126C36 108 66 126 100 116S158 96 196 114S262 138 320 112V240H0z"],
  [-42, "light-dark(oklch(0.5 0.07 185), oklch(0.27 0.042 195))", "M0 150C30 146 52 128 90 138S150 164 190 152S270 126 320 146V240H0z"],
];
const tree = (x: number, y: number, size: number) => `M${x} ${y - size}l${size * 0.3} ${size * 0.42}h${-size * 0.12}l${size * 0.24} ${size * 0.36}h${-size * 0.3}V${y + 14}h${-size * 0.12}V${y - size * 0.22}h${-size * 0.3}l${size * 0.24} ${-size * 0.36}h${-size * 0.12}z`;
const wood = "M0 178C44 160 80 176 120 170S200 188 244 176S300 164 320 170V240H0z" + [[34, 170, 44], [58, 172, 32], [82, 172, 52], [252, 176, 58], [278, 172, 40], [228, 178, 34]].map(([x, y, size]) => tree(x, y, size)).join("");

/** Cut off at its own edge, which is well past the frame: one that may draw anywhere is drawn again at every angle. */
const Sheet = ({ depth, color, d }: { depth: number; color: string; d: string }) => (
  <TiltLayer depth={depth} className="absolute! -inset-x-[max(18%,3.75rem)] -inset-y-[12%]">
    <svg aria-hidden viewBox="0 0 320 240" preserveAspectRatio="none" className="size-full drop-shadow-[0_-2px_5px_rgb(0_0_0/0.28)]"><path fill={color} d={d} /></svg>
  </TiltLayer>
);

/** A valley in a box, for a Tilt. */
export const Valley = () => (
  <div role="img" aria-label="A valley at sundown, cut out of paper" className="absolute inset-0 overflow-clip rounded-[inherit] bg-[light-dark(oklch(0.93_0.045_80),oklch(0.3_0.055_285))]">
    <TiltLayer depth={-190} className="absolute! start-[56%] top-[13%] aspect-square w-[17%] rounded-full bg-[light-dark(oklch(0.72_0.16_45),oklch(0.86_0.1_75))]" />
    {sheets.map(([depth, color, d]) => <Sheet key={depth} depth={depth} color={color} d={d} />)}
    <Sheet depth={-14} color="light-dark(oklch(0.36 0.055 195), oklch(0.19 0.03 210))" d={wood} />
  </div>
);

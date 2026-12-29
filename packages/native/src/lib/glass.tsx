import { ClipPath, Defs, G, Path, Stop } from "react-native-svg";

import { layersOf } from "./metal";
import { between } from "./physics";

/*
 * What's let into metal and has glass over it: the shade its rim throws in, and
 * the light on the pane. It's drawn once, inside of an Svg, because an Android
 * pays for every blurred shadow inside of something each time it's drawn.
 */

const round = (value: number) => Math.round(value * 100) / 100;

/** A box with round corners, larger above than below. */
export function outline(x: number, y: number, width: number, height: number, top: number, foot = top): string {
  // Two corners can't be longer than what they're the corners of.
  const fit = Math.min(1, height / Math.max(0.01, Math.min(top, width / 2) + Math.min(foot, width / 2)));
  const [a, b] = [top, foot].map((corner) => round(between(corner, 0, width / 2) * fit)) as [number, number];
  const [left, up, right, down] = [x, y, x + width, y + height].map(round) as [number, number, number, number];
  return `M${left + a} ${up}H${right - a}A${a} ${a} 0 0 1 ${right} ${up + a}V${down - b}A${b} ${b} 0 0 1 ${right - b} ${down}H${left + b}A${b} ${b} 0 0 1 ${left} ${down - b}V${up + a}A${a} ${a} 0 0 1 ${left + a} ${up}Z`;
}

export type Shade = { /** How far it falls. */ y: number; /** To one side. */ x?: number; /** As CSS counts it. */ blur: number; spread?: number; color: string; strength: number };

/** What the edge of a hole throws into it: each is an inset shadow, as a stack of shapes that fade out together. */
export function Shades({ id, x = 0, y = 0, width, height, top, foot = top, shades }: { id: string; x?: number; y?: number; width: number; height: number; top: number; foot?: number; shades: readonly Shade[] }) {
  const around = `M${x - 40} ${y - 40}H${x + width + 40}V${y + height + 40}H${x - 40}Z`;
  return (
    <>
      <Defs>
        <ClipPath id={id}>
          <Path d={outline(x, y, width, height, top, foot)} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        {shades.flatMap((shade, index) =>
          layersOf(shade.strength, Math.round(Math.min(14, Math.max(7, shade.blur)))).map(({ out, alpha }) => {
            // What's outside of the hole: one big box with the hole cut out of it.
            const by = (shade.spread ?? 0) + (out * shade.blur) / 2;
            return <Path key={`${index} ${out}`} d={`${around}${outline(x + by + (shade.x ?? 0), y + by + shade.y, Math.max(0.1, width - 2 * by), Math.max(0.1, height - 2 * by), top - by, foot - by)}`} fillRule="evenodd" fill={shade.color} fillOpacity={alpha} />;
          }),
        )}
      </G>
    </>
  );
}

/** Colours along a gradient: where, which, and how solid. A phone drops what a colour says about being seen through, so that's said beside it. */
export const stops = (list: readonly (readonly [at: number, color: string, opacity?: number])[]) => list.map(([at, color, opacity = 1], index) => <Stop key={index} offset={round(at * 100) / 100} stopColor={color} stopOpacity={opacity} />);

/** Where a gradient at this angle begins and ends on a box, as CSS has it: 180 falls, 90 goes to the right. */
export function along(angle: number, x: number, y: number, width: number, height: number) {
  const turn = (angle * Math.PI) / 180;
  const half = (Math.abs(width * Math.sin(turn)) + Math.abs(height * Math.cos(turn))) / 2;
  const [cx, cy, dx, dy] = [x + width / 2, y + height / 2, half * Math.sin(turn), -half * Math.cos(turn)];
  return { x1: round(cx - dx), y1: round(cy - dy), x2: round(cx + dx), y2: round(cy + dy), gradientUnits: "userSpaceOnUse" as const };
}

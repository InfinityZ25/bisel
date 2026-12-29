import type { ReactNode } from "react";
import { StyleSheet, View, type ViewStyle } from "react-native";
import { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop, Svg } from "react-native-svg";

import { oklchToHex, TiltLayer, useTheme } from "@bisel/native";

/* What's printed on the example cards, and what's stamped on them in foil. 250 by 350, as the cards are. The web's gallery has the same ones. */

const c = oklchToHex;
const round = (value: number) => Math.round(value * 100) / 100;
const at = (x: number, y: number, far: number, turn: number) => `${round(x + far * Math.sin(turn))} ${round(y - far * Math.cos(turn))}`;
const all = <Made,>(count: number, each: (index: number) => Made) => Array.from({ length: count }, (_, index) => each(index));

const Card = ({ children, color }: { children: ReactNode; color?: string }) => (
  <Svg width="100%" height="100%" viewBox="0 0 250 350" preserveAspectRatio="none" fill="none" stroke={color} strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </Svg>
);

/** Four points, drawn in towards the middle. */
const star = (x: number, y: number, size: number) => `M${x} ${y - size}Q${x} ${y} ${x + size} ${y}Q${x} ${y} ${x} ${y + size}Q${x} ${y} ${x - size} ${y}Q${x} ${y} ${x} ${y - size}z`;
const stars = (places: readonly (readonly [number, number, number])[]) => places.map(([x, y, size]) => star(x, y, size)).join("");
/** Two lines round the edge, with the corners cut out for a star each. */
const Frame = ({ color }: { color: string }) => (
  <>
    <Path strokeWidth={1.6} d="M30 11H220Q220 30 239 30V320Q220 320 220 339H30Q30 320 11 320V30Q30 30 30 11z" />
    <Path strokeWidth={0.7} d="M34 16H216Q217 33 234 34V316Q217 317 216 334H34Q33 317 16 316V34Q33 33 34 16z" />
    <Path fill={color} stroke="none" d={stars([[19, 19, 6], [231, 19, 6], [19, 331, 6], [231, 331, 6]])} />
  </>
);

const rays = all(48, (index) => {
  const turn = (index / 48) * 2 * Math.PI;
  const far = index % 4 === 0 ? 100 : index % 2 ? 70 : 84;
  const wide = index % 4 === 0 ? 0.03 : 0.016;
  return `M${at(125, 158, 52, turn - wide)}L${at(125, 158, far, turn)}L${at(125, 158, 52, turn + wide)}z`;
}).join("");

/** A lamp, with light all round it. */
export const lampFoil = (color: string) => (
  <Card color={color}>
    <Frame color={color} />
    <Path fill={color} stroke="none" d={rays + stars([[40, 66, 5], [210, 66, 5], [46, 252, 4], [204, 252, 4], [66, 44, 3], [184, 44, 3], [30, 160, 3], [220, 160, 3]])} />
    <Circle cx={125} cy={158} r={46} />
    <Circle cx={125} cy={158} r={42.5} strokeWidth={0.7} />
    <Path strokeWidth={1.6} d="M115 182C115 174 104 168 104 152A21 21 0 0 1 146 152C146 168 135 174 135 182z" />
    <Path d="M115 186h20M116 190h18M118 194h14" />
    <Path fill={color} d="M121 198h8l-2 3h-4z" />
    <Path strokeWidth={1} d="M119 182 116 156q3-7 6 0t6 0 6 0L131 182" />
    <Path strokeWidth={0.7} d="M40 271H210M40 274.5H210" />
  </Card>
);

/** One wave of the old pattern: rings, as far down as the two waves in front of it leave them in sight. */
const scale = (x: number, y: number, size: number) => {
  let turn = 0;
  while (turn < Math.PI && Math.hypot(16.5 - size * Math.sin(turn), 14 + size * Math.cos(turn)) > 16.5) turn += 0.02;
  return `M${at(x, y, size, -turn)}A${size} ${size} 0 ${turn > Math.PI / 2 ? 1 : 0} 1 ${at(x, y, size, turn - 0.001)}`;
};
const waves = (size: number) => all(6, (row) => all(9, (index) => scale(index * 33 + (row % 2 ? 9.5 : 26) - 33, 206 + row * 14, size)).join("")).join("");
const [outer, inner] = [waves(16.5), [12.6, 8.7, 4.8].map(waves).join("")];

/** The moon over water, and how it pulls. */
export const tideFoil = (color: string) => (
  <Card color={color}>
    <Frame color={color} />
    <Path fill={color} stroke="none" d={`M148 82A43 43 0 1 0 160 140A36 36 0 1 1 148 82z${stars([[40, 60, 5], [206, 74, 4], [48, 150, 3], [212, 162, 4], [186, 42, 3], [74, 40, 3]])}`} />
    <Circle cx={125} cy={118} r={50} strokeWidth={1.4} />
    <Circle cx={125} cy={118} r={57} strokeWidth={0.8} strokeDasharray="0.1 5" />
    <Circle cx={125} cy={118} r={64} strokeWidth={0.8} />
    <Defs>
      <ClipPath id="tide-water"><Path d="M22 190H228V258H22z" /></ClipPath>
    </Defs>
    <G clipPath="url(#tide-water)">
      <Path strokeWidth={1.3} d={outer} />
      <Path strokeWidth={0.8} d={inner} />
    </G>
    <Path strokeWidth={0.7} d="M40 262H210M40 265.5H210" />
  </Card>
);

const petals = [[8, 26, 9, 5.4], [13, 50, 24, 5.6], [18, 76, 46, 6], [24, 100, 71, 5.6]]
  .map(([count, far, near, wide], ring) =>
    all(count!, (index) => {
      const turn = ((index + (ring % 2) / 2) / count!) * 2 * Math.PI;
      const petal = (out: number, across: number) => `${round(125 + out * Math.sin(turn) + across * Math.cos(turn))} ${round(150 - out * Math.cos(turn) + across * Math.sin(turn))}`;
      return `M${petal(near!, 0)}C${petal(near! + 5, -wide! * 1.5)} ${petal(far! - 6, -wide! * 1.7)} ${petal(far!, 0)}C${petal(far! - 6, wide! * 1.7)} ${petal(near! + 5, wide! * 1.5)} ${petal(near!, 0)}z`;
    }).join(""),
  )
  .join("");

/** A flower laid in mother-of-pearl: every petal a piece of its own, with the lacquer showing between them. */
export const inlayFoil = (color: string) => (
  <Card color={color}>
    <Path strokeWidth={1.6} d="M22 11H228Q239 11 239 22V328Q239 339 228 339H22Q11 339 11 328V22Q11 11 22 11z" />
    <G fill={color} stroke="none">
      <Path d={petals} />
      <Circle cx={125} cy={150} r={6} />
      {([[42, 44], [208, 44], [42, 262], [208, 262]] as const).flatMap(([x, y]) => all(5, (index) => <Ellipse key={`${x} ${y} ${index}`} cx={x} cy={y - 7} rx={3.4} ry={5.4} transform={`rotate(${index * 72} ${x} ${y})`} />))}
    </G>
  </Card>
);

/** Only the picture in the card, and not its frame. */
export const windowFoil = (color: string) => (
  <Card>
    <Rect fill={color} stroke="none" x={17} y={40} width={216} height={232} rx={7} />
  </Card>
);

const gradient = (backgroundImage: string): ViewStyle => ({ ...StyleSheet.absoluteFill, backgroundImage });
export const LampPrint = () => <View style={gradient(`radial-gradient(circle at 50% 45%, ${c(0.31, 0.055, 262)}, ${c(0.21, 0.045, 265)} 70%)`)} />;
export const TidePrint = () => <View style={gradient(`radial-gradient(circle at 50% 34%, ${c(0.42, 0.06, 215)}, ${c(0.25, 0.045, 225)} 75%)`)} />;
export const InlayPrint = () => <View style={gradient(`linear-gradient(160deg, ${c(0.24, 0.03, 20)}, ${c(0.16, 0.02, 20)} 60%)`)} />;

/** The lighthouse at Low Island, in a window. Its beam goes across, and the foil goes over all of it. */
export const LighthousePrint = () => (
  <View style={gradient(`linear-gradient(170deg, ${c(0.965, 0.018, 88)}, ${c(0.915, 0.03, 84)})`)}>
    <Card>
      <Defs>
        <ClipPath id="light-window"><Rect x={17} y={40} width={216} height={232} rx={7} /></ClipPath>
        <LinearGradient id="light-sky" x1={0} y1={0} x2={0} y2={1}><Stop offset={0} stopColor={c(0.3, 0.06, 285)} /><Stop offset={0.62} stopColor={c(0.58, 0.1, 20)} /><Stop offset={1} stopColor={c(0.78, 0.11, 60)} /></LinearGradient>
        <LinearGradient id="light-beam" x1={1} y1={0} x2={0} y2={0}><Stop offset={0} stopColor={c(0.95, 0.09, 95)} stopOpacity={0.85} /><Stop offset={1} stopColor={c(0.95, 0.09, 95)} stopOpacity={0} /></LinearGradient>
      </Defs>
      <G clipPath="url(#light-window)" stroke="none">
        <Rect x={17} y={40} width={216} height={232} fill="url(#light-sky)" />
        <Path fill={c(0.92, 0.03, 80)} d={stars([[46, 66, 3], [92, 58, 2], [120, 84, 2.4], [70, 104, 2]])} />
        <Path fill="url(#light-beam)" d="M166 98 17 62V134z" />
        <Path fill={c(0.4, 0.05, 250)} d="M17 216Q60 208 110 212T233 208V272H17z" />
        <Path fill={c(0.5, 0.06, 240)} d="M17 228q14-5 28 0t28 0 28 0 28 0 28 0 28 0 28 0 28 0V272H17z" />
        <Path fill={c(0.27, 0.03, 250)} d="M128 272Q138 226 160 218L176 208 196 212 210 222Q228 236 233 252V272z" />
        <Path fill={c(0.94, 0.02, 80)} d="M158 218 163 108H181L186 218z" />
        <Path fill={c(0.55, 0.16, 30)} d="M161.700 136H182.300L183.300 158H160.700zM159.700 180H184.300L185.300 202H158.700z" />
        <Path fill={c(0.25, 0.03, 260)} d="M157 104H187V109H157zM162 88 172 78 182 88z" />
        <Rect x={163} y={88} width={18} height={16} fill={c(0.93, 0.13, 95)} />
        <Path fill={c(0.9, 0.02, 80)} d="M50 222h34l-6 9H56zM65 220V188l17 28H65zM62 218V196L50 218z" />
      </G>
    </Card>
  </View>
);

/* ---- A valley in a box ---- */

type Pair = readonly [day: string, night: string];
/** Sheets of paper cut by hand, one behind the other. Each goes on past the frame, for when it slides. */
const sheets: readonly (readonly [depth: number, color: Pair, d: string])[] = [
  [-150, [c(0.86, 0.05, 60), c(0.44, 0.06, 45)], "M0 78C40 60 70 74 104 58S170 44 206 62S270 78 320 54V240H0z"],
  [-112, [c(0.77, 0.075, 45), c(0.375, 0.065, 32)], "M0 104 34 82 52 92 88 60 112 84 130 76 166 104 204 78 232 98 262 72 296 98 320 88V240H0z"],
  [-76, [c(0.62, 0.075, 175), c(0.33, 0.045, 185)], "M0 126C36 108 66 126 100 116S158 96 196 114S262 138 320 112V240H0z"],
  [-42, [c(0.5, 0.07, 185), c(0.27, 0.042, 195)], "M0 150C30 146 52 128 90 138S150 164 190 152S270 126 320 146V240H0z"],
];
const tree = (x: number, y: number, size: number) => `M${x} ${y - size}l${size * 0.3} ${size * 0.42}h${-size * 0.12}l${size * 0.24} ${size * 0.36}h${-size * 0.3}V${y + 14}h${-size * 0.12}V${y - size * 0.22}h${-size * 0.3}l${size * 0.24} ${-size * 0.36}h${-size * 0.12}z`;
const wood = "M0 178C44 160 80 176 120 170S200 188 244 176S300 164 320 170V240H0z" + [[34, 170, 44], [58, 172, 32], [82, 172, 52], [252, 176, 58], [278, 172, 40], [228, 178, 34]].map(([x, y, size]) => tree(x!, y!, size!)).join("");

/** A sheet, and the shade it throws on the one behind it: a few lines round it, since a phone can't blur one. */
const Sheet = ({ depth, color, d }: { depth: number; color: string; d: string }) => (
  <TiltLayer depth={depth} style={styles.sheet}>
    <Svg width="100%" height="100%" viewBox="0 0 320 240" preserveAspectRatio="none">
      {[9, 6.5, 4, 2].map((width) => <Path key={width} d={d} y={-1.5} stroke="#000000" strokeWidth={width} strokeOpacity={0.07} strokeLinejoin="round" />)}
      <Path d={d} fill={color} />
    </Svg>
  </TiltLayer>
);

export function Valley({ label }: { label: string }) {
  const night = useTheme().scheme === "dark" ? 1 : 0;
  return (
    <View role="img" aria-label={label} style={[StyleSheet.absoluteFill, { backgroundColor: [c(0.93, 0.045, 80), c(0.3, 0.055, 285)][night] }]}>
      <TiltLayer depth={-190} style={[styles.sun, { backgroundColor: [c(0.72, 0.16, 45), c(0.86, 0.1, 75)][night] }]} />
      {sheets.map(([depth, color, d]) => <Sheet key={depth} depth={depth} color={color[night]!} d={d} />)}
      <Sheet depth={-14} color={[c(0.36, 0.055, 195), c(0.19, 0.03, 210)][night]!} d={wood} />
    </View>
  );
}

/** The harbour from the sea wall, to have something behind the glass. */
export const Harbour = () => (
  <Svg width="100%" height="100%" viewBox="0 0 390 560" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
    <Rect width={390} height={560} fill={c(0.8, 0.07, 65)} />
    <Circle cx={292} cy={92} r={44} fill={c(0.9, 0.11, 80)} />
    <Path fill={c(0.66, 0.09, 35)} d="M0 150Q70 92 140 132T290 118T390 142V240H0z" />
    <Path fill={c(0.5, 0.075, 20)} d="M0 190Q60 150 120 176T250 170T390 184V260H0z" />
    {([[8, 150, 44, 60], [58, 134, 38, 76], [100, 158, 50, 52], [214, 146, 40, 64], [258, 128, 46, 82], [310, 156, 60, 54]] as const).map(([x, y, width, height], index) => (
      <G key={x}>
        <Rect x={x} y={y} width={width} height={height} fill={[c(0.93, 0.02, 85), c(0.62, 0.13, 32), c(0.82, 0.09, 85), c(0.72, 0.06, 220), c(0.93, 0.02, 85), c(0.62, 0.13, 32)][index]} />
        <Path d={`M${x - 3} ${y}h${width + 6}l-8-12h${-width + 10}z`} fill={c(0.36, 0.05, 30)} />
        {[0, 1].flatMap((row) => [0, 1].map((column) => <Rect key={`${row}${column}`} x={x + 8 + column * (width / 2 - 2)} y={y + 10 + row * 20} width={8} height={11} fill={c(0.32, 0.05, 250)} />))}
      </G>
    ))}
    <Rect y={206} width={390} height={12} fill={c(0.45, 0.03, 60)} />
    <Rect y={218} width={390} height={342} fill={c(0.48, 0.075, 225)} />
    {all(26, (index) => <Path key={index} d={`M${(index * 97) % 390 - 30} ${236 + index * 12.6}q20-7 40 0t40 0`} stroke={c(index % 3 ? 0.58 : 0.78, 0.07, 220)} strokeWidth={2.4} strokeLinecap="round" fill="none" />)}
    {([[84, 330, 1.25, 30], [262, 296, 0.95, 85], [300, 470, 1.5, 200], [70, 506, 1.1, 85]] as const).map(([x, y, size, hue]) => (
      <G key={`${x}`} transform={`translate(${x} ${y}) scale(${size})`}>
        <Path d="M-42 0h84q-6 20-18 22h-50q-12-2-16-22z" fill={c(0.35, 0.06, hue)} />
        <Path d="M-42 0h84l-2 6h-80z" fill={c(0.94, 0.02, 85)} />
        <Path d="M2-4V-78L40-8H2z" fill={c(0.95, 0.025, 85)} />
        <Path d="M-3-6V-66L-32-8H-3z" fill={c(0.7, 0.13, hue)} />
      </G>
    ))}
  </Svg>
);

const styles = StyleSheet.create({
  sheet: { position: "absolute", left: "-18%", right: "-18%", top: "-12%", bottom: "-12%" },
  sun: { position: "absolute", start: "56%", top: "13%", width: "17%", aspectRatio: 1, borderRadius: 999 },
});

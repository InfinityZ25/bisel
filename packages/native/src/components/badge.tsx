"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type Text as Letters, type ViewProps, type ViewStyle } from "react-native";
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay } from "react-native-reanimated";
import { Circle, Path, Svg } from "react-native-svg";

import { X } from "../icons";
import { useTextScale, type IconType } from "../icons/icon";
import { seeThrough } from "../lib/color";
import { tagColorFor, wordsOf, type TagColor } from "../lib/names";
import { needs } from "../lib/needs";
import { between } from "../lib/physics";
import { Press } from "../lib/press";
import * as say from "../lib/say";
import { spoken } from "../lib/spoken";
import { easeTo, springTo } from "../lib/spring";
import { useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import type { Colors } from "../theme/theme";

import { Room } from "./room";
import { Swap } from "./swap";
import { Text } from "./text";

/** What a colour means, the same everywhere: badges, notices, stats and toasts. Highlight says look here, and nothing about good or bad. */
export type Tone = "neutral" | "accent" | "highlight" | "good" | "warn" | "bad";

/** The soft colour it lies on, that of its words, and the full one, for a dot. */
const tones = {
  neutral: ["surface3", "ink2", "ink3"],
  accent: ["accentSoft", "accentInk", "accent"],
  highlight: ["highlightSoft", "highlightInk", "highlight"],
  good: ["goodSoft", "good", "good"],
  warn: ["warnSoft", "warn", "warn"],
  bad: ["badSoft", "bad", "bad"],
} as const satisfies Record<Tone, readonly [keyof Colors, keyof Colors, keyof Colors]>;

/** @internal The colours of a tone in the theme round it. */
export function useTone(tone: Tone) {
  const { colors } = useTheme();
  const [ground, ink, full] = tones[tone];
  return { ground: colors[ground], ink: colors[ink], full: colors[full] };
}

/** Its shape is fixed, so its letters stop growing at half as large again, and the rest of it stops with them. */
const LIMIT = 1.5;
function useGrown() {
  const scale = useTextScale();
  const grown = Math.min(scale, LIMIT);
  // An icon grows as far as the letters of a page do, and in here no further than its own words.
  return { grown, icon: (size: number) => (size * grown) / scale, lines: scale > 1.3 ? undefined : 1 };
}

/** As wide as what it says, in a row or in a column. It's a view that only lays out, and a phone doesn't draw one. */
const Fit = ({ style, ...props }: ViewProps) => <View {...props} style={[fixed.fit, style]} />;

const sizes = { sm: { tall: 18, side: 6, gap: 4, text: "micro" }, md: { tall: 22, side: 8, gap: 6, text: "caption" } } as const;

export type BadgeProps = Omit<ViewProps, "children"> & {
  tone?: Tone;
  /** A dot before the words marks a state that changes, like a status. Leave it out for a plain label. */
  dot?: boolean;
  /** "sm" is for a row that's already busy. */
  size?: "sm" | "md";
  /** Before the words: one of @bisel/native/icons, or one of yours. */
  icon?: IconType;
  children?: ReactNode;
};

/**
 * A state or a kind, said in a word. The words carry the meaning, and the colour
 * only repeats it. When the state changes, the badge turns into the new one
 * where it stands: its width, its colour and its words.
 */
export function Badge({ tone = "neutral", dot = false, size = "md", icon: Icon, style, children, ...props }: BadgeProps) {
  const { ground, ink, full } = useTone(tone);
  const { grown, icon, lines } = useGrown();
  const { tall, side, gap, text } = sizes[size];
  const said = wordsOf(children);
  const place = useRef<ComponentRef<typeof Letters>>(null);
  const words = {
    // A figure in it changes where it stands.
    id: `${said?.replace(/\d/g, "0")}|${tone}`,
    children: <Text ref={place} size={text} weight="medium" numberOfLines={lines} maxFontSizeMultiplier={LIMIT} style={[fixed.words, { color: ink }]}>{said}</Text>,
  };
  /* Until it changes there's a colour and a word, and nothing that could move. Once it does, it starts from what was last on the screen. */
  const watch = `${said}|${tone}`;
  const [first] = useState(watch);
  const seen = useRef({ words, ground, full });
  const [was, setWas] = useState<(typeof seen.current & { width?: number }) | null>(null);
  if (!was && watch !== first) setWas({ ...seen.current, width: (place.current as unknown as { offsetWidth?: number } | null)?.offsetWidth });
  useLayoutEffect(() => {
    seen.current = { words, ground, full };
  });
  const round = { borderRadius: (tall * grown) / 2 };
  const spot = [fixed.still, { width: 6 * grown, height: 6 * grown, borderRadius: 3 * grown }];
  return (
    <Fit {...props} style={style}>
      <View style={[fixed.pill, round, { minHeight: tall * grown, paddingHorizontal: side * grown, gap: gap * grown }, !was && { backgroundColor: ground }]}>
        {was && <Ground was={was.ground} color={ground} style={[StyleSheet.absoluteFill, round]} />}
        {dot && (was ? <Ground was={was.full} color={full} style={spot} /> : <View style={[spot, { backgroundColor: full }]} />)}
        {Icon && <Icon size={icon(14)} color={ink} strokeWidth={2} />}
        {said === null ? children : !was ? said !== "" && words.children : (
          <Room axis="width" watch={`${said}|${grown}`} from={was.width}>
            <Swap id={words.id} was={was.words}>{words.children}</Swap>
          </Room>
        )}
      </View>
    </Fit>
  );
}

/** A colour that turns into the next one, from whatever it is by then. It has no shadow, so changing it is cheap. */
function Ground({ was, color, style }: { was: string; color: string; style: StyleProp<ViewStyle> }) {
  const { motion } = useTheme();
  const shade = useSharedValue(was);
  useEffect(() => {
    // Reanimated goes from one colour to another as it does from one number to another.
    shade.value = easeTo(color as unknown as number, motion.base) as unknown as string;
  }, [color, motion, shade]);
  return <Animated.View style={[style, useAnimatedStyle(() => ({ backgroundColor: shade.value }), needs([shade]))]} />;
}

export type CountProps = Omit<ViewProps, "children"> & { tone?: Tone; /** Already written out: 12, or "99+". */ children: ReactNode };

/** How many, beside a name: a filter, a tab, a column. Where the name isn't plain, an aria-label says what's counted. */
export function Count({ tone = "neutral", style, children, ...props }: CountProps) {
  const { ground, ink } = useTone(tone);
  const { grown } = useGrown();
  return (
    <Fit {...(props["aria-label"] !== undefined && { accessible: true })} {...props} style={[fixed.still, style]}>
      <View style={[fixed.pill, fixed.count, { backgroundColor: ground, minHeight: 18 * grown, minWidth: 18 * grown, borderRadius: 9 * grown, paddingHorizontal: 6 * grown }]}>
        <Text size="micro" weight="medium" tabular numberOfLines={1} maxFontSizeMultiplier={LIMIT} style={{ color: ink }}>{children}</Text>
      </View>
    </Fit>
  );
}

export type StageProps = {
  /** How far along, from 0 to 1. At 1 it's a check. */
  progress: number;
  tone?: Tone;
  /** Says it to a screen reader. Leave it out beside a word that already does. */
  label?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const TurningCircle = /* @__PURE__ */ Animated.createAnimatedComponent(Circle);
const TurningPath = /* @__PURE__ */ Animated.createAnimatedComponent(Path);
/** How long the line of the pie is, all the way round, and that of the check. */
const [ROUND, CHECK] = [4 * Math.PI, 8.3];
const pie = { cx: 7, cy: 7, r: 2, fill: "none", strokeWidth: 4, transform: "rotate(-90 7 7)", strokeDasharray: [ROUND, ROUND] } as const;
const check = { d: "M4.2 7.2 6.2 9.2 9.9 5.2", fill: "none", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** How far along a piece of work is, as a small dial. Unlike a coloured dot, it says so without the colour. */
export function Stage({ progress, tone = "accent", label, style, testID }: StageProps) {
  const { colors } = useTheme();
  const { full: ink } = useTone(tone);
  const across = 14 * useTextScale();
  const far = between(progress, 0, 1);
  const [first] = useState(far);
  const [turned, setTurned] = useState(false);
  if (!turned && far !== first) setTurned(true);
  return (
    <Svg width={across} height={across} viewBox="0 0 14 14" testID={testID} {...spoken(label ? { accessible: true, role: "img" as const, "aria-label": label } : { "aria-hidden": true })} style={[fixed.still, style]}>
      <Circle cx={7} cy={7} r={6.125} fill="none" stroke={ink} strokeWidth={1.5} strokeDasharray={far <= 0 ? [2.4, 1.45] : undefined} />
      {turned ? <Turning from={first} to={far} ink={ink} surface={colors.surface} /> : far >= 1 ? (
        <>
          <Circle cx={7} cy={7} r={6.5} fill={ink} />
          <Path {...check} stroke={colors.surface} />
        </>
      ) : far > 0 && <Circle {...pie} stroke={ink} strokeDashoffset={ROUND * (1 - far)} />}
    </Svg>
  );
}

/** The same once it has moved on: the pie grows into the next, and at the end the check is drawn over it. */
function Turning({ from, to, ink, surface }: { from: number; to: number; ink: string; surface: string }) {
  const { motion } = useTheme();
  const still = useStill();
  const part = useSharedValue(from);
  const done = useSharedValue(from >= 1 ? 1 : 0);
  const drawn = useSharedValue(from >= 1 ? 1 : 0);
  useEffect(() => {
    const end = to >= 1;
    part.value = springTo(to, { ...motion.springs.slow, precision: 0.002, still });
    done.value = easeTo(end ? 1 : 0, motion.base);
    drawn.value = still ? (end ? 1 : 0) : end ? withDelay(60, springTo(1, { ...motion.springs.quick, precision: 0.002 })) : easeTo(0, motion.base);
  }, [to, motion, still, part, done, drawn]);
  // Round line ends would show as a dot where nothing is drawn yet, so what isn't there is clear as well.
  const slice = useAnimatedProps(() => ({ strokeDashoffset: ROUND * (1 - between(part.value, 0, 1)), opacity: part.value > 0.002 ? 1 : 0 }), needs([part]));
  const disc = useAnimatedProps(() => ({ opacity: done.value }), needs([done]));
  const line = useAnimatedProps(() => ({ strokeDashoffset: CHECK * (1 - drawn.value), opacity: drawn.value > 0.002 ? done.value : 0 }), needs([done, drawn]));
  return (
    <>
      <TurningCircle {...pie} stroke={ink} animatedProps={slice} />
      <TurningCircle cx={7} cy={7} r={6.5} fill={ink} animatedProps={disc} />
      <TurningPath {...check} stroke={surface} strokeDasharray={[CHECK, CHECK]} animatedProps={line} />
    </>
  );
}

const useTags = makeStyles(({ colors, radius }) => ({
  tag: { borderRadius: radius.mark },
  gray: { backgroundColor: colors.tagGray },
  brown: { backgroundColor: colors.tagBrown },
  orange: { backgroundColor: colors.tagOrange },
  yellow: { backgroundColor: colors.tagYellow },
  green: { backgroundColor: colors.tagGreen },
  blue: { backgroundColor: colors.tagBlue },
  purple: { backgroundColor: colors.tagPurple },
  pink: { backgroundColor: colors.tagPink },
  red: { backgroundColor: colors.tagRed },
}));
const tagInks = { gray: "tagGrayInk", brown: "tagBrownInk", orange: "tagOrangeInk", yellow: "tagYellowInk", green: "tagGreenInk", blue: "tagBlueInk", purple: "tagPurpleInk", pink: "tagPinkInk", red: "tagRedInk" } as const satisfies Record<TagColor, keyof Colors>;

export type TagProps = Omit<ViewProps, "children"> & {
  children: string;
  /** Left out, the word picks its own, always the same one. */
  color?: TagColor;
  /** Gives it a cross, and makes it a little taller, for the finger. With 16 points between two rows of them, no cross is under another's. */
  onRemove?: () => void;
  /** Its cross can't be pressed for now. */
  disabled?: boolean;
};

const tagWords = { remove: say.remove };
/** How tall one is, and how tall and how wide its cross. */
const [TAG, HELD] = [22, 28];

/** A word people file things under. Square-ish where a badge is round, so a label never reads as a status. */
export function Tag({ children, color, onRemove, disabled = false, style, ...props }: TagProps) {
  const t = useWords(tagWords);
  const { colors } = useTheme();
  const styles = useTags();
  const { grown, icon, lines } = useGrown();
  const own = color ?? tagColorFor(children);
  const ink = colors[tagInks[own]];
  const across = HELD * grown;
  return (
    <Fit {...props} style={style}>
      <View style={[fixed.pill, styles.tag, styles[own], { minHeight: (onRemove ? HELD : TAG) * grown, paddingStart: (onRemove ? 8 : 6) * grown }, !onRemove && { paddingEnd: 6 * grown }]}>
        <Text size="caption" weight="medium" numberOfLines={lines} maxFontSizeMultiplier={LIMIT} style={[fixed.words, { color: ink }]}>{children}</Text>
        {onRemove && (
          <Press aria-label={t.remove(children)} disabled={disabled} onPress={onRemove} felt="tap" tint={seeThrough(ink, 0.14)} ringInside hitSlop={8} style={[styles.tag, fixed.cross, { width: across, height: across }]}>
            <X size={icon(12)} color={seeThrough(ink, disabled ? 0.3 : 0.6)} strokeWidth={2.25} />
          </Press>
        )}
      </View>
    </Fit>
  );
}

const fixed = StyleSheet.create({
  fit: { flexDirection: "row", alignItems: "center", flexShrink: 1, minWidth: 0, maxWidth: "100%" },
  pill: { flexDirection: "row", alignItems: "center", flexShrink: 1, minWidth: 0, maxWidth: "100%", paddingVertical: 1 },
  count: { justifyContent: "center", flexShrink: 0 },
  words: { flexShrink: 1, minWidth: 0 },
  still: { flexShrink: 0 },
  cross: { alignItems: "center", justifyContent: "center", marginVertical: -1 },
});

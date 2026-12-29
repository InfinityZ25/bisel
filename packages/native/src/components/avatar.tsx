"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Image, Platform, StyleSheet, View, type ImageSourcePropType, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { ClipPath, Defs, G, Path, Image as Picture, Svg } from "react-native-svg";

import { useTextScale } from "../icons/icon";
import { initials, isThere, wordsOf } from "../lib/names";
import { needs } from "../lib/needs";
import { Press, reach } from "../lib/press";
import * as say from "../lib/say";
import { easeTo, springTo } from "../lib/spring";
import { BiselProvider, useForward, useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { Sheet } from "./sheet";
import { Text, type TextSize } from "./text";
import { Ticker } from "./ticker";

export type AvatarSize = "sm" | "md" | "lg" | "xl";

/** How large it is, and its letters, for each size. */
const sizes = { sm: { across: 24, text: "micro", tight: -0.55 }, md: { across: 32, text: "micro", tight: 0 }, lg: { across: 44, text: "body", tight: 0 }, xl: { across: 80, text: "display", tight: -0.616 } } as const satisfies Record<AvatarSize, { across: number; text: TextSize; tight: number }>;

/** Its letters grow by half at most, and the circle with them, or they'd run out of it. */
const LIMIT = 1.5;
const useAcross = (size: AvatarSize) => sizes[size].across * Math.min(useTextScale(), LIMIT);

const useStyles = makeStyles(({ colors }) => ({
  face: { alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0, backgroundColor: colors.accentSoft },
  letters: { color: colors.accentInk, textAlign: "center", userSelect: "none" },
  // One that came with the app has a size of its own, and is told this one.
  picture: { width: "100%", height: "100%" },
  // So that a pale picture still ends somewhere.
  rim: { ...StyleSheet.absoluteFill, borderWidth: 1, borderColor: "#0000001a" },
  person: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", flexShrink: 1, minWidth: 0, maxWidth: "100%" },
  name: { flexShrink: 1, minWidth: 0, paddingEnd: 3 },
  open: { flexDirection: "row", alignItems: "flex-start", gap: 14, paddingTop: 10, paddingBottom: 8 },
  words: { flex: 1, minWidth: 0 },
  details: { marginTop: 10 },
}));

export type AvatarProps = {
  name: string;
  /** Where the picture is, or one that came with the app: `require("./maren.jpg")`. Until it's there, and if it never comes, it's their initials. */
  src?: string | ImageSourcePropType;
  size?: AvatarSize;
  /** The name is already written beside it: a screen reader goes past the picture. */
  decorative?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const Initials = ({ name, size }: { name: string; size: AvatarSize }) => (
  <Text size={sizes[size].text} weight="semibold" numberOfLines={1} maxFontSizeMultiplier={LIMIT} style={[useStyles().letters, { letterSpacing: sizes[size].tight }]}>
    {initials(name)}
  </Text>
);

const sourceOf = (src: NonNullable<AvatarProps["src"]>) => (typeof src === "string" ? { uri: src } : src);
/** The same for one that's drawn in an svg. A browser's takes an address and nothing else. */
const addressOf = (src: NonNullable<AvatarProps["src"]>) => (Platform.OS !== "web" || typeof src === "number" ? sourceOf(src) : typeof src === "string" ? src : (src as { uri?: string }).uri) as { uri: string };
/** Tells one picture from another. A source written where it's used is a new object each time, and the same picture. */
const keyOf = (src: AvatarProps["src"]) => (src === undefined ? "" : typeof src === "string" ? src : JSON.stringify(src));

/** A person's picture, or their initials. Everyone gets the accent's own tint: a colour for each would mean something it doesn't. */
export function Avatar({ name, src, size = "md", decorative = false, style, testID }: AvatarProps) {
  const styles = useStyles();
  const across = useAcross(size);
  const picture = keyOf(src);
  const [seen, setSeen] = useState<{ picture: string; broken: boolean } | null>(null);
  const [there, broken] = [seen?.picture === picture, seen?.picture === picture && seen.broken];
  const round = { borderRadius: across / 2 };
  return (
    <View testID={testID} {...(decorative ? { "aria-hidden": true } : { accessible: true, role: "img" as const, "aria-label": name })} style={[styles.face, round, { width: across, height: across }, style]}>
      {/* Under the picture until it has come, so there's never an empty circle. */}
      {(!src || !there || broken) && <Initials name={name} size={size} />}
      {src !== undefined && !broken && (
        <Arriving key={picture} there={there}>
          <Image source={sourceOf(src)} onLoad={() => setSeen({ picture, broken: false })} onError={() => setSeen({ picture, broken: true })} fadeDuration={0} resizeMode="cover" accessible={false} style={styles.picture} />
          <View style={[styles.rim, round]} />
        </Arriving>
      )}
    </View>
  );
}

/** A picture that took a while fades in over the initials. One the phone had already is simply there. */
const SOON = 120;
function Arriving({ there, children }: { there: boolean; children: ReactNode }) {
  const { motion } = useTheme();
  const [since] = useState(Date.now);
  const shown = useSharedValue(0);
  useLayoutEffect(() => {
    if (there) shown.value = Date.now() - since < SOON ? 1 : easeTo(1, motion.enter);
  }, [there, since, motion, shown]);
  return <Animated.View style={[StyleSheet.absoluteFill, useAnimatedStyle(() => ({ opacity: shown.value }), needs([shown]))]}>{children}</Animated.View>;
}

export type AvatarGroupProps = {
  people: { name: string; src?: AvatarProps["src"] }[];
  /** How many places there are. When they don't all fit, the last one counts the rest. */
  max?: number;
  size?: AvatarSize;
  /** What the group is, when its names aren't enough: "On duty today". Left out, it's read as their names. */
  label?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** How far each is from the one before, as a share of itself, and how many points of the page are left between the two. */
const APART = 0.84;
const GAP = 2;
/** With nobody after it the bite is out here, clear of the face. */
const AWAY = 1.1;

/**
 * A circle with a bite out of it, `bite` points towards the next one. What's
 * between two faces is then the page itself, whatever colour that is.
 */
function bitten(across: number, bite: number, forward: number): string {
  "worklet";
  const [r, tooth] = [across / 2, across / 2 + GAP];
  if (bite >= r + tooth) return `M0 ${r}A${r} ${r} 0 1 0 ${across} ${r}A${r} ${r} 0 1 0 0 ${r}Z`;
  const meet = (r * r - tooth * tooth + bite * bite) / (2 * bite);
  const half = Math.sqrt(Math.max(0, r * r - meet * meet));
  const x = r + forward * meet;
  const [out, back] = forward === 1 ? [0, 1] : [1, 0];
  return `M${x} ${r - half}A${r} ${r} 0 ${meet > 0 ? 1 : 0} ${out} ${x} ${r + half}A${tooth} ${tooth} 0 0 ${back} ${x} ${r - half}Z`;
}

/** Someone with a place, or the one that counts the rest. */
type Seat = { key: string; name: string; src?: AvatarProps["src"]; count: number };
type Seated = Seat & { entering?: boolean; leaving?: boolean };
/** How long someone who leaves is still drawn. */
const LINGER = 320;

/** Those there are, with those who have just gone still among them, where they were. */
function useSeats(seats: Seat[]): Seated[] {
  const signature = seats.map(({ key }) => key).join("\n");
  const seen = useRef<Seated[]>(seats);
  const [state, setState] = useState<{ signature: string; gone: { seat: Seat; after?: string }[]; fresh: readonly string[] }>({ signature, gone: [], fresh: [] });
  let { gone, fresh } = state;
  if (state.signature !== signature) {
    const before = seen.current;
    gone = before.map((seat, index) => ({ seat, after: before[index - 1]?.key })).filter(({ seat }) => !seats.some(({ key }) => key === seat.key));
    fresh = seats.filter(({ key }) => !before.some((seat) => seat.key === key && !seat.leaving)).map(({ key }) => key);
    setState({ signature, gone, fresh });
  }
  useEffect(() => {
    if (!state.gone.length) return;
    const timer = setTimeout(() => setState((now) => (now.gone === state.gone ? { ...now, gone: [] } : now)), LINGER);
    return () => clearTimeout(timer);
  }, [state.gone]);
  const shown: Seated[] = seats.map((seat) => ({ ...seat, entering: fresh.includes(seat.key) }));
  for (const { seat, after } of gone) shown.splice(shown.findIndex(({ key }) => key === after) + 1, 0, { ...seat, entering: false, leaving: true });
  useLayoutEffect(() => {
    seen.current = shown;
  });
  return shown;
}

/**
 * Who is on something. The rest are counted, and all of them are named to a
 * screen reader. Someone who joins grows into their place, and when someone
 * leaves the others close up.
 */
export function AvatarGroup({ people, max = 4, size = "md", label, style, testID }: AvatarGroupProps) {
  const across = useAcross(size);
  const seated = people.length > max ? people.slice(0, Math.max(0, max - 1)) : people;
  const rest = people.length - seated.length;
  const seats = useSeats([
    // Two may be called the same, and each has a place of their own.
    ...seated.map(({ name, src }, index) => ({ key: `${name} ${seated.slice(0, index).filter((other) => other.name === name).length}`, name, src, count: 0 })),
    ...(rest > 0 ? [{ key: "rest", name: "", count: rest }] : []),
  ]);
  const staying = seats.filter(({ leaving }) => !leaving);
  const apart = across * APART;
  const wide = staying.length ? across + (staying.length - 1) * apart : 0;
  let place = 0;
  const faces = seats.map((seat) => {
    // Whoever leaves stays where they were. The ones after them move.
    const at = seat.leaving ? place : place++;
    const next = seat.leaving ? at < staying.length : at < staying.length - 1;
    return { seat, size, across, at: at * apart, bite: across * (next ? APART : AWAY) };
  });
  /* Until someone comes or goes they lie where they are, and nothing is ready to move. Then it sets off from what was last on the screen. */
  const names = seats.map(({ key, leaving }) => `${key}${leaving ? "-" : ""}`).join("\n");
  const [first] = useState(names);
  const drawn = useRef({ wide, faces });
  const [was, setWas] = useState<typeof drawn.current | null>(null);
  if (!was && names !== first) setWas(drawn.current);
  useLayoutEffect(() => {
    drawn.current = { wide, faces };
  });
  const named = { testID, accessible: true, role: "img" as const, "aria-label": label ?? people.map(({ name }) => name).join(", ") };
  if (!was) return <View {...named} style={[fixed.row, { width: wide, height: across }, style]}>{faces.map((face) => <Face key={face.seat.key} {...face} />)}</View>;
  return (
    <MovingRow {...named} was={was.wide} wide={wide} tall={across} style={style}>
      {faces.map((face) => <MovingFace key={face.seat.key} {...face} was={was.faces.find(({ seat }) => seat.key === face.seat.key)} />)}
    </MovingRow>
  );
}

/** The whole of it takes its new width, and what it's beside goes along. */
function MovingRow({ was, wide, tall, style, children, ...named }: { was: number; wide: number; tall: number; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const { motion } = useTheme();
  const still = useStill();
  const width = useSharedValue(was);
  useLayoutEffect(() => {
    width.value = springTo(wide, { ...motion.springs.slow, still });
  }, [wide, motion, still, width]);
  return <Animated.View {...named} style={[fixed.row, { height: tall }, style, useAnimatedStyle(() => ({ width: width.value }), needs([width]))]}>{children}</Animated.View>;
}

type FaceProps = { seat: Seated; size: AvatarSize; across: number; at: number; bite: number };

/** Someone in the group, at rest. */
function Face({ seat, size, across, at, bite }: FaceProps) {
  const forward = useForward();
  return (
    <View aria-hidden style={[fixed.face, { start: at, width: across, height: across }]}>
      <Bitten seat={seat} size={size} across={across} shape={(props) => <Path {...props} d={bitten(across, bite, forward)} />} letters={(all) => <View style={[fixed.letters, { width: bite - GAP }]}>{all}</View>} />
    </View>
  );
}

const TurningPath = /* @__PURE__ */ Animated.createAnimatedComponent(Path);

/** And while they come, go or make room. */
function MovingFace({ was, seat, size, across, at, bite }: FaceProps & { was?: Pick<FaceProps, "at" | "bite"> }) {
  const { motion } = useTheme();
  const still = useStill();
  const forward = useForward();
  const x = useSharedValue(was?.at ?? at);
  const tooth = useSharedValue(was?.bite ?? bite);
  const shown = useSharedValue(seat.entering ? 0 : 1);
  const large = useSharedValue(seat.entering && !still ? 0.5 : 1);
  useLayoutEffect(() => {
    x.value = springTo(at, { ...motion.springs.slow, still });
    tooth.value = springTo(bite, { ...motion.springs.quick, still });
  }, [at, bite, motion, still, x, tooth]);
  useLayoutEffect(() => {
    shown.value = easeTo(seat.leaving ? 0 : 1, seat.leaving ? motion.leave : motion.enter);
    // Asked for less motion they only fade.
    large.value = still ? 1 : seat.leaving ? easeTo(0.5, motion.base) : springTo(1, { ...motion.springs.slow, precision: 0.002 });
  }, [seat.leaving, motion, still, shown, large]);
  const moved = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: x.value * forward }, { scale: large.value }] }), needs([shown, x, forward, large]));
  const seen = useAnimatedStyle(() => ({ width: tooth.value - GAP }), needs([tooth]));
  const cut = useAnimatedProps(() => ({ d: bitten(across, tooth.value, forward) }), needs([across, tooth, forward]));
  return (
    <Animated.View aria-hidden style={[fixed.face, { start: 0, width: across, height: across }, moved]}>
      <Bitten seat={seat} size={size} across={across} shape={(props) => <TurningPath {...props} animatedProps={cut} />} letters={(all) => <Animated.View style={[fixed.letters, seen]}>{all}</Animated.View>} />
    </Animated.View>
  );
}

/** The letters or the picture, in a circle that has given way to the next. */
function Bitten({ seat, size, across, shape, letters }: Pick<FaceProps, "seat" | "size" | "across"> & { shape: (props: { fill: string }) => ReactNode; letters: (all: ReactNode) => ReactNode }) {
  const { colors } = useTheme();
  const scale = useTextScale();
  // A browser has one set of names for the whole page.
  const id = `face${useId().replace(/\W/g, "")}`;
  const figure = <Ticker size={sizes[size].text} tone="ink2" style={fixed.middle}>{`+${seat.count}`}</Ticker>;
  return (
    <>
      <Svg width={across} height={across} viewBox={`0 0 ${across} ${across}`} style={StyleSheet.absoluteFill}>
        {shape({ fill: seat.count ? colors.surface3 : colors.accentSoft })}
      </Svg>
      {/* The bite is out of the letters too: they end where the next face begins. */}
      {letters(
        <View style={[fixed.whole, { width: across }]}>
          {/* A figure that rolls can't be told where to stop growing, so what's round it says so. */}
          {!seat.count ? <Initials name={seat.name} size={size} /> : scale > LIMIT ? <BiselProvider textScale={LIMIT}>{figure}</BiselProvider> : figure}
        </View>,
      )}
      {seat.src !== undefined && (
        <Svg width={across} height={across} viewBox={`0 0 ${across} ${across}`} style={StyleSheet.absoluteFill}>
          <Defs><ClipPath id={id}>{shape({ fill: "#000000" })}</ClipPath></Defs>
          <G clipPath={`url(#${id})`}>
            <Picture href={addressOf(seat.src)} width={across} height={across} preserveAspectRatio="xMidYMid slice" />
          </G>
        </Svg>
      )}
    </>
  );
}

export type PersonProps = {
  name: string;
  src?: AvatarProps["src"];
  /** What they do. */
  role?: ReactNode;
  /** In the sheet: where they are, and what you'd do next, like a button that calls them. */
  details?: ReactNode;
  /** Only the picture, where the row is tight. The sheet still names them. */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const personWords = { details: say.details };

/** Who did it or whose it is, with the rest of them a tap away: nobody hovers on a phone, so it comes up from below. */
export function Person({ name, src, role, details, compact = false, style, testID }: PersonProps) {
  const t = useWords(personWords);
  const styles = useStyles();
  const { colors } = useTheme();
  const still = useStill();
  const scale = useTextScale();
  /** The sheet is only there from the first time it's asked for: a list may have forty of these. */
  const [sheet, setSheet] = useState<"open" | "closed" | null>(null);
  const across = useAcross("sm");
  const face = <Avatar name={name} src={src} size="sm" decorative />;
  // Half as round as its picture is tall, and no rounder: a name of three lines would lose its corners.
  const shape = [styles.person, { borderRadius: across / 2 }, style];
  const words = !compact && <Text numberOfLines={scale > 1.3 ? undefined : 1} style={styles.name}>{name}</Text>;
  // With nothing more to say there's nothing to open.
  if (!compact && !isThere(role) && !isThere(details)) return <View testID={testID} style={shape}>{face}{words}</View>;
  return (
    <>
      {/* It sinks, and that's all: a colour under a few words in a line would be a button. Asked to hold still it has nothing else to answer with. */}
      <Press testID={testID} aria-label={name} accessibilityHint={t.details} hitSlop={{ top: reach(across), bottom: reach(across), left: compact ? reach(across) : 6, right: compact ? reach(across) : 6 }} tint={still ? colors.line : undefined} onPress={() => setSheet("open")} style={shape}>
        {face}
        {words}
      </Press>
      {sheet && (
        <Sheet open={sheet === "open"} onClose={() => setSheet("closed")} title={name} hideTitle hideClose>
          <View style={styles.open}>
            <Avatar name={name} src={src} size="lg" decorative />
            <View style={styles.words}>
              <Text size="title" role="heading">{name}</Text>
              {isThere(role) && (wordsOf(role) === null ? role : <Text tone="ink2">{role}</Text>)}
              {isThere(details) && <View style={styles.details}>{wordsOf(details) === null ? details : <Text tone="ink3">{details}</Text>}</View>}
            </View>
          </View>
        </Sheet>
      )}
    </>
  );
}

const fixed = StyleSheet.create({
  row: { flexShrink: 0 },
  face: { position: "absolute", top: 0 },
  letters: { position: "absolute", top: 0, bottom: 0, start: 0, overflow: "hidden" },
  whole: { flex: 1, alignItems: "center", justifyContent: "center" },
  middle: { alignSelf: "center" },
});

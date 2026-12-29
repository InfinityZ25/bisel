"use client";

import { useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import Animated, { type CSSAnimationKeyframes } from "react-native-reanimated";

import { useTextScale } from "../icons/icon";
import { beam, LEAN, ROUND, sweep, WIDE } from "../lib/light";
import * as say from "../lib/say";
import { seeThrough } from "../lib/color";
import { useStill, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { Room } from "./room";
import { Swap } from "./swap";

export type SkeletonProps = Omit<ViewProps, "children"> & {
  /** Lines of text, the last one shorter. They grow with everyone's letters, as what they stand for will. */
  lines?: number;
};

const useStyles = makeStyles(({ colors, radius, scheme }) => ({
  // Counted from the left whichever way it reads: the light is one, and goes over the screen.
  piece: { backgroundColor: colors.surface3, borderRadius: radius.mark, overflow: "hidden", direction: "ltr" },
  light: { position: "absolute", top: 0, bottom: 0, left: 0, ...beam(seeThrough("#ffffff", scheme === "light" ? 0.65 : 0.05)) },
}));
const breathe: CSSAnimationKeyframes = { from: { opacity: 1 }, to: { opacity: 0.45 } };

/**
 * The shape of what's coming, for waits long enough to notice. Give it the size
 * of the real thing with `style`, so nothing jumps when that arrives. Left as it
 * is, it's a line of text as wide as its place.
 */
export function Skeleton({ lines, style, ...props }: SkeletonProps) {
  const scale = useTextScale();
  if (!lines) return <Piece {...props} style={[{ height: 16 * scale }, style]} />;
  return (
    <View {...props} aria-hidden style={[{ gap: 10 * scale }, style]}>
      {Array.from({ length: lines }, (_, index) => <Piece key={index} style={{ height: 12 * scale, width: index === lines - 1 && lines > 1 ? "62%" : `${96 - ((index * 7) % 15)}%` }} />)}
    </View>
  );
}

/**
 * One light passes over everything that's loading, as if it were all cut from
 * the same sheet. Each piece has its own strip of it, moved by the thread that
 * draws. All it has to know is where on the screen the piece stands, and how far
 * the light has got.
 */
function Piece({ style, onLayout, ...props }: Omit<ViewProps, "children">) {
  const styles = useStyles();
  const still = useStill();
  const { width, height } = useWindowDimensions();
  const place = useRef<ComponentRef<typeof View>>(null);
  const [stands, setStands] = useState<{ x: number; late: number } | null>(null);
  const measure = (event: LayoutChangeEvent) => {
    onLayout?.(event);
    if (!still) place.current?.measureInWindow((x, y) => setStands({ x: Math.round(x + (y - height / 2) * LEAN), late: Date.now() % ROUND }));
  };
  return (
    <Animated.View ref={place} aria-hidden {...props} onLayout={measure} style={[styles.piece, style, still && { animationName: breathe, animationDuration: 1000, animationDirection: "alternate", animationTimingFunction: "ease-in-out", animationIterationCount: "infinite" }]}>
      {stands && !still && (
        <View style={[fixed.sheet, { left: -stands.x }]}>
          <Animated.View style={[styles.light, { width: WIDE * width, animationName: sweep(width), animationDuration: ROUND, animationDelay: -stands.late, animationTimingFunction: "linear", animationIterationCount: "infinite" }]} />
        </View>
      )}
    </Animated.View>
  );
}

export type PlaceholderProps = {
  /** Whether what was being waited for is here. */
  ready: boolean;
  /** What stands in its place until then, made of Skeletons. */
  skeleton: ReactNode;
  /** What's said meanwhile to whoever can't see them: "Loading the crew". It's "Loading…" otherwise. */
  label?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  children?: ReactNode;
};

const placeholderWords = { loading: say.loading };

/**
 * Holds a skeleton until its content is ready, then turns one into the other. If
 * they aren't the same height, what's below moves over to fit instead of jumping.
 * Ready from the start, it's only the content.
 */
export function Placeholder({ ready, skeleton, label, style, testID, children }: PlaceholderProps) {
  const t = useWords(placeholderWords);
  const box = useRef<ComponentRef<typeof View>>(null);
  const [first] = useState(ready);
  /** How tall the content was when it had to be waited for again. */
  const [turned, setTurned] = useState<{ height?: number } | null>(null);
  if (first && !ready && !turned) setTurned({ height: (box.current as unknown as { offsetHeight?: number } | null)?.offsetHeight });
  const seen = useRef(children);
  if (ready) seen.current = children;
  // A skeleton can't be found by ear, so its place says what it's for.
  const waits = !ready && { role: "status" as const, "aria-busy": true, "aria-label": label ?? t.loading, ...(Platform.OS !== "web" && { accessible: true }) };
  return (
    <View ref={box} testID={testID} {...waits} style={style}>
      {first && !turned ? children : (
        <Room watch={ready ? "ready" : "waiting"} from={turned?.height}>
          <Swap id={ready ? "ready" : "waiting"} was={turned ? { id: "ready", children: seen.current } : undefined}>{ready ? children : skeleton}</Swap>
        </Room>
      )}
    </View>
  );
}

const fixed = StyleSheet.create({ sheet: { position: "absolute", top: 0, bottom: 0, width: 0 } });

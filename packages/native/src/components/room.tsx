"use client";

import { useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { needs } from "../lib/needs";
import { easeTo, springTo, type Spring } from "../lib/spring";
import { useStill, useTheme } from "../theme/provider";

export type RoomProps = {
  /** Which way it makes room. */
  axis?: "height" | "width";
  /** Closed, it takes no room at all. */
  open?: boolean;
  /** Whether it's only now arriving, or was there from the start. */
  arrives?: boolean;
  /** How large it was before it was a Room, for something that only becomes one as it changes. */
  from?: number;
  /** A new value says that what's inside has changed, and it goes from the old size to the new one. */
  watch?: string | number;
  /** It goes to any other size what's inside takes, without being told. A phone that was turned round isn't a change. */
  auto?: boolean;
  /** How it goes, both ways. Left out, it opens as the theme says and closes a little quicker. */
  pace?: Pick<Spring, "response" | "damping">;
  /** Once it has closed. */
  onClosed?: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** A point more than it measured, across: a fraction less and its last word would end in dots. */
const whole = (size: number, axis: "height" | "width") => (axis === "width" ? Math.ceil(size) + 1 : size);

/**
 * As large as what's in it, and when that opens, closes or changes it goes to
 * the new size while the rest moves over. What's inside is laid out at its full
 * size from the start, so its words don't wrap on the way.
 */
export function Room({ axis = "height", open = true, arrives = false, from, watch, auto = false, pace, onClosed, testID, style, children }: RoomProps) {
  const { motion } = useTheme();
  const still = useStill();
  const [last, setLast] = useState({ open, watch, moving: arrives || !open || from !== undefined });
  if (last.open !== open || last.watch !== watch) setLast({ open, watch, moving: true });
  const { moving } = last;
  const inside = useRef<ComponentRef<typeof View>>(null);
  /** What it last measured. In a test, where nothing's laid out, it's never known. */
  const [measured, setMeasured] = useState<number | null>(null);
  /*
   * Once it has been measured it's always held to a size, at rest too. What an
   * animation says of a view and what React says of it don't reach the screen in
   * the same frame, so letting go of it and taking hold again would show.
   */
  const size = useSharedValue(from ?? (open && !arrives ? UNKNOWN : 0));
  const shown = useSharedValue(open && !arrives ? 1 : 0);

  const known = useRef<{ size: number; across: number } | null>(null);
  /** Whether what's inside has become taller or shorter by itself, and not because there's more or less room beside it. */
  const changed = (next: number, across: number) => {
    const before = known.current;
    known.current = { size: next, across };
    return auto && before !== null && Math.abs(before.across - across) < 1 && Math.abs(before.size - next) >= 1;
  };
  const move = () => setLast((now) => (now.moving ? now : { ...now, moving: true }));

  const onLayout = (event: LayoutChangeEvent) => {
    const { [axis]: along, [axis === "width" ? "height" : "width"]: across } = event.nativeEvent.layout;
    const next = whole(along, axis);
    if (changed(next, across)) move();
    // At rest it only follows: a phone that was turned round isn't a change.
    else if (!moving) size.value = next;
    setMeasured(next);
  };
  // Drawn again by whoever holds it, it's asked before that's on the screen, or what has grown would be seen past its edge first.
  useLayoutEffect(() => {
    if (!auto) return;
    const now = inside.current as unknown as { offsetHeight?: number; offsetWidth?: number } | null;
    if (!now?.offsetHeight || !now.offsetWidth) return;
    const [along, across] = axis === "width" ? [now.offsetWidth, now.offsetHeight] : [now.offsetHeight, now.offsetWidth];
    if (changed(whole(along, axis), across)) move();
  });
  const rest = () => setLast((now) => ({ ...now, moving: false }));

  useLayoutEffect(() => {
    if (!moving) return;
    // Asked for before it's drawn, or there'd be a frame with nowhere to go.
    const now = inside.current as unknown as { offsetHeight?: number; offsetWidth?: number } | null;
    const asked = axis === "width" ? now?.offsetWidth : now?.offsetHeight;
    const to = !open ? 0 : asked === undefined ? measured : whole(asked, axis);
    if (to === null) return;
    const arrived = (there?: boolean) => {
      "worklet";
      if (!there) return;
      if (open) scheduleOnRN(rest);
      else if (onClosed) scheduleOnRN(onClosed);
    };
    shown.value = easeTo(open ? 1 : 0, open ? motion.enter : motion.leave);
    if (still || size.value === UNKNOWN) size.value = easeTo(to, 0, "linear", arrived);
    else if (open || pace) size.value = springTo(to, { ...(pace ?? motion.springs.glide), still }, arrived);
    else size.value = easeTo(to, motion.base, "out", arrived);
  }, [open, watch, moving, measured, still]);

  const box = useAnimatedStyle(() => ({ [axis]: size.value === UNKNOWN ? "auto" : size.value, opacity: shown.value }), needs([axis, size, shown]));
  const wide = axis === "width";
  return (
    // Clipped only on the way, so that a ring inside is never cut.
    <Animated.View testID={testID} style={[wide && styles.row, moving && styles.clip, style, box, !open && styles.away]} aria-hidden={!open || undefined}>
      <View ref={inside} onLayout={onLayout} style={wide ? (moving ? styles.aside : styles.words) : styles.own}>
        {children}
      </View>
    </Animated.View>
  );
}
const UNKNOWN = -1;

export type RevealProps = Pick<RoomProps, "auto" | "pace" | "testID" | "style" | "children"> & {
  open: boolean;
  /** For what may change while it's open: a new value, and it goes to the new height. */
  watch?: string | number;
};

/**
 * Something that opens in the middle of a page: the rest makes room for it, and
 * closes up after it. It can be turned round on its way. What's inside is only
 * there while it's open, so what someone writes in it is for you to keep. Open
 * from the start, it is simply there. For a panel with its own heading, use
 * Disclosure.
 */
export function Reveal({ open, ...room }: RevealProps) {
  const [state, setState] = useState({ there: open, arrives: false });
  if (open && !state.there) setState({ there: true, arrives: true });
  if (!state.there) return null;
  return <Room {...room} open={open} arrives={state.arrives} onClosed={() => setState({ there: false, arrives: true })} />;
}

export type AutoSizeProps = Pick<RoomProps, "testID" | "style" | "children">;

/**
 * As tall as what's in it, and when that changes it grows or shrinks to the new
 * height instead of jumping: a sheet between steps, a card whose list got
 * longer. A phone that's turned round isn't a change.
 */
export function AutoSize(props: AutoSizeProps) {
  return <Room auto {...props} />;
}

const styles = StyleSheet.create({
  // On the way what's in it isn't in its flow, and would give it no height, so it takes that of its row.
  row: { flexDirection: "row", alignItems: "center", alignSelf: "stretch", flexShrink: 1, minWidth: 0 },
  // As tall as it wants to be, whatever room there is yet.
  own: { flexShrink: 0 },
  words: { flexShrink: 1, minWidth: 0 },
  // And as wide.
  aside: { position: "absolute", top: 0, bottom: 0, start: 0, justifyContent: "center", ...(Platform.OS === "web" && ({ width: "max-content" } as unknown as ViewStyle)) },
  clip: { overflow: "hidden" },
  away: { pointerEvents: "none" },
});

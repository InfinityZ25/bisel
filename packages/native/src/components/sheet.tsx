"use client";

import { useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Platform, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import { GestureDetector, useNativeGesture, usePanGesture, type PanGestureActiveEvent } from "react-native-gesture-handler";
import Animated, { scrollTo, useAnimatedRef, useAnimatedStyle, useDerivedValue, useSharedValue, type AnimatedRef, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { X } from "../icons";
import { useStanding } from "../lib/bottom";
import { ListContext, useInSight, type Scroller } from "../lib/bring";
import { useEdges, useKeyboard } from "../lib/keyboard";
import { Layer, useLayer } from "../lib/layer";
import { needs, needsOnWeb } from "../lib/needs";
import { useSteady } from "../lib/own";
import { between, project, rubberband, speedOf, unrubberband } from "../lib/physics";
import { Press } from "../lib/press";
import * as say from "../lib/say";
import { easeTo, springTo } from "../lib/spring";
import { useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { IconButton } from "./button";
import { Shade, useKept } from "./dialog";
import { Text } from "./text";

const web = Platform.OS === "web";
/** How much it gives when it's pulled past its height, and pushed down when it can't be sent away. */
const [OVER, UNDER] = [48, 160];
/** What it leaves of the app above it, so that it's plain that it lies on something. */
const ABOVE = 20;
/** Its surface goes on below the screen, so that pulling it up never shows a gap. */
const SKIRT = 320;

export type SheetProps = {
  open: boolean;
  onClose: () => void;
  /** Android's back, a browser's Escape and a screen reader's own way out, for one with more than one page in it. Left out, they close it. */
  onBack?: () => void;
  title: string;
  description?: string;
  /** Without a title to be seen: it's still what a screen reader calls it. */
  hideTitle?: boolean;
  /** The heights it rests at, as shares of the tallest, lowest first, like [0.5, 1]. It opens at the first. Without them it's as tall as what's in it. */
  detents?: readonly number[];
  /** Whether it can be thrown down, or a press outside closes it. Leave it off where something was typed. */
  dismissible?: boolean;
  /** While work runs nothing closes it. */
  busy?: boolean;
  /** At the bottom, always in view. The main one goes last. */
  actions?: ReactNode;
  /** Without a cross. It can still be thrown down, and there's the back button. */
  hideClose?: boolean;
  /** What's in it goes from edge to edge, for rows with room of their own. */
  flush?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

const useStyles = makeStyles(({ colors, edges, radius }) => ({
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.dialog, borderTopRightRadius: radius.dialog, boxShadow: edges.floating.boxShadow, flexShrink: 1 },
  skirt: { position: "absolute", left: 0, right: 0, top: "100%", height: SKIRT, backgroundColor: colors.surface },
  line: { position: "absolute", left: 0, right: 0, bottom: 0, height: 1, backgroundColor: colors.line },
  grabber: { width: 36, height: 4, borderRadius: 999, backgroundColor: colors.lineStrong },
  foot: { borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.surface, flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 8, paddingHorizontal: 20, paddingTop: 14 },
}));

const sheetWords = { changeHeight: say.changeHeight, close: say.close };

/**
 * Comes up from the bottom edge, for what a menu, a popover or a side panel is
 * on a larger screen. It follows the finger from the first point, by its top or
 * by whatever's in it once there's nothing above that to scroll to. Let go, it
 * goes where it was heading, and thrown down it's gone. A screen of its own,
 * with an address, is the navigator's: `presentation: "formSheet"`.
 */
export function Sheet(props: SheetProps) {
  const layer = useLayer(props.open);
  return (
    <Layer layer={layer} label={props.title} onBack={() => !props.busy && (props.onBack ?? props.onClose)()}>
      <Risen {...props} gone={layer.gone} />
    </Layer>
  );
}

type Drag = {
  /** How much of it shows, in points. The one thing that moves. */
  shown: SharedValue<number>;
  stops: SharedValue<number[]>;
  /** What's in it, and how far down that has been scrolled. */
  list: AnimatedRef<Animated.ScrollView>;
  scrolled: SharedValue<number>;
  /** Where what's in it begins, from its top. */
  body: SharedValue<number>;
  held: SharedValue<boolean>;
  testID?: string;
  dismissible: boolean;
  still: boolean;
  onAway: () => void;
  onRest: (stop: number) => void;
};

function useDrag({ shown, stops, list, scrolled, body, held, testID, dismissible, still, onAway, onRest }: Drag) {
  /** Whose the finger is: nobody's yet, the sheet's or the list's. */
  const whose = useSharedValue<"asks" | "sheet" | "list">("asks");
  const inBody = useSharedValue(false);
  const start = useSharedValue(0);
  /** Where on the screen the finger came down. */
  const began = useSharedValue(0);
  const base = useSharedValue(0);
  const moved = useSharedValue(0);
  const stood = useSharedValue(0);
  const native = useNativeGesture(useMemo(() => ({}), []));
  const config = useMemo(
    () => ({
      testID,
      // Up and down is the sheet's, and what's across is for whatever is in it.
      activeOffsetY: [-6, 6] as [number, number],
      failOffsetX: [-24, 24] as [number, number],
      simultaneousWith: native,
      onBegin: (event: { y: number; absoluteY: number }) => {
        "worklet";
        began.value = event.absoluteY;
        inBody.value = event.y > body.value;
        whose.value = "asks";
      },
      onActivate: (event: PanGestureActiveEvent) => {
        "worklet";
        // A gesture counts its way from where it was sure, so at this moment that's still nothing, whichever way it went.
        const down = event.absoluteY > began.value;
        const high = stops.value[stops.value.length - 1]!;
        // Below its full height there's nothing to scroll yet, and a finger anywhere moves it.
        const free = !inBody.value || shown.value < high - 1 || (down && scrolled.value <= 0.5 && dismissible);
        whose.value = free ? "sheet" : "list";
        if (!free) return;
        held.value = true;
        stood.value = scrolled.value;
        // What it took to be sure isn't part of the way.
        start.value = event.translationY;
        // Past its height it's drawn less far than the hand has gone.
        base.value = shown.value > high ? high + unrubberband(shown.value - high, OVER) : shown.value;
      },
      onUpdate: (event: PanGestureActiveEvent) => {
        "worklet";
        if (whose.value !== "sheet") return;
        moved.value = Date.now();
        // While the sheet has the finger, what's in it stays where it was.
        if (inBody.value) scrollTo(list, 0, stood.value, false);
        const raw = base.value - (event.translationY - start.value);
        const [low, high] = [dismissible ? 0 : stops.value[0]!, stops.value[stops.value.length - 1]!];
        shown.value = Math.max(0, raw > high ? high + rubberband(raw - high, OVER) : raw < low ? low - rubberband(low - raw, UNDER) : raw);
      },
      onDeactivate: (event: PanGestureActiveEvent & { canceled?: boolean }) => {
        "worklet";
        if (whose.value !== "sheet") return;
        held.value = false;
        const velocity = event.canceled ? 0 : -speedOf(event.velocityY, moved.value);
        const landing = shown.value + project(velocity);
        if (dismissible && landing < stops.value[0]! / 2) {
          // The last few points of a spring take as long as the rest, and the app is waiting.
          shown.value = springTo(0, { response: 0.26, velocity, precision: 6, still }, (there) => {
            "worklet";
            if (there) scheduleOnRN(onAway);
          });
          return;
        }
        let nearest = 0;
        for (let index = 1; index < stops.value.length; index++) if (Math.abs(stops.value[index]! - landing) < Math.abs(stops.value[nearest]! - landing)) nearest = index;
        shown.value = springTo(stops.value[nearest]!, { response: 0.34, damping: Math.abs(velocity) > 500 ? 0.86 : 1, velocity, still });
        scheduleOnRN(onRest, nearest);
      },
    }),
    [native, shown, stops, list, scrolled, body, held, testID, dismissible, still, onAway, onRest, whose, inBody, start, began, base, moved, stood],
  );
  return { pan: usePanGesture(config), native };
}

function Risen({ open, gone, ...asked }: SheetProps & { gone: () => void }) {
  const { title, description, hideTitle = false, detents, dismissible = true, busy = false, hideClose = false, flush = false, actions, onClose, onBack = onClose, testID, style, children } = useKept(open, asked);
  const t = useWords(sheetWords);
  const styles = useStyles();
  const { motion } = useTheme();
  const still = useStill();
  const edge = useEdges();
  const keyboard = useKeyboard();
  /** How tall its foot is, for a toast to stand over it. */
  const [stands, setStands] = useState(0);
  useStanding(open && actions !== undefined ? stands : 0, { lifted: true });
  const window = useWindowDimensions();
  const most = window.height - edge.top - ABOVE;
  /** Half-way up it's as tall as ever, and the rest is below the edge. */
  const [at, setAt] = useState(0);
  const last = (detents?.length ?? 1) - 1;

  const shown = useSharedValue(0);
  const tall = useSharedValue(0);
  const stops = useSharedValue<number[]>([1]);
  /** The same two, to be read out here. What's written to a shared value isn't there to be read in the next line: on a phone it's still on its way to the other thread. */
  const heights = useRef<{ tall: number; stops: number[] }>({ tall: 0, stops: [] });
  const list = useAnimatedRef<Animated.ScrollView>();
  const typing = useInSight(list as unknown as RefObject<Scroller | null>);
  /** In a browser a finger on what can be scrolled is the list's, whether or not there's more of it. So with no more, it isn't one. */
  const [more, setMore] = useState(!web);
  const sizes = useRef({ list: 0, inside: 0 });
  const measured = (part: Partial<typeof sizes.current>) => {
    Object.assign(sizes.current, part);
    if (web) setMore(sizes.current.inside > sizes.current.list + 1);
  };
  const scrolled = useSharedValue(0);
  const body = useSharedValue(0);
  const held = useSharedValue(false);
  /** For whoever asked for less motion it's there at once, and fades. */
  const seen = useSharedValue(still ? 0 : 1);
  const arrived = useRef(false);

  /** It has gone by itself, and there's nothing left to be seen to go. */
  const away = useRef(false);
  const goTo = (stop: number) => {
    away.current = false;
    setAt(stop);
    shown.value = springTo(heights.current.stops[stop] ?? heights.current.tall, { ...motion.springs.rise, still });
  };
  const onAway = useSteady(() => {
    away.current = true;
    onClose();
    // Whoever holds it open may have kept it so.
    setTimeout(() => openNow.current && goTo(0), 60);
  });
  const openNow = useRef(open);
  openNow.current = open;
  const { pan, native } = useDrag({ shown, stops, list, scrolled, body, held, testID, dismissible: dismissible && !busy, still, onAway, onRest: setAt });

  const onLayout = (event: LayoutChangeEvent) => {
    const { height } = event.nativeEvent.layout;
    const before = heights.current.tall;
    heights.current = { tall: height, stops: detents ? detents.map((share) => height * share) : [height] };
    tall.value = height;
    stops.value = heights.current.stops;
    if (!openNow.current) return;
    if (!arrived.current) {
      arrived.current = true;
      if (still) seen.value = easeTo(1, motion.enter);
      goTo(0);
      // It has grown or shrunk where it stands, and its foot stays on the edge.
    } else if (!held.value && before !== height) shown.value = heights.current.stops[at] ?? height;
  };
  useLayoutEffect(() => {
    if (open) {
      // Asked for again on its way down, it turns round from there.
      if (arrived.current) {
        seen.value = easeTo(1, motion.enter);
        goTo(0);
      }
      return;
    }
    const after = (there?: boolean) => {
      "worklet";
      if (there) scheduleOnRN(gone);
    };
    if (away.current) gone();
    else if (still) seen.value = easeTo(0, motion.leave, "out", after);
    else shown.value = easeTo(0, motion.drawer, "drawer", after);
  }, [open]);

  const room = useAnimatedStyle(() => ({ height: keyboard.value }), needs([keyboard]));
  const moved = useAnimatedStyle(() => {
    // Not measured yet, it waits below the edge.
    const height = tall.value || window.height;
    return { transform: [{ translateY: height - shown.value }] };
  }, needs([tall, shown, window.height]));
  /** What's in it goes under its title, and then there's a line between the two. */
  const line = useAnimatedStyle(() => ({ opacity: between(scrolled.value / 12, 0, 1) }), needs([scrolled]));
  const fade = useAnimatedStyle(() => ({ opacity: seen.value }), needs([seen]));
  // The app darkens by as much of the sheet as shows.
  const dim = useDerivedValue(() => between(shown.value / (stops.value[0] || 1), 0, 1) * seen.value, needsOnWeb([shown, stops, seen]));
  /** At half its height what's at its foot would be out of sight, so it's held up by as much. */
  const foot = useAnimatedStyle(() => ({ transform: [{ translateY: -Math.max(0, tall.value - Math.max(shown.value, stops.value[0] ?? 0)) }] }), needs([tall, shown, stops]));
  // Asked out here: named in there, all of what they are would be sent to the other thread.
  const under = actions === undefined ? 0 : 14;
  const low = useAnimatedStyle(() => ({ paddingBottom: Math.max(edge.bottom - keyboard.value, 0) + under }), needs([edge.bottom, keyboard, under]));

  return (
    <>
      <Shade shown={dim} onPress={dismissible && !busy ? onClose : undefined} />
      <View style={[fixed.ground, { paddingTop: edge.top + ABOVE, paddingLeft: edge.left, paddingRight: edge.right }]}>
        <Animated.View style={[fixed.whole, detents && { height: most }, fade]}>
          <GestureDetector gesture={pan}>
            <Animated.View {...typing} {...(!web && { role: "dialog", "aria-label": title, "aria-modal": true })} onAccessibilityEscape={() => !busy && onBack()} testID={testID} onLayout={onLayout} style={[styles.sheet, detents && fixed.fills, style, moved]}>
              <View style={styles.skirt} />
              <View onLayout={(event) => (body.value = event.nativeEvent.layout.height)}>
                <Press
                  aria-label={t.changeHeight}
                  disabled={last === 0}
                  aria-hidden={last === 0}
                  accessible={last > 0}
                  onPress={() => goTo(at === last ? 0 : at + 1)}
                  ringInside
                  sinks={false}
                  hitSlop={{ top: 12, bottom: 12 }}
                  style={fixed.handle}
                >
                  <View style={styles.grabber} />
                </Press>
                {!(hideTitle && hideClose) && (
                  <View style={[fixed.head, flush && fixed.over]}>
                    <View style={fixed.titles}>
                      {!hideTitle && <Text size="title" role="heading">{title}</Text>}
                      {!hideTitle && description !== undefined && <Text tone="ink2">{description}</Text>}
                    </View>
                    {!hideClose && <IconButton size="sm" icon={X} label={t.close} disabled={busy} onPress={onClose} style={fixed.close} />}
                  </View>
                )}
                <Animated.View style={[styles.line, line]} />
              </View>
              <GestureDetector gesture={native}>
                <Animated.ScrollView
                  ref={list}
                  // Only asked for as the next finger comes down, so there's no hurry, and an app's tests needn't have the worklets plugin.
                  onScroll={(event) => (scrolled.value = event.nativeEvent.contentOffset.y)}
                  scrollEventThrottle={32}
                  // Below its full height a finger on it moves the sheet.
                  scrollEnabled={at === last && more}
                  onLayout={(event) => measured({ list: event.nativeEvent.layout.height })}
                  onContentSizeChange={(_, inside) => measured({ inside })}
                  bounces={false}
                  overScrollMode="never"
                  keyboardShouldPersistTaps="handled"
                  automaticallyAdjustKeyboardInsets={false}
                  contentContainerStyle={[flush ? fixed.flush : fixed.body, hideTitle && hideClose && fixed.first]}
                  style={detents ? fixed.fills : fixed.scroll}
                >
                  <ListContext value={list as unknown as RefObject<Scroller | null>}>{children}</ListContext>
                </Animated.ScrollView>
              </GestureDetector>
              {actions !== undefined ? <Animated.View onLayout={(event) => setStands(event.nativeEvent.layout.height)} style={[styles.foot, low, foot]}>{actions}</Animated.View> : <Animated.View style={low} />}
            </Animated.View>
          </GestureDetector>
        </Animated.View>
        {/* It stands on the keyboard. */}
        <Animated.View style={room} />
      </View>
    </>
  );
}

const fixed = StyleSheet.create({
  ground: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "flex-end", pointerEvents: "box-none" },
  // On a tablet it's no wider than what can be read.
  whole: { width: "100%", maxWidth: 560, flexShrink: 1, justifyContent: "flex-end" },
  fills: { flexGrow: 1, flexShrink: 1 },
  handle: { alignSelf: "center", alignItems: "center", justifyContent: "flex-end", width: 96, height: 20 },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 16 },
  // What it holds has room of its own over it.
  over: { paddingBottom: 8 },
  titles: { flex: 1, minWidth: 0, gap: 4 },
  close: { marginTop: -10, marginEnd: -12 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { paddingHorizontal: 20, paddingBottom: 20 },
  flush: { paddingBottom: 8 },
  first: { paddingTop: 12 },
});

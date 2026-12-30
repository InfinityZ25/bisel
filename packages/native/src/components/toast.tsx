"use client";

import { isValidElement, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { AccessibilityInfo, AppState, Platform, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, type PanGestureActiveEvent } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Check, CircleAlert, Info, TriangleAlert, X } from "../icons";
import { useTextScale } from "../icons/icon";
import { announce } from "../lib/announce";
import { useStands } from "../lib/bottom";
import { feel } from "../lib/feel";
import { touch } from "../lib/haptics";
import { Portal } from "../lib/host";
import { useEdges, useKeyboard } from "../lib/keyboard";
import { isThere } from "../lib/names";
import { needs } from "../lib/needs";
import { useSteady } from "../lib/own";
import { project, rubberband, speedOf, unrubberband } from "../lib/physics";
import { Press } from "../lib/press";
import * as say from "../lib/say";
import { easeTo, springTo } from "../lib/spring";
import { dissolve } from "../theme/edges";
import { useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import type { Colors } from "../theme/theme";
import { text } from "../theme/tokens";

import { Spinner } from "./spinner";
import { Swap } from "./swap";
import { Text } from "./text";

export type ToastTone = "neutral" | "good" | "warn" | "bad" | "loading";
export type ToastOptions = {
  /** How it went. Good, warn and bad are also told to the hand. */
  tone?: ToastTone;
  /** A second line. */
  description?: ReactNode;
  /** One thing to do about it, like undoing it. */
  action?: { label: string; onSelect: () => void };
  /** How long it stays, in milliseconds. Infinity keeps it until it's dismissed. */
  duration?: number;
};
type Item = ToastOptions & {
  id: number;
  message: ReactNode;
  /** Goes up each time it says something else. */
  turn: number;
  /** "thrown" by a hand, which takes it away itself. */
  leaving?: "timed" | "thrown";
  /** What has to outlive its picture, which is drawn again in another layer as a sheet opens or closes. */
  own: { /** How long it has been read for. */ spent: number; said: boolean; came: boolean };
};

/** A bundler puts the answer in its place, and takes out what's only for development. */
declare const process: { env: { NODE_ENV?: string } };

const SHOWN = 3;
/** How long one that's sent away takes to be gone. */
const EXIT = 200;
/** How much of each one shows behind the one in front, and the space between them once they're spread out. */
const PEEK = 9;
const GAP = 8;
/** How much it gives when it's pulled up, which is no way out. */
const UP = 40;
/** Where the words fade out while it's still growing to fit them. */
const FADE = 10;
/** The least it stands from the edge, and from whatever stands there. */
const [FLOOR, OVER] = [16, 12];
/** Its own measures: the room round the words, the icon, the cross, and as wide as it gets. */
const [SIDE, PAD, MARK, CROSS, WIDEST] = [14, 12, 16, 36, 416];

let items: readonly Item[] = [];
let next = 1;
const empty: readonly Item[] = [];
const listeners = new Set<() => void>();
const publish = (changed: readonly Item[]) => {
  items = changed;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function dismiss(id?: number) {
  const going = (item: Item) => id === undefined || item.id === id;
  if (!items.some((item) => going(item) && !item.leaving)) return;
  publish(items.map((item) => (going(item) ? { ...item, leaving: item.leaving ?? "timed" } : item)));
  setTimeout(() => publish(items.filter((item) => !(item.leaving === "timed" && going(item)))), EXIT);
}
const letFly = (id: number) => publish(items.map((item) => (item.id === id ? { ...item, leaving: "thrown" } : item)));
const remove = (id: number) => publish(items.filter((item) => item.id !== id));

/** Said into an empty room, it would only seem not to work. */
let warned = false;
let rooms = 0;
function lonely() {
  if (warned) return;
  warned = true;
  setTimeout(() => {
    if (!rooms) console.warn("Bisel: toast() was called and there's no <Toaster /> to show it. Put one inside of your BiselProvider, once.");
    if (rooms > 1) console.warn("Bisel: there's more than one <Toaster />, and each shows every toast. Keep the one beside your app.");
  }, 1500);
}

function add(message: ReactNode, options: ToastOptions = {}): number {
  if (process.env.NODE_ENV === "development") lonely();
  const id = next++;
  publish([...items, { id, message, turn: 0, own: { spent: 0, said: false, came: false }, ...options }]);
  return id;
}

/** Says that something happened. Call it from anywhere, a component or not; one <Toaster /> in the app shows it. Gives back what to call it by afterwards. */
export const toast = /* @__PURE__ */ Object.assign(add, {
  good: (message: ReactNode, options?: ToastOptions) => add(message, { tone: "good", ...options }),
  warn: (message: ReactNode, options?: ToastOptions) => add(message, { tone: "warn", ...options }),
  bad: (message: ReactNode, options?: ToastOptions) => add(message, { tone: "bad", ...options }),
  /** Takes one away, or all of them. */
  dismiss: (id?: number) => dismiss(id),
  /** Changes one that's showing, in place. */
  update(id: number, message: ReactNode, options: ToastOptions = {}) {
    publish(items.map((item) => (item.id === id ? { ...item, action: undefined, description: undefined, duration: undefined, ...options, message, turn: item.turn + 1, own: { ...item.own, spent: 0, said: false } } : item)));
  },
  /** One toast for work that takes a moment: waiting, then how it went. Gives back the same promise. */
  promise<T>(work: Promise<T>, says: { loading: ReactNode; good: ReactNode | ((value: T) => ReactNode); bad: ReactNode | ((error: unknown) => ReactNode) }): Promise<T> {
    const id = add(says.loading, { tone: "loading", duration: Number.POSITIVE_INFINITY });
    work.then(
      (value) => toast.update(id, typeof says.good === "function" ? says.good(value) : says.good, { tone: "good" }),
      (error) => toast.update(id, typeof says.bad === "function" ? says.bad(error) : says.bad, { tone: "bad" }),
    );
    return work;
  },
});

/** What's in it to be read, for whoever hears it. */
function spokenIn(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(spokenIn).join("");
  return isValidElement<{ children?: ReactNode }>(node) ? spokenIn(node.props.children) : "";
}
const saidBy = ({ message, description }: Item) => [message, description].map(spokenIn).filter(Boolean).join(". ");

/**
 * How long it stays. Longer words and something to press both ask for more. An
 * Android knows how much longer its owner needs, and says. An iPhone only says
 * that it's being read aloud: then what can be pressed waits for that.
 */
function useStay({ duration, action, description, tone }: Item): number {
  const asked = duration ?? (action || description ? 7000 : tone === "bad" ? 6000 : 4000);
  const waits = Boolean(action);
  const [longer, setLonger] = useState(0);
  useEffect(() => {
    if (Platform.OS === "web" || !Number.isFinite(asked)) return;
    let here = true;
    const hear = (ms: number) => here && setLonger(ms);
    if (Platform.OS === "android") AccessibilityInfo.getRecommendedTimeoutMillis(asked).then(hear, () => {});
    else AccessibilityInfo.isScreenReaderEnabled().then((aloud) => hear(!aloud ? 0 : waits ? Infinity : 1.5 * asked), () => {});
    return () => void (here = false);
  }, [asked, waits]);
  return Math.max(asked, longer);
}

const marks = {
  neutral: [Info, "inverseInk2", 1.75],
  good: [Check, "inverseGood", 2.25],
  warn: [TriangleAlert, "inverseWarn", 1.75],
  bad: [CircleAlert, "inverseBad", 1.75],
  loading: [null, "inverseInk2", 1.75],
} as const satisfies Record<ToastTone, readonly [typeof Info | null, keyof Colors, number]>;
const felt = { neutral: null, loading: null, good: "good", warn: "warn", bad: "bad" } as const;

const useStyles = makeStyles(({ colors, edges, radius }) => ({
  // Printed, and dark by day: a line of its own, or a stack of them would be one dark shape.
  face: { ...StyleSheet.absoluteFill, backgroundColor: colors.inverse, borderWidth: 1, borderColor: colors.inverseLine, borderRadius: radius.card, boxShadow: edges.floating.boxShadow },
  clip: { ...StyleSheet.absoluteFill, borderRadius: radius.card, overflow: "hidden" },
  // Those behind take some of the page's colour.
  far: { ...StyleSheet.absoluteFill, backgroundColor: colors.canvas, pointerEvents: "none" },
  words: { color: colors.inverseInk },
  more: { color: colors.inverseInk2 },
  action: { borderWidth: 1, borderColor: colors.inverseLine, borderRadius: radius.control },
  end: { position: "absolute", top: 0, bottom: 0, end: 0, width: FADE, pointerEvents: "none" },
}));

type Size = { width: number; height: number };
/** Where one stands: behind the newest, or one over another when they're spread out. */
type Place = Size & { y: number; scale: number; depth: number; behind: boolean; out: boolean };

function arrange(sizes: readonly Size[], spread: boolean): Place[] {
  let over = 0;
  return sizes.map((own, index) => {
    const { width, height } = spread ? own : sizes[0]!;
    const depth = spread ? 0 : Math.min(index, SHOWN - 1);
    const scale = 1 - depth * 0.05;
    // It's drawn smaller round its middle, and it's by its top that it shows.
    const place = { width, height, scale, depth, y: spread ? -over : -(depth * PEEK + (height * (1 - scale)) / 2), behind: !spread && index > 0, out: index >= SHOWN };
    if (index < SHOWN) over += own.height + GAP;
    return place;
  });
}

type Hand = { item: Item; size: SharedValue<Size>; still: boolean; onHold: (held: boolean) => void };

/**
 * Sending one away by hand: sideways, or down. It follows the finger, and what
 * decides is where the throw was heading, not how far it got.
 */
function useThrow({ item: { id }, size, still, onHold }: Hand) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const along = useSharedValue<"x" | "y">("x");
  const from = useSharedValue(0);
  const moved = useSharedValue(0);
  const held = useSteady(onHold);
  const pan = usePanGesture(
    useMemo(() => {
      const gone = () => {
        "worklet";
        scheduleOnRN(remove, id);
      };
      return {
        testID: `toast-${id}`,
        minDistance: 5,
        onActivate: ({ translationX, translationY }: PanGestureActiveEvent) => {
          "worklet";
          const across = Math.abs(translationX) > Math.abs(translationY);
          along.value = across ? "x" : "y";
          // Caught on its way back it's taken from there. Pulled up, it's drawn less far than the hand has gone.
          from.value = across ? x.value - translationX : (y.value < 0 ? unrubberband(y.value, UP) : y.value) - translationY;
          scheduleOnRN(held, true);
        },
        onUpdate: ({ translationX, translationY }: PanGestureActiveEvent) => {
          "worklet";
          moved.value = Date.now();
          if (along.value === "x") x.value = from.value + translationX;
          else {
            const to = from.value + translationY;
            y.value = to < 0 ? rubberband(to, UP) : to;
          }
        },
        onDeactivate: ({ velocityX, velocityY, canceled }: PanGestureActiveEvent & { canceled?: boolean }) => {
          "worklet";
          const across = along.value === "x";
          const [spring, other] = across ? [x, y] : [y, x];
          const velocity = canceled ? 0 : speedOf(across ? velocityX : velocityY, moved.value);
          const landing = spring.value + project(velocity);
          const { width, height } = size.value;
          const goes = !canceled && (across ? Math.abs(landing) > width * 0.5 : landing > height * 0.8);
          scheduleOnRN(held, false);
          other.value = springTo(0, { response: 0.34, still });
          if (!goes) return void (spring.value = springTo(0, { response: 0.34, damping: 0.86, velocity, still }));
          feel("tap");
          scheduleOnRN(letFly, id);
          // By the last few points of a spring it's long out of sight.
          spring.value = springTo(across ? Math.sign(landing) * width * 1.2 : height * 2, { response: 0.3, velocity, precision: 6, still }, gone);
        },
      };
    }, [id, still, held, x, y, along, from, moved, size]),
  );
  const style = useAnimatedStyle(() => {
    const { width, height } = size.value;
    return { opacity: width ? Math.max(0, 1 - Math.max(Math.abs(x.value) / (width * 0.9), y.value / (height * 1.6))) : 1, transform: [{ translateX: x.value }, { translateY: y.value }] };
  }, needs([x, y, size]));
  return { pan, style };
}

const cardWords = { close: say.close };

type CardProps = {
  item: Item;
  /** Where it belongs. Not there until it has been measured, or once it's leaving. */
  place?: Place;
  /** How wide it may be. */
  most: number;
  several: boolean;
  spread: boolean;
  /** Its time stands still. */
  paused: boolean;
  onSize: (id: number, size: Size) => void;
  onHold: (held: boolean) => void;
  onSpread: () => void;
};

function ToastCard({ item, place, most, several, spread, paused, onSize, onHold, onSpread }: CardProps) {
  const t = useWords(cardWords);
  const styles = useStyles();
  const { colors, motion } = useTheme();
  const still = useStill();
  const grown = useTextScale();
  const { id, own, leaving, action, tone = "neutral" } = item;

  const stay = useStay(item);
  useEffect(() => {
    if (paused || leaving || !Number.isFinite(stay)) return;
    const started = Date.now();
    const timer = setTimeout(() => dismiss(id), Math.max(own.spent ? 1000 : 0, stay - own.spent));
    return () => {
      clearTimeout(timer);
      own.spent += Date.now() - started;
    };
  }, [paused, leaving, stay, id, own]);

  /* How large it is comes from its words, laid out by themselves at the width they could have. So it can be drawn at any size on its way there, and they never wrap again. */
  const [words, setWords] = useState<Size | null>(null);
  const [button, setButton] = useState<Size | null>(null);
  const line = text.small.lineHeight * grown;
  const mark = MARK * grown;
  const before = SIDE + mark + 10;
  const beside = button ? 14 + button.width : 0;
  const after = 4 + CROSS + 2;
  // With no room left beside the words, what's to be pressed goes under them.
  const under = Boolean(action) && most - before - beside - after < 96 * grown;
  const room = most - before - after - (under ? 0 : beside);
  const known = words !== null && (!action || button !== null);
  const width = known ? Math.min(most, Math.max(Math.ceil(before + words.width + after) + 1, under ? button!.width + 2 * PAD : 0) + (under ? 0 : beside)) : 0;
  const height = known ? Math.max(line, words.height) + 2 * PAD + (action && under ? button!.height + 4 : 0) : 0;
  useLayoutEffect(() => {
    if (known) onSize(id, { width, height });
  }, [known, id, width, height, onSize]);
  const measured = (set: typeof setWords) => ({ nativeEvent: { layout } }: LayoutChangeEvent) => set((now) => (now && now.width === layout.width && now.height === layout.height ? now : { width: layout.width, height: layout.height }));

  const size = useSharedValue<Size>({ width: 0, height: 0 });
  const wide = useSharedValue(0);
  const tall = useSharedValue(0);
  const y = useSharedValue(0);
  const scale = useSharedValue(1);
  const depth = useSharedValue(0);
  /** How much of it is there, and how much of what it says. */
  const seen = useSharedValue(0);
  const read = useSharedValue(1);
  /** Whether it has a place of its own already, or only now gets one. */
  const settled = useRef(false);
  const last = useRef(0);
  useLayoutEffect(() => {
    if (!place) return;
    const first = !settled.current;
    settled.current = true;
    last.current = place.y;
    const spring = { ...motion.springs.slow, still: still || first };
    size.value = { width: place.width, height: place.height };
    wide.value = springTo(place.width, { ...motion.springs.rise, still: spring.still });
    tall.value = springTo(place.height, { ...motion.springs.rise, still: spring.still });
    scale.value = springTo(place.scale, { ...spring, precision: 0.001 });
    depth.value = springTo(place.depth, { ...spring, precision: 0.01 });
    seen.value = easeTo(place.out ? 0 : 1, own.came && first ? 0 : motion.enter);
    read.value = easeTo(place.behind ? 0 : 1, first ? 0 : place.behind ? motion.leave : motion.enter);
    // It comes up from the edge. Drawn again in another layer it's simply there: nobody has to be told twice.
    if (first && !own.came && !still) y.value = place.y + place.height + 16;
    y.value = springTo(place.y, { ...motion.springs.slow, still: still || (first && own.came) });
    own.came = true;
  }, [place?.y, place?.width, place?.height, place?.scale, place?.depth, place?.behind, place?.out]);
  useLayoutEffect(() => {
    if (leaving !== "timed") return;
    seen.value = easeTo(0, motion.press);
    if (!still) y.value = easeTo(last.current + 16, motion.enter);
  }, [leaving]);

  const stands = useAnimatedStyle(() => ({ width: wide.value, height: tall.value, opacity: seen.value, transform: [{ translateY: y.value }, { scale: scale.value }] }), needs([wide, tall, seen, y, scale]));
  const far = useAnimatedStyle(() => ({ opacity: 0.13 * depth.value }), needs([depth]));
  const says = useAnimatedStyle(() => ({ opacity: read.value }), needs([read]));
  const { pan, style: hand } = useThrow({ item, size, still, onHold });

  const [Mark, ink, stroke] = marks[tone];
  const behind = place?.behind ?? false;
  const off = Boolean(leaving) || (place?.out ?? false);
  const close = () => dismiss(id);
  return (
    <View style={fixed.lane}>
      <Animated.View testID={`toast-${id}-place`} aria-hidden={off || behind || undefined} onAccessibilityEscape={close} style={[off && fixed.away, stands]}>
        <GestureDetector gesture={pan}>
          <Animated.View testID={`toast-${id}-hand`} style={[StyleSheet.absoluteFill, hand]}>
            <View style={styles.face} />
            <View style={styles.clip}>
              <Animated.View style={[styles.far, far]} />
              {/* The whole of it is what's touched, under what can be pressed: it says what's said, and it spreads the others. */}
              <Press
                role={web ? "group" : "alert"}
                aria-label={saidBy(item)}
                aria-expanded={several ? spread : undefined}
                sinks={false}
                ringInside
                onPress={several ? onSpread : undefined}
                {...(web && !several && { tabIndex: -1 })}
                style={[StyleSheet.absoluteFill, fixed.still]}
              />
              <Animated.View style={[StyleSheet.absoluteFill, behind ? fixed.away : fixed.through, says]}>
                <View aria-hidden style={[fixed.mark, { width: mark, height: line }]}>
                  <Swap id={tone}>{Mark ? <Mark size={MARK} color={colors[ink]} strokeWidth={stroke} /> : <Spinner size={MARK} color={colors[ink]} />}</Swap>
                </View>
                <View aria-hidden style={[fixed.words, { start: before, end: after - FADE + (under ? 0 : beside) }]}>
                  <View style={[fixed.room, { width: room }]}>
                    <View onLayout={measured(setWords)} style={fixed.own}>
                      <Swap id={item.turn}>
                        <Text size="small" weight="medium" style={styles.words}>{item.message}</Text>
                        {isThere(item.description) && <Text size="small" style={styles.more}>{item.description}</Text>}
                      </Swap>
                    </View>
                  </View>
                  <View style={[styles.end, dissolve(colors.inverse, 270)]} />
                </View>
                {action && (
                  <View onLayout={measured(setButton)} style={[fixed.action, under ? { end: PAD, bottom: 8 } : { end: after + 4, top: button ? PAD + (line - button.height) / 2 : 0 }]}>
                    <Press
                      hitSlop={4}
                      tint={colors.inverseLine}
                      onPress={() => {
                        action.onSelect();
                        close();
                      }}
                      style={[styles.action, fixed.button]}
                    >
                      <Text size="small" weight="medium" numberOfLines={1} style={styles.words}>{action.label}</Text>
                    </Press>
                  </View>
                )}
                <Press aria-label={t.close} tint={colors.inverseLine} hitSlop={4} onPress={close} style={[fixed.cross, { top: PAD + (line - CROSS) / 2 }]}>
                  <X size={14} color={colors.inverseInk2} strokeWidth={2.25} />
                </Press>
              </Animated.View>
            </View>
          </Animated.View>
        </GestureDetector>
      </Animated.View>
    </View>
  );
}
const web = Platform.OS === "web";

function Toasts({ all, keyboard, label, style }: { all: readonly Item[]; keyboard: SharedValue<number>; label: string; style?: StyleProp<ViewStyle> }) {
  const { motion } = useTheme();
  const edge = useEdges();
  const window = useWindowDimensions();
  const still = useStill();
  const [over, setOver] = useState(false);
  const [held, setHeld] = useState(false);
  const [away, setAway] = useState(false);
  const [sizes, setSizes] = useState<Readonly<Record<number, Size>>>({});
  const onSize = useSteady((id: number, size: Size) => setSizes((now) => ({ ...Object.fromEntries(Object.entries(now).filter(([each]) => items.some((item) => String(item.id) === each))), [id]: size })));

  // The newest in front. One that has only now come waits for its measures, and the others wait with it.
  const staying = all.filter((item) => !item.leaving);
  const ready = staying.filter((item) => sizes[item.id]).reverse();
  const spread = over && staying.length > 1;
  const places = new Map(arrange(ready.map((item) => sizes[item.id]!), spread).map((place, index) => [ready[index]!.id, place]));
  if (over && staying.length < 2) setOver(false);

  // While the app is out of sight nobody reads them.
  useEffect(() => {
    const heard = AppState.addEventListener("change", (state) => setAway(state === "background"));
    return () => heard.remove();
  }, []);

  useEffect(() => {
    for (const item of all) {
      if (item.leaving || item.own.said) continue;
      item.own.said = true;
      announce([saidBy(item), item.action?.label].filter(Boolean).join(". "));
      const tells = felt[item.tone ?? "neutral"];
      if (tells) touch(tells);
    }
  }, [all]);

  // Over the bar, over the buttons of a sheet, over the keyboard, or over the edge.
  const { height, lifted } = useStands();
  const bar = useSharedValue(height);
  useEffect(() => {
    bar.value = springTo(height, { ...motion.springs.glide, still });
  }, [height, motion, still, bar]);
  const floor = Math.max(FLOOR, edge.bottom);
  const stands = useAnimatedStyle(() => {
    const taken = lifted ? keyboard.value + bar.value : Math.max(keyboard.value, bar.value);
    return { transform: [{ translateY: -Math.max(floor, taken + OVER) }] };
  }, needs([keyboard, bar, lifted, floor]));

  return (
    <>
      {/* A tap anywhere else puts them back. */}
      {spread && <View testID="toasts-behind" onStartShouldSetResponder={() => true} onResponderGrant={() => setOver(false)} style={StyleSheet.absoluteFill} />}
      <Animated.View testID="toasts" role="region" aria-label={label} style={[fixed.list, { left: edge.left, right: edge.right }, style, stands]}>
        {all.map((item) => {
          const back = staying.length - 1 - staying.indexOf(item);
          return (
            <ToastCard
              key={item.id}
              item={item}
              place={places.get(item.id)}
              most={Math.min(WIDEST, window.width - edge.left - edge.right - 2 * FLOOR)}
              several={staying.length > 1}
              spread={spread}
              paused={spread || held || away || (!item.leaving && back >= SHOWN)}
              onSize={onSize}
              onHold={setHeld}
              onSpread={() => setOver(true)}
            />
          );
        })}
      </Animated.View>
    </>
  );
}

export type ToasterProps = {
  /** Names the region for screen readers. */
  label?: string;
  /** On what holds them all, which is as wide as the screen and stands at its foot. */
  style?: StyleProp<ViewStyle>;
};

const toasterWords = { notifications: say.notifications };

/**
 * Where toasts show. Put one inside of your BiselProvider, beside the app.
 * Several stand behind each other, and a tap spreads them out. They wait while
 * someone reads them, holds one, or has gone to another app, and any can be
 * thrown away, sideways or down. They stand clear of a TabBar, of a sheet's
 * buttons and of the keyboard by themselves.
 */
export function Toaster({ label, style }: ToasterProps) {
  const t = useWords(toasterWords);
  const all = useSyncExternalStore(subscribe, () => items, () => empty);
  // It's asked out here, where it's heard from the start: one that comes while someone's typing has to know.
  const keyboard = useKeyboard();
  useEffect(() => {
    rooms += 1;
    return () => void (rooms -= 1);
  }, []);
  if (!all.length) return null;
  return (
    <Portal>
      <Toasts all={all} keyboard={keyboard} label={label ?? t.notifications} style={style} />
    </Portal>
  );
}

const fixed = StyleSheet.create({
  // It has no height of its own: what's in it stands on it.
  list: { position: "absolute", bottom: 0, height: 0, pointerEvents: "box-none" },
  lane: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", pointerEvents: "box-none" },
  away: { pointerEvents: "none" },
  through: { pointerEvents: "box-none" },
  still: Platform.OS === "web" ? ({ cursor: "default" } as unknown as ViewStyle) : {},
  mark: { position: "absolute", start: SIDE, top: PAD, justifyContent: "center", pointerEvents: "none" },
  words: { position: "absolute", top: PAD, bottom: 0, overflow: "hidden", pointerEvents: "none" },
  room: { position: "absolute", top: 0, start: 0 },
  own: { alignSelf: "flex-start", maxWidth: "100%" },
  action: { position: "absolute" },
  button: { minHeight: CROSS, paddingHorizontal: 12, paddingVertical: 4, justifyContent: "center" },
  cross: { position: "absolute", end: 2, width: CROSS, height: CROSS, borderRadius: CROSS / 2, alignItems: "center", justifyContent: "center" },
});

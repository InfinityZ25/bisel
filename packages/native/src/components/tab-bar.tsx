"use client";

import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ComponentType, type ReactNode } from "react";
import { Platform, StyleSheet, View, type StyleProp, type Text as Letters, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, type PanGestureActiveEvent } from "react-native-gesture-handler";
import Animated, { useAnimatedReaction, useAnimatedStyle, useDerivedValue, useSharedValue, type SharedValue } from "react-native-reanimated";
import { Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop, Svg } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

import { useTextScale, type IconType } from "../icons/icon";
import { useStanding } from "../lib/bottom";
import { sideways } from "../lib/browser";
import { seeThrough } from "../lib/color";
import { feel } from "../lib/feel";
import { touch } from "../lib/haptics";
import { useEdges } from "../lib/keyboard";
import { blend, black, cast, layersOf, sheet, soot, useMetal, white } from "../lib/metal";
import { needs, needsOnWeb } from "../lib/needs";
import { useAnswer, useOwn, useSteady } from "../lib/own";
import { between, project, speedOf } from "../lib/physics";
import { Press } from "../lib/press";
import { useReader } from "../lib/reader";
import { rove } from "../lib/rove";
import * as say from "../lib/say";
import { easeTo, springTo } from "../lib/spring";
import { useWide } from "../lib/wide";
import { BiselProvider, useDirection, useForward, useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import type { SurfaceProps } from "./surface";
import { Text } from "./text";

export { useBottomSpace } from "../lib/bottom";

/** Somewhere to go. */
export type Place = {
  /** Tells it from the others. Left out, its `href` does, or its `label`. */
  id?: string;
  label: string;
  /** Any icon. One that also takes a `fill`, as those of lucide-react-native do, is filled in where you are. */
  icon: IconType;
  /** The icon of the one you're in. Left out, it's the same one, filled in. */
  chosenIcon?: IconType;
  /** Its address, for a router: it's what `value` and `onValueChange` go by. */
  href?: string;
  /** Each time it's pressed, also when you're there already: to go back to the top, say. */
  onSelect?: () => void;
  /** Once it's held down. */
  onHold?: () => void;
  /** How many wait there, or `true` for a dot. */
  badge?: number | string | boolean;
  /** What it's called aloud, where that isn't its label. */
  name?: string;
  testID?: string;
};

type Route = { key: string; name: string; params?: object };
/** What React Navigation and expo-router hand to a `tabBar`: as much of it as this needs, so that neither has to be installed. */
export type TabNavigator = {
  state: { index: number; routes: readonly Route[] };
  descriptors: Record<string, { options: object } | undefined>;
  navigation: { emit: (event: never) => unknown; navigate: (...to: never[]) => void };
};

export type TabBarProps = Omit<ViewProps, "children" | "style"> & {
  /** What screen readers call it. */
  label: string;
  /** Three to five of them. More than that belong behind one that says so. With a `navigator` they're its own. */
  places?: readonly Place[];
  /** The place you're in, by its `id`, its `href` or its `label`: expo-router's `usePathname()`, say. */
  value?: string;
  /** Where you are at first, when it keeps that itself. */
  defaultValue?: string;
  onValueChange?: (value: string, place: Place) => void;
  /** What a tab navigator hands to its `tabBar`, expo-router's and React Navigation's alike: `tabBar={(props) => <TabBar label="Harbour" navigator={props} />}`. Its screens' titles, icons and badges are the places. */
  navigator?: TabNavigator;
  /** What it's made of. "bar" goes from edge to edge, with a lamp that slides under the place you're in. "float" stands above the page, and the selection is a drop inside it. In "notch" the bar is cut, and the cut travels with the icon it lifts out. "blocks" are printed keys, and the one you're in stays down. */
  variant?: "bar" | "float" | "notch" | "blocks";
  /** Something to do, not somewhere to go. It stands in the middle. */
  action?: { label: string; icon: IconType; onSelect: () => void };
  /** What an icon does when it's chosen: it fills from below, or nothing. */
  icons?: "fill" | "still";
  /** How far down the page has been read, and it goes out of the way while that grows: `hides={useScrollOffset(list)}`, from Reanimated. It's back at the first scroll up. */
  hides?: SharedValue<number>;
  /** At the foot of something smaller than the screen: it leaves no room for the phone's own edge, and no toast stands over it. */
  contained?: boolean;
  /** Another place has come under the finger. The hand is told already. */
  onDetent?: (place: Place) => void;
  /** The app's own view that blurs what's behind it, as a Surface has. The page goes on under the bar then. */
  pane?: SurfaceProps["pane"];
  style?: StyleProp<ViewStyle>;
};

const [web, ios] = [Platform.OS === "web", Platform.OS === "ios"];
const placeId = (place: Place) => place.id ?? place.href ?? place.label;

/** Further than this and a finger is sliding, not pressing. */
const SLOP = 8;
/** Letters grow this far in here. The bar grows with them, and past that an iPhone shows a word large while it's held. */
const LIMIT = 1.5;
/** What a finger is owed, and the least the one that says its name takes. */
const [LEAST, SAYS] = [44, 52];
/** Round something to do, and how far apart the light's two ends may be pulled by a hand. */
const [ROUND, PULL] = [46, 48];

/** The measures of each: how tall, how wide it may get, what it stands clear of at its sides, the room in it, round a word, and between two. All of them the web's. */
const kinds = {
  bar: { high: 56, most: 544, clear: 0, pad: 4, beside: 4, air: 4, gap: 0, foot: 0 },
  float: { high: 60, most: 432, clear: 12, pad: 4, beside: 8, air: 10, gap: 0, foot: 12 },
  notch: { high: 60, most: 544, clear: 0, pad: 4, beside: 4, air: 4, gap: 0, foot: 0 },
  blocks: { high: 56, most: 512, clear: 10, pad: 0, beside: 8, air: 6, gap: 8, foot: 10 },
} as const;
type Variant = keyof typeof kinds;
/** The step a printed key stands above its print. */
const STEP = 4;
/** From this width on a word stands beside its icon. */
const WIDE = 640;
const INSET = 4;

type Span = { x: number; width: number };

/** Room in equal shares, and more of it for whoever needs more. */
function share(room: number, least: readonly number[]): number[] {
  const held = new Set<number>();
  for (;;) {
    const left = least.reduce((sum, own, index) => (held.has(index) ? sum - own : sum), room);
    const each = left / Math.max(1, least.length - held.size);
    const more = least.findIndex((own, index) => !held.has(index) && own > each + 0.01);
    if (more < 0) return least.map((own, index) => (held.has(index) ? own : each));
    held.add(more);
  }
}

type Asked = { variant: Variant; wide: number; words: readonly number[]; says: number; action: boolean; row: boolean; forward: 1 | -1 };
/** Where each place is, counted from the left whichever way it reads. */
function plan({ variant, wide, words, says, action, row, forward }: Asked) {
  const { most, clear, pad: least, beside, air, gap } = kinds[variant];
  const width = Math.min(most, wide - 2 * clear);
  const count = words.length;
  const cells = count + (action ? 1 : 0);
  // A cut at the very end would have no shoulder.
  const pad = variant === "notch" ? Math.max(least, 46 - width / (2 * cells)) : least;
  const middle = !action ? 0 : variant === "blocks" ? 52 : ROUND + 12;
  const spaces = (cells - 1) * gap + (variant === "blocks" ? STEP : 0);
  const room = width - 2 * pad - middle - spaces;
  const wants = words.map((word) => Math.max(LEAST, word + 2 * beside + (row ? 32 : 0)));
  const tight = !row && wants.reduce((sum, own) => sum + own, 0) > room + 0.5;
  // Where the words don't fit, one is said. A drop and a key are as wide as they are, so there the others move over for it.
  const moves = tight && (variant === "float" || variant === "blocks") && says >= 0;
  const said = moves ? Math.max(SAYS, Math.min(words[says]! + 2 * air, room - (count - 1) * LEAST)) : 0;
  const widths = moves ? words.map((_, index) => (index === says ? said : (room - said) / Math.max(1, count - 1))) : tight ? words.map(() => room / count) : share(room, wants);
  const half = Math.ceil(count / 2);
  const spans: Span[] = [];
  let doing: Span | undefined;
  let at = pad;
  const put = (own: number): Span => {
    const x = forward === 1 ? at : width - (variant === "blocks" ? STEP : 0) - at - own;
    at += own + gap;
    return { x, width: own };
  };
  widths.forEach((own, index) => {
    if (action && index === half) doing = put(middle);
    spans.push(put(own));
  });
  if (action && half >= count) doing = put(middle);
  return { width, spans, doing, tight, moves };
}

/** Which of them this is nearest to. */
const nearest = (spans: readonly Span[], x: number) => {
  "worklet";
  let best = 0;
  for (let index = 1; index < spans.length; index++) if (Math.abs(spans[index]!.x + spans[index]!.width / 2 - x) < Math.abs(spans[best]!.x + spans[best]!.width / 2 - x)) best = index;
  return best;
};

/** What a navigator says of its screens, as places. */
type Options = {
  title?: string;
  tabBarLabel?: unknown;
  tabBarAccessibilityLabel?: string;
  tabBarButtonTestID?: string;
  tabBarBadge?: number | string;
  tabBarIcon?: (look: { focused: boolean; color: string; size: number }) => ReactNode;
  tabBarItemStyle?: StyleProp<ViewStyle>;
};
type Drawn = { draw?: Options["tabBarIcon"]; icon: IconType; chosen: IconType };
/** Icons that stay the same component while the navigator hands over a new function each time. */
function drawn(): Drawn {
  const look = (focused: boolean): IconType => ({ size = 24, color = "" }) => <>{own.draw?.({ focused, color, size })}</>;
  const own: Drawn = { icon: look(false), chosen: look(true) };
  return own;
}

function usePlaces(places: readonly Place[] | undefined, navigator: TabNavigator | undefined): { places: readonly Place[]; at?: string } {
  const icons = useRef(new Map<string, Drawn>());
  const { state, descriptors, navigation } = navigator ?? {};
  const own = useMemo(() => {
    if (!state || !descriptors || !navigation) return undefined;
    const { emit, navigate } = navigation as unknown as { emit: (event: object) => { defaultPrevented?: boolean } | undefined; navigate: (name: string, params?: object) => void };
    return state.routes.flatMap((route, index): Place[] => {
      const options = (descriptors[route.key]?.options ?? {}) as Options;
      // That's how a screen is left out of the bar: expo-router's `href: null` says it so.
      if (StyleSheet.flatten(options.tabBarItemStyle)?.display === "none") return [];
      const known = icons.current.get(route.key) ?? drawn();
      icons.current.set(route.key, known);
      known.draw = options.tabBarIcon;
      return [
        {
          id: route.key,
          label: typeof options.tabBarLabel === "string" ? options.tabBarLabel : (options.title ?? route.name),
          name: options.tabBarAccessibilityLabel,
          icon: known.icon,
          chosenIcon: known.chosen,
          badge: options.tabBarBadge === "" ? true : options.tabBarBadge,
          testID: options.tabBarButtonTestID,
          onSelect: () => {
            const event = emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (index !== state.index && !event?.defaultPrevented) navigate(route.name, route.params);
          },
          onHold: () => void emit({ type: "tabLongPress", target: route.key }),
        },
      ];
    });
  }, [state, descriptors, navigation]);
  return own ? { places: own, at: state?.routes[state.index]?.key } : { places: places ?? none };
}
const none: readonly Place[] = [];

/** Whether there's anything to say of what waits there. Nothing waiting is nothing to show. */
const waits = (badge: Place["badge"]) => badge !== undefined && badge !== false && badge !== 0 && badge !== "";

const useStyles = makeStyles(({ colors, edges, radius, scheme }) => ({
  bar: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.line },
  float: { ...edges.floating, borderRadius: 999 },
  groove: { ...edges.groove, position: "absolute", start: 12, end: 12, bottom: 1, height: 3, borderRadius: 3, opacity: 0.7 },
  grooveOver: { ...StyleSheet.absoluteFill, ...edges.grooveOver, borderRadius: 3 },
  lamp: { ...sheet(180, [[blend(colors.lampAccent, "#ffffff", 0.55)], [colors.lampAccent]]), ...cast(0, 6, 0, seeThrough(colors.lampAccent, 0.7)), position: "absolute", left: -16, bottom: 1, width: 32, height: 3, borderRadius: 3 },
  drop: { ...sheet(180, [[blend(colors.accent, "#ffffff", 0.2)], [colors.accent, 0.46], [blend(colors.accent, "#000000", 0.1)]]) },
  ball: {
    ...sheet(180, [[blend(colors.accent, "#ffffff", 0.18)], [colors.accent, 0.5], [colors.accentHover]]),
    ...cast(6, 14, -3, seeThrough(colors.accentEdge, 0.65)),
    borderWidth: 1,
    borderColor: white(0.16),
    borderRadius: 999,
  },
  doing: {
    ...sheet(180, [[blend(colors.inverse, "#ffffff", 0.14)], [colors.inverse]]),
    ...cast(2, 5, 0, scheme === "light" ? soot(0.3) : black(0.5)),
    borderWidth: 1,
    borderColor: white(scheme === "light" ? 0.12 : 0.3),
    borderRadius: 999,
  },
  place: { borderRadius: radius.item },
  round: { borderRadius: 999 },
  key: { backgroundColor: colors.surface, borderWidth: 2, borderColor: scheme === "light" ? colors.ink : blend(colors.ink, colors.canvas, 0.12) },
  print: { backgroundColor: scheme === "light" ? colors.ink : blend(colors.ink, colors.canvas, 0.12) },
  down: { ...StyleSheet.absoluteFill, backgroundColor: colors.accent },
  doingKey: { backgroundColor: colors.highlight },
}));

/**
 * The places of an app along the foot of a phone. What shows where you are
 * travels: a finger slides it along, and lets go on the next. "bar" and "notch"
 * stand at the end of a column, below your screens. "float" and "blocks" lie
 * over them, so give what scrolls there `useBottomSpace()` at its end. Toasts
 * stand over it by themselves.
 */
export function TabBar(props: TabBarProps) {
  const scale = useTextScale();
  // Its shape is fixed, so all that's in it stops growing together, icons too.
  return <BiselProvider textScale={Math.min(scale, LIMIT)}><Bar {...props} /></BiselProvider>;
}

function Bar({ label, places: asked, value, defaultValue, onValueChange, navigator, variant = "bar", action, icons = "fill", hides, contained = false, onDetent, pane, testID, style, onLayout: heard, ...props }: TabBarProps) {
  const { colors, scheme, motion } = useTheme();
  const styles = useStyles();
  const still = useStill();
  const forward = useForward();
  const grown = useTextScale();
  const edge = useEdges();
  const { places, at: gone } = usePlaces(asked, navigator);
  const { ref, wide, onLayout } = useWide();

  const placeOf = (id: string) => places.find((place) => placeId(place) === id);
  const [current, change] = useOwn<string | undefined>(value ?? gone, defaultValue, (id) => {
    const place = id === undefined ? undefined : placeOf(id);
    if (place) onValueChange?.(id!, place);
  });
  const here = places.findIndex((place) => placeId(place) === current);

  /* How wide each word is comes from the word itself, which has all the room it wants. */
  const [words, setWords] = useState<Readonly<Record<string, number>>>({});
  const onWord = useCallback((id: string, width: number) => setWords((now) => (Math.abs((now[id] ?? 0) - width) < 0.5 ? now : { ...now, [id]: width })), []);
  const row = wide >= WIDE && variant !== "notch";
  const kind = kinds[variant];
  const high = kind.high + (grown - 1) * (row ? 14 : 38);
  const { width, spans, doing, tight, moves } = useMemo(
    () => plan({ variant, wide, words: places.map((place) => words[placeId(place)] ?? 0), says: here, action: Boolean(action), row, forward }),
    [variant, wide, words, places, here, Boolean(action), row, forward],
  );

  /** Where it is, and what comes after it: the space between the two is how far it's pulled out of shape. */
  const at = useSharedValue(0);
  const tail = useSharedValue(0);
  /** Half as wide as what it's on. */
  const half = useSharedValue(0);
  const there = useSharedValue(here >= 0 ? 1 : 0);
  const sliding = useSharedValue(false);
  const hand = useSharedValue(0);
  /** From where it was to where the finger is. */
  const lag = useSharedValue(0);
  const moved = useSharedValue(0);
  const aimed = useSharedValue(here);
  const spots = useSharedValue<readonly Span[]>(spans);

  const { damping, response } = motion.springs.glide;
  const paces = useMemo(() => [{ damping, response: response * 1.25 }, { damping, response: response * 1.95 }] as const, [damping, response]);
  const send = useCallback(
    (to: Span, how: "slides" | "once", velocity?: number, done?: (there?: boolean) => void) => {
      "worklet";
      const rest = still || how === "once";
      at.value = springTo(to.x + to.width / 2, { ...paces[0], velocity, still: rest }, done);
      tail.value = springTo(to.x + to.width / 2, { ...paces[1], velocity, still: rest });
      half.value = springTo(to.width / 2, { ...paces[0], still: rest });
    },
    [still, paces, at, tail, half],
  );

  // The app has gone somewhere else, or there's another width for everything.
  const last = useRef<{ here: number; sent: number } | null>(null);
  const goal = spans[here];
  useLayoutEffect(() => {
    if (!wide) return;
    spots.value = spans;
    there.value = easeTo(goal ? 1 : 0, last.current ? motion.enter : 0);
    if (!goal) return void (last.current = { here, sent: 0 });
    const other = last.current !== null && last.current.here >= 0 && last.current.here !== here;
    const how = other || Date.now() - (last.current?.sent ?? 0) < motion.slow ? "slides" : "once";
    last.current = { here, sent: other ? Date.now() : (last.current?.sent ?? 0) };
    aimed.value = here;
    send(goal, how);
  }, [wide > 0, spans, here]);

  /** Under the finger, and not chosen yet. */
  const [over, setOver] = useState<number | null>(null);
  const back = useSteady(() => goal && send(goal, "slides"));
  const arrived = useAnswer<number>(here, back);
  const go = useSteady((index: number) => {
    const place = places[index];
    if (!place) return;
    if (index !== here) change(placeId(place));
    place.onSelect?.();
  });
  const press = useSteady((index: number) => {
    if (index !== here) touch("tick");
    go(index);
  });
  const hold = useSteady((index: number) => places[index]?.onHold?.());
  const pass = useSteady((index: number) => {
    setOver(index);
    if (places[index]) onDetent?.(places[index]);
  });
  const leave = useSteady((index: number | null) => {
    setOver(null);
    if (index === null || index === here) back();
    else go(index);
  });

  const slides = places.length > 1;
  const pan = usePanGesture(
    useMemo(() => {
      const held = () => {
        "worklet";
        const ends = spots.value.map((spot) => spot.x + spot.width / 2);
        return between(hand.value, Math.min(...ends), Math.max(...ends));
      };
      const aim = () => {
        "worklet";
        const next = nearest(spots.value, hand.value);
        if (next === aimed.value) return;
        aimed.value = next;
        half.value = springTo(spots.value[next]!.width / 2, { response: 0.2, still });
        feel("tick");
        scheduleOnRN(pass, next);
      };
      return {
        ...sideways,
        testID: testID && `${testID}-hand`,
        enabled: slides,
        // Along is the bar's, and up from the foot of the screen is the phone's own.
        activeOffsetX: [-SLOP, SLOP] as [number, number],
        failOffsetY: [-16, 16] as [number, number],
        onActivate: ({ x }: PanGestureActiveEvent) => {
          "worklet";
          hand.value = x;
          // Wherever it was, it comes to the finger. Caught on its way, from there.
          lag.value = at.value - held();
          lag.value = springTo(0, { response: 0.16, still });
          sliding.value = true;
          there.value = easeTo(1, 120);
          aim();
        },
        onUpdate: ({ x }: PanGestureActiveEvent) => {
          "worklet";
          if (!sliding.value) return;
          moved.value = Date.now();
          hand.value = x;
          tail.value = springTo(held(), { response: 0.2, still });
          aim();
        },
        onDeactivate: ({ velocityX, canceled }: PanGestureActiveEvent & { canceled?: boolean }) => {
          "worklet";
          if (!sliding.value) return;
          const from = held() + lag.value;
          at.value = from;
          tail.value = between(tail.value, from - PULL, from + PULL);
          sliding.value = false;
          if (canceled) return scheduleOnRN(leave, null);
          const velocity = speedOf(velocityX, moved.value);
          const to = nearest(spots.value, from + project(velocity, 0.99));
          if (to !== aimed.value) feel("tick");
          aimed.value = to;
          // Said before it's sent, and an app may turn it down: once it's there that's asked.
          scheduleOnRN(leave, to);
          send(spots.value[to]!, "slides", velocity, (there) => {
            "worklet";
            if (there) scheduleOnRN(arrived, to);
          });
        },
      };
    }, [testID, slides, still, send, pass, leave, arrived, at, tail, half, there, sliding, hand, lag, moved, aimed, spots]),
  );
  const now = useDerivedValue(() => {
    if (!sliding.value) return { at: at.value, tail: tail.value };
    const ends = spots.value.map((spot) => spot.x + spot.width / 2);
    const from = between(hand.value, Math.min(...ends), Math.max(...ends)) + lag.value;
    return { at: from, tail: between(tail.value, from - PULL, from + PULL) };
  }, needsOnWeb([sliding, at, tail, hand, lag, spots]));

  /* Out of the way while the page is read. */
  const below = contained ? 0 : edge.bottom;
  const foot = kind.foot ? Math.max(kind.foot, below) : 0;
  const stage = high + (variant === "blocks" ? STEP : 0);
  const tall = stage + (kind.foot ? foot : below);
  const [away, setAway] = useState(false);
  const out = useSharedValue(0);
  useHides(hides, setAway);
  useEffect(() => {
    out.value = springTo(away ? 1 : 0, { ...motion.springs.glide, precision: 0.002, still });
  }, [away, motion, still, out]);
  useStanding(contained || away ? 0 : tall);
  const sunk = tall + (variant === "notch" ? 40 : 24);
  const standing = useAnimatedStyle(() => ({ transform: [{ translateY: out.value * sunk }] }), needs([out, sunk]));

  const elements = useRef(new Map<number, ComponentRef<typeof View> | null>());
  const keep = useCallback((index: number, element: ComponentRef<typeof View> | null) => void elements.current.set(index, element), []);
  const keys = web && {
    onKeyDown: (event: { nativeEvent: { key: string }; target: unknown; preventDefault: () => void }) => {
      const from = [...elements.current].find(([, element]) => (element as unknown) === event.target)?.[0];
      const next = from === undefined ? null : rove(event.nativeEvent.key, from, places.length, forward);
      if (next === null) return;
      event.preventDefault();
      elements.current.get(next)?.focus();
    },
  };

  const lit = over ?? here;
  const shared = { variant, high, row, tight, slides: moves, still, icons, now };
  const cells = (copy: boolean) =>
    places.map((place, index) => {
      const id = placeId(place);
      return <Cell key={id} {...shared} {...spans[index]!} place={place} word={words[id] ?? 0} index={index} most={width} on={index === lit} says={!tight || index === here} copy={copy} testID={place.testID ?? (testID && `${testID}-${id}`)} onPress={press} onHold={place.onHold && hold} onWord={onWord} keep={keep} />;
    });
  const travels = { now, half, there, high, width };
  return (
    <View
      {...props}
      {...keys}
      ref={ref}
      testID={testID}
      role="tablist"
      {...(ios && { role: undefined, accessibilityRole: "tabbar" as const })}
      aria-label={label}
      onLayout={(event) => {
        onLayout(event);
        heard?.(event);
      }}
      style={[fixed.root, (kind.foot > 0 || hides || pane) && fixed.over, style]}
    >
      <Animated.View style={[{ height: tall }, standing, fixed.through]}>
        {wide > 0 && (
          <>
            {variant === "bar" && <Ground pane={pane} style={styles.bar} />}
            {variant === "notch" && <Strip now={now} there={there} wide={wide} tall={tall} from={(wide - width) / 2} />}
            <View style={[fixed.stage, { width, height: stage, marginBottom: tall - stage }]}>
              {variant === "float" && <Ground pane={pane} round style={styles.float} />}
              <GestureDetector gesture={pan}>
                <View style={StyleSheet.absoluteFill}>
                  {variant === "bar" && <Lamp {...travels} />}
                  {cells(false)}
                </View>
              </GestureDetector>
              {variant === "float" && <Drop {...travels}>{cells(true)}</Drop>}
              {variant === "notch" && <Ball {...travels} spans={spans} places={places} fills={icons === "fill"} />}
              {action && doing && (
                <View style={[fixed.doing, { left: doing.x, width: doing.width, height: high }]}>
                  {variant === "blocks" && <View style={[styles.print, fixed.print]} />}
                  <Press testID={testID && `${testID}-action`} aria-label={action.label} onPress={action.onSelect} style={variant === "blocks" ? [fixed.full, styles.key, styles.doingKey] : [fixed.round, styles.doing]}>
                    <action.icon size={24} color={variant === "blocks" ? (scheme === "light" ? "#ffffff" : "#000000") : colors.inverseInk} strokeWidth={1.75} />
                  </Press>
                </View>
              )}
            </View>
          </>
        )}
      </Animated.View>
    </View>
  );
}

/** Goes out of the way as what's read goes down, and is back at the first scroll up. For whoever listens to the screen it stays. */
function useHides(read: SharedValue<number> | undefined, onAway: (away: boolean) => void) {
  const known = useSharedValue(0);
  const away = useSharedValue(false);
  const listens = useReader();
  const tell = useSteady((yes: boolean) => onAway(yes && !listens.current));
  useAnimatedReaction(
    () => (read ? read.value : 0),
    (top, was) => {
      let next = away.value;
      // Pulled past its top it isn't being read.
      if (was === null || top <= 8) {
        known.value = top;
        next = false;
      } else if (Math.abs(top - known.value) >= 10) {
        next = top > known.value;
        known.value = top;
      }
      if (next === away.value) return;
      away.value = next;
      scheduleOnRN(tell, next);
    },
    needsOnWeb([read, known, away, tell]),
  );
}

/** What one lies on: its own colour, or the app's glass with some of that over it. */
function Ground({ pane, round, style }: Pick<TabBarProps, "pane"> & { round?: boolean; style: StyleProp<ViewStyle> }) {
  const { colors, scheme } = useTheme();
  const { light } = useMetal();
  return (
    <View style={[StyleSheet.absoluteFill, fixed.quiet, style, pane && fixed.hollow]}>
      {pane && (
        <View style={[StyleSheet.absoluteFill, fixed.clip, round && fixed.pill]}>
          {pane({ blur: 12, scheme, style: StyleSheet.absoluteFill })}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: seeThrough(colors.surface, 0.82) }]} />
        </View>
      )}
      {!round && <View style={[fixed.light, { backgroundColor: light }]} />}
    </View>
  );
}

type Travels = { now: SharedValue<{ at: number; tail: number }>; half: SharedValue<number>; there: SharedValue<number>; high: number; width: number };

/** A lamp in a groove along the foot, that shines up onto the one you're in. It's drawn once, and only its place changes. */
function Lamp({ now, there, high }: Travels) {
  const styles = useStyles();
  const place = useAnimatedStyle(() => ({ opacity: there.value, transform: [{ translateX: now.value.at }, { scaleX: 1 + Math.min(0.9, Math.abs(now.value.at - now.value.tail) / 40) }] }), needs([now, there]));
  // The light trails what throws it.
  const beam = useAnimatedStyle(() => ({ opacity: there.value, transform: [{ translateX: now.value.at }, { rotate: `${between((now.value.tail - now.value.at) * 0.4, -14, 14)}deg` }] }), needs([now, there]));
  return (
    <View aria-hidden style={[StyleSheet.absoluteFill, fixed.quiet, fixed.clip]}>
      <View style={styles.groove}><View style={styles.grooveOver} /></View>
      <Animated.View style={[fixed.beam, { height: high }, beam]}><Beam high={high} /></Animated.View>
      <Animated.View style={[styles.lamp, place]} />
    </View>
  );
}

/** How wide the light is, and how far below the bar it comes from: a fan of 34 degrees to each side, whose edges are 16 wide. */
const [FAN, DEEP, EDGES] = [104, 20, 8];
const lean = (degrees: number) => Math.tan((degrees * Math.PI) / 180);

const Beam = memo(function Beam({ high }: { high: number }) {
  const { colors } = useTheme();
  const id = `beam${useId().replace(/\W/g, "")}`;
  const color = colors.lampAccent;
  const reach = high + DEEP;
  // It leaves the lamp, thins where the word stands, and blooms on the icon.
  const along = [[0, 0], [0.24, 0.55], [0.44, 1], [0.62, 0.42], [0.86, 0.42], [1, 1]] as const;
  let before = 0;
  return (
    <Svg width={FAN} height={high}>
      <Defs>
        <LinearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={high}>
          {along.map(([at, share]) => <Stop key={at} offset={at} stopColor={color} stopOpacity={share} />)}
        </LinearGradient>
        <RadialGradient id={`${id}r`} cx="50%" cy="50%" r="50%">
          <Stop offset={0} stopColor={color} stopOpacity={0.26} />
          <Stop offset={1} stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {Array.from({ length: EDGES }, (_, index) => {
        // A phone has no light that goes round a point, so its edges are fans one over another.
        const wide = reach * lean(34 - (16 * (index + 0.5)) / EDGES);
        const whole = (0.4 * (index + 1)) / EDGES;
        const own = 1 - (1 - whole) / (1 - before);
        before = whole;
        const foot = (wide * DEEP) / reach;
        return <Path key={index} d={`M${FAN / 2 - wide} 0H${FAN / 2 + wide}L${FAN / 2 + foot} ${high}H${FAN / 2 - foot}Z`} fill={`url(#${id})`} fillOpacity={own} />;
      })}
      <Ellipse cx={FAN / 2} cy={high * 0.38} rx={30} ry={26} fill={`url(#${id}r)`} />
    </Svg>
  );
});

/** A drop in the glass. It's the row a second time in its own colours, seen through a hole in the shape of a drop, so a word turns exactly where its edge is. */
function Drop({ now, half, there, high, width, children }: Travels & { children: ReactNode }) {
  const styles = useStyles();
  const tall = high - 2 * INSET;
  // Pulled out it's a little thinner, as a drop is.
  const hole = useAnimatedStyle(() => {
    const { at, tail } = now.value;
    const thin = Math.min(1, Math.abs(at - tail) / (2 * half.value || 1)) * 0.08 * tall;
    return { width: Math.abs(at - tail) + 2 * half.value, height: tall - 2 * thin, opacity: there.value, transform: [{ translateX: Math.min(at, tail) - half.value }, { translateY: thin }] };
  }, needs([now, half, there, tall]));
  const stays = useAnimatedStyle(() => {
    const { at, tail } = now.value;
    const thin = Math.min(1, Math.abs(at - tail) / (2 * half.value || 1)) * 0.08 * tall;
    return { transform: [{ translateX: half.value - Math.min(at, tail) }, { translateY: -thin }] };
  }, needs([now, half, tall]));
  return (
    <Animated.View aria-hidden style={[fixed.drop, { borderRadius: Math.min(26, tall / 2) }, hole]}>
      <Animated.View style={[fixed.within, styles.drop, { width, height: high }, stays]}>{children}</Animated.View>
    </Animated.View>
  );
}

/** How the cut in a bar goes: a circle round what stands in it, and at each side a smaller one that lets the edge down into it. The web's own. */
function cut(radius: number, up: number, shoulder: number, middle: number, left: number, right: number, foot: number) {
  const reach = radius + shoulder;
  const x = Math.sqrt(reach * reach - (shoulder + up) ** 2);
  const [tx, ty] = [(x * radius) / reach, -up + ((shoulder + up) * radius) / reach];
  const n = (value: number) => value.toFixed(2);
  const line = `M${left} 0H${n(middle - x)}A${shoulder} ${shoulder} 0 0 1 ${n(middle - tx)} ${n(ty)}A${radius} ${radius} 0 0 0 ${n(middle + tx)} ${n(ty)}A${shoulder} ${shoulder} 0 0 1 ${n(middle + x)} 0H${right}`;
  return { line, face: `${line}V${foot}H${left}Z` };
}
/** The room over the bar for the shade it throws up the page. */
const OVER = 40;

/** The bar itself, cut. It's as long as two bars, so there's always bar at both sides of the cut, wherever that has gone. */
function Strip({ now, there, wide, tall, from }: Pick<Travels, "now" | "there"> & { wide: number; tall: number; from: number }) {
  const place = useAnimatedStyle(() => ({ opacity: there.value, transform: [{ translateX: now.value.at + from - wide }] }), needs([now, there, from, wide]));
  const styles = useStyles();
  const plain = useAnimatedStyle(() => ({ opacity: 1 - there.value }), needs([there]));
  return (
    <View aria-hidden style={[StyleSheet.absoluteFill, fixed.quiet]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.bar, plain]} />
      <View style={[fixed.strip, fixed.clip]}>
        <Animated.View style={[fixed.within, place]}><Cut wide={wide} tall={tall} /></Animated.View>
      </View>
    </View>
  );
}

const Cut = memo(function Cut({ wide, tall }: { wide: number; tall: number }) {
  const { colors, scheme } = useTheme();
  const { light } = useMetal();
  const day = scheme === "light";
  const { line, face } = cut(31, 3, 13, wide, -40, 2 * wide + 40, tall + 40);
  const inner = cut(31.5, 3.5, 12.5, wide, -40, 2 * wide + 40, tall + 40).line;
  return (
    <Svg width={2 * wide} height={tall + OVER} viewBox={`0 ${-OVER} ${2 * wide} ${tall + OVER}`}>
      {/* Its shade, which falls up the page: as many lines one over another as it takes for nobody to see where one ends. */}
      {layersOf(day ? 0.1 : 0.45, 14).filter(({ out }) => out * 14 + 6 > 0).map(({ out, alpha }) => <Path key={out} d={line} fill="none" stroke={day ? "#1b1a18" : "#000000"} strokeOpacity={alpha} strokeWidth={2 * (out * 14 + 6)} strokeLinejoin="round" />)}
      <Path d={line} fill="none" stroke={day ? soot(0.18) : black(0.62)} strokeWidth={2} />
      <Path d={face} fill={colors.surface} />
      <Path d={inner} transform="translate(0 0.5)" fill="none" stroke={light} />
    </Svg>
  );
});

/** What stands in the cut. The icons of all of them are in it, and it's a hole over the one it's at. */
function Ball({ now, there, width, spans, places, fills }: Travels & { spans: readonly Span[]; places: readonly Place[]; fills: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const grown = useTextScale();
  // It sinks a little as it goes, and comes up where it's going.
  const place = useAnimatedStyle(() => ({ opacity: there.value, transform: [{ translateX: now.value.at - BALL / 2 }, { translateY: Math.min(7, Math.abs(now.value.at - now.value.tail) / 6) }] }), needs([now, there]));
  const stays = useAnimatedStyle(() => ({ transform: [{ translateX: BALL / 2 - now.value.at }, { translateY: -Math.min(7, Math.abs(now.value.at - now.value.tail) / 6) }] }), needs([now]));
  const across = 26 * grown;
  return (
    <Animated.View aria-hidden style={[fixed.ball, place]}>
      <View style={[StyleSheet.absoluteFill, styles.ball]} />
      <View style={[StyleSheet.absoluteFill, fixed.clip, fixed.pill]}>
        <Animated.View style={[fixed.within, { width, height: BALL }, stays]}>
          {places.map((place, index) => (
            <View key={placeId(place)} style={{ position: "absolute", left: spans[index]!.x + (spans[index]!.width - across) / 2, top: (BALL - across) / 2 }}>
              <Drawing icon={place.chosenIcon ?? place.icon} size={26} color={colors.onAccent} filled={fills && !place.chosenIcon} />
            </View>
          ))}
        </Animated.View>
      </View>
      {places.map((place, index) => waits(place.badge) && <Carried key={placeId(place)} now={now} middle={spans[index]!.x + spans[index]!.width / 2} badge={place.badge} />)}
    </Animated.View>
  );
}
const BALL = 48;

/** A badge stays with the icon it belongs to, on the bar and on the ball. */
function Carried({ now, middle, badge }: { now: Travels["now"]; middle: number; badge: Place["badge"] }) {
  const { colors } = useTheme();
  const place = useAnimatedStyle(() => ({ opacity: between(Math.max(0, 1 - Math.abs(now.value.at - middle) / 44) * 2 - 0.7, 0, 1), transform: [{ translateX: middle - now.value.at }] }), needs([now, middle]));
  return <Animated.View style={[fixed.carried, place]}><Badge badge={badge} ground={colors.surface3} fill={colors.onAccent} ink={colors.accent} /></Animated.View>;
}

/** An icon, with a little of its colour in it when it's filled. */
function Drawing({ icon, size, color, filled = false }: { icon: IconType; size: number; color: string; filled?: boolean }) {
  const Icon = icon as ComponentType<{ size: number; color: string; strokeWidth: number; fill?: string }>;
  return <Icon size={size} color={color} strokeWidth={1.75} {...(filled && { fill: seeThrough(color, 0.26) })} />;
}

/** The icon of the one you're in, coming up over the other from below, like water in a glass. */
function Rising({ on, across, children }: { on: boolean; across: number; children: ReactNode }) {
  const { motion } = useTheme();
  const still = useStill();
  const up = useSharedValue(on ? 1 : 0);
  // One that never was chosen isn't there at all.
  const [been, setBeen] = useState(on);
  if (on && !been) setBeen(true);
  useLayoutEffect(() => {
    up.value = easeTo(on ? 1 : 0, still ? motion.enter : motion.quick);
  }, [on, still, motion, up]);
  const deep = across + 2 * EDGE;
  const window = useAnimatedStyle(() => ({ opacity: still ? up.value : 1, transform: [{ translateY: still ? 0 : (1 - up.value) * deep }] }), needs([up, still, deep]));
  const stays = useAnimatedStyle(() => ({ transform: [{ translateY: still ? 0 : (up.value - 1) * deep }] }), needs([up, still, deep]));
  if (!been) return null;
  return (
    <Animated.View style={[fixed.rising, window]}>
      <Animated.View style={[fixed.risen, stays]}>{children}</Animated.View>
    </Animated.View>
  );
}
/** Room round an icon, whose line may stand on its edge. */
const EDGE = 2;

/** How many wait there, or a dot. It's cut out of the icon it stands on. */
function Badge({ badge, ground, fill, ink, square = false }: { badge: Place["badge"]; ground: string; fill: string; ink: string; square?: boolean }) {
  const grown = useTextScale();
  if (!waits(badge)) return null;
  const dot = badge === true;
  const cut = square ? 2 : 1.5;
  const [tall, corner] = [(dot ? 8 : 16) * grown, square ? 0 : 999];
  return (
    <View aria-hidden style={[fixed.badge, { start: (dot ? 19 : 16) * grown - cut, top: (dot ? -1 : -4) * grown - cut, padding: cut, backgroundColor: ground, borderRadius: corner }]}>
      <View style={[fixed.count, { minWidth: tall, height: tall, paddingHorizontal: dot ? 0 : 4.5 * grown, backgroundColor: fill, borderRadius: corner }]}>
        {!dot && <Text size="micro" weight="semibold" tabular numberOfLines={1} style={{ color: ink, fontSize: 9.8 * grown, lineHeight: 14 * grown }}>{badge}</Text>}
      </View>
    </View>
  );
}

type CellProps = Span & {
  place: Place;
  index: number;
  /** How wide its word is by itself, and how wide the row. */
  word: number;
  most: number;
  variant: Variant;
  high: number;
  /** Its word beside its icon. */
  row: boolean;
  /** The words don't all fit, and only the place you're in says its own. */
  tight: boolean;
  /** They move over for the one that says it. */
  slides: boolean;
  still: boolean;
  icons: NonNullable<TabBarProps["icons"]>;
  /** It's where you are, or it's under the finger. */
  on: boolean;
  says: boolean;
  /** To be looked at only, in the colours of the drop. */
  copy: boolean;
  now: Travels["now"];
  testID?: string;
  onPress: (index: number) => void;
  onHold?: (index: number) => void;
  onWord: (id: string, width: number) => void;
  keep: (index: number, element: ComponentRef<typeof View> | null) => void;
};

const placeWords = { newOnes: say.newOnes, somethingNew: say.somethingNew };

const Cell = memo(function Cell({ place, index, x, width, word, most, variant, high, row, tight, slides, still, icons, on, says, copy, now, testID, onPress, onHold, onWord, keep }: CellProps) {
  const { colors, motion } = useTheme();
  const styles = useStyles();
  const direction = useDirection();
  const grown = useTextScale();
  const t = useWords(placeWords);
  const id = placeId(place);

  /* It goes to its new place by itself when the others have to make room, and is there at once for any other reason. */
  const at = useSharedValue(x);
  const wide = useSharedValue(width);
  const low = useSharedValue(says ? 0 : 1);
  const [born] = useState(Date.now);
  useLayoutEffect(() => {
    const spring = { ...motion.springs.glide, still: still || !slides || Date.now() - born < 300 };
    at.value = springTo(x, spring);
    wide.value = springTo(width, spring);
    low.value = springTo(says ? 0 : 1, { ...spring, precision: 0.01 });
  }, [x, width, says]);
  const stands = useAnimatedStyle(() => ({ width: wide.value, transform: [{ translateX: at.value }] }), needs([wide, at]));

  const printed = variant === "blocks";
  const lifts = variant === "notch";
  const [ink, strong] = copy ? [colors.onAccent, colors.onAccent] : printed ? (on ? [colors.onAccent, colors.onAccent] : [colors.ink, colors.ink]) : on && variant === "bar" ? [colors.accentInk, colors.ink] : on && lifts ? [colors.accentInk, colors.accentInk] : [colors.ink2, colors.ink2];
  const size = row ? 22 : 24;
  const across = size * grown;
  const fills = icons === "fill" && !place.chosenIcon;
  const drawing = copy ? (
    <Drawing icon={place.chosenIcon ?? place.icon} size={size} color={ink} filled={fills} />
  ) : (
    <>
      <View style={place.chosenIcon && on && !lifts && variant !== "float" && fixed.gone}><Drawing icon={place.icon} size={size} color={ink} /></View>
      {(fills || place.chosenIcon) && (variant === "bar" || printed) && <Rising on={on} across={across}><Drawing icon={place.chosenIcon ?? place.icon} size={size} color={printed ? colors.onAccent : colors.accentInk} filled={fills} /></Rising>}
    </>
  );
  const badge = <Badge badge={place.badge} square={printed} ground={copy ? blend(colors.accent, "#ffffff", 0.08) : printed ? (styles.print.backgroundColor as string) : colors.surface} fill={copy ? colors.onAccent : colors.accent} ink={copy ? colors.accent : colors.onAccent} />;
  const box = { width: across, height: across };
  const key = lifts ? <Lifted now={now} middle={x + width / 2} style={box}>{drawing}{badge}</Lifted> : slides ? <Lowered low={low} by={8.5 * grown} style={box}>{drawing}{badge}</Lowered> : <View style={box}>{drawing}{badge}</View>;

  const element = useRef<ComponentRef<typeof Letters>>(null);
  useLayoutEffect(() => {
    // Asked before it's on the screen, or everything would be put somewhere else a moment later.
    const own = (element.current as unknown as { offsetWidth?: number } | null)?.offsetWidth;
    if (own && !copy) onWord(id, own);
  });
  // The longest there is still fits: it's drawn that much smaller. And at the end of the row it stands a little aside, not over the edge.
  const room = slides ? width - 8 : tight ? Math.min(most - 16, 3 * width) : Infinity;
  const small = word > room ? room / word : 1;
  const middle = x + width / 2;
  const aside = tight && !slides ? between(middle, (word * small) / 2 + 8, most - (word * small) / 2 - 8) - middle : 0;
  const said = (
    <Text
      ref={element}
      size={row ? "small" : "micro"}
      weight={printed ? "semibold" : "medium"}
      numberOfLines={1}
      onLayout={copy ? undefined : (event) => onWord(id, event.nativeEvent.layout.width)}
      style={[{ color: strong }, !row && { lineHeight: 14 * grown }, (small < 1 || aside !== 0) && { transform: [{ translateX: aside }, { scale: small }] }]}
    >
      {place.label}
    </Text>
  );
  const inside = (
    <>
      {key}
      {row ? said : <View style={[fixed.word, { height: 14 * grown }]}><Fading low={low} tight={tight} style={fixed.free}>{said}</Fading></View>}
    </>
  );
  const layout = [fixed.full, fixed.content, row && fixed.row, variant === "bar" && fixed.barred, lifts && fixed.lifts];
  const placed = [fixed.cell, { height: high, width, transform: [{ translateX: x }] }, { direction }, stands];
  if (copy) return <Animated.View style={placed}><View style={layout}>{inside}</View></Animated.View>;

  const news = !waits(place.badge) ? undefined : place.badge === true ? t.somethingNew : t.newOnes(place.badge as number | string);
  const pressed = (
    <Press
      ref={(element) => keep(index, element)}
      testID={testID}
      role={ios ? "button" : "tab"}
      aria-selected={on}
      aria-label={[place.name ?? place.label, news].filter(Boolean).join(", ")}
      ringInside={!printed}
      onPress={() => onPress(index)}
      onLongPress={onHold && (() => onHold(index))}
      style={[layout, !printed && (variant === "float" ? styles.round : styles.place)]}
    >
      {inside}
    </Press>
  );
  return (
    <Animated.View style={placed} {...(ios && { accessibilityShowsLargeContentViewer: true, accessibilityLargeContentTitle: place.label })}>
      {printed ? <Printed on={on}>{pressed}</Printed> : pressed}
    </Animated.View>
  );
});

/** What stands in the cut is lifted out of the bar, and what comes near it makes way. */
function Lifted({ now, middle, style, children }: { now: Travels["now"]; middle: number; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const near = useAnimatedStyle(() => {
    const close = Math.max(0, 1 - Math.abs(now.value.at - middle) / 44);
    return { opacity: Math.max(0, 1 - close * 1.6), transform: [{ translateY: close * 14 }, { scale: 1 - close * 0.4 }] };
  }, needs([now, middle]));
  return <Animated.View style={[style, near]}>{children}</Animated.View>;
}

/** An icon with no word under it stands in the middle. */
function Lowered({ low, by, style, children }: { low: SharedValue<number>; by: number; style: StyleProp<ViewStyle>; children: ReactNode }) {
  return <Animated.View style={[style, useAnimatedStyle(() => ({ transform: [{ translateY: low.value * by }] }), needs([low, by]))]}>{children}</Animated.View>;
}
function Fading({ low, tight, style, children }: { low: SharedValue<number>; tight: boolean; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const said = useAnimatedStyle(() => ({ opacity: tight ? between(1 - 2 * low.value, 0, 1) : 1 }), needs([low, tight]));
  return <Animated.View style={[style, said]}>{children}</Animated.View>;
}

/** A printed key. The one you're in is down, on the block it stood above. */
function Printed({ on, children }: { on: boolean; children: ReactNode }) {
  const { motion } = useTheme();
  const styles = useStyles();
  const still = useStill();
  const down = useSharedValue(on ? 1 : 0);
  useLayoutEffect(() => {
    down.value = on ? easeTo(1, still ? 0 : 60) : springTo(0, { ...motion.springs.quick, precision: 0.01, still });
  }, [on, still, motion, down]);
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: down.value * STEP }, { translateY: down.value * STEP }] }), needs([down]));
  const colour = useAnimatedStyle(() => ({ opacity: down.value }), needs([down]));
  return (
    <>
      <View style={[styles.print, fixed.print]} />
      <Animated.View style={[fixed.full, styles.key, place]}>
        <Animated.View style={[styles.down, colour]} />
        {children}
      </Animated.View>
    </>
  );
}

const fixed = StyleSheet.create({
  root: { pointerEvents: "box-none" },
  over: { position: "absolute", left: 0, right: 0, bottom: 0 },
  through: { justifyContent: "flex-end", pointerEvents: "box-none" },
  // What was measured counts from the left whichever way it reads, and so has all that's put there.
  stage: { alignSelf: "center", direction: "ltr", pointerEvents: "box-none" },
  quiet: { pointerEvents: "none" },
  hollow: { backgroundColor: "transparent" },
  clip: { overflow: "hidden" },
  pill: { borderRadius: 999 },
  light: { position: "absolute", top: 0, left: 0, right: 0, height: 1 },
  cell: { position: "absolute", top: 0, left: 0 },
  full: { flexGrow: 1, alignSelf: "stretch" },
  content: { alignItems: "center", justifyContent: "center", gap: 3 },
  row: { flexDirection: "row", gap: 10 },
  barred: { paddingBottom: 4 },
  lifts: { paddingTop: 4 },
  word: { alignSelf: "stretch" },
  // As wide as it wants to be, whatever there is for it.
  free: { position: "absolute", top: 0, bottom: 0, left: -160, right: -160, alignItems: "center" },
  gone: { opacity: 0 },
  beam: { position: "absolute", bottom: 0, left: -FAN / 2, width: FAN, transformOrigin: "50% 100%" },
  drop: { position: "absolute", left: 0, top: INSET, overflow: "hidden", pointerEvents: "none" },
  within: { position: "absolute", left: 0, top: 0 },
  strip: { position: "absolute", top: -OVER, bottom: 0, left: 0, right: 0, direction: "ltr" },
  ball: { position: "absolute", left: 0, top: -27, width: BALL, height: BALL, pointerEvents: "none" },
  carried: { position: "absolute", left: (BALL - 24) / 2, top: (BALL - 24) / 2, width: 24, height: 24 },
  rising: { position: "absolute", top: -EDGE, bottom: -EDGE, left: -EDGE, right: -EDGE, overflow: "hidden" },
  risen: { position: "absolute", top: EDGE, left: EDGE },
  badge: { position: "absolute" },
  count: { alignItems: "center", justifyContent: "center" },
  doing: { position: "absolute", top: 0, alignItems: "center", justifyContent: "center" },
  round: { width: ROUND, height: ROUND, alignItems: "center", justifyContent: "center" },
  print: { position: "absolute", top: STEP, left: STEP, right: -STEP, bottom: -STEP },
});

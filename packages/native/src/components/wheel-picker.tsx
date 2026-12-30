"use client";

import { createContext, memo, use, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, StyleSheet, View, type AccessibilityActionEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture, type PanGestureActiveEvent } from "react-native-gesture-handler";
import Animated, { cancelAnimation, useAnimatedReaction, useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";

import { useTextScale } from "../icons/icon";
import { upright } from "../lib/browser";
import { feel } from "../lib/feel";
import { noOutline, useFocusRing } from "../lib/focus";
import { needs, needsOnWeb } from "../lib/needs";
import { useOwn, useSteady } from "../lib/own";
import { between, project, rubberband, speedOf, unrubberband } from "../lib/physics";
import { springTo } from "../lib/spring";
import { useStill } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { useField } from "./field";
import { Text } from "./text";

/** A row's height, and how much of the drum it takes. The drum is as big as that makes it. */
const [ROW, ANGLE] = [36, 21];
const RADIUS = ROW / ((ANGLE * Math.PI) / 180);
/** Nothing past this is drawn: it's round the back. */
const EDGE = 84;
/** How far away it's seen from: what's near the back looks a little smaller. */
const EYE = 520;
/** How far it goes past an end, for a hand that is this far past it, in points. */
const [OVER, GIVE] = [26, 0.4];
/** As many rows as there ever are. On a longer list the ones round the back are given other words, long before they're seen again. */
const SLOTS = 25;
/** How many go by before that's done. */
const TURN = 4;
/** The part of the band that's its edge. */
const RIM = 2;
/** The words on it grow with the phone's own setting up to here. It's a shape, and past this it wouldn't fit beside another. */
const LARGEST = 1.5;

export type WheelOption = { value: string; label: string };

export type WheelPickerProps = Omit<ViewProps, "children" | "style"> & {
  /** What's being chosen. Read aloud before the row in the middle. In a Field, whose label says so, it can be left out. */
  label?: string;
  /** Words, or words with a value of their own. */
  options: readonly (WheelOption | string)[];
  value?: string;
  defaultValue?: string;
  /** For every row that passes the middle. */
  onValueChange?: (value: string) => void;
  /** Once, when it comes to rest: the moment to save. */
  onValueCommit?: (value: string) => void;
  /** Goes round: after the last one comes the first, as with minutes. */
  loop?: boolean;
  /** Stays beside the row in the middle, and is read aloud after it: "h", "min". */
  unit?: string;
  /** How many rows show at once: 3, 5 or 7. */
  rows?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** What the wheels of a group take from it, and how large the letters of each could be: all of them are as large as the smallest. */
const Joined = createContext<{ label?: string; disabled: boolean; largest: number; onFit: (wheel: string, largest: number) => void } | null>(null);

const useStyles = makeStyles(({ colors, edges, radius }) => {
  const corner = Math.min(radius.control, 12);
  return {
    band: { ...edges.raised, borderRadius: corner },
    // The face of the band once more, inside of its edge. It hides the quiet rows that go behind it, and the strong ones are only seen on it: so a row changes as it crosses the edge, and not all at once.
    cover: { backgroundColor: colors.control, backgroundImage: edges.raised.backgroundImage, borderRadius: Math.max(0, corner - RIM) },
    ring: { borderRadius: corner },
  };
});

/** How far an index is from a place, the short way round if the list goes round. */
const distance = (index: number, place: number, cycle: number) => {
  "worklet";
  const away = index - place;
  return cycle ? away - Math.round(away / cycle) * cycle : away;
};
const wrap = (place: number, count: number) => {
  "worklet";
  return ((place % count) + count) % count;
};

/** The same list for as long as it says the same, so that one written where it's used isn't a new one each time. */
function useList(options: WheelPickerProps["options"]) {
  const list = useRef<WheelOption[]>([]);
  const next = options.map((option) => (typeof option === "string" ? { value: option, label: option } : option));
  if (next.length !== list.current.length || next.some(({ value, label }, index) => value !== list.current[index]!.value || label !== list.current[index]!.label)) list.current = next;
  return list.current;
}

/** Who's moving it. What it passes is only news when that's a hand, or the throw it gave. */
type Mover = "nobody" | "hand" | "throw";
type Drum = { count: number; first: number; round: boolean; row: number; tall: number; disabled: boolean; testID?: string; onPass: (place: number, news: boolean) => void; onRest: (place: number) => void };

/** The hand's side of a drum, which is all on the thread that draws: JavaScript is told which row goes by, and doesn't move it. */
function useDrum({ count, first, round, row, tall, disabled, testID, onPass, onRest }: Drum) {
  const still = useStill();
  /** Which row is in the middle. A list that goes round is counted on, without wrapping. */
  const at = useSharedValue(first);
  const target = useSharedValue(first);
  const mover = useSharedValue<Mover>("nobody");
  const turning = useSharedValue(false);
  const held = useSharedValue(false);
  /** Whether something still has to be done with it once the finger's gone. */
  const owed = useSharedValue(false);
  /** Whether it was turning as it was touched, and where to if it wasn't a hand that had sent it. */
  const caught = useSharedValue(false);
  const sent = useSharedValue<number | null>(null);
  const from = useSharedValue(first);
  const moved = useSharedValue(0);
  /** The last that was told of. */
  const passed = useSharedValue(first);

  const moves = useMemo(() => {
    const inside = (place: number) => {
      "worklet";
      return round ? place : between(place, 0, Math.max(0, count - 1));
    };
    const go = (to: number, by: Mover, spring: { response: number; velocity?: number }, once = false) => {
      "worklet";
      mover.value = by;
      target.value = to;
      turning.value = true;
      at.value = springTo(to, { ...spring, precision: 0.002, still: still || once }, (there) => {
        "worklet";
        if (!there) return;
        turning.value = false;
        if (mover.value !== "throw") return;
        mover.value = "nobody";
        scheduleOnRN(onRest, to);
      });
    };
    return {
      inside,
      go,
      /** Lets it go at a speed, in rows a second. */
      letGo: (speed: number) => {
        "worklet";
        const thrown = Math.abs(speed) >= 1.5;
        const to = inside(Math.round(at.value + (thrown ? project(speed, 0.995) : 0)));
        const way = to - at.value;
        // On this spring a speed and a distance that agree make one long, even slowing down, with no pull at the end of it.
        const response = thrown && way * speed > 0 ? between((2 * Math.PI * way) / speed, 0.35, 3) : 0.35;
        go(to, "throw", { response, velocity: speed });
      },
      /** Turned by anything but the hand on it, it goes the short way round. In a hand it stays there: where it's let go is what counts. */
      show: (index: number, once: boolean) => {
        "worklet";
        if (held.value) return;
        const here = Math.round(turning.value ? target.value : at.value);
        go(round ? here + distance(index, here, count) : index, "nobody", { response: 0.45 }, once);
      },
    };
  }, [count, round, still, onRest, at, target, mover, turning, held]);

  const [onPan, onTap] = useMemo(() => {
    const { inside, go, letGo } = moves;
    const settle = () => {
      "worklet";
      if (sent.value !== null) go(sent.value, "nobody", { response: 0.45 });
      else letGo(0);
    };
    return [
      {
        ...upright,
        testID,
        enabled: !disabled,
        // It has the finger before the page would scroll, or a sheet it's in would come down.
        activeOffsetY: [-4, 4] as [number, number],
        failOffsetX: [-16, 16] as [number, number],
        onBegin: () => {
          "worklet";
          // Caught, even in the middle of a throw. Turned by something else, it's stopped by a press but goes on afterwards, unless it's dragged.
          caught.value = turning.value && Math.abs(target.value - at.value) > 0.05;
          sent.value = caught.value && mover.value === "nobody" ? target.value : null;
          if (mover.value !== "nobody") mover.value = "hand";
          held.value = true;
          owed.value = true;
          turning.value = false;
          cancelAnimation(at);
        },
        onActivate: () => {
          "worklet";
          mover.value = "hand";
          // Past an end, the hand would be further away than it's drawn.
          const kept = inside(at.value);
          from.value = kept + unrubberband((at.value - kept) * row, OVER, GIVE) / row;
        },
        onUpdate: (event: PanGestureActiveEvent) => {
          "worklet";
          moved.value = Date.now();
          const wanted = from.value - event.translationY / row;
          const kept = inside(wanted);
          at.value = kept + rubberband((wanted - kept) * row, OVER, GIVE) / row;
        },
        onDeactivate: (event: PanGestureActiveEvent & { canceled?: boolean }) => {
          "worklet";
          owed.value = false;
          held.value = false;
          letGo(event.canceled ? 0 : -speedOf(event.velocityY, moved.value) / row);
        },
        onFinalize: () => {
          "worklet";
          held.value = false;
          if (!owed.value) return;
          owed.value = false;
          // Touched while it stood still, there's nothing to go on with.
          if (caught.value) settle();
        },
      },
      {
        ...upright,
        testID: testID && `${testID}-tap`,
        enabled: !disabled,
        maxDuration: 100_000,
        maxDistance: 4,
        onActivate: (event: { y: number }) => {
          "worklet";
          owed.value = false;
          held.value = false;
          if (caught.value) return settle();
          // Pressed on a row, that one comes to the middle.
          const high = between((event.y - tall / 2) / (RADIUS * (row / ROW)), -1, 1);
          const pressed = Math.round((Math.asin(high) * 180) / Math.PI / ANGLE);
          if (pressed) go(inside(Math.round(at.value) + pressed), "throw", { response: 0.36 });
        },
      },
    ];
  }, [moves, testID, disabled, row, tall, at, target, mover, turning, held, owed, caught, sent, from, moved]);
  const pan = usePanGesture(onPan);
  const tap = useTapGesture(onTap);

  useAnimatedReaction(
    () => moves.inside(Math.round(at.value)),
    (place) => {
      if (place === passed.value) return;
      passed.value = place;
      const news = mover.value !== "nobody";
      if (news) feel(!round && (place === 0 || place === count - 1) ? "tap" : "tick");
      scheduleOnRN(onPass, place, news);
    },
    needsOnWeb([moves, round, count, onPass, at, mover, passed]),
  );
  return { at, gesture: useSimultaneousGestures(pan, tap), show: moves.show };
}

/** The room at each side of a row's words. */
const ASIDE = 12;
/**
 * How many times larger than usual the letters can be for the longest word to
 * fit. Next to another, a wheel with letters twice their size would be cut, and
 * a word that's cut can't be chosen.
 */
function useFit(largest: number) {
  const [fits, setFits] = useState(largest);
  /** How wide the widest is with letters as large as they get, and how much there is for it. */
  const widths = useRef(new Map<number, number>());
  const room = useRef(0);
  const work = () => {
    const wide = Math.max(0, ...widths.current.values());
    if (wide && room.current) setFits(Math.max(1, Math.min(largest, Math.floor(((room.current - 2 * ASIDE) / wide) * largest * 50) / 50)));
  };
  return {
    fits: Math.min(fits, largest),
    onRoom: (width: number) => {
      room.current = width;
      work();
    },
    onWide: (index: number, width: number) => {
      widths.current.set(index, width);
      work();
    },
  };
}

type RowsProps = { at: SharedValue<number>; labels: readonly string[]; cycle: number; row: number; tall: number; largest: number };

/** One row on the far side of the glass: where it is on the drum when it's this many rows from the middle. */
const Far = memo(function Far({ index, label, at, cycle, row, tall, largest }: Omit<RowsProps, "labels"> & { index: number; label: string }) {
  const place = useAnimatedStyle(() => {
    const angle = distance(index, at.value, cycle) * ANGLE;
    if (Math.abs(angle) > EDGE) return { opacity: 0, transform: [{ translateY: 0 }, { scaleX: 1 }, { scaleY: 1 }] };
    const turned = (angle * Math.PI) / 180;
    const radius = RADIUS * (row / ROW);
    const facing = Math.cos(turned);
    const size = EYE / (EYE + radius * (1 - facing));
    const y = radius * Math.sin(turned) * size;
    // It fades as it goes round, and again as it comes to where the drum ends.
    const seen = Math.max(0, facing) ** 1.6 * between((tall / 2 - Math.abs(y)) / (0.52 * (tall / 2)), 0, 1);
    return { opacity: seen, transform: [{ translateY: y }, { scaleX: size }, { scaleY: size * facing }] };
  }, needs([index, at, cycle, row, tall]));
  return (
    <Animated.View style={[fixed.row, { top: (tall - row) / 2, height: row }, place]}>
      <Text size="title" weight="regular" tone="ink2" tabular numberOfLines={1} maxFontSizeMultiplier={largest} style={fixed.words}>{label}</Text>
    </Animated.View>
  );
});

/** The same rows as the band shows them. There's hardly a curve in it, so they're one strip that slides. */
const Near = memo(function Near({ at, labels, cycle, row, tall, largest }: RowsProps) {
  const place = useAnimatedStyle(() => ({ transform: [{ translateY: -(cycle ? wrap(at.value, cycle) : at.value) * row }] }), needs([at, cycle, row]));
  return (
    <View style={[fixed.near, { top: (tall - row) / 2, height: row }]}>
      <Animated.View style={place}>
        {/* Where it goes round, the first comes after the last as well. */}
        {(cycle ? [...labels, labels[0]!] : labels).map((label, index) => (
          <View key={index} style={[fixed.strong, { height: row }]}>
            <Text size="title" weight="semibold" tabular numberOfLines={1} maxFontSizeMultiplier={largest} style={fixed.words}>{label}</Text>
          </View>
        ))}
      </Animated.View>
    </View>
  );
});

/**
 * A drum of choices to throw. It keeps the speed it's let go at, slows as it
 * would if it were real, and always stops on a row: the hand feels each go by.
 * Press a row to bring it to the middle. For a time or a short list. In a page
 * it's the wheel that turns under a finger, and not the page that scrolls.
 */
export function WheelPicker({ label, options, value, defaultValue, onValueChange, onValueCommit, loop = false, unit, rows = 5, disabled: off, style, accessibilityHint, onFocus, onBlur, ...props }: WheelPickerProps) {
  const joined = use(Joined);
  const field = useField({ "aria-label": label, accessibilityHint, disabled: off ?? joined?.disabled });
  const list = useList(options);
  const id = useId();
  const styles = useStyles();
  const ring = useFocusRing({ inside: joined !== null });
  const large = Math.min(useTextScale(), LARGEST);
  const count = list.length;
  const round = loop && count > rows;
  const [now, change] = useOwn(value, defaultValue ?? list[0]?.value ?? "", onValueChange);
  const at = Math.max(0, list.findIndex((option) => option.value === now));
  const [first] = useState(at);
  /** What's in the middle, give or take, for the words of a list longer than there are rows. */
  const [near, setNear] = useState(first);
  /** The row the app was last told of, and all of those since it came to rest. */
  const told = useRef(at);
  const lately = useRef(new Set<number>());
  /** How many times it has come to rest. */
  const [rests, setRests] = useState(0);
  const counted = useRef(0);

  const row = ROW * large;
  const tall = Math.round(2 * RADIUS * large * Math.sin((Math.min(EDGE, (rows / 2) * ANGLE) * Math.PI) / 180));
  const whole = count <= SLOTS;
  const cycle = whole ? (round ? count : 0) : SLOTS;
  const labels = useMemo(() => {
    if (whole) return list.map((option) => option.label);
    return Array.from({ length: SLOTS }, (_, slot) => {
      const place = near + distance(slot, near, SLOTS);
      return list[round ? wrap(place, count) : place]?.label ?? "";
    });
  }, [whole, list, near, round, count]);

  const onPass = useSteady((place: number, news: boolean) => {
    if (!whole) setNear(Math.round(place / TURN) * TURN);
    const passed = wrap(place, count);
    const option = list[passed];
    if (!news || !option) return;
    told.current = passed;
    lately.current.add(passed);
    change(option.value);
  });
  const turnTo = useRef<(to: number, once: boolean) => void>(() => {});
  const onRest = useSteady((place: number) => {
    const option = list[wrap(place, count)];
    if (option) onValueCommit?.(option.value);
    setRests((now) => now + 1);
  });
  const { at: middle, gesture, show } = useDrum({ count, first, round, row, tall, disabled: field.disabled, testID: props.testID, onPass, onRest });
  turnTo.current = (to, once) => {
    told.current = to;
    scheduleOnUI(show, to, once);
  };

  // Changed by anything but the hand on it, it turns there. An app that's behind and still says what went by a moment ago isn't asking for that. Once it's at rest what the app says is true, and if it said no, it goes back.
  useEffect(() => {
    if (counted.current !== rests) lately.current.clear();
    counted.current = rests;
    if (told.current !== at && !lately.current.has(at)) turnTo.current(at, false);
  }, [at, count, rests]);

  /** From a screen reader or a keyboard: this many rows on. */
  const step = (by: number, once: boolean) => {
    const to = round ? wrap(told.current + by, count) : between(told.current + by, 0, count - 1);
    const option = list[to];
    if (!option || to === told.current) return;
    turnTo.current(to, once);
    change(option.value);
    onValueCommit?.(option.value);
  };
  const keys: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: rows, PageUp: -rows, Home: -told.current, End: count - 1 - told.current };
  /** The few that could be the widest, laid under one another without being seen, so that the drum is as wide as its widest row. */
  const widest = useMemo(() => [...list].sort((one, other) => other.label.length - one.label.length).slice(0, 3), [list]);
  const { fits, onRoom, onWide } = useFit(large);
  const onFit = joined?.onFit;
  useEffect(() => onFit?.(id, fits), [onFit, id, fits]);
  useEffect(() => () => onFit?.(id, LARGEST), [onFit, id]);
  const largest = Math.min(fits, joined?.largest ?? LARGEST);
  const lane = { top: (tall - row) / 2, height: row };
  const said = list[at]?.label ?? "";
  return (
    <GestureDetector gesture={gesture}>
      <View
        {...props}
        accessible
        accessibilityRole="adjustable"
        // Only a browser says the name of a group before what's in it.
        aria-label={joined?.label && Platform.OS !== "web" ? [joined.label, label].filter(Boolean).join(", ") : field.named["aria-label"]}
        accessibilityHint={joined ? accessibilityHint : field.named.accessibilityHint}
        aria-disabled={field.disabled || undefined}
        aria-valuemin={0}
        aria-valuemax={Math.max(0, count - 1)}
        aria-valuenow={at}
        aria-valuetext={unit ? `${said} ${unit}` : said}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }: AccessibilityActionEvent) => !field.disabled && step(nativeEvent.actionName === "increment" ? 1 : -1, false)}
        {...(Platform.OS === "web" && {
          focusable: !field.disabled,
          tabIndex: field.disabled ? -1 : 0,
          onKeyDown: (event: { nativeEvent: { key: string }; preventDefault: () => void }) => {
            const by = keys[event.nativeEvent.key];
            if (by === undefined || field.disabled) return;
            event.preventDefault();
            step(by, true);
          },
        })}
        onFocus={(event) => {
          ring.onFocus(event);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          ring.onBlur();
          onBlur?.(event);
        }}
        style={[fixed.wheel, { height: tall, minWidth: (joined ? 52 : 64) * large }, joined ? fixed.shares : fixed.alone, field.disabled && fixed.off, style, noOutline]}
      >
        {!joined && <View style={[fixed.band, lane, styles.band]} />}
        <View aria-hidden onLayout={(event) => onRoom(event.nativeEvent.layout.width)} style={fixed.column}>
          {widest.map((option) => <Text key={option.value} size="title" weight="semibold" tabular numberOfLines={1} maxFontSizeMultiplier={LARGEST} style={fixed.widest}>{option.label}</Text>)}
          {/* And once more with all the room there is, when the letters are so large that it might not fit. */}
          {large > 1 && (
            <View style={fixed.unseen}>
              <View style={fixed.wide}>
                {widest.map((option, index) => <Text key={option.value} onLayout={(event) => onWide(index, event.nativeEvent.layout.width)} size="title" weight="semibold" tabular numberOfLines={1} maxFontSizeMultiplier={LARGEST}>{option.label}</Text>)}
              </View>
            </View>
          )}
          {labels.map((each, slot) => <Far key={slot} index={slot} label={each} at={middle} cycle={cycle} row={row} tall={tall} largest={largest} />)}
          <View style={[fixed.band, { top: lane.top + RIM, height: row - 2 * RIM }, !joined && { left: RIM, right: unit === undefined ? RIM : 0 }, styles.cover]} />
          {labels.length > 0 && <Near at={middle} labels={labels} cycle={cycle} row={row} tall={tall} largest={largest} />}
        </View>
        {unit !== undefined && <Text aria-hidden size="small" weight="medium" tone="ink2" maxFontSizeMultiplier={LARGEST} style={fixed.unit}>{unit}</Text>}
        {ring.shown && <View style={[fixed.band, lane, styles.ring, ring.style]} />}
      </View>
    </GestureDetector>
  );
}

export type WheelPickerGroupProps = ViewProps & {
  /** What the columns say together: "Leaves at". In a Field, whose label says so, it can be left out. */
  label?: string;
  /** None of its wheels turns. */
  disabled?: boolean;
  /** WheelPickers, side by side. */
  children: ReactNode;
};

/** Several wheels behind one band: hours and minutes, a day and a month. It's as wide as they are, or as wide as its style says, with them in the middle. */
export function WheelPickerGroup({ label, disabled: off, children, style, ...props }: WheelPickerGroupProps) {
  const styles = useStyles();
  const { named, disabled } = useField({ "aria-label": props["aria-label"] ?? label, accessibilityHint: props.accessibilityHint, disabled: off });
  const name = named["aria-label"];
  const lane = { height: ROW * Math.min(useTextScale(), LARGEST) };
  const [fits, setFits] = useState<Record<string, number>>({});
  const onFit = useSteady((wheel: string, fit: number) => setFits((now) => (now[wheel] === fit ? now : { ...now, [wheel]: fit })));
  const largest = Math.min(LARGEST, ...Object.values(fits));
  return (
    <View {...props} {...named} role="group" style={[fixed.group, style]}>
      <View style={fixed.lane}><View style={[lane, styles.band, disabled && fixed.off]} /></View>
      <Joined value={useMemo(() => ({ label: name, disabled, largest, onFit }), [name, disabled, largest, onFit])}>{children}</Joined>
    </View>
  );
}

const web = Platform.OS === "web" && ({ cursor: "grab" } as object);
const fixed = StyleSheet.create({
  wheel: { flexDirection: "row", justifyContent: "center", maxWidth: "100%", userSelect: "none", ...web },
  alone: { alignSelf: "center" },
  shares: { flexShrink: 1 },
  off: { opacity: 0.5 },
  group: { flexDirection: "row", justifyContent: "center", alignSelf: "center", maxWidth: "100%", paddingHorizontal: 8 },
  // Behind the wheels of a group, with the band in the middle of it.
  lane: { ...StyleSheet.absoluteFill, justifyContent: "center", pointerEvents: "none" },
  band: { position: "absolute", left: 0, right: 0, pointerEvents: "none" },
  column: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  unseen: { position: "absolute", width: 0, height: 0, overflow: "hidden" },
  wide: { width: 2000, alignItems: "flex-start" },
  widest: { height: 0, opacity: 0, paddingHorizontal: 16, textAlign: "center" },
  row: { position: "absolute", left: 0, right: 0, justifyContent: "center", paddingHorizontal: ASIDE },
  near: { position: "absolute", left: 0, right: 0, overflow: "hidden" },
  strong: { justifyContent: "center", paddingHorizontal: ASIDE },
  words: { textAlign: "center" },
  unit: { alignSelf: "center", marginStart: -8, paddingEnd: 12 },
});

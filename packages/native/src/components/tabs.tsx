"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, type PanGestureActiveEvent } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import type { IconType } from "../icons/icon";
import { sideways } from "../lib/browser";
import { feel } from "../lib/feel";
import { touch } from "../lib/haptics";
import { isThere } from "../lib/names";
import { needs } from "../lib/needs";
import { useAnswer, useOwn, useSteady } from "../lib/own";
import { project, rubberband, speedOf } from "../lib/physics";
import { Press } from "../lib/press";
import { rove } from "../lib/rove";
import { easeTo, springTo } from "../lib/spring";
import { useWide } from "../lib/wide";
import { useDirection, useForward, useStill, useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { Count } from "./badge";
import { useGlide } from "./glide";
import { Room } from "./room";
import { Strip, useStrip } from "./strip";
import { Text } from "./text";

export type TabItem<T extends string = string> = {
  value: T;
  label: string;
  icon?: IconType;
  /** How many there are of it, already written out. */
  count?: number | string;
  /** What the tab shows. Left out of all of them only the row is drawn, for pages that somebody else shows. */
  content?: ReactNode;
  /** What it's called aloud, where that isn't its label. */
  name?: string;
};

export type TabsProps<T extends string = string> = Omit<ViewProps, "children" | "style"> & {
  /** What the tabs divide. */
  label: string;
  items: readonly TabItem<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  /** Keeps the hidden panels, with whatever was typed in them. */
  keepMounted?: boolean;
  /** A panel comes in from the side its tab is on, and the page makes room for its height. Turn it off for panels that are heavy to draw. */
  slide?: boolean;
  /** A finger on a panel pulls the next one in. Turn it off where something in a panel goes from side to side itself. */
  swipe?: boolean;
  /** As tall as its place instead of as what's in it, for panels that scroll by themselves. */
  fill?: boolean;
  /** The colour it lies on, where that isn't the page's. What's further along the row goes under it. */
  ground?: string;
  style?: StyleProp<ViewStyle>;
};

const [web, ios] = [Platform.OS === "web", Platform.OS === "ios"];
/** The room round a word, for the finger and the ring. It's taken back at the ends, so the words start where the panel does. */
const SIDE = 8;
/** Between two panels while a hand is on them, and how far past its sides one is still seen, for its shadow. */
const [BETWEEN, BLEED] = [24, 12];
/** How far aside a panel comes from when its tab was pressed. */
const ASIDE = 12;
/** How much of the way it has to be heading for, to go there. */
const ENOUGH = 0.4;

const useStyles = makeStyles(({ colors, radius }) => ({
  line: { position: "absolute", left: 0, right: 0, bottom: 0, height: 1, backgroundColor: colors.line },
  under: { position: "absolute", left: 0, bottom: 0, height: 2, borderRadius: 1, backgroundColor: colors.accent },
  tab: { borderRadius: radius.item },
}));

/**
 * Parts of one thing, one at a time, in the same place. Press one, or pull the
 * next panel in with a finger: the line under the row goes along. When there
 * isn't room for them all the row scrolls. Places of an app are for a TabBar,
 * and two or three views of the same thing for a Segmented.
 */
export function Tabs<T extends string>({ label, items, value, defaultValue, onValueChange, keepMounted = false, slide = true, swipe = true, fill = false, ground, testID, style, ...props }: TabsProps<T>) {
  const [chosen, change] = useOwn<T | undefined>(value, defaultValue ?? items[0]?.value, onValueChange as (value: T | undefined) => void);
  const { colors } = useTheme();
  const styles = useStyles();
  const forward = useForward();
  const here = items.findIndex((item) => item.value === chosen);

  const strip = useStrip();
  const glide = useGlide(here < 0 ? null : chosen, { onGo: strip.show });
  const choose = useSteady((next: string) => {
    if (next !== chosen) change(next as T);
  });
  const press = useSteady((next: string) => {
    if (next !== chosen) touch("tick");
    choose(next);
  });

  const elements = useRef(new Map<string, ComponentRef<typeof View> | null>());
  const keep = useCallback((key: string, element: ComponentRef<typeof View> | null) => void elements.current.set(key, element), []);
  const keys = web && {
    onKeyDown: (event: { nativeEvent: { key: string }; target: unknown; preventDefault: () => void }) => {
      // Only from the row: what's in a panel has arrows of its own.
      if (![...elements.current.values()].includes(event.target as never)) return;
      const next = rove(event.nativeEvent.key, here, items.length, forward);
      if (next === null) return;
      event.preventDefault();
      if (next !== here) glide.once();
      choose(items[next]!.value);
      elements.current.get(items[next]!.value)?.focus();
    },
  };

  return (
    <View {...props} {...keys} testID={testID} style={[fill ? fixed.fills : fixed.own, style]}>
      <View role="tablist" aria-label={label}>
        <View style={styles.line} />
        <View style={fixed.row}>
          <Strip strip={strip} ground={ground ?? colors.canvas} corner={0} contentStyle={fixed.tabs}>
            <Under glide={glide} testID={testID && `${testID}-line`} />
            {items.map(({ content: _, ...item }, index) => (
              <Tab key={item.value} {...item} on={item.value === chosen} stop={here < 0 ? index === 0 : item.value === chosen} most={strip.narrow} testID={testID && `${testID}-${item.value}`} place={glide.place(item.value)} press={press} keep={keep} />
            ))}
          </Strip>
        </View>
      </View>
      {items.some((item) => isThere(item.content)) && <Panels items={items} chosen={chosen} here={here} keepMounted={keepMounted} slide={slide} swipe={slide && swipe} fill={fill} glide={glide} choose={choose} testID={testID} />}
    </View>
  );
}

type Glides = ReturnType<typeof useGlide>;

/** The line under the one that's chosen, as wide as its words. */
function Under({ glide: { x, width, ready }, testID }: { glide: Glides; testID?: string }) {
  const styles = useStyles();
  const place = useAnimatedStyle(() => ({ width: Math.max(0, width.value - 2 * SIDE), transform: [{ translateX: x.value + SIDE }] }), needs([x, width]));
  if (!ready) return null;
  return <Animated.View aria-hidden testID={testID} style={[styles.under, place]} />;
}

type TabProps = Omit<TabItem, "content"> & {
  on: boolean;
  /** Where the keyboard comes in. */
  stop: boolean;
  /** The width of a row that scrolls. One word is never wider than that. */
  most: number;
  testID?: string;
  place: ReturnType<Glides["place"]>;
  press: (value: string) => void;
  keep: (key: string, element: ComponentRef<typeof View> | null) => void;
};

const Tab = memo(function Tab({ value, label, icon: Icon, count, name, on, stop, most, testID, place, press, keep }: TabProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const direction = useDirection();
  const ref = useCallback((element: ComponentRef<typeof View> | null) => keep(value, element), [keep, value]);
  return (
    <View onLayout={place} style={[most > 0 && { maxWidth: most }, { direction }]}>
      <Press
        ref={ref}
        testID={testID}
        role={ios ? "button" : "tab"}
        aria-selected={on}
        aria-label={[name ?? label, count].filter((each) => each !== undefined).join(", ")}
        sinks={false}
        ringInside
        onPress={() => press(value)}
        {...(web && { tabIndex: stop ? 0 : -1 })}
        style={[styles.tab, fixed.tab]}
      >
        {Icon && <Icon size={16} color={on ? colors.ink : colors.ink3} />}
        <Text weight="medium" tone={on ? "ink" : "ink3"} numberOfLines={1} style={fixed.words}>{label}</Text>
        {count !== undefined && <Count tone={on ? "accent" : "neutral"}>{count}</Count>}
      </Press>
    </View>
  );
});

/** A panel that's there: where it lies along the way they're all pulled, and which way it goes if it's one that comes or goes. */
type There = { value: string; base: number; way?: number };
type Stage = { here: string | undefined; base: number; enters: number; others: readonly There[] };

type PanelsProps = Required<Pick<TabsProps, "keepMounted" | "slide" | "swipe" | "fill">> & {
  items: readonly TabItem[];
  chosen: string | undefined;
  here: number;
  glide: Glides;
  choose: (value: string) => void;
  testID?: string;
};

/*
 * They all lie along one line, and a hand pulls the line. The next one is only
 * there from when it's pulled at, at the end of the one before. A tab that's
 * pressed puts its panel in the place of the one that was there.
 */
function Panels({ items, chosen, here, keepMounted, slide, swipe, fill, glide, choose, testID }: PanelsProps) {
  const { motion } = useTheme();
  const still = useStill();
  const forward = useForward();
  const { ref, wide, onLayout } = useWide();
  const [stage, setStage] = useState<Stage>({ here: chosen, base: 0, enters: 0, others: [] });
  const shown = useRef(false);

  if (stage.here !== chosen) {
    const pulled = stage.others.find((each) => each.value === chosen && each.way === undefined);
    const was = items.findIndex((item) => item.value === stage.here);
    const way = !slide || was < 0 || here < 0 ? 0 : here < was ? -1 : 1;
    const old: There = { value: stage.here!, base: stage.base, way: pulled ? undefined : -way };
    setStage({ here: chosen, base: pulled ? pulled.base : stage.base, enters: pulled ? 0 : way, others: slide && was >= 0 ? [old] : [] });
  }

  /** How far the line has been pulled, and where it's at rest: that much against the place of the one that's chosen. */
  const pull = useSharedValue(0);
  const rest = useSharedValue(0);
  const at = useSharedValue(here);
  const from = useSharedValue(0);
  const near = useSharedValue(-1);
  const moved = useSharedValue(0);
  const held = useSharedValue(false);
  useLayoutEffect(() => {
    at.value = here;
    rest.value = -stage.base;
  }, [here, stage.base, at, rest]);

  // Once it's all at rest only the one that's chosen is there.
  const pulling = useRef(false);
  const [settled, settle] = useState(0);
  useEffect(() => {
    if (!stage.others.length) return;
    const timer = setTimeout(() => !pulling.current && setStage((now) => ({ ...now, enters: 0, others: [] })), motion.slow + 80);
    return () => clearTimeout(timer);
  }, [stage, settled, motion]);

  const bring = useSteady((index: number, base: number) => {
    pulling.current = true;
    const next = items[index];
    if (!next) return;
    setStage((now) => (now.others.some((each) => each.value === next.value && each.way === undefined) ? now : { ...now, others: [...now.others.filter((each) => each.value !== next.value), { value: next.value, base }] }));
  });
  const back = useSteady(() => {
    pulling.current = false;
    at.value = here;
    rest.value = -stage.base;
    pull.value = springTo(-stage.base, { ...motion.springs.slow, still });
    glide.back();
    settle((now) => now + 1);
  });
  const arrived = useAnswer<number>(here, back);
  const leave = useSteady((index: number | null) => {
    pulling.current = false;
    const next = index === null ? undefined : items[index];
    if (!next) return settle((now) => now + 1);
    glide.throwTo(next.value);
    choose(next.value);
  });

  const count = items.length;
  const names = items.map((item) => item.value).join("\n");
  const step = wide + BETWEEN;
  const { x: line, width: lineWide, all, held: lineHeld } = glide;
  const pan = usePanGesture(
    useMemo(() => {
      const keys = names.split("\n");
      const follow = (away: number, next: number) => {
        "worklet";
        const [one, other] = [all.value[keys[at.value]!], all.value[keys[next]!]];
        const share = Math.min(1, Math.abs(away) / step);
        if (!one) return;
        line.value = one.x + ((other ?? one).x - one.x) * share;
        lineWide.value = one.width + ((other ?? one).width - one.width) * share;
      };
      return {
        ...sideways,
        testID: testID && `${testID}-panel`,
        enabled: swipe && count > 1 && wide > 0,
        // Along is its own, and up and down is still the page's.
        activeOffsetX: [-12, 12] as [number, number],
        failOffsetY: [-12, 12] as [number, number],
        onActivate: ({ translationX }: PanGestureActiveEvent) => {
          "worklet";
          held.value = true;
          lineHeld.value = true;
          near.value = -1;
          // Caught on its way somewhere, it's taken from there.
          from.value = pull.value - translationX;
        },
        onUpdate: ({ translationX }: PanGestureActiveEvent) => {
          "worklet";
          if (!held.value) return;
          moved.value = Date.now();
          let away = from.value + translationX - rest.value;
          const next = at.value + (away < 0 ? 1 : -1) * forward;
          const there = next >= 0 && next < count;
          // Past the last of them there's nothing to pull in, and it gives a little.
          if (!there) away = rubberband(away, wide, 0.4);
          else if (near.value !== next) {
            near.value = next;
            scheduleOnRN(bring, next, -rest.value + (away < 0 ? step : -step));
          }
          away = Math.max(-step, Math.min(away, step));
          pull.value = rest.value + away;
          follow(there ? away : 0, there ? next : at.value);
        },
        onDeactivate: ({ velocityX, canceled }: PanGestureActiveEvent & { canceled?: boolean }) => {
          "worklet";
          if (!held.value) return;
          held.value = false;
          lineHeld.value = false;
          const away = pull.value - rest.value;
          const velocity = canceled ? 0 : speedOf(velocityX, moved.value);
          const landing = away + project(velocity, 0.995);
          const next = at.value + (away < 0 ? 1 : -1) * forward;
          const goes = !canceled && next >= 0 && next < count && landing * away > 0 && Math.abs(landing) > wide * ENOUGH;
          const goal = goes ? next : at.value;
          const [one, other] = [all.value[keys[at.value]!], all.value[keys[next]!]];
          if (goes) {
            rest.value += away < 0 ? -step : step;
            at.value = next;
            feel("tick");
          }
          const spring = { response: 0.32, still };
          // The line under the row goes with it, as much slower as its way is shorter.
          const slower = one && other ? (other.x - one.x) / (away < 0 ? -step : step) : 0;
          const to = all.value[keys[goal]!];
          if (to) {
            line.value = springTo(to.x, { ...spring, velocity: velocity * slower });
            lineWide.value = springTo(to.width, spring);
          }
          scheduleOnRN(leave, goes ? goal : null);
          pull.value = springTo(rest.value, { ...spring, velocity }, (there) => {
            "worklet";
            if (there && goes) scheduleOnRN(arrived, goal);
          });
        },
      };
    }, [testID, swipe, count, wide, step, names, forward, still, bring, leave, arrived, pull, rest, at, from, near, moved, held, line, lineWide, lineHeld, all]),
  );

  const others = new Map(stage.others.map((each) => [each.value, each]));
  const several = others.size > 0;
  // The first is simply there. Afterwards one comes from its side.
  const enters = shown.current ? stage.enters : 0;
  useEffect(() => void (shown.current = true), []);
  const panels = (
    <View style={[fixed.bleeds, fill && fixed.fills, several && fixed.clip]}>
      <View ref={ref} onLayout={onLayout} style={fill && fixed.fills}>
        {items.map((item) => {
          const now = item.value === stage.here;
          const other = others.get(item.value);
          if (!now && !other && !keepMounted) return null;
          return (
            <Panel key={item.value} label={item.name ?? item.label} pull={pull} base={now ? stage.base : (other?.base ?? 0)} here={now} away={!now && !other} enters={now ? enters : 0} leaves={other?.way} fill={fill} testID={testID && `${testID}-panel-${item.value}`}>
              {item.content}
            </Panel>
          );
        })}
      </View>
    </View>
  );
  return (
    <GestureDetector gesture={pan}>
      <View style={fill && fixed.fills}>{slide && !fill ? <Room watch={chosen}>{panels}</Room> : panels}</View>
    </GestureDetector>
  );
}

type PanelProps = {
  label: string;
  pull: SharedValue<number>;
  base: number;
  /** It's the one that's chosen, and as tall as it is, so is the place for them. */
  here: boolean;
  /** It isn't shown at all, and is only kept. */
  away: boolean;
  /** The side it comes from, and the side it goes to, once a tab is pressed. */
  enters: number;
  leaves?: number;
  fill: boolean;
  testID?: string;
  children: ReactNode;
};

function Panel({ label, pull, base, here, away, enters, leaves, fill, testID, children }: PanelProps) {
  const { motion } = useTheme();
  const still = useStill();
  const reach = useForward() * ASIDE * motion.reach;
  const seen = useSharedValue(away || enters ? 0 : 1);
  const aside = useSharedValue(enters && !still ? enters * reach : 0);
  const first = useRef(true);
  useLayoutEffect(() => {
    const comes = !first.current && here && enters !== 0;
    first.current = false;
    if (away) seen.value = 0;
    else if (leaves !== undefined) {
      seen.value = easeTo(0, motion.leave);
      if (!still) aside.value = easeTo(leaves * reach, motion.press);
    } else {
      // Kept, and shown again: it comes from its side as a new one does.
      if (comes && !still) aside.value = enters * reach;
      seen.value = enters ? easeTo(1, motion.enter) : 1;
      aside.value = springTo(0, { ...motion.springs.quick, precision: 0.1, still });
    }
  }, [away, here, leaves, enters]);
  const place = useAnimatedStyle(() => ({ opacity: seen.value, transform: [{ translateX: base + pull.value + aside.value }] }), needs([seen, base, pull, aside]));
  return (
    <Animated.View role="tabpanel" aria-label={label} aria-hidden={!here || undefined} testID={testID} style={[fixed.panel, fill ? fixed.filled : !here && fixed.aside, !here && fixed.quiet, away && fixed.none, place]}>
      {children}
    </Animated.View>
  );
}

const fixed = StyleSheet.create({
  own: { alignSelf: "stretch", minWidth: 0 },
  fills: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 },
  row: { marginHorizontal: -SIDE },
  tabs: { gap: 4 },
  tab: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingHorizontal: SIDE, paddingVertical: 6 },
  words: { flexShrink: 1, userSelect: "none" },
  bleeds: { marginHorizontal: -BLEED, paddingHorizontal: BLEED },
  clip: { overflow: "hidden" },
  panel: { paddingTop: 16 },
  filled: { ...StyleSheet.absoluteFill },
  aside: { position: "absolute", top: 0, left: 0, right: 0 },
  quiet: { pointerEvents: "none" },
  none: { display: "none" },
});

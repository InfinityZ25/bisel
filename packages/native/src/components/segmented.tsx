"use client";

import { memo, useCallback, useImperativeHandle, useMemo, useRef, useState, type ComponentRef } from "react";
import { Platform, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";

import { useTextScale, type IconType } from "../icons/icon";
import { sideways } from "../lib/browser";
import { seeThrough } from "../lib/color";
import { touch } from "../lib/haptics";
import { useOwn, useSteady } from "../lib/own";
import { Press } from "../lib/press";
import { attend } from "../lib/reader";
import { rove } from "../lib/rove";
import { useForward, useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import { control } from "../theme/tokens";

import type { ButtonSize } from "./button";
import { useField } from "./field";
import { Glide, useGlide, useSlide } from "./glide";
import { Strip, useStrip } from "./strip";
import { Text } from "./text";

export type SegmentedOption<T extends string = string> = {
  value: T;
  /** One or two short words. Without them, give it an icon and a name. */
  label?: string;
  icon?: IconType;
  /** What it's called aloud, where that isn't its label. */
  name?: string;
  disabled?: boolean;
};

export type SegmentedProps<T extends string = string> = Omit<ViewProps, "children" | "style"> & {
  /** What is being chosen. In a Field, whose label says so, it can be left out. */
  label?: string;
  options: readonly SegmentedOption<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  size?: ButtonSize;
  /** As wide as its place, the segments sharing it. */
  full?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** The room between the groove and what runs in it. */
const GAP = 2;
const web = Platform.OS === "web";
const looks = { sm: { text: "caption", icon: 14 }, md: { text: "small", icon: 16 }, lg: { text: "body", icon: 18 } } as const;

const useStyles = makeStyles(({ edges, radius }) => ({
  groove: { ...StyleSheet.absoluteFill, ...edges.channel, borderRadius: radius.control, pointerEvents: "none" },
  corner: { borderRadius: radius.control },
  thumb: { ...edges.raised, borderRadius: Math.max(0, radius.control - GAP) },
  segment: { flexGrow: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 4, borderRadius: Math.max(0, radius.control - GAP) },
}));

/**
 * One of a few, seen side by side: a view, a period, a unit. Two to five short
 * words. Press one, or take the selection along and let it go over another. When
 * there isn't room for them all the row scrolls, and with `full` they share the
 * room there is.
 */
export function Segmented<T extends string>({ label, options, value, defaultValue, onValueChange, size = "md", full = false, disabled: off, style, testID, "aria-label": named, accessibilityHint, ...props }: SegmentedProps<T>) {
  const [chosen, change] = useOwn<T | undefined>(value, defaultValue ?? options[0]?.value, onValueChange as (value: T | undefined) => void);
  const styles = useStyles();
  const forward = useForward();
  // With letters this large the words wouldn't fit in equal shares. They have the room each needs, and the row scrolls.
  const large = useTextScale() > 1.3;
  const shares = full && !large;
  const field = useField({ "aria-label": label ?? named, accessibilityHint, disabled: off });
  // Under the selection while it's being slid, and not chosen yet.
  const [over, setOver] = useState<string | null>(null);
  const usable = options.filter((option) => !option.disabled).map((option) => option.value);
  const current = options.find((option) => option.value === chosen);

  const strip = useStrip();
  const glide = useGlide(current?.value, { onGo: shares ? undefined : strip.show });
  const choose = useSteady((next: string) => {
    if (next !== chosen) change(next as T);
  });
  const press = useSteady((next: string) => {
    if (next !== chosen) touch("tick");
    choose(next);
  });
  const hand = useSlide({ glide, among: usable, strip: shares ? undefined : strip, onOver: setOver, onChoose: choose });

  const elements = useRef(new Map<string, ComponentRef<typeof View> | null>());
  const keep = useCallback((key: string, element: ComponentRef<typeof View> | null) => void elements.current.set(key, element), []);
  const goal = useSteady(() => attend(elements.current.get(current?.value ?? usable[0]!)));
  // A press on the label of its Field comes here.
  useImperativeHandle(field.control, () => ({ focus: goal }), [goal]);
  const keys = web && {
    onKeyDown: (event: { nativeEvent: { key: string }; preventDefault: () => void }) => {
      const next = rove(event.nativeEvent.key, usable.indexOf(chosen as T), usable.length, forward);
      if (next === null || field.disabled) return;
      event.preventDefault();
      if (usable[next] !== chosen) glide.once();
      choose(usable[next]!);
      elements.current.get(usable[next]!)?.focus();
    },
  };

  const segments = (
    <>
      <Glide glide={glide} testID={testID && `${testID}-thumb`} style={[styles.thumb, (field.disabled || current?.disabled) && fixed.off]} />
      {options.map((option) => (
        <Segment
          key={option.value}
          {...option}
          on={option.value === chosen}
          lit={over === null ? option.value === chosen : option.value === over}
          // With nothing chosen the first is where Tab arrives.
          stop={current ? option.value === chosen : option.value === usable[0]}
          disabled={field.disabled || Boolean(option.disabled)}
          size={size}
          room={shares ? "shares" : full ? "fills" : "own"}
          most={strip.narrow}
          group={field.named["aria-label"]}
          testID={testID && `${testID}-${option.value}`}
          hand={hand}
          place={glide.place(option.value)}
          press={press}
          keep={keep}
        />
      ))}
    </>
  );
  return (
    <View {...props} {...keys} {...field.named} role="radiogroup" aria-disabled={field.disabled || undefined} testID={testID} style={[full ? fixed.full : fixed.fit, style]}>
      <View style={styles.groove} />
      {shares ? (
        <View style={[fixed.clip, fixed.row, styles.corner]}>{segments}</View>
      ) : (
        <Strip strip={strip} ground={styles.groove.backgroundColor as string} corner={styles.corner.borderRadius} contentStyle={[fixed.inside, full && fixed.grows]}>
          {segments}
        </Strip>
      )}
    </View>
  );
}

type SegmentProps = SegmentedOption & {
  on: boolean;
  /** Whether its words are in the strong ink: it's chosen, or it's under what's being slid. */
  lit: boolean;
  stop: boolean;
  disabled: boolean;
  size: ButtonSize;
  /** How wide it is: an equal share, what it needs and some of what's left, or what it needs. */
  room: "shares" | "fills" | "own";
  /** The width of a row that scrolls. One word is never wider than that. */
  most: number;
  /** What's being chosen. A browser says it of the group, and a phone goes straight to the segments. */
  group?: string;
  testID?: string;
  hand: ReturnType<typeof useSlide>;
  place: ReturnType<ReturnType<typeof useGlide>["place"]>;
  press: (value: string) => void;
  keep: (key: string, element: ComponentRef<typeof View> | null) => void;
};

const Segment = memo(function Segment({ value, label, icon: Icon, name, on, lit, stop, disabled, size, room, most, group, testID, hand, place, press, keep }: SegmentProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const { text, icon } = looks[size];
  const pan = usePanGesture(useMemo(() => ({ ...hand, testID, enabled: on && !disabled }), [hand, testID, on, disabled]));
  const ref = useCallback((element: ComponentRef<typeof View> | null) => keep(value, element), [keep, value]);
  return (
    // It's the one that's measured: the detector between the two has no size of its own.
    <View onLayout={place} style={[fixed.cell, { minHeight: control[size].height - 2 * GAP }, room === "shares" ? fixed.share : [room === "fills" && fixed.grows, most > 0 && { maxWidth: most - 2 * GAP }], on && sideways]}>
      <GestureDetector gesture={pan}>
        <Press
          ref={ref}
          testID={testID}
          role="radio"
          aria-checked={on}
          aria-label={name ?? label}
          accessibilityHint={web ? undefined : group}
          disabled={disabled}
          sinks={false}
          ringInside
          // The one that's chosen has nothing left to do, and it's the selection under it that sinks.
          tint={on ? undefined : seeThrough(colors.ink, 0.06)}
          hitSlop={GAP}
          onPress={() => press(value)}
          {...(web && { tabIndex: stop && !disabled ? 0 : -1 })}
          style={[styles.segment, room === "shares" && fixed.tight, disabled && fixed.off]}
        >
          {Icon && <Icon size={icon} color={lit ? colors.ink : colors.ink2} strokeWidth={1.75} />}
          {label !== undefined && (
            <Text size={text} weight="medium" tone={lit ? "ink" : "ink2"} numberOfLines={1} style={fixed.words}>
              {label}
            </Text>
          )}
        </Press>
      </GestureDetector>
    </View>
  );
});

const fixed = StyleSheet.create({
  fit: { alignSelf: "flex-start", maxWidth: "100%" },
  full: { alignSelf: "stretch" },
  clip: { overflow: "hidden" },
  row: { flexDirection: "row", padding: GAP },
  inside: { padding: GAP },
  cell: { flexShrink: 0 },
  grows: { flexGrow: 1 },
  // Its words are in the middle of their share, so this is only what's kept of it where they hardly fit.
  tight: { paddingHorizontal: 6 },
  share: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  words: { flexShrink: 1, textAlign: "center", userSelect: "none" },
  off: { opacity: 0.5 },
});

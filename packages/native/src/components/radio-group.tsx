"use client";

import { useEffect, useImperativeHandle, useRef, useState, type ComponentRef, type Ref } from "react";
import { StyleSheet, useWindowDimensions, View, type LayoutChangeEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { useTextScale, type IconType } from "../icons/icon";
import { touch } from "../lib/haptics";
import { needs } from "../lib/needs";
import { useOwn } from "../lib/own";
import { Press } from "../lib/press";
import { attend } from "../lib/reader";
import { easeTo, springTo } from "../lib/spring";
import { useStill, useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { Choice, Mark, useAcross, useDown, Watched } from "./choice";
import { useField } from "./field";
import { Glide, useGlide } from "./glide";
import { Text } from "./text";

export type RadioOption<T extends string = string> = {
  value: T;
  label: string;
  /** What choosing it means, in a line. */
  description?: string;
  /** Before the words. Only on a card. */
  icon?: IconType;
  /** Can't be chosen now, but is there to be seen. */
  disabled?: boolean;
};

export type RadioGroupProps<T extends string = string> = Omit<ViewProps, "children" | "style"> & {
  /** What is being chosen, over the options. In a Field, whose label says so, it's left out. */
  label?: string;
  options: readonly RadioOption<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  /** "cards" gives each choice a surface of its own, for the ones worth reading. */
  variant?: "list" | "cards";
  /** Help that's worth reading before choosing. */
  hint?: string;
  /** Every one of them is off. */
  disabled?: boolean;
  /** Wrong: one has to be chosen and none is. In a Field, its error says so. */
  invalid?: boolean;
  style?: StyleProp<ViewStyle>;
};

const useStyles = makeStyles(({ colors, edges, radius }) => {
  const chosen = { backgroundColor: colors.accentSoft, borderRadius: radius.card, outlineStyle: "solid", outlineWidth: 2, outlineOffset: 0, outlineColor: colors.accent } as const;
  return {
    face: { ...StyleSheet.absoluteFill, ...edges.card, borderRadius: radius.card },
    chosen,
    chosenFace: { ...StyleSheet.absoluteFill, ...chosen },
    card: { borderRadius: radius.card },
    dot: { backgroundColor: colors.onAccent, borderRadius: 999 },
  };
});

/** How narrow a card may get before there's one less in a line. */
const LEAST = 176;

/** The dot of the one that's chosen, which grows from its centre. */
function Dot({ on }: { on: boolean }) {
  const { motion } = useTheme();
  const still = useStill();
  const styles = useStyles();
  const across = useAcross();
  const grown = useSharedValue(on ? 1 : 0.2);
  useEffect(() => {
    grown.value = on ? springTo(1, { ...motion.springs.quick, precision: 0.005, still }) : easeTo(0.2, motion.leave);
  }, [on, motion, still, grown]);
  const size = useAnimatedStyle(() => ({ transform: [{ scale: still ? 1 : grown.value }] }), needs([grown, still]));
  return <Animated.View style={[styles.dot, { width: (across * 7) / 18, height: (across * 7) / 18 }, size]} />;
}

type OptionProps = { option: RadioOption; on: boolean; disabled: boolean; invalid: boolean; onPick: () => void; ref?: Ref<ComponentRef<typeof View>> };
const said = ({ option, on, disabled }: OptionProps) => ({ role: "radio", "aria-label": option.label, accessibilityHint: option.description, "aria-checked": on, disabled }) as const;

function Row(props: OptionProps) {
  const { option, on, disabled, invalid, onPick, ref } = props;
  const press = useDown(disabled, 0);
  return <Choice ref={ref} {...said(props)} onPress={onPick} press={press} label={option.label} description={option.description} mark={<Mark round on={on} down={press.down} invalid={invalid}><Dot on={on} /></Mark>} />;
}

/** A surface that gives way to the selection when that gets here, which lies under all of them. `glides` is whether it's there yet. */
function CardOption({ glides, ...props }: OptionProps & { glides: boolean }) {
  const { option, on, disabled, invalid, onPick, ref } = props;
  const { colors, motion } = useTheme();
  const styles = useStyles();
  const press = useDown(disabled, 0);
  const bare = useSharedValue(on ? 0 : 1);
  useEffect(() => {
    bare.value = easeTo(on ? 0 : 1, motion.leave);
  }, [on, motion, bare]);
  const surface = useAnimatedStyle(() => ({ opacity: bare.value }), needs([bare]));
  const { icon: Icon } = option;
  // With letters half as large again there's no room between two marks for a long word, so they go over it.
  const tall = useTextScale() >= 1.5 && Icon !== undefined;
  const words = (
    <View style={tall ? fixed.under : fixed.words}>
      <Text weight="medium" style={fixed.still}>{option.label}</Text>
      {option.description !== undefined && <Text size="caption" tone="ink2" style={[fixed.still, fixed.more]}>{option.description}</Text>}
    </View>
  );
  const face = (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, surface]}><View style={styles.face} /></Animated.View>
      {on && !glides && <View style={styles.chosenFace} />}
    </>
  );
  const control = (
    <Watched watch={press.watch}>
      {/* The chosen one has nothing left to do, so it doesn't sink. */}
      <Press ref={ref} {...said(props)} {...press.presses} wide sinks={!on} onPress={onPick} needsOffscreenAlphaCompositing={disabled} style={[styles.card, fixed.card, disabled && fixed.off]}>
        {!disabled && face}
        {Icon && <View style={fixed.icon}><Icon size={18} color={on ? colors.accentInk : colors.ink3} /></View>}
        {tall ? <View style={fixed.words} /> : words}
        <Mark round on={on} down={press.down} invalid={invalid}><Dot on={on} /></Mark>
        {tall && words}
      </Press>
    </Watched>
  );
  // Android clips shadows outside a faded group. Keep the edge outside the
  // composited press while the card is off and has no reason to sink.
  if (!disabled) return control;
  return (
    <>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, fixed.off]}>{face}</View>
      {control}
    </>
  );
}

/** One of a few, all of them in view. On cards the selection slides from one to the next. For many, or where there's little room, use Select. */
export function RadioGroup<T extends string>({ label, options, value, defaultValue, onValueChange, variant = "list", hint, disabled: off, invalid: wrong, style, "aria-label": named, accessibilityHint, ...props }: RadioGroupProps<T>) {
  const [chosen, change] = useOwn<T | undefined>(value, defaultValue, onValueChange as (value: T | undefined) => void);
  const field = useField({ "aria-label": named ?? label, accessibilityHint: accessibilityHint ?? hint, disabled: off, invalid: wrong });
  const styles = useStyles();
  const glide = useGlide(variant === "cards" ? chosen : undefined);
  const wide = useWindowDimensions().width >= 640;
  /** How wide each card is where there's room for some side by side. The last never has a line to itself. */
  const [across, setAcross] = useState<number>();
  const share = (event: LayoutChangeEvent) => {
    const room = event.nativeEvent.layout.width;
    const most = Math.max(1, Math.min(options.length, Math.floor((room + 8) / (LEAST + 8))));
    const columns = most > 2 && options.length % most === 1 ? most - 1 : most;
    setAcross(Math.floor((room - (columns - 1) * 8) / columns));
  };
  const picked = options.find((option) => option.value === chosen);
  // Whoever is sent here arrives at the one that's chosen, or at the first that can be.
  const door = useRef<ComponentRef<typeof View>>(null);
  const first = picked ?? options.find((option) => !option.disabled);
  useImperativeHandle(field.control, () => ({ focus: () => attend(door.current) }), []);
  const of = (option: RadioOption<T>): OptionProps => ({
    option,
    on: option.value === chosen,
    disabled: field.disabled || Boolean(option.disabled),
    invalid: field.invalid,
    ref: option === first ? door : undefined,
    onPick: () => {
      if (option.value === chosen) return;
      touch("tick");
      change(option.value);
    },
  });
  return (
    <View {...props} role="radiogroup" {...field.named} aria-disabled={field.disabled || undefined} {...(field.invalid && ({ "aria-invalid": true } as object))} style={style}>
      {label !== undefined && <Text size="small" weight="medium" tone="ink2" style={hint === undefined ? fixed.label : fixed.labelled}>{label}</Text>}
      {hint !== undefined && <Text size="caption" tone="ink3" style={fixed.hint}>{hint}</Text>}
      {variant === "list" ? (
        options.map((option) => <Row key={option.value} {...of(option)} />)
      ) : (
        <View onLayout={wide ? share : undefined} style={wide ? fixed.columns : fixed.column}>
          <Glide glide={glide} style={[styles.chosen, (field.disabled || picked?.disabled) && fixed.off]} />
          {options.map((option) => (
            <View key={option.value} onLayout={glide.place(option.value)} style={wide && (across === undefined ? fixed.place : { width: across })}>
              <CardOption {...of(option)} glides={glide.ready} />
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const fixed = StyleSheet.create({
  label: { marginBottom: 8 },
  labelled: { marginBottom: 4 },
  hint: { marginBottom: 10 },
  column: { gap: 8 },
  columns: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  place: { flexGrow: 1, flexBasis: LEAST, minWidth: 0 },
  card: { flexGrow: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 10, minHeight: 44, padding: 14 },
  icon: { paddingTop: 2 },
  words: { flex: 1, minWidth: 0 },
  under: { width: "100%" },
  more: { marginTop: 2 },
  still: { userSelect: "none" },
  off: { opacity: 0.55 },
});

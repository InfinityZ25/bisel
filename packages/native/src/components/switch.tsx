"use client";

import { useEffect, useImperativeHandle, useMemo, useRef, type ComponentRef } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, type PanGestureActiveEvent } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { useTextScale } from "../icons/icon";
import { sideways } from "../lib/browser";
import { touch } from "../lib/haptics";
import { needs } from "../lib/needs";
import { useAnswer, useOwn, useSteady } from "../lib/own";
import { between, project, rubberband, speedOf } from "../lib/physics";
import { Press, reach, type PressProps } from "../lib/press";
import { attend } from "../lib/reader";
import { easeTo, springTo } from "../lib/spring";
import { useForward, useStill, useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { useField } from "./field";
import { Text } from "./text";

/** The track, and the room round the thumb. The web's own: what a finger is owed comes from round it. */
const [WIDE, TALL, GAP] = [36, 22, 2];
/** How much longer the thumb is while it's held. */
const STRETCH = 4;

export type SwitchProps = Omit<PressProps, "children" | "onPress" | "role" | "sinks" | "tint" | "hover" | "wide" | "style"> & {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** Beside it, and part of what can be pressed. Without one, give it an aria-label or a Field. */
  label?: string;
  description?: string;
  /** At the end of the row, as in a list of settings. */
  end?: boolean;
  style?: StyleProp<ViewStyle>;
};

const useStyles = makeStyles(({ edges }) => ({
  track: { ...edges.track, borderRadius: 999 },
  on: { ...StyleSheet.absoluteFill, ...edges.trackOn, borderRadius: 999 },
  thumb: { ...edges.gripInside, position: "absolute", borderRadius: 999 },
}));

/** On or off, at once: there's no Save to press after it. Press it anywhere, or take the thumb across. */
export function Switch({ checked, defaultChecked = false, onCheckedChange, label, description, end = false, disabled: off, style, "aria-label": named, accessibilityHint, ref, ...props }: SwitchProps) {
  const [on, change] = useOwn(checked, defaultChecked, onCheckedChange);
  const { motion } = useTheme();
  const styles = useStyles();
  const still = useStill();
  const forward = useForward();
  const field = useField({ "aria-label": named ?? label, accessibilityHint: accessibilityHint ?? description, disabled: off });
  const element = useRef<ComponentRef<typeof View>>(null);
  useImperativeHandle(ref, () => element.current!, []);
  // A press on the label of its Field comes here, and so does a form that finds it wrong.
  useImperativeHandle(field.control, () => ({ focus: () => attend(element.current) }), []);
  const scale = Math.min(useTextScale(), 1.5);
  const [wide, tall, gap] = [WIDE * scale, TALL * scale, GAP * scale];
  const travel = wide - tall;
  const long = STRETCH * scale;

  /** Where the thumb is, from 0 to 1, and how much longer it is than at rest. */
  const at = useSharedValue(on ? 1 : 0);
  const stretch = useSharedValue(0);
  const held = useSharedValue(false);
  const from = useSharedValue(0);
  const moved = useSharedValue(0);

  const turn = useSteady((next: boolean) => {
    if (next === on) return;
    touch("tap");
    change(next);
  });
  const arrived = useAnswer(on, () => {
    if (!held.value) at.value = springTo(on ? 1 : 0, { ...motion.springs.glide, precision: 0.002, still });
  });
  // Set by anything, it goes there from wherever it is. In a hand, it's where the hand is.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) return void (first.current = false);
    if (!held.value) at.value = springTo(on ? 1 : 0, { ...motion.springs.glide, precision: 0.002, still });
  }, [on, motion, still, at, held]);

  const labelled = label !== undefined;
  /** It goes round all that's pressed, because a press isn't heard under a child that has a gesture of its own. So it's told which end of the row the track is at. */
  const area = useMemo(() => (!labelled ? { vertical: reach(tall), horizontal: 6 } : end === (forward === 1) ? { right: 0, width: wide + 16 } : { left: 0, width: wide + 16 }), [labelled, end, forward, wide, tall]);
  // Made again only when it turns, and not each time the page around it is drawn.
  const drag = useMemo(
    () => ({
      ...sideways,
      testID: props.testID,
      enabled: !field.disabled,
      // Along is the switch's, up and down is still the list's.
      activeOffsetX: [-3, 3] as [number, number],
      failOffsetY: [-12, 12] as [number, number],
      hitSlop: area,
      onBegin: () => {
        "worklet";
        if (!still) stretch.value = easeTo(long, 150);
      },
      onActivate: (event: PanGestureActiveEvent) => {
        "worklet";
        held.value = true;
        // Caught on its way across, it's taken from there.
        from.value = at.value - (event.translationX * forward) / (travel - long);
      },
      onUpdate: (event: PanGestureActiveEvent) => {
        "worklet";
        moved.value = Date.now();
        const gone = from.value + (event.translationX * forward) / (travel - long);
        const inside = between(gone, 0, 1);
        at.value = inside;
        // It can't leave its track, so past an end it's pressed against it.
        stretch.value = long - rubberband(Math.abs(gone - inside) * travel, 8, 0.4);
      },
      onDeactivate: (event: PanGestureActiveEvent & { canceled?: boolean }) => {
        "worklet";
        held.value = false;
        const thrown = event.canceled ? 0 : speedOf(event.velocityX, moved.value) * forward;
        const next = event.canceled ? on : at.value + project(thrown) / travel > 0.5;
        // Before it's sent: where it has already arrived, that's heard at once.
        scheduleOnRN(turn, next);
        at.value = springTo(next ? 1 : 0, { response: 0.32, damping: Math.abs(thrown) > 250 ? 0.8 : 1, velocity: between(thrown / travel, -12, 12), precision: 0.002, still }, (there) => {
          "worklet";
          if (there) scheduleOnRN(arrived, next);
        });
      },
      onFinalize: () => {
        "worklet";
        stretch.value = easeTo(0, 150);
      },
    }),
    [props.testID, field.disabled, area, travel, long, still, forward, on, turn, arrived, at, stretch, held, from, moved],
  );
  const pan = usePanGesture(drag);

  const lit = useAnimatedStyle(() => ({ opacity: between(at.value, 0, 1) }), needs([at]));
  const thumb = useAnimatedStyle(() => {
    // Thrown, it goes a touch too far, and what's past the end squeezes it.
    const inside = between(at.value, 0, 1);
    const longer = stretch.value - rubberband(Math.abs(at.value - inside) * travel, 6, 0.4);
    return { width: tall - 2 * gap + longer, transform: [{ translateX: inside * (travel - longer) * forward }] };
  }, needs([at, stretch, tall, gap, travel, forward]));

  const toggle = (
    // An Android would show the track through the thumb.
    <View needsOffscreenAlphaCompositing={field.disabled} style={[styles.track, { width: wide, height: tall }, field.disabled && fixed.off]}>
      {/* The light of it comes up as the thumb crosses. It's the view round it that fades: one with shadows would draw them again each time. */}
      <Animated.View style={[StyleSheet.absoluteFill, lit]}>
        <View style={styles.on} />
      </Animated.View>
      <Animated.View testID={props.testID && `${props.testID}-thumb`} style={[styles.thumb, { top: gap, start: gap, height: tall - 2 * gap }, thumb]} />
    </View>
  );
  return (
    <GestureDetector gesture={pan}>
      <Press
        {...props}
        {...field.named}
        ref={element}
        role="switch"
        aria-checked={on}
        disabled={field.disabled}
        sinks={false}
        onPress={() => turn(!on)}
        hitSlop={labelled ? undefined : { top: reach(tall), bottom: reach(tall), left: 6, right: 6 }}
        style={[labelled ? [fixed.row, end && fixed.end] : fixed.alone, style]}
      >
        {!labelled || !end ? toggle : null}
        {labelled && (
          <View style={[fixed.words, field.disabled && fixed.quiet]}>
            <Text style={fixed.still}>{label}</Text>
            {description !== undefined && <Text size="caption" tone="ink3" style={fixed.still}>{description}</Text>}
          </View>
        )}
        {labelled && end ? toggle : null}
      </Press>
    </GestureDetector>
  );
}

const fixed = StyleSheet.create({
  alone: { alignSelf: "flex-start", borderRadius: 999 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, borderRadius: 8 },
  end: { justifyContent: "space-between", gap: 16 },
  // Two lines of it are 40, and a finger is owed 44.
  words: { flexShrink: 1, minWidth: 0, paddingVertical: 2 },
  still: { userSelect: "none" },
  off: { opacity: 0.5 },
  // Still there to be read: why it's off is often said in it.
  quiet: { opacity: 0.6 },
});

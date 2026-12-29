import { useImperativeHandle, useLayoutEffect, useMemo, useRef, type ComponentRef, type Ref } from "react";
import { Platform, type FocusEvent, type View, type ViewStyle } from "react-native";
import { Touchable, type TouchableProps } from "react-native-gesture-handler";

import { useStill, useTheme } from "../theme/provider";

import { useFocusRing } from "./focus";
import { touch, type TouchName } from "./haptics";
import { spoken } from "./spoken";

/** What a finger is owed, in points, however small what it presses is. */
export const FINGER = 44;
/** How far round something this big a press still counts, for it to be 44. */
export const reach = (size: number) => Math.max(0, Math.ceil((FINGER - size) / 2));

type Element = ComponentRef<typeof View>;
type Native = Omit<TouchableProps, "activeScale" | "activeOpacity" | "activeUnderlayOpacity" | "defaultUnderlayOpacity" | "hoverUnderlayOpacity" | "underlayColor" | "animationDuration" | "androidRipple" | "ref">;

export type PressProps = Native & {
  /** As wide as its column: it sinks to .985, where .96 would lurch. */
  wide?: boolean;
  /** Whether it sinks at all. A row in a list only takes its colour. */
  sinks?: boolean;
  /** The colour it takes while it's down. It's laid over the face and under what's on it. */
  tint?: string;
  /** How much of that a mouse brings, from 0 to 1. */
  hover?: number;
  /** What the hand is told once it's done. A press is mostly told nothing: this is for one that decides something. */
  felt?: TouchName;
  /** Whether the ring of the keyboard goes inside, where a neighbour or a clip would cover it. */
  ringInside?: boolean;
  ref?: Ref<Element>;
};

const web = Platform.OS === "web";
const pointer = { cursor: "pointer" } as const;
const none = web ? ({ cursor: "not-allowed" } as unknown as ViewStyle) : undefined;

declare const process: { env: { NODE_ENV?: string } };
/** What React Native Testing Library presses. Gesture Handler's own buttons have it and its Touchable hasn't, so an app couldn't test a press of ours. */
const forTests = (onPress: (() => void) | undefined) => (process.env.NODE_ENV === "test" ? { testOnly_onPress: onPress } : undefined);

/**
 * Everything that's pressed is one of these. It sinks under the finger in the
 * frame it's touched, because the system moves it and doesn't wait for
 * JavaScript, and in a list it waits to see whether it's a scroll. It has a
 * ring for the keyboard, says what it is to a screen reader, and holds still
 * for whoever asked for that: then its colour answers alone.
 */
export function Press({ wide, sinks = true, tint, hover = 0.5, felt, ringInside, disabled, onPress, onFocus, onBlur, role = "button", style, ref, children, ...props }: PressProps) {
  const { motion } = useTheme();
  const still = useStill();
  const ring = useFocusRing({ inside: ringInside });
  const sunk = still || !sinks || disabled ? 1 : wide ? motion.wide : motion.depth;
  const element = useRef<Element>(null);
  useImperativeHandle(ref, () => element.current!, []);
  // In a browser Gesture Handler only presses what says it's a button as it begins to listen. So it's one for that moment, and then what it is.
  useLayoutEffect(() => {
    if (web && role !== "button") (element.current as unknown as { setAttribute: (name: string, value: string) => void } | null)?.setAttribute("role", role);
  }, [role]);
  // The system's curve sets off gently, and the web's at once. In half the time it's as far, and a finger can't tell them apart.
  const timing = useMemo(() => ({ in: motion.press / 2, out: Math.min(motion.release, 260) }), [motion]);
  const press: TouchableProps["onPress"] = (event) => {
    if (felt) touch(felt);
    onPress?.(event);
  };
  return (
    <Touchable
      {...forTests(disabled ? undefined : () => press({} as Parameters<typeof press>[0]))}
      // Off it's half as strong, and an Android would fade each thing in it by itself: what lies under would show through.
      needsOffscreenAlphaCompositing={Boolean(disabled)}
      {...spoken({ ...props, "aria-disabled": disabled || undefined })}
      ref={element as TouchableProps["ref"]}
      accessible
      role={web ? "button" : role}
      disabled={disabled}
      activeScale={sunk}
      animationDuration={timing}
      {...(tint && { underlayColor: tint, activeUnderlayOpacity: 1, hoverUnderlayOpacity: hover })}
      onPress={press}
      onFocus={(event: FocusEvent) => {
        ring.onFocus(event);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        ring.onBlur();
        onBlur?.(event);
      }}
      style={[disabled ? none : pointer, style, ring.style]}
    >
      {children}
    </Touchable>
  );
}

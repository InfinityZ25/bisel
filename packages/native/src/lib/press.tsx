import { useImperativeHandle, useLayoutEffect, useMemo, useRef, type ComponentRef, type Ref } from "react";
import { Platform, StyleSheet, View, type FocusEvent, type StyleProp, type ViewStyle } from "react-native";
import { Touchable, type TouchableProps } from "react-native-gesture-handler";

import { useStill, useTheme, useWords } from "../theme/provider";

import { useFocusRing } from "./focus";
import { touch, type TouchName } from "./haptics";
import * as say from "./say";
import { spoken, spokenOnIPhone } from "./spoken";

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
const ios = Platform.OS === "ios";
const pointer = { cursor: "pointer" } as const;
const none = web ? ({ cursor: "not-allowed" } as unknown as ViewStyle) : undefined;

declare const process: { env: { NODE_ENV?: string } };
/** What React Native Testing Library presses. Gesture Handler's own buttons have it and its Touchable hasn't, so an app couldn't test a press of ours. */
const forTests = (onPress: (() => void) | undefined) => (process.env.NODE_ENV === "test" ? { testOnly_onPress: onPress } : undefined);

const pressWords = { isOpen: say.isOpen, isShut: say.isShut, loading: say.loading };
/** What's said of it, in words this system hears. */
const useSpoken: () => <Props extends object>(props: Props) => Props = ios
  ? () => {
      const t = useWords(pressWords);
      return (props) => spokenOnIPhone(spoken(props), t);
    }
  : () => spoken;

/** What says where something stands among others and how large it is, and not what it looks like. */
const place = /^(margin\w*|flex(Grow|Shrink|Basis)?|alignSelf|position|top|left|right|bottom|start|end|inset\w*|(min|max)?(width|height)|zIndex|aspectRatio)$/i;
const split = (style: StyleProp<ViewStyle>) => {
  const all = Object.entries(StyleSheet.flatten(style) ?? {});
  return [true, false].map((outside) => Object.fromEntries(all.filter(([name]) => place.test(name) === outside))) as [ViewStyle, ViewStyle];
};

/**
 * Everything that's pressed is one of these. It sinks under the finger in the
 * frame it's touched, because the system moves it and doesn't wait for
 * JavaScript, and in a list it waits to see whether it's a scroll. It has a
 * ring for the keyboard, says what it is to a screen reader, and holds still
 * for whoever asked for that: then its colour answers alone.
 */
export function Press({ wide, sinks = true, tint, hover = 0.5, felt, ringInside, disabled, onPress, onFocus, onBlur, role = "button", accessible = true, style, ref, children, ...props }: PressProps) {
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
  const speak = useSpoken();
  const said = speak({ ...props, role, accessible, "aria-disabled": disabled || undefined });
  const pressed = forTests(disabled ? undefined : () => press({} as Parameters<typeof press>[0]));
  const button = (own: Partial<TouchableProps>, looks: StyleProp<ViewStyle>) => (
    <Touchable
      {...pressed}
      // Off it's half as strong, and an Android would fade each thing in it by itself: what lies under would show through.
      needsOffscreenAlphaCompositing={Boolean(disabled)}
      {...own}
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
      style={[disabled ? none : pointer, looks, ring.style]}
    >
      {children}
    </Touchable>
  );
  // An iPhone's button doesn't pass on what else can be done with it (Gesture Handler 3.3), so there a view round it says all of it.
  if (ios && accessible && said.accessibilityActions) {
    const { accessibilityActions, onAccessibilityAction, accessibilityLabel, accessibilityHint, accessibilityState, accessibilityValue, accessibilityLanguage, onLayout, ...rest } = said;
    const [outside, inside] = split(style);
    return (
      <View {...pressed} {...{ accessibilityActions, onAccessibilityAction, accessibilityLabel, accessibilityHint, accessibilityState, accessibilityValue, accessibilityLanguage, onLayout, role }} ref={element} accessible onAccessibilityTap={disabled ? undefined : () => press({} as Parameters<typeof press>[0])} style={outside}>
        {button({ ...rest, role: undefined, accessible: false }, [inside, fills])}
      </View>
    );
  }
  return button({ ...said, role: web ? "button" : role, ref: element as TouchableProps["ref"] }, style);
}

const fills = { flexGrow: 1 } as const;

"use client";

import { createContext, use, type ComponentRef, type Ref } from "react";
import { Platform, Text as Letters, type TextProps as LettersProps, type TextStyle } from "react-native";

import { useOwnTextScale, usePrefers, useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import type { Fonts } from "../theme/theme";
import { text } from "../theme/tokens";

export type TextSize = keyof typeof text;
export type TextWeight = "regular" | "medium" | "semibold";
/** What a colour means, as far as words go. All of them can be read on every surface. */
export type TextTone = "ink" | "ink2" | "ink3" | "accent" | "highlight" | "good" | "warn" | "bad" | "onAccent" | "inverse" | "inverse2";

export type TextProps = Omit<LettersProps, "ref"> & {
  /** One of the seven. Body, unless it's inside another Text: there it's as large as that. */
  size?: TextSize;
  /** 500 for controls and labels, 600 for titles and figures. Left out, it's what its size usually is. */
  weight?: TextWeight;
  tone?: TextTone;
  /** Every figure as wide as the next, for those that line up or keep changing. */
  tabular?: boolean;
  ref?: Ref<ComponentRef<typeof Letters>>;
};

const useTones = makeStyles(({ colors }) => ({
  ink: { color: colors.ink },
  ink2: { color: colors.ink2 },
  ink3: { color: colors.ink3 },
  accent: { color: colors.accentInk },
  highlight: { color: colors.highlightInk },
  good: { color: colors.good },
  warn: { color: colors.warn },
  bad: { color: colors.bad },
  onAccent: { color: colors.onAccent },
  inverse: { color: colors.inverseInk },
  inverse2: { color: colors.inverseInk2 },
}));

const weights = { 400: "regular", 500: "medium", 600: "semibold" } as const;
const heavier = { regular: "medium", medium: "semibold", semibold: "bold" } as const satisfies Record<TextWeight, keyof Fonts>;
const letters = Object.fromEntries(
  Object.entries(text).map(([name, { fontSize, lineHeight, letterSpacing }]) => [
    name,
    {
      fontSize,
      lineHeight,
      ...(letterSpacing && { letterSpacing }),
      // An Android leaves room over them for accents, and in a button they'd stand too low.
      ...(Platform.OS === "android" && { includeFontPadding: false }),
    },
  ]),
) as Record<TextSize, TextStyle>;

const Inside = createContext(false);

/** One of the seven sizes at the scale an app has set, for what isn't made of Text: a field. */
export function useLetters(size: TextSize, weight?: TextWeight): { style: TextStyle; allowFontScaling?: false } {
  const { fonts } = useTheme();
  const { boldText } = usePrefers();
  const scale = useOwnTextScale();
  const face = weight ?? weights[text[size].weight];
  const style = { ...letters[size], ...fonts[boldText ? heavier[face] : face] };
  return scale === undefined ? { style } : { style: { ...style, fontSize: text[size].fontSize * scale, lineHeight: text[size].lineHeight * scale }, allowFontScaling: false };
}

/**
 * Words. They grow with the phone's own setting, up to twice as large on an
 * Android and three times on an iPhone, so whatever holds them has a least
 * height and never a height. A title says that it is one: `role="heading"`.
 */
export function Text({ size, weight, tone, tabular, style, children, ...props }: TextProps) {
  const inside = use(Inside);
  const tones = useTones();
  const { fonts } = useTheme();
  const { boldText } = usePrefers();
  const own = useOwnTextScale();
  // What the phone does by itself with a limit has to be done here.
  const scale = own === undefined ? undefined : Math.min(own, props.maxFontSizeMultiplier || Infinity);
  const shown = size ?? (inside ? undefined : "body");
  const face = weight ?? (shown && weights[text[shown].weight]);
  const colour = tone ?? (inside ? undefined : "ink");
  const words = (
    <Letters
      {...(scale !== undefined && { allowFontScaling: false })}
      {...props}
      style={[
        shown && letters[shown],
        shown && scale !== undefined && { fontSize: text[shown].fontSize * scale, lineHeight: text[shown].lineHeight * scale },
        face && fonts[boldText ? heavier[face] : face],
        colour && tones[colour],
        tabular && figures,
        style,
      ]}
    >
      {children}
    </Letters>
  );
  // Words on their own have nothing inside to tell.
  return inside || typeof children === "string" || typeof children === "number" ? words : <Inside value>{words}</Inside>;
}

const figures: TextStyle = { fontVariant: ["tabular-nums"] };

"use client";

import type { ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { useTextScale, type IconType } from "../icons/icon";
import { seeThrough } from "../lib/color";
import { Press, reach, type PressProps } from "../lib/press";
import { useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import type { Theme } from "../theme/theme";
import { control } from "../theme/tokens";

import { Face } from "./face";
import { Spinner } from "./spinner";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";
/** Those a component can wear and an app can't ask for: the red that confirms, and what's on or could be. */
type Dress = ButtonVariant | "grave" | "quiet" | "on";

/** The colour of its words, and the one it takes while it's down. */
const inks = {
  primary: ({ colors }) => [colors.onAccent, colors.accentHover],
  // By night a pressed one is no darker than the rest, so it takes the lighter one, or it would say nothing to someone who has asked for less motion.
  secondary: ({ colors, scheme }) => [colors.ink, scheme === "light" ? colors.surface3 : colors.controlHover],
  ghost: ({ colors }) => [colors.ink2, colors.line],
  danger: ({ colors }) => [colors.bad, colors.badSoft],
  grave: ({ colors }) => [colors.onAccent, seeThrough(colors.onAccent, 0.12)],
  quiet: ({ colors, scheme }) => [colors.ink2, scheme === "light" ? colors.surface3 : colors.controlHover],
  on: ({ colors }) => [colors.accentInk, seeThrough(colors.accentMuted, 0.45)],
} satisfies Record<Dress, (theme: Theme) => [ink: string, down: string]>;

const useStyles = makeStyles(({ edges, halves, radius }) => {
  const fill = { ...StyleSheet.absoluteFill, borderRadius: radius.control, pointerEvents: "none" } as const;
  return {
    face: { flexDirection: "row", alignItems: "center", justifyContent: "center", maxWidth: "100%", borderRadius: radius.control },
    off: { opacity: 0.5 },
    primary: halves.primary.under,
    primaryOver: { ...fill, ...halves.primary.over },
    secondary: halves.raised.under,
    secondaryOver: { ...fill, ...halves.raised.over },
    grave: halves.grave.under,
    graveOver: { ...fill, ...halves.grave.over },
    on: { backgroundColor: edges.on.backgroundColor },
    onOver: { ...fill, boxShadow: edges.on.boxShadow },
    ghost: {},
  };
});
const edgeOf = { primary: "primary", secondary: "secondary", danger: "secondary", quiet: "secondary", grave: "grave", on: "on", ghost: "ghost" } as const satisfies Record<Dress, string>;

const sizes = StyleSheet.create({
  sm: { minHeight: control.sm.height, paddingHorizontal: control.sm.padding, paddingVertical: 6, gap: control.sm.gap },
  md: { minHeight: control.md.height, paddingHorizontal: control.md.padding, paddingVertical: 6, gap: control.md.gap },
  lg: { minHeight: control.lg.height, paddingHorizontal: control.lg.padding, paddingVertical: 6, gap: control.lg.gap },
});

type Shared = Omit<PressProps, "children" | "style" | "tint" | "hover" | "sinks"> & { style?: StyleProp<ViewStyle> };
type Pressed = Shared & { dress: Dress; shape: StyleProp<ViewStyle>; /** Its corners, where they aren't what every button's are. */ corner?: ViewStyle; loading?: boolean; children: (ink: string) => ReactNode };

/** What every button is: a face with an edge laid over it, and between the two the colour of the press. */
function Pressed({ dress, shape, corner, loading, disabled, style, children, ...props }: Pressed) {
  const theme = useTheme();
  const styles = useStyles();
  const [ink, down] = inks[dress](theme);
  const edge = edgeOf[dress];
  return (
    <Press {...props} aria-busy={loading || undefined} disabled={disabled || loading} needsOffscreenAlphaCompositing={Boolean(disabled)} tint={down} style={[styles.face, corner, shape, styles[edge], disabled && styles.off, style]}>
      {edge !== "ghost" && <View style={[styles[`${edge}Over`], corner]} />}
      {children(ink)}
    </Press>
  );
}

export type ButtonProps = Shared & {
  /** One primary per view: the thing most people came to do. */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Before the words: one of @bisel/native/icons, of lucide-react-native, or one of yours. */
  icon?: IconType;
  /** Turns a spinner in the icon's place and ignores presses while the work runs. */
  loading?: boolean;
  children?: ReactNode;
};

/**
 * Does something. In a row it's as wide as its words, and in a column as wide as
 * the column: `alignSelf` says otherwise, as for anything else. When its words
 * or its icon change, "Send" to "Sending…" to "Sent", one takes the other's
 * place and the width follows.
 */
export function Button({ variant = "secondary", ...props }: ButtonProps) {
  return <DressedButton dress={variant} {...props} />;
}

/** @internal A button in a dress that isn't one of the variants. */
export function DressedButton({ dress, size = "md", icon, loading = false, children, ...props }: Omit<ButtonProps, "variant"> & { dress: Dress }) {
  const { text, icon: mark, gap, height, padding } = control[size];
  const { radius } = useTheme();
  // Letters this large take several lines, and a pill four lines tall isn't a pill: its corners would cut the words.
  const large = useTextScale() > 1.3;
  return (
    <Pressed {...props} dress={dress} loading={loading} shape={[sizes[size], large && { paddingHorizontal: Math.min(padding, 14) }]} corner={large ? { borderRadius: Math.min(radius.control, 0.75 * height) } : undefined}>
      {(ink) => (
        <Face icon={icon} loading={loading} size={text} mark={mark} gap={gap} color={ink}>
          {children}
        </Face>
      )}
    </Pressed>
  );
}

const squares = { xs: { across: 24, mark: 14 }, sm: { across: control.sm.height, mark: 16 }, md: { across: control.md.height, mark: 16 }, lg: { across: control.lg.height, mark: 20 } } as const;

export type IconButtonProps = Shared & {
  /** What it does, in a word or two. Nobody can point at it to find out, so where it isn't plain, put the word there instead. */
  label: string;
  icon: IconType;
  variant?: ButtonVariant;
  /** "xs" is for inside of a field or a tag. A finger still finds it: it's pressed 10 points round it as well. */
  size?: ButtonSize | "xs";
  /** For one that turns something on or off: whether it's on. */
  pressed?: boolean;
  loading?: boolean;
  /** Of the icon, on a ground that has a colour of its own. */
  color?: string;
};

/** One icon and its name, which is read aloud. Ghost in rows and fields, secondary in headers. */
export function IconButton({ label, icon: Icon, variant = "ghost", size = "md", pressed, loading = false, color, ...props }: IconButtonProps) {
  const { colors } = useTheme();
  const { across, mark } = squares[size];
  const dress = pressed ? "on" : variant === "secondary" ? "quiet" : variant;
  return (
    <Pressed {...props} dress={dress} loading={loading} aria-label={label} {...(pressed !== undefined && { "aria-pressed": pressed, "aria-selected": pressed })} hitSlop={reach(across)} shape={{ width: across, height: across }}>
      {/* In a view of its own: a browser lays the colour of the press over whatever hasn't one. */}
      {(ink) => <View>{loading ? <Spinner size={mark} color={color ?? ink} /> : <Icon size={mark} color={color ?? (dress === "ghost" ? colors.ink3 : ink)} strokeWidth={size === "xs" ? 2.25 : 1.75} />}</View>}
    </Pressed>
  );
}

export type ToggleButtonProps = Omit<ButtonProps, "variant" | "loading" | "onPress"> & { pressed: boolean; onPressedChange: (pressed: boolean) => void };

/** On or off, and still a button: a filter, a mode. For a setting that is saved, use Switch. */
export function ToggleButton({ pressed, onPressedChange, ...props }: ToggleButtonProps) {
  return <DressedButton {...props} dress={pressed ? "on" : "quiet"} aria-selected={pressed} {...({ "aria-pressed": pressed } as object)} onPress={() => onPressedChange(!pressed)} />;
}

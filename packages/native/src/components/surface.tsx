"use client";

import { useMemo, type ReactNode } from "react";
import { Platform, StyleSheet, View, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import { useSharedValue } from "react-native-reanimated";

import { sideways } from "../lib/browser";
import { Carried, useCarried } from "../lib/carry";
import { mix, rgb, toHex } from "../lib/color";
import { stainOf, standing, type Cast, type Height, type LightTone } from "../lib/heights";
import { between } from "../lib/physics";
import { springTo } from "../lib/spring";
import { Metal, metalShades, Paper, paperShades, useBox, type Shine } from "../lib/stuff";
import { numbersOf, type Scheme } from "../theme/look";
import { useStill, useTheme } from "../theme/provider";
import type { Theme } from "../theme/theme";

const web = Platform.OS === "web";

/** What an app's own pane is told: how much to blur, by day or by night, and the style that puts it in its place. */
export type SurfacePane = { blur: number; scheme: Scheme; style: ViewStyle };

export type SurfaceProps = ViewProps & {
  /**
   * What it's made of. Without it, it's solid, as everything here is. What's
   * clear, "frosted", "glass" and "liquid", needs a `pane` of the app's on a
   * phone, and is solid with a cut edge without one. In a browser it's clear by
   * itself.
   */
  material?: "solid" | "frosted" | "glass" | "liquid" | "metal" | "paper";
  /** How far it stands off the page: 0 lies flat, 1 is a card, 2 is picked up, 3 a menu and 4 a dialog. Higher is a longer, softer shadow, and more blur behind it. */
  height?: Height;
  /** How its shadow falls. Without it, as the theme's do. */
  cast?: Cast;
  /** For what's clear: how much it blurs what's behind it, from 0 to 2 times its own. */
  blur?: number;
  /** For what's clear: the app's own view that blurs what's behind it, expo-blur's for one. `pane={({ blur, scheme, style }) => <BlurView intensity={blur * 4} tint={scheme} style={style} />}`. */
  pane?: (look: SurfacePane) => ReactNode;
  /** A colour in the material. A name from the theme, or any colour: brass is metal with some yellow in it. */
  tint?: LightTone;
  /** How much of its colour it sheds on what's round it, from 0 to 2. */
  glow?: number;
  /** For metal. Brushed is dull across and shines along one line; polished has the room in it. */
  finish?: "brushed" | "polished";
  /** For metal: what shines in it goes along with a finger on it, and with the phone as it's turned in the hand. It never takes the finger from anyone, so a list still scrolls. */
  motion?: boolean;
};

const clears = { frosted: 0.5, glass: 1, liquid: 1 } as const;
/**
 * How solid the colour over an app's own pane is. In a browser what's behind is
 * flattened first, less light in it and less dark, and an app's pane isn't, so
 * there's more of its own colour here: enough for every ink on frosted, and for
 * all but the faintest on glass, over the worst that can be behind them.
 */
const veil = { frosted: 0.9, glass: 0.8, liquid: 0.8 } as const;

/** The web's own: how far what's behind is blurred, and how much light and dark is taken out of it. */
const through = (clear: number, blur: number, day: boolean) =>
  ({ backdropFilter: `blur(${blur.toFixed(2)}px) saturate(${1.2 + clear}) contrast(${day ? 0.84 - 0.5 * clear : 0.6}) brightness(${day ? 1.02 + 0.54 * clear : 0.52})` }) as unknown as ViewStyle;

/**
 * A part of the page, by what it's made of and how high it stands. Its edge and
 * its shadow follow from those two and from where the theme's light is. Words go
 * on metal and paper in the strongest ink, `tone="ink"`, and on glass only over
 * something. Glass needs something behind it: over a flat page it's a grey box.
 */
export function Surface({ material, height = 1, cast, blur = 1, pane, tint, glow, finish = "brushed", motion = false, style, children, ...props }: SurfaceProps) {
  const theme = useTheme();
  const { colors, radius, scheme } = theme;
  const day = scheme === "light";
  const kind = material === "metal" || material === "paper" ? material : undefined;
  const clear = material === "frosted" || material === "glass" || material === "liquid" ? material : null;
  const stain = useMemo(() => (tint ? stainOf(tint, colors) : null), [tint, colors]);
  const { under, over } = standing(theme, { height, cast, clear: clear ? clears[clear] : 0, glow, stain: glow && stain ? stain : undefined, kind });
  const { borderRadius = kind === "paper" ? 3 : radius.card } = StyleSheet.flatten(style) ?? {};
  const corner = { borderRadius };
  /** A little of its colour, and the rest is the surface's own. */
  const face = toHex(mix(stain ?? rgb(colors.surface), 0.13, rgb(colors.surface)));
  if (kind === "metal") return <Metalled {...props} theme={theme} under={under} over={over} shades={metalShades(stain ?? METAL, day)} finish={finish} motion={motion} corner={corner} style={style}>{children}</Metalled>;
  if (kind === "paper") return <Torn {...props} theme={theme} under={under} stain={stain} style={[corner, style]}>{children}</Torn>;
  if (!clear)
    return (
      <View {...props} style={[under, { backgroundColor: face }, corner, style]}>
        <View style={[over, corner]} />
        {children}
      </View>
    );
  const clearness = clears[clear];
  const far = (8 + 4 * height) * blur * (1.72 - 1.44 * clearness);
  const seen = web && !pane ? 1 - 0.5 * clearness : pane ? veil[clear] : 1;
  return (
    <View {...props} style={[under, corner, style]}>
      {/* A shadow and a clip on one view break its children on an iPhone, so what's clear is in one of its own. */}
      <View style={[StyleSheet.absoluteFill, fixed.stuff, corner]}>
        {pane?.({ blur: far, scheme, style: StyleSheet.absoluteFill })}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: toHex([...rgb(face).slice(0, 3), seen] as unknown as ReturnType<typeof rgb>) }, web && !pane && through(clearness, far, day)]} />
      </View>
      <View style={[over, corner]} />
      {children}
    </View>
  );
}

/** Steel, unless there's a colour in it. */
const METAL = rgb("#9ca0a4");

type Parts = ViewProps & { theme: Theme; under: ViewStyle };

function Metalled({ theme, under, over, shades, finish, motion, corner, onLayout, style, children, ...props }: Parts & { over: ViewStyle; shades: ReturnType<typeof metalShades>; finish: "brushed" | "polished"; motion: boolean; corner: ViewStyle }) {
  const { ref, box, onLayout: measured } = useBox();
  const { sun } = numbersOf(theme.from);
  const across = useSharedValue(0);
  const down = useSharedValue(0);
  const shine = useMemo<Shine | null>(() => (motion ? { across, down } : null), [motion, across, down]);
  const body = (
    <View
      {...props}
      ref={ref}
      onLayout={(event) => {
        measured(event);
        onLayout?.(event);
      }}
      style={[under, corner, style]}
    >
      <View style={[StyleSheet.absoluteFill, fixed.stuff, corner]}>
        <Metal shades={shades} finish={finish} box={box} sun={sun} shine={shine} />
      </View>
      <View style={[over, corner]} />
      {children}
    </View>
  );
  return shine ? <Followed shine={shine} box={box} sun={sun} testID={props.testID}>{body}</Followed> : body;
}

/** The light in it follows a finger that's on it, and the phone. A finger that only goes past takes it along and nobody else loses it. */
function Followed({ shine: { across, down }, box, sun, testID, children }: { shine: Shine; box: { width: number; height: number } | null; sun: number; testID?: string; children: ReactNode }) {
  const still = useStill();
  const carried = useCarried(true);
  const held = useSharedValue(0);
  const hand = useMemo(() => {
    /** Light isn't motion, so it follows for everyone, and it only takes its time for those who like that. */
    const go = (x: number, y: number, response: number) => {
      "worklet";
      across.value = springTo(x, { response, precision: 0.0005, still });
      down.value = springTo(y, { response, precision: 0.0005, still });
    };
    const reach = ({ x, y }: { x: number; y: number }) => {
      "worklet";
      held.value = 1;
      go(between(x / (box?.width || 1), 0, 1) - 0.5 - 0.32 * sun, between(y / (box?.height || 1), 0, 1) - 0.5, 0.22);
    };
    return {
      turn: (x: number, y: number) => {
        "worklet";
        if (!held.value) go(x / 2, y / 2, 0.3);
      },
      gesture: {
        ...sideways,
        testID,
        manualActivation: true,
        onBegin: reach,
        onTouchesMove: ({ allTouches: [finger] }: { allTouches: { x: number; y: number }[] }) => {
          "worklet";
          if (finger) reach(finger);
        },
        onFinalize: () => {
          "worklet";
          held.value = 0;
          go(0, 0, 0.5);
        },
      },
    };
  }, [across, down, held, box, sun, still, testID]);
  const gesture = usePanGesture(hand.gesture);
  return (
    <>
      {carried && <Carried onTurn={hand.turn} />}
      <GestureDetector gesture={gesture}>{children as Parameters<typeof GestureDetector>[0]["children"]}</GestureDetector>
    </>
  );
}

function Torn({ theme, under, stain, onLayout, style, children, ...props }: Parts & { stain: ReturnType<typeof rgb> | null }) {
  const { ref, box, onLayout: measured } = useBox();
  const shades = useMemo(() => paperShades(stain, theme), [stain, theme]);
  return (
    <View
      {...props}
      ref={ref}
      onLayout={(event) => {
        measured(event);
        onLayout?.(event);
      }}
      style={style}
    >
      <View style={[StyleSheet.absoluteFill, fixed.lying]}>
        <View style={[fixed.sheet, under, { backgroundColor: shades.face }]} />
        <Paper shades={shades} box={box} day={theme.scheme === "light"} />
      </View>
      {children}
    </View>
  );
}

const fixed = StyleSheet.create({
  stuff: { overflow: "hidden", pointerEvents: "none" },
  lying: { pointerEvents: "none" },
  // Well inside of where it's torn, so none of it is seen but its shadow.
  sheet: { position: "absolute", top: 6, bottom: 6, left: 6, right: 6, borderRadius: 2 },
});

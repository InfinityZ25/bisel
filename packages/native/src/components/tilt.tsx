"use client";

import { createContext, use, useMemo, type ReactNode } from "react";
import { Platform, StyleSheet, View, type FocusEvent, type LayoutChangeEvent, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, type PanGestureActiveEvent } from "react-native-gesture-handler";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, type SharedValue } from "react-native-reanimated";

import { sideways } from "../lib/browser";
import { Carried, useCarried } from "../lib/carry";
import { edgeLight, flatFoil, glareLight, leavesOf, plainLight, type Foil } from "../lib/foils";
import { standing } from "../lib/heights";
import { black, cast, soot } from "../lib/metal";
import { needs } from "../lib/needs";
import { between } from "../lib/physics";
import { easeTo, springTo } from "../lib/spring";
import { numbersOf } from "../theme/look";
import { useStill, useTheme } from "../theme/provider";

/** How far away whoever looks at it is, and how far it comes towards them when it's touched, in points. */
const EYE = 900;
const LIFT = 26;
/** A finger that hasn't moved for this long, in milliseconds, isn't on its way past. */
const REST = 90;
/** A finger covers what it's on, so it may slip this far off before the card lets go of it. */
const SLIP = 24;
/** Whether one thing can be mixed with what's under it. An Android before 10 lays it over, and black would then be black. */
const MIXES = Platform.OS !== "android" || Number(Platform.Version) >= 29;
/** Neither lighter nor darker, for what's mixed in hard light. */
const NEITHER = "#808080";

type Size = { width: number; height: number };
type Lean = {
  /** Where the hand is, from the middle: -1 to 1 each way. */
  x: SharedValue<number>;
  y: SharedValue<number>;
  /** How far it's off the page, from 0 to 1. */
  lift: SharedValue<number>;
  size: SharedValue<Size>;
  /** How far it leans, in degrees, when that's been said. */
  max?: number;
  /** The keyboard is on it: it's lit and doesn't lean. */
  keyed: SharedValue<boolean>;
  still: boolean;
};
const Leaning = createContext<Lean | null>(null);

/** How it's turned now, in radians, and how far it's off the page. For whoever asked for less motion it's always flat, and only the light moves. */
function poseOf({ x, y, lift, size, max, keyed, still }: Lean) {
  "worklet";
  const flat = still || keyed.value;
  const far = flat ? 0 : (max ?? between(3600 / (size.value.width || 300), 4, 14));
  return { down: (-y.value * far * Math.PI) / 180, across: (x.value * far * Math.PI) / 180, near: flat ? 0 : lift.value };
}
/** What lies on the page under it: it goes away from the hand by as much as the card comes to it. */
function belowOf(lean: Lean, thinner: number) {
  "worklet";
  const { down, across, near } = poseOf(lean);
  return [{ perspective: EYE }, { translateX: -lean.x.value * 20 * near }, { translateY: (14 - lean.y.value * 20) * near }, { rotateX: `${down}rad` }, { rotateY: `${across}rad` }, { scale: 1 - thinner * near }];
}
const partsOf = ({ x, y, lift, size, keyed, still, max }: Lean) => [x, y, lift, size, keyed, still, max];

export type TiltProps = ViewProps & {
  /** What's printed on it, edge to edge. Whatever else it holds lies on top. */
  picture?: ReactNode;
  /** A finish on the picture that shifts with the angle. Words don't go under it: they go on top, in the card itself or in a layer. */
  foil?: Foil;
  /** Where the foil is, as a drawing in whichever colour it's asked for, that fills the card: `(color) => <Svg …><Path d={star} fill={color} /></Svg>`. Without one it's a film over the whole picture. */
  foilMask?: (color: string) => ReactNode;
  /** Whether what's under the foil shows through it. Without a mask it always does, and with one it's stamped on, unless you say. */
  film?: boolean;
  /** How far it leans, in degrees. Unless you say, less the larger it is: the edge of something wide goes a long way. */
  max?: number;
  /** How bright the light that crosses it is, from 0 to 1. */
  glare?: number;
  /** How far from its edge it already turns to a finger, in points. For one with room round it. */
  reach?: number;
  /** It leans as the phone does, for as long as the app is in sight. For one on a screen: a phone reads its sensor thirty times a second for it. */
  motion?: boolean;
};

/**
 * A card that leans towards the hand. What's on it at different heights slides
 * apart, its shadow falls the other way, and a light crosses it. Under a finger
 * it leans while it's down, and one that scrolls past leaves it alone. For one
 * thing on a screen, or a hand of cards: a whole list that leans is a list
 * nobody can read. How large it is and its corner are its `style`'s to say, and
 * the room round what it holds goes on what it holds.
 */
export function Tilt({ picture, foil, foilMask, film = !foilMask, max, glare = 0.5, reach = 0, motion = false, testID, style, onLayout, onFocus, onBlur, children, ...props }: TiltProps) {
  const theme = useTheme();
  const still = useStill();
  const { colors, radius } = theme;
  const { borderRadius = radius.card } = (StyleSheet.flatten(style) ?? {}) as { borderRadius?: number };
  const corner = { borderRadius };
  const { rim, line, falls, step } = standing(theme, { height: 1 });

  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const lift = useSharedValue(0);
  const size = useSharedValue<Size>({ width: 0, height: 0 });
  const keyed = useSharedValue(false);
  const lean = useMemo<Lean>(() => ({ x, y, lift, size, max, keyed, still }), [x, y, lift, size, max, keyed, still]);
  const { hand, turn } = useHand(lean, reach, testID);
  const gesture = usePanGesture(hand);
  const carried = useCarried(motion);

  const parts = partsOf(lean);
  /*
   * Where it is in space. The way the web moves it towards the eye is, on a
   * plane, the same as making it larger and the eye nearer, and that a phone can.
   */
  const plane = useAnimatedStyle(() => {
    const { down, across, near } = poseOf(lean);
    // Flat, nothing is left on it, and its words are drawn as sharp as any others.
    if (!near && !down && !across) return { transform: [] };
    const away = EYE - near * LIFT;
    return { transform: [{ perspective: away }, { scale: EYE / away }, { rotateX: `${down}rad` }, { rotateY: `${across}rad` }] };
  }, needs(parts));
  const shade = useAnimatedStyle(() => ({ opacity: poseOf(lean).near, transform: belowOf(lean, 0.03) }), needs(parts));
  const own = step !== null;
  const rest = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, poseOf(lean).near * (own ? 6 : 1)) }), needs([...parts, own]));

  const { castBase } = numbersOf(theme.from);
  const day = theme.scheme === "light";
  const wrap = [fixed.fill, fixed.clip, corner];
  return (
    <Leaning value={lean}>
      {carried && <Carried onTurn={turn} />}
      <GestureDetector gesture={gesture}>
        <View
          {...props}
          testID={testID}
          onLayout={(event: LayoutChangeEvent) => {
            const { width, height } = event.nativeEvent.layout;
            size.value = { width, height };
            onLayout?.(event);
          }}
          // Whoever comes by the keyboard has the light on it at once, and the words stay where they were.
          onFocus={(event: FocusEvent) => {
            onFocus?.(event);
            if (Platform.OS === "web" && !(event.target as unknown as { matches: (selector: string) => boolean }).matches(":focus-visible")) return;
            keyed.value = true;
            x.value = 0;
            y.value = -0.6;
            lift.value = easeTo(1, 200);
          }}
          onBlur={(event) => {
            onBlur?.(event);
            if (keyed.value) lift.value = easeTo(0, 120);
          }}
          style={[fixed.box, corner, style]}
        >
          {/* Off the page its shadow stays there, and falls away from the hand. */}
          <Animated.View style={[fixed.fill, shade]}>
            <Fallen blur={36} corner={borderRadius} color={day ? soot(0.34 * castBase) : black(0.75 * castBase)} />
          </Animated.View>
          {step && <Step lean={lean} step={step} corner={borderRadius} />}
          <Animated.View testID={testID && `${testID}-plane`} style={[fixed.plane, corner, plane]}>
            <Animated.View style={[fixed.fill, rest]}>
              <View style={[fixed.fill, corner, falls]} />
            </Animated.View>
            <View style={[wrap, !picture && { backgroundColor: colors.surface }]}>
              {picture !== undefined && <View style={fixed.fill}>{picture}</View>}
              {foil && <Foiled foil={foil} mask={foilMask} film={film} lean={lean} />}
            </View>
            {children}
            {glare > 0 && <Glare lean={lean} much={glare} corner={borderRadius} />}
            <Edge lean={lean} corner={borderRadius} rim={rim} line={line} />
          </Animated.View>
        </View>
      </GestureDetector>
    </Leaning>
  );
}

const LIVELY = { settled: 0, fluid: 1, lively: 2 } as const;

/** What the hand does to it, and the phone. All of it on the thread that draws. */
function useHand(lean: Lean, reach: number, testID?: string) {
  const loose = LIVELY[useTheme().from.motion ?? "settled"];
  /** 1 while a finger carries it. */
  const held = useSharedValue(0);
  const turned = useSharedValue(false);
  const waits = useSharedValue(0);
  const finger = useSharedValue({ x: 0, y: 0, fromX: 0, fromY: 0 });
  return useMemo(() => {
    const { x, y, lift, size, keyed, still } = lean;
    const go = (across: number, down: number, near: number) => {
      "worklet";
      if (near && keyed.value) {
        keyed.value = false;
        x.value = 0;
        y.value = 0;
      }
      // Whether it goes past where it's going is the theme's to say. In the liveliest it swings back once, like a card on a pin.
      const spring = near ? { response: 0.3 + 0.03 * loose, damping: 1 - 0.14 * loose } : { response: 0.4 + 0.14 * loose, damping: 1 - 0.22 * loose };
      x.value = springTo(across * near, { ...spring, precision: 0.002, still });
      y.value = springTo(down * near, { ...spring, precision: 0.002, still });
      // It never goes under the page it lies on.
      lift.value = springTo(near, { response: near ? 0.34 : 0.4, precision: 0.002, still });
    };
    const carry = () => {
      "worklet";
      held.value = 1;
      const { width, height } = size.value;
      const { x: at, y: up } = finger.value;
      const off = Math.hypot(Math.max(-at, 0, at - width), Math.max(-up, 0, up - height));
      const near = off ? Math.max(0, 1 - off / Math.max(reach, SLIP)) : 1;
      go(between((at / (width || 1)) * 2 - 1, -1, 1), between((up / (height || 1)) * 2 - 1, -1, 1), near);
    };
    /** One that comes down may only be scrolling past. It carries the light once it has rested a moment. */
    const wait = () => {
      "worklet";
      waits.value = 0;
      waits.value = withDelay(REST, easeTo(1, 0, "linear", (there) => {
        "worklet";
        if (there) carry();
      }), ReduceMotion.Never);
    };
    const move = ({ x: at, y: up }: { x: number; y: number }) => {
      "worklet";
      const { fromX, fromY, x: was, y: were } = finger.value;
      if (held.value) {
        finger.value = { x: at, y: up, fromX, fromY };
        return carry();
      }
      const across = Math.abs(at - fromX);
      const goes = across > 5 && across > Math.abs(up - fromY);
      if (!goes && Math.hypot(at - was, up - were) < 3) return;
      finger.value = { x: at, y: up, fromX, fromY };
      if (goes) carry();
      else wait();
    };
    return {
      turn: (across: number, down: number) => {
        "worklet";
        if (held.value) return;
        // Held as still as anyone can, the card is too.
        const much = Math.hypot(across, down);
        turned.value = much > (turned.value ? 0.03 : 0.06);
        go(across, down, turned.value ? 1 : 0);
      },
      hand: {
        // Up and down is the list's, wherever there's a list: it takes the finger away, and the card lies down. Across is the card's.
        ...sideways,
        testID,
        activeOffsetX: [-8, 8] as [number, number],
        hitSlop: reach,
        onBegin: ({ x: at, y: up }: { x: number; y: number }) => {
          "worklet";
          finger.value = { x: at, y: up, fromX: at, fromY: up };
          wait();
        },
        onTouchesMove: ({ allTouches: [touch] }: { allTouches: { x: number; y: number }[] }) => {
          "worklet";
          if (touch) move(touch);
        },
        onUpdate: (event: PanGestureActiveEvent) => {
          "worklet";
          finger.value = { ...finger.value, x: event.x, y: event.y };
          carry();
        },
        onFinalize: () => {
          "worklet";
          waits.value = 0;
          if (!held.value) return;
          held.value = 0;
          turned.value = false;
          go(0, 0, 0);
        },
      },
    };
  }, [lean, reach, testID, loose, held, turned, waits, finger]);
}

/** A blurred shape under something: its own blur is a shadow, and the middle of it is filled, since a shadow stops where its box begins. */
function Fallen({ blur, corner, color }: { blur: number; corner: number; color: string }) {
  const inset = blur * 0.75;
  return <View style={[fixed.fallen, { top: inset, bottom: inset, left: inset, right: inset, borderRadius: Math.max(0, corner - inset), backgroundColor: color }, blur > 0 && cast(0, blur, inset, color)]} />;
}

/** And the way the theme's shadows fall, for a theme that has a way of its own. It sets out from where it lay. */
function Step({ lean, step, corner }: { lean: Lean; step: NonNullable<ReturnType<typeof standing>["step"]>; corner: number }) {
  const parts = partsOf(lean);
  const outer = useAnimatedStyle(() => ({ opacity: Math.min(1, poseOf(lean).near * 6), transform: belowOf(lean, 0) }), needs(parts));
  const { x, y } = step;
  const inner = useAnimatedStyle(() => {
    const left = 1 - poseOf(lean).near;
    return { transform: [{ translateX: x * left }, { translateY: y * left }] };
  }, needs([...parts, x, y]));
  return (
    <Animated.View style={[fixed.fill, outer]}>
      <Animated.View style={[fixed.fill, inner]}>
        <Fallen blur={step.blur * 1.5} corner={corner} color={step.color} />
      </Animated.View>
    </Animated.View>
  );
}

/** Something three times as large as the card, which was painted once and slides. */
function Slide({ lean, across, down, style, children }: { lean: Lean; across: number; down: number; style: ViewStyle; children?: ReactNode }) {
  const { x, y, size } = lean;
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * across * 3 * size.value.width }, { translateY: y.value * down * 3 * size.value.height }] }), needs([x, y, size, across, down]));
  return <Animated.View style={[fixed.vast, style, place]}>{children}</Animated.View>;
}

/** As far as the hand goes, the middle of the light goes. */
const HALF = 1 / 6;

function Glare({ lean, much, corner }: { lean: Lean; much: number; corner: number }) {
  const { lift } = lean;
  const shown = useAnimatedStyle(() => ({ opacity: lift.value * much }), needs([lift, much]));
  return (
    <Animated.View aria-hidden style={[fixed.fill, fixed.clip, { borderRadius: corner }, MIXES && fixed.overlay, shown]}>
      <Slide lean={lean} across={HALF} down={HALF} style={MIXES ? glareLight : plainLight} />
    </Animated.View>
  );
}

/** The card's own line, and on it the light. Only the line of it is seen: the rest is under black, and mixed as light black adds nothing. */
function Edge({ lean, corner, rim, line }: { lean: Lean; corner: number; rim: string; line: number }) {
  const { lift } = lean;
  const shown = useAnimatedStyle(() => ({ opacity: lift.value * (MIXES ? 1 : 0.5) }), needs([lift]));
  return (
    <>
      <View style={[fixed.over, { borderRadius: corner, borderWidth: line, borderColor: rim }]} />
      <Animated.View aria-hidden style={[fixed.fill, fixed.clip, { borderRadius: corner }, MIXES ? fixed.screen : { borderWidth: line, borderColor: "#ffffff" }, shown]}>
        {MIXES && (
          <>
            <View style={fixed.dark} />
            <Slide lean={lean} across={HALF} down={HALF} style={edgeLight} />
            <View style={[fixed.dark, { top: line, bottom: line, left: line, right: line, borderRadius: Math.max(0, corner - line) }]} />
          </>
        )}
      </Animated.View>
    </>
  );
}

/**
 * The foil. A phone has nothing to cut one picture out of another with, so it's
 * mixed instead, and comes to the same: the drawing in white on black, laid over
 * the foil, leaves the foil where it's white, and black adds nothing to what's
 * printed under it.
 */
function Foiled({ foil, mask, film, lean }: { foil: Foil; mask?: (color: string) => ReactNode; film: boolean; lean: Lean }) {
  const { lift } = lean;
  // Films are there at rest as well, and more so as the card comes nearer. What's stamped is all there.
  const thin = film && MIXES;
  const shown = useAnimatedStyle(() => ({ opacity: thin ? 0.42 + 0.4 * lift.value : 1 }), needs([lift, thin]));
  if (!MIXES) return <View aria-hidden style={[fixed.fill, film && fixed.faint]}>{mask ? mask(flatFoil[foil]) : leavesOf(foil).slice(0, 1).map(({ style }, index) => <View key={index} style={[fixed.vast, style]} />)}</View>;
  const stamped = mask && !film;
  return (
    <>
      {stamped && <View aria-hidden style={fixed.fill}>{mask("#000000")}</View>}
      <Animated.View aria-hidden style={[fixed.fill, fixed.clip, fixed.apart, stamped ? fixed.screen : foil === "pearl" ? fixed.softly : fixed.hard, shown]}>
        {leavesOf(foil).map(({ style, across, down, blend }, index) => <Slide key={index} lean={lean} across={across} down={down} style={blend ? { ...style, mixBlendMode: blend } : style} />)}
        {mask && <View style={[fixed.dark, fixed.multiply]}>{mask("#ffffff")}</View>}
        {/* A film is mixed with the picture, so where there's none it's neither light nor dark, and not black. */}
        {mask && film && <View style={[fixed.fill, fixed.screen, { backgroundColor: NEITHER }]}>{mask("#000000")}</View>}
      </Animated.View>
    </>
  );
}

export type TiltLayerProps = ViewProps & {
  /** How high it stands over the card, in points, once the card leans. At rest everything lies flat. Below 0 it's sunk into it. */
  depth: number;
};

/** Something on a Tilt at a height of its own. */
export function TiltLayer({ depth, ...props }: TiltLayerProps) {
  const lean = use(Leaning);
  return lean ? <Raised lean={lean} depth={depth} {...props} /> : <View {...props} />;
}

/**
 * What stands at a height over a leaning plane is seen, from one point, exactly
 * where the same thing would be on the plane, moved and enlarged. So nothing
 * here is really in space but the card, and what's on it can be clipped and
 * mixed as on any other.
 */
function Raised({ lean, depth, style, ...props }: TiltLayerProps & { lean: Lean }) {
  const place = useAnimatedStyle(() => {
    const { down, across, near } = poseOf(lean);
    if (!near && !down && !across) return { transform: [] };
    const away = EYE - near * LIFT;
    /** The eye, seen from the card. */
    const [x, y, z] = [-away * Math.cos(down) * Math.sin(across), away * Math.sin(down), away * Math.cos(down) * Math.cos(across)];
    const larger = z / (z - depth * near);
    return { transform: [{ translateX: x * (1 - larger) }, { translateY: y * (1 - larger) }, { scale: larger }] };
  }, needs([...partsOf(lean), depth]));
  return <Animated.View {...props} style={[style, place]} />;
}

const fixed = StyleSheet.create({
  box: { minWidth: 0 },
  // It's as large as the card has been made, and what it holds can fill it.
  plane: { flexGrow: 1, flexShrink: 1, minWidth: 0, isolation: "isolate" },
  fill: { ...StyleSheet.absoluteFill, pointerEvents: "none" },
  over: { ...StyleSheet.absoluteFill, pointerEvents: "none" },
  clip: { overflow: "hidden" },
  apart: { isolation: "isolate" },
  fallen: { position: "absolute" },
  vast: { position: "absolute", top: "-100%", bottom: "-100%", left: "-100%", right: "-100%" },
  dark: { ...StyleSheet.absoluteFill, backgroundColor: "#000000" },
  faint: { opacity: 0.28 },
  overlay: { mixBlendMode: "overlay" },
  screen: { mixBlendMode: "screen" },
  hard: { mixBlendMode: "hard-light" },
  softly: { mixBlendMode: "soft-light" },
  multiply: { mixBlendMode: "multiply" },
});

"use client";

import { cloneElement, createContext, isValidElement, use, useCallback, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactElement, type ReactNode, type RefObject } from "react";
import { Platform, StyleSheet, useWindowDimensions, View, type AccessibilityActionEvent, type AccessibilityActionInfo, type Role, type StyleProp, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, type PanGestureActiveEvent } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withDelay } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { ChevronDown, ChevronLeft, ChevronRight } from "../icons";
import type { IconType } from "../icons/icon";
import { bring, ListContext } from "../lib/bring";
import { touch } from "../lib/haptics";
import { wordsOf } from "../lib/names";
import { needs } from "../lib/needs";
import { useOwn, useSteady } from "../lib/own";
import { between, project, speedOf } from "../lib/physics";
import { attend } from "../lib/reader";
import * as say from "../lib/say";
import { easeTo, springTo } from "../lib/spring";
import { useForward, useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { Button } from "./button";
import { Divided, SheetRow } from "./row";
import { Sheet } from "./sheet";
import { Text } from "./text";

const web = Platform.OS === "web";
/** How long something is held before its menu comes. */
const HOLD = 380;
/** How far the first page has moved aside once the second is over it, as a share of its width. */
const ASIDE = 0.3;

const useStyles = makeStyles(({ colors }) => ({
  // It comes over the other one, so it isn't seen through.
  second: { position: "absolute", top: 0, start: 0, end: 0, backgroundColor: colors.surface },
  separator: { height: 1, marginVertical: 6, marginHorizontal: -8, backgroundColor: colors.line },
}));

type Element = ComponentRef<typeof View>;
type Page = { id: string; label: string; children: ReactNode };
type Level = {
  /** Closes the whole menu, however deep. */
  close: () => void;
  /** The submenu that's in view, and the way in. */
  sub: string | null;
  enter: (id: string, row: Element | null) => void;
  /** Hands over what the open one holds, again each time that changes. */
  show: (page: Page) => void;
};
const Level = createContext<Level>({ close: () => {}, sub: null, enter: () => {}, show: () => {} });

/**
 * What a menu holds, and a second page of it for a submenu, which comes in from
 * the end and lies over the first. One number says where they are, so a finger
 * can take it back, or catch it on its way.
 */
function Pages({ label, close, deep, testID, children }: { label: string; close: () => void; /** The way back, while the second is in view. */ deep: RefObject<(() => void) | null>; testID?: string; children: ReactNode }) {
  const t = useWords(menuWords);
  const { motion } = useTheme();
  const styles = useStyles();
  const still = useStill();
  const forward = useForward();
  const window = useWindowDimensions();
  const [sub, setSub] = useState<string | null>(null);
  const [page, setPage] = useState<Page | null>(null);
  const inside = sub !== null;
  const list = use(ListContext);

  /** 0 is the first page and 1 the second. */
  const at = useSharedValue(0);
  const from = useSharedValue(0);
  const moved = useSharedValue(0);
  const wide = useSharedValue(Math.min(window.width, 560));
  const [first, second] = [useSharedValue(0), useSharedValue(0)];

  const now = useRef(sub);
  now.current = sub;
  /** Out of sight it's put away, unless it has been asked for again by then. */
  const gone = useSteady(() => now.current === null && setPage(null));
  /** Where a screen reader was, to put it back. */
  const entry = useRef<Element | null>(null);
  const back = useRef<Element>(null);
  const started = useRef(false);
  useLayoutEffect(() => {
    if (!started.current) return void (started.current = true);
    const after = (there?: boolean) => {
      "worklet";
      if (there && !inside) scheduleOnRN(gone);
    };
    at.value = still ? easeTo(inside ? 1 : 0, motion.enter, "out", after) : springTo(inside ? 1 : 0, { ...motion.springs.glide, precision: 0.001, still }, after);
    // A long first page may have been scrolled, and the second begins at its top.
    bring(inside ? back.current : entry.current, list?.current, { still });
    // A phone has to have drawn it first, and a browser would go and meet what's still on its way in.
    const timer = setTimeout(() => attend(inside ? back.current : entry.current, { quiet: true }), web ? 0 : 60);
    return () => clearTimeout(timer);
  }, [inside]);

  const leave = useSteady(() => setSub(null));
  useImperativeHandle(deep, () => (inside ? leave : null)!, [inside, leave]);
  /** Caught on its way out and let go again near its place, it's the one in view after all. */
  const stay = useSteady(() => page && setSub(page.id));
  const there = page !== null;
  const level = useMemo<Level>(
    () => ({
      close,
      sub,
      enter: (id, row) => {
        entry.current = row;
        setSub(id);
      },
      show: setPage,
    }),
    [close, sub],
  );
  const swipe = useMemo(
    () => ({
      testID,
      enabled: there,
      // Only the way back is its own, or either way once it's leaving. Up and down is the sheet's.
      activeOffsetX: inside ? 10 * forward : ([-10, 10] as [number, number]),
      failOffsetY: [-12, 12] as [number, number],
      onActivate: (event: PanGestureActiveEvent) => {
        "worklet";
        from.value = at.value + (event.translationX * forward) / wide.value;
      },
      onUpdate: (event: PanGestureActiveEvent) => {
        "worklet";
        moved.value = Date.now();
        at.value = between(from.value - (event.translationX * forward) / wide.value, 0, 1);
      },
      onDeactivate: (event: PanGestureActiveEvent & { canceled?: boolean }) => {
        "worklet";
        const speed = event.canceled ? 0 : speedOf(event.velocityX, moved.value) * forward;
        const stays = event.canceled ? inside : at.value - project(speed) / wide.value > 0.5;
        at.value = springTo(stays ? 1 : 0, { response: 0.3, velocity: -speed / wide.value, precision: 0.001, still }, (arrived) => {
          "worklet";
          if (arrived) scheduleOnRN(gone);
        });
        if (stays === inside) return;
        scheduleOnRN(touch, "tap");
        scheduleOnRN(stays ? stay : leave);
      },
    }),
    [testID, there, inside, forward, still, at, from, moved, wide, gone, leave, stay],
  );
  const pan = usePanGesture(swipe);

  /** As tall as whichever is in view, and on the way from one to the other. */
  const room = useAnimatedStyle(() => {
    if (!there || !first.value) return { height: "auto" as const };
    const other = second.value || first.value;
    return { height: still ? (inside ? other : first.value) : first.value + (other - first.value) * between(at.value, 0, 1) };
  }, needs([there, inside, still, first, second, at]));
  const under = useAnimatedStyle(() => {
    const gone = between(at.value, 0, 1);
    return { opacity: 1 - gone, transform: [{ translateX: still ? 0 : -ASIDE * wide.value * gone * forward }] };
  }, needs([at, wide, still, forward]));
  const over = useAnimatedStyle(() => {
    const here = between(at.value, 0, 1);
    return { opacity: still ? here : 1, transform: [{ translateX: still ? 0 : (1 - here) * wide.value * forward }] };
  }, needs([at, wide, still, forward]));

  return (
    <Level value={level}>
      <GestureDetector gesture={pan}>
        <Animated.View onLayout={(event) => (wide.value = event.nativeEvent.layout.width)} style={[fixed.pages, room]}>
          <Animated.View role="menu" aria-label={label} aria-hidden={inside || undefined} onLayout={(event) => (first.value = event.nativeEvent.layout.height)} style={[fixed.page, inside && fixed.away, under]}>
            {children}
          </Animated.View>
          {page && (
            <Animated.View role="menu" aria-label={page.label} aria-hidden={!inside || undefined} onLayout={(event) => (second.value = event.nativeEvent.layout.height)} style={[styles.second, fixed.page, !inside && fixed.away, over]}>
              <SheetRow ref={back} icon={forward === 1 ? ChevronLeft : ChevronRight} title={page.label} strong aria-label={`${t.back}, ${page.label}`} onPress={leave} />
              {page.children}
            </Animated.View>
          )}
        </Animated.View>
      </GestureDetector>
    </Level>
  );
}

const menuWords = { back: say.back };

/** The sheet of a menu, whatever has opened it. */
function MenuSheet({ label, open, close, testID, children }: { label: string; open: boolean; close: () => void; testID?: string; children: ReactNode }) {
  const deep = useRef<(() => void) | null>(null);
  return (
    <Sheet open={open} onClose={close} onBack={() => (deep.current ?? close)()} title={label} flush>
      <Pages label={label} close={close} deep={deep} testID={testID && `${testID}-pages`}>{children}</Pages>
    </Sheet>
  );
}

type Openable = { onPress?: (...args: unknown[]) => void; "aria-expanded"?: boolean };

export type MenuProps = {
  /** What the menu is for: the title of its sheet, and the words of its button when there's no trigger. */
  label: string;
  /** Your own button: a Button, an IconButton, a Row. Whatever has an `onPress`. Left out, it's a secondary Button with the label. */
  trigger?: ReactElement;
  /** Whether it's open, when the app decides. Left out, its button does. */
  open?: boolean;
  /** Open from the start. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Of the button it brings, and with "-pages" after it, of what a finger draws across to go back. */
  testID?: string;
  children: ReactNode;
};

/**
 * A short list of things to do, on a sheet that comes up under the thumb. What
 * it does goes in a MenuItem each, those that hold more in a Submenu, and the
 * one that can't be undone goes last, after a MenuSeparator.
 */
export function Menu({ label, trigger, open: given, defaultOpen = false, onOpenChange, testID, children }: MenuProps) {
  const [open, setOpen] = useOwn(given, defaultOpen, onOpenChange);
  const { colors } = useTheme();
  const close = useCallback(() => setOpen(false), [setOpen]);
  const asked = trigger as ReactElement<Openable> | undefined;
  const opens = {
    "aria-expanded": open,
    ...(web && { "aria-haspopup": "menu" }),
    onPress: (...args: unknown[]) => {
      asked?.props.onPress?.(...args);
      setOpen(true);
    },
  };
  return (
    <>
      {asked ? (
        cloneElement(asked, opens)
      ) : (
        <Button {...opens} testID={testID}>
          <View style={fixed.button}>
            <Text weight="medium" style={fixed.words}>{label}</Text>
            <ChevronDown color={colors.ink3} />
          </View>
        </Button>
      )}
      <MenuSheet label={label} open={open} close={close} testID={testID}>{children}</MenuSheet>
    </>
  );
}

export type ContextMenuProps = {
  /** What's held, or what the menu is for: the title of its sheet. */
  label: string;
  /** The entries, the same ones a Menu takes. Offer them somewhere in view too: nobody guesses that something can be held. */
  menu: ReactNode;
  /** What's held: a Row, a Card, a picture. It can be pressed as well. */
  children: ReactNode;
  testID?: string;
  style?: StyleProp<ViewStyle>;
};

const contextWords = { actions: say.actions };

type Listen = (type: string, does: (event: { stopPropagation: () => void; preventDefault: () => void }) => void, how: { capture: boolean; once?: boolean }) => void;
/** In a browser a finger that's lifted is a click as well, on whatever has come under it by then: here that's the shade, and it would close what the finger has just opened. */
function passOver() {
  const page = globalThis as unknown as { addEventListener?: Listen; removeEventListener?: Listen };
  if (!web || !page.addEventListener) return;
  const stop: Parameters<Listen>[1] = (event) => {
    event.stopPropagation();
    event.preventDefault();
  };
  page.addEventListener("click", stop, { capture: true, once: true });
  page.addEventListener("pointerup", () => setTimeout(() => page.removeEventListener?.("click", stop, { capture: true }), 80), { capture: true, once: true });
}

/** The same menu for something that's held. It gives a little under the finger, and the hand is told as the menu comes. A screen reader finds it among the actions of what's inside. */
export function ContextMenu({ label, menu, children, testID, style }: ContextMenuProps) {
  const t = useWords(contextWords);
  const { motion } = useTheme();
  const still = useStill();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const show = useSteady(() => {
    touch("press");
    setOpen(true);
  });
  const shown = useSteady(() => {
    passOver();
    show();
  });
  // One row of several only takes its colour: sunk, it would come away from its neighbours.
  const sinks = !use(Divided) && !still;
  const sunk = useSharedValue(1);
  const hold = useMemo(
    () => ({
      testID,
      // Not a long press: what's pressed inside only gives way to a gesture that goes on, and would be pressed as well.
      activateAfterLongPress: HOLD,
      onBegin: () => {
        "worklet";
        // A tap and a scroll are over before it begins to give.
        if (sinks) sunk.value = withDelay(120, easeTo(motion.wide, HOLD - 120, "move"));
      },
      onActivate: () => {
        "worklet";
        if (sinks) sunk.value = springTo(1, { ...motion.springs.quick, precision: 0.001 });
        scheduleOnRN(shown);
      },
      onFinalize: () => {
        "worklet";
        if (sinks) sunk.value = springTo(1, { ...motion.springs.quick, precision: 0.001 });
      },
    }),
    [testID, motion, sinks, shown, sunk],
  );
  const pan = usePanGesture(hold);
  const held = useAnimatedStyle(() => ({ transform: [{ scale: sunk.value }] }), needs([sunk]));
  // What a hand finds by holding is among its actions for whoever has a screen reader on.
  const inside = isValidElement<{ accessibilityActions?: readonly AccessibilityActionInfo[]; onAccessibilityAction?: (event: AccessibilityActionEvent) => void }>(children)
    ? cloneElement(children, {
        accessibilityActions: [...(children.props.accessibilityActions ?? []), { name: "longpress", label: t.actions }],
        onAccessibilityAction: (event: AccessibilityActionEvent) => (event.nativeEvent.actionName === "longpress" ? show() : children.props.onAccessibilityAction?.(event)),
      })
    : children;
  return (
    <>
      <GestureDetector gesture={pan}>
        <Animated.View collapsable={false} testID={testID} style={[style, held]} {...(web && ({ onContextMenu: (event: { preventDefault: () => void }) => (event.preventDefault(), open || show()) } as object))}>
          {inside}
        </Animated.View>
      </GestureDetector>
      <MenuSheet label={label} open={open} close={close}>{menu}</MenuSheet>
    </>
  );
}

/** Words, with a figure among them perhaps. */
type Words = string | number | readonly (string | number)[];

export type MenuItemProps = {
  /** One of @bisel/native/icons, of lucide-react-native, or one of yours. */
  icon?: IconType;
  /** In place of an icon: a face, a dot of a colour. */
  leading?: ReactNode;
  /** A second, quieter line. */
  description?: string;
  /** At its end, quieter: how many, or what it's set to. */
  value?: string;
  /** Red for what can't be undone. Put it last, after a separator. */
  tone?: "default" | "bad";
  /** Makes it a choice that is on or off, with a tick. */
  checked?: boolean;
  /** Leaves the menu there once it's chosen, for several choices in a row. */
  keepOpen?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  testID?: string;
  children: Words;
};

/** One entry of a Menu. Choosing it closes the menu, then acts. */
export function MenuItem({ checked, keepOpen = false, onSelect, children, ...props }: MenuItemProps) {
  const { close } = use(Level);
  const ticks = checked !== undefined;
  return (
    <SheetRow
      {...props}
      title={wordsOf(children) ?? ""}
      selected={checked}
      // A phone has a word for a box that's ticked, and none for a menu's.
      role={!ticks ? "menuitem" : web ? ("menuitemcheckbox" as Role) : "checkbox"}
      aria-checked={checked}
      onPress={() => {
        if (ticks) touch("tap");
        if (!keepOpen) close();
        onSelect?.();
      }}
    />
  );
}

export type SubmenuProps = {
  label: string;
  icon?: IconType;
  /** What's chosen in it, at its end, so that nobody has to go in to find out. */
  value?: string;
  disabled?: boolean;
  testID?: string;
  /** More entries. One level is enough: past that, a screen is easier. */
  children: ReactNode;
};

/** An entry with more entries behind it, on a second page of the sheet. Its first row goes back, and so does a finger drawn across. */
export function Submenu({ label, icon, value, disabled, testID, children }: SubmenuProps) {
  const { sub, enter, show } = use(Level);
  const id = useId();
  const row = useRef<Element>(null);
  const open = sub === id;
  // It's drawn by the sheet, and it's this that knows what's in it.
  useLayoutEffect(() => {
    if (open) show({ id, label, children });
  }, [open, show, id, label, children]);
  return <SheetRow ref={row} role="menuitem" icon={icon} title={label} value={value} chevron disabled={disabled} testID={testID} aria-expanded={open} {...(web && ({ "aria-haspopup": "menu" } as object))} onPress={() => enter(id, row.current)} />;
}

/** A small heading over a group of entries. */
export function MenuLabel({ children }: { children: Words }) {
  return <Text size="caption" weight="medium" tone="ink3" style={fixed.label}>{children}</Text>;
}

/** A line between groups of entries. */
export function MenuSeparator() {
  return <View {...(web && { role: "separator" })} style={useStyles().separator} />;
}

const fixed = StyleSheet.create({
  pages: { overflow: "hidden" },
  page: { paddingHorizontal: 8 },
  away: { pointerEvents: "none" },
  button: { flexDirection: "row", alignItems: "center", gap: 6, marginEnd: -4 },
  words: { flexShrink: 1, userSelect: "none" },
  label: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 4 },
});

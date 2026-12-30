"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { X } from "../icons";
import { announce } from "../lib/announce";
import { ListContext, useInSight } from "../lib/bring";
import { useEdges, useKeyboard } from "../lib/keyboard";
import { Layer, useLayer } from "../lib/layer";
import { needs } from "../lib/needs";
import * as say from "../lib/say";
import { easeTo, springTo } from "../lib/spring";
import { useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { Button, DressedButton, IconButton } from "./button";
import { Text } from "./text";

/** What it was given while it was open, for as long as it takes to go: whoever closes it often has nothing to put in it any more. */
export function useKept<Value>(open: boolean, value: Value): Value {
  const kept = useRef(value);
  if (open) kept.current = value;
  return kept.current;
}

/** The shade over the app, as dark as what's over it is there. A press on it is a press outside. */
export function Shade({ shown, onPress }: { shown: SharedValue<number>; onPress?: () => void }) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => ({ opacity: shown.value }), needs([shown]));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      {/* A screen reader has the cross, and its own way back. */}
      <Pressable accessible={false} aria-hidden focusable={false} tabIndex={-1} onPress={onPress} style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} />
    </Animated.View>
  );
}

const useStyles = makeStyles(({ colors, edges, radius }) => ({
  panel: { ...edges.floating, borderRadius: radius.dialog, flexShrink: 1 },
  clip: { borderRadius: radius.dialog, overflow: "hidden", flexShrink: 1 },
  content: { padding: 20 },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  titles: { flex: 1, minWidth: 0, gap: 4 },
  close: { marginTop: -10, marginEnd: -12 },
  body: { marginTop: 16 },
  foot: { marginTop: 24, flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 8 },
  problem: { marginTop: 12, color: colors.bad },
}));

export type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  size?: "sm" | "md" | "lg";
  /** The buttons that end it. The main one goes last. */
  actions?: ReactNode;
  /** Whether a press outside closes it. Leave it off where something was typed: a slip would lose it. */
  dismissible?: boolean;
  /** While work runs nothing closes it: the result needs somewhere to show. */
  busy?: boolean;
  /** Without a cross there must be another way out that can be seen. */
  hideClose?: boolean;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
};

const widths = { sm: 400, md: 480, lg: 720 } as const;
const dialogWords = { close: say.close };

/** Stops the app for one short thing: a question, a small form. In the middle, because it's a question. What comes from below is a Sheet. */
export function Dialog(props: DialogProps) {
  const layer = useLayer(props.open);
  return (
    <Layer layer={layer} label={props.title} onBack={() => !props.busy && props.onClose()}>
      <Asked {...props} gone={layer.gone} />
    </Layer>
  );
}

function Asked({ open, gone, ...asked }: DialogProps & { gone: () => void }) {
  const { title, description, size = "md", actions, dismissible = false, busy = false, hideClose = false, onClose, style, children } = useKept(open, asked);
  const t = useWords(dialogWords);
  const styles = useStyles();
  const { motion } = useTheme();
  const still = useStill();
  const edge = useEdges();
  const keyboard = useKeyboard();
  const { height } = useWindowDimensions();
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const typing = useInSight(list);
  /** How much of it is there, for the eye, and how far on its way it is. */
  const shown = useSharedValue(0);
  const at = useSharedValue(0);

  useLayoutEffect(() => {
    if (open) {
      shown.value = easeTo(1, motion.enter);
      at.value = springTo(1, { ...motion.springs.slow, precision: 0.001, still });
    } else {
      shown.value = easeTo(0, motion.leave, "out");
      at.value = easeTo(still ? 1 : 0, motion.base, "out", (there) => {
        "worklet";
        if (there) scheduleOnRN(gone);
      });
    }
  }, [open]);

  const room = useAnimatedStyle(() => ({ height: Math.max(keyboard.value, edge.bottom) + 16 }), needs([keyboard, edge.bottom]));
  const moved = useAnimatedStyle(() => {
    const away = (1 - at.value) * motion.reach;
    return { opacity: shown.value, transform: [{ translateY: 8 * away }, { scale: 1 - 0.03 * away }] };
  }, needs([shown, at, motion]));

  return (
    <>
      <Shade shown={shown} onPress={dismissible && !busy ? onClose : undefined} />
      <View style={[fixed.middle, { paddingTop: edge.top + 16, paddingLeft: edge.left + 16, paddingRight: edge.right + 16 }]}>
        <View style={fixed.rest}>
          {/* What fades is the view round it: one with shadows would have them drawn again for each step. */}
          <Animated.View {...typing} {...(Platform.OS !== "web" && { role: "dialog", "aria-label": title, "aria-modal": true })} onAccessibilityEscape={() => !busy && onClose()} style={[fixed.whole, { maxWidth: widths[size], maxHeight: height - edge.top - 32 }, moved]}>
            <View style={[styles.panel, style]}>
              <View style={styles.clip}>
                <ScrollView ref={list} bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} style={fixed.scroll}>
                  <View style={styles.head}>
                    <View style={styles.titles}>
                      <Text size="title" role="heading">{title}</Text>
                      {description !== undefined && <Text tone="ink2">{description}</Text>}
                    </View>
                    {!hideClose && <IconButton size="sm" icon={X} label={t.close} disabled={busy} onPress={onClose} style={styles.close} />}
                  </View>
                  {children !== undefined && children !== null && <View style={styles.body}><ListContext value={list}>{children}</ListContext></View>}
                  {actions !== undefined && <View style={styles.foot}>{actions}</View>}
                </ScrollView>
              </View>
            </View>
          </Animated.View>
        </View>
        {/* In the middle of what the keyboard leaves. */}
        <Animated.View style={room} />
      </View>
    </>
  );
}

export type ConfirmDialogProps = {
  open: boolean;
  onClose: () => void;
  /** The question, naming the thing: "Delete the Alder table quote?" */
  title: string;
  /** What happens then, and whether it can be undone. */
  description?: string;
  /** The verb, not "OK". */
  confirmLabel: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
  /** Under the question: a field for the name of what's being deleted, say. */
  children?: ReactNode;
  /** Not yet: what's asked for inside isn't there. */
  disabled?: boolean;
  /** A promise keeps it open, waiting, until it settles. It closes unless it throws, and then it says why. */
  onConfirm: () => unknown;
};

const confirmWords = { cancel: say.cancel, loadFailed: say.loadFailed };

/** Asks before something that's hard to undo. */
export function ConfirmDialog({ open, onClose, title, description, confirmLabel, cancelLabel, tone = "default", disabled, onConfirm, children }: ConfirmDialogProps) {
  const t = useWords(confirmWords);
  const styles = useStyles();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // What went wrong the last time has nothing to do with this time.
  const [asked, setAsked] = useState(open);
  if (asked !== open) {
    setAsked(open);
    if (open) setProblem(null);
  }
  useEffect(() => {
    if (problem) announce(problem);
  }, [problem]);
  const confirm = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await onConfirm();
      onClose();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : t.loadFailed);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      busy={busy}
      dismissible
      hideClose
      size="sm"
      title={title}
      description={description}
      actions={
        <>
          <Button variant={tone === "danger" ? "secondary" : "ghost"} disabled={busy} onPress={onClose}>{cancelLabel ?? t.cancel}</Button>
          <DressedButton dress={tone === "danger" ? "grave" : "primary"} loading={busy} disabled={disabled} onPress={confirm}>{confirmLabel}</DressedButton>
        </>
      }
    >
      {(children || problem) && (
        <>
          {children}
          {problem && <Text size="small" style={children ? styles.problem : { color: styles.problem.color }}>{problem}</Text>}
        </>
      )}
    </Dialog>
  );
}

const fixed = StyleSheet.create({
  middle: { ...StyleSheet.absoluteFill, pointerEvents: "box-none" },
  rest: { flex: 1, alignItems: "center", justifyContent: "center", pointerEvents: "box-none" },
  whole: { width: "100%", flexShrink: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 },
});

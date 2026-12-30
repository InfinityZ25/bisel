"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { CircleAlert } from "../icons";
import { announce } from "../lib/announce";
import { FieldContext, useField, type Goal } from "../lib/field";
import * as say from "../lib/say";
import { useTheme, useWords } from "../theme/provider";

import { Reveal } from "./room";
import { Swap } from "./swap";
import { Text } from "./text";

export { useField };

export type FieldProps = {
  label: string;
  /** Help that's worth reading before typing. */
  hint?: string;
  /** What is wrong and how to put it right. It takes the hint's place, and it's read aloud when it comes. */
  error?: string;
  /** Says so beside the label. Mark the few optional fields, not the many required ones. */
  optional?: boolean;
  /** At the end of the line of the label: a counter, a small link. */
  aside?: ReactNode;
  /** The control inside is off. */
  disabled?: boolean;
  /** @internal Off while a form says what's wrong for all of its fields. */
  aloud?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

const fieldWords = { optional: say.optional };

/** @internal What there is to know under a control: help, or in its place what's wrong. The rest of the page makes room for it, and one takes the other's place. */
export function Note({ note, wrong, style }: { note?: string; wrong: boolean; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  // What was said last stays while the space for it closes.
  const last = useRef({ note, wrong });
  if (note !== undefined) last.current = { note, wrong };
  const said = last.current;
  return (
    <Reveal open={note !== undefined} watch={said.note}>
      <Swap id={said.wrong ? "error" : "hint"}>
        <View style={[styles.note, style]}>
          {said.wrong && <View style={styles.mark}><CircleAlert size={14} color={colors.bad} strokeWidth={1.75} /></View>}
          <Text size="caption" tone={said.wrong ? "bad" : "ink3"} style={styles.said}>{said.note}</Text>
        </View>
      </Swap>
    </Reveal>
  );
}

/** A label, a control and what to know about it, tied together for the eye and for whoever can't see them. */
export function Field(props: FieldProps) {
  const { label, hint, error, optional = false, aside, disabled = false, aloud = true, style, children } = props;
  const t = useWords(fieldWords);
  const control = useRef<Goal | null>(null);
  const note = error ?? hint;

  // Wrong from the start, it's there to be found. What's news is said.
  const before = useRef(error);
  useEffect(() => {
    if (error && aloud && error !== before.current) announce(error);
    before.current = error;
  }, [error, aloud]);

  const state = useMemo(() => ({ label, aside: optional ? t.optional : undefined, note, invalid: Boolean(error), disabled, control }), [label, optional, t, note, error, disabled]);
  return (
    <View style={style}>
      <View style={styles.above}>
        <Text size="small" weight="medium" tone="ink2" onPress={() => control.current?.focus()} suppressHighlighting style={styles.label}>
          {label}
        </Text>
        {optional && <Text size="caption" tone="ink3">{t.optional}</Text>}
        {aside !== undefined && <View style={styles.aside}>{typeof aside === "string" ? <Text size="caption" tone="ink3" tabular>{aside}</Text> : aside}</View>}
      </View>
      <FieldContext value={state}>{children}</FieldContext>
      <Note note={note} wrong={Boolean(error)} />
    </View>
  );
}

const styles = StyleSheet.create({
  above: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 6, minHeight: 20, marginBottom: 6 },
  label: { flexShrink: 1 },
  aside: { marginStart: "auto", maxWidth: "100%" },
  note: { flexDirection: "row", gap: 6, paddingTop: 6 },
  mark: { paddingTop: 2 },
  said: { flexShrink: 1 },
});

"use client";

import { createContext, use, useEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { CircleAlert } from "../icons";
import { announce } from "../lib/announce";
import * as say from "../lib/say";
import { useTheme, useWords } from "../theme/provider";

import { Reveal } from "./room";
import { Swap } from "./swap";
import { Text } from "./text";

type FieldState = { label: string; note?: string; invalid: boolean; disabled: boolean; control: RefObject<{ focus: () => void } | null> };
/** @internal What opens a field of its own, a search in a sheet, puts null in it: that one isn't the Field's. */
export const FieldContext = createContext<FieldState | null>(null);

type Named = { "aria-label"?: string; accessibilityHint?: string; disabled?: boolean; invalid?: boolean };

/**
 * What a control takes from the Field round it: its name, what's said about it
 * and whether it's wrong. Its own props win. For controls of your own too: give
 * `control` as a ref to what a press on the label should focus.
 */
export function useField({ "aria-label": label, accessibilityHint, disabled, invalid }: Named) {
  const field = use(FieldContext);
  return {
    named: { "aria-label": label ?? field?.label, accessibilityHint: accessibilityHint ?? field?.note },
    disabled: disabled ?? field?.disabled ?? false,
    invalid: invalid ?? field?.invalid ?? false,
    control: field?.control,
  };
}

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
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

const fieldWords = { optional: say.optional };

/** A label, a control and what to know about it, tied together for the eye and for whoever can't see them. */
export function Field({ label, hint, error, optional = false, aside, disabled = false, style, children }: FieldProps) {
  const t = useWords(fieldWords);
  const { colors } = useTheme();
  const control = useRef<{ focus: () => void } | null>(null);
  const note = error ?? hint;
  // What was said last stays while the space for it closes.
  const last = useRef({ note, wrong: Boolean(error) });
  if (note !== undefined) last.current = { note, wrong: Boolean(error) };
  const shown = last.current;

  // Wrong from the start, it's there to be found. What's news is said.
  const before = useRef(error);
  useEffect(() => {
    if (error && error !== before.current) announce(error);
    before.current = error;
  }, [error]);

  const state = useMemo(() => ({ label: optional ? `${label}, ${t.optional}` : label, note, invalid: Boolean(error), disabled, control }), [label, optional, t, note, error, disabled]);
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
      <Reveal open={note !== undefined} watch={shown.note}>
        <Swap id={shown.wrong ? "error" : "hint"}>
          <View style={styles.note}>
            {shown.wrong && <View style={styles.mark}><CircleAlert size={14} color={colors.bad} strokeWidth={1.75} /></View>}
            <Text size="caption" tone={shown.wrong ? "bad" : "ink3"} style={styles.said}>{shown.note}</Text>
          </View>
        </Swap>
      </Reveal>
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

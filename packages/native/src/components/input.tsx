"use client";

import { useImperativeHandle, useRef, useState, type ComponentRef, type ReactNode, type Ref } from "react";
import { Pressable, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from "react-native";

import { Search, X } from "../icons";
import { useTextScale, type IconType } from "../icons/icon";
import { noOutline } from "../lib/focus";
import { useAutoFocus } from "../lib/layer";
import { useOwn } from "../lib/own";
import * as say from "../lib/say";
import { useOwnTextScale, usePrefers, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import { control } from "../theme/tokens";

import { IconButton, type ButtonSize } from "./button";
import { useField } from "./field";
import { Text } from "./text";

type Letters = ComponentRef<typeof TextInput>;

const useStyles = makeStyles(({ colors, edges, radius }) => ({
  box: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 3, borderRadius: radius.control },
  // A pill four lines tall isn't a pill.
  tall: { alignItems: "stretch", paddingVertical: 0, borderRadius: Math.min(16, radius.control) },
  rest: edges.field,
  focus: edges.fieldFocus,
  bad: edges.fieldBad,
  badFocus: edges.fieldBadFocus,
  off: edges.fieldOff,
  readonly: edges.fieldReadonly,
  ink: { color: colors.ink },
  inkOff: { color: colors.ink3 },
}));

/* Sixteen, or an iPhone would come closer to read it. */
const SIZE = 16;
const LINE = 20;

export type InputProps = Omit<TextInputProps, "style" | "editable" | "multiline" | "ref"> & {
  size?: ButtonSize;
  /** Inside, before the text: an icon, or a word like a currency. */
  prefix?: IconType | string;
  /** Inside, after the text: a unit, a small button. */
  suffix?: ReactNode;
  disabled?: boolean;
  /** Wrong. In a Field, its error says so. */
  invalid?: boolean;
  style?: StyleProp<ViewStyle>;
  /** For the letters. */
  inputStyle?: StyleProp<TextStyle>;
  ref?: Ref<Letters>;
};

type Box = InputProps & { lines?: number; most?: number };

/** One line, or several: a frame, and the phone's own field inside of it. */
function Box({ size = "md", prefix: Prefix, suffix, disabled: off, invalid: wrong, readOnly, style, inputStyle, lines, most, ref, onFocus, onBlur, "aria-label": label, accessibilityHint, autoFocus, ...props }: Box) {
  const { colors, fonts, scheme } = useTheme();
  const { boldText } = usePrefers();
  const styles = useStyles();
  const own = useOwnTextScale();
  const scale = useTextScale();
  const letters = useRef<Letters>(null);
  const arrives = useAutoFocus(letters, autoFocus);
  const [focused, setFocused] = useState(false);
  const { named, disabled, invalid, control: focusable } = useField({ "aria-label": label, accessibilityHint, disabled: off, invalid: wrong });
  useImperativeHandle(ref, () => letters.current!, []);
  // A press on the label comes here as well.
  useImperativeHandle(focusable, () => ({ focus: () => letters.current?.focus() }), []);
  const edge = disabled ? styles.off : readOnly ? styles.readonly : invalid ? (focused ? styles.badFocus : styles.bad) : focused ? styles.focus : styles.rest;
  return (
    // The whole field is the target, and not only the text's own box.
    <Pressable accessible={false} focusable={false} tabIndex={-1} disabled={disabled} onPress={() => letters.current?.focus()} style={[styles.box, lines !== undefined && styles.tall, { minHeight: control[size].height }, edge, style]}>
      {Prefix && (typeof Prefix === "string" ? <Text size="title" weight="regular" tone="ink3">{Prefix}</Text> : <Prefix size={16} color={colors.ink3} strokeWidth={1.75} />)}
      <TextInput
        placeholderTextColor={colors.ink3}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        selectionHandleColor={colors.accent}
        keyboardAppearance={scheme}
        underlineColorAndroid="transparent"
        {...(own !== undefined && { allowFontScaling: false })}
        {...props}
        autoFocus={arrives}
        {...named}
        {...(invalid && ({ "aria-invalid": true } as object))}
        ref={letters}
        editable={!disabled && !readOnly}
        aria-disabled={disabled || undefined}
        multiline={lines !== undefined}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[
          fixed.letters,
          fonts[boldText ? "medium" : "regular"],
          disabled ? styles.inkOff : styles.ink,
          { fontSize: SIZE * (own ?? 1) },
          lines !== undefined && [fixed.lines, { lineHeight: LINE * (own ?? 1), minHeight: lines * LINE * scale + 16, maxHeight: most! * LINE * scale + 16 }],
          noOutline,
          inputStyle,
        ]}
      />
      {suffix !== undefined && <View style={fixed.suffix}>{typeof suffix === "string" ? <Text size="small" tone="ink3">{suffix}</Text> : suffix}</View>}
    </Pressable>
  );
}

/** One line of text. In a Field it takes its name, its hint and its error from there. */
export const Input = (props: InputProps) => <Box {...props} />;

export type TextareaProps = Omit<InputProps, "size" | "prefix" | "suffix"> & {
  /** How many lines it has with nothing in it. */
  rows?: number;
  /** How many it grows to before it scrolls. */
  maxRows?: number;
};

/** Several lines. It grows with what's written, from `rows` up. */
export const Textarea = ({ rows = 3, maxRows = 12, ...props }: TextareaProps) => <Box {...props} lines={rows} most={Math.max(rows, maxRows)} />;

export type SearchInputProps = Omit<InputProps, "prefix" | "suffix" | "defaultValue">;

const searchWords = { clear: say.clear, search: say.search };

/** Text that narrows what's on screen. The cross empties it. */
export function SearchInput({ value, onChangeText, placeholder, ref, ...props }: SearchInputProps) {
  const t = useWords(searchWords);
  const letters = useRef<Letters>(null);
  const [text, change] = useOwn(value, "", onChangeText);
  useImperativeHandle(ref, () => letters.current!, []);
  return (
    <Input
      aria-label={placeholder ?? t.search}
      returnKeyType="search"
      autoCorrect={false}
      autoCapitalize="none"
      {...props}
      ref={letters}
      {...({ role: "searchbox" } as object)}
      value={text}
      onChangeText={change}
      placeholder={placeholder ?? t.search}
      prefix={Search}
      suffix={
        text ? (
          <IconButton
            size="xs"
            icon={X}
            label={t.clear}
            onPress={() => {
              change("");
              letters.current?.focus();
            }}
            style={fixed.cross}
          />
        ) : undefined
      }
    />
  );
}

const fixed = StyleSheet.create({
  letters: { flex: 1, minWidth: 0, alignSelf: "stretch", padding: 0, margin: 0, borderWidth: 0, backgroundColor: "transparent" },
  lines: { paddingVertical: 8, textAlignVertical: "top" },
  suffix: { flexDirection: "row", alignItems: "center", gap: 4, marginEnd: -4 },
  cross: { marginEnd: -2 },
});

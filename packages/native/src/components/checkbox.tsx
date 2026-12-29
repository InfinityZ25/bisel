"use client";

import { useImperativeHandle, useRef, useState, type ComponentRef } from "react";
import type { StyleProp, View, ViewStyle } from "react-native";

import { touch } from "../lib/haptics";
import { useOwn } from "../lib/own";
import { reach, type PressProps } from "../lib/press";
import { attend } from "../lib/reader";
import { useTheme } from "../theme/provider";

import { Choice, Mark, useAcross, useDown } from "./choice";
import { useField } from "./field";
import { Tick } from "./tick";

export type CheckboxProps = Omit<PressProps, "children" | "onPress" | "role" | "sinks" | "tint" | "hover" | "wide" | "style"> & {
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** Some, but not all, of what it stands for. A press on it ticks them all. */
  indeterminate?: boolean;
  /** Beside it, and part of what can be pressed. Without one, give it an aria-label or a Field. */
  label?: string;
  /** Under the label, smaller. It's read aloud after it. */
  description?: string;
  /** Wrong: it has to be ticked and isn't. In a Field, its error says so. */
  invalid?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Yes or no, sent with the rest of the form. For something that takes effect at once, use Switch. The tick is drawn, and between some and all it swings from a line to a tick. */
export function Checkbox({ checked, defaultChecked = false, onCheckedChange, indeterminate = false, label, description, invalid: wrong, disabled: off, style, ref, "aria-label": named, accessibilityHint, ...props }: CheckboxProps) {
  const [on, change] = useOwn(checked, defaultChecked, onCheckedChange);
  const { colors } = useTheme();
  const across = useAcross();
  const field = useField({ "aria-label": named ?? label, accessibilityHint: accessibilityHint ?? description, disabled: off, invalid: wrong });
  const element = useRef<ComponentRef<typeof View>>(null);
  useImperativeHandle(ref, () => element.current!, []);
  useImperativeHandle(field.control, () => ({ focus: () => attend(element.current) }), []);
  const press = useDown(field.disabled, label === undefined ? reach(across) : 0);

  // Each time it comes on it's another tick, drawn anew. The old one stays for as long as it takes to fade.
  const lit = on || indeterminate;
  const [drawn, setDrawn] = useState({ lit, times: 0, some: indeterminate });
  if (drawn.lit !== lit || (lit && drawn.some !== indeterminate)) setDrawn({ lit, times: drawn.times + (lit && !drawn.lit ? 1 : 0), some: lit ? indeterminate : drawn.some });

  return (
    <Choice
      {...props}
      {...field.named}
      {...(field.invalid && ({ "aria-invalid": true } as object))}
      ref={element}
      role="checkbox"
      aria-checked={indeterminate ? "mixed" : on}
      disabled={field.disabled}
      onPress={() => {
        touch("tap");
        change(!on);
      }}
      press={press}
      label={label}
      description={description}
      style={style}
      mark={
        <Mark on={lit} down={press.down} invalid={field.invalid}>
          <Tick key={drawn.times} size={(across * 14) / 18} color={colors.onAccent} some={drawn.some} draws={drawn.times > 0} />
        </Mark>
      }
    />
  );
}

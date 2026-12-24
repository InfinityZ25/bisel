"use client";

import { useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both } from "../lib/events.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { ChevronDown, Search, X } from "../lib/icons.js";
import { formatAmount, parseAmount, roundAmount } from "../lib/numbers.js";
import { useMergedRefs, setNativeValue } from "../lib/refs.js";

import { IconButton, type ButtonSize } from "./button.js";
import { FieldContext, useField, useFormReset } from "./field.js";
import { Kbd } from "./kbd.js";
import { useSettings, useWords } from "./provider.js";

const heights: Record<ButtonSize, string> = { sm: "h-control-sm", md: "h-control-md", lg: "h-control-lg" };

export type InputProps = Omit<ComponentProps<"input">, "size" | "prefix"> & {
  size?: ButtonSize;
  /** Inside the field, before the text: an icon, a currency. */
  prefix?: ReactNode;
  /** Inside the field, after the text: a unit, a small button. */
  suffix?: ReactNode;
};

/** One line of text. */
export function Input({ size = "md", prefix, suffix, className, ref, ...props }: InputProps) {
  const input = useRef<HTMLInputElement>(null);
  const merged = useMergedRefs(input, ref);
  const control = useField(props);
  if (!prefix && !suffix) return <input ref={merged} className={cn("bisel-input field-control w-full min-w-0 rounded-control px-3.5", heights[size], className)} {...control} />;
  return (
    <div
      onPointerDown={(event) => {
        // The whole field is the target, not only the text's own box.
        if ((event.target as Element).closest("button, a, input")) return;
        event.preventDefault();
        input.current?.focus();
      }}
      className={cn("field-control flex w-full min-w-0 cursor-text items-center gap-2 rounded-control px-3.5", heights[size], className)}
    >
      {prefix && <span className="flex shrink-0 items-center text-ink-3 [&_svg]:size-4">{prefix}</span>}
      <input ref={merged} className="bisel-input h-full w-full min-w-0 flex-1 bg-transparent text-inherit outline-none placeholder:text-ink-3 disabled:cursor-not-allowed" {...control} />
      {suffix && <span className="-me-1 flex shrink-0 items-center gap-1 text-small text-ink-3 [&_svg]:size-4">{suffix}</span>}
    </div>
  );
}

export type TextareaProps = ComponentProps<"textarea">;

/** Several lines. It grows with what is written, from `rows` up. */
export function Textarea({ rows = 3, className, style, ...props }: TextareaProps) {
  return (
    <textarea
      rows={rows}
      className={cn("field-control block max-h-96 w-full min-w-0 resize-none overflow-y-auto rounded-area px-3.5 py-2", className)}
      style={{ fieldSizing: "content", minHeight: `calc(${rows} * 1.25rem + 1rem + 2px)`, ...style } as React.CSSProperties}
      {...useField(props)}
    />
  );
}

export type SelectProps = Omit<ComponentProps<"select">, "size"> & {
  size?: ButtonSize;
  /** An empty first option, shown while nothing is chosen. */
  placeholder?: string;
};

/** The platform's own list, in Bisel's frame. Best for up to a dozen options; longer lists want a Combobox. */
export function Select({ size = "md", placeholder, className, children, ...props }: SelectProps) {
  const control = useField(props);
  const uncontrolled = props.value === undefined && props.defaultValue === undefined;
  return (
    <span className={cn("relative block w-full min-w-0", className)}>
      <select className={cn("bisel-input field-control w-full min-w-0 cursor-pointer appearance-none truncate rounded-control ps-3.5 pe-9", heights[size])} {...(placeholder && uncontrolled ? { defaultValue: "" } : {})} {...control}>
        {placeholder && <option value="" disabled={props.required}>{placeholder}</option>}
        {children}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute inset-y-0 end-3 my-auto size-4 text-ink-3" />
    </span>
  );
}

export type SearchInputProps = Omit<InputProps, "prefix" | "suffix" | "type"> & {
  /** Every keystroke, and "" when it's cleared. */
  onValueChange?: (value: string) => void;
  /** A key that brings the focus here from anywhere on the page, like "/". */
  shortcut?: string;
};

const searchInputWords = { clear: say.clear, search: say.search };

/** Text that narrows what's on screen. Escape or the cross empties it. */
export function SearchInput({ onValueChange, onChange, onKeyDown, shortcut, placeholder, className, ref, defaultValue, value, ...props }: SearchInputProps) {
  const t = useWords(searchInputWords);
  const input = useRef<HTMLInputElement>(null);
  const [own, setOwn] = useState(String(defaultValue ?? ""));
  const text = value === undefined ? own : String(value);
  const labelled = Boolean(useContext(FieldContext) || props["aria-labelledby"] || props.id);
  useFormReset(input, () => {
    // A value the page keeps is the page's to put back, as with any field.
    if (value !== undefined && defaultValue === undefined) return;
    const first = String(defaultValue ?? "");
    setOwn(first);
    if (first !== text) onValueChange?.(first);
  });

  useEffect(() => {
    if (!shortcut) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (event.key !== shortcut || event.metaKey || event.ctrlKey || event.altKey || target.isContentEditable || target.closest("input, textarea, select, dialog, [popover]")) return;
      event.preventDefault();
      input.current?.focus();
      input.current?.select();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [shortcut]);

  const clear = () => {
    if (!input.current) return;
    setNativeValue(input.current, "");
    input.current.focus();
  };

  return (
    <Input
      ref={useMergedRefs(input, ref)}
      type="search"
      role="searchbox"
      autoComplete="off"
      spellCheck={false}
      placeholder={placeholder ?? t.search}
      aria-label={labelled ? undefined : (placeholder ?? t.search)}
      value={text}
      onChange={(event) => {
        setOwn(event.target.value);
        onChange?.(event);
        onValueChange?.(event.target.value);
      }}
      onKeyDown={both(onKeyDown, (event) => {
        if (event.key !== "Escape" || !text) return;
        event.preventDefault();
        clear();
      })}
      prefix={<Search aria-hidden />}
      suffix={
        <span className="bisel-clear">
          <span inert={!text} data-hidden={!text || undefined} className="-me-1">
            <button type="button" disabled={props.disabled} aria-label={t.clear} onClick={clear} className="press focus-ring relative grid size-6 cursor-pointer place-items-center rounded-full text-ink-3 before:absolute before:-inset-2.5 enabled:hover:bg-surface-3 enabled:hover:text-ink disabled:cursor-not-allowed disabled:opacity-50">
              <X aria-hidden className="size-3.5!" />
            </button>
          </span>
          {shortcut && <span data-hidden={Boolean(text) || undefined} className="touch:hidden"><Kbd>{shortcut}</Kbd></span>}
        </span>
      }
      className={className}
      {...props}
    />
  );
}

export type PasswordInputProps = Omit<InputProps, "type" | "suffix">;

const passwordInputWords = { hidePassword: say.hidePassword, showPassword: say.showPassword };

/** A password, hidden until it's asked for. The eye at its end is open while it can be read and closed while it can't. */
export function PasswordInput({ ref, ...props }: PasswordInputProps) {
  const t = useWords(passwordInputWords);
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<[number | null, number | null] | null>(null);
  const [shown, setShown] = useState(false);
  // Changing what kind of field it is would send the caret to one end.
  useIsomorphicLayoutEffect(() => {
    if (caret.current && document.activeElement === input.current) input.current?.setSelectionRange(...caret.current);
    caret.current = null;
  }, [shown]);
  return (
    <Input
      ref={useMergedRefs(input, ref)}
      type={shown ? "text" : "password"}
      autoComplete="current-password"
      autoCapitalize="none"
      spellCheck={false}
      {...props}
      suffix={
        <IconButton
          size="xs"
          label={shown ? t.hidePassword : t.showPassword}
          disabled={props.disabled}
          // The typing goes on where it was.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            caret.current = [input.current?.selectionStart ?? null, input.current?.selectionEnd ?? null];
            setShown(!shown);
          }}
          className="-me-1 touch:before:-inset-2.5 over:[&>svg]:size-4"
        >
          {/* The upper lid comes down onto the lower one, and then there are lashes. */}
          <svg aria-hidden viewBox="0 0 24 24" data-closed={!shown || undefined} className="bisel-eye">
            <g>
              <path d="M2.5 12C4.8 7.6 8.1 5.4 12 5.4S19.2 7.6 21.5 12" />
              <path d="M2.5 12C4.8 16.4 8.1 18.6 12 18.6S19.2 16.4 21.5 12" />
              <circle cx="12" cy="12" r="3" />
              <path d="M12 18.6v3.2M6.4 16.9l-1.7 2.6M17.6 16.9l1.7 2.6" />
            </g>
          </svg>
        </IconButton>
      }
    />
  );
}

export type AmountInputProps = Omit<InputProps, "value" | "defaultValue" | "type" | "prefix" | "onChange"> & {
  value?: number | null;
  defaultValue?: number | null;
  onValueChange?: (value: number | null) => void;
  /** Shown before the number: "$", "€". */
  currency?: string;
  /** How many are shown. What's typed with more is rounded to them. */
  decimals?: number;
};

const amountInputWords = { invalidAmount: say.invalidAmount };

/**
 * Money, typed the way people type it: "1.250,5", "1,250.50" and "1250.5" all
 * mean the same. The form gets a plain number.
 */
export function AmountInput({ value, defaultValue, onValueChange, currency, decimals = 2, name, onBlur, onKeyDown, className, ref, ...props }: AmountInputProps) {
  const { locale } = useSettings();
  const t = useWords(amountInputWords);
  const show = (amount: number | null) => (amount === null ? "" : formatAmount(amount, locale, decimals));
  const field = useField({ ...props, name });
  const [own, setOwn] = useState(defaultValue ?? null);
  const amount = value === undefined ? own : value;
  const [text, setText] = useState(show(amount));
  const [shown, setShown] = useState(amount);
  const input = useRef<HTMLInputElement>(null);
  if (shown !== amount) {
    setShown(amount);
    if (parseAmount(text, locale) !== amount) setText(show(amount));
  }
  // In another language the same amount is written another way.
  const [written, setWritten] = useState(locale);
  if (written !== locale) {
    setWritten(locale);
    if (amount !== null && parseAmount(text, written) === amount) setText(show(amount));
  }
  const wrong = text.trim() !== "" && parseAmount(text, locale) === null;
  useEffect(() => {
    input.current?.setCustomValidity(wrong ? t.invalidAmount : "");
  }, [wrong, t]);
  const set = (next: number | null) => {
    setOwn(next);
    setShown(next);
    onValueChange?.(next);
  };
  /** What was typed is written out, and the amount is what it then says. One that nobody has touched stays as it came. */
  const settle = () => {
    if (wrong || text === show(amount)) return;
    const said = amount === null ? null : roundAmount(amount, decimals);
    if (said !== amount) set(said);
    setText(show(said));
  };
  useFormReset(input, () => {
    // An amount the page keeps is the page's to put back.
    const first = value === undefined || defaultValue !== undefined ? (defaultValue ?? null) : value;
    if (first !== amount) set(first);
    setText(show(first));
  });
  return (
    <>
      {/* The field around has been asked already, and would say its hint twice. */}
      <FieldContext value={null}>
        <Input
          {...field}
          ref={useMergedRefs(input, ref)}
          name=""
          data-field={field.name}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          prefix={currency}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            set(parseAmount(event.target.value, locale));
          }}
          onBlur={both(onBlur, settle)}
          // Enter sends the form from inside the field, with no blur first.
          onKeyDown={both(onKeyDown, (event) => event.key === "Enter" && settle())}
          className={cn("tabular-nums", className)}
        />
      </FieldContext>
      {field.name && <input type="hidden" name={field.name} value={amount ?? ""} disabled={field.disabled} form={field.form} />}
    </>
  );
}

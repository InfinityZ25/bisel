"use client";

import { Check, ChevronsUpDown, Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { useFloating } from "../lib/floating.js";
import { fold, tagColorFor, type TagColor } from "../lib/names.js";

import { Tag } from "./badge.js";
import { IconButton, type ButtonSize } from "./button.js";
import { useField } from "./field.js";
import { Input } from "./input.js";
import { optionClass } from "./menu.js";
import { useBisel } from "./provider.js";
import { Spinner } from "./spinner.js";

export type ComboboxOption = {
  value: string;
  label: string;
  /** A second line that is searched too: a code, a city. */
  detail?: string;
  icon?: ReactNode;
  disabled?: boolean;
};

/** Every word typed must appear somewhere, accents and case aside. */
export function matches(text: string, typed: string): boolean {
  const haystack = fold(text);
  return fold(typed).split(/\s+/).filter(Boolean).every((word) => haystack.includes(word));
}

/** A list under a text field: whether it's open and the option the arrows are on. */
function useListbox(count: number, onDismiss: () => void) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const anchor = useRef<HTMLDivElement>(null);
  const id = useId();
  const panel = useFloating({
    open,
    anchor: () => anchor.current,
    matchWidth: true,
    onDismiss: () => {
      setOpen(false);
      onDismiss();
    },
  });
  const at = Math.min(active, Math.max(0, count - 1));
  useEffect(() => {
    if (open) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: "nearest" });
  }, [at, open, id]);
  const onKeyDown = (event: KeyboardEvent, choose: (index: number) => void, show: () => void) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return show();
      setActive((at + (event.key === "ArrowDown" ? 1 : -1) + count) % Math.max(1, count));
    } else if (event.key === "Enter" && open && count) {
      event.preventDefault();
      choose(at);
    }
  };
  return { open, setOpen, active: at, setActive, anchor, panel, id, onKeyDown };
}

function Listbox({ id, label, multiple, children, footer }: { id: string; label: string; multiple?: boolean; children: ReactNode; footer?: ReactNode }) {
  return (
    // The field keeps the focus while the pointer picks.
    <div onMouseDown={(event) => event.preventDefault()} className="floating-surface flex max-h-[inherit] flex-col overflow-hidden rounded-float">
      <div id={id} role="listbox" aria-label={label} aria-multiselectable={multiple || undefined} className="max-h-80 min-h-0 overflow-y-auto overscroll-contain p-1 empty:hidden">{children}</div>
      {footer && <div className="px-3.5 py-2.5 text-small text-ink-3 not-first:border-t not-first:border-line">{footer}</div>}
    </div>
  );
}

const SHOWN = 80;

export type ComboboxProps = {
  options?: ComboboxOption[];
  /** Asks elsewhere as someone types, after a short pause. The signal aborts when the answer no longer matters. */
  search?: (text: string, signal: AbortSignal) => Promise<ComboboxOption[]>;
  value?: string | null;
  defaultValue?: string | null;
  /** With `search`, the choice there already is: it may not be among the results. */
  selected?: ComboboxOption | null;
  onValueChange?: (value: string | null, option: ComboboxOption | null) => void;
  name?: string;
  placeholder?: string;
  size?: ButtonSize;
  required?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  /** A choice can be taken back with a cross. */
  clearable?: boolean;
  "aria-label"?: string;
  className?: string;
};

/** A select you can type into, for lists too long to scan. */
export function Combobox({ options = [], search, value, defaultValue = null, selected, onValueChange, name, placeholder, size, required, disabled, autoFocus, clearable = false, className, ...aria }: ComboboxProps) {
  const { t } = useBisel();
  const field = useField({ name, ...aria });
  const [own, setOwn] = useState<ComboboxOption | null>(selected ?? options.find((option) => option.value === (value ?? defaultValue)) ?? null);
  const current = value === undefined ? own : own?.value === value ? own : (options.find((option) => option.value === value) ?? (selected?.value === value ? selected! : null));
  const [typed, setTyped] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<{ text: string; options: ComboboxOption[]; failed?: boolean } | null>(null);
  const asked = typed?.trim() ?? "";
  const list = search ? (found?.options ?? []) : asked ? options.filter((option) => matches(`${option.label} ${option.detail ?? ""}`, asked)) : options;
  const shown = list.slice(0, SHOWN);
  const { open, setOpen, active, setActive, anchor, panel, id, onKeyDown } = useListbox(shown.length, () => setTyped(null));
  const waiting = Boolean(search) && open && found?.text !== asked;

  useEffect(() => {
    if (!search || !open || found?.text === asked) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      search(asked, controller.signal).then(
        (results) => !controller.signal.aborted && setFound({ text: asked, options: results }),
        () => !controller.signal.aborted && setFound({ text: asked, options: [], failed: true }),
      );
    }, asked ? 200 : 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, open, asked, found?.text]);
  useEffect(() => {
    input.current?.setCustomValidity(required && !current ? t.choose.replace("…", "") : "");
  }, [required, current, t]);

  const show = () => {
    if (open || disabled) return;
    setActive(Math.max(0, shown.findIndex((option) => option.value === current?.value)));
    setOpen(true);
  };
  const set = (option: ComboboxOption | null) => {
    if (option?.disabled) return;
    setOwn(option);
    setTyped(null);
    setOpen(false);
    onValueChange?.(option?.value ?? null, option);
    // The form hears of it like of any other field.
    queueMicrotask(() => input.current?.dispatchEvent(new Event("input", { bubbles: true })));
  };

  return (
    <div ref={anchor} className={cn("relative min-w-0", className)}>
      <Input
        {...field}
        ref={input}
        name=""
        data-field={field.name}
        size={size}
        role="combobox"
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        disabled={disabled}
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-activedescendant={open && shown[active] ? `${id}-${active}` : undefined}
        aria-required={required || undefined}
        placeholder={placeholder ?? t.choose}
        value={typed ?? current?.label ?? ""}
        onFocus={(event) => event.currentTarget.select()}
        onClick={show}
        onChange={(event) => {
          setTyped(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
          // Emptied, an optional choice is taken back; anything else returns to the choice there was.
          if (typed !== null && !typed.trim() && !required && current) set(null);
          setTyped(null);
        }}
        onKeyDown={(event) => onKeyDown(event, (index) => set(shown[index]), show)}
        prefix={current?.icon && typed === null ? current.icon : undefined}
        suffix={
          <>
            {clearable && current && !disabled && (
              <IconButton size="xs" label={t.clear} tip={false} tabIndex={-1} onClick={() => set(null)}><X aria-hidden /></IconButton>
            )}
            {waiting && found ? <Spinner /> : <ChevronsUpDown aria-hidden className="pointer-events-none" />}
          </>
        }
      />
      {field.name && <input type="hidden" name={field.name} value={current?.value ?? ""} />}
      <div ref={panel} popover="manual" className="bisel-floating">
        <Listbox
          id={id}
          label={aria["aria-label"] ?? placeholder ?? t.choose}
          footer={
            !found && waiting ? <span className="flex items-center gap-2"><Spinner />{t.loading}</span>
              : found?.failed ? t.loadFailed
              : shown.length === 0 ? t.noResults
              : list.length > shown.length ? t.moreItems(list.length - shown.length)
              : undefined
          }
        >
          {shown.map((option, index) => {
            const on = option.value === current?.value;
            return (
              <div
                key={option.value}
                id={`${id}-${index}`}
                role="option"
                aria-selected={on}
                aria-disabled={option.disabled || undefined}
                data-active={index === active || undefined}
                onPointerMove={() => index !== active && setActive(index)}
                onClick={() => set(option)}
                className={optionClass}
              >
                {option.icon}
                <span className="min-w-0 flex-1">
                  <span className="block truncate">{option.label}</span>
                  {option.detail && <span className="block truncate text-caption text-ink-3">{option.detail}</span>}
                </span>
                {on && <Check aria-hidden className="icon-strong size-3.5! text-accent-ink!" />}
              </div>
            );
          })}
        </Listbox>
      </div>
    </div>
  );
}

export type TagOption = { name: string; color?: TagColor };

export type TagPickerProps = {
  options: TagOption[];
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** Lets someone add a word that isn't in the list yet. */
  onCreate?: (name: string) => void;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  "aria-label"?: string;
  className?: string;
};

/** Several words from a list, kept inside the field. Backspace takes back the last. */
export function TagPicker({ options, value, defaultValue = [], onValueChange, onCreate, name, placeholder, disabled, className, ...aria }: TagPickerProps) {
  const { t } = useBisel();
  const { name: fieldName, ...field } = useField({ name, ...aria });
  const [own, setOwn] = useState(defaultValue);
  const chosen = value ?? own;
  const [typed, setTyped] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const text = typed.trim();
  const shown = options.filter((option) => matches(option.name, text));
  const creates = Boolean(onCreate && text && !options.some((option) => fold(option.name) === fold(text)));
  const { open, setOpen, active, setActive, anchor, panel, id, onKeyDown } = useListbox(shown.length + (creates ? 1 : 0), () => setTyped(""));
  const colorOf = (tag: string) => options.find((option) => option.name === tag)?.color ?? tagColorFor(tag);
  const set = (next: string[]) => {
    setOwn(next);
    onValueChange?.(next);
  };
  const toggle = (index: number) => {
    const tag = shown[index]?.name ?? text;
    if (!shown[index]) onCreate?.(tag);
    set(chosen.includes(tag) ? chosen.filter((each) => each !== tag) : [...chosen, tag]);
    setTyped("");
    input.current?.focus();
  };

  return (
    <div ref={anchor} className={cn("relative min-w-0", className)}>
      <div
        onPointerDown={(event) => {
          if ((event.target as Element).closest("button, input")) return;
          event.preventDefault();
          input.current?.focus();
          setOpen(true);
        }}
        className="field-control flex min-h-control-md w-full cursor-text flex-wrap items-center gap-1 rounded-area px-1.5 py-1"
      >
        {chosen.map((tag) => (
          <span key={tag} className="relative inline-flex max-w-full">
            <Tag color={colorOf(tag)} className="pe-5">{tag}</Tag>
            <button type="button" disabled={disabled} aria-label={t.remove(tag)} onClick={() => set(chosen.filter((each) => each !== tag))} className="focus-ring-inset absolute inset-y-0 end-0 grid w-5 cursor-pointer place-items-center rounded-mark opacity-60 transition-opacity hover:opacity-100 touch:before:absolute touch:before:-inset-2">
              <X aria-hidden className="icon-strong size-3" />
            </button>
          </span>
        ))}
        <input
          ref={input}
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled}
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          aria-activedescendant={open ? `${id}-${active}` : undefined}
          placeholder={chosen.length ? undefined : (placeholder ?? t.choose)}
          value={typed}
          onClick={() => setOpen(true)}
          onBlur={() => {
            setOpen(false);
            setTyped("");
          }}
          onChange={(event) => {
            setTyped(event.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Backspace" && !typed && chosen.length) set(chosen.slice(0, -1));
            else onKeyDown(event, toggle, () => setOpen(true));
          }}
          className="h-6 min-w-24 flex-1 bg-transparent px-2 text-inherit outline-none placeholder:text-ink-3"
          {...field}
        />
      </div>
      {fieldName && chosen.map((tag) => <input key={tag} type="hidden" name={fieldName} value={tag} />)}
      <div ref={panel} popover="manual" className="bisel-floating">
        <Listbox id={id} label={aria["aria-label"] ?? placeholder ?? t.choose} multiple footer={!shown.length && !creates ? t.noResults : undefined}>
          {shown.map((option, index) => {
            const on = chosen.includes(option.name);
            return (
              <div key={option.name} id={`${id}-${index}`} role="option" aria-selected={on} data-active={index === active || undefined} onPointerMove={() => index !== active && setActive(index)} onClick={() => toggle(index)} className={optionClass}>
                <span className="min-w-0 flex-1"><Tag color={option.color}>{option.name}</Tag></span>
                {on && <Check aria-hidden className="icon-strong size-3.5! text-accent-ink!" />}
              </div>
            );
          })}
          {creates && (
            <div id={`${id}-${shown.length}`} role="option" aria-selected={false} data-active={active === shown.length || undefined} onPointerMove={() => setActive(shown.length)} onClick={() => toggle(shown.length)} className={optionClass}>
              <Plus aria-hidden />
              <span className="truncate">{t.create(text)}</span>
            </div>
          )}
        </Listbox>
      </div>
    </div>
  );
}

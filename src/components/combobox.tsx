"use client";

import { useEffect, useId, useMemo, useRef, useState, type ComponentProps, type KeyboardEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both, isOff } from "../lib/events.js";
import { useDrawn, useFloating, useIsomorphicLayoutEffect } from "../lib/floating.js";
import { Check, ChevronsUpDown, Plus, X } from "../lib/icons.js";
import { keyboardInitiated } from "../lib/modality.js";
import { finder, fold, tagColorFor, type TagColor } from "../lib/names.js";
import { useMergedRefs } from "../lib/refs.js";
import { prefersReducedMotion, springEasing } from "../lib/spring.js";

import { Tag } from "./badge.js";
import { type ButtonSize, QuietIconButton } from "./button.js";
import { FieldContext, useField, useFormReset } from "./field.js";
import { Input } from "./input.js";
import { Highlight, optionClass } from "./menu.js";
import { AutoSize, Rearrange } from "./motion.js";
import { useWords } from "./provider.js";
import { Spinner } from "./spinner.js";

export type ComboboxOption = {
  value: string;
  label: string;
  /** A second line that is searched too: a code, a city. */
  detail?: string;
  icon?: ReactNode;
  disabled?: boolean;
};

/** A list under a text field: whether it's open and the option the arrows are on. */
function useListbox({ open, setOpen, count, onDismiss }: { open: boolean; setOpen: (open: boolean) => void; count: number; onDismiss: () => void }) {
  const [active, setActive] = useState(0);
  /** The panel has been shown, so what's in it can be measured. */
  const [placed, setPlaced] = useState(false);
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
  useIsomorphicLayoutEffect(() => setPlaced(open), [open]);
  useIsomorphicLayoutEffect(() => {
    // Just opened it shows the choice there is; after that, only the arrows can leave the list's view.
    if (open && (!placed || keyboardInitiated())) document.getElementById(`${id}-${at}`)?.scrollIntoView({ block: "nearest" });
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
  return { active: at, setActive, anchor, panel, id, onKeyDown, list: { id, placed, marked: open && !placed ? null : `${id}-${at}`, count }, drawn: useDrawn(open) };
}

/** The form hears of a choice as it does of anything typed. */
const tellForm = (input: HTMLInputElement | null) => queueMicrotask(() => input?.dispatchEvent(new Event("input", { bubbles: true })));

/** What the list is showing goes on showing while it closes, though the field already says something else. */
function useKept<Value>(open: boolean, value: Value): Value {
  const [kept, setKept] = useState(value);
  if (open && kept !== value) setKept(value);
  return open ? value : kept;
}

type ListboxProps = {
  id: string;
  label: string;
  placed: boolean;
  /** The id of the option the highlight is on. Opening there's none, so that it's where it belongs from the start. */
  marked: string | null;
  count: number;
  /** Changes when what's listed does. */
  watch: string;
  multiple?: boolean;
  children: ReactNode;
  footer?: ReactNode;
};

function Listbox({ id, label, placed, marked, count, watch, multiple, children, footer }: ListboxProps) {
  const surface = useRef<HTMLDivElement>(null);
  const height = useRef<number | null>(null);
  const motion = useRef<Animation | null>(null);
  // The options are there at once, however they were asked for. Only the edge under them takes a moment.
  useIsomorphicLayoutEffect(() => {
    const element = surface.current;
    if (!element || !placed) return void (height.current = null);
    const from = motion.current?.playState === "running" ? element.offsetHeight : height.current;
    motion.current?.cancel();
    const to = (height.current = element.offsetHeight);
    if (from === null || from === to || prefersReducedMotion()) return;
    motion.current = element.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 240, easing: springEasing });
  }, [placed, watch]);
  return (
    // The field keeps the focus while the pointer picks.
    <div ref={surface} onMouseDown={(event) => event.preventDefault()} className="floating-surface flex max-h-[inherit] flex-col overflow-hidden rounded-float">
      <div id={id} role="listbox" aria-label={label} aria-multiselectable={multiple || undefined} className="relative isolate max-h-80 min-h-0 scroll-py-1 overflow-y-auto overscroll-contain p-1 [scrollbar-width:thin]" hidden={!count}>
        <Highlight at={marked} />
        {children}
      </div>
      {footer && <div className="shrink-0 px-3.5 py-2.5 text-small text-ink-3 data-below:border-t data-below:border-line" data-below={count > 0 || undefined}>{footer}</div>}
    </div>
  );
}

/** The highlight is drawn once for the whole list, and by the option itself until it has been measured. */
const choiceClass = cn(optionClass, "in-data-thumb:not-active:data-active:bg-transparent");

const SHOWN = 80;

/** What the text field inside takes, but for what is the control's own. */
type TextProps = Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type" | "size" | "prefix" | "list" | "readOnly">;

export type ComboboxProps = TextProps & {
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

const comboboxWords = { choose: say.choose, clear: say.clear, loadFailed: say.loadFailed, loading: say.loading, moreItems: say.moreItems, noResults: say.noResults };

/** A select you can type into, for lists too long to scan. */
export function Combobox({ options = [], search, value, defaultValue, selected, onValueChange, name, placeholder, size, required, disabled, autoFocus, clearable = false, className, ref, onFocus, onClick, onBlur, onKeyDown, ...props }: ComboboxProps) {
  const t = useWords(comboboxWords);
  const field = useField({ name, ...props });
  const [own, setOwn] = useState<ComboboxOption | null>(selected ?? options.find((option) => option.value === (value ?? defaultValue)) ?? null);
  const current = value === undefined ? own : own?.value === value ? own : (options.find((option) => option.value === value) ?? (selected?.value === value ? selected! : null));
  const [typed, setTyped] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const merged = useMergedRefs(input, ref);
  const [found, setFound] = useState<{ text: string; options: ComboboxOption[]; failed?: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  /** Enter was pressed before the answer was here. */
  const [early, setEarly] = useState(false);
  const asked = useKept(open, typed?.trim() ?? "");
  const list = useMemo(() => (search ? (found?.options ?? []) : asked ? options.filter(finder(asked, (option) => `${option.label} ${option.detail ?? ""}`)) : options), [search, found, asked, options]);
  const shown = list.slice(0, SHOWN);
  const { active, setActive, anchor, panel, id, onKeyDown: onListKey, list: listed, drawn } = useListbox({ open, setOpen, count: shown.length, onDismiss: () => setTyped(null) });
  const waiting = Boolean(search) && open && found?.text !== asked;
  const note = useKept(open, !found && waiting ? "waiting" : found?.failed ? "failed" : !shown.length ? "none" : list.length > shown.length ? "more" : "");
  const words = { waiting: t.loading, failed: t.loadFailed, none: t.noResults, more: t.moreItems(list.length - shown.length), "": "" }[note];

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
    // Opening, it lists everything again.
    setActive(Math.max(0, (search ? list : options).slice(0, SHOWN).findIndex((option) => option.value === current?.value)));
    setOpen(true);
  };
  const set = (option: ComboboxOption | null) => {
    if (option?.disabled) return;
    setOwn(option);
    setTyped(null);
    setOpen(false);
    onValueChange?.(option?.value ?? null, option);
    tellForm(input.current);
  };
  useEffect(() => {
    if (!early || waiting) return;
    setEarly(false);
    if (open && shown[0]) set(shown[0]);
  }, [early, waiting]);
  useFormReset(input, () => {
    setTyped(null);
    // A choice the page keeps is the page's to put back.
    if (value !== undefined && defaultValue === undefined) return;
    const first = options.find((option) => option.value === defaultValue) ?? (defaultValue === undefined || selected?.value === defaultValue ? selected : null) ?? null;
    setOwn(first);
    if (first?.value !== current?.value) onValueChange?.(first?.value ?? null, first);
  });

  return (
    <div ref={anchor} className={cn("relative min-w-0", className)}>
      {/* The field around has been asked already, and would say its hint twice. */}
      <FieldContext value={null}>
        <Input
          {...field}
          ref={merged}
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
          onFocus={both(onFocus, (event) => event.currentTarget.select())}
          onClick={both(onClick, show)}
          onChange={(event) => {
            setTyped(event.target.value);
            setActive(0);
            setOpen(true);
            setEarly(false);
          }}
          onBlur={both(onBlur, () => {
            setOpen(false);
            // Emptied, an optional choice is taken back; anything else returns to the choice there was.
            if (typed !== null && !typed.trim() && !required && current) set(null);
            setTyped(null);
          })}
          onKeyDown={both(onKeyDown, (event) => {
            // Whoever types and presses Enter in one go means what they typed, not what's still listed from before.
            if (event.key !== "Enter" || !waiting || typed === null || active) return onListKey(event, (index) => set(shown[index]), show);
            event.preventDefault();
            setEarly(true);
          })}
          prefix={current?.icon && typed === null ? current.icon : undefined}
          suffix={
            <>
              {clearable && current && !disabled && (
                <QuietIconButton
                  size="xs"
                  label={t.clear}
                  tabIndex={-1}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    set(null);
                    // The cross goes, and the focus shouldn't go with it.
                    input.current?.focus();
                  }}
                  className="bisel-appear"
                >
                  <X aria-hidden />
                </QuietIconButton>
              )}
              {waiting && found ? <Spinner /> : <ChevronsUpDown aria-hidden className="pointer-events-none" />}
            </>
          }
        />
      </FieldContext>
      {field.name && <input type="hidden" name={field.name} value={current?.value ?? ""} disabled={disabled} form={field.form} />}
      <p role="status" className="sr-only">{open ? words : ""}</p>
      <div ref={panel} popover="manual" className="bisel-floating">
        {drawn && <Listbox
          {...listed}
          label={props["aria-label"] ?? placeholder ?? t.choose}
          watch={`${note} ${shown.map((option) => option.value).join(" ")}`}
          footer={note === "waiting" ? <span className="flex items-center gap-2"><Spinner />{words}</span> : words}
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
                className={choiceClass}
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
        </Listbox>}
      </div>
    </div>
  );
}

export type TagOption = { name: string; color?: TagColor };

export type TagPickerProps = Omit<TextProps, "required"> & {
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

const tagPickerWords = { choose: say.choose, create: say.create, noResults: say.noResults };

/** Several words from a list, kept inside the field. Backspace takes back the last. */
export function TagPicker({ options, value, defaultValue, onValueChange, onCreate, name, placeholder, disabled, className, ref, onClick, onBlur, onKeyDown, ...props }: TagPickerProps) {
  const t = useWords(tagPickerWords);
  const { name: fieldName, ...field } = useField({ name, ...props });
  const [own, setOwn] = useState(defaultValue ?? []);
  const chosen = value ?? own;
  const [typed, setTyped] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const merged = useMergedRefs(input, ref);
  const [open, setOpen] = useState(false);
  const text = useKept(open, typed.trim());
  const shown = options.filter(finder(text, (option) => option.name));
  const creates = Boolean(onCreate && text && !options.some((option) => fold(option.name) === fold(text)));
  const count = shown.length + (creates ? 1 : 0);
  const { active, setActive, anchor, panel, id, onKeyDown: onListKey, list: listed, drawn } = useListbox({ open, setOpen, count, onDismiss: () => setTyped("") });
  const colorOf = (tag: string) => options.find((option) => option.name === tag)?.color ?? tagColorFor(tag);
  const set = (next: string[]) => {
    setOwn(next);
    onValueChange?.(next);
    tellForm(input.current);
  };
  useFormReset(input, () => {
    setTyped("");
    // Words the page keeps are the page's to put back.
    if (value !== undefined && defaultValue === undefined) return;
    const first = defaultValue ?? [];
    setOwn(first);
    if (first.join("\n") !== chosen.join("\n")) onValueChange?.(first);
  });
  const take = (tag: string) => {
    set(chosen.filter((each) => each !== tag));
    // Its cross goes with it, and the focus shouldn't.
    if (anchor.current?.contains(document.activeElement)) input.current?.focus();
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
          if ((event.target as Element).closest("button, input") || isOff(input.current)) return;
          event.preventDefault();
          input.current?.focus();
          setOpen(true);
        }}
        onMouseDown={(event) => event.target !== input.current && event.preventDefault()}
        className="field-control w-full cursor-text rounded-area"
      >
        <AutoSize>
          <Rearrange className="flex min-h-[calc(var(--bisel-control-md)-2px)] flex-wrap items-center gap-1 px-1.5 py-1">
            {chosen.map((tag) => <Tag key={tag} color={colorOf(tag)} disabled={disabled} onRemove={() => take(tag)}>{tag}</Tag>)}
            <input
              {...field}
              ref={merged}
              data-field={fieldName}
              role="combobox"
              autoComplete="off"
              spellCheck={false}
              disabled={disabled}
              aria-autocomplete="list"
              aria-expanded={open}
              aria-controls={open ? id : undefined}
              aria-activedescendant={open && count ? `${id}-${active}` : undefined}
              placeholder={chosen.length ? undefined : (placeholder ?? t.choose)}
              value={typed}
              onClick={both(onClick, () => setOpen(true))}
              onBlur={both(onBlur, () => {
                setOpen(false);
                setTyped("");
              })}
              onChange={(event) => {
                setTyped(event.target.value);
                setActive(0);
                setOpen(true);
              }}
              onKeyDown={both(onKeyDown, (event) => {
                if (event.key === "Backspace" && !typed && chosen.length) set(chosen.slice(0, -1));
                else onListKey(event, toggle, () => setOpen(true));
              })}
              className="field-sizing-content h-6 min-w-24 flex-1 bg-transparent px-2 supports-[field-sizing:content]:max-w-full supports-[field-sizing:content]:min-w-6 supports-[field-sizing:content]:flex-auto text-inherit outline-none placeholder:text-ink-3"
            />
          </Rearrange>
        </AutoSize>
      </div>
      {fieldName && chosen.map((tag) => <input key={tag} type="hidden" name={fieldName} value={tag} disabled={disabled} form={field.form} />)}
      <p role="status" className="sr-only">{open && !count ? t.noResults : ""}</p>
      <div ref={panel} popover="manual" className="bisel-floating">
        {drawn && <Listbox {...listed} label={props["aria-label"] ?? placeholder ?? t.choose} multiple watch={`${creates} ${shown.map((option) => option.name).join(" ")}`} footer={count ? undefined : t.noResults}>
          {shown.map((option, index) => {
            const on = chosen.includes(option.name);
            return (
              <div key={option.name} id={`${id}-${index}`} role="option" aria-selected={on} data-active={index === active || undefined} onPointerMove={() => index !== active && setActive(index)} onClick={() => toggle(index)} className={choiceClass}>
                <span className="min-w-0 flex-1"><Tag color={option.color}>{option.name}</Tag></span>
                {on && <Check aria-hidden className="icon-strong size-3.5! text-accent-ink!" />}
              </div>
            );
          })}
          {creates && (
            <div id={`${id}-${shown.length}`} role="option" aria-selected={false} data-active={active === shown.length || undefined} onPointerMove={() => setActive(shown.length)} onClick={() => toggle(shown.length)} className={choiceClass}>
              <Plus aria-hidden />
              <span className="truncate">{t.create(text)}</span>
            </div>
          )}
        </Listbox>}
      </div>
    </div>
  );
}

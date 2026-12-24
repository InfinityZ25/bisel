"use client";

import { useEffect, useId, useRef, useState, type ComponentProps, type PointerEvent, type ReactNode, type RefObject } from "react";

import { swallowClick } from "../lib/click.js";
import { cn } from "../lib/cn.js";
import { isOff } from "../lib/events.js";
import { holdCursor } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { useMergedRefs } from "../lib/refs.js";
import { createSpring, project, rubberband, velocityTracker, type LiveSpring } from "../lib/spring.js";

import { labelClass, useField, useFieldGroup, useFormReset } from "./field.js";
import { Glide } from "./thumb.js";

type Labelled = {
  /** Beside the control, and part of what can be pressed. Without one, pass aria-label. */
  label?: ReactNode;
  description?: ReactNode;
};

function Choice({ label, description, end = false, className, children }: Labelled & { end?: boolean; className?: string; children: ReactNode }) {
  return (
    <label className={cn("group/choice flex min-w-0 cursor-pointer items-start gap-2.5 text-body has-disabled:cursor-not-allowed touch:min-h-11 touch:items-center", end && "justify-between gap-4", className)}>
      {!end && <span className="flex h-[1.375rem] shrink-0 items-center">{children}</span>}
      <span className="min-w-0 wrap-break-word group-has-disabled/choice:opacity-60">
        <span className="block text-ink">{label}</span>
        {description && <span className="block text-caption text-ink-3">{description}</span>}
      </span>
      {end && <span className="flex h-[1.375rem] shrink-0 items-center">{children}</span>}
    </label>
  );
}

/** Notes on the control whether its latest change came from the keyboard, and so should simply be there. */
const noteHow = (control: HTMLElement | null) => control?.toggleAttribute("data-instant", keyboardInitiated());

/** The browser resets the box by itself, and React doesn't notice: it would miss the next change, or go on drawing something else. */
const useNoticedReset = (input: RefObject<HTMLInputElement | null>, checked: boolean | undefined) =>
  useFormReset(input, () => {
    if (input.current) input.current.checked = checked ?? input.current.checked;
  });

export type CheckboxProps = Omit<ComponentProps<"input">, "type" | "size" | "children"> & Labelled & {
  /** Some, but not all, of what it stands for. */
  indeterminate?: boolean;
  onCheckedChange?: (checked: boolean) => void;
};

/** Yes or no, applied with the rest of the form. For something that takes effect at once, use Switch. */
export function Checkbox({ label, description, indeterminate = false, onCheckedChange, onChange, className, ref, ...props }: CheckboxProps) {
  const input = useRef<HTMLInputElement>(null);
  const control = useField(props);
  useIsomorphicLayoutEffect(() => {
    noteHow(input.current);
    if (input.current) input.current.indeterminate = indeterminate;
  }, [indeterminate, props.checked]);
  useNoticedReset(input, props.checked);
  const box = (
    <span className={cn("bisel-box", !label && className)}>
      <input
        ref={useMergedRefs(input, ref)}
        type="checkbox"
        onChange={(event) => {
          noteHow(event.target);
          onChange?.(event);
          onCheckedChange?.(event.target.checked);
        }}
        className="bisel-check"
        {...control}
      />
      {/* A tick is two strokes from one corner. Laid flat, they are the line that means some. */}
      <svg aria-hidden viewBox="0 0 24 24" className="bisel-tick"><g><path d="M-7.07 0H0" /><path d="M0 0H15.56" /></g></svg>
    </span>
  );
  return label ? <Choice label={label} description={description} className={className}>{box}</Choice> : box;
}

/** How much longer the thumb of a switch is while it's held. The same as in choice.css. */
const STRETCH = 4;

/**
 * Lets the thumb of a switch be dragged across and thrown. The input keeps the
 * state and its own click; all this changes is where the thumb is drawn, until
 * it's let go.
 */
function useThrow(input: RefObject<HTMLInputElement | null>) {
  const spring = useRef<LiveSpring | null>(null);
  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => {
    release.current?.();
    spring.current?.stop();
  }, []);

  return (event: PointerEvent<HTMLInputElement>) => {
    const element = input.current;
    if (!element || isOff(element) || event.button !== 0 || release.current) return;
    const forward = getComputedStyle(element).direction === "rtl" ? -1 : 1;
    // The thumb is as wide as the track is high, less the room around it, so this is how far it goes at any size of text.
    const travel = element.offsetWidth - element.offsetHeight;
    // Caught on its way across, it's taken from there.
    const from = Number(getComputedStyle(element).getPropertyValue("--bisel-at"));
    spring.current?.stop();
    const speed = velocityTracker();
    let letGoCursor: (() => void) | null = null;
    let at = from;

    const draw = (value: number, held: boolean) => {
      const inside = Math.max(0, Math.min(value, 1));
      // It can't leave its track, so past an end it is pressed against it.
      const squeeze = rubberband(Math.abs(value - inside) * travel, held ? 8 : 6, 0.4);
      element.style.setProperty("--bisel-at", String(inside));
      element.style.setProperty("--bisel-stretch", `${(held ? STRETCH : 0) - squeeze}px`);
    };
    const leave = () => {
      element.removeAttribute("data-held");
      element.style.removeProperty("--bisel-at");
      element.style.removeProperty("--bisel-stretch");
    };
    if (element.hasAttribute("data-held")) draw(from, true);

    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      const gone = (moved.clientX - event.clientX) * forward;
      if (!letGoCursor) {
        // A hand is never quite still when it clicks.
        if (Math.abs(gone) < 2) return;
        letGoCursor = holdCursor("grabbing");
        element.setAttribute("data-held", "");
      }
      speed.add(moved.timeStamp, moved.clientX * forward);
      at = from + gone / (travel - STRETCH);
      draw(at, true);
    };
    const end = (cancelled: boolean) => {
      release.current = null;
      letGoCursor?.();
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onCancel);
      // Not moved, it was a click, and the input knows what to do with one.
      if (!letGoCursor) return leave();
      const thrown = speed.velocity();
      if (!cancelled) {
        if (at + project(thrown) / travel > 0.5 !== element.checked) element.click();
        swallowClick();
      }
      const flicked = Math.abs(thrown) > 250;
      const settling: LiveSpring = createSpring(Math.max(-0.2, Math.min(at, 1.2)), (value, velocity) => {
        draw(value, false);
        if (value === settling.target && velocity === 0) leave();
      }, 0.002);
      spring.current = settling;
      settling.to(element.checked ? 1 : 0, { response: 0.32, damping: flicked ? 0.8 : 1, velocity: Math.max(-12, Math.min(thrown / travel, 12)) });
    };
    const onUp = (up: globalThis.PointerEvent) => {
      if (up.pointerId !== event.pointerId) return;
      // Held still for a moment before letting go, it isn't thrown.
      speed.add(up.timeStamp, up.clientX * forward);
      end(false);
    };
    const onCancel = (cancel: globalThis.PointerEvent) => cancel.pointerId === event.pointerId && end(true);
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onCancel);
    release.current = () => end(true);
  };
}

export type SwitchProps = Omit<ComponentProps<"input">, "type" | "size" | "children"> & Labelled & {
  onCheckedChange?: (checked: boolean) => void;
  /** Puts the switch at the end of the row, as in a list of settings. */
  end?: boolean;
};

/** On or off, at once: there is no Save to press after it. Press it, or take the thumb across. */
export function Switch({ label, description, end, onCheckedChange, onChange, onPointerDown, className, ref, ...props }: SwitchProps) {
  const input = useRef<HTMLInputElement>(null);
  const control = useField(props);
  const take = useThrow(input);
  useIsomorphicLayoutEffect(() => void noteHow(input.current), [props.checked]);
  useNoticedReset(input, props.checked);
  const toggle = (
    <input
      ref={useMergedRefs(input, ref)}
      type="checkbox"
      role="switch"
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (!event.defaultPrevented) take(event);
      }}
      onChange={(event) => {
        noteHow(event.target);
        onChange?.(event);
        onCheckedChange?.(event.target.checked);
      }}
      className={cn("bisel-switch", !label && className)}
      {...control}
    />
  );
  return label ? <Choice label={label} description={description} end={end} className={className}>{toggle}</Choice> : toggle;
}

export type RadioOption<T extends string = string> = { value: T; label: ReactNode; description?: ReactNode; icon?: ReactNode; disabled?: boolean };

export type RadioGroupProps<T extends string = string> = Omit<ComponentProps<"fieldset">, "children" | "defaultValue" | "onChange"> & {
  /** What is being chosen, over the options. In a Field, whose label says so, it can be left out. */
  label?: ReactNode;
  options: RadioOption<T>[];
  value?: T;
  defaultValue?: T;
  onValueChange?: (value: T) => void;
  name?: string;
  /** "cards" gives each choice a surface of its own, for the ones worth reading. */
  variant?: "list" | "cards";
  hint?: ReactNode;
  required?: boolean;
  className?: string;
};

/* A card is a surface and what it says, sinking together, with room for the selection to pass between them. The chosen one has nothing left to do, so it doesn't. */
const cardPress = "transition-[scale,background-color] duration-(--bisel-duration-press) ease-settle";
const cardSinks = "motion-safe:group-active/card:group-has-enabled/card:scale-[0.985]";

/** The browser puts radios back to how they were first drawn when their form is reset. This says which one it is instead. */
export const checkOnly = (group: Element | null, chosen: string | undefined) => group?.querySelectorAll<HTMLInputElement>("input[type=radio]").forEach((radio) => (radio.checked = radio.value === chosen));

/** One of a few, all of them visible. */
export function RadioGroup<T extends string>({ label, options, value, defaultValue, onValueChange, name, variant = "list", hint, required, className, ref, ...props }: RadioGroupProps<T>) {
  const id = useId();
  const root = useRef<HTMLFieldSetElement>(null);
  const [own, setOwn] = useState(defaultValue);
  const chosen = value ?? own;
  const { name: sent, ...group } = useFieldGroup({
    ...props,
    name,
    "aria-labelledby": props["aria-labelledby"] ?? (label ? `${id}-label` : undefined),
    "aria-describedby": [hint && `${id}-hint`, props["aria-describedby"]].filter(Boolean).join(" ") || undefined,
  });
  useFormReset(root, () => {
    // A choice that the page keeps is the page's to put back, unless it says what to.
    const back = defaultValue ?? value;
    setOwn(back);
    if (back !== undefined && back !== chosen) onValueChange?.(back);
    checkOnly(root.current, back);
  });
  const picked = options.find((option) => option.value === chosen);
  const radio = (option: RadioOption<T>) => (
    <input
      type="radio"
      name={sent ?? id}
      // Without a name of its own it's kept out of the form.
      form={sent ? undefined : ""}
      value={option.value}
      checked={chosen === option.value}
      disabled={option.disabled}
      required={required}
      onChange={() => {
        setOwn(option.value);
        onValueChange?.(option.value);
      }}
      className="bisel-check"
    />
  );
  return (
    <fieldset ref={useMergedRefs(root, ref)} className={cn("min-w-0", className)} {...group}>
      {label && <legend id={`${id}-label`} className={cn("mb-2", labelClass)}>{label}</legend>}
      {hint && <p id={`${id}-hint`} className={cn("mb-2.5 text-caption text-ink-3", Boolean(label) && "-mt-1")}>{hint}</p>}
      <div className={variant === "cards" ? "relative isolate grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]" : "grid gap-2 touch:gap-0"}>
        {/* It passes over the cards and under what they say. */}
        {variant === "cards" && picked && <Glide watch={chosen} className={cn("z-1 rounded-card bg-accent-soft shadow-[0_0_0_2px_var(--bisel-accent)] in-[fieldset:disabled]:opacity-60", picked.disabled && "opacity-60")} />}
        {options.map((option) =>
          variant === "cards" ? (
            <label
              key={option.value}
              data-selected={chosen === option.value || undefined}
              className={cn(
                "group/card relative flex min-w-0 rounded-card has-disabled:cursor-not-allowed has-disabled:[&>span]:opacity-60 has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-focus [&_input]:outline-none!",
                chosen !== option.value && "cursor-pointer",
              )}
            >
              <span aria-hidden className={cn("absolute inset-0 rounded-card lifted", cardPress, chosen === option.value ? "not-in-data-thumb:bg-accent-soft not-in-data-thumb:shadow-[0_0_0_2px_var(--bisel-accent)]" : ["group-hover/card:group-has-enabled/card:bg-surface-2", cardSinks])} />
              <span className={cn("relative z-2 flex min-w-0 flex-1 items-start gap-2.5 p-3.5", cardPress, chosen !== option.value && cardSinks)}>
                {option.icon && <span className={cn("mt-0.5 transition-colors duration-(--bisel-duration-base) [&_svg]:size-4.5", chosen === option.value ? "text-accent-ink" : "text-ink-3")}>{option.icon}</span>}
                <span className="min-w-0 flex-1 wrap-break-word">
                  <span className="block text-body font-medium text-ink">{option.label}</span>
                  {option.description && <span className="mt-0.5 block text-caption text-ink-2">{option.description}</span>}
                </span>
                {radio(option)}
              </span>
            </label>
          ) : (
            <Choice key={option.value} label={option.label} description={option.description}>{radio(option)}</Choice>
          ),
        )}
      </div>
    </fieldset>
  );
}

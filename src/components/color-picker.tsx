"use client";

import { Pipette } from "lucide-react";
import { useContext, useEffect, useId, useRef, useState, type ComponentProps, type PointerEvent, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import { isOff } from "../lib/events.js";
import { holdCursor } from "../lib/flip.js";
import { useIsomorphicLayoutEffect } from "../lib/floating.js";
import { keyboardInitiated } from "../lib/modality.js";
import { hexToRgba, okhsvToRgb, paintHue, readColor, rgbToOkhsv, toHex, type Hsva } from "../lib/okhsv.js";
import { useMergedRefs } from "../lib/refs.js";
import { createSpring, prefersReducedMotion, rubberband, type LiveSpring } from "../lib/spring.js";
import { between } from "../lib/steps.js";

import { IconButton } from "./button.js";
import { checkOnly } from "./choice.js";
import { FieldContext, useField, useFieldGroup, useFormReset } from "./field.js";
import { Input } from "./input.js";
import { useBisel } from "./provider.js";
import { Slider } from "./slider.js";
import { Glide } from "./thumb.js";
import { TipBubble } from "./tooltip.js";

export type ColorOption = {
  value: string;
  /** What it's called. Shown on hover, and read aloud. */
  label: string;
  /** Any CSS colour, when the value is a word of your own and not a colour. */
  color?: string;
  disabled?: boolean;
};

export type ColorSwatchesProps = Omit<ComponentProps<"div">, "children" | "defaultValue" | "onChange"> & {
  /** What the colour is for. In a Field, whose label says so, it can be left out. */
  label?: string;
  options: ColorOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  name?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const swatchSizes = { sm: "size-6 touch:size-9", md: "size-7 touch:size-9", lg: "size-9 touch:size-10" };

function Swatch({ option, name, form, chosen, size, onChoose }: { option: ColorOption; name: string; form?: string; chosen: boolean; size: "sm" | "md" | "lg"; onChoose: () => void }) {
  const face = useRef<HTMLLabelElement>(null);
  const color = option.color ?? option.value;
  return (
    <label
      ref={face}
      data-selected={chosen || undefined}
      className={cn("bisel-swatch raised-fill relative block cursor-pointer rounded-control has-disabled:cursor-not-allowed has-disabled:opacity-40 has-enabled:press", swatchSizes[size])}
      style={{ "--raised-fill": color, "--raised-edge": `color-mix(in oklab, ${color} 72%, black)` } as React.CSSProperties}
    >
      <input type="radio" name={name} form={form} value={option.value} checked={chosen} disabled={option.disabled} aria-label={option.label} onChange={onChoose} className="absolute inset-0 size-full cursor-[inherit] opacity-0" />
      <TipBubble lazy anchor={() => face.current}>{option.label}</TipBubble>
    </label>
  );
}

/** One colour of a few you've chosen: a lampshade, a label. The ring goes to the one that's picked. */
export function ColorSwatches({ label, options, value, defaultValue, onValueChange, name, size = "md", className, ref, ...props }: ColorSwatchesProps) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState(defaultValue);
  const chosen = value ?? own;
  const picked = options.find((option) => option.value === chosen);
  const { name: sent, ...group } = useFieldGroup({ ...props, name, "aria-label": label ?? props["aria-label"] });
  useFormReset(root, () => {
    // A choice that the page keeps is the page's to put back, unless it says what to.
    const back = defaultValue ?? value;
    setOwn(back);
    if (back !== undefined && back !== chosen) onValueChange?.(back);
    checkOnly(root.current, back);
  });
  return (
    <div ref={useMergedRefs(root, ref)} role="radiogroup" className={cn("relative isolate flex flex-wrap gap-3", className)} {...group}>
      {picked && <Glide watch={chosen} className={cn("bisel-swatch-ring rounded-control in-[fieldset:disabled]:opacity-40", picked.disabled && "opacity-40")} />}
      {options.map((option) => (
        <Swatch
          key={option.value}
          option={option}
          name={sent ?? id}
          // Without a name of its own it's kept out of the form.
          form={sent ? undefined : ""}
          size={size}
          chosen={option.value === chosen}
          onChoose={() => {
            setOwn(option.value);
            onValueChange?.(option.value);
          }}
        />
      ))}
    </div>
  );
}

/** The start of something that may still become a colour. */
const PROMISING = /^\s*(#?[\da-f]{0,8}|[a-z]{1,5}|(oklch|rgba?)\(.*)\s*$/i;

const read = (hex: string): Hsva => {
  const { rgb, a } = hexToRgba(hex);
  return { ...rgbToOkhsv(rgb), a };
};

/** The rail of hues, in the order and with the room the eye gives them. Its ends sit under the thumb's middle. */
let hues = "";
const hueRail = () => {
  if (hues) return hues;
  const stops = Array.from({ length: 73 }, (_, index) => `${toHex(okhsvToRgb({ h: index * 5, s: 1, v: 1 }))} calc(var(--cap) / 2 + (100% - var(--cap)) * ${(index / 72).toFixed(4)})`);
  return (hues = `linear-gradient(to right, ${stops.join(", ")})`);
};

/** What it shows when it's given nothing: a plain blue. */
const START = toHex(okhsvToRgb({ h: 241, s: 0.8, v: 0.68 }));

type AreaProps = { hsv: Hsva; disabled: boolean; describe: string; onChange: (s: number, v: number) => void; onCommit: () => void };

/** The square: how much colour across, how bright it is up. */
function Area({ hsv, disabled, describe, onChange, onCommit }: AreaProps) {
  const { t } = useBisel();
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [held, setHeld] = useState(false);
  const [focused, setFocused] = useState(false);
  const [first] = useState({ x: hsv.s, y: hsv.v });
  const latest = useRef({ onChange, onCommit });
  useIsomorphicLayoutEffect(() => {
    latest.current = { onChange, onCommit };
  });

  useIsomorphicLayoutEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (context) paintHue(context, hsv.h);
  }, [hsv.h]);

  const springs = useRef<{ x: LiveSpring; y: LiveSpring }>(null);
  useIsomorphicLayoutEffect(() => {
    const axis = (name: string, from: number) => createSpring(from, (value) => root.current?.style.setProperty(name, value.toFixed(4)), 0.0005);
    const made = { x: axis("--x", first.x), y: axis("--y", first.y) };
    springs.current = made;
    return () => {
      made.x.stop();
      made.y.stop();
    };
  }, []);
  const holding = useRef(false);
  useIsomorphicLayoutEffect(() => {
    const { x, y } = springs.current!;
    if (holding.current) return;
    for (const [spring, to] of [[x, hsv.s], [y, hsv.v]] as const) {
      if (spring.target === to) continue;
      if (keyboardInitiated()) spring.jump(to);
      else spring.to(to, { response: 0.36 });
    }
  }, [hsv.s, hsv.v]);

  const release = useRef<(() => void) | null>(null);
  useEffect(() => () => release.current?.(), []);
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const element = root.current;
    if (!element || disabled || isOff(element) || event.button !== 0 || holding.current) return;
    const box = element.getBoundingClientRect();
    const { x, y } = springs.current!;
    const place = (at: { clientX: number; clientY: number }) => ({ x: (at.clientX - box.left) / box.width, y: (box.bottom - at.clientY) / box.height });
    const pressed = place(event);
    const onThumb = Math.hypot((x.value - pressed.x) * box.width, (y.value - pressed.y) * box.height) < 16;
    const grip = onThumb ? { x: x.value - pressed.x, y: y.value - pressed.y } : { x: 0, y: 0 };
    let pointer = pressed;
    let last = { s: hsv.s, v: hsv.v };
    // Pressed away from the thumb, the colour is the finger's at once and the thumb closes the distance on its way.
    const from = { x: x.value - between(pressed.x, 0, 1), y: y.value - between(pressed.y, 0, 1) };
    let behind = onThumb || prefersReducedMotion() ? 0 : 1;
    const follow = () => {
      const raw = { x: pointer.x + grip.x, y: pointer.y + grip.y };
      const inside = { x: between(raw.x, 0, 1), y: between(raw.y, 0, 1) };
      const give = (past: number, length: number) => (prefersReducedMotion() ? 0 : rubberband(past * length, 36, 0.3) / length);
      x.jump(inside.x + give(raw.x - inside.x, box.width) + from.x * behind);
      y.jump(inside.y + give(raw.y - inside.y, box.height) + from.y * behind);
      if (inside.x === last.s && inside.y === last.v) return;
      last = { s: inside.x, v: inside.y };
      latest.current.onChange(inside.x, inside.y);
    };
    const approach = createSpring(behind, (left) => {
      behind = left;
      follow();
    }, 0.002);
    holding.current = true;
    setHeld(true);
    setFocused(false);
    const letGoCursor = holdCursor("none");
    element.querySelector("input")?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    if (behind) approach.to(0, { response: 0.24 });
    follow();
    const onMove = (moved: globalThis.PointerEvent) => {
      if (moved.pointerId !== event.pointerId) return;
      pointer = place(moved);
      follow();
    };
    const end = () => {
      approach.stop();
      release.current = null;
      holding.current = false;
      setHeld(false);
      letGoCursor();
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onUp);
      x.to(last.s, { response: 0.3, damping: 0.8 });
      y.to(last.v, { response: 0.3, damping: 0.8 });
      latest.current.onCommit();
    };
    const onUp = (up: globalThis.PointerEvent) => up.pointerId === event.pointerId && end();
    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onUp);
    release.current = end;
  };

  const whole = (value: number) => Math.round(value * 100);
  const axis = { type: "range", min: 0, max: 100, disabled, className: "bisel-color-axis", onKeyUp: () => onCommit() } as const;
  return (
    <div
      ref={root}
      data-held={held || undefined}
      data-focus={(focused && !held) || undefined}
      onPointerDown={onPointerDown}
      onMouseDown={(event) => event.preventDefault()}
      onFocus={(event) => setFocused(event.target.matches(":focus-visible"))}
      onBlur={() => setFocused(false)}
      onKeyDown={(event) => {
        setFocused(true);
        // Both ways from either of the two: it's one square.
        const by = (event.shiftKey ? 10 : 1) / 100;
        const [s, v] = { ArrowLeft: [-by, 0], ArrowRight: [by, 0], ArrowUp: [0, by], ArrowDown: [0, -by], PageUp: [0, 0.1], PageDown: [0, -0.1], Home: [-1, 0], End: [1, 0] }[event.key] ?? [];
        if (s === undefined) return;
        event.preventDefault();
        onChange(between(Math.round((hsv.s + s) * 100) / 100, 0, 1), between(Math.round((hsv.v + v!) * 100) / 100, 0, 1));
      }}
      className="bisel-color-area"
      style={{ "--x": first.x, "--y": first.y } as React.CSSProperties}
    >
      <canvas ref={canvas} aria-hidden width={96} height={72} />
      <input {...axis} aria-label={t.saturation} aria-valuetext={`${whole(hsv.s)} %, ${describe}`} value={whole(hsv.s)} onChange={(event) => onChange(Number(event.target.value) / 100, hsv.v)} />
      <input {...axis} tabIndex={-1} aria-label={t.brightness} aria-orientation="vertical" aria-valuetext={`${whole(hsv.v)} %, ${describe}`} value={whole(hsv.v)} onChange={(event) => onChange(hsv.s, Number(event.target.value) / 100)} />
      <span aria-hidden className="bisel-color-thumb" />
    </div>
  );
}

export type ColorPickerProps = Omit<ComponentProps<"div">, "defaultValue" | "onChange"> & {
  /** In hex: "#1f6fa3", or "#1f6fa380" with an opacity. */
  value?: string;
  defaultValue?: string;
  /** On every step of the way. */
  onValueChange?: (value: string) => void;
  /** Once, when it's let go: the moment to save. */
  onValueCommit?: (value: string) => void;
  /** Adds a rail for the opacity. */
  alpha?: boolean;
  /** Colours to start from, under the rest. */
  swatches?: ColorOption[];
  /** What the colour is for, when there's no Field around it to say so. */
  label?: string;
  /** Goes to the field with the code, so a label of your own can point at it. */
  id?: string;
  name?: string;
  disabled?: boolean;
  /** More under the swatches: a note, a button. */
  children?: ReactNode;
  className?: string;
};

type EyeDropperWindow = { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } };

/**
 * Any colour. The square holds every one a screen can show of a hue, once, and
 * a hue keeps its look from pale to vivid. The field takes hex, and reads oklch
 * and rgb too.
 */
export function ColorPicker({ value, defaultValue, onValueChange, onValueCommit, alpha = false, swatches, label, id, name, disabled = false, children, className, style, ref, ...props }: ColorPickerProps) {
  const { t } = useBisel();
  const root = useRef<HTMLDivElement>(null);
  const field = useContext(FieldContext);
  const code = useField({ id });
  const { name: sent, ...group } = useFieldGroup({ ...props, name, "aria-label": label ?? props["aria-label"] });
  const first = readColor(defaultValue ?? "") ?? START;
  const [own, setOwn] = useState(first);
  const hex = (value === undefined ? null : readColor(value)) ?? own;
  // A grey has no hue and black has no saturation: they're remembered from before.
  const [state, setState] = useState(() => ({ hex, hsv: read(hex) }));
  if (state.hex !== hex) {
    const next = read(hex);
    setState({ hex, hsv: { ...next, h: next.s < 0.002 || next.v === 0 ? state.hsv.h : next.h, s: next.v === 0 ? state.hsv.s : next.s } });
  }
  const { hsv } = state;
  const newest = useRef(hex);
  useIsomorphicLayoutEffect(() => {
    newest.current = hex;
  });
  const change = (part: Partial<Hsva>) => {
    const next = { ...hsv, ...part };
    say(toHex(okhsvToRgb(next), next.a), next);
  };
  const say = (next: string, to = read(next)) => {
    newest.current = next;
    setState({ hex: next, hsv: to });
    setOwn(next);
    if (next !== hex) onValueChange?.(next);
  };
  const commit = () => onValueCommit?.(newest.current);

  const [text, setText] = useState<string | null>(null);
  useFormReset(root, () => {
    setText(null);
    // A colour that the page keeps is the page's to put back, unless it says what to.
    if (value === undefined || defaultValue !== undefined) say(first);
  });
  const [canPick, setCanPick] = useState(false);
  useEffect(() => setCanPick("EyeDropper" in window), []);
  const pick = () => {
    const { EyeDropper } = window as EyeDropperWindow;
    // Turned away with Escape it simply leaves things as they were.
    if (EyeDropper) void new EyeDropper().open().then(({ sRGBHex }) => { say(readColor(sRGBHex) ?? hex); commit(); }, () => {});
  };

  const solid = hex.slice(0, 7);
  const pure = toHex(okhsvToRgb({ h: hsv.h, s: 1, v: 1 }));
  return (
    // The field around names the whole and sends one colour. The parts mustn't each take its name.
    <FieldContext value={null}>
      <div ref={useMergedRefs(root, ref)} role="group" data-disabled={disabled || undefined} className={cn("bisel-color grid w-full max-w-68 min-w-0 gap-3", className)} style={{ "--colour": hex, "--pure": pure, ...style } as React.CSSProperties} {...group}>
        <Area hsv={hsv} disabled={disabled} describe={hex} onChange={(s, v) => change({ s, v })} onCommit={commit} />
        <div dir="ltr" className="grid gap-1.5">
          <Slider aria-label={t.hue} max={360} value={Math.round(hsv.h)} onValueChange={(h) => change({ h })} onValueCommit={commit} format={(h) => `${h}°`} track={hueRail()} disabled={disabled} className="bisel-color-rail" style={{ "--under": pure } as React.CSSProperties} />
          {alpha && <Slider aria-label={t.opacity} max={100} value={Math.round(hsv.a * 100)} onValueChange={(a) => change({ a: a / 100 })} onValueCommit={commit} format={(a) => `${a} %`} track={`linear-gradient(to right, transparent calc(var(--cap) / 2), ${solid} calc(100% - var(--cap) / 2)), var(--checks)`} disabled={disabled} className="bisel-color-rail" style={{ "--under": `linear-gradient(${hex}, ${hex}), var(--checks), white` } as React.CSSProperties} />}
        </div>
        <div className="flex items-center gap-2">
          <Input
            id={code.id}
            size="sm"
            aria-label={field && !id ? undefined : t.colorCode}
            aria-invalid={text !== null && !PROMISING.test(text) ? true : group["aria-invalid"]}
            disabled={disabled}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            value={text ?? hex}
            prefix={<span aria-hidden className="bisel-color-dot" />}
            onChange={(event) => {
              setText(event.target.value);
              const typed = readColor(event.target.value);
              // Without the rail, an opacity that's typed would have no way back.
              if (typed) say(alpha ? typed : typed.slice(0, 7));
            }}
            onFocus={(event) => event.target.select()}
            onBlur={() => {
              if (text !== null) commit();
              setText(null);
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || text === null) return;
              commit();
              setText(null);
            }}
            className="font-mono"
          />
          {canPick && <IconButton label={t.pickColor} variant="secondary" size="sm" disabled={disabled} onClick={pick}><Pipette aria-hidden /></IconButton>}
        </div>
        {swatches && <ColorSwatches label={label ?? (field ? undefined : t.colorCode)} aria-labelledby={group["aria-labelledby"]} size="sm" options={disabled ? swatches.map((each) => ({ ...each, disabled })) : swatches} value={swatches.find((each) => readColor(each.value) === hex)?.value ?? ""} onValueChange={(next) => { say(readColor(next) ?? hex); commit(); }} className="gap-2.5 pt-1" />}
        {children}
        {sent && <input type="hidden" name={sent} value={hex} disabled={disabled} />}
      </div>
    </FieldContext>
  );
}

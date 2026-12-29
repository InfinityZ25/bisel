"use client";

import { Children, cloneElement, createContext, isValidElement, use, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useReducer, useRef, useState, type ComponentRef, type ElementType, type ReactElement, type ReactNode, type Ref, type RefObject } from "react";
import { Keyboard, Platform, StyleSheet, View, type TextInputProps, type ViewProps, type ViewStyle } from "react-native";

import { CircleAlert } from "../icons";
import { useTextScale } from "../icons/icon";
import { announce } from "../lib/announce";
import { touch } from "../lib/haptics";
import { useSteady } from "../lib/own";
import * as say from "../lib/say";
import { useStill, useTheme, useWords } from "../theme/provider";

import { Button, type ButtonProps } from "./button";
import { Checkbox } from "./checkbox";
import { attend } from "./choice";
import { Field, FieldContext, useField, type FieldProps } from "./field";
import { Input, SearchInput, Textarea } from "./input";
import { Notice } from "./notice";
import { PinInput } from "./pin-input";
import { Reveal } from "./room";
import { Swap } from "./swap";
import { Switch } from "./switch";
import { Text } from "./text";

/** Errors by field name: what a Form shows, and what its onSubmit may answer. */
export type FormErrors = Record<string, string>;
export type FormValues = Record<string, unknown>;

export type FormHandle<Values = FormValues> = {
  /** Checks it and sends it, as its button does. */
  submit: () => void;
  /** Puts every field back to what it started with, and takes the errors away. */
  reset: () => void;
  /** What's in each field now, by its name. */
  values: () => Values;
  /** Goes to a field: the keyboard comes up, or a screen reader arrives there. */
  focus: (name: string) => void;
};

/** What a field tells the form it's in. */
type Entry = {
  name: () => string;
  /** Switched off it isn't checked, and sends nothing. */
  off: () => boolean;
  view: () => unknown;
  value: () => unknown;
  /** What's wrong with it by its own rules, if anything is. */
  problem: () => string | undefined;
  /** An error to show, or none. `ours` when it's one of its rules, and another field may put that right. */
  show: (error: string | undefined, ours?: boolean) => void;
  /** Whether what was wrong still is, once another field has changed. */
  lookAgain: () => void;
  reset: () => void;
  focus: () => void;
  /** Whether it's typed in, so the field before it can go on to it. */
  typed: () => boolean;
  /** What the return key of its keyboard is for. */
  leads: (to: Onwards) => void;
};
type Onwards = "next" | "send" | undefined;
type Around = { join: (entry: Entry) => () => void; changed: (entry: Entry) => void; goOn: (entry: Entry) => void; submit: () => void; values: () => FormValues };

const FormContext = createContext<Around | null>(null);
const PendingContext = createContext(false);

const web = Platform.OS === "web";

/** As much of a ScrollView as this asks for: React Native's own, Gesture Handler's or an animated one. */
type Scroller = { scrollTo: (to: { y: number; animated: boolean }) => void; getInnerViewRef: () => unknown };
type Node = { compareDocumentPosition?: (other: unknown) => number; getBoundingClientRect?: () => { top: number; bottom: number; height: number }; scrollIntoView?: (options: object) => void; previousSibling?: unknown };
const FOLLOWS = 4;
/** As they stand on the page, and not as they came: one that was put in later may be the first. A phone knows this too. In a test, where nothing's laid out, they stay as they came. */
const inOrder = (entries: Iterable<Entry>) =>
  [...entries].filter((entry) => !entry.off()).sort((a, b) => {
    const [one, other] = [a.view() as Node | null, b.view()];
    return one?.compareDocumentPosition && other ? (one.compareDocumentPosition(other) & FOLLOWS ? -1 : 1) : 0;
  });

/** How far under the top of the list something lands that it's been scrolled to. */
const UNDER = 72;
/** Brings a field into view, in the upper half: the keyboard is about to cover the other. */
function bring(view: Node | null, scroller: Scroller | null | undefined, still: boolean) {
  if (web) return view?.scrollIntoView?.({ block: "nearest", behavior: still ? "auto" : "smooth" });
  const [field, list, page] = [view, scroller, scroller?.getInnerViewRef()].map((each) => (each as Node | null | undefined)?.getBoundingClientRect?.());
  if (!field || !list || !page || !scroller) return;
  const above = field.top - list.top;
  if (above >= 0 && above + field.height <= list.height / 2) return;
  scroller.scrollTo({ y: Math.max(0, field.top - page.top - UNDER), animated: !still });
}

export type FormProps<Values = FormValues> = Omit<ViewProps, "children"> & {
  /**
   * Gets the values, by field name, once they're all right. While its promise
   * runs the form waits. Answer with errors by field name to show them where
   * they belong. Say what the values are where you take them:
   * `(guest: { name: string; diet: string[] }) => …`.
   */
  onSubmit: (values: Values, form: FormHandle<Values>) => void | FormErrors | undefined | Promise<void | FormErrors | undefined>;
  /** Shown at the end of the form when onSubmit throws. Left out, it's the error's own message. */
  failure?: string;
  /** The ScrollView it's in, so that a field that's wrong and out of sight is brought into view. */
  scroller?: RefObject<Scroller | null>;
  children?: ReactNode;
  ref?: Ref<FormHandle<Values>>;
};

const formWords = { fieldErrors: say.fieldErrors, loadFailed: say.loadFailed };

/**
 * Checks its fields once it's sent, by the rules each FormField has, and says
 * what's wrong under each one. The first to put right takes the keyboard, and
 * putting it right clears it. The return key goes from field to field, and from
 * the last one it sends. Its fields keep what's in them, so nothing around is
 * drawn again for a letter.
 */
export function Form<Values = FormValues>({ onSubmit, failure, scroller, style, children, ref, ...props }: FormProps<Values>) {
  const t = useWords(formWords);
  const still = useStill();
  const [entries] = useState(() => new Set<Entry>());
  const [round, again] = useReducer((count: number) => count + 1, 0);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  // What it said stays while the space for it closes.
  const reason = useRef("");
  if (failed) reason.current = failed;
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const values = () => Object.fromEntries(inOrder(entries).map((entry) => [entry.name(), entry.value()]));
  const go = useSteady((entry: Entry | undefined) => {
    if (!entry) return;
    bring(entry.view() as Node | null, scroller?.current, still);
    entry.focus();
  });
  const refuse = (found: FormErrors, ours: boolean) => {
    const list = inOrder(entries);
    for (const entry of list) entry.show(found[entry.name()], ours);
    const first = list.find((entry) => entry.name() in found);
    // What belongs to no field here is still to be read.
    const strays = Object.keys(found).filter((name) => !list.some((entry) => entry.name() === name));
    if (strays.length) setFailed(strays.map((name) => found[name]).join(" "));
    touch("bad");
    if (!first) return;
    // Once what's wrong is there to be read, and in a browser once the press on the button has had the focus.
    timer.current = setTimeout(() => {
      go(first);
      // Said last, after each field has had its say, or none of it would be heard.
      timer.current = setTimeout(() => announce(t.fieldErrors(Object.keys(found).length - strays.length)), 100);
    }, 0);
  };

  const submit = useSteady(async () => {
    if (busy.current) return;
    clearTimeout(timer.current);
    setFailed(null);
    const list = inOrder(entries);
    const found: FormErrors = {};
    for (const entry of list) {
      const problem = entry.problem();
      if (problem) found[entry.name()] ??= problem;
    }
    if (Object.keys(found).length) return refuse(found, true);
    for (const entry of list) entry.show(undefined);
    busy.current = true;
    setPending(true);
    if (!web) Keyboard.dismiss();
    try {
      const answer = await onSubmit(values() as Values, handle);
      if (answer && Object.keys(answer).length) refuse(answer, false);
      else touch("good");
    } catch (error) {
      touch("bad");
      setFailed(failure ?? ((error instanceof Error && error.message) || t.loadFailed));
    } finally {
      busy.current = false;
      setPending(false);
    }
  });

  const handle = useMemo<FormHandle<Values>>(
    () => ({
      submit: () => submit(),
      reset: () => {
        for (const entry of entries) entry.reset();
        setFailed(null);
      },
      values: () => values() as Values,
      focus: (name) => go([...entries].find((entry) => entry.name() === name)),
    }),
    [entries, submit],
  );
  useImperativeHandle(ref, () => handle, [handle]);

  const around = useMemo<Around>(
    () => ({
      join: (entry) => {
        entries.add(entry);
        again();
        return () => {
          entries.delete(entry);
          again();
        };
      },
      changed: (entry) => entries.forEach((other) => other !== entry && other.lookAgain()),
      goOn: (entry) => {
        const list = inOrder(entries);
        list.slice(list.indexOf(entry) + 1).find((next) => next.typed())?.focus();
      },
      submit: () => submit(),
      values,
    }),
    [entries, submit],
  );
  // The return key says what it does, so each has to know what comes after it.
  useLayoutEffect(() => {
    const list = inOrder(entries);
    list.forEach((entry, at) => entry.leads(list.slice(at + 1).some((next) => next.typed()) ? "next" : at === list.length - 1 ? "send" : undefined));
  }, [round, entries]);

  const own = StyleSheet.flatten([fixed.form, style]) as ViewStyle;
  const gap = Number(own.rowGap ?? own.gap) || 0;
  return (
    <View role="form" {...props} aria-busy={pending || undefined} style={own}>
      <FormContext value={around}>
        <PendingContext value={pending}>{children}</PendingContext>
      </FormContext>
      {/* The space before it opens with it, so that nothing jumps by that much first. */}
      <Reveal open={failed !== null} watch={failed ?? undefined} style={{ marginTop: -gap }}>
        <View style={{ paddingTop: gap }}>
          <Notice tone="bad">{reason.current}</Notice>
        </View>
      </Reveal>
    </View>
  );
}

/** Whether the form around is sending. */
export const useFormPending = () => use(PendingContext);

/** What a control of your own is given in a FormField: what's in it, and how to say that it has changed. */
export type FormEntry<Value = unknown> = { value: Value; change: (value: Value) => void; invalid: boolean; disabled: boolean };

export type FormFieldProps<Value = any> = Omit<FieldProps, "label" | "error" | "children"> & {
  /** What its value is called when the form is sent, and where the form's answer finds it. */
  name: string;
  /** Left out for a Checkbox or a Switch, which have words of their own. */
  label?: string;
  /** It can't be sent empty, or without a tick. */
  required?: boolean;
  /** "email" asks for an address: it brings the right keyboard, what the phone knows of it, and no capitals. */
  type?: "email";
  /** Your own rule. Say what's wrong and how to put it right, or nothing. It's given the other fields as well, for one that depends on another. */
  check?: (value: Value, values: FormValues) => string | undefined;
  /** What it starts with, when what's inside doesn't say. */
  defaultValue?: Value;
  /**
   * One control. It's given its value: `checked` for a Checkbox and a Switch,
   * `onChangeText` for what's typed, and `value` with `onValueChange` for all
   * the others. One of your own takes it from a function.
   */
  children: ReactElement | ((entry: FormEntry<Value>) => ReactNode);
};

const fieldWords = { invalidEmail: say.invalidEmail, required: say.required };

/* What a browser takes for an address. */
const EMAIL = /^[\w.!#$%&'*+/=?^`{|}~-]+@[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)*$/i;
const isEmpty = (value: unknown) => value === undefined || value === null || value === false || (typeof value === "string" && !value.trim()) || (Array.isArray(value) && !value.length);

/** The props of a control nobody knows beforehand. */
type Loose = Record<string, any>;
const letters: readonly ElementType[] = [Input, SearchInput, Textarea];
/** How each kind of control is told its value, and how it says that it has a new one. */
const wires = {
  letters: { now: "value", first: "defaultValue", says: "onChangeText", empty: "" },
  tick: { now: "checked", first: "defaultChecked", says: "onCheckedChange", empty: false },
  code: { now: "value", first: "defaultValue", says: "onValueChange", empty: "" },
  rest: { now: "value", first: "defaultValue", says: "onValueChange", empty: undefined },
} as const;
const wireOf = (type: unknown) => (letters.includes(type as ElementType) ? "letters" : type === Checkbox || type === Switch ? "tick" : type === PinInput ? "code" : "rest");

/** Hands over what a press on the label would focus. */
function Reach({ to, children }: { to: RefObject<Handle>; children: ReactNode }) {
  const { control } = useField({});
  useLayoutEffect(() => {
    to.current = control;
  }, [to, control]);
  return children;
}
type Handle = ReturnType<typeof useField>["control"];

/**
 * A Field whose value belongs to the Form round it: it has a name, and rules of
 * its own. What the form finds wrong is said here, and goes as it's put right.
 */
export function FormField<Value = any>({ name, label, hint, optional, aside, disabled = false, required = false, type, check, defaultValue, style, children }: FormFieldProps<Value>) {
  const t = useWords(fieldWords);
  const form = use(FormContext);
  const control = typeof children !== "function" && isValidElement(children) ? (children as ReactElement<Loose>) : null;
  const wire = wires[wireOf(control?.type)];
  const has: Loose = control?.props ?? {};
  const first = has[wire.first] ?? defaultValue ?? wire.empty;
  const [kept, keep] = useState<unknown>(first);
  const value = has[wire.now] === undefined ? kept : has[wire.now];
  const take = useSteady((next: unknown, ...more: unknown[]) => {
    keep(next);
    has[wire.says]?.(next, ...more);
  });
  const [error, setError] = useState<{ words: string; ours: boolean } | null>(null);
  const [onwards, setOnwards] = useState<Onwards>();
  const [resets, setResets] = useState(0);

  const place = useRef<ComponentRef<typeof View>>(null);
  const element = useRef<unknown>(null);
  const reach = useRef<Handle>(undefined);
  const off = disabled || Boolean(has.disabled);
  const problem = (now: unknown) => {
    if (isEmpty(now) && required) return t.required;
    if (type === "email" && !isEmpty(now) && !EMAIL.test(String(now).trim())) return t.invalidEmail;
    return check?.(now as Value, form?.values() ?? {});
  };

  // The form keeps one of these for as long as the field is there, and it does what the latest would.
  const live = { name, off, value: type === "email" ? String(value ?? "").trim() : value, first, problem, error, typed: (wire === wires.letters && !has.readOnly) || wire === wires.code };
  const latest = useRef(live);
  latest.current = live;
  const [entry] = useState<Entry>(() => ({
    name: () => latest.current.name,
    off: () => latest.current.off,
    view: () => place.current,
    value: () => latest.current.value,
    problem: () => latest.current.problem(latest.current.value),
    show: (words, ours = true) => setError(words ? { words, ours } : null),
    lookAgain: () => {
      const { error: known, problem: find, value: now } = latest.current;
      if (known?.ours && !find(now)) setError(null);
    },
    reset: () => {
      take(latest.current.first);
      setError(null);
      setResets((count) => count + 1);
    },
    focus: () => (reach.current?.current ? reach.current.current.focus() : attend(element.current)),
    typed: () => latest.current.typed,
    leads: setOnwards,
  }));
  // Switched on or off, it's another one that comes after the last.
  useLayoutEffect(() => form?.join(entry), [form, entry, off]);

  // Put right, by a hand or by the app, it's no longer wrong. What the form answered was about what it held then.
  const before = useRef(value);
  useEffect(() => {
    if (before.current === value) return;
    before.current = value;
    if (error && !problem(value)) setError(null);
    form?.changed(entry);
  }, [value]);

  const words = error?.words;
  const given = () => {
    if (!control) return typeof children === "function" ? children({ value: value as Value, change: take, invalid: Boolean(words), disabled: off }) : children;
    const props: Loose = { [wire.now]: value, [wire.first]: undefined, [wire.says]: take };
    if (value === undefined) {
      // One that starts with a value of its own keeps that until it's touched. Put back, it's a new one.
      delete props[wire.now];
      props.key = resets;
    }
    if (wire === wires.tick) {
      props.ref = (made: unknown) => {
        element.current = made;
        if (typeof has.ref === "function") has.ref(made);
        else if (has.ref) has.ref.current = made;
      };
      // Its own words are read before this, so what's wrong mustn't be lost behind them.
      if (words) props.accessibilityHint = words;
    }
    if (wire === wires.letters) {
      const typing: TextInputProps = {
        ...(type === "email" && { inputMode: "email", autoComplete: "email", autoCapitalize: "none", autoCorrect: false, spellCheck: false }),
        ...(form && onwards && control.type !== Textarea && !has.onSubmitEditing && {
          returnKeyType: onwards,
          // From one to the next the keyboard stays where it is.
          submitBehavior: onwards === "next" ? "submit" : "blurAndSubmit",
          onSubmitEditing: () => (onwards === "next" ? form.goOn(entry) : form.submit()),
        }),
      };
      for (const [each, is] of Object.entries(typing)) props[each] = has[each] ?? is;
      props.onBlur = (event: unknown) => {
        // Left while it's still wrong, it says what is wrong with it now.
        const now = error?.ours ? problem(latest.current.value) : undefined;
        if (now && now !== words) setError({ words: now, ours: true });
        has.onBlur?.(event);
      };
    }
    return cloneElement(control, props);
  };

  return (
    <View ref={place} style={style}>
      {label === undefined ? (
        <Bare note={words ?? hint} wrong={words !== undefined} disabled={off}>
          <Reach to={reach}>{given()}</Reach>
        </Bare>
      ) : (
        <Field label={label} hint={hint} error={words} optional={optional} aside={aside} disabled={disabled}>
          <Reach to={reach}>{given()}</Reach>
        </Field>
      )}
    </View>
  );
}

/** What a Field is under its label, for a control that has words of its own. */
function Bare({ note, wrong, disabled, children }: { note?: string; wrong: boolean; disabled: boolean; children: ReactNode }) {
  const { colors } = useTheme();
  const control = useRef<{ focus: () => void } | null>(null);
  // What was said last stays while the space for it closes.
  const last = useRef({ note, wrong });
  if (note !== undefined) last.current = { note, wrong };
  const said = last.current;
  const state = useMemo(() => ({ label: "", note, invalid: wrong, disabled, control }), [note, wrong, disabled]);
  return (
    <>
      <FieldContext value={state}>{children}</FieldContext>
      <Reveal open={note !== undefined} watch={said.note}>
        <Swap id={said.wrong ? "error" : "hint"}>
          <View style={fixed.note}>
            {said.wrong && <View style={fixed.mark}><CircleAlert size={14} color={colors.bad} strokeWidth={1.75} /></View>}
            <Text size="caption" tone={said.wrong ? "bad" : "ink3"} style={fixed.said}>{said.note}</Text>
          </View>
        </Swap>
      </Reveal>
    </>
  );
}

export type SubmitButtonProps = Omit<ButtonProps, "loading">;

const submitWords = { save: say.save };

/** The form's one primary button: it checks it and sends it, and waits while it's on its way. */
export function SubmitButton({ children, onPress, ...props }: SubmitButtonProps) {
  const t = useWords(submitWords);
  const form = use(FormContext);
  return (
    <Button
      variant="primary"
      {...props}
      loading={useFormPending()}
      onPress={(event) => {
        onPress?.(event);
        form?.submit();
      }}
    >
      {children ?? t.save}
    </Button>
  );
}

export type FormSectionProps = Omit<ViewProps, "children"> & {
  title: string;
  /** What these are for, or what happens with them. */
  description?: string;
  children?: ReactNode;
};

/** A named group of fields. The words are above them, and at their side where there's room for both. A line parts it from the one before. */
export function FormSection({ title, description, style, children, ...props }: FormSectionProps) {
  const { colors } = useTheme();
  const own = useRef<ComponentRef<typeof View>>(null);
  const [first, setFirst] = useState(true);
  // The first of all has nothing to be parted from.
  useLayoutEffect(() => setFirst(!(own.current as Node | null)?.previousSibling));
  return (
    <View ref={own} {...props} style={[fixed.section, !first && [fixed.parted, { borderTopColor: colors.line }], style]}>
      <View style={fixed.about}>
        <Text weight="semibold" role="heading">{title}</Text>
        {description !== undefined && <Text size="small" tone="ink3" style={fixed.description}>{description}</Text>}
      </View>
      <View style={fixed.fields}>{children}</View>
    </View>
  );
}

export type FieldRowProps = ViewProps & {
  /** How narrow each may get before they go one under the other, in points. */
  least?: number;
};

/** Fields side by side while each keeps a usable width, and one under the other where it wouldn't. */
export function FieldRow({ least = 176, style, children, ...props }: FieldRowProps) {
  const basis = least * Math.min(useTextScale(), 2);
  return (
    <View {...props} style={[fixed.across, style]}>
      {Children.map(children, (child) => (child === null || child === undefined || typeof child === "boolean" ? null : <View style={[fixed.beside, { flexBasis: basis }]}>{child}</View>))}
    </View>
  );
}

const fixed = StyleSheet.create({
  form: { gap: 16 },
  // As far in as the words of the box or the ring it's under.
  note: { flexDirection: "row", gap: 12, paddingStart: 2, paddingBottom: 4 },
  mark: { paddingTop: 2 },
  said: { flexShrink: 1 },
  // Wide enough for both, the words are half as wide as the fields. Until then each has a line of its own.
  section: { flexDirection: "row", flexWrap: "wrap", columnGap: 32, rowGap: 16 },
  parted: { borderTopWidth: 1, paddingTop: 24 },
  about: { flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0 },
  description: { marginTop: 4 },
  fields: { flexGrow: 2, flexShrink: 1, flexBasis: 440, minWidth: 0, maxWidth: "100%", gap: 16 },
  across: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 16 },
  beside: { flexGrow: 1, flexShrink: 1, minWidth: 0, maxWidth: "100%" },
});

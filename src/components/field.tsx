"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { CircleAlert } from "../lib/icons.js";

import { AutoSize, Reveal, Swap } from "./motion.js";
import { useWords } from "./provider.js";

/** Errors by field name: what a Form shows, and what its onSubmit may answer. */
export type FormErrors = Record<string, string>;
export const FormState = createContext<{ errors: FormErrors; pending: boolean }>({ errors: {}, pending: false });

type FieldState = { id: string; labelId: string; name?: string; describedBy?: string; invalid: boolean; /** Has the label go by the id a control has of its own, until what it gives back is called. */ labelFor: (id: string) => () => void };
/** Set to null around the parts of a control that has several, so they don't each take the field's name. */
export const FieldContext = createContext<FieldState | null>(null);

type ControlProps = { id?: string; name?: string; "aria-label"?: string; "aria-labelledby"?: string; "aria-describedby"?: string; "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling" };

/** What a control takes from the Field around it. Its own props win. For controls of your own. */
export function useField<P extends ControlProps>(props: P): P {
  const field = useContext(FieldContext);
  // One with a name of its own, like the currency beside an amount, leaves the label to the other.
  const own = props["aria-label"] || props["aria-labelledby"] ? undefined : props.id;
  const labelFor = field?.labelFor;
  useEffect(() => (own ? labelFor?.(own) : undefined), [own, labelFor]);
  if (!field) return props;
  return {
    ...props,
    id: props.id ?? field.id,
    name: props.name ?? field.name,
    "aria-describedby": [props["aria-describedby"], field.describedBy].filter(Boolean).join(" ") || undefined,
    "aria-invalid": props["aria-invalid"] ?? (field.invalid || undefined),
  };
}

type GroupProps = { name?: string; "aria-label"?: string; "aria-labelledby"?: string; "aria-describedby"?: string; "aria-invalid"?: ControlProps["aria-invalid"] };

/** The same for a control made of several parts, such as a set of radios. It goes on the element that groups them, which the field's label then names. */
export function useFieldGroup<P extends GroupProps>(props: P): P {
  const field = useContext(FieldContext);
  if (!field) return props;
  return {
    ...props,
    name: props.name ?? field.name,
    "aria-labelledby": props["aria-labelledby"] ?? (props["aria-label"] ? undefined : field.labelId),
    "aria-describedby": [props["aria-describedby"], field.describedBy].filter(Boolean).join(" ") || undefined,
    "aria-invalid": props["aria-invalid"] ?? (field.invalid || undefined),
  };
}

/**
 * Puts a control that keeps its own value back when its form is reset, as the
 * browser does with its own. `control` is any element of it inside the form.
 */
export function useFormReset(control: RefObject<Element | null>, restore: () => void) {
  const latest = useRef(restore);
  useEffect(() => {
    latest.current = restore;
  });
  useEffect(() => {
    const onReset = (event: Event) => {
      const element = control.current;
      const form = element && "form" in element ? element.form : element?.closest("form");
      // The browser empties its own fields after this event, unless someone stops it.
      if (form && form === event.target) setTimeout(() => event.defaultPrevented || latest.current());
    };
    document.addEventListener("reset", onReset);
    return () => document.removeEventListener("reset", onReset);
  }, [control]);
}

export const labelClass = "text-small font-medium text-ink-2";

export type FieldProps = {
  label: ReactNode;
  /** Goes to the control inside, and finds this field's error in a Form. */
  name?: string;
  /** Help that is worth reading before typing. */
  hint?: ReactNode;
  /** What is wrong and how to fix it. Takes the hint's place. */
  error?: ReactNode;
  /** Says so beside the label. Mark the few optional fields, not the many required ones. */
  optional?: boolean;
  /** Beside the label, at its end: a link, a counter, an InfoTip. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
};

const fieldWords = { optional: say.optional };

/** A label, a control, and what to know about it, tied together for the eye and for screen readers. */
export function Field({ label, name, hint, error, optional, aside, className, children }: FieldProps) {
  const t = useWords(fieldWords);
  const { errors } = useContext(FormState);
  const id = useId();
  const [control, setControl] = useState(id);
  const labelFor = useCallback((own: string) => {
    setControl(own);
    return () => setControl(id);
  }, [id]);
  const problem = error ?? (name ? errors[name] : undefined);
  // After a Form is sent, its status and the field that takes the focus say what's wrong. One alert per field on top of that would be a crowd.
  const alert = error ? "alert" : undefined;
  const kind = problem ? "error" : hint ? "hint" : null;
  const noted = kind && { kind, text: problem || hint };
  // What was said last stays while the space for it closes.
  const [last, setLast] = useState(noted);
  if (noted && (noted.kind !== last?.kind || noted.text !== last.text)) setLast(noted);
  const note = noted ?? last;
  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex min-h-5 items-center gap-1.5">
          <label id={`${id}-label`} htmlFor={control} className={cn("min-w-0 wrap-break-word", labelClass)}>{label}</label>
          {optional && <span className="text-caption text-ink-3">{t.optional}</span>}
          {aside && <span className="ms-auto text-caption text-ink-3">{aside}</span>}
        </div>
        <FieldContext value={{ id, labelId: `${id}-label`, name, describedBy: kind ? `${id}-${kind}` : undefined, invalid: Boolean(problem), labelFor }}>{children}</FieldContext>
      </div>
      <Reveal open={Boolean(kind)}>
        {note && (
          <AutoSize>
            <Swap id={note.kind}>
              {note.kind === "error" ? (
                <p id={`${id}-error`} role={alert} className="flex gap-1.5 pt-1.5 text-caption text-bad">
                  <CircleAlert aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  <span className="min-w-0 wrap-break-word">{note.text}</span>
                </p>
              ) : (
                <p id={`${id}-hint`} className="pt-1.5 text-caption wrap-break-word text-ink-3">{note.text}</p>
              )}
            </Swap>
          </AutoSize>
        )}
      </Reveal>
    </div>
  );
}

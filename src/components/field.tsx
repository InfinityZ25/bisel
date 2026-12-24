"use client";

import { CircleAlert } from "lucide-react";
import { createContext, useContext, useId, useState, type ReactNode } from "react";

import { cn } from "../lib/cn.js";

import { AutoSize, Reveal, Swap } from "./motion.js";
import { useBisel } from "./provider.js";

/** Errors by field name: what a Form shows, and what its onSubmit may answer. */
export type FormErrors = Record<string, string>;
export const FormState = createContext<{ errors: FormErrors; pending: boolean }>({ errors: {}, pending: false });

type FieldState = { id: string; name?: string; describedBy?: string; invalid: boolean };
const FieldContext = createContext<FieldState | null>(null);

type ControlProps = { id?: string; name?: string; "aria-describedby"?: string; "aria-invalid"?: boolean | "true" | "false" | "grammar" | "spelling" };

/** What a control takes from the Field around it. Its own props win. For controls of your own. */
export function useField<P extends ControlProps>(props: P): P {
  const field = useContext(FieldContext);
  if (!field) return props;
  return {
    ...props,
    id: props.id ?? field.id,
    name: props.name ?? field.name,
    "aria-describedby": [props["aria-describedby"], field.describedBy].filter(Boolean).join(" ") || undefined,
    "aria-invalid": props["aria-invalid"] ?? (field.invalid || undefined),
  };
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

/** A label, a control, and what to know about it, tied together for the eye and for screen readers. */
export function Field({ label, name, hint, error, optional, aside, className, children }: FieldProps) {
  const { t } = useBisel();
  const { errors } = useContext(FormState);
  const id = useId();
  const problem = error ?? (name ? errors[name] : undefined);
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
          <label htmlFor={id} className={cn("min-w-0 wrap-break-word", labelClass)}>{label}</label>
          {optional && <span className="text-caption text-ink-3">{t.optional}</span>}
          {aside && <span className="ms-auto text-caption text-ink-3">{aside}</span>}
        </div>
        <FieldContext value={{ id, name, describedBy: kind ? `${id}-${kind}` : undefined, invalid: Boolean(problem) }}>{children}</FieldContext>
      </div>
      <Reveal open={Boolean(kind)}>
        {note && (
          <AutoSize>
            <Swap id={note.kind}>
              {note.kind === "error" ? (
                <p id={`${id}-error`} role="alert" className="flex gap-1.5 pt-1.5 text-caption text-bad">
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

"use client";

import { useContext, useId, useRef, useState, type ComponentProps, type ReactNode } from "react";

import { cn } from "../lib/cn.js";
import * as say from "../lib/say.js";
import { both } from "../lib/events.js";
import { useMergedRefs } from "../lib/refs.js";

import { Button, type ButtonProps } from "./button.js";
import { FormState, type FormErrors } from "./field.js";
import { Reveal } from "./motion.js";
import { Notice } from "./notice.js";
import { useWords } from "./provider.js";

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const controls = (form: HTMLFormElement) => [...form.elements].filter((element): element is Control => "validity" in element && !(element instanceof HTMLButtonElement) && !(element instanceof HTMLFieldSetElement));
/** A field that keeps its value in a hidden input, or sends more than one, names itself with data-field. */
const nameOf = (control: Control) => control.dataset.field || control.name || "";

export type FormProps = Omit<ComponentProps<"form">, "onSubmit" | "action"> & {
  /**
   * Gets the values once they are valid. While its promise runs the form waits.
   * Answer with errors by field name to show them where they belong.
   */
  onSubmit: (data: FormData, form: HTMLFormElement) => void | FormErrors | undefined | Promise<void | FormErrors | undefined>;
  /** Shown at the end of the form when onSubmit throws. Left out, the error's own message. */
  failure?: ReactNode;
};

const formWords = { fieldErrors: say.fieldErrors, invalidEmail: say.invalidEmail, loadFailed: say.loadFailed, required: say.required };

/**
 * Checks its fields on submit, using the rules they already carry (required,
 * type, min, pattern), and says what's wrong under each one instead of in the
 * browser's bubble. The first to fix takes the focus; fixing it clears it.
 */
export function Form({ onSubmit, failure, className, children, ref, onInput, onReset, ...props }: FormProps) {
  const [errors, setErrors] = useState<FormErrors>({});
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reason, setReason] = useState<ReactNode>(null);
  // The space the form puts between its parts. The notice opens it with itself, so nothing jumps by that much first.
  const [gap, setGap] = useState("0px");
  const t = useWords(formWords);
  // The browser speaks its own language, which may not be the page's. The common ones are said in ours.
  // What a pattern wants only its title says, and one of your own is what setCustomValidity was given.
  const wrong = ({ validity, type, title, validationMessage }: Control) =>
    validity.valueMissing ? t.required : validity.typeMismatch && type === "email" ? t.invalidEmail : (validity.patternMismatch && title) || validationMessage;
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const merged = useMergedRefs(form, ref);

  const reveal = (found: FormErrors) => {
    setErrors(found);
    const first = form.current && controls(form.current).find((control) => control.type !== "hidden" && nameOf(control) in found);
    first?.focus();
  };

  return (
    <form
      ref={merged}
      noValidate
      aria-describedby={failed ? id : undefined}
      onInput={both(onInput, (event) => {
        const control = event.target as Control;
        const name = nameOf(control);
        if (errors[name] && control.validity?.valid !== false) setErrors(({ [name]: _, ...rest }) => rest);
      })}
      onReset={both(onReset, (event) => {
        if (event.target !== event.currentTarget) return;
        setErrors({});
        setFailed(false);
      })}
      onSubmit={async (event) => {
        event.preventDefault();
        // React bubbles a nested dialog's submit through its parents; only this form's own counts.
        if (pending || event.target !== event.currentTarget) return;
        const element = event.currentTarget;
        const found: FormErrors = {};
        for (const control of controls(element)) if (!control.validity.valid && nameOf(control)) found[nameOf(control)] ??= wrong(control);
        setFailed(false);
        if (Object.keys(found).length) return reveal(found);
        setErrors({});
        setPending(true);
        try {
          const answer = await onSubmit(new FormData(element), element);
          if (answer && Object.keys(answer).length) reveal(answer);
        } catch (error) {
          setReason(failure ?? (error instanceof Error ? error.message : t.loadFailed));
          setGap(getComputedStyle(element).rowGap);
          setFailed(true);
        } finally {
          setPending(false);
        }
      }}
      className={cn("flex flex-col gap-4", className)}
      {...props}
    >
      <FormState value={{ errors, pending }}>
        {children}
        <div className="empty:hidden" style={{ marginTop: `calc(-1 * ${gap})` }}>
          <Reveal open={failed}><div style={{ paddingTop: gap }}><Notice id={id} tone="bad">{reason}</Notice></div></Reveal>
        </div>
        <p role="status" className="sr-only">{Object.keys(errors).length ? t.fieldErrors(Object.keys(errors).length) : ""}</p>
      </FormState>
    </form>
  );
}

/** Whether the form around is sending. */
export const useFormPending = () => useContext(FormState).pending;

export type SubmitButtonProps = Omit<ButtonProps, "type" | "loading">;

const submitButtonWords = { save: say.save };

/** The form's one primary button. It waits while the form sends. */
export function SubmitButton({ children, ...props }: SubmitButtonProps) {
  const t = useWords(submitButtonWords);
  const { pending } = useContext(FormState);
  return <Button type="submit" variant="primary" loading={pending} {...props}>{children ?? t.save}</Button>;
}

export type FormSectionProps = Omit<ComponentProps<"section">, "title"> & { title: ReactNode; description?: ReactNode };

/** A named group of fields: the words at the side when there's room, above when there isn't. */
export function FormSection({ title, description, children, className, ...props }: FormSectionProps) {
  return (
    <section className={cn("@container border-t border-line pt-6 first:border-0 first:pt-0", className)} {...props}>
      <div className="grid gap-x-8 gap-y-4 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          <h3 className="text-body font-semibold text-ink">{title}</h3>
          {description && <p className="mt-1 text-small text-ink-3">{description}</p>}
        </div>
        <div className="flex min-w-0 flex-col gap-4">{children}</div>
      </div>
    </section>
  );
}

/** Fields side by side while each keeps a usable width. */
export function FieldRow({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] items-start gap-4", className)} {...props} />;
}

/** The buttons that end a form, at its trailing edge. */
export function FormActions({ className, ...props }: ComponentProps<"div">) {
  return <div data-dialog-foot className={cn("flex flex-wrap items-center justify-end gap-2 pt-1", className)} {...props} />;
}

import { createContext, use, type RefObject } from "react";

/** What a press on a label, or a form, goes to. */
export type Goal = { focus: () => void };
type FieldState = {
  label: string;
  /** Said of it after its name: that it can be left empty. */
  aside?: string;
  note?: string;
  invalid: boolean;
  disabled: boolean;
  control: RefObject<Goal | null>;
};
/** @internal What the Field round a control says of it. Each layer over the app starts without one: a search in a sheet isn't the Field's. */
export const FieldContext = createContext<FieldState | null>(null);

type Named = { "aria-label"?: string; accessibilityHint?: string; disabled?: boolean; invalid?: boolean };

/**
 * What a control takes from the Field round it: its name, what's said about it
 * and whether it's wrong. Its own props win. For controls of your own too: give
 * `control` as a ref to what a press on the label should focus.
 */
export function useField({ "aria-label": label, accessibilityHint, disabled, invalid }: Named) {
  const field = use(FieldContext);
  return {
    named: { "aria-label": label ?? (field?.label && [field.label, field.aside].filter(Boolean).join(", ")), accessibilityHint: accessibilityHint ?? field?.note },
    /** Its label and no more, for the title of what it opens. */
    label: label ?? field?.label,
    disabled: disabled ?? field?.disabled ?? false,
    invalid: invalid ?? field?.invalid ?? false,
    control: field?.control,
  };
}

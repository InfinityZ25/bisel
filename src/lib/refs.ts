import { useCallback, type Ref } from "react";

/** Gives one node to a ref, and returns what takes it away again: the ref's own cleanup, when it has one. */
function give<T>(ref: Ref<T> | undefined, node: T | null): (() => void) | undefined {
  if (typeof ref === "function") {
    const done = ref(node);
    return typeof done === "function" ? done : () => void ref(null);
  }
  if (!ref) return undefined;
  ref.current = node;
  return () => {
    ref.current = null;
  };
}

/**
 * One ref for two: the component's own and the caller's. It stays the same
 * between renders, so the caller's is called once and cleaned up once, as it
 * would be on a plain element.
 */
export function useMergedRefs<T>(own: Ref<T>, ref: Ref<T> | undefined) {
  return useCallback(
    (node: T | null) => {
      const undo = [give(own, node), give(ref, node)];
      return () => undo.forEach((each) => each?.());
    },
    [own, ref],
  );
}

/** Sets a native input's value as if it had been typed, so forms and React both hear of it. */
export function setNativeValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

import { Kbd } from "bisel";

/** The keys that do the same thing, beside the thing. */
export function Keys() {
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-ink-2">
      Press <Kbd>/</Kbd> to search, <Kbd>⌘</Kbd><Kbd>K</Kbd> to go anywhere, and <Kbd>[</Kbd> to fold the menu.
    </p>
  );
}

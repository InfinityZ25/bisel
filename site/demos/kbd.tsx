import { Kbd } from "@bisel/react";

/** The keys that do the same thing, beside the thing. */
export function Keys() {
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-2 text-ink-2">
      Press <Kbd>/</Kbd> to search, <Kbd>⌘</Kbd><Kbd>K</Kbd> to go anywhere, and <Kbd>[</Kbd> to fold the menu.
    </p>
  );
}

/** Press them. With listen, the drawn key goes down with the real one: for a page of shortcuts, or for showing someone which one to press. */
export function Listening() {
  return (
    <div className="grid gap-3 text-ink-2">
      <p className="flex items-center gap-1.5"><Kbd listen>↑</Kbd><Kbd listen>↓</Kbd> move along the list</p>
      <p className="flex items-center gap-1.5"><Kbd listen>⇧</Kbd><Kbd listen>N</Kbd> starts a new job</p>
      <p className="flex items-center gap-1.5"><Kbd listen>Esc</Kbd> lets go</p>
    </div>
  );
}

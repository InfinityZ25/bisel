import { Suspense, lazy, useEffect } from "react";

import { useStore, set } from "./store.js";

const Keys = lazy(() => import("./dialogs.js").then(({ Keys }) => ({ default: Keys })));
const Settings = lazy(() => import("./dialogs.js").then(({ Settings }) => ({ default: Settings })));
const Evening = lazy(() => import("./evening.js").then(({ Evening }) => ({ default: Evening })));
// By itself, or whoever comes for the first time waits for the settings too.
const Welcome = lazy(() => import("./welcome.js").then(({ Welcome }) => ({ default: Welcome })));

/** What opens over everything. It's fetched when it's first asked for. */
export function Overs() {
  const open = useStore((state) => state.open);
  const welcomed = useStore((state) => state.welcomed);
  useEffect(() => {
    if (!welcomed) set({ open: "welcome" });
    // Heard here and not in the box, which may still be on its way.
    const press = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
      event.preventDefault();
      set((now) => ({ open: now.open === "command" ? null : "command" }));
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, []);
  return (
    <Suspense>
      {open === "keys" && <Keys />}
      {open === "settings" && <Settings />}
      {open === "evening" && <Evening />}
      {open === "welcome" && <Welcome />}
    </Suspense>
  );
}

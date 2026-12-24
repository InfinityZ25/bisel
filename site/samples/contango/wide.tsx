import { Dock } from "./dock.js";
import { useKeys } from "./keys.js";
import { Overs } from "./overs.js";
import { useStore } from "./store.js";
import { Strip } from "./strip.js";
import { Top } from "./top.js";

/** At a desk: everything at once, and the day along the bottom. */
export function Wide() {
  useKeys();
  const open = useStore((state) => state.caught >= 1);
  return (
    <div data-floor={open ? "open" : "filling"} className="flex h-full min-h-0 flex-col">
      <Top />
      <Dock />
      <Strip />
      <Overs />
    </div>
  );
}

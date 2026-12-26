import type { Book } from "./saved.js";
import { called } from "./words.js";
import { worldOf } from "./worlds.js";

/** Where somebody's got to. */
export function whereabouts({ chapter, world, to }: Book): string {
  if (chapter === null || chapter === "sea") return "Home";
  if (chapter === "aboard" || chapter === "outside") return "Aboard Wren";
  if (["burn", "across", "between", "up", "back", "near", "fall"].includes(chapter)) return to === null ? "On the way home" : `On the way to ${called(worldOf(to))}`;
  const name = called(worldOf(world));
  return chapter === "above" || chapter === "down" ? `Over ${name}` : `On ${name}`;
}

const minutes = (value: number) => (value === 1 ? "A minute ago" : `${value} minutes ago`);
/** When that was, as anyone would say it. */
export function since(saved: number, now: number): string {
  const [then, today] = [new Date(saved), new Date(now)];
  const past = Math.floor((now - saved) / 60_000);
  if (past < 1) return "Just now";
  if (past < 60) return minutes(past);
  const days = Math.round((new Date(today).setHours(0, 0, 0, 0) - new Date(then).setHours(0, 0, 0, 0)) / 86_400_000);
  const time = then.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" });
  return days < 1 ? `Today, ${time}` : days === 1 ? `Yesterday, ${time}` : then.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
}

/* What the window and the plugin say to each other. */
import type { Choice, Progress, Result } from "../said.ts";

export type FromWindow = { type: "hello" } | { type: "build"; choice: Choice } | { type: "stop" } | { type: "close" } | { type: "go"; id: string };
export type ToWindow =
  | { type: "hello"; groups: { name: string; items: { key: string; name: string; reference?: boolean }[] }[]; before: { at: string } | null }
  | ({ type: "progress" } & Progress)
  | ({ type: "done"; took: number } & Result)
  | { type: "stopped" }
  | { type: "failed"; message: string };

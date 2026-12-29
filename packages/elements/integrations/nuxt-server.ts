import { draw } from "@bisel/elements/server";

type Answer = { body?: unknown; headers?: Record<string, unknown> };
type Nitro = { hooks: { hook(name: "render:response", does: (answer: Answer) => void): void } };

export default ({ hooks }: Nitro) => hooks.hook("render:response", (answer) => {
  if (typeof answer.body === "string" && /^\s*<!doctype html/i.test(answer.body)) answer.body = draw(answer.body);
});

/* A whole screen, from its own file in examples/. The build finds them as it does the families. */
import { type Box, column, row, text } from "./kit/el.ts";

export interface Example {
  key: string;
  name: string;
  says: string;
  /** The families it's made of, by their slugs. */
  needs: string[];
  draw: () => Box;
}

export const example = (said: Example): Example => said;

/** Both screens stay editable, including in a file with only one variable mode. */
export function pair({ width, screen, lesson, ...details }: Omit<Example, "draw"> & { width: number; screen: () => Box; lesson: string }): Example {
  return example({
    ...details,
    draw: () =>
      column(
        { w: 2 * width + 160, pad: 60, gap: 40, fill: "canvas" },
        column(
          { name: "About the example", gap: 8, w: "fill", maxW: 840 },
          text(details.name, { size: "docs/title", w: "fill" }),
          text([details.says, " ", lesson], { size: "docs/lead", color: "ink-2", w: "fill" }),
        ),
        row({ name: "Both", gap: 40, align: "start" }, { ...screen(), w: width, name: "Light", scheme: "light" }, { ...screen(), w: width, name: "Dark", scheme: "dark" }),
      ),
  });
}

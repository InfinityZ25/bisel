/* A whole screen, from its own file in examples/. The build finds them as it does the families. */
import type { Box } from "./kit/el.ts";

export interface Example {
  key: string;
  name: string;
  says: string;
  /** The families it's made of, by their slugs. */
  needs: string[];
  draw: () => Box;
}

export const example = (said: Example): Example => said;

import { type El, column, use } from "../kit/el.ts";

const one = (State: string) => (): El => use("Switch", { On: "Yes", State, Label: "Email me when a quote is accepted", "Show description": false }, { w: 272.11 });
export const like: Record<string, () => El> = {
  basic: one("Rest"),
  "basic-pressed": one("Pressed"),
  "basic-focus": one("Focus"),
  settings: () =>
    column(
      { w: 448, gap: 16 },
      use("Switch", { Place: "End", On: "Yes" }, { w: "fill" }),
      use("Switch", { Place: "End", Label: "Show prices with tax", "Show description": false }, { w: "fill" }),
      use("Switch", { Place: "End", Label: "Two-step sign in", Description: "Your administrator decides this one.", State: "Disabled" }, { w: "fill" }),
    ),
};

import { type El, column, use } from "../kit/el.ts";

type Props = Record<string, string | boolean>;
const field = (Label: string, props: Props, control: Props, of = "Input") => use("Field", { Label, ...props }, { name: Label, w: "fill", fill: { Control: [use(of, control, { name: of, w: "fill" })] } });
const affixes = (State: string) => (): El => column({ w: 384, gap: 16 }, field("Email", {}, { State, "Show prefix": true, Placeholder: "name@example.com" }), field("Length", {}, { State, Filled: "Yes", Value: "2200", "Show suffix": true }));

export const like: Record<string, () => El> = {
  basic: () => column({ w: 384, gap: 16 }, field("Client", {}, {}), field("Job number", {}, { State: "Read only", Filled: "Yes", Value: "JOB-0142" }), field("Workshop", {}, { State: "Disabled", Filled: "Yes", Value: "North shed" })),
  affixes: affixes("Rest"),
  "affixes-hover": affixes("Hover"),
  sizes: () => column({ w: 384, gap: 12 }, ...["Small", "Medium", "Large"].map((Size) => use("Input", { Size, Placeholder: Size }, { name: Size, w: "fill" }))),
  search: () => use("Search input", {}, { w: 384 }),
  password: () => column({ w: 384 }, field("Password", {}, {}, "Password input")),
  multiline: () => column({ w: 384 }, field("Note for the shop", {}, { Filled: "Yes" }, "Text area")),
  "form/messages": () => column({ w: 448, gap: 16 }, field("Job number", { Message: "Hint" }, { Placeholder: "JOB-0142" }), field("Job number", { Message: "Error" }, { State: "Wrong", Filled: "Yes", Value: "JOB-0199" })),
};

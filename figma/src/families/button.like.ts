/* The same as the site's examples, to be compared with the pictures in reference/button. Only npm run family reads it. */
import { type El, row, use } from "../kit/el.ts";

const four = (State: string) => (): El =>
  row({ gap: 12 }, use("Button", { Variant: "Primary", State, Label: "Send quote" }), use("Button", { Variant: "Secondary", State, Label: "Save draft" }), use("Button", { Variant: "Ghost", State, Label: "Cancel" }), use("Button", { Variant: "Danger", State, Label: "Delete" }));

export const like: Record<string, () => El> = {
  variants: four("Rest"),
  "variants-hover": four("Hover"),
  "variants-pressed": four("Pressed"),
  "variants-focus": four("Focus"),
  "variants-disabled": four("Disabled"),
  sizes: () => row({ gap: 12 }, use("Button", { Variant: "Secondary", Size: "Small", Label: "Small" }), use("Button", { Variant: "Secondary", Label: "Medium" }), use("Button", { Variant: "Secondary", Size: "Large", Label: "Large" })),
  icons: () => row({ gap: 12 }, use("Icon button", { Variant: "Secondary", Icon: "bell" }), use("Icon button", { Variant: "On", Icon: "star" }), use("Icon button", { Icon: "clock" }), use("Icon button", { Icon: "trash" }), use("Icon button", { Icon: "ellipsis" }), use("Icon button", { Icon: "copy" })),
  toggle: () => row({ gap: 12 }, use("Toggle button", { On: "Yes", Label: "Needs attention", "Show icon": true, "Show count": true }), use("Toggle button", { Label: "My jobs" })),
  group: () => use("Button group"),
  "with-icon": () => row({ gap: 12 }, use("Button", { Variant: "Primary", "Show icon": true, Icon: "plus", Label: "New job" }), use("Button", { Variant: "Secondary", "Show icon": true, Icon: "download", Label: "Export" }), use("Button", { Variant: "Secondary", "Show icon": true, Icon: "chevron-left", Label: "A link" })),
};

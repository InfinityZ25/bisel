/*
 * What one family may count on another for, before that one's been drawn.
 *
 * Whoever draws a component that's in here gives it at least these variants
 * and properties, under these names. It can have more. Whoever uses one that
 * isn't there yet says only what's in here. scripts/family.ts holds both to it.
 *
 * These are the ones that turn up everywhere. A component that isn't in here
 * can be asked for as well, by its name in the catalogue, but only with what
 * can't be called anything else: Label, Size, State.
 */

export interface Promised {
  /** The family that makes it. */
  family: string;
  /** Its first value is what it is if nothing's said. */
  variants?: Record<string, readonly string[]>;
  properties?: Record<string, "words" | "yes" | "component" | "slot">;
}

const TONES = ["Neutral", "Accent", "Highlight", "Good", "Warn", "Bad"] as const;
const SIZES = ["Medium", "Small", "Large"] as const;
const STATES = ["Rest", "Hover", "Pressed", "Focus", "Disabled"] as const;
const YES = ["No", "Yes"] as const;
/** What can't be a number in Figma is one of these: how full, in per cent. */
const FULL = ["60", "0", "20", "40", "80", "100"] as const;
const SHOWN = { "Show icon": "yes", Icon: "component" } as const;

export const promised: Record<string, Promised> = {
  Badge: { family: "badge", variants: { Tone: TONES, Size: ["Medium", "Small"] }, properties: { Label: "words", "Show dot": "yes", ...SHOWN } },
  Count: { family: "badge", variants: { Tone: TONES }, properties: { Label: "words" } },
  Tag: { family: "badge", variants: { Colour: ["Grey", "Brown", "Orange", "Yellow", "Green", "Blue", "Purple", "Pink", "Red"] }, properties: { Label: "words", "Show remove": "yes" } },
  Stage: { family: "badge", variants: { Progress: ["Half", "None", "Quarter", "Three quarters", "Done"], Tone: TONES } },

  Avatar: { family: "avatar", variants: { Size: [...SIZES, "Extra large"] }, properties: { Initials: "words" } },
  "Avatar group": { family: "avatar", variants: { Size: SIZES, People: ["Three", "Two", "Four", "More"] } },
  Person: { family: "avatar", properties: { Name: "words", "Show role": "yes", Role: "words" } },

  Delta: { family: "stat", variants: { Direction: ["Up", "Down", "Level"], Tone: ["Good", "Bad", "Neutral"] }, properties: { Value: "words" } },
  Stat: { family: "stat", variants: { Tone: TONES }, properties: { Label: "words", Value: "words", "Show note": "yes", Note: "words", Aside: "slot" } },
  Meter: { family: "meter", variants: { Shape: ["Bar", "Ring"], Tone: ["Accent", "Good", "Warn", "Bad"], Full: FULL }, properties: { "Show label": "yes", Label: "words", Value: "words" } },
  Progress: { family: "progress", variants: { Tone: ["Accent", "Good", "Warn", "Bad"], Full: FULL }, properties: { "Show label": "yes", Label: "words", Value: "words" } },
  Spinner: { family: "progress" },
  Sparkline: { family: "chart", variants: { Direction: ["Up", "Down", "Level"] } },

  Notice: { family: "notice", variants: { Tone: TONES }, properties: { "Show title": "yes", Title: "words", Message: "words", "Show action": "yes" } },
  Toast: { family: "toast", variants: { Tone: ["Neutral", "Good", "Bad"] }, properties: { Message: "words", "Show action": "yes" } },
  "Empty state": { family: "empty-state", variants: { Size: ["Medium", "Small"] }, properties: { Icon: "component", Title: "words", Message: "words", "Show action": "yes" } },
  "Keyboard key": { family: "kbd", properties: { Key: "words" } },

  Checkbox: { family: "checkbox", variants: { On: ["No", "Yes", "Some"], State: STATES }, properties: { "Show label": "yes", Label: "words", "Show description": "yes", Description: "words" } },
  Radio: { family: "radio-group", variants: { On: YES, State: STATES }, properties: { Label: "words", "Show description": "yes", Description: "words" } },
  Slider: { family: "slider", variants: { Full: FULL, State: ["Rest", "Hover", "Pressed", "Focus", "Disabled"] }, properties: { "Show label": "yes", Label: "words", Value: "words" } },
  Stepper: { family: "stepper", variants: { Size: SIZES, State: STATES }, properties: { Value: "words" } },
  Select: { family: "select", variants: { Filled: YES, Size: SIZES, State: ["Rest", "Hover", "Focus", "Wrong", "Disabled"] }, properties: { Value: "words", Placeholder: "words" } },
  "Date input": { family: "date-input", variants: { Filled: YES, State: ["Rest", "Hover", "Focus", "Wrong", "Disabled"] }, properties: { Value: "words", Placeholder: "words" } },
  Rating: { family: "rating", variants: { Stars: ["4", "0", "1", "2", "3", "5"] } },
  Segment: { family: "segmented", variants: { On: YES, State: STATES }, properties: { "Show label": "yes", Label: "words", ...SHOWN } },
  /** Its segments are called Segment 1, Segment 2 and so on, for `within`. */
  Segmented: { family: "segmented", variants: { Options: ["Three", "Two", "Four"], Size: SIZES } },

  /** Its tabs are called Tab 1, Tab 2 and so on, for `within`. */
  Tabs: { family: "tabs", variants: { Items: ["Three", "Two", "Four"] } },
  Tab: { family: "tabs", variants: { Current: YES, State: STATES }, properties: { Label: "words", "Show count": "yes", Count: "words", ...SHOWN } },
  Menu: { family: "menu", properties: { Items: "slot" } },
  "Menu item": { family: "menu", variants: { Tone: ["Default", "Bad"], State: ["Rest", "Hover", "Focus", "Disabled"] }, properties: { Label: "words", "Show shortcut": "yes", Shortcut: "words", ...SHOWN } },
  "Menu label": { family: "menu", properties: { Label: "words" } },
  "Menu separator": { family: "menu" },
  Tooltip: { family: "tooltip", properties: { Label: "words" } },
  Popover: { family: "popover", properties: { Content: "slot" } },
  Dialog: { family: "dialog", properties: { Title: "words", "Show description": "yes", Description: "words", Content: "slot", Actions: "slot" } },
  Panel: { family: "panel", properties: { Title: "words", Content: "slot" } },
  Disclosure: { family: "disclosure", variants: { Open: YES }, properties: { Title: "words", Content: "slot" } },

  "Page header": { family: "page-header", properties: { Title: "words", "Show description": "yes", Description: "words", Actions: "slot" } },
  Breadcrumbs: { family: "page-header", variants: { Places: ["Three", "Two"] } },
  "Sidebar link": { family: "app-shell", variants: { Current: YES, State: ["Rest", "Hover", "Focus"] }, properties: { Label: "words", "Show count": "yes", Count: "words", Icon: "component" } },
  Pagination: { family: "table" },
  Surface: { family: "surface", properties: { Content: "slot" } },
};

/** What a component of the library is called here: IconButton is "Icon button". */
export const calledHere = (name: string) => ({ Kbd: "Keyboard key", Textarea: "Text area", NumberStepper: "Stepper", PinInput: "PIN input", Toaster: "Toast", RadioGroup: "Radio group", ColorPicker: "Colour picker", ColorSwatches: "Colour swatches" })[name] ?? name.replace(/(?<=[a-z])([A-Z])/g, (letter) => ` ${letter.toLowerCase()}`);

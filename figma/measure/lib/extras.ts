/*
 * What an example only shows when somebody does something: a menu that's open, a
 * form that's been sent, a button under the pointer, the same under a finger.
 * Every example is taken at rest anyway. This is what there is besides.
 */
import type { State } from "./shoot.ts";

export type Extra = { /** Goes in the file's name. */ as: string; steps?: string[]; state?: State; on?: string; touch?: boolean; width?: number; /** Once is enough: under a finger it's the size that changes, and never the colour. */ once?: boolean; floating?: boolean; motion?: boolean };

const open: Extra = { as: "open", steps: ["open"] };
const field = "css=[data-stage] input";
/** Everything that's done to it, and what it's called. */
const done: Record<string, Extra[]> = {
  "menu/Actions": [open, { as: "open-hover", steps: ["open", "hover:Edit"] }, { as: "open-keyboard", steps: ["focus:Job actions", "press:ArrowDown"] }],
  "menu/Nested": [{ as: "open", steps: ["open", "click:Hand over to"] }],
  "menu/Choices": [open],
  "menu/Account": [open],
  "menu/RightClick": [{ as: "open", steps: ["rightclick:Right click here"] }],
  "dialog/WithForm": [open],
  "dialog/Handover": [open],
  "dialog/Confirm": [open],
  "dialog/WentWrong": [open, { as: "refused", steps: ["open", "click:Send it", "wait:900"] }],
  "dialog/Reading": [open],
  "popover/Options": [open],
  "popover/Pages": [open],
  "popover/Sides": [{ as: "open", steps: ["click:top"] }],
  "tooltip/Basic": [{ as: "shown", steps: ["hover:Send quote", "wait:900"] }],
  "tooltip/Names": [{ as: "shown", steps: ["hover:Undo", "wait:900"] }],
  "tooltip/Info": [open],
  "tooltip/WithCard": [{ as: "shown", steps: ["hover:Alder", "wait:1200"] }],
  "button/Changing": [{ as: "busy", steps: ["click:Send quote", "click:Save draft"] }],
  "select/Searchable": [{ as: "open", steps: [`click:${field}`] }],
  "select/Remote": [{ as: "open", steps: [`click:${field}`, "wait:900"] }],
  "tag-picker/Picker": [{ as: "open", steps: [`click:${field}`] }],
  "command-palette/Palette": [open],
  "date-input/Input": [{ as: "open", steps: ["click:Open calendar"] }],
  "date-range/Input": [{ as: "open", steps: ["click:Open calendar"] }],
  "color-picker/FromButton": [open],
  "radial-menu/FromAButton": [open],
  "page-header/Appearance": [open],
  "toolbar/Narrow": [open],
  "nav-menu/Site": [{ as: "open", steps: ["click:Work"] }],
  "avatar/Card": [open],
  "panel/Record": [open],
  "panel/Heights": [open],
  "filter-bar/More": [open],
  "lightbox/Pictures": [open],
  "island/GoingOn": [open],
  "floating-bar/OnTheScreen": [open],
  "feel-settings/Everything": [open],
  "action-bar/Selected": [{ as: "chosen", steps: ["click:css=[data-stage] tbody input", "click:css=[data-stage] tbody tr:nth-child(3) input"] }],
  "form/Checked": [{ as: "refused", steps: ["click:Add client"] }],
  "power-button/Basic": [{ as: "on", steps: ["click:Compressor", "wait:2200"] }],
  "flip/Postcard": [{ as: "turned", steps: ["tap:css=[data-stage] > div"] }],
  "veil/Basic": [{ as: "shown", steps: ["click:Show the address"] }],
  "input/Password": [{ as: "shown", steps: ["click:Show the password"] }],
  "toast/Tones": [["plain", "Plain"], ["good", "Good"], ["warning", "Warning"], ["error", "Error"]].map(([as, name]) => ({ as, steps: [`click:${name}`], floating: true })).concat({ as: "several", steps: ["click:Plain", "click:Good", "click:Warning"], floating: true }),
  "toast/Undo": [{ as: "shown", steps: ["click:Archive"], floating: true }],
  "toast/Work": [{ as: "shown", steps: ["click:Upload"], floating: true }],
};

/** Several at once is a thing no hand can do, and for most it's the quickest look at them all. What follows the pointer by a script, or takes the keyboard for a whole group, is done to one, for real. */
const all = (examples: string, ...states: State[]) => examples.split(" ").map((of) => ({ of, states, on: undefined as string | undefined }));
const one = (of: string, on: string, ...states: State[]) => ({ of, states, on: on.startsWith(":") ? `css=[data-stage] ${on.slice(1)}` : on });
const put = [
  ...all("button/Variants button/Icons button/Toggle hold-button/Tones power-button/Basic checkbox/Basic switch/Basic", "hover", "focus", "pressed", "disabled"),
  ...all("button/Link nav-bar/AsItScrolls stat/Selectable steps/Across disclosure/Single toolbar/Text color-picker/Swatches sortable-list/Jobs file-upload/Upload", "hover", "focus"),
  ...all("input/Basic input/Affixes input/Multiline select/Native date-input/Input", "hover", "focus", "disabled"),
  ...all("button/Group radio-group/List radio-group/Cards segmented/Basic", "hover", "pressed", "disabled"),
  ...all("tabs/Parts tab-bar/Wide tree/Files", "hover"),
  ...all("slider/Basic dial/Basic lever/Throttle pin-input/Basic rating/Basic stepper/Basic", "disabled"),
  ...["slider/Basic", "dial/Basic", "lever/Throttle"].flatMap((of) => one(of, ":input", "hover", "focus", "pressed")),
  one("pin-input/Basic", ":input", "hover", "focus"),
  one("rating/Basic", ":input >> nth=4", "hover", "pressed"),
  one("rating/Basic", ":input:checked", "focus"),
  one("stepper/Basic", "Increase", "hover", "pressed"),
  one("stepper/Basic", ":input", "focus"),
  one("button/Group", "Next week", "focus"),
  ...["radio-group/List", "radio-group/Cards"].map((of) => one(of, ":input:checked", "focus")),
  one("segmented/Basic", ':[role="radio"][aria-checked="true"]', "focus"),
  one("tabs/Parts", ':[role="tab"][aria-selected="true"]', "focus"),
  one("tab-bar/Wide", "Saved", "focus"),
  one("tree/Files", ':[role="treeitem"]', "focus"),
];

/** What has another shape where there's room for it, or is cut short where there isn't. */
const wide = "app-shell/Frame table/Records board/Jobs event-calendar/Month nav-bar/AsItScrolls page-header/Header filter-bar/Row price-chart/Terminal contents/Guide".split(" ");

/** What's worth knowing under a finger, on a phone. */
const touched = "button/Variants button/Sizes button/Icons button/Group button/Toggle input/Basic input/Sizes input/Search checkbox/Basic radio-group/List radio-group/Cards switch/Settings select/Native segmented/Basic slider/Basic stepper/Basic tabs/Parts rating/Basic date-input/Input pin-input/Basic card/Basic stat/Grid table/Records form/Checked notice/Tones action-bar/Selected empty-state/First progress/Bar badge/Tones avatar/Sizes hold-button/Tones slide-to/Basic".split(" ");
const opened: Record<string, string[]> = { "dialog/WithForm": ["open"], "dialog/Confirm": ["open"], "menu/Actions": ["open"], "page-header/Header": ["open"], "popover/Options": ["open"], "panel/Record": ["open"], "toast/Tones": ["click:Good"], "select/Searchable": [`click:${field}`], "date-input/Input": ["click:Open calendar"] };

/** What's different about looking at one of them at all. It says what the device asks for, and where nothing may move that's all it says. */
export const rests = (of: string): Extra => ({ as: "", ...(of.startsWith("feel-settings/") && { motion: true }) });

export function extras(of: string): Extra[] {
  return [
    ...(done[of] ?? []),
    ...put.filter((each) => each.of === of).flatMap(({ states, on }) => states.map((state): Extra => ({ as: state, state, on }))),
    ...(wide.includes(of) ? [{ as: "wide", width: 1280 }] : []),
    ...(touched.includes(of) ? [{ as: "touch", touch: true, once: true }] : []),
    ...(opened[of] ? [{ as: "touch-open", touch: true, once: true, steps: opened[of], floating: of.startsWith("toast") }] : []),
  ];
}

/** Photographs and what's painted with light: they look the same with fewer colours, and weigh a third. */
export const soft = (bytes: number) => bytes > 45_000;

/*
 * What an agent gets wrong in its first ten minutes, said beforehand. The same
 * ten go in llms.txt, in the package's AGENTS.md, in the skill and in what
 * people paste in their own. Each has to be short enough to be read every time.
 */
export type Rule = { name: string; text: string };

export const rules: Rule[] = [
  { name: "One import, one stylesheet.", text: "Everything comes from `\"@bisel/react\"`; there are no subpaths. With Tailwind CSS 4: `@import \"tailwindcss\"; @import \"@bisel/react/tailwind.css\";`. Without it: `import \"@bisel/react/styles.css\";`. Never both. After it, only for what’s in them: `@bisel/react/loud.css` (docks, instruments, light, depth) and `@bisel/react/charts.css` (the big charts). A part that looks unstyled is missing its stylesheet: its page and the console say which." },
  { name: "Props, not parts.", text: "There’s no `Dialog.Root`, no `CardHeader` and no `asChild`. Titles, descriptions and buttons are props (`title`, `description`, `actions`), what opens a menu is its `trigger`, and lists are data (`items`, `options`, `columns` and `rows`)." },
  { name: "Values arrive as values.", text: "`onValueChange={(value) => …}`, and `onCheckedChange={(on) => …}` for on and off. Only `Input`, `Textarea`, `PasswordInput` and `Select` are native, with `onChange={(event) => …}`." },
  { name: "Dialogs are told, not mounted.", text: "`Dialog`, `ConfirmDialog` and `Panel` take `open` and `onClose`. Leave them in the page and change `open`. Menus, popovers and palettes have `onOpenChange`." },
  { name: "Forms check themselves.", text: "`Form` round `Field`s with a `label` and a `name`. `onSubmit` gets the `FormData`, and can return `{ name: \"what’s wrong\" }`. Settings that apply at once are a `Switch`, with no Save." },
  { name: "One primary button in a view.", text: "The rest are secondary, or `ghost` where they repeat. What destroys something is `danger`, and asks first in a `ConfirmDialog` with `tone=\"danger\"`. To go somewhere, use `ButtonLink` or `TextLink`." },
  { name: "Only what’s pressed is raised.", text: "No borders or shadows on things that have an edge already, no cards inside cards. Several cards lie in a `Well`." },
  { name: "Colours, sizes and corners from the tokens.", text: "`bg-canvas`, `bg-surface`, `text-ink`, `text-ink-2`, `text-ink-3`, `border-line`, `text-title`, `text-body`, `text-small`, `rounded-card`. No hex, no `gray-500`, no `dark:`: every token has both modes. Without Tailwind it’s `var(--bisel-ink-2)`." },
  { name: "A theme, not overrides.", text: "`<html style={themeStyle(\"46Z0T-0H259-51T2X\")}>`, or its `--bisel-…` knobs, changes everything at once and keeps words readable. Classes on a component are for its place and size." },
  { name: "Quiet until something happens.", text: "Sound, light, shaking and sparks answer something someone did, one at a time, and never say it alone. Sound stays off until they turn it on." },
];

/** What only comes up now and then, and is hard to guess when it does. */
export const facts: string[] = [
  "Icons aren’t part of it. Use any set (the examples use `lucide-react`), with `aria-hidden`. An `IconButton` needs a `label`.",
  "`toast.good(\"Saved\")` works from anywhere, as long as there’s one `<Toaster />` in the page.",
  "Dates are strings, `\"2027-02-19\"`, never `Date`.",
  "`BiselProvider` is optional: `link` is your router’s link, `locale` its words, dates and amounts (`en`, `es`).",
  "It works with server rendering. In Next.js, files that use it with state or handlers start with `\"use client\"`, and if it builds with webpack, next.config has `experimental: { optimizePackageImports: [\"@bisel/react\"] }`, or a page brings all of the library.",
  "In Astro, `client:load` and the like go on a component of your own, never on one of Bisel’s: that brings all of it too.",
  "It needs React 19, and Chrome or Edge 125, Safari 18, Firefox 129.",
];

/*
 * Prompts that make something whole. An agent has followed each in a project with
 * nothing but the package, and what came out is in site/prompts/made with its
 * picture. What it got wrong is in the prompt now. Change one, try it again.
 */
import { home } from "../address.js";

export type Make = {
  id: string;
  name: string;
  /** What it's for, beside its picture. */
  about: string;
  prompt: string;
  /** What to fill in, if there's anything. */
  yours?: string;
};

const done = "It type-checks, the console is quiet, and it holds at 390 and 1280 pixels wide, in light and dark, and from the keyboard.";

export const makes: Make[] = [
  {
    id: "settings",
    name: "A settings page",
    about: "Switches that save themselves, a form that’s sent, people and their roles, and the part that can’t be undone.",
    prompt: `Build the settings page of a team’s workspace with Bisel.

{{have}}

What’s on it, in one column no wider than 48rem, in this order:
1. \`PageHeader\` with the title “Settings” and, in \`actions\`, an \`AppearanceToggle\`. Under it a line that says whose settings they are.
2. A \`Card\` “Workspace” with a \`Form\` in it: \`Field\`s for the name, the address in the web (an \`Input\` with a \`prefix\`) and the language (\`Select\` with \`<option>\`s), then \`FormActions\` with one \`SubmitButton\`. \`onSubmit\` gets the \`FormData\`; if the address is taken it returns \`{ address: "That one is taken. Try another." }\`, otherwise \`toast.good("Saved")\`.
3. A \`Card\` “Notifications” with four \`Switch\`es, each with a \`label\` and a \`description\`, and \`end\` so the switch is at the end of its row. They apply at once, so there’s no Save button. If saving one fails, put it back and say so with \`toast.bad\`.
4. A \`Card\` “People” with \`flush\` and a \`Table\` in it: \`Avatar\` with the name and the address, the role as a \`Select\` that applies at once, when they were last here, and a \`Menu\` with what can be done to each, in a column with \`hideHeader\`. \`narrow\` is what goes under the name on a phone. A name too long for its column is cut (\`max-w-72 truncate\`), or the table is wider than its card. In the card’s \`actions\`, a button “Invite” that opens a \`Dialog\` with an address and a \`RadioGroup\` of roles.
5. A \`Card\` “Delete this workspace” that says what’s lost. Its button is \`variant="danger"\` and opens a \`ConfirmDialog\` with \`tone="danger"\`, \`title\` “Delete Holloway Studio?” and \`confirmLabel\` “Delete it”. In it, as its children, a \`Field\` where they type the workspace’s name; it’s \`disabled\` until that’s right. Once it’s deleted the page says so, and has nothing left to change.
6. One \`<Toaster />\` near the root, if there isn’t one.

The page’s only primary button is the one that saves the form. Between cards \`gap-4\`, on a page of \`bg-canvas\`. Invent the names and figures, and make one name very long.

Easy to get wrong:
- \`onOpenChange\` on a dialog. It’s \`open\` and \`onClose\`, and the dialog stays in the page while it’s closed.
- \`onChange\` on a \`Switch\`. It’s \`onCheckedChange={(on) => …}\`.
- \`<tr>\` and \`<td>\` in a \`Table\`. It takes \`columns\`, \`rows\`, \`rowId\` and \`label\`, and \`columns\` stay outside the component.
- Lines and boxes round what a \`Card\` holds already. Rows of switches are divided with \`divide-y divide-line\` and nothing else.

It’s done when:
- Sent empty, the form says what each field needs and the first has the focus.
- At 390 pixels each person is a small card and nothing scrolls sideways.
- Escape closes each dialog and the focus goes back to its button.
- ${done}

{{pages}}`,
  },
  {
    id: "dashboard",
    name: "A dashboard with a table that filters",
    about: "Three figures, how the month has gone, and every order under it, searched, narrowed and sorted together.",
    prompt: `Build a dashboard with Bisel: a few figures, a chart, and a table that can be searched, narrowed and sorted.

{{have}}

What’s on it, from the top:
1. \`PageHeader\` with the title and one primary button for what people come here to add.
2. A \`StatGrid\` with three or four \`Stat\`s. Each has a \`label\`, a \`value\` as it’s printed, and in its \`note\` a \`Delta\` with what it’s compared with, or a few words. A \`Delta\` takes a share, so 0.12 is 12%, and \`lowerIsBetter\` when falling is good. One of them can have a \`Sparkline\` in \`aside\`. The grid makes its own columns.
3. A \`Card\` with a \`ChartHeader\` and a \`BarChart\` or a \`LineChart\`. \`data\` is \`[{ label: "Mon", values: [12, 8] }]\` and \`series\` is \`[{ name: "Sold" }, { name: "Last week", tone: "muted" }]\`, in the same order. Its own \`label\` says what it shows, in a sentence.
4. The records: a \`FilterBar\` with a \`SearchInput\` (\`className="w-full sm:w-64"\`, or it takes the row) and two \`FilterSelect\`s, and right under it a \`Table\`.

How the table works:
- What’s typed and what’s chosen narrow it together. Compare with \`fold()\` from "@bisel/react", so “jose” finds José. Keep the filters in state and work out the rows while drawing, not in an effect.
- \`FilterBar\` gets \`active\` when anything narrows it, and \`onClear\` that brings all of it back. How many are left goes in \`aside\`.
- A column sorts when it has \`sortBy\`. Figures have \`numeric\`. A state is a \`Badge\` or a \`Stage\`, with a \`tone\` only when it means something.
- \`columns\` are outside the component, or in \`useMemo\` when their buttons need its state. Made on every draw, they draw every row again.
- On a phone each row keeps its first column, and \`narrow\` is what goes under it.
- \`empty\` is an \`EmptyState\` with a button that clears the filters.
- Past about thirty rows, pass \`page\` and \`pageSize\` to the \`Table\`, all of the rows still, and put a \`Pagination\` under it with the same two and \`total\`. Go back to page 1 when a filter changes, and in \`onSortChange\`.

Leave space between the parts (\`gap-6\`) and no boxes round them: the figures, the chart’s card and the table have their own edges. Invent at least twelve records that differ, with one very long name.

It’s done when:
- Searching, choosing and sorting work together, and Clear undoes the first two.
- With nothing left it says so and offers the way back.
- At 390 pixels each record is a small card and nothing scrolls sideways.
- ${done}

{{pages}}`,
  },
  {
    id: "sign-in",
    name: "A sign-in",
    about: "An address, a password, and the code that comes after. Over something alive, that keeps out of the way of the words.",
    prompt: `Build a sign-in with Bisel: an address and a password, then a code from an app, in one card that changes as it goes.

{{have}}

The page:
- It fills the window (\`min-h-dvh\`) with a \`Backdrop\` behind it: \`import { Backdrop, topo } from "@bisel/react"\`, then \`<Backdrop kind={topo} quiet="middle">\` inside a \`relative isolate\` element, or round the content. One backdrop, and nothing else that moves.
- In the middle one \`Card\`, at most 24rem wide, with the product’s name over it. It fits on a phone lying down, so it scrolls instead of being cut.

The first step is a \`Form\`:
- \`Field label="Email" name="email"\` round an \`Input type="email" autoComplete="username"\`, and \`Field label="Password" name="password"\` round a \`PasswordInput autoComplete="current-password"\`. Both are \`required\`.
- One \`SubmitButton\` across the card, “Sign in”, and a \`TextLink\` for whoever forgot it.
- \`onSubmit\` gets the \`FormData\`. If they don’t match, return \`{ password: "That isn’t the password for this address." }\`, which shows under the field. Not a toast.

The second takes its place in the same card with a \`Swap id={step}\`:
- \`PinInput length={6}\` with \`onComplete\` that answers true or false, or a promise of it. False shakes it and empties it by itself, but doesn’t say why: put it in a \`Field label="Code"\`, and what’s wrong in the field’s \`error\`. Say where the code comes from, and offer a way back.
- When it’s right, say so and go on.

Easy to get wrong:
- Labels as placeholders. A \`Field\` has a \`label\`.
- State for each field. The \`Form\` reads them by \`name\`.
- A sentence on the backdrop itself. Words go on the card, or where \`quiet\` says.

It’s done when:
- A password manager fills it, Enter sends it, and the focus is in the code as soon as that’s there.
- A wrong password and a wrong code each say so, in words, where they were typed.
- With less motion asked for, the backdrop holds still.
- ${done}

{{pages}}`,
  },
  {
    id: "theme",
    name: "Turn my app’s look into a Bisel theme",
    about: "Reads the colours, corners and letters an app has already, and says them as one code.",
    prompt: `Read how this app looks and make a Bisel theme of it, so that Bisel’s components belong here.

{{have}}

1. Find its look: the stylesheet, the Tailwind theme, the variables, and the two or three screens that matter most. Write down the main colour as a hex, any second colour, how light and how tinted the page is in light and in dark, how round buttons and cards are, how strong the shadows are, and the typeface.
2. Say it as a theme. Start from the main colour, and add only what differs from the original:

\`\`\`ts
import { accentFromHex, themeCode, themeCss, highlightClash, type Theme } from "@bisel/react";

const look: Partial<Theme> = {
  ...accentFromHex("#0f766e"), // its hue and its strength. How light it is, Bisel decides, so words stay readable.
  shape: "soft",
  tint: 1.5,
};
console.log(themeCode(look), themeCss(look), highlightClash({ hue: 0, chroma: 0.1, highlight: 60, ...look }));
\`\`\`

What a theme has:
- \`hue\` 0 to 359 and \`chroma\` 0 (grey) to 0.14: the main colour. \`highlight\` and \`third\`: how many degrees from it the other two are, so they move along with it.
- \`paper\` what the page is tinted with (\`"main"\`, \`"highlight"\`, \`"third"\` or \`"own"\`), \`tint\` how much (0 to 6), \`light\` and \`dark\` how far the page is from white and from black.
- \`shape\`: \`"pill"\`, \`"soft"\`, \`"square"\` or \`"sharp"\` for buttons and fields. \`round\` 0 to 1.6 for cards and dialogs.
- \`line\`, \`shine\`, \`shadow\`: the edge of what’s pressed. \`...edges.fine\` is nearly flat, \`edges.soft\` has more shadow, \`edges.ink\` is drawn.
- \`font\`: \`"geist"\`, \`"system"\`, \`"rounded"\`, \`"serif"\` or \`"mono"\`. For the app’s own, leave it out and set \`--bisel-font\` in the stylesheet.
3. Wear it once: put what \`themeCss\` gives in the stylesheet after Bisel’s import, or \`<html style={themeStyle(code)}>\` where React draws \`<html>\`.
4. Look at a page with buttons, fields, a card and a menu beside a screen of the app, in light and in dark, and adjust. Two rounds are usually enough.
5. If \`highlightClash\` names a state, turn \`highlight\` until it’s null: a highlight near red reads as an error.

Easy to get wrong:
- Overriding component classes to get nearer. If it isn’t in a theme, a token in \`:root\` is the next thing to try.
- Matching the accent’s hex exactly. Only its hue and strength are kept, so that white on it is always 4.5:1.

It’s done when someone who knows the app can’t say which buttons are new, and you’ve told me the code, what you changed from the original and why.

How themes work: node_modules/@bisel/react/dist/docs/guides/theming.md, or ${home}/docs/theming.md`,
  },
  {
    id: "move",
    name: "Move my buttons and dialogs from another library",
    about: "A file at a time, from Radix, shadcn, Material or your own, without breaking what works.",
    prompt: `Move this app’s buttons and dialogs from the library it uses now to Bisel, a file at a time, without changing what anything does.

{{have}}

1. List every file that uses a button, a dialog, a sheet or a menu, and how many of each. Show me the list before changing anything, and start with the smallest.
2. Change one file, type-check, look at it, go on. Both libraries can live together until the end.
3. When nothing imports the old ones any more, take their files and their packages out.

What becomes what:
- \`<Button>\` with \`default\` → \`variant="primary"\`, and only one in a view; \`outline\` and \`secondary\` → nothing, it’s what you get; \`ghost\` → \`"ghost"\`; \`destructive\` → \`"danger"\`; \`link\` → \`TextLink\`; \`size="icon"\` → \`IconButton\` with a \`label\`.
- \`<Button asChild><Link/></Button>\` → \`<ButtonLink href>\`. Give your router’s link once to \`<BiselProvider link={Link}>\`.
- An icon among the children → \`icon={<Plus aria-hidden />}\`. A spinner and \`disabled\` → \`loading\`.
- A dialog’s parts become props, and its trigger becomes a button with state:

\`\`\`tsx
import { Button, Dialog } from "@bisel/react";
import { useState } from "react";

export function Rename() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Rename</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Rename it" description="Everyone who has the link sees the new name." actions={<Button variant="primary" onClick={() => setOpen(false)}>Rename</Button>}>
        …
      </Dialog>
    </>
  );
}
\`\`\`

- \`AlertDialog\` → \`ConfirmDialog\` with \`title\`, \`confirmLabel\`, \`onConfirm\`, and \`tone="danger"\` if it destroys something. \`onConfirm\` can give back a promise: the dialog waits for it.
- \`Sheet\`, \`Drawer\` → \`Panel\`, with \`open\`, \`onClose\`, \`title\` and \`actions\`.
- \`DropdownMenu\` → \`<Menu label="…" trigger={<IconButton label="More">…</IconButton>}>\` with \`MenuItem\`s. \`onSelect\`, not \`onClick\`.

Don’t carry over: \`dark:\` classes, colours written by hand, focus rings, shadows and borders on what has an edge already, or z-indexes. Dialogs and menus open in the browser’s top layer. A \`className\` that only places or sizes something can stay.

It’s done when:
- Nothing does anything different: the same handlers, the same words, the same tests.
- Escape closes each dialog and the focus goes back to its button.
- Nothing imports the old library for these, and what’s left of it is on a list for me.
- ${done}

Every other name: node_modules/@bisel/react/dist/docs/guides/names.md, or ${home}/docs/names.md`,
  },
  {
    id: "louder",
    name: "Make this page louder, with taste",
    about: "One thing made unforgettable, and everything round it held still.",
    prompt: `Make this page louder, with taste. It’s made with Bisel, which is quiet by default and can be turned up.

{{have}}

First tell me, in three lines: what this page is about, the one thing on it worth remembering, and what you’d do to it. Then do that, and only that.

Loud is one thing, not everything. If all of it glows, nothing does. Choose one from the first list, and at most one from each of the others.

The one thing:
- A figure → \`Readout\` (\`look="led"\`, \`"dot"\`, \`"flip"\` or \`"nixie"\`), or very large letters: a class like \`text-[7rem] leading-none font-semibold tracking-tight tabular-nums\` with a \`Ticker\` in it.
- A picture → \`Aura\` round it, so that it lights the wall, or \`Tilt\` if it’s a thing to hold.
- A few words → \`LitText\`. An amount that fills → \`Vessel\`. A state to turn on → \`PowerButton\`.

What’s round it:
- One \`Backdrop\` with \`quiet\` where the words are: \`<Backdrop kind={aurora} quiet="start">\`.
- Or cards that answer to the hand: \`LitGroup\` round \`Lit\`s. Or a \`Surface material="glass"\`, only over something with colour in it.

What answers:
- The page’s main action, once: \`celebrate(element)\`, \`land(element)\` or \`shine(element)\`. Sound is off until people turn it on, so add a \`SoundToggle\` if there’s any.

And a theme that’s made for it, on \`<html>\`: \`randomTheme({}, { bold: 1 })\` until one is right, or by hand with \`glow\`, \`cast: "deep"\`, \`sun\`, \`material\`.

Then take away. For everything you add, take out something that was asking for attention: a second accent, a badge, a border, a heading. More space round the one thing does more than another effect.

Easy to get wrong:
- Something that never stops. Light and movement answer someone, or mark that something is working.
- Glass over a plain page, where there’s nothing to see through it.
- Words over the brightest part. They need 4.5:1 at the worst moment.
- Words under an \`Aura\`’s light. What stands beside it in the same box gets \`relative\`.

It’s done when:
- Asked what was on the page, someone would say the same one thing you did.
- With less motion asked for and the sound off, it’s still complete.
- Scrolling and typing are as quick as before, on a phone too.
- ${done}

What there is: node_modules/@bisel/react/dist/docs/index.md, or ${home}/llms.txt`,
  },
  {
    id: "check",
    name: "Check my page against Bisel’s rules",
    about: "What to look for, in order, with what to do about each. Good at the end of any of these.",
    prompt: `Check this page against Bisel’s rules, and fix what breaks them. Go through the list in order. For each thing you find say where it is, what’s wrong and what you did. If something is right, don’t mention it.

What can be found by reading:
1. Something written by hand that Bisel has: a modal, a menu, a tooltip, a spinner, tabs, a toast. Look in node_modules/@bisel/react/dist/docs/index.md.
2. Colours that aren’t tokens: hex, rgb, \`gray-500\`, \`dark:\`, \`bg-white\`, \`text-black\`. Use \`bg-canvas\`, \`bg-surface\`, \`text-ink\`, \`text-ink-2\`, \`text-ink-3\`, \`border-line\`, \`bg-accent text-on-accent\`, \`bg-accent-soft text-accent-ink\`, and \`good\`, \`warn\`, \`bad\` for states.
3. More than one primary button in view. Keep the one most people came for.
4. Borders, shadows or \`ring-…\` on a \`Button\`, \`Card\`, \`Table\`, \`Well\` or anything else that has an edge. A card inside a card.
5. Classes on a component that change what it is and not where it goes: \`rounded-…\`, \`bg-…\`, \`h-…\` on a button. A theme or a \`size\` does that.
6. Buttons that go somewhere (\`ButtonLink\`), links that do something (\`Button\`), an \`onClick\` on a \`div\`.
7. An icon alone with no name: \`IconButton\` with a \`label\`. An icon beside words without \`aria-hidden\`.
8. Fields without a \`Field\` and its \`label\`. Errors in a toast. Asterisks: mark what’s \`optional\` instead.
9. \`columns\`, \`renderCard\` or \`renderItem\` made inside a component on every draw. Put them outside, or in \`useMemo\` if they need its state.
10. Words: “OK”, “Submit”, “Are you sure?”, “No data”, Title Case. Say the verb: “Send quote”, “Delete it”. An empty state says what will be here and how to get the first one.

What can only be found by looking, at 390 and 1280 pixels, in light and in dark:
11. Anything that scrolls sideways, is cut (a badge that ends in “…”), or wraps where it shouldn’t (a date, an amount: \`whitespace-nowrap\`). Try a very long name and no data at all.
12. More than three sizes of text, or a page where accents are more than a tenth. Then take away.
13. Tab through it: every control is reached in the order it’s read, the ring is seen, Escape closes what’s open and the focus goes back.
14. With less motion asked for, nothing important is missing. With sound off, neither.
15. The console is quiet, and it type-checks.

At the end, give me the one change that would improve it most that isn’t on this list.

The rules in full: node_modules/@bisel/react/STYLE.md, or ${home}/docs/style.md`,
  },
];

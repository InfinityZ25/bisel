# Adding a component to @bisel/native

[AGENTS.md](../../AGENTS.md) and [STYLE.md](../../STYLE.md) are the law here as well: what things look like, how they move and how words are written. This says how it's done on a phone. [docs/decisions.md](docs/decisions.md) is what has been settled, and [docs/research.md](docs/research.md) says what each entry of the catalogue becomes under a thumb, and what a phone can and can't draw.

Read two before you write one: **Button** for what's pressed, **Switch** for what's dragged, **Slider** for what has a value, **Field** and **Input** for what's typed in, **Sheet** and **Dialog** for what comes over the app.

## File by file

1. **`src/components/<name>.tsx`**, with `"use client"` first. Its props are called what the web's are (`checked`, `onCheckedChange`, `onValueCommit`), except where React Native has a word everyone knows (`onPress`, `onChangeText`, `style`). A comment on each that isn't plain, and one on the component that says what it's for.
2. **`src/components/index.ts`**: the component and its types.
3. **`src/lib/say.ts`**, if it has a word of its own. Look in the web's `src/lib/say/` first and take the name and the words from there: a test compares them.
4. **`example/demos/<slug>.tsx`**, with the web's slug. A few `<Example says={t("…", "…")}>`, each one thing it does, in both languages. Everything in it is invented. Then a line in **`example/registry.ts`**.
5. **`tests/<name>.test.tsx`**: what a person does with it, with `draw` and `pass` from `tests/setup/screen`. A press, a drag, what it says to a screen reader, and that it does nothing when it's off.
6. `npm run check`, then look at it. Then make it better, and look again.

A new token or a new icon is added at the root, and then `npm run tokens` or `npm run icons` in here. Never edit what they write.

## What there is already

A second way of doing something is a bug. Look here first.

| For | Take |
| --- | --- |
| Colours, corners, edges | `makeStyles(({ colors, edges, radius }) => …)`, outside of the component. `useTheme()` for a colour that's a prop |
| A depth | `edges.well`, `field`, `card`, `raised`, `primary`, `grave`, `on`, `floating`, `grip`, `groove`, `track` … Never a `boxShadow` of your own |
| Something raised that's pressed | `halves.raised.under` on the `Press`, and `halves.raised.over` on a view laid over it. The colour of the press goes between them. See `Pressed` in button.tsx |
| Words | `Text`, with a `size` and a `tone` |
| A press | `Press`. `tint` is the colour it takes, `wide` for something as wide as its column, `sinks={false}` for a row, `felt` when the hand should be told |
| Something that's kept by the app, or by itself | `useOwn(value, first, onChange)`, and `useSteady` for a function a gesture holds |
| Its name, its hint and whether it's off, from the Field round it | `useField` |
| Somewhere on a spring | `x.value = springTo(to, { ...motion.springs.glide, still })`. `quick`, `slow`, `roll`, `glide` and `rise` follow the theme |
| A fade, or something leaving | `easeTo(to, motion.leave)` |
| A hand | `between`, `rubberband`, `unrubberband`, `project`, `speedOf`, `snap`, `detent` |
| A selection that slides | `useGlide` and `Glide` |
| Something that opens, or changes size | `Reveal`, `Room` |
| One thing in place of another | `Swap` |
| A figure that changes | `Ticker` |
| Over the app until it's answered | `Sheet`, `Dialog`, or `useLayer` and `Layer` |
| Over the app and in nobody's way | `Portal`. What's in it no longer finds the contexts round where it's written |
| Told to the hand | `touch("tick")`, and `feel("tick")` from a gesture |
| Said aloud | `announce` |
| Words of its own | `useWords({ close: say.close })` |

## How it has to be made

- **The system sinks what's pressed**, not JavaScript, so it answers while the app is busy. That's why it's `Press` and never `Pressable`.
- **A gesture goes round what's pressed, not inside of it.** A press isn't heard under a child that has a gesture of its own. Switch does it so.
- **A gesture's options are memoised.** Made again with every step of a drag, they'd be sent to the other thread each time. What the callbacks call is `useSteady`.
- **Sideways or up and down, say which.** `activeOffsetX` with `failOffsetY`, or the list it's in won't scroll. What takes the finger at once blocks that list.
- **`needs([…])` round the list of whatever an animated style is made of.** A browser and an app's tests have to be told. On a phone the bare list is a warning in every app's console.
- **Move `transform` and `opacity`.** Never a shadow, and never the opacity of the view that has one: fade a plain view round it. One view that changes its width for a third of a second is fine, and forty aren't.
- **Hold on to a size, or never take it.** What an animation says of a view and what React says of it don't reach the screen in the same frame. See Room.
- **Shadow, clip and scale are three views.** On one, an iPhone breaks what's inside.
- **`minHeight`, never `height`**, on whatever holds words. Where the shape is fixed, `maxFontSizeMultiplier={1.5}`.
- **`start` and `end`.** What was measured counts from the left whichever way it reads, so multiply by `useForward()` or lay it in a view with `direction: "ltr"`, as Glide does.
- **`useStill()` before anything moves.** What would have moved fades, and what follows a hand still follows it.
- **`aria-` names**, not `accessibilityState`. What has a value is `accessibilityRole="adjustable"` with `increment` and `decrement`. What a drag does, an action or a press does too.
- **Never read a shared value while drawing.**

`tests/rules.test.ts` holds what a script can see of this.

## Before it's done

Every row of this, looked at and not assumed. `O` is a folder for the pictures.

| | |
| --- | --- |
| Light and dark | `npm run shoot -- <slug> --out O` |
| 320 to a tablet | `--width 320,390,820` |
| Open, pressed, on its way | `--tap <testID>`, `--after 90` |
| In Spanish, a third longer | `--locale es` |
| Letters at twice the size | `--text 2 --width 320`. Nothing cut, nothing on top of something else |
| From right to left | `--dir rtl`. What points, points the other way |
| Less motion | `--still`. It fades, and it still says what happened |
| A screen reader | In the test: a role, a name, a value, what it does without a drag |
| With nothing in it, and with a name that doesn't fit | A demo of each, or a line in one |
| With the edges a phone draws | `--detail few`. A browser has all six shadows and a phone three and a border |
| Next to the web's | The same thing on [the site](https://component.jcedeno.us/), under a finger. It's one family, or it isn't done |
| `npm run check`, `npm run bundle` | |
| `npm run check:pack` | When you've added a dependency, an export, or a hook you haven't used before |

A picture from `shoot` is the web's. It's honest about the layout, the colours, the letters and the edges, and says nothing about haptics, the keyboard, the safe areas or speed. Say so where you show it, until there's one from a phone.

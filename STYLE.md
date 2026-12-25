# The Bisel style

Bisel is Spanish for bevel: the small cut along an edge that catches the light. The style is one idea applied everywhere: **what you can press has that edge, and nothing else does.** Its colours, its corners and how the edge is cut are yours to change. That rule isn't. This page is the rule book. `npm run check:style` enforces the parts a script can see, and the tests enforce the contrast.

## Depth

Five depths, each with one meaning.

| Depth | Utility | Means |
| --- | --- | --- |
| Well | `well` | A recess that holds cards: a board's column, a group of panels. |
| Field | `field-control` | You type here. Flat, with a 3:1 outline. Never raised. |
| Card | `lifted` | One subject lying on the page. Not pressable by itself. |
| Raised | `raised`, `raised-fill` | You press this, or it is the selected one of several. |
| Floating | `floating-surface` | Temporary: menus, popovers, dialogs. Always in the top layer. |

- One primary button per view, for what most people came to do. Everything else is secondary, or ghost where it repeats.
- In a list of places, only the current one is raised.
- Red text on a raised button starts something destructive. A solid red button only confirms it, inside a dialog.
- Don't draw a border around something that already has depth. Borders are for dividers and fields.
- **An edge goes all the way round.** A well's outline is a real border, because an inner shadow is covered by whatever the well holds. A heading inside a well has no background and no line under it: it's part of the same recess, and what scrolls beneath it fades out with `fade-y`.
- **What a card holds never covers its edge.** A header, a footer or a picture with a background of its own hides the light along the top, and in the dark the outline too. Give that card `edge` as well, which draws them over everything. `Card` has it.
- **Every outline is inside its box**, a button's and a field's alike, so two of the same height line up to the pixel when they stand side by side.
- Neighbours that are chosen together are one block with one outline, not a stack of boxes.
- Where something could be told apart only by the colour of its dot, use a `Stage`: it says how far along it is by its shape.

### How a shadow falls

Every depth casts by its height: a raised button from one step up, a card from two, a menu from three. A theme says how, once, for all of them.

| Cast | |
| --- | --- |
| Soft | Bisel's own. Near the edge, and hardly there |
| Crisp | Short, sharp at its side, and blue, since only the sky gets into it. A clear noon, on a page with colour enough to show it |
| Long | One long, soft one, from a sun that's low: overhead it has nowhere to fall. It's seen on the page as well |
| Deep | Several at once, from a tight one to a wide one |
| Tinted | Takes the colour of what casts it. A blue button has a blue shadow |
| Hard | Printed. A solid step in ink, with nothing soft in it. The step under a button and the shadow under a card are one ink. Goes with the Ink edge |
| Neon | Light where the shadow was. Made for the dark |

- **There is one sun.** `--bisel-sun` goes from -1 on the left to 1 on the right, and every shadow leans the other way by as much as it falls. The bright edges face it. Never write a shadow with a sideways step of your own.
- Only the height changes from one depth to the next, never the kind. A soft menu over a printed card is two rooms.
- A shadow is drawn once and stays. What rises brings another, already drawn, and fades it in.

### What a thing is made of

`--bisel-clear` goes from 0, solid, to 1, glass. It reaches bars, cards and what floats. A button stays very nearly solid, and a field and a phone's sheet always are: that's where people press and write.

- **Frosted** is milky and blurs a lot. **Glass** is clear, blurs little and is cut: bright where it faces the sun, a little less where the light comes out again. **Liquid** is glass that bends what's behind it inwards, in its last twenty pixels and nowhere else, because that's where a real one does. Only Chromium can bend, and only with a mouse. Everywhere else it's good glass.
- **Glass needs something behind it.** Over a flat page it's a grey box. So a theme in glass puts daylight on the page, and whatever moves under a bar does the rest.
- **What floats blurs, what lies doesn't.** A card is a little clear and has no filter, so a page can have forty. A bar and an open menu have one each.
- Words pass 4.5:1 over the worst that can be behind them, all black or all white. What's behind is flattened first, less light in it and less dark, and the inks get stronger. `tests/theme.test.ts` works it out on frosted and on clear, in light and in dark.
- What's carried by the pointer turns solid, or its words would mix with the ones it passes over.
- Someone who asks for less transparency, or more contrast, gets it solid.

### What gives light

`--bisel-glow` goes from 0 to 2. At 0 there's nothing there to draw.

- **What's on is lit, and nothing else.** The main button, a switch that's on, the full part of a slider or a meter, a chart's line, the tab you're on, the focus. A tag, a title or a card never is.
- Light has a bright core and falls off twice: quickly near it, slowly further out. One blur alone looks like fog.
- It falls on what's next to it, so it's drawn under the words and never on them. It's made of the `lamp` colours, which are too bright to write in.
- It's drawn once and faded in and out. Nobody animates a glow's size, and none of them breathes.

### Materials, and the lamp

- `Surface` is any part of a page by what it's made of and how high it stands: 0 lies flat, 1 is a card, 2 is picked up, 3 is a menu and 4 a dialog. Without a `material` or a `cast` it's what the theme is. Words go on metal and paper in the strongest ink, and on glass only over something.
- There's one lamp and whoever reads the page holds it. `Lit`, `Tilt` and anything with `underLamp` answer that one. A second light of your own is a mistake: two shadows that disagree are seen at once.
- A thing has one shadow. Far from the lamp it lies where the theme's sun puts it, and near it, it swings round to fall away from that. A picture on a lit card is its `picture`: as a child it would cover the light.
- On dark the lamp adds light. On paper it can't be brighter than white, so what it doesn't reach is a little darker.
- A `Backdrop` is where a page is, so there's one to a view. Words on it stand on its `quiet` side, and it's never the reason a page is slow or hard to read.
- What moves with the light is painted once and slides under a clip or a mask. Never a gradient whose centre is a custom property: that paints the whole card again every frame.
- Light a few things, not a list of forty. Lean one, or a hand of cards. A `Beam` runs once when something has happened, or while something works, and never stays as decoration.

## Corners

An outer corner is the inner one plus the space between them, so both are drawn from the same centre.

| Token | Radius | For |
| --- | --- | --- |
| `mark` | 5 | Tags, keys, small marks |
| `item` | 8 | Rows in a menu, tooltips |
| `float` | 12 | Menus and popovers: item 8 + 4 |
| `card` | 14 | Cards, notices |
| `dialog` | 20 | Dialogs and sheets |
| `well` | 24 | Wells: card 14 + 10 |
| `control` | 999 | Buttons and fields |

A field with several lines uses `card`, because a pill four lines tall isn't a pill.

A theme changes these with two knobs. `--bisel-radius-control` is the ends of buttons and fields. `--bisel-round` multiplies all the others at once, so they still share a centre: 0 is sharp, 1 is this table, 1.6 is as round as it gets.

## Type

Seven sizes, in Geist. Two weights do nearly everything: 500 for controls and labels, 600 for titles and figures.

| Token | Size / line | For |
| --- | --- | --- |
| `display` | 28 / 34 | The page's title |
| `heading` | 20 / 28 | A figure, a panel's title |
| `title` | 16 / 24 | A card's or dialog's title |
| `body` | 14 / 22 | Everything by default |
| `small` | 13 / 20 | Labels, hints, second lines |
| `caption` | 12 / 18 | Table headings, dates, badges |
| `micro` | 11 / 16 | Under an icon in the mobile bar, on a chart's axis |

- Sentence case. No capitals for decoration, no letterspaced eyebrows.
- Figures that line up use `tabular-nums`. Amounts sit at the end of the row.
- Under a finger, text in a field is 16 pixels, or iOS zooms the page.

## Colour

- **Ink** has three steps: `ink` for what matters, `ink-2` for running text, `ink-3` for what can wait. All three pass 4.5:1 on every surface. There is no fourth.
- **The accent** is the main colour. It means *selected*, *current* or *do this*. It isn't decoration. It comes from a hue and a chroma, and its lightness is fixed so that white on it always passes 4.5:1.
- **The highlight** means *look here*: what a search matched, something new, a second line on a chart. It's never on something to press, and never a state.
- **The third** is for charts and small marks, when two colours aren't enough.
- **Eight kinds** tell one thing from another in a big chart: `kind-1` to `kind-8`, always in that order, and what has one keeps it. A ninth is grey. One is light and the next dark, so neighbours are told apart without seeing their hue, whichever hue the theme has.
- **The ramp** goes from next to nothing to the most, `ramp-1` to `ramp-7`, and what's near nothing is near the surface. **The split** goes from one thing through neither to its opposite, `split-1` to `split-7`. Neither is ever for kinds, and kinds never say how much. All three are in `charts.css`.
- **Good, warn and bad** are for states, always beside a word or an icon. A chart series is never green because it's nice.
- **Tags** have nine colours of their own. They belong to the people who use the app, and mean what those people decide.
- Both modes are designed, not inverted: dark raises things with light from above instead of shadow below.
- **Sixty, thirty, ten.** About six parts of a screen are page, three are ink and lines, and one is colour, most of it the accent. If a view looks loud, count.

### One colour, and the rest by angles

The highlight and the third aren't chosen. They're the main colour turned round the wheel, and a theme keeps the angles instead of the colours. Change the main colour and the others come along, in proportion.

| Rule | Highlight | Third | Gives |
| --- | --- | --- | --- |
| One colour | 0° | 0° | The same hue, lighter and darker |
| Neighbours | 30° | 330° | Calm |
| Accented | 180° | 30° | Calm, with one thing that stands out |
| Opposite | 180° | 0° | The most contrast there is |
| Split | 150° | 210° | Nearly that, and easier on the eye |
| Triangle | 120° | 240° | Lively and even |
| Rectangle | 60° | 180° | Two pairs of opposites. Bisel's own |
| Square | 90° | 180° | The most colours, and the hardest to keep quiet |

- The wheel is OKLCH's, where equal steps look equally far apart. On a painter's wheel red faces green. On this one it faces cyan.
- **Lightness never turns.** It's fixed for each colour, so contrast holds for every hue. That's also why the three can be told apart without seeing their hue.
- Good, warn and bad don't turn either. A highlight within 20 degrees of one of them would be read as a state, and `highlightClash` says so.
- The page can take a tint from any of the three. The tint is a whisper: at its strongest every ink still passes 4.5:1.

## The edge

An edge is a line, a light along the top and a shadow under it. A theme can cut it differently, and it's always the same three. Where the sun stands to one side, so does the light, and the shadow leans the other way.

| Cut | Line | Light | Shadow | |
| --- | --- | --- | --- | --- |
| Bevel | 1 | 1 | 1 | Bisel's own |
| Fine | 1.2 | 0 | .25 | Nearly flat |
| Soft | .4 | .75 | 2 | Hardly a line, more shadow |
| Deep | 1.2 | 2 | 1.5 | A deeper cut |
| Ink | 1.8 | 0 | 1 | Drawn in ink, 1.5 pixels wide, with a solid step instead of a shadow |

The numbers are knobs: `--bisel-edge-line`, `--bisel-edge-light`, `--bisel-edge-shadow`, and `--bisel-edge-width` and `--bisel-edge-hard` beside them. Cards and wells follow at a third of the strength, so what's pressed always stands out most. Past 1 the line turns from shadow to ink, and the light to polish: what's raised mirrors a horizon, level and below the words, so they stay on the pale side of it. In the dark it's a grey ink, because white boxes would shout louder than the words in them. Something printed that's dark itself, a tooltip or a toast, has a line in the colour of its words, or it would run into its own shadow. Never write an edge by hand: use `raised`, `raised-fill`, `field-control`, `lifted` or `well`, and it will follow.

## Motion

Motion answers someone or shows where something came from. Anything else is left out.

| What | How long | How |
| --- | --- | --- |
| A press | 150 ms | Sinks to .96. A surface as wide as its column, to .985 |
| Menus, popovers, tooltips arrive | 300 ms, readable by 120 | From .97 and 4 pixels nearer their button, on a spring |
| Dialogs arrive | 440 ms, readable by 200 | From .97 and 8 pixels below, on a spring |
| Side panels slide in | 260 ms | From the edge |
| Sheets on a phone rise | 440 ms | From the bottom edge, on a spring |
| A selection slides | 300 ms | On a spring. `Glide` |
| The row under the pointer, in a menu or a list | 140 ms | The highlight goes from one to the next, a little behind the pointer |
| A button's words change | 300 ms | It takes the width of the new ones |
| A tick, a check | 220 ms | Drawn, in the direction of a pen |
| A toast | 440 ms | The others stand behind it. Spread by the pointer or a tap |
| Bars turn into other bars, a line into another | 440 ms | From where they are now, not from zero |
| Something opens in the page | 300 ms | The rest makes room. `Reveal`, or `AutoSize` when it only changes height |
| One thing replaces another | 200 ms | Forwards from the end, back from the start. `Swap` |
| What was kept from sight is shown | 200 ms | It comes clear out of its blur, and goes back into it. `Veil` |
| A list changes order | 440 ms | Each thing goes to its new place. `Rearrange` |
| A figure changes | 520 ms | Digits roll the way the number went. `Ticker` |
| A page becomes another | 440 ms | What is the same travels, the rest cross-fades. `morph()` |
| Small things leave | 120 ms | Back the way they came |
| Dialogs and panels leave | 180 ms | Back the way they came |

The spring never overshoots: it arrives fast and settles. Those are Bisel's own times, and a theme can move otherwise.

| Motion | |
| --- | --- |
| Settled | This table |
| Fluid | Sets off gently, flows, and takes about three quarters longer |
| Lively | A tenth too far, and back. A press goes deeper. What may not leave its frame goes only a hair past |

`--bisel-lively` says which, 0, 1 or 2, for what's moved by a script. Take the time and the curve from the tokens, `--bisel-duration-spring` and `--bisel-ease-spring`, and it follows. Leaving stays quick in all three, and fading never bounces.

- **What follows a hand has no duration.** It is where the hand is, from the first pixel, keeping the distance it was taken at. Let go, it carries on at the speed it had, on a spring from `createSpring`, and can be caught again on the way.
- **An end gives a little.** Past it things follow less and less (`rubberband`), then come back. They never stop dead.
- **Changed by something else, it glides; changed by the hand on it, it doesn't.** A slider moved by a button slides there. The figure beside a slider being dragged keeps up instead of rolling.
- **A theme changes all at once.** Every colour on the page depends on it, so a step in between costs as much as the whole. It's put on once, and a picture of the page as it was fades over it. Nobody waits for that: a press ends it and does what it was meant to. Only the sun, under a hand, goes through the places between its quarters.
- Anything can be interrupted. A new target starts from what's on screen, never from where the last one was going to end.
- **From the keyboard nothing moves.** Someone who presses ⌘K a hundred times a day shouldn't wait a hundred times.
- What a hand throws keeps its speed: a card on a board, a sheet sent back down, a month, a picture, a drum of hours. Where it stops is decided by where it was going (`project`), not by where it was let go. Only then may it go a touch too far and come back. A sheet comes down by whatever the finger is on, once there's nothing above that to scroll to.
- Held still before it's let go, it isn't thrown.
- **Holding is slow, letting go is quick.** A `HoldButton` fills in 1.2 seconds, so it can't happen by accident, and empties in a fifth of one.
- What's typed is there at once. In a `PinInput` the character may settle into its box, but the next one never waits for it.
- Name the properties that change. Never `transition: all`.
- With reduced motion, movement becomes a fade. It doesn't disappear, because the change still needs to be seen.

## Feel

Sound, shake, light, sparks and touch are one room: the same air, the same ground, one lamp. A sound comes from where the thing is and has that room round it, light falls off with distance, and what's hit hard shakes what stands near it.

- **The app calls them, a component never does.** Whoever uses only a button downloads a button. `Soundscape` listens at the document, so not one control knows it has a sound.
- **All of it is extra.** What happened is also there to read. Nothing is lost with the sound off, and it's off until someone turns it on.
- **As big as what happened.** A press is a sound, no more. Saving something may light up its edge. Shaking the screen, lighting it all, confetti: a few times in a visit, not in an hour's work.
- **All at the same moment, and only once it's true.** A press is answered as it's pressed. Good and bad wait until they're known, and then sound, light and shake start on the same frame. What falls is heard when it lands, not when it's let go. The functions in `moments.ts` keep that time.
- What's held (an engine, a charge, a lamp) gives back what stops it. Call that when it's let go, when the pointer is taken away and when it leaves the page.
- What's shaken settles exactly where it was. What's fixed to the window shakes along and stays fixed.
- **Nothing flashes.** A large part of the screen gets brighter at most once a second, and never in a pure red, whatever is asked and however many small things it's made of. That can't be turned off, and `flash.ts` keeps the count: anything new that lights up asks it first.
- **Light takes the shape of what it's round.** A card's edge catches it, a drawing has it along its outline, and words have it behind them. Never a frame round something that has none. What shakes has its light shaken with it, by the same clock, or on a phone the light is seen where the thing was.
- With reduced motion nothing shakes or flies. Light still fades up and away, without breathing, and sound stays as it was.
- How much of each is for the person at the screen to say: put `FeelSettings` where your settings are. At zero it isn't there at all, and costs nothing.

## Icons

Lucide, 16 pixels beside text and 18 in navigation, with a 1.75 stroke. Checks, sort arrows and other marks of 14 pixels or less take `icon-strong`, 2.25, so they don't fade. The library's own are in `src/lib/icons.tsx`, one path each, made from Lucide's by `scripts/icons.mjs`: add a name there and run it. An icon with no words has a label, and the label is shown on hover.

## Focus and touch

- One focus ring: 2 pixels of `focus`, 2 pixels away. It's the accent, made lighter in the dark, so it's 3:1 on any page. Inside something that clips, it's drawn inwards. It never fades in.
- A field that's being typed in keeps its place: its outline turns to the accent, with a soft halo of 3 pixels.
- With a coarse pointer every control is at least 44 pixels, whatever the screen's width. A tablet is wide and still has fingers.
- Nothing is available only on hover, only by dragging, or only by colour. What can be dragged can also be moved with the arrows or from a menu.
- Things that stay at the bottom of the screen make room for each other: a toast stands above a bar, and a bar above the navigation.

## Words

- Say what happens: "Delete it", not "OK". The same verb goes on the button, in the dialog and in the toast.
- An error says what's wrong and what to do, next to the field, without blaming.
- An empty state says what will be here and how to put it there.
- Three dots on a button mean it will ask for something first.
- The library's own words live in `src/lib/say/`, each in English and in Spanish: `close = ["Close", "Cerrar"]`. No component has a word of its own: it lists the ones it says, `const fooWords = { close: say.close }`, and gets them in the reader's language from `useWords(fooWords)`. So a page only carries the words of what's on it.

## Cost

A component is drawn hundreds of times on a page it doesn't know, on a phone four times slower than the computer it was made on.

- **What isn't happening isn't there.** A closed menu has no list, a button has no parts for changing until it changes, and a figure is plain text until its digits turn.
- **Measure together, then write together.** `onSize` tells everyone their size after the browser's own layout, all the reads before all the writes. A hundred segmented controls ask for one layout, not a hundred.
- **A page downloads what it uses.** An import is never dearer than what it does: a component that shows no tooltip doesn't bring one, and one big file with two things in it is two files. What a file makes as it loads can be left out with it. There are no dependencies, and a new one has to be worth more than it weighs.
- **A row is drawn again when that row changes.** Rows, cards and branches are remembered, and what they're given to call stays the same function (`useSteady`).
- **A frame is 8.3 ms.** Phones and laptops show 120 a second. Time what moves by the clock and never by how many frames there have been, and take a movement's first step from `since` (clock.ts): it knows what a frame lasts on this screen.
- **What runs on its own is a transform or an opacity**, so the graphics card moves it while the page is busy. On an svg that means `transform`, not `rotate` or `scale`. `npm run bench:threads` stops at a new one the page has to move itself.
- **Long lists keep their rows to themselves.** Where things open in the middle of something long, `contain-content` on what's moved out of the way keeps the browser from going through every row of it for each frame.
- **In a frame, ask first and write after.** A place read after something has been moved has the browser lay the page out again to answer.
- **A selector ends in a class, an attribute or a tag.** One that ends in `*`, `:not()` or a list inside `:is()` is tried on every element of the page, ours or not. The build stops at a new one.
- **What a table or a dialog turns on itself is looked for in all they hold.** As `data-instant`, `data-leaving` or `open` changes, the browser goes through everything inside for what the rules under it end in, whoever's they are: one `[data-instant] … > svg` meant 11,000 elements at every press. End those rules in a class. A small part of its own says `data-at-once` instead. The build stops at a new one.
- **No `:has()` on `html` or `body`.** One is enough, whatever it asks for, and Chrome does twice the work on styles each time a list changes anywhere. What the page has to know is told to it: `cover` puts `data-bisel-covered` on it. `npm run check` stops at a new one.
- **What moves isn't written on the page itself.** A custom property on `html` is everybody's, and Safari works out every element there is again each time it changes: 40 ms of a full page, and a quarter of a second of a very long one. So it's put on what needs it, and the page is told once, when it has settled, as `useBottomBar` does. In a component as well: on the part that moves, not on what holds everything. `npm run check` stops at a new one.
- **`::selection` is said where a theme begins, not of everything.** Of everything, Chrome works it out for every element, and opening a dialog took a third longer.
- **Figures that keep changing are reworded, not replaced**: `reword(element, text)`. `textContent` puts a new text in the page, and then every `:has()` on it is looked at again.
- Formatters and collators are dear to make and are kept: `numberFormat`, `dateFormat`, `collator`. Nothing says `new Intl` in a component.
- **Class names are worked out before the page runs, never on it.** The sources say `px-4`; the build turns each into a name of a letter or two, with its rule in a layer below Tailwind's utilities. So a class the reader adds wins, and `cn` only has to join. Inside the library nothing sorts out two classes that set the same thing, so don't say both: give each look its own list. Where one component dresses another, `over:px-2` wins.
- `BISEL_STRICT=1 npm run build:site` makes a site that stops at any two classes that disagree. The browser tests run on it.
- These hold it there: `npm run check:size` for what's downloaded, `npm run bench:counts` for elements, styles and layouts, `npm run bench:threads` for what the page has to move itself, and `npm run bench`, `bench:moves` and `bench:load` for time, with `--against` to compare with an earlier run. `npm run bench:pages` is whole pages in Safari's engine, which stalls at other things than Chromium's: look there too.

## Building a new component

1. Is there an element for it? `<dialog>`, `popover`, `<details>`, `<input type="checkbox">`. Start from there.
2. Take its depth, corner, type and motion from the tables. If none fits, the tables are wrong or the component is.
3. It takes `className`, spreads the rest of its props on its main element, and works uncontrolled where a native one would.
4. In a form it sends its value under its name, sends nothing when it's switched off, by itself or by a `<fieldset>`, and goes back when the form is reset. "Every control, in one form" on the Form page has them all: put it there too.
5. A state that is only a background or a shadow is said again for people who bring their own colours: in `forced.css` if it's in `styles.css`, at the end of its own file if it's in `loud.css` or `charts.css`.
6. It works with the keyboard, at 320 pixels wide, in Spanish (words are a third longer), with a name that doesn't fit, and with nothing in it.
7. It has a page in `site/demos`, and its props are explained where they're declared. The site is built from both.

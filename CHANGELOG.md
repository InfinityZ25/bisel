# Changes

What's different in each version. Every package made here shares one number. Before 0.9.0 there was only one, called `bisel`, and it wasn't on npm.

## 0.10.0 (unreleased)

- **Custom elements.** Use the React library from HTML, Vue, Svelte and other web frameworks with `@bisel/elements`. Import just the elements a page needs.
- **React Native preview.** `@bisel/native` draws its controls with native views and uses the same colours, corners, edges and springs as the web.
- **Figma.** Build a design reference on the free plan, with light and dark examples, editable components and four complete screens.
- **Design tokens.** The repository includes the light and dark themes in Design Tokens Community Group format.
- **React.** Passing a ref to a navigation bar, radial menu or statistic keeps the component's own ref working too.

## 0.9.0 (2026-12-29)

The React package is called `@bisel/react`.

```sh
npm install @bisel/react
```

### Fixed

- **A control with an `id` of its own**, inside a `Field`, had lost its label: a screen reader said nothing, and pressing the label did nothing.
- **Light on a dark system.** New projects from Vite and Next.js say what `color-scheme` the page has, and that won over `AppearanceToggle`. What people choose wins now.
- **Importing `styles.css`** was an error in TypeScript 6 and later, and so were the other stylesheets.
- **`buttonClass`** stopped the build when a server component in Next.js called it.
- With Tailwind, buttons lost their corners and their padding if `@bisel/react/tailwind.css` came before `tailwindcss`. The order doesn't matter now.

### When you upgrade

- **If you had it from GitHub, its name is another now.** Run `npm uninstall bisel` and `npm install @bisel/react`, and write `@bisel/react` where you import from `bisel`, in stylesheets too. The line `allow-remote=root` can go from `.npmrc`, unless something else needs it.
- It asks for React 19, and no longer for 19 or anything after it. The next one is added when it has been tried.

### On the site

- [Getting started](https://component.jcedeno.us/docs/start/) says what Next.js, Vite, Astro and React Router each need, and has a file that lets every component mount in jsdom, for your tests.
- Two more games in [Consola](https://component.jcedeno.us/samples/consola/): Hairpin, a race over three roads for up to four on one screen, and Ribbon, a letter to type before somebody else does.
- In [Apogee](https://component.jcedeno.us/samples/apogee/) you can go aboard after orbit, walk in space and land on the Moon, and play all of it with a controller.

## 0.8.0 (2026-12-25)

A value that's kept from sight until somebody asks, and sheets that come down by whatever your thumb is on.

### New

- **[`Veil`](https://component.jcedeno.us/components/veil/)** keeps an address, an account number or a balance behind a blur until it's pressed. What's blurred is only something of the same shape: until it's shown, the value isn't in the page, so it can't be copied, found or read aloud. One switch can lift them all.

### On a phone

- **A sheet comes down by what's in it**, once there's nothing above that to scroll to. Before, only its top could be pulled. A `Dialog` that isn't `dismissible` still stays where it is.
- In Safari, a sheet that opened on a field moved the page up by a third of the screen. It doesn't any more.
- A `Panel` leaves room for the camera when the phone is lying down.

### Fixed

- **`CoverFlow`, `Scene` and `NavBar`** have been without the movement that follows the scroll since 0.6.0, in Chrome and in Safari. The build wrote it in a way they don't read. If you use one of them, this is the reason to upgrade.
- `fade-y` and `fade-x` faded the start of a list that hadn't been scrolled.
- The shadow of an `Island` could leave a pink line beside it in Safari.
- A chart that came with a press was empty in its first picture.
- In `Atlas`, a place that's narrow in the middle has its name where there's room for it.

### When you upgrade

Nothing has to change. `Dialog`, `CommandPalette` and `NavBar` each weigh about 0.3 kB more, for the sheet.

### On the site

A menu made for a thumb: it opens where you are, and any page is a press or two away. And two more games in [Consola](https://component.jcedeno.us/samples/consola/), played by ear or by eye.

## 0.7.0 (2026-12-25)

Four charts for data that isn't a table of figures.

### New

- **[`Atlas`](https://component.jcedeno.us/components/atlas/)** has a figure for every place, where the place is, with points on it if you have some. A large place shouts louder than a small one that has more, so the same map can be drawn with all of them alike.
- **[`Web`](https://component.jcedeno.us/components/web/)** shows what's tied to what. It pulls itself into place, then keeps still. Press two, and it finds the shortest way from one to the other.
- **[`Overlaps`](https://component.jcedeno.us/components/overlaps/)** counts what belongs to several sets at once, up to twelve of them, and says which of it isn't chance.
- **[`Spans`](https://component.jcedeno.us/components/spans/)** has a lane for each thing, up to ten thousand, in whatever order lines them up.

All four can be read from the keyboard or as a table, and `Atlas`, `Overlaps` and `Spans` can filter other charts and be filtered by them with `useCrossfilter`. They need `charts.css`, as the other charts do, and only the ones you import are downloaded.

### Smoother

- **Pointing at things in a chart** costs less. A chart that showed another cursor read all its colours again each time.

### Fixed

- `Scatter` stopped the page when `picked` was null from the start.
- In `Scatter`, points that weren't picked could hardly be seen on a machine without a graphics card.

### When you upgrade

Nothing has to change.

### On the site

[Miasma](https://component.jcedeno.us/samples/miasma/): two thousand people are ill after a lantern festival, and there's one order to sign. Eight charts show the same people, and each filters the others.

## 0.6.1 (2026-12-25)

Everything 0.6.0 had, with less work in each frame. It's timed for screens that show 120 pictures a second, and Safari has much less to draw.

### Smoother

- **Bars that stay while the page scrolls.** Safari drew them again in every frame, with everything on them. `NavBar`, `MobileNav` and `ActionBar` are drawn once now. On an ordinary page of the site, the same scroll takes 80 ms of drawing instead of 300, in Safari on the iPhone simulator.
- **A bar of your own** can have the same: put the new class `layered` on the one element inside it. Without Tailwind, `transform: translateZ(0)` does it.
- **`shakeScreen` on a long page** moves only what's on the screen. Safari used to make a picture of the whole page first. Together with a lighter `Backdrop`, pressing the button on our front page at its loudest went from 8 pictures a second to 51 there.
- **A bar at the bottom that changes height** tells the page once, when it has settled.
- **Fast screens.** Springs and drags go by what a frame lasts on that screen, so nothing leaps when you let go of it.
- **Dragging** in `Board` and `SortableList` no longer has the browser lay the page out again in each frame.
- **`Tree`, `Dialog`, `Panel` and `CommandPalette`** open and change with less to work out.
- **`Aura` and the lamp** cost less while the page scrolls.

### Fixed

- `HoldButton` cut its own glow off at its edge.
- The first sound anyone asked for on a page could get lost, most of all on a phone.

### New

- **An iPhone can be felt.** Safari has no way to vibrate, and since iOS 26.5 a page can't make it tick by itself. `touch` and `Soundscape` now have the finger that lifts do it: one tick for each press, whatever the pattern. It hasn't been tried on a real iPhone yet, so tell us if yours stays still.

### When you upgrade

Nothing has to change. If you have styles of your own for what's inside `MobileNav`, its links now have one more element round them.

### On the site

[Detent](https://component.jcedeno.us/samples/detent/), three machines that really work, and a part about touch in the [guide to feel](https://component.jcedeno.us/docs/feel/).

## 0.6.0 (2026-12-24)

Bisel had one voice, a quiet one. It still starts there: leave everything alone and the pages you have look as they did. Now it can also be loud.

**[Nine applications that live there →](https://component.jcedeno.us/samples/)**

### The loud side

- **Six new knobs in the theme**: `material` (paper, frosted, glass, liquid), `blur`, `cast` (seven kinds of shadow), `sun` (where the light comes from), `glow` and `motion`. They're in the share code too.
- **Things you can feel**: `shake`, `shakeScreen`, `glowScreen`, `burst`, `ripple`, `shine`, `refuse`, `thump`, `hum` and `sound`, which makes its sounds on the spot and has no files. Sound is off until somebody turns it on. `Soundscape` gives a voice to every control inside it.
- **Light**: `Surface`, `Lit`, `Tilt`, `Aura`, `Beam` and `Backdrop`.
- **Ways round**: `Dock`, `TabBar`, `Rail`, `NavBar`, `Island` and `RadialMenu`.
- **Instruments**: `Gauge`, `Level`, `Readout`, `GuardedSwitch`, `Lever`, `PullCord`, `SlideTo`, `PowerButton`, `Vessel` and `Countdown`.
- **Depth**: `Deck`, `Hand`, `CoverFlow`, `Flip` and `Scene`.
- **For whoever would rather not**: less motion, less transparency, more contrast and saving data are all respected, and `FeelSettings` puts the choice in your app.

### Charts for a lot of data

`PriceChart` (candles, indicators, drawings), `TimeChart`, `Sankey`, `Treemap`, `Flame`, `Heatmap`, `Scatter`, `Horizon` and `Distribution`. They can be tied together: read a moment in one and the others show it, brush one and `useCrossfilter` narrows the rest, and `useStandouts` finds what makes the ones you chose different from the others.

### For coding agents

The package carries its documentation for the version you have: start at `node_modules/bisel/AGENTS.md`, or copy `dist/skill` into your agent's skills. Every page of the site has a Markdown twin and a button that copies a prompt.

### Also

- `Slider` can carry a histogram (`bars`) or a waveform (`wave`).
- On a phone, a `Table` has a line to sort it by.
- A toast stands clear of a sheet's buttons and of a bar at the bottom.
- `ConfirmDialog`'s red button could hardly be read in dark. It can now.
- A long first name on a line chart was cut. It isn't now.
- In Chrome on Windows and Linux, a dialog opened over a page too short to scroll moved the page a little to the side. It stays where it is.
- `CommandPalette` and `Combobox` wait for an answer that's on its way when Enter is pressed, and choose from that one.
- `lendAppearance(element)` lends the look of a place to something drawn at the end of the page, and `toneRgb` gives a tone as numbers for a canvas.

### When you upgrade

- Nothing has to change. Two kinds of components have styles of their own, so that nobody pays for what they don't use: `bisel/loud.css` (or a part, like `bisel/loud/dock.css`) and `bisel/charts.css`. In development the console says when one is missing.
- `useBisel` brings every word the components say. If you only want the locale or the link, `useSettings` is lighter, and so is a page with a `BiselProvider`, which no longer carries both languages.
- While something is held, a clear sheet covers the page so that the cursor stays the same. If you ask `document.elementFromPoint` in the middle of a drag, ask `beneath(x, y)` instead.
- What's in a `Popover` is drawn the first time it's opened, and then stays.
- A `StatGrid` of two or four goes two and two on a phone.
- Styles of your own that hang on `[data-instant]` inside a component need another hook: small parts say `data-at-once` now, and the app's frame `data-by-keys`.
- Four helpers that 0.5 exported by accident aren't any more: `QuietIconButton`, `checkOnly`, `dressed` and `useWords`.

### What it costs

You only pay for what you import. A `Button` is still 2.6 kB and an `Input` 0.7, minified, gzipped and complete, without React. Of the new things, a `Gauge` is 5.6 kB, a `Deck` 7.7, a `Dock` 9.4, and the big charts go from 22 to 42. The styles are 36 kB for everything quiet, 35 for all of the loud side (8 for the dock's alone) and 7 for the big charts.

The quiet components take about as long to draw as in 0.5: most the same, a slider or a tree up to a tenth more, for what they can now do with light. A chart of 100,000 readings takes 3 milliseconds of each frame while you pull it along, with the processor slowed down four times. [What things cost](https://component.jcedeno.us/docs/speed/)

### Good to know

It's tested in Chromium, WebKit and Firefox, with a mouse, a finger, the keyboard and axe. It hasn't been tried on every phone there is: if something feels wrong on yours, open an issue.

## 0.5.0 (2026-12-24)

This one is about what a page downloads. It started with a profile of where the bytes were, and most of them were in the same places for every component: code that sorted out class names in the browser, the long names themselves, and an icon package.

**[What things cost →](https://infinityz25.github.io/bisel/docs/speed/)**

Minified, gzipped and complete, without React:

| kB | 0.4.0 | 0.5.0 |
| --- | ---: | ---: |
| Input | 5.4 | 0.7 |
| Button | 7.2 | 2.6 |
| Dialog | 15.8 | 6.0 |
| Combobox | 14.9 | 6.1 |
| Table | 13.9 | 6.4 |
| Menu | 12.6 | 6.5 |
| LineChart | 16.6 | 9.0 |
| DateInput | 19.7 | 12.2 |
| Board | 22.4 | 13.7 |
| Half of all there is to import weighs less than | 6.1 | 1.2 |
| All of it, two hundred things | 137.6 | 125.2 |
| Styles for all of it | 34.0 | 30.9 |

### What changed

- **React is all it needs.** The icons it draws are part of it now. If your own code imports from `lucide-react`, install that yourself.
- **Class names are short, and nothing merges them while your app runs.** The stylesheet decides who wins, and it's always the `className` you pass.
- **What you don't import isn't there.** Everything is marked so that your bundler can drop it.
- **The site practises it.** Its front page starts with 131 kB of script, from 276. React is 69 of them.
- **Fixed:** a popover or list that grew while open made the browser report `ResizeObserver loop completed with undelivered notifications`, and the digits of a `Ticker` didn’t roll in Firefox. Every test now runs in Firefox too.

### When you upgrade

- A `className` of yours now also wins over a component's hover and pressed looks. If you give a button a background, add its `hover:` one too.
- `cn` joins class names and no longer sorts out which of two wins. For your own components, use `tailwind-merge` if you relied on that.
- `<AppearanceToggle expanded />` is `<AppearancePicker />`.

## 0.4.0 (2026-12-24)

This one is about speed. Nothing looks different, and there's nothing to change in your code.

**[What things cost →](https://infinityz25.github.io/bisel/docs/speed/)**

### Drawing

From nothing to laid out, in Chromium on a laptop.

| | 0.3.0 | 0.4.0 |
| --- | ---: | ---: |
| 1,000 buttons | 26 ms | 11 ms |
| 100 segmented controls | 17 ms | 7 ms |
| 200 menus, closed | 13 ms | 7 ms |
| A board of 200 cards | 20 ms | 9.5 ms |
| Four charts of 365 days | 38 ms | 18 ms |
| A palette of 1,500 commands | 14 ms | 2.5 ms |
| A table of 500 rows | 30 ms | 23 ms |
| The same table, when only its parent changed | 4.8 ms | 0.5 ms |

### In use

Work in each frame, with the processor slowed down four times. A frame has 16.7 ms.

| | 0.3.0 | 0.4.0 |
| --- | ---: | ---: |
| Dragging a card over a board of 200 | 8.3 ms | 4.8 ms |
| Choosing rows of a table of 500 | 19.3 ms | 12.8 ms |
| Moving through a palette with the arrows | 10.1 ms | 2.9 ms |
| Typing in a list of 2,000 | 8.7 ms | 5.5 ms |
| Folding a tree of 520 | 15.7 ms | 11.2 ms |

### What changed

- **What isn't happening isn't on the page.** A button has a third of the elements it had, a closed menu has no list yet, and a figure is plain text until its digits turn.
- **Lists only draw the rows that changed.** That's tables, boards, trees and sortable lists.
- **Skeletons and spinners move on the graphics card alone**, so they go on while your app is busy.
- **The styles cost your own elements less.** No rule makes the browser look at every element on the page any more: on a page with 15,000 elements of its own, Bisel's styles added 16 ms and now add 6.5.
- **Less to download.** A button is 7.2 kB with all it needs, from 11.9. `tailwind-merge` is gone, so lucide-react is the only dependency.
- **It stays this way.** Every change is stopped if a component weighs more or draws more than before. `npm run bench` measures it on your computer.

Sorting a table of 500 rows still takes over a tenth of a second on a slow phone. Bring that many in pages.

## 0.3.0 (2026-12-24)

**[Make a theme →](https://infinityz25.github.io/bisel/themes/)**

A theme is now one colour and some angles. Pick the main colour, choose how far round the wheel the other two are, and from then on changing the colour brings everything along in proportion.

### New
- **Themes page.** A colour wheel you drag, eight harmonies, shuffle with what you like locked, undo and redo, eight starting points, and light and dark side by side. The whole site and the seven samples wear what you make.
- **Share codes.** A whole theme in fifteen characters, like `46Z0T-0H259-51T2X`. It forgives case, spaces, and O for 0, and it knows when a character is wrong. A link carries one too.
- **More to set.** How light the page is in light and how dark in dark, what it's tinted with and how much, five cuts of the edge and your own, corners, the size of controls, and letters.
- **Highlight and third.** Two colours beside the accent, for what's to be noticed and for charts. `Badge`, `Count`, `Notice`, `Stat`, `Stage` and others take `tone="highlight"`; charts and `Meter` take both.
- In code: `themeStyle`, `themeCss`, `themeCode`, `readThemeCode`, `randomTheme`, `harmonies`, `edges`, `highlightClash` and `oklchToHex`.

- **The samples in your theme.** Every sample has a Theme button: its own look, or yours, to change right there. It goes with you from one sample to the next, and there's a link to send.

### Changed
- Every neutral colour is worked out from the theme's settings. With none set, 113 of 122 colours are the same as in 0.2.0, and the other nine differ by one step in 255.
- The focus ring is its own colour, `--bisel-focus`: the accent, made lighter in the dark so it reaches 3:1 on any page.
- `mark` is styled, with the highlight.

Contrast is tested over every shade of page and every hue a theme can make.

### Fixed
- A double click on a picture in the `Lightbox`, or on a `Dial`, is as quick or as slow as the computer is set to take. It used to have to be under a third of a second.
- A press on the `Lightbox` while the pictures are still sliding no longer turns them back, or undoes a zoom.
- `RelativeTime` rendered on the server no longer makes React complain when the page is read later than it was made.

## 0.2.0 (2026-12-24)

**Six sample sites** made only of Bisel: a drum machine, a lamp shop, a house plan, a bank, a train company and a shared inbox. <https://infinityz25.github.io/bisel/samples/>

**New components**: dials, wheel pickers, steppers, ratings, a colour picker, line charts, meters, a carousel, a lightbox, swipe rows, sortable lists, a compare slider, splitters, a floating bar, a navigation menu, hold buttons, code inputs and more. There are 63 pages of them now.

**Motion**: sliders, switches, tabs, menus, charts, figures and lists all glide, and can be caught on the way. What a hand moves stays under it and keeps its speed when it's let go.

**The board** drags the way it should: the card lifts out, the others make room, it can be caught as it lands, and it works with a finger. Columns have an edge all the way round.

**Fixed**
- In Safari the digits of a ticker vanished while they rolled.
- A page couldn't be scrolled with a finger that started on a board, a table or a text area.
- On slow devices springs ran in slow motion.

## 0.1.0 (2026-12-23)

The first one.

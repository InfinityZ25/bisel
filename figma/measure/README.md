# Measuring Bisel

The truth about the real components, for whoever draws them again somewhere else. A picture, everything that's in it as numbers, and a way to see how close a copy comes.

What's already been measured is in [`figma/reference`](../reference). Look there first: every example on the site, light and dark, most controls in each of their states, and menus and dialogs open. `index.json` says what there is, `contact-sheet.html` shows it.

## Measure something

```bash
# An example from the site, or all that one component has
node figma/measure/measure.ts button/Variants
node figma/measure/measure.ts button --scheme both

# In a state: hover, focus, pressed, disabled, or all of them
node figma/measure/measure.ts button/Variants --state all
node figma/measure/measure.ts button/Variants --state hover --on "Save draft"

# Once something has been done to it
node figma/measure/measure.ts dialog/WithForm --open
node figma/measure/measure.ts menu/Nested --do "click:Oak bookcase" --do "click:Hand over to"

# Under a finger, on a phone, in Spanish
node figma/measure/measure.ts input/Basic --touch
node figma/measure/measure.ts date-input/Input --touch --locale es --open

# Any JSX, or any file of yours that exports a component
node figma/measure/measure.ts --jsx '<Button variant="primary" icon={<Plus aria-hidden />}>New job</Button>' --scale 3
node figma/measure/measure.ts some/where/mine.tsx --scheme both

# Any other page there is: another library's copy of ours, say
node figma/measure/measure.ts http://localhost:5173/button --select "#mine"
```

Each writes a PNG and a JSON to a folder in your temporary one, and says where. `--out` puts them elsewhere.

| | |
| --- | --- |
| `--scheme` | `light`, `dark` or `both` |
| `--width` | Of the window. 800 without it, or 390 under a finger. What it holds is as wide as it wants to be, up to that |
| `--scale` | Pixels of the picture for each of the page. 2 without it |
| `--state` | `rest`, `hover`, `focus`, `pressed`, `disabled` or `all` |
| `--on` | Whose state: a name, or a CSS selector. That one's done with a real pointer or keyboard. Without it, every control there is gets it at once, which no hand can do, and `how` says `forced`. Use it for what follows the pointer by a script or takes the keyboard for a whole group: a slider, a dial, a code |
| `--do` | Something to do first, as often as you like: `click:Name`, `tap:Name` for what covers itself, `rightclick:Name`, `hover:Name`, `focus:Name`, `press:ArrowDown`, `type:words`, `drag:Name->40,0`, `scroll:Name`, `wait:900` |
| `--open` | Presses the first thing that opens something |
| `--touch` | A finger instead of a mouse: 44 pixel controls, 16 pixel text in fields, sheets for dialogs |
| `--locale` | `en`, `es`, or any other |
| `--motion` | With movement. Without it there's none, except when something's pressed, since that's how it sinks |
| `--floating` | Only what floats, and not what it came from |
| `--select` | Only this part of the page |
| `--margin` | How much page to leave round it. 12 without it |
| `--full` | Every drawing whole, however long. Past 24,000 characters it's a picture of something and is left out |
| `--tokens` | Nothing but what every token is, light and dark |

It's always ten in the morning of the same Friday there, chance always falls the same way, and everything stands still. So the same thing measured twice is the same.

## What the JSON says

One box to a line, each inside the one that holds it. Everything is in CSS pixels, from the top left of the picture: at 2x, `"box": [20, 18, 107, 36]` is a box of 214 by 72 pixels that begins at 40, 36.

```json
{"is":"Button","props":{"variant":"primary"},"tag":"button","box":[20,18,107.27,36],"role":"button","name":"Send quote",
 "depth":"raised-fill","layout":"row","gap":6,"align":"center","justify":"center","pad":[0,16],
 "fill":"#1b70a2","fillToken":"accent",
 "gradients":[{"type":"linear","angle":180,"stops":[{"at":0,"color":"#ffffff1a"},{"at":100,"color":"#ffffff00"}]}],
 "radius":999,"radiusToken":"radius-control","heightToken":"control-md",
 "shadows":[{"inset":true,"x":0,"y":0,"blur":0,"spread":1,"color":"#004d7d","token":"accent-edge"}, …],
 "children":[{"tag":"text","text":"Send quote","box":[36,25,75.27,22],"font":"Geist Variable","size":14,"weight":500,"line":22,"color":"#ffffff","colorToken":"on-accent","sizeToken":"text-body"}]}
```

`lib/types.ts` has every field. What's worth knowing:

- **A name ending in `Token` is where the value really comes from**, not one that happens to be equal. White is `control`, `surface` and `on-accent`, and it says which. `"accent / 45%"` is that token with less of it. With no token, it's a mix or a colour of the component's own. They're the names in `tokens/tokens.json`.
- **`is` marks where a component of Bisel begins**, and `props` what it was given. Two when one is made of the other.
- **`depth` is the recipe** from STYLE.md: `raised`, `raised-fill`, `lifted`, `well`, `floating-surface`, `field-control`, `frosted`. One effect style each.
- **Children are in the order they're painted**, the back first, as layers go. What has `"absolute": true` is laid over a row or under it and isn't one of it.
- **`pad`, `gap`, `margin`**: one number for all sides, two for top and sides, four from the top clockwise. A negative margin is real: Bisel hangs things over an edge.
- **`::before` and `::after`** are boxes like any other. The grip of a slider is one.
- **`rotate` is all of it**, with whatever turned what it's in. Its `box` is the size it has before it's turned, round the same middle.
- **`scale`** says it has shrunk, and its box is what's left. Text in it still says its own size.
- **`svg` stands on its own.** `figma.createNodeFromSvg` and `react-native-svg` take it as it is, except for a CSS `mask` or `blur()`, which only a browser knows. `paints` says which token each colour is. `icon` is Lucide's name.
- **A canvas has an `svg` too**, of what was drawn on it, so a chart is lines and not a photograph. Where `painted` says `"all"` it only ever was pixels, and the picture is all there is.
- **`above`** is what's in the top layer: an open menu, a dialog with its `scrim`, a toast. Behind a dialog nothing else is told.
- **`unseen`** is a real control with something else drawn for it. It's told for its role and its name.
- **`live`** means it never stopped changing, so another run gives other figures. Nothing in the reference is.

### Is it all there?

```bash
node figma/measure/redraw.ts figma/reference/button
```

draws each one again from its JSON alone and compares it with its picture. It's also the shortest example of how to read one: `lib/redraw.ts`. In the reference that score is `redrawn`. Under 95, go by the picture as well.

## Compare a copy

```bash
node figma/measure/compare.ts figma/reference/button/variants-light.png mine.png
node figma/measure/compare.ts figma/reference/button my/folder --least 95
```

```
 96.3 of 100  variants-light.png  1.2% of its pixels look different
       /tmp/bisel-work/measure/compared/variants-light-and-mine.png
       at 18, 12, 114×42: 8.4 apart
```

The picture has the first, the second and the difference side by side, redder the more it differs. The places are in the JSON's own units, the worst first. *Apart* is in hundredths of the way from black to white: 2 can just be seen.

- A pixel to the side isn't a difference. `--near 2` is how many of the picture's pixels something may have moved, so letters drawn by another engine count as the same letters.
- Pictures of another size are laid where they fit best. At another scale, they're looked at in the smaller one.
- `--trim` takes the empty page off both first, for one that was exported with other margins.
- What's see-through is laid on the first one's page, or on `--behind '#ffffff'`.
- Two folders are compared by name. `--least 95` fails when anything is under that, and `--json` is for a script.

The pictures in the reference that weigh the most have 256 colours, each within a hair of its own. Go by the JSON for a colour, never by a pixel.

97 and more is the same thing. At 90 something is off that anyone would see: look at the places.

## Measure the site again

```bash
node figma/measure/reference.ts                # everything, about half an hour
node figma/measure/reference.ts button input   # only these
node figma/measure/reference.ts --index        # the index and the sheet again
```

Several can share the work with `--part 1/3`, `--part 2/3` and `--part 3/3`. Then `--index`. What's opened, pressed or touched in each example besides being looked at is in `lib/extras.ts`.

## How it works

`bench/build.ts` makes a page from the library's sources and the site's own stylesheet, as `site/vite.config.ts` does, and keeps it in your temporary folder until one of them changes (`BISEL_MEASURE` says another). `page/hold.ts` stops the clock and lets everything settle. `page/canvas.ts` remembers what's drawn on a canvas. `page/read.ts` asks the browser about every box.

Tokens are told apart by asking twice. The second time every token is a colour that nothing else is, for an instant that's never painted, and whatever turned that colour had that token. Nothing is guessed from a value.

# A Figma to build against

There's no Figma here, so this stands in for it. It has the part of the plugin API that a design system is made with, says no where Figma says no, and draws what was made so people can see it.

```sh
npm install
npm run sim -- src/manifest.json                               # what's on each page
npm run sim -- src/manifest.json picture --page Button --mode dark --scale 2 --out button.png
npm run sim -- src/manifest.json picture --node "Button / State=Rest" --ground "#f6f5f3" --margin 24
npm run sim -- src/manifest.json tree --node Button            # as JSON
npm run sim -- src/manifest.json tokens                        # variables and styles, as JSON
npm run sim -- src/manifest.json notes --strict                # fails when there's anything to look at
```

A plugin is its `manifest.json` or its code. TypeScript is put together first, so nothing has to be built. `--help` has the rest. Pictures go to `results/`, which git leaves alone.

In a test or a script:

```ts
import { close, createFigma, picture } from "../sim/index.ts";

const { figma, sim } = createFigma({ plan: "professional" });
await build(figma);
assert.deepEqual(sim.notes(), []);
const { image, differences } = await picture(figma.currentPage, { mode: "dark", compare: true });
await close();
```

`npm test` runs its tests, and `npm run typecheck` the types. The pictures need Playwright's Chromium and Geist, which are the repository's own, so `npm install` in the folder above comes first.

## What it's strict about

It throws where Figma throws, in Figma's words where they're known: a font that isn't loaded, `HUG` and `FILL` without a flow, an array written in place, a colour outside 0 to 1, a key that isn't in the typings, a variable of another type, a second mode on a starter plan, a component in a component, a layer of an instance that's moved, a synchronous call where pages load as they're needed.

**What exists comes from Figma's typings.** `schema/generate.ts` reads them and writes `schema/api.json`: every member of every object, whether it can be written, and what may be written in it. A test fails when the two part. So:

- a member that's in the typings and works here, works;
- one that's in the typings and doesn't, throws `not simulated: FrameNode.scene3d`;
- one that isn't in the typings throws, as Figma does. Reading one throws as well, which Figma may let go: `"children" in node` is how to ask.

After Figma's typings change: `npm run sim:schema`, then `npm test`.

**What Figma lets go without a word is noted.** `sim.notes()` has it, and the command line shows it at the end. These are the ones that cost an afternoon:

| | |
| --- | --- |
| `component-fill` | A new component is white, and nobody gave it a fill or took it away |
| `spread-lost` | A shadow's spread isn't drawn. A frame has to clip its content and have a fill, and a new component doesn't clip. Binding an effect to a variable also sets its spread to 0 |
| `bound-again` | A colour that already followed a variable was bound to it again. Figma then shows the colour that was passed in, so a second run can turn things black. It's drawn right here |
| `property-unused` | A component property that no layer refers to does nothing |
| `variants-overlap`, `variants-outside` | Variants are left where they were made, on top of each other |
| `variant-errors`, `variant-name` | Two variants are the same, or a name isn't `Property=Value`. Figma makes the set all the same, and throws when its properties are read |
| `fill-in-hug`, `thread`, `no-room` | Something fills what has no size of its own |
| `placed-in-flow`, `resized-in-instance`, `unbind-all`, `alias-loop` | It was written, and nothing happened |
| `component-lost` | A component went with the frame round it, and its instances became plain frames |
| `property-default`, `long-transition`, `navigate-inside`, `line-height`, `all-scopes`, `mode-name`, `inter`, `empty-text`, `notify`, `svg-size`, `image`, `boolean-frame` | What they say |
| `glyphs`, `font`, `drawn-near`, `not-drawn` | The picture isn't quite what Figma's would be |

## What there is

- **The file**: pages, `getNodeByIdAsync`, loading pages, the current page, selection, plugin data, `clientStorage`, the window and its messages, `notify`, the viewport, the plan.
- **Nodes**: frames, components and sets, instances, slots, groups, sections, text, every shape, vectors by paths or by network, booleans, slices, SVG.
- **Layout**: rows, columns, wrapping, grids, `HUG`, `FILL`, limits, gaps below nothing, spread out, letters on one line, layers placed by hand, constraints, strokes that count, turned layers, locked ratios.
- **Looks**: solid paints, the four gradients, images, strokes with sides and dashes, smoothed corners, shadows with spread, blurs, glass, noise, blend modes, masks.
- **Text**: loading fonts, ranges, every style of a range, lists, line heights, case, truncation, trimming, text styles, variable fonts.
- **Variables**: collections, modes, aliases through any number of collections, scopes, code syntax, colours at an opacity, modes set on any node, and variables on nodes, paints, effects, guides, text, styles, component properties and variants.
- **Components**: the five kinds of property, swaps that keep what was changed, nested and exposed instances, overrides, detaching, slots with their own content and their limits, descriptions and links, reactions.

An instance isn't a copy here. What it shows is looked up in its component each time, so a change to the component is seen in all of them.

## What isn't quite Figma

- **Text** is measured with Geist's own files, to within a few hundredths of a pixel of Chromium. Where a line may end is a short list of rules and not all of Unicode's. A list stands in by 1.5 of its size per level, which is a guess. OpenType features can't be set.
- **Fonts**: Geist and Geist Mono are real. Inter is there, because it's what a new text has, and it's drawn as Geist. Whatever else Figma has can be named with `fonts` or `--font`, and is drawn as Geist too. What Figma calls Geist's styles is taken from the names in its file, `SemiBold` in one word, and without its italics, which Figma's page of it doesn't show: ask `listAvailableFontsAsync` rather than write it down.
- **A boolean** is as big as its parts, and in Figma as what's left of them. Its strokes go round each part.
- **`flatten`** puts outlines together and doesn't work out where they cross. Not for text, or for what's turned.
- **Glass** is frost and light along the edge. Nothing bends. **Noise** has other grains. **A diamond gradient** is round, and **a progressive blur** is even. A smoothed corner is a superellipse that starts and turns where Figma's does.
- **An inner shadow** on a vector, a text, or a frame without a fill isn't drawn, and neither is **texture**.
- **A swap** keeps what was changed on layers of the same name and kind. Figma does more, and doesn't say what.
- **A frame with children that becomes a grid** gets one column, and a row for each. What Figma does isn't written anywhere.
- **`insertChild` in the parent it's in already** counts places after the node's been taken out.
- **The language** is Node's. A plugin has no browser and no Node round it here, as in Figma, but Figma's own engine may not have the newest methods of arrays and objects. Build for ES2020 and use none of them.
- **Events**: `run`, `close`, `selectionchange` and `currentpagechange`.

Left out, and it says so when it's asked for: FigJam, Slides and Buzz, 3D and motion, brushes and strokes of varying width, video, patterns and shaders, libraries, extended collections, undo, annotations' categories, measurements, `getCSSAsync`, `outlineStroke`, exports other than PNG and JPG, `WRAP` on a column, and in an SVG: text, images, `<use>`, clips, masks and filters.

## Two opinions on where things are

`layout.ts` works out every size by itself, since a plugin reads them as it goes. The picture is then laid out again by the browser, as flex and grids, with only the sizes someone chose. `--compare` says where the two part. The tests have a hundred frames of frames made at random that have to come out the same, to 0.6 of a pixel. So a mistake in one shows in the other, though both could still be wrong about Figma.

One difference is known: letters that stand on one line can be a pixel apart, because Chromium on Linux moves some sizes of a font up by one.

## Where the rules come from

Each has its source beside it, in square brackets.

| | |
| --- | --- |
| `[typings: …]` | [@figma/plugin-typings](https://www.npmjs.com/package/@figma/plugin-typings) 1.143.0, by member |
| `[editing]` `[errors]` `[text]` `[variables]` `[properties]` `[insert]` `[dynamic]` | developers.figma.com/docs/plugins: [editing-properties](https://developers.figma.com/docs/plugins/editing-properties/), [api/api-errors](https://developers.figma.com/docs/plugins/api/api-errors/), [working-with-text](https://developers.figma.com/docs/plugins/working-with-text/), [working-with-variables](https://developers.figma.com/docs/plugins/working-with-variables/), [working-with-component-properties](https://developers.figma.com/docs/plugins/working-with-component-properties/), [appendChild](https://developers.figma.com/docs/plugins/api/properties/nodes-appendchild/), [migrating-to-dynamic-loading](https://developers.figma.com/docs/plugins/migrating-to-dynamic-loading/) |
| `[help: …]` | Figma's Help Center, by the title of the article |
| `[guide: …]` | [figma/mcp-server-guide](https://github.com/figma/mcp-server-guide), what Figma tells agents that write plugins, by heading |
| `[notes: …]` | [muloka/figma-plugin-field-notes](https://github.com/muloka/figma-plugin-field-notes), seen in Figma Desktop 126 by scripts anyone can run |
| `[pencil: …]` | [open-pencil/open-pencil](https://github.com/open-pencil/open-pencil), whose tests repeat scripts that were run in Figma, by path |

The last two aren't Figma's. They're the only word there is on what its documentation leaves out, such as that a new component is white, or that a blur of 10 is a Gaussian of 4.3. Nothing here has been run beside a real Figma yet. The first time it is, start with what's under [What isn't quite Figma](#what-isnt-quite-figma).

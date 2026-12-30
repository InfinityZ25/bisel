# Bisel

Tactile React components with a machined edge. **[See them all →](https://component.jcedeno.us/)**

<a href="https://component.jcedeno.us/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/docs/home-dark.png">
    <img alt="The Bisel site: a title, two buttons and a few of the components" src="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/docs/home-light.png">
  </picture>
</a>

Bisel is Spanish for bevel, the small cut along an edge that catches the light. Every control here has one, so what can be pressed looks like it.

- **107 pages of components**, from a button to a board you can drag cards across, a trading chart, a dock, a guarded switch, a colour picker and the frame of an app.
- **Quiet until you ask.** Left alone it's calm enough for a form you fill in all day. Turn it up and there's glass, light that follows your hand, shadows that agree on where the sun is, sound, and a screen that shakes when it should. [The loud side →](#the-loud-side)
- **Everything moves the way things do.** What you hold stays under your hand and keeps its speed when you let go. Selections slide, figures roll, lists close up, and any of it can be turned round half-way. From the keyboard, nothing makes you wait.
- **The browser does the hard parts.** Dialogs are `<dialog>`, menus use the popover API, and colours use `light-dark()`. There are no dependencies besides React.
- **Quick, and it stays that way.** A button is 2.6 kB with all it needs, half of the components are under 4, and a thousand buttons draw in 12 milliseconds on a laptop. Every change is stopped if a component starts to weigh more or draw more. [What things cost →](https://component.jcedeno.us/docs/speed/)
- **Works from the keyboard and under a finger.** Every page of the site passes axe in light and dark, controls grow to 44 pixels on touch, and dialogs become sheets you can drag away.
- **A theme is one colour and some angles.** Pick a colour and turn the wheel for the rest: change the colour and everything stays in proportion. Paper, edges, corners and letters have settings too, words stay readable whatever you choose, and the whole theme fits in a code of fifteen characters. [Make one →](https://component.jcedeno.us/themes/)
- **English and Spanish**, with dates and amounts written and read as each reader expects.

## Choose a platform

React is the source of the web components. Use the React package directly in React apps.

| Where you work | What to use |
| --- | --- |
| React 19 | `@bisel/react`, described below |
| HTML, Vue, Svelte and other web frameworks | [Custom elements](https://github.com/InfinityZ25/bisel/blob/HEAD/packages/elements/README.md), built from the same components |
| React Native and Expo | [Native preview](https://github.com/InfinityZ25/bisel/blob/HEAD/packages/native/README.md), with a gallery for iOS and Android |
| Figma | [Design kit](https://github.com/InfinityZ25/bisel/blob/HEAD/figma/README.md), including a three-page layout for Starter |
| Other design tools | [Design tokens](https://github.com/InfinityZ25/bisel/blob/HEAD/tokens/tokens.resolver.json) for light and dark themes |

## Install

Registry publication is pending. To try the packages from a checkout, use Node 24 and run the following at the repository root.

```sh
npm ci
npm --prefix packages/elements ci
npm --prefix packages/native ci
node scripts/release.mjs pack
```

In your app, install the tarball you need with `npm install /path/to/release/bisel-react-0.10.0.tgz`. Once published, the same package can be installed by name.

```sh
npm install @bisel/react
```

It needs React 19, and brings nothing with it but itself. With Tailwind CSS 4, add this to your stylesheet:

```css
@import "tailwindcss";
@import "@bisel/react/tailwind.css";
```

Without Tailwind, import the compiled styles where your app starts:

```tsx
import "@bisel/react/styles.css";
import { Button, Toaster, toast } from "@bisel/react";

export default function App() {
  return (
    <>
      <Button variant="primary" onClick={() => toast.good("It works")}>Press me</Button>
      <Toaster />
    </>
  );
}
```

In Next.js, begin that file with `"use client"`, since the button has a handler.

**A new project comes with styles of its own**, in no layer, and they win over Bisel's. Take them out, or buttons lose their padding: in Next.js that's all of `app/globals.css` but the imports, in Vite `src/index.css` and `src/App.css`.

The instruments, docks and light of the loud side, and the big charts, have their own styles, so nobody pays for what they don't use:

```css
@import "@bisel/react/loud.css"; /* or only a part of it, like @bisel/react/loud/dock.css */
@import "@bisel/react/charts.css";
```

Each page says which it needs, and in development the console does too.

It's drawn for Geist and doesn't bring it. For the look of the pictures, `npm install @fontsource-variable/geist` and import it once, or set `--bisel-font` to the font you have.

[Getting started](https://component.jcedeno.us/docs/start/) covers what Next.js, Vite and Astro each want to be told, your router, languages, light and dark, and tests. It runs in Chrome and Edge 125, Safari 18 and Firefox 129, or later.

## Not only React

The components are React. What makes them look the way they do isn't. `@bisel/react/styles.css` gives any page the colours, corners, sizes and times as variables, such as `var(--bisel-accent)`. With Tailwind, `raised`, `field-control`, `lifted` and `well` dress any element, whatever draws it.

## With an agent

```sh
mkdir -p .claude/skills && cp -R node_modules/@bisel/react/dist/skill .claude/skills/bisel
```

The package brings its documentation as Markdown, for the version you have: `node_modules/@bisel/react/AGENTS.md` says where to start. On the site every page has one too, with `.md` at the end, and a button that copies a prompt with its code in it. [llms.txt](https://component.jcedeno.us/llms.txt) is the map, and [With your agent](https://component.jcedeno.us/docs/agents/) has the rest, with prompts that make whole pages.

## The loud side

The web is flat, and it doesn't have to be. All of this is optional, off until you ask, and made to be used where it means something.

```tsx
import { burst, glowScreen, shakeScreen, sound } from "@bisel/react";

function sold(gavel: HTMLElement) {
  sound("thud");
  shakeScreen({ strength: 0.6 });
  glowScreen({ tone: "good" });
  burst(gavel, { kind: "confetti" });
}
```

- **Materials, blur, shadows and sun** are knobs of the theme, like its colour: paper, frosted, glass or liquid; seven ways to throw a shadow; and one sun for the whole page.
- **Light**: surfaces that shine under the pointer, glow by themselves, tilt, or cast their colour on what's around them.
- **Feel**: a hum under the thumb, a refusal you can feel, a screen that shakes, glows or bursts, and sounds made on the spot, with no files. Sound is off until somebody turns it on.
- **Backdrops** that are alive: rain on a window you can wipe, embers, silk, a city at night, the northern lights.
- **Ways round**: a dock, a tab bar, a rail, a bar that hides as you read, an island and a radial menu.
- **Instruments**: gauges, levels, counters with flaps or tubes, levers, a switch under a glass guard, a cord to pull.
- **Depth**: decks you throw cards from, hands you hold, covers that turn, scenes in layers.
- **Whoever would rather not** is asked by their own settings: with less motion nothing shakes or tilts, with less transparency glass is paper, and `FeelSettings` puts the choice in your app.

It can't flash either, whatever an app asks for: the screen lights up once a second at most.

[AGENTS.md](https://github.com/InfinityZ25/bisel/blob/HEAD/AGENTS.md) and [the guide](https://component.jcedeno.us/docs/feel/) say when to use which, and when not to.

## Charts for a lot of data

A trading chart with indicators you can write yourself and drawings that stay, a Sankey you can follow from end to end, maps of places, webs of what's tied to what, sets that overlap, thousands of courses side by side, treemaps of thousands of files, flame graphs, heatmaps, horizons, and a table that narrows as you brush the charts over it. Point at anything and it answers with figures, get closer until you see single values, and read all of it from the keyboard or as a table. They're drawn on canvas and need nothing else; one on the site holds four million readings. [See them →](https://component.jcedeno.us/components/price-chart/)

## Whole sites

[Eleven applications](https://component.jcedeno.us/samples/), whole and working, that live on the loud side: a car, a launch, an auction, a cinema, a card game, the weather, a gym, a trading desk, three machines that really work, an outbreak with one order to sign, and a console that plays them all. And seven small sites on the quiet one: a workshop, a drum machine, a lamp shop, a smart home, a bank, train tickets and a shared inbox. Same parts, another theme.

<p>
<a href="https://component.jcedeno.us/samples/volta/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/volta/picture-dark.webp"><img width="49%" alt="Volta, the dashboard of an electric car" src="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/volta/picture-light.webp"></picture></a>
<a href="https://component.jcedeno.us/samples/forge/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/forge/picture-dark.webp"><img width="49%" alt="Forge, weight training with a bar you load by hand" src="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/forge/picture-light.webp"></picture></a>
<a href="https://component.jcedeno.us/samples/cumulus/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/cumulus/picture-dark.webp"><img width="49%" alt="Cumulus, a weather window over a town" src="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/cumulus/picture-light.webp"></picture></a>
<a href="https://component.jcedeno.us/samples/gavel/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/gavel/picture-dark.webp"><img width="49%" alt="Gavel, an auction with eight rivals" src="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/gavel/picture-light.webp"></picture></a>
<a href="https://component.jcedeno.us/samples/nocturne/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/nocturne/picture-dark.webp"><img width="49%" alt="Nocturne, a cinema at home" src="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/nocturne/picture-light.webp"></picture></a>
<a href="https://component.jcedeno.us/samples/apogee/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/apogee/picture-dark.webp"><img width="49%" alt="Apogee, launch control for small rockets" src="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/apogee/picture-light.webp"></picture></a>
<a href="https://component.jcedeno.us/samples/embers/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/embers/picture-dark.webp"><img width="49%" alt="Embers, a card game round one coal" src="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/embers/picture-light.webp"></picture></a>
<a href="https://component.jcedeno.us/samples/contango/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/contango/picture-dark.webp"><img width="49%" alt="Contango, a desk for trading what doesn't exist" src="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/contango/picture-light.webp"></picture></a>
<a href="https://component.jcedeno.us/samples/studio/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/studio/picture-dark.webp"><img width="49%" alt="Sixteen, a drum machine with sixteen steps and a mixing desk" src="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/studio/picture-light.webp"></picture></a>
<a href="https://component.jcedeno.us/samples/shop/"><picture><source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/shop/picture-dark.webp"><img width="49%" alt="Candil, a shop where a lamp is built and lit by its cord" src="https://raw.githubusercontent.com/InfinityZ25/bisel/HEAD/site/samples/shop/picture-light.webp"></picture></a>
</p>

## The style

[STYLE.md](https://github.com/InfinityZ25/bisel/blob/HEAD/STYLE.md) is the rule book: five depths, one set of corners, seven sizes of type, and when something may move. `npm run check:style` fails when a component breaks a rule a script can see.

## Themes

[Make one on the site](https://component.jcedeno.us/themes/): drag the main colour, choose which rule of the wheel gives the other two, shuffle with what you like locked. Then take its code or its CSS.

```tsx
import { themeStyle } from "@bisel/react";

<html style={themeStyle("46Z0T-0H259-51T2X")}>
```

Or set the knobs yourself, on the page or on any element with the class `bisel-theme`:

```css
:root {
  --bisel-hue: 155;
  --bisel-highlight-turn: 180;
  --bisel-paper-hue: 155;
  --bisel-tint: 2.5;
  --bisel-radius-control: 10px;
}
```

[Theming](https://component.jcedeno.us/docs/theming/) has all of them, and turns a brand colour into numbers.

## Working on it

```sh
npm install
npm run dev          # the site, at localhost:4173/bisel/
npm run check        # types, style rules and unit tests
npm run build:site && npm run e2e   # the built site in Chromium, WebKit and Firefox
npm run build && npm run bench      # what each component costs to draw
npm run bench:moves                 # and what each frame costs while it's used
npm run bench:pages                 # the same for the built site's pages, in Safari's engine
```

Components are in `src/components`, their examples in `site/demos`. The props tables on the site come from the types and their comments. [How a release is made](https://github.com/InfinityZ25/bisel/blob/HEAD/docs/releasing.md) is written down too.

## Licence

[MIT](https://github.com/InfinityZ25/bisel/blob/HEAD/LICENSE). The icons are [Lucide](https://lucide.dev)'s, and what else comes from others is in [THIRD-PARTY.md](https://github.com/InfinityZ25/bisel/blob/HEAD/THIRD-PARTY.md).

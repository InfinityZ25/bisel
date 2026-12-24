# Bisel

Tactile React components with a machined edge. **[See them all →](https://infinityz25.github.io/bisel/)**

<a href="https://infinityz25.github.io/bisel/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/home-dark.png">
    <img alt="The Bisel site: a title, two buttons and a few of the components" src="docs/home-light.png">
  </picture>
</a>

Bisel is Spanish for bevel, the small cut along an edge that catches the light. Every control here has one, so what can be pressed looks like it.

- **63 pages of components**, from a button to a board you can drag cards across, charts, a colour picker, a lightbox and the frame of an app.
- **Everything moves the way things do.** What you hold stays under your hand and keeps its speed when you let go. Selections slide, figures roll, lists close up, and any of it can be turned round half-way. From the keyboard, nothing makes you wait.
- **The browser does the hard parts.** Dialogs are `<dialog>`, menus use the popover API, and colours use `light-dark()`. There are no dependencies besides React.
- **Quick, and it stays that way.** A button is 2.6 kB with all it needs, half of what you can import is under 1.2, and a thousand buttons draw in 11 milliseconds on a laptop. Every change is stopped if a component starts to weigh more or draw more. [What things cost →](https://infinityz25.github.io/bisel/docs/speed/)
- **Works from the keyboard and under a finger.** Every page of the site passes axe in light and dark, controls grow to 44 pixels on touch, and dialogs become sheets you can drag away.
- **A theme is one colour and some angles.** Pick a colour and turn the wheel for the rest: change the colour and everything stays in proportion. Paper, edges, corners and letters have settings too, words stay readable whatever you choose, and the whole theme fits in a code of fifteen characters. [Make one →](https://infinityz25.github.io/bisel/themes/)
- **English and Spanish**, with dates and amounts written and read as each reader expects.

## Install

```sh
echo "allow-remote=root" >> .npmrc
npm install https://github.com/InfinityZ25/bisel/releases/download/v0.5.0/bisel-0.5.0.tgz
```

The package comes from the GitHub release, not the npm registry. npm 12 only installs from an address when the project allows it, which is what the first line does. pnpm doesn't need it.

Bisel needs React 19. With Tailwind CSS 4, add this to your stylesheet:

```css
@import "tailwindcss";
@import "bisel/tailwind.css";
```

Without Tailwind, import the compiled styles where your app starts:

```tsx
import "bisel/styles.css";
import { Button, Toaster, toast } from "bisel";

export function App() {
  return (
    <>
      <Button variant="primary" onClick={() => toast.good("It works")}>Press me</Button>
      <Toaster />
    </>
  );
}
```

[Getting started](https://infinityz25.github.io/bisel/docs/start/) covers your router, languages, and light and dark. It runs in Chrome and Edge 125, Safari 18 and Firefox 129, or later.

## Whole sites

[Seven samples](https://infinityz25.github.io/bisel/samples/), each a small finished site made only of these components: a joinery workshop, a drum machine you can hear, a lamp shop, a smart home, a bank, train tickets and a shared inbox. Same parts, another theme.

<p>
<a href="https://infinityz25.github.io/bisel/samples/studio/"><picture><source media="(prefers-color-scheme: dark)" srcset="site/samples/studio/picture-dark.webp"><img width="49%" alt="Sixteen, a drum machine with sixteen steps and a mixing desk" src="site/samples/studio/picture-light.webp"></picture></a>
<a href="https://infinityz25.github.io/bisel/samples/shop/"><picture><source media="(prefers-color-scheme: dark)" srcset="site/samples/shop/picture-dark.webp"><img width="49%" alt="Candil, a shop where a lamp is built and lit by its cord" src="site/samples/shop/picture-light.webp"></picture></a>
<a href="https://infinityz25.github.io/bisel/samples/home/"><picture><source media="(prefers-color-scheme: dark)" srcset="site/samples/home/picture-dark.webp"><img width="49%" alt="Nido, a flat seen from above with its lamps, blinds and heating" src="site/samples/home/picture-light.webp"></picture></a>
<a href="https://infinityz25.github.io/bisel/samples/money/"><picture><source media="(prefers-color-scheme: dark)" srcset="site/samples/money/picture-dark.webp"><img width="49%" alt="Tern, a bank with a balance, a card and pots" src="site/samples/money/picture-light.webp"></picture></a>
<a href="https://infinityz25.github.io/bisel/samples/trains/"><picture><source media="(prefers-color-scheme: dark)" srcset="site/samples/trains/picture-dark.webp"><img width="49%" alt="Meridian, train tickets with a map of the line" src="site/samples/trains/picture-light.webp"></picture></a>
<a href="https://infinityz25.github.io/bisel/samples/inbox/"><picture><source media="(prefers-color-scheme: dark)" srcset="site/samples/inbox/picture-dark.webp"><img width="49%" alt="Postroom, an inbox three people share" src="site/samples/inbox/picture-light.webp"></picture></a>
</p>

## The style

[STYLE.md](STYLE.md) is the rule book: five depths, one set of corners, seven sizes of type, and when something may move. `npm run check:style` fails when a component breaks a rule a script can see.

## Themes

[Make one on the site](https://infinityz25.github.io/bisel/themes/): drag the main colour, choose which rule of the wheel gives the other two, shuffle with what you like locked. Then take its code or its CSS.

```tsx
import { themeStyle } from "bisel";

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

[Theming](https://infinityz25.github.io/bisel/docs/theming/) has all of them, and turns a brand colour into numbers.

## Working on it

```sh
npm install
npm run dev          # the site, at localhost:4173/bisel/
npm run check        # types, style rules and unit tests
npm run build:site && npm run e2e   # the built site in Chromium and WebKit
npm run build && npm run bench      # what each component costs to draw
```

Components are in `src/components`, their examples in `site/demos`. The props tables on the site come from the types and their comments. To release, change the version in `package.json` and the install address here and in `site/snippets/install.sh`, then push a tag like `v0.5.0`.

## Licence

[MIT](LICENSE). The icons are [Lucide](https://lucide.dev)'s: [THIRD-PARTY.md](THIRD-PARTY.md).

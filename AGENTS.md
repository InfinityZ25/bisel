# Working on Bisel

For whoever changes this repository, person or agent. [STYLE.md](STYLE.md) says what things look like and why. This says how the work is done and what has to hold when it's finished. When the two disagree, STYLE.md wins and this file is wrong.

## What it's for

**A page should feel like a thing, not a picture of one.** It's lit from somewhere. What's on it is made of something, stands at some height, throws a shadow and answers when it's touched. Most of the web is flat; this isn't, and that's the whole point.

It has a quiet end and a loud end, and both are Bisel:

- **Quiet is what you get.** Install it, change nothing, and it's a calm set of components for work. Nothing glows, shakes or makes a sound.
- **Loud is a decision.** Glass, glow, long shadows, a lamp that follows the hand, a screen that shakes when something lands, sound. Each is a knob, a component or one call, and each can be had without the others.

**The quiet end is home.** Calm neutral surfaces, one accent, wells that hold cards, controls with a cut edge that catches the light, Geist, tidy spacing. Whatever is louder starts from there and is still recognisably from there: the same edge, the same corners, the same type, with more light on them. Shown next to the front page it should read as Bisel turned up, never as another library.

Loud isn't messy. Bold means *one* thing on the screen is unforgettable and everything round it holds still. If everything glows, nothing does.

## The five questions

Before anything goes on a screen:

1. **Where's the light?** One light for the whole page. Shadows fall away from it, edges facing it are bright.
2. **What's it made of?** Solid, frosted, glass, metal, paper. The material decides how it looks when it moves.
3. **How high is it?** Higher is a longer, softer shadow, and more blur behind it. Never two answers for the same height.
4. **What happens when it's touched?** At once, under the finger, in proportion. Heavy things move little and sound low.
5. **What does it cost?** See below. An effect that drops frames isn't bold, it's broken.

## Effects

`sound`, `shake`, `shakeScreen`, `shine`, `glowScreen`, `burst`, `ripple`, `touch` and `underLamp` are plain functions. Any app can call them from any handler.

- **They're answers.** Something happened, and this is how it felt. Never decoration on a timer, never to get attention.
- **In proportion.** A tap ticks. Saving glows. A rocket leaving shakes the screen. If a screen shakes more than a few times an hour of use, it's the wrong effect. Games are the exception.
- **Whoever uses the app decides how much**, with `setFeel`. Sound starts at 0 and only a person turns it on. Every effect asks `feelOf` first.
- **Never the only answer.** With everything at 0 the app is complete: the words, the colours and the state say it all.
- **Never a flash.** No more than three changes of brightness in a second over a large part of the screen, and no saturated red filling it. This one is about seizures and has no exceptions.
- With reduced motion there's no shaking and nothing flies. Light and sound stay.
- **From the keyboard** things still sound and glow, and still don't move out of the way.

## What it costs

An effect may only do these while it runs:

- Move or fade something that's already drawn: `transform`, `opacity`, and on a small area `filter`. Not `box-shadow`, `background-position`, `width` or a custom property that others inherit. A glow is a blurred layer that fades, not a shadow that grows.
- Draw on one canvas, shared by all, that's removed when nothing's flying.
- Run one frame loop for the page, not one each. It stops when there's nothing to do, when the tab is hidden, and for whatever is out of view.

And they hold to this:

- An idle page does nothing: no frame loop, no timers under a second, no layout.
- A frame is 8.3 ms, for screens that show 120 a second. Under 4 of them are script, with the processor slowed four times and everything on.
- `backdrop-filter` on at most three surfaces at once on a phone, and never on something the size of the screen that has something moving behind it.
- What stays while the page scrolls holds one element, and that's `layered`. Safari draws anything sticky or fixed again in every frame, with all there is in it, unless that has a layer of its own.
- Whoever doesn't import it doesn't download it. No component brings the sound or the canvas along: the app passes a handler, or mounts `Soundscape`.
- The same goes for styles. `styles.css` is on every page, so it only has what everyday components need. The rest is in `loud.css` and `charts.css`, and a component's own rules go in one of the three. Which component needs which is read from its classes by `scripts/needs.ts`, never written down. A utility only those components say goes with them by itself.

`npm run check:size`, `npm run bench:counts`, `npm run bench:threads` and `npm run bench:moves` hold the line, and `npm run bench:pages` in Safari's engine: what's quick in one can stall in the other. A limit goes up only for something worth more than it weighs, and the commit says what.

## Every screen, every hand

- 320 pixels wide to 2560, a phone lying down, a tablet, a laptop with 640 pixels of height left. Nothing scrolls sideways that isn't meant to.
- `env(safe-area-inset-*)` for whatever touches an edge, `dvh` for whatever fills the screen.
- Everything a hover shows, a tap or the focus shows too. Everything a drag does, a key or a button does too. 44 pixels under a finger.
- Light and dark, both designed. Forced colours, more contrast, less transparency, less motion: each still makes sense.
- Chrome and Edge 125, Safari 18, Firefox 129. What only one browser has is an addition to something that's already good without it.
- An `@starting-style` rule goes after the rule it starts from. Of two that weigh the same, Firefox goes by the last.
- Text on glass passes 4.5:1 over the worst thing that could be behind it. If it can't, the glass isn't clear enough to have words on it.

## Where things are

| | |
| --- | --- |
| `src/components` | One file for each family. Exported from `src/index.ts` |
| `src/lib` | What they share. `spring`, `press`, `floating`, `size`, `lamp`, `feel`, `sound`… |
| `src/styles` | `tokens.css` has every value, `theme.css` the utilities, `components/*.css` what classes can't say. `components.css`, `loud.css` and `charts.css` gather them into what's published |
| `site/demos` | One page for each family: every exported function in it is an example, its comment is the caption |
| `site/samples` | Whole small apps, each its own world. Nothing in `src` knows about them |
| `site/pages` | The guides |
| `e2e`, `tests` | Browser and unit tests |
| `scripts` | The build, and the checks |

## Adding a component

1. Read "Building a new component" in STYLE.md, and two components near yours.
2. Look for what's there first: `createSpring`, `followPress`, `onSize`, `Glide`, `useFloating`, `Ticker`, `morph`. A second way of doing something is a bug.
3. Write `src/components/<name>.tsx`, its rules in `src/styles/components/<name>.css`, its exports in `src/index.ts`, its words in both languages in `src/lib/say/`: `everyday.ts`, `loud.ts` or `charts.ts`, whichever stylesheet it needs.
4. Write `site/demos/<name>.tsx`, its entry in `site/catalog.ts` and its still in `site/parts/thumbs`. Then what an agent has to know of it: a note in `site/prompts/notes.ts`, what people would ask for in `site/prompts/wants.ts`, and an example in `site/prompts/examples`. The prompts, the Markdown pages and the types' own examples are made of those, and a test says what's missing.
5. Write a browser test of what a person does with it: with a mouse, with the keyboard, and what it says to a screen reader.
6. Look at it. In light and dark, at 390 and 1280, at rest and in the middle of moving. Then make it better, and look again.

## Commands

| | |
| --- | --- |
| `npm run dev` | The site at localhost:4173/bisel/ |
| `npm run check` | Types, the style rules and the unit tests |
| `npm run build && npm run check:size` | The package, and what it weighs |
| `npm run build:site && npm run e2e` | The site as it's published, and the browser tests on it. `BISEL_STRICT=1` on the build also stops at classes that fight |
| `npm run bench` | Time. `bench:moves` for frames, `bench:counts` for elements and layouts, `bench:threads` for the animations the page has to move itself, `bench:load` for how the built site arrives on a slow phone, `bench:pages` for whole pages in Safari's engine |

## Words

British spelling. Plain, short, and to someone. Say what a thing does, not how good it is. A comment says why, never what. No emoji in the interface: icons are Lucide's.

Everything on the site is invented: people, companies, places and figures. Nothing from a real one, ever, not even a name.

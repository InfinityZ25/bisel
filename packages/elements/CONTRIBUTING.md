# How the elements are made

Every component of Bisel is an element here, and none of them is written twice. `<bisel-button>` is the React component `Button`, compiled as it's published, run on [Preact](https://preactjs.com) and drawn into the page by one host that's the same for all of them. When a component changes in `../../src`, its element changes with it.

So most work on an element isn't done here. A button that looks wrong is mended in Bisel. What's done here is what stands between a component and a page: attributes, children, events, forms, styles.

[AGENTS.md](../../AGENTS.md) and [STYLE.md](../../STYLE.md) count here as well.

## Begin

```sh
npm ci && npm run build         # in the root of the repository: this package reads its dist/
cd packages/elements
npm ci
npm run build                   # dist/
npm run check                   # types, whether meta.json is what Bisel's types say, and unit tests
npx playwright install chromium --only-shell
npm test                        # the browser tests, in Chromium
npm run check:types             # checks the public types with each framework and the browser
npm run check:size
npm run check:package
```

The build reads the root's compiled files. Until the components release their own observers, abort reasons and animations on removal, `componentCode` in `scripts/build.mjs` does that for this bundle. The last test in `tests/lab.spec.ts` checks that nothing holds on to a detached element.

`npm run check:types` installs the framework checkers in a temporary folder. For one framework, run for example `npm run check:types -- vue`.

`node scripts/serve.mjs` serves the folder. Then `/tests/pages/plain.html` has a bit of everything, and `/tests/pages/lab.html` is empty, for trying things in the console.

## Where things are

| | |
| --- | --- |
| `src/host.ts` | The element. It comes and goes, reads its attributes, and draws |
| `src/children.ts` | Its children: where they are, and who's told what about them. `<bisel-part>` |
| `src/attributes.ts` | What an attribute says, which stay on the element, and which are taken off it |
| `src/events.ts` | What an element says, and values that go both ways |
| `src/forms.ts` | The native control in it: its value, its label, and what the element lends from it |
| `src/drawable.ts` | Elements of the page's inside the data a component is given |
| `src/context.ts` | Where Preact draws, and how a context gets from one element to those in it |
| `src/life.ts` | When: drawn together, not too early, and gone only when it's really gone |
| `src/define.ts` | Makes a class of a component. Its properties |
| `src/react.ts`, `src/react-dom.ts` | What a component finds when it asks for React |
| `src/meta.json` | What each component takes. Made from Bisel's types by `npm run meta`, never by hand |
| `src/overrides.ts` | What the types can't say. By hand, and as few as can be |
| `src/elements.css` | How an element stands in a page, and the room it keeps before it's drawn |
| `src/toast.ts` | `toast()` for a page. The other functions are Bisel's own |
| `src/server*`, `integrations` | Drawing on a server |
| `src/types`, `scripts/types*` | What editors and compilers are told |
| `scripts/build.mjs`, `css.mjs`, `meta.mjs` | The build |
| `scripts/parity*`, `e2e.mjs` | Holds the elements up against React |

## How one is drawn

1. **It's defined.** `dist/elements/button.js` calls `define(Button, {…})` with what `meta.json` knows of it.
2. **It arrives on the page.** If the page is still being read it waits until all of it is there. If it's inside another element of ours, that one goes first.
3. **It takes its attributes in.** Those of the component become props, by their kind. The rest are for the native element. A `role`, a `title` and anything that begins with `aria-` are taken off the element, or they'd be said twice.
4. **It takes its children in.** All of them go together into one `<bisel-slot>`, wherever the component puts `{children}`.
5. **Preact draws the component** into the element. The element itself has no box: `display: contents`.
6. **From then on** a changed attribute, property or child asks for it to be drawn again, once, before the browser paints.

### The children

This is where custom elements without a shadow go wrong, so it has rules.

- **They stay together and in order.** Vue, Svelte, Solid, Lit and React each remember a child's parent, or its neighbour, and put the next one before it. Nothing of theirs is ever sorted into several places. That's why a footer is `<bisel-part slot="footer">`: the part stays where it was written, and what's in it moves.
- **Whoever changes them is taken to them.** `append`, `insertBefore`, `firstChild`, `children`, `textContent` and `innerHTML` of an element are about its children, wherever they are.
- **Whoever only looks is told the truth.** `childNodes`, `querySelector`, `outerHTML` and the attributes say what's drawn. axe goes by those, and it has to find the button.
- **Words are given as words.** `Button` rolls from "Save" to "Saved" because it's handed a string. Anything else is a slot.

### Values

A value the page gives is the page's to hold, and the element holds it for the page: `checked-change` is heard once `element.checked` is already the new one. `preventDefault()` puts the old one back. A component that leaves its value to the browser (`Input`, `Switch`, `Select`) has it in the native control and nowhere else.

### Preact

It's in the package, and not one of its dependencies. The host changes how it behaves in five places, all in `react.ts` and `life.ts`, and an app that uses Preact for something else mustn't find that out. It also means a page can load one file and have everything. It costs an app with Preact of its own about 6 kB.

`react.ts` reads `vnode.__e`, which is what a published Preact calls the element it drew. When Preact goes up a version, run `npm test` and `npm run e2e -- gauges typing`: a lever's gate and a code's boxes count on it.

## When a component changes

| What changed | What to do |
| --- | --- |
| How it looks or moves | Nothing. Build and look |
| A prop, an event, a new component | `npm run meta`, and read what changed in `meta.json`. Its kind has to be right: `node` for something to draw, `data+nodes` for data with such things in it, `draw` for a function that says what to draw |
| It asks whether there's a handler (`onRemove && …`) | `meta.json` has it under `asks`. The element only passes it when someone listens |
| It counts its children, or puts something round each | It's given one slot, so it counts one. Either say `apart` in `overrides.ts`, and each child is a `<bisel-part>`, or `takes`, and each is an element that says how a piece is, or count for it, as `StatGrid` does |
| It walks the document (`parentElement`, `children`, `firstElementChild`) | There may be a `<bisel-slot>` and an element in between. `controlIn` in Bisel's `floating.ts` is how to look down, and `closest` how to look up |
| Its styles have `>`, `:first-child` or `:last-child` | `scripts/css.mjs` adds the selector that sees past the elements. A component that goes right inside another and is found by a class is in its `ROOTS` |
| It has a ref of its own | It has to take the caller's too: `useMergedRefs`. A test in the root checks it |
| It's a common one, or its size changed | `src/elements.css` keeps its room before it's drawn. `tests/pages/early.html` is where that's tested |
| It goes on a page most have | A limit in `scripts/check-size.mjs` |

Then:

```sh
npm run parity -- dock          # every example of it, with React and with elements, compared
npm run e2e -- dock             # Bisel's own browser tests of it, on elements
```

Without a name after it, each does all of them: some minutes for the first and a quarter of an hour for the second. Both need the root's packages installed. What's known not to pass is in `scripts/parity/known.json`, with the reason.

## Safari and Firefox

If their engines don't start on your machine, they do in Playwright's own container. With the repository's folder in it, from `packages/elements`:

```sh
podman run --rm --network host --ipc=host -v "$PWD/../..":/bisel -w /bisel/packages/elements \
  mcr.microsoft.com/playwright:v1.66.1-noble npx playwright test
```

The version in the image's name has to be the one in `package-lock.json`.

## What can't be helped

- **An element has no box.** `space-y-4` and `divide-y` on what's round it do nothing, and an `IntersectionObserver` never sees it. Use `gap`, and observe `element.control`. Asked where it is, an element answers for what's drawn in it.
- **Svelte bypasses the element's `firstChild` getter** when it walks a server's page. The Vite integration directs those reads back to the element. When Svelte changes, check `tests/hydrate.spec.ts` and the SvelteKit example in development and production. Without the plugin, register the elements after hydration on a page that hasn't been drawn by Bisel.
- **An object written as an attribute is lost.** A framework that draws before the elements are defined doesn't know there's a property, and writes `[object Object]`. The element says so in the console.
- **`slot="footer"` on an element of your own does nothing.** It's `<bisel-part slot="footer">` round it. `children.ts` says why.

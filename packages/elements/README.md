# @bisel/elements

[Bisel](https://component.jcedeno.us/) as 194 custom elements. They draw native controls in the light DOM. The package includes its own copy of Preact, so a plain page needs no framework.

```sh
npm install @bisel/elements
```

## A page without a bundler

Copy `dist/styles.css` and `dist/bisel-elements.js` from the installed package to a public folder such as `/bisel/`. Serve the page over HTTP. The single module defines every element.

```html
<!doctype html>
<html lang="en">
  <meta charset="utf-8">
  <title>Quotes</title>
  <link rel="stylesheet" href="/bisel/styles.css">
  <script type="module" src="/bisel/bisel-elements.js"></script>

  <bisel-switch label="Only mine"></bisel-switch>
  <output>All quotes</output>
  <script type="module">
    const summary = document.querySelector("output")
    document.querySelector("bisel-switch").addEventListener("checked-change", event => {
      summary.value = event.detail ? "My quotes" : "All quotes"
    })
  </script>
</html>
```

## With a bundler

Import each tag you use before mounting the app, including any nested tags. Every element brings `bisel-part` with it.

```js
import "@bisel/elements/styles.css"
import "@bisel/elements/card.js"
import "@bisel/elements/button.js"
import "@bisel/elements/switch.js"
```

To register the whole set, use `import "@bisel/elements"` in place of the individual JavaScript imports. Load one copy per page. The standalone module already includes the whole set and the functions.

- Add `@bisel/elements/charts.css` for charts and `@bisel/elements/loud.css` for the louder components. With Tailwind CSS 4, import `@bisel/elements/tailwind.css` after `tailwindcss` in place of `styles.css`.
- Import helpers by name, as in `import { toast } from "@bisel/elements/functions.js"`. For messages, import `@bisel/elements/toaster.js` and put one `<bisel-toaster></bisel-toaster>` on the page.
- With Vite, add the default export of `@bisel/elements/vite` to `plugins` as `bisel()` and import `"virtual:bisel-elements"` in your entry file. It scans the project for tag names. For tags made up at runtime, give the complete list, such as `bisel({ elements: ["card", "button"] })`.

## Attributes, properties and events

Three React props rely on React values and are omitted from the custom elements. They are `wrap` on `bisel-tab-bar`, `link` on `bisel-provider` and `form` on `bisel-panel`.

Write a name like `maxHeight` as `max-height` in HTML. A flag such as `loading` is on when present, and `loading="false"` turns it off. Use closing tags in HTML.

```html
<bisel-card title="Quotes">
  <p>Two quotes are ready.</p>
  <bisel-part slot="footer">
    <bisel-button variant="primary">Send both</bisel-button>
  </bisel-part>
</bisel-card>
```

Use `bisel-part` for a named place. A bare `slot="footer"` on the button stays where it was written. For a table cell, the name is `cell:columnId:rowId`.

Give arrays and objects as properties, or as JSON in attributes. Functions go in properties. Register the element first so a framework knows to pass the actual value.

```js
import "@bisel/elements/table.js"

const table = document.createElement("bisel-table")
table.label = "Quotes"
table.columns = [{ id: "job", header: "Job" }]
table.rows = [{ id: "q1", job: "Alder shelf" }]
document.body.append(table)
await table.drawn
```

- Listen on the element itself. Bisel events such as `checked-change` and `value-change` don't bubble. Read the new value from `event.detail`. Call `event.preventDefault()` to reject a change. Native events such as `click` and `input` still bubble.
- A field uses the native control in the form. Give it a `name` and a label. Read `element.value` or `element.checked` and use the usual form methods.
- `await element.drawn` waits for pending updates. `element.control` gives you what's drawn. The host uses `display: contents`, so observe the control for size or visibility. A dialog also has `show()` and `close()`.

## Vue 3.5

Give Vue's compiler the element names and two-way bindings in `vite.config.js`.

```js
import { defineConfig } from "vite"
import vue from "@vitejs/plugin-vue"
import { bisel } from "@bisel/elements/vue"

export default defineConfig({
  plugins: [vue({ template: { compilerOptions: bisel } })]
})
```

```vue
<script setup lang="ts">
import { ref } from "vue"
import "@bisel/elements/vue"
import "@bisel/elements/styles.css"
import "@bisel/elements/switch.js"

const mine = ref(false)
</script>

<template>
  <bisel-switch label="Only mine" v-model="mine" />
  <output>{{ mine ? "My quotes" : "All quotes" }}</output>
</template>
```

You can also write `:checked="mine" @checked-change="mine = $event.detail"`. For templates compiled in the browser, call `Object.assign(app.config.compilerOptions, bisel)` before mounting.

## Svelte 5

For a client-rendered app, import the elements before mounting. For TypeScript, add `import "@bisel/elements/svelte"` to `src/app.d.ts`.

```svelte
<script>
  import "@bisel/elements/styles.css"
  import "@bisel/elements/switch.js"
  let mine = $state(false)
</script>

<bisel-switch label="Only mine" checked={mine}
  onchecked-change={event => mine = event.detail}></bisel-switch>
<output>{mine ? "My quotes" : "All quotes"}</output>
```

For SvelteKit, use the two hooks below and import the stylesheet in your layout. The Vite plugin registers the elements and helps Svelte find the original children during hydration. The server hook draws the HTML before it leaves the server. This setup was tested with Vite 8 and Svelte 5.63.

```js
// vite.config.js
import { sveltekit } from "@sveltejs/kit/vite"
import bisel from "@bisel/elements/vite"

export default { plugins: [sveltekit(), bisel()] }
```

```js
// src/hooks.server.js
export { handle } from "@bisel/elements/sveltekit"
```

If Svelte warns about a click handler on a Bisel button, `@bisel/elements/svelte` exports a `warningFilter` for `compilerOptions` in `svelte.config.js`.

## Other frameworks and editors

| App | What to add |
| --- | --- |
| Angular | Import the element scripts and add `bisel` from `@bisel/elements/angular` to the component's `imports`. For forms, also add `biselForms` from `@bisel/elements/angular/forms`. Use `[(checked)]` or `[(value)]`. |
| Astro | Add the default export from `@bisel/elements/astro` as `bisel()` in `integrations`. Import the same path in `src/env.d.ts` for template types. |
| Nuxt | Add `"@bisel/elements/nuxt"` to `modules`. The module sets up Vue, the base stylesheet, element imports and server rendering. |
| React 19, Preact, Solid | Alongside the element scripts, import `@bisel/elements/react`, `@bisel/elements/preact`, `@bisel/elements/solid` (Solid 2) or `@bisel/elements/solid-1` for JSX types. |

TypeScript knows the tag names, properties, events and methods of imported elements. For HTML completion in VS Code, set `"html.customData": ["./node_modules/@bisel/elements/dist/html-data.json"]`.

## Rendering HTML on a server

```js
import { draw } from "@bisel/elements/server"

const html = draw('<bisel-button variant="primary">Save</bisel-button>')
```

Pass trusted HTML, with user content escaped. Include the styles and element scripts on the page for appearance and interaction. `draw` leaves elements it can't draw for the browser. For streaming, use `drawing()`, `drawStream()` or `drawResponse(response)`. Express can use `app.use(bisel())` from `@bisel/elements/express` before its routes. Eleventy can use `config.addPlugin(bisel)` from `@bisel/elements/eleventy`.

A streamed `<label for="who">` waits for the element with `id="who"` so it can point to the right control before JavaScript loads. If the target is missing, the rest of the page waits until the stream ends. Keep labels near their controls.

For a static site, the installed command draws the HTML files **in place**. Run it on your build output.

```sh
npx bisel-elements draw dist
npx bisel-elements draw dist --check
```

`--check` writes nothing and exits with status 1 if a page would change. Use `-` for standard input.

[How to build and test the package](https://github.com/InfinityZ25/bisel/blob/HEAD/packages/elements/CONTRIBUTING.md) · MIT

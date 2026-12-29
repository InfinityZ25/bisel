# Bisel as custom elements: derived from React, on Preact, in the light DOM

Every component Bisel exports (194) is a `<bisel-…>` element, made from the
compiled React component by one generic host. `bisel-dist/` is a copy of the
repository's `dist/` as it was when this was made.

## Run it

    npm install
    node scripts/meta.mjs            # src/meta.json, from Bisel's TypeScript types (BISEL=<repo>)
    node scripts/build.mjs           # out/{button,seven,tests,all}.js
    node scripts/css.mjs             # out/{styles,loud,charts}.css
    node scripts/apps.mjs            # the pages in Vue, Svelte, Lit, Solid and React
    npx playwright test --project=chromium

    node scripts/bench.mjs           # sizes, and a thousand buttons
    node scripts/prerender.mjs       # what's there before the script is, and drawn by a server
    node scripts/hydrate.mjs         # Vue's and Svelte's server rendering

    node scripts/parity-css.mjs && node scripts/parity-build.mjs
    node scripts/parity.mjs [names]  # every example of the site, React against elements, by pixels and by aria
    scripts/e2e.sh elements menu…    # Bisel's own browser tests on component pages made of elements
    scripts/e2e.sh react menu…
    node scripts/e2e-compare.mjs 1

    PORT=24731 node scripts/serve.mjs   # then /pages/plain.html, vue.html, svelte.html

## What's what

| | |
| --- | --- |
| `src/host.js` | The host: all of the mechanism. Knows no component by name |
| `src/react.js`, `src/react-dom.js` | What the components get when they import React: Preact, with five differences put right |
| `src/meta.json` | Made from the types: props and their kinds, events, pairs that go both ways, handles |
| `src/overrides.js` | What the types can't say, by hand: 8 components |
| `scripts/css.mjs` | The stylesheets, with selectors that see past the elements in between |
| `scripts/build.mjs` | Bundles, and `PATCHES`: three small changes Bisel's own sources need |
| `src/server.js` | The same markup, drawn on a server |
| `src/react-host.js` | Bisel's React API on top of the elements, for the comparison |

## In a page

    <bisel-card title="Quotes">
      <p>Anything</p>
      <bisel-part slot="footer"><bisel-button>Save</bisel-button></bisel-part>
    </bisel-card>

- `bisel-part` is for whatever React takes as a prop to draw. `slot="footer"` on an element of your own does nothing, on purpose: see the notes on `Place` in `src/host.js`.
- `onCheckedChange` is the event `checked-change`, with the value in `detail`. `preventDefault()` keeps the old one.
- `renderItem` is a part for each, `slot="item:<id>"`; a table's cell is `slot="cell:<column>:<row>"`.
- `element.control` is the native control, `element.show()` and `close()` are a dialog's.

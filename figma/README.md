# Bisel for Figma

The plugin builds a design reference in a Figma Design file. It includes every family in the web catalogue, a library of editable components and four example apps. It needs no network access.

## Import the kit

1. Unzip the kit on a Mac or Windows PC. Keep `manifest.json` beside the `dist` folder.
2. Open a new, empty Design file in the Figma desktop app. Open the Figma menu and choose **Plugins → Development → Import plugin from manifest…**. Pick `manifest.json`.
3. Choose **Plugins → Development → Bisel**. Leave **On three pages** on for Starter, then press **Build it**. Keep the file open until the progress bar finishes.
4. Choose a section in the results to zoom straight to it. To try a smaller selection first, use **Only some**. The first build includes the shared variables, styles and icons.

The first import needs the desktop app. Once the file exists, open it in the browser with the same account. The plugin uses Geist when available and falls back to Inter.

## Preview it without Figma

Open `dist/Bisel.html` from the kit in a browser. Choose any app or family from the list. **Actual size** lets you pan across an example on a small screen. The preview works offline apart from links to the website. It shows captures of the designs. Use the plugin to edit them.

## Find your way around

| Page | What to try |
| --- | --- |
| Start here | Open Depth and edge to see what makes a control look raised. Inspect the swatches, spacing, type, motion curves and Lucide icons. |
| Components | Find the group you need, then its section. **Editable** families have main components in Assets, properties, an anatomy drawing, measurements, interaction notes and guidance for developers. **Reference** families have browser captures, measured dimensions, colour roles, usage notes and links to the working examples. |
| Examples | Change a reminder on the ferry pass, correct the checkout postcode, adjust the selected sound in the recording or move a job along a workshop bench. Each screen comes in light and dark. |

The 15 editable families are Avatar, Badge, Button, Card, Checkbox, Input, Keyboard key, Meter, Progress, Radio group, Segmented, Slider, Stat, Switch and Tabs. The other 92 families use static light and dark captures. Their labels, measurements and swatches are editable. Sizes describe the displayed examples at their original CSS scale, including content that changes width with its text.

On Starter, light instances use the main components and the dark examples use editable layers bound to a separate dark collection. With multiple modes available, change the colour mode on a frame to switch its instances. On plans that allow more pages, turning off **On three pages** requests one page per section.

## Keep your work

Copy an example **outside the generated sections** before making it your own. The plugin updates its sections in place. Rebuilding can overwrite edits there. Keep the file with its existing plugin data so the next run can find the same components. If a run stops, open Bisel and build again.

## Build from the repository

Use Node 24. From the repository root run the following.

```sh
npm ci
cd figma
npm ci
npm run build
```

Import the manifest in this folder. For the simulator tests, install Chromium with `npx playwright install chromium` at the repository root, then run `npm run check` and `npm run smoke` in this folder. The smoke check runs the packaged plugin against a simulated Starter file. It checks every family and example, the page order and the plugin's report. The simulator has limits, especially around text layout and prototyping. Check the result in Figma before publishing it as a shared library.

To build the offline preview, run `npm run reference`. To refresh the browser references, run `npm run measure` and then `python3 scripts/gallery.py` with Pillow 10 or later. The [measurement guide](measure/README.md) describes the source captures. A family in `src/families` takes precedence over its captured reference on the next build.

## Turn a reference into an editable family

Start with the [keyboard key](https://github.com/InfinityZ25/bisel/blob/HEAD/figma/src/families/kbd.ts) for a single component or the [checkbox](https://github.com/InfinityZ25/bisel/blob/HEAD/figma/src/families/checkbox.ts) for an interactive one. Run the commands below from `figma` after installing the dependencies above.

1. Find the slug in `site/catalog.ts` at the repository root. Compare the light and dark captures in `gallery` with the web component. Check the dimensions, spacing and colours in `gallery/examples.json`. For details such as focus rings, follow the measurement guide.
2. Create `src/families/<slug>.ts`. The file name and the slug passed to `export default family({ slug, components, docs })` must match. The build discovers the file and replaces the reference in the plugin. Keep the captures for the offline guide.
3. Define each main component with `component({ name, says, draw })`. Check `src/promised.ts` for names and properties used by other families. Put the default value first in each variant list. For a text property such as `Label: words("Save", "The action.")`, pass `p.Label` to `text` in `draw` so the designer can change the label on an instance.
4. Use `row` and `column` for auto layout. Use `use("Button", { Label: "Save" })` to place an instance. Choose named fills, type styles and depths from `npm run family -- --list` so the same drawing works in both schemes. Define `states` for hover and press, and `presses` for changes such as switching on.
5. In `docs`, point each anatomy label at a named layer that appears in its drawing. Include measurements, a light and dark comparison, an example of a mistake and its correction, two scenes, keyboard behaviour, accessibility notes and code for each supported platform. Where a platform lacks a counterpart, explain what to use there.
6. Replace `kbd` below with the new slug. The first command draws the family twice on each simulated plan and checks for duplicate components or changed layers. Inspect the pictures in `results/<slug>`, including the Starter pictures ending in `.free.png`. Check long labels, focus outlines and the space between variants.

```sh
npm run family -- kbd --strict
npm run check
npm run smoke
```

Finally, import the rebuilt plugin into an empty Design file. Pick **Only some**, select the family and build it. Copy an instance outside the generated section, change its text, then build again. The override should survive and the main component should still be linked.

> **Decided by the owner, 29 December 2026. Read this first; it wins over what's below.**
>
> The owner has the **free Starter plan**, no paid seat. So:
>
> 1. **The plugin is the product.** The classic plugin (`figma/manifest.json` + `dist/code.js`), run in the desktop app, is the main route. It has to be flawless on Starter, and give more on a paid plan, for the designers who have one. `dist/parts` for MCP stays a by-product: small effort.
> 2. **Starter is a first-class layout, not a crippled one.** At most three pages: "Start here" (cover, how to use it, foundations), "Components" (every family as a Section, in the catalogue's order, laid out to be walked through) and "Examples" (whole screens). On a paid plan the same Sections go each to a page of their own. The page plan is data, so both come from the same families.
> 3. **Dark has to be seen on Starter too**, where a collection has one mode. Bind components to the semantic collection as usual, and for the dark side of the documentation and the examples have a way that keeps everything bound: for instance a second collection "Bisel dark" with the same names, and a `scheme` in the drawing context which picks which collection a node binds to, so a dark specimen is drawn (not an instance) with real dark variables. On a paid plan: one collection, two modes, and instances in a frame set to Dark.
> 4. **Probe, never assume**: try `addMode` and `createPage`, catch the refusal, and say in the plugin's window what was left out and why, kindly.
> 5. It should be fit to publish to the Figma Community later (free, any plan), so names, texts, cover (1920 × 1080) and icon (128 × 128) are ready for that.

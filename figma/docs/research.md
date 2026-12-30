# Getting Bisel into Figma

> **Decided by the owner, 29 December 2026. Read this first; it wins over what's below.**
>
> The owner has the **free Starter plan**, no paid seat. So:
>
> 1. **The plugin is the product.** The classic plugin (`figma/manifest.json` + `dist/code.js`), run in the desktop app, is the main route. It has to be flawless on Starter, and give more on a paid plan, for the designers who have one. `dist/parts` for MCP stays a by-product: small effort.
> 2. **Starter is a first-class layout, not a crippled one.** At most three pages: "Start here" (cover, how to use it, foundations), "Components" (every family as a Section, in the catalogue's order, laid out to be walked through) and "Examples" (whole screens). On a paid plan the same Sections go each to a page of their own. The page plan is data, so both come from the same families.
> 3. **Dark has to be seen on Starter too**, where a collection has one mode. Bind components to the semantic collection as usual, and for the dark side of the documentation and the examples have a way that keeps everything bound: for instance a second collection "Bisel dark" with the same names, and a `scheme` in the drawing context which picks which collection a node binds to, so a dark specimen is drawn (not an instance) with real dark variables. On a paid plan: one collection, two modes, and instances in a frame set to Dark.
> 4. **Probe, never assume**: try `addMode` and `createPage`, catch the refusal, and say in the plugin's window what was left out and why, kindly.
> 5. It should be fit to publish to the Figma Community later (free, any plan), so names, texts, cover (1920 × 1080) and icon (128 × 128) are ready for that.

What can write into a Figma file, what each way needs, and what that means for how our generator is built. Looked up on 29 December 2026, mostly in Figma's own pages.

Nobody here had a Figma account to try things on. So everything below was read, not run, and each part says where it comes from:

- **Documented**: Figma says so.
- **Reported**: someone else measured or saw it. Likely, but try it before leaning on it.
- **Untested**: it should work from what's documented, and nobody has shown that it does.

## In short

- **Build it as a plugin.** On a Mac or a Windows PC with Figma's desktop app, one press builds the whole file. It works on every plan, and there's no known limit on the size of the code.
- **From Linux alone, an agent can build it** through Figma's own MCP server, with the same code cut into pieces. That needs a paid or an Education plan.
- **Connect that MCP server first, whichever it is.** It says which plan and seat you have, and it lets the agent look at what was built and put it right.
- **Two modes, light and dark, need a paid or an Education plan.** So does publishing a library. The free plan has one mode, three pages in a file, and no libraries.

## What to do

### 1. Connect, and see which plan you have

On the Linux machine:

```sh
claude plugin install figma@claude-plugins-official
```

If you have more than one Claude Code profile, install it in the one the agent uses. Start Claude Code again, type `/plugin`, open Installed, choose `figma` and sign in. A browser page opens: press Allow access. Then ask:

> Use the Figma MCP server's whoami tool.

It answers with your email, your plans and your seat on each. If plugins are blocked, this adds the server without Figma's skills:

```sh
claude mcp add --scope user --transport http figma https://mcp.figma.com/mcp
```

Then type `/mcp`, choose `figma` and Authenticate.

### 2. Take the way that fits

| You have | Take |
| --- | --- |
| A Mac or a Windows PC for ten minutes, any plan | [The plugin, on the desktop app](#the-plugin-on-the-desktop-app) |
| Only Linux, and Professional, Education, Organization or Enterprise | [The MCP server](#the-mcp-server-from-linux) |
| Only Linux, and the free plan | [A plugin that lives in Figma](#a-plugin-that-lives-in-figma-from-linux). Untested |

### The plugin, on the desktop app

1. Build it on any machine, and copy the manifest and the files it names to the Mac.
2. Install Figma's desktop app and sign in with the same account.
3. Make a new design file.
4. Open the Figma menu, then Plugins, Development, and "Import new plugin from manifest…". Choose `figma/manifest.json`.
5. Run it from Plugins, Development. Keep that tab in front until it's done.
6. The file is in your account, so it opens in the browser on Linux too.

With the MCP server connected as well, the agent can then take pictures of each page and say what's off. On the free plan that's 20 looks a month.

### The MCP server, from Linux

1. The agent makes an empty file in your drafts.
2. It sends the pieces in order: variables, styles, icons, then one page at a time.
3. It looks at each page before it starts the next.
4. Open the file in the browser and look for yourself.

The file starts as a draft on purpose. With a Dev seat, drafts are the only place an agent may write. With a Full seat it may write anywhere you can edit.

### Then, to share it as a library

1. Move the file out of Drafts into a folder. A draft can't be published.
2. Open Assets, then the Libraries icon, and press Publish next to this file.

Nothing outside Figma can press that button for you.

## Every way to write into a design file

| Way | Linux | Plan and seat | What it can't do | Known from |
| --- | --- | --- | --- | --- |
| MCP server, `use_figma` | Yes | Professional, Education, Organization, Enterprise. Full seat, or Dev seat in drafts | 50,000 characters of code in a call, one page in a call | Documented. The 50,000 is reported |
| Plugin from a manifest, in development | No: macOS and Windows only | Any | Someone has to press Run | Documented |
| Plugin that lives in Figma, made through MCP | Yes, in the browser | Any, by the help pages | One `code.ts` and one `ui.html`, no other files | Documented, but not with code of our size |
| Plugin published to the Community | Yes, in the browser | Any | Figma reviews the first version | Documented |
| Private plugin of an organization | Yes, in the browser | Organization, Enterprise | An admin may have to allow it | Documented |
| MCP server, `generate_figma_design` and `html_to_figma` | Yes | Edit access to the file | Plain layers. No components and no variables of ours | Documented |
| Variables, by dropping a JSON file on them | Yes, in the browser | Modes need a paid or Education plan | Variables only. sRGB and HSL, sizes in `px` | Documented |
| REST: variables | Yes | Enterprise, and a full member of it | Variables only | Documented |
| REST: anything else on the canvas | No | None | There's no such endpoint: comments, links for developers and webhooks are all it writes | Documented |
| The browser's console on figma.com | Yes | Edit access | Nothing official. It can stop working any day | Reported |
| Writing a `.fig` file and dropping it in | Yes | Any | The format is private and changes | Figma advises against it |
| The unofficial desktop app for Linux | Yes | Any | Made by others, and you'd sign in through it | Reported |

### The MCP server

Two servers have the same name. **Only the remote one writes to the canvas**, at `https://mcp.figma.com/mcp`. The one inside the desktop app, at `http://127.0.0.1:3845/mcp`, reads. If `use_figma` is missing, the agent is talking to that one.

- **Who may connect.** Only the agents in Figma's catalogue, such as Claude Code. So a script of ours can't talk to it: the code has to pass through the agent.
- **What it costs.** Writing is free while it's in beta. Figma says it'll be paid for by use later.
- **How often.** Limits are on reading. A Full seat has 5,000 calls a day on Professional and Education, 7,500 on Organization and 10,000 on Enterprise. A Dev seat has 200, or 600 on Enterprise. The free plan, and any View or Collab seat, has 20 a month. Those "that write to Figma files" don't count, though `use_figma` isn't on the short list of examples.
- **How much in one call.** Up to 50,000 characters of code, by the tool's own description as others copied it. The whole request stays under 100 KiB. The answer is at most 48,000 bytes on one Figma page and 20 KB on another, so return little.
- **How long.** Scripts are stopped with "Script exceeded time limit". Figma doesn't say after how long, and suggests 20 to 30 variables in a call when that happens.
- **What isn't there.** `figma.notify` throws and `showUI` does nothing. `loadAllPagesAsync`, `setFileThumbnailNodeAsync`, `currentUser` and `teamLibrary` don't exist. `setPluginData` and `createImageAsync` are reported missing as well. Pictures go in with `upload_assets`.
- **Pages.** Every call starts on the first page. Change page once in a call, at most. One of Figma's skills sends calls for different pages at the same time, and the one for libraries says never to. One after the other is the safe one.
- **When it fails**, the error says `safeToRetryWithoutCanvasRead`. If that's false, look at what's there before trying again.
- **Fonts.** Only those Figma has, or that you've uploaded to your account. What's installed on your computer isn't seen.

Other tools worth knowing: `create_new_file`, `save_file_version` for a named point to go back to, `get_screenshot`, `search_design_system`, `upload_assets`, and `create_branch` on Organization and Enterprise.

`html_to_figma` is no way to make the system, but it's a good ruler. It can put a real Bisel page next to ours, to compare the two.

### The plugin

- Figma's help says it plainly: "Requires the Figma desktop app for macOS or Windows". The browser can't read a manifest from your disk.
- An imported plugin is read from disk again each time it runs, so there's nothing to import twice. Reported.
- Whatever plan the file is on still counts: a plugin can't make a fourth page or a second mode on the free one.

### A plugin that lives in Figma, from Linux

Since this year an agent can put a plugin straight into your account, with `create_generative_plugin` and `update_generative_plugin`. It then runs in any browser, from Tools in the left bar. Figma calls these generative plugins. The help pages list the free plan for them too, and running one costs nothing.

It has to be two files, `code.ts` and `ui.html`, each sent whole. The manifest is Figma's and can't be changed.

Our code is long, and an agent would have to write all of it out. So the plugin should be small and **read the rest from a file**: its panel can have a file picker, and that takes JSON. That's one more reason to keep the engine apart from what it builds.

Nobody has shown this with a build as big as ours. Try it with one page first.

### The ways we leave alone

- **The console.** Others report that `figma` is there in the browser's console once a file you can edit is open, sometimes only after some plugin has been run. Figma only describes a console in the desktop app. Keep it for a day when nothing else works.
- **A `.fig` made by hand.** Figma calls the format "proprietary" and says it "may change in the future", and asks tools to use its APIs instead. A file that opens today and breaks next month is worse than none.
- **The unofficial Linux app.** It's kept up by volunteers, and its last release is from October 2024. It takes plugins from a manifest. You'd be signing in to your account through someone else's program: your decision, not ours.

## What each plan allows

| | Free (Starter) | Professional | Organization | Enterprise |
| --- | --- | --- | --- | --- |
| Pages in a file | 3 | No limit | No limit | No limit |
| Modes in a collection | 1 | 10 | 20 | More, with extended collections |
| Variables in a collection | 5,000 | 5,000 | 5,000 | 5,000 |
| Publish a library | No | Yes | Yes | Yes |
| Components, variants, properties, slots | Yes | Yes | Yes | Yes |
| Writing with `use_figma` | No | Yes | Yes | Yes |
| Code Connect | No | One library, one framework | Yes | Yes |
| Branches | No | No | Yes | Yes |
| Variables over REST | No | No | No | Yes |
| Publish to the Community | Yes | Yes | Yes | Yes |

- **Education** is free for students and teachers, and has what Professional has. School pupils' accounts have less.
- **Modes** used to be four on Professional, and Figma's own skill files still say so. The help pages say ten, and a plugin on that plan was seen to stop at ten.
- **Drafts on the free plan** may or may not have the limit of three pages. The help pages don't say, so catch the error.
- **Collections in a file, and properties on a component**, have no published limit.
- **Memory** is the real ceiling: about 2 GB for a tab, counted over the pages that have been opened. Many variants and hidden layers use the most of it.
- Code Connect needs a Full or a Dev seat and a published library. From the command line it needs a token too.

### So the generator

1. **Asks before it starts.** Try `addMode` and `createPage`, catch what they throw, and say on the panel what will be left out and why. There's no other way to ask for the plan.
2. **Uses no more than ten modes** in any collection, and two for colour.
3. **Has a small layout** for the free plan: three pages, called "Start here", "Foundations" and "Components", with a section for each family. Light only, since the second mode can't be had.
4. **Never stops halfway because of the plan.** What's left is whole.

## How the file is laid out

One page for each family, in the site's groups and with the site's names, so that whoever knows one knows the other. Figma only loads the pages you open, so many small ones are quicker than a few big ones.

```
Cover
Start here
What's new
---
Colour
Type
Corners and space
Depth and edge
Motion
Icons
---
Button
…one for each family, group by group, with a line between groups
---
Screens
Playground
---
Parts
```

- `Cover` is first, and holds one frame of 1920 × 1080 that's also the file's thumbnail.
- Lines between groups are `figma.createPageDivider()`.
- No emoji, in keeping with everything else we make. Say how far along something is with a word.
- `Parts` holds what other components are made of. Their names start with a full stop or an underscore, which keeps them out of the library.

### On each family's page

From left to right, or top to bottom, and always in the same order:

1. What it is, in a sentence, and a link to its page on the site.
2. The component set itself, with its variants in a grid and the names of rows and columns beside it.
3. The same in dark, as instances in a frame set to Dark.
4. Its parts and measures, with the variables' names.
5. When to use it and when not: pairs of small frames, one right and one wrong, each with a line saying why. Mark them with a word and an icon, not with colour alone.
6. It in use, in a small piece of a real screen.

`Playground` is a page to try things on: one instance of everything, to be changed and broken without harm.

## Variables

Raw values, then what they're for, then components only where one needs its own. Three layers, and most components stop at the second.

| Collection | Modes | Holds |
| --- | --- | --- |
| `_Palette` | One | Every raw colour. Never picked by hand |
| `Colour` | Light, Dark | `surface/…`, `ink/…`, `accent/…`, `state/…`, `tag/…`. All of them point at `_Palette` |
| `Shape` | One for each roundness we ship | The corners |
| `Size` | Mouse, Finger | Heights and spacing. Finger is where 44 pixels comes from |
| `Type` | One | Family, sizes, line heights, weights |
| `Edge` | One for each cut | Widths, blurs and distances of the edge and the shadow |
| `Motion` | Settled, Fluid, Lively | Times and curves. Plugins have been able to make variables of both since August |

- **Names use slashes**, which become folders: `ink/2`, `surface/card`.
- **Scopes on every one**, never "all". Fills get `FRAME_FILL` and `SHAPE_FILL`, inks `TEXT_FILL`, outlines `STROKE_COLOR`, shadows `EFFECT_COLOR`, corners `CORNER_RADIUS`, spacing `GAP`, heights `WIDTH_HEIGHT`. Raw values get none at all, and then no picker shows them.
- **Hidden from the library**: the name of `_Palette` starts with an underscore, which hides all of it. In code it's `hiddenFromPublishing`, and both the variable and its collection have to allow it for it to show.
- **What it's called in code**, for all three: `var(--bisel-ink-2)` for `WEB`, with the `var()` round it or Dev Mode shows a bare colour. A name in camel case for `ANDROID` and `iOS`, and those are the ones `@bisel/native` uses.
- **Colours are written as sRGB.** Paints can also carry the OKLCH they came from, as `sourceColor`, since October. Whether variables keep it wasn't checked.
- **A colour at some strength** is its own variable: a plain colour and an opacity in per cent. Don't fade the paint instead: that's lost when the mode changes.

## Components

| Use | For | Because |
| --- | --- | --- |
| A variant | Kind, size, state. What looks different as a whole | Every combination is a real layer, and they multiply. Past about thirty in a set, split it |
| A boolean | Something that's there or not | It halves the variants |
| Text | Words | They keep when the variant changes |
| An instance swap | One icon | One property covers every icon. Never a variant for each |
| A slot | What a card, a dialog or a menu holds | People put in what they need without taking the component apart |

- Name properties as the code does, in sentence case: `Kind`, `Size`, `State`, `Icon`. Values too: `Kind=Primary, Size=Small, State=Hover`. No commas or equals signs inside a value.
- Show the properties of an instance inside another with `isExposedInstance`, so nobody digs for them.
- Describe every component: what it is, when to use it, when not. Agents read that as well. A component has one link at most: its page on the site.
- Give a slot a name that says where it is, a sentence about it, and its preferred contents.
- Put the usual variant at the top left. That's the one Figma takes as the default.
- **Guidance for agents**: a published library can carry Markdown files that Figma's agent reads. Three to eight, under 100 KB together. We should ship them beside the plugin, made from what `STYLE.md` says.

Before a big change, save a named version. Branches would be better, and only Organization and Enterprise have them.

## Fonts

`Geist` and `Geist Mono` are Google fonts, and Figma gives those to everyone, on Linux too. Figma has a page for each of them, showing nine upright weights.

| Weight | Style name |
| --- | --- |
| 400 | `Regular` |
| 500 | `Medium` |
| 600 | `SemiBold` |
| 700 | `Bold` |

- **`SemiBold` has no space** in Geist, in the font file and in a list read from Figma this month. Inter's does: `Semi Bold`. Figma's web page writes it with a space, which is only how it's shown there. Ask `listAvailableFontsAsync()` and use what it says.
- **No italics.** The font files have them, but Figma's page doesn't show them.
- **If it's missing**, say so on the panel, use Inter, and finish. The family's name is in one variable, so it can be changed in one place later.
- **To add it yourself**: in the file browser, open Settings, Account, "Your uploaded fonts". That works from Linux and for agents too. Geist is under the SIL Open Font Licence, so it's allowed.

## Icons

Lucide is under the ISC licence, and the ones that came from Feather are under MIT. Both let us copy and change them, and both ask for one thing: their notice goes along.

- Put both notices on `Start here`, in full, and in the plugin's folder. `THIRD-PARTY.md` has them.
- Take the paths from the version the repository already has, so the site and Figma show the same drawing.
- Bring them in with `figma.createNodeFromSvg`, one component for each, named `icon/arrow-right`. Leave the lines as lines, coloured with a variable.
- **The line doesn't shrink with the icon.** At 1.75 on 24, it's 1.17 on 16 and 1.31 on 18. So set it for each size, or an icon of 16 comes out too heavy.

If the file goes to the Community for free, Figma publishes it under CC BY 4.0. That's for the owner of Bisel to agree to first.

## Building thousands of layers without trouble

### Fast

- **Load each font once, together, before anything else.** One developer reports about 21 ms for every `loadFontAsync`, even of a font that's loaded. For three thousand texts that's a minute of nothing.
- **Make one variant, then `clone()` it**, and combine them at the end. Add the properties after that. A clone of a variant that's already in a set loses its links to them, and combining gives slots new keys.
- Set `figma.skipInvisibleInstanceChildren = true`. It's off in design files. After that, hidden layers in instances can't be reached, so turn it back off for the one place that needs them.
- Look for things with `findAllWithCriteria`, on one page. Never the whole file.

### Without freezing

- A plugin runs on the same thread as Figma. Nothing stops it for being slow, but nobody can press Cancel either.
- Work for about 50 ms, then wait for `setTimeout(…, 0)`, and say how far along it is.
- **In a tab that isn't in front, every wait takes a second.** So wait seldom, and ask people to keep it in front.
- After `figma.closePlugin()` the code goes on: always `return`.
- Wrap everything in one `try`. An error in a promise is silent otherwise.

### Pages

- The manifest says `"documentAccess": "dynamic-page"`. It's required, and then only the page in view is loaded.
- `await page.loadAsync()` before reading what's on another, `await figma.setCurrentPageAsync(page)` to go to one.
- Use the calls that end in `Async`: the old ones throw. That goes for styles as well: `setTextStyleIdAsync`.

### Undo

- Call `figma.commitUndo()` after each page. Then undo goes back a page at a time instead of throwing it all away.
- Save a named version before and after, with `saveVersionHistoryAsync`. Wait a second before the second one, or it may miss the last changes.

### Running it again

It has to give the same file, changed where Bisel changed, with everything in its place.

- **Find first, then make.** Everything we make has a key, such as `button/set`. Look for the key, then for the name in the place where it should be.
- **Change what's there, never make it anew.** A component that's made again has a new identity, and every screen that used the old one loses it.
- Put the key in `setPluginData`, together with the layer's own `id`. Instances and copies carry the key of what they came from, so only a mark with the right `id` is ours.
- `use_figma` can't read those marks. There, names have to do, so **every name has to be the only one in its place**.
- Two collections can have the same name, and a second run makes a second one without a word. Two variables in one collection can't.
- **Never delete what isn't marked as ours.** What we've dropped goes to a section called "No longer in Bisel", and its owner decides.
- If making a collection fails halfway, remove it, or the next run finds half of one.

### Traps for a look like ours

Someone tries each of these in the desktop app and writes down what happened. So they're reported, and most of them would spoil an edge.

- **Shadows lose their spread.** `setBoundVariableForEffect` gives the shadow back with `spread: 0`. Copy it and put the spread back.
- **Spread is only drawn** on rectangles, ellipses, and frames that clip and have a fill. Elsewhere it's kept and not shown. A ring made of a shadow has to know that, or be a stroke on the inside.
- **The order is the other way round.** The first shadow in CSS is on top, and in Figma it's the last.
- **Binding a second time shows the wrong colour.** If a fill, a stroke or a shadow is already bound to that variable, Figma shows the colour you pass in. Clear it first, or pass the right one.
- **An opacity variable is in per cent**: 40, not 0.4.
- **`resize()` turns Fill and Hug into Fixed.** Resize first, then say how it fills.
- **Slots** need the same name in every variant before they're combined, or changing the variant empties them.
- **No comment in `code.js` may end in the word `import`** with another comment under it. Figma refuses the whole file, and blames line 1.
- A new variable is white, or 0, in every mode until it's set. Set them all.

## What this asks of our code

One engine, three ways to run it. So:

1. **Keep the engine apart from what it builds.** A small core, and one piece for each page.
2. **A core and a piece fit in one call** of 50,000 characters together. Aim for 20,000 and 25,000, made small by the build. The build stops if one is over.
3. **Every piece works by itself**: it finds the variables and components it needs by name, and says what's missing.
4. **It asks what it has.** No `showUI`, no `notify`, no `setPluginData`, no `loadAllPagesAsync`? Then it does without.
5. **It returns a short account**: what it made, what it changed, what it left out. A few hundred bytes.
6. **The same order everywhere**: variables, styles, icons, parts, families, screens, cover.

A full piece is about 15,000 tokens for an agent to write out, some two minutes. Thirty of them are an hour, before Figma has done anything. And an agent copies by writing it all out, so a character can go astray unseen: each piece counts what it made, and the counts are checked. So the plugin comes first. The pieces are for whoever can't run it, and for putting one page right.

## Not known yet

- Whether any of this runs. Start with variables and one button, in a draft.
- How long `use_figma` gives a script, and whether 50,000 is still the limit. The tool's description says, once it's connected.
- Whether a plugin that lives in Figma takes a file picker of ours and a long `code.ts`.
- Whether free drafts can have a fourth page.
- Whether Figma's list has Geist's italics.

## Where this comes from

From Figma, all read on 29 December 2026:

- MCP: [tools](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/), [writing to the canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/), [limits](https://developers.figma.com/docs/figma-mcp-server/rate-limits-access/), [setting it up](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/), [questions](https://help.figma.com/hc/en-us/articles/39252411778583-Figma-MCP-server-FAQs), [its skills](https://github.com/figma/mcp-server-guide)
- Plugins: [making one](https://help.figma.com/hc/en-us/articles/360042786733-Create-a-classic-plugin-for-development), [the manifest](https://developers.figma.com/docs/plugins/manifest/), [what's new](https://developers.figma.com/docs/plugins/updates/), [pages](https://developers.figma.com/docs/plugins/accessing-document/), [frozen plugins](https://developers.figma.com/docs/plugins/frozen-plugins/), [hidden layers](https://developers.figma.com/docs/plugins/api/properties/figma-skipinvisibleinstancechildren/), [undo](https://developers.figma.com/docs/plugins/api/properties/figma-commitundo/), [three pages](https://developers.figma.com/docs/plugins/api/properties/figma-createpage/)
- Plugins that live in Figma: [the guide](https://help.figma.com/hc/en-us/articles/44065274285207-Guide-to-generative-plugins-and-shaders), [the two kinds](https://help.figma.com/hc/en-us/articles/41407987481879-About-building-plugins-in-Figma)
- Plans: [compared](https://help.figma.com/hc/en-us/articles/360040328273-Compare-Figma-plans-and-features), [the free one](https://help.figma.com/hc/en-us/articles/13838684089751-Starter-plan-overview), [pages](https://help.figma.com/hc/en-us/articles/360038511293-Create-and-manage-pages), [modes](https://help.figma.com/hc/en-us/articles/15343816063383-Modes-for-variables), [variables](https://help.figma.com/hc/en-us/articles/15145852043927-Create-and-manage-variables-and-collections)
- Libraries: [publishing](https://help.figma.com/hc/en-us/articles/360025508373-Publish-a-library), [hiding](https://help.figma.com/hc/en-us/articles/360039238193-Hide-styles-components-and-variables-when-publishing), [guidance for agents](https://help.figma.com/hc/en-us/articles/43509372175511-Add-guidelines-files-to-a-design-library), [slots, swaps and variants](https://help.figma.com/hc/en-us/articles/38741465279895-The-difference-between-slots-instance-swaps-and-variants), [Code Connect](https://help.figma.com/hc/en-us/articles/23920389749655-Code-Connect), [memory](https://help.figma.com/hc/en-us/articles/360040528173-Reduce-memory-usage-in-files), [thumbnails](https://help.figma.com/hc/en-us/articles/360038511413-Set-custom-thumbnails-for-files)
- Files and REST: [a `.fig` on your disk](https://help.figma.com/hc/en-us/articles/8403626871063-Save-a-local-copy-of-files), [variables](https://developers.figma.com/docs/rest-api/variables-endpoints/), [what may write](https://developers.figma.com/docs/rest-api/scopes/)
- Fonts and licences: [Geist](https://www.figma.com/fonts/geist/), [Geist Mono](https://www.figma.com/fonts/geist-mono/), [adding a font](https://help.figma.com/hc/en-us/articles/360039956894-Add-a-font-to-Figma), [the Community's licences](https://help.figma.com/hc/en-us/articles/360042296374-Figma-Community-copyright-and-licensing), [Lucide](https://github.com/lucide-icons/lucide/blob/main/LICENSE)

From others:

- [Notes on what plugins really do](https://github.com/muloka/figma-plugin-field-notes), each tried in the desktop app in December 2026. The traps are from there
- [The tool's description, copied](https://github.com/luckyzifan/futureox-design-editor/issues/1065), and [someone who ran into the 50,000](https://github.com/hirobius/hds/issues/256)
- [What a font costs to load](https://github.com/its-magdy/design-twin/issues/457)
- [Which fonts an agent sees](https://www.kraftbase.com/blog/figma-mcp-custom-fonts), tried on 2 December 2026
- [The console](https://cianfrani.dev/posts/a-better-figma-mcp/)
- [The unofficial Linux app](https://github.com/Figma-Linux/figma-linux)

import { Notice, TextLink } from "@bisel/react";

import { CodeCard } from "../parts/code.js";
import { CopyPrompt } from "../parts/prompt.js";
import { Section, Title } from "../parts/prose.js";
import appearance from "../snippets/appearance.tsx?code";
import appearanceVite from "../snippets/appearance-vite.ts?code";
import first from "../snippets/first.tsx?code";
import install from "../snippets/install.sh?code";
import nextConfig from "../snippets/next-config.ts?code";
import more from "../snippets/more.css.txt?code";
import plain from "../snippets/plain.tsx?code";
import provider from "../snippets/provider.tsx?code";
import router from "../snippets/router.tsx?code";
import tailwind from "../snippets/tailwind.css.txt?code";
import testing from "../snippets/testing.ts?code";

export function Start() {
  return (
    <article className="max-w-3xl">
      <Title name="Getting started" prompt={<CopyPrompt id="start" about="Set Bisel up in your project" />}>Bisel needs React 19 and one stylesheet. There is no provider to set up before the first button works.</Title>
      <Section id="install" title="Install it" figure={<CodeCard title="Terminal" snippet={install} />}>
        <p>It’s on npm, and brings nothing with it but itself. pnpm, Yarn and Bun have it under the same name. With TypeScript, use 5.7 or later.</p>
      </Section>
      <Section id="styles" title="Add the styles" figure={<div className="grid gap-4"><CodeCard title="With Tailwind CSS 4, in your stylesheet" snippet={tailwind} /><CodeCard title="Without it, where your app starts" snippet={plain} /><CodeCard title="After either, for what most apps use none of" snippet={more} /></div>}>
        <p>With Tailwind, Bisel’s tokens become utilities too: <code>bg-surface</code>, <code>text-ink-2</code>, <code>raised</code>, <code>rounded-card</code>. Without it, one compiled file has everything the components need. Tailwind 3 stops at either of them, so move to 4 first.</p>
        <p>The loud side and the big charts have their styles apart, so that an app with none of them doesn’t download any. The page of a component says when it needs one. If something looks unstyled, that’s what’s missing, and the console says which.</p>
        <p>What you put in a component’s <code>className</code> wins over what it came with, also while it’s pointed at or pressed. Bisel’s own rules are in a layer below yours, so there’s nothing to work out while the page runs. It also means that a reset in no layer at all, such as <code>{"* { padding: 0 }"}</code>, wins over every component. If you have one, put it in a layer.</p>
      </Section>
      <Section id="frameworks" title="In Next.js, Vite or Astro" figure={<CodeCard title="next.config.ts, for Next.js with webpack" snippet={nextConfig} />}>
        <p><strong>A new project has styles already</strong>, in no layer, so they win over Bisel’s. Take them out. In Next.js that’s all of <code>app/globals.css</code> but the imports: its reset leaves every button without its padding. In Vite it’s <code>src/index.css</code> and <code>src/App.css</code>.</p>
        <p><strong>Next.js with webpack</strong> gives a page all of the library for one import in a server component, unless you set this. Next.js 15 builds with it by itself, and 16 when it’s told to. With Turbopack there’s nothing to set.</p>
        <p><strong>Astro</strong> does the same when <code>client:load</code>, or any other <code>client:</code>, is on one of Bisel’s components. Put it on a component of your own that imports them. Without it they’re drawn as plain HTML, and need nothing.</p>
      </Section>
      <Section id="first" title="Use a component" figure={<CodeCard title="app.tsx" snippet={first} />}>
        <p>In Next.js, begin the file with <code>{'"use client"'}</code>: the button has a handler, and those only run in the browser.</p>
        <p>Everything comes from the one import. Bundlers keep only what you use. Bisel brings its own few icons; the examples here take theirs from <code>lucide-react</code>, and any others do as well.</p>
      </Section>
      <Section id="provider" title="Your router and your language" figure={<div className="grid gap-4"><CodeCard title="providers.tsx, for Next.js" snippet={provider} /><CodeCard title="providers.tsx, for React Router" snippet={router} /></div>}>
        <p>Both are optional. <code>link</code> makes every component that navigates use your router. It takes an <code>href</code>, as Next’s does: React Router’s needs a line between them. <code>locale</code> sets the components’ own words, in English or Spanish, and how dates and amounts are written and read. For another language, pass <code>messages</code>.</p>
      </Section>
      <Section id="appearance" title="Light and dark" figure={<div className="grid gap-4"><CodeCard title="layout.tsx, for Next.js" snippet={appearance} /><CodeCard title="vite.config.ts, for Vite" snippet={appearanceVite} /></div>}>
        <p>Bisel follows the system on its own. To let people choose, add an <TextLink href="/components/page-header">AppearanceToggle</TextLink> and this script, which applies the saved choice before the first paint.</p>
      </Section>
      <Section id="fonts" title="The typeface">
        <p>Bisel is drawn for Geist and asks for it by name, without shipping it. Install <code>@fontsource-variable/geist</code> or load it with <code>next/font</code> and set <code>--bisel-font</code>. Without it, it uses the system’s sans.</p>
      </Section>
      <Section id="browsers" title="Browsers" figure={<Notice title="On an older browser">Menus and tooltips need the popover API and every colour needs light-dark(). There are no fallbacks, so check who visits you first.</Notice>}>
        <p>Chrome and Edge 125, Safari 18 and Firefox 129, or later. Positioning is measured in JavaScript, so it doesn’t wait for CSS anchors.</p>
      </Section>
      <Section id="tests" title="In your tests" figure={<CodeCard title="setup.ts, for jsdom" snippet={testing} />}>
        <p>jsdom isn’t a browser: it has no sizes, no popovers and nothing that moves, and half of the components stop when they ask it for one. Name this file in <code>setupFiles</code>, which both Vitest and Jest have, and they all mount. Jest also wants <code>{'transformIgnorePatterns: ["/node_modules/(?!@bisel/)"]'}</code>, since the package is ES modules.</p>
        <p>Nothing really opens there, so ask for what’s in a menu with <code>{"{ hidden: true }"}</code>. Whatever is dragged, measured or opened is better tried in a real browser, with Playwright or Vitest’s browser mode.</p>
      </Section>
    </article>
  );
}

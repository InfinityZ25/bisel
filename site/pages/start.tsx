import { Notice, TextLink } from "bisel";

import { CodeCard } from "../parts/code.js";
import { CopyPrompt } from "../parts/prompt.js";
import { Section, Title } from "../parts/prose.js";
import appearance from "../snippets/appearance.tsx?code";
import appearanceVite from "../snippets/appearance-vite.ts?code";
import first from "../snippets/first.tsx?code";
import install from "../snippets/install.sh?code";
import more from "../snippets/more.css.txt?code";
import plain from "../snippets/plain.tsx?code";
import provider from "../snippets/provider.tsx?code";
import tailwind from "../snippets/tailwind.css.txt?code";

export function Start() {
  return (
    <article className="max-w-3xl">
      <Title name="Getting started" prompt={<CopyPrompt id="start" about="Set Bisel up in your project" />}>Bisel needs React 19 and one stylesheet. There is no provider to set up before the first button works.</Title>
      <Section id="install" title="Install it" figure={<CodeCard title="Terminal" snippet={install} />}>
        <p>The package comes from the GitHub release, not the npm registry. npm 12 only installs from an address when the project allows it, which is what the first line does. pnpm doesn’t need it.</p>
      </Section>
      <Section id="styles" title="Add the styles" figure={<div className="grid gap-4"><CodeCard title="With Tailwind CSS 4, in your stylesheet" snippet={tailwind} /><CodeCard title="Without it, where your app starts" snippet={plain} /><CodeCard title="After either, for what most apps use none of" snippet={more} /></div>}>
        <p>With Tailwind, Bisel’s tokens become utilities too: <code>bg-surface</code>, <code>text-ink-2</code>, <code>raised</code>, <code>rounded-card</code>. Without it, one compiled file has everything the components need.</p>
        <p>The loud side and the big charts have their styles apart, so that an app with none of them doesn’t download any. The page of a component says when it needs one. If something looks unstyled, that’s what’s missing, and the console says which.</p>
        <p>What you put in a component’s <code>className</code> wins over what it came with, also while it’s pointed at or pressed. Bisel’s own rules are in a layer below yours, so there’s nothing to work out while the page runs. It also means that a reset in no layer at all, such as <code>{"* { padding: 0 }"}</code>, wins over every component. If you have one, put it in a layer.</p>
      </Section>
      <Section id="first" title="Use a component" figure={<CodeCard title="app.tsx" snippet={first} />}>
        <p>Everything comes from the one import. Bundlers keep only what you use. Bisel brings its own few icons; the examples here take theirs from <code>lucide-react</code>, and any others do as well.</p>
      </Section>
      <Section id="provider" title="Your router and your language" figure={<CodeCard title="providers.tsx, for Next.js" snippet={provider} />}>
        <p>Both are optional. <code>link</code> makes every component that navigates use your router. <code>locale</code> sets the components’ own words, in English or Spanish, and how dates and amounts are written and read. For another language, pass <code>messages</code>.</p>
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
    </article>
  );
}

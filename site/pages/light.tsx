import { Desk } from "../parts/desk.js";
import { CodeCard } from "../parts/code.js";
import { CopyPrompt } from "../parts/prompt.js";
import { Plate, Section, Title } from "../parts/prose.js";
import { Film } from "../demos/aura.js";
import { Beams, Group, Rivets } from "../demos/lit.js";
import { Heights, Materials } from "../demos/surface.js";
import { Foils } from "../demos/tilt.js";
import { Link } from "../router.js";
import lamp from "../snippets/lamp.ts?code";
import surface from "../snippets/surface.tsx?code";

const plate = "flex flex-wrap items-center justify-center overflow-clip bg-canvas";
const link = "focus-ring rounded-mark font-medium text-accent-ink underline decoration-accent-muted underline-offset-[0.2em] hover:decoration-current";

export function Light() {
  return (
    <article className="max-w-5xl">
      <Title name="Light">There’s one lamp on a page, and you’re holding it. What it falls on is made of something and stands at some height. Say those two things, and the edge, the shadow and what shines in it follow.</Title>
      <Desk />

      <div className="mt-14">
        <Section id="made-of" title="Made of something" prompt={<CopyPrompt quiet id="surface" about="Made of something" />} figure={<Plate className={plate}><Materials /></Plate>}>
          <p><Link className={link} href="/components/surface">Surface</Link> is any part of a page as a thing. Solid, frosted, glass and liquid are what a theme can be made of too, and without a <code>material</code> it’s whatever the theme is. Metal has the lamp in it, wherever that goes. Paper is torn by hand, and so is its shadow.</p>
        </Section>
        <Section id="height" title="At a height" figure={<Plate className={plate}><Heights /></Plate>}>
          <p>Five heights, and never two answers for the same one. Lying flat there’s only an edge. A card is one high, and two when it’s picked up. A menu is three and a dialog four. Higher is a longer, softer shadow, and more blur behind it.</p>
        </Section>
        <Section id="lamp" title="One lamp" prompt={<CopyPrompt quiet id="lit" about="One lamp" />} figure={<div className="grid grid-cols-[minmax(0,1fr)] gap-4"><Plate className={plate}><Group /></Plate><CodeCard snippet={surface} /><p className="text-small text-pretty text-ink-3">Everything on this page is drawn with <code>@bisel/react/loud.css</code>. A surface that looks like any other box is missing that line.</p></div>}>
          <p>With a mouse the lamp is the pointer. Under a finger it’s there once the finger rests or goes across, so one that only scrolls past brings none, and from the keyboard it’s wherever the focus is. Whoever uses the page turns it down with everything else, in <Link className={link} href="/docs/feel">how it feels</Link>.</p>
          <p><Link className={link} href="/components/lit">Lit</Link> is a card that it falls on: on its face, along its edge, and on a <code>picture</code> if you give it one. There’s one shadow. Far from the lamp it lies where the theme’s sun puts it, and as the lamp comes near it swings round and falls away from that. <code>LitGroup</code> is what the cards lie on, so the light is seen to go from one to the next.</p>
        </Section>
        <Section id="own" title="Anything can answer it" prompt={<CopyPrompt quiet id="effects/lamp" about="Anything can answer it" />} figure={<div className="grid grid-cols-[minmax(0,1fr)] gap-4"><Plate className={plate}><Rivets /></Plate><CodeCard snippet={lamp} /></div>}>
          <p><code>underLamp</code> tells an element where the light is, and the element does what it likes with that. Three hundred studs here, one listener, one frame, and no layout.</p>
        </Section>
        <Section id="hand" title="In the hand" prompt={<CopyPrompt quiet id="tilt" about="In the hand" />} figure={<Plate className={plate}><Foils /></Plate>}>
          <p>A <Link className={link} href="/components/tilt">Tilt</Link> leans to the hand, and its foil shifts with the angle as it does on a rare card. At rest nothing is left on it, so its words are as sharp as any others. Come to it with the keyboard and nothing leans: the light falls where the focus is.</p>
        </Section>
        <Section id="gives" title="What gives light" prompt={<CopyPrompt quiet id="aura" about="What gives light" />} figure={<Plate className={plate}><Film /></Plate>}>
          <p>A screen lights the wall behind it. <Link className={link} href="/components/aura">Aura</Link> does that for a picture, a film or a canvas, in its own colours. It takes whichever fills it, whatever buttons lie on top.</p>
        </Section>
        <Section id="answer" title="An answer, never a decoration" figure={<Plate className={plate}><Beams /></Plate>}>
          <p>A <code>Beam</code> runs once round what has just changed, from whatever changed it. While something works it goes round slowly, and stops when that’s done. An edge with a light that never stops is a page that never lets go of whoever reads it.</p>
        </Section>
        <Section id="little" title="How little it does">
          <p>Everything that moves here is a layer that was painted once and slides along under a clip or a mask, so while the light crosses a card nothing on it is painted again. Only words that come nearer are, or they’d blur. The boxes are remembered and not measured each time. When the light is still, nothing runs. With less motion set, things stay where they are and only the light moves. In forced colours there’s no light at all, and every surface has a plain outline.</p>
        </Section>
      </div>
    </article>
  );
}

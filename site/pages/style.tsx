import { Badge, Button, Input, Tag, cn, tagColors } from "@bisel/react";
import { Check, Hammer, Search } from "lucide-react";
import type { ReactNode } from "react";

import { REPO } from "../app.js";
import { Corners, Depths, Presses, type } from "../parts/figures.js";
import { CopyPrompt } from "../parts/prompt.js";
import { Plate, Section, Title } from "../parts/prose.js";
import { Specimen } from "../parts/specimen.js";
import { Link } from "../router.js";

const surfaces = [["canvas", "bg-canvas"], ["well", "bg-well"], ["surface", "bg-surface"], ["surface-2", "bg-surface-2"], ["surface-3", "bg-surface-3"]];
const accents = [["accent", "bg-accent"], ["accent-hover", "bg-accent-hover"], ["accent-soft", "bg-accent-soft"], ["accent-muted", "bg-accent-muted"], ["accent-ink", "bg-accent-ink"]];
const turned = [["highlight", "bg-highlight"], ["highlight-soft", "bg-highlight-soft"], ["highlight-muted", "bg-highlight-muted"], ["highlight-ink", "bg-highlight-ink"], ["third", "bg-third"], ["third-soft", "bg-third-soft"]];
const states = [["good", "bg-good", "bg-good-soft"], ["warn", "bg-warn", "bg-warn-soft"], ["bad", "bg-bad", "bg-bad-soft"]];

const radii = [["mark", "rounded-mark", "5"], ["item", "rounded-item", "8"], ["float", "rounded-float", "12"], ["card", "rounded-card", "14"], ["dialog", "rounded-dialog", "20"], ["well", "rounded-well", "24"]];

export function Style() {
  return (
    <article className="max-w-3xl">
      <Title name="The style" prompt={<CopyPrompt id="make/check" about="Check my page against these rules" />}>What you can press has an edge that catches the light, and nothing else does. The rest follows from that.</Title>

      <Section id="edge" title="The edge" figure={<Specimen />}>
        <p>Six layers make something you can press, and each says one thing about it. Take them away one by one: without the light it’s a drawing of a button, and without the cut it’s a stain.</p>
      </Section>
      <Section id="depth" title="Depth" figure={<Plate className="grid place-items-center py-10"><Depths /></Plate>}>
        <p>Five depths, each with one meaning. A <strong>well</strong> holds cards. A <strong>field</strong> is typed in, so it’s flat, with an outline of 3:1. A <strong>card</strong> is one subject. <strong>Raised</strong> is something you press, or the chosen one of several. <strong>Floating</strong> is temporary, and always in the top layer.</p>
      </Section>
      <Pairs>
        <Pair good caption="One primary button, for what most people came to do."><Button>Save draft</Button><Button variant="primary">Send quote</Button></Pair>
        <Pair caption="Two of them argue."><Button variant="primary">Save draft</Button><Button variant="primary">Send quote</Button></Pair>
        <Pair good caption="Typing is flat and pressing is raised."><Input aria-label="Client" className="w-36" defaultValue="Pilar Soto" /><Button>Add</Button></Pair>
        <Pair caption="Which one opens a keyboard?"><span className="raised flex h-control-md w-36 items-center rounded-control px-3.5">Pilar Soto</span><Button>Add</Button></Pair>
      </Pairs>

      <Section id="corners" title="Corners" figure={<div className="grid grid-cols-[minmax(0,1fr)] gap-4"><Plate className="grid h-64 place-items-center overflow-hidden"><Corners /></Plate><ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">{radii.map(([name, className, size]) => <li key={name} className="text-center text-small text-ink-2"><span aria-hidden className={cn("mb-2 block aspect-square border-s-2 border-t-2 border-line-strong bg-surface [border-end-end-radius:0]", className, "rounded-e-none rounded-b-none")} />{name} <span className="text-ink-3 tabular-nums">{size}</span></li>)}</ul></div>}>
        <p>An outer corner is the inner one plus the space between them, so both are drawn from the same centre. A menu is 12 because its rows are 8 with 4 around them. A well is 24 because its cards are 14 with 10. Buttons and fields are pills. A theme can change both: one knob for their ends, and one that rounds or sharpens all the others together.</p>
      </Section>

      <Section id="type" title="Type" figure={<Plate><ul className="grid gap-4">{type.map(([name, className, words]) => <li key={name} className="grid items-baseline gap-x-6 sm:grid-cols-[5rem_minmax(0,1fr)]"><span className="font-mono text-caption text-ink-3">{name}</span><span className={cn("min-w-0", className)}>{words}</span></li>)}</ul></Plate>}>
        <p>Seven sizes of Geist, from 28 pixels to 11. Two weights do nearly everything: 500 for controls and labels, 600 for titles and figures. Sentence case everywhere, and figures that line up keep one width.</p>
      </Section>

      <Section id="colour" title="Colour" figure={
        <Plate className="grid gap-7">
          <Swatches name="Surfaces">{surfaces.map(([name, className]) => <Swatch key={name} name={name} className={className} />)}</Swatches>
          <Swatches name="Accent">{accents.map(([name, className]) => <Swatch key={name} name={name} className={className} />)}</Swatches>
          <Swatches name="Highlight and third">{turned.map(([name, className]) => <Swatch key={name} name={name} className={className} />)}</Swatches>
          <Swatches name="States">{states.flatMap(([name, solid, soft]) => [<Swatch key={name} name={name} className={solid} />, <Swatch key={soft} name={`${name}-soft`} className={soft} />])}</Swatches>
          <div className="grid gap-3"><p className="text-small font-medium text-ink-2">Ink</p><p><span className="font-medium text-ink">Ink for what matters.</span> <span className="text-ink-2">Ink 2 for running text.</span> <span className="text-ink-3">Ink 3 for what can wait.</span></p></div>
          <div className="grid gap-3"><p className="text-small font-medium text-ink-2">Tags</p><p className="flex flex-wrap gap-2">{tagColors.map((color) => <Tag key={color} color={color}>{color}</Tag>)}</p></div>
        </Plate>
      }>
        <p>Warm paper in light, near black in dark. Every ink passes 4.5:1 on every surface, and a test says so. The accent means selected, current, or do this; it isn’t decoration. The highlight means look here, and it’s never on something to press. Good, warn and bad are for states, always beside a word.</p>
        <p>The highlight and the third are the accent turned round the wheel, so all three go together whatever colour you start from. <Link className="focus-ring rounded-mark font-medium text-accent-ink underline decoration-accent-muted underline-offset-[0.2em] hover:decoration-current" href="/themes">Try the angles</Link>.</p>
      </Section>
      <Pairs>
        <Pair good caption="The word carries it. The colour helps."><Badge dot tone="good">Delivered</Badge><Badge dot tone="bad">Late</Badge></Pair>
        <Pair caption="Two dots, to someone who can’t tell red from green."><span className="size-2.5 rounded-full bg-good" /><span className="size-2.5 rounded-full bg-bad" /></Pair>
        <Pair good caption="One thing to notice, and one to press."><Badge tone="highlight">New</Badge><Button variant="primary">Open the drawing</Button></Pair>
        <Pair caption="Everything is a colour, so nothing is."><Badge tone="accent">Oak</Badge><Badge tone="highlight">Bookcase</Badge><Badge tone="warn">February</Badge><Badge tone="good">Pilar</Badge></Pair>
      </Pairs>

      <Section id="motion" title="Motion" figure={<Plate className="grid place-items-center py-8"><Presses /></Plate>}>
        <p>Motion answers someone, or shows where something came from. Leaving is quicker than arriving. What’s in your hand stays under it, and what you throw keeps its speed. Whatever is moving can be turned round from where it is. Anything opened from the keyboard is just there, because someone who presses ⌘K a hundred times a day shouldn’t wait a hundred times. With reduced motion, movement becomes a fade.</p>
      </Section>

      <Section id="icons" title="Icons, focus and touch" figure={<Plate className="flex flex-wrap items-center justify-center gap-x-10 gap-y-6 text-ink-2"><span className="flex items-center gap-2"><Hammer aria-hidden className="size-4" />16 beside text</span><span className="flex items-center gap-2"><Search aria-hidden className="size-4.5" />18 in navigation</span><span className="flex items-center gap-2"><Check aria-hidden className="icon-strong size-3.5" />14, with more stroke</span><span className="raised rounded-control px-4 py-2 font-medium text-ink outline-2 outline-offset-2 outline-focus">The one focus ring</span></Plate>}>
        <p>Lucide, with a stroke of 1.75. There’s one focus ring, 2 pixels wide and 2 pixels away. With a coarse pointer every control is at least 44 pixels, whatever the screen’s width: a tablet is wide and still has fingers. Nothing depends only on hovering, only on dragging, or only on colour.</p>
      </Section>

      <Section id="words" title="Words">
        <p>Say what happens. The verb on the button is the one in the dialog and the one in the message after. An error says what’s wrong and what to do about it. An empty state says what will be here, and how to put it there.</p>
      </Section>
      <Pairs>
        <Pair good caption="You could press this without reading the question."><Button variant="danger">Delete the bookcase</Button></Pair>
        <Pair caption="OK to what?"><Button variant="primary">OK</Button></Pair>
      </Pairs>

      <p className="mt-12 text-body text-ink-2">The full rule book, with every size and duration, is <a className="focus-ring rounded-mark font-medium text-accent-ink underline decoration-accent-muted underline-offset-[0.2em] hover:decoration-current" href={`${REPO}/blob/main/STYLE.md`}>STYLE.md</a>. A script checks what it can.</p>
    </article>
  );
}

const Swatches = ({ name, children }: { name: string; children: ReactNode }) => <div className="grid gap-3"><p className="text-small font-medium text-ink-2">{name}</p><ul className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-3">{children}</ul></div>;
const Swatch = ({ name, className }: { name: string; className: string }) => <li className="font-mono text-micro text-ink-3"><span aria-hidden className={cn("mb-1.5 block h-12 rounded-item shadow-[inset_0_0_0_1px_var(--bisel-line)]", className)} />{name}</li>;

const Pairs = ({ children }: { children: ReactNode }) => <div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div>;
function Pair({ good = false, caption, children }: { good?: boolean; caption: string; children: ReactNode }) {
  return (
    <figure className="min-w-0">
      <div data-demo className="flex h-28 items-center justify-center gap-2.5 rounded-card border border-line text-body">{children}</div>
      <figcaption className="mt-2 text-small text-ink-2"><span className={cn("font-medium", good ? "text-good" : "text-bad")}>{good ? "Do" : "Don’t"}</span> · {caption}</figcaption>
    </figure>
  );
}

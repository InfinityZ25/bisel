/* Before a sale: what's coming, what you'll spend, where you'll sit, and a card that asks you to come. */
import { Button, ButtonLink, Card, Meter, Popover, Slider, Ticker, cn, sound } from "@bisel/react";
import { BookOpen, Check, Mail } from "lucide-react";
import { useEffect, useRef } from "react";

import { bidderOf, bidders } from "./bidders.js";
import type { Hammer } from "./hammer.js";
import { chairOf, coming, nextChair, promiseOf, promising, settle, spoken, tonight, type House } from "./house.js";
import { Invitation } from "./invitation.js";
import { change, getHouse, go, hrefOf } from "./keep.js";
import { lotOf } from "./lots.js";
import { affords, pounds } from "./money.js";
import { PaddleSign, Portrait } from "./seat.js";
import { Stamp } from "./stamp.js";
import { Still } from "./still.js";

/** Nobody has to go. The letters bid, the hammer falls somewhere else, and the bill comes by post. */
async function stayIn() {
  const { heldWithout } = await import("./engine.js");
  const house = getHouse();
  change(settle(house, heldWithout(house), promiseOf(house)).house);
  sound("drop");
  go("bill");
}

export function Desk({ house }: { house: House }) {
  const sale = coming(house);
  const chair = chairOf(house.standing);
  const done = house.open?.results.length ?? 0;
  const letters = sale.entries.slice(done).filter((entry) => entry.letter).length;
  // What's up when you sit down comes with you, and so does your paddle.
  const sit = () => go("room", undefined, { carry: [sale.entries[Math.min(done, sale.entries.length - 1)].lot, "paddle"] });
  return (
    <div className="gavel-desk">
      <section className="gavel-hero" aria-labelledby="gavel-sale">
        <div className="gavel-title">
          <p className="text-body text-ink-3">{house.open ? `Sale ${sale.number}, and they’re waiting for you` : `Sale ${sale.number}, tonight`}</p>
          <h1 id="gavel-sale" className="gavel-huge">{sale.name}</h1>
          <p className="max-w-[34ch] text-title text-pretty text-ink-2">{sale.line}</p>
          <div className="gavel-go">
            <Button variant="primary" size="lg" className="gavel-first" onClick={sit}>{!house.open ? "Take your seat" : done < sale.entries.length ? "Back to your seat" : "The bill, please"}</Button>
            <ButtonLink variant="secondary" size="lg" icon={<BookOpen aria-hidden />} href={hrefOf("catalogue")}>Leaf through it</ButtonLink>
            {letters > 0 && <Button variant="ghost" size="lg" icon={<Mail aria-hidden />} onClick={() => void stayIn()}>{letters === 1 ? "Send the letter and stay in" : "Send the letters and stay in"}</Button>}
          </div>
        </div>
        <div className="gavel-asked">
          <Invitation house={house} sale={sale} />
          <Resting />
        </div>
      </section>

      <Table house={house} lots={sale.entries.map((entry) => entry.lot)} own={new Set(sale.entries.filter((entry) => entry.reserve !== undefined).map((entry) => entry.lot))} />

      <div className="gavel-cards">
        <div className="gavel-standing"><Spending house={house} letters={letters} /></div>
        <div className="gavel-standing"><Card title="Your chair" description={chair.name}>
          <div className="flex items-center gap-4">
            <PaddleSign number={chair.paddle} className="h-24 shrink-0" data-goes="paddle" />
            <Standing house={house} />
          </div>
        </Card></div>
        <div className="gavel-standing"><Card title="Who else is coming" description="Eight of them. Press one before they press you.">
          <ul className="gavel-people">
            {bidders.map((each) => (
              <li key={each.id}>
                <Popover label={each.name} side="top" trigger={<button type="button" aria-label={each.name} className="focus-ring gavel-face"><Portrait who={each.id} /></button>}>
                  <p className="text-title font-semibold">{each.name}</p>
                  <p className="mb-2 text-small text-ink-3">Paddle {each.paddle}</p>
                  <p className="text-body text-pretty text-ink-2">{each.about}</p>
                </Popover>
              </li>
            ))}
          </ul>
        </Card></div>
      </div>
    </div>
  );
}

/** Six things on one long table, in the order they're sold. */
function Table({ house, lots, own }: { house: House; lots: string[]; own: Set<string> }) {
  return (
    <section aria-label="On the table" className="gavel-long">
      <ol style={{ "--many": lots.length } as React.CSSProperties}>
        {lots.map((id, index) => {
          const lot = lotOf(id);
          const went = tonight(house, id);
          const up = house.open?.results.length === index;
          return (
            <li key={id}>
              <a href={hrefOf("catalogue", id)} className={cn("focus-ring-inset gavel-lot", went && "gavel-lot-gone")} onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                go("catalogue", id, { carry: [id] });
              }}>
                <Still lot={id} data-goes={id} />
                {went?.to && <Stamp lot={id} yours={went.to === "you" && !went.own} className="gavel-lot-stamp" />}
                <span className="gavel-tag">
                  <span className="text-small text-ink-2 tabular-nums">{own.has(id) ? "Yours" : `Lot ${index + 1}`}{up && ", up now"}{house.letters[id] && <Mail aria-label="with a letter from you" className="ms-1.5 inline size-3.5 align-[-2px] text-accent-ink" />}{house.seen[id]?.length === 3 && <Check aria-label="looked at closely" className="ms-1 inline size-3.5 align-[-2px] text-good" />}</span>
                  <span className="line-clamp-2 text-body font-medium text-balance">{lot.title}</span>
                  <span className="text-small text-ink-2 tabular-nums">{!went ? `${pounds(lot.estimate[0])}–${lot.estimate[1].toLocaleString("en-GB")}` : went.to ? `${pounds(went.price)}, to ${went.to === "you" ? "you" : bidderOf(went.to).called}` : "Nobody wanted it"}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Spending({ house, letters }: { house: House; letters: number }) {
  const { open, purse } = house;
  const promise = promiseOf(house);
  const step = purse < 1500 ? 10 : purse < 6000 ? 50 : 100;
  // In the middle of a sale it goes from what's spoken for already to what was said at the start.
  const [least, most] = [Math.ceil(spoken(house) / step) * step, open ? open.most : Math.floor(purse / step) * step];
  const past = open !== null && least >= most;
  return (
    <Card title="A promise to yourself" description="Tonight you’ll spend at most">
      <p className="gavel-sum"><Ticker>{pounds(promise)}</Ticker></p>
      <Slider aria-label="What you’ll spend at most" className="mt-1" min={past ? 0 : least} max={Math.max(most, step)} step={step} disabled={past} value={Math.min(promise, most)} format={pounds} onValueChange={(to) => change((now) => ({ ...now, ...promising(now, to) }))} />
      <p className="mt-2 text-small text-pretty text-ink-3">
        {past ? "It’s all spoken for. We’d stay out of the room, if we were you."
          : open ? `${least ? `${pounds(spoken(house))} of it is spoken for. ` : ""}From here you can make it less, and not more. That’s what makes it a promise.`
          : promise === 0 ? "Just looking, then. They all say that." : letters ? `Bids up to ${pounds(affords(promise))}, with ${letters === 1 ? "a letter" : `${letters} letters`} already in.` : `Your paddle stops at ${pounds(affords(promise))}, because the house adds a fifth. You can push past it. You’d have to mean it.`}
      </p>
    </Card>
  );
}

function Standing({ house }: { house: House }) {
  const next = nextChair(house.standing);
  return (
    <div className="min-w-0 flex-1">
      {next ? <Meter label="Until a better chair" value={house.standing - next.from} max={next.at - next.from} format={() => `${house.standing} of ${next.at}`} /> : <p className="text-body font-medium">There is no better chair.</p>}
      <p className="mt-2 text-small text-pretty text-ink-3">{next ? `${next.more} more and it’s ${next.name.charAt(0).toLowerCase()}${next.name.slice(1)}. Turning up counts. So does keeping your word.` : "The Colonel has asked twice whether you’re comfortable."}</p>
      {house.kept + house.broken > 0 && <p className="mt-1 text-small text-ink-3">Promises kept: {house.kept} of {house.kept + house.broken}.</p>}
    </div>
  );
}

/** The hammer, lying where somebody left it. Pick it up: everybody does. */
function Resting() {
  const host = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const hammer = useRef<Hammer>(null);
  useEffect(() => {
    // It's put down once the page is there, so nobody waits for it.
    let there = true;
    const wait = setTimeout(async () => {
      const { createHammer } = await import("./hammer.js");
      if (!there) return;
      const canvas = document.createElement("canvas");
      canvas.ariaHidden = "true";
      canvas.className = "gavel-hammer";
      host.current!.append(canvas);
      hammer.current = createHammer(canvas, { still: () => matchMedia("(prefers-reduced-motion: reduce)").matches });
      put();
    }, 60);
    const place = () => {
      const [box, own] = [host.current!.getBoundingClientRect(), button.current!.getBoundingClientRect()];
      return { x: own.x - box.x + own.width * 0.24, y: own.y - box.y + own.height * 0.6 };
    };
    const put = () => hammer.current?.lie(place());
    const sized = new ResizeObserver(put);
    sized.observe(host.current!);
    const dark = matchMedia("(prefers-color-scheme: dark)");
    dark.addEventListener("change", put);
    // The page's own switch says it on the root.
    const switched = new MutationObserver(put);
    switched.observe(document.documentElement, { attributes: true, attributeFilter: ["data-appearance", "class", "style"] });
    const element = host.current!;
    return () => {
      there = false;
      clearTimeout(wait);
      sized.disconnect();
      switched.disconnect();
      dark.removeEventListener("change", put);
      hammer.current?.stop();
      hammer.current = null;
      element.querySelector("canvas")?.remove();
    };
  }, []);
  return (
    <>
      <div ref={host} className="gavel-over" />
      <button ref={button} type="button" aria-label="Knock with the hammer" data-sound="none" className="focus-ring gavel-knock" onClick={(event) => {
        const at = event.currentTarget.getBoundingClientRect();
        const falls = new Promise((done) => setTimeout(done, hammer.current ? 190 : 0));
        hammer.current?.knock();
        void Promise.all([import("./knock.js"), falls]).then(([{ knock }]) => knock(at));
      }} />
    </>
  );
}

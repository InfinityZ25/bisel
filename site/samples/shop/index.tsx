import { Accordion, Button, Carousel, cn, formatDate, NavMenu, NavMenuLink, Steps, still, TextLink } from "@bisel/react";
import { useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";

import { SampleFrame } from "../../parts/sample.js";
import { useLocale } from "../../locale.js";
import { BasketButton, BasketPanel, countOf, FlyingLamp, Sums, travelName, type Flight, type Line } from "./basket.js";
import { Builder, type Light } from "./build.js";
import { collection, describe, first, keyOf, money, ORDER, priceOf, questions, TODAY, type Lamp } from "./data.js";
import { StillLamp } from "./lamp.js";
import { css as tone, toneOf } from "./light.js";
import { Made } from "./made.js";
import { blank, Pay, useDay, type Order } from "./pay.js";
import { go, travel, usePlace } from "./places.js";
import css from "./shop.css?inline";
import { LiveLamp } from "./stage.js";

export default function Shop() {
  const place = usePlace();
  // The basket opens over whatever was there.
  const under = place === "basket" ? String(history.state?.from ?? "").slice(1) : place;
  const view = under === "pay" || under === "order" ? under : "shop";
  const [{ lamp, instant }, setLamp] = useState<{ lamp: Lamp; instant: boolean }>({ lamp: first, instant: false });
  const [light, setLight] = useState<Light>({ on: true, brightness: 90, warmth: 2700 });
  const [measuring, setMeasuring] = useState(false);
  const [pulled, setPulled] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [details, setDetails] = useState(blank);
  const [order, setOrder] = useState<Order | null>(null);
  /** A new one is a closed one: on the way to pay the panel doesn't leave by itself, it turns into the next view. */
  const [panel, setPanel] = useState(0);
  /** The lamp of the collection that's about to become the big one. */
  const [leaving, setLeaving] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const basket = useRef<HTMLButtonElement>(null);
  const next = useRef(0);

  const change = (part: Partial<Lamp>) => {
    setLamp((now) => ({ lamp: { ...now.lamp, ...part }, instant: false }));
    // It isn't the one in the address any more.
    if (place) go("", { replace: true });
  };
  const bare = ({ shade, colour, cord, wood, height }: Lamp): Lamp => ({ shade, colour, cord, wood, height });
  /** One of the collection, on the table. From further down the page, the small one grows into the big one. */
  const load = (id: string, link?: Element) => {
    const found = collection.find((each) => each.id === id)!;
    // The link goes away with the menu it's in, or is a long way down by now.
    requestAnimationFrame(() => document.getElementById("main")?.focus({ preventScroll: true }));
    if (view === "shop" && scrollY < 200) {
      setLamp({ lamp: bare(found), instant: false });
      return go(id);
    }
    if (view === "shop") flushSync(() => setLeaving(link?.closest("#collection") ? id : "nobody"));
    travel(id, {
      also: () => {
        setLeaving(null);
        setLamp({ lamp: bare(found), instant: true });
        setLight((now) => ({ ...now, on: true }));
      },
    });
  };
  // Somebody's link to one of them.
  useEffect(() => {
    const found = collection.find((each) => each.id === location.hash.slice(1));
    if (found) setLamp({ lamp: bare(found), instant: true });
  }, []);

  /** Links inside the page. The browser's own jump would make the site's router put the page back at the top. */
  const onLink = (event: MouseEvent) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>("a[href^='#']");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const to = link.getAttribute("href")!.slice(1);
    if (to === "main") return;
    event.preventDefault();
    if (collection.some((each) => each.id === to)) return load(to, link);
    const behavior = still() || view !== "shop" ? "instant" : "smooth";
    go(to);
    // It may have to be drawn first.
    requestAnimationFrame(() => {
      if (to) document.getElementById(to)?.scrollIntoView({ behavior });
      else scrollTo({ top: 0, behavior });
    });
  };

  const add = () => {
    setLines((now) => (now.some((line) => keyOf(line.lamp) === keyOf(lamp)) ? now.map((line) => (keyOf(line.lamp) === keyOf(lamp) ? { ...line, count: Math.min(9, line.count + 1) } : line)) : [...now, { lamp, count: 1 }]));
    const from = root.current?.querySelector("[data-stage] svg.candil-lamp")?.getBoundingClientRect();
    if (still() || !from) return;
    next.current += 1;
    setFlights((now) => [...now, { id: next.current, lamp, from, light }]);
  };
  const close = () => (history.state?.from !== undefined ? history.back() : go("", { replace: true }));
  const landed = (id: number) => setFlights((now) => now.filter((flight) => flight.id !== id));

  const heading = view === "shop" ? undefined : view;
  useEffect(() => {
    if (heading) document.getElementById("main")?.focus({ preventScroll: true });
  }, [heading]);

  return (
    <SampleFrame slug="shop">
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div ref={root} onClickCapture={onLink} style={{ "--candil-lamplight": tone(toneOf(light.warmth)), "--candil-reach": view === "shop" && light.on ? light.brightness / 100 : 0 } as CSSProperties} className="candil-shop relative">
        <Header over={view !== "pay"} lamp={lamp}>
          <BasketButton ref={basket} count={countOf(lines) - flights.length} onOpen={() => go("basket")} />
        </Header>
        {view === "shop" && (
          <>
            <Scene
              stage={
                <LiveLamp
                  lamp={lamp}
                  instant={instant}
                  on={light.on}
                  brightness={light.brightness / 100}
                  warmth={light.warmth}
                  onToggle={() => { setLight((now) => ({ ...now, on: !now.on })); setPulled(true); }}
                  measured
                  measuring={measuring}
                  hint={pulled ? undefined : "Pull"}
                  travel={leaving || place === "basket" ? undefined : "candil-big"}
                />
              }
            >
              <Builder lamp={lamp} onLamp={change} onMeasuring={setMeasuring} light={light} onLight={(to) => setLight((now) => ({ ...now, ...to }))} onAdd={add} />
            </Scene>
            <Made lamp={lamp} />
            <Collection lamp={lamp} leaving={leaving} />
            <Questions />
          </>
        )}
        {view === "pay" && <Pay lines={lines} details={details} onDetails={(part) => setDetails((now) => ({ ...now, ...part }))} onBack={() => travel("")} onOrder={() => travel("order", { replace: true, also: () => { setOrder({ lines, details }); setLines([]); } })} />}
        {view === "order" && <Thanks order={order} />}
        <Footer />
        <BasketPanel key={panel} open={place === "basket"} onClose={close} lines={lines} onLines={setLines} onPay={() => (view === "pay" ? close() : travel("pay", { also: () => setPanel(panel + 1) }))} />
        {flights.map((flight) => <FlyingLamp key={flight.id} flight={flight} target={() => basket.current} onLand={() => landed(flight.id)} />)}
      </div>
    </SampleFrame>
  );
}

/** Over the wall while there's a wall, and frosted once something passes under it. */
function Header({ over, lamp, children }: { over: boolean; lamp: Lamp; children: ReactNode }) {
  const bar = useRef<HTMLElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const look = () => {
      const stage = bar.current!.parentElement!.querySelector("[data-stage]")?.getBoundingClientRect();
      const wide = matchMedia("(width >= 48rem)").matches;
      setStuck(stage && !wide ? stage.top < 43 : scrollY > 8);
    };
    look();
    addEventListener("scroll", look, { passive: true });
    addEventListener("resize", look);
    return () => {
      removeEventListener("scroll", look);
      removeEventListener("resize", look);
    };
  }, [over]);
  return (
    <header ref={bar} data-stuck={stuck || undefined} className="candil-bar sticky top-11 z-20 -mb-14 h-14">
      <div className="layered relative mx-auto flex h-full items-center gap-2 px-4 sm:px-6">
        <a href="#" className="focus-ring me-auto flex items-center gap-2 rounded-item text-title font-semibold text-ink"><Beacon />Candil</a>
        <NavMenu
          label="Shop"
          items={[
            { label: "Lamps", content: <ul className="grid w-[min(34rem,calc(100vw-1rem))] grid-cols-2 gap-1 p-2 max-md:w-full sm:grid-cols-3">{collection.map((each) => <li key={each.id}><NavMenuLink href={`#${each.id}`} className={cn("[&>span]:flex-1", keyOf(each) === keyOf(lamp) && "bg-surface-3")} description={money(priceOf(each))}><StillLamp lamp={each} className="mb-2 h-32 rounded-mark" />{each.name}</NavMenuLink></li>)}</ul> },
            { label: "How it’s made", href: "#made" },
            { label: "Questions", href: "#questions" },
          ]}
        />
        {children}
      </div>
    </header>
  );
}

const Beacon = () => (
  <svg aria-hidden viewBox="0 0 20 24" className="h-6 w-5">
    <path d="M6 3.2h8L17.4 11H2.6Z" fill="var(--bisel-accent)" />
    <path d="M9 11.5h2l.5 6c.3 2 1.6 3 3.5 4H5c1.9-1 3.2-2 3.5-4Z" fill="currentColor" />
  </svg>
);

/** The lamp on its table, and beside it, or below it on a phone, whatever is said about it. */
function Scene({ stage, children }: { stage: ReactNode; children: ReactNode }) {
  return (
    <div className="candil-scene md:grid">
      <div data-stage className="candil-stage sticky top-11 z-10 h-[clamp(17rem,45dvh,26rem)] md:z-0 md:col-start-1 md:row-start-1 md:h-[clamp(36rem,calc(100dvh-2.75rem),62rem)] md:self-start"><div className="layered h-full">{stage}</div></div>
      <div className="candil-beside relative md:pointer-events-none md:z-1 md:col-start-1 md:row-start-1 md:flex md:justify-end md:px-6 md:pt-16 md:pb-6 lg:px-8">
        <div className="candil-column bg-surface md:pointer-events-auto md:w-(--candil-column) md:self-start md:rounded-dialog md:shadow-float">{children}</div>
      </div>
    </div>
  );
}

function Collection({ lamp, leaving }: { lamp: Lamp; leaving: string | null }) {
  return (
    <section id="collection" aria-labelledby="collection-title" className="scroll-mt-26 border-y border-line bg-well py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <h2 id="collection-title" className="text-display font-semibold text-ink">Six she makes often</h2>
        <p className="mt-2 mb-6 max-w-md text-body text-pretty text-ink-2">Press one and it’s on the table, ready to be changed. Prices are for the lamp as you see it.</p>
        <Carousel label="Lamps to start from" width="min(17.5rem, 78%)">
          {collection.map((each) => (
            <article key={each.id} className="press-wide relative flex h-full flex-col overflow-clip rounded-card lifted">
              <StillLamp lamp={each} travel={leaving === each.id ? "candil-big" : undefined} className="h-76 rounded-t-card" />
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="text-title font-semibold text-ink"><a href={`#${each.id}`} aria-current={keyOf(each) === keyOf(lamp) || undefined} draggable={false} className="outline-none after:absolute after:inset-0 after:rounded-card focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-focus">{each.name}</a></h3>
                  <span className="text-body font-medium text-ink tabular-nums">{money(priceOf(each))}</span>
                </div>
                <p className="mt-1 flex-1 text-body text-pretty text-ink-2">{each.about}</p>
                <p className="mt-3 text-small text-ink-3">{describe(each)}</p>
              </div>
            </article>
          ))}
        </Carousel>
      </div>
    </section>
  );
}

function Questions() {
  return (
    <section id="questions" aria-labelledby="questions-title" className="mx-auto grid max-w-6xl scroll-mt-26 gap-6 px-5 py-20 sm:px-8 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-14 lg:py-28">
      <div>
        <h2 id="questions-title" className="text-display font-semibold text-ink">Questions</h2>
        <p className="mt-2 max-w-sm text-body text-pretty text-ink-2">Anything else, write to <TextLink href="mailto:ines@candil.example">ines@candil.example</TextLink>. She answers in the evening, when the lathe is off.</p>
      </div>
      <Accordion name="questions" items={questions.map((each, index) => ({ ...each, defaultOpen: index === 0 }))} className="py-1" />
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-6xl gap-x-14 gap-y-6 px-5 py-10 text-small text-ink-3 sm:grid-cols-3 sm:px-8">
        <p><span className="block font-medium text-ink">Candil</span>Table lamps, made one at a time by Ines Falk.</p>
        <p><span className="block font-medium text-ink">The workshop</span>14 Cooper’s Yard, behind the bakery. The door is open while the lathe is running.</p>
        <p><span className="block font-medium text-ink">Hours</span>Tuesday to Saturday, ten to six. In August, mornings only.</p>
      </div>
    </footer>
  );
}

/** After ordering: the lamp, lit, with its number tied to the cord. */
function Thanks({ order }: { order: Order | null }) {
  const day = useDay();
  const locale = useLocale();
  const [on, setOn] = useState(true);
  if (!order) {
    return (
      <div className="mx-auto max-w-lg px-5 pt-40 pb-32 text-center">
        <h1 className="text-display font-semibold text-ink">No order here yet</h1>
        <p className="mt-2 mb-6 text-body text-ink-2">Once you’ve ordered a lamp, this page says how it’s coming along.</p>
        <Button variant="primary" onClick={() => travel("")}>Build a lamp</Button>
      </div>
    );
  }
  const { lines, details } = order;
  const short = (date: string) => formatDate(date, locale, { weekday: "short", day: "numeric", month: "short" });
  const collected = details.way === "collect";
  const { lamp } = lines[0];
  return (
    <Scene
      stage={<LiveLamp lamp={lamp} on={on} onToggle={() => setOn(!on)} travel={travelName(lamp)} tag={<Label name={details.name} />} />}
    >
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 p-5 sm:p-6">
        <div>
          <h1 className="text-display font-semibold text-balance wrap-anywhere text-ink">Thank you, {details.name.split(" ")[0]}</h1>
          <p className="mt-1 text-body text-pretty wrap-anywhere text-ink-2">Your order is number <span className="font-medium text-ink tabular-nums">{ORDER}</span>. {collected ? "It will be on the shelf by the door" : "It will be at your door"} on {day(details.day)}, and we’ll write to {details.email} on the way.</p>
        </div>
        <Steps
          vertical
          label="How it’s coming along"
          current={1}
          steps={[
            { label: "Ordered", description: short(TODAY) },
            { label: "On the lathe", description: "From tomorrow morning" },
            { label: "Lit for an evening, then packed", description: "The day before" },
            { label: collected ? "Ready for you" : "At your door", description: short(details.day) },
          ]}
        />
        <div className="border-t border-line pt-5">
          <Sums named lines={lines} collected={collected} />
        </div>
        <Button size="lg" onClick={() => travel("")}>Back to the shop</Button>
      </div>
    </Scene>
  );
}

/** A paper label on a loop of string. */
function Label({ name }: { name: string }) {
  const [given, ...rest] = name.split(" ");
  const who = `${given} ${rest.map((each) => each[0]).join("")}`.trim();
  return (
    <g>
      <path d="M0 -6C-3 10 4 16 0 27" fill="none" stroke="#8a7a5c" strokeWidth="1.2" />
      <g transform="translate(0 24) rotate(4)">
        <path d="M-9 0H9L24 14V74a4 4 0 0 1 -4 4H-20a4 4 0 0 1 -4 -4V14Z" fill="#1a120a" fillOpacity="0.2" transform="translate(2 3)" />
        <path d="M-9 0H9L24 14V74a4 4 0 0 1 -4 4H-20a4 4 0 0 1 -4 -4V14Z" fill="#efe3c8" />
        <circle cy="9" r="3.4" fill="#8a7a5c" />
        <text y="42" textAnchor="middle" fill="#3a2d1a" style={{ font: "600 17px var(--bisel-font)" }}>{ORDER}</text>
        <path d="M-15 50H15" stroke="#3a2d1a" strokeOpacity="0.3" />
        <text y="65" textAnchor="middle" fill="#3a2d1a" style={{ font: "500 9.5px var(--bisel-font)" }}>{who.length > 9 ? given.slice(0, 9) : who}</text>
      </g>
    </g>
  );
}

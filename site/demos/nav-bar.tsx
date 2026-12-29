import { Button, NavBar, NavMenuLink, Segmented, type NavBarProps, type NavMenuItem } from "@bisel/react";
import { Armchair, BookOpen, DoorOpen, Leaf, Table2, TreePine } from "lucide-react";
import { useState } from "react";

import { ChairPicture, DovetailPicture, GrainPicture, LogsPicture, PlanePicture, ShelvesPicture, TablePicture, WindowPicture } from "../parts/pictures.js";

const items: NavMenuItem[] = [
  {
    label: "Work",
    active: true,
    content: (
      <div className="grid gap-0.5 md:w-120 md:grid-cols-2 md:p-2">
        <NavMenuLink href="#tables" icon={<Table2 aria-hidden />} description="Dining, writing and side tables">Tables</NavMenuLink>
        <NavMenuLink href="#shelves" icon={<BookOpen aria-hidden />} description="Bookcases, built in or free">Shelving</NavMenuLink>
        <NavMenuLink href="#seats" icon={<Armchair aria-hidden />} description="Benches and window seats">Seats</NavMenuLink>
        <NavMenuLink href="#doors" icon={<DoorOpen aria-hidden />} description="Made to fit the frame you have">Doors</NavMenuLink>
      </div>
    ),
  },
  {
    label: "Timber",
    content: (
      <div className="grid gap-0.5 md:w-72 md:p-2">
        <NavMenuLink href="#oak" icon={<TreePine aria-hidden />} description="Hard, and darker each year">Oak</NavMenuLink>
        <NavMenuLink href="#ash" icon={<TreePine aria-hidden />} description="Pale, and bends well">Ash</NavMenuLink>
        <NavMenuLink href="#source" icon={<Leaf aria-hidden />} description="Four woods, all within a day’s drive">Where it comes from</NavMenuLink>
      </div>
    ),
  },
  { label: "Prices", href: "#prices" },
  { label: "Contact", href: "#contact" },
];

const brand = <a href="#home" className="focus-ring rounded-item">Holt & Kane</a>;
const pieces = [
  { picture: TablePicture, name: "Alder dining table", about: "Seats eight, and ten at a push" },
  { picture: ShelvesPicture, name: "Oak bookcase", about: "Built into an alcove that isn’t square" },
  { picture: ChairPicture, name: "Ash chair", about: "Steamed, bent and pegged" },
  { picture: WindowPicture, name: "Window seat", about: "With a lid, for blankets" },
  { picture: LogsPicture, name: "Next year’s oak", about: "Under cover since March" },
  { picture: DovetailPicture, name: "A drawer’s corner", about: "Walnut and oak, no nails" },
];

const Page = () => (
  <div className="mx-auto grid max-w-5xl gap-8 px-5 pt-6 pb-16">
    <p className="max-w-lg text-display font-semibold text-ink text-balance">Furniture for one house at a time</p>
    <ul className="grid gap-x-5 gap-y-8 sm:grid-cols-2">
      {pieces.map(({ picture: Picture, name, about }) => (
        <li key={name}>
          <div className="aspect-[4/3] overflow-hidden rounded-card"><Picture className="size-full" /></div>
          <p className="mt-3 font-medium text-ink">{name}</p>
          <p className="text-small text-ink-3">{about}</p>
        </li>
      ))}
    </ul>
  </div>
);

/** Scroll what’s under it. Everything it does goes by how far the page has gone, so it stops when you do and turns round with you. */
export function AsItScrolls() {
  const [variant, setVariant] = useState<NonNullable<NavBarProps["variant"]>>("floating");
  return (
    <div className="-m-5 w-[calc(100%+2.5rem)] sm:-m-8 sm:w-[calc(100%+4rem)]">
      <div key={variant} className="h-112 overflow-x-clip overflow-y-auto overscroll-contain">
        <NavBar variant={variant} label="Holt & Kane" brand={brand} items={items} actions={<Button size="sm" variant="primary">Ask for a price</Button>} />
        <Page />
      </div>
      <div className="flex justify-center border-t border-line p-4">
        <Segmented
          label="Variant"
          value={variant}
          onValueChange={setVariant}
          options={[{ value: "bar", label: "Bar" }, { value: "floating", label: "Floating" }, { value: "split", label: "Split" }, { value: "ink", label: "Ink" }]}
        />
      </div>
    </div>
  );
}

/** For something long. It gets out of the way on the way down, comes back at the first move up, and the line says how much has been read. */
export function ForReading() {
  return (
    <div className="-m-5 h-112 w-[calc(100%+2.5rem)] overflow-x-clip overflow-y-auto overscroll-contain sm:-m-8 sm:w-[calc(100%+4rem)]">
      <NavBar hides progress label="The Workshop Letter" brand={<a href="#letter" className="focus-ring rounded-item">The Workshop Letter</a>} items={[{ label: "Letters", href: "#letters", active: true }, { label: "Drawings", href: "#drawings" }, { label: "Write to us", href: "#write" }]} />
      <article className="mx-auto grid max-w-xl gap-5 px-5 pt-6 pb-20 text-title text-ink-2">
        <h3 className="text-display font-semibold text-ink text-balance">What a plane takes off, and what it leaves</h3>
        <PlanePicture className="aspect-[2/1] w-full rounded-card" />
        <p>Sandpaper scratches a board smooth. A plane cuts it smooth, and you can tell which by holding the board to a window: one is dull all over, and the other has a depth to it, as if the light went in a little way before it came back.</p>
        <p>The shaving should come off in one piece, as long as the board, and thin enough to read through. If it comes off in crumbs, the iron is blunt or you’re going against the grain. Turn the board round before you blame the iron.</p>
        <GrainPicture className="aspect-[2/1] w-full rounded-card" />
        <p>Round a knot the grain goes every way at once. Skew the plane, take less, and go at it from both sides. What you can’t plane you scrape, and what you can’t scrape you leave alone. Nobody has ever sent back a table because of a knot.</p>
        <p>When it’s right, stop. The last pass is the one people spoil things with. Oil it the same day, before the air has had time to raise the grain, and put it somewhere you’ll walk past it.</p>
      </article>
    </div>
  );
}

import { NavMenu, NavMenuLink, type NavMenuItem } from "@bisel/react";
import { Armchair, BookOpen, Building2, DoorOpen, Hammer, Leaf, Ruler, Table2, TreePine, Wrench } from "lucide-react";

const items: NavMenuItem[] = [
  {
    label: "Work",
    active: true,
    content: (
      <div className="grid gap-0.5 md:w-136 md:grid-cols-2 md:p-2">
        <NavMenuLink href="#tables" icon={<Table2 aria-hidden />} description="Dining, writing and side tables">Tables</NavMenuLink>
        <NavMenuLink href="#shelves" icon={<BookOpen aria-hidden />} description="Bookcases, built in or free">Shelving</NavMenuLink>
        <NavMenuLink href="#seats" icon={<Armchair aria-hidden />} description="Benches, stools and window seats">Seats</NavMenuLink>
        <NavMenuLink href="#doors" icon={<DoorOpen aria-hidden />} description="Made to fit the frame you have">Doors</NavMenuLink>
        <NavMenuLink href="#schools" icon={<Building2 aria-hidden />} description="For classrooms and libraries">Schools</NavMenuLink>
        <NavMenuLink href="#repairs" icon={<Wrench aria-hidden />} description="Old joints made good again">Repairs</NavMenuLink>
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
  {
    label: "Workshop",
    content: (
      <div className="grid gap-2 md:w-120 md:grid-cols-[1fr_12rem] md:p-2">
        <div className="grid content-start gap-0.5">
          <NavMenuLink href="#people" icon={<Hammer aria-hidden />} description="Six people and an apprentice">Who we are</NavMenuLink>
          <NavMenuLink href="#drawings" icon={<Ruler aria-hidden />} description="From a sketch to a cut list">How we draw</NavMenuLink>
        </div>
        <a href="#open-day" className="focus-ring grid content-end gap-1 rounded-item bg-accent-soft p-3.5 text-accent-ink max-md:mx-2 md:min-h-44">
          <span className="font-semibold">Open day</span>
          <span className="text-small">Saturday 16 January, from ten. Bring something to mend.</span>
        </a>
      </div>
    ),
  },
  { label: "Prices", href: "#prices" },
  { label: "Contact", href: "#contact" },
];

/** Move along the entries. The panel goes with the pointer and takes the size of what’s in it. On its way down to the panel the pointer can cross another entry. On a phone the entries are in a sheet. */
export function Site() {
  return (
    <div className="mb-40 flex w-full items-center justify-between gap-4 rounded-card py-2 ps-5 pe-3 lifted">
      <p className="truncate font-semibold text-ink">Holt & Kane</p>
      <NavMenu label="Holt & Kane" items={items} />
    </div>
  );
}

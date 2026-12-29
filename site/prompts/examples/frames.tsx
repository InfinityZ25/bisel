import { ActionBar, AppShell, AppearancePicker, AppearanceToggle, AutoSize, BackLink, BiselProvider, Breadcrumbs, Button, Card, ConfirmDialog, Contents, Decode, Dialog, Dock, DockTile, Field, FloatingBar, Form, FormActions, Glide, HoverCard, IconButton, InfoTip, Input, Island, IslandActivity, IslandPiece, Lightbox, LightboxPicture, MobileNav, Modal, NavBar, NavMenu, NavMenuLink, PageHeader, Panel, PanelSection, Places, Popover, Rail, Rearrange, Reveal, Sidebar, SidebarGroup, SidebarLink, Splitter, SplitterPane, SubmitButton, Swap, TabBar, TabLinks, Tabs, Ticker, Tooltip, TopBar, Veil } from "@bisel/react";
import { Clock, Hammer, Home, Settings, Users } from "lucide-react";
import { useState } from "react";

import { archive, remove, send } from "./handlers.js";

const places = [{ label: "Home", icon: <Home aria-hidden />, href: "/" }, { label: "Jobs", icon: <Hammer aria-hidden />, href: "/jobs" }, { label: "People", icon: <Users aria-hidden />, href: "/people" }];

const pictures = [{ src: "/bench.jpg", name: "The bench by the window" }, { src: "/table.jpg", name: "Alder table, seats eight" }, { src: "/joint.jpg", name: "Walnut into maple, cut by hand" }];

export const examples = {
  Ticker: () => {
    const [chairs, setChairs] = useState(4);
    return <p>{chairs} chairs, <Ticker className="font-semibold text-ink">{`$${(chairs * 420).toLocaleString("en-US")}`}</Ticker> <Button size="sm" onClick={() => setChairs(chairs + 1)}>One more</Button></p>;
  },
  Decode: () => <Decode>PLATFORM 4</Decode>,
  Reveal: () => {
    const [open, setOpen] = useState(false);
    return <><Button onClick={() => setOpen(!open)}>Add a note</Button><Reveal open={open}><Input aria-label="Note" /></Reveal></>;
  },
  Swap: () => {
    const [step, setStep] = useState(1);
    return <AutoSize><Swap id={step}>Step {step}</Swap><Button onClick={() => setStep(step + 1)}>Next</Button></AutoSize>;
  },
  Veil: () => <p>Signed in as <Veil label="the address" className="font-mono text-ink">mara@alder.example</Veil></p>,
  AutoSize: () => <AutoSize>As tall as whatever is in it</AutoSize>,
  Rearrange: () => {
    const [names, setNames] = useState(["Oak", "Ash", "Elm"]);
    return <><Button onClick={() => setNames([...names].sort())}>Sort</Button><Rearrange as="ul">{names.map((name) => <li key={name}>{name}</li>)}</Rearrange></>;
  },
  Glide: () => {
    const [day, setDay] = useState("Mon");
    return (
      <div className="relative isolate flex">
        <Glide watch={day} className="raised -z-1 rounded-item" />
        {["Mon", "Tue"].map((each) => <button key={each} type="button" data-selected={each === day || undefined} onClick={() => setDay(each)}>{each}</button>)}
      </div>
    );
  },
  Dialog: () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Rename</Button>
        <Dialog sheet open={open} onClose={() => setOpen(false)} title="Rename the piece">
          <Form onSubmit={() => setOpen(false)}>
            <Field label="Name" name="name"><Input required defaultValue="Alder dining table" /></Field>
            <FormActions><SubmitButton>Rename</SubmitButton></FormActions>
          </Form>
        </Dialog>
      </>
    );
  },
  ConfirmDialog: () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button variant="danger" onClick={() => setOpen(true)}>Delete…</Button>
        <ConfirmDialog open={open} onClose={() => setOpen(false)} tone="danger" title="Delete the oak bookcase?" description="This can’t be undone." confirmLabel="Delete it" onConfirm={remove} />
      </>
    );
  },
  Modal: () => {
    const [open, setOpen] = useState(false);
    return <><Button onClick={() => setOpen(true)}>Show the drawing</Button><Modal label="The drawing" dismissible open={open} onClose={() => setOpen(false)}><img src="/table.png" alt="The table from above" /></Modal></>;
  },
  Panel: () => {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Open the job</Button>
        <Panel open={open} onClose={() => setOpen(false)} eyebrow="Job" title="Alder dining table" actions={<Button variant="primary" onClick={send}>Send quote</Button>}>
          <PanelSection title="Notes">Third floor, no lift.</PanelSection>
        </Panel>
      </>
    );
  },
  PanelSection: () => <Panel open onClose={archive} title="Job 0142"><PanelSection title="Delivery" description="We call the day before.">19 February</PanelSection></Panel>,
  Popover: () => <Popover label="Dimensions" trigger={<Button>Size</Button>}>{({ close }) => <Form onSubmit={close}><Field label="Width" name="width"><Input type="number" suffix="cm" /></Field><SubmitButton>Set it</SubmitButton></Form>}</Popover>,
  Lightbox: () => (
    <Lightbox label="The workshop" className="grid grid-cols-3 gap-2">
      {pictures.map(({ src, name }) => <LightboxPicture key={src} name={name} className="aspect-square"><img src={src} alt="" /></LightboxPicture>)}
    </Lightbox>
  ),
  LightboxPicture: () => <Lightbox label="Pieces"><LightboxPicture name="Alder table" caption="Seats eight" className="aspect-3/2 w-60"><img src="/table.jpg" alt="" /></LightboxPicture></Lightbox>,
  ActionBar: () => {
    const [chosen, setChosen] = useState(["0142"]);
    return <ActionBar count={chosen.length} onClear={() => setChosen([])}><Button size="sm" onClick={archive}>Archive</Button></ActionBar>;
  },
  FloatingBar: () => {
    const [running, setRunning] = useState(true);
    return <FloatingBar id="timer" label="Timer">{running && <div className="flex items-center gap-3 px-4 py-2"><Ticker>12:45</Ticker><Button size="sm" onClick={() => setRunning(false)}>Stop</Button></div>}</FloatingBar>;
  },
  Tooltip: () => <Tooltip content="Three boards short"><Button>Oak</Button></Tooltip>,
  InfoTip: () => <Field label="Allowance" name="allowance" aside={<InfoTip>Extra timber, for what’s lost to the saw.</InfoTip>}><Input suffix="%" /></Field>,
  HoverCard: () => <HoverCard label="Harbour School" content="Twelve stools, due in March."><a href="/clients/harbour">Harbour School</a></HoverCard>,
  AppShell: () => (
    <AppShell
      sidebar={<Sidebar header="Holt & Kane"><SidebarLink href="/" icon={<Home aria-hidden />} current>Home</SidebarLink><SidebarLink href="/jobs" icon={<Hammer aria-hidden />} count={4}>Jobs</SidebarLink></Sidebar>}
      topBar={<TopBar title="Home" actions={<AppearanceToggle />} />}
      mobileNav={<MobileNav label="Main" items={[{ href: "/", label: "Home", icon: <Home aria-hidden />, current: true }, { href: "/jobs", label: "Jobs", icon: <Hammer aria-hidden /> }]} />}
    >
      <PageHeader title="Good morning" />
    </AppShell>
  ),
  Sidebar: () => <Sidebar header="Holt & Kane"><SidebarGroup label="Workshop"><SidebarLink href="/jobs" icon={<Hammer aria-hidden />} current>Jobs</SidebarLink></SidebarGroup></Sidebar>,
  SidebarGroup: () => <SidebarGroup label="Settings"><SidebarLink href="/settings" icon={<Settings aria-hidden />}>Workshop</SidebarLink></SidebarGroup>,
  SidebarLink: () => <SidebarLink href="/jobs" icon={<Hammer aria-hidden />} count={4} current>Jobs</SidebarLink>,
  TopBar: () => <TopBar title="Jobs" actions={<AppearanceToggle />} />,
  MobileNav: () => <MobileNav label="Main" items={[{ href: "/", label: "Home", icon: <Home aria-hidden />, current: true }]} />,
  PageHeader: () => <PageHeader above={<Breadcrumbs items={[{ label: "Jobs", href: "/jobs" }, { label: "Alder dining table" }]} />} title="Alder dining table" description="For Pilar Soto" actions={<><AppearanceToggle /><Button variant="primary" onClick={send}>Send quote</Button></>} />,
  Breadcrumbs: () => <Breadcrumbs items={[{ label: "Jobs", href: "/jobs" }, { label: "Alder dining table" }]} />,
  BackLink: () => <BackLink href="/jobs">Jobs</BackLink>,
  AppearanceToggle: () => <AppearanceToggle />,
  AppearancePicker: () => <Card title="Appearance"><AppearancePicker /></Card>,
  Tabs: () => <Tabs label="The job" defaultValue="notes" items={[{ value: "notes", label: "Notes", content: "Third floor." }, { value: "hours", label: "Hours", count: 31, content: "31 so far." }]} />,
  TabLinks: () => <TabLinks label="The job" current="/jobs/0142" items={[{ href: "/jobs/0142", label: "Notes" }, { href: "/jobs/0142/hours", label: "Hours" }]} />,
  NavMenu: () => <NavMenu label="Site" items={[{ label: "Pieces", content: <div className="grid w-80 gap-1"><NavMenuLink href="/tables" description="For six or for sixteen">Tables</NavMenuLink></div> }, { label: "About", href: "/about" }]} />,
  NavMenuLink: () => <NavMenu label="Site" items={[{ label: "Pieces", content: <NavMenuLink href="/chairs" icon={<Hammer aria-hidden />}>Chairs</NavMenuLink> }]} />,
  NavBar: () => <NavBar label="Site" brand={<a href="/">Holt & Kane</a>} variant="floating" items={[{ label: "Pieces", href: "/pieces", active: true }, { label: "About", href: "/about" }]} actions={<Button size="sm" variant="primary">Ask for a quote</Button>} />,
  Island: () => {
    const [drying, setDrying] = useState(true);
    return (
      <Island label="Going on now">
        {drying && (
          <IslandActivity
            id="glue"
            label="Glue drying on the oak bookcase"
            icon={<Clock aria-hidden />}
            compact={<IslandPiece name="left"><Ticker>24:12</Ticker></IslandPiece>}
            expanded={(close) => (
              <div className="flex items-center justify-between gap-6">
                <IslandPiece name="left" className="text-display font-semibold"><Ticker>24:12</Ticker></IslandPiece>
                <Button onClick={() => { close(); setDrying(false); }}>Take the clamps off</Button>
              </div>
            )}
          />
        )}
      </Island>
    );
  },
  IslandActivity: () => <Island label="Going on"><IslandActivity id="call" label="Call from Pilar Soto" urgent compact="Pilar Soto" expanded={<Button variant="primary">Answer</Button>} /></Island>,
  IslandPiece: () => <Island label="Playing"><IslandActivity id="song" label="Slow Water" compact={<IslandPiece name="cover"><img src="/cover.jpg" alt="" /></IslandPiece>} expanded={<IslandPiece name="cover"><img src="/cover.jpg" alt="" /></IslandPiece>} /></Island>,
  Dock: () => (
    <Dock
      label="Apps"
      defaultValue="jobs"
      items={[
        { id: "jobs", label: "Jobs", icon: <DockTile turn={0}><Hammer aria-hidden /></DockTile>, href: "/jobs" },
        { id: "people", label: "People", icon: <DockTile turn={120}><Users aria-hidden /></DockTile>, href: "/people" },
        "line",
        { id: "settings", label: "Settings", icon: <DockTile paint="ink"><Settings aria-hidden /></DockTile>, href: "/settings" },
      ]}
    />
  ),
  DockTile: () => <DockTile turn={120}><Hammer aria-hidden /></DockTile>,
  TabBar: () => {
    const [at, setAt] = useState("/");
    return <TabBar label="Main" places={places} value={at} onValueChange={setAt} />;
  },
  Rail: () => {
    const [at, setAt] = useState("/");
    return <Rail label="Main" places={places} value={at} onValueChange={setAt} />;
  },
  Places: () => {
    const [at, setAt] = useState("/");
    return <Places label="Main" places={places} value={at} onValueChange={setAt}><main className="p-6">The page</main></Places>;
  },
  Splitter: () => <Splitter name="inbox" className="h-96"><SplitterPane defaultSize={30} min={200} collapsible>The list</SplitterPane><SplitterPane>The message</SplitterPane></Splitter>,
  SplitterPane: () => <Splitter className="h-96"><SplitterPane min={160}>One</SplitterPane><SplitterPane>Two</SplitterPane></Splitter>,
  Contents: () => (
    <div className="grid gap-8 sm:grid-cols-[11rem_1fr]">
      <Contents offset={64} className="sticky top-16 self-start" items={[{ id: "timber", label: "Timber" }, { id: "oiling", label: "Oiling" }]} />
      <article>
        <h2 id="timber" className="scroll-mt-16">Timber</h2>
        <h2 id="oiling" className="scroll-mt-16">Oiling</h2>
      </article>
    </div>
  ),
  BiselProvider: () => <BiselProvider locale="es" link={({ href, ...props }) => <a href={href} {...props} />}><IconButton label="Ajustes"><Settings aria-hidden /></IconButton></BiselProvider>,
};

import { AppShell, Avatar, Facts, MobileNav, Sidebar, SidebarGroup, SidebarLink, TopBar } from "@bisel/react";
import { CalendarDays, FileText, Hammer, LayoutDashboard, Settings2, Users } from "lucide-react";
import { useState } from "react";

const places = [
  { href: "#home", label: "Home", icon: <LayoutDashboard aria-hidden /> },
  { href: "#jobs", label: "Jobs", icon: <Hammer aria-hidden />, count: 8 },
  { href: "#quotes", label: "Quotes", icon: <FileText aria-hidden /> },
  { href: "#clients", label: "Clients", icon: <Users aria-hidden /> },
  { href: "#calendar", label: "Calendar", icon: <CalendarDays aria-hidden /> },
];

/** The frame of an app. Fold the sidebar with the button at its foot, or with [. Its icons stay where they are, and each says its name when you point at it. On a narrow screen it gives way to the bar at the bottom. */
export function Frame() {
  const [at, setAt] = useState("#jobs");
  const place = places.find((each) => each.href === at);
  return (
    <AppShell
      inline
      className="h-[28rem] w-full rounded-card border border-line"
      sidebar={
        <Sidebar label="Workshop" header={<><span className="grid size-7 shrink-0 place-items-center rounded-item bg-accent text-small font-semibold text-on-accent">H</span><span className="font-semibold text-ink">Holt &amp; Kane</span></>}>
          <SidebarGroup label="Work">
            {places.map((each) => <SidebarLink key={each.href} href={each.href} icon={each.icon} count={each.count} current={at === each.href} onClick={() => setAt(each.href)}>{each.label}</SidebarLink>)}
          </SidebarGroup>
          <SidebarGroup label="Yours">
            <SidebarLink href="#settings" icon={<Settings2 aria-hidden />} current={at === "#settings"} onClick={() => setAt("#settings")}>Settings</SidebarLink>
          </SidebarGroup>
        </Sidebar>
      }
      topBar={<TopBar title={place?.label ?? "Settings"} actions={<Avatar name="Maren Holt" />} />}
      mobileNav={<div className="absolute inset-x-3 bottom-3 grid justify-items-center lg:hidden"><MobileNav inline label="Workshop, on a phone" items={places.slice(0, 4).map((each) => ({ ...each, current: each.href === at }))} /></div>}
    >
      <Facts items={[{ label: "Next to leave", value: "Oak bookcase" }, { label: "Where to", value: "Harbour School" }, { label: "Van", value: "Tuesday at ten" }]} />
    </AppShell>
  );
}

/** On a phone, up to five places within a thumb's reach. */
export function Phone() {
  const [at, setAt] = useState("#jobs");
  return (
    <div className="grid w-full justify-items-center" onClickCapture={(event) => setAt((event.target as Element).closest("a")?.getAttribute("href") ?? at)}>
      <MobileNav inline label="Workshop, within reach" items={places.slice(0, 4).map(({ href, label, icon }) => ({ href, label, icon, current: href === at }))} />
    </div>
  );
}

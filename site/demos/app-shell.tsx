import { MobileNav, Sidebar, SidebarGroup, SidebarLink } from "bisel";
import { CalendarDays, FileText, Hammer, LayoutDashboard, Users } from "lucide-react";
import { useState } from "react";

const places = [
  { href: "#home", label: "Home", icon: <LayoutDashboard aria-hidden /> },
  { href: "#jobs", label: "Jobs", icon: <Hammer aria-hidden />, count: 8 },
  { href: "#quotes", label: "Quotes", icon: <FileText aria-hidden /> },
  { href: "#clients", label: "Clients", icon: <Users aria-hidden /> },
  { href: "#calendar", label: "Calendar", icon: <CalendarDays aria-hidden /> },
];

/** The sidebar. Everything is flat except where you are: that one is raised. */
export function Menu() {
  const [at, setAt] = useState("#jobs");
  return (
    <div className="h-96 w-60 overflow-hidden rounded-card border border-line bg-canvas">
      <Sidebar label="Workshop" header={<span className="font-semibold">Holt &amp; Kane</span>}>
        <SidebarGroup label="Work">
          {places.map((place) => <SidebarLink key={place.href} href={place.href} icon={place.icon} count={place.count} current={at === place.href} onClick={() => setAt(place.href)}>{place.label}</SidebarLink>)}
        </SidebarGroup>
      </Sidebar>
    </div>
  );
}

/** On a phone, up to five places within a thumb's reach. */
export function Phone() {
  return <MobileNav inline label="Workshop, on a phone" items={places.slice(0, 4).map(({ href, label, icon }) => ({ href, label, icon, current: href === "#jobs" }))} />;
}

import { AppearancePicker, AppearanceToggle, BackLink, Badge, Breadcrumbs, Button, PageHeader } from "@bisel/react";

/** What this page is, and what can be done from it. */
export function Header() {
  return (
    <PageHeader
      className="w-full"
      above={<Breadcrumbs items={[{ label: "Jobs", href: "#jobs" }, { label: "In the shop", href: "#shop" }, { label: "JOB-0142" }]} />}
      title="Alder dining table"
      badge={<Badge dot tone="warn">Waiting for timber</Badge>}
      description="For Pilar Soto, promised for 19 February."
      actions={<><Button>Print the cut list</Button><Button variant="primary">Send to the shop</Button></>}
    />
  );
}

/** Back, by name. */
export function Back() {
  return <BackLink href="#jobs">All jobs</BackLink>;
}

/** Light, dark, or whatever the system says. The new one spreads from the button, and the sun turns into the moon. */
export function Appearance() {
  return (
    <>
      <AppearanceToggle />
      <AppearancePicker />
    </>
  );
}

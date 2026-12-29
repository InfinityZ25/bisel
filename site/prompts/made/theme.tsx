import { Button, Card, Field, Form, FormActions, IconButton, Input, Menu, MenuItem, MenuSeparator, Segmented, SubmitButton, Switch, Table, accentFromHex, edges, themeStyle, toast, type TableColumn, type Theme } from "@bisel/react";
import { MoreHorizontal } from "lucide-react";
import { useState } from "react";

/*
 * What the app looks like: brick (#a8452b) on warm paper, a serif everywhere, corners of
 * four pixels, thin lines and hardly a shadow. Its own header and its letter are below as
 * they were, with their classes and all. What's in the cards is Bisel's, wearing this.
 */
const look: Partial<Theme> = { ...accentFromHex("#a8452b"), highlight: 100, third: 190, paper: "main", tint: 2.2, shape: "square", round: 0.45, ...edges.fine, font: "serif" };

type Bed = { id: string; name: string; plant: string; sown: string };
const beds: Bed[] = [
  { id: "1", name: "By the wall", plant: "Broad beans", sown: "12 November" },
  { id: "2", name: "The long one", plant: "Garlic, and leeks after it", sown: "3 October" },
  { id: "3", name: "Under glass", plant: "Lettuce", sown: "20 January" },
];
const columns: TableColumn<Bed>[] = [
  { id: "name", header: "Bed", cell: ({ name }) => <span className="font-medium text-ink">{name}</span>, sortBy: ({ name }) => name },
  { id: "plant", header: "What’s in it", cell: ({ plant }) => plant },
  { id: "sown", header: "Since", cell: ({ sown }) => sown, numeric: true },
];
const own = `
.almanac { --brick: light-dark(#a8452b, #e39a80); --rule: light-dark(#d9cbb9, #4a3f36); font-family: "Iowan Old Style", Palatino, Georgia, serif; }
.almanac-head { display: flex; align-items: baseline; gap: 1.75rem; border-bottom: 3px double var(--rule); padding-block: 1.25rem 0.9rem; }
.almanac-name { font-size: 1.75rem; letter-spacing: -0.01em; color: var(--brick); }
.almanac-head a { color: inherit; text-underline-offset: 0.25em; } .almanac-head a[aria-current] { text-decoration: underline; text-decoration-color: var(--brick); text-decoration-thickness: 2px; }
.almanac-letter { font-size: 1.0625rem; line-height: 1.65; } .almanac-letter h2 { font-size: 1.625rem; line-height: 1.2; margin-bottom: 0.6rem; } .almanac-letter p + p { margin-top: 0.8rem; }
.almanac-letter p:first-of-type::first-letter { float: left; font-size: 3.4rem; line-height: 0.82; padding: 0.3rem 0.5rem 0 0; color: var(--brick); }`;

export default function Themed() {
  const [view, setView] = useState("winter");
  return (
    <div className="bisel-theme almanac min-h-dvh bg-canvas text-ink" style={themeStyle(look)}>
      <style>{own}</style>
      <div className="mx-auto max-w-5xl px-5 pb-10">
        <header className="almanac-head"><span className="almanac-name">Almanac</span><a href="#letters" aria-current="page">Letters</a><a href="#beds">Beds</a><a href="#seeds" className="max-sm:hidden">Seeds</a></header>
        <div className="mt-8 grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
          <article className="almanac-letter">
            <h2>What the frost is for</h2>
            <p>Garlic that hasn’t been cold doesn’t know it should divide. It wants six weeks of it, and this year it has had nine, so whatever else February does, there will be garlic.</p>
            <p>The beans by the wall have stopped at a hand’s height. Leave them. They’re not sulking, they’re making root, and they’ll be ahead of anything you sow in March.</p>
            <p>Lettuce under glass can be opened from eleven to three on days without wind.</p>
          </article>
          <div className="grid content-start gap-5">
            <Card
              flush
              title="The beds"
              actions={
                <Menu label="The beds" trigger={<IconButton size="sm" variant="ghost" label="More"><MoreHorizontal aria-hidden /></IconButton>}>
                  <MenuItem onSelect={() => toast("Printed, on paper")}>Print the plan</MenuItem><MenuItem onSelect={() => toast("Copied to next year")}>Copy to next year</MenuItem><MenuSeparator /><MenuItem tone="bad" onSelect={() => toast("They’re still there")}>Clear them all</MenuItem>
                </Menu>
              }
            >
              <Table label="Beds" columns={columns} rows={beds} rowId={(bed) => bed.id} narrow={({ plant, sown }) => <p className="text-small text-ink-2">{plant}, since {sown}</p>} />
            </Card>
            <Card title="The letter, by post" description="One a month, when there’s something to do.">
              <Form onSubmit={() => void toast.good("The next one is yours")}>
                <Segmented label="Which season" value={view} onValueChange={setView} options={[{ value: "winter", label: "Winter" }, { value: "spring", label: "Spring" }, { value: "all", label: "All year" }]} />
                <Field label="Email" name="email"><Input type="email" required placeholder="you@example.com" /></Field>
                <Switch end label="And when frost is coming" description="The evening before, by six." defaultChecked />
                <FormActions><Button>See the last one</Button><SubmitButton>Send it to me</SubmitButton></FormActions>
              </Form>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

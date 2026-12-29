import { Button, ButtonLink, ConfirmDialog, Dialog, Field, Form, IconButton, Input, Menu, MenuItem, MenuSeparator, Panel, PanelSection, Facts, SubmitButton, toast } from "@bisel/react";
import { Download, MapPin, MoreHorizontal, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

type Recording = { id: string; name: string; place: string; length: string; made: string };
const first: Recording[] = [
  { id: "r1", name: "Ice letting go", place: "Tarn Hollow", length: "4:12", made: "3 March, 06:40" },
  { id: "r2", name: "Rain on the greenhouse", place: "The old nursery", length: "21:08", made: "17 February, 22:15" },
  { id: "r3", name: "Swifts, going round the church tower again and again until dark", place: "Netherwick", length: "8:51", made: "2 July, 21:20" },
  { id: "r4", name: "Ferry, engine room", place: "Between the islands", length: "12:30", made: "9 May, 13:05" },
  { id: "r5", name: "The last bus", place: "Quarry Road", length: "1:47", made: "28 April, 23:52" },
];
/** Which one, and what's being done to it: one state in place of an open for each dialog of each row. */
type Doing = { what: "rename" | "details" | "delete"; id: string } | null;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function Recordings() {
  const [recordings, setRecordings] = useState(first);
  const [adding, setAdding] = useState(false);
  const [doing, setDoing] = useState<Doing>(null);
  // It stays the last one while its dialog closes, so that the words don't go before it does.
  const [about, setAbout] = useState(first[0]!);
  const start = (what: NonNullable<Doing>["what"], recording: Recording) => {
    setAbout(recording);
    setDoing({ what, id: recording.id });
  };
  const stop = () => setDoing(null);

  return (
    <main className="min-h-dvh bg-canvas px-4 py-10 text-ink sm:px-6">
      <div className="mx-auto max-w-3xl">
        <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div>
            <h1 className="text-heading font-semibold">Field recordings</h1>
            <p className="text-body text-ink-2">{recordings.length} of them, and an hour of wind nobody has named.</p>
          </div>
          <div className="flex gap-2">
            <Button icon={<Download aria-hidden />} onClick={() => toast("On its way to your downloads")}>Export</Button>
            <Button variant="primary" icon={<Plus aria-hidden />} onClick={() => setAdding(true)}>New recording</Button>
          </div>
        </header>
        <ul className="divide-y divide-line rounded-card edge bg-surface">
          {recordings.map((recording) => (
            <li key={recording.id} className="flex items-center gap-3 px-4 py-3">
              <IconButton size="sm" label={`Play ${recording.name}`} onClick={() => toast(`Playing “${recording.name}”`)}><Play aria-hidden /></IconButton>
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-medium">{recording.name}</p>
                <p className="text-small text-ink-2">{recording.place}</p>
              </div>
              <span className="text-small text-ink-2 tabular-nums">{recording.length}</span>
              <Menu label={recording.name} trigger={<IconButton size="sm" variant="ghost" label={`More about ${recording.name}`}><MoreHorizontal aria-hidden /></IconButton>}>
                <MenuItem icon={<Pencil aria-hidden />} onSelect={() => start("rename", recording)}>Rename</MenuItem>
                <MenuItem onSelect={() => start("details", recording)}>Details</MenuItem>
                <MenuSeparator />
                <MenuItem tone="bad" icon={<Trash2 aria-hidden />} onSelect={() => start("delete", recording)}>Delete</MenuItem>
              </Menu>
            </li>
          ))}
        </ul>
        <ButtonLink href="#map" variant="ghost" icon={<MapPin aria-hidden />} className="mt-3">See them on the map</ButtonLink>
      </div>

      <Dialog open={adding} onClose={() => setAdding(false)} title="New recording" description="It keeps the hour and the place from the file.">
        <Form
          onSubmit={(data) => {
            setRecordings((all) => [{ id: `r${Date.now()}`, name: String(data.get("name")), place: String(data.get("place")) || "Somewhere", length: "0:00", made: "Just now" }, ...all]);
            setAdding(false);
          }}
        >
          <Field label="Name" name="name"><Input required /></Field>
          <Field label="Where" name="place" optional><Input /></Field>
          <SubmitButton className="w-full">Add it</SubmitButton>
        </Form>
      </Dialog>

      <Dialog open={doing?.what === "rename"} onClose={stop} title="Rename it" description="Everyone who has the link sees the new name.">
        <Form
          key={about.id}
          onSubmit={(data) => {
            setRecordings((all) => all.map((one) => (one.id === about.id ? { ...one, name: String(data.get("name")) } : one)));
            stop();
          }}
        >
          <Field label="Name" name="name"><Input required defaultValue={about.name} /></Field>
          <SubmitButton className="w-full">Rename</SubmitButton>
        </Form>
      </Dialog>

      <Panel open={doing?.what === "details"} onClose={stop} dismissible eyebrow="Recording" title={about.name} actions={<Button onClick={stop}>Close</Button>}>
        <PanelSection title="What the file says">
          <Facts items={[{ label: "Where", value: about.place }, { label: "When", value: about.made }, { label: "How long", value: about.length }, { label: "Microphone", value: null }]} />
        </PanelSection>
      </Panel>

      <ConfirmDialog
        open={doing?.what === "delete"}
        onClose={stop}
        tone="danger"
        title="Delete this recording?"
        description={`“${about.name}” goes for everyone who has the link. There’s no other copy.`}
        confirmLabel="Delete it"
        onConfirm={async () => {
          await wait(600);
          setRecordings((all) => all.filter((one) => one.id !== about.id));
        }}
      />
    </main>
  );
}

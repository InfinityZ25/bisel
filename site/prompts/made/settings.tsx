import { AppearanceToggle, Avatar, Button, Card, ConfirmDialog, Dialog, EmptyState, Field, Form, FormActions, IconButton, Input, Menu, MenuItem, MenuSeparator, PageHeader, RadioGroup, RelativeTime, Select, SubmitButton, Switch, Table, toast, type TableColumn } from "@bisel/react";
import { MoreHorizontal, Send, Trash2 } from "lucide-react";
import { useState } from "react";

type Role = "owner" | "editor" | "reader";
type Person = { id: string; name: string; address: string; role: Role; seen: string };
const roles: Record<Role, string> = { owner: "Owner", editor: "Can edit", reader: "Can read" };
const now = Date.UTC(2027, 1, 3, 15, 30);
const ago = (hours: number) => new Date(now - hours * 3_600_000).toISOString();
const everyone: Person[] = [
  { id: "1", name: "Pilar Soto", address: "pilar@example.com", role: "owner", seen: ago(0.2) },
  { id: "2", name: "Idris Kane", address: "idris@example.com", role: "editor", seen: ago(3) },
  { id: "3", name: "Maximiliana Featherstonehaugh-Villavicencio de la Torre", address: "maximiliana.featherstonehaugh@example.com", role: "editor", seen: ago(26) },
  { id: "4", name: "Noémie Laurent", address: "noemie@example.com", role: "reader", seen: ago(24 * 19) },
];

const notices = [
  { id: "comments", label: "Comments", description: "When someone answers you, or says your name.", on: true },
  { id: "invites", label: "New people", description: "When someone you invited comes in.", on: true },
  { id: "summary", label: "Weekly summary", description: "Every Monday at nine, what changed and who did it.", on: false },
  { id: "news", label: "What’s new", description: "A letter now and then, never more than one a month.", on: false },
];

const Who = ({ name, address }: Person) => (
  <span className="flex max-w-72 min-w-0 items-center gap-3">
    <Avatar name={name} size="sm" />
    <span className="min-w-0"><span className="block truncate font-medium text-ink">{name}</span><span className="block truncate text-small text-ink-3">{address}</span></span>
  </span>
);

export default function Settings() {
  const [people, setPeople] = useState(everyone);
  const [on, setOn] = useState(() => Object.fromEntries(notices.map((each) => [each.id, each.on])));
  const [inviting, setInviting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [typed, setTyped] = useState("");
  const [gone, setGone] = useState(false);

  const change = (id: string, next: boolean) => {
    setOn((all) => ({ ...all, [id]: next }));
    // What’s new can’t be reached today: it goes back, and says so.
    if (id === "news" && next) setTimeout(() => { setOn((all) => ({ ...all, news: false })); toast.bad("That couldn’t be saved. Try again in a minute."); }, 600);
  };
  const actions = (person: Person) => (
    <Menu label={`Actions: ${person.name}`} trigger={<IconButton label={`Actions: ${person.name}`} variant="ghost" size="sm"><MoreHorizontal aria-hidden /></IconButton>}>
      <MenuItem icon={<Send aria-hidden />} onSelect={() => toast(`A new link is on its way to ${person.address}`)}>Send a new link</MenuItem>
      <MenuSeparator />
      <MenuItem tone="bad" icon={<Trash2 aria-hidden />} disabled={person.role === "owner"} onSelect={() => { setPeople((all) => all.filter((each) => each.id !== person.id)); toast.good(`${person.name} is out`, { action: { label: "Undo", onSelect: () => setPeople(people) } }); }}>Take them out</MenuItem>
    </Menu>
  );
  const role = (person: Person) => (
    <Select
      size="sm"
      aria-label={`What ${person.name} can do`}
      className="w-32"
      value={person.role}
      disabled={person.role === "owner"}
      onChange={(event) => {
        const next = event.target.value as Role;
        setPeople((all) => all.map((each) => (each.id === person.id ? { ...each, role: next } : each)));
        toast.good(next === "editor" ? `${person.name} can edit now` : `${person.name} can only read now`);
      }}
    >
      {(Object.keys(roles) as Role[]).filter((each) => each !== "owner" || person.role === "owner").map((each) => <option key={each} value={each}>{roles[each]}</option>)}
    </Select>
  );
  const columns: TableColumn<Person>[] = [
    { id: "name", header: "Name", cell: (person) => <Who {...person} />, sortBy: (person) => person.name },
    { id: "role", header: "Can do", cell: role, sortBy: ({ role }) => role },
    { id: "seen", header: "Last here", cell: ({ seen }) => <RelativeTime date={seen} />, sortBy: ({ seen }) => seen },
    { id: "more", header: "Actions", hideHeader: true, cell: actions, width: "3rem" },
  ];

  if (gone) return <main className="grid min-h-dvh place-items-center px-4"><EmptyState title="Holloway Studio is gone" action={<Button onClick={() => setGone(false)}>Start another</Button>}>Its files went with it. Everyone who was in it has a letter that says so.</EmptyState></main>;

  return (
    <main className="mx-auto grid w-full max-w-3xl gap-4 px-4 py-8">
      <PageHeader title="Settings" description="Holloway Studio, for everyone in it." actions={<AppearanceToggle />} className="mb-2" />

      <Card title="Workspace">
        <Form
          onSubmit={(data) => {
            if (data.get("address") === "studio") return { address: "That one is taken. Try another." };
            toast.good("Saved");
          }}
        >
          <Field label="Name" name="name"><Input required defaultValue="Holloway Studio" /></Field>
          <Field label="Address" name="address" hint="Links people already have go on working."><Input required prefix="holloway.example/" defaultValue="studio-1" pattern="[a-z0-9\-]+" /></Field>
          <Field label="Language" name="language"><Select defaultValue="en"><option value="en">English</option><option value="es">Español</option><option value="fr">Français</option></Select></Field>
          <FormActions><SubmitButton>Save changes</SubmitButton></FormActions>
        </Form>
      </Card>

      <Card title="Notifications" description="Each applies as soon as you change it.">
        <div className="-my-3 divide-y divide-line">
          {notices.map(({ id, label, description }) => <div key={id} className="py-3"><Switch end label={label} description={description} checked={on[id]} onCheckedChange={(next) => change(id, next)} /></div>)}
        </div>
      </Card>

      <Card flush title="People" actions={<Button size="sm" onClick={() => setInviting(true)}>Invite</Button>}>
        <Table
          label="People"
          rows={people}
          rowId={(person) => person.id}
          columns={columns}
          narrow={(person) => (
            <div className="mt-1.5 flex items-center gap-3 ps-9 text-small text-ink-3">
              {role(person)}<RelativeTime date={person.seen} /><span className="ms-auto">{actions(person)}</span>
            </div>
          )}
        />
      </Card>

      <Card title="Delete this workspace" actions={<Button variant="danger" onClick={() => { setTyped(""); setDeleting(true); }}>Delete…</Button>}>
        <p className="text-ink-2">Its 214 files, their history and everyone’s comments go with it.</p>
      </Card>

      <Dialog sheet open={inviting} onClose={() => setInviting(false)} title="Invite someone" description="They get a link that works for a week.">
        <Form
          onSubmit={(data) => {
            const address = String(data.get("address"));
            if (people.some((each) => each.address === address)) return { address: "They’re here already." };
            setPeople((all) => [...all, { id: address, name: address.split("@")[0], address, role: data.get("role") as Role, seen: ago(0) }]);
            setInviting(false);
            toast.good(`The invitation is on its way to ${address}`);
          }}
        >
          <Field label="Email" name="address"><Input type="email" required autoComplete="off" /></Field>
          <RadioGroup name="role" label="What they can do" defaultValue="editor" options={[{ value: "editor", label: "Edit", description: "Change files, and leave comments." }, { value: "reader", label: "Read", description: "Look, and leave comments." }]} />
          <FormActions><SubmitButton>Send it</SubmitButton></FormActions>
        </Form>
      </Dialog>
      <ConfirmDialog open={deleting} onClose={() => setDeleting(false)} tone="danger" title="Delete Holloway Studio?" description="Its 214 files go with it, and nobody can bring them back." confirmLabel="Delete it" disabled={typed.trim() !== "Holloway Studio"} onConfirm={() => setGone(true)}>
        <Field label="Type its name to go on" hint="Holloway Studio"><Input value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" /></Field>
      </ConfirmDialog>
    </main>
  );
}

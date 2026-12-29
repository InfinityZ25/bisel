import { Button, CommandPalette, Kbd, toast, type Command } from "@bisel/react";
import { Calendar, FileText, Hammer, Plus, Search, Users } from "lucide-react";
import { useState } from "react";

const commands: Command[] = [
  { id: "jobs", label: "Jobs", group: "Go to", icon: <Hammer aria-hidden />, onSelect: () => toast("Jobs") },
  { id: "clients", label: "Clients", group: "Go to", icon: <Users aria-hidden />, onSelect: () => toast("Clients") },
  { id: "calendar", label: "Calendar", group: "Go to", icon: <Calendar aria-hidden />, onSelect: () => toast("Calendar") },
  { id: "new-job", label: "New job", group: "Do", keywords: "create add", icon: <Plus aria-hidden />, shortcut: "N", onSelect: () => toast.good("Job created") },
  { id: "new-quote", label: "New quote", group: "Do", keywords: "create add price", icon: <FileText aria-hidden />, onSelect: () => toast.good("Quote created") },
];

/** Stands in for your server. */
async function findJobs(text: string): Promise<Command[]> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  return ["Alder dining table", "Oak bookcase", "Walnut writing desk", "Ash bench"]
    .filter((name) => name.toLowerCase().includes(text.toLowerCase()))
    .map((name) => ({ id: name, label: name, group: "Jobs", detail: "In the shop", icon: <Hammer aria-hidden />, onSelect: () => toast(name) }));
}

/** Everything, by name. What you know comes at once; what the server finds joins it, and the panel follows the results without holding up your typing. Opened from the keyboard, it's simply there. */
export function Palette() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button icon={<Search aria-hidden />} onClick={() => setOpen(true)} className="text-ink-3">
        Search… <Kbd className="ms-6">/</Kbd>
      </Button>
      <CommandPalette open={open} onOpenChange={setOpen} commands={commands} search={findJobs} placeholder="Search jobs, clients, actions" hotkey={false} />
    </>
  );
}

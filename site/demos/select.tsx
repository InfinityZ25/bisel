import { Combobox, Field, Select, type ComboboxOption } from "@bisel/react";

const clients: ComboboxOption[] = [
  { value: "1", label: "Pilar Soto", detail: "Harbour Street 12" },
  { value: "2", label: "Idris Kane", detail: "The Old Mill" },
  { value: "3", label: "Noémie Laurent", detail: "Quay 4, floor 2" },
  { value: "4", label: "Tomás Vidal", detail: "Orchard Lane 8" },
  { value: "5", label: "Café Tramuntana", detail: "Market Square" },
  { value: "6", label: "Harbour School", detail: "Harbour Street 40" },
];

/** The platform's own list, in Bisel's frame. Best for up to a dozen options, and best of all on a phone. */
export function Native() {
  return (
    <div className="w-full max-w-sm">
      <Field label="Timber">
        <Select placeholder="Choose a timber">
          <option>Alder</option>
          <option>Ash</option>
          <option>Oak</option>
          <option>Walnut</option>
        </Select>
      </Field>
    </div>
  );
}

/** A select you can type into. Every word counts, in any order, accents aside: try "noemie", or "harbour 40". */
export function Searchable() {
  return (
    <div className="w-full max-w-sm">
      <Field label="Client"><Combobox options={clients} placeholder="Search clients" clearable defaultValue="2" /></Field>
    </div>
  );
}

/** Stands in for your server. */
async function findClients(text: string): Promise<ComboboxOption[]> {
  await new Promise((resolve) => setTimeout(resolve, 400));
  return clients.filter((client) => client.label.toLowerCase().includes(text.toLowerCase()));
}

/** Options from a server. It asks after a short pause and drops answers that arrive too late. */
export function Remote() {
  return (
    <div className="w-full max-w-sm">
      <Field label="Client"><Combobox search={findClients} placeholder="Search clients" /></Field>
    </div>
  );
}

import { AmountInput, Checkbox, DateInput, Field, FieldRow, Form, FormActions, FormSection, Input, RadioGroup, Select, SubmitButton, Switch, Textarea, toast } from "bisel";

/** Checked where it's typed. The rules are the ones the fields already carry; send it empty and each says what it needs, in place. The first takes the focus. */
export function Checked() {
  return (
    <Form
      className="w-full max-w-md"
      onSubmit={async (data) => {
        await new Promise((resolve) => setTimeout(resolve, 900));
        if (data.get("email") === "maren@example.com") return { email: "Maren already has an account. Try signing in." };
        toast.good("Client added");
      }}
    >
      <Field label="Name" name="name"><Input required autoComplete="off" /></Field>
      <Field label="Email" name="email" hint="Quotes and drawings go here. Try maren@example.com."><Input type="email" required autoComplete="off" /></Field>
      <Field label="Notes" name="notes" optional><Textarea /></Field>
      <FormActions><SubmitButton>Add client</SubmitButton></FormActions>
    </Form>
  );
}

/** A long form in sections. The words sit beside the fields when there's room, and above when there isn't. */
export function Sections() {
  return (
    <Form className="w-full gap-6" onSubmit={() => void toast.good("Job saved")}>
      <FormSection title="The piece" description="What the client sees on the quote.">
        <Field label="Title" name="title"><Input defaultValue="Alder dining table" required /></Field>
        <FieldRow>
          <Field label="Timber" name="timber"><Select defaultValue="alder"><option value="alder">Alder</option><option value="oak">Oak</option><option value="walnut">Walnut</option></Select></Field>
          <Field label="Price" name="price"><AmountInput defaultValue={2480} currency="$" /></Field>
        </FieldRow>
      </FormSection>
      <FormSection title="Delivery" description="We call the day before.">
        <Field label="Promised for" name="due"><DateInput defaultValue="2027-02-19" /></Field>
        <RadioGroup name="how" label="How" defaultValue="van" options={[{ value: "van", label: "Our van" }, { value: "pickup", label: "The client collects it" }]} />
        <Checkbox name="assembly" label="Assemble it on site" description="Adds half a day." />
        <Switch name="updates" defaultChecked label="Send the client photos as it goes" />
      </FormSection>
      <FormActions><SubmitButton /></FormActions>
    </Form>
  );
}

/** A hint before, an error instead. The two never stack. */
export function Messages() {
  return (
    <div className="grid w-full max-w-md gap-4">
      <Field label="Job number" hint="On the tag tied to the timber."><Input placeholder="JOB-0142" /></Field>
      <Field label="Job number" error="There’s no job 0199. The last one is 0142."><Input defaultValue="JOB-0199" /></Field>
    </div>
  );
}

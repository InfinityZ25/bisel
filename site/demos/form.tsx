import { useState } from "react";

import { AmountInput, AutoSize, Button, Checkbox, ColorPicker, Combobox, DateInput, DateRangeInput, Dial, Field, FieldRow, FileUpload, Form, FormActions, FormSection, Input, NumberStepper, PinInput, RadioGroup, RangeSlider, Rating, Segmented, Select, Slider, SubmitButton, Switch, TagPicker, Textarea, toast, WheelPicker } from "@bisel/react";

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

/** Every control, in one form. They all send a value under their name, go back when the form is reset, and are switched off by a fieldset around them. Change some and send it. */
export function Everything() {
  const [off, setOff] = useState(false);
  const [sent, setSent] = useState<[string, string][]>([]);
  return (
    <div className="grid w-full gap-6 lg:grid-cols-[minmax(0,1fr)_11rem]">
      <Form
        aria-label="Every control"
        onSubmit={(data) => setSent([...data].map(([name, value]) => [name, value instanceof File ? value.name : value]))}
      >
        <fieldset disabled={off} className="grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,12.5rem),1fr))] items-start gap-x-6 gap-y-5">
          <Field label="Title" name="title"><Input id="job-title" defaultValue="Alder table" /></Field>
          <Field label="Timber" name="timber"><Select defaultValue="alder"><option value="alder">Alder</option><option value="oak">Oak</option></Select></Field>
          <Field label="Price" name="price"><AmountInput defaultValue={2480} currency="$" /></Field>
          <Field label="Client" name="client"><Combobox defaultValue="harbour" options={[{ value: "harbour", label: "Harbour School" }, { value: "cafe", label: "Café Tramuntana" }]} /></Field>
          <Field label="Tags" name="tags"><TagPicker defaultValue={["Oak"]} options={[{ name: "Oak" }, { name: "Rush" }]} /></Field>
          <Field label="Promised for" name="due"><DateInput defaultValue="2027-02-19" /></Field>
          <Field label="In the workshop" name="dates"><DateRangeInput defaultValue={{ from: "2027-02-01", to: "2027-02-12" }} /></Field>
          <Field label="How many" name="count"><NumberStepper defaultValue={2} min={1} max={12} /></Field>
          <Field label="Finish" name="finish"><Slider defaultValue={40} /></Field>
          <Field label="Between" name="between"><RangeSlider label="Between" defaultValue={[20, 60]} /></Field>
          <Field label="Humidity" name="humidity"><Dial defaultValue={45} /></Field>
          <Field label="Colour" name="colour"><ColorPicker defaultValue="#c98a3d" /></Field>
          <Field label="Kind" name="kind"><Segmented label="Kind" defaultValue="new" options={[{ value: "new", label: "New" }, { value: "repair", label: "Repair" }]} /></Field>
          <Field label="Service" name="service"><Rating label="Service" defaultValue={4} /></Field>
          <Field label="Day" name="day"><WheelPicker label="Day" defaultValue="Tuesday" options={["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]} /></Field>
          <RadioGroup name="delivery" label="Delivery" defaultValue="van" options={[{ value: "van", label: "Our van" }, { value: "pickup", label: "Collected" }]} />
          <Field label="Gate code" name="gate"><PinInput length={4} defaultValue="1428" /></Field>
          <Field label="Drawings" name="drawings"><FileUpload multiple /></Field>
          <Checkbox name="assembly" label="Assemble it on site" />
          <Switch name="updates" defaultChecked label="Send photos as it goes" />
        </fieldset>
        <FormActions>
          <Button variant="ghost" onClick={() => setOff(!off)}>{off ? "Switch the fields on" : "Switch the fields off"}</Button>
          <Button type="reset">Reset</Button>
          <SubmitButton>Send</SubmitButton>
        </FormActions>
      </Form>
      <AutoSize>
        <h3 className="text-small font-medium text-ink-2">What was sent</h3>
        {sent.length === 0 && <p className="mt-1 text-small text-ink-3">Nothing yet.</p>}
        <dl aria-label="What was sent" className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-small">
          {sent.map(([name, value], at) => (
            <div key={at} className="contents">
              <dt className="text-ink-3">{name}</dt>
              <dd className="truncate text-ink">{value || "empty"}</dd>
            </div>
          ))}
        </dl>
      </AutoSize>
    </div>
  );
}

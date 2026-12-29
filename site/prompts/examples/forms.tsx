import { AmountInput, Calendar, Checkbox, ColorPicker, ColorSwatches, Combobox, DateInput, DateRangeInput, Dial, Fader, Field, FieldRow, FileIcon, FileList, FileName, FileRow, FileUpload, FilterBar, FilterSelect, Form, FormActions, FormSection, Input, NumberStepper, PasswordInput, PinInput, RadioGroup, RangeCalendar, RangeSlider, Rating, SearchInput, Segmented, Select, Slider, SubmitButton, Switch, TagPicker, Textarea, WheelPicker, WheelPickerGroup, toast, type DateRange, type TagOption } from "@bisel/react";
import { useState } from "react";

export const examples = {
  Form: () => (
    <Form
      onSubmit={async (data) => {
        const answer = await fetch("/clients", { method: "POST", body: data });
        if (answer.status === 409) return { email: "That address already has an account." };
        toast.good("Client added");
      }}
    >
      <Field label="Name" name="name"><Input required /></Field>
      <Field label="Email" name="email"><Input type="email" required /></Field>
      <FormActions><SubmitButton>Add client</SubmitButton></FormActions>
    </Form>
  ),
  Field: () => <Field label="Email" name="email" hint="Quotes go here."><Input type="email" required /></Field>,
  FieldRow: () => (
    <FieldRow>
      <Field label="First name" name="first"><Input /></Field>
      <Field label="Last name" name="last"><Input /></Field>
    </FieldRow>
  ),
  FormSection: () => <FormSection title="Delivery" description="We call the day before."><Field label="Day" name="day"><DateInput /></Field></FormSection>,
  FormActions: () => <FormActions><SubmitButton>Save changes</SubmitButton></FormActions>,
  SubmitButton: () => <Form onSubmit={() => {}}><SubmitButton>Send quote</SubmitButton></Form>,
  Input: () => <Field label="Client" name="client" hint="As it goes on the quote."><Input required autoComplete="organization" /></Field>,
  Textarea: () => <Field label="Notes" name="notes"><Textarea rows={3} /></Field>,
  AmountInput: () => {
    const [price, setPrice] = useState<number | null>(2480);
    return <AmountInput aria-label="Price" currency="$" value={price} onValueChange={setPrice} />;
  },
  SearchInput: () => {
    const [text, setText] = useState("");
    return <SearchInput aria-label="Search jobs" value={text} onValueChange={setText} shortcut="/" />;
  },
  PasswordInput: () => <Field label="Password" name="password"><PasswordInput autoComplete="current-password" required /></Field>,
  PinInput: () => {
    const [problem, setProblem] = useState<string>();
    const check = async (code: string) => {
      const answer = await fetch("/codes", { method: "POST", body: code });
      setProblem(answer.ok ? undefined : "That isn’t the code. Check the latest message.");
      return answer.ok;
    };
    return <Field label="The code we sent to your phone" error={problem}><PinInput length={6} every={3} onComplete={check} onValueChange={(code) => code && setProblem(undefined)} /></Field>;
  },
  Select: () => (
    <Field label="Timber" name="timber">
      <Select defaultValue="alder">
        <option value="alder">Alder</option>
        <option value="oak">Oak</option>
      </Select>
    </Field>
  ),
  Combobox: () => {
    const [client, setClient] = useState<string | null>(null);
    return <Combobox aria-label="Client" value={client} onValueChange={(value) => setClient(value)} options={[{ value: "harbour", label: "Harbour School" }, { value: "cafe", label: "Café Tramuntana" }]} />;
  },
  TagPicker: () => {
    const [all, setAll] = useState<TagOption[]>([{ name: "Oak" }, { name: "Repair" }, { name: "Rush", color: "red" }]);
    const [tags, setTags] = useState(["Oak"]);
    return <Field label="Tags"><TagPicker options={all} value={tags} onValueChange={setTags} onCreate={(name) => setAll([...all, { name }])} /></Field>;
  },
  Checkbox: () => <Checkbox name="assembly" label="Assemble it on site" description="Adds half a day." />,
  RadioGroup: () => <RadioGroup name="how" label="How it leaves" defaultValue="van" options={[{ value: "van", label: "Our van" }, { value: "pickup", label: "They collect it" }]} />,
  Switch: () => {
    const [on, setOn] = useState(true);
    return <Switch end label="Weekly summary" description="Every Monday at nine." checked={on} onCheckedChange={setOn} />;
  },
  Slider: () => {
    const [width, setWidth] = useState(60);
    return <Slider aria-label="Width" min={40} max={120} value={width} onValueChange={setWidth} format={(value) => `${value} cm`} />;
  },
  RangeSlider: () => <RangeSlider label="Price" max={5000} step={100} defaultValue={[500, 2500]} format={(value) => `$${value}`} />,
  Fader: () => <Fader aria-label="Drums" defaultValue={70} />,
  Dial: () => {
    const [warmth, setWarmth] = useState(21);
    return <Dial aria-label="Heating" look="ring" min={14} max={28} value={warmth} onValueChange={setWarmth} format={(value) => `${value} °C`}>{warmth}°</Dial>;
  },
  ColorPicker: () => {
    const [colour, setColour] = useState("#c98a3d");
    return <ColorPicker label="Shade" value={colour} onValueChange={setColour} />;
  },
  ColorSwatches: () => <ColorSwatches label="Shade" defaultValue="#c98a3d" options={[{ value: "#c98a3d", label: "Honey" }, { value: "#3d6f5c", label: "Moss" }]} />,
  NumberStepper: () => {
    const [chairs, setChairs] = useState(4);
    return <NumberStepper aria-label="Chairs" min={1} max={12} value={chairs} onValueChange={setChairs} />;
  },
  WheelPicker: () => <WheelPicker label="Day" defaultValue="Tuesday" options={["Monday", "Tuesday", "Wednesday"]} />,
  WheelPickerGroup: () => (
    <WheelPickerGroup label="Starts at">
      <WheelPicker label="Hour" loop defaultValue="09" options={["08", "09", "10", "11"]} />
      <WheelPicker label="Minute" loop defaultValue="30" options={["00", "15", "30", "45"]} />
    </WheelPickerGroup>
  ),
  Rating: () => <Rating label="The service" name="service" defaultValue={4} />,
  Segmented: () => {
    const [view, setView] = useState<"list" | "board">("list");
    return <Segmented label="View" value={view} onValueChange={setView} options={[{ value: "list", label: "List" }, { value: "board", label: "Board" }]} />;
  },
  DateInput: () => <Field label="Promised for" name="due"><DateInput min="2027-01-04" /></Field>,
  Calendar: () => {
    const [day, setDay] = useState<string | null>("2027-02-19");
    return <Calendar aria-label="Delivery" value={day} onValueChange={setDay} />;
  },
  DateRangeInput: () => {
    const [dates, setDates] = useState<DateRange | null>({ from: "2027-02-01", to: "2027-02-12" });
    return <Field label="Hours between"><DateRangeInput value={dates} onValueChange={setDates} presets={[{ label: "February", range: { from: "2027-02-01", to: "2027-02-28" } }, { label: "This quarter", range: { from: "2027-01-01", to: "2027-03-31" } }]} /></Field>;
  },
  RangeCalendar: () => <RangeCalendar aria-label="Holiday" defaultValue={{ from: "2027-08-02", to: "2027-08-13" }} />,
  FileUpload: () => {
    const [files, setFiles] = useState<File[]>([]);
    return <FileUpload aria-label="Drawings" accept=".pdf,image/*" maxSize={10_000_000} value={files} onValueChange={setFiles} hint="PDF or pictures, up to 10 MB" />;
  },
  FileList: () => <FileList label="Drawings"><FileRow name="Alder table, final.pdf" size={184_000} href="/files/table.pdf" /></FileList>,
  FileRow: () => <FileList label="Uploads"><FileRow name="Oak bookcase.pdf" size={2_400_000} progress={60} /></FileList>,
  FileName: () => <FileName name="Alder table, final drawing, revised.pdf" />,
  FileIcon: () => <FileIcon name="Alder table.pdf" className="size-4" />,
  FilterBar: () => {
    const [text, setText] = useState("");
    const [status, setStatus] = useState<"" | "quoted" | "delivered">("");
    return (
      <FilterBar active={Boolean(text || status)} onClear={() => { setText(""); setStatus(""); }} aside="12 jobs">
        <SearchInput aria-label="Search jobs" value={text} onValueChange={setText} />
        <FilterSelect label="Status" all="Any" value={status} onValueChange={setStatus} options={[{ value: "quoted", label: "Quoted" }, { value: "delivered", label: "Delivered" }]} />
      </FilterBar>
    );
  },
  FilterSelect: () => {
    const [status, setStatus] = useState<"" | "quoted" | "delivered">("");
    return <FilterSelect label="Status" all="Any" value={status} onValueChange={setStatus} options={[{ value: "quoted", label: "Quoted" }, { value: "delivered", label: "Delivered" }]} />;
  },
};

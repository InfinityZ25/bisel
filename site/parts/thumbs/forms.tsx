import { Checkbox, ColorSwatches, Combobox, DateInput, DateRangeInput, Dial, FileList, FileRow, FilterSelect, Input, NumberStepper, PinInput, RadioGroup, Rating, Segmented, Select, Slider, Switch, TagPicker, ToggleButton, WheelPicker, WheelPickerGroup } from "@bisel/react";
import type { ReactNode } from "react";

import { Row, none } from "./pieces.js";

export const thumbs: Record<string, ReactNode> = {
  form: <div className="grid w-56 gap-1.5"><span className="text-small font-medium text-ink-2">Email</span><Input aria-label="Email" aria-invalid defaultValue="maren@" /><span className="text-small text-bad">Add what comes after the @.</span></div>,
  input: <div className="w-56"><Input aria-label="Length" defaultValue="2200" suffix="mm" /></div>,
  "pin-input": <PinInput aria-label="Code" length={4} defaultValue="246" />,
  select: <div className="grid w-56 gap-2.5"><Select aria-label="Timber" defaultValue="alder"><option value="alder">Alder</option></Select><Combobox aria-label="Client" options={[{ value: "pilar", label: "Pilar Soto" }]} value="pilar" onValueChange={none} /></div>,
  "tag-picker": <div className="w-60"><TagPicker aria-label="Tags" value={["Oak", "Outdoor"]} onValueChange={none} options={[{ name: "Oak", color: "orange" }, { name: "Outdoor", color: "green" }]} /></div>,
  checkbox: <div className="grid gap-2.5"><Checkbox label="Sanded" defaultChecked /><Checkbox label="Oiled" indeterminate /><Checkbox label="Delivered" /></div>,
  "radio-group": <RadioGroup label="Finish" name="thumb-finish" defaultValue="oil" options={[{ value: "oil", label: "Oil" }, { value: "wax", label: "Wax" }]} />,
  switch: <Row><Switch aria-label="On" defaultChecked /><Switch aria-label="Off" /></Row>,
  slider: <div className="w-52"><Slider aria-label="Width" defaultValue={62} /></div>,
  dial: <Row><Dial aria-label="Tone" size={64} defaultValue={68} /><Dial aria-label="Balance" size={64} min={-50} max={50} origin={0} defaultValue={-20} /></Row>,
  "color-picker": <ColorSwatches label="Shade" defaultValue="#b8674a" options={["#d19a35", "#b8674a", "#67764a", "#52677a"].map((value) => ({ value, label: value }))} />,
  stepper: <NumberStepper aria-label="Chairs" defaultValue={6} />,
  "wheel-picker": <WheelPickerGroup label="Time"><WheelPicker rows={3} label="Hour" options={["06", "07", "08"]} defaultValue="07" /><WheelPicker rows={3} label="Minute" options={["15", "30", "45"]} defaultValue="30" /></WheelPickerGroup>,
  rating: <Rating label="How was it?" defaultValue={4} />,
  segmented: <Segmented label="View" value="board" onValueChange={none} options={[{ value: "board", label: "Board" }, { value: "list", label: "List" }, { value: "month", label: "Month" }]} />,
  "date-input": <div className="w-48"><DateInput aria-label="Due" defaultValue="2027-02-19" /></div>,
  "date-range": <div className="w-64"><DateRangeInput label="Workshop closed" defaultValue={{ from: "2027-02-10", to: "2027-02-19" }} /></div>,
  "file-upload": <div className="w-60"><FileList label="Files"><FileRow name="Revision 04.pdf" size={1_840_000} /><FileRow name="Cut list.xlsx" size={24_600} /></FileList></div>,
  "filter-bar": <Row><FilterSelect label="Timber" all="All" value="oak" onValueChange={none} options={[{ value: "oak", label: "Oak" }]} /><ToggleButton pressed={false} onPressedChange={none}>Late</ToggleButton></Row>,
};

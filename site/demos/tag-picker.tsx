import { Field, TagPicker, type TagOption } from "@bisel/react";
import { useState } from "react";

/** Several words, kept in the field. Type one that isn't there to create it. A word always gets the same colour, unless you choose one. */
export function Picker() {
  const [options, setOptions] = useState<TagOption[]>([{ name: "Kitchen" }, { name: "Repair" }, { name: "Outdoor", color: "green" }, { name: "Rush", color: "red" }, { name: "Repeat client" }]);
  const [value, setValue] = useState(["Kitchen", "Rush"]);
  return (
    <div className="w-full max-w-sm">
      <Field label="Tags">
        <TagPicker options={options} value={value} onValueChange={setValue} onCreate={(name) => setOptions([...options, { name }])} />
      </Field>
    </div>
  );
}

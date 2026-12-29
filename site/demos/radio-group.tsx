import { RadioGroup } from "@bisel/react";
import { Hand, Truck, Warehouse } from "lucide-react";

/** One of a few, all in view. */
export function List() {
  return (
    <RadioGroup
      label="Finish"
      defaultValue="oil"
      options={[
        { value: "oil", label: "Oil", description: "Warm, and easy to repair." },
        { value: "lacquer", label: "Lacquer", description: "Harder, and harder to repair." },
        { value: "raw", label: "None", disabled: true },
      ]}
    />
  );
}

/** Cards, for choices worth reading before choosing. */
export function Cards() {
  return (
    <RadioGroup
      className="w-full"
      variant="cards"
      label="Delivery"
      defaultValue="van"
      options={[
        { value: "van", label: "Our van", description: "We bring it in and take the packing away.", icon: <Truck aria-hidden /> },
        { value: "collect", label: "Collected", description: "From the shop, weekdays until five.", icon: <Hand aria-hidden /> },
        { value: "store", label: "Stored", description: "Free for a month, then by the week.", icon: <Warehouse aria-hidden /> },
      ]}
    />
  );
}

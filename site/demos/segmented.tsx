import { Segmented } from "@bisel/react";
import { CalendarDays, Columns3, List } from "lucide-react";

/** One of a few, side by side. Press one, or take hold of the selection and slide it along. From the keyboard it's just there. */
export function Basic() {
  return <Segmented label="Period" defaultValue="month" options={[{ value: "week", label: "Week" }, { value: "month", label: "Month" }, { value: "year", label: "Year" }]} />;
}

/** Icons alone need a name each. */
export function Icons() {
  return (
    <Segmented
      label="View"
      options={[
        { value: "board", label: <Columns3 aria-hidden />, name: "Board" },
        { value: "list", label: <List aria-hidden />, name: "List" },
        { value: "calendar", label: <CalendarDays aria-hidden />, name: "Calendar" },
      ]}
    />
  );
}

/** Words of any length. The selection takes the width of whatever it's over, and when there isn't room for them all the row scrolls and brings the choice into view. */
export function Lengths() {
  const stages = ["All", "Asked about", "Quoted", "In the shop", "Waiting for timber", "Out", "Delivered"];
  return (
    <div className="grid w-full max-w-sm">
      <Segmented label="Stage" options={stages.map((stage) => ({ value: stage, label: stage }))} />
    </div>
  );
}

/** As wide as its row, at three sizes. */
export function Full() {
  const options = [{ value: "quote", label: "Quote" }, { value: "invoice", label: "Invoice" }];
  return (
    <div className="grid w-full max-w-sm gap-3">
      <Segmented full size="sm" label="Document, small" options={options} />
      <Segmented full label="Document" options={options} />
      <Segmented full size="lg" label="Document, large" options={options} />
    </div>
  );
}

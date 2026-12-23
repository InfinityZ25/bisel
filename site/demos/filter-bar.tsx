import { FilterBar, FilterSelect, SearchInput, ToggleButton } from "bisel";
import { Clock } from "lucide-react";
import { useState } from "react";

/** What narrows a list, in one row. Each filter names itself, so nobody has to guess what "All" is all of. The way back appears once something is on. */
export function Row() {
  const [text, setText] = useState("");
  const [timber, setTimber] = useState("");
  const [late, setLate] = useState(true);
  return (
    <FilterBar
      className="w-full"
      active={Boolean(text || timber || late)}
      onClear={() => {
        setText("");
        setTimber("");
        setLate(false);
      }}
      aside="12 jobs"
    >
      <SearchInput value={text} onValueChange={setText} placeholder="Search jobs" className="w-full sm:w-56" />
      <FilterSelect label="Timber" all="All" value={timber} onValueChange={setTimber} options={[{ value: "alder", label: "Alder" }, { value: "oak", label: "Oak" }, { value: "walnut", label: "Walnut" }]} />
      <ToggleButton pressed={late} onPressedChange={setLate} icon={<Clock aria-hidden />} count={3} className="text-small">Late</ToggleButton>
    </FilterBar>
  );
}

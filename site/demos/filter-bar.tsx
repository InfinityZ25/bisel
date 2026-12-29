import { FilterBar, FilterSelect, SearchInput, Ticker, ToggleButton } from "@bisel/react";
import { Clock, SlidersHorizontal } from "lucide-react";
import { useState } from "react";

const jobs = [
  { piece: "Alder dining table", timber: "alder", client: "Pilar Soto", room: "kitchen", late: true },
  { piece: "Oak bookcase", timber: "oak", client: "Harbour School", room: "school", late: false },
  { piece: "Walnut writing desk", timber: "walnut", client: "Idris Kane", room: "study", late: true },
  { piece: "Ash bench", timber: "ash", client: "Café Tramuntana", room: "shop", late: false },
  { piece: "Oak counter", timber: "oak", client: "Café Tramuntana", room: "shop", late: true },
  { piece: "Twelve school stools", timber: "ash", client: "Harbour School", room: "school", late: false },
];
const timbers = [{ value: "alder", label: "Alder" }, { value: "ash", label: "Ash" }, { value: "oak", label: "Oak" }, { value: "walnut", label: "Walnut" }];

/** What narrows a list, in one row. Each filter names itself, so nobody has to guess what "All" is all of. The way back appears once something is on. */
export function Row() {
  const [text, setText] = useState("");
  const [timber, setTimber] = useState("");
  const [late, setLate] = useState(false);
  const left = jobs.filter((job) => job.piece.toLowerCase().includes(text.toLowerCase()) && (!timber || job.timber === timber) && (!late || job.late));
  return (
    <FilterBar
      label="Jobs"
      className="w-full"
      active={Boolean(text || timber || late)}
      onClear={() => {
        setText("");
        setTimber("");
        setLate(false);
      }}
      aside={<Ticker>{`${left.length} of ${jobs.length}`}</Ticker>}
    >
      <SearchInput value={text} onValueChange={setText} placeholder="Search jobs" className="w-full sm:w-48" />
      <FilterSelect label="Timber" all="All" value={timber} onValueChange={setTimber} options={timbers} />
      <ToggleButton pressed={late} onPressedChange={setLate} icon={<Clock aria-hidden />} count={jobs.filter((job) => job.late).length} className="text-small">Late</ToggleButton>
    </FilterBar>
  );
}

/** Filters that come and go. The ones that are seldom used stay away until they're asked for, and the rest make room. */
export function More() {
  const [more, setMore] = useState(false);
  const [timber, setTimber] = useState("");
  const [client, setClient] = useState("");
  const [room, setRoom] = useState("");
  return (
    <FilterBar
      className="w-full"
      active={Boolean(timber || client || room)}
      onClear={() => {
        setTimber("");
        setClient("");
        setRoom("");
      }}
    >
      <FilterSelect label="Timber" all="All" value={timber} onValueChange={setTimber} options={timbers} />
      {more && <FilterSelect key="client" label="Client" all="All" value={client} onValueChange={setClient} options={[...new Set(jobs.map((job) => job.client))].map((name) => ({ value: name, label: name }))} />}
      {more && <FilterSelect key="room" label="For a" all="Any" value={room} onValueChange={setRoom} options={["kitchen", "school", "shop", "study"].map((name) => ({ value: name, label: name }))} />}
      <ToggleButton key="more" pressed={more} onPressedChange={setMore} icon={<SlidersHorizontal aria-hidden />} className="text-small">More</ToggleButton>
    </FilterBar>
  );
}

import { Calendar } from "@bisel/react";
import { useState } from "react";

import { Records } from "../../demos/table.js";
import { Cell } from "./cell.js";

export function JobsByDay() {
  return (
    <>
      <div className="flex lg:col-span-8"><Records /></div>
      <Cell className="grid grid-cols-[minmax(0,1fr)] justify-items-center content-center p-4 lg:col-span-4"><Day /></Cell>
    </>
  );
}

function Day() {
  const [day, setDay] = useState("2027-02-19");
  return <Calendar value={day} onSelect={setDay} isDisabled={(date) => [0, 6].includes(new Date(`${date}T00:00:00Z`).getUTCDay())} />;
}

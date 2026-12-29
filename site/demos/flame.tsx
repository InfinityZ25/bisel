import { Card, ChartHeader, Flame, type FlameCall } from "@bisel/react";

import { opening } from "./data/profile.js";

/** Seventy thousand calls in the half second it takes a diary to open. No single one of them looks slow, and yet reading dates out of their text takes a third of it. Look for something else, or have all of it added up, and see what the small ones come to. Press a call to fill the width with it, and again to go back. */
export function Opening() {
  return (
    <Card className="w-full">
      <ChartHeader title="Opening the diary" value="Nothing here looks slow, and readDate is 35% of it" />
      <Flame label="What a diary does while it opens, call by call. Reading dates out of their text, over and over, takes more of it than anything else." calls={opening()} defaultFind="readDate" />
    </Card>
  );
}

/** The same half second around one name. Over it is everybody who calls it, each as wide as the time it takes on their account, and those who call them over that. Press any of them to have that one in the middle. */
export function Callers() {
  return (
    <Card className="w-full">
      <ChartHeader title="Who keeps asking?" value="Two of three dates are read to see whether it’s the same day" />
      <Flame label="Who calls readDate while the diary opens. 65% of its time goes on isSameDay, and most of that is asked by each day of the calendar." calls={opening()} defaultShow="callers" defaultAbout="readDate" strip={false} />
    </Card>
  );
}

/** A few calls, written as they are: each with those it made inside it. For a large profile there’s a column for each figure instead, as above. */
export function Request() {
  return (
    <Card className="w-full">
      <ChartHeader title="One request, from the door and back" value="Half of it is spent waiting for the shelves" />
      <Flame label="A request for a book’s page, which takes 212 milliseconds. 104 of them go on looking along the shelves." calls={request} strip={false} />
    </Card>
  );
}
const request: FlameCall[] = [
  {
    name: "GET /books/418", kind: "Door", start: 0, length: 212, children: [
      { name: "whoIsIt", kind: "Door", start: 4, length: 23, children: [{ name: "readSession", kind: "Shelves", start: 8, length: 15 }] },
      {
        name: "findBook", kind: "Library", start: 31, length: 138, children: [
          { name: "bookById", kind: "Shelves", start: 34, length: 19 },
          { name: "similarBooks", kind: "Library", start: 56, length: 109, children: [{ name: "scanShelves", kind: "Shelves", start: 60, length: 70 }, { name: "rankBooks", kind: "Library", start: 134, length: 28 }] },
        ],
      },
      { name: "writePage", kind: "Page", start: 174, length: 34, children: [{ name: "cover", kind: "Page", start: 178, length: 12 }, { name: "reviews", kind: "Page", start: 192, length: 13 }] },
    ],
  },
];

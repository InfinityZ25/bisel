import { Button, EventCalendar, Person, toast, type CalendarEvent } from "@bisel/react";

const events: CalendarEvent[] = [
  { id: "1", date: "2027-02-03", title: "Timber arrives", tone: "accent", detail: "Eight in the morning, by the side door" },
  { id: "2", date: "2027-02-05", title: "Measure", detail: "Quay 4", card: <Person name="Pilar Soto" role="Alder dining table" /> },
  { id: "3", date: "2027-02-10", end: "2027-02-16", title: "Build the table", tone: "accent", card: <Person name="Idris Kane" role="Bench 2" /> },
  { id: "4", date: "2027-02-12", title: "Oil delivery", tone: "warn" },
  { id: "5", date: "2027-02-16", end: "2027-02-18", title: "Oil and dry", tone: "good", detail: "Three coats, a day apart" },
  { id: "6", date: "2027-02-19", title: "Deliver the table", detail: "Pilar Soto", tone: "good", card: <Button size="sm" onClick={() => toast("Van booked for ten")}>Book the van</Button> },
  { id: "7", date: "2027-02-24", title: "Invoice due", tone: "bad" },
  { id: "8", date: "2027-02-26", end: "2027-03-02", title: "Bookcase at the school" },
  { id: "9", date: "2027-03-11", title: "Draw the window seat", detail: "Harbour School" },
];

/** A month with what happens in it. An event opens its card, and one that lasts for days runs across them, on into the next week and the next month. In a narrow column it becomes a list. */
export function Month() {
  return <EventCalendar className="w-full" month="2027-02-01" events={events} />;
}

const march = events.slice(0, 4).map(({ card, ...event }) => ({ ...event, date: event.date.replace("-02-", "-03-"), end: event.end?.replace("-02-", "-03-") }));

/** Doing something else instead of opening a card. Give the event an onSelect: open the record beside the month, or go to its page. */
export function Opens() {
  return <EventCalendar className="w-full max-w-md" month="2027-03-01" events={march.map((event) => ({ ...event, onSelect: () => toast(event.title) }))} />;
}

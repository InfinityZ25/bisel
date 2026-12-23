import { EventCalendar, toast, type CalendarEvent } from "bisel";

const events: CalendarEvent[] = [
  { id: "1", date: "2027-02-03", title: "Timber arrives", tone: "accent", onSelect: () => toast("Timber arrives at eight") },
  { id: "2", date: "2027-02-05", title: "Measure", detail: "Quay 4" },
  { id: "3", date: "2027-02-12", title: "Glue-up", detail: "Warm room" },
  { id: "4", date: "2027-02-12", title: "Oil delivery", tone: "warn" },
  { id: "5", date: "2027-02-19", title: "Deliver the table", detail: "Pilar Soto", tone: "good", onSelect: () => toast("Van booked for ten") },
  { id: "6", date: "2027-02-24", title: "Invoice due", tone: "bad" },
];

/** A month with what happens in it. In a narrow column it becomes a list of the days that have something. */
export function Month() {
  return <EventCalendar className="w-full" month="2027-02-01" events={events} />;
}

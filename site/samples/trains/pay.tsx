/* Who's going, where the ticket is sent, and what it comes to. */
import { Facts, Field, Form, Input, SubmitButton, Ticker, formatDate, useSettings } from "@bisel/react";
import { Lock } from "lucide-react";

import { BICYCLE, childFare, clock, fare, money, total, town, type Journey, type Party } from "./data.js";

export type PayProps = { journey: Journey; date: string; party: Party; people: string[]; seats: string[]; onName: (person: number, name: string) => void; onPay: (email: string) => Promise<void>; email: string };

export function Pay({ journey, date, party, people, seats, onName, onPay, email }: PayProps) {
  const { locale } = useSettings();
  const adult = fare(journey, date);
  const each = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  const sums = [
    { label: each(party.adults, "adult", "adults"), value: money(adult * party.adults) },
    ...(party.children ? [{ label: each(party.children, "child", "children"), value: money(childFare(adult) * party.children) }] : []),
    ...(party.bicycles ? [{ label: each(party.bicycles, "bicycle", "bicycles"), value: money(BICYCLE * party.bicycles) }] : []),
  ];
  return (
    <Form
      className="lifted grid gap-0 rounded-card md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
      onSubmit={async (data) => {
        const blank = people.findIndex((name) => !name.trim());
        if (blank !== -1) return { [`person-${blank}`]: "Write the name as it is on their card." };
        await onPay(String(data.get("email")));
      }}
    >
      <div className="grid content-start gap-5 p-5 sm:p-6">
        <div className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
          {people.map((name, person) => (
            <Field key={person} name={`person-${person}`} label={person < party.adults ? "Name" : "Child’s name"} aside={seats[person] && <span className="text-small text-ink-3">Seat {seats[person]}</span>}>
              <Input required autoComplete="off" value={name} onChange={(event) => onName(person, event.target.value)} />
            </Field>
          ))}
        </div>
        <Field label="Where to send it" name="email" hint="The pass and any change to the train go here."><Input type="email" required autoComplete="off" defaultValue={email} /></Field>
      </div>
      <div className="grid content-between gap-6 border-line p-5 max-md:border-t sm:p-6 md:border-s">
        <div>
          <h3 className="text-title font-semibold text-ink">{town(journey.from).name} to {town(journey.to).name}</h3>
          <p className="mt-0.5 text-body text-ink-2">{formatDate(date, locale, { weekday: "long", day: "numeric", month: "long" })}, {clock(journey.leaves)} to {clock(journey.arrives)}</p>
          <Facts className="mt-4" items={[...sums, { label: "To pay", value: <Ticker className="text-heading font-semibold text-ink">{money(total(adult, party))}</Ticker> }]} />
        </div>
        <div className="grid gap-2.5">
          <SubmitButton size="lg" variant="primary"><Ticker>{`Pay ${money(total(adult, party))}`}</Ticker></SubmitButton>
          <p className="flex items-center justify-center gap-1.5 text-small text-ink-3"><Lock aria-hidden className="size-3.5" />From the card ending 4021</p>
        </div>
      </div>
    </Form>
  );
}

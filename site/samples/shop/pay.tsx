/* Paying: where, when, and a last look, one after another in the same place. */
import { AutoSize, Button, DateInput, EmptyState, Facts, Field, FieldRow, Form, FormActions, formatDate, type FormErrors, Input, RadioGroup, Steps, still, SubmitButton, Swap } from "@bisel/react";
import { ArrowLeft, ShoppingBasket, Store, Truck } from "lucide-react";
import { useEffect, useRef, useState, type FocusEvent, type FormEvent } from "react";

import { useLocale } from "../../locale.js";
import { deliveryOf, Sums, sumOf, travelName, type Line } from "./basket.js";
import { DELIVERY, describe, FREE_FROM, keyOf, LATEST, money, nameOf, priceOf, SOONEST } from "./data.js";
import { StillLamp } from "./lamp.js";

export type Details = { name: string; email: string; street: string; town: string; postcode: string; way: "door" | "collect"; day: string; payment: "arrival" | "transfer" };
export type Order = { lines: Line[]; details: Details };
export const blank: Details = { name: "", email: "", street: "", town: "", postcode: "", way: "door", day: SOONEST, payment: "arrival" };

export const useDay = () => {
  const locale = useLocale();
  return (date: string) => formatDate(date, locale, { weekday: "long", day: "numeric", month: "long" });
};
/** Closed on Sundays and Mondays. */
const closed = (date: string) => [0, 1].includes(new Date(`${date}T00:00:00Z`).getUTCDay());

/** What the browser can't tell by itself, said as soon as the field is left. */
const checks: Partial<Record<keyof Details, (value: string) => string | undefined>> = {
  name: (value) => (value.trim().length < 2 ? "Write the name to put on the parcel." : undefined),
  email: (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) ? undefined : "That address is missing something. It looks like name@example.com."),
  street: (value) => (/\d/.test(value) ? undefined : "Add the number of the house, or the van won’t find it."),
  postcode: (value) => (/^\d{5}$/.test(value.trim()) ? undefined : "A postcode has five digits."),
};

function Where({ details, onDone }: { details: Details; onDone: (change: Partial<Details>) => void }) {
  const [problems, setProblems] = useState<FormErrors>({});
  const wrong = (name: string, value: string) => checks[name as keyof Details]?.(value);
  const onBlur = (event: FocusEvent<HTMLFormElement>) => {
    const { name, value } = event.target as unknown as HTMLInputElement;
    const problem = value?.trim() ? wrong(name, value) : undefined;
    if (problem) setProblems((now) => ({ ...now, [name]: problem }));
  };
  const onInput = (event: FormEvent<HTMLFormElement>) => {
    const { name, value } = event.target as HTMLInputElement;
    // It goes as soon as it's put right, not when the field is left.
    if (problems[name] && !wrong(name, value)) setProblems(({ [name]: _, ...rest }) => rest);
  };
  return (
    <Form
      onBlur={onBlur}
      onInputCapture={onInput}
      onSubmit={(data) => {
        const values = Object.fromEntries([...data].map(([name, value]) => [name, String(value).trim()]));
        const found = Object.fromEntries(Object.entries(values).flatMap(([name, value]) => (wrong(name, value) ? [[name, wrong(name, value)!]] : [])));
        if (Object.keys(found).length) return found;
        onDone(values as Partial<Details>);
      }}
    >
      <FieldRow>
        <Field label="Name" name="name" error={problems.name}><Input required autoComplete="name" defaultValue={details.name} /></Field>
        <Field label="Email" name="email" error={problems.email}><Input required type="email" autoComplete="email" defaultValue={details.email} /></Field>
      </FieldRow>
      <Field label="Street and number" name="street" error={problems.street}><Input required autoComplete="street-address" defaultValue={details.street} /></Field>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,9rem)] items-start gap-4">
        <Field label="Town" name="town"><Input required autoComplete="address-level2" defaultValue={details.town} /></Field>
        <Field label="Postcode" name="postcode" error={problems.postcode}><Input required inputMode="numeric" maxLength={5} autoComplete="postal-code" defaultValue={details.postcode} /></Field>
      </div>
      <FormActions><SubmitButton>Choose the day</SubmitButton></FormActions>
    </Form>
  );
}

function When({ details, lines, onChange, onDone, onBack }: { details: Details; lines: Line[]; onChange: (change: Partial<Details>) => void; onDone: (change: Partial<Details>) => void; onBack: () => void }) {
  const day = useDay();
  const free = sumOf(lines) >= FREE_FROM;
  return (
    <Form className="gap-6" onSubmit={() => onDone({})}>
      <RadioGroup
        variant="cards"
        label="How it gets to you"
        name="way"
        value={details.way}
        onValueChange={(way) => onChange({ way })}
        options={[
          { value: "door", label: "To your door", description: free ? "Free. Between nine and one." : `${money(DELIVERY)}. Between nine and one.`, icon: <Truck aria-hidden /> },
          { value: "collect", label: "You collect it", description: "Free. From the workshop, ten to six.", icon: <Store aria-hidden /> },
        ]}
      />
      <Field label="Which day" name="day" hint={`It can be ready from ${day(SOONEST)}. We’re closed on Sundays and Mondays.`}>
        <DateInput required className="max-w-60" value={details.day} min={SOONEST} max={LATEST} isDisabled={closed} onValueChange={(date) => onChange({ day: date ?? "" })} />
      </Field>
      <RadioGroup
        label="How you’ll pay"
        name="payment"
        value={details.payment}
        onValueChange={(payment) => onChange({ payment })}
        options={[
          { value: "arrival", label: "When you have it", description: "By card or in cash, once you’ve seen it lit." },
          { value: "transfer", label: "By bank transfer", description: "We write to you with the account. It’s sent once the money is there." },
        ]}
      />
      <FormActions className="justify-between"><Button variant="ghost" icon={<ArrowLeft aria-hidden />} onClick={onBack}>Back</Button><SubmitButton>Look it over</SubmitButton></FormActions>
    </Form>
  );
}

function Check({ details, lines, onBack, onEdit, onOrder }: { details: Details; lines: Line[]; onBack: () => void; onEdit: (step: number) => void; onOrder: () => Promise<void> }) {
  const day = useDay();
  const collected = details.way === "collect";
  const edit = (step: number, what: string) => <Button size="sm" variant="ghost" className="-me-3 -my-1.5" aria-label={`Change ${what}`} onClick={() => onEdit(step)}>Change</Button>;
  return (
    <Form className="gap-6" onSubmit={onOrder}>
      <Facts
        items={[
          { label: "For", value: <span className="flex items-baseline justify-between gap-3"><span className="min-w-0 wrap-anywhere">{details.name}<span className="block font-normal text-ink-2">{details.email}</span></span>{edit(0, "the name")}</span> },
          { label: collected ? "Collected from" : "To", value: <span className="flex items-baseline justify-between gap-3"><span className="min-w-0 wrap-anywhere">{collected ? "The workshop, 14 Cooper’s Yard" : <>{details.street}<span className="block font-normal text-ink-2">{details.postcode} {details.town}</span></>}</span>{edit(collected ? 1 : 0, "the place")}</span> },
          { label: "On", value: <span className="flex items-baseline justify-between gap-3"><span className="first-letter:uppercase">{day(details.day)}</span>{edit(1, "the day")}</span> },
          { label: "You pay", value: <span className="flex items-baseline justify-between gap-3">{details.payment === "arrival" ? "When you have it" : "By bank transfer"}{edit(1, "how you pay")}</span> },
        ]}
      />
      <FormActions className="justify-between"><Button variant="ghost" icon={<ArrowLeft aria-hidden />} onClick={onBack}>Back</Button><SubmitButton size="lg">Order, {money(sumOf(lines) + deliveryOf(lines, collected))}</SubmitButton></FormActions>
    </Form>
  );
}

const titles = ["Where does it go?", "When, and how?", "Is it all right?"];

export type PayProps = { lines: Line[]; details: Details; onDetails: (change: Partial<Details>) => void; onOrder: () => void; onBack: () => void };
export function Pay({ lines, details, onDetails, onOrder, onBack }: PayProps) {
  const [{ step, way }, setStep] = useState<{ step: number; way: 1 | -1 }>({ step: 0, way: 1 });
  const heading = useRef<HTMLHeadingElement>(null);
  const card = useRef<HTMLElement>(null);
  const show = (next: number) => setStep((now) => ({ step: next, way: next > now.step ? 1 : -1 }));
  const seen = useRef(0);
  useEffect(() => {
    if (seen.current === step) return;
    seen.current = step;
    heading.current?.focus({ preventScroll: true });
    // On a phone the button was at the bottom of the last step.
    if (card.current!.getBoundingClientRect().top < 100) card.current!.scrollIntoView({ block: "start", behavior: still() ? "instant" : "smooth" });
  }, [step]);

  if (!lines.length) return <EmptyState className="mx-auto max-w-lg py-32" icon={<ShoppingBasket aria-hidden />} title="There’s nothing to pay for yet" action={<Button variant="primary" onClick={onBack}>Build a lamp</Button>}>Put a lamp in your basket and come back.</EmptyState>;
  const collected = details.way === "collect";
  return (
    <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] items-start gap-6 px-4 pt-22 pb-20 sm:px-8 lg:grid-cols-[minmax(0,1fr)_21rem] lg:gap-8">
      <section ref={card} aria-label="Pay" className="scroll-mt-26 rounded-card lifted">
        <h1 className="sr-only">Pay for your lamps</h1>
        <div className="border-b border-line px-5 py-4 sm:px-6"><Steps label="To your order" current={step} onSelect={show} steps={[{ label: "Where" }, { label: "When" }, { label: "Check" }]} /></div>
        <AutoSize>
          <div className="p-5 sm:p-6">
            <Swap id={step} direction={way}>
              <h2 ref={step === seen.current ? undefined : heading} data-step={step} tabIndex={-1} className="mb-5 text-heading font-semibold text-ink outline-none">{titles[step]}</h2>
              {step === 0 && <Where details={details} onDone={(values) => { onDetails(values); show(1); }} />}
              {step === 1 && <When details={details} lines={lines} onChange={onDetails} onDone={() => show(2)} onBack={() => show(0)} />}
              {step === 2 && <Check details={details} lines={lines} onBack={() => show(1)} onEdit={show} onOrder={async () => { await new Promise((resolve) => setTimeout(resolve, 900)); onOrder(); }} />}
            </Swap>
          </div>
        </AutoSize>
      </section>
      <aside aria-label="What you’re taking" className="well grid gap-4 p-2.5 lg:sticky lg:top-26">
        <ul className="grid gap-2.5">
          {lines.map(({ lamp, count }) => (
            <li key={keyOf(lamp)} className="flex gap-3.5 rounded-card p-2.5 lifted">
              <StillLamp lamp={lamp} travel={travelName(lamp)} style={{ viewTransitionName: `${travelName(lamp)}-room` }} className="h-24 w-20 shrink-0 rounded-item" />
              <div className="min-w-0 flex-1 py-0.5">
                <div className="flex justify-between gap-3 text-body font-medium text-ink"><h3 className="min-w-0">{nameOf(lamp)}{count > 1 && <span className="font-normal text-ink-3"> × {count}</span>}</h3><span className="tabular-nums">{money(priceOf(lamp) * count)}</span></div>
                <p className="mt-0.5 text-small text-ink-3">{describe(lamp)}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="px-3 pb-3"><Sums lines={lines} collected={collected} /></div>
      </aside>
    </div>
  );
}

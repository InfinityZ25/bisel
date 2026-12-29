import { AutoSize, Avatar, Button, cn, createSpring, DateInput, type DateString, EmptyState, Field, HoldButton, IconButton, Input, PinInput, prefersReducedMotion, Reveal, SearchInput, Segmented, springEasing, still, Swap, Ticker } from "@bisel/react";
import { ArrowLeft, ArrowRight, Check, SearchX, X } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";

import { BigAmount, Keypad, centsOf } from "./amount.js";
import { ASKS_OVER, people, type Payment } from "./data.js";
import { Found, finds } from "./found.js";
import { useDay, useMoney } from "./money.js";

export type Draft = { step: "who" | "amount" | "check" | "sent"; to: string; text: string; note: string; when: "today" | "later"; date: DateString };
export const blank: Draft = { step: "who", to: "", text: "", note: "", when: "today", date: "2027-03-01" };
const steps = ["who", "amount", "check", "sent"];

export type SendProps = {
  draft: Draft;
  onDraft: (change: Partial<Draft>) => void;
  /** Where it comes from, and what's in it. */
  from: string;
  balance: number;
  payments: Payment[];
  onSend: () => void;
  onClose: () => void;
};

/**
 * Who, how much, and a last look. What's typed belongs to whoever opened it,
 * so going back, or closing it and coming back later, finds everything as it was.
 */
export function Send({ draft, onDraft, from, balance, payments, onSend, onClose }: SendProps) {
  const money = useMoney();
  const day = useDay();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const [refused, setRefused] = useState(0);
  const [known, setKnown] = useState(false);
  const cents = centsOf(draft.text);
  // Sent, the balance has already gone down, and is no longer what it's measured against.
  const over = draft.step === "sent" || (draft.step === "check" && draft.when === "later") ? 0 : Math.max(0, cents - balance);
  const asks = cents > ASKS_OVER && !known;
  const at = steps.indexOf(draft.step);

  const [last, setLast] = useState({ at, way: 0 as 1 | 0 | -1 });
  if (last.at !== at) setLast({ at, way: at > last.at ? 1 : -1 });
  const way = last.at === at ? last.way : at > last.at ? 1 : -1;

  // The face that was pressed goes to the top, and back to its place.
  const flying = useRef<DOMRect | null>(null);
  const faceOf = (name: string) => root.current?.querySelector<HTMLElement>(`.tern-step > :not([data-leave]) [data-face="${CSS.escape(name)}"]`);
  const move = (change: Partial<Draft>, pressed?: Element | null) => {
    const face = pressed?.querySelector("[data-avatar]") ?? faceOf(draft.to);
    flying.current = still() ? null : (face?.getBoundingClientRect() ?? null);
    onDraft(change);
  };
  useLayoutEffect(() => {
    const before = flying.current;
    flying.current = null;
    const face = before && faceOf(draft.to);
    if (!before || !face) return;
    const now = face.getBoundingClientRect();
    face.animate([{ translate: `${before.x + before.width / 2 - now.x - now.width / 2}px ${before.y + before.height / 2 - now.y - now.height / 2}px`, scale: before.width / now.width }, { translate: "0px 0px", scale: 1 }], { duration: 440, easing: springEasing });
  }, [draft.step === "who"]);
  useEffect(() => {
    if (draft.step === "amount") input.current?.focus({ preventScroll: true });
    else if (draft.step === "who" && last.way && matchMedia("(pointer: fine)").matches) root.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus({ preventScroll: true });
  }, [draft.step]);

  // The code has gone, and what it opened is next.
  useEffect(() => {
    if (known) root.current?.querySelector<HTMLElement>("[data-hold]")?.focus({ preventScroll: true });
  }, [known]);

  const go = () => {
    if (!cents || over) {
      setRefused((count) => count + 1);
      return input.current?.focus();
    }
    // Looked over, it's written out in full: 64.5 is 64.50.
    move({ step: "check", text: draft.text.replace(/\.\d?$/, (end) => (end === "." ? "" : `${end}0`)) });
  };
  const type = (text: string) => {
    setKnown(false);
    onDraft({ text });
  };

  /** The money goes: one figure after another, into whoever it's for. */
  const leave = () => {
    onSend();
    const face = root.current?.querySelector<HTMLElement>("[data-hero]");
    if (!face || !line.current) return;
    const to = face.getBoundingClientRect();
    const chars = [...line.current.querySelectorAll<HTMLElement>(".tern-char:not([data-leave])")];
    if (prefersReducedMotion()) return void line.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: "forwards" });
    const fit = Number(line.current.style.getPropertyValue("--fit")) || 1;
    chars.forEach((char, index) => {
      const box = char.getBoundingClientRect();
      const [x, y] = [(to.x + to.width / 2 - box.x - box.width / 2) / fit, (to.y + to.height / 2 - box.y - box.height / 2) / fit];
      char.animate([{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.7 }, { transform: `translate(${x}px, ${y}px) scale(0.18)`, opacity: 0 }], { duration: 460, delay: 60 + index * 42, easing: "cubic-bezier(0.6, 0, 0.5, 1)", fill: "both" });
    });
    // It's heard arriving.
    const swell = createSpring(1, (value) => face.style.setProperty("scale", value.toFixed(4)), 0.001);
    setTimeout(() => swell.to(1, { velocity: 2.6, response: 0.32, damping: 0.42 }), 440);
  };

  const recent = useMemo(() => [...new Set(payments.filter((each) => each.person).map((each) => each.name))].slice(0, 5), [payments]);
  const sent = draft.step === "sent";

  return (
    <div ref={root} className="flex min-h-full flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 px-3 pt-1">
        <span className="size-control-md">
          {(draft.step === "amount" || draft.step === "check") && <IconButton label="Back" tip={false} onClick={() => move({ step: draft.step === "check" ? "amount" : "who" })}><ArrowLeft aria-hidden /></IconButton>}
        </span>
        <h2 className="min-w-0 flex-1 truncate text-center text-title font-semibold text-ink"><Swap as="span" id={draft.step}>{{ who: "Send money", amount: "How much?", check: "Look it over", sent: draft.when === "later" ? "All set" : "Sent" }[draft.step]}</Swap></h2>
        <IconButton label="Close" tip={false} onClick={onClose}><X aria-hidden /></IconButton>
      </header>
      <Swap id={draft.step === "who" ? "who" : "rest"} direction={way} className="tern-step flex-1">
        {draft.step === "who" ? (
          <Who recent={recent} payments={payments} onPick={(to, pressed) => move({ to, step: "amount" }, pressed)} />
        ) : (
          <div data-sent={sent || undefined} className="tern-rest flex h-full flex-col px-6 pb-6 max-sm:pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <div className="grid justify-items-center pt-1">
              <span className="relative">
                <span data-hero className="block"><span data-face={draft.to} className="block"><Avatar name={draft.to} size="lg" decorative className="size-14 text-title" /></span></span>
                <span data-on={sent || undefined} className="tern-tick absolute -end-1 -bottom-0.5 grid size-5.5 place-items-center rounded-full bg-good text-surface outline-2 outline-surface"><Check aria-hidden className="icon-strong size-3.5" /></span>
              </span>
              <p className="mt-2 max-w-full truncate text-body font-medium text-ink">{draft.to}</p>
            </div>
            <div className="py-3">
              <BigAmount text={draft.text} onText={type} onEnter={go} refused={refused} editable={draft.step === "amount"} gone={sent} line={line} input={input} describedBy={`${id}-left`} wrong={over > 0} />
              <p id={`${id}-left`} role={over ? "alert" : undefined} className={cn("text-center text-small", over ? "text-bad" : "text-ink-3")}>
                {sent ? (draft.when === "later" ? `Goes on ${day.long(draft.date)}` : `${draft.to.split(" ")[0]} has ${money(cents)}`) : over ? `${money(over)} more than there is in ${from}` : draft.step === "check" ? (draft.when === "later" ? `From ${from}` : <>Leaves <Ticker className="font-medium text-ink-2">{money(balance - cents)}</Ticker> in {from}</>) : `${money(balance)} in ${from}`}
              </p>
            </div>
            <Swap id={draft.step === "amount" ? "keys" : "check"} direction={way} className="flex-1">
              {draft.step === "amount" ? (
                <div className="flex h-full flex-col justify-end gap-4">
                  <Keypad text={draft.text} onText={type} onRefuse={() => setRefused((count) => count + 1)} input={input} />
                  <Button variant="primary" size="lg" aria-disabled={!cents || undefined} onClick={go} className="w-full aria-disabled:opacity-50">Look it over<ArrowRight aria-hidden /></Button>
                </div>
              ) : (
                <Reveal open={!sent} className="h-full"><div className="flex h-full flex-col justify-between gap-5 pt-2">
                  <div className="grid gap-4">
                    <Field label="What’s it for?" optional><Input value={draft.note} maxLength={60} placeholder={`${draft.to.split(" ")[0]} will see this`} onChange={(event) => onDraft({ note: event.target.value })} /></Field>
                    <div>
                      <Field label="When"><Segmented full label="When" value={draft.when} onValueChange={(when) => onDraft({ when })} options={[{ value: "today", label: "Now" }, { value: "later", label: "On a day" }]} /></Field>
                      <Reveal open={draft.when === "later"} className="pt-3"><DateInput aria-label="The day it goes" min={"2027-02-19"} max="2027-12-31" value={draft.date} onValueChange={(date) => date && onDraft({ date })} /></Reveal>
                    </div>
                  </div>
                  <AutoSize className="-m-1 [&>div]:p-1">
                    <Swap id={asks ? "code" : "hold"} direction={1}>
                      {asks ? (
                        <div className="grid justify-items-center gap-2.5 text-center">
                          <p id={`${id}-code`} className="text-small text-ink-2">Over {money.short(ASKS_OVER)} asks for your code. Any four figures will do here.</p>
                          <PinInput length={4} mask aria-label="Your code" aria-describedby={`${id}-code`} onComplete={() => { setTimeout(() => setKnown(true), 700); return true; }} />
                        </div>
                      ) : (
                        // Safari takes the focus off a button that's pressed, and a hold ends when the focus goes.
                        <HoldButton data-hold onMouseDown={(event) => event.preventDefault()} tone="primary" size="lg" className="w-full" disabled={over > 0} done={draft.when === "later" ? "All set" : "Sent"} onHold={leave}>Hold to {draft.when === "later" ? `set it for ${day.short(draft.date)}` : `send ${money(cents)}`}</HoldButton>
                      )}
                    </Swap>
                  </AutoSize>
                </div></Reveal>
              )}
            </Swap>
          </div>
        )}
      </Swap>
      <span role="status" className="sr-only">{sent ? `${money(cents)} ${draft.when === "later" ? `will go to ${draft.to} on ${day.long(draft.date)}` : `sent to ${draft.to}`}` : ""}</span>
    </div>
  );
}

function Who({ recent, payments, onPick }: { recent: string[]; payments: Payment[]; onPick: (name: string, pressed: Element) => void }) {
  const money = useMoney();
  const day = useDay();
  const [text, setText] = useState("");
  const wanted = text.trim();
  const shown = people.filter((person) => !wanted || finds(`${person.name} ${person.number}`, wanted));
  const lastWith = (name: string) => {
    const payment = payments.find((each) => each.name === name && !each.planned);
    return payment && `${payment.amount < 0 ? `You sent ${money.short(-payment.amount)}` : `Sent you ${money.short(payment.amount)}`}, ${day.short(payment.date)}`;
  };
  return (
    <div className="flex h-full flex-col gap-4 pb-3">
      <div className="px-5"><SearchInput data-autofocus value={text} onValueChange={setText} placeholder="Name or number" onKeyDown={(event) => { if (event.key === "Enter" && shown.length) onPick(shown[0].name, event.currentTarget); }} /></div>
      <Reveal open={!wanted}>
        <h3 className="px-5 text-small font-medium text-ink-3">Lately</h3>
        <ul className="mt-1 grid grid-cols-5 px-2.5">
          {recent.map((name) => (
            <li key={name} className="min-w-0"><button type="button" onClick={(event) => onPick(name, event.currentTarget)} className="press focus-ring-inset grid w-full cursor-pointer justify-items-center gap-1.5 rounded-card py-2 hover:bg-surface-2">
              <span data-avatar data-face={name}><Avatar name={name} size="lg" decorative /></span>
              <span className="max-w-full truncate px-1 text-caption text-ink-2">{name.split(" ")[0]}</span>
            </button></li>
          ))}
        </ul>
      </Reveal>
      <div className="min-h-0 flex-1">
        <h3 className="px-5 text-small font-medium text-ink-3">{wanted ? (shown.length === 1 ? "One person" : `${shown.length} people`) : "Everyone"}</h3>
        <ul className="fade-y mt-1 h-77 overflow-y-auto overscroll-contain px-2 [scrollbar-width:thin] max-sm:h-auto max-sm:overflow-visible">
          {shown.map(({ name, number }) => (
            <li key={name}><button type="button" onClick={(event) => onPick(name, event.currentTarget)} className="press-wide focus-ring-inset flex w-full cursor-pointer items-center gap-3 rounded-card px-3 py-2 text-start hover:bg-surface-2 active:bg-surface-3">
              <span data-avatar data-face={recent.includes(name) && !wanted ? undefined : name}><Avatar name={name} decorative /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-body font-medium text-ink"><Found wanted={wanted}>{name}</Found></span><span className="block truncate text-small text-ink-3">{(!wanted && lastWith(name)) || <Found wanted={wanted}>{number}</Found>}</span></span>
            </button></li>
          ))}
          {!shown.length && <li><EmptyState size="sm" icon={<SearchX aria-hidden />} title={`Nobody called “${wanted}”`} action={<Button size="sm" onClick={() => setText("")}>Show everyone</Button>}>Look for their first name, or ask them for their number.</EmptyState></li>}
        </ul>
      </div>
    </div>
  );
}

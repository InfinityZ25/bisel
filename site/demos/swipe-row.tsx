import { Avatar, Button, Rearrange, SwipeRow, toast } from "@bisel/react";
import { Archive, Clock, MailOpen, Trash2 } from "lucide-react";
import { useState } from "react";

type Message = { id: string; from: string; text: string; read?: boolean };

const inbox: Message[] = [
  { id: "1", from: "Pilar Soto", text: "Could the table be 10 cm longer? We've counted the chairs again." },
  { id: "2", from: "Harbour School", text: "The stools arrived. The children have already named them." },
  { id: "3", from: "Café Tramuntana", text: "Is oil or wax better for a bench that lives outside?", read: true },
  { id: "4", from: "St Brannock's", text: "We'd like a price for six pews, in oak if we can." },
];

/** Slide a row aside with a finger or the mouse. A long slide does the first thing behind it, and its icon grows to say so. Both sides can hold something. */
export function Inbox() {
  const [messages, setMessages] = useState(inbox);
  const take = (message: Message, what: string) => {
    setMessages((now) => now.filter((each) => each.id !== message.id));
    toast(`${what}: ${message.from}`, { action: { label: "Undo", onSelect: () => setMessages((now) => inbox.filter((each) => each.id === message.id || now.some((other) => other.id === each.id))) } });
  };
  return (
    <div className="flex w-full max-w-md flex-col gap-3">
      <Rearrange as="ul" aria-label="Messages" className="flex flex-col gap-2">
        {messages.map((message) => (
          <li key={message.id}>
            <SwipeRow
              name={message.from}
              className="rounded-card lifted"
              actions={[
                { label: "Archive", icon: <Archive />, tone: "accent", away: true, onSelect: () => take(message, "Archived") },
                { label: "Delete", icon: <Trash2 />, tone: "bad", onSelect: () => take(message, "Deleted") },
              ]}
              startActions={[{ label: message.read ? "Unread" : "Read", icon: <MailOpen />, onSelect: () => setMessages((now) => now.map((each) => (each.id === message.id ? { ...each, read: !each.read } : each))) }]}
            >
              <div className="flex items-center gap-3">
                <Avatar name={message.from} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-body text-ink"><span className={message.read ? "" : "font-semibold"}>{message.from}</span>{!message.read && <span role="img" aria-label="Not read" className="size-2 rounded-full bg-accent" />}</p>
                  <p className="truncate text-small text-ink-3">{message.text}</p>
                </div>
              </div>
            </SwipeRow>
          </li>
        ))}
      </Rearrange>
      {messages.length < inbox.length && <Button size="sm" variant="ghost" className="self-center" onClick={() => setMessages(inbox)}>Bring them back</Button>}
    </div>
  );
}

/** Rows that share a card, with lines between them. The same things are in each row's menu, on its button or a right click. */
export function InACard() {
  const late = [["Oak bookcase", "Due 2 February"], ["Alder dining table", "Due 19 February"], ["Walnut writing desk", "Due 26 February"]];
  return (
    <ul aria-label="Jobs" className="w-full max-w-md divide-y divide-line overflow-clip rounded-card lifted">
      {late.map(([piece, due]) => (
        <li key={piece}>
          <SwipeRow name={piece} actions={[{ label: "A week", icon: <Clock />, tone: "warn", onSelect: () => toast(`${piece}: a week later`) }]}>
            <p className="text-body font-medium text-ink">{piece}</p>
            <p className="text-small text-ink-3">{due}</p>
          </SwipeRow>
        </li>
      ))}
    </ul>
  );
}

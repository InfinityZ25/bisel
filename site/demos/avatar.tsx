import { Avatar, AvatarGroup, Button, Person } from "@bisel/react";
import { useState } from "react";

/** Initials when there's no picture, or when it fails to load. Everyone gets the same tint: a colour each would mean something it doesn't. */
export function Sizes() {
  return (
    <>
      <Avatar name="Maren Holt" size="sm" />
      <Avatar name="Idris Kane" />
      <Avatar name="Pilar Soto" size="lg" />
    </>
  );
}

const everyone = ["Maren Holt", "Idris Kane", "Tomás Vidal", "Noémie Laurent", "Ines Falk", "Olu Adeyemi", "Pilar Soto"];

/** A few faces and how many more. Screen readers get every name. What's between two faces is the page itself, so it's right on any surface. */
export function Group() {
  const [count, setCount] = useState(3);
  return (
    <div className="grid justify-items-center gap-5">
      <AvatarGroup size="lg" people={everyone.slice(0, count).map((name) => ({ name }))} />
      <div className="flex gap-2">
        <Button size="sm" disabled={count === 1} onClick={() => setCount(count - 1)}>Someone leaves</Button>
        <Button size="sm" disabled={count === everyone.length} onClick={() => setCount(count + 1)}>Someone joins</Button>
      </div>
    </div>
  );
}

/** A person, with the rest of them a hover away. The pointer can travel into the card, and a tap opens it too. */
export function Card() {
  return <Person name="Maren Holt" role="Cabinetmaker" details={<>North shed · maren@example.com</>} />;
}

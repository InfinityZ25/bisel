import { Avatar, AvatarGroup, Person } from "bisel";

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

/** A few faces and how many more. Screen readers get every name. */
export function Group() {
  return <AvatarGroup people={["Maren Holt", "Idris Kane", "Tomás Vidal", "Noémie Laurent", "Pilar Soto", "Jonas Weir"].map((name) => ({ name }))} />;
}

/** A person, with the rest of them a hover away. The pointer can travel into the card, and a tap opens it too. */
export function Card() {
  return <Person name="Maren Holt" role="Cabinetmaker" details={<>North shed · maren@example.com</>} />;
}

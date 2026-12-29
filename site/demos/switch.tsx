import { Switch } from "@bisel/react";

/** On or off, at once. There is no Save to press after it. Press it, or take the thumb across: let go on the way and it goes on to the side it was heading for. */
export function Basic() {
  return <Switch label="Email me when a quote is accepted" defaultChecked />;
}

/** A list of settings puts the switches at the end, where they line up. */
export function Settings() {
  return (
    <div className="grid w-full max-w-md gap-4">
      <Switch end defaultChecked label="Photos for the client" description="One at the end of each day." />
      <Switch end label="Show prices with tax" />
      <Switch end disabled label="Two-step sign in" description="Your administrator decides this one." />
    </div>
  );
}

import { Button, HoldButton, Notice, Reveal } from "@bisel/react";
import { Flame, Send, Trash2 } from "lucide-react";
import { useState } from "react";

/** Hold it down. It fills, and the words change colour where the edge passes. Let go early and it runs back from where it was. */
export function Tones() {
  return (
    <>
      <HoldButton icon={<Trash2 aria-hidden />} done="Deleted" onHold={() => {}}>Hold to delete</HoldButton>
      <HoldButton tone="primary" icon={<Send aria-hidden />} done="Sent" onHold={() => {}}>Hold to send</HoldButton>
    </>
  );
}

/** Instead of asking twice. Something that can't be undone gets a button that can't be pressed by accident, and no dialog. */
export function InPlace() {
  const [burnt, setBurnt] = useState(false);
  return (
    <div className="w-full max-w-md rounded-card p-5 lifted">
      <h3 className="text-title font-semibold text-ink">Offcuts from 2026</h3>
      <p className="mt-1 text-body text-ink-2">Forty-one pieces, none longer than 30 cm. Once they’re in the stove they’re in the stove.</p>
      <Reveal open={burnt}><div className="pt-4"><Notice action={<Button size="sm" onClick={() => setBurnt(false)}>Start over</Button>}>The shop is warm.</Notice></div></Reveal>
      <div className="mt-4 flex justify-end"><HoldButton icon={<Flame aria-hidden />} done="Burnt" disabled={burnt} onHold={() => setBurnt(true)}>Hold to burn them</HoldButton></div>
    </div>
  );
}

/** Longer for what matters more. Three seconds is a long time to be sure. */
export function Longer() {
  return (
    <>
      <HoldButton size="sm" duration={600} onHold={() => {}}>Hold for a moment</HoldButton>
      <HoldButton size="lg" duration={3000} done="Closed" onHold={() => {}}>Hold to close the year</HoldButton>
    </>
  );
}

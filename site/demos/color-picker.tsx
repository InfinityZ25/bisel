import { Button, ColorPicker, ColorSwatches, Popover } from "@bisel/react";
import { useState } from "react";

/** The square holds every colour of a hue once, with no muddy corner. Type hex, oklch or rgb in the field. */
export function Basic() {
  return <div className="w-68 max-w-full rounded-card p-4 lifted"><ColorPicker label="Accent" defaultValue="#1f6fa3" /></div>;
}

const shades = [
  { value: "chalk", label: "Chalk", color: "#ece6da" },
  { value: "clay", label: "Clay", color: "#b8674a" },
  { value: "ochre", label: "Ochre", color: "#d19a35" },
  { value: "moss", label: "Moss", color: "#67764a" },
  { value: "slate", label: "Slate", color: "#52677a" },
  { value: "ink", label: "Ink", color: "#2a2c33" },
];

/** A few colours that have names of their own. The ring goes to the one that's picked, and the arrows move it. */
export function Swatches() {
  const [shade, setShade] = useState("clay");
  const { label, color } = shades.find((each) => each.value === shade)!;
  return (
    <div className="flex items-center gap-8">
      <svg aria-hidden viewBox="0 0 120 150" className="w-28 shrink-0">
        <path d="M60 70v66M34 140h52" fill="none" stroke="var(--bisel-ink-3)" strokeWidth="3" strokeLinecap="round" />
        <path d="M42 12h36l26 62a4 4 0 0 1-4 5H20a4 4 0 0 1-4-5Z" style={{ fill: color, transition: "fill 300ms var(--bisel-ease-out)" }} />
      </svg>
      <div className="min-w-0">
        <p className="text-small text-ink-3">Shade</p>
        <p className="mb-4 text-title font-semibold text-ink">{label}</p>
        <ColorSwatches label="Shade" options={shades} value={shade} onValueChange={setShade} />
      </div>
    </div>
  );
}

/** From a button, with an opacity and a few to start from. */
export function FromButton() {
  const [color, setColor] = useState("#2f7d5bcc");
  return (
    <Popover label="Label colour" className="w-68" trigger={<Button icon={<span aria-hidden className="size-4 rounded-full" style={{ background: color }} />}>Label colour</Button>}>
      <ColorPicker alpha label="Label colour" value={color} onValueChange={setColor} swatches={["#b3423a", "#c77d1e", "#2f7d5b", "#1f6fa3", "#6a4fa3", "#3b3a37"].map((value) => ({ value, label: value }))} />
    </Popover>
  );
}

import { Button, HoldButton, PowerButton, Toolbar } from "@bisel/react";
import { Bold, Copy, FileText, Hammer, Italic, Pencil, Search, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

import { Entry, Floating, Row, none } from "./pieces.js";

export const thumbs: Record<string, ReactNode> = {
  button: <Row><Button variant="primary">Send quote</Button><Button>Save draft</Button></Row>,
  "hold-button": <HoldButton onHold={none} icon={<Trash2 />} className="[&_.bisel-hold-fill]:[clip-path:inset(-3px_44%_-3px_-3px)]">Hold to delete</HoldButton>,
  "power-button": <PowerButton label="Compressor" size={104} state="on" />,
  menu: <Floating className="w-44 p-1"><Entry on icon={<Pencil />}>Edit</Entry><Entry icon={<Copy />}>Duplicate</Entry><div className="mx-2 my-1 h-px bg-line" /><Entry bad icon={<Trash2 />}>Delete</Entry></Floating>,
  "radial-menu": <div className="relative h-32 w-56"><svg aria-hidden viewBox="-110 -108 220 128" className="absolute inset-0 size-full overflow-visible drop-shadow-md"><path className="fill-surface stroke-line" d="M-47 8-80 14A17 17 0 0 1-100-3a100 100 0 0 1 200 0A17 17 0 0 1 80 14L47 8A17 17 0 0 1 34-6a34 34 0 0 0-68 0A17 17 0 0 1-47 8Z" /><path className="fill-accent" d="M18-46 29-77A13 13 0 0 1 48-83 96 96 0 0 1 74-62 13 13 0 0 1 70-42L42-25A13 13 0 0 1 27-27 38 38 0 0 0 22-31 13 13 0 0 1 18-46Z" /><circle r="13" className="fill-surface-3 stroke-line" /><g className="fill-none stroke-ink-2" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><Copy x="-76" y="-22" size="20" /><Pencil x="-53" y="-61" size="20" /><Search x="-10" y="-77" size="20" /><Hammer x="37" y="-65" size="20" className="stroke-on-accent" /><Trash2 x="56" y="-22" size="20" className="stroke-bad" /></g></svg></div>,
  toolbar: <div className="w-52"><Toolbar label="Text" groups={[[{ id: "bold", label: "Bold", icon: <Bold />, pressed: true, onPressedChange: none }, { id: "italic", label: "Italic", icon: <Italic />, pressed: false, onPressedChange: none }], [{ id: "copy", label: "Copy", icon: <Copy />, onSelect: none }, { id: "delete", label: "Delete", icon: <Trash2 />, onSelect: none }]]} /></div>,
  "command-palette": <Floating className="w-60"><div className="flex h-10 items-center gap-2.5 border-b border-line px-3.5 text-body text-ink-3"><Search className="size-4" />Go to…</div><div className="p-1"><Entry on icon={<Hammer />}>Jobs</Entry><Entry icon={<FileText />}>Quotes</Entry></div></Floating>,
};

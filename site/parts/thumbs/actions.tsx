import { Button, HoldButton, Toolbar } from "bisel";
import { Bold, Copy, FileText, Hammer, Italic, Pencil, Search, Trash2 } from "lucide-react";
import type { ReactNode } from "react";

import { Entry, Floating, Row, none } from "./pieces.js";

export const thumbs: Record<string, ReactNode> = {
  button: <Row><Button variant="primary">Send quote</Button><Button>Save draft</Button></Row>,
  "hold-button": <HoldButton onHold={none} icon={<Trash2 />} className="[&_.bisel-hold-fill]:[clip-path:inset(-3px_44%_-3px_-3px)]">Hold to delete</HoldButton>,
  menu: <Floating className="w-44 p-1"><Entry on icon={<Pencil />}>Edit</Entry><Entry icon={<Copy />}>Duplicate</Entry><div className="mx-2 my-1 h-px bg-line" /><Entry bad icon={<Trash2 />}>Delete</Entry></Floating>,
  toolbar: <div className="w-52"><Toolbar label="Text" groups={[[{ id: "bold", label: "Bold", icon: <Bold />, pressed: true, onPressedChange: none }, { id: "italic", label: "Italic", icon: <Italic />, pressed: false, onPressedChange: none }], [{ id: "copy", label: "Copy", icon: <Copy />, onSelect: none }, { id: "delete", label: "Delete", icon: <Trash2 />, onSelect: none }]]} /></div>,
  "command-palette": <Floating className="w-60"><div className="flex h-10 items-center gap-2.5 border-b border-line px-3.5 text-body text-ink-3"><Search className="size-4" />Go to…</div><div className="p-1"><Entry on icon={<Hammer />}>Jobs</Entry><Entry icon={<FileText />}>Quotes</Entry></div></Floating>,
};

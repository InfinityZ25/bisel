import { Slider, Toolbar, toast, type ToolbarItem } from "@bisel/react";
import { AlignCenter, AlignLeft, AlignRight, Bold, Hand, Italic, Link, List, ListOrdered, MousePointer2, Pencil, Redo2, Square, Underline, Undo2, ZoomIn, ZoomOut } from "lucide-react";
import { useState } from "react";

function useText(): ToolbarItem[][] {
  const [marks, setMarks] = useState<Record<string, boolean>>({ bold: true });
  const [align, setAlign] = useState("start");
  const toggle = (id: string, label: string, icon: React.ReactNode): ToolbarItem => ({ id, label, icon, pressed: Boolean(marks[id]), onPressedChange: (on) => setMarks((now) => ({ ...now, [id]: on })) });
  const action = (id: string, label: string, icon: React.ReactNode): ToolbarItem => ({ id, label, icon, onSelect: () => toast(label) });
  return [
    [toggle("bold", "Bold", <Bold aria-hidden />), toggle("italic", "Italic", <Italic aria-hidden />), toggle("underline", "Underline", <Underline aria-hidden />)],
    [{ id: "align", label: "Alignment", value: align, onValueChange: setAlign, options: [{ value: "start", label: "To the left", icon: <AlignLeft aria-hidden /> }, { value: "center", label: "Centred", icon: <AlignCenter aria-hidden /> }, { value: "end", label: "To the right", icon: <AlignRight aria-hidden /> }] }],
    [toggle("list", "List", <List aria-hidden />), toggle("numbers", "Numbered list", <ListOrdered aria-hidden />), action("link", "Add a link", <Link aria-hidden />)],
    [action("undo", "Undo", <Undo2 aria-hidden />), action("redo", "Redo", <Redo2 aria-hidden />)],
  ];
}

/** Switches, a choice and actions in one bar. Bold and italic are on or off; the alignment is one of three, and its mark slides from one to the next. */
export function Text() {
  return <Toolbar label="Text" groups={useText()} className="w-auto" />;
}

/** What doesn’t fit goes into a menu. Move the slider: the last tools go first, and come back when there’s room. */
export function Narrow() {
  const groups = useText();
  const [width, setWidth] = useState(260);
  return (
    <div className="grid w-full max-w-md grid-cols-1 gap-5">
      <div style={{ width }} className="max-w-full"><Toolbar label="Text, with less room" groups={groups} /></div>
      <Slider aria-label="Width of the bar" min={90} max={448} value={width} onValueChange={setWidth} />
    </div>
  );
}

/** One tool in hand at a time, for a drawing. */
export function Drawing() {
  const [tool, setTool] = useState("select");
  const [scale, setScale] = useState(100);
  return (
    <div className="grid justify-items-center gap-3">
      <Toolbar
        label="Drawing"
        className="w-auto"
        groups={[
          [{ id: "tool", label: "Tool", value: tool, onValueChange: setTool, options: [{ value: "select", label: "Select", icon: <MousePointer2 aria-hidden /> }, { value: "hand", label: "Move the sheet", icon: <Hand aria-hidden /> }, { value: "pencil", label: "Draw", icon: <Pencil aria-hidden /> }, { value: "board", label: "Add a board", icon: <Square aria-hidden /> }] }],
          [{ id: "out", label: "Zoom out", icon: <ZoomOut aria-hidden />, disabled: scale <= 25, onSelect: () => setScale(scale - 25) }, { id: "in", label: "Zoom in", icon: <ZoomIn aria-hidden />, disabled: scale >= 200, onSelect: () => setScale(scale + 25) }],
        ]}
      />
      <p className="text-small text-ink-3 tabular-nums">{tool}, {scale} %</p>
    </div>
  );
}

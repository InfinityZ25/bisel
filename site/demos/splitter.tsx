import { Card, Splitter, SplitterPane, cn } from "@bisel/react";
import { useState } from "react";

const jobs = [["Alder dining table", "Pilar Soto"], ["Oak bookcase", "Harbour School"], ["Window seat", "Tomás Vidal"], ["Walnut writing desk", "Ines Falk"], ["Ash bench", "Café Tramuntana"], ["Coat stand", "Olu Adeyemi"]];

/** Drag the line between them. The list shuts if it’s pushed to half its least width, and opens again when the handle comes back. Twice on the handle puts it where it began. */
export function List() {
  const [at, setAt] = useState(0);
  return (
    <Card flush className="w-full">
      <Splitter className="h-72" name="demo-jobs">
        <SplitterPane defaultSize={34} min={120} max={340} collapsible className="p-1.5">
          {jobs.map(([piece, client], index) => (
            <button key={piece} type="button" aria-current={index === at || undefined} onClick={() => setAt(index)} className={cn("focus-ring-inset block w-full cursor-pointer rounded-item px-2.5 py-1.5 text-start", index === at ? "bg-accent-soft" : "hover:bg-surface-3")}>
              <span className="block truncate font-medium text-ink">{piece}</span>
              <span className="block truncate text-small text-ink-3">{client}</span>
            </button>
          ))}
        </SplitterPane>
        <SplitterPane min={120} className="p-5">
          <h3 className="text-title font-semibold text-ink">{jobs[at][0]}</h3>
          <p className="text-small text-ink-3">For {jobs[at][1]}</p>
          <p className="mt-3 max-w-prose text-ink-2">Two boards, bookmatched. The grain runs the length of the piece, and the underside is oiled before anything else goes on.</p>
        </SplitterPane>
      </Splitter>
    </Card>
  );
}

/** Three panes, and one over the other. Each handle moves only the panes beside it. The arrows move it too, and Enter shuts a pane that can shut. */
export function Three() {
  return (
    <Card flush className="w-full">
      <Splitter className="h-80">
        <SplitterPane defaultSize={22} min={90} collapsible className="p-4"><p className="font-medium text-ink">Drawings</p><p className="text-small text-ink-3">Revision 04</p></SplitterPane>
        <SplitterPane min={140}>
          <Splitter direction="vertical" className="h-full">
            <SplitterPane defaultSize={65} min={80} className="grid place-items-center bg-surface-2 p-4 text-ink-3">2200 × 950 mm</SplitterPane>
            <SplitterPane min={48} collapsible className="p-4"><p className="font-medium text-ink">Cut list</p><p className="text-small text-ink-3">8 pieces</p></SplitterPane>
          </Splitter>
        </SplitterPane>
        <SplitterPane defaultSize={26} min={110} collapsible className="p-4"><p className="font-medium text-ink">Notes</p><p className="text-small text-ink-3">Pilar wants the edge softer.</p></SplitterPane>
      </Splitter>
    </Card>
  );
}

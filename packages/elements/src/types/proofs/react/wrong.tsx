import "@bisel/elements/react";

export const wrong = [
  <bisel-button variant="loud" />, // wrong: there's no such look
  <bisel-switch checked="maybe" />, // wrong: not a yes or no
  <bisel-switch onCheckedChange={() => {}} />, // wrong: that's the component's, and an element says checked-change
  <bisel-switch onchecked-change={(event) => event.detail.toUpperCase()} />, // wrong: a yes has no letters
  <bisel-dialog title="Delete it?" onClose={() => {}} />, // wrong: React keeps that name for itself
  <bisel-table label="Quotes" columns={[]} />, // wrong: no rows
  <bisel-swich />, // wrong: a slip
];

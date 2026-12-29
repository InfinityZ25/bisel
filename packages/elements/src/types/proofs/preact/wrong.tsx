import "@bisel/elements/preact";

export const wrong = [
  <bisel-button variant="loud" />, // wrong: there's no such look
  <bisel-switch checked="maybe" />, // wrong: not a yes or no
  <bisel-switch onchecked-change={(event) => event.detail.toUpperCase()} />, // wrong: a yes has no letters
  <bisel-table label="Quotes" columns={[]} />, // wrong: no rows
  <bisel-swich />, // wrong: a slip
];

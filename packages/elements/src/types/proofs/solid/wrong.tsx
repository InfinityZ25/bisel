import "@bisel/elements/solid";

export const wrong = [
  <bisel-button variant="loud" />, // wrong: there's no such look
  <bisel-switch prop:checked="maybe" />, // wrong: not a yes or no
  <bisel-switch onChecked-change={(event) => event.detail.toUpperCase()} />, // wrong: a yes has no letters
  <bisel-table label="Quotes" rows={[]} />, // wrong: it would be written out as words
  <bisel-table label="Quotes" maxHeight="24rem" />, // wrong: HTML would make it maxheight
  <bisel-swich />, // wrong: a slip
];

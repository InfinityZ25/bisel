import "@bisel/elements/solid-1";

export const wrong = [
  <bisel-button variant="loud" />, // wrong: there's no such look
  <bisel-switch checked="maybe" />, // wrong: not a yes or no
  <bisel-switch on:checked-change={(event) => event.detail.toUpperCase()} />, // wrong: a yes has no letters
  <bisel-table label="Quotes" maxHeight="24rem" />, // wrong: HTML would make it maxheight
  <bisel-swich />, // wrong: a slip
];

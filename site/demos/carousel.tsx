import { Avatar, Carousel } from "@bisel/react";

import { pictures } from "../parts/pictures.js";

/** Take hold of it and throw it, scroll it, or use the buttons. The next one shows its edge, so it's clear there's more. */
export function Pictures() {
  return (
    <Carousel label="From the workshop" width="min(86%, 26rem)" className="w-full max-w-lg">
      {pictures.slice(0, 6).map(({ id, name, about, Picture }) => (
        <figure key={id}>
          <Picture aria-label={about} className="aspect-3/2 w-full rounded-card" />
          <figcaption className="mt-2 px-1 text-small text-ink-2">{name}</figcaption>
        </figure>
      ))}
    </Carousel>
  );
}

const notes = [
  { name: "Pilar Soto", words: "Eight chairs, and none of them rocks. My father tried them all.", on: "Dining chairs" },
  { name: "Harbour School", words: "Forty stools in two weeks, stacked and numbered.", on: "Workshop stools" },
  { name: "Olu Adeyemi", words: "It fits the alcove as if the house had been built around it.", on: "Oak bookcase" },
  { name: "Café Tramuntana", words: "Two summers of salt and sun, and one coat of oil.", on: "Terrace tables" },
  { name: "Tomás Vidal", words: "The drawers close with a sigh. I open them to hear it.", on: "Walnut dresser" },
  { name: "St Brannock’s", words: "They kept the old brackets and hid the new ones.", on: "Choir stalls" },
  { name: "Ines Falk", words: "I asked for simple and got simple, which is rarer.", on: "Standing desk" },
];

/** Several in view at once. It stops with one at the edge, and there are as many dots as places to stop. */
export function Several() {
  return (
    <Carousel label="What clients said" width="15rem" className="w-full max-w-2xl">
      {notes.map((note) => (
        <figure key={note.name} className="flex h-full min-h-40 flex-col rounded-card p-4 lifted">
          <blockquote className="text-body text-ink">{note.words}</blockquote>
          <figcaption className="mt-auto flex items-center gap-2.5 pt-4 text-small">
            <Avatar name={note.name} size="sm" />
            <span className="min-w-0"><span className="block truncate font-medium text-ink">{note.name}</span><span className="block truncate text-ink-3">{note.on}</span></span>
          </figcaption>
        </figure>
      ))}
    </Carousel>
  );
}

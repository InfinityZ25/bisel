import { Carousel, Lightbox, LightboxPicture } from "@bisel/react";

import { pictures } from "../parts/pictures.js";

const captions: Record<string, string> = {
  chair: "The first of the eight chairs, before oiling",
  table: "Table for the Laurents, seats ten",
  lamp: "Sideboard, delivered on a Tuesday",
  window: "Window seat for Pilar Soto. The cushion lifts.",
  shelves: "Shelves, filled the same evening",
  plane: "Where it starts",
  workshop: "The bench, on a tidy day",
  dovetail: "Walnut into maple, cut by hand",
};

/** Each opens out of its thumbnail and goes back into it. Throw it down to put it away, swipe to the next, double-click to look closer. */
export function Pictures() {
  return (
    <Lightbox label="Photographs of the work" className="grid w-full max-w-xl grid-cols-4 gap-2">
      {pictures.slice(0, 7).map(({ id, name, Picture }, index) => (
        <LightboxPicture key={id} name={name} caption={captions[id]} ratio={4 / 3} className={index === 0 ? "col-span-2 row-span-2 rounded-card" : "aspect-square"}>
          <Picture />
        </LightboxPicture>
      ))}
    </Lightbox>
  );
}

/** The thumbnails can be laid out any way at all. Here they're in a carousel, which follows along behind. */
export function InCarousel() {
  return (
    <Lightbox label="The bookcase, step by step" className="w-full max-w-lg">
      <Carousel label="The bookcase, step by step" width="min(62%, 18rem)">
        {["logs", "grain", "plane", "dovetail", "shelves"].map((id) => pictures.find((each) => each.id === id)!).map(({ id, name, Picture }) => (
          <LightboxPicture key={id} name={name} ratio={4 / 3} className="aspect-4/3 w-full rounded-card"><Picture /></LightboxPicture>
        ))}
      </Carousel>
    </Lightbox>
  );
}

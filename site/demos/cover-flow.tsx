import { CoverFlow, toast } from "@bisel/react";

import { records } from "../parts/covers.js";
import { pictures } from "../parts/pictures.js";

/** Throw it, scroll it sideways, or press a cover and it comes to the middle. The turning is tied to the scroll by the browser itself, so it keeps up however busy the page is. */
export function Records() {
  return (
    <CoverFlow
      label="Records"
      className="-mx-3 w-[calc(100%+1.5rem)] flex-none"
      items={records}
      defaultValue={4}
      itemName={(record) => `${record.title}, ${record.by}`}
      caption={({ title, by, year }) => <>{title}<span className="block text-small font-normal text-ink-2">{by === title ? year : `${by}, ${year}`}</span></>}
      renderItem={(record) => record.cover}
      onOpen={(record) => toast(`Side one of ${record.title}`)}
    />
  );
}

/** Any shape of cover, and any size: wide ones for pictures, tall ones for books. */
export function Photographs() {
  return (
    <CoverFlow
      label="From the workshop"
      width="clamp(11rem, 44cqi, 21rem)"
      ratio="3 / 2"
      items={pictures}
      defaultValue={3}
      itemName={(picture) => picture.name}
      renderItem={({ Picture }) => <Picture />}
    />
  );
}

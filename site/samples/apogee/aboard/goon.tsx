import { ButtonLink } from "@bisel/react";
import { Gem, Play } from "lucide-react";

import { useBook } from "./saved.js";
import { whereabouts } from "./where.js";

/** The way back to where they'd got to, from the room where it all begins. A file of its own: whoever's never been away doesn't have to fetch it. */
export default function GoOn() {
  const book = useBook();
  return (
    <ButtonLink href="#aboard" variant="secondary" icon={<Play aria-hidden />} className="apogee-on">
      Go on<span className="font-normal text-ink-2">{whereabouts(book)}</span>
      {book.crystals > 0 && <span className="apogee-on-has"><Gem aria-hidden />{book.crystals}<span className="sr-only"> crystals</span></span>}
    </ButtonLink>
  );
}

/* What there is to filter, for whichever of the two ways of holding it. */
import { useCrossfilter } from "@bisel/react";
import { useEffect, useState } from "react";

import { Cases, table } from "./cases.js";
import { ask, leads } from "./leads.js";
import { useMedia } from "./media.js";
import { supplierSuspect } from "./model/ask.js";
import { FLOE } from "./model/place.js";
import { Phone } from "./phone.js";
import { first, set } from "./store.js";
import { Wide } from "./wide.js";

/** Narrow, or lying down: held in a hand, whatever it is. */
const HELD = "(max-width: 1023px), (max-height: 540px)";

export default function Desk() {
  const cases = useCrossfilter(table());
  const held = useMedia(HELD);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const read = () => {
      const id = location.hash.slice(1);
      set(first);
      // #signed is after it's all over: for a picture, and for whoever only wants to see that.
      ask(cases, Math.max(0, id === "signed" ? leads.length - 1 : leads.findIndex((lead) => lead.id === id)));
      if (id === "signed") set({ signed: supplierSuspect(FLOE), ahead: true });
    };
    read();
    setReady(true);
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, [cases]);
  return ready && <Cases value={cases}>{held ? <Phone /> : <Wide />}</Cases>;
}

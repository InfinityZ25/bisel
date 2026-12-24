/* The other two at the same desk: which conversation each has open, and whether they're writing. */
import { useEffect, useState, type Dispatch } from "react";

import { chisels, idrisNote } from "./data.js";
import type { Act } from "./post.js";

export type Colleague = { name: string; at: string; writing?: boolean };

const [IDRIS, NOEMIE] = ["Idris Kane", "Noémie Laurent"];
/** A quiet half minute on a Tuesday. */
const script: { after: number; who: Colleague; act?: Act }[] = [
  { after: 5000, who: { name: IDRIS, at: "knot" } },
  { after: 8500, who: { name: IDRIS, at: "knot", writing: true } },
  { after: 14_000, who: { name: IDRIS, at: "knot" }, act: { type: "arrives", id: "knot", item: idrisNote } },
  { after: 22_000, who: { name: NOEMIE, at: "bibliotheque", writing: true } },
  { after: 26_000, who: { name: IDRIS, at: "bookcase" } },
  { after: 38_000, who: { name: NOEMIE, at: "bibliotheque" }, act: { type: "comes", thread: chisels } },
];

export function useCompany(dispatch: Dispatch<Act>): Colleague[] {
  const [here, setHere] = useState<Colleague[]>([{ name: IDRIS, at: "shortleg" }, { name: NOEMIE, at: "bibliotheque" }]);
  useEffect(() => {
    const timers = script.map(({ after, who, act }) => setTimeout(() => {
      setHere((now) => now.map((each) => (each.name === who.name ? who : each)));
      if (act) dispatch(act);
    }, after));
    return () => timers.forEach(clearTimeout);
  }, [dispatch]);
  return here;
}

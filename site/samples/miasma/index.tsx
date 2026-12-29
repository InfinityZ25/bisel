/* Miasma: a town with a festival, two illnesses and one order to sign. Eight charts of the same 2,000 people, and each filters all the others. */
import { BiselProvider, useSettings } from "@bisel/react";
import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";

import "../../.bisel/charts.css";
import { SampleFrame } from "../../parts/sample.js";
import styles from "./miasma.css?inline";

const Desk = lazy(() => import("./desk.js"));

export default function Miasma() {
  return (
    <SampleFrame slug="miasma" app>
      <English>
        <style dangerouslySetInnerHTML={{ __html: styles }} />
        <main id="bisel-main" tabIndex={-1} className="miasma h-full min-h-0 bg-canvas outline-none">
          <h1 className="sr-only">Miasma</h1>
          <Later><Desk /></Later>
        </main>
      </English>
    </SampleFrame>
  );
}
/** It's written in one language, so its dates and figures are too. */
function English({ children }: { children: ReactNode }) {
  const { Link } = useSettings();
  return <BiselProvider locale="en-GB" link={Link}>{children}</BiselProvider>;
}
/** The town is made up in the browser, and isn't in the page as it's sent. */
function Later({ children }: { children: ReactNode }) {
  const [here, setHere] = useState(false);
  useEffect(() => setHere(true), []);
  return here && <Suspense>{children}</Suspense>;
}

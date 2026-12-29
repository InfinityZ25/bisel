/* Contango: a trading desk, for paper money. The market in it trades by itself, and nobody can lose a penny. */
import { BiselProvider, useSettings } from "@bisel/react";
import { Suspense, lazy, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

// The charts come a moment later, and their colours with them. The lists and the ladder are drawn in the same ones, and are there first.
import "../../.bisel/charts.css";
import { SampleFrame } from "../../parts/sample.js";
import styles from "./contango.css?inline";
import { floor } from "./floor.js";
import { hear } from "./hear.js";
import { poseOf } from "./pose.js";
import { closeStore, openStore, useStore } from "./store.js";

const Wide = lazy(() => import("./wide.js").then(({ Wide }) => ({ default: Wide })));
const Phone = lazy(() => import("./phone.js").then(({ Phone }) => ({ default: Phone })));

export default function Contango() {
  return (
    <SampleFrame slug="contango" app>
      <English>
        <style dangerouslySetInnerHTML={{ __html: styles }} />
        <main id="bisel-main" tabIndex={-1} className="contango h-full min-h-0 outline-none">
          <h1 className="sr-only">Contango</h1>
          <Desk />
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

/** Narrow, or lying down: held in a hand, whatever it is. */
const HELD = "(max-width: 819px), (max-height: 460px)";
const watchShape = (listener: () => void) => {
  const query = matchMedia(HELD);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
};

function Desk() {
  const held = useSyncExternalStore(watchShape, () => matchMedia(HELD).matches, () => null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const pose = poseOf(location.hash);
    openStore(pose);
    floor.open(pose !== undefined);
    const quiet = hear();
    // A test doesn't wait for the market. It says how far it should go.
    const jump = (event: Event) => floor.jump(Number((event as CustomEvent).detail) || 60);
    addEventListener("contango:jump", jump);
    setReady(true);
    return () => {
      removeEventListener("contango:jump", jump);
      quiet();
      floor.close();
      closeStore();
    };
  }, []);
  // Another day, or another market, is another floor: everything on it begins again.
  const which = useStore(({ seed, day }) => `${seed}|${day}`);
  return ready && held !== null && <Suspense>{held ? <Phone key={which} /> : <Wide key={which} />}</Suspense>;
}

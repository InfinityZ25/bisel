/* Volta: a car. On a wide screen you're in it, on a phone it's in your pocket, and it's the same one. */
import { BiselProvider, useSettings } from "@bisel/react";
import { Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from "react";

import { SampleFrame } from "../../parts/sample.js";
import { samples } from "../../samples.js";
import { useSentTheme, useSite } from "../../theme.js";
import { calls } from "./calls.js";
import { borrow, save } from "./garage.js";
import { dressIn } from "./look.js";
import { player } from "./music/player.js";
import cabin from "./panels/cabin.css?inline";
import panels from "./panels/panels.css?inline";
import { asked, useShape } from "./place.js";
import shapes from "./shapes.css?inline";
import shelf from "./shelf.css?inline";
import glass from "./volta.css?inline";
import { world } from "./world.js";

const Dash = lazy(() => import("./dash.js").then(({ Dash }) => ({ default: Dash })));
const Pocket = lazy(() => import("./pocket.js").then(({ Pocket }) => ({ default: Pocket })));

export default function Volta() {
  return (
    <SampleFrame slug="volta" app>
      <English>
        <style dangerouslySetInnerHTML={{ __html: glass + shelf + panels + cabin + shapes }} />
        <main id="bisel-main" tabIndex={-1} className="volta">
          <h1 className="sr-only">Volta</h1>
          <Car />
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

/** Its own look, the visitor's, or the one in the address: whatever the car is painted, the mode and the light go over it. */
function useDress() {
  const { theme, dress } = useSite();
  const sent = useSentTheme();
  const base = useMemo(() => sent ?? (dress === "mine" ? theme : samples.find(({ slug }) => slug === "volta")!.look), [sent, dress, theme]);
  useEffect(() => dressIn(base), [base]);
}

function Car() {
  useDress();
  const shape = useShape();
  const [inside, setInside] = useState(false);
  useEffect(() => {
    const { borrowed, ...way } = asked();
    if (borrowed) {
      borrow({ energy: 38 });
      setInside(true);
    }
    world.open(way);
    player.open();
    return () => {
      player.close();
      calls.close();
      world.close();
      save();
    };
  }, []);
  // Asleep until the browser has said what it is: the road needs its size, and the car its memory.
  return shape && (
    <Suspense>
      {shape === "pocket" && !inside ? <Pocket onEnter={() => setInside(true)} /> : <Dash shape={shape} onLeave={shape === "pocket" ? () => setInside(false) : undefined} />}
      <i aria-hidden className="volta-wave" />
    </Suspense>
  );
}

/* The way: nine nights, and from where you are, one to three ways to go. */
import { sound } from "@bisel/react";
import { useEffect } from "react";

import { nightOf, type Run } from "./rules/run.js";
import { NIGHTS } from "./rules/way.js";
import { WayMap } from "./way-map.js";

export default function WayView({ run }: { run: Run }) {
  const night = nightOf(run) + 1;
  useEffect(() => {
    sound("open", { volume: 0.3 });
  }, []);
  return (
    <div className="embers-place embers-way">
      <WayMap run={run}>
        <h2>{night === 1 ? "Nine nights to go. Which way?" : night === NIGHTS ? "There’s only one way left" : `Night ${night}. Which way?`}</h2>
      </WayMap>
    </div>
  );
}

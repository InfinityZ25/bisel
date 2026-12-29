/* How a lamp is made: the drawing she works from, and the hours it takes. Both are of the lamp you're building. */
import { Compare, Swap, Ticker } from "@bisel/react";
import { useMemo } from "react";

import { nameOf, steps, woodOf, type Lamp } from "./data.js";
import { StillLamp } from "./lamp.js";
import { BOX, BULB, CM, CORD, cordOfPose, drawLamp, heightOf, poseOf, rimAt, widthOf } from "./shape.js";

/** The same lamp from the same place, as lines with their lengths in centimetres. */
function Plan({ lamp }: { lamp: Lamp }) {
  const pose = useMemo(() => poseOf(lamp), [lamp]);
  const drawing = useMemo(() => drawLamp(pose), [pose]);
  const [rim, top, half] = [rimAt(pose), pose.height * CM, (widthOf(lamp.shade) * CM) / 2];
  const cord = cordOfPose(pose);
  return (
    <div className="candil-room candil-plan absolute inset-0">
      <svg aria-hidden viewBox={BOX} className="candil-stand">
        <g className="candil-plan-thin">
          <path d={`M0 ${-top - 34}V40`} strokeDasharray="14 4 3 4" />
          <path d={`M-5 ${-rim + 8}V${-rim - 30}M5 ${-rim + 8}V${-rim - 30}`} />
          <path d={`M0 ${-rim - 30}c-13 0 -20 -14 -20 -30a20 20 0 1 1 40 0c0 16 -7 30 -20 30Z`} strokeDasharray="4 4" transform={`translate(0 ${60 - BULB + 10})`} />
          <path d={`M${CORD.x} ${CORD.y - rim}v${cord}`} />
          <circle cx={CORD.x} cy={CORD.y - rim + cord} r="7" />
          <path d={`M-10 ${-rim + 8}h20v16h-20z`} />
          <path d="M-61 -7a61 15 0 0 0 122 0" />
        </g>
        <g className="candil-plan-thick"><path d={drawing.shade} transform={`translate(0 ${-rim})`} /><path d={drawing.stem} /></g>
        <g className="candil-plan-thin">
          <path d={`M-196 0V${-top}M-203 0H-189M-203 ${-top}H-189M-180 0H-70M-180 ${-top}H${lamp.shade === "drum" || lamp.shade === "cone" ? -half * 0.6 : -30}`} />
          <path d={`M${-half} ${-top - 26}H${half}M${-half} ${-top - 33}v14M${half} ${-top - 33}v14`} />
          <path d={`M188 ${-rim}V${-top}M181 ${-rim}h14M181 ${-top}h14`} />
          <path d="M-61 42H61M-61 35v14M61 35v14" />
        </g>
        <g className="candil-plan-words">
          <text x="-206" y={-top / 2} transform={`rotate(-90 -206 ${-top / 2})`}>{lamp.height}</text>
          <text x={-half / 2} y={-top - 34}>{widthOf(lamp.shade)}</text>
          <text x="206" y={-rim - (top - rim) / 2 + 5} style={{ textAnchor: "start" }}>{heightOf(lamp.shade)}</text>
          <text x="-32" y="65">15</text>
        </g>
      </svg>
    </div>
  );
}

export function Made({ lamp }: { lamp: Lamp }) {
  const work = steps(lamp);
  const total = work.reduce((sum, step) => sum + step.hours, 0);
  return (
    <section id="made" aria-labelledby="made-title" className="mx-auto grid max-w-6xl scroll-mt-26 items-center gap-10 px-5 py-20 sm:px-8 md:grid-cols-2 md:gap-14 lg:py-28">
      <Compare
        label="From the drawing to the lamp"
        className="aspect-square w-full lifted"
        defaultValue={50}
        before={<Plan lamp={lamp} />}
        after={<StillLamp lamp={lamp} className="absolute! inset-0" />}
        beforeLabel="Her drawing"
        afterLabel="Your lamp"
      />
      <div className="min-w-0">
        <h2 id="made-title" className="text-display font-semibold text-balance text-ink"><Ticker>{total}</Ticker> hours of work, by one person</h2>
        <p className="mt-2 max-w-md text-body text-pretty text-ink-2">Ines draws <Swap as="span" id={nameOf(lamp)} className="inline-grid">{nameOf(lamp)}</Swap> at full size first, and the drawing goes in the box with the lamp. Drag across to see one become the other.</p>
        <ol className="mt-6 divide-y divide-line border-t border-line">
          {work.map((step, index) => (
            <li key={index} className="flex gap-6 py-4">
              <div className="min-w-0 flex-1">
                <h3 className="text-body font-medium text-ink"><Swap as="span" id={step.title}>{step.title}</Swap></h3>
                <p className="mt-0.5 text-small text-pretty text-ink-2">{step.how}</p>
              </div>
              <span className="shrink-0 text-body text-ink-2"><Ticker>{`${step.hours} h`}</Ticker></span>
            </li>
          ))}
        </ol>
        <p className="border-t border-line pt-4 text-small text-pretty text-ink-3">No two boards of {woodOf(lamp.wood).name.toLowerCase()} are the same. The grain of yours will be its own.</p>
      </div>
    </section>
  );
}
